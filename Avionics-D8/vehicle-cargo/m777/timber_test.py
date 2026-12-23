"""Exercise native mesh compatibility and local floor/contact checks."""

import numpy as np
import timber


def inspect(low, **kwargs):
    rows = list(timber.parts(low, **kwargs))
    count = sum(len(f) for _, _, f in rows)
    pts = np.concatenate([p for _, p, _ in rows])
    assert len(rows) <= (2 if low else 5)
    assert count <= (300 if low else 3300)
    assert np.isfinite(pts).all() and abs(pts[:, 1].min()) < 1e-7
    for key, p, f in rows:
        assert f.min() >= 0 and f.max() < len(p)
        a, b, c = p[f].transpose(1, 0, 2)
        cross = np.cross(b - a, c - a)
        assert np.linalg.norm(cross, axis=1).min() > 1e-10
        assert (a * cross).sum() > 0
        edges = np.vstack((f[:, :2], f[:, 1:], f[:, [2, 0]]))
        ed = set(map(tuple, edges))
        assert len(ed) == len(edges) and all((i, j) in ed for j, i in ed)

    def surface(x, z):
        # Sample the uppermost upward-facing triangle that covers this XZ point.
        hits = []
        for _, points, faces in rows:
            a, b, c = points[faces].transpose(1, 0, 2)
            ab, ac = b - a, c - a
            delta = [x, 0, z] - a
            den = np.cross(ab, ac)[:, 1]
            ix = den > 1e-12
            u = np.cross(delta, ac)[ix, 1] / den[ix]
            v = np.cross(ab, delta)[ix, 1] / den[ix]
            inside = (u >= -1e-8) & (v >= -1e-8) & (u + v <= 1.00000001)
            hits.extend((a[ix, 1] + u * ab[ix, 1] + v * ac[ix, 1])[inside])
        return max(hits, default=0.0)

    x = kwargs.get("tube_x", 0.0)
    z = kwargs.get("support_z", -2.4)
    assert np.isclose(surface(x, z), kwargs.get("underside", 1.05))
    for sign, rise in zip(
        (-1, 1), np.broadcast_to(kwargs.get("wheel_y", 0.065), (2,)), strict=True
    ):
        assert np.isclose(surface(sign * kwargs.get("wheel_x", 0.83), 0.0), rise)
    return count, rows


def main():
    if not __debug__:
        raise RuntimeError("Assertions required")
    import lashing  # noqa: F401 - resolves the existing vehicle cargo modules
    import native_mesh

    native_mesh.COLORS.update(timber.COLORS)
    for lod in [False, True]:
        for params in [
            {},
            {"wheel_y": 0.0},
            {"wheel_y": (0.02, 0.012), "seed": 77, "stand_depth": 0.47, "stand_width": 0.75},
            {"underside": 0.31, "wheel_x": 0.92, "support_z": -1.4, "seed": 5, "tube_x": 0.021},
        ]:
            count, rows = inspect(lod, **params)
            print(f"LOD {int(lod)} {count} triangles {len(rows)} materials", params)
        total = 0
        for key, p, f in timber.parts(lod):
            native_mesh.swatch(key)
            v, t = native_mesh.records(key, [(p, f)])
            assert len(t) == len(f)
            assert np.isfinite(v["p"]).all()
            total += len(v)
        print("PASS native vertices", total)


if __name__ == "__main__":
    main()
