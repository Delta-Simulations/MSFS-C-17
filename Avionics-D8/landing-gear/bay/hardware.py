"""Original visual hardware in metres, parameterized by the actual bay surfaces.
All placement is decorative. No simulation variables are read or written.
"""

from math import pi

import numpy as np
from model import unit

X, Y, Z = np.eye(3)


class Hardware:
    def __init__(self):
        self.parts = []

    def face(self, pts, cell):
        p = np.asarray(pts, float)
        self.parts.append((p, cell))

    def wall(self, org, u, v, n):
        h = Hardware()
        h.org = np.array(org)
        h.basis = np.array([u, v, n])
        return h

    def mount(self, h):
        for p, c in h.parts:
            q = p @ h.basis + h.org
            if np.linalg.det(h.basis) < 0:
                q = q[[1, 0, 3, 2] if len(q) == 4 else [1, 0, 2]]
            self.face(q, c)

    def block(self, center, dims, cell, top=None):
        a, b, c = np.asarray(dims) * 0.5
        p = np.array(center) + np.array(
            [
                [-a, -b, -c],
                [a, -b, -c],
                [a, b, -c],
                [-a, b, -c],
                [-a, -b, c],
                [a, -b, c],
                [a, b, c],
                [-a, b, c],
            ]
        )
        self.face(p[4:], cell if top is None else top)
        for j in range(4):
            k = (j + 1) % 4
            self.face(p[[j, k, k + 4, j + 4]], cell)
        if center[2] - c > 0.001:
            self.face(p[[3, 2, 1, 0]], cell)

    def tube(self, path, r, cell, sides=8, cap=False):
        xyz = np.array(path, float)
        d = unit(np.diff(xyz, axis=0))
        tang = unit(np.vstack([d[0], d[:-1] + d[1:], d[-1]]))
        reference = np.eye(3)[np.argmin(abs(d[0]))]
        angles = 2 * pi * np.arange(sides) / sides
        rings = []
        for pt, t in zip(xyz, tang):
            u = unit(np.cross(t, reference))
            reference = np.cross(u, t)
            rings.append(
                pt + r * (np.outer(np.cos(angles), u) + np.outer(np.sin(angles), -reference))
            )
        for a, b in zip(rings, rings[1:]):
            for j in range(sides):
                k = (j + 1) % sides
                self.face([a[k], b[k], b[j], a[j]], cell)
        if cap:
            for ring in [rings[0][::-1], rings[-1]]:
                for j in range(1, sides - 1):
                    self.face(ring[[0, j, j + 1]], cell)

    def nut(self, x, y, z, r=0.009, c=3):
        self.tube([(x, y, z - 0.001), (x, y, z + r * 0.48)], r, c, sides=6, cap=True)

    def rail(self, x, y, len_, width=0.056, height=0.026, horiz=False, c=0, foot=-0.003):
        # Brake-formed top-hat channel with stepped flanges.
        a = width / 2
        sec = np.array(
            [
                [-1, foot],
                [-1, 0.003],
                [-0.58, 0.003],
                [-0.43, height],
                [0.43, height],
                [0.58, 0.003],
                [1, 0.003],
                [1, foot],
            ]
        )
        sec[:, 0] *= a

        def ring(k):
            if horiz:
                return np.column_stack([np.full(8, x + k), y + sec[:, 0], sec[:, 1]])
            return np.column_stack([x + sec[:, 0], np.full(8, y + k), sec[:, 1]])

        lo, hi = ring(-len_ / 2), ring(len_ / 2)
        for j in range(7):
            q = [lo[j], lo[j + 1], hi[j + 1], hi[j]]
            self.face(q[::-1] if horiz else q, c if j in [1, 3, 5] else 1)
        for r in [lo if horiz else lo[::-1], hi[::-1] if horiz else hi]:
            self.face(r[[0, 1, 6, 7]], 1)
            self.face(r[[2, 3, 4, 5]], c)

    def hatch(self, x, y, w, h, base=0, plaque=True):
        z = base
        self.block([x, y, z + 0.001], [w + 0.009, h + 0.009, 0.006], 7)
        self.block([x, y, z + 0.008], [w, h, 0.010], 1, 0)
        for xx in [x - w / 2 + 0.017, x + w / 2 - 0.017]:
            for yy in [y - h / 2 + 0.016, y + h / 2 - 0.016]:
                self.nut(xx, yy, z + 0.013, 0.006, 2)
        if plaque:
            a = min(0.09, w * 0.32)
            b = a / 1.8
            self.block([x, y + 0.04 * h, z + 0.014], [2 * a, 2 * b, 0.0035], 7, 11)
        else:
            self.block([x, y, z + 0.016], [min(w * 0.4, 0.1), 0.02, 0.008], 3, 2)

    def bundle(self, x0, x1, y, width=0.044, z=0.056, change=0.08):
        # Two independently coupled metal runs and a thicker flexible return.
        span = x1 - x0
        for k in range(3):
            q = y + width * k
            r = (0.010, 0.009, 0.014)[k]
            path = [
                (x0, q, 0.001),
                (x0, q, z - 0.023),
                (x0 + 0.009, q, z - 0.007),
                (x0 + 0.028, q, z),
            ]
            at = x0 + 0.55 * span - k * 0.018
            if change:
                path.extend(
                    [
                        (at - 0.08, q, z),
                        (at - 0.055, q + change * 0.1, z),
                        (at + 0.05, q + change * 0.90, z),
                        (at + 0.08, q + change, z),
                    ]
                )
            end = q + change
            path.extend(
                [
                    (x1 - 0.028, end, z),
                    (x1 - 0.009, end, z - 0.007),
                    (x1, end, z - 0.023),
                    (x1, end, 0.001),
                ]
            )
            self.tube(path, r, [2, 6, 4][k], 8)
            for x, q2 in [(x0, q), (x1, end)]:
                self.tube([(x, q2, -0.003), (x, q2, 0.023)], r + 0.007, 3, 6, True)
            for x, c in [(x0 + 0.105 + k * 0.015, 5 if k != 1 else 3), (x1 - 0.12 - k * 0.012, 7)]:
                h = q if x < (x0 + x1) / 2 else end
                self.tube([(x - 0.019, h, z), (x + 0.019, h, z)], r + 0.005, c, 6, True)
            self.tube(
                [(x1 - 0.179, end, z), (x1 - 0.163, end, z)], r + 0.0014, 10 if k != 1 else 12, 8
            )
        for a in [0.24, 0.76]:
            x = x0 + span * a
            yy = y + width + (change if a > 0.55 else 0)
            self.block([x, yy, 0.5 * (z - 0.009)], [0.033, 2 * width + 0.064, z - 0.004], 7)
            self.block([x, yy, z + 0.017], [0.03, 2 * width + 0.074, 0.01], 2)
            for v in [-1, 1]:
                self.nut(x, yy + v * (width + 0.023), z + 0.022, 0.007)

    def main(self, s):
        # Upper, inclined, and lower inboard skins measured at the fuselage.
        limits = [
            (3.100142, 0.316789),
            (3.102014, -0.833454),
            (2.976823, -1.534790),
            (2.728610, -1.872219),
            (2.256, -2.276),
        ]
        stations = [-4.545, -4.11, -3.55, -3.24, -1.94, -1.49, -0.99, -0.735, 0.61, 1.19, 1.84]
        for j, ((a, b), (c, d)) in enumerate(zip(limits, limits[1:])):
            up = unit(np.array([s * (a - c), b - d, 0.0]))
            L = np.hypot(c - a, d - b)
            h = self.wall([s * c, d, 0], Z, up, np.array([s * up[1], -s * up[0], 0]))
            for x in stations:
                if j >= 2 and x in (-3.55, -0.99):
                    continue
                h.rail(x, L / 2, L - 0.014, 0.062, 0.024 if j < 2 else 0.014, c=0 if j < 3 else 1)
            h.rail(-1.34, L - 0.022, 6.48, 0.042, 0.014, True, 1)
            if j == 0:
                h.bundle(-4.45, -3.35, 0.41, change=0.12)
                h.bundle(-1.84, -0.84, 0.65, change=-0.09)
                h.bundle(0.68, 1.73, 0.39, change=0.09)
                for x in [-3.83, 1.47, -1.25]:
                    h.hatch(x, 0.23, 0.31, 0.22, plaque=x != -1.25)
                h.rail(-1.345, 1.023, 6.49, 0.047, 0.026, True, 1)
            elif j == 1:
                for x in [-4.31, -1.717, 1.51]:
                    h.hatch(x, 0.317, 0.29, 0.38, plaque=x == 1.51)
                for x in [-3.82, -1.25, 0.915]:
                    h.bundle(x - 0.21, x + 0.21, 0.23, z=0.054, change=0)
            elif j == 3:
                for x in [-4.28, -3.72, -1.24, 0.91, 1.5]:
                    h.hatch(x, 0.325, 0.325, 0.255, plaque=x == -1.24)
            self.mount(h)
        # Service installation at the forward and aft bulkheads.
        for z, sign in [(1.9495, -1), (-4.6411, 1)]:
            h = self.wall([0, 0, z], s * X, Y, sign * Z)
            h.rail(3.325, -1.16, 2.65, 0.048, 0.024)
            h.rail(3.1, -1.91, 1.14, 0.047, 0.021)
            for j in range(3):
                h.rail(3.65 + j * 0.053, -2.14 + j * 0.275, 1.18 - j * 0.14, 0.036, 0.018, True, 1)
            h.hatch(3.59, -1.103, 0.314, 0.475)
            h.hatch(3.81, -2.404, 0.56, 0.319, plaque=False)
            h.bundle(3.375, 4.152, -2.018, z=0.06, change=0.037)
            h.bundle(3.375, 3.97, -1.756, z=0.053, change=0)
            h.block([3.895, -1.585, 0.039], [0.11, 0.21, 0.085], 1, 3)
            for k in [-1, 1]:
                h.nut(3.895, -1.585 + 0.065 * k, 0.082, 0.012, 6)
            self.mount(h)
        # Recessed roof channels clear the two swinging trunnions.
        h = self.wall([3.27 * s, 0.3165, 0], Z, s * X, -Y)
        for x in stations:
            h.rail(x, 0, 0.32, 0.046, 0.018)
        h.bundle(-4.45, 1.77, -0.05, z=0.048, change=0)
        self.mount(h)

    def nose(self, s):
        # Narrow tail of well and the two wide wells surrounding stowed tires.
        h = self.wall([s * 0.38155, 0, 0], Z, Y, -s * X)
        for x in [16.758, 17.275, 17.901]:
            h.rail(x, -0.704, 1.14, 0.04, 0.019)
        h.bundle(16.81, 17.81, -0.501, 0.039, 0.049, 0.072)
        h.hatch(17.047, -0.942, 0.296, 0.367)
        h.hatch(17.59, -0.811, 0.34, 0.216, plaque=False)
        self.mount(h)
        h = self.wall([s * 0.78665, 0, 0], Z, Y, -s * X)
        for x in [18.051, 18.446, 18.892]:
            h.rail(x, -0.599, 0.957, 0.048, 0.018)
        h.hatch(18.257, -0.762, 0.267, 0.32, plaque=False)
        h.bundle(18.108, 18.839, -0.402, 0.038, 0.049, 0.04)
        self.mount(h)
        h = self.wall([0, 0, 17.9956], s * X, Y, Z)
        h.rail(0.739, -0.822, 1.387, 0.051, 0.018)
        h.hatch(0.556, -0.824, 0.25, 0.29)
        self.mount(h)

    def build(self, kind):
        for s in [-1, 1]:
            (self.main if kind == "main" else self.nose)(s)
        return self.parts


if __name__ == "__main__":
    for k in ["main", "nose"]:
        pp = Hardware().build(k)
        print(k, len(pp), sum(len(p) - 2 for p, c in pp))
