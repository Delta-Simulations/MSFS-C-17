"""Small local fairing and door adjustments in the shut aircraft coordinates."""

import numpy as np
from model import transform, unit


def smooth(t):
    t = np.clip(t, 0, 1)
    return t * t * (3 - 2 * t)


def offsets(p, node):
    x, y, z = p.T
    a = abs(x)
    h = np.zeros_like(p)
    if node in (41, 355, 91):
        # The aft seam is concentric in the stowed pose. The same correction
        # on the pod and on each reinforcement keeps the shut edges together.
        # The local radial direction becomes downward as the doors swing out.
        arc = np.clip((-z - 3.81) / 0.831, 0, 1) ** 1.82
        decay = smooth((z + 5.26) / 0.61)
        profile = (
            smooth((a - 4.05) / 0.30) * smooth((y + 2.79) / 0.48) * smooth((-y - 1.77) / 0.464)
        )
        h[:, 0] = -np.sign(x) * 0.055 * arc * decay * profile
    if node in (43, 353):
        # Give the two forward tread shoulders a shallow press in the inner
        # door. Keep the hinge line, center seam and door perimeter fixed.
        cut = smooth((a - 2.78) / 0.22) * smooth((3.39 - a) / 0.20)
        fade = smooth((z + 2.42) / 0.94) * smooth((1.68 - z) / 0.74)
        h[:, 1] = -0.0165 * cut * fade * smooth((-y - 2.65) / 0.17)
    return h


def form(m, j, v):
    if j not in (41, 355, 43, 353, 91):
        return v
    W = m.pose(0)(j)
    A = W[:3, :3]
    p = transform(v["p"].astype(float), W)
    d = offsets(p, j)
    mask = np.linalg.norm(d, axis=1) > 1.0e-8
    q = p[mask]
    if not len(q):
        return v
    out = v.copy()
    # Derivatives take normals and tangents around the same changing arc
    # as the positions. UVs and original livery/material indices stay put.
    dx = 0.0004
    jac = np.stack(
        [(offsets(q + u * dx, j) - offsets(q - u * dx, j)) / (2 * dx) for u in np.eye(3)],
        axis=2,
    )
    B = np.linalg.inv(A) @ (np.eye(3) + jac) @ A
    assert np.linalg.det(B).min() > 0.45
    out["p"][mask] = v["p"][mask] + d[mask] @ np.linalg.inv(A).T
    for key, rot in [("n", np.linalg.inv(B).transpose(0, 2, 1)), ("t", B)]:
        vec = v[key][mask, :3].astype(float)
        out[key][mask, :3] = np.rint(unit(np.einsum("ijk,ik->ij", rot, vec)) * 127)
    return out


def pod(m):
    v, t, mt = m.unpack(91)
    return form(m, 91, v), [(k, t[mt == k]) for k in (2, m.material("RR17_BAY"))], None
