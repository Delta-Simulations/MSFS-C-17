"""Read-only C-17 wheel regression checks. Use --baseline before the first build."""

import argparse
import json
import os
import xml.etree.ElementTree as ET
from pathlib import Path

import numpy as np

SOURCE = Path(os.environ["GEAR_INPUT"])
STAGE = Path(os.environ["GEAR_WORK"]) / "stage"
AIRFRAME = Path("SimObjects/Airplanes/C17")
MODELS = json.loads(os.environ["GEAR_MODELS"])
STILL = {"c": [54], "l": [480, 482, 493, 495], "r": [509, 511, 522, 524]}
PAIRS = {i: i + (-1 if i == 54 else 1) for group in STILL.values() for i in group}
AXES = {i: int(i > 54) for i in (*PAIRS, *PAIRS.values())}


def require(ok, reason):
    if not ok:
        raise ValueError(reason)


class Model:
    def __init__(self, path):
        self.path = path
        self.g = g = json.loads(path.read_bytes())
        self.nodes = g["nodes"]
        self.parents = {i: k for k, n in enumerate(self.nodes) for i in n.get("children", [])}
        self.anims = {a["name"]: a for a in g["animations"]}
        self.data = memoryview((path.parent / g["buffers"][0]["uri"]).read_bytes())
        require(len(self.data) == g["buffers"][0]["byteLength"], "Wrong buffer length")
        self.meshes = {i: self.nodes[i]["mesh"] for i in AXES}
        require(len(set(self.meshes.values())) == 18, "Unexpected shared mesh IDs")

    def primitives(self, i):
        return self.g["meshes"][self.meshes[i]]["primitives"]

    def prim(self, i):
        return self.primitives(i)[0]

    def array(self, j):
        a = self.g["accessors"][j]
        v = self.g["bufferViews"][a["bufferView"]]
        n = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4}[a["type"]]
        dtype = np.dtype({5120: "i1", 5122: "<i2", 5123: "<u2", 5126: "<f4"}[a["componentType"]])
        size = n * dtype.itemsize
        stride = v.get("byteStride", size)
        offset = a.get("byteOffset", 0)
        require(
            offset >= 0 and offset + stride * (a["count"] - 1) + size <= v["byteLength"],
            f"Accessor {j} outside bufferView",
        )
        return np.ndarray(
            (a["count"], n),
            dtype,
            self.data,
            v.get("byteOffset", 0) + offset,
            (stride, dtype.itemsize),
        )

    def channels(self, name):
        a = self.anims[name]
        for c in a["channels"]:
            s = a["samplers"][c["sampler"]]
            yield (
                c["target"]["node"],
                c["target"]["path"],
                self.array(s["input"])[:, 0],
                self.array(s["output"]),
            )

    def gear_pose(self, frame):
        overrides = {}
        for name in ("c_gear", "l_gear", "r_gear"):
            for i, key, t, values in self.channels(name):
                overrides.setdefault(i, {})[key] = values[np.argmin(abs(t * 24 - frame))]
        cache = {}

        def world(i):
            if i not in cache:
                n = {**self.nodes[i], **overrides.get(i, {})}
                x, y, z, w = np.asarray(n.get("rotation", (0, 0, 0, 1)), dtype=float)
                m = np.eye(4)
                m[:3, :3] = np.array(
                    [
                        [1 - 2 * y * y - 2 * z * z, 2 * x * y - 2 * w * z, 2 * x * z + 2 * w * y],
                        [2 * x * y + 2 * w * z, 1 - 2 * x * x - 2 * z * z, 2 * y * z - 2 * w * x],
                        [2 * x * z - 2 * w * y, 2 * y * z + 2 * w * x, 1 - 2 * x * x - 2 * y * y],
                    ]
                ) * n.get("scale", (1, 1, 1))
                m[:3, 3] = n.get("translation", (0, 0, 0))
                cache[i] = world(self.parents[i]) @ m if i in self.parents else m
            return cache[i]

        return {i: world(i) for i in AXES}


def check_original(old, new):
    """Buffer views may relocate, and the existing vertex/index views may grow."""
    a, b = old.g, new.g
    for key in ("nodes", "scenes", "animations", "skins", "scene"):
        require(a.get(key) == b.get(key), f"{key} changed")
    wheel_meshes = set(old.meshes.values())
    wheel_acc = {
        j for i in AXES for j in (*old.prim(i)["attributes"].values(), old.prim(i)["indices"])
    }
    for node in AXES:
        p, q = old.prim(node), new.prim(node)
        require(
            (p["attributes"], p["indices"]) == (q["attributes"], q["indices"]),
            f"Accessor IDs changed at wheel {node}",
        )
        for k, j in q["attributes"].items():
            bx = b["accessors"][j]
            bv = b["bufferViews"][bx["bufferView"]]
            require(bv["byteStride"] == 36 and bv["target"] == 34962, f"VTX2 stride {node}/{k}")
            offset = bx.get("byteOffset", 0) - b["accessors"][q["attributes"]["POSITION"]].get(
                "byteOffset", 0
            )
            expected = (
                a["accessors"][j]["byteOffset"]
                - a["accessors"][p["attributes"]["POSITION"]]["byteOffset"]
            )
            require(
                offset == expected
                and all(bx[key] == a["accessors"][j][key] for key in ("type", "componentType")),
                f"Unexpected attribute layout {node}/{k}",
            )
        idx = b["accessors"][q["indices"]]
        require(
            idx["componentType"] == 5123 and b["bufferViews"][idx["bufferView"]]["target"] == 34963,
            f"Unexpected index format {node}",
        )
    for i, mesh in enumerate(a["meshes"]):
        if i not in wheel_meshes:
            require(mesh == b["meshes"][i], f"Unrelated mesh {i} changed")
    for i, x in enumerate(a["accessors"]):
        if i not in wheel_acc:
            require(x == b["accessors"][i], f"Unrelated accessor {i} changed")
    for i, x in enumerate(a["bufferViews"]):
        y = b["bufferViews"][i]
        count = x["byteLength"]
        require(
            {**x, "byteOffset": 0, "byteLength": 0} == {**y, "byteOffset": 0, "byteLength": 0},
            f"Layout changed in bufferView {i}",
        )
        require(
            y["byteLength"] >= count and (i in (451, 452) or y["byteLength"] == count),
            f"Wrong size for bufferView {i}",
        )
        xo, yo = x.get("byteOffset", 0), y.get("byteOffset", 0)
        require(
            old.data[xo : xo + count] == new.data[yo : yo + count],
            f"Original bufferView {i} data changed",
        )
    for key in ("materials", "images", "textures", "samplers"):
        require(a[key] == b[key][: len(a[key])], f"Original {key} changed")


def check_motion(old, new):
    xml = old.path.with_suffix(".xml")
    staged_xml = new.path.with_suffix(".xml")
    if staged_xml.exists():
        require(xml.read_bytes() == staged_xml.read_bytes(), "XML changed")
    root = ET.parse(xml)
    require([e.get("ModelFile") for e in root.iter("LOD")] == [new.path.name], "Unexpected LOD")
    parts = {p.findtext("Name"): p for p in root.iter("PartInfo")}
    spin = {}
    for k, ids in STILL.items():
        side = {"c": "CENTER", "l": "LEFT", "r": "RIGHT"}[k]
        for state in ("still", "blurred"):
            name = f"{k}_tire_{state}_key"
            part = parts[name]
            require(part.findtext(".//Variable") == f"{side} WHEEL ROTATION ANGLE", name)
            vis = " ".join(part.findtext(".//Code").split())
            result = "if{ 0 } els{ 1 }" if state == "still" else "if{ 1 } els{ 0 }"
            require(vis == f"(A:{side} WHEEL RPM, grads) 100 > {result}", f"Visibility {vis}")
            tracks = list(new.channels(name))
            expected = ids if state == "still" else [PAIRS[i] for i in ids]
            require([c[0] for c in tracks] == expected, f"Unexpected targets for {name}")
            for i, key, times, q in tracks:
                require(key == "rotation" and len(times) == 101, f"Spin keys {i}")
                require(
                    np.max(abs(np.delete(q[:, :3], AXES[i], axis=1))) < 0.0003, f"Spin axis {i}"
                )
                require(np.max(abs(q[:, AXES[i]])) > 0.999, f"Partial spin {i}")
                spin[i] = np.column_stack([times, q])
    for i, j in PAIRS.items():
        require(np.array_equal(spin[i], spin[j]), f"Blur spin offset {i}")
    for frame in (0, 50, 100, 150, 200):
        source, candidate = old.gear_pose(frame), new.gear_pose(frame)
        for i, j in PAIRS.items():
            m = candidate[i]
            require(np.array_equal(m, source[i]), f"Moved pivot {i} at {frame}")
            require(np.allclose(m, candidate[j], atol=1e-6), f"Blur transform {i} at {frame}")
            if frame >= 100:
                require(abs(m[0, AXES[i]]) > 0.999, f"Axle misaligned {i} at {frame}")


def check_wheels(new, staged=False):
    dims = []
    for i, j in PAIRS.items():
        p, b = new.prim(i), new.prim(j)
        for node in (i, j):
            parts = new.primitives(node)
            require(len(parts) == (2 if staged else 1), f"Wrong primitive count {node}")
            cursor = 0
            for part in parts:
                layout = part["extras"]["ASOBO_primitive"]
                require(
                    layout["VertexType"] == "VTX" and layout["VertexVersion"] == 2, f"VTX2 {node}"
                )
                require(
                    part["attributes"] == parts[0]["attributes"]
                    and part["indices"] == parts[0]["indices"],
                    f"Expected shared accessors at {node}",
                )
                require(
                    part.get("mode", 4) == 4 and layout["PrimitiveCount"] > 0,
                    f"Invalid primitive {node}",
                )
                require(layout.get("StartIndex", 0) == cursor, f"Index range gap at {node}")
                cursor += layout["PrimitiveCount"] * 3
                require(0 <= part["material"] < len(new.g["materials"]), f"Missing material {node}")
            require(len(set(q["material"] for q in parts)) == len(parts), f"Materials at {node}")
            require(cursor == len(new.array(parts[0]["indices"])), f"Index count at {node}")
        for pair, blur in zip(new.primitives(i), new.primitives(j)):
            require(
                pair["material"] == blur["material"] and pair["extras"] == blur["extras"],
                f"Still/blur primitive mismatch {i}",
            )
        attr = {k: new.array(v) for k, v in p["attributes"].items()}
        for k, v in attr.items():
            require(
                np.array_equal(v, new.array(b["attributes"][k])), f"Still/blur mismatch {i} {k}"
            )
        tri = new.array(p["indices"]).reshape(-1, 3)
        require(np.array_equal(tri, new.array(b["indices"]).reshape(-1, 3)), f"Blur indices {i}")
        xyz = attr["POSITION"]
        require(np.isfinite(xyz).all() and tri.max() < len(xyz), f"Position or index error {i}")
        for k in ("TEXCOORD_0", "TEXCOORD_1", "COLOR_0"):
            require(np.isfinite(attr[k].view("<f2")).all(), f"Invalid half-float {i}/{k}")
        if staged:
            require(
                len(xyz) < 65536 and len(np.unique(tri)) == len(xyz),
                f"Unreferenced or excess vertices {i}",
            )
            bounds = new.g["accessors"][p["attributes"]["POSITION"]]
            require(
                np.allclose(bounds["min"], xyz.min(axis=0), atol=1e-6)
                and np.allclose(bounds["max"], xyz.max(axis=0), atol=1e-6),
                f"Incorrect mesh bounds {i}",
            )
        if staged:
            first = p["extras"]["ASOBO_primitive"]["PrimitiveCount"]
            rubber = np.zeros(len(xyz), dtype=bool)
            rubber[tri[:first]] = True
            require(
                not rubber[tri[first:]].any() and rubber.any(), f"Mixed rubber/hub vertices {i}"
            )
        require(all(len(a) == len(xyz) for a in attr.values()), f"Attribute size {i}")
        if i == 54:
            wheels = [(-0.36055, -1), (0.36055, 1)]
            rim = 0.205
        else:
            sign = 1 if i < 509 else -1
            dual = i in (482, 495, 511, 524)
            wheels = [(0.00036 * sign, -sign if dual else sign)]
            if dual:
                wheels.append((0.882743 * sign, sign))
            rim = 0.26
        # Compiled Asobo VTX2 uses the opposite winding from standard glTF.
        normals = attr["NORMAL"][:, :3].astype(float) / 127
        require(np.max(abs(np.linalg.norm(normals, axis=1) - 1)) < 0.025, f"Invalid normals {i}")
        a, b, c = xyz[tri].transpose(1, 0, 2)
        alignment = np.sum(np.cross(b - a, c - a) * normals[tri].mean(axis=1), axis=1)
        require(
            np.all(alignment < 0),
            f"{(alignment >= 0).sum()} inverted or degenerate triangles at {i}",
        )
        x = xyz[:, AXES[i]]
        yz = np.delete(xyz, AXES[i], axis=1)
        r = np.linalg.norm(yz, axis=1)
        wheel = np.argmin(abs(x[:, None] - np.array([c for c, _ in wheels])), axis=1)
        links = tri[(wheel[tri] != wheel[tri[:, :1]]).any(axis=1)]
        if i == 54:
            # A shared axle, or two axle stubs entering the non-rotating strut.
            if len(links):
                require(r[links].max() <= 0.095, "Nose through-axle too large for strut")
            else:
                for sign in (-1, 1):
                    require(
                        np.any((r <= 0.095) & (x * sign > 0) & (x * sign <= 0.131)),
                        "Nose axle stub misses strut",
                    )
        else:
            require(len(links) == 0, f"Triangle joins main tires {i}")
        for n, (center, outside) in enumerate(wheels):
            here = wheel == n
            tire = here & (rubber if staged else (r > rim))
            hub = here & ~tire
            require(
                tire.any()
                and hub.any()
                and r[hub].max() < rim + 0.03
                and r[tire].min() > rim - 0.04,
                f"Rubber or hub assignment at {i}/{n}",
            )
            # The exterior hub has more face details than the inboard brake side.
            front = np.count_nonzero(hub & ((x - center) * outside > 0))
            back = np.count_nonzero(hub) - front
            require(front > back > 0, f"Check hub detail direction at {i}/{n}: {front} vs {back}")
            radius = r[tire].max()
            crown = tire & (r >= radius - 0.0002)
            radial = np.sum(np.delete(normals[crown], AXES[i], axis=1) * yz[crown], axis=1)
            require(radial.mean() > 0.7 * radius, f"Inward crown normals at {i}/{n}")
            lo, hi = x[tire].min(), x[tire].max()
            require(abs((lo + hi) / 2 - center) < 0.001, f"Wheel {i}/{n} shifted off center")
            require(
                ((x[here] - center) * outside).max() <= (hi - lo) / 2 + 0.002,
                f"Hub outside tire {i}/{n}",
            )
            # Check for off-axis roll by measuring the support in eight directions.
            theta = np.arange(8) * np.pi / 4
            extent = (yz[tire] @ np.stack((np.cos(theta), np.sin(theta)))).max(axis=0)
            require(np.max(abs(extent - radius)) < 0.002, f"Out of round {i}/{n}")
            dims.append([lo, hi, radius])
    require(len(dims) == 14, "Wheel count")
    return np.asarray(dims)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--baseline", action="store_true", help="Inspect the source alone")
    parser.add_argument("--source", type=Path, default=SOURCE, help="Original package folder")
    parser.add_argument("--stage", type=Path, default=STAGE)
    args = parser.parse_args()
    for model in MODELS:
        path = AIRFRAME / model
        old = Model(args.source / path)
        new = old if args.baseline else Model(args.stage / path)
        check_original(old, new)
        check_motion(old, new)
        src = check_wheels(old)
        dest = src if args.baseline else check_wheels(new, staged=True)
        delta = 1000 * np.abs(dest - src).max(axis=0)
        require(delta.max() < 2, f"{model} >2 mm envelope change: {delta}")
        if not args.baseline:
            for i in AXES:
                require(
                    not np.array_equal(
                        old.array(old.prim(i)["attributes"]["POSITION"]),
                        new.array(new.prim(i)["attributes"]["POSITION"]),
                    ),
                    f"Wheel mesh {i} not replaced",
                )
        print(
            f"{'BASELINE' if args.baseline else 'PASS'} {model}: 14 wheels, 9 still/blur pairs, "
            f"5 gear poses, 101 spin keys, XML, all original buffer data. "
            f"Max axial/radial change {max(delta[:2]):.3f}/{delta[2]:.3f} mm"
        )


if __name__ == "__main__":
    main()
