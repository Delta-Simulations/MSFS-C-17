import { rrVideo, Video, wxMap } from './Controls';
import type { Side, SimRead } from '../shared/Types';
import { rr17Include } from '../shared/LoadScript';
// The v1 SDK uses literal bits in BingComponent.modeFlags and referenceHandler.
// v2.3.3 also reads FL_BINGMAP_3D for a flat, sea-referenced map. Supply only
// the two v1 bits on legacy gauge hosts that have no native flag table.
// MSFS 2024 Coherent exposes "Plane", "Sea", "Off" and "Horizontal".
// Older hosts can use numeric enums, including zero.
function available(value: unknown) {
  return Number.isFinite(value) || (typeof value === 'string' && value.length > 0);
}
function prepareNativeMap() {
  if (
    typeof LatLong !== 'function' ||
    typeof EWeatherRadar === 'undefined' ||
    typeof EBingMode === 'undefined' ||
    typeof EBingReference === 'undefined' ||
    !available(EBingMode.PLANE) ||
    !available(EBingReference.SEA) ||
    !available(EWeatherRadar.OFF)
  )
    throw Error('Native map API unavailable');
  if (window.rr17Sim2020 === true && typeof BingMapsFlags === 'undefined') {
    Object.defineProperty(window, 'BingMapsFlags', {
      value: { FL_BINGMAP_3D: 4, FL_BINGMAP_REF_PLANE: 1 },
      configurable: true,
      writable: true,
    });
  }
  const flags = typeof BingMapsFlags === 'undefined' ? undefined : BingMapsFlags;
  if (!flags || !Number.isFinite((flags as { FL_BINGMAP_3D?: number }).FL_BINGMAP_3D))
    throw Error('Native map flags unavailable');
}
// MSFS may bind a persistent terrain or WX texture once. MapUpdated supplies its
// handle, not a heartbeat. Ordinary bitmap sources still need fresh frames.
export function rrLiveTexture(
  bound: boolean,
  awake: boolean,
  uid: number,
  sourceUid: number | null | undefined,
  src: string | null,
  width: number | null,
  height: number | null,
  failed: boolean
) {
  return (
    bound &&
    awake &&
    !failed &&
    uid === sourceUid &&
    Number.isFinite(uid) &&
    !!width &&
    width > 0 &&
    !!height &&
    height > 0 &&
    typeof src === 'string' &&
    /^JS_BINGMAP_RR17_NATIVE_[1-4]_[0-9]+_[0-9]+$/.test(src) &&
    src.endsWith('_' + uid)
  );
}
// PLANE reference indexes the palette by clearance in feet (aircraft MSL minus
// terrain MSL). Positive values put the terrain below the aircraft. The first
// and last colors also cover all samples beyond these bounds.
// Normal TAWS (TO 1C-17A-1, Fig 1-220A). The native shader floors the bin
// index. Expand outward by a fraction of a foot so exact whole-foot boundaries
// use the band nearest aircraft altitude on both sides, including 500 below.
const minClearance = -2500.5;
const maxClearance = 2500.5;
const clearanceSteps = 50;
function normalTerrainColor(ft: number) {
  if (ft < -2000) return '#ed2929';
  if (ft < -1000) return '#ff841c';
  if (ft <= 500) return '#fff03b';
  if (ft <= 1000) return '#41d655';
  if (ft <= 2000) return '#076043';
  return '#010509';
}
// Retain the SDK's four precipitation cutoffs including its transparent bin.
// Custom colors use the same packed RGBA layout as BingComponent.
export function rrWxPalette(sdk, selected: number) {
  const factor = [1, 0.55, 1.8][selected] || 1;
  const colors = [0, 0xff24df39, 0xff12e7ff, 0xff1824fa];
  const defaults = sdk.DEFAULT_WEATHER_COLORS;
  return defaults.map(([color, cutoff], i) => [
    defaults.length === 4 ? colors[i] : color, cutoff * factor,
  ]);
}
// Native terrain and weather are behind both alternating Coherent canvases.
export function rrLayers(canvas, device: number) {
  let root,
    component,
    weather,
    wxColors,
    gain = -1,
    colors,
    reference,
    elevation,
    relative,
    loading = false,
    dead = false,
    retry = 0,
    last = 0,
    page = -1,
    oldRange = 0;
  const state: {
    status: string;
    frameAt: number;
    frames: number;
    uid?: number | null;
    wxMode?: number | string;
    video?: Video;
    visible?: boolean;
    texture?: boolean;
    attempt?: number;
    terrain?: number[];
    error?: string;
    center?: number[];
    positions?: number;
    age?: number;
    lastOk?: number;
    update?: (mode: number, read: any, side: string, now: number) => void;
    destroy?: () => void;
  } = { status: 'WAIT', frameAt: 0, frames: 0 };
  let requested = 0,
    attempt = 0,
    imageReady = false,
    failedImage = false,
    started = 0;
  function dispose() {
    const old = component;
    component = null;
    if (old)
      try {
        old.destroy();
      } catch (_) {}
    if (root) root.remove();
    root = null;
    page = -1;
    oldRange = 0;
    last = 0;
    state.frameAt = 0;
    state.uid = null;
    state.texture = false;
    state.visible = false;
    imageReady = false;
    failedImage = false;
    gain = -1;
  }
  async function create() {
    loading = true;
    started = Date.now();
    attempt++;
    state.attempt = attempt;
    state.status = 'LOADING';
    try {
      if (
        typeof EWeatherRadar === 'undefined' ||
        typeof EBingMode === 'undefined' ||
        typeof EBingReference === 'undefined' ||
        (window.rr17Sim2020 !== true && typeof BingMapsFlags === 'undefined')
      ) {
        await rr17Include(window, '/JS/NetBingMap.js');
      }
      prepareNativeMap();
      if (!window.rr17sdk) {
        if (!window.Avionics) await rr17Include(window, '/JS/Avionics.js');
        await rr17Include(window, '/Pages/VCockpit/Instruments/C17/RR_CENTER_01/C2SDK.js');
      }
      if (dead) return;
      const sdk = window.rr17sdk,
        F = sdk.FSComponent,
        B = sdk.BingComponent;
      root = document.createElement('div');
      root.style.cssText =
        'position:absolute;display:none;overflow:hidden;pointer-events:none;transform-origin:50% 50%';
      canvas.parentNode.insertBefore(root, canvas);
      const bands = [
        '103f79',
        '206048',
        '327347',
        '548547',
        '86904c',
        'af934e',
        'ae7842',
        '98623e',
        '865039',
        '774b3d',
        '765c50',
        '846e60',
        '908074',
        'a7998d',
        'c1b7b0',
        'd6d2ce',
        'fbfbff',
      ];
      // 100 ft bands near sea level and smoother shading up to 20,000 ft MSL.
      const stops = [
        0, 100, 300, 600, 1000, 1600, 2400, 3500, 5000, 6500, 8500, 10500, 12500, 15000, 17500, 20000,
      ];
      state.terrain = [B.hexaToRGBColor('#093a75')];
      for (let ft = 0; ft <= 20000; ft += 100) {
        let i = 1;
        while (stops[i] < ft) i++;
        const mix = (ft - stops[i - 1]) / (stops[i] - stops[i - 1]);
        const rgb = [0, 2, 4].map((j) =>
          Math.round(
            (1 - mix) * parseInt(bands[i].slice(j, j + 2), 16) +
              mix * parseInt(bands[i + 1].slice(j, j + 2), 16)
          )
        );
        state.terrain.push(B.rgbColor(rgb[0], rgb[1], rgb[2]));
      }
      // Display bands only. Terrain samples and aircraft reference come from MSFS.
      // Keep this separate from the geographic chart's sea-level palette.
      relative = [B.hexaToRGBColor('#031828')];
      const step = (maxClearance - minClearance) / clearanceSteps;
      for (let i = 0; i <= clearanceSteps; i++) {
        const midpoint = minClearance + (i + 0.5) * step;
        relative.push(B.hexaToRGBColor(normalTerrainColor(midpoint)));
      }
      reference = sdk.Subject.create(EBingReference.SEA);
      elevation = sdk.Vec2Subject.create(sdk.Vec2Math.create(0, 20000));
      // ArraySubject mutates its initial array on set(). Keep the MSL palette
      // intact for CHART and the transparent WX layer after leaving TAWS.
      colors = sdk.ArraySubject.create(state.terrain.slice());
      weather = sdk.Subject.create({ mode: EWeatherRadar.OFF, arcRadians: Math.PI / 2 });
      wxColors = sdk.ArraySubject.create(rrWxPalette(B, 0));
      const node = F.buildComponent(B, {
        id: 'RR17_NATIVE_' + device + '_' + attempt,
        mode: EBingMode.PLANE,
        reference,
        earthColors: colors,
        earthColorsElevationRange: elevation,
        wxrMode: weather,
        wxrColors: wxColors,
        resolution: sdk.Vec2Subject.create(sdk.Vec2Math.create(1024, 1024)),
      });
      component = node.instance;
      // Track the bound resource even if the first callback occurs before wake.
      const owner = component,
        onFrame = component.onMapUpdate;
      component.onMapUpdate = (uid, src) => {
        if (owner !== component || dead) return;
        onFrame(uid, src);
        if (component && component.uid === uid && src) {
          state.uid = uid;
          if (component.isAwake()) {
            state.frames++;
            state.frameAt = Date.now();
          }
        }
      };
      F.render(node, root);
      const image = root.querySelector('img');
      image.onload = () => {
        if (owner === component) {
          imageReady = true;
          failedImage = false;
        }
      };
      image.onerror = () => {
        if (owner === component) {
          imageReady = false;
          failedImage = true;
        }
      };
      component.sleep();
      state.status = 'BINDING';
    } catch (e) {
      state.error = String(e);
      state.status = 'ERROR';
      retry = Date.now() + 10000;
      dispose();
    } finally {
      loading = false;
    }
  }
  function hide() {
    if (root) root.style.display = 'none';
    if (component && component.isAwake()) component.sleep();
    page = -1;
  }
  state.update = (mode, read, side, now) => {
    state.visible = false;
    try {
      const video = rrVideo(mode, read, side);
      const changed = page !== mode || state.video !== video;
      state.video = video;
      if (video === 'OFF') {
        state.status = 'OFF';
        hide();
        return;
      }
      const lat = read('PLANE LATITUDE', 'degrees'),
        lon = read('PLANE LONGITUDE', 'degrees'),
        h = read('PLANE HEADING DEGREES TRUE', 'degrees');
      if (
        typeof RegisterViewListener !== 'function' ||
        ![lat, lon, h].every(Number.isFinite) ||
        Math.abs(lat) > 85
      ) {
        hide();
        return;
      }
      if (!component) {
        if (!loading && now >= retry) create();
        return;
      }
      // In legacy panels the SDK's gamestate attribute may not arrive after a late gauge load.
      if (
        !component.isBound() &&
        !component.mapListener &&
        now - started > 3000 &&
        typeof component.registerListener === 'function'
      ) {
        if (component.gameStateSub) component.gameStateSub.destroy();
        component.registerListener();
      }
      if (video === 'WX' && !available(EWeatherRadar.HORIZONTAL)) {
        hide();
        state.status = 'UNAVAILABLE';
        return;
      }
      const taws = video === 'TERR' && mode !== 7;
      if (
        taws &&
        (!available(EBingReference.PLANE) ||
          !Number.isFinite((BingMapsFlags as { FL_BINGMAP_REF_PLANE?: number }).FL_BINGMAP_REF_PLANE))
      ) {
        hide();
        state.status = 'UNAVAILABLE';
        return;
      }
      const range =
        [5, 10, 20, 40, 80, 160, 320][
          read('L:RR17_' + side + (mode === 10 ? '_RADAR_RANGE' : '_RANGE'), 'enum')
        ] || 20;
      const radar = video === 'WX',
        ppi = mode === 10,
        chart = mode === 7,
        centered = mode === 11,
        scale = centered ? 292 : chart ? 360 : ppi ? (taws ? 515 : 590) : radar ? wxMap.radius : 476,
        half = centered ? scale : chart ? 405 : ppi ? 590 : radar ? scale : 630,
        y = centered || chart ? 380 : ppi ? (taws ? 610 : 676) : radar ? wxMap.y : 565;
      const selected = read('L:RR17_' + side + '_WX_GAIN', 'number') || 0;
      if (radar && gain !== selected) {
        wxColors.set(rrWxPalette(window.rr17sdk.BingComponent, selected));
        gain = selected;
        requested = now;
        state.frameAt = 0;
      }
      if (changed || oldRange !== range) {
        requested = now;
        state.frameAt = 0;
      }
      if (changed) {
        component.wake();
        state.frameAt = 0;
        reference.set(taws ? EBingReference.PLANE : EBingReference.SEA);
        colors.set(radar ? state.terrain!.map(() => 0) : taws ? relative : state.terrain);
        elevation.set(taws ? minClearance : 0, taws ? maxClearance : 20000);
        weather.set({
          mode: radar ? EWeatherRadar.HORIZONTAL : EWeatherRadar.OFF,
          arcRadians: radar && !ppi ? wxMap.arc : Math.PI / 2,
        });
        state.wxMode = weather.get().mode;
        Object.assign(root.style, {
          left: 92 + (400 - half) * 1.045 + 'px',
          top: 73 + (y - half) * 1.067 + 'px',
          width: 2 * half * 1.045 + 'px',
          height: 2 * half * 1.067 + 'px',
          display: 'block',
        });
      }
      if (changed || oldRange !== range || now - last >= 250 || now < last) {
        component.setPositionRadius(new LatLong(lat, lon), (range * 1852 * half) / scale);
        last = now;
        oldRange = range;
        state.center = [lat, lon];
        state.positions = (state.positions || 0) + 1;
      }
      page = mode;
      root.style.transform =
        !radar && (mode === 2 || centered || ppi)
          ? 'scale(1.045,1.067) rotate(' + -h + 'deg) scale(' + 1 / 1.045 + ',' + 1 / 1.067 + ')'
          : 'rotate(0deg)';
      const img = root.querySelector('img');
      state.age = now - (state.frameAt || requested);
      const src = img && img.getAttribute('src');
      const ready =
        img && src && !failedImage && (imageReady || img.naturalWidth > 0 || /^coui:\/\//i.test(src));
      state.texture = rrLiveTexture(
        component.isBound(),
        component.isAwake(),
        component.uid,
        state.uid,
        src,
        img && img.naturalWidth,
        img && img.naturalHeight,
        failedImage
      );
      state.visible =
        state.texture ||
        !!(component.isBound() && component.isAwake() && state.frameAt && state.age < 6500 && ready);
      state.status = state.visible
        ? 'IMAGE'
        : state.age >= 6500
          ? 'STALE'
          : !component.isBound()
            ? 'BINDING'
            : failedImage
              ? 'IMAGE ERROR'
              : 'WAIT';
      if (state.visible) {
        state.error = '';
        state.lastOk = now;
      }
      if (!state.visible && now - (state.lastOk || started) > 12000 && now - requested > 12000) {
        state.error = component.isBound() ? 'No usable simulator image' : 'No native map binding';
        state.status = 'RETRY';
        state.lastOk = 0;
        dispose();
        retry = now + Math.min(30000, 1000 * attempt);
      }
    } catch (e) {
      state.error = String(e);
      state.status = 'ERROR';
      dispose();
      retry = now + 10000;
    }
  };
  state.destroy = () => {
    dead = true;
    dispose();
  };
  return state as typeof state & Required<Pick<typeof state, 'update' | 'destroy'>>;
}
export function rrPpi(
  g: CanvasRenderingContext2D,
  mode: number,
  read: SimRead,
  side: Side,
  layer: ReturnType<typeof rrLayers>
) {
  const r =
    [5, 10, 20, 40, 80, 160, 320][
      read('L:RR17_' + side + (mode === 10 ? '_RADAR_RANGE' : '_RANGE'), 'enum')
    ] || 20;
  const white = '#e4f1ff',
    blue = '#56dfff',
    amber = '#ffd056',
    hdg = read('PLANE HEADING DEGREES MAGNETIC', 'degrees');
  function text(s, x, y, c?, n?) {
    g.font = 'bold ' + (n || 24) + 'px Consolas,monospace';
    g.fillStyle = c || white;
    g.textAlign = 'center';
    g.fillText(s, x, y);
  }
  function line(x, y, a, b) {
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(a, b);
    g.stroke();
  }
  if (mode === 9) {
    text('SKE', 86, 45, blue);
    text('STATION KEEPING', 400, 330, white, 29);
    text('NOT BUILT', 400, 389, amber, 30);
    return;
  }
  if (mode === 10 && layer.video === 'TERR') {
    // A heading-up terrain display, independent of the 90 degree weather sweep.
    const x = 400,
      y = 610,
      radius = 515,
      deg = Math.PI / 180;
    const valid = Number.isFinite(hdg);
    const norm = (v: number) => (v + 360) % 360;
    g.save();
    g.textBaseline = 'middle';
    g.beginPath();
    g.rect(14, 90, 772, 520);
    g.clip();
    g.beginPath();
    g.arc(x, y, radius, -Math.PI, 0);
    g.closePath();
    g.clip();
    if (layer.visible) g.clearRect(0, 90, 800, 520);
    const stroke = (color: string) => {
      g.strokeStyle = '#010406';
      g.lineWidth = 5;
      g.stroke();
      g.strokeStyle = color;
      g.lineWidth = 2;
      g.stroke();
    };
    for (let j = 1; j <= 4; j++) {
      const rr = (j * radius) / 4;
      g.setLineDash(j === 4 ? [] : [16, 12]);
      g.beginPath();
      g.arc(x, y, rr - 2, -Math.PI, 0);
      stroke(white);
      if (j < 4) {
        g.fillStyle = '#010408';
        g.fillRect(x - rr + 2, y - 35, 65, 30);
        text(String((j * r) / 4), x - rr + 34, y - 19, white, 21);
      }
    }
    g.setLineDash([]);
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x, y - radius);
    stroke('#43ee60');
    if (valid)
      for (let d = 0; d < 360; d += 5) {
        const delta = norm(d - hdg + 180) - 180;
        if (Math.abs(delta) > 48) continue;
        const u = Math.sin(delta * deg),
          v = -Math.cos(delta * deg);
        const tick = d % 10 ? 10 : 21;
        g.beginPath();
        g.moveTo(x + radius * u, y + radius * v);
        g.lineTo(x + (radius - tick) * u, y + (radius - tick) * v);
        stroke(white);
        if (d % 30 === 0) {
          const tx = x + (radius - 46) * u,
            ty = y + (radius - 46) * v;
          g.fillStyle = '#010408';
          g.fillRect(tx - 22, ty - 15, 44, 30);
          text(('0' + (d / 10 || 36)).slice(-2), tx, ty, white, 25);
        }
      }
    if (!layer.visible) {
      const st = layer.status;
      text('TERR ' + (['LOADING', 'BINDING', 'WAIT'].includes(st) ? 'WAIT' : st || 'WAIT'), x, 402, amber);
    }
    g.restore();
    g.save();
    g.textBaseline = 'middle';
    g.beginPath();
    g.moveTo(x, y - 24);
    g.lineTo(x, y + 24);
    g.moveTo(x - 24, y);
    g.lineTo(x + 24, y);
    g.moveTo(x - 10, y + 16);
    g.lineTo(x + 10, y + 16);
    stroke(white);
    g.strokeStyle = white;
    g.lineWidth = 2;
    g.strokeRect(347, 18, 106, 48);
    text(valid ? ('00' + (Math.round(hdg) % 360 || 360)).slice(-3) : '---', x, 44, '#66ff83', 36);
    text('M', 476, 44, white, 22);
    text('TAWS', 552, 44, blue, 25);
    text(r + ' NM', 99, 44, white, 25);
    const gs = read('GROUND VELOCITY', 'knots');
    if (Number.isFinite(gs)) text('GS ' + Math.round(gs), 92, 703, '#60f082');
    text('TERR REL', 689, 703, blue);
    g.restore();
    return;
  }
  const radar = mode === 10,
    traffic = mode === 8,
    Y = radar ? 676 : 375,
    R = radar ? 590 : 296;
  g.save();
  g.translate(400, Y);
  g.strokeStyle = radar ? white : '#97aec4';
  g.lineWidth = 2;
  if (radar) {
    if (layer.visible) {
      g.save();
      g.beginPath();
      g.moveTo(0, 0);
      g.arc(0, 0, R, (-3 * Math.PI) / 4, -Math.PI / 4);
      g.clip();
      g.clearRect(-400, -R, 800, R);
      g.restore();
    }
    line(0, 0, -400, -400);
    line(0, 0, 400, -400);
  }
  for (let i = 1; i <= 4; i++) {
    g.setLineDash(i === 4 ? [] : radar ? [9, 6] : [16, 11]);
    g.beginPath();
    g.arc(0, 0, (R * i) / 4, radar ? (-3 * Math.PI) / 4 : 0, radar ? -Math.PI / 4 : 2 * Math.PI);
    if (radar) {
      g.strokeStyle = '#010308';
      g.lineWidth = 5;
      g.stroke();
      g.strokeStyle = white;
      g.lineWidth = 2;
    }
    g.stroke();
    if (radar) {
      const radius = (R * i) / 4;
      const label = String((r * i) / 4);
      const x = -radius * .5, y = -radius * Math.sqrt(.75);
      g.fillStyle = '#010308';
      g.fillRect(x - label.length * 6 - 3, y - 12, label.length * 12 + 6, 24);
      g.textBaseline = 'middle';
      text(label, x, y, white, 19);
    } else text(String((r * i) / 4), -40, (-R * i) / 4 + 21, white, 18);
  }
  g.setLineDash([]);
  line(0, 20, 0, -26);
  line(-20, 0, 20, 0);
  line(-8, 12, 8, 12);
  if (!radar)
    for (let i = 0; i < 36; i++) {
      line(0, -R, 0, -R + (i % 3 ? 8 : 17));
      g.rotate(Math.PI / 18);
    }
  if (radar && !layer.visible)
    text(
      'WX ' +
        (layer.status === 'STALE'
          ? 'STALE'
          : layer.status === 'WAIT' || layer.status === 'BINDING' || layer.status === 'LOADING'
            ? 'WAIT'
            : 'UNAVAILABLE'),
      0,
      -180,
      amber
    );
  g.restore();
  text(traffic ? 'TFC' : 'WXR', 88, 45, blue);
  if (radar) text('WX ON', 216, 45, layer.visible ? '#7df3af' : amber, 23);
  text(Number.isFinite(hdg) ? ('00' + (Math.round(hdg) % 360 || 360)).slice(-3) + ' M' : '---', 400, 45);
  text(r + ' NM', 695, 45);
  const gs = read('GROUND VELOCITY', 'knots');
  if (Number.isFinite(gs)) text('GS ' + Math.round(gs), 100, 730);
  if (radar)
    text(
      '90 DEG ' + (['NORM', 'HIGH', 'LOW'][read('L:RR17_' + side + '_WX_GAIN', 'number')] || 'NORM'),
      620,
      730,
      blue,
      21
    );
}
