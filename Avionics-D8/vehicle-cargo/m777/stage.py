"""Build the optional six-M777A2 review layer from an offline restraint snapshot."""

import argparse
import json
import os
import re
import xml.etree.ElementTree as ET
from pathlib import Path

import tablet
from kit import HERE, PREFIX, STEMS, TEX, Interior, extend, sha

PKG = Path("deltasimulations-c17")
AIR = PKG / "SimObjects/Airplanes/C17"
MODEL = AIR / "model"
EFB = PKG / "html_ui/Pages/VCockpit/Instruments/C17/C17EFB/template.html"
LAY = PKG / "layout.json"
XML = MODEL / "C17INT.xml"
INPUT = Path(os.environ["C17_CARGO_INPUT"]).resolve(strict=True)
SRC = INPUT / "baseline"

# Pin the previous stage's binaries and controls. Unrelated layout rows and build
# timestamps vary by installation, so check that file by path, size and round trip.
BASE = {
    MODEL / "C17int.gltf": "73447a6592060ee14526d438173d0dbe6d97bb6c63162c4f9cd48167ad08fe60",
    MODEL / "RR17Cockpit.bin": "676aa28cbe79ee5d0f380d451849eabdeaaf6631ede7c9461bf3a718c491c452",
    MODEL / "C17int_LOD01.gltf": "601162dd26a3494b1dfba86ba7e1824cc68e25c598e317fef09e6623bf91e23f",
    MODEL / "C17int_LOD01.bin": "4e29d5afb50cc405d0572ba91139ac92f325e184a6a163c1b92767c001eeb804",
    XML: "919569cf51a251776871057f6efcf3f22f2d3806df9882000442a8d66db04815",
    EFB: tablet.BASELINE,
    LAY: sha(SRC / LAY),
}

# Keep the EFB and ASOBO visibility expressions on the same reservation.
GATE = (
    f"(L:RR17_H60_LOAD, number) {tablet.KIND} == (L:RR17_M1_ACTIVE, bool) ! and"
    f" (A:PAYLOAD STATION WEIGHT:3, pounds) {tablet.STATION_LB} - abs 1 &lt; and"
    f" (A:PAYLOAD STATION WEIGHT:4, pounds) {tablet.STATION_LB} - abs 1 &lt; and"
)


def xml_patch(source, names):
    """Show all six sets together and clear the six banks of four tensioners."""
    xml = source.decode("utf-8")
    marker = "<!-- /RR17 M1A1 cargo -->"
    if PREFIX in xml or xml.count(marker) != 1 or len(names) != 18 or len(set(names)) != 18:
        raise ValueError("Expected the rack build and six unique body, stand and chain sets")
    insert = "\r\n".join(
        f'    <Component ID="{name}" Node="{name}">\r\n'
        '      <UseTemplate Name="ASOBO_GT_Visibility">\r\n'
        f"        <VISIBILITY_CODE>{GATE}</VISIBILITY_CODE>\r\n"
        "      </UseTemplate>\r\n"
        "    </Component>"
        for name in names
    )
    xml = xml.replace(marker, marker + "\r\n" + insert)
    banks = (
        r'(<Component ID="RR17_Stow_Bank[1-6]" [^>]*>\s*<UseTemplate [^>]+>\s*'
        r"<VISIBILITY_CODE>[^<]*) !</VISIBILITY_CODE>"
    )
    xml, count = re.subn(banks, lambda m: f"{m[1]} {GATE} or !</VISIBILITY_CODE>", xml)
    if count != 6:
        raise ValueError("Expected all six original rack visibility expressions")
    ET.fromstring(xml)
    return xml.encode("utf-8")


def dump(obj):
    return json.dumps(obj, separators=(",", ":"), allow_nan=False, ensure_ascii=False).encode()


def snapshot():
    layout = json.loads((SRC / LAY).read_bytes())
    entries = layout["content"]
    catalog = {e["path"]: e for e in entries}
    paths = {key.casefold() for key in catalog}
    if len(paths) != len(entries):
        raise ValueError("Duplicate layout paths")
    for path, digest in BASE.items():
        file = SRC / path
        if file.resolve() != file or sha(file) != digest:
            raise ValueError(f"Expected the chain and rack build for {path}")
        if path != LAY:
            row = catalog[path.relative_to(PKG).as_posix()]
            if row["size"] != file.stat().st_size:
                raise ValueError(f"Stale layout size for {path}")
    pictures = []
    for stem in STEMS:
        for kind in ("ALBD", "COMP", "NORM"):
            for suffix in ("", ".json"):
                name = f"{stem}_{kind}.PNG.DDS{suffix}"
                file = TEX / name
                path = AIR / "Texture" / name
                if not file.is_file() or file.resolve() != file:
                    raise ValueError(
                        f"Missing or redirected texture input {name}. Run kit.py --textures"
                    )
                if path.relative_to(PKG).as_posix().casefold() in paths or (SRC / path).exists():
                    raise ValueError(f"Unexpected M777 asset in baseline {path}")
                pictures.append(file)
    return layout, catalog, sorted(pictures)


def build(out):
    if not __debug__:
        raise RuntimeError("Run with Python assertions enabled")
    out = out.resolve()
    if out.exists() or out.is_relative_to(INPUT) or out.is_relative_to(HERE.parents[2]):
        raise ValueError("Choose a new output directory outside the repository and input tree")
    layout, catalog, pictures = snapshot()
    stage = out / "stage"
    out.mkdir(parents=True)
    changes = {}

    def write(path, content):
        file = stage / path
        file.parent.mkdir(parents=True, exist_ok=True)
        with file.open("xb") as f:
            f.write(content if isinstance(content, (bytes, bytearray)) else dump(content))
        if path != LAY:
            rel = path.relative_to(PKG).as_posix()
            if path not in BASE:
                catalog[rel] = {"path": rel}
                layout["content"].append(catalog[rel])
            st = file.stat()
            catalog[rel].update(size=st.st_size, date=st.st_mtime_ns // 100 + 116444736000000000)
        after = sha(file)
        assert after != BASE.get(path)
        changes[path.as_posix()] = {"before": BASE.get(path), "after": after}

    for pic in pictures:
        write(AIR / "Texture" / pic.name, pic.read_bytes())
    geometry = {}
    nodes = None
    for low, name in enumerate(("C17int.gltf", "C17int_LOD01.gltf")):
        plane = Interior(SRC / MODEL / name, low)
        keys = extend(plane)
        if nodes is not None:
            assert keys == nodes
        nodes = keys
        write(MODEL / plane.g["buffers"][0]["uri"], plane.finish())
        write(MODEL / name, plane.g)
        geometry[name] = plane.stats
        print(name, len(keys), "new visibility nodes")
        del plane
    write(XML, xml_patch((SRC / XML).read_bytes(), nodes))
    write(EFB, tablet.patch((SRC / EFB).read_bytes()))
    write(LAY, layout)
    assert len(changes) == 19 and all(sha(SRC / p) == h for p, h in BASE.items())
    (out / "changes.json").write_bytes(dump(changes))
    (out / "geometry.json").write_bytes(dump(geometry))
    print("Wrote offline review files to", out)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("output", type=Path, help="New offline review directory")
    build(parser.parse_args().output)
