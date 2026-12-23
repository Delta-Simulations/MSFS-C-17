"""Check cargo chain components against the local offline geometry."""

import argparse
import os
from functools import cache
from pathlib import Path

import kit
import lashing as l
import native_mesh as nm
import numpy as np
import prop
from scipy.spatial import cKDTree

import clearance as c  # isort: skip - kit resolves the existing vehicle cargo modules

# The cached airframe has the ramp down. Read the closed ramp from the baseline.
c.COMMUNITY = Path(os.environ["C17_CARGO_INPUT"]) / "baseline"
c.PREVIEW = Path(os.environ.get("C17_CARGO_PREVIEW", c.PREVIEW))


def near(a, b, eps=1e-6):
    if a.size == 0 or b.size == 0:
        return False
    lo = a.min((0, 1)) - eps
    hi = a.max((0, 1)) + eps
    keep = ((b.min(1) < hi) & (b.max(1) > lo)).all(1)
    if not keep.any():
        return False
    b = b[keep]
    keep = ((a.min(1) < b.max((0, 1)) + eps) & (a.max(1) > b.min((0, 1)) - eps)).all(1)
    if not keep.any():
        return False
    a = a[keep]
    return any(len(x) for x, _, _ in c.pairs(a, b, eps))


@cache
def shell():
    lo = np.array([-2.61, l.DECK - 0.1, -6.7])
    hi = np.array([2.61, l.DECK + 2.1, 13.8])
    b, _, _ = c.aircraft(lo, hi)
    b = b[b[:, :, 1].max(1) > l.DECK + 0.02]
    ramps, _, _ = c.ramp()
    return np.vstack([b, ramps])


def read_parts(folder, low):
    file = "C17int_LOD01.gltf" if low else "C17int.gltf"
    g, arr = c.read(folder / "stage" / c.MODEL / file)
    nodes = {n["name"]: n for n in g["nodes"] if n.get("name", "").startswith(kit.PREFIX + "_Unit")}
    assert len(nodes) == 18

    def extract(i, origin, kind):
        n = nodes[f"{kit.PREFIX}_Unit{i + 1}_{kind}"]
        assert np.allclose(n["translation"], origin, rtol=0.0, atol=1e-6)
        assert not set(n).intersection(("rotation", "scale", "matrix"))
        return np.vstack([tri for name, tri in c.native_mesh(g, arr, n, np.eye(3), np.zeros(3))])

    return extract


def supports(body, stand):
    """Check the three contact regions on the packed model and the deck."""
    assert abs(stand[:, :, 1].min()) < 1e-6
    assert abs(body[:, :, 1].min() - prop.PAD) < 1e-6
    x = stand[:, :, 0].mean(axis=1)
    for region in (x < -0.6, x > 0.6, abs(x) < 0.5):
        assert near(stand[region], body, eps=0.0003), "missing timber contact"


def inspect(poses, anchors, folder, low=False):
    sockets = l.assign(poses, anchors)
    assert len(np.unique(sockets.reshape(-1, 2), axis=0)) == 4 * len(poses)
    assert cKDTree(l.SOCKETS).query(sockets)[0].max() < 0.00001
    anchors = np.broadcast_to(anchors, (len(poses), 4, 3))
    prev = []
    cabin = shell()
    count = 0
    extract = read_parts(folder, low)
    model_count = sum(len(f) for _, _, _, f, _ in kit.body(low))
    timber_count = sum(len(f) for _, _, f in kit.supports(low))
    for i, (o, a) in enumerate(poses):
        rows = list(l.parts(low, o, anchors[i], a, sockets=sockets[i]))
        assert len({x[0] for x in rows}) == 5
        assert all(
            len(f) and len(v) and np.isfinite(v).all() and np.min(f) >= 0 and np.max(f) < len(v)
            for _, v, f in rows
        )
        assert len(nm.records("steel", [(v, f) for _, v, f in rows])[0]) < 65535
        chain_count = sum(len(f) for _, _, f in rows)
        body, stand, chains = [extract(i, o, kind) for kind in ("Body", "Stand", "Chains")]
        assert [len(body), len(stand), len(chains)] == [model_count, timber_count, chain_count]
        supports(body, stand)
        count += len(chains)
        assert chains[:, :, 1].min() > -1e-6
        world = np.vstack([body, stand, chains]) @ l.rotation(a).T + o
        assert not near(world, cabin), ("airframe overlap", i)
        assert not near(chains, stand), ("chain/wood overlap", i)
        for j, w in enumerate(prev):
            assert not near(w, world), ("overlap between cargo props", j, i)
        prev.append(world)
        centers = chains.mean(1)
        for j, eye in enumerate(anchors[i]):
            subset = chains[np.linalg.norm(centers - eye, axis=1) < 0.08]
            assert near(subset, body), ("missing contact", i, j)
        outside = chains[cKDTree(anchors[i]).query(centers)[0] > 0.1]
        assert not near(outside, body), ("collision outside lugs", i)
        feet = chains.reshape(-1, 3)
        feet = feet[feet[:, 1] < 0.004] + o
        assert cKDTree(feet[:, [0, 2]]).query(sockets[i])[0].max() < 0.08, ("missing foot", i)
    print(
        f"PASS {4 * len(poses)} sockets and mount contacts, {count:,} chain triangles LOD {int(low)}, cabin and prop clearances"
    )


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("review", type=Path, help="Output directory from stage.py")
    args = parser.parse_args()
    if not __debug__:
        raise RuntimeError("Assertions required")
    for level in (True, False):
        inspect(prop.POSES, l.ANCHORS, args.review, low=level)
