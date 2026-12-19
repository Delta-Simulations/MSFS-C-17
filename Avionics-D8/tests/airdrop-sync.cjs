'use strict';
const fs = require('node:fs'),
  path = require('node:path'),
  assert = require('node:assert/strict'),
  vm = require('node:vm');
const root = path.join(
  process.argv[2] || path.resolve(__dirname, '../overlay'),
  'html_ui/Pages/VCockpit/Instruments/C17',
);
const html = fs.readFileSync(path.join(root, 'C17EFB/template.html'), 'utf8');
const cargo = html.slice(
  html.indexOf('/* RR17 cargo editor begin */'),
  html.indexOf('function ownKeys', html.indexOf('const Cargo =')),
);
const plans = 'RR17_CARGO_PLANS_V1',
  session = 'L:RR17_CARGO_SESSION';
const values = {
  'L:C17_Cpit_Pacs': 1,
  'L:C17_PAYLOAD_MODE': 1,
  'L:C17_AD_MODE': 1,
  'L:C17_AD_DROP_WP': 2,
  'GPS FLIGHT PLAN WP COUNT': 5,
  'GPS FLIGHT PLAN WP INDEX': 3,
  'GPS IS ACTIVE WAY POINT': 1,
  'PAYLOAD STATION WEIGHT:3': 12000,
  'PAYLOAD STATION WEIGHT:4': 12000,
  'GPS WP ETE': 92,
  'GPS WP DISTANCE': 3704,
  'GPS WP NEXT ID': 'TEST',
};
const store = {},
  writes = [],
  saved = [];
function base() {
  const h = {
    setTimeout,
    clearTimeout,
    GetStoredData: (k) => store[k] || '',
    SetStoredData: (k, v) => {
      saved.push(k);
      store[k] = v;
    },
    SimVar: {
      GetSimVarValue: (k, u) => values[k] ?? (u === 'string' ? '' : 0),
      SetSimVarValue: async (k, u, v) => {
        writes.push([k, v]);
        values[k] = v;
      },
    },
  };
  h.window = h;
  return h;
}
function head(tag, i) {
  const host = base(),
    display = { style: {} };
  let CDU;
  values['CIRCUIT ON:' + (69 + i)] = 1;
  values['L:C17_DU_' + tag + '_BRT'] = 62;
  host.BaseInstrument = class {
    connectedCallback() {}
    querySelector() {
      return display;
    }
    Update() {}
  };
  host.registerInstrument = (n, c) => (CDU = c);
  vm.runInNewContext(fs.readFileSync(path.join(root, 'RR_CENTER_01', tag + '.js'), 'utf8'), host);
  const c = new CDU();
  c.connectedCallback();
  return c;
}
function tablet() {
  const keys = {},
    nodes = [],
    host = base();
  const node = () => {
    const el = {
      style: {},
      setAttribute(k, v) {
        if (k === 'data-cargo-key') keys[v] = this;
      },
      appendChild() {},
    };
    nodes.push(el);
    return el;
  };
  let tick, cleanup;
  const jsx = (tag, props) => props;
  Object.assign(host, {
    document: { createElement: node },
    setInterval: (fn) => {
      tick = fn;
      return 1;
    },
    clearInterval: (id) => {
      assert.equal(id, 1);
      tick = null;
    },
    react: {
      useRef: () => ({ current: node() }),
      useEffect: (fn) => {
        cleanup = fn();
      },
    },
    jsxRuntime: { jsx, jsxs: jsx },
    useSimVar: (name, unit) => [
      host.SimVar.GetSimVarValue(name, unit),
      (v) => host.SimVar.SetSimVarValue(name, unit, v),
    ],
  });
  for (const tag of [
    'CameraAltIcon',
    'Typography$1',
    'ImagesCargo',
    'Button$1',
    'Stack$1',
    'ButtonGroup$1',
    'ThemeProvider',
    'Box$1',
    'ButtonColour',
  ])
    host[tag] = tag;
  vm.runInNewContext(cargo + '\nwindow.render=Cargo;window.child=RR17CargoLink;', host);
  const render = () => {
    const widgets = [];
    function walk(n) {
      if (Array.isArray(n)) n.forEach(walk);
      else if (n && typeof n === 'object') {
        widgets.push(n);
        walk(n.children);
      }
    }
    walk(host.render());
    return widgets;
  };
  host.child();
  return {
    render,
    button: (t) => render().find((b) => b.children === t),
    tick: () => tick(),
    dispose: () => {
      cleanup();
      assert(!tick);
    },
    tap: async (...kk) => {
      for (const k of kk) {
        assert(keys[k], k);
        await keys[k].onclick();
      }
    },
    svg: () => nodes.find((n) => n.innerHTML)?.innerHTML,
    summary: () => nodes.map((n) => n.textContent).join(' '),
  };
}
(async () => {
  const heads = ['LWR_P', 'LWR_CP', 'UPR_P', 'UPR_CP'].map((t, i) => head(t, i + 1));
  const [c, b] = heads;
  const key = async (h, ...ks) => {
    for (const k of ks) await h.press(k);
  };
  const row = (h, n) => h.model().rows[n - 1];
  const t = tablet();
  for (const h of heads) await key(h, 'INDEX', 'NEXTPAGE', 'L5', 'L6');
  assert.equal(row(c, 1)[3], 'MANUAL');
  assert.equal(writes.length + saved.length, 0);
  await t.button('AUTO DROP').onClick();
  await t.button('+').onClick();
  for (const h of heads) {
    h.paint();
    assert.equal(row(h, 1)[3], 'AUTO');
    assert.equal(row(h, 2)[0], '<3/5');
    assert.equal(row(h, 3)[1], '01:32');
    assert.equal(row(h, 3)[0], '2.0NM');
  }
  await key(c, 'L1');
  assert.equal(t.button('MANUAL DROP').variant, 'contained');
  assert(t.button('+').disabled);
  assert.equal(row(c, 3)[1], '--:--');
  await key(c, 'R1');
  c.scratch = '4';
  await key(c, 'L2');
  assert(t.render().some((w) => w.children === 4));
  assert.equal(row(c, 3)[1], '--:--');
  c.scratch = '6';
  await key(c, 'L2');
  assert.equal(c.msg, 'CHECK WAYPOINT');
  c.scratch = '';
  values['GPS FLIGHT PLAN WP COUNT'] = 0;
  await t.button('-').onClick();
  assert(t.button('-').disabled);
  c.scratch = '1';
  await key(c, 'L2');
  assert.equal(c.msg, 'NO FLIGHT PLAN');
  c.scratch = '';
  values['PAYLOAD STATION WEIGHT:4'] = 100;
  await key(c, 'L1');
  assert.equal(c.msg, 'LOAD VIA TABLET');
  assert(!t.button('MANUAL DROP'));
  assert.equal(values['L:C17_AD_MODE'], 0);
  assert.equal(values['L:C17_AD_DROP_WP'], 4);
  values['PAYLOAD STATION WEIGHT:4'] = 12000;
  values['GPS FLIGHT PLAN WP COUNT'] = 5;
  await key(c, 'R6', 'L1');
  c.scratch = 'BRAVO';
  await key(c, 'L1');
  t.tick();
  assert.match(t.summary(), /BRAVO/);
  await t.tap('OPEN', 'L1');
  const same = () =>
    assert.equal(
      t.svg(),
      c.root.innerHTML.replace('width="1080" height="1004"', 'width="510" height="474"'),
      'tablet and CDU displays differ',
    );
  same();
  await t.tap('2', '1', '0', '.', '5', 'M', 'R1');
  c.paint();
  assert.equal(row(c, 1)[1], '210.5M');
  same();
  await t.tap('A', 'B');
  c.scratch = 'CHARLIE';
  await key(c, 'L1');
  t.tick();
  await t.tap('C', 'L1');
  for (const h of heads) {
    if (h !== c) await key(h, 'R6', 'L1');
    h.paint();
    assert.equal(row(h, 1)[0], 'ABC');
    assert.equal(row(h, 1)[1], '210.5M');
  }
  await t.tap(...'N333654W0803212', 'L2');
  c.paint();
  assert.match(row(c, 2)[0], /^N33/);
  same();
  await t.tap('DELETE', 'R1', 'R6');
  c.paint();
  assert.equal(row(c, 1)[1], '----');
  assert.equal(row(c, 3)[2], 'CARP');
  same();
  await key(b, 'INDEX', 'L2');
  b.scratch = 'SECOND';
  await key(b, 'L1');
  t.tick();
  c.paint();
  same();
  assert.equal(c.model().title, 'AD01 WAYPOINTS');
  await t.tap('INDEX', 'L2', 'NEXTPAGE', '1', '2', '3', '4', 'L1');
  await key(b, 'NEXTPAGE');
  b.paint();
  assert.equal(row(b, 1)[0], '1234Z');
  await t.tap('INDEX', 'L3', '2', 'L1');
  b.paint();
  assert.equal(b.airdrop.plans[1].chute, 'G12D');
  assert.equal(b.airdrop.plans[1].quantity, '2');
  const count = saved.length;
  for (let i = 0; i < 8; i++) {
    t.tick();
    heads.forEach((h) => h.paint());
  }
  assert.equal(saved.length, count);
  t.dispose();
  const t2 = tablet();
  assert.match(t2.summary(), /SECOND/);
  values['CIRCUIT ON:70'] = 0;
  c.paint();
  values['CIRCUIT ON:70'] = 1;
  c.paint();
  await key(c, 'INDEX', 'NEXTPAGE', 'L5', 'L2');
  assert.equal(row(c, 1)[0], 'SECOND');
  // Feed the actual gauge's two writes through all four heads and the tablet.
  const gauge = fs.readFileSync(path.join(__dirname,'../overlay/SimObjects/Airplanes/C17/Panel/SYS/C17-SYS-AIRDROP.xml'),'utf8');
  const runGauge = require('./gauge-rpn.cjs');
  const sim = Object.fromEntries(Object.entries(values).map(([k,v]) => [k.startsWith('L:') ? k : 'A:'+k,v]));
  Object.assign(sim, {'A:CIRCUIT ON:65':1,'L:C17_AD_ADS_ARMED':1,'L:C17_AD_GreenLT':1,
    'L:C17_CargoDoor_POS':50,'A:SIM ON GROUND':0,'E:SIMULATION TIME':300});
  const lastExitAt = 38/8, debitAt = lastExitAt + (48-38)/24;
  for (const elapsed of [0,2.76,38/12,4,lastExitAt,debitAt-0.001,debitAt+0.001,6]) {
    sim['E:SIMULATION TIME']=300+elapsed;
    runGauge(gauge,sim,(k,v) => {values[k.replace(/^A:/,'')]=v;});
    assert.equal(values['L:C17_AD_GreenLT'],1);
    assert.equal(values['L:RR17_AD_VISIBLE'],1);
    assert.equal(values['PAYLOAD STATION WEIGHT:3'],elapsed<debitAt?12000:2000);
    assert.equal(values['PAYLOAD STATION WEIGHT:4'],elapsed<debitAt?12000:2000);
    t2.tick();
    heads.forEach((h) => h.paint());
    assert.equal(saved.filter((k) => k === 'RR17_CARGO_RECALL_V1').length, +(elapsed>=debitAt));
  }
  c.paint();
  heads.forEach((h) => h.paint());
  assert.equal(JSON.parse(store.RR17_CARGO_RECALL_V1).last.id, 'AD02');
  assert.equal(saved.filter((k) => k === 'RR17_CARGO_RECALL_V1').length, 1);
  t2.tick();
  assert.match(t2.summary(), /SECOND/);
  assert.deepEqual(writes, [
    ['L:C17_AD_MODE', 0],
    ['L:C17_AD_DROP_WP', 3],
    ['L:C17_AD_MODE', 1],
    ['L:C17_AD_MODE', 0],
    ['L:C17_AD_DROP_WP', 4],
    [session, values[session]],
  ]);
  store[plans] = '{';
  c.paint();
  assert.equal(c.airdrop.linkStatus, 'CHECK LINK');
  c.scratch = 'BAD';
  await key(c, 'L1');
  assert.equal(c.msg, 'CHECK EFB LINK');
  assert.equal(store[plans], '{');
  values[session] = 0;
  c.paint();
  t2.tick();
  assert.equal(row(c, 1)[0], '----');
  assert(!t2.summary().includes('SECOND'));
  t2.dispose();
  console.log(
    'PASS actual Cargo controls and tablet keypad with four independent CDU gauges, shared plans, deletion, selection, isolation, route bounds, recall, storage failure, reload, no feedback writes.',
  );
})().catch((e) => {
  console.error(e.stack.slice(0, 900));
  process.exitCode = 1;
});
