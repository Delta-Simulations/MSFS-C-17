'use strict';
const assert = require('node:assert/strict'),
  fs = require('fs'),
  path = require('path'),
  vm = require('vm');
const { profileBytes } = require('../source/profile.cjs');
const rel = 'html_ui/Pages/VCockpit/Instruments/C17/RR_CENTER_01/';
const root = process.argv[2] || path.resolve(__dirname, '../overlay');
const output = process.argv[3];
const frames = [];
async function exercise(sim, tag, head) {
  const values = {
    'L:C17_Cpit_Pacs': 1,
    ['L:C17_DU_' + tag + '_BRT']: 65,
    ['CIRCUIT ON:' + (head + 69)]: 1,
    'AIRSPEED INDICATED': 205,
    'GROUND VELOCITY': 149,
    'PLANE HEADING DEGREES TRUE': 279.2,
    'GPS GROUND TRUE TRACK': 275,
    'FLAPS HANDLE INDEX': 2,
    'TRAILING EDGE FLAPS LEFT ANGLE': 18,
    'INDICATED ALTITUDE': 2000,
    'AMBIENT WIND DIRECTION': 330,
    'AMBIENT WIND VELOCITY': 15,
    'PLANE LATITUDE': 33.60347,
    'PLANE LONGITUDE': -81.07889,
    'E:ZULU TIME': 57636,
    'RADIO HEIGHT': 990,
    'PAYLOAD STATION WEIGHT:3': 10100,
    'PAYLOAD STATION WEIGHT:4': 10100,
    'L:C17_PAYLOAD_MODE': 1,
    'SIM ON GROUND': 0,
  };
  const writes = [],
    display = { style: {} };
  let Gauge;
  const store = {};
  const host = {
    GetStoredData: k=>store[k] || '',
    SetStoredData: (k,v)=>{store[k]=v},
    BaseInstrument: class {
      connectedCallback() {}
      querySelector() {
        return display;
      }
      Update() {}
    },
    registerInstrument: (name, g) => {
      Gauge = g;
    },
    SimVar: {
      GetSimVarValue: (name, unit) => values[name] ?? (unit === 'string' ? '' : 0),
      SetSimVarValue: async (name, unit, value) => {
        writes.push(name);
        values[name] = value;
      },
    },
    setTimeout,
    clearTimeout,
  };
  host.window = host;
  const file = rel + tag + '.js';
  vm.runInNewContext(profileBytes(sim, file, fs.readFileSync(path.join(root, file))).toString('utf8'), host);
  const c = new Gauge();
  c.connectedCallback();
  const plan = JSON.stringify(c.plan);
  const key = async (...events) => {
    for (const e of events) {
      const ev =
        e === 'EXEC' || e === 'AD' || e === 'DELETE' || e === 'CLEAR' || e.length === 1
          ? 'B747_8_FMC_' +
            (head % 2 ? 1 : 2) +
            '_BTN_' +
            ({ AD: 'DEPARR', DELETE: 'DEL', CLEAR: 'CLR_Long', '.': 'DOT', '/': 'DIV' }[e] || e)
          : head < 3 && /^(?:[LR]\d|NEXTPAGE|PREVPAGE)$/.test(e)
            ? 'B747_8_FMC_' + head + '_BTN_' + e
            : 'RR17_' + head + '_' + e;
      await c.onInteractionEvent([ev]);
      assert(display.innerHTML?.startsWith('<svg') && display.style.visibility === 'visible', e);
      assert(!display.innerHTML.includes('NaN'));
    }
  };
  const page = (title, count, save = true) => {
    const v = c.model();
    assert.equal(v.title, title, tag + ' ' + v.title + ' ' + v.message);
    assert.equal(v.count, count);
    assert.equal(v.rows.length, 6);
    assert(!JSON.stringify(v).includes('undefined'));
    if (save && head === 1 && sim === '2024') frames.push({ title, count, svg: display.innerHTML });
  };
  const row = (i) => c.model().rows[i - 1];
  await key('INDEX', 'NEXTPAGE');
  assert.equal(row(5)[0], '<AIRDROP');
  await key('L5');
  page('AIRDROP INDEX', '1/1');
  await key(
    'L1',
    ...'NORTHEW',
    'L1',
    ...'274.8M',
    'R1',
    ...'N333654W0803212',
    'L2',
    ...'N3336131W08104444',
    'L3',
  );
  assert.equal(row(1)[0], 'NORTHEW');
  assert.equal(row(1)[1], '274.8M');
  assert(row(2)[0].startsWith('N33'));
  assert.equal(row(3)[2], 'PI');
  assert(row(3)[0].endsWith('.1'));
  assert.equal(c.scratch, '');
  page('AD01 WAYPOINTS', '1/5');
  await key('R6');
  assert.equal(row(3)[2], 'CARP');
  assert.equal(row(3)[0], '----');
  page('AD01 WAYPOINTS', '1/5');
  await key('R6');
  assert(row(3)[0].startsWith('N33'));
  await key('L4', 'L6');
  assert(row(4)[0].includes('YES'));
  assert(row(6)[0].includes('SLOW'));
  await key('NEXTPAGE', ...'2560', 'L1');
  assert.equal(c.msg, 'INVALID ENTRY');
  assert.equal(c.scratch, '2560');
  await key('CLEAR', ...'1600.0', 'L1', ...'29.92', 'R1', ...'1000', 'L2', ...'300/800', 'L6');
  assert.equal(row(1)[0], '1600.0Z');
  page('AD01 DATA', '2/5');
  await key('L1');
  assert.equal(c.scratch, '1600.0');
  await key('CLEAR', 'NEXTPAGE', ...'2800/900', 'L1', 'L4');
  page('CARP:CDS CHUTES', '2/2');
  await key('4', 'L1');
  assert.equal(c.msg, 'CHECK QTY');
  await key('CLEAR', '2', 'L1');
  assert.equal(row(4)[0], 'G12E/2');
  page('AD01 BALLISTICS', '3/5');
  await key('NEXTPAGE');
  page('AD01 FLIGHT DATA', '4/5');
  assert.equal(row(2)[0], '205');
  await key('L1');
  assert(row(1)[1].includes('DECK'));
  page('AD01 FLIGHT DATA', '4/5');
  await key('NEXTPAGE');
  page('AD01 PROGRESS', '5/5');
  assert.equal(row(1)[6].value, '2000');
  await key('NEXTPAGE', 'R6', 'PREVPAGE');
  assert(row(1)[4]);
  page('AD01 PROGRESS', '5/5');
  await key('R6');
  assert(row(6)[1].includes('YES'));
  await key('EXEC');
  assert.equal(c.msg, 'DISPLAY ONLY');
  await key('INDEX', 'R1');
  page('AD01 COMBO BALLISTICS', '1/1');
  await key('L3', 'R6');
  page('AD01 COMBO BALLISTICS', '1/1', false);
  await key('R6', 'R2');
  page('AD02 HALO BALLISTICS', '1/1');
  await key('R6', 'L2');
  assert.equal(row(1)[0], '----');
  await key('NEXTPAGE', 'R6', 'L3');
  page('CARP:CDS CHUTES', '1/2');
  await key('R6', 'L1');
  assert.equal(row(1)[0], 'NORTHEW');
  await key('INDEX', 'R3');
  assert.equal(row(1)[0], '----');
  values['L:C17_AD_GreenLT'] = 1;
  c.paint();
  assert.equal(row(1)[0], '----');
  values['PAYLOAD STATION WEIGHT:3'] = 100;
  values['PAYLOAD STATION WEIGHT:4'] = 100;
  c.paint();
  assert.equal(row(1)[0], '149/L4');
  assert.equal(row(6)[0], '1600.6Z');
  page('AD01 RECALL', '1/1');
  values['GROUND VELOCITY'] = 220;
  c.paint();
  assert.equal(row(1)[0], '149/L4');
  await key('R6', 'R6');
  assert.equal(c.model().title, 'MSN INDEX 2');
  await key('IDX', 'NEXTPAGE', 'L5', 'L1', 'DELETE', 'L1');
  assert.equal(row(1)[0], '----');
  await key('INDEX', 'R6');
  assert.equal(c.model().title, 'INDEX 2');
  await key('AD');
  assert.equal(c.model().title, 'DRAFT DEP / ARR');
  assert.equal(JSON.stringify(c.plan), plan);
  assert.deepEqual(writes, ['L:RR17_CARGO_SESSION']);
  await key('INDEX', 'NEXTPAGE', 'L5', 'L1');
  values['CIRCUIT ON:' + (head + 69)] = 0;
  c.paint();
  assert.equal(display.style.visibility, 'hidden');
  values['CIRCUIT ON:' + (head + 69)] = 1;
  c.paint();
  assert.notEqual(c.page, 'AIRDROP');
}
(async () => {
  for (const sim of ['2024', '2020'])
    for (const [i, tag] of ['LWR_P', 'LWR_CP', 'UPR_P', 'UPR_CP'].entries()) await exercise(sim, tag, i + 1);
  if (output) fs.writeFileSync(output, JSON.stringify(frames));
  console.log(
    'PASS four heads x two profiles, pages, event routing, draft and recall isolation, power loss, session marker only.',
  );
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
