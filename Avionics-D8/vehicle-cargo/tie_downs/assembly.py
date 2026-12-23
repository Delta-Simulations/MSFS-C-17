"""C-17 cosmetic hardware. All positions refer to the mod's mesh, in metres."""

from pathlib import Path
import os
import sys
import numpy as np
from scipy.spatial.transform import Rotation
import hardware_mesh as hw

CARGO = Path(__file__).resolve().parents[1]
RIG = CARGO / "C17-Abrams/Rigged"
sys.path[:0] = [str(RIG), str(RIG / "SimCrew"), str(CARGO / "C17-Black-Hawks")]
import chains  # noqa: E402
import rigging  # noqa: E402
from hardware_mesh import X, Y, Z  # noqa: E402


def unit(v):
    return v / np.linalg.norm(v)


def frame(direction):
    u = unit(direction)
    x = unit(np.cross(Y, u))
    return np.stack((x, np.cross(u, x), u))


def orient(rows, origin, axes):
    for mat, v, f in rows:
        yield mat, v @ axes + origin, f


def key(i):
    return (-1 if i % 8 < 4 else 1, i % 4 < 2, i % 2 == 0)


def tank_points(i):
    """Preserve all eight animated attachment sites. Fan the other eight out on the adjacent rails."""
    s, front, outer = key(i)
    toe, top = chains.endpoints(s, front, outer)
    if i >= 8:
        if outer:
            toe[0] = -2.4257 if s < 0 else 2.4212
            toe[2] = -5.307 if front else 5.522
            top += [s * (0.027 if front else 0.017), 0.014, 0.005 if front else 0.018]
        else:
            toe[0] = s * 0.770
            toe[2] = -4.791 if front else 5.005
            top += [s * 0.016, -0.005, 0.002 if front else 0.015]
    return toe, top


def poses(i):
    """Pair the added hook with its worker. Recompute the lift about the new fixed pivot."""
    s, front, outer = key(i)
    toe, eye = tank_points(i)
    time = np.clip(np.arange(401) * 0.25 + (-0.12 if outer else 0.12), 0, 100)
    target = rigging.poses(s, front, outer, time)[3]
    old = chains.endpoints(s, front, outer)[1]
    target += eye - old
    # Offset the second run vertically during pickup so its links clear the first.
    rest = (rigging.hit(s, front, outer) - time) / 12.0
    blend = np.clip(rest, 0, 1)
    target[:, 1] += 0.023 * blend**2 * (3 - 2 * blend)
    ray = target - toe
    axis = unit(eye - toe)
    reach = np.linalg.norm(ray, axis=1, keepdims=True)
    dest = ray / reach
    rotation = Rotation.from_quat(np.column_stack((np.cross(axis, dest), 1 + dest @ axis)))
    scale = np.broadcast_to(reach / np.linalg.norm(eye - toe), ray.shape).copy()
    tr = toe - rotation.apply(toe * scale)
    rot = rotation.as_quat()
    tr[rest <= 0] = 0
    rot[rest <= 0] = [0, 0, 0, 1]
    scale[rest <= 0] = 1
    return tr, rot, scale


def sleeve(mat, points, radius, segments=6, closed=False):
    """Sweep the visible surface of a tube with a stable cross-section."""
    p = np.asarray(points)
    d = np.roll(p, -1, axis=0) - np.roll(p, 1, axis=0)
    if not closed:
        d[0] = p[1] - p[0]
        d[-1] = p[-1] - p[-2]
    d /= np.linalg.norm(d, axis=1, keepdims=True)
    pole = (
        unit(np.cross(d[0], d[np.argmax(np.linalg.norm(np.cross(d[0], d), axis=1))]))
        if closed
        else np.eye(3)[np.argmin(abs(d).max(axis=0))]
    )
    a = np.cross(d, pole)
    a /= np.linalg.norm(a, axis=1, keepdims=True)
    b = np.cross(d, a)
    theta = np.arange(segments)[:, None] * (2 * np.pi / segments)
    vertices = p[:, None, :] + radius * (a[:, None, :] * np.cos(theta) + b[:, None, :] * np.sin(theta))
    k = np.arange((len(p) if closed else len(p) - 1) * segments)
    j = k + 1 - (k % segments == segments - 1) * segments
    t = len(p) * segments
    faces = np.vstack(
        (np.c_[k, j, (k + segments) % t], np.c_[j, (j + segments) % t, (k + segments) % t])
    )
    return mat, vertices.reshape(-1, 3), faces


def link(center, u, v, pitch, gauge, material):
    a = np.linspace(-np.pi / 2, np.pi / 2, 5)[:, None]
    w = 2.52 * gauge
    arc = (0.5 * pitch + gauge - w + w * np.cos(a)) * u + w * np.sin(a) * v
    return sleeve(material, center + np.vstack((arc, -arc)), gauge, 5, True)


def spare(origin, x, low):
    """Short free links hanging over the side of the fixed bail and resting on the floor."""
    if low:
        return
    along = unit(x)
    side = np.cross(along, Y)
    yield link(origin + 0.035 * Y + 0.020 * along, Y, side, 0.045, 0.0058, "steel")
    yield from orient(hw.tail(), origin + 0.045 * along, np.stack((along, Y, side)))


def socket(base, direction, low, height=0.057):
    x = unit(np.cross(Y, direction))
    axes = np.array([x, Y * (height / 0.057), np.cross(x, Y)])
    yield from orient(hw.deck(low), base + 0.00025 * Y, axes)


def boards(low):
    for v, tri, rgb, *_ in rigging.boards(int(low)):
        if rgb in (chains.PINE[0], chains.GRAIN[0]):
            yield "wood" if rgb == chains.PINE[0] else "grain", v, tri


def tank_chain(i, low):
    s, front, outer = key(i)
    toe, eye = tank_points(i)
    axes = frame(eye - toe)
    side, up, u = axes
    length = np.linalg.norm(eye - toe)
    handle = i < 8 and not outer
    body = 0.333 if handle else 0.323 + 0.006 * (i % 4)
    yield from orient(hw.device(body, low, not handle), toe, axes)
    if handle:
        # The separate original animated handle rotates about this cross pin.
        p = toe + 0.132 * u
        yield sleeve("brass", [p - 0.034 * side, p + 0.052 * side], 0.012, 6)
    if low:
        yield sleeve("steel", [toe + body * u, eye], 0.014, 5)
        return
    last = length - 0.056
    count = round((last - body) / 0.061)
    pitch = (last - body) / count
    for j in range(count + 1):
        roll = j * np.pi / 2 + 0.18 * j / count + 0.05 * np.sin(0.65 * j)
        v = np.cos(roll) * side + np.sin(roll) * up
        yield link(
            toe + (body + pitch * j) * u,
            u,
            v,
            pitch,
            0.0076,
            "bright" if (j + 3 * i) % 7 == 3 else "steel",
        )
    across = up if count % 2 == 0 else side
    yield link(eye - 0.017 * u, u, across, 0.055, 0.0086, "brass")


def arm(i, low):
    """Channel-section grip with a riveted pivot at the original animated joint."""
    toe, eye = tank_points(i)
    side, up, u = frame(eye - toe)
    h = toe + 0.132 * u + 0.041 * side
    axis = unit(u + 0.29 * up)
    axes = np.array([side, np.cross(axis, side), axis])

    def channel():
        yield hw._rod("brass", -10 * X, 11 * X, 17, 8 if low else 12)
        if low:
            yield hw._box("brass", 134 * Z, (10, 20, 273))
        else:
            yield hw._rod("bright", 11 * X, 14 * X, 10, 10)
            yield hw._rod("dark", 14 * X, 16 * X, 6, 6)
            # Cutout between the side rails, with diagonal die-stamped shoulders.
            for s in (-1, 1):
                yield hw._sweep(
                    "brass",
                    [
                        11 * Y * s,
                        11 * Y * s + 21 * Z,
                        8 * Y * s + 45 * Z,
                        8 * Y * s + 143 * Z,
                        6 * Y * s + 165 * Z,
                        6 * Y * s + 210 * Z,
                    ],
                    5,
                    6,
                    X,
                )
            for d in [31, 170, 207]:
                yield hw._rod("gold", d * Z - 12 * Y, d * Z + 12 * Y, 5)
            yield hw._rod("bright", -8 * X + 167 * Z, 8 * X + 167 * Z, 6)
        yield hw._rod("gold", 175 * Z, 195 * Z, (8, 14), 8)
        yield hw._rod("brass", 195 * Z, 264 * Z, 13, 8)
        yield hw._rod("dark", 264 * Z, 273 * Z, (13, 11), 8)
        if not low:
            for d in (198, 208, 246, 256):
                yield hw._rod("gold", d * Z, (d + 3) * Z, 14, 10)
            yield hw._rod("steel", 273 * Z, 276 * Z, 9)

    yield from orient(channel(), h, axes)


def far_eyes():
    """Reinstate the lug silhouettes lost when the distant hull was simplified."""
    for s in (-1, 1):
        for front in (True, False):
            eye = chains.endpoints(s, front, True)[1] - 0.017 * s * X
            center = eye + (0.01 * Y if front else 0.004 * Y)
            stand = Y * (0.103 if front else 0.114) + Z * (0.142 if front else -0.058)
            # Both ends bury into the reduced hull, keeping the loops with the vehicle as it drives.
            path = [
                center + stand - 0.056 * X,
                center + stand * 0.56 - 0.053 * X,
                center - 0.035 * X,
                center + 0.035 * X,
                center + stand * 0.56 + 0.053 * X,
                center + stand + 0.056 * X,
            ]
            yield sleeve("tow", path, 0.022, 6)
            yield sleeve("tow", [center + stand - 0.064 * X, center + stand + 0.064 * X], 0.028, 6)


def tank_fixed(low):
    yield from boards(low)
    for i in range(16):
        toe, eye = tank_points(i)
        base = toe - 0.057 * Y
        yield from socket(base, eye - toe, low)
        s, front, outer = key(i)
        dz = -1 if front else 1
        # A few spare links lie behind the fitting, away from the stretched runs.
        yield from spare(base, dz * Z + s * X * (0.17 if i >= 8 else -0.39), low)


def trucks(low):
    # Truck bindings are shared by all eight animated runs and use local +Y.
    axes = np.array([X, -Z, Y])
    # These animated pivots are lower than the tank and helicopter rings.
    # Narrow only the hook bend so its underside stays above the deck.
    barrel = []
    for mat, v, f in hw.device(0.2, low, False):
        bend = np.clip((0.05 - v[:, 2]) / 0.04, 0, 1)
        v = v * (1 - 0.32 * bend[:, None])
        barrel.append((mat, v @ axes, f))
    yield "barrel", barrel
    yield "eye", list(socket(-0.023 * Y, Z, low, 0.023))
    if low:
        yield "links", [sleeve("steel", [0 * Y, 0.192 * Y], 0.012, 5)]
    else:
        yield (
            "links",
            [
                link((j + 0.5) * 0.048 * Y, Y, X if j % 2 == 0 else Z, 0.048, 0.0061, "steel")
                for j in range(4)
            ],
        )
    yield (
        "handle",
        [
            sleeve("brass", [0 * Y, 0.19 * Y], 0.011),
            sleeve("gold", [0.104 * Y, 0.174 * Y], 0.017),
            sleeve("dark", [0.174 * Y, 0.191 * Y], 0.018),
        ],
    )


def hawk(variant, slot, low):
    # Keep the verified upper hooks, boom eye contact, chain paths and slot-specific sockets.
    os.environ.setdefault("C17_CARGO_INPUT", str(CARGO))
    import anchors
    import restraints

    keep = {
        "Boom hook",
        "Keeper",
        "Keeper pin",
        "Hook swivel",
        "Sling hook",
        "Shackle",
        "Shackle pin",
        "Lug",
        "Lug shoulder",
        "Oblong link",
        "Chain",
    }
    palette = {200: "steel", 201: "dark", 202: "bright", 203: "brass", 209: "steel"}
    for i, (eye, floor) in enumerate(anchors.runs(variant, slot)):
        toe = floor + anchors.SWIVEL_HEIGHT * Y
        u = unit(eye - toe)
        axes = frame(u)
        yield from socket(floor, u, low, anchors.SWIVEL_HEIGHT)
        yield from orient(hw.device(0.278, low), toe, axes)
        yield from spare(floor, -unit(u - Y * u[1]), low)
        for label, m, p, f, *_ in restraints.run(eye, floor, i, low):
            if label in keep:
                yield palette[m], p, f
