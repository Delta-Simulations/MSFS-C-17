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
  'AUTOPILOT FLIGHT DIRECTOR ACTIVE': 1,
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
  for (const [state, text, color] of [
    [0, '', ''],
    [1, 'GP ARM', '#00ffff'],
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
  for (const mode of [0, 1]) {
    const r = draw(side, { ...ils, 'GPS DRIVES NAV1': mode });
    assert.deepEqual(r.needles, [[617, 374]], 'localizer display uses its own glide slope');
    assert.equal(r.scales.length, 4);
    assert(r.labels.some((v) => v.text === 'G/S'));
  }
}
console.log(
  'OFFLINE ONLY: GPS glidepath mode colors, top-row spacing, vertical sign, limits, invalid inputs, both seats and ILS priority.'
);
