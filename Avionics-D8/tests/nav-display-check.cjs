'use strict';
const assert = require('node:assert/strict');
const load = require('./load-ts.cjs');
const { rrNavDisplay } = load('shared/NavDisplay');
const { rrNav } = load('mfd/Navigation');
const { rrPfd } = load('mfd/Primary');
const pilot = 'L:RR17_P_NAV_DISPLAY',
  copilot = 'L:RR17_CP_NAV_DISPLAY';
const data = {
  [pilot]: 1,
  [copilot]: 2,
  'AUTOPILOT NAV SELECTED': 1,
  'AUTOPILOT NAV1 LOCK': 1,
  'GPS DRIVES NAV1': 0,
  'NAV HAS NAV:1': 1,
  'NAV HAS DME:1': 1,
  'NAV OBS:1': 279,
  'NAV IDENT:1': 'PBI',
  'NAV DME:1': 32.1,
  'NAV CDI:1': -45,
  'NAV HAS NAV:2': 1,
  'NAV HAS DME:2': 1,
  'NAV OBS:2': 93,
  'NAV IDENT:2': 'IABC',
  'NAV DME:2': 4.2,
  'NAV CDI:2': 78,
  'NAV HAS LOCALIZER:2': 1,
  'NAV HAS GLIDE SLOPE:2': 1,
  'NAV GSI:2': -68,
  'HSI CDI NEEDLE': 100,
  'HSI GSI NEEDLE': 36,
  'HSI GSI NEEDLE VALID': 1,
  'GPS IS ACTIVE WAY POINT': 1,
  'GPS WP NEXT ID': 'RELTY',
  'GPS WP DISTANCE': 2.3,
  'GPS WP DESIRED TRACK': 288,
  'GPS CDI SCALING': 1852,
  'GPS WP CROSS TRK': 463,
  'PLANE HEADING DEGREES MAGNETIC': 91,
  'PLANE HEADING DEGREES TRUE': 92,
  'PLANE HEADING DEGREES GYRO': 91,
  'PLANE LATITUDE': 26,
  'PLANE LONGITUDE': -80,
};
const read = (k, u) => data[k] ?? (u === 'string' ? '' : null);
const p = rrNavDisplay(read, 'P'),
  c = rrNavDisplay(read, 'CP');
assert.deepEqual(
  [p.name, p.course, p.cdi, p.distance, p.ident, p.gsi, p.selected],
  ['VOR 1', 279, -45, 32.1, 'PBI', null, true]
);
assert.deepEqual(
  [c.name, c.course, c.cdi, c.distance, c.ident, c.gsi, c.selected],
  ['LOC 2', 93, 78, 4.2, 'IABC', -68, false]
);
// Exercise both production renderers with a capture surface. No global simulator objects.
function labels(mode, side) {
  const out = [];
  const ctx = new Proxy(
    { fillText: (s, x, y) => out.push([String(s), x, y]) },
    { get: (o, k) => o[k] ?? (() => {}) }
  );
  if (mode === 0) rrPfd(ctx, read, 1, side);
  else rrNav(ctx, mode, read, side, { points: [] }, [], false);
  return out;
}
const words = (mode, side) => labels(mode, side).map((r) => r[0]);
const map = labels(2, 'CP');
for (const mode of [0, 1]) {
  assert(words(mode, 'CP').includes('IABC'));
  assert(words(mode, 'P').includes('PBI'));
  assert(words(mode, 'CP').includes(mode ? '4.2' : 'D4.2'));
}
assert(words(0, 'CP').includes('V1'), 'FMA continues to identify the AP receiver');
for (const [pos, tag] of [
  [-3, 'TAC'],
  [-2, 'ETAC'],
  [-1, 'SKE'],
]) {
  data[copilot] = pos;
  for (const mode of [0, 1]) {
    const page = words(mode, 'CP');
    assert(page.includes(tag) && page.includes('NOT BUILT'));
    assert(!page.includes('PBI') && !page.includes('IABC'));
  }
  assert.deepEqual(labels(2, 'CP'), map, 'MAP unaffected by NAV DISPLAY');
  assert.equal(rrNavDisplay(read, 'P').ident, 'PBI');
}
data[copilot] = 0;
assert.equal(rrNavDisplay(read, 'CP').ident, 'PBI', 'unmoved selector follows coupled receiver');
data[copilot + '_SET'] = 1;
const gps = rrNavDisplay(read, 'CP');
assert.deepEqual(
  [gps.name, gps.ident, gps.distance, gps.course, gps.cdi, gps.gsi],
  ['MSN GPS', 'RELTY', 2.3, 288, 31.75, null]
);
delete data['GPS CDI SCALING'];
assert.equal(rrNavDisplay(read, 'CP').cdi, null, 'no radio HSI deviation on GPS display');
data['L:RR17_D1_5_NEXTDIST'] = 8.4;
const mission = rrNavDisplay(read, 'CP', 'FENED');
assert.deepEqual([mission.ident, mission.distance, mission.cdi, mission.course], ['FENED', 8.4, null, null]);
data['GPS DRIVES NAV1'] = 1;
assert.equal(rrNavDisplay(read, 'CP').cdi, 100);
data[copilot] = 2;
delete data['NAV GSI:2'];
assert.equal(rrNavDisplay(read, 'CP').gsi, null, 'unselected receiver cannot use coupled HSI');
data['NAV HAS DME:2'] = 0;
data['NAV HAS NAV:2'] = 0;
const bad = rrNavDisplay(read, 'CP');
assert.deepEqual([bad.ident, bad.cdi, bad.gsi, bad.distance, bad.course], ['', null, null, null, null]);
console.log('OFFLINE ONLY - independent NAV DISPLAY sources, coupled FMA, missing signals and untouched MAP');

// Use the production MAP and traffic renderers with a command recorder. No
// SimVar globals or replacement SDK objects are required.
const { drawTraffic } = load('mfd/Traffic');
const stamp = Date.now();
const activeCode = [...'FONIK'].reduce((n, c) => n * 37 + parseInt(c, 36) + 1, 0);
const mapSignals = {
  'PLANE LATITUDE': 0,
  'PLANE LONGITUDE': 0,
  'PLANE HEADING DEGREES TRUE': 0,
  'PLANE HEADING DEGREES MAGNETIC': 355,
  'VELOCITY WORLD X': 120,
  'VELOCITY WORLD Z': 160,
  'GPS DRIVES NAV1': 1,
  'GPS IS ACTIVE WAY POINT': 1,
  'GPS WP NEXT ID': 'OTHER',
  'GPS WP DISTANCE': 922,
  'L:RR17_D1_5_BEATHI': Math.floor(stamp / 1e6),
  'L:RR17_D1_5_BEAT': stamp % 1e6,
  'L:RR17_D1_5_STATE': 2,
  'L:RR17_D1_5_TRACK': 1,
  'L:RR17_D1_5_NEXT': activeCode,
  'L:RR17_D1_5_GUIDE': 1,
  'L:RR17_D1_5_NEXTDIST': 9.46,
};
function drawMap(mode, changes = {}, points = [], status = 'LIVE', side = 'P', near = []) {
  const signals = {
    ...mapSignals,
    ['L:RR17_' + side + '_RANGE']: 2,
    ['L:RR17_' + side + '_FPL']: 1,
    ...changes,
  };
  const read = (k) => signals[k] ?? null;
  const texts = [],
    circles = [],
    moves = [],
    strokes = [],
    boxes = [];
  let path = [],
    depth = 0;
  const g = new Proxy(
    {
      save() {
        depth++;
      },
      restore() {
        depth--;
      },
      beginPath() {
        path = [];
      },
      moveTo(x, y) {
        path.push(['M', x, y]);
      },
      lineTo(x, y) {
        path.push(['L', x, y]);
      },
      stroke() {
        strokes.push([this.strokeStyle, path]);
      },
      translate(x, y) {
        moves.push([x, y]);
      },
      arc(x, y, r) {
        circles.push([x, y, r, this.strokeStyle]);
      },
      strokeRect(x, y, w, h) {
        boxes.push([x, y, w, h]);
      },
      measureText(s) {
        return { width: s.length * 15 };
      },
      fillText(s, x, y) {
        texts.push({ s: String(s), x, y, c: this.fillStyle, align: this.textAlign });
      },
    },
    { get: (o, k) => o[k] ?? (() => {}) }
  );
  rrNav(g, mode, read, side, { source: 5, state: 2, points }, near, true);
  drawTraffic(g, mode, read, side, { status, targets: [], primary: '', secondary: '' });
  assert.equal(depth, 0);
  return { texts, circles, moves, strokes, boxes, find: (s) => texts.find((t) => t.s === s) };
}
const mapWhite = '#f3f6ff',
  mapGreen = '#51ff76';
const nmLatitude = (nm) => ((nm / 3440.065) * 180) / Math.PI;
const fix = (id, nm, type = 2) => ({ id, lat: nmLatitude(nm), lon: 0, type, gap: false, hidden: false });
for (const side of ['P', 'CP']) {
  const key = 'L:RR17_' + side + '_RANGE';
  for (const [index, nm] of [5, 10, 20, 40, 80, 160, 320].entries()) {
    const frame = drawMap(
      2,
      { [key]: index },
      [fix('FIRST', nm / 2, 1), fix('FONIK', nm * 0.6, 3)],
      'LIVE',
      side
    );
    assert(
      frame.moves.some(([x, y]) => x === 400 && Math.abs(y - 327) < 1e-6),
      'half range projects onto ring 2'
    );
    assert(frame.boxes.some(([x, y, w]) => x + w / 2 === 400 && y === 19));
    assert.equal(frame.find('M').c, mapWhite);
    for (const s of ['355', 'DA 37R', 'GS 200', 'GPS MSN', 'T 032', 'D 9.5 NM', 'T 0:02']) {
      assert.equal(frame.find(s)?.c, mapGreen, s);
    }
    assert.equal(frame.find('TCAS TA/RA').c, '#65e7ff');
    assert(frame.find('TCAS TA/RA').x > 700 && frame.find('TCAS TA/RA').y < 65);
    assert(!frame.find('OTHER') && !frame.find('D 922.0 NM'));
    for (let i = 1; i <= 4; i++) {
      const radius = i * 119;
      assert(frame.circles.some(([x, y, r, c]) => x === 400 && y === 565 && r === radius && c === mapWhite));
      if (i === 4) continue;
      const label = frame.find(String((nm * i) / 4));
      assert.equal(label.c, mapWhite);
      assert(Math.abs(Math.hypot(label.x - 400, label.y - 565) - radius) < 1e-6);
    }
    assert(frame.strokes.some(([color, path]) => color === '#ff51fa' && path.some((p) => p[0] === 'L')));
  }
}
for (const mode of [2, 7, 11]) {
  const points = Array.from({ length: 12 }, (_, i) => fix('WP' + String(i).padStart(4, '0'), 6 + i / 500));
  points.push(fix('FONIK', 6), { ...fix('HIDDEN', 4), hidden: true });
  const scene = drawMap(mode, {}, points, 'LIVE', 'P', [{ ...fix('STN', 6), kind: 'Airport' }]);
  const placed = scene.texts.filter((t) => t.y < 640 && /^WP|^FONIK$/.test(t.s) && t.c === mapWhite);
  assert(
    placed.some((t) => t.s === 'FONIK'),
    'keep active fix in a crowded cluster'
  );
  assert(placed.length > 1 && placed.length < points.length - 1);
  assert(!scene.find('HIDDEN') && !scene.find('STN'));
  for (const [i, a] of placed.entries()) {
    assert.equal(a.align, 'center');
    for (const b of placed.slice(i + 1))
      assert(
        Math.abs(a.x - b.x) >= (a.s.length + b.s.length) * 7.5 || Math.abs(a.y - b.y) >= 22,
        a.s + ' / ' + b.s
      );
  }
}
const edge = drawMap(2, {}, [fix('LIMIT', 20), fix('TOOFAR', 20.1)]);
assert(edge.find('LIMIT') && !edge.find('TOOFAR'));
const photo = drawMap(2, {
  'PLANE HEADING DEGREES MAGNETIC': 277, 'L:RR17_P_RANGE': 5,
  'VELOCITY WORLD Z': 391, 'VELOCITY WORLD X': 0,
  'L:RR17_D1_5_NEXTDIST': 78.2, 'AMBIENT WIND VELOCITY':75, 'AMBIENT WIND DIRECTION':0,
  'SIM ON GROUND':0,
});
for (const s of ['277', '24', 'W', '30', '40', '80', '120', '75', 'T 0:12', 'D 78.2 NM']) assert(photo.find(s),s);
assert.equal(photo.find('40').y,565);
assert.equal(photo.find('80').y,565);
assert(photo.find('120').y < 400);
const seconds = drawMap(2, {'L:RR17_D1_5_NEXTDIST':2.5});
assert.equal(seconds.find('T 0M45').c, '#ffd654');
assert(seconds.boxes.some(([x,y]) => x===702 && y===720));
assert(!drawMap(2,{'AMBIENT WIND VELOCITY':75, 'AMBIENT WIND DIRECTION':0, 'SIM ON GROUND':1}).find('75'));
assert(!drawMap(2,{'AMBIENT WIND VELOCITY':3, 'AMBIENT WIND DIRECTION':0, 'SIM ON GROUND':0}).texts.some(t=>t.y===632));
const stale = drawMap(2, { 'L:RR17_D1_5_BEATHI': 0 });
assert(!stale.texts.some(t=>t.y===734));
assert(stale.find('D ---') && !stale.find('OTHER'));
const nativeGps = drawMap(2, { 'L:RR17_D1_5_BEATHI': 0, 'L:RR17_D1_5_GUIDE': 0 });
assert(nativeGps.find('OTHER') && nativeGps.find('D 922.0 NM'));
const navRadio = drawMap(2, {
  'GPS DRIVES NAV1': 0,
  'AUTOPILOT NAV SELECTED': 2,
  'NAV HAS NAV:2': 1,
  'NAV HAS DME:2': 1,
  'NAV HAS LOCALIZER:2': 1,
  'NAV DME:2': 6.2,
  'NAV IDENT:2': 'IMCO',
});
assert(navRadio.find('LOC 2') && navRadio.find('IMCO') && navRadio.find('D 6.2 NM'));
assert(!navRadio.find('GPS MSN') && !navRadio.find('D 9.5 NM'));
const idle = drawMap(2, { 'VELOCITY WORLD X': 0, 'VELOCITY WORLD Z': 0, 'SIM ON GROUND': 1 });
for (const s of ['GS 0', 'DA ---', 'T ---', 'TFC STBY']) assert(idle.find(s), s);
assert(!idle.find('TCAS TA/RA'));
const wait = drawMap(
  2,
  { 'L:RR17_D1_5_BEATHI': 0, 'GPS IS ACTIVE WAY POINT': 0, 'VELOCITY WORLD X': NaN },
  [],
  'WAIT'
);
for (const s of ['GS ---', 'DA ---', 'T ---', 'D ---', 'TFC WAIT']) assert(wait.find(s), s);
assert(!wait.find('GPS MSN') && !wait.find('TCAS TA/RA'));
assert(drawMap(2, { 'PLANE LATITUDE': 100 }).find('TFC POS'));
assert(drawMap(2, { 'L:RR17_D1_5_NEXTDIST': -1 }).find('D ---'));
assert(drawMap(2, { 'L:RR17_D1_5_GUIDE': 0 }).find('MSN'));
console.log(
  'OFFLINE ONLY - MAP scales, route labels, velocity, matched distances and actual TCAS frame state'
);
