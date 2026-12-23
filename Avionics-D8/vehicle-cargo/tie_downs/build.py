"""Assemble the optional C-17 interior delta into a new offline review directory."""

import argparse
import hashlib
import json
import xml.etree.ElementTree as ET
from pathlib import Path

import assembly as a
import racks
from native_mesh import Interior

PKG = Path("deltasimulations-c17")
MODEL = PKG / "SimObjects/Airplanes/C17/model"
XML = MODEL / "C17INT.xml"
LAYOUT = PKG / "layout.json"
PREFIX = "RR17_Stow_"
TANK = "RR17_M1A1_"
FILES = {
    "C17int.gltf": "87d81b0c9fb2db068fe44bb00ea4ef3c769718e9740ca78a651a97e1bd42c054",
    "RR17Cockpit.bin": "cdcfb1410b6c9c4ccf4c0b3632a3fd5e6125b7cd04862acd2c03e2bb2167734f",
    "C17int_LOD01.gltf": "0b6085c06a168ccedbfbf72baa00b299c4efaa120ba6297b95af0b78f4f2589f",
    "C17int_LOD01.bin": "ed7b5580d42702e5c926882cee96aacb858efa828b2f72aa40e7f93e1da4ee34",
    "C17INT.xml": "c4ea05d953b16a31eacd53d8c673d2c62e62b5daff7ab09546adb9351253c8a6",
}


def sha(p):
    return hashlib.sha256(p.read_bytes()).hexdigest()


def save(p, obj):
    p.parent.mkdir(parents=True, exist_ok=True)
    if not isinstance(obj, (bytes, bytearray)):
        obj = json.dumps(obj, ensure_ascii=False, allow_nan=False, separators=(",", ":")).encode()
    with p.open("xb") as f:
        f.write(obj)


def rack_rules(xml):
    """Reuse the aircraft visibility predicates, including weight readback and Quick Unload."""
    root = ET.fromstring(xml)

    def gate(node):
        (item,) = [x for x in root.iter("Component") if x.get("Node") == node]
        return " ".join(item.find(".//VISIBILITY_CODE").text.split())

    hawk = gate("RR17_H60_DAP_1_00") + " " + gate("RR17_H60_SOAR_1_00") + " or"
    tank = gate(TANK + "Rig")
    trucks = gate("RR17_HMV_Locks")
    mixed = "(L:RR17_M1_MIX, number) 1 =="
    clock = "(L:RR17_M1_CREW, number) 62 * 32 /"
    out = {}
    for i in range(6):
        if i < 2:
            on_truck = f"{trucks} (L:RR17_M1_SEC, number) {140 + 13 * i} >= and"
        else:
            on_truck = "0"

        # The truck crews have already taken banks 1 and 2 when the tank arrives.
        def drawn(j):
            return f"{clock} {(20, 26, 50, 56)[j]} >=" if 0 <= j < 4 else "0"

        aboard = f"{tank} {mixed} {drawn(i - 2)} and {mixed} ! {drawn(i)} and or and"
        out[PREFIX + "Bank" + str(i + 1)] = f"{hawk} {on_truck} or {aboard} or !"
    return out


def visibility(xml):
    marker = b"<!-- /RR17 M1A1 cargo -->"
    assert xml.count(marker) == 1 and PREFIX.encode() not in xml
    sections = []
    for name, rule in rack_rules(xml).items():
        code = rule.replace("<", "&lt;").replace(">", "&gt;")
        sections.extend(
            [
                f'    <Component ID="{name}" Node="{name}">',
                '      <UseTemplate Name="ASOBO_GT_Visibility">',
                f"        <VISIBILITY_CODE>{code}</VISIBILITY_CODE>",
                "      </UseTemplate>",
                "    </Component>",
            ]
        )
    result = xml.replace(marker, marker + b"\r\n" + "\r\n".join(sections).encode())
    assert (
        len(
            [x for x in ET.fromstring(result).iter("Component") if x.get("Node", "").startswith(PREFIX)]
        )
        == 6
    )
    return result


def extend(n):
    low = n.lod
    n.mesh(TANK + "Straps_Geo", a.tank_fixed(low))
    rig = n.index[TANK + "Rig"]
    (clip,) = [c for c in n.g["animations"] if c.get("name") == TANK + "Hook"]
    assert len(clip["channels"]) == len(clip["samplers"]) == 32
    n.clock = clip["samplers"][0]["input"]
    assert n.g["accessors"][n.clock]["count"] == 401
    for i in range(16):
        name = TANK + "Chain_" + str(i)
        mid = n.mesh(name + "_Geo", a.tank_chain(i, low), new=i >= 8)
        if i >= 8:
            node = n.node(name, rig, mesh=mid)
            for path, x in zip(("translation", "rotation", "scale"), a.poses(i), strict=True):
                n.channel(clip, node, path, x)
        elif i % 2:
            # Retain the grip trajectory and transverse pivot of each worker.
            n.mesh(TANK + f"Lever_{i}_Geo", a.arm(i, low))
    assert len(clip["channels"]) == 56
    for kind, rows in a.trucks(low):
        n.mesh("RR17_HMV_lock_" + kind, rows)
    for variant in ("dap", "soar"):
        for slot in (1, 2):
            name = f"RR17_H60_{variant.upper()}TIEDOWN{slot}_Geo00"
            n.mesh(name, a.hawk(variant, slot, low))
    for tag, rows in racks.groups(low):
        name = PREFIX + tag
        n.node(name, mesh=n.mesh(name + "_Geo", rows, new=True))
    if low:
        name = TANK + "TowEyes"
        n.node(name, n.index[TANK + "Crossing"], mesh=n.mesh(name + "_Geo", a.far_eyes(), new=True))
    assert len(n.touched) == 36 + int(low)


def build(source, out):
    if not __debug__:
        raise RuntimeError("Assertions must be enabled")
    source = source.resolve(strict=True)
    out = out.resolve()
    if out.exists() or out.is_relative_to(source) or out.is_relative_to(a.CARGO.parents[1]):
        raise ValueError("Choose a new review directory outside the source and repository")
    base = {MODEL / name: h for name, h in FILES.items()}
    base[LAYOUT] = sha(source / LAYOUT)
    layout = json.loads((source / LAYOUT).read_bytes())
    catalog = {r["path"]: r for r in layout["content"]}
    assert len(catalog) == len(layout["content"])
    for rel, h in base.items():
        f = source / rel
        if f.resolve() != f or sha(f) != h:
            raise ValueError("Unexpected optimized input " + str(rel))
        if rel != LAYOUT:
            assert catalog[rel.relative_to(PKG).as_posix()]["size"] == f.stat().st_size
    out.mkdir(parents=True)
    stage = out / "stage"
    report = {}
    for low, name in enumerate(("C17int.gltf", "C17int_LOD01.gltf")):
        n = Interior(source / MODEL / name, low)
        extend(n)
        buf = n.finish()
        save(stage / MODEL / n.g["buffers"][0]["uri"], buf)
        save(stage / MODEL / name, n.g)
        report[name] = n.stats
        print(name, "edited mesh triangles", n.before, "->", n.after, "binder channels", 56, flush=True)
        del n, buf
    save(stage / XML, visibility((source / XML).read_bytes()))
    for rel in base:
        if rel != LAYOUT:
            st = (stage / rel).stat()
            catalog[rel.relative_to(PKG).as_posix()].update(
                size=st.st_size, date=116444736000000000 + st.st_mtime_ns // 100
            )
    save(stage / LAYOUT, layout)
    delta = {}
    for rel, h in base.items():
        assert sha(source / rel) == h and sha(stage / rel) != h
        delta[rel.as_posix()] = {"before": h, "after": sha(stage / rel)}
    save(out / "geometry.json", report)
    save(out / "changes.json", delta)
    print("Wrote offline stage", out)


if __name__ == "__main__":
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("source", type=Path, help="Offline directory containing deltasimulations-c17")
    p.add_argument("output", type=Path, help="New review directory")
    opts = p.parse_args()
    build(opts.source, opts.output)
