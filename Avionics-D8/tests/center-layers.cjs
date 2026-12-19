'use strict';
// OFFLINE ONLY. Exercise production source against an isolated native image stub.
const assert = require('node:assert/strict');
const load = require('./load-ts.cjs');
const { rrVideo } = load('mfd/Controls');
const { rrLayers } = load('mfd/Layers');
const close = (a, b) => assert(Math.abs(a - b) < 1e-6, a + ' vs ' + b);
const observable = {
  create: value => ({
    get: () => value,
    set: (...args) => { value = args.length > 1 ? args : args[0]; },
  }),
};
let component, surface;
const image = { naturalWidth: 1024, naturalHeight: 1024, getAttribute: () => image.src };
const sdk = {
  Subject: observable, Vec2Subject: observable, ArraySubject: observable,
  Vec2Math: { create: (x, y) => [x, y] },
  BingComponent: {
    DEFAULT_WEATHER_COLORS: [[0,.5], [1,2.75], [2,12.5], [3,12.5]],
    rgbColor: (r, g, b) => r + 256 * g + 65536 * b,
    hexaToRGBColor: hex => parseInt(hex.slice(1), 16),
  },
  FSComponent: {
    buildComponent(_, props) {
      component = {
        props, uid: 9, isBound: () => true,
        isAwake: () => component.awake,
        wake() { this.awake = true; },
        sleep() { this.awake = false; },
        destroy() {},
        onMapUpdate: (_, src) => { image.src = src; },
        setPositionRadius(pos, radius) { this.pos = pos; this.radius = radius; },
      };
      return { instance: component };
    },
    render() {},
  },
};
Object.assign(globalThis, {
  window: { rr17sdk: sdk },
  document: { createElement: () => ({ style: {}, querySelector: () => image, remove() {} }) },
  EBingMode: { PLANE: 'Plane' }, EBingReference: { SEA: 'Sea', PLANE: 'Plane' },
  BingMapsFlags: { FL_BINGMAP_3D: 4, FL_BINGMAP_REF_PLANE: 1 },
  EWeatherRadar: { OFF: 'Off', HORIZONTAL: 'Horizontal' },
  RegisterViewListener() {},
  LatLong: class { constructor(lat, lon) { this.lat = lat; this.long = lon; } },
});
for (const device of [1, 2, 3, 4]) {
  const side = device < 3 ? 'P' : 'CP';
  const values = {
    'PLANE LATITUDE': 25.5, 'PLANE LONGITUDE': -80.5, 'PLANE HEADING DEGREES TRUE': 123,
    'L:RR17_P_VIDEO': 1, 'L:RR17_CP_VIDEO': 1,
  };
  const read = name => values[name] ?? 0;
  const layer = rrLayers({ parentNode: { insertBefore(root) { surface = root.style; } } }, device);
  const update = mode => layer.update(mode, read, side, Date.now());
  const select = video => {
    values['L:RR17_' + side + '_VIDEO'] = video;
    assert.equal(rrVideo(11, read, side), rrVideo(2, read, side));
    assert.equal(rrVideo(11, read, side === 'P' ? 'CP' : 'P'), 'OFF');
    update(11);
  };
  select(0);
  assert.equal(layer.status, 'BINDING', layer.error);
  component.onMapUpdate(9, 'JS_BINGMAP_' + component.props.id + '_9');
  for (const video of [0, 2]) {
    select(video);
    const terrain = video === 0;
    assert(layer.visible, layer.error);
    assert.equal(layer.video, terrain ? 'TERR' : 'WX');
    assert.equal(component.props.reference.get(), terrain ? 'Plane' : 'Sea');
    assert.deepEqual(component.props.earthColorsElevationRange.get(), terrain ? [-2500.5,2500.5] : [0,20000]);
    assert.equal(layer.wxMode, terrain ? 'Off' : 'Horizontal');
    if (!terrain) {
      close(component.props.wxrMode.get().arcRadians, 2*Math.PI/3);
      for (const [gain, factor] of [1,.55,1.8,1].entries()) {
        values['L:RR17_' + side + '_WX_GAIN'] = gain % 3;
        update(11);
        const bands = component.props.wxrColors.get();
        assert.deepEqual(bands.map(b=>b[0]), [0,0xff24df39,0xff12e7ff,0xff1824fa]);
        assert.deepEqual(bands.map(b=>b[1]), [gain === 2 ? .5 : .1,2.75,12.5,12.5].map(x=>x*factor));
        const at = rate => (bands.find(b=>rate < b[1]) || bands.at(-1))[0];
        assert.equal(at(0), 0, 'never generate an echo in dry air');
        assert.equal(at(.2), gain === 2 ? 0 : 0xff24df39, 'light native returns');
        assert.equal(at(.08), gain === 1 ? 0xff24df39 : 0);
        assert.equal(at(30), 0xff1824fa);
      }
    }
    assert(surface.transform.includes(terrain ? 'rotate(-123deg)' : 'rotate(0deg)'));
    const w = parseFloat(surface.width), h = parseFloat(surface.height);
    close(w / 1.045, 584); close(h / 1.067, 584);
    close((parseFloat(surface.left) + w / 2 - 92) / 1.045, 400);
    close((parseFloat(surface.top) + h / 2 - 73) / 1.067, 380);
    for (const [index, nm] of [5, 10, 20, 40, 80, 160, 320].entries()) {
      values['L:RR17_' + side + '_RANGE'] = index;
      update(11);
      close(component.radius, nm * 1852);
      close(component.pos.lat, 25.5); close(component.pos.long, -80.5);
    }
    update(2);
    close((parseFloat(surface.top) + parseFloat(surface.height) / 2 - 73) / 1.067, terrain ? 565 : 445);
    close(parseFloat(surface.width) / 1.045, terrain ? 1260 : 712);
    close(component.radius, 320 * 1852 * (terrain ? 630 : 476) / 476);
    if (!terrain) {
      for (const [index, nm] of [5, 10, 20, 40, 80, 160, 320].entries()) {
        values['L:RR17_' + side + '_RADAR_RANGE'] = index;
        update(10);
        close(component.props.wxrMode.get().arcRadians, Math.PI/2);
        close((parseFloat(surface.top) + parseFloat(surface.height) / 2 - 73) / 1.067, 734);
        close((parseFloat(surface.left) + parseFloat(surface.width) / 2 - 92) / 1.045, 400);
        close(parseFloat(surface.width) / 1.045, 1400);
        close(component.radius, nm * 1852);
      }
      update(2);
      close(component.props.wxrMode.get().arcRadians, 2*Math.PI/3);
    }
    update(11);
    close(component.radius, 320 * 1852);
  }
  // Exercise a complete ground/air/ground cycle without changing the active page.
  // Bing reserves index 0 for water and pads each end by one land-color interval.
  function terrainAt(feetAbove) {
    const palette = component.props.earthColors.get();
    const [min, max] = component.props.earthColorsElevationRange.get();
    const step = (max - min) / (palette.length - 2);
    const index = Math.floor((-feetAbove - (min - step)) / step);
    return palette[Math.max(1, Math.min(palette.length - 1, index))];
  }
  const groundBands = [
    [-5000, 299, 0x010509], [300, 499, 0x076043], [500, 699, 0x41d655],
    [700, 1000, 0xfff03b], [1001, 2000, 0xff841c], [2001, 5000, 0xed2929],
  ];
  for (const mode of [2, 11, 10]) {
    values['L:RR17_' + side + '_VIDEO'] = 0;
    values['L:RR17_' + side + '_PPI_TERR'] = 1;
    values['SIM ON GROUND'] = 1;
    update(mode);
    const bound = component;
    for (const ground of [true, false, true]) {
      values['SIM ON GROUND'] = Number(ground);
      update(mode);
      assert.equal(component, bound, 'ground transition rebound the native map');
      assert(layer.visible, layer.error);
      assert.equal(layer.video, 'TERR');
      assert.equal(layer.groundTerrain, ground);
      assert.equal(component.props.reference.get(), 'Plane');
      assert.equal(layer.wxMode, 'Off');
      assert.deepEqual(component.props.earthColorsElevationRange.get(),
        ground ? [-2501, 2502] : [-2500.5, 2500.5]);
      const colors = component.props.earthColors.get();
      assert.equal(colors.length, 52);
      assert.equal(colors[0], 0x031828);
      assert.equal(terrainAt(0), ground ? 0x010509 : 0xfff03b);
      if (ground) {
        for (const [lo, hi, expected] of groundBands) {
          for (const ft of [lo, hi]) assert.equal(terrainAt(ft), expected, 'ground band at ' + ft + ' ft');
        }
      } else {
        assert.equal(terrainAt(-500), 0xfff03b);
        assert.equal(terrainAt(-501), 0x41d655);
      }
    }
    // Neither WX nor the north-up chart may inherit the ground terrain palette.
    values['L:RR17_' + side + '_VIDEO'] = 2;
    values['L:RR17_' + side + '_PPI_TERR'] = 0;
    for (const page of [mode, 7]) {
      const wx = page === mode;
      for (const onGround of [1, 0, 1]) {
        values['SIM ON GROUND'] = onGround;
        update(page);
        assert(layer.visible, layer.error);
        assert.equal(layer.groundTerrain, false);
        assert.equal(layer.video, wx ? 'WX' : 'TERR');
        assert.equal(layer.wxMode, wx ? 'Horizontal' : 'Off');
        assert.equal(component.props.reference.get(), 'Sea');
        assert.deepEqual(component.props.earthColorsElevationRange.get(), [0, 20000]);
        const colors = component.props.earthColors.get();
        assert.equal(colors.length, 202);
        if (wx) assert(colors.every(c => c === 0));
        else assert.equal(colors[0], 0x093a75);
      }
    }
  }
  values['L:RR17_WX_PANEL']=1;
  select(2);assert(!component.awake && !layer.visible);
  for(const n of [3,4,2]){
    values['L:RR17_WX_PANEL']=n;select(2);
    assert.equal(layer.wxMode,n===2?'Horizontal':'Off',layer.error);
    assert.equal(component.props.reference.get(),'Sea');
    assert.equal(component.props.earthColors.get().some(x=>x!==0),n!==2);
  }
  values['L:RR17_WX_TEST']=1;select(2);assert(!layer.visible);
  select(0);assert.equal(layer.video,'TERR');assert(component.awake);
  values['L:RR17_WX_TEST']=0;
  select(1);
  assert(!component.awake && !layer.visible && surface.display === 'none');
  layer.destroy();
}
console.log('OFFLINE ONLY: centered map native geometry, TAWS and WX rotation, both selectors, four displays, seven ranges, ground/air transitions, page switching and sleep.');
