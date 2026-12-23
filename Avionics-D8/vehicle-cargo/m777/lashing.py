"""Visual chain meshes for the C-17 static cargo preset, in the simulator's coordinate system.

Per prop, the four local surface anchors are supplied in (-X,-Z), (+X,-Z),
(-X,+Z), (+X,+Z) order. X is lateral, Y up and the model faces -Z. All
meshes are cosmetic. There is no real cargo physics or loading calculation.
"""

import sys
from pathlib import Path

import numpy as np
from scipy.optimize import linear_sum_assignment
from scipy.spatial.transform import Rotation

# Import the existing tank fittings before the native mesh adapter.
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "tie_downs"))
import assembly as art
import hardware_mesh as hw

X, Y, Z = np.eye(3)
DECK = -1.701824
# Surface picks on the transported game prop, against meshes 5 and 6.
ANCHORS = np.array(
    [
        [-0.255, 1.0, -2.682067],
        [0.255, 1.0, -2.682067],
        [-0.860, 0.710, 1.018467],
        [0.860, 0.710, 1.015657],
    ]
)
# Recess centres measured from Int_1 in the unmodified C_17_floor meshes.
RAILS = (-2.4257, -1.7274, -0.7702, 0.0, 0.7702, 1.7377, 2.4212)
ROWS = np.array(
    [
        -6.1803,
        -5.6541,
        -5.1385,
        -4.6230,
        -4.1074,
        -3.5919,
        -3.0763,
        -2.5608,
        -2.0452,
        -1.5297,
        -1.0138,
        -0.4981,
        0.0176,
        0.5334,
        1.0491,
        1.5648,
        2.0805,
        2.5963,
        3.1120,
        3.6277,
        4.1434,
        4.6592,
        5.1749,
        5.6906,
        6.2063,
        6.7220,
        7.2378,
        7.7535,
        8.2692,
        8.7849,
        9.3007,
        9.8164,
        10.3321,
        10.8478,
        11.3636,
        11.8793,
        12.3950,
        12.9107,
        13.4264,
    ]
)
# Omit the last outermost sockets where the folded seat edges taper in.
SOCKETS = np.array(
    [
        (x, z)
        for x in RAILS
        for z in ROWS
        if z <= (10.8478 if abs(x) > 2 else 12.9107 if abs(x) > 1 else 13.4264)
    ]
)


def rotation(yaw):
    return Rotation.from_euler("y", yaw, degrees=True).as_matrix()


def assign(poses, anchors=ANCHORS):
    """Choose distinct deck recesses for the whole scene. Returns world XZ as (N,4,2)."""
    poses = list(poses)
    anchors = np.broadcast_to(np.asarray(anchors, float), (len(poses), 4, 3))
    costs = []
    for (origin, yaw), eyes in zip(poses, anchors, strict=True):
        # Deck sockets stay fixed in the cabin even for props facing the other way.
        loc = (
            np.column_stack((SOCKETS[:, 0], np.full(len(SOCKETS), DECK), SOCKETS[:, 1])) - origin
        ) @ rotation(yaw)
        for i, eye in enumerate(eyes):
            side = 1 if i % 2 else -1
            end = -1 if i < 2 else 1
            dx = side * (loc[:, 0] - eye[0])
            dz = end * (loc[:, 2] - eye[2])
            cost = ((dx - 0.85) / 0.52) ** 2 + ((dz - 1.12) / 0.55) ** 2
            cost += 20.0 * (dz < 0.25) + 15.0 * (dx < 0.12)
            cost += 40.0 * (np.abs(loc[:, 0]) > 1.41)
            cost += 1000.0 * (np.hypot(dx, dz) < 0.45)
            costs.append(cost)
    _, columns = linear_sum_assignment(np.stack(costs))
    return SOCKETS[columns].reshape(len(poses), 4, 2)


def _plate(base, axes, low):
    # Keep the recess aligned to the floor art, rotating the bail to face the chain.
    for i, (tag, v, f) in enumerate(hw.deck(low)):
        points = v @ axes if i >= (1 if low else 2) else v
        yield tag, points + base + 0.00025 * Y, f


def _upper(eye, axes, low):
    """A pair of tabs intersects the cargo mesh and holds the end of the last link."""
    side, up, u = axes
    if low:
        yield art.sleeve("dark", [eye - 0.115 * u, eye + 0.021 * u], 0.027, 5)
        return
    for s in (-1, 1):
        yield hw._box("dark", 1000 * (eye + s * 0.023 * side - 0.006 * u), (11, 48, 63), axes)
    yield hw._rod(
        "steel",
        (eye - 0.003 * u - 0.038 * side) * 1000,
        (eye - 0.003 * u + 0.038 * side) * 1000,
        11,
        7,
    )
    yield hw._rod(
        "brass",
        (eye - 0.003 * u - 0.042 * side) * 1000,
        (eye - 0.003 * u - 0.035 * side) * 1000,
        13,
        6,
    )
    # The eye and link planes alternate as they do on each visible chain.
    yield art.sleeve(
        "steel",
        [
            eye - dist * u + lateral * side
            for dist, lateral in [
                (0.020, -0.022),
                (0.049, -0.028),
                (0.073, -0.022),
                (0.081, 0.0),
                (0.073, 0.022),
                (0.049, 0.028),
                (0.020, 0.022),
            ]
        ],
        0.009,
        6,
    )
    yield art.sleeve(
        "brass",
        [
            eye - dist * u + lateral * up
            for dist, lateral in [
                (0.122, 0),
                (0.104, 0.019),
                (0.080, 0.020),
                (0.066, 0.011),
                (0.065, -0.009),
                (0.077, -0.018),
                (0.094, -0.013),
            ]
        ],
        0.0094,
        6,
    )
    yield hw._rod("dark", (eye - 0.137 * u) * 1000, (eye - 0.112 * u) * 1000, 14, 6)


def _links(foot, axes, start, stop):
    side, _up, u = axes
    length = stop - start
    count = max(3, round(length / 0.057))
    pitch = length / count
    sag = min(0.010, length * 0.008)
    for i in range(count + 1):
        t = i / count
        center = foot + (start + t * length) * u - sag * 4 * t * (1 - t) * Y
        tangent = art.unit(u + 4 * sag * (2 * t - 1) / length * Y)
        roll = i * np.pi / 2 + 0.22 * t + 0.05 * np.sin(i * 0.57)
        across = np.cos(roll) * side + np.sin(roll) * np.cross(tangent, side)
        yield art.link(center, tangent, across, pitch, 0.0067, "bright" if i % 6 == 1 else "steel")


def run(low, eye, base, tail, index):
    """Generate one local chain including its fittings."""
    foot = base + 0.057 * Y
    length = np.linalg.norm(eye - foot)
    if length < 0.57 or np.linalg.norm((eye - foot)[[0, 2]]) < 0.01:
        raise ValueError("No visible link span between the selected contacts")
    axes = art.frame(eye - foot)
    side, _up, u = axes
    yaw = np.array([side, Y, np.cross(side, Y)])
    yield from _plate(base, yaw, low)
    body = 0.279 + 0.004 * index
    yield from art.orient(hw.device(body, low), foot, axes)
    if low:
        yield art.sleeve("steel", [foot + body * u, eye - 0.10 * u], 0.013, 5)
    else:
        yield from _links(foot, axes, body, length - 0.135)
        # Short spare links on the deck with just enough variation to avoid repeated patterns.
        for j, row in enumerate(art.spare(base, tail, False)):
            if j > 3 + index % 2:
                break
            yield row
    yield from _upper(eye, axes, low)


def parts(low, origin, anchors=ANCHORS, yaw=0, *, sockets=None):
    """Yield local material, position, triangle batches for one static prop."""
    eyes = np.asarray(anchors, dtype=float)
    origin = np.asarray(origin, dtype=float)
    if eyes.shape != (4, 3) or origin.shape != (3,):
        raise ValueError("Expected local 4x3 contacts and a world XYZ origin")
    if sockets is None:
        sockets = assign([(origin, yaw)], eyes)[0]
    matrix = rotation(yaw)
    for i, (eye, (x, z)) in enumerate(zip(eyes, sockets, strict=True)):
        foot = (np.array([x, DECK, z]) - origin) @ matrix
        # Follow the rail by the wall. Keep the spare links away from the neighbouring seat.
        sign = np.sign((foot - eye) @ matrix[2]) or 1
        if z <= -6.1 or z >= 12.9:
            sign = 1 if z < 0 else -1
        tail = (sign * Z - (0.21 if abs(x) > 2.0 else 0.10) * np.sign(x) * X) @ matrix
        yield from run(low, eye, foot, tail, i)
