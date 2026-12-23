"""Run with python -B check_hardware.py. No simulator or input assets needed."""

import numpy as np

if __package__:
    from .hardware_mesh import deck, device, tail
else:
    from hardware_mesh import deck, device, tail


def inspect(parts, triangle_budget):
    """Check each individual stamped part, pin or link before combining materials."""
    points = []
    count = 0
    for key, p, f in parts:
        assert key in {"brass", "gold", "steel", "bright", "dark", "paint", "rubber"}
        assert f.shape[1] == p.shape[1] == 3 and np.isfinite(p).all()
        assert f.dtype.kind in "iu" and f.min() >= 0 and f.max() < len(p)
        a, b, c = p[f].transpose(1, 0, 2)
        norms = np.cross(b - a, c - a)
        assert np.min(np.linalg.norm(norms, axis=1)) > 1e-12
        assert np.sum(norms * a) > 0, "Inward-facing surface"
        ordered = np.vstack((f[:, :2], f[:, 1:], f[:, [2, 0]]))
        edges = {tuple(edge) for edge in ordered}
        assert len(edges) == len(ordered)
        assert all((j, i) in edges for i, j in edges), "Missing reverse edge"
        points.append(p)
        count += len(f)
    assert 0 < count <= triangle_budget
    return np.vstack(points)


def main():
    if not __debug__:
        raise ValueError("Run with Python assertions enabled")
    for low in (False, True):
        plate = inspect(deck(low), 40 if low else 400)
        assert plate[:, 1].min() == 0
        assert abs(plate[:, 1].max() - 0.0655) < 0.001
        for length in (0.20, 0.30, 0.40):
            for lever in (True, False):
                parts = list(device(length, low, lever))
                fitted = inspect(parts, 119 if low else 1600)
                assert np.max(abs(fitted[:, :2])) <= 0.041
                assert -0.026 <= fitted[:, 2].min() < -0.020
                assert length <= fitted[:, 2].max() <= length + 0.008
                # Sample the hook triangles around the stowage rod, which runs along X.
                _, v, f = parts[0]
                weights = np.array([[a, b, 16 - a - b] for a in range(17) for b in range(17 - a)]) / 16
                samples = weights @ v[f, 1:]
                radius = np.linalg.norm(samples, axis=-1).min()
                assert 0.008 <= radius <= 0.009
    links = list(tail())
    inspect(links, 700)
    assert len(links) >= 4 and all(p[:, 1].min() == 0 for _, p, _ in links)
    assert not list(tail(low=True))
    print("PASS closed outward meshes, fitting lengths, rail clearance, floor contact and LOD budgets")


if __name__ == "__main__":
    main()
