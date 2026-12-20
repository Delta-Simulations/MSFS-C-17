// Run the actual bundled FacilityLoader and AirwayBuilder on a string-only transport.
const assert = require('node:assert/strict');
const vm = require('node:vm'),
  path = require('node:path'),
  fs = require('node:fs');
const { installLegacyFacilities } = require('./load-ts.cjs')('shared/LegacyFacilities');
const sdkFile = path.join(
  __dirname,
  '../overlay/html_ui/Pages/VCockpit/Instruments/C17/RR_CENTER_01/C2SDK.js'
);
const callbacks = new Map(),
  calls = [];
const apt = 'A      KMIA ',
  vor = 'VK7    PBI  ',
  fix = 'WK7    QUIZR',
  exit = 'WK7    SURFR',
  ndb = 'NK7    MIA  ',
  none = '            ';
const leg = { type: 17, fixIcao: fix, originIcao: vor, arcCenterFixIcao: exit, altitude1: 950 };
const proc = {
  name: 'TEST1',
  commonLegs: [leg],
  runwayTransitions: [{ legs: [leg] }],
  enRouteTransitions: [{ legs: [leg] }],
};
const airport = {
  icao: apt,
  departures: [proc],
  arrivals: [proc],
  frequencies: [{ icao: vor }],
  approaches: [{ name: 'TEST', finalLegs: [leg], missedLegs: [leg], transitions: [{ legs: [leg] }] }],
  runways: [{ designation: '09-27', primaryILSFrequency: { icao: vor, freqMHz: 110.5 } }],
};
const points = [vor, fix, exit];
const coherent = {
  async call(command, ...args) {
    calls.push([command, ...args]);
    const id = args[0];
    if (command === 'SEARCH_BY_IDENT') return [vor, ndb];
    if (command === 'START_NEAREST_SEARCH_SESSION') return 17;
    if (command === 'SEARCH_NEAREST') {
      queueMicrotask(() =>
        callbacks.get('NearestSearchCompleted')({
          sessionId: id,
          searchId: 2,
          added: [fix],
          removed: [exit],
        })
      );
      return 2;
    }
    if (args.length !== 1 || typeof id !== 'string' || id.length !== 12) throw Error('Expected a V1 ICAO');
    const index = points.indexOf(id);
    const send = (event, raw) => {
      queueMicrotask(() => callbacks.get(event)(Object.freeze(raw)));
      return true;
    };
    switch (command) {
      case 'LOAD_AIRPORT':
        return id === apt && send('SendAirport', airport);
      case 'LOAD_VOR':
        return id === vor && send('SendVor', { icao: id, freqMHz: 115.7 });
      case 'LOAD_NDB':
        return id === ndb && send('SendNdb', { icao: id });
      case 'LOAD_INTERSECTION':
        return (
          index >= 0 &&
          send('SendIntersection', {
            icao: id,
            __Type: 'JS_FacilityIntersection',
            routes: [
              {
                name: 'J12',
                type: 1,
                prevIcao: points[index - 1] || none,
                nextIcao: points[index + 1] || none,
              },
            ],
          })
        );
      default:
        throw Error('Unsupported V1 call ' + command);
    }
  },
};
const env = {
  console,
  SimVar: {},
  BaseInstrument: class {},
  RunwayDesignator: { RUNWAY_DESIGNATOR_NONE: 0 },
  Avionics: { Utils: { DEG2RAD: Math.PI / 180, RAD2DEG: 180 / Math.PI } },
  Coherent: coherent,
  setTimeout,
  clearTimeout,
  RegisterViewListener(name, ready) {
    assert.equal(name, 'JS_LISTENER_FACILITY');
    queueMicrotask(ready);
    return { on: (n, cb) => callbacks.set(n, cb) };
  },
};
env.window = env;
vm.runInNewContext(fs.readFileSync(sdkFile, 'utf8'), env, { filename: sdkFile });
const sdk = env.rr17sdk;
assert(sdk, env.rr17sdkError);
async function test() {
  const { FacilityType: T, FacilitySearchType: S, ICAO, AirportFacilityDataFlags: F } = sdk;
  const value = (s) => ICAO.stringV1ToValue(s);
  installLegacyFacilities(sdk, coherent.call);
  const loader = new sdk.FacilityLoader({ forEach() {} });
  installLegacyFacilities(sdk, coherent.call);
  await loader.awaitInitialization();
  const found = await loader.searchByIdentWithIcaoStructs(S.All, 'PBI', 250);
  assert.equal(found[0].ident, 'PBI');
  const [a, b, v, i, n] = await Promise.all([
    loader.getFacility(T.Airport, 'AK7    KMIA ', F.Departures),
    loader.getFacility(T.Airport, value(apt), F.Arrivals),
    loader.getFacility(T.VOR, found[0]),
    loader.getFacility(T.Intersection, found[0]),
    loader.getFacility(T.NDB, ndb),
  ]);
  assert.equal(a, b);
  assert.equal(calls.filter(([k]) => k === 'LOAD_AIRPORT').length, 1);
  assert(a.loadedDataFlags & F.Approaches);
  assert(a.loadedDataFlags & F.Runways);
  assert.equal(a.runways[0].primaryILSFrequency.icaoStruct.ident, 'PBI');
  assert.equal(a.runways[0].primaryILSFrequency.freqMHz, 110.5);
  assert.equal(a.frequencies[0].icaoStruct.ident, 'PBI');
  assert.equal(a.departures[0].commonLegs[0].fixIcaoStruct.ident, 'QUIZR');
  assert.equal(a.arrivals[0].enRouteTransitions[0].legs[0].originIcaoStruct.ident, 'PBI');
  assert.equal(a.departures[0].runwayTransitions[0].legs[0].arcCenterFixIcaoStruct.ident, 'SURFR');
  assert.equal(a.approaches[0].finalLegs[0].altitude1, 950);
  assert.equal(a.approaches[0].missedLegs[0].fixIcaoStruct.ident, 'QUIZR');
  assert.equal(a.approaches[0].transitions[0].legs[0].originIcaoStruct.ident, 'PBI');
  assert.equal(leg.fixIcaoStruct, undefined);
  assert.equal(v.freqMHz, 115.7);
  assert.equal(i.routes[0].nextIcaoStruct.ident, 'QUIZR');
  assert.equal(n.icaoStruct.ident, 'MIA');
  assert.equal(await loader.getFacility(T.VOR, vor), v);
  assert.equal(await loader.getFacility(T.Intersection, vor), i);
  const airway = await loader.getAirway('J12', 1, fix);
  assert.deepEqual(
    Array.from(airway.waypoints, (w) => w.icaoStruct.ident),
    ['PBI', 'QUIZR', 'SURFR']
  );
  const nearest = await loader.startNearestSearchSessionWithIcaoStructs(S.Intersection);
  const delta = await nearest.searchNearest(26, -80, 30000, 10);
  assert.equal(delta.added[0].ident, 'QUIZR');
  assert.equal(delta.removed[0].ident, 'SURFR');
  const batch = await loader.getFacilities([value(vor), value(fix), value(ndb)]);
  assert.equal(batch[0], v);
  assert.equal(batch[2], n);
  assert.equal(await loader.tryGetFacility(T.VOR, value('VK7    BAD  ')), null);
  assert(!calls.some(([name]) => name.includes('STRUCT')));
  console.log(
    'OFFLINE ONLY - MSFS 2020 v1 ICAOs, procedure and runway records, airway expansion, nearest deltas and mixed loads'
  );
}
const timeout = setTimeout(() => {
  throw Error('Facility adapter did not finish');
}, 12000);
test()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => clearTimeout(timeout));
