"""Reject incompatible skin topology before applying any face index selections."""

import hashlib

import finish
import numpy as np
from model import MODELS, SOURCE, Model
from pack import sidewalls

# Geometry and deployed transforms only. Paint and unrelated systems can change.
EXPECTED = "f7acd40ffacc325ed2ba8bbc33ce2f4fe5de7d05c076b855d3339f347dbcd4a0"


RIGS = {
    613: "a034dd17a2768b8499cd919c81c4d7e5f5c4dd0c4a51b7d10167dbf88ad6375c",
    656: "ae8552138702d77c50fe679cf0439b18fdde6582a8016eff16cf48176f9ac9ac",
}


def rig_signature(m):
    """Pin metal, fairing, hinges and animation inputs without binding to the paint."""
    digest = hashlib.sha256()
    poses = [m.pose(f) for f in (0, 200)]
    for i in (91, *finish.IDS):
        v, t, _ = m.unpack(i)
        digest.update(v["p"].tobytes())
        digest.update(t.astype("<i4").tobytes())
        for world in poses:
            digest.update(np.rint(world(i) * 1e6).astype("<i8").tobytes())
    for a in m.g["animations"]:
        if a["name"] not in ("l_gear", "r_gear", "c_gear", "c_wheel"):
            continue
        digest.update(a["name"].encode())
        for c in a["channels"]:
            sampler = a["samplers"][c["sampler"]]
            target = c["target"]
            digest.update(f"{target['node']}/{target['path']}".encode())
            digest.update(m.arr(sampler["input"], "<f4").tobytes())
            count = 4 if target["path"] == "rotation" else 3
            digest.update(m.arr(sampler["output"], "<f4", count).tobytes())
    return digest.hexdigest()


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
        if rig_signature(m) != RIGS.get(len(m.nodes)):
            raise ValueError(
                f"{name} has different gear geometry or motion. Check the attachment points."
            )
        print("PASS", name, "bay geometry, pivots and gear tracks")


if __name__ == "__main__":
    check()
