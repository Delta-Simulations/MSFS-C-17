from __future__ import annotations

import argparse
import hashlib
import json
from pathlib import Path
import subprocess
import xml.etree.ElementTree as ET

import plan

HERE = Path(__file__).resolve().parent
FIXTURES = json.loads((HERE / "fixture-hashes.json").read_text(encoding="utf-8"))


def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def package_path(root, rel):
    path = (root / rel).resolve(strict=True)
    if not path.is_file() or not path.is_relative_to(root):
        raise ValueError(f"Package file escapes source or is not a file: {rel}")
    return path


def stage(source, output):
    root = source.resolve(strict=True)
    out = output.resolve()
    if not root.is_dir() or out.exists() or out.is_relative_to(root) or root.is_relative_to(out):
        raise ValueError("Use a separate, new staging folder outside the source package")
    if any(part.casefold() in {"community", "community2024", "official", "official2020", "official2024"} for part in out.parts):
        raise ValueError("Cannot write to a simulator package directory")
    manifest = package_path(root, "layout.json")
    layout = json.loads(manifest.read_text(encoding="utf-8-sig"))
    keys = [r["path"].replace("\\", "/").casefold() for r in layout["content"]]
    if len(keys) != len(set(keys)):
        raise ValueError("Duplicate layout entries")
    rows = dict(zip(keys, layout["content"]))
    for rel, expected in FIXTURES["input"].items():
        path = package_path(root, rel)
        if sha(path) != expected:
            raise ValueError(f"Unsupported input build: {rel}")
        if rel.casefold() not in rows or rows[rel.casefold()]["size"] != path.stat().st_size:
            raise ValueError(f"Missing or stale layout entry: {rel}")

    plan.BASELINE = root
    from writer import Mesh, encode
    from delta_mesh import read
    from behaviors import xml_patch
    import roof
    import deflector
    import recess
    from verify import verify_model

    mesh = Mesh()
    roof.build(mesh)
    mesh.part = "Deflector"
    deflector.build(mesh)
    if len(mesh.motion) != 40 or not set(mesh.motion) <= set(mesh.items):
        raise ValueError("Unexpected deflector animation set")

    out.mkdir(parents=True, exist_ok=False)
    patch = out / "patch"
    gauge = patch / plan.EFB
    gauge.parent.mkdir(parents=True, exist_ok=True)
    subprocess.run(["node", str(HERE / "stage-efb.cjs"), str(root / plan.EFB), str(gauge)], check=True)
    if sha(gauge) != FIXTURES["output"][plan.EFB.as_posix()]:
        raise ValueError("EFB differs from the verified release")

    for entry in plan.ENTRY:
        src, dst = root / entry, patch / entry
        dst.parent.mkdir(parents=True, exist_ok=True)
        original, original_blob = read(src.with_suffix(".gltf"))
        parsed, blob = read(src.with_suffix(".gltf"))
        parsed, blob, _ = encode(parsed, blob, mesh)
        parsed, blob = recess.cut(parsed, blob)
        dst.with_suffix(".gltf").write_bytes(json.dumps(parsed, separators=(",", ":")).encode("utf-8"))
        dst.with_suffix(".bin").write_bytes(blob)
        dst.with_suffix(".xml").write_bytes(xml_patch(src.with_suffix(".xml").read_bytes()))
        verify_model(original, original_blob, parsed, blob, ET.parse(dst.with_suffix(".xml")), dst.name)

    evidence = {}
    for rel, expected in FIXTURES["output"].items():
        file = patch / rel
        actual = sha(file)
        if actual != expected:
            raise ValueError(f"Payload differs from the verified release: {rel}: {actual}")
        stat = file.stat()
        rows[rel.casefold()].update(size=stat.st_size, date=stat.st_mtime_ns // 100 + 116444736000000000)
        evidence[rel] = actual
    (patch / "layout.json").write_bytes(json.dumps(layout, separators=(",", ":")).encode("utf-8"))
    (out / "verified-payloads.json").write_text(json.dumps(evidence, indent=2) + "\n", encoding="utf-8")
    print(f"PASS: {len(evidence)} release payloads match, with refreshed layout; nothing installed.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Stage optional C-17 exterior visuals for offline review")
    parser.add_argument("source", type=Path)
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    if not __debug__:
        parser.error("Run with Python assertions enabled")
    try:
        stage(args.source, args.output)
    except (ValueError, OSError, subprocess.CalledProcessError) as exc:
        parser.exit(1, f"{exc}\n")
