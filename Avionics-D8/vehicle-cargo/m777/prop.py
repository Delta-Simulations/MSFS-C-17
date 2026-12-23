"""Pose a local copy of rran81's M777 GLB for the C-17 static cargo preset."""

import json
import os
import struct
from functools import cache
from hashlib import sha256
from pathlib import Path

import numpy as np
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
from scipy.spatial.transform import Rotation as R

# Mesh, node and island numbers below apply to this exact source revision.
SOURCE_SHA256 = "34173d73cf7bf6c6573e9290446b44b98bee357b3d6944562d732f1775a2171b"


def input_dir():
    root = os.environ.get("C17_CARGO_INPUT")
    if not root:
        raise RuntimeError("Set C17_CARGO_INPUT to an offline directory containing US_M777.glb.")
    return Path(root).resolve()


@cache
def source():
    """Load and validate the GLB only when geometry or textures are requested."""
    path = input_dir() / "US_M777.glb"
    data = path.read_bytes()
    if sha256(data).hexdigest() != SOURCE_SHA256:
        raise ValueError(f"Unsupported M777 source at {path}. Expected SHA-256 {SOURCE_SHA256}.")
    end = 20 + struct.unpack_from("<I", data, 12)[0]
    return json.loads(data[20:end]), data[end + 8 :]


def buf(i):
    g, binary = source()
    view = g["bufferViews"][i]
    start = view["byteOffset"]
    return binary[start : start + view["byteLength"]]


def arr(i):
    g, _ = source()
    v = g["accessors"][i]
    dtype = {5126: "<f4", 5123: "<u2", 5125: "<u4"}[v["componentType"]]
    return np.frombuffer(buf(v["bufferView"]), dtype).reshape(v["count"], -1).copy()


def base():
    """Flatten the source tree into positions, normals, UVs, triangles and material IDs."""
    g, _ = source()

    def child(i, M, t):
        n = g["nodes"][i]
        t = t + M @ np.array(n.get("translation", [0, 0, 0]))
        M = M @ R.from_quat(n.get("rotation", [0, 0, 0, 1])).as_matrix()
        if "mesh" in n:
            m = n["mesh"]
            r = g["meshes"][m]["primitives"][0]
            f = arr(r["indices"]).reshape(-1, 3)
            p, h, uv = [arr(r["attributes"][k]) for k in ["POSITION", "NORMAL", "TEXCOORD_0"]]
            yield m, (p @ M.T + t, h @ M.T, uv, f, r["material"])
        for j in n.get("children", []):
            yield from child(j, M, t)

    return dict(
        child(
            23,
            R.from_euler("y", 90, degrees=True).as_matrix()
            @ R.from_euler("y", 180, degrees=True).as_matrix(),
            np.array([0, 0, -10.06808758]),
        )
    )


def islands(p, f, prec=4):
    """Weld UV seams before selecting disconnected pieces by size."""
    _, idx = np.unique(p.round(prec), axis=0, return_inverse=True)
    j = idx[f]
    n = idx.max() + 1
    _, i = connected_components(
        coo_matrix((np.ones(len(j) * 3), (j.flatten(), j[:, [1, 2, 0]].flatten())), shape=(n, n)),
        directed=False,
    )
    c = i[idx]
    return sorted([np.where(c == k)[0] for k in set(c)], key=len, reverse=True)


DECK = -1.701824
POSES = [((s * 1.165, DECK, z), 0) for z in (-2.20, 4.65, 11.50) for s in (-1, 1)]
PAD = 0.046
SCALE = 0.728


def transport():
    """Fold the legs and lower the wheels relative to the center of the timber pads."""
    data = base()

    def turn(ids, axis, deg, c):
        q = R.from_euler(axis, deg, degrees=True).as_matrix()
        p[ids] = (p[ids] - c) @ q.T + c
        h[ids] = h[ids] @ q.T

    for m, (p, h, uv, f, k) in data.items():
        p += [-0.006, 0, 2.664]
        # Move the front legs and axle pieces that share the chassis mesh.
        if m == 6:
            comp = islands(p, f)
            for r, s in ((9, 1), (10, -1)):
                pivot = [1.2 * s, -0.195, -0.738]
                turn(comp[r], "y", s * 24, pivot)
                turn(comp[r], "x", 48, pivot)
                turn(comp[r], "z", s * 8, pivot)
            wheel_parts = np.concatenate([comp[t] for t in (7, 8, 22, 23)])
            turn(wheel_parts, "x", 68, [0, -0.295, -0.667])
        # Correct the small offset between the two source tire meshes.
        if m in (2, 3):
            p[:, 1] -= 0.0028 if m == 3 else -0.0028
            p[:, 2] += 0.0047 if m == 3 else -0.0047
            turn(slice(None), "x", 68, [0, -0.295, -0.667])
        # The rear legs each have their own pivot.
        if m in (0, 1):
            s = 1 if m == 0 else -1
            pivot = [1.2 * s, -0.135, 1.506]
            turn(slice(None), "y", -s * 34, pivot)
            turn(slice(None), "x", -111, pivot)
    w0 = data[2][0]
    low = w0[:, 1].min()
    wc = 0.5 * (w0[:, 2].max() + w0[:, 2].min())
    for m, (p, h, uv, f, k) in data.items():
        p -= [0, low, wc]
        p *= SCALE
        p[:, 1] += PAD
        if m == 3:
            p[:, 1] += PAD - p[:, 1].min()
    return data
