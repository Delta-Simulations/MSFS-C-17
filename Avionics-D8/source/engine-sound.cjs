'use strict';
const assert = require('node:assert/strict');

// Optional, player-only layer. The stock Wwise events have no XML volume
// control. Use the SDK Wave Data slots in EngineSoundStates instead.
// https://docs.flightsimulator.com/msfs2024/retail/content-configuration/sounds/wave-data-sound-properties/
const engines = [1, 2, 3, 4];
const file = i => 'RR17_External_' + i;
const marker = 'RR17 outside turbofans';
const begin = '<!-- ' + marker + ' -->';
const end = '<!-- /' + marker + ' -->';
const pitch = [[0, 0.44], [20, 0.46], [45, 0.58], [65, 0.73], [90, 1], [110, 1.2]];
const volume = [[0, 0], [15, 0], [23, 0.8], [45, 5], [65, 17], [82, 38], [95, 62], [110, 76]];

function layer(nl) {
  const lines = [begin];
  for (const i of engines) {
    lines.push('    <Sound WwiseData="false" WwiseEvent="custom_engine_sound_0' + i +
      '" FileName="' + file(i) + '" EngineIndex="' + i + '" ViewPoint="Outside" Continuous="true"' +
      ' StateOff="false" StateStart="false" StateOn="true" FullScaleDistance="42">');
    for (const [curve, points] of [['PitchCurve', pitch], ['VolumeCurve', volume]]) {
      lines.push('        <' + curve + ' SimVar="TURB ENG N1" Units="PERCENT" Index="' + i + '">');
      for (const [rpm, out] of points) {
        lines.push('            <Point SimValue="' + rpm + '" Output="' + out + '" />');
      }
      lines.push('        </' + curve + '>');
    }
    lines.push('    </Sound>');
  }
  return [...lines, end, ''].join(nl);
}

function remove(xml) {
  if (!xml.includes(marker)) return xml;
  const block = layer(xml.includes('\r\n') ? '\r\n' : '\n');
  const clean = xml.replace(block, '');
  assert(!clean.includes(marker), 'Duplicate or modified RR17 engine layer');
  return clean;
}

function engineSound(xml) {
  const bare = remove(xml);
  const active = bare.replace(/<!--[\s\S]*?-->/g, '');
  const states = active.match(/<EngineSoundStates>[\s\S]*?<\/EngineSoundStates>/g);
  assert(states?.length === 1 && active.includes('<MainPackage Name="DeltaSim_C17"'),
    'Expected a Delta C-17 engine sound set');
  assert(!/custom_engine_sound_0?[1-4]["']|RR17_External_/i.test(active), 'Engine slot or file conflict');
  const events = states[0].match(/<Sound\b[^>]*>/g) || [];
  for (const i of engines) {
    for (const name of ['Intake1Ext', 'Whine1Ext', 'Thrust1Ext']) {
      assert(events.some(e => e.includes('WwiseEvent="' + name + '"') &&
        e.includes('EngineIndex="' + i + '"') && e.includes('WwiseData="true"')),
        'Missing stock Wwise event ' + name + ' for engine ' + i);
    }
  }
  const at = bare.indexOf('</EngineSoundStates>');
  assert(at >= 0 && at === bare.lastIndexOf('</EngineSoundStates>'), 'Ambiguous engine sound section');
  const nl = bare.includes('\r\n') ? '\r\n' : '\n';
  const pos = at - /[ \t]*$/.exec(bare.slice(0, at))[0].length;
  return bare.slice(0, pos) + layer(nl) + bare.slice(pos);
}

// Original seamless, uncorrelated 6-second mono loops. Warm the filters
// with the end of the same noise cycle so the wrap has no startup transient.
function render(engine) {
  const rate = 48000;
  const seconds = 6;
  const count = rate * seconds;
  const data = new Float64Array(count);
  let seed = Math.imul(0x9e3779b9, engine);
  for (let i = 0; i < count; i++) {
    seed ^= seed << 13;
    seed ^= seed >>> 17;
    seed ^= seed << 5;
    data[i] = seed / 0x80000000;
  }
  const pole = hz => 1 - Math.exp(-2 * Math.PI * hz / rate);
  const [hp, bass, mid, air, hiss] = [36, 155, 520, 1800, 6200].map(pole);
  const { sin, PI } = Math;
  let a = 0, b = 0, c = 0, d = 0, e = 0, energy = 0;
  for (let i = -rate; i < count; i++) {
    const x = data[i < 0 ? count + i : i];
    a += hp * (x - a);
    b += bass * (x - b);
    c += mid * (x - c);
    d += air * (x - d);
    e += hiss * (x - e);
    if (i < 0) continue;
    const u = i * (2 * PI / count);
    const breath = 1 + 0.045 * sin(7 * u + engine) + 0.026 * sin(17 * u + engine * 2);
    const jet = 13 * (b - a) + 4.8 * (c - b) + 1.35 * (d - c) + 0.51 * (e - d);
    // Integral cycles with slightly detuned shafts and a faint fan harmonic.
    const shaft = (296 + engine) * u + 0.16 * sin(5 * u + engine);
    const fan = 34 * shaft + 0.3 * sin(23 * u);
    data[i] = jet * breath + 0.050 * sin(2 * shaft) + 0.026 * sin(3 * shaft) +
      0.043 * sin(fan) + 0.013 * sin(2 * fan);
    energy += data[i] * data[i];
  }
  const wave = Buffer.alloc(44 + 2 * count);
  wave.write('RIFF');
  wave.writeUInt32LE(wave.length - 8, 4);
  wave.write('WAVEfmt ', 8);
  wave.writeUInt32LE(16, 16);
  wave.writeUInt16LE(1, 20); // PCM
  wave.writeUInt16LE(1, 22);
  wave.writeUInt32LE(rate, 24);
  wave.writeUInt32LE(2 * rate, 28);
  wave.writeUInt16LE(2, 32);
  wave.writeUInt16LE(16, 34);
  wave.write('data', 36);
  wave.writeUInt32LE(2 * count, 40);
  // Roughly -24 dBFS RMS per loop before the power curve. Leave headroom
  // even if the four supplemental channels sum at their individual peaks.
  const scale = 0.068 / Math.sqrt(energy / count);
  for (let i = 0; i < count; i++) {
    wave.writeInt16LE(Math.round(7800 * Math.tanh(data[i] * scale / 0.238)), 44 + 2 * i);
  }
  return wave;
}

engineSound.assets = () => new Map(engines.map(i => [file(i) + '.wav', render(i)]));
engineSound.remove = remove;
module.exports = engineSound;
