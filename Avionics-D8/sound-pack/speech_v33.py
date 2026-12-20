"""Offline Windows SAPI fallback for missing RR17 simulator voice cues."""

import json
import math
import os
from pathlib import Path
import re
import subprocess
import tempfile

import numpy as np
from scipy import ndimage, signal
from scipy.io import wavfile


_RATE = 48000
# Send utterances as data, never as part of a shell command. Route the synth
# to the null sink between files, including when voice selection fails.
_SYNTH = r"""
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Speech
$job = [Console]::In.ReadToEnd() | ConvertFrom-Json
$synth = New-Object System.Speech.Synthesis.SpeechSynthesizer
try {
    $synth.SetOutputToNull()
    $voices = @($synth.GetInstalledVoices() | Where-Object {
        $_.Enabled -and $_.VoiceInfo.Culture.TwoLetterISOLanguageName -eq 'en'
    } | ForEach-Object { $_.VoiceInfo })
    if (-not $voices.Count) { throw 'An English SAPI voice is required.' }
    $voice = $voices | Sort-Object @{Expression={ $_.Gender -ne 'Male' }},
        @{Expression={ $_.Culture.Name -ne 'en-US' }}, Name | Select-Object -First 1
    $synth.SelectVoice($voice.Name)
    foreach ($item in $job.lines) {
        # David's 'twenty' has a longer release than the adjacent calls.
        $synth.Rate = if ($item.text.Trim() -eq 'Twenty') { 0 } else { -1 }
        $synth.SetOutputToWaveFile($item.file)
        try { $synth.Speak([string]$item.text) }
        finally { $synth.SetOutputToNull() }
    }
} finally { $synth.Dispose() }
"""


def _prepare(source):
    rate, samples = wavfile.read(source)
    if samples.ndim != 1 or samples.dtype != np.int16 or not len(samples):
        raise ValueError(f"Unexpected SAPI audio format in {source.name}")
    factor = math.gcd(rate, _RATE)
    x = signal.resample_poly(samples.astype(float) / 32768, _RATE // factor, rate // factor)
    band = signal.butter(3, [195, 4550], fs=_RATE, btype="bandpass", output="sos")
    x = signal.sosfiltfilt(band, x)

    # Preserve the initial fricative of 'forty' and the ends of quiet words.
    power = ndimage.uniform_filter1d(x * x, round(.004 * _RATE))
    active = np.flatnonzero(power > max(1e-10, power.max() * 10 ** -4.2))
    if not len(active):
        raise ValueError(f"Silent voice recording in {source.name}")
    first = max(0, active[0] - round(.003 * _RATE))
    x = x[first:active[-1] + round(.005 * _RATE) + 1].copy()
    if len(x) < _RATE // 20:
        raise ValueError(f"Truncated voice recording in {source.name}")
    for part, seconds in ((x, .004), (x[::-1], .007)):
        n = round(_RATE * seconds)
        part[:n] *= np.sin(np.linspace(0, np.pi / 2, n)) ** 2

    # Aim for -20 dBFS after smooth peak limiting, with rounding headroom.
    x *= .1 / np.sqrt(np.mean(x * x))
    lo, hi = 1., 4.
    for _ in range(16):
        gain = (lo + hi) * .5
        y = gain * x / (1 + (gain * x / .4745) ** 6) ** (1 / 6)
        if np.mean(y * y) < .01:
            lo = gain
        else:
            hi = gain
    if not (.0999 < np.sqrt(np.mean(y * y)) < .1001 and np.max(abs(y)) <= .475):
        raise ValueError(f"Unexpected voice cue level in {source.name}")
    return np.rint(y * 32767).astype("<i2")


def render(folder: Path, words: dict[str, str]) -> None:
    """Create rr17_<stem>.wav for each requested line without speaker output."""
    if not words:
        return
    for stem, text in words.items():
        if not re.fullmatch(r"[A-Za-z0-9_-]+", stem) or not isinstance(text, str) or not text.strip():
            raise ValueError(f"Invalid voice cue: {stem!r}")
    folder = Path(folder).resolve()
    folder.mkdir(parents=True, exist_ok=True)
    shell = Path(os.environ["SystemRoot"]) / "System32/WindowsPowerShell/v1.0/powershell.exe"
    with tempfile.TemporaryDirectory(prefix="rr17-sapi-", dir=folder) as tmp:
        lines = [{"file": str(Path(tmp) / f"{stem}.wav"), "text": text}
                 for stem, text in words.items()]
        subprocess.run(
            [str(shell), "-NoProfile", "-NonInteractive", "-Command", _SYNTH],
            input=json.dumps({"lines": lines}, ensure_ascii=True).encode("ascii"),
            check=True, timeout=30 + 5 * len(lines), creationflags=subprocess.CREATE_NO_WINDOW,
        )
        cues = [_prepare(Path(line["file"])) for line in lines]
        for stem, cue in zip(words, cues):
            wavfile.write(folder / f"rr17_{stem}.wav", _RATE, cue)
