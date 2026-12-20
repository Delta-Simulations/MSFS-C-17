"""Read MSFS optimized VTX2 positions and world transforms without changing the aircraft."""

import json
import os
from pathlib import Path

import numpy as np

ROOT = Path(os.environ["GEAR_WORK"])
SOURCE = Path(os.environ["GEAR_INPUT"])
STAGE = ROOT / "stage"
AIR = Path("SimObjects/Airplanes/C17")
MODELS = json.loads(os.environ["GEAR_MODELS"])
VTX = np.dtype(
    [
        ("p", "<f4", 3),
        ("t", "i1", 4),
        ("n", "i1", 4),
        ("uv", "<f2", 2),
        ("u1", "<f2", 2),
        ("color", "<f2", 4),
    ]
)


def unit(x):
    return x / np.maximum(1e-12, np.linalg.norm(x, axis=-1, keepdims=True))


def transform(p, W):
    return p @ W[:3, :3].T + W[:3, 3]


class Model:
    def __init__(self, dir=SOURCE, model=MODELS[0]):
        self.file = dir / AIR / model
        self.g = g = json.loads(self.file.read_bytes())
        self.b = (self.file.parent / g["buffers"][0]["uri"]).read_bytes()
        self.nodes = g["nodes"]
        self.parents = {j: i for i, n in enumerate(self.nodes) for j in n.get("children", [])}
        self.tracks = []
        for anim in g["animations"]:
            if anim["name"] not in ["l_gear", "r_gear", "c_gear"]:
                continue
            for c in anim["channels"]:
                s = anim["samplers"][c["sampler"]]
                key = c["target"]["path"]
                ts = self.arr(s["input"], "<f4") * 24
                v = self.arr(s["output"], "<f4", 4 if key == "rotation" else 3)
                self.tracks.append((c["target"]["node"], key, ts, v))

    def arr(self, i, dt="<u2", width=1):
        a = self.g["accessors"][i]
        b = self.g["bufferViews"][a["bufferView"]]
        return (
            np.frombuffer(
                self.b,
                dt,
                count=a["count"] * width,
                offset=b.get("byteOffset", 0) + a.get("byteOffset", 0),
            )
            .reshape(a["count"], width)
            .squeeze()
        )

    def pose(self, frame):
        over = {}
        for i, k, t, v in self.tracks:
            over.setdefault(i, {})[k] = v[np.argmin(abs(t - frame))]
        cache = {}

        def world(i):
            if i not in cache:
                n = {**self.nodes[i], **over.get(i, {})}
                if "matrix" in n:
                    a = np.array(n["matrix"]).reshape(4, 4).T
                else:
                    x, y, z, w = np.asarray(n.get("rotation", (0, 0, 0, 1)), float)
                    a = np.eye(4)
                    a[:3, :3] = np.array(
                        [
                            [
                                1 - 2 * y * y - 2 * z * z,
                                2 * x * y - 2 * w * z,
                                2 * x * z + 2 * w * y,
                            ],
                            [
                                2 * x * y + 2 * w * z,
                                1 - 2 * x * x - 2 * z * z,
                                2 * y * z - 2 * w * x,
                            ],
                            [
                                2 * x * z - 2 * w * y,
                                2 * y * z + 2 * w * x,
                                1 - 2 * x * x - 2 * y * y,
                            ],
                        ]
                    ) * n.get("scale", [1] * 3)
                    a[:3, 3] = n.get("translation", [0] * 3)
                cache[i] = world(self.parents[i]) @ a if i in self.parents else a
            return cache[i]

        return world

    def material(self, name):
        """Material slots differ between the two supported exterior builds."""
        (index,) = (i for i, item in enumerate(self.g["materials"]) if item.get("name") == name)
        return index

    def mesh(self, i):
        return self.g["meshes"][self.nodes[i]["mesh"]]

    def unpack(self, i):
        pp = self.mesh(i)["primitives"]
        p = pp[0]
        for q in pp:
            assert q["indices"] == p["indices"] and q["attributes"] == p["attributes"]
        v = self.arr(p["attributes"]["POSITION"], VTX)
        t = self.arr(p["indices"]).reshape(-1, 3)[:, [0, 2, 1]].astype("i4")
        mt = np.concatenate(
            [
                np.full(q["extras"]["ASOBO_primitive"]["PrimitiveCount"], q["material"], int)
                for q in pp
            ]
        )
        assert len(mt) == len(t) and t.max() < len(v)
        return v, t, mt

    def geo(self, i, world):
        v, t, mt = self.unpack(i)
        W = world(i)
        xyz = transform(v["p"], W)
        norm = unit(v["n"][:, :3].astype(float) @ np.linalg.inv(W[:3, :3]))
        if np.linalg.det(W[:3, :3]) < 0:
            t = t[:, ::-1]
        return xyz, norm, t, v["uv"].astype(float), mt
