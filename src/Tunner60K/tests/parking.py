"""Sweep the two independent Tunners on a level apron, in metres.

Run python tests/parking.py [path/to/PackageSources] after export. This is a
geometry test. tests/wasm.cjs separately exercises timing and vehicle feedback.
"""
from itertools import product
import json
import math
from pathlib import Path
import struct
import sys

# Vehicles start parallel. Each row contains right offset, lane change and travel.
LEAD = (4.25, 29., 39.5)
REAR = (-4.25, 19.2, 24.2)
PARK, LIP = -61., -13.718
STEP = .005


def check(ok, message):
    if not ok:
        raise ValueError(message)


def footprint(path):
    """Bound all loaded truck meshes, including any wheel angle and lift pose."""
    doc = json.loads(path.read_bytes())
    buf = path.with_suffix('.bin').read_bytes()
    nodes = doc['nodes']

    def values(index):
        ac = doc['accessors'][index]
        v = doc['bufferViews'][ac['bufferView']]
        fmt = struct.Struct('<3f' if ac['type'] == 'VEC3' else '<4f')
        check(ac['componentType'] == 5126 and v.get('byteStride', fmt.size) == fmt.size,
              'Expected tightly packed source floats')
        off = v.get('byteOffset', 0) + ac.get('byteOffset', 0)
        return fmt.iter_unpack(memoryview(buf)[off:off+ac['count']*fmt.size])

    lift = {}
    for clip in doc['animations']:
        if not clip['name'].endswith('Elevate'):
            continue
        for channel in clip['channels']:
            target = channel['target']
            output = clip['samplers'][channel['sampler']]['output']
            lift[target['node'], target['path']] = list(values(output))

    corners, wheels, plates = [], 0, 0

    def walk(i, x=0., z=0.):
        nonlocal wheels, plates
        n = nodes[i]
        name = n['name'].removeprefix('Rear_')
        t = n.get('translation', (0.,)*3)
        check('matrix' not in n and ('mesh' in n or not {'rotation', 'scale'}.intersection(n)), name)
        for child in n.get('children', []):
            walk(child, x+t[0], z+t[2])
        if 'mesh' not in n:
            return
        mins, maxs = [], []
        for primitive in doc['meshes'][n['mesh']]['primitives']:
            ac = doc['accessors'][primitive['attributes']['POSITION']]
            mins.append(ac['min'])
            maxs.append(ac['max'])
        lo = tuple(map(min, zip(*mins)))
        hi = tuple(map(max, zip(*maxs)))
        if name.startswith('WHEEL_'):
            wheels += 1
            # Steering and axle rotation preserve distance from this pivot.
            radius = max(math.hypot(*p) for pr in doc['meshes'][n['mesh']]['primitives']
                         for p in values(pr['attributes']['POSITION']))
            corners.extend(product((x+t[0]-radius, x+t[0]+radius), (z+t[2]-radius, z+t[2]+radius)))
        elif 'rotation' in n or 'scale' in n:
            # All lift joints turn about X. Bound the full arc with the
            # largest axial scale and the extreme translations of the joint.
            turns = lift.get((i, 'rotation'), [n['rotation']])
            check(all(abs(q[1])+abs(q[2]) < 1e-6 for q in turns), name)
            scales = lift.get((i, 'scale'), [n['scale']])
            extent = [max(map(abs, s))*max(abs(a), abs(b)) for s, a, b in zip(zip(*scales), lo, hi)]
            radius = math.hypot(*extent[1:])
            for u, _, w in lift.get((i, 'translation'), [t]):
                corners.extend(product((x+u-extent[0], x+u+extent[0]), (z+w-radius, z+w+radius)))
        else:
            # At rest the bridge is retracted. Bound both cargo options
            # regardless of which one the visibility animation selects.
            plates += name == 'BridgePlate'
            corners.extend(product((x+t[0]+lo[0], x+t[0]+hi[0]), (z+t[2]+lo[2], z+t[2]+hi[2])))

    walk(0)
    check(wheels == 10 and plates == 1, f'{path.name} must contain one vehicle')
    return [(-left, forward) for left, forward in corners]


def pose(box, route, d):
    x, change, _ = route
    u = min(1., d/change)
    angle = math.atan(-30*x*u**2*(1-u)**2/change)
    offset = x*(1-u**3*(10-15*u+6*u*u))
    c, s = math.cos(angle), math.sin(angle)
    points = [(offset+r*c+f*s, PARK+d-r*s+f*c) for r, f in box]
    return points, ((1., 0.), (0., 1.), (c, -s), (s, c))


def separation(a, b, axes):
    """Largest separating-axis gap is a lower bound on Euclidean distance."""
    best = -math.inf
    for x, z in axes:
        p = [x*r+z*f for r, f in a]
        q = [x*r+z*f for r, f in b]
        best = max(best, min(p)-max(q), min(q)-max(p))
    return best


def sweep(box, route, fixed):
    # Every distance is within half a step of a sample. Bound motion between
    # samples by centre velocity plus corner radius times heading derivative.
    # The quintic smoothstep's derivative has maximum 1.875 and its second
    # derivative is bounded by 10/sqrt(3). Heading is atan(lateral slope).
    x, length, distance = route
    radius = max(math.hypot(*p) for p in box)
    speed = math.hypot(1., 1.875*x/length) + radius*10*abs(x)/(math.sqrt(3)*length**2)
    count = math.ceil(distance/STEP)
    margin = speed*distance/(2*count)
    gap = ramp = math.inf
    width = behind = 0.
    for i in range(count+1):
        moving, axes = pose(box, route, i*distance/count)
        gap = min(gap, separation(moving, fixed, axes))
        for r, f in moving:
            ramp = min(ramp, LIP-f)
            width = max(width, abs(r))
            behind = max(behind, -f)
    return gap-margin, ramp-margin, width+margin, behind+margin


def validate(root):
    vehicles = root/'SimObjects/GroundVehicles'
    # Union all LODs and variants so either truck may change detail mid-turn.
    points = [p for name in ('Lead', 'Rear', 'A22', 'A22_Rear')
              for suffix in ('', '_LOD01', '_LOD02')
              for p in footprint(vehicles/('RR_Tunner60K_'+name)/'model'/(name+suffix+'.gltf'))]
    box = list(product(*[(min(axis), max(axis)) for axis in zip(*points)]))
    start, axes = pose(box, LEAD, 0.)
    other, _ = pose(box, REAR, 0.)
    docked, _ = pose(box, LEAD, LEAD[2])
    parked = separation(start, other, axes)
    # Departure traverses these exact same poses in reverse order.
    a = sweep(box, LEAD, other)
    b = sweep(box, REAR, docked)
    check(parked > 2.5 and a[0] > 2., 'Insufficient room beside the parked follower')
    check(b[0] > .20, 'Follower crowds the docked lead truck')
    check(min(a[1], b[1]) > .20, 'Truck crowds the ramp before bridge extension')
    return dict(parked_gap_m=parked, lead_gap_m=a[0], follower_gap_m=b[0],
                ramp_gap_m=min(a[1], b[1]), each_side_m=max(a[2], b[2]), aft_m=max(a[3], b[3]))


if __name__ == '__main__':
    source = Path(sys.argv[1]) if len(sys.argv) > 1 else Path(__file__).resolve().parents[3]/'PackageSources'
    print(json.dumps({k: round(v, 4) for k, v in validate(source).items()}, indent=2))
