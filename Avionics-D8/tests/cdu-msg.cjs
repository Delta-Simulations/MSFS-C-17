'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.join(__dirname, '../overlay');
const model = path.join(root, 'SimObjects/Airplanes/C17/model');
const xml = fs.readFileSync(path.join(model, 'C17INT.xml'), 'utf8');
const gltf = JSON.parse(fs.readFileSync(path.join(model, 'C17int.gltf'), 'utf8'));
const values = { 'L:C17_Cpit_Pacs': 1 };
const writes = [];
const tags = ['LWR_P', 'LWR_CP', 'UPR_P', 'UPR_CP'];

function load(tag, index) {
  const head = index + 1,
    brt = 'L:C17_DU_' + tag + '_BRT',
    lamp = 'L:RR17_DU_' + tag + '_MSG';
  const node = 'Knob_DU_PWR_' + tag;
  assert(gltf.nodes.some((n) => n.name === node));
  assert(gltf.animations.some((n) => n.name === node));
  const knob = xml.split('<NODE_ID>' + node + '</NODE_ID>')[1].split('</UseTemplate>')[0];
  assert(knob.includes('<ANIM_CODE>(' + brt + ')</ANIM_CODE>'));
  assert(knob.includes('(' + brt + ') ++ 100 min (&gt;' + brt + ')'));
  assert(knob.includes('(' + brt + ') -- 0 max (&gt;' + brt + ')'));
  const screen = xml.split('Node="DISP_DU_' + tag + '"')[1].split('</Component>')[0];
  assert(screen.includes('(' + brt + ',enum)'));
  assert(gltf.nodes.some((n) => n.name === 'KORRY_DU_' + tag + '_MSG'));
  values[brt] = 67;
  values['CIRCUIT ON:' + (69 + head)] = 1;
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
    registerInstrument: (n, cls) => {
      Gauge = cls;
    },
    SimVar: {
      GetSimVarValue: (name, unit) => values[name] ?? (unit === 'string' ? '' : 0),
      SetSimVarValue: async (name, unit, value) => {
        writes.push([name, unit, value]);
        values[name] = value;
      },
    },
    setTimeout,
    clearTimeout,
  };
  host.window = host;
  const file = path.join(root, 'html_ui/Pages/VCockpit/Instruments/C17/RR_CENTER_01', tag + '.js');
  vm.runInNewContext(fs.readFileSync(file, 'utf8'), host, { filename: file });
  const gauge = new Gauge();
  gauge.connectedCallback();
  return { gauge, display, brt, lamp, head };
}

async function main() {
  const units = tags.map(load);
  const event = (n, key) =>
    Promise.all(units.map((u) => u.gauge.onInteractionEvent(['RR17_' + n + '_' + key])));
  function frame() {
    for (const { gauge } of units) {
      gauge.last = 0;
      gauge.Update();
    }
  }
  for (const { gauge, display, brt, lamp, head } of units) {
    await event(head, 'IDX');
    await event(head, 'R4');
    assert.equal(gauge.model().rows[1][2], 'FLAP HANDLE');
    const plan = JSON.stringify(gauge.plan);
    gauge.scratch = 'TEST';
    frame();
    assert.equal(values[lamp] || 0, 0);
    await event(head, 'L3'); // no action on configuration
    frame();
    assert.equal(gauge.msg, 'NOT AVAILABLE');
    assert(display.innerHTML.includes('aria-label="MSG"'));
    assert.equal(values[lamp], 1);
    for (const u of units) if (u.head !== head) assert.equal(values[u.lamp] || 0, 0);
    const count = writes.length;
    frame();
    assert.equal(writes.length, count, 'no repeated lamp writes');
    await event((head % 4) + 1, 'MSG');
    assert.equal(values[lamp], 1);
    await event(head, 'MSG');
    assert.equal(gauge.scratch, 'TEST');
    assert.equal(gauge.msg, '');
    assert.equal(gauge.page, 'CFG');
    assert.equal(values[lamp], 0);
    assert(!display.innerHTML.includes('aria-label="MSG"'));
    assert.equal(JSON.stringify(gauge.plan), plan);
    await event(head, 'L3');
    frame();
    assert.equal(values[lamp], 1);
    values[brt] = 0;
    frame();
    assert.equal(values[lamp], 0);
    assert.equal(display.innerHTML, '');
    for (const u of units) if (u.head !== head) assert.equal(u.display.style.visibility, 'visible');
    values[brt] = 1;
    frame();
    assert.equal(display.style.visibility, 'visible');
    assert.equal(gauge.msg, '');
  }
  assert(
    writes.every(([k, u, v]) => units.some((x) => x.lamp === k) && u === 'number' && (v === 1 || v === 0))
  );
  console.log(
    'OFFLINE ONLY - four CDU MSG lamps, acknowledgment, power isolation, brightness and knob bindings passed'
  );
}
main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
