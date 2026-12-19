"""Stage the private Charleston package with self-contained WaveData audio.

Usage: python -B stage-v33.py DELTA_ROOT D8-screen-qa
The input is the previously verified local 3.2 mix. No Community writes.
"""
from pathlib import Path
from xml.etree import ElementTree as ET
from copy import deepcopy
from zipfile import ZipFile, ZIP_DEFLATED
import json
import runpy
import shutil
import sys

import alerts
import systems_v33
import speech_v33
import trigger_overlay

D8 = Path(__file__).resolve().parents[1]
tools = runpy.run_path(str(D8 / "sound-pack/stage-local.py"))
read, write, index, digest = [tools[k] for k in ("read", "write", "index", "digest")]
AIR = Path("SimObjects/Airplanes/RR17_Charleston_8K")
SOUND = Path("SimObjects/Airplanes/C17/Sound")
CFG = r'Sound="\..\..\RR17_Charleston_8K\sound"'
PAINT = "rr17-charleston-8k"
DECK = "rr17-c17-flightdeck"

# Extra calls use the existing cockpit signals. Give height calls their own
# bus slots, separate from AP/AT, minimums, ding and selected-altitude cues.
HEIGHTS = {2500: "Twenty five hundred", 1000: "One thousand", 400: "Four hundred",
           300: "Three hundred", 200: "Two hundred", 100: "One hundred",
           40: "Forty", 30: "Thirty", 20: "Twenty", 10: "Ten"}
LINES = {
    "Warning_MissileLaunch": "Warning", "APU_Door": "A P U door",
    "Gear_Overspeed": "Gear overspeed", "Flap_Overspeed": "Flap overspeed",
    "SinkRate": "Sink rate", "Set_Takeoff_Brakes": "Brakes",
    "Set_Takeoff_Flaps": "Flaps", "Retract_Takeoff_Spoilers": "Retract spoilers",
    "ARM_Spoilers": "Arm spoilers", "Terrain_FlyUP": "Terrain. Fly up.",
    "Gear_Annun": "Gear", "Stab_Motion": "Stabilizer motion",
    "Pitch_Authority": "Pitch authority", "TCAS_Test_ok": "Tee cass test okay",
    "Fuel_Pressure": "Fuel pressure", "Takeoff_Sinking": "Don't sink",
    "Max_Cabin_Alt": "Cabin altitude", "Fire_Test": "Fire test",
    "AD_Alert_Green_Lt": "Green light", "AD_Alert_Red_Lt": "Red light",
    "AD_Alert_Autodrop": "Auto drop",
}
for n in (30, 20, 10, 6, 1):
    LINES["AD_Minute_" + str(n)] = str(n) + (" minute" if n == 1 else " minutes")
for n in (30, 10, 5, 4, 3, 2, 1):
    LINES["AD_Second_" + str(n)] = str(n) + (" seconds" if n >= 10 else "")

# More original calls from the user's personal source. No public distribution.
CLIPS = {"Fire_ENG1": (3.17, 5.05), "Fire_ENG2": (6.80, 8.79),
         "Fire_ENG3": (10.56, 12.55), "Fire_ENG4": (14.32, 16.20),
         "Wacs_fail": (20.83, 21.84), "Overspeed": (25.82, 27.82)}
# role, event category, index, loop, viewpoint
SYSTEMS = {
    "Cpit_Pacs": ("pacs", "misc", 3, True, "Inside"),
    "Cpit_Transformer": ("hum", "instrument", 1, True, "Inside"),
    "Cpit_Contactor": ("relay", "instrument", 2, False, "Inside"),
    "Cpit_Ticking_Cmpas": ("tick", "instrument", 3, True, "Inside"),
    "CargoDoorHyd": ("hyd", "misc", 4, True, "All"),
    "TurbWindSpin1": ("windmill", "misc", 5, True, "Outside"),
    "Rain": ("rain", "rain", 1, True, "Inside"),
    "Flag_Flag": ("flag", "misc", 6, False, "Inside"),
    "Bell_alert": ("ding", "instrument", 4, False, "Inside"),
    "Master_caution": ("ding", "instrument", 5, False, "Inside"),
    "WindSoundCargo": ("wind", "misc", 7, True, "Inside"),
    "STALL_WARNING": ("shaker", "rattle", 1, True, "Inside"),
}


def samples(folder, audio):
    systems_v33.render(folder)
    words = {"call" + str(ft): line for ft, line in HEIGHTS.items()}
    words.update({key.lower(): line for key, line in LINES.items()})
    speech_v33.render(folder, words)
    alerts.paths = {"partial": audio / "sources/free-sounds.m4a"}
    assert digest(alerts.paths["partial"]) == "4dc7c69099b2764dc6d680dd4b73ca211dc8c71fc172b1d6ced4829f9c82eebe"
    alerts.ff = next((audio / "lib/imageio_ffmpeg/binaries").glob("ffmpeg*.exe"))
    alerts.folder = folder
    for name, (start, end) in CLIPS.items():
        alerts.save(name.lower(), alerts.isolate("partial", start, end, None, 190, 5400), -20)


def set_curve(x, sim, unit, points, kind="Volume", i=0):
    curve = ET.SubElement(x, kind+"Curve", SimVar=sim, Units=unit, Index=str(i))
    for val, out in points:
        ET.SubElement(curve, "Point", SimValue=str(val), Output=str(out))


def config(source, folder):
    tree = ET.parse(source)
    root = tree.getroot()
    root.remove(root.find("WwisePackages"))
    engine, group = root.find("EngineSoundStates"), root.find("SimVarSounds")
    native = [x for x in engine if x.get("WwiseData") == "true"]
    assert len(native) == 13
    for x in native:
        engine.remove(x)
    # Only the new intake, core, starter, cabin and reverse voices supply
    # propulsion now. Gains are percentages of power, not linear amplitude.
    gains = {"inlet": 1.85, "aft": 1.50, "starter": 2.30, "cabin": 2.45,
             "reverse": 1.45, "roll": 1.25, "joints": 1.20, "apu": 1.40}
    for x in root.iter("Sound"):
        if x.get("WwiseData") != "false":
            continue
        if x.get("Continuous") == "false":
            x.set("BreakOnStop", "true")
        role = x.get("FileName")[5:].rstrip("1234")
        if role in gains:
            for pt in x.findall("VolumeCurve/Point"):
                pt.set("Output", str(round(min(96, float(pt.get("Output")) * gains[role]))))
    aux = deepcopy(group.find("Sound[@FileName='rr17_apu']"))
    aux.attrib.update(FileName="rr17_aux", WwiseEvent="custom_misc_sound_08", ViewPoint="Inside")
    for attr in ("NodeName", "FullScaleDistance"):
        aux.attrib.pop(attr)
    group.append(aux)
    # Four separate starter sounds are audible in the cockpit before N1 builds.
    for i in range(1, 5):
        ext = engine.find(f"Sound[@FileName='rr17_starter{i}']")
        starter = ET.SubElement(group, "Sound", WwiseData="false", FileName=ext.get("FileName"),
            WwiseEvent=f"custom_instrument_sound_{5+i:02}", ViewPoint="Inside",
            SimVar="TURB ENG N2", Units="percent", Index=str(i), Continuous="true",
            FadeOutType="2", FadeOutTime=".15")
        ET.SubElement(starter, "Range", LowerBound="2", UpperBound="57")
        gate = ET.SubElement(starter, "Requires", SimVar="GENERAL ENG STARTER ACTIVE", Units="Bool", Index=str(i))
        ET.SubElement(gate, "Range", LowerBound="1")
        starter.append(deepcopy(ext.find("PitchCurve")))
        set_curve(starter, "TURB ENG N2", "percent", [(0,0),(5,1),(20,10),(38,14),(57,0)], i=i)
    seen = set()
    for x in list(group):
        if x.get("WwiseData") != "true":
            continue
        old = x.get("WwiseEvent")
        # Exterior + interior APU have continuous RPM-driven startup and
        # shutdown. The two replicated compass emitters need one cabin tick.
        if old in ("APU_Idle", "APU_Starter", "APU_Shutdown") or (
                old == "Cpit_Ticking_Cmpas" and old in seen):
            group.remove(x)
            continue
        seen.add(old)
        for child in list(x):
            if child.tag != "Range":
                x.remove(child)
        for attr in list(x.attrib):
            if attr not in ("LocalVar", "SimVar", "Units", "Index"):
                del x.attrib[attr]
        if old in SYSTEMS:
            stem, kind, slot, loop, view = SYSTEMS[old]
        else:
            kind, view, loop = "warning_cockpit", "Inside", False
            if old.startswith("GPWS_"):
                ft = int(old[5:])
                assert ft in HEIGHTS
                stem = "call" + str(ft)
                x.set("LocalVar", "RR17_AUDIO_" + stem.upper())
                slot = 9 if ft >= 100 else 10
            else:
                assert old in LINES or old in CLIPS, old
                stem = old.lower()
                slot = 12 if old.startswith("AD_") else 11
                # Retain sustained alert behavior while the original gate holds.
                loop = old in ("Terrain_FlyUP", "SinkRate", "Overspeed", "Gear_Overspeed",
                               "Flap_Overspeed", "Takeoff_Sinking", "Fire_ENG1", "Fire_ENG2",
                               "Fire_ENG3", "Fire_ENG4", "Wacs_fail")
        x.attrib.update(WwiseData="false", WwiseEvent=f"custom_{kind}_sound_{slot:02d}",
                        FileName="rr17_"+stem, Continuous=str(loop).lower(), ViewPoint=view)
        if not loop or kind == "warning_cockpit":
            x.set("BreakOnStop", "true")
        else:
            x.attrib.update(FadeOutTime=".18", FadeOutType="2")
        if old == "TurbWindSpin1":
            x.find("Range").set("UpperBound", ".5")
            gate = ET.SubElement(x, "Requires", SimVar="TURB ENG N1", Units="percent", Index="1")
            ET.SubElement(gate, "Range", UpperBound="4")
            set_curve(x, "AMBIENT WIND VELOCITY", "knots", [(0,0),(5,0),(18,20),(40,65)])
        if old == "Rain":
            set_curve(x, "AMBIENT PRECIP RATE", "millimeters of water", [(0,0),(.05,4),(2,25),(12,80)])
        if old == "WindSoundCargo":
            set_curve(x, "AIRSPEED INDICATED", "knots", [(0,0),(30,1),(110,32),(220,76)])
    assert not tree.findall('.//Sound[@WwiseData="true"]')
    expected = {x.attrib["FileName"]+".wav" for x in root.iter("Sound")}
    assert expected == {p.name for p in folder.glob("*.wav")}, expected ^ {p.name for p in folder.glob("*.wav")}
    from spool import tune
    tune(root)
    ET.indent(tree, space="  ")
    tree.write(folder/"sound.xml", encoding="utf-8", xml_declaration=True)
    print("Configured", len(list(root.iter("Sound"))), "WaveData routes and", len(expected), "samples")


def main(delta, qa):
    assert __debug__ and qa.name == "D8-screen-qa" and "community" not in str(qa).lower()
    old = qa / "charleston-v32/private"
    audio = qa / "charleston-audio"
    base = qa / "charleston-v33"
    stage = base / "private"
    paint, deck = stage / PAINT, stage / DECK
    for path in (old, audio, base, stage):
        assert path.resolve() == path
    assert all(not p.is_symlink() and not p.is_junction() for p in base.rglob("*"))
    before = read(old/"baseline.json")
    assert len(before) == 6 and all(digest(delta/p) == h for p,h in before.items())
    assert read(delta / "manifest.json")["package_version"] == "4.7.0"
    inv = read(old/"verified.json")
    assert all(digest(old/p) == h for p,h in inv["files"].items() if p.startswith(DECK+"/"))
    assert read(base/PAINT/"manifest.json")["package_version"] == "1.2.3"
    shutil.copytree(base/PAINT, paint, dirs_exist_ok=True)
    cfg = paint/AIR/"aircraft.cfg"
    raw = cfg.read_bytes()
    assert raw.count(b'Sound=""') == 1
    cfg.write_bytes(raw.replace(b'Sound=""', CFG.encode("ascii")))
    folder = paint/AIR/"sound"
    folder.mkdir(exist_ok=True)
    source = old/DECK/SOUND
    for f in source.glob("*.wav"):
        shutil.copy2(f, folder/f.name)
    samples(folder, audio)
    config(source/"sound.xml", folder)
    trigger_overlay.build(delta, deck, full_radio=True)
    for path in before:
        if not path.endswith(".js"):
            continue
        dest = deck / path
        dest.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(D8 / "overlay" / path, dest)
    manifest = read(old/DECK/"manifest.json")
    manifest.update(title="RR17 C-17 | Displays and aural cues | Personal", package_version="0.3.0")
    write(deck/"manifest.json", manifest)
    for pkg in (paint, deck):
        entries = index(pkg)
        assert len(entries) == len({r["path"].lower() for r in entries})
        assert len(entries) == (5 if pkg == deck else 22 + len(list(folder.glob("*.wav"))))
        write(pkg/"layout.json", dict(content=entries))
    credits = (old/"Credits.txt").read_text(encoding="utf-8-sig")
    (stage/"Credits.txt").write_text(credits + "\n3.3 private mix. Aircraft Guy additional edits in seconds\n" +
        json.dumps(CLIPS, indent=2) + "\nOther new calls are local English voice synthesis. " +
        "Ambience, relay, shaker and other system effects synthesized locally.\n", encoding="utf-8")
    hashes = {f.relative_to(stage).as_posix():digest(f) for pkg in (paint,deck)
              for f in sorted(pkg.rglob("*")) if f.is_file()}
    zpath = stage/"Charleston-3.3-FlightDeck-local.zip"
    with ZipFile(zpath, "w", compression=ZIP_DEFLATED, compresslevel=2) as z:
        for p in hashes:
            z.write(stage/p, p)
    with ZipFile(zpath) as z:
        assert set(z.namelist()) == hashes.keys() and z.testzip() is None
    write(stage/"verified.json", dict(bundle=zpath.name, sha256=digest(zpath), files=hashes))
    print("OFFLINE ONLY", len(hashes), "verified", zpath)


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("Package checks require normal Python mode")
    main(*(Path(p).resolve(strict=True) for p in sys.argv[1:]))
