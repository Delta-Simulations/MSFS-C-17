"""Build the private, local-only C-17 mix over the output of build.py."""
from pathlib import Path
import hashlib
import json
import shutil
import subprocess
import sys
import xml.etree.ElementTree as ET

import numpy as np
from scipy import ndimage, signal
from scipy.io import wavfile

sr = 48000
name = "rr17-c17-sound"
sound = Path("SimObjects/Airplanes/C17/Sound")
cues = {}


def digest(path):
    with path.open("rb") as fp:
        return hashlib.file_digest(fp, "sha256").hexdigest()


def level(x):
    return (x - np.mean(x)) / max(np.std(x), 1e-9)


def band(x, lo, hi):
    sos = signal.butter(4, [lo, hi], btype="bandpass", output="sos", fs=sr)
    return signal.sosfiltfilt(sos, x)


def fade(x, attack=.012, tail=.023):
    up, down = round(sr * attack), round(sr * tail)
    x[:up] *= np.sin(np.linspace(0, np.pi / 2, up)) ** 2
    x[-down:] *= np.cos(np.linspace(0, np.pi / 2, down)) ** 2
    return x


def save(label, x, db, loop=False):
    x = level(x)
    if not loop:
        x = fade(x, .004, .008)
    x *= min(10 ** (db / 20), .49 / np.max(abs(x)))
    assert .002 < np.std(x) and np.isfinite(x).all() and np.max(abs(x)) < .50
    wavfile.write(folder / ("rr17_" + label + ".wav"), sr, np.rint(x * 32767).astype("<i2"))


def clip(src, start, end):
    cues.setdefault(src, []).append([start, end])
    cmd = [str(ff), "-nostdin", "-v", "error", "-ss", str(start), "-i", str(paths[src]),
           "-t", str(end - start), "-vn", "-ac", "1", "-ar", str(sr), "-f", "f32le", "-"]
    data = np.frombuffer(subprocess.check_output(cmd), dtype="<f4").astype("f8")
    assert abs(data.size - round((end - start) * sr)) < 400
    return data


def isolate(src, start, end, ref, lo=225, hi=4400, reduce=1.55):
    # Estimate only stationary cockpit noise from an adjacent gap. Smooth the
    # time-frequency mask to retain transients and avoid musical noise.
    tune = dict(fs=sr, nperseg=1152, noverlap=960, window="hann")
    x = band(clip(src, start, end), lo, hi)
    if ref is None:
        return fade(level(x))
    background = band(clip(src, *ref), lo, hi)
    _, _, noise = signal.stft(background, **tune)
    _, _, audio = signal.stft(x, **tune)
    floor = np.median(abs(noise) ** 2, axis=1, keepdims=True)
    power = ndimage.gaussian_filter(abs(audio) ** 2, (.7, 1.5))
    gain = np.clip(1 - reduce * floor / (power + 1e-15), .008, 1)
    gain = ndimage.gaussian_filter(gain, (.7, 1.6))
    _, clean = signal.istft(audio * gain, **tune)
    return fade(level(clean[:len(x)]))


def paired(tone, speech, delay):
    gap = round(sr * delay) - len(tone)
    assert gap > 0
    return np.r_[tone * .83, np.zeros(gap), speech]


def voices():
    # These are distinct source announcements. The two warbles share a
    # cadence, but the words and the disconnect inputs are different.
    ap_bg = (47.82, 48.34)
    ap_chirp = isolate("night", 48.38, 49.30, ap_bg, 475, 5200, 2.2)
    ap_name = isolate("night", 49.47, 50.44, ap_bg, 235, 4300, 1.95)
    save("ap", paired(ap_chirp, ap_name, 1.09), -19)
    at_bg = (619.60, 620.07)
    at_chirp = isolate("cloud", 620.13, 621.04, at_bg, 475, 5200, 2.2)
    at_name = isolate("cloud", 621.18, 622.23, at_bg, 235, 4300, 1.95)
    save("at", paired(at_chirp, at_name, 1.05), -19.5)
    save("fivehundred", isolate("partial", 30.11, 31.12, None, 190, 5400), -19)
    save("fifty", isolate("march", 261.97, 262.51, (261.42, 261.92)), -19)
    save("minimum", isolate("march", 255.55, 256.19, (254.96, 255.49)), -19)
    save("ding", isolate("march", 250.065, 250.340, (249.42, 250.02), 360, 2440, 3.6), -21.5)
    save("approach", isolate("march", 10.85, 11.69, (10.26, 10.80), 370, 2500, 3.3), -22)
    dev = isolate("cloud", 720.57, 721.40, (719.94, 720.52), 380, 2700, 3)
    word = isolate("cloud", 721.53, 722.30, (719.94, 720.52))
    save("deviate", paired(dev, word, .96), -19.5)


def cycle(x, seconds=.5):
    n = round(sr * seconds)
    assert len(x) > 3 * n
    a = np.linspace(0, np.pi / 2, n)
    joint = x[-n:] * np.cos(a) + x[:n] * np.sin(a)
    result = np.r_[x[n:-n], joint]
    return level(np.roll(result, len(result) // 3))


def airframe():
    # Mix recorded power and touchdown into the existing 4 separate voices.
    # Always rotate the original track rather than cutting at its wrap.
    def augment(label, other, amount, db, seed):
        rate, data = wavfile.read(folder / ("rr17_" + label + ".wav"))
        assert rate == sr
        n = min(len(data), len(other))
        v = level(np.roll(data.astype(float), seed * 19717)[:n])
        y = level(np.roll(other, seed * 4189)[:n])
        save(label, cycle(v + amount * y), db, loop=True)
    thrust = clip("cloud", 146.45, 157.55)
    whine = clip("cloud", 231.1, 239.0)
    for i in range(1, 5):
        augment(f"cabin{i}", band(thrust, 65, 1150), .52, -30, i)
        augment(f"inlet{i}", band(whine, 520, 3600), .27, -26, i)
    augment("roll", band(clip("cloud", 878, 884), 35, 460), .37, -26, 3)
    impact = band(clip("cloud", 837.36, 838.05), 39, 1100)
    for label in ("left", "right"):
        _, wav = wavfile.read(folder / ("rr17_" + label + ".wav"))
        hit = level(impact[:len(wav)]) * np.exp(-np.arange(len(wav)) / (.25 * sr))
        save(label, level(wav.astype(float)) + .65 * fade(hit), -27)
    # APU reference ebq8t4DfQ-o settles around 805 Hz with a 1.61 kHz
    # harmonic. Use our own tones and a public-domain turbine bed.
    bed = cycle(band(clip("line", 22, 35), 360, 4200))
    phase = 2 * np.pi * np.arange(len(bed)) / len(bed)
    f = round(805 * len(bed) / sr)
    y = bed + .30 * np.sin(f * phase + .39 * np.sin(5 * phase))
    y += .16 * np.sin(2 * f * phase + .6 * np.sin(8 * phase))
    save("apu", y, -30, loop=True)

# Replacement entries share a single named pulse per logical cue. Leave every
# other stock event, including all the remaining radio altitude calls, intact.
routes = {
    "AP_warning": "ap", "AT_warning": "at", "GPWS_500": "fivehundred",
    "GPWS_50": "fifty", "Landing_MDA": "minimum", "Landing_100Above": "ding",
    "AP_Alt_approach": "approach", "AP_Alt_deviate": "deviate"
}


def event_xml():
    path = folder / "sound.xml"
    root = ET.parse(path, parser=ET.XMLParser(target=ET.TreeBuilder(insert_comments=True)))
    group = root.find("SimVarSounds")
    old = [x for x in group.findall("Sound") if x.get("WwiseEvent") in routes]
    assert len(old) == 14
    for x in old:
        group.remove(x)
    for i, label in enumerate(routes.values(), 1):
        var = "C17_AT_warning" if label == "at" else "RR17_AUDIO_" + label.upper()
        x = ET.SubElement(group, "Sound", WwiseData="false",
                          WwiseEvent=f"custom_warning_cockpit_sound_{i:02}",
                          FileName="rr17_" + label, ViewPoint="Inside", LocalVar=var,
                          Continuous="false", BreakOnStop="false")
        ET.SubElement(x, "Range", LowerBound="1")
    apu = dict(SimVar="APU PCT RPM", Units="PERCENT", Index="0")
    x = ET.SubElement(group, "Sound", WwiseData="false", WwiseEvent="custom_misc_sound_02",
                      FileName="rr17_apu", ViewPoint="Outside", Continuous="true",
                      NodeName="APU_Inlet", FullScaleDistance="11", FadeOutType="2",
                      FadeOutTime=".4", **apu)
    ET.SubElement(x, "Range", LowerBound="2")
    for key, pts in [("PitchCurve", [(0, .32), (24, .48), (68, .75), (100, 1), (110, 1.06)]),
                     ("VolumeCurve", [(0, 0), (8, 1), (30, 7), (68, 16), (100, 29), (110, 29)])]:
        curve = ET.SubElement(x, key, apu)
        for value, out in pts:
            ET.SubElement(curve, "Point", SimValue=str(value), Output=str(out))
    ET.indent(root, space="  ")
    root.write(path, encoding="utf-8", xml_declaration=True)


def package_files():
    def dump(dest, data):
        dest.write_text(json.dumps(data, indent=2) + "\n", encoding="utf-8")
    manifest = json.loads((core / "manifest.json").read_text("utf-8"))
    manifest.update(package_version="0.2.0", title="RR17 C-17 | Flight line and flight deck | Personal")
    dump(pack / "manifest.json", manifest)
    files = sorted(p for p in (pack / "SimObjects").rglob("*") if p.is_file())
    assert len(files) == 39 and sum(f.suffix == ".wav" for f in files) == 37
    dump(pack / "layout.json", dict(content=[dict(path=p.relative_to(pack).as_posix(),
         size=p.stat().st_size, date=p.stat().st_mtime_ns // 100 + 116444736000000000) for p in files]))
    credits = (qa / "Credits.txt").read_text("utf-8")
    credits += """
Personal mix. Keep local. Times below are start and end in source seconds.
march | User supplied March Air Reserve Base cockpit MP3.
night | USAF night flight, DVIDS 391315.
cloud | CloudNine https://youtu.be/UR3DWeZv4zM used under the user's license.
line | USAF, DVIDS 842153.
partial | Aircraft Guy https://youtu.be/D4U9ljbtkxg personal reference. No public distribution grant verified.
APU profile | Turn & Burn https://youtu.be/ebq8t4DfQ-o analysis only. No samples copied.
AP and AT use one warble and one spoken identifier per disconnect.
"""
    (pack.parent / "Credits.txt").write_text(credits + json.dumps(cues, indent=2) + "\n", "utf-8")
    dump(pack.parent / "hashes.json", {p.relative_to(pack).as_posix(): digest(p) for p in files})


if __name__ == "__main__":
    original, qa, mp3 = [Path(s).resolve() for s in sys.argv[1:4]]
    assert qa.name == "charleston-audio" and "community" not in str(qa).lower()
    assert original.name == "deltasimulations-c17"
    pool = qa / "sources"
    paths = dict(march=mp3, night=pool / "391315.mp4", line=pool / "842153.mp4",
                 cloud=pool / "cloudnine-audio.m4a", partial=pool / "free-sounds.m4a")
    catalog = json.loads(Path(__file__).with_name("sources.json").read_text())
    expected = dict(march="00f8061e5d9a04694e84803074088c00abd01d3412fc9b46388a41ae825c3d5b",
                    cloud="598fffd104d8e82533930ea1e087135198fe7c96d3e7d9b067e38e8727451cd0",
                    partial="4dc7c69099b2764dc6d680dd4b73ca211dc8c71fc172b1d6ced4829f9c82eebe",
                    night=catalog["391315"]["sha256"], line=catalog["842153"]["sha256"])
    for src, value in paths.items():
        assert digest(value) == expected[src], src
    ff = next((qa / "lib/imageio_ffmpeg/binaries").glob("ffmpeg*.exe"))
    core = qa / name
    draft = "--audition" in sys.argv
    pack = qa / ("audition" if draft else "final") / name
    folder = pack / sound
    assert folder.resolve() == folder
    for tree in (core, pack):
        assert tree.resolve() == tree and all(not f.is_symlink() and not f.is_junction() for f in tree.rglob("*"))
    shutil.copytree(core, pack, dirs_exist_ok=True)
    voices()
    airframe()
    event_xml()
    if not draft:
        from trigger_overlay import build
        build(original, pack)
        package_files()
    print("Audition only" if draft else "Package staged", pack)
