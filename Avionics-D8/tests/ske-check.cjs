'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.join(__dirname, '../overlay');
const model = path.join(root, 'SimObjects/Airplanes/C17/model');
const xml = fs.readFileSync(path.join(model, 'C17INT.xml'), 'utf8');
const ske = require('../source/ske.cjs');
const gltf = JSON.parse(fs.readFileSync(path.join(model, 'C17int.gltf'), 'utf8'));
assert.equal(ske(gltf, xml).xml, xml, 'SKE switch bindings must be present exactly once');
const tags = ['LWR_P', 'LWR_CP', 'UPR_P', 'UPR_CP'];
async function check(head) {
  const tag = tags[head - 1];
  const mfd = head % 2 ? 2 : 3;
  const slot = 'L:RR17_D2_MFD' + mfd,
    report = 'L:RR17_D3_SHOWN_' + mfd;
  const live = 'L:RR17_D3_LIVE_' + mfd;
  const values = {
    'L:C17_Cpit_Pacs': 1,
    ['L:C17_DU_' + tag + '_BRT']: 67,
    ['CIRCUIT ON:' + (head + 69)]: 1,
    [slot]: 3,
    [report]: 3,
    [live]: Math.floor(Date.now() / 1000) % 1000000,
  };
  const writes = [];
  let Gauge;
  const display = { style: {} };
  const host = {
    BaseInstrument: class {
      connectedCallback() {}
      querySelector() {
        return display;
      }
    },
    registerInstrument: (name, klass) => {
      Gauge = klass;
    },
    SimVar: {
      GetSimVarValue: (name, unit) => values[name] ?? (unit === 'string' ? '' : 0),
      SetSimVarValue: (name, unit, value) => {
        writes.push([name, unit, value]);
        values[name] = value;
        return Promise.resolve();
      },
    },
    setTimeout,
    clearTimeout,
  };
  host.window = host;
  const file = path.join(root, 'html_ui/Pages/VCockpit/Instruments/C17/RR_CENTER_01/' + tag + '.js');
  vm.runInNewContext(fs.readFileSync(file, 'utf8'), host, { filename: file });
  const cdu = new Gauge();
  cdu.connectedCallback();
  const event = (key, n = head) => cdu.onInteractionEvent(['RR17_' + n + '_' + key]);
  const binding = xml
    .split('Node="Cube.' + [338, 468, 340, 476][head - 1] + '"')[1]
    .split('</Component>')[0];
  assert(binding.includes('(&gt;H:RR17_' + head + '_SKE)'));
  await event('IDX');
  await event('NEXTPAGE');
  const before = JSON.stringify(cdu.plan);
  await event('SKE', (head % 4) + 1);
  assert.equal(cdu.page, 'IDX', 'Ignore other heads');
  await event('SKE');
  assert.equal(cdu.model().title, 'STATION KEEPING');
  assert.equal(cdu.model().rows[0][0], 'NOT BUILT');
  assert.equal(cdu.model().rows[1][0], 'MFD ' + mfd);
  assert.equal(cdu.model().rows[1][1], 'MAP');
  assert.equal(writes.length, 0);
  await event('L3');
  assert.equal(values[slot], 10);
  assert.equal(cdu.model().rows[1][1], 'MAP', 'Request alone is not display confirmation');
  values[report] = 10;
  assert.equal(cdu.model().rows[1][1], 'SKE');
  assert.equal(cdu.model().rows[2][1], 'RESTORE>');
  await event('R3');
  assert.deepEqual(writes, [
    [slot, 'number', 10],
    ['L:MFDX' + mfd + ' mode', 'enum', 9],
    [slot, 'number', 3],
    ['L:MFDX' + mfd + ' mode', 'enum', 2],
  ]);
  await event('L6');
  assert.equal(cdu.page, 'IDX');
  assert.equal(cdu.pageNo, 1);
  await event('SKE');
  await event('SKE');
  assert.equal(cdu.page, 'IDX');
  assert.equal(cdu.pageNo, 1);
  await event('SKE');
  await event('L3');
  values[slot] = 1;
  const count = writes.length;
  await event('R3');
  assert.equal(writes.length, count, 'Manual MFD selections supersede restore');
  values[live] = (Math.floor(Date.now() / 1000) + 999980) % 1000000;
  assert.equal(cdu.model().rows[1][1], 'NO REPORT');
  await event('R6');
  assert.equal(cdu.page, 'IDX');
  assert.equal(JSON.stringify(cdu.plan), before);
}
Promise.all([1, 2, 3, 4].map(check))
  .then(() =>
    console.log('OFFLINE ONLY - four SKE button paths, display feedback, on-side selection and return')
  )
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
