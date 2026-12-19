const assert = require('node:assert/strict');
const fs = require('node:fs'),
  path = require('node:path'),
  vm = require('node:vm');
const epoch = Date.UTC(2026, 11, 1);
let wallTime = epoch;
let listeners = 0;
let reports = [],
  polls = 0;
// MSFS TrafficInstrument obtains contacts from this asynchronous listener. Only
// the native data source and the clock are simulated. Do not patch TCAS itself.
const sdkGlobals = {
  console,
  SimVar: { GetRegisteredId: (name) => name },
  simvar: { getValueReg: (name) => s[name] },
  BaseInstrument: class {},
  RunwayDesignator: { RUNWAY_DESIGNATOR_NONE: 0 },
  Date,
  setTimeout,
  clearTimeout,
  setInterval,
  clearInterval,
  requestAnimationFrame: () => 0,

  RegisterGenericDataListener: () => ({ onDataReceived() {}, send() {} }),
  RegisterViewListener(name, ready) {
    if (name === 'JS_LISTENER_AIR_TRAFFIC') {
      listeners++;
      queueMicrotask(ready);
      return {
        call: async (event) => {
          assert.equal(event, 'GET_AIR_TRAFFIC');
          polls++;
          return reports;
        },
      };
    }
    return { on() {}, triggerToAllSubscribers() {} };
  },
  Avionics: { Utils: { DEG2RAD: Math.PI / 180, RAD2DEG: 180 / Math.PI } },
};
sdkGlobals.window = sdkGlobals;
const sdkFile = path.resolve(
  __dirname,
  '../overlay/html_ui/Pages/VCockpit/Instruments/C17/RR_CENTER_01/C2SDK.js'
);
vm.runInNewContext(fs.readFileSync(sdkFile, 'utf8'), sdkGlobals, { filename: sdkFile });
const sdk = sdkGlobals.rr17sdk;
assert(sdk);
const tick = () => new Promise((resolve) => setImmediate(resolve));
const degPerNm = (sdk.UnitType.NMILE.convertTo(1, sdk.UnitType.GA_RADIAN) * 180) / Math.PI;
const s = {
  'L:C17_AURAL_ACTIVE': 1,
  'PLANE LATITUDE': 26,
  'PLANE LONGITUDE': -80,
  'PLANE ALTITUDE': 7000 * 0.3048,
  'PRESSURE ALTITUDE': 7000,
  'INDICATED ALTITUDE': 7000,
  'RADIO HEIGHT': 5500,
  'VERTICAL SPEED': 0,
  'VELOCITY WORLD X': 0,
  'VELOCITY WORLD Z': 250,
  'PLANE HEADING DEGREES TRUE': 0,
  'ABSOLUTE TIME': 0, // Unqualified clock stayed at zero in the running 2024 gauge.
  'E:ABSOLUTE TIME': 63890000000,
  'SIM ON GROUND': 0,
};
const read = (name, unit) => {
  assert(Object.hasOwn(s, name), name);
  return s[name];
};
function sample(dt, otherFt) {
  wallTime += dt * 1000;
  s['E:ABSOLUTE TIME'] += dt;
  const ownNm = (250 * (wallTime - epoch)) / 3600000;
  s['PLANE LATITUDE'] = 26 + ownNm * degPerNm;
  reports = [
    {
      uId: 98,
      name: 'TEST98',
      lat: 26 + (9 - ownNm) * degPerNm,
      lon: -80,
      alt: otherFt * 0.3048,
      heading: 180,
    },
  ];
  return 9 - 2 * ownNm;
}
const { createTraffic, trafficCallout } = require('./load-ts.cjs')('fms/Traffic');
function checkVoice() {
  const cue = trafficCallout();
  const at = (now, levels, enabled = true, status = 'LIVE') =>
    cue({ status, targets: levels.map((level) => ({ level })) }, now, enabled);
  assert.equal(at(0, [2], true, 'WAIT'), 0);
  assert.equal(at(250, [2], true, 'GROUND'), 0);
  assert.equal(at(500, [1, 0]), 0);
  assert.equal(at(750, [2], false), 0);
  assert.equal(at(1000, [2, 2]), 1);
  assert.equal(at(1250, [3]), 1);
  assert.equal(at(1500, [2]), 1);
  assert.equal(at(1750, []), 1);
  assert.equal(at(2500, [3]), 1);
  assert.equal(at(2750, [3], false), 0);
  assert.equal(at(3000, [3]), 0);
  assert.equal(at(3250, []), 0);
  assert.equal(at(5500, []), 0);
  assert.equal(at(5750, [3]), 1);
  assert.equal(at(6000, [2], true, 'WAIT'), 0);
  assert.equal(at(6250, []), 0);
  assert.equal(at(6500, [2]), 0);
  assert.equal(at(6750, [2], true, 'GROUND'), 0);
  assert.equal(at(7000, [2]), 1);
}
async function encounter({ indicated, altitude, verticalSpeed = 0, expectedCommand }) {
  wallTime = epoch;
  reports = [];
  polls = 0;
  s['SIM ON GROUND'] = 0;
  s['INDICATED ALTITUDE'] = indicated;
  const traffic = createTraffic(sdk, read);
  assert(traffic.instrument instanceof sdk.TrafficInstrument);
  assert(traffic.tcas instanceof sdk.Tcas);
  const seen = new Map();
  try {
    await tick();
    // Both aircraft fly 250 kt along a meridian at 7,000 ft and the supplied
    // traffic altitude. No route, FMS, or autopilot input is published.
    for (let i = 0; i < 90; i++) {
      const d = sample(0.5, altitude + (verticalSpeed * (i + 1)) / 120);
      const frame = traffic.update();
      await tick(); // Allow the real TrafficInstrument's GET_AIR_TRAFFIC promise to complete.
      if (!i) {
        assert.equal(frame.status, 'WAIT');
        continue;
      }
      assert.equal(frame.status, 'LIVE');
      if (i < 2) continue;
      assert.equal(frame.targets.length, 1);
      const target = frame.targets[0];
      assert.equal(target.level, traffic.tcas.getIntruders()[0].alertLevel.get());
      assert.equal(target.verticalSpeed, verticalSpeed);
      assert(
        Math.abs(target.altitude - (altitude + (verticalSpeed * (i + 1)) / 120 - 7000)) < 2,
        'relative altitude in feet'
      );
      if (!seen.has(target.level)) seen.set(target.level, { d, command: frame.primary });
      if (!expectedCommand) {
        assert.equal(target.level, sdk.TcasAlertLevel.None, 'false alert from indicated altitude');
        assert.equal(frame.primary, '');
      }
    }
    assert(polls >= 85, 'SDK did not poll simulated traffic');
    if (expectedCommand) {
      assert.deepEqual([...seen.keys()], [0, 1, 2, 3]);
      for (const [level, range] of [
        [1, 6],
        [2, 5.6],
        [3, 3.5],
      ]) {
        assert(Math.abs(seen.get(level).d - range) < 0.12, 'unexpected range at level ' + level);
      }
      assert.equal(seen.get(3).command, expectedCommand);
      console.log(
        'OFFLINE ONLY - SDK TCAS',
        [...seen.entries()]
          .map(
            ([level, { d, command }]) => sdk.TcasAlertLevel[level] + ' ' + d.toFixed(2) + ' NM ' + command
          )
          .join(' | ')
      );
    }
    s['SIM ON GROUND'] = 1;
    sample(0.5, altitude);
    const ground = traffic.update();
    assert.equal(ground.status, 'GROUND');
    assert.equal(ground.targets.length, 0);
    assert.equal(ground.primary, '');
    assert.equal(ground.secondary, '');
    assert.equal(traffic.tcas.getOperatingMode(), sdk.TcasOperatingMode.Standby);
  } finally {
    traffic.destroy();
  }
}
// Execute the compiled hidden gauge Update loop with no published plan. All
// four displays must receive one shared stream with the same command.
async function standaloneGauge() {
  let Gauge;
  const vars = new Map();
  const voice = 'L:RR17_AUDIO_TRAFFIC';
  let calls = 0;
  sdkGlobals.registerInstrument = (_, ctor) => {
    Gauge = ctor;
  };
  sdkGlobals.BaseInstrument.prototype.Update = function () {};
  sdkGlobals.SimVar.GetSimVarValue = read;
  sdkGlobals.SimVar.SetSimVarValue = async (key, u, v) => {
    if (key === voice && v === 1 && !vars.get(key)) calls++;
    vars.set(key, v);
  };
  const file = path.join(path.dirname(sdkFile), '../RR17_D5/core.js');
  vm.runInNewContext(fs.readFileSync(file, 'utf8'), sdkGlobals, { filename: file });
  clearInterval(sdkGlobals.rrActiveTimer);
  const panel = new Gauge();
  panel.alive = true;
  panel.published = false;
  const before = listeners;
  const { trafficReader } = require('./load-ts.cjs')('shared/TrafficLink');
  const readers = Array.from({ length: 4 }, () => trafficReader());
  const get = (k) => vars.get(k) ?? s[k] ?? 0;
  s['SIM ON GROUND'] = 0;
  s['INDICATED ALTITUDE'] = 9000;
  wallTime = epoch;
  for (let i = 0; i < 90; i++) {
    sample(0.5, 7100);
    panel.Update();
    await tick();
    assert.equal(panel.trafficError, '');
    const frames = readers.map((reader) => reader(get, wallTime));
    for (const frame of frames) {
      const level = Math.max(0, ...frame.targets.map((t) => t.level));
      if (level < 2) assert.equal(calls, 0);
      if (level === 2) assert.equal(calls, 1);
    }
  }
  assert.equal(calls, 1);
  assert.equal(vars.get(voice), 1);
  assert.equal(listeners, before + 1);
  for (const getFrame of readers) assert.equal(getFrame(get, wallTime).primary, 'Descend');
  s['SIM ON GROUND'] = 1;
  sample(0.5, 7100);
  panel.Update();
  await tick();
  assert.equal(panel.traffic.tcas.getOperatingMode(), sdk.TcasOperatingMode.Standby);
  assert.equal(vars.get(voice), 0);
  for (const getFrame of readers) assert.equal(getFrame(get, wallTime).targets.length, 0);
  panel.disconnectedCallback();
  assert.equal(panel.traffic, undefined);
  console.log(
    'OFFLINE ONLY - hidden RR17_D5, no published route, four displays, one TA voice edge, ground reset'
  );
}
async function run() {
  checkVoice();
  // The SDK and the local adapter throttle updates against wall and sim clocks.
  const originalNow = Date.now;
  try {
    Date.now = () => wallTime;
    await encounter({ indicated: 7000, altitude: 7100, expectedCommand: 'Descend' });
    await encounter({ indicated: 9000, altitude: 6900, expectedCommand: 'Climb' });
    await encounter({ indicated: 9100, altitude: 9100 });
    await encounter({ indicated: 9600, altitude: 9600, verticalSpeed: 600 });
    await encounter({ indicated: 4000, altitude: 4000, verticalSpeed: -600 });
    await standaloneGauge();
    console.log('OFFLINE ONLY - true-altitude separation, vertical rates and ground suppression');
  } finally {
    Date.now = originalNow;
  }
}
run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
