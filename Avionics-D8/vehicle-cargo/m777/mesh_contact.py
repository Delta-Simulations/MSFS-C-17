"""Distant visual mesh. Preserve small source joints where simplification breaks a silhouette."""

import numpy as np
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
from scipy.spatial import cKDTree

# Source islands ordered by vertex count after kit.body's deduplication step.
RESTORE = {
    5: {7, 16, 17, 25, 32, 40, 41, 42, 47},
    6: {1, 2, 3, 15, 16, 21, 38},
}
OMIT = {5: {15, 38, 39}, 6: {14, 18, 19}}


def labels(p, f):
    _, idx = np.unique(p.round(4), axis=0, return_inverse=True)
    j = idx[f]
    n = idx.max() + 1
    edges = coo_matrix((np.ones(len(j) * 3), (j.ravel(), j[:, [1, 2, 0]].ravel())), shape=(n, n))
    _, index = connected_components(edges, directed=False)
    groups = index[idx]
    order = np.argsort(-np.bincount(groups), kind="stable")
    return np.argsort(order)[groups]


def repair(full, slim):
    """Restore the small source islands that hold secondary details to the parent mesh."""
    result = []
    for i, (detail, far) in enumerate(zip(full, slim, strict=True)):
        if i not in RESTORE:
            result.append(far)
            continue
        p, h, uv, f, mat = detail
        p2, h2, uv2, f2, mat2 = far
        islands = labels(p, f)
        d, k = cKDTree(np.column_stack([p, h, uv])).query(np.column_stack([p2, h2, uv2]))
        assert mat == mat2 and d.max() < 0.0001
        restore = list(RESTORE[i])
        skip = list(OMIT[i])
        assert np.all(np.ptp(islands[k][f2], axis=1) == 0)
        saved = f[np.isin(islands[f[:, 0]], restore)]
        distant = k[f2[~np.isin(islands[k][f2[:, 0]], restore + skip)]]
        remap, faces = np.unique(np.vstack((saved, distant)), return_inverse=True)
        result.append((p[remap], h[remap], uv[remap], faces.reshape(-1, 3), mat))
    return result
