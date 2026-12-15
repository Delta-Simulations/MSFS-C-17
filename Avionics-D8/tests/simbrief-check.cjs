// Reproduce the two transfer paths with synthetic positions and no account data.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { rrRouteTools } = require('./load-ts.cjs')('shared/SimBrief');
const template = fs.readFileSync(
  path.join(__dirname, '../overlay/html_ui/Pages/VCockpit/Instruments/C17/C17EFB/template.html'),
  'utf8'
);
const script = template.split('<script id="C17EFB_BUNDLED_LOGIC">')[1].split('</script>')[0];
new vm.Script(script);
assert(script.includes("await load('H1Routes.js')"), 'EFB must load the shared route module');
assert(!script.includes('function rrRouteTools('), 'stale inline importer');
const point = (ident, type, via = 'DCT') => ({
  ident,
  type,
  via_airway: via,
  is_sid_star: via === 'DCT' ? '0' : '1',
  pos_lat: '26.5',
  pos_long: '-80.5',
});
const packageFlight = (route, fixes) => ({
  origin: { icao_code: 'KMIA', plan_rwy: '26L', pos_lat: 25.8, pos_long: -80.3 },
  destination: { icao_code: 'KMCO', plan_rwy: '17L', pos_lat: 28.4, pos_long: -81.3 },
  general: { route },
  navlog: { fix: [...fixes, point('KMCO', 'apt')] },
});
let data = '';
const storage = {
  GetStoredData: () => data,
  SetStoredData: (_key, s) => {
    data = s;
  },
};
function transfer(flight) {
  const tablet = rrRouteTools(storage);
  tablet.publish(tablet.decode(flight));
  return rrRouteTools(storage).read();
}
const apt = transfer(
  packageFlight('DCT PBI DCT KSUA DCT KVRB DCT', [
    point('TOC', 'ltlg'),
    point('PBI', 'vor'),
    point('KSUA', 'apt'),
    point('KVRB', 'apt'),
    point('TOD', 'ltlg'),
  ])
);
assert.deepEqual(
  apt.plan.legs.map((l) => [l.id, l.hint.type]),
  [
    ['PBI', 'V'],
    ['KSUA', 'A'],
    ['KVRB', 'A'],
  ]
);
assert(!apt.only);
const central = point('COREA', 'wpt', 'BNGOS4');
central.is_sid_star = '0';
const fixes = [
  point('KROCS', 'wpt', 'BNGOS4'),
  central,
  point('JOKRS', 'wpt', 'JOKRS4'),
  point('DVOLA', 'wpt', 'JOKRS4'),
];
const normal = transfer(packageFlight('BNGOS4 COREA JOKRS4', fixes));
assert.equal(normal.only, true);
assert.deepEqual(normal.proc, { sid: 'BNGOS4', star: 'JOKRS4', fixes: ['COREA'], dep: '26L', arr: '17L' });
assert.deepEqual(
  normal.plan.legs.map((l) => l.via),
  ['DEP', 'BNGOS4', 'BNGOS4', 'JOKRS4', 'JOKRS4', 'ARR']
);
for (const missing of [
  fixes.filter((l) => l !== central),
  [...fixes, central],
  [...fixes, point('UNKNOWN', 'invalid')],
]) {
  const blocked = transfer(packageFlight('BNGOS4 COREA JOKRS4', missing));
  assert.equal(blocked.only, true);
  assert.equal(blocked.proc, null);
  assert(blocked.reason);
}
const unknown = transfer(
  packageFlight('DCT PBI DCT XXXX DCT', [point('PBI', 'vor'), point('XXXX', 'unsupported')])
);
assert(unknown.only && !unknown.proc);
console.log(
  'OFFLINE ONLY — shared EFB importer, enroute airports, procedure labels and unresolved previews'
);
