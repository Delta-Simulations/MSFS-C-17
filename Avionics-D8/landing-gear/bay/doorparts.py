"""Inner C-17 door fittings in aircraft metres at gear frame 200.

The main doors use their existing mechanical links, including the separate
rotation tracks of the six pushrod meshes.  The door charts are those of
the previous bay build. No independent latches or door actuators are added.
"""

import numpy as np
from doors import PANELS, RIB_STATIONS, Panel
from hardware import Hardware, Z
from model import unit


def _panels(model, i, world):
    """The first triangles on the V1 bay material are the inner skin copies."""
    v, t, mt = model.unpack(i)
    skin = t[mt == model.material("RR17_BAY")]
    keep = sorted(
        j
        for faces, _ in PANELS[i]
        for j in faces
        if i not in (34, 38) or j not in range(51, 55)
    )
    for faces, rect in PANELS[i]:
        ids = [keep.index(j) for j in faces if j in keep]
        yield Panel(i, v["p"], skin, world(i), ids, rect, [])


def _face(h, points, cell, outward):
    p = np.asarray(points)
    if np.cross(p[1] - p[0], p[2] - p[0]) @ outward < 0:
        p = p[::-1]
    h.face(p, cell)


def _bead(h, panel, u, start, end, width, rise, steps, cell=7):
    """Rolled lip with one foot let into the original skin."""
    sections = []
    for v in np.linspace(start, end, steps + 1):
        p, n = panel.surface(u, v)
        q, m = panel.surface(u + width, v)
        a, b = p - 0.002 * n, q - 0.002 * m
        sections.append(
            np.array([a, p + 0.2 * (q - p) + rise * n, q + 0.2 * (p - q) + rise * m, b])
        )
    for a, b in zip(sections, sections[1:]):
        normal = unit(a[1] + a[2] - a[0] - a[3])
        for j, material in enumerate([1, cell, 1]):
            _face(h, [a[j], b[j], b[j + 1], a[j + 1]], material, normal)
    for a, b in [(sections[0], sections[1]), (sections[-1], sections[-2])]:
        _face(h, a, 1, a.mean(0) - b.mean(0))


def _head(h, p, n, side, radius=0.0055, cell=3):
    """A shallow domed fastener with a dark rolled edge."""
    v = unit(np.cross(n, side))
    u = np.cross(v, n)
    theta = np.arange(6) * (np.pi / 3)
    rim = p + radius * (np.outer(np.cos(theta), u) + np.outer(np.sin(theta), v))
    tip = p + 0.36 * radius * n
    for k in range(6):
        h.face([rim[k - 1], rim[k], tip], cell)


def _channel(h, surf, station, count):
    """Pressed transverse web. A real opening is left in every bay of the web.

    Interpolate a continuous rail around the arch so both sides, the crown
    and the repeated web cells share their outside vertices. The real door
    curves in section, including near the small outer shoulder.
    """
    cuts = surf.folds(station)
    P, N = map(np.asarray, zip(*(surf.surface(u, station) for u in cuts)))
    seg = np.diff(P, axis=0)
    arc = np.r_[0, np.cumsum(np.linalg.norm(seg, axis=1))]
    dirs = unit(seg)
    cross = unit(np.vstack((dirs[0], dirs[1:] + dirs[:-1], dirs[-1])))
    axis = unit(np.cross(N, cross))
    up = unit(np.cross(cross, axis))

    def section(s):
        j = np.clip(np.searchsorted(arc, s) - 1, 0, len(seg) - 1)
        v = (s - arc[j]) / (arc[j + 1] - arc[j])

        def at(arr):
            return arr[j] + v * (arr[j + 1] - arr[j])

        return at(P), unit(at(up)), unit(at(axis))

    # Octagonal apertures, dark bore, folded cap and tangent heel. The
    # lower edge of each rib is seated through the existing broad flange.
    theta = np.arange(8) * np.pi / 4
    ring = np.c_[np.cos(theta), np.sin(theta)]
    rim = np.rint(ring)
    step = (arc[-1] - 0.022) / count
    edges = [section(0.011 + j * step) for j in range(count + 1)]
    tops = [(0.070 if j in (0, count) else 0.094) for j in range(count + 1)]
    # A shallower stamped web spans the rear tire shoulder. Keep its
    # holes within the flange even at maximum strut compression.
    if surf.curved and 65 < abs(station) < 90:
        tops = [0.056 if j in (0, count) else 0.066 for j in range(count + 1)]
    low = 0.012
    for j in range(count):
        (a, n, d), (b, w, f) = edges[j : j + 2]
        left, right = tops[j : j + 2]
        normal = unit(n + w)
        axis = unit(d + f)
        tangent = unit(b - a)
        radius = min(0.024, 0.22 * step, 0.34 * (min(left, right) - low))

        def at(x, z, y):
            return (1 - x) * (a + n * (low + z * (left - low)) + y * d) + x * (
                b + w * (low + z * (right - low)) + y * f
            )

        outer, inner = [], []
        for sign in [-1, 1]:
            y = sign * 0.004
            out = [at(0.5 + 0.5 * x, 0.5 + 0.5 * z, y) for x, z in rim]
            center = at(0.5, 0.5, y)
            bore = [center + radius * (x * tangent + z * normal) for x, z in ring]
            for k in range(8):
                _face(h, [out[k - 1], out[k], bore[k], bore[k - 1]], 0, sign * axis)
            outer.append(out)
            inner.append(bore)
        for k in range(8):
            inward = at(0.5, 0.5, 0) - 0.5 * (inner[0][k] + inner[0][k - 1])
            _face(h, [inner[0][k - 1], inner[1][k - 1], inner[1][k], inner[0][k]], 3, inward)

        # Thin folded return, projecting on both sides of the web.
        def crown(u):
            p, n, d = edges[u]
            face = p + tops[u] * n
            return [
                face - 0.017 * d - 0.005 * n,
                face - 0.017 * d,
                face + 0.017 * d,
                face + 0.017 * d - 0.005 * n,
            ]

        r, t = crown(j), crown(j + 1)
        for k, (color, side) in enumerate(((1, -axis), (14, normal), (1, axis), (1, -normal))):
            _face(h, [r[k], t[k], t[(k + 1) % 4], r[(k + 1) % 4]], color, side)
        if j == 0 or j == count - 1:
            end, sign = (0, -1) if j == 0 else (1, 1)
            _face(h, (r, t)[end], 1, sign * tangent)
            _face(
                h,
                [at(end, 0, -0.004), at(end, 0, 0.004), at(end, 1, 0.004), at(end, 1, -0.004)],
                1,
                sign * tangent,
            )
        if j % 2 == 0:
            # Folded triangular web support at alternating rivet stations.
            p, n, d = edges[j + 1]
            side = d if j % 4 == 0 else -d
            tri = np.array(
                [
                    p + 0.003 * side + n * 0.015,
                    p + 0.049 * side + n * 0.001,
                    p + 0.003 * side + n * (right - 0.007),
                ]
            )
            l, r = tri - 0.003 * tangent, tri + 0.003 * tangent
            _face(h, l, 1, -tangent)
            _face(h, r, 0, tangent)
            _face(h, [l[1], r[1], r[2], l[2]], 14, side + n)
        if j not in (0, count - 1):
            _head(h, at(0.5, 1, 0), normal, tangent, 0.005)


def _pin(h, p, direction, length, radius):
    """Barrel, retained pin and dark axial cap."""
    n = unit(direction)
    q = 0.5 * length * n
    h.tube([p - q, p + q], radius, 1, 8, True)
    h.tube([p - q - 0.004 * n, p + q + 0.004 * n], 0.72 * radius, 3, 8, True)
    h.tube([p + q + 0.003 * n, p + q + 0.010 * n], 0.47 * radius, 2, 6, True)


def _main(h, model, i, world):
    outer = i in (41, 355)
    side = np.sign(world(i)[0, 3])
    s = 1 if side < 0 else -1
    for k, p in enumerate(_panels(model, i, world)):
        stations = RIB_STATIONS[i][k]
        # Flange ends outside the retracted wheel pockets.
        use = [0, -1] if not k or not outer else [1, -1]
        for j in use:
            _channel(h, p, stations[j], 7 if outer else 9)
        # Follow the actual handed station table, keeping the strip out
        # of the recess where the stowed wheels pass close to the skin.
        a, b, lo, hi = p.rect
        u = 12.5 if outer else -9.5
        spans = [(lo, hi)]
        if outer and k:
            spans = [(lo, -80), (-21, hi)] if s > 0 else [(lo, 2), (61, hi)]
        for l, r in spans:
            _bead(h, p, u, l, r, 1.05, 0.009, 8, 4)

    # Actual hinge stations of the OEM clevis straps, independent of
    # the outer and inner door's different rotation pivots.
    zlist = [-3.77, -2.668, -1.188, 0.198] if outer else [-3.36, -1.57, -1.172, 0.223, 1.739]
    p, _, tri, _, mat = model.geo(i, world)
    original = p[np.unique(tri[mat == 2])]
    root = world(i)[:3, 3]
    for z in zlist:
        cluster = original[
            (abs(original[:, 2] - z) < 0.035)
            & (np.linalg.norm(original[:, :2] - root[:2], axis=1) < 0.061)
        ]
        # The lower inner hinge seats behind the closed fairing lip.
        center = cluster.mean(0)
        if not outer:
            center += [0.011 * side, -0.009, 0]
        _pin(h, center, Z, 0.073, 0.024 if outer else 0.019)
    for z in (-1.5, 1.75):
        # Through-bolt at the aperture at the tip of the over-centre link.
        anchor = [side * 4.684, -2.613] if outer else [side * 2.02, -2.646]
        _pin(h, np.array([*anchor, z]), Z, 0.068, 0.030)


def _nose(h, model, i, world):
    s = 1 if i in (30, 34) else -1
    p = next(_panels(model, i, world))
    if i in (30, 31):
        # Forward shells close after the wheels extend. Their recesses have
        # little clearance, so confine the rounded lip to the hinge edge.
        _bead(h, p, s * -4.63, -38 * s, 2 * s, 0.54 * s, 0.011, 14, 14)
        for v in np.linspace(-37, 1, 13):
            o, n = p.surface(-4.36 * s, v * s)
            _head(h, o + 0.0112 * n, n, Z, 0.004, 7)
        # The pivots share the actual inclined hinge axis.
        hinge = world(i)[:3, 3]
        direction = unit(np.array([-0.001 * s, 0.505, 0.863]))
        for q in [0.14, 0.81]:
            hub = hinge + q * direction + np.array([-0.017 * s, 0.016, -0.008])
            _pin(h, hub, direction, 0.112, 0.021)
            foot, n = p.surface(-4.8 * s, (-8 if q < 0.3 else -32) * s)
            side = unit(np.cross(direction, hub - foot))
            if side @ n < 0:
                side = -side
            frame = h.wall(foot, unit(hub - foot), direction, side)
            length = np.linalg.norm(hub - foot)
            frame.block((length * 0.5, 0, 0.003), (length + 0.015, 0.064, 0.013), 1, 0)
            for v in [-0.019, 0.019]:
                frame.nut(0.021, v, 0.009, 0.007, 3)
            h.mount(frame)
        # Small manufacturer's plate in the relief above the stowed tire.
        o, n = p.surface(-19 * s, -33.79 * s)
        u = unit(np.cross(n, Z))
        v = np.cross(n, u)
        frame = h.wall(o, u, v, n)
        frame.block([0, 0, 0.001], [0.118, 0.06, 0.005], 3, 11)
        h.mount(frame)
        return

    # Narrow nose doors remain extended in the parked configuration.
    u = -0.547 if s > 0 else 20.8
    width = 0.014 if s > 0 else -0.54
    _bead(h, p, u, *((-0.906, 0.05) if s > 0 else (-1.6, 34.7)), width, 0.0075, 14, 14)
    for v in np.linspace(*((-0.90, 0.04) if s > 0 else (-1.3, 34.5)), 12):
        o, n = p.surface(u + width * 0.5, v)
        _head(h, o + 0.0077 * n, n, Z, 0.0042, 7)
    for y, z in [(-2.038, 17.006), (-1.875, 17.665)]:
        _pin(
            h,
            np.array([0.637 * s, y - 0.011, z + 0.004]),
            [0.007 * s, 0.245, 0.97],
            0.101,
            0.015,
        )
    # Paired straps retain their original silhouette. A stepped doubler
    # sits on each arm, with countersunk rivets and a dark bearing seat.
    for start, end in [
        ([0.691, -2.116, 17.028], [0.793, -2.132, 17.030]),
        ([0.691, -1.955, 17.692], [0.851, -1.974, 17.697]),
    ]:
        a, b = np.array((start, end)) * np.array([s, 1, 1])
        if s < 0:
            a[0] -= 0.003
            b[0] -= 0.004
        u = unit(b - a)
        n = unit(np.cross([0, 0.244, 0.97], u)) * (-s)
        frame = h.wall((a + b) / 2, u, np.cross(n, u), n)
        length = np.linalg.norm(b - a)
        frame.block([0, 0, 0.0005], [length, 0.057, 0.008], 1, 0)
        for j in (-1, 1):
            frame.nut(j * (length * 0.5 - 0.018), 0, 0.0045, 0.008, 3)
        h.mount(frame)
    u, v = (-0.483, -0.755) if s > 0 else (18.45, 29.0)
    o, n = p.surface(u, v)
    x = unit(np.cross(n, Z))
    frame = h.wall(o, x, np.cross(n, x), n)
    frame.block([0, 0, 0.0008], [0.105, 0.058, 0.005], 7, 11)
    h.mount(frame)
    _pin(
        h,
        np.array([s * (0.965 if s > 0 else 0.972), -2.179, 17.107]),
        [0, 0.24, 0.97],
        0.053,
        0.021,
    )


def _rod(h, model, i, world):
    p, _, _, _, _ = model.geo(i, world)
    small = i in (33, 36)
    for half in [p] if small else [p[p[:, 2] < 0], p[p[:, 2] > 0]]:
        # Fit along each actual shaft, including the two non-parallel
        # inner links and the small vertical rake on the nose tie rods.
        center = half.mean(0)
        axis = np.linalg.eigh((half - center).T @ (half - center))[1][:, -1]
        if (axis[0] * center[0] > 0) != (i in (42, 352)):
            axis *= -1
        start = center + ((half - center) @ axis).min() * axis
        scale = 0.625 if small else 1.0
        for a, b, r, c, n in [
            (0.056, 0.085, 0.021, 2, 8),
            (0.083, 0.109, 0.033, 3, 6),
            (0.108, 0.126, 0.029, 2, 8),
            (0.126, 0.151, 0.030, 1, 8),
        ]:
            h.tube([start + scale * a * axis, start + scale * b * axis], scale * r, c, n, True)


def build(model):
    world = model.pose(200)
    result = {}
    for i in (*PANELS, 33, 36, 40, 42, 352, 354):
        h = Hardware()
        fn = _rod if i not in PANELS else (_nose if i in (30, 31, 34, 38) else _main)
        fn(h, model, i, world)
        result[i] = h.parts
    return result
