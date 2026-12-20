"""Fixed bay systems and main lock detail. Coordinates in metres.
TO 1C-17A-1 1-748 through 1-753 and figures 1-154/155 define the arrangement.
Tube routing and fittings are fitted to the simulated structure from walkarounds.
"""

from math import pi

import numpy as np
from hardware import Hardware, X, Y, Z
from model import unit


def elbow(h, points, r, cell, side=7):
    """Fillet polyline elbows and keep both runs tangent at each turn."""
    points = np.asarray(points, float)
    out = [points[0]]
    for a, b, c in zip(points, points[1:], points[2:]):
        size = min(0.056, 0.45 * np.linalg.norm(b - a), 0.45 * np.linalg.norm(c - b))
        u = b + unit(a - b) * size
        v = b + unit(c - b) * size
        out.extend(
            (1 - t) ** 2 * u + 2 * t * (1 - t) * b + t * t * v for t in (0, 0.333, 0.667, 1)
        )
    h.tube([*out, points[-1]], r, cell, side)


def cuff(h, p, axis, r, length, cell, sides=8, cap=True):
    a = np.asarray(p)
    b = axis * (length * 0.5)
    h.tube([a - b, a + b], r, cell, sides, cap)


def dots(h, first, axis, num, step, r=0.0045):
    # Flat rivet heads set on a small bevel across each flange.
    for i in range(num):
        p = np.asarray(first) + i * step * axis
        a = r * X
        b = r * Y
        h.face([p + a, p + b, p - a, p - b], 3)


def saddle(h, u, v, z, spacing, count, axis=0, blue=True):
    cross = Y if not axis else X
    along = X if not axis else Y
    ctr = np.array([u, v, 0.0])
    span = spacing * (count - 1)
    dims = (span + 0.047) * cross + 0.032 * along
    h.block(ctr + Z * (z - 0.012) * 0.5, dims + Z * (z - 0.010), 1, 14)
    for j in range(count):
        pt = ctr + (j - (count - 1) * 0.5) * spacing * cross + z * Z
        cuff(h, pt, along, 0.014, 0.024, 13 if blue else 7)
        cuff(h, pt, along, 0.015, 0.006, 2, 8, False)
    for j in [-1, 1]:
        b = ctr + j * cross * (span * 0.5 + 0.017)
        h.nut(b[0], b[1], z - 0.011, 0.005, 3)


def nose_well():
    bay = Hardware()
    # The nose well is stepped. The narrower upper drag link sweeps very
    # close to the aft roof. Keep a clear slot down its center.
    top = bay.wall([0, -0.079, 0], X, Z, -Y)
    for z, length in [
        (16.75, 0.749),
        (17.096, 0.745),
        (17.799, 0.747),
        (18.04, 1.54),
        (18.26, 1.55),
        (18.91, 1.55),
        (19.133, 1.54),
    ]:
        top.rail(0, z, length, 0.051, 0.022, True, 0)
        dots(
            top,
            [-length * 0.5 + 0.028, z, 0.023],
            X,
            int((length - 0.04) / 0.073) + 1,
            0.073,
            0.0041,
        )
    for s in [-1, 1]:
        # Non-rotating rub blocks centred over the stowed tire crowns.
        # Small visual clearance avoids z-fighting with the spinning tread.
        x = s * 0.361
        for z in (18.407, 18.785):
            top.block([x, z, 0.028], [0.252, 0.117, 0.055], 1, 0)
            for j in [-1, 1]:
                top.block([x + j * 0.078, z, 0.112], [0.021, 0.091, 0.125], 1, 0)
                for z1 in [z - 0.026, z + 0.026]:
                    cuff(top, [x + j * 0.094, z1, 0.111], X, 0.012, 0.015, 3, 6)
            top.block([x, z, 0.154], [0.162, 0.055, 0.016], 2)
        top.block([x, 18.596, 0.18], [0.189, 0.572, 0.033], 3, 1)
        top.block([x, 18.596, 0.205], [0.178, 0.541, 0.021], 7, 9)
        top.block([x, 18.596, 0.22], [0.141, 0.427, 0.012], 9, 4)
        for j in [-1, 1]:
            for dz in [-0.233, 0.233]:
                top.nut(x + j * 0.067, 18.596 + dz, 0.215, 0.009, 2)
        # Dark hydraulic lines and two blue-lined clips on white stand-offs.
        for i in range(2):
            xx = (0.636 + i * 0.042) * s
            elbow(
                top,
                [
                    (xx, 19.082, 0),
                    (xx, 19.082, 0.081),
                    (xx, 18.144, 0.081),
                    ((0.22 + i * 0.042) * s, 18.144 + i * 0.034, 0.081),
                    ((0.22 + i * 0.042) * s, 17.933, 0.081),
                    ((0.22 + i * 0.042) * s, 17.933, 0.001),
                ],
                0.009,
                3,
            )
            cuff(top, [xx, 18.3, 0.081], Y, 0.012, 0.044, 2)
            cuff(top, [xx, 18.36, 0.081], Y, 0.010, 0.018, 10, 8, False)
            cuff(top, [xx, 19.082, 0.015], Z, 0.018, 0.03, 5, 6)
        for z in (18.444, 18.872):
            saddle(top, 0.657 * s, z, 0.081, 0.042, 2, 1)
        # Upper runs turn down onto the aft frame beside the strut.
        side = bay.wall([s * 0.381, 0, 0], Z, Y, -s * X)
        for j in range(2):
            x = 16.86 + j * 0.049
            y = -0.285 + j * 0.038
            elbow(
                side,
                [
                    (x, -1.33, 0),
                    (x, -1.33, 0.058),
                    (x, y, 0.058),
                    (17.876, y, 0.058),
                    (17.876, y, 0),
                ],
                0.009,
                [4, 3][j],
            )
            cuff(side, [x, -1.33, 0.012], Z, 0.017, 0.025, 5, 6)
            cuff(side, [17.73, y, 0.058], X, 0.012, 0.045, 2)
            cuff(side, [17.683, y, 0.058], X, 0.011, 0.015, 10, 7, False)
        saddle(side, 16.8845, -1.142, 0.058, 0.049, 2, 1)
        for u in [17.13, 17.71]:
            saddle(side, u, -0.266, 0.058, 0.038, 2)
        side.block([17.493, -1.235, 0.006], [0.28, 0.19, 0.012], 1, 0)
        side.block([17.49, -1.235, 0.021], [0.235, 0.142, 0.021], 7, 3)
        side.block([17.49, -1.235, 0.033], [0.118, 0.066, 0.005], 3, 11)
        for k in [-1, 1]:
            side.nut(17.49 + k * 0.092, -1.23, 0.032, 0.006, 2)
        bay.mount(side)
    bay.mount(top)
    # Three lines bend together inside the front bulkhead. Its skin slopes
    # approximately 12 degrees away from vertical.
    bulk = bay.wall(
        [0, -0.08, 19.173], X, unit(np.array([0, -1, 0.219])), unit(np.array([0, -0.219, -1.0]))
    )
    for j in range(3):
        x = -0.175 + j * 0.045
        y = 0.195 + j * 0.046
        elbow(
            bulk,
            [
                (x, 0.056, 0.001),
                (x, 0.056, 0.049),
                (x, y, 0.049),
                (0.562, y, 0.049),
                (0.562, y, 0.001),
            ],
            0.0085,
            [2, 3, 3][j],
        )
        cuff(bulk, [0.561, y, 0.021], Z, 0.016, 0.036, 3, 6)
        cuff(bulk, [0.374, y, 0.049], X, 0.013, 0.034, 5 if j == 1 else 2, 6)
    saddle(bulk, 0.197, 0.241, 0.049, 0.046, 3)
    bulk.hatch(-0.371, 0.327, 0.235, 0.223, plaque=False)
    for v in (0.451, 0.488):
        bulk.block([-0.012, v, 0.002], [1.09, 0.024, 0.007], 1, 0)
        dots(bulk, [-0.54, v, 0.006], X, 17, 0.066)
    bay.mount(bulk)
    return bay.parts


def main_well(s):
    bay = Hardware()
    # Between the upper wall frames a long feeder carries a return loom
    # and two small rigid tubes. Drop branches at the equipment panels.
    inside = bay.wall([3.101 * s, 0, 0], Z, Y, X * s)
    for j, y in enumerate([0.033, 0.072, 0.111]):
        r = [0.012, 0.008, 0.009][j]
        elbow(
            inside,
            [
                (-4.514, y, 0.001),
                (-4.514, y, 0.065),
                (-4.27, y, 0.065),
                (-3.96, y - 0.061, 0.065),
                (-0.943, y - 0.061, 0.065),
                (-0.692, y, 0.065),
                (1.723, y, 0.065),
                (1.723, y, 0.002),
            ],
            r,
            [4, 2, 3][j],
        )
        for pos, d in [(-4.389, 0), (-2.03, -0.061), (0.461, 0), (1.61, 0)]:
            cuff(inside, [pos, y + d, 0.065], X, r + 0.004, 0.037, 5 if j == 1 else 2, 6)
            cuff(
                inside,
                [pos + 0.04, y + d, 0.065],
                X,
                r + 0.0015,
                0.019,
                10 if j == 0 else 7,
                8,
                False,
            )
    for x in (-4.105, -3.65, -3.04, -2.26, -1.12, -0.53, 0.366, 1.27, 1.565):
        saddle(
            inside,
            x,
            0.072 - (0.061 if -4 < x < -0.7 else 0),
            0.065,
            0.039,
            3,
            0,
            blue=x in (-3.65, -1.12, 0.366, 1.565),
        )
    for x in (-4.366, -1.734, 1.526):
        # Retained clip with two feed-throughs under a narrow loom.
        inside.block([x, -0.470, 0.014], [0.160, 0.088, 0.027], 1, 3)
        for j in range(2):
            u = x - 0.037 + 0.074 * j
            cuff(inside, [u, -0.47, 0.044], Z, 0.021, 0.045, 2, 6)
            cuff(inside, [u, -0.47, 0.065], Z, 0.016, 0.022, 5, 8, False)
            dz = 0.008 * j
            level = 0.033 + 0.039 * j - (0.061 if -4 < x < -0.7 else 0)
            cuff(inside, [u, level, 0.065], X, 0.016, 0.038, 3, 8)
            cuff(inside, [u, level - 0.014, 0.065], Y, 0.014, 0.025, 2, 6)
            elbow(
                inside,
                [
                    (u, -0.47, 0.071),
                    (u, -0.47, 0.098 + dz),
                    (u + 0.038, -0.35, 0.098 + dz),
                    (u + 0.027, -0.21, 0.1 + dz),
                    (u, level - 0.065, 0.079),
                    (u, level, 0.065),
                ],
                0.009,
                [4, 15][j],
            )
        inside.block([x + 0.031, -0.223, 0.055], [0.148, 0.022, 0.107], 7, 2)
    # Add the row of heads at the longitudinal folded lip, above the struts.
    for z in [-4.385, -3.95, -3.397, -1.813, -1.363, -0.867, 0.720, 1.304]:
        inside.block([z + 0.099, 0.193, 0.002], [0.221, 0.027, 0.007], 1, 0)
        dots(inside, [z, 0.193, 0.006], X, 4, 0.066)
    bay.mount(inside)
    # A service valve, plugged unions and strain-relieved conduit in the
    # deep forward and rear bulkheads, out of the turning axle envelope.
    for z, d in [(1.949, -1), (-4.641, 1)]:
        h = bay.wall([s * 3.49, -1.39, z], s * X, Y, d * Z)
        h.block([0.028, 0.003, 0.02], [0.28, 0.158, 0.039], 1, 0)
        h.block([0.028, 0.003, 0.051], [0.23, 0.126, 0.03], 3, 2)
        for k in range(3):
            u = 0.028 + 0.068 * (k - 1)
            cuff(h, [u, 0.014, 0.074], Z, 0.026, 0.034, 3, 6)
            cuff(h, [u, 0.014, 0.092], Z, 0.021, 0.023, 2, 8)
            if k == 2:
                cuff(h, [u, 0.014, 0.106], Z, 0.017, 0.012, 10, 8)
            else:
                elbow(
                    h,
                    [
                        (u, 0.014, 0.100),
                        (u, 0.014, 0.140),
                        (u, -0.128 - 0.04 * k, 0.140),
                        (-0.17 - 0.051 * k, -0.128 - 0.04 * k, 0.117),
                        (-0.17 - 0.051 * k, -0.28, 0.081),
                        (-0.17 - 0.051 * k, -0.28, 0),
                    ],
                    0.011,
                    [4, 15][k],
                )
                cuff(h, [u, -0.068, 0.14], Y, 0.014, 0.019, 13, 8, False)
        h.rail(0.35, 0.43, 0.982, 0.037, 0.023, c=0)
        bay.mount(h)
    return bay.parts


def springs(model, i):
    # Pair of close-wound return springs and threaded pins laid along the
    # inner lock link, following the actual link throughout retraction.
    p = model.geo(i, model.pose(200))[0]
    mid = (p.min(0) + p.max(0)) * 0.5
    s = np.sign(mid[0])
    f = unit(np.array([s * 0.36, -0.66, 0]))
    u = unit(np.cross(Z, f))
    h = Hardware()
    for a in [-1, 1]:
        at = mid + f * (a * 0.234) + Z * 0.066
        cuff(h, at, Z, 0.022, 0.047, 3, 8)
        cuff(h, at + 0.020 * Z, Z, 0.014, 0.017, 2, 6)
        cuff(h, at - 0.002 * Z, u, 0.009, 0.086, 2, 8)
    for side in [-1, 1]:
        o = mid + side * 0.022 * u + 0.074 * Z
        cuff(h, o, f, 0.013, 0.367, 3, 10)
        path = []
        for theta in np.linspace(0, 2 * pi * 15, 15 * 8 + 1):
            path.append(
                o
                + f * (0.356 * (theta / (30 * pi) - 0.5))
                + 0.015 * (np.cos(theta) * u + np.sin(theta) * Z)
            )
        h.tube(path, 0.0054, 2, 5)
        for a in [-1, 1]:
            h.tube(
                [
                    o + f * a * 0.177 + 0.015 * u,
                    o + f * a * 0.198,
                    o + f * a * 0.230 - Z * 0.008,
                ],
                0.0054,
                2,
                6,
            )
            cuff(h, o + a * 0.178 * f, f, 0.0165, 0.012, 6, 8)
    return h.parts


def supports(i):
    # The two forked braces share one animated shaft per side. Their tips
    # taper both in section and spacing, so follow the native corner lines.
    from trucks import pin

    h = Hardware()
    s = 1 if i == 503 else -1
    bias = np.array([-0.00186, -0.00013, 0.00005]) if s < 0 else np.zeros(3)
    for middle in (-2.5522, -0.07082):
        for a in [-1, 1]:
            inside = np.array([s * 2.886, -2.0624, middle + a * 0.5538]) + bias
            tip = np.array([s * 4.043, -2.346, middle + a * 0.4516]) + bias
            pin(h, inside, Z * a, 0.081)
            pin(h, tip, Z * a, 0.063, True)
            # Tapered, raised flange on the side facing the service aisle.
            o = np.array([s * 2.895, -2.174, middle + a * 0.5538]) + bias
            d = np.array([s * 4.046, -2.4319, middle + a * 0.4516]) + bias
            u = unit(d - o)
            b = unit(np.cross(Z, u)) * s
            n = unit(np.cross(u, b)) * a * s
            frame = h.wall(o, u, b, n)
            ln = np.linalg.norm(d - o)
            edge = np.array(
                [
                    [0.118, 0.033],
                    [ln - 0.125, 0.033],
                    [ln - 0.114, 0.052],
                    [ln - 0.153, 0.074],
                    [0.156, 0.087],
                    [0.102, 0.060],
                ]
            )
            low = np.c_[edge, np.full(6, -0.006)]
            high = np.c_[edge, np.full(6, 0.008)]
            for j in range(6):
                frame.face([low[j - 1], low[j], high[j], high[j - 1]], 1)
            for j in range(1, 5):
                frame.face([high[0], high[j], high[j + 1]], 0)
            for x in (0.148, 0.22, ln - 0.228, ln - 0.158):
                frame.nut(x, 0.052, 0.008, 0.008, 3)
            h.mount(frame)
    return h.parts


def build(model):
    return {
        "NOSE_CEILING": nose_well(),
        "MAIN_L": main_well(1),
        "MAIN_R": main_well(-1),
        **{i: supports(i) for i in (503, 532)},
        **{i: springs(model, i) for i in (478, 491, 507, 520)},
    }
