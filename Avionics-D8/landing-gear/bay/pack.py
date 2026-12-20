"""Assemble self-contained bay PBR geometry on the aircraft's existing transforms."""

import copy
import hashlib
import json
import shutil

import doors
import numpy as np
from hardware import Hardware
from model import AIR, MODELS, ROOT, SOURCE, STAGE, VTX, Model, transform, unit


def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest().upper() if path.is_file() else None


OFF = {
    "POSITION": 0,
    "TANGENT": 12,
    "NORMAL": 16,
    "TEXCOORD_0": 20,
    "TEXCOORD_1": 24,
    "COLOR_0": 28,
}


def records(faces, metres=1.0):
    # Preserve winding, compute flat facets and a stable UV tangent for each part.
    pos = []
    idx = []
    slots = []
    count = 0
    for part, cell in faces:
        idx.append([count, count + 1, count + 2])
        if len(part) == 4:
            idx.append([count, count + 2, count + 3])
        pos.extend(part)
        count += len(part)
        slots.extend([cell] * len(part))
    p = np.asarray(pos)
    f = np.asarray(idx)
    slots = np.asarray(slots)
    a, b, c = p[f].transpose(1, 0, 2)
    fn = np.cross(b - a, c - a)
    assert np.linalg.norm(fn, axis=1).min() > 1e-10
    n = np.zeros_like(p)
    np.add.at(n, f.ravel(), np.repeat(unit(fn), 3, axis=0))
    n = unit(n)
    first = np.cumsum([0] + [len(p) for p, c in faces[:-1]])
    ix = np.repeat(first, [len(p) for p, c in faces])
    u = unit(p[ix + 1] - p[ix])
    u = unit(u - n * (n * u).sum(1)[:, None])
    v = np.cross(n, u)
    uv = np.column_stack(((u * (p - p[ix])).sum(1), (v * (p - p[ix])).sum(1)))
    lo = np.minimum.reduceat(uv, first, axis=0)
    hi = np.maximum.reduceat(uv, first, axis=0)
    at = np.repeat(np.arange(len(first)), [len(p) for p, c in faces])
    span = np.maximum(hi - lo, 1e-9)
    # Keep enamel grain round on thin channels and long runs of line.
    # Leave two half-float UV steps even across a millimetre-wide edge.
    scale = np.maximum(0.005, span / np.maximum(0.32 / metres, span.max(1, keepdims=True)))
    scale[np.array([c == 11 for p, c in faces])] = 1.0
    uv = (uv - lo[at]) / span[at] - 0.5
    uv[:, 1] *= -1
    uv = 0.5 + uv * scale[at]
    uv = (np.column_stack([slots % 4, slots // 4]) + 0.0625 + 0.875 * uv) / 4
    out = np.ones(len(p), VTX)
    out["p"] = p
    out["uv"] = out["u1"] = uv
    out["n"][:, :3] = np.rint(127 * n)
    out["n"][:, 3] = 127
    out["t"][:, :3] = np.rint(127 * u)
    out["t"][:, 3] = -127
    assert np.min(np.sum(unit(fn) * n[f].mean(1), axis=1)) > 0.38
    return out, f


def panel_uvs(out, local, t, sel, i, W):
    # Each connected door skin has its own continuous projection. Project
    # the bulkheads in airframe space, grouping each side and wall direction.
    xyz = local[t[sel]]
    if i in doors.PANELS:
        axis = unit(np.array([1.0, 0.0, float(i in (41, 355))]))
        chart = np.stack((xyz @ axis, xyz[:, :, 1]), axis=2)
        by_face = {j: k for k, (faces, _) in enumerate(doors.PANELS[i]) for j in faces}
        keys = np.array([by_face[j] for j in sel])
        slot = 1
    else:
        air = transform(xyz, W)
        a, b, c = air.transpose(1, 0, 2)
        axis = np.argmax(abs(np.cross(b - a, c - a)), axis=1)
        chart = np.stack([np.delete(p, k, axis=1) for k, p in zip(axis, air)])
        keys = axis + 3 * (air[:, :, 0].mean(1) > 0)
        slot = 0
    for key in np.unique(keys):
        take = keys == key
        q = chart[take]
        lo = q.min((0, 1))
        hi = q.max((0, 1))
        chart[take] = 0.5 + (q - (lo + hi) / 2) / max(hi - lo) * [1, -1]
    uv = (np.array([slot, 0]) + 0.0625 + chart * 0.875) / 4
    skin = out[: 3 * len(sel)]
    skin["uv"] = skin["u1"] = uv.reshape(-1, 2)
    dirs = np.linalg.solve(uv[:, 1:] - uv[:, :1], xyz[:, 1:] - xyz[:, :1])
    U, V = unit(dirs).transpose(1, 0, 2)
    skin["t"][:, :3] = np.repeat(np.rint(U * 127), 3, axis=0)
    hand = np.sign((np.cross(U, V) * skin["n"][::3, :3]).sum(1))
    assert np.all(hand)
    skin["t"][:, 3] = np.repeat(hand * 127, 3)


def sidewalls(model, i):
    # Original C-17 fuselage has contiguous inner strips; preserve all exterior faces.
    p, n, t, uv, mt = model.geo(i, model.pose(200))
    if i == 73:
        return list(range(314, 320)) + sorted(
            set(j + off for j in list(range(80, 119)) + [121, 129, 130] for off in [0, 157])
        )
    assert i == 91
    a, b, c = p[t].transpose(1, 0, 2)
    norm = unit(np.cross(b - a, c - a))
    aft = (
        (np.abs(p[t][:, :, 2] + 4.642).max(1) < 0.003)
        & (norm[:, 2] > 0.99)
        & (abs(p[t].mean(1)[:, 0]) > 2.2)
    )
    # The deflector build changes the number of triangles ahead of the bay.
    # Find each strip by its first three vertex indices. Preflight checks the
    # positions, order and winding of every selected face before the build.
    selected = set(np.where(aft)[0].tolist())
    for first, length in [((9857, 9859, 9858), 109), ((10988, 10990, 10989), 107)]:
        (start,) = np.flatnonzero((t == first).all(axis=1))
        selected.update(range(start, start + length))
    return sorted(selected)


def revise(model, i):
    v, t, mt = model.unpack(i)
    assert set(mt) == {2}
    W = model.pose(200)(i)
    if i in doors.PANELS:
        sel, parts = doors.build(i, v["p"], t, W)
    else:
        sel, parts = sidewalls(model, i), []
    if i in (34, 38):
        sel = [j for j in sel if j not in range(51, 55)]
    keep = np.ones(len(t), bool)
    keep[sel] = False
    # Never alter local positions or indices of the aircraft skin. New copies
    # of the selected triangles take the atlas finish without tearing the seam.
    local = v["p"].astype(float)
    panel = [(local[tri], 0 if i in (73, 91) else 1) for tri in t[sel]]
    nv, nt = records(panel + parts, np.linalg.norm(W[:3, 0]))
    panel_uvs(nv, local, t, sel, i, W)
    return (
        np.concatenate([v, nv]),
        [(2, t[keep]), (len(model.g["materials"]), nt + len(v))],
        len(parts),
    )


def create(model):
    revised = {i: revise(model, i) for i in [91, 73, *doors.PANELS]}
    new = {}
    for s in [1, -1]:
        for key in ["main", "nose"]:
            h = Hardware()
            if key == "main":
                h.main(s)
            else:
                h.nose(s)
            out, tri = records(h.parts)
            new["RR17_BAY_" + key.upper() + ("_L" if s > 0 else "_R")] = (
                out,
                [(len(model.g["materials"]), tri)],
                None,
            )
    return revised, new


def add_atlas(g):
    def tex(k):
        j = len(g["images"])
        nm = "RR17_BAY_" + k
        g["images"].append(dict(uri=nm + ".PNG.DDS", name=nm, extras="ASOBO_image_converted_meta"))
        g["textures"].append({"extensions": {"MSFT_texture_dds": {"source": j}}})
        return dict(index=len(g["textures"]) - 1)

    a = tex("ALBD")
    c = tex("COMP")
    n = tex("NORM")
    g["materials"].append(
        dict(
            name="RR17_BAY",
            normalTexture=n,
            occlusionTexture=c,
            pbrMetallicRoughness=dict(baseColorTexture=a, metallicRoughnessTexture=c),
            extensions={"ASOBO_material_draw_order": {"drawOrderOffset": 1}},
        )
    )


def pack(model, rev, new, *, detail=False):
    """Write shared VTX2 geometry for the initial shells or the moving gear pass."""
    g = copy.deepcopy(model.g)
    if not detail:
        add_atlas(g)
    prefix = "RR17_Gear02" if detail else "RR17_Bay"
    verts = bytearray()
    indices = bytearray()
    vi = len(g["bufferViews"])

    def write(me, v, ranges, fresh):
        assert len(v) < 65535 and sum(t.size for mat, t in ranges) <= 65535
        pp = me["primitives"]
        base = pp[0]
        assert all(
            p["attributes"] == base["attributes"] and p["indices"] == base["indices"] for p in pp
        )
        index = base["indices"]
        attrs = base["attributes"].copy()
        for key, j in list(attrs.items()) + [("idx", index)]:
            acc = g["accessors"][j]
            if fresh:
                acc = copy.deepcopy(acc)
                acc["name"] = me["name"] + ("_indices#0" if key == "idx" else "_vertices#0_" + key)
                if key == "idx":
                    index = len(g["accessors"])
                else:
                    attrs[key] = len(g["accessors"])
                g["accessors"].append(acc)
            if key == "idx":
                acc.update(
                    bufferView=vi + 1,
                    byteOffset=len(indices),
                    count=sum(t.size for mat, t in ranges),
                )
            else:
                acc.update(bufferView=vi, byteOffset=len(verts) + OFF[key], count=len(v))
                if key == "POSITION":
                    acc.update(min=v["p"].min(0).tolist(), max=v["p"].max(0).tolist())
        verts.extend(v.tobytes())
        me["primitives"] = []
        start = 0
        for mat, t in ranges:
            assert t.min() >= 0 and t.max() < len(v)
            ext = dict(PrimitiveCount=len(t), VertexType="VTX", VertexVersion=2)
            if start:
                ext["StartIndex"] = start
            me["primitives"].append(
                dict(
                    attributes=attrs,
                    indices=index,
                    mode=4,
                    material=mat,
                    extras={"ASOBO_primitive": ext},
                )
            )
            start += t.size
            indices.extend(t[:, [0, 2, 1]].astype("<u2").tobytes())
        indices.extend(b"\0" * (-len(indices) % 4))

    for i, (v, ranges, _) in rev.items():
        me = g["meshes"][g["nodes"][i]["mesh"]]
        write(me, v, ranges, False)
    for name, (v, ranges, parent) in new.items():
        me = copy.deepcopy(model.mesh(60 if detail else 73))
        me["name"] = name
        write(me, v, ranges, True)
        if parent is None:
            g["scenes"][g["scene"]]["nodes"].append(len(g["nodes"]))
        else:
            g["nodes"][parent].setdefault("children", []).append(len(g["nodes"]))
        g["nodes"].append(
            dict(name=name, mesh=len(g["meshes"]), extensions={"ASOBO_unique_id": {"id": name}})
        )
        g["meshes"].append(me)
    g["bufferViews"] += [
        dict(
            buffer=0,
            byteOffset=len(model.b),
            byteLength=len(verts),
            target=34962,
            byteStride=36,
            name=prefix + "VertexND",
        ),
        dict(
            buffer=0,
            byteOffset=len(model.b) + len(verts),
            byteLength=len(indices),
            target=34963,
            name=prefix + "Index",
        ),
    ]
    raw = model.b + verts + indices
    if detail:
        from angle import write_tracks

        raw = write_tracks(model, g, raw)
    g["buffers"][0]["byteLength"] = len(raw)
    dst = STAGE / model.file.relative_to(SOURCE)
    dst.parent.mkdir(exist_ok=True, parents=True)
    dst.write_text(json.dumps(g, separators=(",", ":")), encoding="utf8")
    dst.with_suffix(".bin").write_bytes(raw)
    return [dst, dst.with_suffix(".bin")]


def main():
    snapshot = sha(SOURCE / "layout.json")
    src = Model()
    rev, new = create(src)
    files = []
    for fn in MODELS:
        mod = Model(SOURCE, fn)
        # All variants share a single generated set of primitive material indices.
        assert len(mod.g["materials"]) == len(src.g["materials"])
        for i in rev:
            assert np.array_equal(mod.unpack(i)[0], src.unpack(i)[0]) and np.array_equal(
                mod.unpack(i)[1], src.unpack(i)[1]
            )
            assert np.allclose(src.pose(200)(i), mod.pose(200)(i))
        files.extend(pack(mod, rev, new))
    for f in (ROOT / "materials/export").glob("RR17_BAY_*.PNG.DDS*"):
        dst = STAGE / AIR / "Texture" / f.name
        assert not (SOURCE / dst.relative_to(STAGE)).exists()
        dst.parent.mkdir(exist_ok=True, parents=True)
        shutil.copy2(f, dst)
        files.append(dst)
    assert len(files) == 6 + 2 * len(MODELS)
    finalize(files, snapshot)
    print("Staged", len(files), "files. Doors and inner skins", list(rev.keys()))


def finalize(files, snapshot):
    old = json.loads((SOURCE / "layout.json").read_bytes())
    entries = {q["path"]: q for q in old["content"]}
    for f in files:
        rel = f.relative_to(STAGE).as_posix()
        assert (rel in entries) == (SOURCE / rel).exists()
        st = f.stat()
        entries[rel] = dict(
            path=rel, size=st.st_size, date=st.st_mtime_ns // 100 + 116444736000000000
        )
    old["content"] = list(entries.values())
    (STAGE / "layout.json").write_text(json.dumps(old, indent=2), encoding="utf8")
    files.append(STAGE / "layout.json")
    assert sha(SOURCE / "layout.json") == snapshot
    assert set(files) == {p for p in STAGE.rglob("*") if p.is_file()}
    changes = {
        f.relative_to(STAGE).as_posix(): dict(
            before=sha(SOURCE / f.relative_to(STAGE)), after=sha(f)
        )
        for f in files
    }
    (ROOT / "changes.json").write_text(json.dumps(changes, indent=2), encoding="utf8")


if __name__ == "__main__":
    main()
