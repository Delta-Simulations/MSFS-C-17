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
function test(legacy, native, wx) {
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
    setInterval: () => 1,
    clearInterval() {},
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
    require: (id) => require('./load-ts.cjs')(id === './Controls' ? 'mfd/Controls' : 'shared/LoadScript'),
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
    component.mapListener = { trigger() {}, off() {} };
  };
  vm.runInContext(js, ctx);
  const layer = host.exports.rrLayers({ parentNode: { insertBefore() {} } }, 2);
  const tick = (mode, ppiTerrain = false) =>
    layer.update(
      mode,
      (k) => (k === 'PLANE LATITUDE' ? 25 : k === 'PLANE LONGITUDE' ? -80 : k === 'L:RR17_P_PPI_TERR' && ppiTerrain ? 1 : 0),
      'P',
      Date.now()
    );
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
  tick(10);
  if (wx) {
    const mask = calls.filter((c) => c[0] === 'SET_MAP_HEIGHT_COLORS').at(-1)[2];
    assert.equal(mask.length, 202);
    assert(mask.every((color) => color === 0));
    assert(calls.some((c) => c[0] === 'SHOW_MAP_WEATHER' && c[2] === wx));
    assert.equal(layer.visible, true);
  } else {
    assert.equal(layer.status, 'UNAVAILABLE');
    assert.equal(layer.visible, false);
    assert(calls.every((c) => c[0] !== 'SHOW_MAP_WEATHER' || c[2] === 0));
    tick(2);
    assert.equal(layer.visible, true);
  }
  tick(-1);
  assert.equal(layer.visible, false);
  layer.destroy();
}
test(true, undefined, 1);
test(true, undefined, undefined);
for (const legacy of [false, true]) {
  test(legacy, Object.freeze({ FL_BINGMAP_3D: 4, FL_BINGMAP_REF_PLANE: 1 }), legacy ? 1 : 'Horizontal');
  test(legacy, Object.freeze({}), 1);
}
console.log(
  'OFFLINE ONLY: real BingComponent with simulated 2020 and 2024 globals, terrain, weather, missing capabilities, native flag preservation and shutdown.'
);
