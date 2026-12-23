"""Decorative timber stands and shoring for the C-17 simulator model.

One prop, +Y up, the muzzle toward -Z. Coordinates are local to the axle.
The stand follows the chosen underside point. Wheel pads follow the tires.
"""

from collections import defaultdict

import numpy as np

X, Y, Z = np.eye(3)
COLORS = {
    "pine": ((200, 159, 105), 0.0, 0.80),
    "pine_light": ((225, 192, 143), 0.0, 0.78),
    "pine_grain": ((161, 117, 73), 0.0, 0.85),
}


def _solid(key, rings):
    """Convex sections, CCW looking back along the extrusion."""
    rings = np.asarray(rings, float)
    n, k = rings.shape[:2]
    p = np.arange(n * k).reshape(n, k)[:-1]
    q = np.roll(p, -1, axis=1)
    sides = np.stack((p, q, q + k, p, q + k, p + k), axis=-1).reshape(-1, 3)
    cap = np.array([[0, j + 1, j] for j in range(1, k - 1)])
    return key, rings.reshape(-1, 3), np.vstack((sides, cap, cap[:, ::-1] + (n - 1) * k))


def _plank(key, mid, along, width_axis, length, width, thick, detail):
    b, h = width / 2, thick / 2
    v, w = width_axis, np.cross(along, width_axis)
    if detail:
        d = min(0.003, 0.17 * min(b, h))
        outline = [
            (-b + d, -h),
            (b - d, -h),
            (b, -h + d),
            (b, h - d),
            (b - d, h),
            (-b + d, h),
            (-b, h - d),
            (-b, -h + d),
        ]
    else:
        outline = [(-b, -h), (b, -h), (b, h), (-b, h)]
    section = np.array([i * v + j * w for i, j in outline]) + mid
    delta = along * length / 2
    return _solid(key, [section - delta, section + delta])


def _stud(center, axis, radius, heights, scale, count):
    u = np.eye(3)[np.argmin(abs(axis))]
    # All the hardware is parallel to one of the cardinal axes.
    v = np.cross(axis, u)
    phi = (np.arange(count) + 0.5)[:, None] * (2 * np.pi / count)
    circle = radius * (np.cos(phi) * u + np.sin(phi) * v)
    return [center + axis * d + circle * r for d, r in zip(heights, scale, strict=True)]


def _wood_marks(rng, key, center, u, v, length, width):
    """Taper the strokes and alternate light fibres with darker knots."""
    n = np.cross(u, v)
    count = 4 if width > 0.085 else 3
    for j in range(count):
        base = rng.uniform(-0.29, 0.29)
        span = min(0.44 - abs(base), rng.uniform(0.09, 0.27))
        p = (
            center
            + u * (length * base)
            + v * (width * ((j + rng.uniform(0.2, 0.8)) / count - 0.5) * 0.8)
        )
        long = length * span
        r = rng.uniform(0.00065, 0.0019)
        hue = "pine" if key == "pine_light" else ("pine_grain" if j % 2 else "pine_light")
        if j == 0 and rng.random() < 0.65:
            # A small dark knot surrounded by a lighter tapered streak.
            hue = "pine_grain"
            r = min(0.0056, 0.055 * width)
            long = r * rng.uniform(1.65, 2.4)
        a = u * long + v * rng.uniform(-0.0017, 0.0017)
        b = v * r
        section = p + np.array([-a, -b, a, b])
        yield _solid(hue, [section - 0.0002 * n, section + 0.00075 * n])


def _build(
    low, support_z, underside, wheel_x, wheel_y, wheel_width, tube_x, stand_width, stand_depth, seed
):
    rng = np.random.default_rng(seed)

    def board(mid, u, v, length, width, height, light=False, marks=()):
        key = "pine_light" if light else "pine"
        yield _plank(key, mid, u, v, length, width, height, not low)
        if not low:
            w = np.cross(u, v)
            for face in marks:
                if abs(face) == 1:
                    yield from _wood_marks(
                        rng, key, mid + face * w * height / 2, u, face * v, length, width
                    )
                else:
                    sign = np.sign(face)
                    yield from _wood_marks(
                        rng, key, mid + sign * v * width / 2, u, -sign * w, length, height
                    )

    def fastener(pt, n):
        if low:
            return
        yield _solid("dark", _stud(pt, n, 0.014, [-0.0007, 0.0025], [1, 1], 8))
        yield _solid("steel", _stud(pt, n, 0.008, [0.002, 0.007], [1, 0.89], 6))

    x = stand_width / 2 - 0.063
    z = stand_depth / 2 - 0.093
    org = tube_x * X + support_z * Z
    unit = min(1.0, underside / 0.60)
    base, cell, top = 0.041 * unit, 0.069, 0.072 * unit
    y = underside - 0.024 * unit - top
    # A pair of long sill boards with pale uprights and transverse headers.
    for s in (-1, 1):
        yield from board(
            org + s * x * X + base / 2 * Y, Z, X, stand_depth, 0.126, base, marks=(1, 2 * s)
        )
        for t in (-1, 1):
            post = org + s * x * X + t * z * Z
            yield from board(
                post + (base + y) * 0.5 * Y,
                Y,
                X,
                y - base,
                cell,
                cell,
                light=(s == t),
                marks=(-t, 2 * s),
            )
        header = org + s * z * Z + (y + top / 2) * Y
        yield from board(header, X, Y, stand_width, top, 0.095, light=True, marks=(s, 2))
        for t in (-1, 1):
            yield from fastener(header + t * x * X + s * 0.0475 * Z, s * Z)

    # The saddle follows the tube across the centre of the stand.
    shoe = org + (y + top + 0.012 * unit) * Y
    yield _plank("pine" if low else "dark", shoe, Z, X, 2 * z + 0.090, 0.22, 0.024 * unit, False)
    if not low:
        for t in (-1, 1):
            yield from board(
                org + t * 0.139 * X + (y + top + 0.022 * unit) * Y,
                Z,
                X,
                2 * z + 0.08,
                0.038,
                0.044 * unit,
                marks=(1,),
            )

    # Two low cross slats, visible through the crossed diagonal strips.
    for s in (-1, 1):
        yield from board(
            org + s * z * Z + (base + 0.021 * unit) * Y,
            X,
            Z,
            2 * x - cell,
            0.06,
            0.042 * unit,
            light=s < 0,
            marks=(2 * s,),
        )

    h0, h1 = base + 0.052 * unit, y - 0.052 * unit
    middle = (h0 + h1) / 2 * Y
    span = h1 - h0
    for s in (-1, 1):
        for slope in (-1, 1):
            dr = X * (2 * x) + slope * span * Y
            length = np.linalg.norm(dr)
            u = dr / length
            offset = cell / 2 + 0.011
            # Front and rear faces each have two slats, one inside, one outside.
            n = s * slope * Z
            center = org + s * z * Z + middle + n * offset
            yield from board(
                center,
                u,
                np.cross(n, u),
                length + 0.052,
                0.057 * unit,
                0.022,
                light=slope > 0,
                marks=(1,),
            )
            if slope > 0:
                for t in (-1, 1):
                    yield from fastener(center + t * 0.5 * dr + 0.011 * n, n)
        dr = Z * (2 * z) + s * span * Y
        length = np.linalg.norm(dr)
        u = dr / length
        n = s * X
        center = org + n * (x + cell / 2 + 0.011) + middle
        yield from board(
            center, u, np.cross(n, u), length + 0.052, 0.055 * unit, 0.022, light=True, marks=(1,)
        )
        for t in (-1, 1):
            yield from fastener(center + t * 0.5 * dr + 0.011 * n, n)
        # Narrow skirting held just inside each side rail.
        if not low:
            yield from board(
                org + s * (x - cell / 2 - 0.01) * X + (base + 0.035 * unit) * Y,
                Z,
                Y,
                2 * z - cell,
                0.064 * unit,
                0.021,
                marks=(s,),
            )

    # Boards under each tire. The top contact and the deck never move between LODs.
    for s, rise in zip((-1, 1), wheel_y, strict=True):
        if rise == 0:
            continue
        pos = s * wheel_x * X + rise / 2 * Y
        width = wheel_width + 0.116
        if low or rise < 0.01:
            yield from board(pos, Z, X, 0.81, width, rise)
        else:
            for k in (-1, 0, 1):
                center = pos + (k * width / 3) * X
                yield from board(
                    center,
                    Z,
                    X,
                    0.81,
                    width / 3 - 0.002,
                    rise,
                    light=(k == s),
                    marks=(2 * k,) if k else (),
                )


def parts(
    low,
    support_z=-2.4,
    underside=1.05,
    wheel_x=0.83,
    wheel_y=0.065,
    wheel_width=0.28,
    *,
    tube_x=0.0,
    stand_width=0.82,
    stand_depth=0.66,
    seed=0,
):
    """Yield one material batch at a time for the existing Asobo mesh writer.

    Local tire bottoms are (+/-wheel_x, wheel_y, 0). Set wheel_y to zero to
    omit the wheel boards, or pass a pair of heights in -X, +X order.
    """
    heights = tuple(np.broadcast_to(wheel_y, (2,)).astype(float))
    if min(heights) < 0 or min(stand_width, stand_depth) < 0.30 or underside < 0.23:
        raise ValueError("Invalid timber mesh bounds")
    batches = defaultdict(list)
    for key, points, faces in _build(
        bool(low),
        support_z,
        underside,
        wheel_x,
        heights,
        wheel_width,
        tube_x,
        stand_width,
        stand_depth,
        seed,
    ):
        batches[key].append((points, faces))
    for key, items in batches.items():
        positions, indices = zip(*items, strict=True)
        offsets = np.cumsum([0] + [len(p) for p in positions[:-1]])
        faces = np.vstack([tri + a for tri, a in zip(indices, offsets, strict=True)])
        yield key, np.vstack(positions), faces.astype(np.int32)
