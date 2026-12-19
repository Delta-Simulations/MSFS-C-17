const assert = require('node:assert/strict');
const path = require('node:path');
const vm = require('node:vm');
const fs = require('node:fs');
const { trafficWriter, trafficReader, emptyTraffic } = require('./load-ts.cjs')('shared/TrafficLink');
const values = new Map();
const send = async (k, u, v) => {
  values.set(k, v);
};
const write = trafficWriter(send);
const read = (k, u) => values.get(k) ?? (u === 'string' ? '' : 0);
const data = emptyTraffic('LIVE');
for (let i = 0; i < 4; i++) {
  data.targets.push({
    lat: 26.05 + i * 0.012,
    lon: -80 + 0.012 * i,
    level: i,
    altitude: [-1100, 2400, -300, 100][i],
    verticalSpeed: [650, -760, 0, 0][i],
  });
}
data.primary = 'Descend';
function draw(page, device, visible, video = 'WX', groundTerrain = false) {
  const file = path.join(
    __dirname,
    '../overlay/html_ui/Pages/VCockpit/Instruments/C17/RR17_D1/MFD' + device + '.js'
  );
  let Ctor;
  const ctx = {
    BaseInstrument: class {},
    registerInstrument: (id, c) => {
      Ctor = c;
    },
    SimVar: { GetSimVarValue: read, SetSimVarValue: send },
  };
  ctx.window = ctx;
  const code = fs.readFileSync(file, 'utf8');
  assert(!code.includes('GET_AIR_TRAFFIC'), 'MFD must not poll the simulator for separate traffic');
  vm.runInNewContext(code, ctx, { filename: file });
  const gauge = new Ctor(),
    calls = [];
  const g = new Proxy({}, { get: (o, k) => o[k] ?? ((...args) => calls.push([k, ...args])) });
  const face = { style: {}, getContext: () => g };
  const side = device <= 2 ? 'P' : 'CP';
  values.set('L:RR17_D2_MFD' + device, page + 1);
  values.set('L:RR17_' + side + '_VIDEO', video === 'WX' ? 2 : 0);
  values.set('L:RR17_' + side + '_RANGE', 2);
  values.set('L:RR17_' + side + '_RADAR_RANGE', 2);
  values.set('L:C17_PFD' + device + '_BRT', 1);
  values.set('L:C17_Cpit_Pacs', 1);
  values.set('CIRCUIT GENERAL PANEL ON', 1);
  values.set('PLANE LATITUDE', 26);
  values.set('PLANE LONGITUDE', -80);
  Object.assign(gauge, {
    rrFaces: [face, null],
    canvas: face,
    g,
    mode: -1,
    mem: {},
    route: { points: [] },
    near: () => [],
    layers: { visible, video, groundTerrain, status: visible ? 'IMAGE' : 'WAIT', update() {} },
  });
  gauge.rrDraw(true);
  assert(!gauge.error, gauge.error);
  const text = calls.filter((x) => x[0] === 'fillText').map((x) => String(x[1]));
  return { text, calls };
}
async function test() {
  const readers = Array.from({ length: 4 }, () => trafficReader());
  const t = Date.now();
  await write(data, t);
  for (const get of readers) assert.deepEqual(get(read, t), data);
  assert.equal(readers[0](read, t + 3500).status, 'WAIT');
  const interrupted = write({ ...data, primary: 'Climb' }, t + 1);
  assert.equal(readers[0](read, t).primary, 'Descend', 'uncommitted frame leaked');
  await interrupted;
  for (const get of readers) assert.equal(get(read, t + 1).primary, 'Climb');
  for (let i = 1; i <= 4; i++) {
    // The farthest test target is over five miles away. Use the 16 kft interval.
    const key='L:RR17_'+(i<=2?'P':'CP')+'_';
    values.set(key+'RING',4);
    values.set(key+'TFC_POS',1);
    for (const page of [8, 2, 11]) {
      await write(data, Date.now());
      const { text, calls } = draw(page, i, true);
      if (page === 2) {
        const north = 0.05 * 60.04;
        assert(calls.some(c => c[0]==='translate' && Math.abs(c[1]-400)<.1 &&
          Math.abs(c[2]-(445-north*356/20))<.1), 'WX traffic projected on the new range ring');
      }
      assert(
        text.includes('RA  DESCEND') && ['-11', '+24', '-03', '+01'].every((s) => text.includes(s)),
        text.join('|')
      );
      assert(
        calls.some((c) => c[0] === 'rect' && c[1] === -10 && c[3] === 20),
        'RA square'
      );
      assert(
        calls.some((c) => c[0] === 'arc' && c[3] === 10),
        'TA circle'
      );
      assert(calls.filter((c) => c[0] === 'moveTo' && c[1] === 0 && c[2] === -11).length >= 2, 'diamonds');
      for (const end of [-10, 10])
        assert(
          calls.some((c) => c[0] === 'lineTo' && c[1] === 18 && c[2] === end),
          'vertical trend'
        );
      values.set('SIM ON GROUND', 1);
      const ground = draw(page, i, true);
      assert(!ground.text.includes('RA  DESCEND') && !ground.text.includes('-11'));
      values.set('SIM ON GROUND', 0);
    }
    await write(emptyTraffic('LIVE'), Date.now());
    for (const visible of [true, false])
      for (const page of [10, 2]) {
        const { text, calls } = draw(page, i, visible);
        assert(
          text.some((s) => s.includes('WX AUTO')),
          text.join('|')
        );
        if (page === 2) {
          assert(calls.some(c => c[0]==='arc' && c[1]===400 && c[2]===445 && c[3]===178 && c[5]-c[4]===2*Math.PI));
          assert(calls.some(c => c[0]==='arc' && c[2]===445 && c[3]===356 && Math.abs(c[5]-c[4]-2*Math.PI/3)<1e-6));
          if (visible) assert(text.includes('WX AUTO   120 DEG'));
        } else for (let ring = 1; ring <= 4; ring++)
          assert(calls.some(c => c[0]==='arc' && c[3]===ring*700/4), 'WXR range ring ' + ring);
      }
    for (const video of ['TERR', 'WX']) {
      for (const visible of [true, false]) {
        const center = draw(11, i, visible, video);
        assert(center.text.includes('20 NM') && center.text.includes('TCAS TA/RA'));
        assert(
          center.text.some((s) => s.includes(video === 'WX' ? 'WX AUTO' : visible ? 'TAWS' : 'TERR WAIT'))
        );
        for (let ring = 1; ring <= 5; ring++)
          assert(
            center.calls.some(
              (c) => c[0] === 'arc' && c[1] === 400 && c[2] === 380 && c[3] === (292 * ring) / 5
            )
          );
        if (visible)
          assert(
            center.calls.some(
              (c) =>
                c[0] === 'arc' &&
                c[1] === 400 &&
                c[2] === 380 &&
                c[3] === 292 &&
                Math.abs(c[5] - c[4] - (video === 'WX' ? 2 * Math.PI / 3 : 2 * Math.PI)) < 1e-6
            )
          );
      }
    }
    const chart = draw(7, i, true, 'TERR');
    assert(chart.text.includes('TERR MSL'), chart.text.join('|'));
    assert(
      chart.calls.some(
        (c) => c[0] === 'clearRect' && c[1] === 0 && c[2] === 0 && c[3] === 800 && c[4] === 760
      )
    );
    const terrain = draw(10, i, true, 'TERR');
    assert(terrain.text.includes('TAWS') && terrain.text.includes('TERR REL'));
    assert(terrain.calls.some((c) => c[0] === 'arc' && c[1] === 400 && c[2] === 610 && c[3] === 515));
    assert(!terrain.text.some((t) => t.includes('WX AUTO')));
    assert(draw(10, i, false, 'TERR').text.includes('TERR WAIT'));
    assert(draw(2, i, true, 'TERR').text.includes('TAWS'));
    for (const page of [2, 10, 11]) {
      assert(draw(page, i, true, 'TERR', true).text.includes('TAWS RWY'));
      assert(!draw(page, i, true, 'WX').text.includes('TAWS RWY'));
    }
    for (const [pos,y] of [[0,664],[1,375],[2,90]]) {
      values.set(key+'TFC_POS',pos);
      const scope=draw(8,i,false);
      assert(scope.calls.some(c=>c[0]==='translate' && c[1]===400 && c[2]===y));
      assert(scope.text.includes('16 KFT/DIV'));
    }
    values.set(key+'MCP_TEST',1);
    const grid=draw(2,i,true);
    assert.deepEqual(grid.calls.filter(c=>c[0]==='arc').map(c=>c[3]),[60,180,300]);
    values.set(key+'MCP_TEST',0);
    values.set('L:RR17_WX_TEST',1);
    const bands=draw(10,i,false);
    assert(bands.text.includes('RDR TEST')&&!bands.text.includes('WX AUTO'));
    assert(bands.calls.some(c=>c[0]==='arc' && c[3]===525 && Math.abs(c[5]-c[4]-Math.PI/3)<1e-6),
      'WX TEST has the 60 degree middle sector');
    values.set('L:RR17_WX_TEST',0);
    values.set('L:RR17_WX_PANEL',1);
    assert(draw(10,i,false).text.includes('RDR OFF'));
    assert(draw(2,i,false).text.includes('RDR FAIL'));
    assert(!draw(2,i,false,'TERR').text.includes('RDR FAIL'));
    values.set('L:RR17_WX_PANEL',0);
    const ske = draw(9, i, false);
    assert(ske.text.includes('NO SKE DATA'));
  }
  console.log(
    'OFFLINE ONLY - four compiled MFDs, atomic traffic frames, forward and centered MAP and TFC alerts, arrows, ground suppression, clear WXR / MAP ranges, full CHART, TAWS, SKE'
  );
}
test().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
