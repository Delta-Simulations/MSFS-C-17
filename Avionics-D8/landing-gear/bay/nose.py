"""C-17A nose-gear fittings. Dimensions in mm in the extended model frame.

TO 1C-17A-1 fig. 1-155 identifies the two steering cylinders, drag and
torque links. Visible finishes and hose routing follow USAF photographs
230731-F-QO275-2007 and 230205-Z-WS080-1004. Locations fit this model's
existing pivots. These are visual details only.
"""

import numpy as np
from hardware import Hardware
from model import transform, unit

X, Y, Z = np.eye(3)
ORIGIN = 17 * Z


def centered_pose(model):
    """Use straight-ahead steering, not the end stop stored in the glTF."""
    from copy import copy

    a = next(a for a in model.g["animations"] if a["name"] == "c_wheel")
    centered = copy(model)
    centered.nodes = model.nodes.copy()
    for c in a["channels"]:
        j = c["target"]["node"]
        s = a["samplers"][c["sampler"]]
        assert c["target"]["path"] == "rotation"
        times = model.arr(s["input"], "<f4") * 24
        k = np.argmin(abs(times - 100))
        assert abs(times[k] - 100) < 0.01
        rotation = model.arr(s["output"], "<f4", 4)[k]
        centered.nodes[j] = dict(model.nodes[j], rotation=rotation)
    return centered.pose(200)


def sleeve(h, center, axis, profile, sides=12):
    """Continuous open bore. Pairs of axial station and radius form bevels,
    shoulders, seals and face rings. Material is for the preceding span."""
    a = unit(np.asarray(axis, float))
    x = unit(np.cross(a, np.eye(3)[np.argmin(abs(a))]))
    y = np.cross(a, x)
    t = np.arange(sides)[:, None] * (2 * np.pi / sides)
    radial = np.cos(t) * x + np.sin(t) * y
    last = None
    for z, r, cell in profile:
        ring = np.asarray(center) + z * a + r * radial
        if last is not None:
            for j in range(sides):
                h.face([last[j - 1], last[j], ring[j], ring[j - 1]], cell)
        last = ring


def lock(h, p, a, r):
    """Stained washer, black insert, hex head with a recessed center."""
    p = np.array(p)
    sleeve(
        h,
        p,
        a,
        [
            (-0.28 * r, 0.92 * r, 0),
            (-0.14 * r, 1.07 * r, 3),
            (0.03 * r, 1.07 * r, 2),
            (0.12 * r, 0.94 * r, 2),
            (0.12 * r, 0.5 * r, 7),
        ],
        10,
    )
    h.tube([p + 0.07 * r * a, p + 0.36 * r * a], 0.68 * r, 3, 6, True)
    h.tube([p + 0.36 * r * a, p + 0.39 * r * a], 0.29 * r, 7, 8, True)


def jacket(h, p, axis, length, r, cell, segments=8):
    v = unit(np.asarray(axis)) * (length * 0.5)
    h.tube([np.asarray(p) - v, np.asarray(p) + v], r, cell, segments, True)


def post(h):
    # Same axis and lip widths as the underlying post. The black vertical
    # scale band sits between the two raised enamel lands above the oleo.
    sleeve(
        h,
        (0, 0, 17),
        Y,
        [
            (-2773, 93.5, 0),
            (-2773, 117, 7),
            (-2766, 126, 2),
            (-2747, 127, 1),
            (-2744, 126, 0),
            (-2743, 122, 2),
            (-2727, 122, 0),
            (-2723, 127, 1),
            (-2714, 127, 0),
            (-2707, 121, 0),
            (-2626, 121, 7),
            (-2620, 127, 0),
            (-2604, 127, 0),
            (-2597, 118, 1),
        ],
        24,
    )
    # Narrow paint marks on the black travel band. Use the angular positions
    # of the sleeve edges so the strips cannot sink into a polygon at center.
    for j in (0, 2, 5, 7, 10, 13, 17, 20, 22):
        a = 2 * np.pi * j / 24
        n = np.array([-np.sin(a), 0.0, -np.cos(a)])
        u = np.cross(Y, n)
        c = np.array([0, -2667, 17]) + 122.1 * n
        h.face(
            [c - 4 * u - 39 * Y, c + 4 * u - 39 * Y, c + 4 * u + 39 * Y, c - 4 * u + 39 * Y], 10
        )
    sleeve(
        h,
        (0, 0, 16),
        Y,
        [(-2592, 115, 0), (-2580, 120, 0), (-2570, 120, 2), (-2567, 114, 0)],
        18,
    )
    # Dirt catcher, retainer and seal at the mouth of the post.
    sleeve(
        h,
        (0, 0, 17),
        Y,
        [(-2784, 93.5, 0), (-2784, 100, 7), (-2776, 102, 3), (-2773, 105, 2)],
        18,
    )
    for s in (-1, 1):
        lock(h, [s * 65, -2473, 191], s * X, 31)
        # Upper steering swivel and the collar over its paired lines.
        lock(h, [s * 186, -2100, 135], Y, 27)
        jacket(h, [s * 186, -2169, 135], Y, 13, 27, 2, 10)

    # Metal takeoffs, clamped pipe pair and a return hose curling around
    # the shoulder. The lower terminations land on the post side of the
    # steering swivel rather than floating across an animated joint.
    for s in (-1, 1):
        for j in (0, 1):
            x = 63 + j * 23
            z = 134 + j * 14
            path = np.array(
                [
                    [s * x, -1680, z - 56],
                    [s * x, -1745, z],
                    [s * x, -1795, z],
                    [s * x, -1880, z],
                    [s * x, -1955, z],
                    [s * (x + 3), -1988, z + 10],
                    [s * (x + 12), -2013, z + 18],
                    [s * (x + 24), -2031, z + 23],
                    [s * (x + 51), -2055, z + 25],
                    [s * (155 + j * 14), -2072, 162],
                    [s * (178 + j * 12), -2083, 149],
                    [s * (181 + j * 13), -2099, 132],
                ]
            )
            h.tube(path, 7 if j == 0 else 8, 2 if j == 0 else 4, 8)
            jacket(h, path[1] - 12 * Y, Y, 20, 11, 3, 6)
            jacket(h, path[2], Y, 19, 10, 2 if j == 0 else 3, 6)
            jacket(h, path[4], Y, 11, 9, 13 if j == 0 else 10)
        for y in (-1838, -1932):
            h.block([s * 71, y, 108], [68, 19, 40], 1)
            h.block([s * 75, y, 158], [58, 13, 5], 7)
            for x in (52, 98):
                h.tube([(s * x, y, 125), (s * x, y, 162)], 5.3, 2, 6, True)
                jacket(h, [s * x, y, 161], Z, 4, 6.6, 3, 6)
        path = np.array(
            [
                [s * 146, -1680, 3],
                [s * 151, -1722, -10],
                [s * 159, -1759, -24],
                [s * 169, -1788, -42],
                [s * 180, -1810, -68],
                [s * 177, -1849, -83],
                [s * 161, -1900, -96],
                [s * 149, -1952, -101],
                [s * 146, -1995, -102],
                [s * 150, -2033, -94],
                [s * 159, -2061, -78],
                [s * 178, -2080, -52],
                [s * 190, -2088, -22],
                [s * 193, -2099, 13],
            ]
        )
        h.tube(path, 11, 4, 9)
        for a, b in ((0, 1), (12, 13)):
            jacket(h, (path[a] + path[b]) * 0.5, path[b] - path[a], 22, 14, 3, 8)
        jacket(h, path[8], path[9] - path[7], 17, 12.3, 13)
        # A small retained cable clamp anchored to the casting.
        h.tube([(s * 76, -1950, -43), (s * 157, -1950, -101)], 8, 1, 7)
        jacket(h, path[7], path[8] - path[6], 17, 14, 2)
    # Fasteners and a short, red-painted servicing mark on the lower body.
    for s in (-1, 1):
        h.tube([(s * 108, -2521, 14), (s * 126, -2521, 14)], 8, 3, 6, True)
    h.block([0, -2514, -99], [42, 26, 7], 14)
    h.block([0, -2510, -103], [36, 4, 1.8], 12)


def steering(h, s):
    # Parent 50 or 59 rotates with its cylinder, independent of the piston.
    p = np.array([s * 185.35, -2290, 0])
    sleeve(
        h,
        p,
        Z,
        [
            (217, 57, 0),
            (221, 65, 1),
            (239, 65, 14),
            (242, 63.8, 1),
            (426, 63.8, 0),
            (431, 67, 0),
            (460, 67, 1),
            (468, 64, 0),
            (474, 61, 0),
            (476, 45, 1),
            (479, 42, 2),
            (486, 42, 7),
            (488, 37, 3),
            (489, 33, 2),
            (496, 33, 2),
            (496, 28.8, 9),
        ],
        16,
    )
    jacket(h, p + 262 * Z, Z, 11, 65.5, 2, 16)
    # Swaged pressure lines above the barrel. Existing metal lines enter
    # from the vertical head at 135 mm and feed these two local fittings.
    for z in (223, 454):
        jacket(h, p + z * Z + 67 * Y, Y, 17, 17, 3, 6)
        jacket(h, p + z * Z + 78 * Y, Y, 9, 14, 2, 8)
    h.tube(
        [
            p + np.array([s * x, y, z])
            for x, y, z in [
                (0, 68, 223),
                (21, 78, 223),
                (45, 76, 226),
                (61, 66, 236),
                (69, 49, 259),
                (71, 34, 297),
                (71, 33, 366),
                (64, 44, 412),
                (47, 64, 442),
                (23, 74, 453),
                (0, 74, 454),
                (0, 65, 454),
            ]
        ],
        7.8,
        4,
        8,
    )
    jacket(h, p + [s * 71, 33, 335], Z, 13, 10, 13)
    for z in (259, 412):
        h.block([s * 244, -2247, z], [24, 25, 17], 7)
        h.tube([(s * 249, -2248, z), (s * 262, -2248, z)], 6, 2, 6, True)


def drag(h):
    # Side flanges and hose on the native lower drag brace. Follows the
    # folding link, not the post, through the retraction animation.
    A = np.array([-4.4, -2288, 283])
    B = np.array([-1.6, -1772, 540])
    up = unit(B - A)
    side = unit(np.cross(up, Z))
    out = np.cross(side, up)
    for s in (-1, 1):
        h.tube([A + s * 39 * side + 28 * out, B + s * 39 * side + 28 * out], 7, 1, 6, True)
        h.tube([A + s * 39 * side - 28 * out, B + s * 39 * side - 28 * out], 7, 1, 6, True)
        lock(h, [-1.7 + s * 99.5, -1586, 632], s * X, 32)
    path = [
        A + up * u + side * x + out * z
        for u, x, z in [
            (-40, -6, 15),
            (-22, -14, 39),
            (2, -19, 51),
            (50, -24, 53),
            (330, -24, 53),
            (474, -24, 53),
            (525, -24, 50),
            (571, -19, 46),
            (599, -14, 31),
            (613, -13, 15),
        ]
    ]
    h.tube(path, 7.5, 4, 8)
    for k in (74, 295, 504):
        a = A + k * up + 53 * out
        jacket(h, a - 24 * side, up, 17, 10, 2)
        h.tube([a - 24 * side - 21 * out, a - 24 * side], 6.5, 3, 6)
    for k in (18, 549):
        jacket(h, A + k * up + 52 * out - 21 * side, up, 15, 10, 3, 6)


def scissors(top, bottom, axle):
    for s in (-1, 1):
        # The adjacent tire's inside wall is only 138 mm off center.
        # Lower pivot caps are inset and the hinge is retained independently.
        lock(top, [s * 138, -2311, -144], s * X, 33)
        lock(top, [s * 84, -2641, -458], s * X, 15)
        lock(bottom, [s * 134, -2932, -145], s * X, 21)
        lock(axle, [s * 127, -3113, 183], s * X, 20)
        jacket(top, [s * 36, -2641, -458], X, 11, 22, 7, 10)
        jacket(axle, [s * 108, -3113, 15], X, 22, 96, 1, 14)
    # Dark wiper line and bright sliding surface carried by the moving ram.
    sleeve(
        axle,
        [0, 0, 15],
        Y,
        [
            (-2880, 90, 0),
            (-2876, 98, 1),
            (-2862, 98, 1),
            (-2859, 95, 3),
            (-2854, 95, 3),
            (-2852, 93, 6),
        ],
        18,
    )


def build(model):
    pose = model.pose(200)
    straight = centered_pose(model)
    groups = {i: Hardware() for i in (60, 50, 59, 49, 51, 52, 55)}
    post(groups[60])
    steering(groups[50], 1)
    steering(groups[59], -1)
    drag(groups[49])
    scissors(groups[51], groups[52], groups[55])
    out = {}
    for i, h in groups.items():
        # Parent packer converts this exported world frame to local space.
        W = pose(i) @ np.linalg.inv(straight(i))
        out[i] = [(transform(p * 0.001 + ORIGIN, W), cell) for p, cell in h.parts]
    return out
