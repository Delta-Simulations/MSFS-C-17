'use strict';
const assert = require('node:assert/strict'),
  fs = require('node:fs'),
  path = require('node:path'),
  vm = require('node:vm');
const root = process.argv[2] || path.resolve(__dirname, '../overlay');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');
const model = 'SimObjects/Airplanes/C17/model/';
const g = JSON.parse(read(model + 'C17int.gltf')),
  xml = read(model + 'C17INT.xml');
const repeat = require('../source/cockpit-links.cjs')(structuredClone(g), xml);
assert.equal(repeat.xml, xml);
assert.deepEqual(repeat.g, g);
const targets = new Set();
for (const [i, name] of ['HUD_TOGGLE', 'RR17_HUD_CP_FOLD'].entries()) {
  const clip = g.animations.find((a) => a.name === name);
  assert.equal(clip.channels.length, 7);
  const nodes = new Set();
  function visit(n) {
    nodes.add(n);
    (g.nodes[n].children || []).forEach(visit);
  }
  visit(g.nodes.findIndex((n) => n.name === 'MainPropHUD' + (i ? '.001' : '')));
  for (const c of clip.channels) {
    assert(clip.samplers[c.sampler]);
    assert(nodes.has(c.target.node));
    assert(!targets.has(c.target.node));
  }
  for (const c of clip.channels) targets.add(c.target.node);
  const key = i ? 'L:RR17_HUD_CP_STOW' : 'L:C17_HUD_DISABLE';
  assert(xml.includes('<VISIBILITY_CODE>(' + key + ',bool) !</VISIBILITY_CODE>'));
  assert(xml.includes('(' + key + ',bool) ! (&gt;' + key + ',bool)'));
}
for (const side of ['A', 'B'])
  assert.equal(xml.split('(&gt;L:RR17_TEST_' + side + '_UNTIL,seconds)').length, 2);
assert(xml.includes('(L:RR17_LOOP_A,bool) (L:RR17_LOOP_B,bool) and (&gt;L:C17_FIRE_ANNUN_TEST,bool)'));
for (let n = 1; n <= 4; n++) {
  const start = '<NODE_ID>Korry_FireAlertEng' + n + '</NODE_ID>';
  assert.equal(xml.split(start).length, 2);
  const lamp = xml.split(start)[1].split('</UseTemplate>')[0];
  assert(lamp.includes('A:ENG ON FIRE:' + n + ',BOOL') && lamp.includes('L:C17_FIRE_ANNUN_TEST,bool'));
}
const values = { 'L:C17_Cpit_Pacs': 1 };
const heads = ['LWR_P', 'LWR_CP', 'UPR_P', 'UPR_CP'].map((tag, i) => {
  values['CIRCUIT ON:' + (70 + i)] = 1;
  values['L:C17_DU_' + tag + '_BRT'] = 62;
  let CDU;
  const host = {
    setTimeout,
    clearTimeout,
    GetStoredData: () => '',
    SetStoredData() {},
    SimVar: {
      GetSimVarValue: (k, u) => values[k] ?? (u === 'string' ? '' : 0),
      SetSimVarValue: async (k, u, v) => {
        values[k] = v;
      },
    },
    BaseInstrument: class {
      connectedCallback() {}
      querySelector() {
        return { style: {} };
      }
      Update() {}
    },
    registerInstrument: (n, cls) => (CDU = cls),
  };
  host.window = host;
  vm.runInNewContext(read('html_ui/Pages/VCockpit/Instruments/C17/RR_CENTER_01/' + tag + '.js'), host);
  const c = new CDU();
  c.connectedCallback();
  return c;
});
async function check() {
  for (const [i, h] of heads.slice(0, 2).entries()) {
    h.loadRoute = async () => h.goto('EFB');
    for (const [j, page] of [
      'FPL',
      'POS',
      'LEGS',
      'EFB',
      'PROG',
      'RADIO',
      'COMM',
      'NAV',
      'AP',
      'CFG',
      'MFD',
      'MAP',
    ].entries()) {
      const key = (j < 6 ? 'L' : 'R') + ((j % 6) + 1),
        node = 'btn_CDU1_' + key[0] + '_' + key[1] + (i ? '.003' : '');
      const parts = xml.split('Node="' + node + '"');
      assert.equal(parts.length, 2, node);
      const ev = parts[1].split('</Component>')[0].match(/&gt;H:([^)]+)/)[1];
      assert.equal(ev, 'RR17_' + (i + 1) + '_' + key);
      for (const c of heads) {
        c.goto('IDX');
        c.pageNo = 0;
      }
      await Promise.all(heads.map((c) => c.onInteractionEvent([ev])));
      assert.deepEqual(
        heads.map((c) => c.page),
        heads.map((c) => (c === h ? page : 'IDX')),
        ev,
      );
    }
  }
  const h = heads[0];
  h.sec = { from: 'KMIA', to: 'KMCO', legs: [] };
  h.nav.lookup = async (ident) => ({
    icaoStruct: { type: 'A', ident },
    lat: ident === 'KMIA' ? 25 : 28,
    lon: -81,
  });
  values['L:RR17_P_SEC_PLN'] = 1;
  h.paint();
  await new Promise((r) => setTimeout(r, 710));
  h.paint();
  await new Promise((r) => setTimeout(r, 25));
  const { rrReadRoute } = require('./load-ts.cjs')('shared/RouteReader');
  const route = (side) => rrReadRoute((k) => values[k] ?? 0, {}, Date.now(), side);
  assert.equal(route('P').points.length, 2, route('P').status);
  assert.equal(route('CP').points.length, 0);
  assert.equal(route().points.length, 0);
  values['L:RR17_P_SEC_PLN'] = 0;
  h.paint();
  assert.equal(route('P').points.length, 0);
  console.log(
    'PASS 24 physical lower CDU bindings across four heads, independent secondary route, HUD channels and fire lamp wiring',
  );
}
check().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
