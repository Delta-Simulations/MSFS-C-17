"""Static recesses and six independently visible tool groups for the C-17 cabin.

These are display meshes only. Place directly under the airframe root in both
interiors. The shell extends behind the trim to meet the sloped distance wall.
"""

from collections import defaultdict

import numpy as np

if __package__:
    from .hardware_mesh import _rod, _shell, device
else:
    from hardware_mesh import _rod, _shell, device


# The aft cabin wall panels sit above the seat line and forward of the jump
# signals. Local +Z points into the cabin. Profile dimensions are millimetres.
WALL = 2.73965
HEIGHT = 0.079
STATIONS = (-3.165, -2.705, -2.245)
RAIL = 115
DEPTH = 53
SLOTS = (-146, -49, 48, 145)


def _rim(width, height, radius, z, low):
    """Rounded rectangle, counterclockwise viewed from the aisle."""
    corners = np.array([[1, 1], [-1, 1], [-1, -1], [1, -1]])
    phi = (np.arange(4)[:, None] + np.linspace(0, 1, 2 if low else 4)) * np.pi / 2
    origin = corners * [width - radius, height - radius]
    xy = origin[:, None, :] + radius * np.stack([np.cos(phi), np.sin(phi)], axis=2)
    return np.column_stack((xy.reshape(-1, 2), np.full(phi.size, z)))


def _stencil():
    """Two small lines of painted lettering, visible behind the tensioners."""
    # Top, upper right, lower right, base, lower left, upper left, midline.
    glyphs = {
        "S": "acdfg",
        "T": "ah",
        "O": "abcdef",
        "W": "bcefij",
        "A": "abcefg",
        "G": "acdefk",
        "E": "adefg",
        "I": "adh",
        "D": "ablmef",
        "N": "bcefno",
        " ": "",
    }
    strokes = dict(
        a=(0, 9, 11, 9),
        b=(11, 9, 11, 0),
        c=(11, 0, 11, -9),
        d=(11, -9, 0, -9),
        e=(0, -9, 0, 0),
        f=(0, 0, 0, 9),
        g=(0, 0, 11, 0),
        h=(5.5, 9, 5.5, -9),
        i=(0, -9, 5.5, -1),
        j=(5.5, -1, 11, -9),
        k=(5.5, 0, 11, 0),
        l=(11, 0, 6, -9),
        m=(6, -9, 0, -9),
        n=(0, 9, 5.5, 0),
        o=(5.5, 0, 11, -9),
    )
    points, faces = [], []
    for text, y in (("STOWAGE", 50), ("TIE DOWN", 26)):
        for i, ch in enumerate(text):
            x = 16 * (i - 0.5 * (len(text) - 1)) - 5.5
            for segment in glyphs[ch]:
                x1, y1, x2, y2 = strokes[segment]
                a, b = np.array([x + x1, y + y1]), np.array([x + x2, y + y2])
                d = (b - a) / np.linalg.norm(b - a)
                w = np.array([-d[1], d[0]]) * 1.1
                a, b = a - d * 0.8, b + d * 0.8
                start = len(points)
                points.extend([a - w, b - w, b + w, a + w])
                faces.extend(np.array([(0, 1, 2), (2, 3, 0)]) + start)
    yield (
        "dark",
        np.column_stack((points, np.full(len(points), 11.6))) * 0.001,
        np.array(faces, np.int32),
    )


def _panel(low):
    # The backing overlaps the cabin wall. Both rails terminate inside the
    # side cheeks so that either mesh can be displayed with every tool gone.
    def profile(*rings):
        return [_rim(*params, low) for params in rings]

    if low:
        yield _shell(
            "paint",
            profile((225, 168, 14, -90), (225, 168, 14, 112), (201, 145, 12, 112), (201, 145, 12, 6)),
            True,
        )
        yield _shell("steel", profile((222, 164, 14, -89), (222, 164, 14, 8)))
    else:
        yield _shell("rubber", profile((225, 168, 18, -7), (225, 168, 18, 4)))
        yield _shell(
            "paint",
            profile(
                (223, 166, 17, 3),
                (219, 163, 16, 105),
                (216, 160, 15, 113),
                (213, 157, 14, 115),
                (205, 149, 14, 115),
                (201, 145, 14, 110),
                (199, 143, 14, 24),
                (194, 138, 11, 11),
                (187, 131, 10, 9),
            ),
            True,
        )
        yield _shell("paint", profile((202, 146, 14, 6), (202, 146, 14, 11)))
        yield from _stencil()
        for x in (-202, 202):
            for y in (-144, 144):
                yield _rod("steel", (x, y, 108), (x, y, 116), 4.2, 8)
                yield _rod("dark", (x, y, 115), (x, y, 116.5), 1.9, 4)

    for height, depth in [(RAIL, DEPTH), (-90, 102)]:
        yield _rod("steel", (-204, height, depth), (204, height, depth), 7, 4 if low else 10)
        if not low:
            for side in (-1, 1):
                yield _rod("bright", (193 * side, height, depth), (202 * side, height, depth), 11, 8)


def _tools(low):
    # Rotate +Z (hook to free end) down, preserving the horizontal hook axis.
    # Slightly stagger the exposed spindle lengths across the four slots.
    for x, length in zip(SLOTS, (0.241, 0.233, 0.239, 0.244)):
        offset = np.array([x, RAIL, DEPTH]) * 0.001
        for material, v, f in device(length, low):
            yield material, v[:, [0, 2, 1]] * [1, -1, 1] + offset, f


def _place(parts, station, side):
    center = np.array([side * WALL, HEIGHT, station])
    for material, v, f in parts:
        yield material, v[:, [2, 1, 0]] * [-side, 1, side] + center, f


def _batch(parts):
    buckets = defaultdict(list)
    for material, v, f in parts:
        buckets[material].append((v, f))
    rows = []
    for material, pieces in buckets.items():
        verts, faces = zip(*pieces)
        starts = np.cumsum([0] + [len(p) for p in verts[:-1]], dtype=np.int32)
        rows.append((material, np.vstack(verts), np.vstack([f + s for f, s in zip(faces, starts)])))
    return rows


def groups(low=False):
    """Yield the fixed Frame, then Bank1–Bank6 in alternating wall order."""
    locations = [(z, side) for z in STATIONS for side in (-1, 1)]
    frame = list(_panel(low))
    tools = list(_tools(low))
    yield "Frame", _batch(row for z, side in locations for row in _place(frame, z, side))
    for i, (z, side) in enumerate(locations, 1):
        yield f"Bank{i}", _batch(_place(tools, z, side))
