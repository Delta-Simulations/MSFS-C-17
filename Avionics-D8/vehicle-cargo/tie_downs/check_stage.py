"""Verify the packed aircraft delta and exercise the rack visibility programs offline."""

import argparse
import json
import operator
import os
from pathlib import Path
import re
import xml.etree.ElementTree as ET
import numpy as np
from scipy.spatial.distance import cdist
import build
from assembly import tank_points
from package_model import VTX


def rules(source, output):
    assert build.visibility(source) == output
    root = ET.fromstring(output)
    tests = [
        x.find(".//VISIBILITY_CODE").text
        for x in root.iter("Component")
        if x.get("Node", "").startswith(build.PREFIX)
    ]
    assert len(tests) == 6
    binary = {
        "and": lambda a, b: bool(a and b),
        "or": lambda a, b: bool(a or b),
        "==": operator.eq,
        "<": operator.lt,
        ">=": operator.ge,
        "*": operator.mul,
        "/": operator.truediv,
        "-": operator.sub,
    }

    def run(program, env):
        stack = []
        for token in re.findall(r"\([^)]*\)|[^\s]+", program):
            if token.startswith("("):
                stack.append(env[token[1 : token.index(",")]])
            elif token in binary:
                b, a = stack.pop(), stack.pop()
                stack.append(binary[token](a, b))
            elif token == "abs":
                stack.append(abs(stack.pop()))
            elif token == "!":
                stack.append(not stack.pop())
            else:
                stack.append(float(token))
        assert len(stack) == 1
        return stack.pop()

    def count(active=0, mix=0, sec=0, crew=0, quick=0, hawk=0, w3=0, w4=0, parked=1, secure=0):
        values = {
            "L:RR17_M1_ACTIVE": active,
            "L:RR17_M1_POS": 100,
            "L:RR17_M1_SECURE": secure,
            "L:RR17_M1_MIX": mix,
            "L:RR17_M1_SEC": sec,
            "L:RR17_M1_CREW": crew,
            "L:RR17_M1_QUICK": quick,
            "L:RR17_H60_LOAD": hawk,
            "A:PAYLOAD STATION WEIGHT:3": w3,
            "A:PAYLOAD STATION WEIGHT:4": w4,
            "A:SIM ON GROUND": parked,
        }
        return 4 * sum(run(t, values) for t in tests)

    assert count() == 24
    for mix in (0, 1):
        sec = 254 if mix else 0
        expected = [24, 20, 16, 12, 8] if not mix else [16, 12, 8, 4, 0]
        seq = [count(1, mix, sec, crew) for crew in range(101)]
        assert list(dict.fromkeys(seq)) == expected and seq == sorted(seq, reverse=True)
        assert count(1, mix, sec, 100, quick=1) == 24
        assert count(1, mix, sec, 100, parked=0, secure=1) == expected[-1]
    assert [count(1, 1, t) for t in (125, 145, 162)] == [24, 20, 16]
    for h in (1, 2):
        assert count(hawk=h, w3=12511, w4=12511) == 0
        assert count(hawk=h, w3=12511) == count(hawk=h, w4=12511) == 24
    print("PASS six rack banks, transfer states, both helicopter variants and quick controls")


def data(g, b, i):
    a = g["accessors"][i]
    v = g["bufferViews"][a["bufferView"]]
    row = v.get("byteStride", 2 if a["componentType"] == 5123 else 4)
    start = v.get("byteOffset", 0) + a.get("byteOffset", 0)
    return memoryview(b)[start : start + row * a["count"]]


def check_packing(oldpath, path, changes):
    old = json.loads(oldpath.read_bytes())
    g = json.loads(path.read_bytes())
    b = (oldpath.parent / old["buffers"][0]["uri"]).read_bytes()
    new = (path.parent / g["buffers"][0]["uri"]).read_bytes()
    assert len(new) == g["buffers"][0]["byteLength"] and len(new) % 4 == 0
    for tag in ("skins", "images", "textures", "asset", "extensionsUsed", "extensionsRequired"):
        assert old.get(tag) == g.get(tag)
    assert g["materials"][: len(old["materials"])] == old["materials"]
    changed = set()
    for i, m in enumerate(g["meshes"]):
        if m["name"] not in changes:
            assert old["meshes"][i] == m
            continue
        vtx = None
        total = 0
        for p in m["primitives"]:
            e = p["extras"]["ASOBO_primitive"]
            assert e["VertexType"] == "VTX" and e["VertexVersion"] == 2
            idx = p["indices"]
            pos = p["attributes"]["POSITION"]
            changed.update([idx, *p["attributes"].values()])
            a = g["accessors"][pos]
            assert g["bufferViews"][a["bufferView"]]["byteStride"] == 36
            if vtx is None:
                vtx = np.frombuffer(data(g, new, pos), VTX)
                assert len(vtx) == a["count"] < 65536
                assert np.allclose(vtx["p"].min(0), a["min"])
                assert np.allclose(vtx["p"].max(0), a["max"])
                assert np.allclose(np.linalg.norm(vtx["n"][:, :3] / 127.0, axis=1), 1.0, atol=0.008)
            count = e["PrimitiveCount"]
            start = e.get("StartIndex", 0)
            assert start == total * 3
            total += count
            indices = np.frombuffer(data(g, new, idx), "<u2")[start : total * 3]
            assert len(indices) == 3 * count and indices.max() < e["VertexCount"]
            assert e.get("BaseVertexIndex", 0) + e["VertexCount"] <= len(vtx)
            a0, a1, a2 = (
                vtx["p"][indices.astype(int) + e.get("BaseVertexIndex", 0)]
                .reshape(-1, 3, 3)
                .transpose(1, 0, 2)
            )
            assert np.linalg.norm(np.cross(a1 - a0, a2 - a0), axis=1).min() > 1e-12, m["name"]
        assert total == changes[m["name"]][1]
    for i, (a, c) in enumerate(zip(old["bufferViews"], g["bufferViews"])):
        if c.get("name") in ("BufferViewVertexND", "BufferViewIndexU16"):
            continue
        x, y = a.get("byteOffset", 0), c.get("byteOffset", 0)
        assert a["byteLength"] == c["byteLength"]
        assert b[x : x + a["byteLength"]] == new[y : y + c["byteLength"]], i
    for i, a in enumerate(old["accessors"]):
        if i in changed:
            continue
        v = old["bufferViews"][a["bufferView"]]
        if v.get("name") not in ("BufferViewVertexND", "BufferViewIndexU16"):
            continue
        # Compare all interleaved attributes by checking the complete position records.
        if v.get("byteStride") and a.get("byteOffset", 0) % v["byteStride"]:
            continue
        assert data(old, b, i) == data(g, new, i), i
    for i, n in enumerate(old["nodes"]):
        m = g["nodes"][i]
        if n["name"] in ("RR17_M1A1_Rig", "RR17_M1A1_Crossing"):
            m = {**m, "children": m["children"][: len(n["children"])]}
        assert n == m
    assert len(g["animations"]) == len(old["animations"])
    for a, n in zip(old["animations"], g["animations"], strict=True):
        if a.get("name") == build.TANK + "Hook":
            for k in ("channels", "samplers"):
                assert a[k] == n[k][:32] and len(n[k]) == 56
        else:
            assert a == n
    print("PASS original cockpit, crew, drive, grip and flight data retained", path.name)


def check_geometry(path, low):
    import clearance as c

    g, arr = c.read(path)
    ms = {m["name"]: i for i, m in enumerate(g["meshes"])}
    ns = {m["name"]: m for m in g["nodes"]}

    def mesh(i):
        return np.vstack([t for _, t in c.native_mesh(g, arr, dict(mesh=i), np.eye(3), np.zeros(3))])

    def contact(t, s, tol=0.0002):
        near = ((s.min(1) < t.max((0, 1)) + 0.01) & (s.max(1) > t.min((0, 1)) - 0.01)).all(1)
        return near.any() and any(len(i) for i, _, _ in c.pairs(t, s[near], tol))

    body = np.vstack(
        [
            mesh(i)
            for name, i in ms.items()
            if name == "RR17_M1A1" or name.startswith("RR17_M1A1_Section")
        ]
    )
    if low:
        eyes = mesh(ms[build.TANK + "TowEyes_Geo"])
        for k in (0, 2, 4, 6):
            eye = tank_points(k)[1]
            part = eyes[np.linalg.norm(eyes.mean(1) - eye, axis=1) < 0.24]
            assert contact(part, body), ("lug to hull", k)
        body = np.vstack([body, eyes])
    lines = []
    sockets = mesh(ns[build.TANK + "Straps"]["mesh"])
    for i in range(16):
        toe, eye = tank_points(i)
        run = mesh(ns[build.TANK + "Chain_" + str(i)]["mesh"])
        near = body[np.linalg.norm(body.mean(1) - eye, axis=1) < 0.32]
        assert contact(run, near), ("loose chain at hull", i)
        assert np.linalg.norm(sockets.reshape(-1, 3) - toe, axis=1).min() < 0.031
        # Omit the common cluster of links at each shackle.
        axis = (eye - toe) / np.linalg.norm(eye - toe)
        line = np.linspace(toe, eye - 0.18 * axis, 200)
        assert all(cdist(line, q).min() > 0.049 for q in lines)
        lines.append(line)
    for variant in ("DAP", "SOAR"):
        for slot in (1, 2):
            node = ns[f"RR17_H60_{variant}_{slot}_08"]
            parts = mesh(node["mesh"])
            assert parts[:, :, 1].min() > -0.0005
            import anchors

            for eye, socket in anchors.runs(variant.lower(), slot):
                assert np.linalg.norm(parts.reshape(-1, 3) - eye, axis=1).min() < 0.04
                assert np.linalg.norm(parts.reshape(-1, 3) - socket, axis=1).min() < 0.060
    print("PASS all tank endpoints, separate chain spans and both pairs of Black Hawks", path.name)


def check(src, review):
    stage = review / "stage"
    os.environ.setdefault("C17_CARGO_INPUT", str(src.resolve()))
    manifest = json.loads((review / "changes.json").read_bytes())
    assert set(manifest) == {(build.MODEL / k).as_posix() for k in build.FILES} | {
        build.LAYOUT.as_posix()
    }
    old = json.loads((src / build.LAYOUT).read_bytes())
    new = json.loads((stage / build.LAYOUT).read_bytes())
    for rel, v in manifest.items():
        assert build.sha(src / rel) == v["before"] and build.sha(stage / rel) == v["after"]
    for p, q in zip(old["content"], new["content"], strict=True):
        path = build.PKG / p["path"]
        if path.as_posix() in manifest:
            assert p["path"] == q["path"] and q["size"] == (stage / path).stat().st_size
        else:
            assert p == q
    rules((src / build.XML).read_bytes(), (stage / build.XML).read_bytes())
    info = json.loads((review / "geometry.json").read_bytes())
    assert set(info) == {"C17int.gltf", "C17int_LOD01.gltf"}, "Expected both interior detail levels"
    for name, changes in info.items():
        path = build.MODEL / name
        check_packing(src / path, stage / path, changes)
        check_geometry(stage / path, "LOD01" in name)
    print("PASS six-file review delta and all unrelated layout entries")


if __name__ == "__main__":
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("source", type=Path)
    p.add_argument("review", type=Path)
    args = p.parse_args()
    if not __debug__:
        raise RuntimeError("Assertions required")
    check(args.source, args.review)
