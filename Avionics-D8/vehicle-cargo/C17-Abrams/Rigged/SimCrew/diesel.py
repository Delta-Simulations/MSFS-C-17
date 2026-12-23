"""Standalone mixed-load armored vehicle audio builder. Run with python -B diesel.py for in-memory QA."""
from pathlib import Path
import os
from hashlib import sha256
from io import BytesIO
from xml.etree import ElementTree as ET
import wave
import numpy as np

SOURCE = (Path(os.environ.get("C17_CARGO_FIXTURES", Path(__file__).resolve().parent.parent/"inputs")) / "FullRecovery" /
          "stage/deltasimulations-c17/SimObjects/Airplanes/C17/Sound")
XML_HASH = "e41c1b0e875cb103d4e8d605c87483b9b5dafb1ec7015c46989da3b7c5e2e016"
FILE = "RR17_OSHKOSH_DIESEL"
EVENT = "custom_misc_sound_09"
TRIGGER = "RR17_M1_TRUCK_RUN"
RATE, SECONDS = 48000, 8


def rms(signal):
    return np.sqrt(np.mean(signal**2))


def synthesize():
    """Make a cyclic V8 under light throttle with soft tire and deck rumble.

    The loop consists of 80 complete four-stroke cycles at a mean 1200 rpm.
    Filtering in circular time preserves each pressure tail across the seam.
    """
    rng = np.random.default_rng(6017)
    count = RATE * SECONDS
    t = np.arange(count) / RATE
    phase = t * (2 * np.pi / SECONDS)
    hz = np.fft.rfftfreq(count, 1 / RATE)
    omega = 2j * np.pi * hz

    def shape(x, lo, hi, *modes):
        # Soft rolloff around the useful band, damped body and exhaust resonances.
        response = ((hz / lo)**6 / (1 + (hz / lo)**6) / (1 + (hz / hi)**6))**.5
        if modes:
            response = response * (1 + sum(
                gain / (1 + 1j * (hz - center) / bandwidth)
                for center, bandwidth, gain in modes))
        y = np.fft.irfft(np.fft.rfft(x) * response)
        return y / rms(y)

    def noise(lo, hi):
        return shape(rng.standard_normal(count), lo, hi)

    # Integrate slow governor wander and small cyclic speed changes. Compute
    # the event times directly to avoid beat-frequency artifacts from rounding.
    rpm = (1200 + 84 * np.sin(phase - 1.35) + 25 * np.sin(phase * 3 + .43)
           + 16 * np.sin(phase * 5) + 9 * noise(.7, 2.8) + 5 * noise(8, 19))
    cycles = np.cumsum(rpm) / (120 * RATE)
    hits = np.interp((np.arange(640)+.25)/8, cycles, t)
    bank = np.tile([-1, 1, 1, -1, 1, -1, -1, 1], 80)
    hits += rng.normal(0, .000105, len(hits))
    levels = (np.tile([1, .88, .91, .89, .98, .85, .84, .88], 80)
              * rng.normal(1, .095, len(hits)))
    load = 1 + .10 * np.sin(phase - .9) + .034 * np.sin(phase * 3 + .87)

    def events(delays, gains):
        samples = (hits + delays) * RATE
        whole = np.floor(samples).astype(int)
        frac = samples - whole
        pulse = np.zeros(count)
        np.add.at(pulse, whole % count, gains * (1-frac))
        np.add.at(pulse, (whole+1) % count, gains * frac)
        return np.fft.rfft(pulse)

    # Slightly different paths to the exhaust collector on the two banks.
    firing = events(.00096 * bank, levels * (1 + .11 * bank))
    exhaust = np.fft.irfft(firing / (1 + .0017 * omega)**2
                           * (1 - .45 * np.exp(-.0046 * omega)))
    exhaust = shape(exhaust, 46, 625, (106, 32, 1.2), (218, 36, .9))
    chuff = np.fft.irfft(firing / (1 + .0043 * omega) / (1 + .00086 * omega))
    chuff /= rms(chuff)
    intake = shape((.3 + chuff) * noise(64, 1050), 64, 1240,
                   (143, 57, 1.1), (347, 127, .42))

    # Deeper block noise and brief injector clatter at each cylinder event.
    ignition = events(0, levels * rng.normal(1, .12, len(hits)))
    ring = np.fft.irfft(ignition / (1 + .0006 * omega)**2)
    block = shape(ring, 127, 1800, (276, 32, 1.36), (488, 42, 1), (765, 70, .84))
    knock = np.fft.irfft(ignition / (1 + .00145 * omega) / (1 + .00008 * omega))
    injectors = shape(knock * noise(540, 5000), 480, 5770,
                      (973, 218, 1.3), (2025, 180, 1.52), (3270, 260, .47))
    tire = ((noise(59, 218) + .38 * noise(353, 850) + .14 * noise(1280, 3110))
            * (1 + .16 * noise(.5, 3) + .06 * np.sin(2 * phase)))
    # Belt fan rush follows load with a slight lag. Keep the rhythmic
    # block knock behind it so the idle does not sound like a metronome.
    fan_speed=np.roll(rpm,RATE//4)
    fan_turns=np.cumsum(fan_speed)/RATE/60.
    fan_air=noise(127,1260)*(1.+.23*np.sin(2*np.pi*fan_turns*9))
    fan_air+=.14*np.sin(2*np.pi*fan_turns*18)+.18*noise(1580,3920)
    hiss=noise(610,2590)*(.82+np.roll(load-1.,RATE//3)*2)
    mix = (load * (.49 * exhaust + .28 * block + .28 * intake + .16 * injectors)
           + .24 * tire + .33 * fan_air + .145 * hiss)

    # A few early reflections from the underside of the aircraft.
    mix += .16 * np.roll(mix, 326) + .11 * np.roll(mix, 572) + .07 * np.roll(mix, 831)
    mix = np.tanh(mix / (3.1 * rms(mix)))
    mix = shape(mix, 48, 6260) * 10**(-23.65 / 20)
    samples = np.rint(32767 * mix).astype(np.int32)
    if abs(samples).max() >= 32767:
        raise ValueError("Clipped diesel audio")
    # Place the seam on a naturally quiet crossing. Avoid a fade to silence on each loop.
    energy = sum(np.roll(samples.astype(float), i)**2 for i in range(-2, 4))
    start = np.argmin(energy)
    return np.roll(samples, -start).astype("<i2")


def build():
    """Return the sound definition and PCM data without writing to the package."""
    raw = (SOURCE / "sound.xml").read_bytes()
    if sha256(raw).hexdigest() != XML_HASH:
        raise ValueError("Expected the tested FullRecovery sound.xml")
    end = b"</SimVarSounds>"
    if raw.count(end) != 1 or any(s.lower().encode() in raw.lower() for s in (EVENT, FILE, TRIGGER)):
        raise ValueError("Unexpected SimVarSounds block or occupied event slot")
    nl = b"\r\n" if b"\r\n" in raw else b"\n"
    lines = [
        f'    <Sound WwiseData="false" WwiseEvent="{EVENT}" FileName="{FILE}" ViewPoint="All" '
        f'PositionZ="-11" FullScaleDistance="14" Continuous="true" BreakOnStop="false" '
        f'FadeOutType="2" FadeOutTime="0.24" LocalVar="{TRIGGER}">',
        '      <Range LowerBound="0.5" />', '    </Sound>', '']
    event = nl.join(line.encode("ascii") for line in lines)
    xml = raw.replace(end, event + end)
    out = BytesIO()
    with wave.open(out, "wb") as wav:
        wav.setparams((1, 2, RATE, 0, "NONE", "not compressed"))
        wav.writeframes(synthesize().tobytes())
    return {"sound.xml": xml, FILE + ".wav": out.getvalue()}


def check():
    payload = build()
    raw = (SOURCE / "sound.xml").read_bytes()
    old = ET.fromstring(raw).findall("./SimVarSounds/Sound")
    new = ET.fromstring(payload["sound.xml"]).findall("./SimVarSounds/Sound")
    assert len(new) == len(old) + 1
    assert all(ET.tostring(a).strip() == ET.tostring(b).strip() for a,b in zip(old, new))
    expected = dict(old[-4].attrib, WwiseEvent=EVENT, FileName=FILE, LocalVar=TRIGGER)
    assert new[-1].attrib == expected and new[-1].find("Range").get("LowerBound") == "0.5"
    with wave.open(BytesIO(payload[FILE + ".wav"]), "rb") as wav:
        assert wav.getparams()[:5] == (1, 2, RATE, RATE*SECONDS, "NONE")
        x = np.frombuffer(wav.readframes(RATE*SECONDS), "<i2").astype(float)
    peak, avg = 20*np.log10([abs(x).max()/32768, rms(x)/32768])
    delta = abs(x[-1] - x[0])
    assert -24 < avg < -21 and -16 < peak < -6 and abs(x.mean()) < .2
    assert delta < rms(np.diff(x)) and max(abs(x[0]), abs(x[-1])) < 128
    blocks = 20*np.log10(np.mean(x.reshape(-1, RATE//5)**2, axis=1)**.5/32768)
    assert np.ptp(blocks) < 6
    print(f"{EVENT} {TRIGGER}, {len(x)} frames, mono 16-bit PCM {RATE} Hz")
    print(f"Peak {peak:.2f} dBFS, RMS {avg:.2f} dBFS, block range {np.ptp(blocks):.2f} dB")
    print(f"Seam step {delta:.0f} vs RMS step {rms(np.diff(x)):.0f}, DC {x.mean():.3f}")
    print("SHA256", sha256(payload[FILE + ".wav"]).hexdigest())


if __name__ == "__main__":
    check()
