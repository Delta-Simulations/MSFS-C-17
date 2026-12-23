"""Find decorative islands disconnected from the main game model after LOD simplification."""

import kit  # Also resolves the existing vehicle cargo modules.
import numpy as np
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components

import clearance  # isort: skip


def components(rows, tolerance=0.001):
    blocks = []
    groups = []
    for p, _, _, f, _ in rows:
        _, idx = np.unique(p.round(4), axis=0, return_inverse=True)
        indices = idx[f]
        n = int(idx.max() + 1)
        edges = coo_matrix(
            (np.ones(indices.size), (indices.ravel(), indices[:, [1, 2, 0]].ravel())), shape=(n, n)
        )
        cnt, labels = connected_components(edges, directed=False)
        groups.append(labels[indices[:, 0]] + len(blocks))
        blocks.extend(p[f[labels[indices[:, 0]] == i]] for i in range(cnt))
    lo = np.array([part.min((0, 1)) for part in blocks])
    hi = np.array([part.max((0, 1)) for part in blocks])
    overlap = (
        (lo[:, None] <= hi[None, :] + tolerance) & (hi[:, None] >= lo[None, :] - tolerance)
    ).all(2)
    src, dst = [], []
    for i, j in zip(*np.nonzero(np.tril(overlap, -1))):
        a, b = blocks[i], blocks[j]
        mask = ((a.min(1) <= hi[j] + tolerance) & (a.max(1) >= lo[j] - tolerance)).all(1)
        mask2 = ((b.min(1) <= hi[i] + tolerance) & (b.max(1) >= lo[i] - tolerance)).all(1)
        if not mask.any() or not mask2.any():
            continue
        if any(len(left) for left, _, _ in clearance.pairs(a[mask], b[mask2], tolerance)):
            src.append(i)
            dst.append(j)
    edge = coo_matrix((np.ones(len(src)), (src, dst)), shape=(len(blocks), len(blocks)))
    _, labels = connected_components(edge, directed=False)
    largest = np.bincount(labels, weights=[len(b) for b in blocks]).argmax()
    return [labels[ids] == largest for ids in groups]


if __name__ == "__main__":
    if not __debug__:
        raise RuntimeError("Assertions required")
    for low in [False, True]:
        rows = kit.body(low)
        masks = components(rows)
        assert all(mask.all() for mask in masks), [len(mask) - mask.sum() for mask in masks]
        print("PASS LOD", int(low), sum(len(mask) for mask in masks), "connected prop triangles")
