"""Read-only check of the two local stages and their package layout handoff."""
import argparse
import hashlib
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
PKG = "deltasimulations-c17"
INDEX = f"{PKG}/layout.json"


def check(stage):
    manifest = json.loads((stage / "changes.json").read_bytes())
    directory = stage / "stage"
    files = {f.relative_to(directory).as_posix(): f for f in directory.rglob("*") if f.is_file()}
    if files.keys() != manifest.keys():
        raise ValueError(f"Missing or extra stage paths: {set(files) ^ set(manifest)}")
    rows = json.loads(files[INDEX].read_bytes())["content"]
    layout = {f"{PKG}/{row['path']}": row for row in rows}
    if len({name.casefold() for name in layout}) != len(rows):
        raise ValueError(f"Duplicate package path in {stage}")
    for name, path in files.items():
        with path.open("rb") as stream:
            sha = hashlib.file_digest(stream, "sha256").hexdigest()
        if sha != manifest[name]["after"]:
            raise ValueError(f"File changed since packaging: {name}")
        if name != INDEX and layout[name]["size"] != path.stat().st_size:
            raise ValueError(f"Stale layout size for {name}")
    return manifest, layout


def verify(ground, helicopters):
    earlier, base = check(ground)
    later, combined = check(helicopters)
    for name, change in later.items():
        if name in earlier:
            if change["before"] != earlier[name]["after"]:
                raise ValueError(f"The helicopter build used another ground stage for {name}")
        elif name in base or change["before"] is not None:
            raise ValueError(f"Unexpected replacement: {name}")
    additions = {name for name in later if name not in earlier}
    if combined.keys() != base.keys() | additions:
        raise ValueError("The combined layout lost or gained unexpected paths")
    for name in base.keys() - later.keys():
        if combined[name] != base[name]:
            raise ValueError(f"Unrelated package entry changed: {name}")
    if any("RR17_Aircrew_" in name for name in combined):
        raise ValueError("Found obsolete pedestrian wrappers in the final layout")
    if f"{PKG}/modules/rr17_marshaller.wasm" not in earlier:
        raise ValueError("Missing ground guide module")
    print(f"PASS {len(earlier)} ground and {len(later)} helicopter files, "
          f"{len(earlier.keys() | later.keys())} distinct paths including layout.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--ground", type=Path, default=ROOT / "C17-Abrams/Rigged/SimCrew/ApronFix")
    parser.add_argument("--helicopters", type=Path, default=ROOT / "C17-Black-Hawks")
    args = parser.parse_args()
    verify(args.ground, args.helicopters)
