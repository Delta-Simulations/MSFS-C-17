"""Surface of revolution of a mounted, inflated C-17 tire. Metres.
The spin axis points towards the observer. Angle zero is twelve o'clock.
"""

import numpy as np


# Outer lip to shoulder. Use the measured maximum airline wheel envelope.
# V is path distance on the sidewall so lettering holds its proportions.
def section(nose=False, full=False):
    R, H, bead, front, back = (
        (0.50754, 0.22295, 0.217, 0.188, 0.188) if nose else (0.57855, 0.25415, 0.249, 0.218, 0.205)
    )

    def side(out):
        rim = front if out else back
        edges = np.array(
            [
                [rim - 0.012, bead - 0.009],
                [rim - 0.003, bead - 0.001],
                [rim, bead + 0.007],
                [rim + 0.005, bead + 0.013],
                [rim + 0.011, bead + 0.022],
                [H * 0.968, R * 0.506],
                [H * 0.992, R * 0.563],
                [H, R * 0.628],
                [H * 0.995, R * 0.693],
                [H * 0.978, R * 0.758],
                [H * 0.95, R * 0.819],
                [H * 0.916, R * 0.873],
                [H * 0.874, R * 0.913],
                [H * 0.833, R * 0.946],
                [H * 0.79, R * 0.9665],
                [H * 0.757, R * 0.978],
                [H * 0.73, R * 0.984],
            ]
        )
        if out and not nose:
            edges[5, 0] = max(edges[5, 0], rim + 0.015)
        if not out and not nose:
            edges[5, 0] = H * 0.937
        delta = np.linalg.norm(np.diff(edges, axis=0), axis=1)
        assert min(delta) > 0.001
        arc = np.r_[0, delta.cumsum()] / delta.sum()
        v = 0.009 + 0.291 * arc
        if out:
            return np.column_stack([edges, v])
        return np.column_stack([-edges[:, 0], edges[:, 1], 1 - v])[::-1]

    half = H * 0.73

    def rib(v, depth=0):
        q = (0.5 - v) / 0.20
        return (half * q, R * (1 - 0.009 * q**2 - 0.007 * q**6) - depth, v)

    strips = [rib(0.319), rib(0.34)]
    # Four straight channels with a small break on both edges, flanks and
    # a radiused floor. Keep the groove present at grazing viewing angles.
    for i, c in enumerate([0.365, 0.455, 0.545, 0.635]):
        for offset, depth in [
            (-0.0065, 0),
            (-0.0049, 0.0007),
            (-0.0031, 0.0084),
            (-0.0021, 0.0098),
            (0.0021, 0.0098),
            (0.0031, 0.0084),
            (0.0049, 0.0007),
            (0.0065, 0),
        ]:
            strips.append(rib(c + offset, depth * (0.90 if nose else 1)))
        if i < 3:
            strips.append(rib(c + 0.045))
    strips.extend((rib(0.66), rib(0.681)))
    profile = np.vstack([side(True), strips, side(False)])
    assert (np.diff(profile[:, 2]) > 0).all()
    if full:
        return profile
    # Retain full width, contact radius and shoulder curvature.
    # Four geometrical edges per channel, with the minute lip supported by the normal map.
    keep = [0, 2, 4, 5, 7, 9, 11, 13, 14, 16, 18]
    rows = (
        keep
        + [19 + i * 9 + d for i in range(4) for d in (0, 3, 4, 7)]
        + [36]
        + [72 - k for k in keep]
    )
    return profile[sorted(rows)]


def build(nose=False, segments=64, phase=0):
    path = section(nose)
    # Unit bisector of adjacent profile tangents gives smooth shoulders and
    # keeps the normal on each small bevel independent of the next rib width.
    ref = section(nose, full=True)
    f = np.diff(ref[:, :2], axis=0)
    f /= np.linalg.norm(f, axis=1)[:, None]
    t = np.vstack([f[0], f[:-1] + f[1:], f[-1]])
    t /= np.linalg.norm(t, axis=1)[:, None]
    row = np.searchsorted(ref[:, 2], path[:, 2])
    t = t[row]
    # Keep the broad tread ribs flat. Blend the deep edges only toward
    # the channel, preventing a rounded shading bulge across each rib.
    for i in range(4):
        start = 19 + 9 * i
        for off in (0, 7):
            j = np.flatnonzero(row == start + off)[0]
            q = (0.5 - path[j, 2]) / 0.2
            slope = np.max(path[:, 1]) * (0.018 * q + 0.042 * q**5) / ref[16, 0]
            t[j] = [-1, slope]
        for off, side in [(3, 1), (4, -1)]:
            t[row == start + off] = [-0.58, -0.815 * side]
    t /= np.linalg.norm(t, axis=1, keepdims=True)
    steps = np.arange(segments + 1)
    a = (steps % segments / segments - 0.5) * (2 * np.pi) + phase
    Y, Z = np.cos(a), -np.sin(a)

    def xyz(x, y, z):
        return np.stack(np.broadcast_arrays(x, y, z), axis=-1).reshape(-1, 3)

    X, R, V = path.T[:, :, None]
    pos = xyz(X, R * Y, R * Z)
    norm = xyz(t[:, 1, None], -t[:, 0, None] * Y, -t[:, 0, None] * Z)
    tangent = xyz(0 * X, Z, -Y)
    uv = np.stack(np.broadcast_arrays(steps / segments, V), -1).reshape(-1, 2)
    grid = np.arange(len(pos)).reshape(len(path), -1)
    i = grid[:-1, :-1].reshape(-1)
    k = i + segments + 1
    tri = np.column_stack([i, i + 1, k, k, i + 1, k + 1]).reshape(-1, 3)
    p, q, r = pos[tri].transpose(1, 0, 2)
    assert (np.sum(np.cross(q - p, r - p) * norm[tri].mean(1), axis=1) > 0).all()
    assert np.allclose(
        np.cross(norm, tangent), xyz(t[:, 0, None], t[:, 1, None] * Y, t[:, 1, None] * Z)
    )
    return pos, norm, tri, uv, tangent


if __name__ == "__main__":
    for nose in [True, False]:
        p, n, t, u, a = build(nose)
        print(nose, len(p), len(t), p.min(0), p.max(0))
