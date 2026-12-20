'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.join(__dirname, '../overlay/html_ui/Pages/VCockpit/Instruments/C17');
const prefix = 'L:RR17_ALIGN_';

function rig(initial = {}) {
  const values = {
    'GPS POSITION LAT': 25,
    'GPS POSITION LON': -80,
    'SIM ON GROUND': 1,
    'E:SIMULATION TIME': 20,
    'L:C17_Cpit_Pacs': 1,
    'L:C17_DU_LWR_P_BRT': 70,
    'CIRCUIT ON:70': 1,
    'L:C17_DU_UPR_CP_BRT': 60,
    'CIRCUIT ON:73': 1,
    [prefix + 'ACCEPT']: 72,
    ...initial,
  };
  const writes = [];
  let now = 1234567800000;
  function load(file) {
    const display = { style: {} };
    let Gauge;
    const host = {
      BaseInstrument: class {
        connectedCallback() {}
        Update() {}
        querySelector() {
          return display;
        }
      },
      registerInstrument: (n, klass) => {
        Gauge = klass;
      },
      SimVar: {
        GetSimVarValue: (name, unit) => values[name] ?? (unit === 'string' ? '' : 0),
        SetSimVarValue: async (name, unit, value) => {
          writes.push(name);
          values[name] = value;
        },
      },
      // Leave SDK initialization pending to prove independence from flight planning.
      document: { createElement: () => ({}), head: { appendChild() {} } },
      setInterval() {
        return 1;
      },
      clearInterval() {},
      setTimeout() {},
      clearTimeout() {},
      Date: class extends Date {
        static now() {
          return now;
        }
      },
    };
    host.window = host;
    const filename = path.join(root, file + '.js');
    vm.runInNewContext(fs.readFileSync(filename, 'utf8'), host, { filename });
    const gauge = new Gauge();
    gauge.connectedCallback();
    return gauge;
  }
  const core = load('RR17_D5/core'),
    pilot = load('RR_CENTER_01/LWR_P'),
    other = load('RR_CENTER_01/UPR_CP');
  const key = (button, head = 1) =>
    (head === 1 ? pilot : other).onInteractionEvent(['RR17_' + head + '_' + button]);
  async function tick(expected, advance = 0, changes = {}) {
    Object.assign(values, changes);
    values['E:SIMULATION TIME'] += advance;
    now += 1000;
    core.Update();
    await new Promise(setImmediate);
    assert.equal(values[prefix + 'STATE'], expected);
    assert.equal(values[prefix + 'LIVE'], Math.floor(now / 1000) % 1000000);
    assert.equal(core.published, false);
    assert(
      writes.every((k) => k.startsWith(prefix) || /^L:RR17_DU_.*_MSG$/.test(k)),
      'display-only writes'
    );
  }
  return {
    values,
    tick,
    key,
    pilot,
    other,
    stale: () => {
      now += 5000;
    },
  };
}

async function timed(lat, degraded, full) {
  const { tick, key, pilot, other, values, stale } = rig({ 'GPS POSITION LAT': lat });
  await tick(5);
  await key('IDX');
  await key('L2');
  const rows = () => pilot.model().rows;
  assert.equal(pilot.model().title, 'NAV SENSOR');
  assert.equal(rows()[2][1], 'OFF');
  assert.equal(rows()[4][1], 'TURN ON IRU');
  await tick(1, 10, { 'L:C17_IRU2': 1 });
  assert.equal(rows()[2][0], '-2--');
  assert.equal(rows()[4][1], 'ACCEPT>');
  assert.equal(rows()[4][0], 'NO TAXI');
  await key('IDX', 4);
  await key('R2', 4);
  await key('L1', 4);
  await key('R5', 4);
  await tick(2);
  assert.equal(rows()[4][1], degraded + ' SEC');
  assert.equal(other.model().rows[2][1], 'ALIGNING');
  await tick(2, 0, { 'L:C17_IRU1': 1, 'L:C17_IRU3': 1, 'L:C17_IRU4': 1 });
  assert.equal(rows()[2][0], '1234');
  assert.equal(rows()[4][1], degraded + ' SEC', 'sim pause freezes timer');
  await tick(2, degraded - 1);
  assert.equal(rows()[4][1], '1 SEC');
  await tick(3, 1);
  assert.equal(rows()[4][0], '');
  assert.equal(rows()[2][1], 'DEGRADED');
  assert.equal(rows()[4][1], full - degraded + ' SEC');
  await tick(3, full - degraded - 1, { 'GROUND VELOCITY': 12 });
  await tick(4, 1);
  assert.equal(rows()[2][1], 'NAV');
  assert.equal(rows()[4][1], '');
  assert.equal(values[prefix + 'ACCEPT'], 73);
  stale();
  assert.equal(rows()[2][1], 'NO DATA');
}
async function main() {
  await timed(44.999, 90, 240);
  await timed(-45, 240, 480);
  await timed(78, 240, 480);
  const r = rig();
  await r.tick(5);
  await r.tick(1, 1, { 'L:C17_IRU4': 1, 'GROUND VELOCITY': 1 });
  await r.key('L2');
  for (const [changes, reason] of [
    [{}, 'STOP ACFT'],
    [{ 'GROUND VELOCITY': 0, 'GPS POSITION LAT': -78.1 }, 'NOT BUILT'],
    [{ 'GPS POSITION LAT': NaN }, 'CHECK GPS'],
    [{ 'GPS POSITION LAT': 33, 'GPS POSITION LON': 200 }, 'CHECK GPS'],
  ]) {
    await r.tick(1, 1, changes);
    assert.equal(r.pilot.model().rows[4][1], reason);
    await r.key('R5');
    assert.equal(r.values[prefix + 'ACCEPT'], 72);
  }
  await r.tick(1, 10, { 'GPS POSITION LON': -80 });
  await r.key('R5');
  await r.tick(2);
  await r.tick(1, 40, { 'GROUND VELOCITY': 0.6 });
  await r.tick(1, 100, { 'GROUND VELOCITY': 0 });
  await r.key('R5');
  await r.tick(2);
  await r.tick(1, 1, { 'GPS POSITION LON': -81 });
  await r.key('R5');
  await r.tick(2);
  await r.tick(1, -5);
  await r.tick(5, 1, { 'L:C17_IRU4': 0 });
  await r.tick(1, 1, { 'L:C17_IRU3': 1 });
  await r.tick(0, 1, { 'SIM ON GROUND': 0 });
  await r.tick(0, 1, { 'SIM ON GROUND': 1 });
  await rig({ 'L:C17_IRU1': 1, 'L:C17_IRU2': 1, 'L:C17_IRU3': 1, 'L:C17_IRU4': 1 }).tick(0);
  for (const init of [{ 'SIM ON GROUND': 0 }, { 'GENERAL ENG COMBUSTION:2': 1 }]) {
    const skip = rig(init);
    await skip.tick(0);
    await skip.tick(0, 1, { 'L:C17_IRU1': 1 });
  }
  console.log(
    'OFFLINE ONLY - independent IRU startup, GPS acceptance, timing, movement, CDU and bypass checks passed'
  );
}
main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
