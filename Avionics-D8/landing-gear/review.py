"""Build and check a C-17 wheel and bay overlay outside the source aircraft."""

import argparse
import hashlib
import json
import os
import shutil
import subprocess
import sys
from pathlib import Path

import stance

HERE = Path(__file__).resolve().parent
AIR = Path("SimObjects/Airplanes/C17")
CANDIDATES = ("model/C17.gltf", "MODEL.RR17_3292/C17_3292.gltf", "MODEL.RR17_9207/C17_9207.gltf")


def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest() if path.is_file() else None


def inspect(source):
    models = []
    reference_counts = None
    layout = json.loads((source / "layout.json").read_bytes())["content"]
    if any(
        Path(entry["path"]).name.upper().startswith(("RR17_RUBBER_", "RR17_WHEEL_", "RR17_BAY_"))
        for entry in layout
    ):
        raise ValueError("Begin with an exterior from before the wheel or bay updates.")
    for model in CANDIDATES:
        path = source / AIR / model
        if model != CANDIDATES[0] and not path.parent.exists():
            continue
        data = json.loads(path.read_bytes())
        (buf,) = data["buffers"]
        if buf["uri"] != path.with_suffix(".bin").name:
            raise ValueError(f"Expected a sibling BIN for {path.name}")
        counts = len(data["nodes"]), len(data["materials"])
        reference_counts = reference_counts or counts
        if counts != reference_counts or counts not in ((656, 67), (613, 50)):
            raise ValueError(f"Unsupported node or material table in {path.name}")
        if data["asset"]["extensions"]["ASOBO_asset_optimized"]["MajorVersion"] != 4:
            raise ValueError(f"Expected an optimized version 4 exterior in {path.name}")
        models.append(model)
    return models


def invoke(script, source, work, models, *args, phase=None):
    component = phase or script.split("/")[0]
    env = dict(
        os.environ,
        GEAR_INPUT=str(source),
        GEAR_WORK=str(work / component),
        GEAR_MODELS=json.dumps(models),
        OPENBLAS_NUM_THREADS="1",
    )
    subprocess.run([sys.executable, "-B", str(HERE / script), *args], env=env, check=True)


def combine(source, work, models, settings):
    """Apply wheels, bay skins and moving gear in order. Copy each final path exactly once."""
    files = {}
    for part in ("wheels", "bay", "detail"):
        records = json.loads((work / part / "changes.json").read_bytes())
        for name, row in records.items():
            path = work / part / "stage" / name
            assert sha(path) == row["after"].lower()
            original = files.get(name, source / name)
            assert (sha(original) or "") == (row["before"] or "").lower()
            files[name] = path
    assert len(files) == 17 + 2 * len(models)
    out = work / "patch"
    for name, path in files.items():
        target = out / name
        target.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(path, target)
        assert sha(target) == sha(path)
    old = json.loads((source / "layout.json").read_bytes())["content"]
    layout = out / "layout.json"
    data = json.loads(layout.read_bytes())
    if settings:
        if settings != stance.prepare(source, AIR, models):
            raise ValueError("Source configuration changed during generation")
        stance.stage(out, settings, data)
        layout.write_text(json.dumps(data, indent=2), encoding="utf8")
        files.update({name: out / name for name in settings})
        invoke("bay/check_stance.py", out, work, models)
    new = data["content"]
    index = {entry["path"]: entry for entry in new}
    assert len(new) == len(index) == len(old) + 16
    for entry in old:
        if entry["path"] not in files:
            assert index[entry["path"]] == entry
    for name in files:
        if name != "layout.json":
            assert index[name]["size"] == (out / name).stat().st_size
    report = {
        name: {"before": sha(source / name), "after": sha(out / name)} for name in sorted(files)
    }
    (work / "changes.json").write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")
    print(f"PASS {len(files)} files for {len(models)} exterior(s) in {out}")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path, help="Compiled aircraft folder containing layout.json")
    parser.add_argument("work", type=Path, help="New output directory outside the aircraft")
    parser.add_argument(
        "--check-only",
        action="store_true",
        help="Check input compatibility without generating output",
    )
    args = parser.parse_args()
    if not __debug__:
        parser.error("Run without Python optimization so validation remains enabled.")
    source, work = args.source.resolve(strict=True), args.work.resolve()
    if work.is_relative_to(source) or work.is_relative_to(HERE) or work.exists():
        parser.error("Choose an unused output directory outside the aircraft and generator trees.")
    models = inspect(source)
    invoke("wheels/check_motion.py", source, work, models, "--baseline")
    invoke("bay/preflight.py", source, work, models)
    settings = stance.prepare(source, AIR, models)
    if args.check_only:
        return
    if not (source / AIR / "aircraft.cfg").is_file():
        parser.error("Expected aircraft.cfg in the source aircraft folder.")
    if not shutil.which("texconv"):
        parser.error("Add the Microsoft DirectXTex texconv executable to PATH.")
    work.mkdir(parents=True)
    for script in (
        "wheels/materials/tire.py",
        "wheels/materials/verify.py",
        "wheels/metal.py",
        "wheels/build.py",
        "wheels/check_package.py",
        "wheels/check_motion.py",
    ):
        invoke(script, source, work, models)
    for script in (
        "bay/materials/bay.py",
        "bay/materials/verify.py",
        "bay/pack.py",
        "bay/check_bay.py",
    ):
        invoke(script, work / "wheels/stage", work, models)
    for script in ("bay/detail.py", "bay/check_detail.py"):
        invoke(script, work / "bay/stage", work, models, phase="detail")
    invoke("bay/fit.py", work / "bay/stage", work, models, str(source), phase="detail")
    combine(source, work, models, settings)


if __name__ == "__main__":
    main()
