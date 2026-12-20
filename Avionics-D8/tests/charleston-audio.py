"""Read-only checks for rr17-c17-sound. Run with the Delta root and audio QA directory."""

import json
import math
import sys
import wave
from array import array
from pathlib import Path
from xml.etree import ElementTree as ET

SOUND = Path("SimObjects/Airplanes/C17/Sound")
TOUCH = {"left": "LEFT", "right": "RIGHT", "nose": "CENTER"}
N1 = "TURB ENG N1"
N2 = "TURB ENG N2"
REVERSE = "TURB ENG REVERSE NOZZLE PERCENT"
GS = "GROUND VELOCITY"
IAS = "AIRSPEED INDICATED"


def check(ok, reason):
    if not ok:
        raise ValueError(reason)


def read_json(path):
    return json.loads(path.read_text(encoding="utf-8-sig"))


def layout(pack, base, files):
    manifest = read_json(pack / "manifest.json")
    version = read_json(base / "manifest.json")["package_version"]
    deps = [d["package_version"] for d in manifest["dependencies"]
            if d["name"] == "deltasimulations-c17"]
    check(deps == [version], f"Delta dependency {deps} differs from installed {version}")
    expected = {(SOUND / f).as_posix() for f in files | {"sound.xml"}}
    entries = read_json(pack / "layout.json")["content"]
    paths = {row["path"] for row in entries}
    check(len({p.casefold() for p in paths}) == len(entries), "duplicate layout entry")
    check(paths == expected, f"unexpected or missing layout entries: {paths ^ expected}")
    actual = {f.relative_to(pack).as_posix() for f in pack.rglob("*") if f.is_file()}
    actual -= {"layout.json", "manifest.json"}
    check(actual == paths, f"missing or unlisted files: {actual ^ paths}")
    for row in entries:
        path = pack / row["path"]
        check(row["size"] == path.stat().st_size > 0, f"{path.name}: stale layout size")
        check(type(row["date"]) is int and row["date"] > 0, f"{path.name}: invalid FILETIME")


def samples(path, loop):
    with wave.open(str(path), "rb") as wav:
        check(wav.getparams()[:3] == (1, 2, 48000) and wav.getcomptype() == "NONE",
              f"{path.name}: expected mono 16-bit PCM at 48 kHz")
        n = wav.getnframes()
        data = array("h", wav.readframes(n))
        check(len(data) == n and n > 1, f"{path.name}: empty or truncated PCM")
    if sys.byteorder != "little":
        data.byteswap()
    lo, hi = min(data), max(data)
    check(-32768 < lo < hi < 32767, f"{path.name}: flat or clipped ({lo}, {hi})")
    ratio = 0
    if loop:
        # A wrap is one normal sample interval. Compare it to the 99th
        # percentile of adjacent differences within 50 ms of either end.
        steps = sorted(abs(b - a) for edge in (data[:2401], data[-2401:])
                       for a, b in zip(edge, edge[1:]))
        p99 = max(1, steps[int(.99 * len(steps))])
        jump = abs(data[-1] - data[0])
        check(jump <= p99, f"{path.name}: loop step {jump} exceeds nearby p99 {p99}")
        ratio = jump / p99
    return max(-lo, hi), ratio


def slots():
    # The two reverse viewpoints deliberately share the same four samples.
    for i in range(1, 5):
        for offset, role in ((0, "inlet"), (4, "aft"), (8, "starter")):
            yield f"custom_engine_sound_{offset+i:02}", ("EngineSoundStates", role, i, "Outside")
        for offset, role, view in ((0, "cabin", "Inside"), (4, "reverse", "Outside"),
                                   (8, "reverse", "Inside")):
            yield f"custom_sound_{offset+i:02}", ("SimVarSounds", role, i, view)
    for i, role in enumerate(("roll", "joints", "rattle", "tyres"), 1):
        view = "Outside" if role == "tyres" else "Inside"
        yield f"custom_ground_sound_{i:02}", ("SimVarSounds", role, 0, view)
    yield "custom_misc_sound_01", ("SimVarSounds", "wind", 0, "Inside")
    for role, event in TOUCH.items():
        yield f"{event}_TOUCHDOWN", ("GroundSounds", role, 0, "All")


def stem(role, i):
    return "rr17_" + role + (str(i) if i else "")


def one(node, tag, name):
    found = node.findall(tag)
    check(len(found) == 1, f"{name}: expected exactly one {tag}")
    return found[0]


def variable(node, expected, index, name):
    units = "bool" if expected == "SIM ON GROUND" else "percent" if index else "knots"
    actual = (node.get("SimVar"), node.get("Index"), node.get("Units", "").lower())
    check(actual == (expected, str(index), units), f"{name}: expected {expected}:{index}, got {actual}")


def gate(node, var, index, name):
    variable(node, var, index, name)
    limits = one(node, "Range", name)
    lower = float(limits.attrib["LowerBound"])
    upper = float(limits.get("UpperBound", "inf"))
    check(0 < lower <= upper and math.isfinite(lower), f"{name}: invalid {var} range")
    if var == "SIM ON GROUND":
        check(lower == 1, f"{name}: must require ground contact")


def validate_route(node, spec):
    group, role, i, view = spec
    name = stem(role, i)
    loop = role not in TOUCH
    expected = dict(FileName=name, WwiseData="false", ViewPoint=view,
                    Continuous=str(loop).lower())
    driver = (N2 if role == "starter" else N1) if i else (IAS if role == "wind" else GS)
    if group == "EngineSoundStates":
        expected.update(EngineIndex=str(i), StateOff="false", StateStart="true",
                        StateOn=str(role != "starter").lower())
    if group == "SimVarSounds":
        gate(node, REVERSE if role == "reverse" else driver, i, name)
        if role == "reverse" or driver == GS:
            gate(one(node, "Requires", name), N1 if i else "SIM ON GROUND", i, name)
    for key, value in expected.items():
        check(node.get(key) == value, f"{name}: expected {key}={value}, got {node.get(key)}")
    for kind in (("VolumeCurve", "PitchCurve") if loop else ("VolumeCurve",)):
        curve = one(node, kind, name)
        variable(curve, driver, i, name)
        points = [(float(p.attrib["SimValue"]), float(p.attrib["Output"]))
                  for p in curve.findall("Point")]
        label = f"{name} {kind}"
        check(len(points) >= 2 and all(math.isfinite(x) and math.isfinite(y) for x, y in points),
              f"{label}: too few or non-finite points")
        check(all(a[0] < b[0] for a, b in zip(points, points[1:])), f"{label}: unordered inputs")
        if kind == "VolumeCurve":
            check(points[0] == (0, 0) and all(0 <= y <= 100 for x, y in points)
                  and any(y > 0 for x, y in points), f"{label}: invalid gain or silent curve")
        else:
            check(all(y > 0 for x, y in points), f"{label}: nonpositive pitch")


def signature(node):
    return node.tag, node.attrib, (node.text or "").strip(), [signature(x) for x in node]


def routes(stock, overlay, specs):
    # Strip only validated added events from the in-memory copy, then
    # compare the complete stock tree including RTPCs, ranges and packages.
    pending = specs.copy()
    stock_ids = {s.get("WwiseEvent", "").casefold() for s in stock.iter("Sound")}
    for group in list(overlay):
        for sound in group.findall("Sound"):
            event = sound.get("WwiseEvent", "")
            if event not in specs:
                continue
            check(event in pending and event.casefold() not in stock_ids, f"slot collision: {event}")
            spec = pending.pop(event)
            check(group.tag == spec[0], f"{event}: wrong sound group {group.tag}")
            validate_route(sound, spec)
            group.remove(sound)
        if group.tag == "GroundSounds" and stock.find("GroundSounds") is None and not len(group):
            overlay.remove(group)
    check(not pending, f"missing slots: {sorted(pending)}")
    check(signature(stock) == signature(overlay), "stock sound tree or Wwise references changed")


def run(base, qa):
    pack = qa / "rr17-c17-sound"
    specs = dict(slots())
    files = {stem(role, i) + ".wav" for _, role, i, _ in specs.values()}
    check(len(specs) == 32 and len(files) == 28, "invalid event contract")
    layout(pack, base, files)
    stock = ET.parse(base / SOUND / "sound.xml").getroot()
    package = one(stock, "WwisePackages/MainPackage", "Delta").attrib["Name"]
    check(package == "DeltaSim_C17" and (base / SOUND / (package + ".PC.PCK")).stat().st_size,
          "missing Delta Wwise package")
    routes(stock, ET.parse(pack / SOUND / "sound.xml").getroot(), specs)
    hits = {"rr17_" + wheel + ".wav" for wheel in TOUCH}
    stats = [samples(pack / SOUND / f, f not in hits) for f in sorted(files)]
    print(f"PASS OFFLINE ONLY: {len(list(stock.iter('Sound')))} stock events and {package} preserved, "
          f"{len(specs)} unique routes, 28 mono PCM16 48 kHz files, 25 loops and 3 touchdowns, "
          f"peak {max(p for p, _ in stats)}/32768, largest loop step {max(r for _, r in stats):.2f}x local p99")


if __name__ == "__main__":
    if len(sys.argv) != 3:
        sys.exit("usage: python -B charleston-audio.py DELTA_ROOT AUDIO_QA_DIR")
    try:
        run(Path(sys.argv[1]), Path(sys.argv[2]))
    except (ValueError, OSError, KeyError, TypeError, EOFError, ET.ParseError, wave.Error) as exc:
        sys.exit(f"FAIL OFFLINE ONLY: {exc}")
