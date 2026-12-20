"""Assemble a local-only MSFS 2024 staging ZIP and verify every byte. No installation."""
from pathlib import Path
import hashlib
import json
import shutil
import sys
from zipfile import ZipFile, ZIP_DEFLATED


def digest(file):
    with file.open("rb") as f:
        return hashlib.file_digest(f, "sha256").hexdigest()


def read(path):
    return json.loads(path.read_text(encoding="utf-8-sig"))


def write(path, obj):
    path.write_text(json.dumps(obj, indent=2) + "\n", "utf-8")


def content(root):
    return sorted(p for p in root.rglob("*") if p.is_file() and p.parent != root)


def index(folder):
    return [dict(path=f.relative_to(folder).as_posix(), size=f.stat().st_size,
                 date=f.stat().st_mtime_ns // 100 + 116444736000000000) for f in content(folder)]


def main(delta, qa):
    assert delta.name == "deltasimulations-c17" and read(delta / "manifest.json")["package_version"] == "4.7.0"
    assert qa.name == "D8-screen-qa" and "community" not in str(qa).lower()
    d8 = Path(__file__).resolve().parents[1]
    original = {entry["path"] for entry in read(delta / "layout.json")["content"]}
    final = qa / "charleston-audio/final"
    source = final / "rr17-c17-sound"
    paint = qa / "charleston-v32/rr17-charleston-8k"
    assert read(paint / "manifest.json")["package_version"] == "1.2.2"
    assert len(content(paint)) == 21
    assert {x["path"]:x["size"] for x in read(paint / "layout.json")["content"]} == {
        x["path"]:x["size"] for x in index(paint)}
    assert read(final / "hashes.json") == {p.relative_to(source).as_posix():digest(p) for p in content(source)}
    work = qa / "charleston-v32/private"
    overlay = work / "rr17-c17-flightdeck"
    for root in (work, source, paint):
        assert root.resolve() == root and all(not p.is_symlink() and not p.is_junction() for p in root.rglob("*"))
    shutil.copytree(source, overlay, dirs_exist_ok=True)
    before = {}
    for n in range(1, 5):
        path = f"html_ui/Pages/VCockpit/Instruments/C17/RR17_D1/MFD{n}.js"
        assert path in original and (delta / path).is_file()
        before[path] = digest(delta / path)
        dst = overlay / path
        dst.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(d8 / "overlay" / path, dst)
        assert dst.read_bytes() == (d8 / "overlay" / path).read_bytes()
    for path in ("SimObjects/Airplanes/C17/Panel/SYS/C17-SYS-SOUNDS.XML", "SimObjects/Airplanes/C17/Sound/sound.xml"):
        before[path] = digest(delta / path)
    items = index(overlay)
    paths = {item["path"] for item in items}
    assert len(paths) == len(items) == len({s.casefold() for s in paths}) == 43
    assert paths & original == set(before)
    assert all(x.endswith(".wav") for x in paths - set(before))
    write(overlay / "layout.json", dict(content=items))
    manifest = read(source / "manifest.json")
    manifest.update(title="RR17 C-17 | Displays and sound | Personal", package_version="0.2.1")
    write(overlay / "manifest.json", manifest)
    for p in content(source):
        assert digest(p) == digest(overlay / p.relative_to(source))
    write(work / "baseline.json", before)
    shutil.copyfile(final / "Credits.txt", work / "Credits.txt")
    bundle = work / "Charleston-3.2-FlightDeck-local.zip"
    entries = [(f, f.relative_to(root.parent).as_posix())
               for root in (paint, overlay) for f in root.rglob("*") if f.is_file()]
    assert len(entries) == len({path.lower() for _, path in entries}) == 68
    with ZipFile(bundle, "w", compression=ZIP_DEFLATED, compresslevel=4) as z:
        for f, path in entries:
            z.write(f, path)
    with ZipFile(bundle, "r") as z:
        assert set(z.namelist()) == {path for _,path in entries}
        for f, path in entries:
            assert z.read(path) == f.read_bytes()
    write(work / "verified.json", {"bundle":bundle.name, "sha256":digest(bundle),
                                    "files":{path:digest(f) for f,path in entries}})
    print("OFFLINE ONLY", bundle, len(entries), "verified files", digest(bundle))


if __name__ == "__main__":
    main(*[Path(s).resolve() for s in sys.argv[1:]])
