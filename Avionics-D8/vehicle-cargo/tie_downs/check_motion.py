"""Verify installed/staged MSFS glTF restraint motion, without starting a flight.

python -B check_motion.py path/to/model [--count 16]
Run with --count 8 against the original model. Reads files only.
"""

from pathlib import Path
import argparse
import json
import re

import numpy as np
from scipy.spatial.transform import Rotation
from scipy.spatial import cKDTree

from assembly import chains, rigging
from trucklocks import job

KEYS = np.linspace(0, 100 / 24, 401)
R = "RR17_M1A1_"
D = "RR17_DeckCrew"
H = "RR17_HMV_"


def maximum(x):
    return float(np.max(np.linalg.norm(x, axis=-1)))


def close(x, y, name, tol=2e-5):
    err = maximum(np.asarray(x) - np.asarray(y))
    if not err < tol:
        raise ValueError(f"{name}: deviation {err:.8g} exceeds {tol:.8g}")


class Scene:
    def __init__(self, path):
        self.g = g = json.loads(path.read_text(encoding="utf-8-sig"))
        self.bin = (path.parent / g["buffers"][0]["uri"]).read_bytes()
        assert len(self.bin) == g["buffers"][0]["byteLength"]
        nodes = g["nodes"]
        self.node = {n.get("name"): n for n in nodes}
        self.parent = {
            nodes[k].get("name"): n.get("name") for n in nodes for k in n.get("children", [])
        }
        self.track = {}
        self.active = {}
        wanted = {
            H + "Locks",
            H + "LocksF",
            R + "Hook",
            "RR17_BayStops",
            "RR17_CrewStations",
            *(f"RR17_Handler{i}" for i in range(4)),
        }
        for a in g["animations"]:
            if a.get("name") not in wanted:
                continue
            clip = a["name"]
            for channel in a["channels"]:
                t = channel["target"]
                rec = nodes[t["node"]]
                name, attr = rec["name"], t["path"]
                key = (name, attr)
                assert key not in self.track, key
                sampler = a["samplers"][channel["sampler"]]
                x, y = self.read(sampler["input"]).ravel(), self.read(sampler["output"])
                assert len(x) == len(y) and np.all(np.diff(x) > 0)
                assert sampler.get("interpolation", "LINEAR") == "LINEAR"
                assert np.isfinite(y).all()
                if attr == "rotation":
                    close(np.linalg.norm(y, axis=1)[:, None], 1, key)
                if clip in (R + "Hook", H + "Locks", H + "LocksF", "RR17_BayStops"):
                    close(x.reshape(-1, 1), KEYS.reshape(-1, 1), key, 1e-6)
                    default = dict(translation=[0, 0, 0], rotation=[0, 0, 0, 1], scale=[1, 1, 1])[attr]
                    close(y[0], rec.get(attr, default), key)
                self.track[key] = y
                self.active[key] = clip

    def read(self, index):
        a = self.g["accessors"][index]
        v = self.g["bufferViews"][a["bufferView"]]
        assert a["componentType"] == 5126 and v["buffer"] == 0
        shape = (a["count"], dict(SCALAR=1, VEC3=3, VEC4=4)[a["type"]])
        stride = (v["byteStride"], 4) if "byteStride" in v else None
        return np.ndarray(
            shape,
            dtype="<f4",
            buffer=self.bin,
            strides=stride,
            offset=v.get("byteOffset", 0) + a.get("byteOffset", 0),
        )

    def points(self, name):
        primitives = self.g["meshes"][self.node[name]["mesh"]]["primitives"]
        p = np.vstack([self.read(k) for k in {p["attributes"]["POSITION"] for p in primitives}])
        assert np.isfinite(p).all() and len(p)
        return p

    def transform(self, name, clip):
        for k in ("translation", "rotation", "scale"):
            assert self.active[name, k] == clip, (name, k)
        s = self.track[name, "scale"]
        assert (s > 0).all()
        r = Rotation.from_quat(self.track[name, "rotation"]).as_matrix()
        return self.track[name, "translation"], r * s[:, None, :]

    def hand(self, i, side):
        name = D + str(i) + "_" + side + "Hand"
        t, q = self.track[name, "translation"], self.track[name, "rotation"]
        assert len(t) == 2354
        return t + Rotation.from_quat(q).apply([0, 0.09 if i in (0, 3) else 0.086, 0])

    def tank(self, count):
        if count > 8:
            from assembly import tank_points
        rig = self.track[R + "Rig", "translation"]
        close(rig, self.track[R + "Straps", "translation"], "rig / board shift")
        close(rig[[0, -1]], [[0, -1.686824, 1.2], [0, -1.686824, 0.1688]], "solo and mixed origins")
        for i in range(4):
            crew = self.track[D + str(i), "translation"]
            close(crew[[0, -1]], rig[[0, -1]] - rig[-1], "worker / rig bay shift")
        names = [R + "Chain_" + str(i) for i in range(count)]
        assert set(names) == {n for n in self.node if n and re.fullmatch(R + r"Chain_\d+", n)}
        assert len({self.node[n]["mesh"] for n in names}) == count
        deck = cKDTree(self.points(R + "Straps"))
        metrics = []
        bases = []
        for j, name in enumerate(names):
            assert self.parent[name] == R + "Rig"
            t, mat = self.transform(name, R + "Hook")
            close(t[-1], np.zeros(3), name)
            close(mat[-1], np.eye(3), name)
            # Extract the 3-D pivot from the serialized TRS, without reference
            # to the code that picked the added deck contacts.
            toe, _, rank, _ = np.linalg.lstsq((np.eye(3) - mat).reshape(-1, 3), t.ravel(), rcond=None)
            assert rank == 3
            close(t + mat @ toe, toe, name + " stationary pivot", 0.0001)
            close(toe[1:2], 0.042, name + " deck contact", 0.002)
            assert all(np.linalg.norm(toe - v) > 0.11 for v in bases), (name, toe)
            bases.append(toe)
            assert deck.query(toe)[0] < 0.16, (name, "missing floor mesh")
            side, front, outer = (-1 if j % 8 < 4 else 1), j % 4 < 2, j % 2 == 0
            args = (side, front, outer)
            nominal, eye = chains.endpoints(*args)
            if count > 8:
                candidate, updated = tank_points(j)
                close(toe, candidate, name + " simulated deck point")
                close(updated, eye, name + " eye placement", 0.12)
                if j >= 8:
                    eye = np.asarray(updated)
            if j < 8:
                close(toe, nominal, name + " toe")
                close(t + mat @ eye, rigging.poses(*args, KEYS * 24)[3], name + " hand path")
                if not outer:
                    lever = R + "Lever_" + str(j)
                    assert self.parent[lever] == name
                    v = self.track[lever, "translation"]
                    q = Rotation.from_quat(self.track[lever, "rotation"])
                    u = chains.unit(eye - toe)
                    pin = toe + 0.132 * u + 0.041 * chains.unit(np.cross(chains.UP, u))
                    close(v + q.apply(pin), pin, lever + " pivot")
            pts = self.points(name)
            near, far = cKDTree(pts).query([toe, eye])[0]
            assert near < 0.06 and far < 0.12, (name, "mesh endpoints", near, far)
            # Worst floor height at all samples, including deck pickup.
            low = np.min(np.einsum("tj,ij->ti", mat[:, 1, :], pts) + t[:, 1, None])
            assert low > chains.FLOOR - 0.01, (name, "below deck", low)
            sweep = t + mat @ eye
            step = np.linalg.norm(np.diff(sweep, axis=0), axis=1)
            moved = np.where(step > 1.0e-5)[0]
            assert len(moved) >= 24 and step.max() < 0.075, (name, "motion too abrupt")
            stop = rigging.hit(*args) * 4
            assert abs(moved[-1] + 1 - stop) <= 16, (name, "late lift")
            assert abs(moved[0] + 48 - stop) <= 16, (name, "early lift")
            hand = int(side == 1) + 2 * int(not front)
            active = slice(moved[0], moved[-1] + 2)
            gap = min(
                maximum(self.hand(hand, which)[active] - sweep[active] - rig[-1])
                for which in ("Left", "Right")
            )
            assert gap < (0.06 if j < 8 else 0.10), (name, "hand proximity", gap)
            metrics.append([low - chains.FLOOR, step.max(), gap])
        vals = np.array(metrics) * 1000
        print(
            f"PASS {count} tank runs and 4 levers across 401 samples. "
            f"Min ground clearance {vals[:, 0].min():.1f} mm, "
            f"peak travel per sample {vals[:, 1].max():.1f} mm, "
            f"original glove proximity {vals[:8, 2].max():.1f} mm"
            + (f", extra {vals[8:, 2].max():.1f} mm" if count > 8 else "")
        )
        return np.array(bases)

    def trucks(self):
        for i in range(4):
            clip = H + ("Locks" if i < 2 else "LocksF")
            for j in range(2):
                tag = H + f"Binder{i}{j}_"
                original = job(i, j)
                names = [n for n in self.node if n and n.startswith(tag)]
                assert all(self.parent[n] == H + "Locks" for n in names)
                a, m = self.transform(tag + "ratchet", clip)
                b, n = self.transform(tag + "tensioner", clip)
                close(a, original["floor"], tag + " pivot")
                close(a + m[:, :, 1] * 0.2, b, tag + " ratchet")
                close(b + n[:, :, 1] * 0.19, original["lever"], tag + " lever")
                spans = sorted(k for k in names if k.startswith(tag + "span"))
                assert 3 <= len(spans) <= 6
                for k in spans:
                    t, mat = self.transform(k, clip)
                    close(t, b, k)
                    b = t + mat[:, :, 1] * 0.192
                close(b, self.track[tag + "hook", "translation"], tag + " hook")
                close(b, original["tip"], tag + " tip")
                side = "Left" if original["sign"] * original["d"] == 1 else "Right"
                p = self.hand(i, side)[1953:]
                grasp = (original["t"] >= 0.12) & (original["t"] <= 6.35)
                close(p[grasp], original["grip"][grasp], tag + " glove", 0.002)
        print("PASS eight truck pivots, handles, chain spans, hooks and glove targets")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("model", type=Path)
    parser.add_argument("--count", type=int, choices=(8, 16), default=16)
    args = parser.parse_args()
    if not __debug__:
        raise ValueError("Assertions required")
    reference = None
    for suffix in ("", "_LOD01"):
        path = args.model / ("C17int" + suffix + ".gltf")
        print(path.name)
        scene = Scene(path)
        bases = scene.tank(args.count)
        scene.trucks()
        if reference is None:
            reference = (bases, scene.track)
        else:
            close(bases, reference[0], "LOD pivots")
            assert scene.track.keys() == reference[1].keys()
            for key, values in scene.track.items():
                close(values, reference[1][key], key)
            print("PASS motion agreement between both LODs")
        del scene


if __name__ == "__main__":
    main()
