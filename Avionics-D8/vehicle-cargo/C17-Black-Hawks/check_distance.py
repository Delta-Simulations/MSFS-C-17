"""Inspect the two staged cargo LODs and test each distant restraint against its airframe."""
from collections import Counter

import numpy as np

import clearance as c
import restraints
import ship


def check_attachments(model, variant, slot):
    g, arr = model
    prefix = f"RR17_H60_{variant.upper()}_{slot}_"
    body = []
    for node in g["nodes"]:
        if not node["name"].startswith(prefix):
            continue
        # Inspect the packed, reduced skin in helicopter-local coordinates.
        for material, triangles in c.native_mesh(g, arr, node, np.eye(3), np.zeros(3)):
            if int(material.rsplit("Mat", 1)[1]) < 200:
                body.append((material, triangles))
    tri, ids, labels = c.join(body)
    lo, hi = tri.min(1), tri.max(1)
    counts = Counter()
    for name, _, points, faces, _, _ in restraints.parts(variant, slot, low=True):
        counts[name] += 1
        if name not in ("Lug", "Boom hook"):
            continue
        near = ((lo < points.max(0) + .03) & (hi > points.min(0) - .03)).all(1)
        assert near.any(), (variant, slot, name)
        part = points[faces]
        contact = any((d <= 1e-6).any() for _, _, d in c.pairs(part, tri[near], .00001))
        if name == "Lug":
            assert contact, (variant, slot, name)
        else:
            assert not contact, (variant, slot, name)
            gap, who = c.distance(c.join([(name, part)]), (tri[near], ids[near], labels))
            assert gap < .001 and who[1] == "RR17_H60_Mat036", (variant, slot, gap, who)
    assert (counts["Lug"], counts["Boom hook"], counts["Chain"]) == (10, 2, 12)


def check():
    levels = [c.read(ship.STAGE / model) for model, _ in ship.PAIRS]
    maps = [{n["name"]: n for n in g["nodes"] if n["name"].startswith("RR17_H60_")}
            for g, _ in levels]
    assert len(maps[0]) == 36 and maps[0].keys() == maps[1].keys()
    for name, node in maps[0].items():
        for key in ("translation", "rotation", "scale"):
            assert node.get(key) == maps[1][name].get(key), (key, name)
    for variant in ("dap", "soar"):
        counts = []
        for (g, _), nodes in zip(levels, maps):
            # Each visible instance contributes triangles even if the mesh is shared.
            counts.append(sum(p["extras"]["ASOBO_primitive"]["PrimitiveCount"]
                              for name, node in nodes.items()
                              if name.startswith(f"RR17_H60_{variant.upper()}_")
                              for p in g["meshes"][node["mesh"]]["primitives"]))
        assert 0 < counts[1] <= .15 * counts[0], (variant, counts)
        for slot in (1, 2):
            check_attachments(levels[1], variant, slot)
        print("PASS", variant, "near and far triangles", counts, "24 distance chains")


if __name__ == "__main__":
    check()
