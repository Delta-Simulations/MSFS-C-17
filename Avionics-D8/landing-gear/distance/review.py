"""Build an optional third, offline model delta after the two vehicle cargo stages."""

import argparse
import os
import sys
from hashlib import sha256
from pathlib import Path

import gear
from repack import optimize, read, save
from selection import controls, exterior

HERE = Path(__file__).resolve().parent
HAWKS = HERE.parents[1] / "vehicle-cargo/C17-Black-Hawks"

PKG = Path("deltasimulations-c17")
AIR = Path("SimObjects/Airplanes/C17")


def digest(file):
    return sha256(file.read_bytes()).hexdigest()


def build(package, cargo, output):
    """Read detailed exteriors and a completed helicopter stage. Never edit the inputs."""
    sys.path.insert(0, str(HAWKS.parent / "tests"))
    from check_stages import check

    if not __debug__:
        raise RuntimeError("Run with Python assertions enabled")
    package = package.resolve(strict=True)
    cargo = cargo.resolve(strict=True)
    output = output.resolve()
    if output.exists() or any(output.is_relative_to(p) for p in (package, cargo, HERE.parents[2])):
        raise ValueError("Use a fresh review directory outside the repository and input packages")
    os.environ.setdefault("NODE_PATH", str(HAWKS / "node_modules"))
    check(cargo)
    cabin = cargo / "stage" / PKG
    layout = read(cabin / "layout.json")
    rows = layout["content"]
    catalog = {r["path"].casefold(): r for r in rows}
    if len(catalog) != len(rows):
        raise ValueError("Duplicate layout path")
    source = package / AIR
    target = output / "stage" / PKG / AIR
    inputs = {}
    for model in gear.MODELS:
        for suffix in (".gltf", ".bin", ".xml"):
            rel = Path(model).with_suffix(suffix)
            inputs[rel] = source / rel
    for name in ("C17int.gltf", "RR17Cockpit.bin"):
        rel = Path("model") / name
        inputs[rel] = cabin / AIR / rel
    for rel, path in inputs.items():
        key = (AIR / rel).as_posix()
        row = catalog[key.casefold()]
        if path.resolve() != path or row["path"] != key or row["size"] != path.stat().st_size:
            raise ValueError(f"Incompatible input for {rel}")
    original = {rel: digest(path) for rel, path in inputs.items()}
    output.mkdir(parents=True, exist_ok=False)
    gear.generate(source, target)
    report = {}
    for model in gear.MODELS:
        p = Path(model)
        xml = p.with_suffix(".xml")
        report[p.name] = optimize(source / p, target / p)
        save(target / xml, exterior((source / xml).read_bytes(), read(target / p), p))
        controls(xml, source, target)
    interior = Path("model/C17int.gltf")
    report["H60"] = optimize(inputs[interior], target / interior, True)
    delta = {}
    files = sorted(f for f in target.rglob("*") if f.is_file())
    assert len(files) == 17 and set(inputs) <= {f.relative_to(target) for f in files}
    for file in files:
        rel = file.relative_to(target)
        key = (AIR / rel).as_posix()
        prior = original.get(rel)
        if prior is None:
            if (
                key.casefold() in catalog
                or (source / rel).exists()
                or not rel.stem.endswith("_GearLOD")
            ):
                raise ValueError(f"Unexpected addition {key}")
            row = {"path": key}
            rows.append(row)
            catalog[key.casefold()] = row
        else:
            if prior != digest(inputs[rel]):
                raise ValueError(f"Source changed during the build for {rel}")
            row = catalog[key.casefold()]
        st = file.stat()
        row.update(size=st.st_size, date=116444736000000000 + st.st_mtime_ns // 100)
        delta[(PKG / AIR / rel).as_posix()] = {"before": prior, "after": digest(file)}
    out_layout = output / "stage" / PKG / "layout.json"
    save(out_layout, layout)
    delta[(PKG / "layout.json").as_posix()] = {
        "before": digest(cabin / "layout.json"),
        "after": digest(out_layout),
    }
    save(output / "changes.json", delta)
    save(output / "cache-report.json", report)
    _, before = check(cargo)
    _, after = check(output)
    assert len(after) == len(before) + 6 and before.keys() <= after.keys()
    assert all(after[k] == v for k, v in before.items() if k not in delta)
    print("PASS 18-file distance stage and unchanged unrelated layout entries")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("package", type=Path, help="Detailed, unrepacked C-17 exterior package root")
    parser.add_argument("output", type=Path, help="New directory outside the working tree")
    parser.add_argument("--cargo", type=Path, default=HAWKS, help="Completed helicopter stage project")
    args = parser.parse_args()
    build(args.package, args.cargo, args.output)
