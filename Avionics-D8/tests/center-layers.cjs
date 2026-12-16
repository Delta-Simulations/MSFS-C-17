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
        assert.deepEqual(bands.map(b=>b[1]), [.5,2.75,12.5,12.5].map(x=>x*factor));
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
      update(10);
      close(component.props.wxrMode.get().arcRadians, Math.PI/2);
      update(2);
      close(component.props.wxrMode.get().arcRadians, 2*Math.PI/3);
    }
    update(11);
    close(component.radius, 320 * 1852);
  }
  select(1);
  assert(!component.awake && !layer.visible && surface.display === 'none');
  layer.destroy();
}
console.log('OFFLINE ONLY: centered map native geometry, TAWS and WX rotation, both selectors, four displays, seven ranges, page switching and sleep.');
