// Exercise the production controller through its injected interfaces only.
const assert = require('node:assert/strict');
const { d6Vertical } = require('./load-ts.cjs')('fms/Vertical');
const vsKey = 'AP_VS_VAR_SET_ENGLISH';
const setpoint = 'AUTOPILOT VERTICAL HOLD VAR';
function armed({ rnav = false, issued = true, climb = false } = {}) {
  const controls = {
    'AUTOPILOT MASTER': 1,
    'AUTOPILOT NAV1 LOCK': 1,
    'GPS DRIVES NAV1': 1,
    'AUTOPILOT VERTICAL HOLD': 1,
    'AUTOPILOT ALTITUDE LOCK VAR': rnav ? 1000 : 6000,
    [setpoint]: -500,
  };
  const outputs = {},
    commands = [];
  const controller = d6Vertical(
    (k) => controls[k] ?? 0,
    (k, v) => {
      outputs[k] = v;
    },
    (k, v) => {
      commands.push([k, v]);
      if (k === vsKey) controls[setpoint] = v;
    }
  );
  const sample = {
    now: 1000,
    serial: 1,
    leg: 2,
    target: 6000,
    alt: climb ? 4000 : 9000,
    dist: 10,
    vs: climb ? 1000 : -1000,
    gs: 200,
    owns: true,
    good: true,
    suspended: false,
    path: rnav ? { runway: false, xtk: 0, agl: 8000 } : undefined,
  };
  controller.tick(sample);
  controller.arm(sample.now);
  if (issued) {
    controller.tick({ ...sample, now: 1100 });
    assert.deepEqual(commands, [[vsKey, sample.vs]]);
    commands.length = 0;
  }
  return {
    controller,
    controls,
    commands,
    outputs,
    tick: (change) => controller.tick({ ...sample, now: 2200, ...change }),
  };
}
for (const failure of [
  { good: false },
  { owns: false },
  { suspended: true },
  { serial: 2 },
  { vs: NaN },
  { vs: 0 },
  { vs: 500 },
  { dist: 0.1 },
]) {
  const a = armed();
  a.tick(failure);
  assert.equal(a.controller.active(), false);
  assert.deepEqual(a.commands, [[vsKey, 0]]);
  a.controller.stop(0);
  assert.equal(a.commands.length, 1);
}
for (const options of [{}, { climb: true }, { rnav: true }]) {
  const a = armed(options);
  a.controller.stop(0);
  assert.deepEqual(a.commands, [[vsKey, 0]]);
  assert.equal(a.outputs.VSTATE, 0);
}
for (const [name, value] of [
  ['AUTOPILOT MASTER', 0],
  ['SIM ON GROUND', 1],
  ['AUTOPILOT VERTICAL HOLD', 0],
  ['AUTOPILOT ALTITUDE LOCK', 1],
  ['AUTOPILOT APPROACH HOLD', 1],
  ['AUTOPILOT GLIDESLOPE ARM', 1],
  ['AUTOPILOT GLIDESLOPE ACTIVE', 1],
  ['AUTOPILOT FLIGHT LEVEL CHANGE', 1],
  [setpoint, -700],
  [setpoint, NaN],
]) {
  const a = armed();
  a.controls[name] = value;
  a.controller.stop(0);
  assert.deepEqual(a.commands, [], name);
}
const pending = armed({ issued: false });
pending.controller.stop(0);
assert.deepEqual(pending.commands, []);
const handoff = armed({ rnav: true });
handoff.controller.stop(0, true);
assert.deepEqual(handoff.commands, []);
assert(!handoff.controller.active());
const altitude = armed();
altitude.tick({ alt: 6020 });
assert.deepEqual(altitude.commands, [['AP_ALT_HOLD_ON', 1]]);
assert.equal(altitude.outputs.VSTATE, 6);
const lost = armed({ rnav: true });
lost.controls['GPS DRIVES NAV1'] = 0;
lost.tick({});
assert.deepEqual(lost.commands, [[vsKey, 0]]);
const invalid = armed({ rnav: true });
invalid.tick({ path: undefined });
assert.deepEqual(invalid.commands, [[vsKey, 0]]);
assert.equal(invalid.outputs.VSTATE, 8);
const takeover = armed({ rnav: true });
takeover.controls[setpoint] = -500;
takeover.tick({ now: 1200, path: undefined });
assert.deepEqual(takeover.commands, []);
const low = armed({ rnav: true });
low.tick({ path: { runway: true, xtk: 0, agl: 1000 } });
assert.deepEqual(low.commands, [[vsKey, 0]]);
assert.equal(low.outputs.VSTATE, 7);
console.log(
  'OFFLINE ONLY - AUTO VS cancellation, guidance loss, invalid windows, pilot override and GP/ALT transfer'
);
