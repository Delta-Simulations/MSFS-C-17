"""Validate appended VTX2 data, preserved wheels, control rods and gear tracks."""

import json

import contour
import finish
import numpy as np
from angle import DOORS, endpin, keys
from model import MODELS, ROOT, SOURCE, STAGE, Model, transform, unit
from pack import OFF, sha


def files():
    change = json.loads((ROOT / "changes.json").read_bytes())
    assert len(change) == 2 * len(MODELS) + 1
    assert set(change) == {p.relative_to(STAGE).as_posix() for p in STAGE.rglob("*") if p.is_file()}
    layout = json.loads((STAGE / "layout.json").read_bytes())
    before = json.loads((SOURCE / "layout.json").read_bytes())
    assert len(layout["content"]) == len(before["content"])
    for path, val in change.items():
        assert sha(SOURCE / path) == val["before"] and sha(STAGE / path) == val["after"], path

    for a, b in zip(before["content"], layout["content"]):
        assert a["path"] == b["path"]
        path = b["path"]
        if path in change:
            st = (STAGE / path).stat()
            assert (
                b["size"] == st.st_size and b["date"] == st.st_mtime_ns // 100 + 116444736000000000
            )
        else:
            assert a == b
    print("PASS baseline and delta hashes, all", len(layout["content"]), "layout entries")


def check_mesh(m, b, j):
    mesh = m.mesh(j)
    g = m.g
    v, t, mat = m.unpack(j)
    material = m.material("RR17_BAY")
    added = j >= len(b.nodes)
    view = len(b.g["bufferViews"])
    assert len(v) < 65536 and t.size <= 65535 and t.min() >= 0 and t.max() < len(v)
    start = 0
    for p in mesh["primitives"]:
        ext = p["extras"]["ASOBO_primitive"]
        assert p["mode"] == 4 and ext["VertexType"] == "VTX" and ext["VertexVersion"] == 2
        assert start == ext.get("StartIndex", 0)
        start += ext["PrimitiveCount"] * 3
        for k, idx in p["attributes"].items():
            a = g["accessors"][idx]
            assert a["bufferView"] == view and a["count"] == len(v)
            assert a["byteOffset"] % 36 == OFF[k]
            assert a["byteOffset"] - OFF[k] + len(v) * 36 <= g["bufferViews"][view]["byteLength"]
            if k == "POSITION":
                assert np.array_equal(a["min"], v["p"].min(0)) and np.array_equal(
                    a["max"], v["p"].max(0)
                )
        a = g["accessors"][p["indices"]]
        assert a["bufferView"] == view + 1 and a["count"] == t.size and a["byteOffset"] % 4 == 0
        assert a["byteOffset"] + t.size * 2 <= g["bufferViews"][view + 1]["byteLength"]
    assert start == t.size
    if not added:
        old, tri, orig = b.unpack(j)
        if j == 91:
            assert np.array_equal(v, contour.form(b, j, old))
            assert np.array_equal(t, tri) and np.array_equal(mat, orig)
            return 0
        if j in finish.DOORS:
            keep, take = finish.door_groups(b, j)
            formed = contour.form(b, j, old)
            assert v[: len(old)].tobytes() == formed.tobytes()
            assert np.array_equal(t[mat == 2], tri[keep])
            keep = np.vstack([tri[keep], tri[orig == material], tri[take]])
            assert np.array_equal(v["p"][t], formed["p"][keep])
            t = t[t.min(1) >= len(old)]
        else:
            assert np.all(mat == material)
            for k in ("p", "n"):
                assert np.array_equal(v[k][t], old[k][tri])
    else:
        name = m.nodes[j]["name"]
        assert (
            name.startswith("RR17_D2_")
            and name == mesh["name"] == m.nodes[j]["extensions"]["ASOBO_unique_id"]["id"]
        )
        if name.split("_")[-1].isdigit():
            assert int(name.split("_")[-1]) == m.parents[j]
        else:
            assert j in g["scenes"][g["scene"]]["nodes"] and j not in m.parents
        assert np.all(mat == material)
        a, c, d = v["p"][t].astype(float).transpose(1, 0, 2)
        fn = np.cross(c - a, d - a)
        assert np.min(np.linalg.norm(fn, axis=1)) > 1e-11
        assert (unit(fn) * v["n"][t][:, :, :3].mean(1)).sum(1).min() > 30
    uv = v["uv"][t].astype(float)
    assert np.isfinite(uv).all() and uv.min() >= 0 and uv.max() <= 1
    assert (np.ptp(np.floor(4 * uv), axis=1) == 0).all()
    assert np.min(abs(np.linalg.det(uv[:, 1:] - uv[:, :1]))) > 1e-12
    verts = v[np.unique(t)]
    assert np.isfinite(verts["p"]).all()
    n, u = [verts[k][:, :3] / 127.0 for k in ("n", "t")]
    assert max(abs(np.linalg.norm(z, axis=1) - 1).max() for z in [n, u]) < 0.016
    assert abs((n * u).sum(1)).max() < 0.025
    return len(t) if added else 0


def check(name):
    b = Model(SOURCE, name)
    m = Model(STAGE, name)
    g = m.g
    h = b.g
    assert m.b.startswith(b.b) and len(m.b) == g["buffers"][0]["byteLength"]
    assert len(m.nodes) == len(b.nodes) + 46 and len({n["name"] for n in m.nodes}) == len(m.nodes)
    assert len(g["meshes"]) == len(h["meshes"]) + 46
    for k in (
        "asset",
        "images",
        "textures",
        "materials",
        "scene",
        "extensionsUsed",
        "extensionsRequired",
        "samplers",
    ):
        assert g[k] == h[k], k
    nv = len(h["bufferViews"])
    assert h["bufferViews"] == g["bufferViews"][:nv]
    end = len(b.b)
    for a in g["bufferViews"][nv:]:
        assert a["byteOffset"] == end and end % 4 == 0
        end += a["byteLength"]
    assert end == len(m.b)
    for j, s in enumerate(b.nodes):
        d = dict(m.nodes[j])
        kids = [t for t in d.pop("children", []) if t < len(b.nodes)]
        if "children" in s:
            d["children"] = kids
        else:
            assert not kids
        assert d == s
    affected = {m.nodes[j]["mesh"] for j in [91, *finish.IDS]}
    changed = set()
    for j, me in enumerate(h["meshes"]):
        if j not in affected:
            assert me == g["meshes"][j]
            for p in me["primitives"]:
                for k in list(p["attributes"].values()) + [p["indices"]]:
                    assert h["accessors"][k] == g["accessors"][k]
        else:
            for p in me["primitives"]:
                changed.update([*p["attributes"].values(), p["indices"]])
    total = sum(check_mesh(m, b, j) for j in [91, *finish.IDS, *range(len(b.nodes), len(m.nodes))])
    assert total == 80746
    expected = keys(b)
    for before, after in zip(h["animations"], g["animations"], strict=True):
        if after["name"] not in ("l_gear", "r_gear"):
            assert before == after
            continue
        assert (
            after["channels"][:-1] == before["channels"]
            and after["samplers"][:-1] == before["samplers"]
        )
        for c in after["channels"]:
            id = c["target"]["node"], c["target"]["path"]
            s = after["samplers"][c["sampler"]]
            if id in expected:
                a = expected.pop(id)
                assert np.array_equal(m.arr(s["output"], "<f4", a.shape[1]), a)
                if id[1] == "rotation":
                    changed.add(s["output"])
                else:
                    assert a.min() > 0.8 and a.max() < 1.01
    assert not expected
    assert all(a == g["accessors"][i] for i, a in enumerate(h["accessors"]) if i not in changed)

    def heading(v):
        return np.degrees(np.arctan2(v[1], v[0]))

    err = 0
    for door, rod in DOORS:
        pin = endpin(b, rod)
        for frame in range(201):
            w = m.pose(frame)
            o = b.pose(frame)
            if frame <= 54:
                assert np.allclose(w(door), o(door)) and np.allclose(w(rod), o(rod))
            # Check the actual stop angles on both sides, independently of the key builder.
            old_axis = o(door)[:3, 0]
            new_axis = w(door)[:3, 0]

            delta = (heading(new_axis) - heading(old_axis) + 180) % 360 - 180
            if frame >= 100:
                assert abs(delta - (-28.5 if door == 355 else 28.5)) < 0.001
            for z in (0, -124.66):
                pin[1] = z
                err = max(err, np.linalg.norm(transform(pin, w(rod)) - transform(pin, o(rod))))
        w = m.pose(184)
        lo = m.geo(door, w)[0][:, 1].min()
        hub = w(482 if door == 355 else 511)[1, 3]
        assert 0.075 < (lo - hub) / 1.157 < 0.13 and 0.59 < lo + 3.735 < 0.63
    assert err < 0.00001
    print(
        "PASS",
        name,
        len(finish.IDS),
        "remapped surfaces,",
        total,
        "new triangles, original wheels and livery preserved, max rod target drift",
        round(err * 1000, 5),
        "mm",
    )


if __name__ == "__main__":
    if not __debug__:
        raise RuntimeError("Use Python with assertions enabled")
    files()
    for name in MODELS:
        check(name)
