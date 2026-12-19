'use strict';

const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');

const prefix = Buffer.from('window.rr17Sim2020 = true;\n');
const gaugeDir = 'html_ui/Pages/VCockpit/Instruments/C17/';
const targets = [
  'RR17_D5/core.js',
  ...[1, 2, 3, 4].map((n) => 'RR17_D1/MFD' + n + '.js'),
  ...['LWR_P', 'LWR_CP', 'UPR_P', 'UPR_CP'].map((id) => 'RR_CENTER_01/' + id + '.js'),
].map((file) => gaugeDir + file);

function profileBytes(sim, relativePath, buffer) {
  assert(sim === '2020' || sim === '2024', 'Expected --sim=2020 or --sim=2024');
  if (sim === '2024' || !targets.includes(relativePath.replaceAll('\\', '/'))) return buffer;
  return Buffer.concat([prefix, buffer]);
}

function parseArgs(argv) {
  let sim, root, mode, obstacles;
  for (const arg of argv) {
    if (arg === '--sim=2020' || arg === '--sim=2024') {
      assert(!sim, 'Choose exactly one simulator profile');
      sim = arg.slice(6);
    } else if (arg.startsWith('--obstacles=')) {
      assert(!obstacles, 'Specify only one local obstacle file');
      obstacles = arg.slice('--obstacles='.length);
      assert(obstacles.trim(), 'Expected --obstacles=path/to/VO.js');
    } else if (arg === '--check' || arg === '--verify') {
      assert(!mode, 'Choose only one of --check or --verify');
      mode = arg;
    } else {
      assert(
        arg.trim() && !arg.startsWith('-') && !root,
        'Expected one aircraft folder, --sim=2020 or --sim=2024 and optional --check or --verify'
      );
      root = arg;
    }
  }
  sim = sim || '2024';
  assert(root || sim === '2020', 'Supply the MSFS 2024 Delta C-17 aircraft folder');
  return obstacles ? { sim, root, mode, obstacles } : { sim, root, mode };
}

function readManifest(root, io = fs) {
  const file = path.join(root, 'manifest.json');
  return JSON.parse(io.readFileSync(file, 'utf8').replace(/^\uFEFF/, ''));
}

function communities(sim, env, io) {
  const steam = sim === '2020' ? 'Microsoft Flight Simulator' : 'Microsoft Flight Simulator 2024';
  const store =
    sim === '2020' ? 'Microsoft.FlightSimulator_8wekyb3d8bbwe' : 'Microsoft.Limitless_8wekyb3d8bbwe';
  const locations = [];
  if (env.APPDATA) locations.push(path.join(env.APPDATA, steam));
  if (env.LOCALAPPDATA) locations.push(path.join(env.LOCALAPPDATA, 'Packages', store, 'LocalCache'));
  const configured = new Set();
  const known = new Set();
  for (const location of locations) {
    known.add(path.join(location, 'Packages', 'Community'));
    const config = path.join(location, 'UserCfg.opt');
    if (!io.existsSync(config)) continue;
    const text = io.readFileSync(config, 'utf8');
    for (const row of text.split(/\r?\n/)) {
      const match = /^InstalledPackagesPath\s+"([^"]+)"\s*$/i.exec(row.trim());
      if (!match || !path.isAbsolute(match[1])) continue;
      const folder = path.join(match[1], 'Community');
      configured.add(folder);
      known.add(folder);
    }
  }
  return { configured, known };
}

function children(dir, io, linksOnly = false) {
  if (!io.existsSync(dir)) return [];
  return io
    .readdirSync(dir, { withFileTypes: true })
    .filter((d) => d.isSymbolicLink() || (!linksOnly && d.isDirectory()))
    .map((d) => path.join(dir, d.name));
}

function contains(folder, file) {
  const rel = path.relative(folder, file);
  return !rel || (!path.isAbsolute(rel) && rel !== '..' && !rel.startsWith('..' + path.sep));
}

// Resolve both the visible folder and junctions. Shared package directories and
// aliases into the other simulator are unsafe even when a path was supplied.
function resolveRoot({ sim, root }, env = process.env, io = fs) {
  assert(sim === '2020' || sim === '2024', 'Unknown simulator profile');
  if (!root) {
    assert.equal(sim, '2020', 'Supply the MSFS 2024 aircraft folder');
    const candidates = new Set();
    for (const community of communities(sim, env, io).configured) {
      for (const dir of children(community, io)) {
        if (!io.existsSync(path.join(dir, 'manifest.json'))) continue;
        let manifest;
        try {
          manifest = readManifest(dir, io);
        } catch (e) {
          if (e instanceof SyntaxError) continue;
          throw e;
        }
        if (manifest.title === 'Deltasimulations-C17') candidates.add(io.realpathSync(dir));
      }
    }
    assert(
      candidates.size,
      'No Delta C-17 found in MSFS 2020 UserCfg.opt Community paths. Supply an aircraft folder.'
    );
    assert.equal(
      candidates.size,
      1,
      'Multiple MSFS 2020 Delta C-17 packages. Supply the intended aircraft folder.'
    );
    root = [...candidates][0];
  }

  const actual = io.realpathSync(root);
  const other = sim === '2020' ? '2024' : '2020';
  const warning =
    'Target belongs to the MSFS ' +
    other +
    ' Community. Select a separate MSFS ' +
    sim +
    ' aircraft folder.';
  for (const community of communities(other, env, io).known) {
    assert(!contains(community, path.resolve(root)), warning);
    if (!io.existsSync(community)) continue;
    assert(!contains(io.realpathSync(community), actual), warning);
    for (const link of children(community, io, true)) {
      if (io.existsSync(link)) assert(!contains(io.realpathSync(link), actual), warning);
    }
  }
  const manifest = readManifest(actual, io);
  assert.equal(
    manifest.title,
    'Deltasimulations-C17',
    'Expected the Delta Simulations C-17 aircraft package'
  );
  assert.equal(manifest.package_version, '4.7.0', 'Expected Delta Simulations C-17 version 4.7.0');
  return actual;
}

module.exports = { parseArgs, resolveRoot, profileBytes, targets };
