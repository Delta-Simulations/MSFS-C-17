"""Retain the painted skins and remap exposed gear metal to the shared atlas."""

import numpy as np
from model import transform, unit
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components


def clusters(p, t):
    key, flat = np.unique(np.round(p, 5), axis=0, return_inverse=True)
    ia, ib, ic = flat.ravel()[t].T
    x = np.r_[ia, ib, ic]
    y = np.r_[ib, ic, ia]
    a = coo_matrix((np.ones_like(x), (x, y)), shape=(len(key),) * 2)
    _, labels = connected_components(a, directed=False)
    return labels[ia]


# Only isolated metal nodes are re-finished. The exterior skins, wheels,
# inspection lights, painted markings and original motion tracks are excluded.
NOSE = {33, 36, 47, 49, 50, 51, 52, 55, 56, 57, 58, 59, 60}
# 62-65 include the exterior of the upper pod doors, retaining their livery.
MAIN = {40, 42, 352, 354, 503, 532}
TRUCKS = (
    (476, 477, 478, 479, 484, 485, 486, 487, 488),
    (489, 490, 491, 492, 498, 499, 500, 501, 502),
    (505, 506, 507, 508, 513, 514, 515, 516, 517),
    (518, 519, 520, 521, 527, 528, 529, 530, 531),
)
METAL = sorted(NOSE | MAIN | set(sum(TRUCKS, ())))
DOORS = (30, 31, 34, 38, 41, 43, 353, 355)
IDS = METAL + list(DOORS)


def finish(i, xyz, t):
    # Identify welded subassemblies independently of mirrored vertex ordering.
    group = clusters(xyz, t)
    size = np.bincount(group)[group]
    out = np.zeros(len(t), int)
    if i in (33, 36, 40, 42, 352, 354):
        out[:] = 2
    if i in (51, 52, 58, 49):
        out[size <= 100] = 2
    if i in (50, 59):
        out[size < 352] = 2
        out[size == 96] = 3
        out[size < 31] = 7
    if i == 55:
        out[xyz[t, 1].mean(1) > -2.871] = 6
        out[size == 48] = 3
    if i in (56, 57):
        out[:] = 6
    if i == 60:
        out[np.isin(size, [120, 152])] = 3
        out[size == 12] = 5
        out[size == 24] = 2
    if i in (503, 532):
        out[size == 80] = 1
        out[size < 80] = 3
    for truck in TRUCKS:
        if i not in truck:
            continue
        k = truck.index(i)
        if k == 1:
            out[size == 36] = 2
        if k == 4:
            out[:] = 3
            out[size == 337] = 7
            out[size == 96] = 2
            out[size < 60] = 7
        if k == 5:
            out[size == 10] = 3
        if k == 6:
            out[:] = 6
        if k == 7:
            out[:] = 4
            out[size == 432] = 1
            out[size == 280] = 0
            out[size < 50] = 3
        if k == 8:
            out[size == 65] = 1
    return out


def dress(m, i, W):
    v, t, mt = m.unpack(i)
    material = m.material("RR17_BAY")
    if i in DOORS:
        keep, take = door_groups(m, i)
        f = t[take]
        # Previous interior coating and all exterior VTX records are unchanged.
        # Use the inward faces of the frame to build a new metal chart.
        q = transform(v["p"], W(i))
        nv, ranges, _ = map_finish(v, f, q, np.full(len(f), 1, int), material)
        return (
            np.concatenate([v, nv]),
            [(2, t[keep]), (material, np.vstack((t[mt == material], ranges[0][1] + len(v))))],
            None,
        )
    assert np.all(mt == 2) and len(m.mesh(i)["primitives"]) == 1
    xyz = transform(v["p"], W(i))
    return map_finish(v, t, xyz, finish(i, xyz, t), material)


def door_groups(m, i):
    # Identify only inward faces by comparing the folded and extended shell.
    from doorparts import _panels

    def normals(W):
        p, _, t, _, mt = m.geo(i, W)
        a, b, c = p[t].transpose(1, 0, 2)
        return unit(np.cross(b - a, c - a)), mt

    W = m.pose(200)
    ref = np.vstack([s.normals for s in _panels(m, i, W)])
    n, mt = normals(W)
    up, _ = normals(m.pose(0))
    take = (mt == 2) & (up[:, 1] > 0.02) & ((n @ ref.T).max(1) > 0.95)
    assert take.sum() >= 30
    return (mt == 2) & ~take, take


def map_finish(v, t, xyz, cell, material):
    # Box projection in aircraft coordinates in metres. Use separate charts
    # for each plane and finish. Preserve smooth shading on cylinder splits.
    tri = xyz[t]
    a, b, c = tri.transpose(1, 0, 2)
    axis = np.abs(np.cross(b - a, c - a)).argmax(1)
    code = cell * 3 + axis
    corner = np.empty((len(t), 3, 2))
    planes = [(2, 1), (0, 2), (0, 1)]
    for k in np.unique(code):
        take = k == code
        pr = tri[take][:, :, planes[k % 3]]
        low = pr.min((0, 1))
        high = pr.max((0, 1))
        corner[take] = 0.5 + ((pr - (high + low) * 0.5) * [1, -1]) / max(
            0.26, (high - low).max()
        )

    # Preserve texture area for thin pins at half-float resolution.
    def atlas():
        return (
            ((np.stack([cell % 4, cell // 4], axis=1)[:, None] + 0.0625 + 0.875 * corner) / 4)
            .astype("<f2")
            .astype(float)
        )

    uv = atlas()

    def singular(uv):
        return np.abs(np.linalg.det(uv[:, 1:] - uv[:, :1])) < 1e-12

    weak = singular(uv)
    corner[weak] = [[0.45, 0.45], [0.55, 0.45], [0.45, 0.55]]
    uv = atlas()
    assert not singular(uv).any()
    # Rebuild tangent axes from the mapped faces, retaining native vertex
    # normals and material-independent geometry, including all articulation.
    local = v["p"][t].astype(float)
    basis = np.linalg.solve(uv[:, 1:] - uv[:, :1], local[:, 1:] - local[:, :1])
    corners = v[t].copy()
    n = unit(corners["n"][:, :, :3].astype(float))
    U, V = unit(basis).transpose(1, 0, 2)
    tangent = U[:, None] - n * np.sum(n * U[:, None], axis=2, keepdims=True)
    inv = np.linalg.norm(tangent, axis=2) < 1e-6
    tangent[inv] = np.cross(n[inv], np.eye(3)[np.abs(n[inv]).argmin(1)])
    tangent = unit(tangent)
    handed = np.sum(np.cross(n, tangent) * V[:, None], axis=2)
    corners["t"][:, :, :3] = np.rint(tangent * 127)
    corners["t"][:, :, 3] = np.where(handed < 0, -127, 127)
    corners["uv"] = corners["u1"] = uv
    # Contact patina is local to the metal casting. Vary intensity slowly
    # around the joints, without altering the painted exterior or tire maps.
    y = tri[:, :, 1]
    depth = 0.11 * np.exp(-(((y + 2.37) / 0.065) ** 2)) + 0.14 * np.exp(
        -(((y + 3.10) / 0.11) ** 2)
    )
    weight = np.where(np.isin(cell, [0, 1, 3, 4, 7]), 1.0, 0.25)
    corners["color"][:, :, :3] = (1 - depth * weight[:, None])[:, :, None]
    verts, f = np.unique(corners.reshape(-1), return_inverse=True)
    return verts, [(material, f.reshape(-1, 3))], None
