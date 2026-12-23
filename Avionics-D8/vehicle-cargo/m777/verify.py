"""Check an offline M777 package, the original aircraft data and rack visibility."""

import argparse
import json
import operator
import re
import struct
import xml.etree.ElementTree as ET
from pathlib import Path

import kit
import numpy as np
import prop
import tablet
import timber_test
from stage import AIR, BASE, EFB, LAY, MODEL, PKG, PREFIX, SRC, XML, sha, xml_patch


def manifest(review, stage):
    """Verify every changed file and reconstruct the layout from the baseline."""
    changes = json.loads((review / "changes.json").read_bytes())
    textures = {
        AIR / "Texture" / f"{PREFIX}_{kind}_{channel}.PNG.DDS{suffix}"
        for kind in ("OD", "TIRE")
        for channel in ("COMP", "ALBD", "NORM")
        for suffix in ("", ".json")
    }
    expected = {p.as_posix() for p in set(BASE) | textures}
    assert set(changes) == expected and len(changes) == 19
    assert {p.relative_to(stage).as_posix() for p in stage.rglob("*") if p.is_file()} == expected
    growth = 0
    original = json.loads((SRC / LAY).read_bytes())
    result = json.loads((stage / LAY).read_bytes())
    rows = {row["path"]: row for row in original["content"]}
    staged = {row["path"]: row for row in result["content"]}
    assert len(rows) == len(original["content"])
    assert len(staged) == len(result["content"]) == len({name.casefold() for name in staged})
    for name, hashes in changes.items():
        p = Path(name)
        assert BASE.get(p) == hashes["before"], name
        if p in BASE:
            assert hashes["before"] == sha(SRC / p), name
            growth -= (SRC / p).stat().st_size
        assert hashes["after"] == sha(stage / p), name
        size = (stage / p).stat().st_size
        growth += size
        if p == LAY:
            continue
        rel = p.relative_to(PKG).as_posix()
        if p in textures:
            assert rel not in rows
            rows[rel] = {"path": rel}
            original["content"].append(rows[rel])
        else:
            assert rows[rel]["size"] == (SRC / p).stat().st_size, rel
        date = staged[rel]["date"]
        assert isinstance(date, int) and date > 0
        rows[rel].update(size=size, date=date)
        assert rows[rel] == staged[rel], rel
    assert original == result, "Unrelated layout changes or reordered entries"
    assert (stage / EFB).read_bytes() == tablet.patch((SRC / EFB).read_bytes())
    print(
        f"PASS file hashes, layout and tablet. Package growth {growth:,} bytes ({growth / 1048576:.2f} MiB)."
    )


def stream(g, blob, accessor, stride):
    a = g["accessors"][accessor]
    view = g["bufferViews"][a["bufferView"]]
    assert view.get("byteStride", stride) == stride
    offset = a.get("byteOffset", 0)
    length = stride * a["count"]
    assert offset >= 0 and offset + length <= view["byteLength"]
    start = view.get("byteOffset", 0) + offset
    return memoryview(blob)[start : start + length]


def check_textures(stage, old, g):
    images = g["images"][len(old["images"]) :]
    textures = g["textures"][len(old["textures"]) :]
    assert len(images) == len(textures) == 6
    assert len({image["uri"] for image in images}) == 6
    for index, (image, texture) in enumerate(zip(images, textures, strict=True)):
        assert texture["extensions"]["MSFT_texture_dds"]["source"] == len(old["images"]) + index
        uri = image["uri"]
        assert re.fullmatch(rf"{PREFIX}_(OD|TIRE)_(ALBD|COMP|NORM)\.PNG\.DDS", uri)
        path = stage / AIR / "Texture" / uri
        assert json.loads(Path(str(path) + ".json").read_bytes())["Version"] == 2
        raw = path.read_bytes()
        assert raw[:4] == b"DDS "
        size = 2048 if "_OD_" in uri else 256
        assert struct.unpack_from("<2I", raw, 12) == (size, size)
        levels = size.bit_length()
        assert struct.unpack_from("<I", raw, 28)[0] == levels
        code = raw[84:88]
        assert code == (b"DXT1" if "COMP" in uri else b"DX10" if "ALBD" in uri else b"BC5S")
        if code == b"DX10":
            assert struct.unpack_from("<I", raw, 128)[0] == 98  # BC7_UNORM
        blocks = sum(max(1, size >> (k + 2)) ** 2 for k in range(levels))
        assert len(raw) == 128 + 20 * (code == b"DX10") + blocks * (8 if code == b"DXT1" else 16)

    art = g["meshes"][len(old["meshes"])]
    assert art["name"] == PREFIX + "_Art"
    for primitive, suffix in zip(art["primitives"], ("OD", "TIRE"), strict=True):
        material = g["materials"][primitive["material"]]
        stem = f"{PREFIX}_{suffix}"
        assert material["name"] == stem
        pbr = material["pbrMetallicRoughness"]
        assert material["occlusionTexture"] == pbr["metallicRoughnessTexture"]
        for slot, channel in [
            (pbr["baseColorTexture"], "ALBD"),
            (pbr["metallicRoughnessTexture"], "COMP"),
            (material["normalTexture"], "NORM"),
        ]:
            texture = g["textures"][slot["index"]]
            source = texture["extensions"]["MSFT_texture_dds"]["source"]
            assert g["images"][source]["uri"] == f"{stem}_{channel}.PNG.DDS"


def check_mesh(g, blob, mesh, stats):
    name = mesh["name"]
    first = mesh["primitives"][0]
    attributes = first["attributes"]
    idx = first["indices"]
    assert g["accessors"][idx]["componentType"] == 5123
    indices = np.frombuffer(stream(g, blob, idx, 2), "<u2")
    dtype = kit.package.VTX
    vertices = np.frombuffer(stream(g, blob, attributes["POSITION"], dtype.itemsize), dtype)
    assert 0 < len(vertices) < 65536
    assert all(np.isfinite(vertices[k]).all() for k in ("p", "uv", "color"))
    assert np.allclose(np.linalg.norm(vertices["n"][:, :3] / 127.0, axis=1), 1.0, atol=0.008)
    bounds = g["accessors"][attributes["POSITION"]]
    assert np.allclose(vertices["p"].min(axis=0), bounds["min"])
    assert np.allclose(vertices["p"].max(axis=0), bounds["max"])
    nv = nt = 0
    for primitive in mesh["primitives"]:
        assert 0 <= primitive["material"] < len(g["materials"])
        assert primitive["attributes"] == attributes and primitive["indices"] == idx
        e = primitive["extras"]["ASOBO_primitive"]
        assert e["VertexVersion"] == 2 and e["VertexType"] == "VTX"
        assert e.get("StartIndex", 0) == nt * 3 and e.get("BaseVertexIndex", 0) == nv
        count = e["PrimitiveCount"]
        ids = indices[3 * nt : 3 * (nt + count)].astype(int)
        assert len(ids) == 3 * count and ids.max() < e["VertexCount"]
        x, y, z = vertices["p"][ids + nv].reshape(-1, 3, 3).transpose(1, 0, 2)
        assert np.linalg.norm(np.cross(x - y, x - z), axis=1).min() > 1e-12, name
        nt += count
        nv += e["VertexCount"]
    assert len(vertices) == nv and nt * 3 == len(indices) and [0, nt, nv] == stats[name]


def packed(stage, filename, stats, low):
    old = json.loads((SRC / MODEL / filename).read_bytes())
    g = json.loads((stage / MODEL / filename).read_bytes())
    extendable = {"accessors", "materials", "meshes", "nodes", "textures", "images"}
    assert set(old) == set(g)
    for key in extendable:
        assert old[key] == g[key][: len(old[key])], key
    for key in old.keys() - extendable - {"buffers", "bufferViews", "scenes"}:
        assert g[key] == old[key], key
    added = range(len(old["nodes"]), len(g["nodes"]))
    assert len(added) == 18
    old["scenes"][0]["nodes"].extend(added)
    assert g["scenes"] == old["scenes"]
    uri = old["buffers"][0]["uri"]
    before = (SRC / MODEL / uri).read_bytes()
    blob = (stage / MODEL / uri).read_bytes()
    assert len(blob) % 4 == 0
    assert g["buffers"] == [{**old["buffers"][0], "byteLength": len(blob)}]
    for a, c in zip(old["bufferViews"], g["bufferViews"], strict=True):
        x, y = a.get("byteOffset", 0), c.get("byteOffset", 0)
        n = a["byteLength"]
        assert n <= c["byteLength"] and y + c["byteLength"] <= len(blob)
        assert {**a, "byteOffset": y, "byteLength": c["byteLength"]} == {**c, "byteOffset": y}
        if a.get("name") not in ("BufferViewVertexND", "BufferViewIndexU16"):
            assert n == c["byteLength"]
        assert memoryview(before)[x : x + n] == memoryview(blob)[y : y + n], a.get("name")
    check_textures(stage, old, g)
    meshes = g["meshes"][len(old["meshes"]) :]
    assert len(meshes) == len(stats) == 8
    for mesh in meshes:
        check_mesh(g, blob, mesh, stats)
    names = []
    total = 0
    for i, index in enumerate(added):
        node = g["nodes"][index]
        names.append(node["name"])
        unit, kind = divmod(i, 3)
        suffix = ("Body", "Stand", "Chains")[kind]
        assert node["name"] == f"{PREFIX}_Unit{unit + 1}_{suffix}"
        assert np.allclose(node["translation"], prop.POSES[unit][0])
        mesh = g["meshes"][node["mesh"]]["name"]
        assert mesh == PREFIX + ("_Art", "_Wood", f"_Unit{unit + 1}_TieDown")[kind]
        total += stats[mesh][1]
    timber_test.inspect(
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
    print(
        f"PASS {filename} {total:,} visible added triangles, 18 roots, timber, DDS, packed indices, original views and animations."
    )
    return names


def visibility(path):
    return {
        node.get("Node"): node.findtext(".//VISIBILITY_CODE")
        for node in ET.parse(path).iter("Component")
        if node.get("Node") and node.findtext(".//VISIBILITY_CODE")
    }


def evaluate(code, mode, front, aft, active, flying):
    """Evaluate the subset of MSFS expressions used by static cargo and racks."""
    data = {
        "L:RR17_M1_ACTIVE": active,
        "L:RR17_M1_POS": 100,
        "L:RR17_M1_SECURE": 1,
        "L:RR17_M1_MIX": 0,
        "L:RR17_M1_SEC": 0,
        "L:RR17_M1_CREW": 100,
        "L:RR17_M1_QUICK": 0,
        "L:RR17_H60_LOAD": mode,
        "A:PAYLOAD STATION WEIGHT:3": front,
        "A:PAYLOAD STATION WEIGHT:4": aft,
        "A:SIM ON GROUND": 1 - flying,
    }
    operations = {
        "and": lambda a, b: bool(a and b),
        "or": lambda a, b: bool(a or b),
        "==": operator.eq,
        "<": operator.lt,
        ">=": operator.ge,
        "*": operator.mul,
        "/": operator.truediv,
        "-": operator.sub,
    }
    stack = []
    for token in re.findall(r"\([^)]*\)|[^\s]+", code):
        if token.startswith("("):
            stack.append(data[token[1 : token.index(",")]])
        elif token in operations:
            b, a = stack.pop(), stack.pop()
            stack.append(operations[token](a, b))
        elif token == "abs":
            stack.append(abs(stack.pop()))
        elif token == "!":
            stack.append(not stack.pop())
        else:
            stack.append(float(token))
    assert len(stack) == 1
    return bool(stack[0])


def check_visibility(stage, names):
    assert (stage / XML).read_bytes() == xml_patch((SRC / XML).read_bytes(), names)
    old = visibility(SRC / XML)
    new = visibility(stage / XML)
    racks = {f"RR17_Stow_Bank{i}" for i in range(1, 7)}
    assert set(new) - set(old) == set(names)
    nodes = [node.get("Node") for node in ET.parse(stage / XML).iter("Component")]
    assert all(nodes.count(key) == 1 for key in [*names, *racks])
    assert {key for key in old if old[key] != new[key]} == racks
    hawks = [key for key in new if key.startswith("RR17_H60_")]
    assert hawks
    weights = [
        (30000, 30000),
        (0, 0),
        (12511, 12511),
        (0, 30000),
        (30000, 0),
        (29999, 30000),
        (30000, 30000.75),
    ]
    for mode in range(5):
        for front, aft in weights:
            for active in (0, 1):
                for flying in (0, 1):
                    show = (
                        mode == 3 and not active and abs(front - 30000) < 1 and abs(aft - 30000) < 1
                    )
                    args = mode, front, aft, active, flying
                    assert all(evaluate(new[k], *args) == show for k in names), args
                    assert all(
                        evaluate(new[k], *args) == (evaluate(old[k], *args) and not show)
                        for k in racks
                    ), args
                    if show:
                        assert not any(evaluate(new[k], *args) for k in hawks), args
    print(
        "PASS visibility, station mismatch, in flight, static/animated exclusions and six rack banks."
    )


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("review", type=Path, help="Output directory from stage.py")
    review = parser.parse_args().review
    if not __debug__:
        raise RuntimeError("Assertions required")
    stage = review / "stage"
    manifest(review, stage)
    stats = json.loads((review / "geometry.json").read_bytes())
    assert set(stats) == {"C17int.gltf", "C17int_LOD01.gltf"}
    near = packed(stage, "C17int.gltf", stats["C17int.gltf"], False)
    far = packed(stage, "C17int_LOD01.gltf", stats["C17int_LOD01.gltf"], True)
    assert near == far
    check_visibility(stage, near)


if __name__ == "__main__":
    main()
