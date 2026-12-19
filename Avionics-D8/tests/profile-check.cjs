'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { parseArgs, resolveRoot, profileBytes } = require('../source/profile.cjs');

assert.deepEqual(parseArgs(['root']), { sim: '2024', root: 'root', mode: undefined });
for (const mode of ['--check', '--verify']) {
  assert.deepEqual(parseArgs(['root', mode]), { sim: '2024', root: 'root', mode });
  assert.deepEqual(parseArgs(['--sim=2020', mode]), { sim: '2020', root: undefined, mode });
  for (const sim of ['2020', '2024']) {
    const expected = { sim, root: 'my aircraft', mode };
    assert.deepEqual(parseArgs(['my aircraft', '--sim=' + sim, mode]), expected);
    assert.deepEqual(parseArgs([mode, 'my aircraft', '--sim=' + sim]), expected);
  }
}
for (const bad of [
  [],
  ['--sim=2024'],
  ['--sim=2022', 'root'],
  ['one', 'two'],
  ['--verify', '--check', 'root'],
  ['--sim=2020', '--sim=2024', 'root'],
  ['root', '--invalid'],
]) {
  assert.throws(() => parseArgs(bad));
}

const { target: obstacleTarget, readObstacles } = require('../source/obstacle-file.cjs');
for (const sim of ['2020', '2024']) {
  for (const mode of ['--check', '--verify']) {
    const file = 'local data/VO.js';
    assert.deepEqual(parseArgs(['--sim=' + sim, '--obstacles=' + file, 'root', mode]),
      { sim, mode, root: 'root', obstacles: file });
  }
}
assert.throws(() => parseArgs(['root', '--obstacles=  ']));
assert.throws(() => parseArgs(['root', '--obstacles=a', '--obstacles=b']));
assert.throws(() => readObstacles(__filename), /Expected the generated/);
const temp = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'rr17-vo-'));
const wrong = path.join(temp, 'bad.js');
try {
  fs.writeFileSync(wrong, Buffer.alloc(5804462));
  assert.throws(() => readObstacles(wrong), /Unexpected VO.js contents/);
} finally {
  if (fs.existsSync(wrong)) fs.unlinkSync(wrong);
  fs.rmdirSync(temp);
}
assert.equal(obstacleTarget, 'html_ui/Pages/VCockpit/Instruments/C17/RR17_D1/VO.js');
if (process.env.RR17_TEST_OBSTACLES) {
  assert.equal(readObstacles(process.env.RR17_TEST_OBSTACLES).length, 5804462);
  console.log('Verified the optional GRP database against the pinned FAA edition');
}

// In-memory directories only. No user profile reads or writes and no installer invocation.
const top = path.resolve('sample users');
const env = { APPDATA: path.join(top, 'Roaming'), LOCALAPPDATA: path.join(top, 'Local') };
const steam = path.join(env.APPDATA, 'Microsoft Flight Simulator', 'UserCfg.opt');
const store = path.join(
  env.LOCALAPPDATA,
  'Packages',
  'Microsoft.FlightSimulator_8wekyb3d8bbwe',
  'LocalCache',
  'UserCfg.opt'
);
const modern = path.join(
  env.LOCALAPPDATA,
  'Packages',
  'Microsoft.Limitless_8wekyb3d8bbwe',
  'LocalCache',
  'UserCfg.opt'
);
const modernSteam = path.join(env.APPDATA, 'Microsoft Flight Simulator 2024', 'UserCfg.opt');
const legacyRoot = path.join(top, '2020 Packages');
const modernRoot = path.join(top, '2024 Packages');
const secondRoot = path.join(top, 'Second Install');
const config = (dir) => '\uFEFFVersion 1\r\n  InstalledPackagesPath "' + dir + '"\r\n';
const files = new Map(),
  dirs = new Map(),
  links = new Map();
const io = {
  existsSync: (p) => files.has(p) || dirs.has(p) || links.has(p),
  readFileSync: (p) => {
    assert(files.has(p), p);
    return files.get(p);
  },
  realpathSync: (p) => {
    assert(io.existsSync(p), p);
    return links.get(p) || p;
  },
  readdirSync: (p) =>
    dirs
      .get(p)
      .map((name) => ({
        name,
        isDirectory: () => true,
        isSymbolicLink: () => links.has(path.join(p, name)),
      })),
};
function add(dir, name, version = '4.7.0', title = 'Deltasimulations-C17') {
  const community = path.join(dir, 'Community');
  const p = path.join(community, name);
  dirs.set(community, [...(dirs.get(community) || []), name]);
  dirs.set(p, []);
  files.set(path.join(p, 'manifest.json'), '\uFEFF' + JSON.stringify({ title, package_version: version }));
  return p;
}
const pick = (...args) => resolveRoot(parseArgs(args), env, io);
assert.throws(() => pick('--sim=2020'), /No Delta/);
files.set(steam, config(legacyRoot));
add(legacyRoot, 'irrelevant', '4.7.0', 'Other plane');
assert.throws(() => pick('--sim=2020'), /No Delta/);
const legacy = add(legacyRoot, 'Delta C-17');
assert.equal(pick('--sim=2020'), legacy);
files.delete(steam);
files.set(store, config(legacyRoot));
assert.equal(pick('--sim=2020', '--check'), legacy);
files.set(steam, config(legacyRoot));
assert.equal(pick('--sim=2020', '--verify'), legacy);
files.set(steam, config(secondRoot));
const second = add(secondRoot, 'deltasimulations-c17');
assert.throws(() => pick('--sim=2020'), /Multiple/);
assert.equal(pick('--sim=2020', second), second);
assert.throws(() => pick(legacy), /belongs/);
assert.throws(() => pick('--sim=2020', add(top, 'old', '4.6.0')), /4\.7\.0/);
assert.throws(() => pick(add(top, 'unrelated', '4.7.0', 'Other plane')), /Delta/);
const target = add(modernRoot, 'deltasimulations-c17');
for (const location of [modern, modernSteam]) {
  files.set(location, config(modernRoot));
  assert.equal(pick(target), target);
  assert.throws(() => pick('--sim=2020', target), /belongs/);
  files.delete(location);
}
files.set(modern, config(legacyRoot));
assert.throws(() => pick('--sim=2020', legacy), /belongs/);
files.set(modern, config(modernRoot));
links.set(target, legacy);
assert.throws(() => pick('--sim=2020', legacy), /belongs/);
assert.throws(() => pick(target), /belongs/);

const overlay = path.join(__dirname, '../overlay');
const marker = Buffer.from('window.rr17Sim2020 = true;\n');
const expected = new Set(
  [
    'RR17_D5/core.js',
    'RR17_D1/MFD1.js',
    'RR17_D1/MFD2.js',
    'RR17_D1/MFD3.js',
    'RR17_D1/MFD4.js',
    'RR_CENTER_01/LWR_P.js',
    'RR_CENTER_01/LWR_CP.js',
    'RR_CENTER_01/UPR_P.js',
    'RR_CENTER_01/UPR_CP.js',
  ].map((n) => 'html_ui/Pages/VCockpit/Instruments/C17/' + n)
);
for (const entry of fs.readdirSync(overlay, { recursive: true, withFileTypes: true })) {
  if (!entry.isFile()) continue;
  const file = path.join(entry.parentPath, entry.name);
  const rel = path.relative(overlay, file).replaceAll('\\', '/');
  const original = fs.readFileSync(file);
  const bytes = profileBytes('2020', rel, original);
  if (expected.delete(rel)) {
    assert(bytes.subarray(0, marker.length).equals(marker), rel);
    assert(bytes.subarray(marker.length).equals(original), rel);
    assert(profileBytes('2020', rel.replaceAll('/', '\\'), original).equals(bytes), rel);
  } else assert.equal(bytes, original, rel);
  assert.equal(profileBytes('2024', rel, original), original, rel);
}
assert.equal(expected.size, 0);
assert.throws(() => profileBytes('unknown', 'x', Buffer.alloc(0)));
console.log(
  'OFFLINE ONLY - profile flags, Steam and Store discovery, cross-sim guards, nine 2020 gauges, unchanged 2024 payload'
);
