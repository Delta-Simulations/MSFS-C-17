"""Keep native Asobo stream layouts, offsets and original node bindings intact."""

from collections import defaultdict
from pathlib import Path
import numpy as np
import assembly  # noqa: F401 - resolves the existing cargo tool paths
import pack
from package_model import FIELDS, VTX

COLORS = {
    "gold": ((161, 132, 76), 0.67, 0.43),
    "brass": ((129, 106, 62), 0.61, 0.49),
    "steel": ((126, 126, 123), 0.69, 0.48),
    "bright": ((156, 154, 147), 0.68, 0.39),
    "dark": ((67, 69, 67), 0.46, 0.55),
    "rubber": ((28, 30, 29), 0.025, 0.80),
    "tow": ((142, 120, 92), 0.25, 0.64),
    "paint": ((169, 172, 171), 0.08, 0.63),
}


def swatch(key):
    rgb, metal, rough = COLORS[key]
    c = (np.array(rgb) / 255 + 0.055) / 1.055
    return dict(
        name="RR17_TD_" + key,
        doubleSided=True,
        pbrMetallicRoughness=dict(
            baseColorFactor=(c**2.4).tolist() + [1.0], metallicFactor=metal, roughnessFactor=rough
        ),
    )


def records(material, parts):
    p = np.concatenate([v for v, _ in parts])
    offset = np.cumsum([0] + [len(v) for v, _ in parts[:-1]])
    faces = np.vstack([f + j for j, (_, f) in zip(offset, parts, strict=True)])
    a, b, c = p[faces].transpose(1, 0, 2)
    n = np.cross(b - a, c - a)
    lengths = np.linalg.norm(n, axis=1, keepdims=True)
    assert np.isfinite(p).all() and lengths.min() > 1.0e-12 and abs(p).max() < 25, material
    n /= lengths
    # Interpolate curved link surfaces. Retain hard facets on the cut plates.
    mean = np.zeros_like(p)
    np.add.at(mean, faces.ravel(), n.repeat(3, axis=0))
    mean /= np.maximum(np.linalg.norm(mean, axis=1, keepdims=True), 1e-9)
    corners = mean[faces.ravel()]
    flat = n.repeat(3, axis=0)
    normal = np.where(((flat * corners).sum(1) > 0.68)[:, None], corners, flat)
    tan = np.cross(normal, np.eye(3)[abs(normal).argmin(1)])
    tan /= np.linalg.norm(tan, axis=1, keepdims=True)
    pts = p[faces.ravel()]
    v = np.ones(len(pts), VTX)
    v["p"] = pts
    v["uv"] = v["u1"] = 0
    v["n"][:, :3] = np.rint(127 * normal)
    v["t"][:, :3] = np.rint(127 * tan)
    v["n"][:, 3] = v["t"][:, 3] = 127
    if material in ("gold", "steel", "brass", "bright"):
        # Subtle stable colour variation on each metal casting, no textures.
        patina = np.sin(pts @ [42.73, 114.59, 55.73]) * np.sin(pts @ [71.61, 47.81, 86.56])
        v["color"][:, :3] = 0.92 + 0.075 * patina[:, None]
    # Keep vertices in first-use order for the transform cache.
    unique, first, idx = np.unique(v, return_index=True, return_inverse=True)
    order = np.argsort(first)
    inv = np.empty(len(unique), np.int32)
    inv[order] = np.arange(len(order))
    return unique[order], inv[idx].reshape(-1, 3)[:, [0, 2, 1]]


class Interior(pack.Native):
    def __init__(self, path, low):
        self.path = Path(path)
        self.lod = low
        self.g = g = pack.read(path)
        (buf,) = g["buffers"]
        assert buf["uri"] == ("C17int_LOD01.bin" if low else "RR17Cockpit.bin")
        self.b = bytearray((path.parent / buf["uri"]).read_bytes())
        assert len(self.b) == buf["byteLength"] and len(self.b) % 4 == 0
        (self.vi,) = [
            i for i, v in enumerate(g["bufferViews"]) if v.get("name") == "BufferViewVertexND"
        ]
        (self.ii,) = [
            i for i, v in enumerate(g["bufferViews"]) if v.get("name") == "BufferViewIndexU16"
        ]
        self.index = {x["name"]: i for i, x in enumerate(g["nodes"])}
        self.names = {x["name"]: i for i, x in enumerate(g["meshes"])}
        self.cache = {}
        self.patch = {self.vi: [], self.ii: []}
        self.touched = set()
        self.swatches = {k: self.put("materials", swatch(k)) for k in COLORS}
        for i, key in enumerate(["wood", "grain"][: 1 if low else 2]):
            self.swatches[key] = g["meshes"][self.names["RR17_M1A1_Straps_Geo"]]["primitives"][i][
                "material"
            ]
        self.before = self.after = 0
        self.stats = {}

    def mesh(self, name, rows, new=False):
        g = self.g
        if new:
            assert name not in self.names
            attr = {
                key: self.put(
                    "accessors",
                    dict(
                        bufferView=self.vi,
                        componentType=ct,
                        type=kind,
                        name=name + "_vertices#0_" + key,
                    ),
                )
                for key, (_, ct, kind) in FIELDS.items()
            }
            idx = self.put(
                "accessors",
                dict(bufferView=self.ii, componentType=5123, type="SCALAR", name=name + "_indices#0"),
            )
            mid = self.put("meshes", dict(name=name, primitives=[]))
            self.names[name] = mid
        else:
            mid = self.names[name]
            old = g["meshes"][mid]["primitives"]
            attr, idx = old[0]["attributes"], old[0]["indices"]
            assert all(p["attributes"] == attr and p["indices"] == idx for p in old)
        assert mid not in self.touched
        self.touched.add(mid)
        vertices = []
        tris = []
        primitives = []
        by = defaultdict(list)
        for key, p, f in rows:
            by[key].append((p, np.asarray(f, dtype=np.int32)))
        nv = ni = 0
        for mat, parts in by.items():
            v, t = records(mat, parts)
            e = dict(
                PrimitiveCount=len(t),
                VertexCount=len(v),
                VertexVersion=2,
                VertexType="VTX",
                UVLength=1.0,
                UV2Length=1.0,
            )
            if nv:
                e.update(BaseVertexIndex=nv, StartIndex=ni)
            primitives.append(
                dict(
                    attributes=attr,
                    indices=idx,
                    material=self.swatches[mat],
                    mode=4,
                    extras=dict(ASOBO_primitive=e),
                )
            )
            nv += len(v)
            ni += t.size
            vertices.append(v)
            tris.append(t)
        assert 0 < nv <= 65535 and 0 < ni and len(primitives) <= 9, (name, nv, ni)
        verts = np.concatenate(vertices)
        indices = np.vstack(tris).astype("<u2").tobytes()
        acc = g["accessors"]
        pos = acc[attr["POSITION"]]
        data = verts["p"]
        start, end = pos.get("byteOffset"), acc[idx].get("byteOffset")
        npos, nidx = pos.get("count", 0), acc[idx].get("count", 0)
        self.stats[name] = (nidx // 3, ni // 3, nv)
        self.before += nidx // 3
        self.after += ni // 3
        if not new:
            assert pos["bufferView"] == self.vi and acc[idx]["bufferView"] == self.ii
            assert start % 36 == end % 4 == 0
            for key, j in attr.items():
                assert acc[j]["byteOffset"] == start + FIELDS[key][0] and acc[j]["count"] == npos
        self.patch[self.vi].append(
            (start, npos * 36, verts.tobytes(), {j: FIELDS[k][0] for k, j in attr.items()})
        )
        self.patch[self.ii].append((end, nidx * 2, indices + bytes(-len(indices) % 4), {idx: 0}))
        assert nidx % 2 == 0
        for i in attr.values():
            acc[i]["count"] = nv
        pos.update(min=data.min(0).tolist(), max=data.max(0).tolist())
        acc[idx]["count"] = ni
        g["meshes"][mid]["primitives"] = primitives
        return mid

    def finish(self):
        # Rewrite the two existing shared streams. Old meshes leave no orphan records.
        g = self.g
        views = g["bufferViews"]
        out = bytearray()
        cursor = 0
        for vi in (self.vi, self.ii):
            bv = views[vi]
            base = bv["byteOffset"]
            size = bv["byteLength"]
            assert base >= cursor and size % 4 == 0
            out.extend(self.b[cursor:base])
            bv["byteOffset"] = len(out)
            stream = bytearray()
            offset = 0
            patched = set()
            shifts = []
            for start, count, data, attrs in sorted(
                self.patch[vi], key=lambda r: size if r[0] is None else r[0]
            ):
                if start is None:
                    start = size
                assert offset <= start <= size and start + count <= size
                stream.extend(self.b[base + offset : base + start])
                offset = start + count
                for j, delta in attrs.items():
                    assert j not in patched
                    patched.add(j)
                    g["accessors"][j]["byteOffset"] = len(stream) + delta
                stream.extend(data)
                shifts.append((start, offset, len(stream) - offset))
            stream.extend(self.b[base + offset : base + size])
            for j, a in enumerate(g["accessors"]):
                if j in patched or a["bufferView"] != vi:
                    continue
                loc = a.get("byteOffset", 0)
                for start, stop, delta in reversed(shifts):
                    if loc >= stop:
                        a["byteOffset"] = loc + delta
                        break
                    assert loc < start, "Shared accessors cannot be replaced"
            bv["byteLength"] = len(stream)
            out.extend(stream)
            cursor = base + size
        shift = len(out) - cursor
        for i, bv in enumerate(views):
            if i not in self.patch and bv.get("byteOffset", 0) >= cursor:
                bv["byteOffset"] += shift
        out.extend(self.b[cursor:])
        g["buffers"][0]["byteLength"] = len(out)
        assert len(out) % 4 == 0
        return out
