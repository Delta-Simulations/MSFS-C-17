'use strict';
const assert = require('node:assert/strict');
const stamp = Math.floor(Date.now() / 1000) % 1e6;
const vars = {
  'CIRCUIT ON:81': 1,
  'L:C17_HUD_CNTRL': 1,
  'SIM ON GROUND': 1,
  'L:RR17_ALIGN_LIVE': stamp,
  'L:RR17_ALIGN_STATE': 1,
  'PLANE HEADING DEGREES GYRO': 160,
  'AUTOPILOT HEADING LOCK': 1,
  'AUTOPILOT HEADING LOCK DIR': 7,
  'INDICATED ALTITUDE': 600,
  'RADIO HEIGHT': 320,
  'E:SIMULATION TIME': 40,
};
let Hud;
const restore = new Map();
try {
  for (const [k, v] of Object.entries({
    BaseInstrument: class {},
    registerInstrument(name, ctor) {
      assert.equal(name, 'legacy-hud-element');
      Hud = ctor;
    },
    SimVar: { GetSimVarValue: (k) => (Object.hasOwn(vars, k) ? vars[k] : 0) },
  })) {
    restore.set(k, Object.getOwnPropertyDescriptor(globalThis, k));
    globalThis[k] = v;
  }
  require('./load-ts.cjs')('hud/index');
  const hud = new Hud();
  const labels = [],
    points = [];
  const ctx = new Proxy(
    {
      fillText(text, x, y) {
        labels.push({ text, x, y, color: this.fillStyle });
      },
      moveTo(x, y) {
        points.push([x, y]);
      },
    },
    { get: (o, k) => o[k] ?? (() => {}) }
  );
  const canvases = [0, 1].map(() => ({ style: {}, getContext: () => ctx }));
  hud.querySelectorAll = () => canvases;
  function draw(changes = {}) {
    Object.assign(vars, changes);
    labels.length = points.length = 0;
    hud.rrLast = 0;
    hud.rrPaint();
    assert(labels.every((l) => l.color === '#00ff22' && !/NaN|Infinity/.test(l.text)));
  }
  const has = (text) => labels.some((l) => l.text === text);
  const at = (x, y) => points.some((p) => p[0] === x && p[1] === y);
  const tape = () => labels.some((l) => l.y === 319);
  draw();
  assert(has('DO NOT TAXI') && !has('HEADING') && !tape() && at(168, 104));
  draw({ 'L:RR17_ALIGN_STATE': 5 });
  assert(has('ATT') && !at(-160, 0) && !tape() && at(168, 104));
  draw({ 'L:RR17_ALIGN_STATE': 3 });
  assert(tape() && has('HDG 007M') && at(-160, 0) && !has('DO NOT TAXI'));
  draw({
    'L:RR17_HDG_PAIR_VALID': 1,
    'L:RR17_HDG_PAIR_LIVE': stamp,
    'L:RR17_P_HDG_MAG': 1,
    'L:RR17_CP_HDG_MAG': 359,
  });
  assert(has('HEADING') && !tape());
  draw({ 'L:RR17_CP_HDG_MAG': 0 });
  assert(!has('HEADING') && tape());
  draw({
    'SIM ON GROUND': 0,
    'L:C17_Alt_Ref_P': 2,
    'L:C17_Alt_Set_P': 200,
    'L:C17_Alt_RaBARO_P': 1,
    'L:C17_HUD_RaBa': 1,
    'RADIO HEIGHT': 202,
  });
  assert(has('DH   200R') && !has('DH') && has('D'));
  draw({ 'RADIO HEIGHT': 198, 'E:SIMULATION TIME': 41 });
  assert(has('DH'));
  draw({ 'RADIO HEIGHT': 19, 'E:SIMULATION TIME': 52 });
  assert(!has('DH') && labels.some((l) => l.text === '19' && l.y === 116));
  draw({ 'L:C17_Alt_RaBARO_P': 0, 'L:C17_Alt_Ref_P': 0 });
  assert(has('MDA   200B') && !has('D'));
  draw({ 'L:C17_Alt_Ref_P': 1, 'INDICATED ALTITUDE': 199 });
  assert(has('MKR   200B') && has('TOO LOW'));
  draw({
    'AUTOPILOT NAV SELECTED': 2,
    'NAV HAS NAV:2': 1,
    'NAV HAS LOCALIZER:2': 1,
    'NAV HAS GLIDE SLOPE:2': 1,
    'NAV HAS DME:2': 1,
    'NAV DME:2': 14.2,
    'NAV CDI:2': 127,
    'NAV GSI:2': -127,
    'AUTOPILOT APPROACH HOLD': 1,
    'AUTOPILOT GLIDESLOPE ARM': 1,
    'NAV DME:1': 88.1,
  });
  assert(has('CAT I') && has('LOC ARM') && has('GS ARM') && !has('LOC') && has('D14.2') && has('LOC2'));
  assert(at(216, 276) && at(252, 92));
  draw({ 'AUTOPILOT APPROACH CAPTURED': 1, 'AUTOPILOT GLIDESLOPE ACTIVE': 1, 'L:RR17_CAT_II': 1 });
  assert(has('NO CAT II') && has('G/S') && has('LOC') && !has('LOC ARM'));
  for (let n = 1; n <= 4; n++) {
    vars['L:RR17_D3_LIVE_' + n] = stamp;
    vars['L:RR17_D3_SHOWN_' + n] = n % 2 ? 1 : 2;
  }
  for (const n of [1, 2]) {
    vars['AUTOPILOT FLIGHT DIRECTOR ACTIVE:' + n] = 1;
    vars['NAV ACTIVE FREQUENCY:' + n] = 110300000;
  }
  draw({ 'NAV HAS NAV:1': 1, 'NAV HAS LOCALIZER:1': 1, 'NAV HAS GLIDE SLOPE:1': 1 });
  assert(has('CAT II'));
  draw({ 'GPS DRIVES NAV1': 1, 'L:RR17_CAT_II': 0, 'L:RR17_D1_5_GP_STATE': 1 });
  assert(has('GP ARM') && !has('G/S') && !has('LOC') && !has('CAT I'));
  for (const [p, cp] of [[1,0],[0,1],[1,1],[0,0]]) {
    draw({'L:C17_HUD_DISABLE':p,'L:RR17_HUD_CP_STOW':cp});
    assert.equal(labels.length===0,!!(p && cp));
  }
  draw({ 'L:C17_HUD_CNTRL': 0 });
  assert.equal(labels.length, 0);
} finally {
  for (const [k, desc] of restore)
    if (desc) Object.defineProperty(globalThis, k, desc);
    else delete globalThis[k];
}
console.log('OFFLINE ONLY - HUD alignment, heading, minima, NAV2, CAT I/II, LOC, GS and GP');
