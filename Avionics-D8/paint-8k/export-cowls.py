"""Export the Delta C17 nacelle UV triangles, using Python 3 and NumPy.

Run python -B export-cowls.py MODEL_DIR [--check] from this folder.
MODEL_DIR contains C17.gltf and C17.bin. The default comes from D8/baseline.json.
--check compares the existing JSON without writing any files.
"""
import argparse
import functools
import hashlib
import json
from pathlib import Path

import numpy as np


HERE = Path(__file__).resolve().parent
OUTPUT = HERE / "nacelle-islands.json"
BASIS = ("Installed C17.gltf material 9 TEXCOORD_0 * 4096. Origin upper-left of decoded DDS. "
         "XYZ meters relative to fan node, positive X toward port, Y up, Z forward. "
         "Each triangles entry indexes zero-based uv and xyz arrays for that part.")
# Fan, wing, reverser and nozzle node indices on this specific C17 exterior.
NODES = [(245, 250, 173, 192), (471, 346, 106, 125),
         (464, 346, 135, 154), (333, 338, 261, 280)]
# Indices after sorting islands by total UV area, largest first.
WING = dict(front=[2, 4, 5, 2], lip=[7, 14, 15, 7],
            pylonOut=[5, 7, 6, 5], pylonIn=[3, 9, 8, 3],
            intakeWall=[1, 2, 3, 1], core=[6, 12, 13, 6])
REAR = dict(reverseInside=0, rearOut=1, rearIn=2, rearBottom=3, rearLowerStrake=4)
NOZZLE = dict(nozzle=0, cone=1, nozzleInner=2, strake1=3, strake2=4)


def rotation(q):
    x, y, z, w = q
    return np.array([[1-2*(y*y+z*z), 2*(x*y-z*w), 2*(x*z+y*w)],
                     [2*(x*y+z*w), 1-2*(x*x+z*z), 2*(y*z-x*w)],
                     [2*(x*z-y*w), 2*(y*z+x*w), 1-2*(x*x+y*y)]])


def islands(pos, uv, tris):
    # Join duplicated vertices across splits in normals, preserving UV seams.
    parent = list(range(len(pos)))

    def find(k):
        while parent[k] != k:
            parent[k] = parent[parent[k]]
            k = parent[k]
        return k

    keys = {}
    for k, v in enumerate(uv):
        key = tuple(v.tolist()) + tuple(pos[k].round(4))
        if key in keys:
            parent[find(k)] = find(keys[key])
        keys[key] = k
    for x, y, z in tris:
        parent[find(x)] = find(y)
        parent[find(x)] = find(z)
    groups = {}
    for k, (x, _, _) in enumerate(tris):
        groups.setdefault(find(x), []).append(k)

    def area(js):
        coords = uv[tris[js]]
        a = coords[:, 1] - coords[:, 0]
        b = coords[:, 2] - coords[:, 0]
        return abs(a[:, 0]*b[:, 1] - a[:, 1]*b[:, 0]).sum()/2

    results = []
    for js in sorted(groups.values(), key=area, reverse=True):
        tr = tris[js]
        idx = np.unique(tr)
        results.append((pos[idx], uv[idx], np.searchsorted(idx, tr)))
    return results


def extract(model):
    g = json.loads((model / "C17.gltf").read_text(encoding="utf-8-sig"))
    binary = (model / "C17.bin").read_bytes()
    nodes = g["nodes"]
    parents = {i: p for p, n in enumerate(nodes) for i in n.get("children", [])}

    @functools.lru_cache(None)
    def transform(i):
        n = nodes[i]
        t = np.eye(4)
        t[:3, :3] = rotation(n.get("rotation", [0, 0, 0, 1])) @ np.diag(n.get("scale", [1, 1, 1]))
        t[:3, 3] = n.get("translation", [0, 0, 0])
        return transform(parents[i]) @ t if i in parents else t

    def attr(k, cols, fmt):
        # MSFS packed vertex data stores TEXCOORD_0 as two half-precision floats.
        a = g["accessors"][k]
        view = g["bufferViews"][a["bufferView"]]
        size = np.dtype(fmt).itemsize
        offset = view.get("byteOffset", 0) + a.get("byteOffset", 0)
        stride = view.get("byteStride", cols * size)
        return np.ndarray((a["count"], cols), dtype=fmt, buffer=binary,
                          offset=offset, strides=(stride, size))

    @functools.lru_cache(None)
    def mesh(i):
        primitives = g["meshes"][nodes[i]["mesh"]]["primitives"]
        p = next(part for part in primitives if part["material"] == 9)
        attrs = p["attributes"]
        t = transform(i)
        pos = attr(attrs["POSITION"], 3, "<f4") @ t[:3, :3].T + t[:3, 3]
        uv = attr(attrs["TEXCOORD_0"], 2, "<f2").astype(float) * 4096
        tris = attr(p["indices"], 1, "<u2").reshape(-1, 3)
        return islands(pos, uv, tris)

    data = {"basis": BASIS, "engines": {}}
    for i, (fan, wing, rear, nozzle) in enumerate(NODES):
        if nodes[fan]["name"] != f"FanBlade_{i+1}":
            raise ValueError(f"Unexpected fan node {fan}. Recheck C17.gltf node assignments.")
        parts = {}
        data["engines"][i+1] = {"fanNode": fan, "parts": parts}
        wing_parts = {k: v[i] for k, v in WING.items()}
        for node, selected in [(wing, wing_parts), (rear, REAR), (nozzle, NOZZLE)]:
            source = mesh(node)
            for name, index in selected.items():
                pos, uv, tri = source[index]
                xyz = pos - transform(fan)[:3, 3]
                parts[name] = {"node": node, "name": nodes[node]["name"],
                               "box": np.r_[uv.min(0), uv.max(0)].tolist(),
                               "uv": uv.tolist(), "xyz": xyz.round(5).tolist(),
                               "triangles": tri.tolist()}
        # Do not silently paint an unrelated island if the mesh changes.
        pylons = [88, 171] if i in (0, 3) else [172, 84]
        expected = [318, 532, *pylons, 160, 48, 96, 86, 42, 38, 60, 162, 46, 96, 47, 7]
        if [len(p["triangles"]) for p in parts.values()] != expected:
            raise ValueError(f"Engine {i+1} topology changed. Recheck the island assignments.")
    return data


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("model", nargs="?", type=Path)
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()
    if args.model is None:
        baseline = HERE.parents[1] / "D8" / "baseline.json"
        root = json.loads(baseline.read_text(encoding="utf-8-sig"))["root"]
        args.model = Path(root) / "SimObjects/Airplanes/C17/model"
    payload = json.dumps(extract(args.model), separators=(",", ":")).encode("ascii")
    if args.check:
        if not OUTPUT.is_file() or OUTPUT.read_bytes() != payload:
            raise SystemExit(f"Missing or different {OUTPUT}. No files changed.")
        print("Verified byte-for-byte", OUTPUT)
    else:
        OUTPUT.write_bytes(payload)
        print("Wrote", OUTPUT)
    print("64 islands, SHA-256", hashlib.sha256(payload).hexdigest())


if __name__ == "__main__":
    main()
