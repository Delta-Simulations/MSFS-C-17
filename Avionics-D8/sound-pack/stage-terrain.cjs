'use strict';
// Usage: node stage-terrain.cjs <Community/deltasimulations-c17> <D8-screen-qa>
// Only the new QA directory is writable. Never install from this script.
const fs = require('node:fs');
const p = require('node:path');
const assert = require('node:assert/strict');
const {Script} = require('node:vm');
const sha = data => require('node:crypto').createHash('sha256').update(data).digest('hex');
const [deltaDir, qaDir] = process.argv.slice(2);
const base = 'deltasimulations-c17', deck = 'rr17-c17-flightdeck';
const packages = [base, deck];
const delta = fs.realpathSync(deltaDir), qa = fs.realpathSync(qaDir);
const community = p.dirname(delta), release = p.join(qa, 'charleston-v33');
const patch = p.join(release, 'terrain-1');
assert.equal(p.basename(delta), base);
assert.equal(p.basename(community).toLowerCase(), 'community');
assert.equal(p.basename(qa), 'D8-screen-qa');
assert(!qa.toLowerCase().includes('community'));
assert.equal(fs.realpathSync(release), release);
assert(!fs.existsSync(patch), 'Terrain patch already exists');
function read(root, key) {
  const file = p.join(root, key);
  assert(file.startsWith(root + p.sep) && !p.relative(file, fs.realpathSync(file)), file);
  return fs.readFileSync(file);
}
const json = (root, key) => JSON.parse(read(root, key).toString('utf8').replace(/^\uFEFF/, ''));
const original = json(release, 'installed-v33.json');
const fix = json(release, 'cockpit-fix-3/installed.json');
for (const receipt of [original, fix]) assert.equal(fs.realpathSync(receipt.community), community);
assert.deepEqual(original.files, json(release, 'private/verified.json').files);
assert.deepEqual(fix.files, json(release, 'cockpit-fix-3/changes.json'));
assert.equal(json(delta, 'manifest.json').package_version, '4.7.0');

// The cockpit fix supersedes the original four Delta gauge hashes only.
const expected = new Map();
for (const [key, hash] of Object.entries(original.files)) {
  if (key.startsWith(deck + '/')) expected.set(key, hash);
}
assert.equal(expected.size, 7);
for (const [key, hash] of Object.entries(original.deltaBaseline)) expected.set(base + '/' + key, hash);
for (const [key, row] of Object.entries(fix.files)) {
  if (!key.startsWith(base + '/')) continue;
  if (expected.has(key)) assert.equal(expected.get(key), row.before, key);
  expected.set(key, row.after);
}
assert.equal(expected.size, 18); // seven FlightDeck files and eleven checked Delta files
function validateInstalled() {
  for (const [key, hash] of expected) {
    assert(/^(deltasimulations-c17|rr17-c17-flightdeck)\/[\w./-]+$/.test(key) && !key.includes('..'), key);
    assert.equal(sha(read(community, key)), hash, key);
  }
}
validateInstalled();
const gauges = new Map(), jobs = new Map();
for (let index = 1; index <= 4; index++) {
  const key = 'html_ui/Pages/VCockpit/Instruments/C17/RR17_D1/MFD' + index + '.js';
  const bytes = read(p.resolve(__dirname, '../overlay'), key);
  const source = bytes.toString('utf8');
  new Script(source, {filename: key}); // parse only
  assert(source.includes('registerMfd(' + index + ');'), key);
  assert(source.includes('normalTerrainColor') && source.includes('#ff841c'), key);
  assert(!source.includes('RR17_SVT_'), 'Unexpected feature in ' + key);
  assert.equal(expected.get(base + '/' + key), expected.get(deck + '/' + key), key);
  gauges.set(key, bytes);
  for (const pkg of packages) jobs.set(pkg + '/' + key, bytes);
}
const current = [...gauges].filter(([key,bytes]) => sha(bytes) === expected.get(base+'/'+key));
if (current.length === gauges.size) {
  console.log('All four terrain gauges already match in both packages. No patch needed.');
  process.exit(0);
}
assert.equal(current.length, 0, 'Unexpected mix of old and new terrain gauges');

// Preserve the exact numeric FILETIMEs and layout formatting of all unrelated entries.
const filetime = String(BigInt(Date.now()) * 10000n + 116444736000000000n);
for (const pkg of packages) {
  const name = pkg + '/layout.json';
  const text = read(community, name).toString('utf8');
  const layout = JSON.parse(text, (key, value, ctx) => key === 'date' ? JSON.rawJSON(ctx.source) : value);
  const encode = () => pkg === base ? JSON.stringify(layout)
    : JSON.stringify(layout, null, 2).replace(/\n/g, '\r\n') + '\r\n';
  assert.equal(sha(encode()), expected.get(name), 'Unexpected layout format ' + name);
  for (const [key, bytes] of gauges) {
    const rows = layout.content.filter(row => row.path.toLowerCase() === key.toLowerCase());
    assert.equal(rows.length, 1, key);
    assert.equal(rows[0].path, key);
    assert.equal(rows[0].size, read(community, pkg + '/' + key).length, key);
    rows[0].size = bytes.length;
    rows[0].date = JSON.rawJSON(filetime);
  }
  jobs.set(name, Buffer.from(encode()));
}
assert.equal(jobs.size, 10);
assert.equal(fs.realpathSync(release), release);
fs.mkdirSync(patch);
const files = {};
for (const [key, bytes] of jobs) {
  const dest = p.join(patch, key);
  assert(dest.startsWith(patch + p.sep) && expected.has(key), key);
  fs.mkdirSync(p.dirname(dest), {recursive: true});
  assert.equal(fs.realpathSync(p.dirname(dest)), p.dirname(dest));
  fs.writeFileSync(dest, bytes, {flag: 'wx'});
  assert(read(patch, key).equals(bytes), key);
  files[key] = {before: expected.get(key), after: sha(bytes)};
}
validateInstalled();
fs.writeFileSync(p.join(patch, 'changes.json'), JSON.stringify(files, null, 2) + '\n', {flag: 'wx'});
assert.deepEqual(json(patch, 'changes.json'), files);
console.log('Staged terrain colors for four MFDs in both packages. No installation. ' + patch);
