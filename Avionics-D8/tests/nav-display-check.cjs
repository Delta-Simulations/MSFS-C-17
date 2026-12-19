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
    for (const s of ['355', 'DA 37R', 'GS 200']) {
      assert.equal(frame.find(s)?.c, mapGreen, s);
    }
    // A fresh FMS leg with a mismatched native GPS must never label measured track as course.
    for (const s of ['GPS MSN', 'C ---', 'D 9.5', '0:02']) assert.equal(frame.find(s)?.c, mapWhite, s);
    assert(!frame.find('T 032'));
    assert.equal(frame.find('TCAS TA/RA').c, '#65e7ff');
    assert(frame.find('TCAS TA/RA').x > 700 && frame.find('TCAS TA/RA').y < 65);
    assert(!frame.find('OTHER') && !frame.find('D 922.0'));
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
for (const s of ['277', '24', 'W', '30', '40', '80', '120', '75', '0:12', 'D 78.2']) assert(photo.find(s),s);
assert.equal(photo.find('40').y,565);
assert.equal(photo.find('80').y,565);
assert(photo.find('120').y < 400);
const seconds = drawMap(2, {'L:RR17_D1_5_NEXTDIST':2.5});
assert.equal(seconds.find('0M45').c, '#ffd654');
assert(seconds.boxes.some(([x,y]) => x===699 && y===719));
assert(!drawMap(2,{'AMBIENT WIND VELOCITY':75, 'AMBIENT WIND DIRECTION':0, 'SIM ON GROUND':1}).find('75'));
assert(!drawMap(2,{'AMBIENT WIND VELOCITY':3, 'AMBIENT WIND DIRECTION':0, 'SIM ON GROUND':0}).texts.some(t=>t.y===632));
const stale = drawMap(2, { 'L:RR17_D1_5_BEATHI': 0 });
assert(!stale.texts.some(t=>t.y===734));
assert(stale.find('D ---') && !stale.find('OTHER'));
const matched = drawMap(2, {
  'GPS WP NEXT ID': 'FONIK', 'GPS WP DESIRED TRACK': 212, 'AUTOPILOT NAV1 LOCK': 1,
  'L:RR17_D1_5_NEXTDIST': 2, 'HSI CDI NEEDLE': 30
});
for (const s of ['C 212', 'D 2.0', 'GPS MSN', 'T']) assert.equal(matched.find(s)?.c, mapGreen, s);
assert.equal(matched.find('0M36')?.c, '#ffd654');
assert(!matched.find('D 922.0'));
assert(matched.moves.some(([x,y]) => x === 400 && y === 731));
const nativeGps = drawMap(2, { 'L:RR17_D1_5_BEATHI': 0, 'L:RR17_D1_5_GUIDE': 0 });
assert(nativeGps.find('OTHER') && nativeGps.find('D 922.0'));
const navRadio = drawMap(2, {
  'GPS DRIVES NAV1': 0,
  'AUTOPILOT NAV SELECTED': 2,
  'NAV HAS NAV:2': 1,
  'NAV HAS DME:2': 1,
  'NAV HAS LOCALIZER:2': 1,
  'NAV DME:2': 6.2,
  'NAV IDENT:2': 'IMCO',
});
assert(navRadio.find('LOC 2') && navRadio.find('IMCO') && navRadio.find('D 6.2'));
assert(!navRadio.find('GPS MSN') && !navRadio.find('D 9.5'));
const idle = drawMap(2, { 'VELOCITY WORLD X': 0, 'VELOCITY WORLD Z': 0, 'SIM ON GROUND': 1 });
for (const s of ['GS 0', 'DA ---', 'C ---', 'TFC STBY']) assert(idle.find(s), s);
assert(!idle.find('TCAS TA/RA'));
assert(idle.texts.some((t) => t.y === 734 && t.s === '---'));
const wait = drawMap(
  2,
  { 'L:RR17_D1_5_BEATHI': 0, 'GPS IS ACTIVE WAY POINT': 0, 'VELOCITY WORLD X': NaN },
  [],
  'WAIT'
);
for (const s of ['GS ---', 'DA ---', 'C ---', 'D ---', 'TFC WAIT']) assert(wait.find(s), s);
assert(!wait.find('GPS MSN') && !wait.find('TCAS TA/RA'));
assert(drawMap(2, { 'PLANE LATITUDE': 100 }).find('TFC POS'));
assert(drawMap(2, { 'L:RR17_D1_5_NEXTDIST': -1 }).find('D ---'));
assert(drawMap(2, { 'L:RR17_D1_5_GUIDE': 0 }).find('MSN'));
console.log(
  'OFFLINE ONLY - MAP scales, route labels, velocity, matched distances and actual TCAS frame state'
);


// TO 1C-17A-1, Figs. 1-196/198. Record both canvas geometry and colors.
const vor = {
  'GPS DRIVES NAV1': 0,
  'AUTOPILOT NAV SELECTED': 1,
  'AUTOPILOT NAV1 LOCK': 1,
  'NAV HAS NAV:1': 1,
  'NAV HAS DME:1': 1,
  'NAV DME:1': 999.9,
  'NAV OBS:1': 135,
  'NAV RADIAL:1': 355,
  'NAV TOFROM:1': 2,
  'NAV CDI:1': 35,
  'NAV IDENT:1': 'CHS',
  'GPS GROUND SPEED': 438,
  'GPS GROUND MAGNETIC TRACK': 46,
  'PLANE HEADING DEGREES MAGNETIC': 45,
  'PLANE HEADING DEGREES TRUE': 53,
  'AMBIENT WIND VELOCITY': 7,
  'AMBIENT WIND DIRECTION': 53,
  'SIM ON GROUND': 0,
};
const compass = drawMap(1, vor);
for (const s of ['N', '03', '06', 'E', '12', '15', 'S', '21', '24', 'W', '30', '33', 'DIST', 'CRS'])
  assert.equal(compass.find(s)?.c, mapWhite, s);
for (const s of ['045', '135', '999.9', 'C 135', 'D 999.9', 'DA 1R', 'GS 438', '7'])
  assert.equal(compass.find(s)?.c, mapGreen, s);
assert.equal(compass.find('FROM')?.c, '#26e9ff');
assert(compass.circles.some(([x,y,r]) => x === 400 && y === 362 && r === 272));
assert.equal(compass.circles.filter(([x,y,r]) => y === 0 && r === 6).length, 4);
assert(!compass.moves.some(([x,y]) => x === 400 && y === 731), 'no MAP edge CDI in COMPASS');
assert(compass.strokes.some(([c]) => c === '#26e9ff'), 'bearing pointer');
assert(compass.strokes.some(([c]) => c === '#ff51fa'), 'course arrow');
const unselected = drawMap(1, { ...vor, 'AUTOPILOT NAV1 LOCK': 0, [pilot]: 1,
  'L:RR17_P_HDG_REF': 1, 'NAV DME:1': 1000, 'NAV TOFROM:1': 1 });
assert(unselected.find('053') && unselected.find('143') && unselected.find('TO'));
assert.equal(unselected.find('C 143')?.c, mapWhite);
assert.equal(unselected.find('D 1000.0')?.c, mapWhite);
assert(unselected.find('---'), 'upper DME limited to 999.9');
const noSignal = drawMap(1, { ...vor, 'NAV HAS NAV:1': 0, 'NAV HAS DME:1': 0 });
assert(!noSignal.find('FROM') && !noSignal.find('CHS'));
assert(noSignal.find('D ---') && noSignal.find('C ---'));
assert(!noSignal.strokes.some(([c]) => c === '#26e9ff' || c === '#ff51fa'));
assert(noSignal.boxes.some(([, , w, h]) => w === 28 && h === 20), 'striped CDI failure flag');
const ils = drawMap(1, { ...vor, 'NAV HAS LOCALIZER:1': 1, 'NAV HAS GLIDE SLOPE:1': 1, 'NAV GSI:1': -40 });
assert(ils.moves.some(([x,y]) => x === 754 && y === 389));
assert(!ils.strokes.some(([c]) => c === '#26e9ff'), 'no VOR bearing from LOC radial');
const msn = drawMap(1, { 'GPS WP NEXT ID': 'FONIK', 'GPS WP DESIRED TRACK': 212, 'GPS GROUND SPEED': 200,
  'L:RR17_D1_5_NEXTDIST': 2, 'AUTOPILOT NAV1 LOCK': 1 });
assert(msn.find('C 212') && msn.find('0M36'));
assert(!msn.find('DIST') && !msn.find('CRS'), 'radio-specific boxes blank on mission');
for (const mode of [1,2,11]) {
  const a=Date.now();
  const live={ 'L:RR17_D1_5_ACC_HI':Math.floor(a/1e6),'L:RR17_D1_5_ACC_LO':a%1e6,
    'L:RR17_D1_5_ANP_NM':0.4,'L:RR17_D1_5_RNP_NM':0.3 };
  assert(drawMap(mode,live).find('UNABLE RNP'));
  assert(!drawMap(mode,{...live,'L:RR17_D1_5_ANP_NM':0.3}).find('UNABLE RNP'));
  assert(!drawMap(mode,{...live,'L:RR17_D1_5_ACC_HI':0}).find('UNABLE RNP'));
  assert(!drawMap(mode).find('UNABLE RNP'));
}
for (const secs of [59, 60, 120, 121, 72000]) {
  const frame = drawMap(2, { 'L:RR17_D1_5_NEXTDIST': 200 * secs / 3600 });
  const box = frame.boxes.some(([x,y]) => x === 699 && y === 719);
  assert.equal(box, secs < 60);
  const ete = frame.texts.find((t) => t.y === 734 && t.x === 760);
  if (secs < 72000) assert.equal(ete?.c, secs <= 120 ? '#ffd654' : mapWhite);
  else assert(!ete, 'suppress out of range ETE');
}
console.log('OFFLINE ONLY - compass, bearing, selected course, TO/FROM, edge deviations, DME and ETE limits');
