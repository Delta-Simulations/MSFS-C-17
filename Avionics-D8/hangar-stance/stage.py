"""Stage the C-17 menu stance for an exact Gear Bay 02 fixture. Never modifies input."""
import argparse
import hashlib
import json
from pathlib import Path
import re
from xml.etree import ElementTree

AIR = Path("SimObjects/Airplanes/C17")
CFG = AIR / "flight_model.cfg"
MODELS = [AIR / x for x in ("model/C17.xml", "MODEL.RR17_3292/C17_3292.xml", "MODEL.RR17_9207/C17_9207.xml")]
MENU = "(A:PLANE IN PARKING STATE, Bool) (A:CAMERA STATE, Enum) 11 == or (A:CAMERA STATE, Enum) 12 == or (A:CAMERA STATE, Enum) 19 == or"


def digest(raw):
    return hashlib.sha256(raw).hexdigest().upper()


def patch_xml(raw):
    source = raw.decode("utf-8")
    for i, (side, key, pose) in enumerate(zip(("Center", "Left", "Right"), "clr", (84, 98, 98))):
        pattern = rf'<UseTemplate Name="ASOBO_GEAR_{side}_Template">\s*<ANIM_NAME>{key}_gear</ANIM_NAME>\s*</UseTemplate>'
        body = ["<UseTemplate Name=\"ASOBO_GT_Anim_Code\">", f"<ANIM_NAME>{key}_gear</ANIM_NAME>",
                "<ANIM_LENGTH>100</ANIM_LENGTH>",
                f"<ANIM_CODE>{MENU} if{{ {pose} }} els{{ (A:GEAR ANIMATION POSITION:{i}, Percent) }}</ANIM_CODE>"]
        patch = "\r\n\t\t\t\t".join(body) + "\r\n\t\t\t</UseTemplate>"
        source, count = re.subn(pattern, patch, source)
        if count != 1:
            raise ValueError(f"Expected one stock {side} gear behavior, got {count}")
    ElementTree.fromstring(source)
    return source.encode("utf-8")


def stage(root, target):
    root, target = root.resolve(strict=True), target.resolve()
    if target.exists() or target.is_relative_to(root) or root.is_relative_to(target):
        raise ValueError("Use an empty new output folder separate from the input copy")
    expected = json.loads(Path(__file__).with_name("fixture-hashes.json").read_text())
    changes = {}
    for p in [CFG, *MODELS]:
        src = (root / p).resolve(strict=True)
        data = src.read_bytes()
        if not src.is_relative_to(root) or digest(data) != expected[p.as_posix()]["before"]:
            raise ValueError(f"Unsupported baseline: {p}")
        if p == CFG:
            old = b"static_cg_height =10.9\r\n"
            if data.count(old) != 1 or b"static_pitch =0\r\n" not in data:
                raise ValueError("Expected exact unchanged static-pitch baseline")
            out = data.replace(old, b"static_cg_height =12.08\r\n")
        else:
            out = patch_xml(data)
        if digest(out) != expected[p.as_posix()]["after"]:
            raise ValueError(f"Unexpected result: {p}")
        changes[p.as_posix()] = out
    layout_src = (root / "layout.json").resolve(strict=True)
    if not layout_src.is_relative_to(root):
        raise ValueError("Input layout resolves outside the fixture")
    layout = json.loads(layout_src.read_bytes())
    hits = [x["path"] for x in layout["content"] if x["path"] in changes]
    if sorted(hits) != sorted(changes):
        raise ValueError("Missing or duplicate layout entries")
    for name, content in changes.items():
        out = target / name
        out.parent.mkdir(parents=True, exist_ok=True)
        out.write_bytes(content)
    for row in layout["content"]:
        if row["path"] in changes:
            f = target / row["path"]
            row.update(size=f.stat().st_size, date=f.stat().st_mtime_ns // 100 + 116444736000000000)
    (target / "layout.json").write_text(json.dumps(layout, indent=2), encoding="utf-8")
    print("PASS exact four installed-fix payload hashes; updated four layout rows in staged output.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("input_copy", type=Path)
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    stage(args.input_copy, args.output)