// OFFLINE ONLY. Real staged SDK and production layer code, simulated host and image.
const assert = require('node:assert/strict');
const fs = require('node:fs'),
  path = require('node:path'),
  vm = require('node:vm');
const ts = require('typescript');
const sdk = fs.readFileSync(
  path.resolve(__dirname, '../overlay/html_ui/Pages/VCockpit/Instruments/C17/RR_CENTER_01/C2SDK.js'),
  'utf8'
);
const file = path.resolve(__dirname, '../../src/instruments/src/RR17/mfd/Layers.ts');
const js = ts.transpileModule(fs.readFileSync(file, 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2017 },
}).outputText;
function test(legacy, native, wx, parkedRadar = false) {
  const intervals = new Set(), binds = [];
  let nextTimer = 0, video = 0, gain = 0;
  const calls = [],
    image = {
      naturalWidth: 1024,
      naturalHeight: 1024,
      getAttribute(k) {
        return this[k];
      },
    };
  const host = {
    console,
    Date,
    setTimeout,
    clearTimeout,
    setInterval() {
      intervals.add(++nextTimer);
      return nextTimer;
    },
    clearInterval(id) { intervals.delete(id); },
    requestAnimationFrame: () => 0,
    BaseInstrument: class {},
    RegisterViewListener() {},
    SimVar: { GetRegisteredId: (name) => name },
    RunwayDesignator: { RUNWAY_DESIGNATOR_NONE: 0 },
    Avionics: { Utils: { DEG2RAD: Math.PI / 180, RAD2DEG: 180 / Math.PI } },
    LatLong: class {
      constructor(lat, lon) {
        this.lat = lat;
        this.long = lon;
      }
    },
    EBingMode: { PLANE: 0, HORIZON: 1 },
    EBingReference: { SEA: 0, PLANE: 1 },
    EWeatherRadar: { OFF: 0, HORIZONTAL: wx },
    Coherent: {
      call(...args) {
        calls.push(args.map((v) => Array.isArray(v) ? Array.from(v) : v));
      },
    },
    rr17Sim2020: legacy,
    document: {
      createElement(kind) {
        if (kind === 'img')
          return Object.assign(image, {
            setAttribute(k, v) {
              this[k] = v;
            },
            style: {},
          });
        assert.equal(kind, 'div', 'already-loaded legacy enums do not require a script reload');
        return { style: {}, querySelector: () => image, remove() {} };
      },
    },
    exports: {},
    require: (id) => require('./load-ts.cjs')(id === './Cockpit' ? 'mfd/Cockpit' : id === './Controls' ? 'mfd/Controls' : 'shared/LoadScript'),
  };
  if (!legacy) {
    host.EBingMode.PLANE = 'Plane';
    host.EBingReference = { SEA: 'Sea', PLANE: 'Plane' };
    host.EWeatherRadar = { OFF: 'Off', HORIZONTAL: wx };
  }
  if (native) host.BingMapsFlags = native;
  host.window = host;
  const ctx = vm.createContext(host);
  vm.runInContext(sdk, ctx);
  const S = host.rr17sdk;
  assert(S);
  let component;
  // Replace only DOM mounting and host callbacks. Exercise SDK wake, binding,
  // color/position calls, weather mode, image forwarding and disposal.
  S.FSComponent.render = (node) => {
    component = node.instance;
    component.imgRef.instance = image;
    component.mapListener = {
      trigger(name, id, flags) {
        if (name === 'JS_BIND_BINGMAP' && id === component.props.id) binds.push(flags);
      },
      off() {},
    };
  };
  vm.runInContext(js, ctx);
  const device = parkedRadar ? 3 : 2;
  const side = parkedRadar ? 'CP' : 'P';
  const layer = host.exports.rrLayers({ parentNode: { insertBefore() {} } }, device);
  const tick = (mode, ppiTerrain = false) =>
    layer.update(
      mode,
      (k) => ({
        'PLANE LATITUDE': 25,
        'PLANE LONGITUDE': -80,
        'SIM ON GROUND': Number(parkedRadar),
        'L:RR17_CP_RADAR_RANGE': 2,
        'L:RR17_CP_PPI_TERR': Number(ppiTerrain),
        'L:RR17_P_VIDEO': video,
        'L:RR17_P_PPI_TERR': Number(ppiTerrain),
        'L:RR17_P_WX_GAIN': gain,
      }[k] ?? 0),
      side,
      Date.now()
    );
  if (parkedRadar) {
    // Parked in the dedicated 20 NM copilot PPI. Simulate an initially empty
    // map. A live texture can be delivered just once and then reused in place.
    tick(10);
    component.onMapBound({ friendlyName: component.props.id }, 5);
    tick(10);
    assert.equal(layer.visible, false);
    const before = calls.length;
    component.onMapUpdate(5, 'JS_BINGMAP_RR17_NATIVE_3_1_5');
    tick(10);
    assert.equal(layer.visible, true);
    assert.equal(component.radius, 20 * 1852);
    assert.equal(layer.wxMode, wx);
    assert.equal(layer.groundTerrain, false);
    const frames = calls.slice(before);
    assert.deepEqual(frames.find(c => c[0] === 'SHOW_MAP_WEATHER'), ['SHOW_MAP_WEATHER', 5, wx, Math.PI / 2]);
    const [,, palette, cutoffs] = frames.find(c => c[0] === 'SET_MAP_WEATHER_RADAR_COLORS');
    assert.equal(palette[0], 0);
    assert.equal(cutoffs[0], 0.1);
    for (let i = 0; i < 10; i++) tick(10);
    assert.equal(calls.slice(before).filter(c => c[0] === 'SHOW_MAP_WEATHER').length, 1);
    tick(10, true);
    const [, , colors] = calls.filter(c => c[0] === 'SET_MAP_HEIGHT_COLORS').at(-1);
    const [, , min, max] = calls.filter(c => c[0] === 'SET_MAP_ALTITUDE_RANGE').at(-1);
    assert.equal(layer.groundTerrain, true);
    for (let h = -3000; h <= 3000; h++) {
      const bin = Math.max(1, Math.min(colors.length-1, Math.floor((-h-min)*colors.length/(max-min))));
      const hex = h < 300 ? '#010509' : h < 500 ? '#076043' : h < 700 ? '#41d655'
        : h <= 1000 ? '#fff03b' : h <= 2000 ? '#ff841c' : '#ed2929';
      assert.equal(colors[bin], S.BingComponent.hexaToRGBColor(hex), 'ground above aircraft ' + h);
    }
    tick(10);
    assert.equal(layer.wxMode, wx);
    assert.equal(layer.groundTerrain, false);
    layer.destroy();
    assert.equal(intervals.size, 0);
    return;
  }
  tick(2);
  if (native) assert.equal(host.BingMapsFlags, native);
  if (native && !native.FL_BINGMAP_3D) {
    assert.equal(layer.status, 'ERROR');
    assert.equal(layer.visible, false);
    assert(!component);
    return;
  }
  assert.equal(layer.status, 'BINDING', layer.error);
  assert.equal(host.BingMapsFlags.FL_BINGMAP_3D, 4);
  assert.equal(host.BingMapsFlags.FL_BINGMAP_REF_PLANE, 1);
  component.onMapBound({ friendlyName: component.props.id }, 13);
  tick(2);
  assert.notEqual(layer.status, 'ERROR', layer.error);
  component.onMapUpdate(13, 'JS_BINGMAP_RR17_NATIVE_2_1_13');
  tick(2);
  assert.equal(layer.visible, true);
  assert.equal(component.bingFlags, 1);
  assert.equal(component.props.reference.get(), host.EBingReference.PLANE);
  // Inspect the actual native calls, including SDK padding and the water slot.
  function checkClearance() {
    assert.equal(component.props.reference.get(), host.EBingReference.PLANE);
    const [, , colors] = calls.filter((c) => c[0] === 'SET_MAP_HEIGHT_COLORS').at(-1);
    const [, , min, max] = calls.filter((c) => c[0] === 'SET_MAP_ALTITUDE_RANGE').at(-1);
    assert(Math.abs(min + 2600.52) < 0.001 && Math.abs(max - 2600.52) < 0.001);
    assert.equal(colors.length, 52);
    const at = (ft) => colors[Math.max(1, Math.min(colors.length - 1,
      Math.floor((ft - min) * colors.length / (max - min))))];
    const rgb = (hex) => S.BingComponent.hexaToRGBColor(hex);
    assert.equal(colors[0], rgb('#031828'));
    const thresholds = [
      [-5000, '#ed2929'], [-2000, '#ff841c'], [-1000, '#fff03b'],
      [501, '#41d655'], [1001, '#076043'], [2001, '#010509'],
    ];
    for (let i = 0; i < thresholds.length; i++) {
      const [lo, color] = thresholds[i];
      const hi = (thresholds[i + 1]?.[0] ?? 10268) - 1;
      for (const ft of [lo, lo + 1, hi])
        assert.equal(at(ft), rgb(color), 'wrong terrain bin at ' + ft + ' ft');
    }
  }
  checkClearance();
  tick(7);
  assert.equal(component.bingFlags, 0);
  assert.deepEqual(Array.from(component.props.earthColorsElevationRange.get()), [0, 20000]);
  assert.deepEqual(calls.filter((c) => c[0] === 'SET_MAP_ALTITUDE_RANGE').at(-1).slice(2), [-100, 20100]);
  tick(11);
  checkClearance();
  tick(10, true);
  checkClearance();
  tick(2);
  checkClearance();
  assert.equal(component.bingFlags, 1);
  assert(calls.some((c) => c[0] === 'SET_MAP_PARAMS'));
  assert(calls.some((c) => c[0] === 'SET_MAP_HEIGHT_COLORS'));
  assert.equal(intervals.size, 1, 'awake page changes must share one SDK refresh timer');
  tick(10);
  if (wx) {
    const mask = calls.filter((c) => c[0] === 'SET_MAP_HEIGHT_COLORS').at(-1)[2];
    assert.equal(mask.length, 202);
    assert(mask.every((color) => color === 0));
    assert(calls.some((c) => c[0] === 'SHOW_MAP_WEATHER' && c[2] === wx));
    assert.equal(layer.visible, true);

    // An asynchronous MapBinded can preserve or replace the original map ID.
    // Only calls after that callback count as configuration of the new surface.
    function bindWx(uid, mode, arc) {
      const start = calls.length, before = binds.length, oldUid = component.uid;
      // The outgoing surface can still emit a frame before the delayed bind.
      // A recent frame timestamp from that surface must not mark a new ID ready.
      if (uid !== oldUid)
        component.onMapUpdate(oldUid, 'JS_BINGMAP_' + component.props.id + '_' + oldUid);
      component.onMapBound({ friendlyName: component.props.id }, uid);
      tick(mode);
      if (uid !== oldUid) {
        component.onMapUpdate(oldUid, 'JS_BINGMAP_' + component.props.id + '_' + oldUid);
        tick(mode);
        assert.equal(layer.visible, false, 'late terrain frame cannot satisfy the WX bind');
      }
      component.onMapUpdate(uid, 'JS_BINGMAP_' + component.props.id + '_' + uid);
      tick(mode);
      assert.equal(layer.visible, true, layer.error);
      assert.equal(layer.uid, uid);
      assert.equal(binds.length, before, 'replaying current settings must not trigger another bind');
      const current = calls.slice(start).filter((c) => c[1] === uid);
      const values = (name) => {
        const call = current.filter((c) => c[0] === name).at(-1);
        assert(call, 'missing ' + name + ' on rebound map ' + uid);
        return call.slice(2);
      };
      assert.deepEqual(values('SHOW_MAP'), [true]);
      if (uid !== oldUid) assert.deepEqual(values('SET_MAP_RESOLUTION'), [1024, 1024]);
      assert.deepEqual(values('SHOW_MAP_WEATHER'), [wx, arc]);
      const end = calls.length;
      component.onMapUpdate(uid, 'JS_BINGMAP_' + component.props.id + '_' + uid);
      tick(mode);
      assert(!calls.slice(end).some(c => c[0] === 'SHOW_MAP_WEATHER'), 'do not reset a live scan');
      const [palette, thresholds] = values('SET_MAP_WEATHER_RADAR_COLORS');
      assert.deepEqual(palette, [0, 0xff24df39, 0xff12e7ff, 0xff1824fa]);
      assert.deepEqual(thresholds, [0.1, 2.75, 12.5, 12.5].map((v) => v * (gain === 1 ? 0.55 : 1)));
      const [mask] = values('SET_MAP_HEIGHT_COLORS');
      assert.equal(mask.length, 202);
      assert(mask.every((color) => color === 0), 'WX must not inherit terrain colors');
      assert.deepEqual(values('SET_MAP_ALTITUDE_RANGE'), [-100, 20100]);
      assert.equal(intervals.size, 1);
    }
    bindWx(13, 10, Math.PI / 2);
    // Normal forward MAP cycle. With the component asleep, prepare the new
    // reference before waking it so that the old plane-relative bind is skipped.
    tick(2);
    checkClearance();
    video = 1;
    tick(2);
    assert.equal(layer.visible, false);
    assert.equal(intervals.size, 0, 'OFF should release the SDK refresh timer');
    const sleeping = binds.length;
    video = 2;
    gain = 1;
    tick(2);
    assert.deepEqual(binds.slice(sleeping), [0], 'wake must bind directly to the WX reference');
    bindWx(14, 2, (2 * Math.PI) / 3);
    component.onMapUpdate(13, 'JS_BINGMAP_' + component.props.id + '_13');
    tick(2);
    assert.equal(layer.uid, 14);
    assert.equal(image.src, 'JS_BINGMAP_' + component.props.id + '_14');
    video = 0;
    tick(11);
    checkClearance();
    assert.equal(calls.filter((c) => c[0] === 'SHOW_MAP_WEATHER' && c[1] === 14).at(-1)[2], host.EWeatherRadar.OFF);
  } else {
    assert.equal(layer.status, 'UNAVAILABLE');
    assert.equal(layer.visible, false);
    assert(calls.every((c) => c[0] !== 'SHOW_MAP_WEATHER' || c[2] === 0));
    tick(2);
    assert.equal(layer.visible, true);
  }
  tick(-1);
  assert.equal(layer.visible, false);
  assert.equal(intervals.size, 0);
  layer.destroy();
  assert.equal(intervals.size, 0);
}
test(true, undefined, 1);
test(true, undefined, undefined);
for (const legacy of [false, true]) {
  test(legacy, Object.freeze({ FL_BINGMAP_3D: 4, FL_BINGMAP_REF_PLANE: 1 }), legacy ? 1 : 'Horizontal');
  test(legacy, Object.freeze({ FL_BINGMAP_3D: 4, FL_BINGMAP_REF_PLANE: 1 }), legacy ? 1 : 'Horizontal', true);
  test(legacy, Object.freeze({}), 1);
}
console.log(
  'OFFLINE ONLY: real BingComponent on simulated 2020 and 2024 hosts, terrain, WX rebinds, stale frames, timers, missing capabilities and shutdown.'
);
