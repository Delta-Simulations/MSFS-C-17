"""Check the exported single and paired Tunners without Blender, MSFS or extra packages.

Run python tools/check_routes.py [path/to/PackageSources]. JSON goes to stdout.
All distances are metres in MSFS axes (left, up, forward). The tests measure
the exported geometry and motion, not runtime terrain or collision response.
"""
from itertools import combinations
import json
import math
from pathlib import Path
import struct
import sys
import uuid
import xml.etree.ElementTree as ET

SLOTS = {
    'Cargo': ((1.08049, -1.08049), (8.97883, 6.45867, 3.91420), (1.33144, -1.25132, -3.85891)),
    'ISU': ((.924032, -1.050115), (9.80843, 7.02694, 4.26759), (1.54317, -1.23832, -3.99767))
}
DOCK, LIP, SPACING = 21.50, 21.50 - 13.718, 15.30
ZERO = (0., 0., 0.)
VISIBLE, HIDDEN = (1.,)*3, (.00001,)*3
A22_ROWS = (9.031784, 7.503193, 5.999405, 4.514254, 2.980763, 1.480690,
            -.016888, -1.481224, -2.973115, -4.507683, -6.066336)
A22_HEIGHTS = (1.68, 1.78, 1.83, 1.57, 1.02, 1.34)


def check(condition, message):
    if not condition:
        raise ValueError(message)


def near(a, b, tol=2e-5):
    return len(a) == len(b) and all(abs(i-j) <= tol for i, j in zip(a, b))


def verify_xml(folder, stem, guids):
    """Match every controller input to the exact XML animation that consumes it."""
    a22 = stem.startswith('A22')
    prefix = 'Rear_' if stem.endswith('Rear') else ''
    ctrl = prefix.upper()
    title = 'RR88 Tunner 60K' + ('' if stem == 'Tunner' else ' '+stem.replace('_', ' '))
    check('title='+title in (folder.parent/'sim.cfg').read_text(encoding='utf-8-sig').splitlines(), 'vehicle title')
    check('normal=Tunner.xml' in (folder/'model.cfg').read_text(encoding='utf-8-sig').splitlines(), 'model.cfg')
    xml = ET.parse(folder/'Tunner.xml').getroot()
    files = [stem + suffix + '.gltf' for suffix in ('', '_LOD01', '_LOD02')]
    check([(v.get('ModelFile'), int(v.get('minSize'))) for v in xml.findall('LODS/LOD')]
          == list(zip(files, (35, 10, 0))), 'LOD list or thresholds')

    def var(name):
        return f'(L:RR_C17_TUNNER_{name}, number)'

    expected = {'Tunner_Elevate': var(ctrl+'DECK_M')+' 1.4 - 1.2 / 100 * 0 max 100 min',
                'Tunner_Bridge': var(ctrl+'BRIDGE')+' 100 *', 'Tunner_Wheels': var(ctrl+'APPROACH')+' 100 *'}
    if not a22:
        expected['Tunner_Cargo'] = var('ACTIVE_CARGO')+' 100 *'
    for name in ('Handoff', 'Transfer'):
        expected['Tunner_'+prefix+name] = var((prefix+name).upper())+' 100 *'
    # A-22s stay visible on both decks until the whole group is confirmed.
    # The front rows therefore need their own height corrections.
    grade = 'A22_GRADE_' if a22 and not prefix else 'SLOPE_'
    for i in range(1, 6 if a22 and prefix else 7):
        expr = var(grade+str(i))+' 0.65 + 1.3 / 100 * 0 max 100 min'
        if prefix and not a22:
            expr = var('PASS')+' 2 == if{ '+expr+' } els{ 50 }'
        expected[f'Tunner_{prefix}Grade_{i}'] = expr

    clips = xml.findall('Animation')
    components = xml.findall('Behaviors/Component')
    check(any(i.get('ModelBehaviorFile', '').replace('\\', '/') == 'Asobo/Generic.xml'
              for i in xml.findall('Behaviors/Include')), 'generic behavior include')
    check(len(clips) == len(expected) == len(components) and
          {a.get('name') for a in clips} == set(expected) == {c.get('ID') for c in components}, 'clip list')
    for obj in [xml, *clips]:
        guid = uuid.UUID(obj.attrib['guid'])
        check(guid not in guids, f'duplicate GUID {guid}')
        guids.add(guid)
    for clip in clips:
        check(clip.get('type') == 'Sim' and clip.get('typeParam') == 'AutoPlay'
              and float(clip.attrib['length']) == 100, clip.get('name'))
    for comp in components:
        name = comp.attrib['ID']
        tpl = comp.find('UseTemplate')
        check(comp.get('UpdateFrequencyPreset') == 'Asobo_FrequentWhenSmall' and
              tpl.get('Name') == 'ASOBO_GT_Anim_Code' and tpl.findtext('ANIM_NAME') == name and
              tpl.findtext('ANIM_LENGTH') == '100' and tpl.findtext('ANIM_CODE') == expected[name], name)
    return files, set(expected)


class Model:
    """Decode the exporter's tightly packed float arrays from the BIN itself."""
    def __init__(self, path, clips):
        self.doc = d = json.loads(path.read_bytes())
        buf, = d['buffers']
        check(buf['uri'] == path.with_suffix('.bin').name, 'unexpected BIN')
        self.data = path.with_suffix('.bin').read_bytes()
        check(len(self.data) == buf['byteLength'], 'buffer length')
        nodes = d['nodes']
        self.nodes = {n['name']: n for n in nodes}
        parents = [(nodes[i]['name'], n['name']) for n in nodes for i in n.get('children', [])]
        self.parent = dict(parents)
        check(len(nodes) == len(self.nodes) == len(parents)+1 == len(self.parent)+1 and
              set(self.nodes)-set(self.parent) == {'RampService'} and
              d['scenes'][d['scene']]['nodes'] == [0] and nodes[0]['name'] == 'RampService', 'hierarchy')
        self.tracks = {}
        check(len(d['animations']) == len(clips) and {a['name'] for a in d['animations']} == clips, 'animations')
        for clip in d['animations']:
            tag = clip['name']
            for c in clip['channels']:
                s = clip['samplers'][c['sampler']]
                name = nodes[c['target']['node']]['name']
                prop = c['target']['path']
                key = (name, prop)
                times = self.values(s['input'], 'SCALAR')
                poses = self.values(s['output'], 'VEC4' if prop == 'rotation' else 'VEC3')
                check(key not in self.tracks and s['interpolation'] == 'LINEAR'
                      and len(times) == len(poses) >= 2, key)
                check(all(abs(t[0]-i*100/30/(len(times)-1)) < 1e-6 for i, t in enumerate(times)), key)
                self.tracks[key] = (tag, times, poses)
        self.used = set()

    def values(self, index, kind):
        ac = self.doc['accessors'][index]
        view = self.doc['bufferViews'][ac['bufferView']]
        fmt = struct.Struct({'SCALAR':'<f', 'VEC3':'<3f', 'VEC4':'<4f'}[kind])
        check(ac['componentType'] == 5126 and ac['type'] == kind and view['buffer'] == 0 and
              view.get('byteStride', fmt.size) == fmt.size and ac.get('byteOffset', 0) == 0
              and fmt.size * ac['count'] == view['byteLength'], f'accessor {index}')
        start = view.get('byteOffset', 0)
        stop = start+view['byteLength']
        check(0 <= start < stop <= len(self.data), f'buffer view {index}')
        rows = list(fmt.iter_unpack(memoryview(self.data)[start:stop]))
        check(all(math.isfinite(v) for row in rows for v in row), f'nonfinite data {index}')
        return rows

    def vertex_bounds(self, name):
        mesh = self.doc['meshes'][self.nodes[name]['mesh']]
        points = []
        for primitive in mesh['primitives']:
            points.extend(self.values(primitive['attributes']['POSITION'], 'VEC3'))
        return tuple((min(axis), max(axis)) for axis in zip(*points))

    def child(self, name, parent, offset=ZERO):
        n = self.nodes[name]
        check(self.parent.get(name) == parent and not {'rotation', 'scale', 'matrix'}.intersection(n)
              and near(n.get('translation', ZERO), offset), f'unexpected transform {name}')

    def track(self, name, label, count, prop='translation'):
        key = (name, prop)
        tag, _, rows = self.tracks[key]
        check(tag == 'Tunner_'+label and len(rows) == count, f'{name} has invalid {tag}')
        self.used.add(key)
        return rows

    def endpoints(self, name, label, start, end, prop='translation'):
        a, b = self.track(name, label, 2, prop)
        check(near(a, start, 1e-6) and near(b, end, 1e-6), name)


def wheel_checks(m, prefix, stem):
    steps, straight, low, high = ((241, 190, 24.09, 24.2) if stem == 'Tunner' else
                                  (243, 192, 24.85, 25.25) if prefix else (396, 290, 39.90, 40.1))
    for side in 'LR':
        for n in range(1, 6):
            wheel = f'WHEEL_{side}{n}'
            pivot = prefix+'Steer_'+wheel
            wheel = prefix+wheel
            offset = m.nodes[pivot]['translation']
            m.child(pivot, prefix+'CHASSIS', offset)
            m.child(wheel, pivot)
            _, y, z = m.vertex_bounds(wheel)
            check(abs(offset[1]+y[0]) < .005 and abs(y[1]-.525) < .005 and abs(z[1]-.525) < .01, wheel)
            turns = m.track(pivot, 'Wheels', steps, 'rotation')
            rolls = m.track(wheel, 'Wheels', steps, 'rotation')
            check(all(abs(math.hypot(*r)-1) <= 1e-6 for r in turns+rolls), wheel)
            check(all(abs(x)+abs(z) < 1e-6 for x, _, z, _ in turns) and
                  all(abs(y)+abs(z) < 1e-6 for _, y, z, _ in rolls), 'wheel axes')
            yaw = [r[1] for r in turns]
            check(max(map(abs, yaw[straight:])) < 1e-6, pivot)
            check(min(yaw) < -.01 and max(yaw) > .01, pivot)
            travel = [2*.525*math.atan2(a[3]*b[0]-a[0]*b[3], a[3]*b[3]+a[0]*b[0])
                      for a, b in zip(rolls, rolls[1:])]
            check(min(travel) > .07 and max(travel) < .13 and low < sum(travel) < high,
                  f'rolling distance {wheel}')


def chassis(m, stem):
    prefix = 'Rear_' if stem.endswith('Rear') else ''
    m.child('RampService', None)
    overlaps = []
    z = -SPACING if prefix else 0.
    m.child(prefix+'VehicleOrigin', 'RampService')
    for part in ('LIFT', 'CHASSIS'):
        m.child(prefix+part, prefix+'VehicleOrigin')
    elevator = prefix+'Elevator'
    m.child(elevator, prefix+'VehicleOrigin', (0, -.22, 0))
    m.endpoints(elevator, 'Elevate', (0, -.22, 0), (0, .98, 0))
    m.child(prefix+'DECK', elevator)
    m.child(prefix+'Conveyor', prefix+'DECK')
    plate = prefix+'BridgePlate'
    m.child(plate, prefix+'DECK', (0, 1.525, 6.72))
    m.endpoints(plate, 'Bridge', (0, 1.525, 6.72), (0, 1.602, 7.49))
    _, end = m.track(plate, 'Bridge', 2)
    width, height, span = m.vertex_bounds(plate)
    deck = m.vertex_bounds(prefix+'Conveyor')[2]
    check(width[0] <= -1.34 and width[1] >= 1.34 and abs(end[1]+height[1]-1.622) < .006, plate)
    check(end[2]+span[0] <= deck[1] and near(deck, (-7.5, 7.5), .01), 'deck joint')
    lip = -7.5 if prefix else LIP
    overlap = z+end[2]+span[1]-lip
    check(.40 <= overlap <= .50, f'{plate} overlap {overlap}')
    overlaps.append(round(overlap, 4))
    wheel_checks(m, prefix, stem)
    m.child(prefix+'MovingLoads', elevator)
    m.endpoints(prefix+'MovingLoads', prefix+'Handoff', VISIBLE, HIDDEN, 'scale')
    return overlaps


def check_motion(m, name, parent, rear, start, last_x, last_z, dims):
    """Check the geometry, belt speed, lateral clearance and slot handoff."""
    m.child(name, parent, start)
    x, y, z = m.vertex_bounds(name)
    check(near((-x[0], y[1], -z[0]), dims) and near((x[1], y[1], z[1]), dims)
          and abs(y[0]) < 1e-5, f'{name} dimensions {x,y,z}')
    shift = SPACING if rear else 0.
    count = 411 if rear else 331
    path = m.track(name, 'Rear_Transfer' if rear else 'Transfer', count)
    check(near(path[0], start) and near(path[-1], (last_x, 1.622, last_z+shift)), name+' slot')
    check(all(-1e-5 <= b[2]-a[2] <= .10001 and abs(a[0]) <= abs(b[0])+1e-5
              for a, b in zip(path, path[1:])), name+' backtracking')
    coords = []
    for j, (left, up, forward) in enumerate(path):
        # The binary poses must agree with controller and EFB belt travel.
        remaining = last_z+shift-start[2]-.1*j
        gap = remaining if remaining >= .8 else max(0., remaining+.8)**2/3.2
        center = forward-shift
        t = max(0., min(1., (center-9.1)/4.25))
        lateral = start[0]+(last_x-start[0])*t*t*(3-2*t)
        check(near((left, center, up), (lateral, last_z-gap, 1.622)), name+' belt position')
        # Both bridges have >= 1.34 m usable half-span. Include one extra
        # 10 cm sample to cover the full interval on which the tail clears.
        check(center+z[0] > 8.35 or abs(left)+x[1] < 1.34, name+' exceeds bridge width')
        coords.append((left, center))
    return name, coords, max(-x[0], x[1]), max(-z[0], z[1])


def a22_load(m, rear):
    prefix = 'Rear_' if rear else ''
    load = []
    for row in range(5 if rear else 6):
        pair = f'{prefix}Pair_{row+1}'
        m.child(pair, prefix+'MovingLoads')
        m.endpoints(pair, f'{prefix}Grade_{row+1}', (0, -.65, 0), (0, .65, 0))
        last_z = DOCK+A22_ROWS[row+(6 if rear else 0)]
        for side, sign in enumerate((1, -1)):
            i = 2*row+side
            name = f'{prefix}A22_{i+1}'
            mesh = m.doc['meshes'][m.nodes[name]['mesh']]
            check(mesh['name'] == f'A22_Load_{i%6+1}', name+' variant')
            start = (sign*.69, 1.622, (3.80 if rear else 4.75)-1.9*row)
            dims = (.63243, A22_HEIGHTS[i%6], .63243)
            load.append(check_motion(m, name, pair, rear, start, sign*.866355, last_z, dims))
    return load


def deck_load(m, kind, rear):
    """Measure all six footprints and translate the rear truck into the front truck's axes."""
    if kind == 'A22':
        return a22_load(m, rear)
    prefix = 'Rear_' if rear else ''
    group = prefix+('Rigid' if kind == 'ISU' else 'Pallets')
    m.child(group, prefix+'MovingLoads')
    scales = (HIDDEN, VISIBLE) if kind == 'ISU' else (VISIBLE, HIDDEN)
    m.endpoints(group, 'Cargo', *scales, prop='scale')
    dims = (.943567, 1.966368, 1.146929) if kind == 'ISU' else (.94, 1.51, 1.145)
    load = []
    for i in range(6):
        name = f'{prefix}{kind}_{i+1}'
        tilt = f'{prefix}Level_{kind}_{i+1}'
        m.child(tilt, group)
        m.endpoints(tilt, f'{prefix}Grade_{i+1}', (0, -.65, 0), (0, .65, 0))
        start = (0., 1.622, 6.075-2.43*i)
        last_x = SLOTS[kind][0][i%2]
        last_z = DOCK + SLOTS[kind][2 if rear else 1][i//2]
        load.append(check_motion(m, name, tilt, rear, start, last_x, last_z, dims))
    return load


def clearance(moving, parked=(), parked_index=0):
    """A separating axis at both ends proves separation throughout a linear interval.

    For each pair use the same signed axis over an entire keyframe interval.
    Since their translations interpolate linearly in one time base, the signed
    clearance cannot fall below the smaller endpoint. Retain forward cargo at
    its final position during pass two, even though its loader mesh is hidden.
    """
    size = len(moving[0][1])
    frozen = [(k, [p[parked_index]]*size, w, l) for k,p,w,l in parked]
    minimum, checks = math.inf, 0
    for (a, first, wa, la), (b, second, wb, lb) in combinations(moving+frozen, 2):
        dx, dz = first[0][0]-second[0][0], first[0][1]-second[0][1]
        for j in range(1, size):
            x, z = first[j][0]-second[j][0], first[j][1]-second[j][1]
            cross = max(min(dx, x), -max(dx, x)) - wa - wb
            along = max(min(dz, z), -max(dz, z)) - la - lb
            space = max(cross, along)
            if space <= 0:
                raise ValueError(f'{a} and {b}, interval {j-1}..{j} lacks clearance ({space:.4f} m)')
            minimum = min(minimum, space)
            dx, dz = x, z
            checks += 1
    return minimum, checks


def validate(root):
    guids, results = set(), []
    vehicles = root/'SimObjects/GroundVehicles'
    for first, other in [('Tunner', None), ('Lead', 'Rear'), ('A22', 'A22_Rear')]:
        group = {}
        for stem in ([first, other] if other else [first]):
            suffix = '' if stem == 'Tunner' else '_'+stem
            folder = vehicles/('RR_Tunner60K'+suffix)/'model'
            files, clips = verify_xml(folder, stem, guids)
            group[stem] = []
            for file in files:
                m = Model(folder/file, clips)
                overlaps = chassis(m, stem)
                report = {'model': file, 'wheels': 10, 'tracks': len(m.tracks),
                          'bridge_overlap_m': overlaps, 'interval_pairs': 0}
                loads = {k: deck_load(m, k, stem == other)
                         for k in (('A22',) if first == 'A22' else SLOTS)}
                for key in m.tracks.keys()-m.used:
                    node, _ = key
                    tag, _, poses = m.tracks[key]
                    check(m.parent.get(node) in ('LIFT', 'Rear_LIFT') and tag == 'Tunner_Elevate'
                          and len(poses) == 61, f'unexpected animation {key}')
                if group[stem]:
                    base = group[stem][0][0]
                    check((m.parent,m.tracks)==(base.parent,base.tracks), f'{file} differs from LOD0')
                group[stem].append((m, loads, report))
                results.append(report)
        for idx, (m, loads, report) in enumerate(group[first]):
            for kind, front in loads.items():
                rear = group[other][idx][1][kind] if other else []
                space, n = clearance(front, rear)
                report[kind+'_minimum_clearance_m'] = round(space, 6)
                report['interval_pairs'] += n
                if other:
                    back, _, rec = group[other][idx]
                    for (node, prop), values in back.tracks.items():
                        if values[0] in ('Tunner_Elevate', 'Tunner_Bridge'):
                            check(values == m.tracks[node[5:],prop], 'mechanism mismatch '+node)
                    space, n = clearance(rear, front, -1)
                    rec[kind+'_minimum_clearance_m'] = round(space, 6)
                    rec['interval_pairs'] += n
    return results


if __name__ == '__main__':
    source = Path(sys.argv[1]) if len(sys.argv) > 1 else Path(__file__).resolve().parents[3]/'PackageSources'
    print(json.dumps(validate(source), indent=2))
