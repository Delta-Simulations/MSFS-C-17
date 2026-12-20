"""Offline Charleston 3.3 audit. Run with the installed Delta root and D8-screen-qa."""
import hashlib
import json
from pathlib import Path
import runpy
import sys
from xml.etree import ElementTree as ET
from zipfile import ZipFile

core = runpy.run_path(str(Path(__file__).with_name("charleston-audio.py")))
deck = "rr17-c17-flightdeck"
paint = "rr17-charleston-8k"
air = Path(paint) / "SimObjects/Airplanes/RR17_Charleston_8K"
native = Path("SimObjects/Airplanes/C17")
panel = native / "Panel/SYS/C17-SYS-SOUNDS.XML"


def sha(p):
    with p.open("rb") as f:
        return hashlib.file_digest(f, "sha256").hexdigest()


def audit(delta, qa):
    if not __debug__:
        raise ValueError("Use standard Python mode to run the checks")
    stage = qa / "charleston-v33/private"
    inventory = json.loads((stage / "verified.json").read_text())
    bundle = stage / inventory["bundle"]
    hashes = inventory["files"]
    assert sha(bundle) == inventory["sha256"]
    with ZipFile(bundle) as z:
        assert set(z.namelist()) == hashes.keys() and len(z.namelist()) == len(hashes)
        assert all(hashlib.sha256(z.read(f)).hexdigest() == h == sha(stage/f) for f,h in hashes.items())
    for pkg, version in [(deck, "0.3.0"), (paint, "1.2.3")]:
        root = stage / pkg
        assert json.loads((root/"manifest.json").read_text())["package_version"] == version
        entries = json.loads((root/"layout.json").read_text())["content"]
        assert len(entries) == len({x["path"].casefold() for x in entries})
        assert {x["path"]:x["size"] for x in entries} == {
            f.relative_to(root).as_posix(): f.stat().st_size
            for f in root.rglob("*") if f.is_file() and f.parent != root
        }
    # The variation owns its complete sound directory. Stock aircraft inherit
    # no replacement bank. Only MFD scripts and the common SYS gauge overlap.
    assert not (stage/deck/native/"Sound").exists()
    assert r'Sound="\..\..\RR17_Charleston_8K\sound"' in (stage/air/"aircraft.cfg").read_text().splitlines()
    gauge = (stage/deck/panel).read_bytes()
    stock_gauge = (delta/panel).read_bytes()
    assert gauge.startswith(stock_gauge.split(b"</Gauge>")[0])
    ET.fromstring(gauge)
    folder = stage/air/"sound"
    xml = ET.parse(folder/"sound.xml").getroot()
    assert xml.find("WwisePackages") is None
    sounds = list(xml.iter("Sound"))
    assert len(sounds) == 108
    names = {x.get("FileName") + ".wav" for x in sounds}
    assert len(names) == 96 and names | {"sound.xml"} == {x.name for x in folder.iterdir()}
    slots = dict(core["slots"]())
    for x in sounds:
        assert x.get("WwiseData") == "false" and x.get("FileName").startswith("rr17_")
        if x.get("Continuous") == "false":
            assert x.get("BreakOnStop") == "true"
        event = x.get("WwiseEvent")
        if event in slots:
            core["validate_route"](x, slots.pop(event))
    assert not slots
    variables = {x.get("LocalVar") for x in sounds}
    calls = ["CALL"+str(ft) for ft in (2500, 1000, 400, 300, 200, 100, 40, 30, 20, 10)]
    for role in calls + ["AP","AT","FIVEHUNDRED","FIFTY","MINIMUM","DING","APPROACH","DEVIATE"]:
        var = "C17_AT_warning" if role == "AT" else "RR17_AUDIO_" + role
        assert var in variables
        assert len([x for x in sounds if x.get("LocalVar") == var and
                    x.get("FileName") == "rr17_"+role.lower() and x.get("Continuous") == "false"]) == 1
        assert ("&gt;L:"+var+",").encode() in gauge.replace(b" ", b"")
    source = ET.parse(delta/native/"Sound/sound.xml")
    lost = {x.get("LocalVar") for x in source.iter("Sound")} - variables
    assert len(lost) == 22 and all(k.startswith(("C17_GPWS_", "C17_AP_ALT_")) for k in lost)
    loops = {x.get("FileName")+".wav" for x in sounds if x.get("Continuous") == "true"}
    stats = [core["samples"](folder/f, f in loops) for f in names]
    peak = max(p for p, _ in stats)
    assert 0 < peak < 16384
    print(f"PASS OFFLINE ONLY | {len(hashes)} files | {len(sounds)} WaveData events | "
          f"{len(names)} WAVs, {len(loops)} loops, peak {peak}/32768 | 0 bank references")


if __name__ == "__main__":
    audit(*(Path(s).resolve(strict=True) for s in sys.argv[1:]))
