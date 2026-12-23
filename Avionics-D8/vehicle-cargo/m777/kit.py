"""Build a static M777A2 preset using the existing C-17 native mesh and hardware adapters."""

import argparse
import hashlib
import os
import shutil
import struct
import subprocess
from concurrent.futures import ThreadPoolExecutor
from functools import cache
from pathlib import Path

import lashing  # Resolves the sibling restraint and vehicle modules.
import mesh_contact
import native_mesh as native
import numpy as np
import package_model as package
import prop
import textures as dds
import timber
from PIL import Image
from scipy.spatial.distance import cdist

HERE = Path(__file__).resolve().parent
PREFIX = "RR17_M777"
STEMS = [PREFIX + "_OD", PREFIX + "_TIRE"]
# Keep module imports available for offline tests. prop.source requires a configured input.
INPUT = Path(os.environ.get("C17_CARGO_INPUT", HERE / "fixtures")).resolve()
TEX = INPUT / "dds"
PREV = INPUT / "tex"


def sha(file):
    return hashlib.sha256(file.read_bytes()).hexdigest()


def textures():
    """Extract the two embedded texture sets and encode them with the Abrams DDS tools."""
    g, _ = prop.source()
    if shutil.which("texconv") is None:
        raise RuntimeError("DirectXTex texconv is required in PATH.")
    TEX.mkdir(exist_ok=True)
    PREV.mkdir(exist_ok=True)
    tasks = []
    for mi, stem in enumerate(STEMS):
        m = g["materials"][mi]
        p = m["pbrMetallicRoughness"]
        for key, t in (
            ("ALBD", p["baseColorTexture"]),
            ("NORM", m["normalTexture"]),
            ("COMP", p["metallicRoughnessTexture"]),
        ):
            src = g["images"][g["textures"][t["index"]]["source"]]
            png = PREV / f"{stem}_{key}.png"
            png.write_bytes(prop.buf(src["bufferView"]))
            with Image.open(png) as im:
                if key == "ALBD":
                    assert im.getextrema()[-1] == (255, 255)
                tasks.append((TEX, (png, key, im.size, False)))
    with ThreadPoolExecutor(3) as ex:
        for pic, meta in ex.map(dds.encode, tasks):
            print(pic.name, pic.stat().st_size)


def supports(low):
    return list(
        timber.parts(
            low,
            support_z=-3.23,
            underside=0.9221,
            wheel_x=0.845,
            wheel_y=0.046,
            wheel_width=0.202,
            tube_x=-0.002,
            stand_width=0.79,
            stand_depth=0.58,
        )
    )


@cache
def body(low=False):
    """Deduplicate vertices across matching UVs and simplify only the distant mesh."""
    raw = prop.transport()
    parts = []
    for p, h, u, f, m in (raw[i] for i in sorted(raw)):
        packed = np.column_stack([p, h, u])
        _, idx, inv = np.unique(packed, return_index=True, axis=0, return_inverse=True)
        parts.append((p[idx], h[idx], u[idx], inv[f].reshape(-1, 3), m))
    if not low:
        return parts

    # distant.cjs reads one little-endian record per mesh and returns triangle indices.
    binary = bytearray()
    for i, (p, h, u, f, _) in enumerate(parts):
        # Retain the wheel pads, barrel cradle and four chain contact points.
        distances = cdist(p, lashing.ANCHORS).min(1)
        lock = (distances < 0.15) | (p[:, 1] < 0.068)
        if i == 4:
            lock |= (abs(p[:, 2] + 3.23) < 0.52) | (p[:, 2] < -4.96)
        if i in (5, 6):
            lock[f[distances[f].min(1) < 0.13].ravel()] = True
        binary.extend(struct.pack("<III", len(p), len(f), i))
        for item, fmt in [(p, "<f4"), (np.c_[h, u], "<f4"), (f, "<u4"), (lock, "<u4")]:
            binary.extend(item.astype(fmt).tobytes())

    result = subprocess.run(
        ["node", HERE / "distant.cjs"], input=binary, stdout=subprocess.PIPE, check=True
    ).stdout
    offset = 0
    slim = []
    for p, h, u, f, m in parts:
        n = struct.unpack_from("<I", result, offset)[0]
        f = np.frombuffer(result, offset=offset + 4, count=3 * n, dtype="<u4").reshape(n, 3)
        offset += 4 + n * 12
        idx, links = np.unique(f, return_inverse=True)
        slim.append((p[idx], h[idx], u[idx], links.reshape(-1, 3), m))
    assert offset == len(result)
    return mesh_contact.repair(parts, slim)


class Interior(native.Interior):
    """Share the existing restraint materials and add the two textured draws."""

    def __init__(self, path, low):
        super().__init__(path, low)
        for key, (rgb, metal, rough) in timber.COLORS.items():
            color = ((np.array(rgb) / 255 + 0.055) / 1.055) ** 2.4
            mat = {
                "name": "RR17_TD_" + key,
                "doubleSided": True,
                "pbrMetallicRoughness": {
                    "baseColorFactor": color.tolist() + [1.0],
                    "metallicFactor": metal,
                    "roughnessFactor": rough,
                },
            }
            self.swatches[key] = self.put("materials", mat)

    def put(self, tag, item):
        if tag == "materials":
            for i, mat in enumerate(self.g["materials"]):
                if mat.get("name") == item["name"]:
                    assert item == mat
                    return i
        return super().put(tag, item)

    def texture(self, stem, label):
        key = stem + "_" + label
        source = self.put(
            "images",
            {"uri": key + ".PNG.DDS", "name": key, "extras": "ASOBO_image_converted_meta"},
        )
        return {
            "index": self.put("textures", {"extensions": {"MSFT_texture_dds": {"source": source}}})
        }

    def addtextured(self, low):
        name = PREFIX + "_Art"
        draws = []
        verts = []
        indices = []
        attr = {
            k: self.put(
                "accessors",
                {
                    "bufferView": self.vi,
                    "componentType": t,
                    "type": s,
                    "name": name + "_vertices#0_" + k,
                },
            )
            for k, (_, t, s) in native.FIELDS.items()
        }
        idx = self.put(
            "accessors",
            {
                "bufferView": self.ii,
                "componentType": 5123,
                "type": "SCALAR",
                "name": name + "_indices#0",
            },
        )
        nv = ni = 0
        for group, stem in enumerate(STEMS):
            col, normal, comp = (self.texture(stem, key) for key in ("ALBD", "NORM", "COMP"))
            material = self.put(
                "materials",
                {
                    "name": stem,
                    "doubleSided": True,
                    "pbrMetallicRoughness": {
                        "baseColorTexture": col,
                        "metallicRoughnessTexture": comp,
                    },
                    "occlusionTexture": comp,
                    "normalTexture": normal,
                },
            )
            rec = []
            tri = []
            base = 0
            for p, n, u, f, k in body(low):
                if k != group:
                    continue
                rec.append(package.vert(p, n.copy(), u, f))
                tri.append(f + base)
                base += len(p)
            v = np.concatenate(rec)
            f = np.vstack(tri)[:, [0, 2, 1]]
            assert f.max() < len(v) and np.isfinite(v["p"]).all()
            assert len(v) + nv < 65535
            e = {
                "PrimitiveCount": len(f),
                "VertexCount": len(v),
                "VertexVersion": 2,
                "VertexType": "VTX",
                "UVLength": 1.0,
                "UV2Length": 1.0,
            }
            if nv:
                e.update(BaseVertexIndex=nv, StartIndex=ni)
            draws.append(
                {
                    "attributes": attr,
                    "indices": idx,
                    "material": material,
                    "mode": 4,
                    "extras": {"ASOBO_primitive": e},
                }
            )
            nv += len(v)
            ni += f.size
            verts.append(v)
            indices.append(f)
        acc = self.g["accessors"]
        v = np.concatenate(verts)
        fi = np.vstack(indices).astype("<u2").tobytes()
        for ai in attr.values():
            acc[ai]["count"] = nv
        acc[idx]["count"] = ni
        acc[attr["POSITION"]].update(min=v["p"].min(0).tolist(), max=v["p"].max(0).tolist())
        self.patch[self.vi].append(
            (None, 0, v.tobytes(), {j: native.FIELDS[k][0] for k, j in attr.items()})
        )
        self.patch[self.ii].append((None, 0, fi + bytes(-len(fi) % 4), {idx: 0}))
        self.stats[name] = (0, ni // 3, nv)
        return self.put("meshes", {"name": name, "primitives": draws})


def extend(plane):
    """Instance the body and stand six times. Only the chain paths differ per unit."""
    low = plane.lod
    art = plane.addtextured(low)
    wood = plane.mesh(PREFIX + "_Wood", supports(low), new=True)
    sockets = lashing.assign(prop.POSES)
    names = []
    for i, (origin, yaw) in enumerate(prop.POSES):
        assert yaw == 0
        name = PREFIX + "_Unit" + str(i + 1)
        lines = lashing.parts(low, origin, lashing.ANCHORS, yaw, sockets=sockets[i])
        lock = plane.mesh(name + "_TieDown", lines, new=True)
        for suffix, idx in (("Body", art), ("Stand", wood), ("Chains", lock)):
            key = name + "_" + suffix
            plane.node(key, mesh=idx, translation=list(origin))
            names.append(key)
    return names


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--textures",
        action="store_true",
        required=True,
        help="Extract embedded textures into tex and encode DDS files in dds under C17_CARGO_INPUT.",
    )
    parser.parse_args()
    textures()
