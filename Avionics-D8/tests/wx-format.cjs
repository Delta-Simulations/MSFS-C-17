'use strict';
// OFFLINE ONLY. Exercise the production FSR renderer against a recording canvas.
const assert = require('node:assert/strict');
const load = require('./load-ts.cjs');
const { rrPpi } = load('mfd/Layers');
const { panelState, ppiPlan, bandTest } = load('mfd/Cockpit');
const values = {
  'PLANE HEADING DEGREES MAGNETIC': 302.1,
  'PLANE HEADING DEGREES TRUE': 0,
  'L:RR17_P_RADAR_RANGE': 4,
  'L:RR17_CP_RADAR_RANGE': 3,
  'L:RR17_CP_WX_GAIN': 1,
};
const read = k => values[k] ?? 0;
const close = (a, b) => assert(Math.abs(a - b) < 1e-6, a + ' vs ' + b);

function canvas() {
  const calls = [];
  const g = new Proxy({}, {
    get: (o, key) => o[key] ?? ((...args) => calls.push([key, ...args, o.fillStyle])),
  });
  return { g, all: op => calls.filter(([name]) => name === op) };
}

function draw(side = 'P', visible = true, status = 'IMAGE') {
  const { g, all } = canvas();
  rrPpi(g, 10, read, side, { video: 'WX', visible, status });
  assert.equal(all('save').length, all('restore').length);
  assert(all('translate').some(c => c[1] === 400 && c[2] === 734));
  assert(all('strokeRect').some(c => c[1] + c[3] / 2 === 400), 'centered heading box');
  assert(all('lineTo').some(c => Math.abs(c[1] + 350) < 1e-6));
  assert(all('lineTo').some(c => Math.abs(c[1] - 350) < 1e-6));
  return { all, text: all('fillText').map(c => c[1]) };
}

const live = draw();
for (const label of ['WX AUTO', '302', 'M', '20', '40', '60', '80']) assert(live.text.includes(label), label);
assert.equal(live.all('clearRect').length, 1);
assert.equal(live.all('fill').length, 0, 'only the native image can supply live weather');
assert(!live.all('fillRect').some(c => c.at(-1) === '#ff00ff'));
assert.deepEqual(live.all('fillRect').filter(c => c[3] === 21).map(c => c.at(-1)),
  ['#39df24', '#ffe712', '#fa2418']);
for (const arc of live.all('arc')) close(arc[5] - arc[4], Math.PI / 2);
assert.deepEqual(live.all('arc').slice(-4).map(c => c[3]), [175, 350, 525, 700]);
const cp = draw('CP');
for (const label of ['WX MAN', '90 DEG HIGH', '10', '20', '30', '40']) assert(cp.text.includes(label), label);
values['L:RR17_CP_WX_GAIN'] = 2;
assert(draw('CP').text.includes('90 DEG LOW'));
assert(draw().text.includes('WX AUTO'));
values['PLANE HEADING DEGREES MAGNETIC'] = 359.7;
assert(draw().text.includes('360'));
values['PLANE HEADING DEGREES MAGNETIC'] = NaN;
assert(draw().text.includes('---'));
values['L:RR17_WX_TILT'] = 35;
assert.equal(panelState(read).tilt, '+14\u00b0');
for (const [st, label] of [['BINDING', 'WAIT'], ['LOADING', 'WAIT'], ['STALE', 'STALE'], ['ERROR', 'UNAVAILABLE']]) {
  const unavailable = draw('P', false, st);
  assert(unavailable.text.includes('WX ' + label));
  assert.equal(unavailable.all('clearRect').length, 0);
  assert.equal(unavailable.all('fill').length, 0);
}
const route = canvas();
ppiPlan(route.g, read, 'P', { points: [{ lat: 0, lon: 0 }] }, false);
assert.deepEqual(route.all('arc')[0].slice(1, 4), [400, 734, 700]);
close(route.all('arc')[0][5] - route.all('arc')[0][4], Math.PI / 2);

values['L:RR17_WX_PANEL'] = 1;
const off = draw();
assert(off.text.includes('RDR OFF') && !off.text.includes('WX AUTO'));
assert.equal(off.all('clearRect').length, 0, 'stale live texture cannot bleed through OFF');
values['L:RR17_WX_PANEL'] = 2;
values['L:RR17_WX_TEST'] = 1;
const test = draw();
assert(test.text.includes('RDR TEST') && !test.text.includes('WX AUTO'));
assert.equal(test.all('clearRect').length, 0);
assert.deepEqual(test.all('fill').map(c => c[1]), ['#ff0000', '#ffff00', '#ff00ff', '#00ff00', '#010308']);
const bands = test.all('arc').slice(0, 5);
assert.deepEqual(bands.map(c => Math.round(c[3])), [574, 525, 525, 336, 266]);
close(bands[2][4], -2 * Math.PI / 3);
close(bands[2][5], -Math.PI / 3);
for (const i of [0, 1, 3, 4]) close(bands[i][5] - bands[i][4], Math.PI);
const map = canvas();
bandTest(map.g, 445, 356, 2 * Math.PI / 3, false);
close(map.all('arc')[0][5] - map.all('arc')[0][4], 2 * Math.PI / 3);
for (const mode of [3, 4]) {
  values['L:RR17_WX_PANEL'] = mode;
  values['L:RR17_WX_TEST'] = 1;
  const ground = draw();
  assert.equal(ground.all('fill').length, 7);
  assert(!ground.all('fill').some(c => c[1] === '#ff00ff'));
  values['L:RR17_WX_TEST'] = 0;
  assert(draw().text.includes('MAP' + (mode - 2)));
}
console.log('OFFLINE ONLY: WX modes, per-seat gain, FSR heading/scale, plan registration, native image isolation, WX and ground TEST patterns.');
