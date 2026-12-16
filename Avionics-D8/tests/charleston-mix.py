"""Read-only acceptance checks for final/rr17-c17-sound, including the SYS gauge."""

import math
import runpy
import sys
import wave
from collections import Counter
from pathlib import Path
from types import SimpleNamespace
from xml.etree import ElementTree as ET

# Import the core validator by filename without executing its command-line entry point.
core = SimpleNamespace(**runpy.run_path(str(Path(__file__).with_name("charleston-audio.py"))))
check, one = core.check, core.one
SOUND = core.SOUND
GAUGE = SOUND.parent / "Panel/SYS/C17-SYS-SOUNDS.XML"
REPLACED = Counter({
    "AP_warning": 1, "AT_warning": 1, "GPWS_500": 1, "GPWS_50": 1,
    "Landing_MDA": 4, "Landing_100Above": 4, "AP_Alt_approach": 1, "AP_Alt_deviate": 1,
})
WARNINGS = ("ap", "at", "fivehundred", "fifty", "minimum", "ding", "approach", "deviate")


def localvar(role):
    return "C17_AT_warning" if role == "at" else "RR17_AUDIO_" + role.upper()


def validate_layout(base, pack, files):
    manifest = core.read_json(pack / "manifest.json")
    version = core.read_json(base / "manifest.json")["package_version"]
    deps = [d["package_version"] for d in manifest["dependencies"] if d["name"] == "deltasimulations-c17"]
    check(deps == [version], f"Delta dependency {deps} differs from installed {version}")
    expected = {(SOUND / f).as_posix() for f in files | {"sound.xml"}} | {GAUGE.as_posix()}
    entries = core.read_json(pack / "layout.json")["content"]
    paths = {row["path"] for row in entries}
    check(len({s.casefold() for s in paths}) == len(entries), "duplicate layout path")
    check(paths == expected, f"unexpected or missing layout entries: {paths ^ expected}")
    actual = {f.relative_to(pack).as_posix() for f in pack.rglob("*") if f.is_file()}
    actual -= {"layout.json", "manifest.json"}
    check(actual == paths, f"unlisted or missing files: {actual ^ paths}")
    for row in entries:
        path = pack / row["path"]
        check(row["size"] == path.stat().st_size > 0, f"{path.name}: stale size")
        check(type(row["date"]) is int and row["date"] > 0, f"{path.name}: invalid FILETIME")


def validate_gauge(native, gauge):
    check(native.tag == gauge.tag == "Gauge" and native.attrib == gauge.attrib, "wrong SYS gauge")
    check([core.signature(e) for e in native] == [core.signature(e) for e in gauge[:len(native)]],
          "native gauge elements changed")
    extra = gauge[len(native):]
    check(extra and all(e.tag == "Element" for e in extra), "missing or invalid gauge extension")
    original = "".join(native.itertext()).replace(" ", "")
    check("(>L:C17_AT_warning,bool)" in original, "missing native autothrottle warning writer")
    values = [one(e, "Select/Value", "gauge").text or "" for e in extra]
    for role in WARNINGS:
        var = localvar(role)
        writers = [v for v in values if f"(>L:{var}," in v]
        if role == "at":
            check(not writers, "duplicate autothrottle warning writer")
            continue
        expected = f"(L:{var}_UNTIL,number) (P:Absolute time,seconds) > (>L:{var},bool)"
        check([v.strip() for v in writers] == [expected], f"{role}: missing or incorrect pulse output")
        check(any(f"0.30 + (>L:{var}_UNTIL,number)" in v for v in values),
              f"{role}: no pulse deadline")


def validate_apu(sound):
    rpm = "APU PCT RPM"
    for node in (sound, one(sound, "PitchCurve", "APU"), one(sound, "VolumeCurve", "APU")):
        check((node.get("SimVar"), node.get("Units", "").upper(), node.get("Index")) ==
              (rpm, "PERCENT", "0"), f"APU {node.tag}: incorrect RPM source")
        if node is sound:
            check(node.get("NodeName") == "APU_Inlet" and node.get("Continuous") == "true"
                  and node.get("ViewPoint") == "Outside" and not node.get("LocalVar"),
                  "APU must be a continuous external sound at APU_Inlet")
            check(one(node, "Range", "APU").attrib == {"LowerBound": "2"}, "wrong APU gate")
            continue
        points = [(float(p.attrib["SimValue"]), float(p.attrib["Output"])) for p in node.findall("Point")]
        check(len(points) >= 2 and all(math.isfinite(x) and math.isfinite(y) for x, y in points)
              and all(a[0] < b[0] for a, b in zip(points, points[1:])), f"invalid APU {node.tag}")
        if node.tag == "PitchCurve":
            check(all(y > 0 for _, y in points), "invalid APU pitch")
        else:
            check(points[0] == (0, 0) and all(0 <= y <= 100 for _, y in points)
                  and any(y > 0 for _, y in points), "invalid APU volume")


def validate_routes(stock, final, specs):
    # Remove only the 14 named native entries and the nine checked alternatives
    # in memory. The core validator compares the entire remaining XML tree.
    original = one(stock, "SimVarSounds", "stock")
    removed = Counter()
    for sound in original.findall("Sound"):
        event = sound.get("WwiseEvent")
        if event in REPLACED:
            removed[event] += 1
            original.remove(sound)
    check(removed == REPLACED and len(list(stock.iter("Sound"))) == 79, "unexpected Delta event set")
    group = one(final, "SimVarSounds", "mix")
    for i, role in enumerate((*WARNINGS, "apu"), 1):
        apu = role == "apu"
        event = "custom_misc_sound_02" if apu else f"custom_warning_cockpit_sound_{i:02}"
        sound = one(group, f"Sound[@WwiseEvent='{event}']", role)
        check(sound.get("WwiseData") == "false" and sound.get("FileName") == "rr17_" + role,
              f"{event}: missing or wrong WAV")
        if apu:
            validate_apu(sound)
        else:
            check(sound.get("LocalVar") == localvar(role) and not sound.get("SimVar")
                  and sound.get("ViewPoint") == "Inside" and sound.get("Continuous") == "false"
                  and sound.get("BreakOnStop") == "false", f"{role}: wrong warning trigger or one-shot flags")
            check(len(sound) == 1 and one(sound, "Range", role).attrib == {"LowerBound": "1"},
                  f"{role}: incorrect warning gate")
        group.remove(sound)
    core.routes(stock, final, specs)


def run(base, qa):
    pack = qa / "final/rr17-c17-sound"
    specs = dict(core.slots())
    files = {core.stem(role, i) + ".wav" for _, role, i, _ in specs.values()}
    hits = {"rr17_" + role + ".wav" for role in WARNINGS}
    files.update(hits | {"rr17_apu.wav"})
    hits.update("rr17_" + wheel + ".wav" for wheel in core.TOUCH)
    check(len(specs) == 32 and len(files) == 37 and len(hits) == 11, "wrong route inventory")
    validate_layout(base, pack, files)
    validate_gauge(ET.parse(base / GAUGE).getroot(), ET.parse(pack / GAUGE).getroot())
    stock = ET.parse(base / SOUND / "sound.xml").getroot()
    package = one(stock, "WwisePackages/MainPackage", "Delta").attrib["Name"]
    check(package == "DeltaSim_C17" and (base / SOUND / (package + ".PC.PCK")).stat().st_size > 0,
          "missing Delta Wwise package")
    validate_routes(stock, ET.parse(pack / SOUND / "sound.xml").getroot(), specs)
    stats = {f: core.samples(pack / SOUND / f, f not in hits) for f in sorted(files)}
    for name, (peak, _) in stats.items():
        check(peak <= round(.49 * 32767), f"{name}: peak {peak} exceeds the mix headroom limit")
    print("PASS OFFLINE ONLY: 79 native events preserved, 14 replaced, 32 core routes, "
          "8 cockpit warnings and exterior APU, SYS gauge, 39 layout entries, "
          f"37 mono PCM16 48 kHz samples (26 loops), peak {max(p for p, _ in stats.values())}/32768, "
          f"largest loop step {max(r for _, r in stats.values()):.2f}x local p99")


if __name__ == "__main__":
    if len(sys.argv) != 3:
        sys.exit("usage: python -B charleston-mix.py DELTA_ROOT AUDIO_QA_DIR")
    try:
        run(Path(sys.argv[1]), Path(sys.argv[2]))
    except (ValueError, OSError, KeyError, TypeError, EOFError, ET.ParseError, wave.Error) as exc:
        sys.exit(f"FAIL OFFLINE ONLY: {exc}")
