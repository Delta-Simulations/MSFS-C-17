"""Generate the optional collision-test shell from the two local C-17 models."""
import json
import os
import sys
from pathlib import Path

import numpy as np

from ship import COMMUNITY, PKG, ROOT, save
from clearance import MODEL, PREVIEW


def geometry_reader():
    # Reuse the repository's optimized VTX2 decoder, with the apron pose in
    # place of its default gear-only animation selection.
    sys.path.insert(0, str(ROOT.parents[1] / 'landing-gear/bay'))
    os.environ.update(GEAR_WORK=str(ROOT), GEAR_INPUT=str(COMMUNITY / PKG),
                      GEAR_MODELS='["model/C17.gltf"]')
    from model import Model
    return Model


def posed_model(reader, file):
    model = reader.__new__(reader)
    model.file = COMMUNITY / MODEL / (file + '.gltf')
    model.g = g = json.loads(model.file.read_bytes())
    model.b = (model.file.parent / g['buffers'][0]['uri']).read_bytes()
    model.nodes = g['nodes']
    model.parents = {j: i for i, node in enumerate(model.nodes) for j in node.get('children', [])}
    model.tracks = []
    for animation in g['animations']:
        if animation.get('name') not in ('Ramp_main', 'Ramp_top', 'Ramp_toes', 'l_gear', 'c_gear', 'r_gear'):
            continue
        for channel in animation['channels']:
            sampler = animation['samplers'][channel['sampler']]
            target = channel['target']
            key = target['path']
            times = model.arr(sampler['input'], '<f4') * 24
            values = model.arr(sampler['output'], '<f4', 4 if key == 'rotation' else 3)
            model.tracks.append((target['node'], key, times, values))
    return model


def include(model, i, interior):
    # These node and material filters are specific to the reference airframe.
    if interior:
        return ((3960 <= i <= 5087 or i in (3158, 3159, 3160))
                and i not in (5075, 5076) and 'ADS' not in model.nodes[i]['name'])
    if i in (53, 481, 483, 494, 496, 497, 510, 512, 523, 525, 526):
        return False
    return i >= 660 or any(p['material'] in (2, 6, 7, 9, 10, 12, 13, 67, 68, 69)
                           for p in model.mesh(i)['primitives'])


def build():
    reader = geometry_reader()
    positions, triangles, indices, materials = [], [], [], []
    offset = 0
    for file in ('C17', 'C17int'):
        interior = file == 'C17int'
        model = posed_model(reader, file)
        pose = model.pose(200)
        lookup = {}
        omit = [14, 5, 140, 161, 162, 143, 89, 21, 158, 31] if interior else [4, 5, 7, 10, 12, 13]
        for i, node in enumerate(model.nodes):
            if 'mesh' not in node or not include(model, i, interior):
                continue
            p, _, t, _, mt = model.geo(i, pose)
            for primitive in model.mesh(i)['primitives']:
                info = primitive['extras']['ASOBO_primitive']
                start = info.get('StartIndex', 0) // 3
                t[start:start + info['PrimitiveCount']] += info.get('BaseVertexIndex', 0)
            keep = ~np.isin(mt, omit)
            if not keep.any():
                continue
            t, mt = t[keep], mt[keep]
            remap = np.zeros(mt.max() + 1, dtype=int)
            for key in np.unique(mt):
                if key not in lookup:
                    lookup[key] = len(materials)
                    materials.append({'name': model.g['materials'][key].get('name', 'material')})
                remap[key] = lookup[key]
            positions.append(p.astype('f'))
            triangles.append(t + offset)
            indices.append(remap[mt])
            offset += len(p)

    for index, name in {10:'Invis', 27:'Int_1', 53:'OCCLUDER BOOLS'}.items():
        if materials[index]['name'] != name:
            raise ValueError('Unexpected airframe materials, review geometry filters.')
    if PREVIEW.resolve() != PREVIEW:
        raise ValueError('Refusing a redirected geometry directory.')
    PREVIEW.mkdir(exist_ok=True)
    save(PREVIEW / 'aircraft.json', json.dumps(materials).encode())
    import io
    with io.BytesIO() as data:
        np.savez(data, pos=np.concatenate(positions), tri=np.concatenate(triangles), mat=np.concatenate(indices))
        save(PREVIEW / 'aircraft.npz', data.getvalue())
    print('Cached', sum(map(len, triangles)), 'airframe triangles')


if __name__ == '__main__':
    build()
