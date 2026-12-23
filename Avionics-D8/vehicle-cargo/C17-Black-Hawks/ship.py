"""Package the C17EFB, both interior LODs, model XML and the MH-60M texture set."""
import hashlib
import json
import os
import re
import struct
import tempfile
import xml.etree.ElementTree as ET
from pathlib import Path

ROOT = Path(__file__).resolve().parent
if not __debug__:
    raise RuntimeError("Build with Python assertions enabled.")
if not os.environ.get("C17_CARGO_INPUT"):
    raise RuntimeError("Set C17_CARGO_INPUT to the directory containing offline aircraft copies.")
COMMUNITY = Path(os.environ["C17_CARGO_INPUT"]).resolve(strict=True)
STAGE = ROOT / "stage"
PKG = "deltasimulations-c17"
PAGE = f"{PKG}/html_ui/Pages/VCockpit/Instruments/C17/C17EFB/template.html"
INDEX = f"{PKG}/layout.json"
AIR = f"{PKG}/SimObjects/Airplanes/C17"
TEX = f"{AIR}/Texture/"
DDS = re.compile(re.escape(TEX) + r"RR17_H60_[A-Za-z0-9_-]+(?:\.[A-Za-z0-9_-]+)*\.DDS")
MODEL = f"{AIR}/model/"
PAIRS = [(MODEL+"C17int.gltf", MODEL+"RR17Cockpit.bin"),
         (MODEL+"C17int_LOD01.gltf", MODEL+"C17int_LOD01.bin")]
XML = MODEL+"C17INT.xml"
MODELS = {
    PAIRS[0][0]: "3f1b5381eaa374fa83cdafd487c5bc13a89c4475ab868b6441ec4ab7784effb3",
    PAIRS[0][1]: "b8c5c999600318931f369f941490d3630120c89017141b9917c640842fc0b13c",
    PAIRS[1][0]: "e24df482c7d897bc466ee665c52643316c77ece5171f7a5acecf2ea5c62931ef",
    PAIRS[1][1]: "72ae7ce4c50d85e52af1c93d413dbabc0cb6a03fd544b187fed9b8132712ff39",
    XML: "23f496a90aa89f1eebda0db8dedc61aa494c8ccf0360b574e57280610b491292",
}
BASE = {
    PAGE: "f56d9a66290500e14be6c615492eb4c7ebd3e9efdd419650a23102dbca6e0562",
    **MODELS,
}

def encode(obj):
    return json.dumps(obj, ensure_ascii=False, allow_nan=False, separators=(",", ":")).encode()

def regular(path):
    if not path.is_file() or path.is_symlink() or path.resolve() != path.absolute():
        raise ValueError(f"Missing or redirected file {path}")
    return path

def digest(path):
    with regular(path).open("rb") as f:
        return hashlib.file_digest(f, "sha256").hexdigest()

def save(path, data):
    if ROOT not in path.parents or path.resolve() != path.absolute() or path.is_symlink():
        raise ValueError(f"Unsafe output {path}")
    if path.exists() and regular(path).read_bytes() == data:
        return
    with tempfile.NamedTemporaryFile(dir=path.parent, delete=False) as temp:
        temp.write(data)
    try:
        os.replace(temp.name, path)
    finally:
        Path(temp.name).unlink(missing_ok=True)

def model_check(textures):
    ET.parse(regular(STAGE / XML))
    referenced = set()
    for model, binary in PAIRS:
        obj = json.loads(regular(STAGE / model).read_bytes())
        buffer, = obj["buffers"]
        size = regular(STAGE / binary).stat().st_size
        if size <= 0 or size % 4 or buffer["uri"] != Path(binary).name or buffer["byteLength"] != size:
            raise ValueError(f"Buffer name, size or alignment mismatch in {model}")
        if any(v.get("buffer", 0) != 0 or v.get("byteOffset", 0) < 0 or v["byteLength"] < 0 or
               v.get("byteOffset", 0) + v["byteLength"] > size for v in obj["bufferViews"]):
            raise ValueError(f"Invalid buffer view in {model}")
        for image in obj["images"]:
            uri = image.get("uri", "")
            if "RR17_H60_" in uri.upper():
                referenced.add(TEX + uri)
    if referenced != textures:
        raise ValueError(f"MH-60M texture files and image references disagree: {referenced ^ textures}")
    for tex in textures:
        with regular(STAGE / tex).open("rb") as f:
            header = f.read(128)
        if (len(header) < 128 or header[:4] != b"DDS " or struct.unpack_from("<I", header, 4)[0] != 124
                or not all(struct.unpack_from("<II", header, 12)) or (STAGE / tex).stat().st_size <= 128):
            raise ValueError(f"Invalid DDS header {tex}")
        if not isinstance(json.loads(regular(STAGE / (tex + ".json")).read_bytes()), dict):
            raise ValueError(f"Invalid texture metadata {tex}")

def build():
    if (ROOT / "backup").exists():
        raise RuntimeError("Preserve the existing backup. Use a fresh directory for a new build.")
    if not STAGE.is_dir() or STAGE.resolve() != STAGE:
        raise ValueError("Missing or redirected stage.")
    names = set()
    for path in STAGE.rglob("*"):
        if path.is_symlink() or path.is_junction():
            raise ValueError(f"Redirected path in stage {path}")
        if path.is_file():
            names.add(path.relative_to(STAGE).as_posix())
    if PAGE not in names:
        raise ValueError("Stage the modified C17EFB/template.html first.")
    extra = names - {PAGE, INDEX}
    textures = {s for s in extra if DDS.fullmatch(s)}
    pairs = sorted(textures | {s+".json" for s in textures})
    if extra != set(MODELS) | set(pairs) or not 1 <= len(textures) <= 32:
        raise ValueError(f"Expected all five model files plus up to 32 paired MH-60M textures. Check {extra ^ (set(MODELS) | set(pairs))}")
    replacements = [PAGE, *MODELS]
    for rel in replacements:
        if digest(COMMUNITY / rel) != BASE[rel]:
            raise RuntimeError(f"Offline baseline changed for {rel}. Review the changes before rebuilding.")
    source = regular(STAGE / PAGE).read_text(encoding="utf-8-sig")
    for marker in ('id="C17EFB_TEMPLATE"', 'id="C17EFB_BUNDLED_LOGIC"', 'id="MSFS_REACT_MOUNT"', '/C17/C17EFB/template.js"'):
        if source.count(marker) != 1:
            raise ValueError(f"Missing or repeated EFB marker {marker}")
    model_check(textures)
    old = regular(COMMUNITY / INDEX).read_bytes()
    layout = json.loads(old)
    # Dates and unrelated packages vary between equivalent ground builds.
    # Check the exact input payload hashes above and their layout entries below.
    rows = layout["content"]
    catalog = {r["path"].casefold(): r for r in rows}
    if len(catalog) != len(rows):
        raise ValueError("Duplicate baseline layout entry.")
    for rel in replacements:
        name = rel.removeprefix(PKG + "/")
        entry = catalog.get(name.casefold(), {})
        if entry.get("path") != name or entry.get("size") != regular(COMMUNITY / rel).stat().st_size:
            raise ValueError(f"Missing or mismatched baseline entry: {rel}")
    delta = {}
    for rel in [*pairs, *replacements]:
        path = STAGE / rel
        name = rel.removeprefix(PKG + "/")
        key = name.casefold()
        if rel in pairs:
            if key in catalog or os.path.lexists(COMMUNITY / rel):
                raise ValueError(f"MH-60M texture already present: {rel}")
            catalog[key] = {"path": name}
            rows.append(catalog[key])
        row = catalog[key]
        stat = regular(path).stat()
        if row["path"] != name or stat.st_size == 0:
            raise ValueError(f"Invalid file or case mismatch: {rel}")
        row.update(size=stat.st_size, date=116444736000000000 + stat.st_mtime_ns // 100)
        after = digest(path)
        if after == BASE.get(rel):
            raise ValueError(f"Unmodified file {rel}. Review staging inputs.")
        delta[rel] = {"before": BASE.get(rel), "after": after}
    index = encode(layout)
    if index == old:
        raise ValueError("Unchanged layout. Check staging timestamps and sizes.")
    if regular(COMMUNITY / INDEX).read_bytes() != old:
        raise ValueError("Input layout changed while staging.")
    delta[INDEX] = {"before": hashlib.sha256(old).hexdigest(), "after": hashlib.sha256(index).hexdigest()}
    save(STAGE / INDEX, index)
    save(ROOT / "changes.json", encode(delta))
    print(f"Staged {len(delta)} files with {len(textures)} new DDS pair(s).")

if __name__ == "__main__":
    build()
