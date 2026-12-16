"""Local audition of the staged WAV layers, not a capture of MSFS or the PCK.

python -B preview.py <D8-screen-qa/charleston-audio>
The short sequence uses illustrative engine, ground and camera tracks.
It skips the cruise, with a transition from climb to approach at 27 s.
"""
from pathlib import Path
import hashlib
import json
import sys
import xml.etree.ElementTree as ET

import numpy as np
from scipy.io import wavfile
from scipy.signal import resample_poly, butter, sosfiltfilt


SR = 48000
SECONDS = 42
HZ = 200
T = np.arange(SECONDS * HZ + 1) / HZ
IMPACTS = {"LEFT_TOUCHDOWN": (31.0, -.54),
           "RIGHT_TOUCHDOWN": (31.115, .54),
           "CENTER_TOUCHDOWN": (32.24, 0.)}


def track(*pairs):
    return np.interp(T, *zip(*pairs))


def ease(x):
    u = np.clip(x, 0, 1)
    return u * u * (3 - 2 * u)


def controls():
    # The rates and timing are compressed for a short review.
    values = {
        ("APU PCT RPM", 0): track((0, 12), (.8, 50), (2.7, 99), (6, 100), (9.8, 0)),
        ("GROUND VELOCITY", 0): track((0, 0), (12, 0), (15, 21), (19, 76), (23, 129),
                                      (24.8, 148), (27, 164), (31, 132), (34, 105),
                                      (37, 68), (40, 37), (42, 15)),
        ("SIM ON GROUND", 0): ((T < 24.8) | (T >= 31)).astype(float),
    }
    values["AIRSPEED INDICATED", 0] = values["GROUND VELOCITY", 0] + 7
    for i, start in enumerate((4.2, 5., 5.8, 6.6), 1):
        values["TURB ENG N2", i] = track((start, 0), (start + 1.4, 26),
                                        (start + 3.5, 59), (12, 89))
        values["TURB ENG N1", i] = track(
            (start + .55, 0), (start + 1.7, 7), (start + 3.45, 22), (10.3, 23),
            (11.8, 54), (14, 90), (17, 93), (24.85, 95), (26.7, 85), (28.8, 42),
            (30.95, 23), (32.3, 23), (34, 75), (35.75, 81), (38.4, 66),
            (40.15, 22), (42, 21)) * (1 + .003 * (i - 2.5))
        values["TURB ENG REVERSE NOZZLE PERCENT", i] = track(
            (32.4, 0), (33.2, 100), (39, 100), (39.75, 0))
    return values


def sim(control, values):
    return values[control.attrib["SimVar"], int(control.get("Index", "0"))]


def curve(event, name, values):
    curve_node = event.find(name + "Curve")
    if curve_node is None:
        return np.full_like(T, 100. if name == "Volume" else 1.)
    points = [(float(e.attrib["SimValue"]), float(e.attrib["Output"]))
              for e in curve_node.findall("Point")]
    x, y = zip(*points)
    assert np.all(np.diff(x) > 0)
    return np.interp(sim(curve_node, values), x, y)


def envelope(event, values):
    # SDK maps VolumeCurve=50 to -3 dB. Convert power to amplitude.
    amp = np.sqrt(np.clip(curve(event, "Volume", values) / 100, 0, 1))
    if event.get("StateOn") == "false":
        amp *= values["TURB ENG N2", int(event.attrib["EngineIndex"])] < 59
    for rule in [event, *event.findall("Requires")]:
        ranges = rule.findall("Range")
        if not ranges:
            continue
        control = sim(rule, values)
        opened = np.zeros(len(T), bool)
        for r in ranges:
            opened |= ((control >= float(r.get("LowerBound", "-inf"))) &
                       (control <= float(r.get("UpperBound", "inf"))))
        # Fade the legs at activation and release, particularly wheels off.
        gate = opened.astype(float)
        for edge in np.flatnonzero(np.diff(gate)) + 1:
            delay = float(event.get("FadeOutTime", ".1")) if not opened[edge] else .045
            end = min(len(T), edge + max(1, round(delay * HZ)))
            out = ease(np.arange(end - edge) / (delay * HZ))
            gate[edge:end] = out if opened[edge] else 1 - out
        amp *= gate
    # Equal-power camera transitions. Approximate the bearing during the
    # exterior pass. Distance, cabin acoustics and Wwise buses are not rendered.
    inside = ease((T - 13.75) / 1.5) * (1 - ease((T - 35) / 1.25))
    amp *= {"Inside": np.sqrt(inside), "Outside": np.sqrt(1 - inside),
            "All": 1.}[event.get("ViewPoint", "All")]
    if "ConeHeading" in event.attrib:
        angle = np.abs(track((0, 31), (9, 28), (13.75, 142), (35, 138), (42, 94)) -
                       float(event.attrib["ConeHeading"]))
        inner, outer = [float(event.attrib[a]) / 2 for a in ("InsideConeAngle", "OutsideConeAngle")]
        shade = np.clip((angle - inner) / (outer - inner), 0, 1)
        amp *= 10 ** ((float(event.attrib["OutsideConeVolume"]) - 10000) * shade / 2000)
    return amp


def stereo(y, pan):
    return y[:, None] * np.sqrt(.5 * np.array([1 - pan, 1 + pan]))


def layer(mix, event, samples, values):
    name = event.attrib["WwiseEvent"]
    level = envelope(event, values)
    if name in IMPACTS:
        sec, pan = IMPACTS[name]
        start = round(sec * SR)
        mix[start:start+len(samples)] += stereo(samples * np.interp(sec, T, level), pan)
        return
    assert event.get("Continuous") == "true", name
    index = int(event.get("EngineIndex", event.get("Index", "0")))
    pan = {0: 0., 1: -.72, 2: -.34, 3: .34, 4: .72}[index]
    if event.get("ViewPoint") == "Inside":
        pan *= .57
    if event.get("NodeName") == "APU_Inlet":
        pan = -.19
    speed = curve(event, "Pitch", values)
    assert np.all(speed > 0) and np.max(level) > 0
    # Integrate continuously over each audible run. Both interpolation and
    # the anti-alias filter wrap the loop, avoiding a discontinuity at sample 0.
    fastest = speed[level > 0].max()
    if fastest > 1.01:
        sos = butter(8, .91 / fastest, output="sos")
        samples = sosfiltfilt(sos, np.pad(samples, 128, mode="wrap"))[128:-128]
    source = np.r_[samples, samples[0]]
    knots = np.arange(len(source))
    edges = np.flatnonzero(np.diff(np.r_[False, level > 0, False]))
    for first, last in edges.reshape(-1, 2):
        a, b = max(0, first-1) * SR // HZ, min(len(T)-1, last) * SR // HZ
        t = np.arange(a, b) / SR
        phase = np.cumsum(np.interp(t, T, speed))
        phase -= phase[0]
        y = np.interp(phase % len(samples), knots, source)
        mix[a:b] += stereo(y * np.interp(t, T, level), pan)


def master(path, signal):
    # Single peak trim per reel. Check inter-sample peaks at four times SR.
    assert signal.ndim == 2 and signal.shape[1] == 2 and np.all(np.isfinite(signal))
    peak = max(float(abs(resample_poly(ch, 4, 1)).max()) for ch in signal.T)
    assert peak > 0
    signal *= 10**(-2.5/20) / peak
    assert np.max(np.abs(signal)) < .8
    audio = np.rint(signal * 32767).astype("<i2")
    assert path.resolve() == path and not path.is_symlink()
    wavfile.write(path, SR, audio)
    rate, check = wavfile.read(path)
    assert rate == SR and np.array_equal(audio, check)
    print(f"{path.name} {len(signal)/SR:.3f} s, stereo 48 kHz, "
          f"{20*np.log10(np.max(np.abs(signal))):.2f} dBFS peak, "
          f"{10*np.log10((signal**2).mean()):.2f} dBFS RMS")


def render(qa):
    assert qa.name == "charleston-audio" and "community" not in str(qa).lower()
    dest = qa / "final"
    pack = dest / "rr17-c17-sound"
    sound = pack / "SimObjects/Airplanes/C17/Sound"
    assert sound.resolve(strict=True) == sound
    manifest = json.loads((dest / "hashes.json").read_text("utf-8"))
    for rel, digest in manifest.items():
        path = pack / rel
        assert path.resolve(strict=True).is_relative_to(pack)
        assert hashlib.sha256(path.read_bytes()).hexdigest() == digest.lower(), rel
    root = ET.parse(sound / "sound.xml")
    events = root.findall('.//Sound[@WwiseData="false"]')
    values, used, alerts = controls(), set(), []
    mix = np.zeros((SECONDS * SR, 2))
    for event in events:
        file = sound / (event.attrib["FileName"] + ".wav")
        assert file.parent == sound and file.relative_to(pack).as_posix() in manifest
        rate, y = wavfile.read(file)
        assert rate == SR and y.ndim == 1 and y.dtype == np.int16
        y = y.astype(float) / 32768
        used.add(file)
        if event.attrib["WwiseEvent"].startswith("custom_warning_cockpit_sound_"):
            alerts.append((file.stem, y))
        else:
            layer(mix, event, y, values)
    assert used == set(sound.glob("*.wav")) and len(alerts) == 8
    # Mild, fixed listening compensation for the two quieter perspectives.
    gain = track((0, 7), (4.4, 7), (8.5, 1), (12, -2), (13.75, -2),
                 (15.25, 2.5), (29, 3.5), (32.5, 2.5), (35, 2),
                 (36.25, -2), (40, -1), (42, 1))
    fade = ease(T/.20)*ease((SECONDS-T)/1.1)
    mix *= np.interp(np.arange(len(mix))/SR, T, fade * 10**(gain/20))[:, None]
    master(dest / "Flight deck preview.wav", mix)
    reel = [np.zeros(round(.25*SR))]
    for name, y in alerts:
        print(f"{sum(map(len, reel))/SR:.3f} s  {name}")
        reel.extend([y, np.zeros(round(.58*SR))])
    master(dest / "Alerts.wav", stereo(np.concatenate(reel), 0))
    print("All", len(used), "package WAVs accounted for. Offline preview only.")


if __name__ == "__main__":
    render(Path(sys.argv[1]).resolve(strict=True))
