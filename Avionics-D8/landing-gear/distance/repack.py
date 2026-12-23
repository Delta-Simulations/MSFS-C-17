"""Lossless VTX2 repacking. No attribute quantization or change of triangle winding."""

import copy
import json
import struct
import subprocess
from collections import Counter
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parent


def read(p):
    return json.loads(p.read_bytes())


def save(p, data):
    if isinstance(data, dict):
        data = json.dumps(data, separators=(",", ":"), ensure_ascii=False, allow_nan=False).encode()
    if p.resolve() != p.absolute():
        raise ValueError(f"Redirected output at {p}")
    p.parent.mkdir(exist_ok=True, parents=True)
    with p.open("xb") as f:
        f.write(data)


def streams(g, b, m):
    p = m["primitives"][0]

    def get(ix, dt):
        a = g["accessors"][ix]
        v = g["bufferViews"][a["bufferView"]]
        return np.frombuffer(b, dt, a["count"], v.get("byteOffset", 0) + a.get("byteOffset", 0))

    v = get(p["attributes"]["POSITION"], "V36")
    f = get(p["indices"], "<u2")
    for q in m["primitives"]:
        assert p["attributes"] == q["attributes"] and p["indices"] == q["indices"]
        e = q["extras"]["ASOBO_primitive"]
        a = e.get("StartIndex", 0)
        idx = f[a : a + 3 * e["PrimitiveCount"]].reshape(-1, 3).astype(np.int32)
        assert idx.max() < e.get("VertexCount", len(v))
        yield v, idx + e.get("BaseVertexIndex", 0)


def cache_misses(f):
    # Fixed 16-entry FIFO simulation as a diagnostic, not a hardware metric.
    stamp = [-17] * (int(f.max()) + 1)
    misses = 0
    for i in f.ravel().tolist():
        if misses - stamp[i] >= 16:
            stamp[i] = misses
            misses += 1
    return misses


def prepare(g, b, selected):
    chunks = []
    tasks = []
    for i in selected:
        m = g["meshes"][i]
        for p, (v, f) in zip(m["primitives"], streams(g, b, m), strict=True):
            # Compare all packed bytes, including tangent, seams and color.
            u, inv = np.unique(v[f.ravel()], return_inverse=True)
            ix = inv.reshape(-1, 3).astype("<u4")
            alpha = g["materials"][p["material"]].get("alphaMode", "OPAQUE")
            reorder = alpha == "OPAQUE" and len(f) > 10 and p["material"] != 2 and i not in (59, 74)
            if reorder:
                chunks.extend((struct.pack("<I", ix.size), ix.tobytes()))
            tasks.append((i, ix, u, reorder, cache_misses(f)))
    data = subprocess.run(
        ["node", str(ROOT / "cache.cjs")], input=b"".join(chunks), stdout=subprocess.PIPE, check=True
    ).stdout
    ptr = 0
    optimized = {}
    stats = Counter()
    for i, ix, u, reorder, old in tasks:
        new = ix
        if reorder:
            cache = np.frombuffer(data, "<u4", ix.size, ptr).reshape(-1, 3)
            ptr += ix.nbytes
            if cache_misses(cache) < cache_misses(ix):
                new = cache
        stats.update(before=old, after=cache_misses(new), triangles=len(new))
        # First-use vertex order preserves the complete packed vertex data.
        _, first = np.unique(new, return_index=True)
        order = new.ravel()[np.sort(first)]
        assert len(order) == len(u)
        lookup = np.empty(len(order), np.int32)
        lookup[order] = np.arange(len(order))
        optimized.setdefault(i, []).append((u[order], lookup[new]))
    assert ptr == len(data)
    return optimized, stats


def verify(a, b, g, c, ids):
    for k in ("nodes", "animations", "materials", "images", "textures", "scenes", "asset", "skins"):
        assert g.get(k) == a.get(k), k
    for i in ids:
        old = a["meshes"][i]
        new = g["meshes"][i]
        for p, q, (v, f), (w, h) in zip(
            old["primitives"], new["primitives"], streams(a, b, old), streams(g, c, new), strict=True
        ):
            assert p["material"] == q["material"] and len(f) == len(h)
            x = v[f].view("V108").ravel()
            y = w[h].view("V108").ravel()
            if g["materials"][p["material"]].get("alphaMode", "OPAQUE") == "OPAQUE":
                x.sort()
                y.sort()
            assert np.array_equal(x, y), (i, p["material"])
    changed_views = {
        g["accessors"][x]["bufferView"]
        for j in ids
        for p in [g["meshes"][j]["primitives"][0]]
        for x in [p["indices"], p["attributes"]["POSITION"]]
    }
    for i, view in enumerate(g["bufferViews"]):
        av = a["bufferViews"][i]
        if i in changed_views:
            continue
        assert view["byteLength"] == av["byteLength"]
        aa = av.get("byteOffset", 0)
        cc = view.get("byteOffset", 0)
        assert b[aa : aa + av["byteLength"]] == c[cc : cc + view["byteLength"]], i


def optimize(path, dest, h60=False):
    a = read(path)
    g = copy.deepcopy(a)
    (buf,) = g["buffers"]
    expected = "RR17Cockpit.bin" if h60 else path.with_suffix(".bin").name
    if buf["uri"] != expected:
        raise ValueError(f"Expected {expected} in {path}")
    b = (path.parent / expected).read_bytes()
    assert len(b) == buf["byteLength"] and len(b) % 4 == 0
    target = {}
    for i, m in enumerate(a["meshes"]):
        p = m["primitives"][0]
        va = g["accessors"][p["attributes"]["POSITION"]]
        ia = g["accessors"][p["indices"]]
        vi = va["bufferView"]
        if not (m["name"].startswith("RR17_H60_") if h60 else vi in (538, 540, 542)):
            continue
        assert ia["bufferView"] == vi + 1 and g["bufferViews"][vi]["byteStride"] == 36
        target[i] = vi
    assert len(target) == (13 if h60 else 133), len(target)
    opt, stats = prepare(a, b, target)
    data = bytearray()
    start = 0
    for vi in sorted(set(target.values())):
        gv, gi = g["bufferViews"][vi : vi + 2]
        av, ai = a["bufferViews"][vi : vi + 2]
        i0 = av["byteOffset"]
        i1 = ai["byteOffset"]
        i2 = i1 + ai["byteLength"]
        assert i0 + av["byteLength"] == i1 and start <= i0
        data.extend(b[start:i0])
        keys = [k for k, v in target.items() if v == vi]

        def offset(k, ix):
            p = a["meshes"][k]["primitives"][0]
            return a["accessors"][p["indices"] if ix else p["attributes"]["POSITION"]].get(
                "byteOffset", 0
            )

        # Existing cockpit geometry precedes the H60 additions in shared streams.
        n = min(offset(i, False) for i in keys) if h60 else 0
        q = min(offset(i, True) for i in keys) if h60 else 0
        verts = bytearray(b[i0 : i0 + n])
        indices = bytearray(b[i1 : i1 + q])
        offsets = {}
        for i in keys:
            rows = opt[i]
            ps = g["meshes"][i]["primitives"]
            vbytes = bytearray()
            ibytes = bytearray()
            for (v, f), p in zip(rows, ps, strict=True):
                e = p["extras"]["ASOBO_primitive"]
                base = len(vbytes) // 36
                assert e.get("StartIndex", 0) == len(ibytes) // 2
                if h60:
                    e["VertexCount"] = len(v)
                    if base:
                        e["BaseVertexIndex"] = base
                else:
                    f = f + base
                assert f.min() >= 0 and f.max() < 65535
                vbytes.extend(v.tobytes())
                ibytes.extend(f.astype("<u2").tobytes())
            # Still and rolling wheels share the same vertex/index payload.
            key = (offset(i, False), offset(i, True))
            if key not in offsets:
                offsets[key] = (len(verts), len(indices))
                verts.extend(vbytes)
                indices.extend(ibytes)
                indices.extend(bytes(-len(indices) % 4))
            vo, io = offsets[key]
            assert verts[vo : vo + len(vbytes)] == vbytes and indices[io : io + len(ibytes)] == ibytes
            vc = len(vbytes) // 36
            assert 0 < vc <= 65535
            for ix in ps[0]["attributes"].values():
                ac = g["accessors"][ix]
                ac.update(byteOffset=vo + a["accessors"][ix].get("byteOffset", 0) - key[0], count=vc)
                if ac["type"] == "VEC3":
                    pos = np.frombuffer(vbytes, "<f4").reshape(-1, 9)[:, :3]
                    ac.update(min=pos.min(0).tolist(), max=pos.max(0).tolist())
            g["accessors"][ps[0]["indices"]]["byteOffset"] = io
        gv.update(byteOffset=len(data), byteLength=len(verts))
        data.extend(verts)
        gi.update(byteOffset=len(data), byteLength=len(indices))
        data.extend(indices)
        assert len(data) % 4 == 0
        assert data[gv["byteOffset"] : gv["byteOffset"] + n] == b[i0 : i0 + n]
        assert data[gi["byteOffset"] : gi["byteOffset"] + q] == b[i1 : i1 + q]
        stats.update(oldverts=(av["byteLength"] - n) // 36, newverts=(len(verts) - n) // 36)
        start = i2
    delta = len(data) - start
    for ix, av in enumerate(a["bufferViews"]):
        if av.get("byteOffset", 0) >= start:
            g["bufferViews"][ix]["byteOffset"] = av["byteOffset"] + delta
    data.extend(b[start:])
    g["buffers"][0]["byteLength"] = len(data)
    assert len(data) <= len(b)
    save(dest.parent / g["buffers"][0]["uri"], data)
    save(dest, g)
    staged = read(dest)
    binary = (dest.parent / expected).read_bytes()
    assert all(m == a["meshes"][i] for i, m in enumerate(staged["meshes"]) if i not in target)
    verify(a, b, staged, binary, target)
    print("PASS packed triangle equality", path.name, dict(stats), "bytes saved", -delta, flush=True)
    return stats
