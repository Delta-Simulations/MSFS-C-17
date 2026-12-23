"""Build distance-only gear for the three Delta C-17 exterior variants.

Uses unmodified wheel tools from landing-gear/wheels and meshoptimizer 0.25.
The result uses the same VTX2 encoding, node table, animations and textures.
"""

import argparse
import copy
import json
import os
import struct
import subprocess
import sys
from pathlib import Path

import numpy as np
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components

ROOT = Path(__file__).resolve().parent
MODELS = ["model/C17.gltf", "MODEL.RR17_3292/C17_3292.gltf", "MODEL.RR17_9207/C17_9207.gltf"]


def generate(input_aircraft_folder, output_aircraft_folder):
    """Build the three distance models in a separate C17 aircraft directory.

    The wheel builder imports its input/output paths at module load time.
    Run in a dedicated process so its modules and environment stay local.
    """
    source = Path(input_aircraft_folder).resolve(strict=True)
    target = Path(output_aircraft_folder).resolve()
    check_paths(source, target)
    subprocess.run([sys.executable, "-B", str(ROOT / "gear.py"), str(source), str(target)], check=True)


def hub(nose):
    # Use a single cast profile with a solid dark recess per vent. Spindle
    # and brake stub meet the same fixed gear as on the high resolution hub.
    s = hubs.Part()
    if nose:
        s.lathe(
            24,
            [
                (0.166, 0),
                (0.164, 0.033, "paint"),
                (0.140, 0.069, "steel"),
                (0.102, 0.080, "brake"),
                (0.081, 0.153, "shade"),
                (0.119, 0.179, "shade"),
                (0.184, 0.194, "paint"),
                (0.202, 0.220, "paint"),
                (0.189, 0.224, "alloy"),
                (-0.185, 0.215, "brake"),
            ],
        )
        s.lathe(
            24,
            [
                (0.232, 0),
                (0.232, 0.09102, "steel"),
                (0.125, 0.09102, "steel"),
                (0.066, 0.156, "shade"),
                (0.086, 0.177, "shade"),
                (0.201, 0.221, "paint"),
                (0.185, 0.215, "brake"),
            ],
            back=True,
        )
    else:
        s.lathe(
            24,
            [
                (0.159, 0),
                (0.159, 0.024, "dark"),
                (0.206, 0.041, "steel"),
                (0.18, 0.070, "brake"),
                (0.144, 0.094, "paint"),
                (0.144, 0.171, "paint"),
                (0.152, 0.199, "paint"),
                (0.199, 0.229, "shade"),
                (0.232, 0.244, "paint"),
                (0.217, 0.258, "shade"),
                (0.214, 0.247, "shade"),
                (-0.193, 0.247, "brake"),
            ],
        )
        s.lathe(
            24,
            [
                (0.235, 0),
                (0.235, 0.055, "brake"),
                (0.191, 0.099, "dark"),
                (0.191, 0.181, "brake"),
                (0.188, 0.235, "brake"),
                (0.213, 0.257, "alloy"),
                (0.193, 0.247, "brake"),
            ],
            back=True,
        )
    for angle in np.arange(14 if nose else 18) * 2 * np.pi / (14 if nose else 18):
        # Reproduce the high contrast between the paint and the vent recesses.
        x = 0.100 if nose else 0.147
        uv = np.array([[0.120, -0.013], [0.158, -0.015], [0.158, 0.015], [0.120, 0.013]])
        c, d = np.cos(angle), np.sin(angle)
        s.mesh(
            "dark",
            hubs.points(x, uv @ [[c, d], [-d, c]]),
            np.tile([1, 0, 0], (4, 1)),
            [[0, 1, 2], [0, 2, 3]],
        )
    return s.output()


def wheels(nose, instances, old):
    # Choose existing tire vertices, retaining the phase, seam, shoulder and
    # bead on each tire. Keep all 64 vertices around the crown, for the
    # original support radius throughout the rotation.
    vertices = []
    tread = []
    hub_faces = []
    offset = 0
    for i in range(len(instances)):
        source = old[i * 39 * 65 : (i + 1) * 39 * 65].reshape(39, 65)
        rows = [0, 2, 4, 6, 8, 10, 19, 28, 30, 32, 34, 36, 38]
        columns = np.arange(0, 65, 2)
        ring = source[rows][:, columns]
        assert np.allclose(ring["uv"][0, :, 0], columns / 64.0)
        vertices.append(ring.reshape(-1))
        idx = offset + np.arange(ring.size).reshape(ring.shape)
        offset += ring.size
        full = offset + np.arange(32)
        vertices.append(source[19, 1::2])
        offset += 32
        for j in range(len(rows) - 1):
            left, right = idx[j], idx[j + 1]
            if rows[j] == 19 or rows[j + 1] == 19:
                if rows[j] == 19:
                    faces = [
                        [left[:-1], right[:-1], full],
                        [full, right[:-1], right[1:]],
                        [full, right[1:], left[1:]],
                    ]
                else:
                    faces = [
                        [left[:-1], right[:-1], full],
                        [left[:-1], full, left[1:]],
                        [left[1:], full, right[1:]],
                    ]
            else:
                faces = [[left[:-1], right[:-1], left[1:]], [right[:-1], right[1:], left[1:]]]
            tread.extend(np.column_stack(f) for f in faces)
    for center, side, phase in instances:
        a = round(phase * 64 / 80) * 2 * np.pi / 64
        c, s = np.cos(a), np.sin(a)
        clock = np.array([[1, 0, 0], [0, c, -s], [0, s, c]]) @ wheel.basis(nose, side)
        shift = np.array([center, 0, 0] if nose else [0, center, 0])
        for mat, (p, n, f) in hub(nose).items():
            v, t = wheel.surface(p, n, f, *metal.project(p, n, mat, nose), clock, shift)
            vertices.append(v)
            hub_faces.append(t + offset)
            offset += len(v)
    v = np.concatenate(vertices)
    assert np.array_equal(v["p"].min(0), old["p"].min(0))
    assert np.array_equal(v["p"].max(0), old["p"].max(0))
    return v, [np.vstack(tread), np.vstack(hub_faces)]


def unpack(g, b, i):
    ps = g["meshes"][i]["primitives"]
    p = ps[0]

    def arr(idx, dtype):
        a = g["accessors"][idx]
        view = g["bufferViews"][a["bufferView"]]
        return np.frombuffer(b, dtype, a["count"], view["byteOffset"] + a.get("byteOffset", 0))

    v = arr(p["attributes"]["POSITION"], wheel.VTX)
    idx = arr(p["indices"], "<u2")
    groups = []
    offset = 0
    for q in ps:
        e = q["extras"]["ASOBO_primitive"]
        assert q["indices"] == p["indices"] and q["attributes"] == p["attributes"]
        assert e.get("StartIndex", 0) == offset and e.get("BaseVertexIndex", 0) == 0
        end = offset + 3 * e["PrimitiveCount"]
        groups.append(idx[offset:end].reshape(-1, 3).astype(np.int32))
        offset = end
    assert len(idx) == offset and idx.max() < len(v)
    return v, groups


def dimension(g):
    parent = {j: i for i, n in enumerate(g["nodes"]) for j in n.get("children", [])}

    def scale(i):
        n = g["nodes"][i]
        local = np.cbrt(abs(np.prod(n.get("scale", [1.0, 1.0, 1.0]))))
        return local * (scale(parent[i]) if i in parent else 1.0)

    return {n["mesh"]: scale(i) for i, n in enumerate(g["nodes"]) if "mesh" in n}


def reduced_input(i, m, v, f, scale):
    # Connected components in physical space across hard normals and UV seams.
    p, inv = np.unique(
        (v["p"][f].reshape(-1, 3).astype(float) * scale).round(6), axis=0, return_inverse=True
    )
    inv = inv.reshape(-1, 3)
    graph = coo_matrix(
        (np.ones(inv.size), (inv.ravel(), np.roll(inv, 1, axis=1).ravel())), shape=(len(p), len(p))
    )
    k, labels = connected_components(graph, directed=False)
    lo = np.full((k, 3), np.inf)
    hi = -lo.copy()
    np.minimum.at(lo, labels, p)
    np.maximum.at(hi, labels, p)
    size = np.sort(hi - lo)
    # Remove very small isolated fasteners, clips and wiring only. Preserve
    # the silhouette of the primary moving struts and the door skins.
    accessory = m["name"].startswith("RR17_")
    # Retain complete sets on either side of door and actuator pivots.
    # Pruning a complete bolt-only group down to a single bolt would break
    # symmetry on the two mounting brackets.
    if m["name"].startswith(("RR17_D2_DOOR_", "RR17_D2_NOSE_")):
        limit = 0.046
    elif m["name"].startswith("RR17_D2_WELL_"):
        limit = 0.105
    else:
        limit = 0.14 if accessory else 0.06
    sel = size[:, 2] >= min(limit, 0.6 * size[:, 2].max())
    valid = sel[labels[inv[:, 0]]]
    tile = np.floor(v["uv"][f] * 4).astype(int)
    assert np.all(tile == tile[:, 0:1, :])
    cells = tile[:, 0] @ [1, 4]
    for cell in np.unique(cells[valid]):
        face = f[valid & (cells == cell)]
        if len(face) < 90 or (i < 475 and len(m["primitives"]) > 1 and cell in (0, 1)):
            yield cell, face, None
            continue
        pp, ff = np.unique(v["p"][face].reshape(-1, 3), axis=0, return_inverse=True)
        ff = ff.reshape(-1, 3)
        error = 0.018 if accessory else 0.007
        target = max(16, int(len(ff) * (0.25 if accessory else 0.42)))
        yield (
            cell,
            face,
            (
                pp,
                struct.pack("<IIIf", len(pp), len(ff), target, error)
                + (pp * scale).astype("<f4").tobytes()
                + ff.astype("<u4").tobytes(),
            ),
        )


def flat(pp, ff, cell, scale):
    # A new triangle can bridge multiple coplanar atlas charts. Remap each
    # face entirely inside its original material swatch with correct winding.
    p = pp[ff].astype(float)
    e = p[:, 1] - p[:, 0]
    w = p[:, 2] - p[:, 0]
    n = np.cross(w, e)
    assert np.linalg.norm(n, axis=1).min() > 1.0e-14
    t = hubs.unit(e)
    n = hubs.unit(n)
    b = np.cross(t, n)
    q = p - p[:, :1]
    uv = np.stack([np.sum(q * t[:, None], axis=2), np.sum(q * b[:, None], axis=2)], axis=-1)
    span = np.ptp(uv, axis=1, keepdims=True)
    uv = (uv - uv.min(1, keepdims=True)) / span - 0.5
    uv = uv * np.clip(span / np.maximum(0.32 / scale, span.max(2, keepdims=True)), 0.005, 1.0)
    uv = (np.array([cell % 4, cell // 4]) + 0.5 + 0.875 * uv) / 4
    v = np.ones(ff.size, wheel.VTX)
    v["p"] = p.reshape(-1, 3)
    v["uv"] = v["u1"] = uv.reshape(-1, 2)
    v["n"][:, :3] = np.repeat(np.rint(127 * n), 3, axis=0)
    v["n"][:, 3] = 127
    v["t"][:, :3] = np.repeat(np.rint(127 * t), 3, axis=0)
    v["t"][:, 3] = -127
    return v, np.arange(len(v)).reshape(-1, 3)


def reduce(g, b):
    scale = dimension(g)
    edited = {}
    todo = {}
    chunks = []
    for pair, instances in wheel.GROUPS.items():
        i, j = [g["nodes"][k]["mesh"] for k in pair]
        old, _ = unpack(g, b, i)
        assert g["meshes"][i]["primitives"][0]["material"] == 67
        edited[i] = edited[j] = wheels(pair[0] == 54, instances, old)
    for i, m in enumerate(g["meshes"]):
        if m["primitives"][-1]["material"] != 69 or i in (59, 74):
            continue
        v, fs = unpack(g, b, i)
        tasks = list(reduced_input(i, m, v, fs[-1], scale[i]))
        chunks.extend(job[1] for _, _, job in tasks if job)
        todo[i] = (v, fs, tasks)
    result = subprocess.run(
        ["node", str(ROOT / "simplify.cjs")], input=b"".join(chunks), stdout=subprocess.PIPE, check=True
    ).stdout
    pos = 0
    for i, (v, fs, tasks) in todo.items():
        verts = [v]
        groups = fs[:-1]
        rem = []
        offset = len(v)
        for cell, f, job in tasks:
            if job:
                (count,) = struct.unpack_from("<I", result, pos)
                pos += 4
                ff = np.frombuffer(result, "<u4", count * 3, pos).reshape(-1, 3)
                pos += ff.nbytes
                if count < len(f):
                    vv, ix = flat(job[0], ff, cell, scale[i])
                    verts.append(vv)
                    rem.append(ix + offset)
                    offset += len(vv)
                    continue
            rem.append(f)
        groups.append(np.vstack(rem))
        select, remapped = np.unique(np.concatenate(groups), return_inverse=True)
        groups = np.split(remapped.reshape(-1, 3), np.cumsum([len(t) for t in groups])[:-1])
        edited[i] = (np.concatenate(verts)[select], groups)
    assert pos == len(result)
    return edited


def encode(g, b, edited):
    new = copy.deepcopy(g)
    prefix = g["bufferViews"][538]["byteOffset"]
    binary = bytearray(b[:prefix])
    seen = set()
    for view in (538, 540, 542):
        rows = bytearray()
        indices = bytearray()
        locations = {}
        for i, m in enumerate(new["meshes"]):
            p = m["primitives"][0]
            a = new["accessors"][p["indices"]]
            if a["bufferView"] != view + 1:
                continue
            v, groups = edited.get(i) or unpack(g, b, i)
            seen.add(i)
            assert len(v) < 65536 and all(len(f) > 0 and f.min() >= 0 and f.max() < len(v) for f in groups)
            record = (v.tobytes(), np.concatenate(groups).astype("<u2").tobytes())
            if record not in locations:
                indices.extend(bytes(-len(indices) % 4))
                locations[record] = (len(rows), len(indices))
                rows.extend(record[0])
                indices.extend(record[1])
            start, idx = locations[record]
            a.update(byteOffset=idx, count=sum(f.size for f in groups))
            for name, j in p["attributes"].items():
                attr = new["accessors"][j]
                assert attr["bufferView"] == view
                attr.update(count=len(v), byteOffset=start + wheel.OFF[name])
                if name == "POSITION":
                    attr.update(min=v["p"].min(0).tolist(), max=v["p"].max(0).tolist())
            cursor = 0
            for q, ff in zip(m["primitives"], groups, strict=True):
                ex = q["extras"]["ASOBO_primitive"]
                ex["PrimitiveCount"] = len(ff)
                if cursor:
                    ex["StartIndex"] = cursor
                cursor += ff.size
        for j, data in enumerate((rows, indices), view):
            new["bufferViews"][j].update(byteLength=len(data), byteOffset=len(binary))
            binary.extend(data)
            binary.extend(bytes(-len(binary) % 4))
    assert seen.issuperset(edited)
    tail = g["bufferViews"][544]["byteOffset"]
    delta = len(binary) - tail
    for v in new["bufferViews"][544:]:
        v["byteOffset"] += delta
    binary.extend(b[tail:])
    new["buffers"][0]["byteLength"] = len(binary)
    return new, bytes(binary)


def validate(path, out):
    old = check_motion.Model(path)
    new = check_motion.Model(out)
    a, b = old.g, new.g
    for key in a.keys() - {"accessors", "meshes", "buffers", "bufferViews"}:
        assert a[key] == b[key], key
    assert len(a["meshes"]) == len(b["meshes"])
    for i, (source, lod) in enumerate(zip(a["bufferViews"], b["bufferViews"], strict=True)):
        if i in range(538, 544):
            continue

        def data(model, view):
            j = view.get("byteOffset", 0)
            return model.data[j : j + view["byteLength"]]

        assert data(old, source) == data(new, lod), i
    for i, m in enumerate(a["meshes"]):
        p = m["primitives"][0]
        if a["accessors"][p["indices"]]["bufferView"] not in (539, 541, 543):
            assert m == b["meshes"][i]
            continue
        v, groups = unpack(b, new.data, i)
        vv, source = unpack(a, old.data, i)
        assert np.isfinite(v["p"]).all() and np.isfinite(v["uv"]).all()
        assert np.max(abs(np.linalg.norm(v["n"][:, :3].astype(float), axis=1) / 127 - 1)) < 0.02
        for p, f, orig in zip(m["primitives"], groups, source, strict=True):
            if p["material"] == 2 or i in (59, 74):
                assert v[f].tobytes() == vv[orig].tobytes(), i
            elif p["material"] == 69:
                assert len(f) <= len(orig)
                assert np.all(np.floor(v["uv"][f] * 4) == np.floor(v["uv"][f[:, :1]] * 4))
                pos = v["p"][f].astype(float)
                n = np.cross(pos[:, 2] - pos[:, 0], pos[:, 1] - pos[:, 0])
                assert np.min(np.sum(n * v["n"][f][:, :, :3].mean(1), axis=1)) > 0, i
    old_dims = check_motion.check_wheels(old, True)
    new_dims = check_motion.check_wheels(new, True)
    assert np.allclose(old_dims, new_dims, atol=1.0e-6)
    # Exact crown coordinates guarantee the same rolling envelope even
    # with per-tire clocking. Test ground contact during strut compression.
    for i, j in check_motion.PAIRS.items():

        def crown(model):
            xyz = model.array(model.prim(i)["attributes"]["POSITION"])
            radial = np.linalg.norm(np.delete(xyz, check_motion.AXES[i], axis=1), axis=1)
            return np.unique(xyz[radial >= radial.max() - 1.0e-6], axis=0)

        assert np.array_equal(crown(old), crown(new)), i
    for frame in (0, 50, 100, 110, 140, 150, 160, 170, 175, 180, 184, 196, 200):
        src = old.gear_pose(frame)
        dst = new.gear_pose(frame)
        for i, j in check_motion.PAIRS.items():
            assert np.array_equal(src[i], dst[i]) and np.allclose(dst[i], dst[j], atol=1e-6)
            if frame >= 110:
                h1 = old.array(old.prim(i)["attributes"]["POSITION"]) @ src[i][1, :3]
                h2 = new.array(new.prim(i)["attributes"]["POSITION"]) @ dst[i][1, :3]
                assert abs(h1.min() - h2.min()) < 1.0e-6, (i, frame)
    print(
        "PASS", out.name, len(new.data), "bytes, 14 wheels and animation pivots, native shell and textures"
    )


def check_paths(source, target):
    if source.is_relative_to(target) or target.is_relative_to(source):
        raise ValueError("Use a separate output tree for the distance models")


def build(source, target):
    # Reuse the high-detail tools without changing any of their geometry.
    global wheel, hubs, metal, check_motion
    check_paths(source, target)
    os.environ.update(
        GEAR_INPUT=str(source.parents[2]), GEAR_WORK=str(target), GEAR_MODELS=json.dumps(MODELS)
    )
    sys.path.insert(0, str(ROOT.parent / "wheels"))
    import build as wheel
    import hubs
    import metal
    import check_motion

    models = []
    for rel in MODELS:
        path = source / rel
        if path.resolve() != path or path.with_suffix(".bin").resolve() != path.with_suffix(".bin"):
            raise ValueError(f"Unexpected redirection for {path}")
        g = json.loads(path.read_bytes())
        b = path.with_suffix(".bin").read_bytes()
        (buf,) = g["buffers"]
        if buf["uri"] != path.with_suffix(".bin").name or buf["byteLength"] != len(b):
            raise ValueError(f"Expected a matching binary for {path.name}")
        out = target / Path(rel).parent / (path.stem + "_GearLOD.gltf")
        for file in (out, out.with_suffix(".bin")):
            if file.resolve() != file or file.exists():
                raise ValueError(f"Expected a fresh destination for {file}")
        models.append((path, out, g, b))
    _, _, base, raw = models[0]
    assert [m["name"] for m in base["materials"][67:]] == ["RR17_RUBBER", "RR17_WHEEL", "RR17_BAY"]
    assert len(base["bufferViews"]) == 550
    start = base["bufferViews"][538]["byteOffset"]
    for _, _, g, b in models[1:]:
        assert all(g[k] == base[k] for k in base if k != "buffers")
        assert b[start:] == raw[start:]
    edited = reduce(base, raw)
    for path, out, g, b in models:
        new, binout = encode(g, b, edited)
        new["buffers"][0]["uri"] = out.with_suffix(".bin").name
        out.parent.mkdir(parents=True, exist_ok=True)
        with out.with_suffix(".bin").open("xb") as stream:
            stream.write(binout)
        with out.open("x", encoding="utf-8") as stream:
            json.dump(new, stream, separators=(",", ":"))
        validate(path, out)
    for name, doc in [("original", base), ("distant", new)]:

        def tris(mat):
            return sum(
                p["extras"]["ASOBO_primitive"]["PrimitiveCount"]
                for m in doc["meshes"]
                for p in m["primitives"]
                if p["material"] == mat
            )

        wheel_tris = (tris(67) + tris(68)) // 2
        print(name, "wheels", wheel_tris, "bay", tris(69), "combined", wheel_tris + tris(69))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("input_aircraft_folder", type=Path)
    parser.add_argument("output_aircraft_folder", type=Path)
    args = parser.parse_args()
    if not __debug__:
        parser.error("Keep Python assertions enabled for geometry validation")
    build(args.input_aircraft_folder.resolve(strict=True), args.output_aircraft_folder.resolve())
