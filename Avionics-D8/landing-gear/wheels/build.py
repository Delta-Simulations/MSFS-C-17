"""Build only the C-17 wheel delta. Original aircraft is read-only."""

import copy
import hashlib
import json
import os
import shutil
from pathlib import Path

import hubs
import metal
import numpy as np
import rubber

ROOT = Path(os.environ["GEAR_WORK"])
AIR = Path("SimObjects/Airplanes/C17")
SOURCE = Path(os.environ["GEAR_INPUT"])
STAGE = ROOT / "stage"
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
OFF = {
    "POSITION": 0,
    "TANGENT": 12,
    "NORMAL": 16,
    "TEXCOORD_0": 20,
    "TEXCOORD_1": 24,
    "COLOR_0": 28,
}
assert VTX.itemsize == 36
# Node IDs of spinning/stationary pairs. Axial centre, face orientation,
# initial clocking in whole tread segments. Retain wheel-to-wheel variation.
GROUPS = {
    (54, 53): [(0.36055, 1, 0), (-0.36055, -1, 23)],
    (480, 481): [(0.00036, 1, 0)],
    (482, 483): [(0.00036, -1, 19), (0.882743, 1, -25)],
    (493, 494): [(0.00036, 1, -9)],
    (495, 496): [(0.00036, -1, 32), (0.882743, 1, 5)],
    (509, 510): [(-0.00036, -1, 11)],
    (511, 512): [(-0.00036, 1, -13), (-0.882743, -1, 31)],
    (522, 523): [(-0.00036, -1, -36)],
    (524, 525): [(-0.00036, 1, -1), (-0.882743, -1, 15)],
}


def basis(nose, sign):
    rot = np.diag([sign, 1, sign]) if nose else np.array([[0, sign, 0], [0, 0, 1], [sign, 0, 0]])
    assert np.linalg.det(rot) == 1
    return rot


def surface(p, n, t, u, tan, rot, shift):
    a = np.ones(len(p), dtype=VTX)
    a["p"] = p @ rot + shift
    a["uv"] = a["u1"] = u
    a["n"][:, :3] = np.rint((n @ rot) * 127)
    a["t"][:, :3] = np.rint((tan @ rot) * 127)
    a["t"][:, 3] = a["n"][:, 3] = 127
    assert np.all(np.isfinite(a["p"])) and np.min(a["uv"]) >= 0 and np.max(a["uv"]) <= 1
    return a, t[:, [0, 2, 1]]


def assembly(nose, instances):
    records = []
    tri = []
    facecounts = []
    count = 0

    def add(pair):
        nonlocal count
        verts, faces = pair
        records.append(verts)
        tri.append(faces.astype("int32") + count)
        count += len(verts)

    for is_hub in [False, True]:
        begin = sum(map(len, tri))
        for center, side, phase in instances:
            shift = np.array([center, 0, 0] if nose else [0, center, 0])
            rot = basis(nose, side)
            ang = round(phase * 64 / 80) * 2 * np.pi / 64
            c, s = np.cos(ang), np.sin(ang)
            if not is_hub:
                add(surface(*rubber.build(nose, 64, ang), rot, shift))
            else:
                # Clock the entire rim and its valve stem with the tire.
                clock = np.array([[1, 0, 0], [0, c, -s], [0, s, c]]) @ rot
                for m, (p, n, t) in hubs.build(nose).items():
                    add(surface(p, n, t, *metal.project(p, n, m, nose), clock, shift))
        facecounts.append(sum(map(len, tri)) - begin)
    idx = np.concatenate(tri)
    assert idx.size <= 65535 and idx.min() >= 0 and idx.max() < count < 65535
    return np.concatenate(records), idx.astype("<u2"), facecounts


def wheel_buffers():
    vertices = bytearray()
    indices = bytearray()
    groups = {}
    for ids, instances in GROUPS.items():
        v, t, num = assembly(ids[0] == 54, instances)
        groups[ids] = (
            len(vertices),
            len(indices),
            len(v),
            v["p"].min(0).tolist(),
            v["p"].max(0).tolist(),
            num,
        )
        vertices.extend(v.tobytes())
        indices.extend(t.tobytes())
        indices.extend(b"\0" * (-len(indices) % 4))
    print(
        len(vertices) // 36,
        "vertices,",
        sum(sum(q[-1]) for q in groups.values()),
        "triangles. Geometry shared across each spin pair.",
    )
    return groups, vertices, indices


def add_material(g, name, normal=False):
    def texture(suffix):
        stem = name + "_" + suffix
        i = len(g["images"])
        assert not any(im.get("uri", "").upper() == stem + ".PNG.DDS" for im in g["images"])
        g["images"].append(
            dict(uri=stem + ".PNG.DDS", name=stem, extras="ASOBO_image_converted_meta")
        )
        g["textures"].append({"extensions": {"MSFT_texture_dds": {"source": i}}})
        return {"index": len(g["textures"]) - 1}

    a = texture("ALBD")
    c = texture("COMP")
    mat = dict(
        name=name,
        occlusionTexture=c,
        pbrMetallicRoughness=dict(baseColorTexture=a, metallicRoughnessTexture=c),
        extensions={"ASOBO_material_draw_order": {"drawOrderOffset": 1}},
    )
    if normal:
        mat["normalTexture"] = texture("NORM")
    g["materials"].append(mat)
    return len(g["materials"]) - 1


def patch(path, groups, vertices, indices):
    g = json.loads((SOURCE / path).read_bytes())
    (buf,) = g["buffers"]
    binpath = path.with_suffix(".bin")
    assert buf["uri"] == binpath.name
    orig = (SOURCE / binpath).read_bytes()
    assert len(orig) == buf["byteLength"]
    # The stock BIN ends on an index. Align the first added VTX2 view.
    orig += b"\0" * (-len(orig) % 4)
    assert g["asset"]["extensions"]["ASOBO_asset_optimized"]["MajorVersion"] == 4
    mats = [add_material(g, "RR17_RUBBER", True), add_material(g, "RR17_WHEEL")]
    vi = len(g["bufferViews"])
    g["bufferViews"] += [
        dict(
            name="RR17_WheelVertexND",
            buffer=0,
            target=34962,
            byteStride=36,
            byteOffset=len(orig),
            byteLength=len(vertices),
        ),
        dict(
            name="RR17_WheelIndex",
            buffer=0,
            target=34963,
            byteOffset=len(orig) + len(vertices),
            byteLength=len(indices),
        ),
    ]
    buf["byteLength"] = len(orig) + len(vertices) + len(indices)
    seen = set()
    for ids, (vstart, istart, n, low, high, faces) in groups.items():
        for node in ids:
            mesh = g["meshes"][g["nodes"][node]["mesh"]]
            assert "wheel" in g["nodes"][node]["name"].lower()
            (p,) = mesh["primitives"]
            assert p["material"] == 2 and p["extras"]["ASOBO_primitive"]["VertexVersion"] == 2
            assert set(OFF) == set(p["attributes"])
            for k, i in list(p["attributes"].items()) + [("idx", p["indices"])]:
                assert i not in seen
                seen.add(i)
                a = g["accessors"][i]
                if k == "idx":
                    assert a["componentType"] == 5123
                    a.update(bufferView=vi + 1, byteOffset=istart, count=3 * sum(faces))
                else:
                    a.update(bufferView=vi, byteOffset=vstart + OFF[k], count=n)
                    if k == "POSITION":
                        a.update(min=low, max=high)
            mesh["primitives"] = []
            for j, (mat, f) in enumerate(zip(mats, faces)):
                q = copy.deepcopy(p)
                q["material"] = mat
                ext = q["extras"]["ASOBO_primitive"]
                ext["PrimitiveCount"] = f
                if j:
                    ext["StartIndex"] = faces[0] * 3
                mesh["primitives"].append(q)
    assert len(seen) == 126
    (STAGE / path).parent.mkdir(exist_ok=True, parents=True)
    (STAGE / path).write_text(json.dumps(g, separators=(",", ":")), encoding="utf-8")
    (STAGE / binpath).write_bytes(orig + vertices + indices)
    return [path, binpath]


def sha(p):
    return hashlib.sha256(p.read_bytes()).hexdigest().upper() if p.exists() else None


def stage():
    assert (
        not (ROOT / "changes.json").exists()
        or sha(SOURCE / "layout.json")
        == json.loads((ROOT / "changes.json").read_bytes())["layout.json"]["before"]
    ), "Source build changed since the previous snapshot"
    old_layout = sha(SOURCE / "layout.json")
    files = []
    combined = wheel_buffers()
    for model in MODELS:
        files += patch(AIR / model, *combined)
    for src in ["hardware", "materials"]:
        for f in (ROOT / src / "export").glob("RR17_*.PNG.DDS*"):
            path = AIR / "Texture" / f.name
            assert not (SOURCE / path).exists()
            (STAGE / path).parent.mkdir(exist_ok=True, parents=True)
            shutil.copy2(f, STAGE / path)
            files.append(path)
    assert len(files) == 10 + 2 * len(MODELS)
    layout = json.loads((SOURCE / "layout.json").read_bytes())
    entries = {v["path"]: v for v in layout["content"]}
    for f in files:
        path = f.as_posix()
        assert (path in entries) == (SOURCE / f).exists()
        info = (STAGE / f).stat()
        entries[path] = dict(
            path=path, size=info.st_size, date=info.st_mtime_ns // 100 + 116444736000000000
        )
    layout["content"] = list(entries.values())
    (STAGE / "layout.json").write_text(json.dumps(layout, indent=2), encoding="utf-8")
    files.append(Path("layout.json"))
    assert old_layout == sha(SOURCE / "layout.json")
    assert {f.relative_to(STAGE) for f in STAGE.rglob("*") if f.is_file()} == set(files)
    changes = {f.as_posix(): dict(before=sha(SOURCE / f), after=sha(STAGE / f)) for f in files}
    (ROOT / "changes.json").write_text(json.dumps(changes, indent=2), encoding="utf-8")
    print("Staged", len(files), "files in", STAGE)


if __name__ == "__main__":
    stage()
