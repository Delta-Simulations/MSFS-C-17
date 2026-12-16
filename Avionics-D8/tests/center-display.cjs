// OFFLINE ONLY. Use the production navigation and TCAS drawing functions.
const assert = require('node:assert/strict');
const load = require('./load-ts.cjs');
const { rrNav } = load('mfd/Navigation');
const { drawTraffic } = load('mfd/Traffic');
const time = Date.now();
const signals = {
  'PLANE LATITUDE': 27.8,
  'PLANE LONGITUDE': -82.62,
  'PLANE HEADING DEGREES TRUE': 172.465,
  'PLANE HEADING DEGREES MAGNETIC': 178.44,
  'VELOCITY WORLD X': 0,
  'VELOCITY WORLD Z': 0,
  'E:ZULU TIME': 279,
  'E:SIMULATION TIME': 60,
  'RADIO HEIGHT': 6.818,
  'SIM ON GROUND': 1,
  'NAV ACTIVE FREQUENCY:1': 116.9,
  'L:RR17_D1_5_BEATHI': Math.floor(time / 1e6),
  'L:RR17_D1_5_BEAT': time % 1e6,
  'L:RR17_D1_5_STATE': 2,
  'L:RR17_D1_5_TRACK': 1,
  'L:RR17_D1_5_NEXT': 31286481,
  'L:RR17_D1_5_NEXTDIST': 17.467,
  'L:RR17_D1_5_XTK': 0.07,
};
for (const side of ['P', 'CP']) {
  const canvas = {};
  for (const moving of [false, true]) {
    const text = [],
      arcs = [],
      moves = [],
      paths = [];
    let shape = [],
      depth = 0;
    const g = new Proxy(
      {
        canvas,
        save() {
          depth++;
        },
        restore() {
          depth--;
        },
        beginPath() {
          shape = [];
        },
        moveTo(x, y) {
          shape.push([x, y]);
        },
        lineTo(x, y) {
          shape.push([x, y]);
        },
        stroke() {
          if (this.strokeStyle === '#26e9ff' && shape.length > 20) paths.push(shape);
        },
        translate(x, y) {
          moves.push([x, y]);
        },
        arc(x, y, r, a, b) {
          arcs.push([x, y, r, a, b]);
        },
        fillText(label, x, y) {
          assert(x >= -50 && x < 800 && y >= -50 && y < 760, label);
          text.push(String(label));
        },
      },
      { get: (o, k) => o[k] ?? (() => {}) }
    );
    const values = {
      ...signals,
      ['L:RR17_' + side + '_RANGE']: moving ? 1 : 4,
      ['L:RR17_' + side + '_FPL']: 1,
    };
    if (moving) Object.assign(values, { 'VELOCITY WORLD Z': -180, 'SIM ON GROUND': 0 });
    const read = (k) => values[k] ?? 0;
    rrNav(
      g,
      11,
      read,
      side,
      moving ? { source: 5, state: 2, points: [] } : { points: [] },
      [{ kind: 'Airport', id: 'KPIE', lat: 27.8, lon: -82.67 }],
      true
    );
    drawTraffic(g, 11, read, side, {
      status: moving ? 'LIVE' : 'GROUND',
      targets: [{ level: 0, lat: 27.8, lon: -82.62, altitude: 0, verticalSpeed: 0 }],
    });
    assert.equal(depth, 0);
    for (let j = 1; j <= 5; j++)
      assert(
        arcs.some(
          ([x, y, r, a, b]) =>
            x === 400 && y === 380 && Math.abs(r - (j * 292) / 5) < 1e-6 && a === 0 && b === 2 * Math.PI
        )
      );
    for (const id of ['178', 'N', 'E', 'S', 'W', '00:04:39Z', '116.90', 'AGL', '7'])
      assert(text.includes(id), id);
    if (!moving) {
      for (const id of ['GS', '0', '16', '32', '48', '64', '80 NM', 'TFC STBY', 'NO FPL'])
        assert(text.includes(id), id);
      assert.equal(paths.length, 0);
      assert(!text.includes('TTG'));
    } else {
      for (const id of ['KPIE', 'FONIK', '17.5 NM', 'ETA', 'TTG', '00:05:49', '+0.07 NM', 'TCAS TA/RA', '+00'])
        assert(text.includes(id), id);
      assert.deepEqual(paths[0][0], [400, 380]);
      assert(moves.some(([x, y]) => Math.abs(x - 400) < 1e-6 && Math.abs(y - 380) < 1e-6));
    }
  }
}
console.log('OFFLINE ONLY - centered map, compass, range, flight data, projection, motion and TCAS checked');
