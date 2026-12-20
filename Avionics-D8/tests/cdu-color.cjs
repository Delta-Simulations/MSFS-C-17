'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { profileBytes } = require('../source/profile.cjs');
const root = path.join(__dirname, '../overlay/html_ui/Pages/VCockpit/Instruments/C17/RR_CENTER_01');
const tags = ['LWR_P', 'LWR_CP', 'UPR_P', 'UPR_CP'];
const colors = {
  AMBER: ['#241005', '#fff125', '#ffed20', '#482008'],
  GREEN: ['#010605', '#63ff4c', '#58f941', '#063609'],
};
async function check(sim, tag, i) {
  const head = i + 1;
  const initial = 'GREEN';
  const alternate = 'AMBER';
  const brt = 'L:C17_DU_' + tag + '_BRT';
  const values = { 'L:C17_Cpit_Pacs': 1, [brt]: 67, ['CIRCUIT ON:' + (head + 69)]: 1 };
  const display = { style: {} };
  const writes = [];
  let Gauge;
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
  const file = path.join(root, tag + '.js');
  const rel = 'html_ui/Pages/VCockpit/Instruments/C17/RR_CENTER_01/' + tag + '.js';
  const script = profileBytes(sim, rel, fs.readFileSync(file));
  vm.runInNewContext(script.toString('utf8'), host, { filename: file });
  assert.equal(host.rr17Sim2020 === true, sim === '2020', tag + ' profile ' + sim);
  const cdu = new Gauge();
  cdu.connectedCallback();
  const event = (key, n = head) => cdu.onInteractionEvent(['RR17_' + n + '_' + key]);
  function verify(color, config = false) {
    const [glass, text, highlight, ink] = colors[color];
    const svg = display.innerHTML;
    assert.equal(display.style.visibility, 'visible', tag);
    assert(svg.includes('fill="' + glass + '"'), tag + ' glass ' + color);
    assert(svg.includes('stroke="' + text + '"'), tag + ' legend ' + color);
    if (!config) return;
    const view = cdu.model();
    assert.equal(view.title, 'CONFIGURATION');
    assert.equal(view.message, '');
    assert.equal(view.rows[4][1], color + '>');
    assert.equal(view.rows[4][3], 'DU COLOR');
    assert.equal(view.rows[4][5], true);
    assert(svg.includes('fill="' + highlight + '"'), tag + ' inverse field ' + color);
    assert(svg.includes('stroke="' + ink + '"'), tag + ' inverse text ' + color);
  }
  verify(initial);
  const plan = JSON.stringify(cdu.plan);
  await event('IDX');
  await event('R4');
  verify(initial, true);
  await event('R5', (head % 4) + 1);
  verify(initial, true);
  cdu.scratch = 'KSEA';
  await event('R5');
  verify(alternate, true);
  assert.equal(cdu.scratch, 'KSEA');
  assert.equal(JSON.stringify(cdu.plan), plan);
  await event('IDX');
  verify(alternate);
  values[brt] = 0;
  cdu.paint();
  assert.equal(display.innerHTML, '');
  values[brt] = 67;
  cdu.paint();
  verify(alternate);
  await event('IDX');
  await event('R4');
  await event('R5');
  verify(initial, true);
  assert.deepEqual(writes, [], tag + ' display color must stay local');
}
Promise.all(['2020', '2024'].flatMap((sim) => tags.map((tag, i) => check(sim, tag, i))))
  .then(() => {
    console.log(
      'OFFLINE ONLY - 2020 and 2024 CDUs start green on all four displays. Amber selection, inverse fields and brightness passed.'
    );
  })
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
