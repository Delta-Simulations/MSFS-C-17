"""Build an optional C-17 4.7.0 interior from the aircraft and Tunner source exports.

    python tools/cabin.py path/to/C17/MODEL output/new-cabin --model path/to/Tunner/model

Use a new output directory outside Community. Overlay the five result files on
an aircraft *source* copy before building it with the SDK. This is not a patch
for an installed aircraft. The original XML and unrelated animations stay intact.

Each static preset shows six forward and six aft items. This applies to manual
loads as well. The two bonus ramp items per type are removed to match a second
six-item truck. The ramp itself and its animated hierarchy are left intact.

The A-22 option uses the original 22 near-model slots, chute helpers, visibility
gates and release tracks in both LODs, replacing the distant placeholder group.
Use --stock-airdrop for the original airdrop visuals in both LODs.
"""
import argparse
from copy import deepcopy
import json
from pathlib import Path
import struct
import tempfile


DEFAULT = Path(__file__).resolve().parents[3] / 'PackageSources/SimObjects/GroundVehicles/RR_Tunner60K/model'
GROUPS = {
    'Cargo_Pallet_FWD': ('Cargo', (8.97883, 6.45867, 3.91420)),
    'Cargo_Pallet_AFT': ('Cargo', (1.33144, -1.25132, -3.85891)),
    'Cargo_ISU_FWD': ('ISU', (9.80612, 7.02462, 4.26528)),
    'Cargo_ISU_AFT': ('ISU', (1.54086, -1.24064, -3.99998)),
}
RAMP = {'PalletBase.012', 'PalletBase.013', 'ISU.013', 'ISU.014'}
FLOOR = -1.6982727  # bottom of the factory pallet, in aircraft coordinates
ISU_CENTER = .00231439  # longitudinal center of the original asymmetric ISU mesh
A22_ROWS = (9.031784, 7.503193, 5.999405, 4.514254, 2.980763, 1.480690,
            -.016888, -1.481224, -2.973115, -4.507683, -6.066336)
A22_HEIGHTS = (1.68, 1.78, 1.83, 1.57, 1.02, 1.34)
A22_BASE = -.01270  # local sole height relative to the factory A22_Pallet pivot


def require(ok, message):
    if not ok:
        raise ValueError(message)


def read(folder, stem):
    doc = json.loads((folder / (stem + '.gltf')).read_bytes())
    require('ASOBO_asset_optimized' not in doc['asset'].get('extensions', {}),
            f'{stem} is compiled. Supply the source glTF.')
    data = (folder / (stem + '.bin')).read_bytes()
    require(doc['buffers'] == [{'uri': stem + '.bin', 'byteLength': len(data)}],
            f'{stem} requires one matching local buffer')
    return doc, data


def groups(doc):
    """Find static slots by their visibility tracks. Reject other versions or patched input."""
    roots = set(doc['scenes'][doc['scene']]['nodes'])
    nodes = doc['nodes']
    parents = {j: node['name'] for node in nodes if 'children' in node for j in node['children']}
    found, ramp, seen = {}, set(), set()
    for clip in doc['animations']:
        name = clip.get('name')
        if name not in GROUPS:
            continue
        kind, rows = GROUPS[name]
        require(name not in found, f'Repeated clip {name}')
        slots = []
        for channel in clip['channels']:
            target = channel['target']
            i = target['node']
            node = nodes[i]
            require(target['path'] == 'rotation' and 'mesh' in node and i not in seen
                    and not node.get('children') and 'skin' not in node, f'Unexpected cargo node {i}')
            seen.add(i)
            if node['name'] in RAMP:
                require(name.endswith('_AFT') and parents.get(i) == 'Lower ramp', 'Unexpected ramp cargo')
                ramp.add(i)
            else:
                require(i in roots and i not in parents and not {'matrix', 'rotation', 'scale'} & node.keys(),
                        f'Unexpected parent or transform on {node["name"]}')
                slots.append(i)
        slots.sort(key=lambda i: (-nodes[i]['translation'][2], -nodes[i]['translation'][0]))
        require(len(slots) == 6, f'Expected six floor slots in {name}')
        for k, i in enumerate(slots):
            x, y, z = nodes[i]['translation']
            ref = (1.08049, -1.08049, -1.59466) if kind == 'Cargo' else (.92403, -1.05012, -.73753)
            require(max(abs(x - ref[k % 2]), abs(y - ref[2]), abs(z - rows[k // 2])) < .0001,
                    f'Unexpected {name} slot {k+1}')
        found[name] = slots
    require(found.keys() == GROUPS.keys() and len(ramp) == 4 and {nodes[i]['name'] for i in ramp} == RAMP,
            'Expected four factory cargo clips and four additional ramp items')
    for clip in doc['animations']:
        if clip.get('name') not in GROUPS:
            require(not any(c['target'].get('node') in seen for c in clip['channels']),
                    'Cargo shares a track with another animation')
    return found, ramp


class Append:
    """Copy tightly packed accessors into one aircraft buffer. Retain original indices."""
    def __init__(self, doc, data):
        self.doc = doc
        self.data = bytearray(data)
        self.cache = {}
        self.materials = {}

    def accessor(self, source, index, lift=0., forward=0.):
        src, raw = source
        key = (id(src), index, lift, forward)
        if key in self.cache:
            return self.cache[key]
        a = deepcopy(src['accessors'][index])
        view = src['bufferViews'][a['bufferView']]
        width = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}[a['type']]
        size = {5123: 2, 5125: 4, 5126: 4}[a['componentType']] * width * a['count']
        require(view['buffer'] == 0 and 'sparse' not in a and 'byteStride' not in view
                and a.get('byteOffset', 0) == 0 and size == view['byteLength'], 'Unexpected accessor format')
        start = view.get('byteOffset', 0)
        block = bytearray(raw[start:start+size])
        require(len(block) == size, 'Truncated source buffer')
        for axis, delta in ((1, lift), (2, forward)):
            if not delta:
                continue
            require(width == 3 and a['componentType'] == 5126, 'Expected VEC3 positions')
            for j in range(4 * axis, size, 12):
                struct.pack_into('<f', block, j, struct.unpack_from('<f', block, j)[0] + delta)
            for keyname in ('min', 'max'):
                a[keyname][axis] = struct.unpack('<f', struct.pack('<f', a[keyname][axis] + delta))[0]
        self.data.extend(bytes(-len(self.data) % 4))
        a['bufferView'] = len(self.doc['bufferViews'])
        self.doc['bufferViews'].append(dict(buffer=0, byteOffset=len(self.data), byteLength=size))
        self.data.extend(block)
        self.cache[key] = len(self.doc['accessors'])
        self.doc['accessors'].append(a)
        return self.cache[key]

    def add_mesh(self, truck, name, lift):
        src = truck[0]
        air = name.startswith('A22_Load_')
        source_name = name.replace('A22_Load_', 'A22_')
        node, = (n for n in src['nodes'] if n.get('name') == source_name)
        require(not {'scale', 'rotation', 'matrix', 'skin'} & node.keys(), f'Unexpected transform on {name}')
        mesh = deepcopy(src['meshes'][node['mesh']])
        require(mesh['name'] == name, f'Unexpected mesh on {source_name}')
        mesh['name'] = 'Tunner_' + name
        bounds = []
        for p in mesh['primitives']:
            attrs = p['attributes']
            require({'POSITION', 'NORMAL'} == attrs.keys() and 'targets' not in p and p.get('mode', 4) == 4,
                    f'Unexpected primitive on {name}')
            bounds.append(src['accessors'][attrs['POSITION']])
            p['indices'] = self.accessor(truck, p['indices'])
            attrs['NORMAL'] = self.accessor(truck, attrs['NORMAL'])
            attrs['POSITION'] = self.accessor(truck, attrs['POSITION'], lift,
                                              ISU_CENTER if name.startswith('ISU_') else 0.)
            # Each vehicle glTF has its own material index space.
            mat = (id(src), p['material'])
            if mat not in self.materials:
                m = deepcopy(src['materials'][p['material']])
                require('Texture' not in json.dumps(m), 'Expected self-contained Tunner materials')
                m['name'] = 'Tunner_' + m['name']
                self.materials[mat] = len(self.doc['materials'])
                self.doc['materials'].append(m)
            p['material'] = self.materials[mat]
        lo, hi = ([fn(a[k][axis] for a in bounds) for axis in range(3)]
                  for fn, k in ((min, 'min'), (max, 'max')))
        if air:
            dims = (-.63243, 0, -.63243, .63243, A22_HEIGHTS[int(name[-1])-1], .63243)
            require(max(abs(v-w) for v,w in zip(lo+hi, dims)) < .0001, f'Unexpected {name} bounds')
        else:
            require(-.97 <= lo[0] < -.8 and .8 < hi[0] <= .97 and abs(lo[1]) < .001
                    and 1 < hi[1] < 2.4 and -1.18 <= lo[2] < -1 and 1 < hi[2] <= 1.18,
                    f'Unexpected envelope on {name}: {lo}, {hi}')
        self.doc['meshes'].append(mesh)
        return len(self.doc['meshes']) - 1

    def save(self, path, stem):
        self.data.extend(bytes(-len(self.data) % 4))
        self.doc['buffers'][0]['byteLength'] = len(self.data)
        (path / (stem + '.bin')).write_bytes(self.data)
        text = json.dumps(self.doc, indent=4, separators=(',', ' : '), allow_nan=False)
        (path / (stem + '.gltf')).write_bytes((text + '\n').encode('utf8'))


def airdrop_slots(factory):
    """Use the source pivot hierarchy, independent of Blender's numeric suffixes."""
    nodes = factory['nodes']
    pivot, = (i for i,n in enumerate(nodes) if n['name'] == 'Airdrop_Pivot')
    clip, = (a for a in factory['animations'] if a['name'] == 'AIRDROP_HUMMER')
    targets = {(c['target']['node'], c['target']['path']) for c in clip['channels']}
    slots = []
    for row in nodes[pivot]['children']:
        body, = nodes[row]['children']
        require(nodes[body]['name'].startswith('A22_Pallet'), 'Expected the A-22 source hierarchy')
        helper, = (j for j in nodes[body]['children'] if nodes[j]['name'].startswith('Chute_helper'))
        pack, = (j for j in nodes[body]['children'] if nodes[j]['name'].startswith('Plane.'))
        chute, = nodes[helper]['children']
        require(nodes[chute]['name'].startswith('Parachute') and
                {(row, 'translation'), (row, 'rotation'), (body, 'translation'), (pack, 'scale'),
                 (helper, 'rotation'), (helper, 'scale')} <= targets, 'Unexpected A-22 clip')
        xyz = tuple(sum(nodes[k]['translation'][axis] for k in (pivot, row, body)) for axis in range(3))
        slots.append((xyz, body, pack, chute))
    require(len(slots) == 22 and len(targets) == len(clip['channels']) == 132,
            'Expected 22 animated bundles and 132 animation channels')
    slots.sort(key=lambda s: (-round(s[0][2], 4), -s[0][0]))
    for j, ((x,y,z), body, pack, chute) in enumerate(slots):
        require(abs(x-(-.866355 if j%2 else .866355)) < .0001 and abs(z-A22_ROWS[j//2]) < .0001
                and abs(y+A22_BASE-FLOOR) < .005, f'Unexpected A-22 position {j+1}')
    return pivot, clip, slots


def distant_airdrop(out, high, pivot, clip):
    """Carry the stock A-22 motion into the distant model's placeholder group.

    Only the 4.7.0 placeholder is accepted. Retain the distant pivot for AC_Bank
    and the Main_Anim node index for Last_humvee_Pos. Do not touch other modes.
    """
    doc, near = out.doc, high[0]['nodes']
    far = doc['nodes']
    far_ids = {n['name']:i for i,n in enumerate(far)}
    root = far_ids['Airdrop_Pivot']

    def children(tree, i):
        for j in tree[i].get('children', ()):
            yield j
            yield from children(tree, j)

    old = set(children(far, root))
    src = list(children(near, pivot))
    require(len(old) == 24 and len(src) == 110 and len(far[root]['children']) == 6 and
            sum(far[i]['name'].startswith('HMMWV') for i in old) == 6 and
            far[root]['translation'] == near[pivot]['translation'], 'Unexpected distant airdrop group')
    previous, = (a for a in doc['animations'] if a['name'] == clip['name'])
    require(len(previous['channels']) == 72 and {c['target']['node'] for c in previous['channels']} == old,
            'Distant animation includes unrelated objects')
    for a in doc['animations']:
        if a is not previous:
            for c in a['channels']:
                i = c['target']['node']
                require(i not in old or (a['name'] == 'Last_humvee_Pos' and i == far_ids['Main_Anim']),
                        'Unrelated animation uses a placeholder node')

    # The seventh distant placeholder is a door child with its own scale
    # track. Keep the track and anchor but retire its visual. The near group
    # owns Main_Anim.006 so its original visibility gate must follow that ID.
    anchor = far[far_ids['Main_Anim.006']]
    extra, = anchor['children']
    require(far[extra]['name'] == 'HMMWV.006' and extra not in old and not far[extra].get('children'),
            'Unexpected ramp placeholder')
    del far[extra]['mesh']
    anchor['name'] = anchor['extensions']['ASOBO_unique_id']['id'] = 'Tunner_Legacy_Ramp_Anchor'

    # Reuse existing node indices, appending only the additional A-22 nodes.
    remap = {i:far_ids[near[i]['name']] for i in src if far_ids.get(near[i]['name']) in old}
    spare = sorted(old - set(remap.values()))
    for i in src:
        if i not in remap:
            if spare:
                remap[i] = spare.pop()
            else:
                remap[i] = len(far)
                far.append({})
    for i in [pivot, *src]:
        if i != pivot:
            far[remap[i]] = deepcopy(near[i])
        if near[i].get('children'):
            far[remap.get(i, root)]['children'] = [remap[j] for j in near[i]['children']]
    rebuilt = deepcopy(clip)
    for c in rebuilt['channels']:
        c['target']['node'] = remap[c['target']['node']]
    for sampler in rebuilt['samplers']:
        for side in ('input','output'):
            sampler[side] = out.accessor(high, sampler[side])
    doc['animations'][doc['animations'].index(previous)] = rebuilt
    return remap


def add_airdrop(out, high, vehicle, far):
    factory = high[0]
    pivot, clip, slots = airdrop_slots(factory)
    nodes = out.doc['nodes']
    remap = distant_airdrop(out, high, pivot, clip) if far else {}
    loads, chutes = {}, {}
    mats = {m['name']:i for i,m in enumerate(out.doc['materials'])}
    for j, (_, body, pack, chute) in enumerate(slots):
        variant = j % 6
        if variant not in loads:
            loads[variant] = out.add_mesh(vehicle, 'A22_Load_'+str(variant+1), A22_BASE)
        nodes[remap.get(body, body)]['mesh'] = loads[variant]
        # The authored loads already include their packs. Leave the stock
        # animated pack anchor empty so a second pack cannot float above one.
        del nodes[remap.get(pack, pack)]['mesh']

        # Offset the canopy mesh in its animated helper's local space. The
        # original helper rotation/scale and trajectory tracks stay unchanged.
        original = factory['nodes'][chute]['mesh']
        key = original, variant
        if key not in chutes:
            mesh = deepcopy(factory['meshes'][original])
            mesh['name'] = f'Tunner_Chute_{original}_{variant+1}'
            lift = A22_HEIGHTS[variant] + A22_BASE - 1.73
            for p in mesh['primitives']:
                if far:
                    mat = factory['materials'][p['material']]['name']
                    p['material'] = mats[{'ADS_Cargo':'Para Canvas', 'String':'Para Rope'}[mat]]
                    p['indices'] = out.accessor(high, p['indices'])
                for attr, index in p['attributes'].items():
                    if attr == 'POSITION':
                        p['attributes'][attr] = out.accessor(high, index, lift)
                    elif far:
                        p['attributes'][attr] = out.accessor(high, index)
            chutes[key] = len(out.doc['meshes'])
            out.doc['meshes'].append(mesh)
        nodes[remap.get(chute, chute)]['mesh'] = chutes[key]
    require(len(loads) == 6, 'Incomplete A-22 set')


def build(source, model, dest, far_lod, a22_model=None):
    high = read(source, 'C17int')
    factory = high[0]
    slots, ramp = groups(factory)
    xml = (source / 'C17INT.xml').read_bytes()
    require(all(name.encode() in xml for name in GROUPS), 'Missing XML visibility gates')
    for far in (False, True):
        stem = 'C17int_LOD01' if far else 'C17int'
        truck = read(model, f'Tunner_LOD0{far_lod}' if far else 'Tunner')
        doc, data = read(source, stem) if far else (deepcopy(factory), high[1])
        out = Append(doc, data)
        nodes = doc['nodes']
        roots = doc['scenes'][doc['scene']]['nodes']
        if far:
            require(not any(a.get('name') in GROUPS for a in doc['animations']), 'Distant cargo already present')
            names = {n.get('name') for n in nodes}
        else:
            # Leave the empty anchors in place. No changes to door children or unrelated node indices.
            for i in ramp:
                del nodes[i]['mesh']
        mapped, meshes = {}, {}
        for group, indices in slots.items():
            for k, i in enumerate(indices, 1):
                name = GROUPS[group][0] + '_' + str(k)
                node = factory['nodes'][i]
                if far:
                    require(node['name'] not in names, 'Unexpected existing low-detail node')
                    j = len(nodes)
                    nodes.append(deepcopy(node))
                    roots.append(j)
                else:
                    j = i
                mapped[i] = j
                if name not in meshes:
                    meshes[name] = out.add_mesh(truck, name, FLOOR - node['translation'][1])
                nodes[j]['mesh'] = meshes[name]
        for ai, original in enumerate(factory['animations']):
            if original.get('name') not in GROUPS:
                continue
            clip = dict(name=original['name'], channels=[], samplers=[])
            for c in original['channels']:
                i = c['target']['node']
                if i in ramp:
                    continue
                sampler = deepcopy(original['samplers'][c['sampler']])
                if far:
                    for side in ('input', 'output'):
                        sampler[side] = out.accessor(high, sampler[side])
                clip['channels'].append(dict(sampler=len(clip['samplers']),
                                             target=dict(node=mapped[i], path='rotation')))
                clip['samplers'].append(sampler)
            if far:
                doc['animations'].append(clip)
            else:
                doc['animations'][ai] = clip
        require(len(meshes) == 12 and len(mapped) == 24, 'Incomplete payload replacement')
        if a22_model is not None:
            vehicle = read(a22_model, f'A22_LOD0{far_lod}' if far else 'A22')
            add_airdrop(out, high, vehicle, far)
        # The SDK rejects unused meshes, even if they remain as original binary data.
        # Re-index geometry only. All animation and joint targets use node IDs.
        used=sorted({n['mesh'] for n in nodes if 'mesh' in n})
        mesh_ids={old:i for i,old in enumerate(used)}
        for n in nodes:
            if 'mesh' in n:
                n['mesh']=mesh_ids[n['mesh']]
        doc['meshes']=[doc['meshes'][i] for i in used]
        out.save(dest, stem)
        status = '22 A-22s' if a22_model is not None else 'stock airdrop'
        print(f'{stem}: 24 static slots, {status}, {len(out.data)-len(data):,} bytes added')
    (dest / 'C17INT.xml').write_bytes(xml)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('source', type=Path, help='Uncompiled Delta C-17 4.7.0 MODEL directory')
    parser.add_argument('destination', type=Path, help='New, separate directory')
    parser.add_argument('--model', type=Path, default=DEFAULT, help='Uncompiled Tunner glTF directory')
    parser.add_argument('--a22-model', type=Path, help='Uncompiled A22 glTF directory (normally next to the Tunner)')
    parser.add_argument('--stock-airdrop', action='store_true', help='Retain the original airdrop visuals in both LODs')
    parser.add_argument('--far-lod', type=int, choices=(1, 2), default=2)
    args = parser.parse_args()
    src, dst, model = (p.resolve() for p in (args.source, args.destination, args.model))
    a22 = None if args.stock_airdrop else (args.a22_model or model.parents[1]/'RR_Tunner60K_A22/model').resolve()
    require(a22 is None or not dst.is_relative_to(a22), 'Choose an output directory outside the A-22 model')
    require(not dst.exists() and not dst.is_relative_to(src) and not dst.is_relative_to(model),
            'Choose a new output directory outside either source')
    require(not any(s.lower().startswith('community') for s in dst.parts), 'Do not write into Community')
    dst.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=dst.parent) as tmp:
        stage = Path(tmp) / 'MODEL'
        stage.mkdir()
        build(src, model, stage, args.far_lod, a22)
        stage.rename(dst)


if __name__ == '__main__':
    main()
