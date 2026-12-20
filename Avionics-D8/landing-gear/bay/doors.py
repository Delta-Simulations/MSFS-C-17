"""Raised channels and rivet rows fitted to the C-17 gear door inner skins.
The mesh uses local right-handed triangles. The supplied affine transform
allows fasteners and metal thickness to use the same metric sizes despite
dissimilar scales on the eight originals. No new animation nodes.
"""

import numpy as np
from model import transform, unit


def series(*pairs):
    return [j for a, b in pairs for j in range(a, b + 1)]


# Face numbers are inclusive. Retain the separate outside livery and sill.
# Each panel uses a local chart and station coordinates measured on the door.
PANELS = {
    41: [
        (series((48, 59), (83, 90), (155, 174)), (12, 54, -3, 109)),
        (series((490, 501), (536, 543), (554, 561), (564, 575), (640, 659)), (12, 54, -122, -15)),
    ],
    355: [
        (series((0, 11), (35, 42), (107, 126)), (12, 54, -128, -16)),
        (series((458, 469), (504, 511), (522, 529), (532, 543), (608, 627)), (12, 54, -3, 103)),
    ],
    43: [
        (series((265, 284)), (-51, -8, 90, 202)),
        (series((69, 74), (77, 86), (89, 99)), (-51, -8, 7, 79)),
    ],
    353: [
        (series((198, 217)), (-51, -8, -33, 79)),
        (series((2, 7), (10, 19), (22, 32)), (-51, -8, 90, 162)),
    ],
    30: [(series((59, 105)), (-25, -5, -39, 3))],
    31: [(series((59, 105)), (5, 25, -3, 39))],
    34: [(series((30, 55)), (-0.565, -0.36, -1, 0.06))],
    38: [(series((30, 55)), (14, 21.5, -2, 38))],
}


class Panel:
    def __init__(self, node, vertices, indices, W, faces, rect, output):
        self.node = node
        self.rect = rect
        self.curved = node in (41, 355)
        self.out = output
        self.inv = np.linalg.inv(W)
        abc = vertices[indices[faces]].astype(float)
        self.xyz = transform(abc, W)
        a, b, c = self.xyz.transpose(1, 0, 2)
        self.normals = unit(np.cross(b - a, c - a))
        # A diagonal projection keeps the quarter-circle outer door
        # single-valued right up to the steep edge by the sponson.
        uv = abc[:, :, :2].copy()
        if self.curved:
            uv[:, :, 0] += abc[:, :, 2]
        self.uv = uv
        self.mapping = np.linalg.inv(np.concatenate((uv, np.ones_like(uv[:, :, :1])), axis=2))

    def surface(self, u, v):
        weights = np.array([u, v, 1.0]) @ self.mapping
        scores = weights.min(1)
        j = np.argmax(scores)
        if scores[j] < -1.0e-5:
            raise ValueError((self.node, "off panel", u, v, scores[j]))
        return weights[j] @ self.xyz[j], self.normals[j]

    def face(self, p, material, normal):
        q = np.asarray(p, dtype=float)
        a, b, c = q[:3]
        if np.dot(np.cross(b - a, c - a), normal) < 0:
            q = q[::-1]
        self.out.append((transform(q, self.inv), material))

    def folds(self, v):
        # Find the breaks in the casting rather than spanning the
        # longitudinal bends with a straight plank.
        L, R, _, _ = self.rect
        edges = []
        for tri, n in zip(self.uv, self.normals):
            pts = []
            for a, b in zip(tri, np.roll(tri, 1, axis=0)):
                if (a[1] <= v < b[1]) or (b[1] <= v < a[1]):
                    pts.append(a[0] + (b[0] - a[0]) * (v - a[1]) / (b[1] - a[1]))
            if len(pts) == 2:
                edges.append((min(pts), max(pts), n))
        edges.sort(key=lambda e: e[0])
        cuts = [L]
        tol = (R - L) * 0.023
        for prev, cur in zip(edges, edges[1:]):
            x = cur[0]
            if cuts[-1] + tol < x < R - tol and prev[2] @ cur[2] < 0.9997:
                cuts.append(x)
        return cuts + [R]

    def fastener(self, p, n, tan, size, cell):
        # Low domed steel heads. Edge is seated into the cap or skin.
        side = unit(tan - n * (tan @ n))
        perp = np.cross(n, side)
        phi = np.arange(6) * (np.pi / 3)
        disk = p + size * (np.cos(phi)[:, None] * side + np.sin(phi)[:, None] * perp) - n * 0.00055
        center = p + n * (0.33 * size)
        for j in range(6):
            self.face([disk[j - 1], disk[j], center], cell, n)

    def rib(self, v, width, rise, fasteners):
        cuts = self.folds(v)
        P, N = map(np.array, zip(*(self.surface(u, v) for u in cuts)))
        axes = unit(np.diff(P, axis=0))
        tangent = unit(np.vstack([axes[0], axes[1:] + axes[:-1], axes[-1]]))
        # Web direction follows the length of the door, transverse to
        # each stamped rib. Average adjacent face normals at the folds.
        along = unit(np.cross(N, tangent))
        up = unit(np.cross(tangent, along))
        sections = []
        # Return flanges disappear gently into the inner skin. Broad flat
        # crown with tapered ends, shaded webs, aged edge beads.
        profile = [
            (-0.55, -0.0024),
            (-0.48, 0.002),
            (-0.34, 0.002),
            (-0.20, rise),
            (0.20, rise),
            (0.34, 0.002),
            (0.48, 0.002),
            (0.55, -0.0024),
        ]
        for j, (p, n, y) in enumerate(zip(P, up, along)):
            sections.append(np.array([p + y * (s * width) + n * h for s, h in profile]))
        for j, (a, b) in enumerate(zip(sections, sections[1:])):
            for k, cell in enumerate((8, 0, 1, 14, 1, 0, 8)):
                quad = [a[k], b[k], b[k + 1], a[k + 1]]
                self.face(quad, cell, up[j] + up[j + 1])
        for a, n in [(sections[0], -axes[0]), (sections[-1], axes[-1])]:
            self.face(a[[0, 1, 6, 7]], 1, n)
            self.face(a[[2, 3, 4, 5]], 1, n)
        # Rivets seat on the flat crown at the interpolated station.
        chord = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]
        for f in np.linspace(0.055, 0.945, fasteners):
            s = f * chord[-1]
            j = np.searchsorted(chord, s) - 1
            t = (s - chord[j]) / (chord[j + 1] - chord[j])
            p = (1 - t) * sections[j][3:5].mean(0) + t * sections[j + 1][3:5].mean(0)
            n = unit(np.cross(axes[j], along[j]))
            self.fastener(p, n, axes[j], width * 0.077, 3)

    def rail(self, u, stations, width, number):
        # Thin longitudinal cover strip + dark joint; press in the ends.
        chunks = []
        for y in stations:
            p, n = self.surface(u, y)
            q, m = self.surface(u + width, y)
            chunks.append([p + n * 0.00085, q + m * 0.00085, n])
        for (p, q, n), (r, s, m) in zip(chunks, chunks[1:]):
            self.face([p, q, s, r], 1, n + m)
            self.face(
                [p, p + 0.18 * (q - p), r + 0.18 * (s - r), r] + np.array(n) * 0.00045, 7, n + m
            )
        for y in np.linspace(stations[0], stations[-1], number):
            p, n = self.surface(u + width * 0.6, y)
            self.fastener(p + n * 0.00086, n, chunks[-1][0] - chunks[0][0], 0.0064, 2)


# Main door stations leave the existing wheel sweep recesses unoccupied.
# Each set is ordered in corresponding left/right pairs.
RIB_STATIONS = {
    41: ((1.0, 34.0, 69.0, 104.0), (-117.0, -87.0, -18.5)),
    355: ((-19.74, -52.74, -87.74, -122.74), (98.26, 68.26, -0.24)),
    43: ((94.0, 163.0, 197.0), (11.0, 43.0, 75.0)),
    353: ((75.3, 6.3, -27.7), (158.3, 126.3, 94.3)),
    30: ((-36.0, -3.0, 1.8),),
    31: ((36.0, 3.0, -1.8),),
    34: ((-0.94, -0.595, -0.255, 0.023),),
    38: ((36.1, 22.8, 9.8, -0.88),),
}


def build(i, v, t, W):
    """Return the interior triangle numbers, then (local vertices, cell)."""
    out = []
    painted = []
    for k, (faces, rect) in enumerate(PANELS[i]):
        surf = Panel(i, v, t, W, faces, rect, out)
        painted.extend(faces)
        main = i in (41, 43, 353, 355)
        forward = i in (30, 31)
        if main:
            params = (0.084, 0.021, 7)
        elif forward:
            params = (0.053, 0.008, 4)
        else:
            params = (0.046, 0.011, 3)
        for station in RIB_STATIONS[i][k]:
            if forward and abs(station) < 5:
                # Keep the raised inner flange clear of the nose tire
                # during its sweep through the narrow forward opening.
                x0, x1, y0, y1 = rect
                if i == 30:
                    surf.rect = (-11 if station < 0 else -14, x1, y0, y1)
                else:
                    surf.rect = (x0, 11 if station > 0 else 14, y0, y1)
                surf.rib(station, 0.044, 0.008, 3)
            else:
                surf.rib(station, *params)
        a, b, lo, hi = rect
        if main:
            if surf.curved:
                rails = [(10.45, 1.20), (54.45, 1.15)]
                spans = (
                    [(lo, hi)]
                    if not k
                    else ([(lo, -80), (-21, hi)] if i == 41 else [(lo, 2), (61, hi)])
                )
            else:
                rails = [(-53.25, 1.10), (-7.55, 1.15)]
                spans = (
                    [(lo, hi)]
                    if k
                    else ([(lo, 97), (158, hi)] if i == 43 else [(lo, 11), (72, hi)])
                )
            for u, w in rails:
                # Keep the narrow outboard closure seam off the forward
                # truck shoulder when the outer panel first swings open.
                runs = spans
                if surf.curved and not k and u > 50:
                    runs = [(77, hi)] if i == 41 else [(lo, -96)]
                for start, end in runs:
                    count = 2 if end - start < 25 else 6
                    surf.rail(u, np.linspace(start, end, count), w, count)
        elif forward:
            sign = 1 if i == 30 else -1
            surf.rail(sign * -4.93, np.linspace(lo, hi, 21), sign * 0.75, 7)
            surf.rail(sign * -26.1, sign * np.linspace(-39, -31, 4), sign * 0.75, 3)
        else:
            u, w = (-0.586, 0.015) if i == 34 else (22.32, -0.58)
            surf.rail(
                u, np.linspace(-0.926, 0.06, 12) if i == 34 else np.linspace(-2, 35.5, 12), w, 7
            )
    return sorted(painted), out


if __name__ == "__main__":
    from model import Model

    model = Model()
    W = model.pose(200)
    for i in PANELS:
        v, t, _ = model.unpack(i)
        painted, out = build(i, v["p"], t, W(i))
        assert len(painted) == len(set(painted))
        tri = 0
        for points, cell in out:
            p = transform(points, W(i))
            normals = np.cross(p[1:-1] - p[0], p[2:] - p[0])
            assert np.linalg.norm(normals, axis=1).min() > 1e-8
            assert (unit(normals) @ unit(normals[0])).min() > 0.5
            tri += len(points) - 2
        print(i, len(painted), "interior faces", tri, "detail triangles")
        assert tri <= 1700
