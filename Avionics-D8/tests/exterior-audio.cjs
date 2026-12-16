'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { mock } = require('node:test');
const audio = require('../source/exterior-audio.cjs');
const sound = require('../source/engine-sound.cjs');

const dir = 'SimObjects/Airplanes/C17/sOuNd/';
const xmlPath = dir + 'Sound.XML';
const events = [1, 2, 3, 4].flatMap(i => ['Intake1Ext', 'Whine1Ext', 'Thrust1Ext'].map(name =>
  '<Sound WwiseData="true" WwiseEvent="' + name + '" EngineIndex="' + i + '"/>'));
const original = [
  '<SoundInfo Version="1"><WwisePackages><MainPackage Name="DeltaSim_C17"/></WwisePackages>',
  '<EngineSoundStates>', ...events, '</EngineSoundStates>', '</SoundInfo>',
].join('\r\n');
const xml = Buffer.from(original);
const other = 'SimObjects/Airplanes/C17/Soundai/soundai.xml';
const root = path.resolve(__dirname, 'virtual-package');
const files = new Map();
const rows = [other, 'SimObjects/Airplanes/DS_Cargo_ISU/Sound/sound.xml', xmlPath];
const file = relative => path.join(root, relative);
function layout() {
  files.set(file('layout.json'), Buffer.from(JSON.stringify({ content: rows.map(p => ({ path: p })) })));
}

// Simulate successive installs entirely in memory.
files.set(file(xmlPath), xml);
files.set(file(other), Buffer.from(sound(original)));
layout();
mock.method(fs, 'existsSync', p => files.has(p));
mock.method(fs, 'readFileSync', (p, enc) => {
  const b = files.get(p);
  assert(b, 'Unexpected read of ' + p);
  return enc ? b.toString(enc) : b;
});
mock.method(fs, 'writeFileSync', () => assert.fail('Installer helper must never write'));
try {
  const local = new Map([['other.bin', Buffer.from('existing')]]);
  const before = new Map(local);
  assert.equal(audio(root, local, false), false);
  assert.deepEqual(local, before);
  assert.equal(audio(root, local, true), true);
  assert.equal(local.size, 6);
  assert.equal(local.get(xmlPath).toString(), sound(original));
  assert.equal(local.get('other.bin'), before.get('other.bin'));
  const expected = new Map(local);
  for (const [name, wav] of sound.assets()) assert.deepEqual(local.get(dir + name), wav);
  assert.equal(audio(root, local, true), true);
  assert.deepEqual(local, expected);
  assert.equal(files.get(file(xmlPath)), xml);

  const first = dir + 'RR17_External_1.wav';
  const conflict = new Map([[first.toLowerCase(), Buffer.from('existing')]]);
  assert.throws(() => audio(root, conflict, true), /payload conflict/);
  assert.equal(conflict.size, 1);
  files.set(file(first), Buffer.from('foreign'));
  assert.throws(() => audio(root, new Map(), true), /file conflict/);
  files.delete(file(first));

  files.set(file(xmlPath), local.get(xmlPath));
  rows.push(first);
  layout();
  const update = new Map(before);
  assert.equal(audio(root, update, false), true);
  assert.deepEqual(update, expected);
  assert.equal(audio(root, update, false), true);
  assert.deepEqual(update, expected);
  rows.push(xmlPath.toLowerCase());
  layout();
  assert.throws(() => audio(root, new Map(), true), /Duplicate/);
  rows.splice(2);
  layout();
  assert.equal(audio(root, new Map(), false), false);
  assert.throws(() => audio(root, new Map(), true), /Missing/);
} finally {
  mock.restoreAll();
}

if (process.argv[2]) {
  const installed = path.resolve(process.argv[2]);
  const originalLayout = fs.readFileSync(path.join(installed, 'layout.json'));
  const relative = JSON.parse(originalLayout).content.find(row =>
    row.path.toLowerCase() === xmlPath.toLowerCase()).path;
  const input = fs.readFileSync(path.join(installed, relative), 'utf8');
  const enabled = sound.remove(input) !== input;
  const local = new Map();
  assert.equal(audio(installed, local, false), enabled);
  assert.equal(local.size, enabled ? 5 : 0);
  assert.equal(audio(installed, local, true), true);
  assert.equal(local.size, 5);
  assert.equal(local.get(relative).toString(), sound(input));
  assert.equal(fs.readFileSync(path.join(installed, relative), 'utf8'), input);
  assert.deepEqual(fs.readFileSync(path.join(installed, 'layout.json')), originalLayout);
}
console.log('OFFLINE ONLY — opt-in exterior audio, case-preserving updates and conflict checks');
