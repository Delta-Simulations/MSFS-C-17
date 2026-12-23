"""Cosmetic C-17 cargo hardware for the simulator.

Each part yields (material, vertices in metres, outward triangles). The
profiles below use millimetres so the same detail fits all the cargo models.
"""

import numpy as np


X, Y, Z = np.eye(3)


def _unit(vector):
    return vector / np.linalg.norm(vector, axis=-1, keepdims=True)


def _mesh(material, points, triangles):
    return material, np.asarray(points, float).reshape(-1, 3) * 0.001, np.asarray(triangles, np.int32)


def _shell(material, rings, closed=False):
    """Stitch successive counterclockwise sections viewed from the far end."""
    rings = np.asarray(rings)
    count, sides, _ = rings.shape
    ix = np.arange(count * sides).reshape(count, sides)
    a = ix if closed else ix[:-1]
    b = np.roll(a, -1, axis=1)
    c, d = (a + sides) % ix.size, (b + sides) % ix.size
    tri = np.stack((a, b, d, a, d, c), axis=-1).reshape(-1, 3)
    if not closed:
        caps = [[0, j + 1, j] for j in range(1, sides - 1)]
        tri = np.vstack((tri, caps, np.asarray(caps)[:, ::-1] + ix.size - sides))
    return _mesh(material, rings, tri)


def _sweep(material, path, radius, sides, axis, closed=False):
    """A planar centre line with a constant binormal and a tapered profile."""
    path = np.asarray(path, float)
    tangents = np.roll(path, -1, axis=0) - np.roll(path, 1, axis=0)
    if not closed:
        tangents[0], tangents[-1] = path[1] - path[0], path[-1] - path[-2]
    normal = np.cross(_unit(tangents), axis)
    phi = np.arange(sides)[:, None] * (2 * np.pi / sides)
    ring = np.cos(phi) * axis + np.sin(phi) * normal[:, None, :]
    return _shell(material, path[:, None, :] + np.asarray(radius).reshape(-1, 1, 1) * ring, closed)


def _rod(material, a, b, radius, sides=8):
    a, b = np.asarray(a), np.asarray(b)
    u = _unit(b - a)
    axis = _unit(np.cross(u, np.eye(3)[np.argmin(abs(u))]))
    return _sweep(material, [a, b], radius, sides, axis)


def _box(material, center, size, axes=(X, Y, Z)):
    u, v, w = np.asarray(size)[:, None] * axes / 2
    corners = np.array([-u - v, u - v, u + v, -u + v]) + center
    return _shell(material, [corners - w, corners + w])


def deck(low=False):
    """Recessed floor socket. The hook seats across the raised bar at y=.057."""
    if low:
        yield _box("dark", (0, 3, 0), (120, 6, 158))
        yield _sweep("steel", [(-39, 5, 0), (-26, 57, 0), (26, 57, 0), (39, 5, 0)], 10, 4, Z)
        return

    # The inset uses an occluded centre so it can lie on an uncut cargo floor.
    outline = np.array(
        [[-55, 83], [55, 83], [64, 74], [64, -74], [55, -83], [-55, -83], [-64, -74], [-64, 74]]
    )

    def ring(width, height):
        return outline[:, :1] * width * X + outline[:, 1:] * width * Z + height * Y

    yield _shell("steel", [ring(1, 0), ring(0.98, 4), ring(0.86, 4), ring(0.83, 0)], True)
    yield _shell("dark", [ring(0.85, 0), ring(0.85, 1)])
    yield _rod("brass", (-50, 13, 0), (50, 13, 0), 12)
    for s in (-1, 1):
        yield _rod("steel", (37 * s, 15, 0), (53 * s, 15, 0), 15)
        for z in (-66, 66):
            yield _rod("bright", (57 * s, 3, z), (57 * s, 5, z), 4, 6)
    yield _sweep(
        "steel",
        [
            (-33, 14, 0),
            (-33, 37, 0),
            (-30, 49, 0),
            (-20, 57, 0),
            (20, 57, 0),
            (30, 49, 0),
            (33, 37, 0),
            (33, 14, 0),
        ],
        8.5,
        8,
        Z,
    )


def _side(x, z):
    # Pierced stampings. The wedge-shaped opening passes through both sides.
    rim = [
        (-28, 153),
        (21, 153),
        (27, 166),
        (29, 216),
        (26, 265),
        (19, 283),
        (10, 289),
        (-9, 289),
        (-22, 278),
        (-27, 239),
        (-31, 171),
    ]
    hole = [
        (-15, 175),
        (10, 175),
        (15, 181),
        (15, 211),
        (10, 229),
        (6, 236),
        (2, 240),
        (-5, 240),
        (-10, 233),
        (-15, 216),
        (-18, 183),
    ]

    def section(poly, offset):
        return np.asarray([(x + offset, y, z(d)) for y, d in poly])

    bevel = [(y * 0.935, 219 + (d - 219) * 0.969) for y, d in rim]
    sections = [section(rim, -3), section(rim, 3)]
    sections.insert(0 if x < 0 else 2, section(bevel, -4 if x < 0 else 4))
    sections.extend([section(hole, 4 if x > 0 else 3), section(hole, -4 if x < 0 else -3)])
    return _shell("gold", sections, True)


def _collar(z):
    # Separate flanges and open slots reveal the dark annular hub between them.
    yield _rod("brass", z(131) * Z, z(138) * Z, (33, 38), 14)
    yield _rod("gold", z(152) * Z, z(159) * Z, (38, 34), 14)
    yield _rod("dark", z(137) * Z, z(153) * Z, 31, 12)
    for theta in np.arange(14) * (np.pi / 7):
        r = np.array([np.cos(theta), np.sin(theta), 0])
        t = np.cross(Z, r)
        # Taper the lands to let polished edges catch changing cabin light.
        end = np.array([31 * r - 5 * t, 37 * r - 3 * t, 37 * r + 3 * t, 31 * r + 5 * t])
        yield _shell("gold", [end + z(137) * Z, end + z(153) * Z])


def device(length=0.30, low=False, lever=True):
    """Hook origin to first link centre along +Z. The first link lies in XZ.

    Keep the hook at the stowage rail diameter, even on the shorter truck
    fittings. Stretch the spindle and frame longitudinally to fit the pose.
    """
    if not np.isfinite(length) or length <= 0.05:
        raise ValueError("The tensioner body needs room beyond the hook")
    scale = (length * 1000 - 50) / 250

    def z(d):
        return 50 + (d - 50) * scale

    if low:
        yield _sweep(
            "gold", [(0, 19, 6), (0, 15, -14), (0, -11, -17), (0, -20, 5), (0, 0, 50)], 9, 4, X
        )
        yield _rod("steel", 43 * Z, z(140) * Z, 11, 4)
        yield _rod("gold", z(130) * Z, z(165) * Z, 38, 6)
        for side in (-1, 1):
            yield _box("gold", (side * 23, 0, z(222)), (7, 48, 144 * scale))
        yield _rod("brass", z(255) * Z, z(302) * Z, 21, 4)
        if lever:
            yield _box("bright", (0, 25, z(220)), (20, 10, 105 * scale))
        return

    # Forged hook with a narrowed tip and its spring keeper.
    hook = [
        (0, 0, 49),
        (0, -1, 37),
        (0, -10, 23),
        (0, -18, 7),
        (0, -17, -5),
        (0, -10, -14),
        (0, 0, -17),
        (0, 10, -14),
        (0, 17, -6),
        (0, 17, 5),
        (0, 14, 13),
    ]
    yield _sweep("gold", hook, [11, 11, 10, 9, 8, 8, 8, 8, 7, 6, 4], 8, X)
    yield _rod("steel", (0, 15, 9), (0, 6, 38), 3.5, 5)
    yield _rod("brass", 39 * Z, 52 * Z, (13, 11))

    # Slanted, alternating crests and valleys keep the threaded silhouette
    # readable when the environment reflection crosses the screw.
    phi = np.arange(8)[:, None] * (np.pi / 4)
    circle = np.cos(phi) * X + np.sin(phi) * Y
    turns = max(5, round((z(135) - 49) / 7.6))
    heights = np.linspace(49, z(135), 2 * turns + 1)
    rings = [
        (8.5 + 2.8 * (i % 2)) * circle + (h + 1.6 * np.sin(phi)) * Z for i, h in enumerate(heights)
    ]
    yield _shell("brass", rings)
    yield from _collar(z)

    for side in (-1, 1):
        yield _side(23 * side, z)
        yield _rod("bright", (26 * side, 0, z(265)), (31 * side, 0, z(265)), 10, 8)
        yield _rod("dark", (30 * side, 0, z(265)), (32 * side, 0, z(265)), 5, 6)
        yield _rod("brass", (24 * side, -12, z(249)), (30 * side, -12, z(249)), 5, 6)

    # Cross pin, clasp and chain seat. Leave the centre window clear.
    yield _rod("dark", (-27, 0, z(265)), (27, 0, z(265)), 9)
    for sign in (-1, 1):
        yield _box("brass", (0, sign * 15, z(278)), (38, 8, 54 * scale))
    yield _rod("steel", (0, -17, z(300)), (0, 17, z(300)), 7)
    if lever:
        yield _rod("brass", (-28, 18, z(221)), (28, 18, z(221)), 5)
        yield _box("gold", (0, 23, z(222)), (20, 8, 89 * scale))
        yield _box("bright", (0, 29, z(197)), (28, 5, 42 * scale))
        yield _box("dark", (0, 31, z(193)), (22, 3, 5 * scale))


def tail(low=False):
    """A few alternating oval links resting on the deck and trailing toward +X."""
    if low:
        return
    angle = np.linspace(-np.pi / 2, np.pi / 2, 5)
    center = np.zeros(3)
    previous = X
    for i, yaw in enumerate((0.0, -0.12, -0.31, -0.16, 0.22, 0.40, 0.34)):
        axis = X * np.cos(yaw) + Z * np.sin(yaw)
        lateral = np.cross(axis, Y)
        across = (lateral + (-1) ** i * Y) / np.sqrt(2.0)
        if i:
            center = center + 23 * (previous + axis)
        half = (14 + 15 * np.cos(angle))[:, None] * axis + (15 * np.sin(angle))[:, None] * across
        path = center + np.vstack((half, -half))
        key, points, tri = _sweep(
            "steel" if i % 3 else "bright", path, 6.0, 5, np.cross(axis, across), True
        )
        points[:, 1] -= points[:, 1].min()
        yield key, points, tri
        previous = axis
