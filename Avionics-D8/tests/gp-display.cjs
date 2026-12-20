'use strict';
// OFFLINE ONLY. Capture production PFD drawing commands without connecting to MSFS.
const assert = require('node:assert/strict');
const { rrPfd } = require('./load-ts.cjs')('mfd/Primary');
const prefix = 'L:RR17_D1_5_GP_';
const base = {
  'GPS DRIVES NAV1': 1,
  'GPS IS ACTIVE WAY POINT': 1,
  'GPS WP NEXT ID': 'TEST',
  'AUTOPILOT MASTER': 1,
  'AUTOPILOT FLIGHT DIRECTOR ACTIVE:1': 1,
  'AUTOPILOT FLIGHT DIRECTOR ACTIVE:2': 1,
  'AUTOPILOT VERTICAL HOLD': 1,
  'AUTOPILOT VERTICAL HOLD VAR': -600,
  'AUTOPILOT ALTITUDE LOCK VAR': 3000,
  'AUTOPILOT AIRSPEED HOLD': 1,
  'AUTOPILOT AIRSPEED HOLD VAR': 160,
  'AUTOPILOT APPROACH HOLD': 1,
  'AUTOPILOT NAV1 LOCK': 1,
  [prefix + 'STATE']: 1,
  [prefix + 'VALID']: 1,
  [prefix + 'SCALE']: 200,
  [prefix + 'DEV']: 100,
};
function draw(side, overrides = {}) {
  const data = { ...base, ...overrides };
  const labels = [],
    needles = [],
    scales = [],
    stack = [];
  let x = 0,
    y = 0,
    angle = 0,
    path = [];
  const point = (u, v) => [
    x + Math.cos(angle) * u - Math.sin(angle) * v,
    y + Math.sin(angle) * u + Math.cos(angle) * v,
  ];
  const g = new Proxy(
    {
      save() {
        stack.push([x, y, angle]);
      },
      restore() {
        [x, y, angle] = stack.pop();
      },
      translate(u, v) {
        [x, y] = point(u, v);
      },
      rotate(a) {
        angle += a;
      },
      fillText(text, u, v) {
        const [a, b] = point(u, v);
        labels.push({ text, x: a, y: b, color: this.fillStyle, sz: parseFloat(this.font.split(' ')[1]) });
      },
      beginPath() {
        path = [];
      },
      moveTo(a, b) {
        path.push(point(a, b));
      },
      lineTo(a, b) {
        path.push(point(a, b));
      },
      arc(a, b, r) {
        if (r === 5 && angle === Math.PI / 2) scales.push(point(a, b));
      },
      stroke() {
        if (this.strokeStyle !== '#ff00ff' || angle !== Math.PI / 2 || path.length !== 5) return;
        needles.push([(path[0][0] + path[2][0]) / 2, (path[0][1] + path[2][1]) / 2]);
      },
    },
    { get: (o, k) => o[k] ?? (() => {}) }
  );
  rrPfd(
    g,
    (k, unit) => {
      if (k.startsWith(prefix)) assert.equal(unit, 'number');
      assert(!k.startsWith('K:'));
      return data[k] ?? (unit === 'string' ? '' : null);
    },
    1,
    side
  );
  assert.equal(stack.length, 0);
  return { labels, needles, scales };
}
for (const side of ['P', 'CP']) {
  const modes = (data) => draw(side, data).labels.map((v) => v.text);
  assert(!modes({ ['AUTOPILOT FLIGHT DIRECTOR ACTIVE:' + (side === 'P' ? 1 : 2)]: 0 }).includes('FD'));
  assert(modes({ ['AUTOPILOT FLIGHT DIRECTOR ACTIVE:' + (side === 'P' ? 2 : 1)]: 0 }).includes('FD'));
  const live = Math.floor(Date.now() / 1000) % 1000000;
  const stale = (live + 1000000 - 5) % 1000000;
  const align = { 'SIM ON GROUND': 1, 'L:RR17_ALIGN_LIVE': live, 'L:RR17_ALIGN_STATE': 1 };
  const pair = {
    'L:RR17_HDG_PAIR_VALID': 1, 'L:RR17_HDG_PAIR_LIVE': live,
    'L:RR17_P_HDG_MAG': 359, 'L:RR17_CP_HDG_MAG': 0.5,
  };
  const taxi = ['NO TAXI', '#ff4039', 60, 210];
  const heading = ['HEADING', '#ffe52d', 49, 624];
  const alerts = (data) => draw(side, data).labels
    .filter((v) => v.text === 'NO TAXI' || v.text === 'HEADING')
    .map((v) => [v.text, v.color, v.sz, v.y]);
  for (const state of [1, 2]) {
    const startup = { ...align, 'L:RR17_ALIGN_STATE': state };
    assert.deepEqual(alerts(startup), [taxi]);
    assert.deepEqual(alerts({ ...startup, ...pair }), [taxi, heading]);
  }
  for (const state of [3, 4]) {
    assert.deepEqual(alerts({ ...align, ...pair, 'L:RR17_ALIGN_STATE': state }), [heading]);
  }
  assert.deepEqual(alerts({ ...align, ...pair, 'L:RR17_ALIGN_STATE': 5 }), []);
  assert.deepEqual(alerts({ ...align, ...pair, 'SIM ON GROUND': 0 }), [heading]);
  assert.deepEqual(alerts({ ...align, ...pair, 'L:RR17_ALIGN_LIVE': stale }), [heading]);
  assert.deepEqual(alerts({ ...align, ...pair, 'L:RR17_HDG_PAIR_LIVE': stale }), [taxi]);
  assert.deepEqual(alerts({ ...pair, 'L:RR17_HDG_PAIR_VALID': 0 }), []);
  assert.deepEqual(alerts({ ...pair, 'L:RR17_P_HDG_MAG': null }), []);
  assert.deepEqual(alerts({ ...pair, 'L:RR17_CP_HDG_MAG': 0.25 }), []);
  const truePair = { ...pair, 'L:RR17_HDG_PAIR_TRUE': 1, 'L:RR17_P_HDG_TRUE': 359, 'L:RR17_CP_HDG_TRUE': 0 };
  assert.deepEqual(alerts(truePair), []);
  assert.deepEqual(alerts({ ...truePair, 'L:RR17_CP_HDG_TRUE': 0.01 }), [heading]);

  // The primary tape selector is per seat and independent of the minima reference.
  for (const pilotRadar of [0, 1]) {
    const radar = side === 'P' ? pilotRadar : 1 - pilotRadar;
    const data = {
      'L:C17_HUD_RaBa': pilotRadar, 'L:RR17_CP_RABA': 1 - pilotRadar,
      'INDICATED ALTITUDE': 1470, 'RADIO HEIGHT': 260,
      ['L:C17_Alt_Ref_' + side]: 2, ['L:C17_Alt_Set_' + side]: 200, ['L:C17_Alt_RaBARO_' + side]: 1,
    };
    const { labels } = draw(side, data);
    const at = (x, y) => labels.find((v) => v.x === x && v.y === y)?.text;
    assert.equal(at(782, 325), radar ? '260' : '1470');
    assert.equal(radar ? at(786, 111) : at(786, 599), radar ? '1470' : '260');
    assert.equal(at(619, 635), 'DH');
    assert.equal(at(786, 635), '200 R');
    assert.equal(labels.some((v) => v.text === 'D' && v.x === 628), !!radar);
  }
  const owned = { 'L:RR17_D1_5_GUIDE': 1, 'L:RR17_D1_5_TRACK': 1 };
  assert(modes(owned).includes('LNAV'));
  assert(!modes({ ...owned, 'L:RR17_D1_5_TRACK': 0 }).includes('LNAV'));
  assert(!modes({ ...owned, 'AUTOPILOT HEADING LOCK': 1 }).includes('LNAV'));
  const armed = { 'L:RR17_D1_5_VSTATE': 1, [prefix + 'STATE']: 0 };
  assert(draw(side, armed).labels.some((v) => v.text === 'VNAV ARM' && v.color === '#ffffff'));
  assert(!modes(armed).includes('VNAV -600'));
  assert(draw(side, { ...armed, 'L:RR17_D1_5_VSTATE': 2 }).labels.some(
    (v) => v.text === 'VNAV -600' && v.color === '#00ff11'));
  const refused = { 'E:SIMULATION TIME': 35, 'L:RR17_VNAV_TIME': 32, 'L:RR17_D1_5_VNOTICE': 7 };
  assert(modes(refused).includes('SET ALT'));
  assert(!modes({ ...refused, 'E:SIMULATION TIME': 37 }).includes('SET ALT'));
  for (const [state, text, color] of [
    [0, '', ''],
    [1, 'GP ARM', '#ffffff'],
    [2, 'GP', '#00ff11'],
    [3, 'CHECK GP', '#ffdc38'],
    [4, 'HANDOFF', '#ffdc38'],
  ]) {
    const { labels, needles } = draw(side, { [prefix + 'STATE']: state });
    const modes = labels.filter((x) => ['GP ARM', 'GP', 'CHECK GP', 'HANDOFF'].includes(x.text));
    assert.deepEqual(
      modes.map((v) => [v.text, v.color]),
      text ? [[text, color]] : []
    );
    assert.equal(needles.length, state <= 2 ? 1 : 0);
    for (const s of ['AP', 'FD', 'VS -600', 'ALT 030', 'APPR', 'IAS 160']) {
      assert(
        labels.some((v) => v.text === s),
        s + ' still visible'
      );
    }
    const row = labels.filter((v) => v.y < 45).sort((a, b) => a.x - b.x);
    for (let i = 1; i < row.length; i++) {
      const a = row[i - 1],
        b = row[i];
      assert(
        a.x + a.sz * a.text.length * 0.32 < b.x - b.sz * b.text.length * 0.32,
        a.text + ' overlaps ' + b.text
      );
    }
  }
  for (const dev of [-200, -100, 0, 100, 200]) {
    const { needles, scales } = draw(side, { [prefix + 'DEV']: dev });
    assert.equal(scales.length, 4);
    assert.deepEqual(needles, [[610, 324 - dev / 2]]);
  }
  for (const [key, value] of [
    ['GPS DRIVES NAV1', 0],
    ['GPS DRIVES NAV1', null],
    ['L:RR17_' + side + '_NAV_DISPLAY', 1],
    [prefix + 'VALID', 0],
    [prefix + 'SCALE', 0],
    [prefix + 'SCALE', -200],
    [prefix + 'SCALE', Infinity],
    [prefix + 'DEV', NaN],
    [prefix + 'DEV', null],
    [prefix + 'DEV', 201],
    [prefix + 'DEV', -201],
    [prefix + 'STATE', 5],
  ]) {
    const r = draw(side, { [key]: value });
    assert.deepEqual([r.needles.length, r.scales.length], [0, 0], key + '=' + value);
  }
  const ils = {
    ['L:RR17_' + side + '_NAV_DISPLAY']: 2,
    'NAV HAS NAV:2': 1,
    'NAV HAS LOCALIZER:2': 1,
    'NAV HAS GLIDE SLOPE:2': 1,
    'NAV GSI:2': 59.5,
    'AUTOPILOT GLIDESLOPE ACTIVE': 1,
  };
  const tuning = { ...ils, 'GPS DRIVES NAV1': 0, 'AUTOPILOT NAV SELECTED': 2,
    'AUTOPILOT GLIDESLOPE ACTIVE': 0, 'AUTOPILOT GLIDESLOPE ARM': 1 };
  const approachModes = (data) => modes(data).filter((v) => ['LOC ARM', 'LOC', 'GS ARM', 'G/S'].includes(v)).sort();
  assert.deepEqual(approachModes(tuning), ['GS ARM', 'LOC ARM']);
  const captured = { ...tuning, 'AUTOPILOT APPROACH CAPTURED': 1, 'AUTOPILOT GLIDESLOPE ACTIVE': 1 };
  assert.deepEqual(approachModes(captured), ['G/S', 'LOC']);
  assert(!modes({ ...captured, 'NAV HAS LOCALIZER:2': 0 }).includes('LOC'));
  for (const mode of [0, 1]) {
    const r = draw(side, { ...ils, 'GPS DRIVES NAV1': mode });
    assert.deepEqual(r.needles, [[617, 374]], 'localizer display uses its own glide slope');
    assert.equal(r.scales.length, 4);
    assert(r.labels.some((v) => v.text === 'G/S'));
  }
}
console.log(
  'OFFLINE ONLY: PFD alert independence, per-seat altitude sources, GPS glidepath mode colors, top-row spacing, vertical sign, limits, invalid inputs, both seats and ILS priority.'
);
