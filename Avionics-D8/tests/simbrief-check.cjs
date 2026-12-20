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
assert.deepEqual(normal.proc, { words: ['BNGOS4', 'COREA', 'JOKRS4'], dep: '26L', arr: '17L' });
assert.deepEqual(
  normal.plan.legs.map((l) => l.via),
  ['DEP', 'BNGOS4', 'BNGOS4', 'JOKRS4', 'JOKRS4', 'ARR']
);

// Missing or repeated log hints cannot erase route words. Only a database
// match on the CDU can promote these preview records to a draft.
for (const log of [fixes.filter((l) => l !== central), [...fixes, central], []]) {
  const deferred = transfer(packageFlight('BNGOS4 COREA JOKRS4', log));
  assert.equal(deferred.only, true);
  assert.equal(deferred.plan.preview, true);
  assert.deepEqual(deferred.proc, normal.proc);
  assert.equal(deferred.reason, '');
}
for (const route of [
  'FOLZZ3 PADUS J12 SURFR ALYNA4',
  'FOLZZ3 J12 QUIZR V22 POINT DCT SURFR ALYNA4',
  'FOLZZ3',
  'ALYNA4',
  'PADUS J12 SURFR',
  Array.from({ length: 150 }, (_, i) => 'FIX' + i).join(' DCT '),
  'ABCDE X1 FIX02 J12 LAST1 DCT Z1',
]) {
  const input = packageFlight('KMIA/26L ' + route + ' KMCO/17L', []);
  delete input.navlog;
  const decoded = rrRouteTools(storage).decode(input);
  assert.deepEqual(decoded.warnings, []);
  assert.equal(decoded.route, input.general.route);
  const staged = transfer(input);
  assert.equal(staged.only, true);
  assert.equal(staged.plan.legs.length, 2);
  assert.deepEqual(staged.proc, { words: route.split(' '), dep: '26L', arr: '17L' });
}
const airway = transfer(
  packageFlight('PADUS J12 SURFR', [
    point('PADUS', 'wpt'),
    point('QUIZR', 'wpt', 'J12'),
    point('SURFR', 'wpt', 'J12'),
  ])
);
assert.deepEqual(airway.proc.words, ['PADUS', 'J12', 'SURFR']);
assert.deepEqual(
  airway.plan.legs.map((l) => l.via),
  ['DEP', 'DCT', 'J12', 'J12', 'ARR']
);

const headers = transfer(
  packageFlight('FOLZZ3 J12 SURFR ALYNA4', [
    point('FOLZZ3', 'SID', 'FOLZZ3'),
    point('RW26L', 'RWY', 'FOLZZ3'),
    point('ALYNA4', 'STAR', 'ALYNA4'),
  ])
);
assert.deepEqual(headers.proc.words, ['FOLZZ3', 'J12', 'SURFR', 'ALYNA4']);

const noHints = transfer({
  origin: { icao_code: 'KMIA', plan_rwy: 'rw8r' },
  destination: { icao_code: 'KMCO' },
  general: { route: ' FOLZZ3\t  j12 PADUS ' },
});
assert.equal(noHints.plan.legs[0].lat, null);
assert.deepEqual(noHints.proc, { words: ['FOLZZ3', 'J12', 'PADUS'], dep: '08R', arr: '' });

const direct = transfer(packageFlight('DCT', []));
assert.deepEqual(direct.plan, { from: 'KMIA', to: 'KMCO', legs: [] });
const corrupt = packageFlight('BNGOS4 COREA JOKRS4', [...fixes, point('UNKNOWN', 'invalid')]);
const conflict = packageFlight('KMIA/09 BNGOS4 COREA JOKRS4', fixes);
const mismatch = packageFlight('BNGOS4 COREA JOKRS4', fixes);
mismatch.general.sid = 'OTHER1';
assert.throws(() => transfer(packageFlight('BNGOS4 ? JOKRS4', fixes)), /CHECK ROUTE/);
for (const invalid of [corrupt, conflict, mismatch, packageFlight('BNGOS4 / JOKRS4', fixes)]) {
  const blocked = transfer(invalid);
  assert.equal(blocked.only, true);
  assert.equal(blocked.proc, null);
  assert(blocked.reason);
}
const unknown = transfer(
  packageFlight('DCT PBI DCT XXXX DCT', [point('PBI', 'vor'), point('XXXX', 'unsupported')])
);
assert(unknown.only && !unknown.proc);

transfer(packageFlight('BNGOS4 COREA JOKRS4', fixes));
const packet = JSON.parse(data);
for (const words of [[], ['A B'], ['BAD/'], ['COReA'], [{}]]) {
  data = JSON.stringify({ ...packet, proc: { ...packet.proc, words } });
  assert.equal(rrRouteTools(storage).read().proc, null);
}
data = JSON.stringify({ ...packet, time: Date.now() - 1900000 });
assert.throws(() => rrRouteTools(storage).read(), /CHECK PREVIEW/);
console.log(
  'OFFLINE ONLY - EFB/CDU transfer, route words, airway labels, direct drafts and rejected malformed packets'
);
