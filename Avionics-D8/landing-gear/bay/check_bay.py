"""Read-only checks on the final MSFS gear bay assets against the wheel build."""

import numpy as np
from doors import PANELS
from model import MODELS, SOURCE, STAGE, Model, transform, unit

revised = [73, 91, *PANELS]


def fixed_nodes(m):
    first = len(m.nodes)
    return {
        first: [480, 482, 493, 495],
        first + 2: [509, 511, 522, 524],
        first + 1: [54],
        first + 3: [54],
    }


def validate(m, g):
    before = m.g
    after = g.g
    fixed = fixed_nodes(m)
    material = len(before["materials"])
    assert len(g.nodes) == len(m.nodes) + 4
    for k in ("nodes", "materials", "images", "textures", "bufferViews"):
        assert before[k] == after[k][: len(before[k])], k
    for k in ("animations", "scene", "asset"):
        assert before[k] == after[k], k
    assert g.b.startswith(m.b) and len(g.b) == after["buffers"][0]["byteLength"]
    assert after["scenes"][after["scene"]]["nodes"] == before["scenes"][before["scene"]][
        "nodes"
    ] + sorted(fixed)
    assert (
        len(after["materials"]) == material + 1
        and after["materials"][material]["name"] == "RR17_BAY"
    )
    mid = {m.nodes[i]["mesh"] for i in revised}
    assert len(mid) == 10 and {i for i, n in enumerate(m.nodes) if n.get("mesh") in mid} == set(
        revised
    )
    changes = {i for i, (a, b) in enumerate(zip(before["accessors"], after["accessors"])) if a != b}
    assert len(changes) == 70
    for j, mesh in enumerate(before["meshes"]):
        if j not in mid:
            assert mesh == after["meshes"][j]
            for prim in mesh["primitives"]:
                assert not changes.intersection([prim.get("indices"), *prim["attributes"].values()])
    extra = 0
    for i in revised + list(fixed):
        v, t, mt = g.unpack(i)
        assert t.min() >= 0 and t.max() < len(v)
        offset = 0
        for prim in g.mesh(i)["primitives"]:
            info = prim["extras"]["ASOBO_primitive"]
            assert info.get("StartIndex", 0) == offset
            offset += info["PrimitiveCount"] * 3
            pos = after["accessors"][prim["attributes"]["POSITION"]]
            for op in ("min", "max"):
                assert np.array_equal(getattr(v["p"], op)(0), pos[op])
        assert offset == t.size
        if i in revised:
            vo, to, mo = m.unpack(i)
            assert v[: len(vo)].tobytes() == vo.tobytes()
            assert set(mt) == {2, material} and set(mo) == {2}

            # Every original triangle must keep its position and winding.
            def keys(points):
                return sorted(row.tobytes() for row in points)

            assert keys(vo["p"][to]) == keys(v["p"][t[: len(to)]])
            extra += len(t) - len(to)
        else:
            assert set(mt) == {material} and g.nodes[i]["name"].startswith("RR17_BAY_")
            extra += len(t)
        f = t[mt == material]
        p = v["p"].astype(float)[f]
        n = v["n"][:, :3].astype(float)[f].mean(1)
        norm = np.cross(p[:, 1] - p[:, 0], p[:, 2] - p[:, 0])
        assert (np.sum(unit(norm) * unit(n), 1) > 0.38).all()
        uv = v["uv"].astype(float)[f]
        assert np.isfinite(uv).all() and uv.min() > 0 and uv.max() < 1
        assert (np.abs(np.linalg.det(uv[:, 1:] - uv[:, :1])) > 0).all(), i
        assert (np.ptp(np.floor(uv * 4), axis=1) == 0).all()
    print(
        "PASS",
        g.file.name,
        "added triangles",
        extra,
        "original skin, animations, wheels, material boundaries, UV area and winding",
    )


def sweep(m, g):
    fixed = fixed_nodes(m)
    pts = {}
    for i in fixed:
        p, n, t, u, mt = g.geo(i, g.pose(0))
        pts[i] = np.vstack([p, p[t].mean(1)])
    for frame in range(201):
        W = m.pose(frame)
        for i, wh in fixed.items():
            for j in wh:
                ax = int(j != 54)
                q = transform(pts[i], np.linalg.inv(W(j)))
                centers = (
                    [-0.36055, 0.36055]
                    if not ax
                    else [0, 0.882743 * (1 if j < 509 else -1)]
                    if j in (482, 495, 511, 524)
                    else [0]
                )
                near = np.min(abs(q[:, ax, None] - centers), axis=1) < (0.223 if not ax else 0.254)
                if not near.any():
                    continue
                r = np.linalg.norm(np.delete(q[near], ax, axis=1), axis=1)
                assert r.min() >= (0.50754 if not ax else 0.57855), (i, j, frame, r.min())
    print(
        "PASS 201 gear poses. No sampled fixed hardware vertices or triangle centroids inside tire cylinders."
    )


if __name__ == "__main__":
    for fn in MODELS:
        validate(Model(SOURCE, fn), Model(STAGE, fn))
    sweep(Model(), Model(STAGE))
