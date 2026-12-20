"""Open only the two air-deflector pockets in Delta's optimized body skin.

No walls or hardware are added here. rim() returns the ordered contour where
the opening meets the source triangle edges, ready to use for those walls.
"""
from functools import lru_cache

import numpy as np
import shapely as sh

from delta_mesh import matrices, raw, read
import plan


# MSFS stores UVs and vertex colours as IEEE half floats in this VTX format.
VTX = np.dtype([
    ('POSITION', '<3f'), ('TANGENT', '4i1'), ('NORMAL', '4i1'),
    ('TEXCOORD_0', '<2e'), ('TEXCOORD_1', '<2e'), ('COLOR_0', '<4e'),
])
BODY = 74
NODE = 91


def _source(g, blob):
    assert g['nodes'][NODE]['mesh'] == BODY
    assert sum(n.get('mesh') == BODY for n in g['nodes']) == 1
    prim, = g['meshes'][BODY]['primitives']
    opt = prim['extras']['ASOBO_primitive']
    assert opt['VertexType'] == 'VTX' and opt['VertexVersion'] == 2
    assert prim['mode'] == 4 and prim['material'] == 2
    assert not opt.get('StartIndex') and not opt.get('BaseVertexIndex')
    attrs = prim['attributes']
    pos = g['accessors'][attrs['POSITION']]
    view = g['bufferViews'][pos['bufferView']]
    assert view['byteStride'] == VTX.itemsize == 36 and view['buffer'] == 0
    assert set(attrs) == set(VTX.names)
    for semantic, ref in attrs.items():
        a = g['accessors'][ref]
        assert a['count'] == pos['count'] and a['bufferView'] == pos['bufferView']
        assert a['byteOffset'] == pos['byteOffset'] + VTX.fields[semantic][1]
    start = view.get('byteOffset', 0) + pos['byteOffset']
    verts = np.frombuffer(blob, VTX, count=pos['count'], offset=start).copy()
    assert g['accessors'][prim['indices']]['componentType'] == 5123
    faces = raw(g, blob, prim['indices'], '<H', 1).reshape(-1, 3).copy()
    assert len(faces) == opt['PrimitiveCount'] and faces.max() < len(verts)
    transform = matrices(g, blob)[NODE]
    world = verts['POSITION'] @ transform[:3, :3].T + transform[:3, 3]
    return verts, faces, world


def _opening():
    # Imported lazily so the panel builder can use rim() in turn.
    from deflector import outline
    return sh.orient_polygons(sh.Polygon(outline()).buffer(-.012, quad_segs=4))


def _clip(world, faces, sign):
    """Map affected face IDs to oriented triangles in the (Z,Y) plane."""
    assert sign in (1, -1)
    poly = _opening()
    assert poly.is_valid and poly.geom_type == 'Polygon' and not poly.interiors
    z0, y0, z1, y1 = poly.bounds
    x, y, z = world[faces].transpose(2, 0, 1)
    ids = np.flatnonzero(((sign*x).min(1) > 2.85) &
                         (z.max(1) > z0) & (z.min(1) < z1) &
                         (y.max(1) > y0) & (y.min(1) < y1))
    tris = sh.polygons(world[faces[ids], 2:0:-1])
    covered = sh.intersection(tris, poly)
    areas = sh.area(covered)
    # A fold, second layer, missing coverage or already-cut body must fail.
    assert abs(areas.sum() - poly.area) < 1e-10
    assert sh.union_all(covered).symmetric_difference(poly).area < 1e-10
    touched = areas > 0
    assert np.all(sh.is_ccw(sh.get_exterior_ring(tris[touched])) == (sign == 1))
    pieces = {}
    for face, tri in zip(ids[touched], tris[touched]):
        outside = tri.difference(poly)
        parts = sh.get_parts(sh.constrained_delaunay_triangles(outside))
        # Preserve the actual MSFS winding on this side, including reflection.
        parts = sh.orient_polygons(parts, exterior_cw=(sign == -1))
        assert abs(sh.area(parts).sum() - outside.area) < 1e-11
        assert sh.area(sh.intersection(parts, poly)).sum() < 1e-11
        pieces[int(face)] = sh.get_coordinates(parts).reshape(-1, 4, 2)[:, :3]
    return pieces


@lru_cache(maxsize=1)
def _clean_skin():
    _, faces, world = _source(*read(plan.baseline_model()))
    return world, faces


def rim(sign):
    """CCW (Z,Y) perimeter, no repeated endpoint; includes every mesh crossing."""
    poly = _opening()
    pieces = _clip(*_clean_skin(), sign)
    coords = np.concatenate(list(pieces.values())).reshape(-1, 2)
    coords = coords[sh.distance(sh.points(coords), poly.exterior) < 1e-10]
    _, idx = np.unique(coords.round(10), axis=0, return_index=True)
    points = coords[idx]
    order = sh.line_locate_point(poly.exterior, sh.points(points)).argsort()
    result = points[order]
    assert sh.Polygon(result).symmetric_difference(poly).area < 1e-10
    return result


def _split(verts, faces, world, pieces):
    """Interpolate in each source face. Never weld across a texture seam."""
    extra = []
    lookup = {}
    replacements = []
    for face, triangles in pieces.items():
        if not len(triangles):
            continue
        src = faces[face]
        xy = world[src, 2:0:-1]
        uv = triangles.reshape(-1, 2)
        weights = np.linalg.solve(np.c_[xy, np.ones(3)].T,
                                  np.c_[uv, np.ones(len(uv))].T).T
        assert weights.min() >= -1e-9 and weights.max() <= 1 + 1e-9
        for point, w in zip(uv, weights):
            keep = w > 1e-10
            if keep.sum() == 1:
                replacements.append(int(src[w.argmax()]))
                continue
            # A shared edge at a UV split has distinct source vertex IDs.
            key = (tuple(sorted(src[keep])), *point.round(10))
            if key not in lookup:
                w = np.where(keep, w, 0.)
                w /= w.sum()
                record = np.zeros((), dtype=VTX)
                for name in VTX.names:
                    data = verts[name][src]
                    value = w @ data
                    if name in ('TANGENT', 'NORMAL'):
                        assert np.all(data[:, 3] == data[0, 3])
                        value[:3] *= 127 / np.linalg.norm(value[:3])
                        value = np.rint(value)
                    assert np.isfinite(value).all()
                    record[name] = value
                lookup[key] = len(verts) + len(extra)
                extra.append(record)
            replacements.append(lookup[key])
    combined = np.concatenate([verts, np.array(extra, dtype=VTX)])
    assert len(combined) <= 65535
    unchanged = np.delete(faces, list(pieces), axis=0)
    newfaces = np.asarray(replacements, dtype='<u2').reshape(-1, 3)
    return combined, np.vstack([unchanged, newfaces])


def cut(g, blob):
    """Apply after writer.encode(). Original binary bytes remain untouched."""
    verts, faces, world = _source(g, blob)
    left = _clip(world, faces, 1)
    right = _clip(world, faces, -1)
    assert left.keys().isdisjoint(right)
    v, f = _split(verts, faces, world, left | right)
    if not isinstance(blob, bytearray):
        blob = bytearray(blob)

    def append_view(name, data, target, **extra):
        blob.extend(b'\0' * (-len(blob) % 4))
        view = dict(name=name, buffer=0, byteOffset=len(blob), byteLength=data.nbytes,
                    target=target, **extra)
        blob.extend(data.tobytes())
        g['bufferViews'].append(view)
        return len(g['bufferViews']) - 1

    def accessor(old, view, count, offset, **extra):
        a = dict(g['accessors'][old])
        a.update(name='RR17_Recess_' + a['name'], bufferView=view, count=count,
                 byteOffset=offset, **extra)
        g['accessors'].append(a)
        return len(g['accessors']) - 1

    vi = append_view('RR17_RecessVertexND', v, 34962, byteStride=VTX.itemsize)
    ii = append_view('RR17_RecessIndex', f, 34963)
    prim = g['meshes'][BODY]['primitives'][0]
    for name, old in list(prim['attributes'].items()):
        limits = {}
        if name == 'POSITION':
            limits = dict(min=v[name].min(0).tolist(), max=v[name].max(0).tolist())
        prim['attributes'][name] = accessor(old, vi, len(v), VTX.fields[name][1], **limits)
    prim['indices'] = accessor(prim['indices'], ii, f.size, 0)
    prim['extras']['ASOBO_primitive']['PrimitiveCount'] = len(f)
    blob.extend(b'\0' * (-len(blob) % 4))
    g['buffers'][0]['byteLength'] = len(blob)
    return g, blob
