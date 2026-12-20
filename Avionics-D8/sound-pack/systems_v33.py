"""Original, deterministic C-17 systems Foley. No recordings or sample libraries.

Call render(output_directory) from the offline sound pack builder. All sounds
except the contactor and flag are seamless loops, 48 kHz mono.
"""
from pathlib import Path

import numpy as np
from scipy.fft import irfft, rfft, rfftfreq
from scipy.io import wavfile

SR = 48000
TAU = 2 * np.pi


def _unit(y):
    return (y - y.mean()) / y.std()


class _Bed:
    """Synthesize on a circle so the noise, oscillator phase and tails wrap."""

    def __init__(self, duration, seed):
        self.rng = np.random.default_rng(718700 + seed)
        self.n = int(round(SR * duration))
        self.t = np.arange(self.n) / SR
        self.freq = rfftfreq(self.n, 1 / SR)

    def band(self, lo, hi):
        # Smooth spectral shoulders prevent ringing in narrow noise bands.
        spectrum = rfft(self.rng.standard_normal(self.n))
        spectrum /= np.sqrt((1 + (lo / np.maximum(self.freq, .01))**6)
                            * (1 + (self.freq / hi)**6))
        spectrum[0] = 0
        return _unit(irfft(spectrum, n=self.n))

    def tone(self, hz, modulation=0):
        cycles = round(hz * self.n / SR)
        return np.sin(TAU * cycles * (self.t * SR / self.n) + modulation)

    def impulses(self, times, gains, modes, decay):
        """Tick or patter train exciting a set of damped panel modes."""
        events = np.zeros(self.n)
        np.add.at(events, np.rint(SR * times).astype(int) % self.n, gains)
        response = sum(amp * np.sin(TAU * hz * self.t) for hz, amp in modes)
        response *= -np.expm1(-self.t * 8500) * np.exp(-self.t * decay)
        return _unit(irfft(rfft(events) * rfft(response), n=self.n))


def _save(folder, label, audio, db, *, loop=True):
    y = _unit(audio)
    if loop:
        # Pick a quiet cut without adding a periodic fade or a silent gap.
        cost = np.abs(y) + np.abs(np.roll(y, 1)) + .25 * np.abs(np.roll(y, -1))
        y = np.roll(y, -int(cost.argmin()))
    else:
        ramp = np.sin(np.linspace(0, np.pi / 2, 192))**2
        y[:len(ramp)] *= ramp
        y[-len(ramp):] *= ramp[::-1]
    y *= 10**(db / 20) / np.sqrt(np.mean(y**2))
    if not np.isfinite(y).all() or np.max(np.abs(y)) >= .95:
        raise ValueError(f'Invalid peak in {label}')
    path = folder / f'rr17_{label}.wav'
    if path.is_symlink() or (path.exists() and path.stat().st_nlink != 1):
        raise ValueError(f'Linked sound file {path}')
    wavfile.write(path, SR, np.rint(y * 32767).astype('<i2'))


def render(folder):
    """Create the ten new WAVs. Each independent seed survives rebuilds."""
    folder = Path(folder).resolve()
    if 'community' in str(folder).lower():
        raise ValueError('Use a staging folder')
    folder.mkdir(parents=True, exist_ok=True)

    # PACS air outlet and recirculation fan. Slow, shallow changes in pressure.
    b = _Bed(5.5, 1)
    flow = 1 + .044 * b.band(.3, 1.3)
    air = .59 * b.band(110, 440) + .48 * b.band(310, 1480) + .23 * b.band(1100, 6100)
    fan = b.tone(184, .18 * b.tone(.55)) + .36 * b.tone(368)
    _save(folder, 'pacs', flow * air + .085 * fan, -38)

    # Transformer fundamental with a softer magnetostriction harmonic.
    b = _Bed(4, 2)
    hum = .79 * b.tone(400) + .25 * b.tone(800, .54) + .055 * b.tone(1200, .34)
    _save(folder, 'hum', hum * (1 + .037 * b.tone(1.25)) + .10 * b.band(160, 590), -42)

    # Contactor armature, contact bounce, then a lower housing resonance.
    b = _Bed(.34, 3)
    clicks = np.array([.009, .020, .023, .039])
    snap = b.impulses(clicks, [1, .85, .31, .18], [(975, .77), (1850, 1), (3500, .53)], 218)
    case = b.impulses(clicks, [.22, 1, .18, .12], [(129, 1), (248, .72), (481, .37)], 37)
    grit = np.exp(-np.abs(b.t - .020) * 254) * b.band(510, 8100)
    _save(folder, 'relay', case + .74 * snap + 4 * grit, -32, loop=False)

    # A faint, irregular double touch as the instrument mechanism advances.
    b = _Bed(5, 4)
    clicks = np.arange(.28, 5, .5) + b.rng.uniform(-.012, .012, 10)
    times = np.r_[clicks, clicks + .013]
    gains = np.r_[b.rng.uniform(.72, 1, 10), b.rng.uniform(.15, .36, 10)]
    tick = b.impulses(times, gains, [(706, .55), (1491, 1), (2715, .35)], 210)
    _save(folder, 'tick', tick, -42)

    # Cargo hydraulic power unit. Pump load changes cycle rate and line hiss.
    b = _Bed(4.5, 5)
    load = b.tone(.45) + .37 * b.tone(1.1, .57)
    drive = b.tone(143, 1.4 * load) + .43 * b.tone(286, 2.8 * load)
    pump = .46 * b.tone(715, 7 * load) + .16 * b.tone(1287, 12.6 * load)
    hiss = .35 * b.band(415, 1290) + .21 * b.band(1020, 4030)
    _save(folder, 'hyd', drive + (pump + hiss) * (1 + .13 * load) + .42 * b.band(65, 260), -33)

    # Raindrops scattered across several damped glazing and skin resonances.
    b = _Bed(6, 6)
    rain = .46 * b.band(250, 1600) + .31 * b.band(1140, 7900)
    for count, hz, weight in [(492, 390, .27), (1463, 820, .41), (2820, 1780, .31)]:
        arrivals = b.rng.uniform(0, 6, count)
        gains = b.rng.uniform(.12, 1, count)**2
        rain += weight * b.impulses(arrivals, gains,
                                     [(hz, 1), (hz * 1.61, .54), (hz * 2.63, .33)], 202 + hz / 5)
    _save(folder, 'rain', rain * (1 + .07 * b.band(.2, .95)), -36)

    # A free-turning fan with no combustion, dominant wind and soft blade pulses.
    b = _Bed(5.75, 7)
    gust = b.tone(.35) + .72 * b.tone(.87, .54)
    blades = b.tone(56, 2.55 * gust)
    breath = .65 * b.band(48, 291) + .49 * b.band(322, 1540) + .14 * b.band(1530, 4820)
    _save(folder, 'windmill', breath * (1 + .09 * gust + .12 * blades)
          + .16 * blades + .12 * b.tone(112, 5.1 * gust), -37)

    # A short cloth snap followed by smaller, softer folds.
    b = _Bed(.67, 8)
    cloth = .64 * b.band(96, 540) + .48 * b.band(562, 3200) + .15 * b.band(2910, 8400)
    folds = np.array([.044, .119, .172, .241, .328, .375, .501])
    strengths = [1, .58, .72, .41, .35, .38, .16]
    envelope = sum(amp * np.exp(-np.abs(b.t - when) * 79) for when, amp in zip(folds, strengths))
    slap = b.impulses(folds, strengths, [(126, 1), (210, .63), (472, .42)], 61)
    _save(folder, 'flag', cloth * envelope + .08 * slap, -35, loop=False)

    # APU through insulation, with distant turbine harmonics and duct wash.
    b = _Bed(5.25, 9)
    drift = b.tone(.38) + .28 * b.tone(1.52)
    whine = .23 * b.tone(397, .41 * drift) + .11 * b.tone(794, .82 * drift)
    whine += .05 * b.tone(1588, 1.64 * drift)
    body = .74 * b.band(53, 228) + .43 * b.band(175, 635) + .16 * b.band(530, 2640)
    _save(folder, 'aux', whine + body * (1 + .043 * drift), -36)

    # Eccentric drive and paired impacts transmitted into the control column.
    b = _Bed(4, 10)
    hits = np.arange(68) / 17 + b.rng.uniform(-.0007, .0007, 68)
    impacts = b.impulses(np.r_[hits, hits + .013],
                         np.r_[b.rng.uniform(.83, 1, 68), b.rng.uniform(.28, .47, 68)],
                         [(87, 1), (179, .87), (335, .51), (653, .39)], 84)
    buzz = .51 * b.tone(85) + .34 * b.tone(136, .57) + .18 * b.tone(272, 1.1)
    chatter = .48 * b.band(124, 710) + .25 * b.band(684, 2560)
    _save(folder, 'shaker', impacts + buzz + chatter * (1 + .75 * b.tone(17, 1.33)), -22)


if __name__ == '__main__':
    import sys
    render(sys.argv[1])
