"""C-17 wheel centre assemblies. Dimensions in metres; native +X faces out.
The outer barrels meet the respective rubber beads. The small rear spindle
bridges the clearance to the model's fixed landing gear without moving it.
"""

from collections import defaultdict
from functools import lru_cache
from math import cos, pi, sin

import numpy as np

# 8-bit sRGB, linear roughness and metallic factors, before surface wear.
MATERIALS = {
    "paint": ((198, 201, 192), 0.49, 0.10),
    "shade": ((136, 148, 147), 0.61, 0.17),
    "alloy": ((154, 151, 141), 0.52, 0.65),
    "steel": ((183, 181, 171), 0.33, 0.82),
    "brake": ((74, 77, 76), 0.62, 0.59),
    "dark": ((35, 35, 33), 0.78, 0.27),
    "brass": ((202, 161, 66), 0.41, 0.64),
}


@lru_cache(None)
def circle(sides, phase=0.0):
    a = np.arange(sides) * 2 * pi / sides + phase
    return np.column_stack((np.cos(a), np.sin(a)))


def unit(x):
    return x / np.linalg.norm(x, axis=-1, keepdims=True)


def yz(radius, a):
    return np.array([radius * cos(a), radius * sin(a)])


def points(x, ring):
    return np.column_stack((np.full(len(ring), x), ring))


class Part:
    def __init__(self):
        self.stream = defaultdict(lambda: [[], [], []])
        self.base = defaultdict(int)

    def mesh(self, mat, p, n, t, back=False):
        # Mirrored pieces point away from the aircraft on either gear leg.
        p, n, t = np.array(p), np.array(n), np.array(t, dtype=np.int32)
        if back:
            p[:, 0] *= -1
            n[:, 0] *= -1
            t = t[:, ::-1]
        v = self.stream[mat]
        v[0].append(p)
        v[1].append(n)
        v[2].append(t + self.base[mat])
        self.base[mat] += len(p)

    def output(self):
        return {
            k: tuple(np.concatenate(a).astype("f4" if i < 2 else "i4") for i, a in enumerate(v))
            for k, v in self.stream.items()
        }

    def lathe(self, n, profile, center=(0.0, 0.0), phase=0.0, back=False):
        # Each (depth,radius,material) specifies the strip from the previous
        # ring. A hard edge or material change gets its own shading normal.
        ring = circle(n, phase)
        flat = np.array([r[:2] for r in profile], float)
        dirs = unit(np.diff(flat, axis=0))
        tang = np.column_stack((dirs[:, 1], -dirs[:, 0]))
        mats = [r[2] for r in profile[1:]]
        start = 0
        for i, mat in enumerate(mats):
            if i + 1 < len(mats) and mats[i + 1] == mat and tang[i] @ tang[i + 1] > 0.55:
                continue
            v = []
            ns = []
            faces = []
            for j in range(start, i + 2):
                x, r = flat[j]
                norm = unit(tang[max(j - 1, start)] + tang[min(j, i)])
                if r == 0:
                    v.append(np.array([[x, *center]]))
                    ns.append(np.array([[np.sign(norm[0]), 0.0, 0.0]]))
                else:
                    v.append(points(x, center + r * ring))
                    ns.append(points(norm[0], norm[1] * ring))
                if j == start:
                    continue
                a = sum(len(h) for h in v[:-2])
                b = a + len(v[-2])
                for k in range(n):
                    va = a + k % len(v[-2])
                    vb = b + k % len(v[-1])
                    vc = b + (k + 1) % len(v[-1])
                    vd = a + (k + 1) % len(v[-2])
                    if vb != vc:
                        faces.append([va, vb, vc])
                    if va != vd:
                        faces.append([va, vc, vd])
            self.mesh(mat, np.vstack(v), np.vstack(ns), faces, back)
            start = i + 1

    def stud(self, r, a, x, d, kind="brake", back=False, washer=True):
        mid = yz(r, a)
        if washer:
            self.lathe(
                8,
                [
                    (x - 0.0025, d * 1.4),
                    (x + 0.002, d * 1.27, "dark"),
                    (x + 0.002, d * 0.65, "dark"),
                ],
                mid,
                a,
                back,
            )
        # Hexagonal nut with a flush cap.
        h = d * 0.82
        v = circle(6, a)
        A = points(x - 0.0015, mid + v * d)
        B = points(x + h, mid + v * d)
        N = points(0.0, circle(6, a + pi / 6))
        p = np.stack((A, B, np.roll(B, -1, axis=0), np.roll(A, -1, axis=0)), axis=1)
        f = np.array([[0, 1, 2], [0, 2, 3]]) + 4 * np.arange(6)[:, None, None]
        self.mesh(kind, p.reshape(-1, 3), np.repeat(N, 4, axis=0), f.reshape(-1, 3)[:, ::-1], back)
        self.lathe(6, [(x + h, 0.0), (x + h, d, kind)], mid, a, back)

    def pocket(
        self, a, x, near, far, ri, ro, material, lip, wall, depth, sub=4, plate=None, back=False
    ):
        # Rounded radial vents cut through each annular panel. Their actual
        # recessed walls remain visible at the shallow angle of a ramp view.
        k = np.linspace(pi / 2, 3 * pi / 2, sub + 1)
        side = np.stack([np.cos(k), np.sin(k)], axis=1)
        uv = np.array([[cos(a), sin(a)], [-sin(a), cos(a)]])

        def oval(f):
            return np.vstack(([near, 0] + ri * f * side, [far, 0] - ro * f * side)) @ uv

        fwd = np.array([1.0, 0.0, 0.0])
        H = oval(1.0)
        if plate is not None:
            rad1, rad2, sectors = plate
            phi = np.linspace(pi / sectors, -pi / sectors, sub + 1) + a
            bd = np.array(
                [yz(rad1, z) for z in phi[::2]]
                + [yz(rad2, z) for z in np.linspace(-pi / sectors, pi / sectors, 4) + a]
            )
            # Two inner edges and three outer edges per sector match
            # the 36-segment centre collar and 54-segment outer casting.
            assert sub == 4
            p = points(x, np.vstack([H, bd]))
            t = []
            link = [10, 10, 11, 12, 12, 13, 14, 14, 15, 16]
            for j in range(len(H)):
                k = (j + 1) % len(H)
                if link[j] != link[k]:
                    t.append([j, link[j], link[k]])
                t.append([j, link[k], k])
            self.mesh(material, p, np.tile(fwd, (len(p), 1)), t, back)

        def sleeve(x1, q, x2, r, mat):
            U = points(x1, oval(q))
            V = points(x2, oval(r))
            vec = np.roll(U, -1, 0) - np.roll(U, 1, 0)
            N = unit(np.cross(vec, V - U))
            t = []
            n = len(U)
            for j in range(n):
                k = (j + 1) % n
                t.extend(([j, k, k + n], [j, k + n, j + n]))
            self.mesh(mat, np.vstack((U, V)), np.vstack((N, N)), t, back)

        sleeve(x, 1.0, x - 0.0025, 0.83, lip)
        sleeve(x - 0.0025, 0.83, x - depth, 0.73, wall)
        P = points(x - depth, oval(0.73))
        T = [[0, j, j + 1] for j in range(1, len(P) - 1)]
        self.mesh("dark", P, np.tile(fwd, (len(P), 1)), T, back)

    def valve(self, r, a, x):
        # Rubber seat, hex union, brass stem and yellow dust cap.
        mid = yz(r, a)
        self.lathe(
            8,
            [
                (x + 0.028, 0),
                (x + 0.028, 0.0041, "brass"),
                (x + 0.021, 0.0041, "brass"),
                (x + 0.020, 0.0034, "dark"),
                (x + 0.010, 0.0035, "brass"),
                (x + 0.009, 0.006, "steel"),
                (x + 0.005, 0.006, "steel"),
                (x + 0.004, 0.007, "dark"),
                (x - 0.004, 0.008, "dark"),
            ],
            mid,
            a,
        )


def main_face(s):
    # Recessed, slightly dished cast face. Radial dimensions follow the
    # proportions of the exposed, front single wheel in the reference.
    s.lathe(
        54,
        [
            (0.144, 0.171),
            (0.151, 0.181, "paint"),
            (0.152, 0.199, "paint"),
            (0.174, 0.219, "paint"),
            (0.199, 0.229, "shade"),
            (0.218, 0.232, "paint"),
            (0.227, 0.238, "paint"),
            (0.232, 0.244, "paint"),
            (0.232, 0.253, "paint"),
            (0.229, 0.257, "alloy"),
            (0.217, 0.258, "shade"),
            (0.214, 0.247, "shade"),
            (-0.193, 0.247, "brake"),
        ],
        phase=pi / 18,
    )
    # The eighteen vent throats are recessed into real cast webs.
    for i in range(18):
        a = 2 * pi * i / 18
        s.pocket(
            a,
            0.144,
            0.113,
            0.152,
            0.0118,
            0.0155,
            "paint",
            "shade",
            "brake",
            0.027,
            sub=4,
            plate=(0.094, 0.171, 18),
        )
        s.stud(0.19, a + pi / 18, 0.1515, 0.0105, "steel" if i % 4 else "brake")
    # Open spindle, machined collar, dust seal, lock nut and ring bolts.
    s.lathe(
        36,
        [
            (0.159, 0),
            (0.159, 0.024, "dark"),
            (0.193, 0.027, "brake"),
            (0.206, 0.033, "steel"),
            (0.206, 0.041, "alloy"),
            (0.195, 0.053, "steel"),
            (0.190, 0.054, "steel"),
            (0.186, 0.064, "brake"),
            (0.180, 0.070, "alloy"),
            (0.165, 0.073, "brake"),
            (0.160, 0.084, "paint"),
            (0.146, 0.091, "paint"),
            (0.144, 0.094, "paint"),
        ],
    )
    for j in range(8):
        s.stud(0.062, 2 * pi * j / 8 + 0.12, 0.185, 0.0047, "dark", washer=False)
    s.valve(0.201, 1.71, 0.154)


def main_rear(s):
    # Inboard drum, heat-stained bead seat, concentric piston shoulders.
    s.lathe(
        32,
        [
            (0.235, 0),
            (0.235, 0.055, "brake"),
            (0.214, 0.064, "alloy"),
            (0.206, 0.070, "steel"),
            (0.191, 0.099, "dark"),
            (0.191, 0.135, "brake"),
            (0.191, 0.181, "brake"),
            (0.180, 0.184, "dark"),
            (0.190, 0.202, "brake"),
            (0.180, 0.211, "brake"),
            (0.188, 0.235, "brake"),
            (0.208, 0.240, "shade"),
            (0.214, 0.252, "shade"),
            (0.213, 0.257, "alloy"),
            (0.203, 0.258, "brake"),
            (0.193, 0.247, "brake"),
        ],
        back=True,
    )
    for j in range(10):
        a = (j + 0.19) * 2 * pi / 10
        s.lathe(
            8, [(0.202, 0), (0.202, 0.016, "alloy"), (0.190, 0.023, "brake")], yz(0.157, a), a, True
        )
        s.stud(0.157, a, 0.202, 0.0065, "dark", True, False)
        s.stud(0.169, a + pi / 10, 0.191, 0.008, "alloy", True, False)


def nose_face(s):
    s.lathe(
        42,
        [
            (0.166, 0),
            (0.164, 0.033, "paint"),
            (0.157, 0.045, "steel"),
            (0.153, 0.049, "brake"),
            (0.145, 0.057, "alloy"),
            (0.144, 0.064, "steel"),
            (0.140, 0.069, "dark"),
            (0.106, 0.075, "brake"),
            (0.102, 0.080, "steel"),
            (0.101, 0.088, "alloy"),
            (0.094, 0.093, "shade"),
            (0.083, 0.126, "shade"),
            (0.081, 0.153, "shade"),
            (0.086, 0.164, "shade"),
            (0.119, 0.179, "shade"),
            (0.153, 0.186, "shade"),
            (0.184, 0.194, "paint"),
            (0.194, 0.196, "paint"),
            (0.198, 0.199, "alloy"),
            (0.200, 0.209, "paint"),
            (0.202, 0.220, "paint"),
            (0.198, 0.224, "alloy"),
            (0.189, 0.224, "shade"),
            (0.185, 0.215, "shade"),
            (-0.185, 0.215, "brake"),
        ],
    )
    # Wheel through-bolts are dark. Inspection dimples alternate on the
    # dish. Their pale lip catches the light without painted fake shadows.
    for i in range(14):
        a = i * 2 * pi / 14 + pi / 2
        s.lathe(
            8,
            [(0.092, 0), (0.091, 0.018, "dark"), (0.089, 0.020, "shade"), (0.080, 0.021, "shade")],
            yz(0.139, a),
            a,
        )
        s.stud(0.139, a, 0.092, 0.011, "steel" if i in (1, 12) else "brake", washer=False)
        s.lathe(
            8,
            [
                (0.0818, 0),
                (0.084, 0.013, "shade"),
                (0.084, 0.014, "alloy"),
                (0.080, 0.016, "shade"),
            ],
            yz(0.139, a + pi / 14),
            a,
        )
    for i in range(8):
        s.stud(0.054, 2 * pi * i / 8, 0.146, 0.0043, "dark", washer=False)
    s.valve(0.165, 3.7, 0.088)


def nose_rear(s):
    # No main brake drum on the steerable gear. Keep a brighter through
    # spindle on the inboard side. The centre of the spindle meets the ram.
    s.lathe(
        32,
        [
            (0.232, 0),
            (0.232, 0.09102, "steel"),
            (0.125, 0.09102, "steel"),
            (0.121, 0.094, "brake"),
            (0.116, 0.111, "brake"),
            (0.105, 0.116, "dark"),
            (0.068, 0.123, "shade"),
            (0.066, 0.156, "shade"),
            (0.071, 0.169, "shade"),
            (0.086, 0.177, "shade"),
            (0.12, 0.185, "shade"),
            (0.18, 0.196, "shade"),
            (0.199, 0.207, "paint"),
            (0.201, 0.221, "paint"),
            (0.196, 0.224, "alloy"),
            (0.185, 0.215, "brake"),
        ],
        back=True,
    )
    for i in range(14):
        a = i * 2 * pi / 14 + pi / 2
        s.stud(0.139, a, 0.066, 0.011, "brake", True, True)
    for i in range(8):
        s.stud(0.105, 2 * pi * i / 8, 0.116, 0.005, "steel", True, False)


def build(nose=False):
    s = Part()
    if nose:
        nose_face(s)
        nose_rear(s)
    else:
        main_face(s)
        main_rear(s)
    return s.output()


if __name__ == "__main__":
    for nose in (False, True):
        mesh = build(nose)
        print(
            "Nose" if nose else "Main",
            sum(len(q[0]) for q in mesh.values()),
            "vertices",
            sum(len(q[2]) for q in mesh.values()),
            "triangles",
        )
        for mat, (p, n, t) in mesh.items():
            x, y, z = p[t].transpose(1, 0, 2)
            f = np.cross(y - x, z - x)
            d = np.linalg.norm(f, axis=1)
            align = np.sum(unit(f) * n[t].mean(axis=1), axis=1)
            print(f"{mat:8} {len(p)}v {len(t)}t min area2 {d.min():.3e} dot {align.min():.3f}")
            assert align.min() > 0.1 and d.min() > 1e-7
            assert np.linalg.norm(p[:, 1:], axis=1).max() <= (0.22401 if nose else 0.25801)
            assert p[:, 0].min() >= (-0.23201 if nose else -0.23501)
            assert p[:, 0].max() <= (0.20201 if nose else 0.23201)
            assert np.isfinite(n).all()
            assert abs(np.linalg.norm(n, axis=1) - 1).max() < 1e-5
