"""Prepare the static C-17 pose alongside the generated gear files."""

import re
import xml.etree.ElementTree as ET
from pathlib import Path

HEIGHT_FT = 12.08
POSE = (84, 98, 98)
DISPLAY = (
    "(A:PLANE IN PARKING STATE, Bool) (A:CAMERA STATE, Enum) 11 == or "
    "(A:CAMERA STATE, Enum) 12 == or (A:CAMERA STATE, Enum) 19 == or"
)


def height(raw):
    """Change only the stock value in the contact points section."""
    sections = list(re.finditer(rb"(?ims)^\[CONTACT_POINTS\][^\n]*\n(.*?)(?=^\[|\Z)", raw))
    if len(sections) != 1:
        raise ValueError("Expected one CONTACT_POINTS section")
    section = sections[0]

    def setting(key, expected):
        expr = rb"(?im)^" + key + rb"[ \t]*=[ \t]*([^;\r\n]+)"
        matches = list(re.finditer(expr, section[1]))
        if len(matches) != 1 or float(matches[0][1]) != expected:
            raise ValueError(f"Check the existing {key.decode()} before changing the gear pose")
        return matches[0]

    setting(b"static_pitch", 0)
    current = setting(b"static_cg_height", 10.9)
    start = section.start(1) + current.start(1)
    end = start + len(current[1].rstrip())
    return raw[:start] + str(HEIGHT_FT).encode() + raw[end:]


def behavior(raw):
    """Preserve XML comments, other templates, line endings and the original encoding."""
    text = raw.decode("utf8")
    newline = "\r\n" if "\r\n" in text else "\n"
    old = ET.fromstring(raw)
    for i, (side, key, pct) in enumerate(
        zip(("Center", "Left", "Right"), "clr", POSE, strict=True)
    ):
        pattern = (
            rf'<UseTemplate Name="ASOBO_GEAR_{side}_Template">\s*'
            rf"<ANIM_NAME>{key}_gear</ANIM_NAME>\s*</UseTemplate>"
        )
        code = f"{DISPLAY} if{{ {pct} }} els{{ (A:GEAR ANIMATION POSITION:{i}, Percent) }}"
        replacement = (
            (newline + "\t\t\t\t").join(
                [
                    '<UseTemplate Name="ASOBO_GT_Anim_Code">',
                    f"<ANIM_NAME>{key}_gear</ANIM_NAME>",
                    "<ANIM_LENGTH>100</ANIM_LENGTH>",
                    f"<ANIM_CODE>{code}</ANIM_CODE>",
                ]
            )
            + newline
            + "\t\t\t</UseTemplate>"
        )
        text, count = re.subn(pattern, replacement, text)
        if count != 1:
            raise ValueError(f"Expected one original {side} gear template")
    result = text.encode("utf8")
    new = ET.fromstring(result)
    for doc in (old, new):
        parent = doc.find('.//Component[@ID="GEARS"]')
        for key in "clr":
            (item,) = parent.findall(f'UseTemplate[ANIM_NAME="{key}_gear"]')
            parent.remove(item)
    assert ET.tostring(old) == ET.tostring(new)
    return result


def prepare(source, air, models):
    cfg = air / "flight_model.cfg"
    if not (source / cfg).is_file():
        # Reduced geometry-only fixtures cannot use the pose without the matching height.
        print("No flight_model.cfg in fixture. Keeping geometry-only output.")
        return {}
    files = {cfg: height((source / cfg).read_bytes())}
    for name in models:
        xml = air / Path(name).with_suffix(".xml")
        files[xml] = behavior((source / xml).read_bytes())
    return {p.as_posix(): data for p, data in files.items()}


def stage(out, settings, layout):
    index = {row["path"]: row for row in layout["content"]}
    for name, data in settings.items():
        if name not in index:
            raise ValueError(f"Missing aircraft layout entry for {name}")
        file = out / name
        file.write_bytes(data)
        st = file.stat()
        index[name].update(size=st.st_size, date=st.st_mtime_ns // 100 + 116444736000000000)
