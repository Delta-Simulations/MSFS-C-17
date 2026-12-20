"""Fittings for the moving main landing gear, in metres at gear pose 200.

The four trucks share a reference profile. Native hose corners, pin centres
and separation between the axle, twist joint and slider come from the mesh.
Visible details follow C-17A walkaround 2372 and USAF image 8277285.
"""

from math import pi

import numpy as np
from hardware import Hardware, X, Y, Z
from model import unit

# Shock barrel, axle beam, shock rod, swivel fork, upper gear.
TRUCKS = (
    (479, 484, 486, 487, 488),
    (492, 498, 500, 501, 502),
    (508, 513, 515, 516, 517),
    (521, 527, 529, 530, 531),
)


def band(h, centre, axis, length, r, cell, sides=10, cap=False):
    p = np.array(centre)
    d = unit(np.asarray(axis)) * length / 2
    h.tube([p - d, p + d], r, cell, sides, cap)


def shoulder(h, centre, axis, profile, sides=16):
    """Joined annular shoulders with bevels, no stacked coplanar discs."""
    ax = unit(np.asarray(axis))
    u = unit(np.cross(ax, np.eye(3)[np.argmin(abs(ax))]))
    v = np.cross(ax, u)
    angle = np.arange(sides) * 2 * pi / sides
    radial = np.outer(np.cos(angle), u) + np.outer(np.sin(angle), v)
    last = None
    for dist, radius, material in profile:
        ring = np.asarray(centre) + ax * dist + radius * radial
        if last is not None:
            for j in range(sides):
                h.face([last[j - 1], last[j], ring[j], ring[j - 1]], material)
        last = ring


def pin(h, p, axis, radius, amber=False):
    """Retaining nut, dark seal, washer and captive centre."""
    p = np.array(p)
    outer = 10 if amber else 1
    profile = [
        (-0.12, 0.94, 1),
        (0.05, 0.94, 1),
        (0.10, 0.88, 0),
        (0.10, 0.79, 0),
        (0.14, 0.76, outer),
        (0.14, 0.60, outer),
        (0.06, 0.57, 7),
        (0.06, 0.45, 3),
    ]
    shoulder(
        h,
        p,
        axis,
        [(d * radius, r * radius, cell) for d, r, cell in profile],
        16 if amber else 12,
    )
    band(h, p + axis * 0.116 * radius, axis, 0.123 * radius, 0.54 * radius, 2, 8, True)
    band(h, p + axis * 0.18 * radius, axis, 0.014 * radius, 0.278 * radius, 9, 8, True)
    if amber:
        for angle in np.arange(10) * pi / 5:
            radial = X * np.cos(angle) + Y * np.sin(angle)
            band(
                h, p + radius * (0.144 * axis + 0.715 * radial), axis, 0.004, 0.003, 5, 5, False
            )


def upper(h):
    # Routing straps and grease seal around the trunnion barrel.
    c = np.array([4.036, -2.557])
    for y, r, depth, cell in [
        (-1.628, 0.156, 0.019, 1),
        (-1.746, 0.154, 0.008, 3),
        (-1.761, 0.157, 0.021, 0),
        (-2.053, 0.154, 0.012, 2),
        (-2.191, 0.184, 0.013, 1),
        (-2.392, 0.185, 0.012, 7),
        (-2.405, 0.189, 0.013, 2),
    ]:
        band(h, [c[0], y, c[1]], Y, depth, r, cell, 18)
    pin(h, [3.834, -2.305, -2.672], -Z, 0.082, True)
    pin(h, [3.834, -2.305, -2.441], Z, 0.075)
    # Cylindrical port bosses and fastener heads, opposed on the casting.
    for sign in (-1, 1):
        for y in (-1.815, -2.012):
            q = np.array([4.036, y, -2.557]) + sign * 0.144 * X
            band(h, q, X, 0.070, 0.058, 0, 10, True)
            band(h, q + sign * 0.037 * X, X, 0.011, 0.045, 3, 8, True)
            band(h, q + sign * 0.046 * X, X, 0.011, 0.035, 2, 6, True)


def sleeve(h, path, r, cell, ties):
    path = np.asarray(path)
    h.tube(path, r, cell, 7)
    for index, shade in ties:
        n = unit(path[index + 1] - path[index - 1])
        band(h, path[index], n, 0.018, r + 0.0031, shade, 7, True)


def fork(h):
    # Sleeve the existing rectangular tubing along the cast upper fork.
    # Rings follow the native four-corner cross-section centres, so they
    # continue to move with the swivel when the truck turns into the bay.
    inlet = [
        (4.193, -1.994, -2.477),
        (4.199, -2.087, -2.477),
        (4.207, -2.160, -2.476),
        (4.217, -2.209, -2.473),
    ]
    inside = inlet + [
        (4.228, -2.250, -2.471),
        (4.237, -2.298, -2.470),
        (4.242, -2.350, -2.468),
        (4.238, -2.403, -2.465),
        (4.225, -2.453, -2.459),
        (4.199, -2.498, -2.448),
        (4.165, -2.532, -2.435),
        (4.127, -2.554, -2.425),
        (4.087, -2.566, -2.418),
        (4.042, -2.570, -2.416),
        (3.993, -2.570, -2.421),
        (3.941, -2.568, -2.433),
        (3.913, -2.576, -2.446),
        (3.888, -2.600, -2.462),
        (3.863, -2.632, -2.480),
        (3.833, -2.667, -2.495),
        (3.793, -2.698, -2.505),
        (3.740, -2.718, -2.507),
        (3.679, -2.734, -2.499),
        (3.595, -2.758, -2.485),
        (3.499, -2.786, -2.469),
        (3.403, -2.812, -2.455),
        (3.320, -2.833, -2.447),
        (3.261, -2.844, -2.452),
        (3.229, -2.847, -2.474),
        (3.215, -2.854, -2.512),
        (3.213, -2.871, -2.554),
        (3.213, -2.899, -2.593),
        (3.212, -2.966, -2.640),
        (3.212, -3.033, -2.664),
        (3.212, -3.104, -2.669),
        (3.212, -3.174, -2.654),
    ]
    centre = np.asarray(inlet) - [0, 0, 0.026]
    junction = list(centre) + [
        (4.226, -2.247, -2.501),
        (4.229, -2.287, -2.503),
        (4.229, -2.330, -2.505),
        (4.227, -2.377, -2.502),
        (4.226, -2.426, -2.491),
        (4.228, -2.477, -2.468),
        (4.221, -2.531, -2.445),
        (4.196, -2.584, -2.433),
        (4.156, -2.631, -2.428),
        (4.107, -2.666, -2.426),
        (4.052, -2.685, -2.424),
        (3.996, -2.681, -2.417),
    ]
    branch = [
        (4.205, -1.990, -2.531),
        (4.211, -2.050, -2.531),
        (4.225, -2.118, -2.531),
        (4.235, -2.193, -2.531),
        (4.247, -2.366, -2.527),
        (4.240, -2.426, -2.518),
        (4.212, -2.470, -2.499),
        (4.166, -2.505, -2.474),
        (4.136, -2.540, -2.462),
        (4.121, -2.592, -2.453),
        (4.115, -2.647, -2.453),
        (4.127, -2.701, -2.448),
        (4.154, -2.740, -2.439),
        (4.195, -2.773, -2.434),
        (4.243, -2.790, -2.433),
        (4.289, -2.792, -2.451),
        (4.318, -2.784, -2.483),
        (4.329, -2.789, -2.516),
        (4.338, -2.785, -2.555),
        (4.345, -2.758, -2.649),
    ]
    sleeve(
        h, inside, 0.0147, 4, [(1, 13), (5, 0), (10, 10), (20, 5), (24, 10), (26, 0), (31, 2)]
    )
    sleeve(h, junction, 0.0142, 4, [(1, 13), (5, 0), (12, 2), (14, 5)])
    sleeve(h, branch, 0.0144, 4, [(2, 13), (7, 10), (10, 10), (14, 5), (16, 10)])
    # Short protective helical wrap over the flexible descent to the fork.
    a, b = np.array(branch[3:5])
    normal = unit(b - a)
    u = unit(np.cross(normal, X))
    v = np.cross(normal, u)
    t = np.linspace(0.04, 0.96, 43)
    phase = t * 14 * pi
    wrap = (
        a
        + (b - a) * t[:, None]
        + 0.0149 * (np.outer(np.sin(phase), v) + np.outer(np.cos(phase), u))
    )
    h.tube(wrap, 0.0042, 0, 4)
    # Distribution manifold and silver bent pipes under it.
    h.block([3.928, -2.684, -2.384], [0.177, 0.079, 0.030], 3, 2)
    h.block([3.928, -2.684, -2.366], [0.112, 0.048, 0.009], 7, 11)
    for x in (3.857, 4.000):
        h.nut(x, -2.684, -2.369, 0.008, 6)
    line = [
        (3.875, -2.721, -2.408),
        (3.875, -2.779, -2.398),
        (3.880, -2.824, -2.395),
        (3.891, -2.857, -2.401),
        (3.913, -2.883, -2.418),
        (3.950, -2.903, -2.449),
        (4.004, -2.919, -2.496),
        (4.061, -2.936, -2.542),
        (4.105, -2.951, -2.573),
        (4.148, -2.952, -2.594),
        (4.170, -2.917, -2.597),
        (4.174, -2.858, -2.592),
    ]
    second = list(np.array(line[:7]) + [0.043, 0, 0]) + [
        (4.081, -2.938, -2.530),
        (4.100, -2.992, -2.560),
        (4.201, -3.179, -2.541),
    ]
    for pipe, r in ((line, 0.017), (second, 0.011)):
        sleeve(h, pipe, r, 2, [(1, 7), (4, 3)])
        band(h, np.array(pipe[0]) + [0, -0.013, 0.002], (0, 1, -0.17), 0.029, 0.021, 6, 6, True)
    # Separated hose clips clamped to the existing fork.
    for q, d in [
        ((4.217, -2.208, -2.501), [0.051, 0.022, 0.111]),
        ((4.193, -1.961, -2.504), [0.058, 0.084, 0.168]),
        ((4.163, -2.744, -2.427), [0.043, 0.035, 0.065]),
    ]:
        h.block(np.array(q), d, 1, 0)
        h.nut(q[0], q[1], q[2] + d[2] * 0.5, 0.007, 3)
    # Inboard pivot and shock pin.
    pin(h, [3.175, -3.085, -2.404], -X, 0.070)
    pin(h, [4.292, -2.563, -2.552], X, 0.067)
    band(h, [4.278, -2.563, -2.552], X, 0.031, 0.064, 1, 14)
    band(h, [4.036, -2.430, -2.557], Y, 0.020, 0.197, 1, 22)


def beam(h):
    pin(h, [4.321, -3.085, -2.404], X, 0.075)
    pin(h, [4.348, -3.085, -2.679], X, 0.059)
    tube = [
        (3.293, -2.992, -2.570),
        (3.615, -2.992, -2.448),
        (3.711, -2.991, -2.430),
        (3.808, -2.990, -2.432),
        (3.904, -2.989, -2.451),
        (4.226, -2.983, -2.581),
        (4.264, -2.973, -2.592),
        (4.301, -2.957, -2.598),
        (4.335, -2.955, -2.603),
        (4.362, -2.965, -2.610),
        (4.375, -2.979, -2.619),
        (4.377, -2.996, -2.628),
    ]
    sleeve(h, tube, 0.0105, 2, [(2, 7), (7, 10), (10, 3)])
    # Feed each brake on the non-spinning side of the axle carrier.
    for x, z, sign in [(3.111, -2.757, 1), (4.039, -3.182, 1), (4.377, -3.182, -1)]:
        s = X * sign
        centre = np.array([x, -3.098, z])
        band(h, centre + 0.027 * s, X, 0.025, 0.162, 3, 14)
        band(h, centre + 0.042 * s, X, 0.011, 0.148, 2, 14)
        for angle in (0.57, 1.57, 2.57):
            p = centre + 0.045 * s + 0.132 * (np.sin(angle) * Y + np.cos(angle) * Z)
            band(h, p, X, 0.019, 0.015, 3, 6, True)
        p = centre + 0.048 * s
        line = [
            p + off * s + y * Y + a * Z
            for off, y, a in [
                (-0.022, -0.110, 0.111),
                (0.004, -0.110, 0.111),
                (0.016, -0.105, 0.126),
                (0.025, -0.077, 0.135),
                (0.026, 0.029, 0.147),
                (0.022, 0.108, 0.122),
                (0.012, 0.150, 0.080),
                (-0.016, 0.159, 0.060),
            ]
        ]
        sleeve(h, line, 0.009, 4, [(1, 2), (5, 5)])


def barrel(h):
    # Distance from the lower eye, positive toward the sliding rod.
    eye = np.array([4.22582, -2.84096, -3.59020])
    e = unit(np.array([0, 0.25868, 0.96596]))
    for t, r, width, cell in (
        (0.121, 0.134, 0.018, 1),
        (0.202, 0.134, 0.011, 2),
        (0.251, 0.122, 0.009, 7),
        (0.730, 0.122, 0.014, 2),
        (0.839, 0.134, 0.014, 1),
        (0.908, 0.134, 0.014, 3),
        (0.923, 0.135, 0.010, 6),
    ):
        band(h, eye + t * e, e, width, r, cell, 18)
    # Curved service hose along the inboard side of the cylinder.
    u = np.cross(e, X)
    path = [
        eye + e * t + u * y - X * x
        for t, y, x in [
            (0.164, 0.057, 0.108),
            (0.178, 0.073, 0.134),
            (0.21, 0.077, 0.141),
            (0.275, 0.076, 0.136),
            (0.490, 0.072, 0.127),
            (0.680, 0.072, 0.127),
            (0.804, 0.071, 0.138),
            (0.843, 0.069, 0.127),
            (0.862, 0.066, 0.100),
        ]
    ]
    sleeve(h, path, 0.010, 4, [(2, 5), (5, 0), (7, 2)])
    # A strapped plate on the upper crown, aligned with the cylinder.
    plate = h.wall(eye + 0.498 * e + 0.119 * u, X, e, u)
    plate.block([0, 0, 0], [0.099, 0.099, 0.012], 7)
    plate.block([0, 0, 0.007], [0.094, 0.052, 0.005], 3, 11)
    h.mount(plate)


def build(model):
    world = model.pose(200)
    ref = world(TRUCKS[0][3])[:3, 3]
    template = []
    for part in (barrel, beam, None, fork, upper):
        h = Hardware()
        if part:
            part(h)
        template.append(h.parts)
    result = {}
    for ids in TRUCKS:
        base = world(ids[3])[:3, 3]
        mirror = base[0] < 0
        assert "LG_Main_twist" in model.nodes[ids[3]]["name"]
        for i, faces in zip(ids, template):
            if not faces:
                continue
            result[i] = [
                (
                    base
                    + ((p[::-1] if mirror else p) - ref)
                    * ([-1, 1, 1] if mirror else [1, 1, 1]),
                    c,
                )
                for p, c in faces
            ]
    return result
