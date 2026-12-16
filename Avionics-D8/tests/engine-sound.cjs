'use strict';
const fs = require('node:fs');
const assert = require('node:assert/strict');
const sound = require('../source/engine-sound.cjs');

const stock = [1, 2, 3, 4].flatMap(i => ['Intake1Ext', 'Whine1Ext', 'Thrust1Ext'].map(event =>
  '<Sound WwiseEvent="' + event + '" WwiseData="true" EngineIndex="' + i + '"/>'));
const fixture = [
  '<SoundInfo Version="1">',
  '<WwisePackages><MainPackage Name="DeltaSim_C17"/></WwisePackages>',
  '<AcousticParameters><Parameter Name="Insulation_ExitOpen" Value="-5"/></AcousticParameters>',
  '<EngineSoundStates>', ...stock, '  </EngineSoundStates>',
  '<SimVarSounds><Sound WwiseData="true" WwiseEvent="APU_Idle" ViewPoint="All"/></SimVarSounds>',
  '</SoundInfo>',
].join('\n');

const assets = sound.assets();
assert.equal(assets.size, 4);
assert.deepEqual(assets, sound.assets());
function check(xml) {
  const bare = sound.remove(xml);
  const updated = sound(bare);
  assert.equal(sound(updated), updated);
  assert.equal(sound.remove(updated), bare);
  if (xml !== bare) assert.equal(updated, xml);
  const block = updated.match(/<!-- RR17 outside turbofans -->[\s\S]*?<!-- \/RR17 outside turbofans -->\r?\n/)[0];
  assert.equal(updated.replace(block, ''), bare);
  assert(updated.indexOf(block) > updated.indexOf('<EngineSoundStates>'));
  assert(updated.indexOf(block) < updated.indexOf('</EngineSoundStates>'));
  const entries = block.match(/<Sound\b[^>]*>[\s\S]*?<\/Sound>/g);
  assert.equal(entries.length, 4);
  for (const [index, event] of entries.entries()) {
    const i = index + 1;
    const name = event.match(/FileName="([^"]+)"/)[1];
    assert(assets.has(name + '.wav'));
    assert.equal(name, 'RR17_External_' + i);
    for (const attr of [
      'EngineIndex="' + i + '"', 'WwiseEvent="custom_engine_sound_0' + i + '"', 'WwiseData="false"',
      'ViewPoint="Outside"', 'Continuous="true"', 'StateOff="false"', 'StateStart="false"',
      'StateOn="true"', 'FullScaleDistance="42"',
    ]) assert(event.includes(attr), attr);
    for (const curve of ['PitchCurve', 'VolumeCurve']) {
      const tag = '<' + curve + ' SimVar="TURB ENG N1" Units="PERCENT" Index="' + i + '">';
      assert(event.includes(tag));
      const part = event.split(tag)[1].split('</' + curve + '>')[0];
      const points = [...part.matchAll(/<Point SimValue="([\d.]+)" Output="([\d.]+)" \/>/g)];
      assert(points.length >= 5);
      const isLevel = curve === 'VolumeCurve';
      assert.equal(+points[0][1], 0);
      if (isLevel) assert.equal(+points[0][2], 0);
      assert(+points.at(-1)[1] >= 100);
      assert(+points.at(-1)[2] >= (isLevel ? 50 : 1));
      for (const [j, [, rpm, out]] of points.entries()) {
        assert(+out >= (isLevel ? 0 : 0.25) && +out <= (isLevel ? 100 : 2));
        if (j) assert(+rpm > +points[j - 1][1] && +out >= +points[j - 1][2]);
      }
    }
  }
}

check(fixture);
check(fixture.replaceAll('\n', '\r\n'));
if (process.argv[2]) check(fs.readFileSync(process.argv[2], 'utf8'));
assert.throws(() => sound(fixture.replace('DeltaSim_C17', 'other')), /Delta C-17/);
assert.throws(() => sound(fixture.replace(stock[3], '<!-- ' + stock[3] + ' -->')), /Missing stock/);
assert.throws(() => sound(fixture.replace('APU_Idle', 'custom_engine_sound_04')), /conflict/);
assert.throws(() => sound(sound(fixture).replace('Outside', 'Inside')), /modified/);
assert.throws(() => sound(sound(fixture) + sound(fixture)), /Duplicate/);

const loops = [];
for (const wav of assets.values()) {
  assert.equal(wav.toString('ascii', 0, 4), 'RIFF');
  assert.equal(wav.readUInt32LE(4), wav.length - 8);
  assert.equal(wav.toString('ascii', 8, 16), 'WAVEfmt ');
  assert.equal(wav.readUInt32LE(16), 16);
  assert.equal(wav.readUInt16LE(20), 1);
  assert.equal(wav.readUInt16LE(22), 1);
  assert.equal(wav.readUInt32LE(24), 48000);
  assert.equal(wav.readUInt32LE(28), 96000);
  assert.equal(wav.readUInt16LE(32), 2);
  assert.equal(wav.readUInt16LE(34), 16);
  assert.equal(wav.toString('ascii', 36, 40), 'data');
  assert.equal(wav.readUInt32LE(40), wav.length - 44);
  assert.equal(wav.length, 44 + 96000 * 6);
  const x = new Int16Array((wav.length - 44) / 2);
  let peak = 0, energy = 0, sum = 0;
  for (let i = 0; i < x.length; i++) {
    x[i] = wav.readInt16LE(44 + 2 * i);
    peak = Math.max(peak, Math.abs(x[i]));
    sum += x[i];
    energy += x[i] ** 2;
  }
  assert(peak * 4 < 32767, 'Four-layer peak headroom');
  assert(Math.abs(sum / x.length) < 10, 'DC offset');
  const rms = Math.sqrt(energy / x.length);
  assert(rms > 1900 && rms < 2200, 'Nominal RMS');
  assert(Math.abs(x.at(-1) - x[0]) < rms, 'Loop seam');
  for (const y of loops) {
    const correlation = x.reduce((v, sample, i) => v + sample * y[i], 0) / energy;
    assert(Math.abs(correlation) < 0.035, 'Correlated engine noise');
  }
  loops.push(x);
}
console.log('OFFLINE ONLY — four independent exterior PCM loops, N1 curves and reversible sound.xml');
