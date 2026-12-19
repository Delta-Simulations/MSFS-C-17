"""Reject incompatible skin topology before applying any face index selections."""

import hashlib

import numpy as np
from model import MODELS, SOURCE, Model
from pack import sidewalls

# Geometry and deployed transforms only. Paint and unrelated systems can change.
EXPECTED = "f7acd40ffacc325ed2ba8bbc33ce2f4fe5de7d05c076b855d3339f347dbcd4a0"


def check():
    for name in MODELS:
        m = Model(SOURCE, name)
        digest = hashlib.sha256()
        pose = m.pose(200)
        for node in (73, 91, 30, 31, 34, 38, 41, 43, 353, 355):
            vertices, triangles, materials = m.unpack(node)
            assert set(materials) == {2}
            if node in (73, 91):
                triangles = triangles[sidewalls(m, node)]
            digest.update(vertices["p"][triangles].tobytes())
            digest.update(np.rint(pose(node) * 1e6).astype("<i8").tobytes())
        if digest.hexdigest() != EXPECTED:
            raise ValueError(
                f"{name} has different door or fuselage geometry. Recheck face selections."
            )
        print("PASS", name, "bay geometry and transforms")


if __name__ == "__main__":
    check()
