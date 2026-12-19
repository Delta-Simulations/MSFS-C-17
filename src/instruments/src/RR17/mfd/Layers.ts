import { panelState, bandTest, scope, wxScope } from './Cockpit';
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
// On the ground use the runway-level bands. The SDK pads by one bin on
// each side. This half-foot center shift keeps the ground palette edges
// between whole feet at 299/300, 499/500, 699/700, 1000/1001 and 2000/2001.
const groundMin = -2501;
const groundMax = 2502;
function groundTerrainColor(ft: number) {
  if (ft < -2000) return '#ed2929';
  if (ft < -1000) return '#ff841c';
  if (ft <= -700) return '#fff03b';
  if (ft <= -500) return '#41d655';
  if (ft <= -300) return '#076043';
  return '#010509';
}
function normalTerrainColor(ft: number) {
  if (ft < -2000) return '#ed2929';
  if (ft < -1000) return '#ff841c';
  if (ft <= 500) return '#fff03b';
  if (ft <= 1000) return '#41d655';
  if (ft <= 2000) return '#076043';
  return '#010509';
}
// Keep the dry bin transparent and retain the SDK's heavier-rain cutoffs.
// Normal and high gain also show native light rain below the SDK's 0.5 mm/h.
// Low gain and unknown palettes retain their original sensitivity.
export function rrWxPalette(sdk, selected: number) {
  const factor = [1, 0.55, 1.8][selected] || 1;
  const colors = [0, 0xff24df39, 0xff12e7ff, 0xff1824fa];
  const defaults = sdk.DEFAULT_WEATHER_COLORS;
  return defaults.map(([color, cutoff], i) => [
    defaults.length === 4 ? colors[i] : color,
    (i === 0 && defaults.length === 4 && selected !== 2 ? Math.min(cutoff, 0.1) : cutoff) * factor,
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
    groundColors,
    loading = false,
    dead = false,
    retry = 0,
    last = 0,
    page = -1,
    oldRange = 0, imagery = '';
  const state: {
    status: string;
    frameAt: number;
    frames: number;
    uid?: number | null;
    wxMode?: number | string;
    video?: Video;
    visible?: boolean;
    texture?: boolean;
    groundTerrain?: boolean;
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
      groundColors = [relative[0]];
      const step = (maxClearance - minClearance) / clearanceSteps;
      const groundStep = (groundMax - groundMin) / clearanceSteps;
      for (let i = 0; i <= clearanceSteps; i++) {
        const midpoint = minClearance + (i + 0.5) * step;
        relative.push(B.hexaToRGBColor(normalTerrainColor(midpoint)));
        groundColors.push(B.hexaToRGBColor(groundTerrainColor(groundMin + (i + 0.5) * groundStep)));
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
        onFrame = component.onMapUpdate,
        onBound = component.onMapBound;
      // Initial weather setup can precede the first native image. Resend
      // once when that image arrives, never on each frame of a live scan.
      let firstWeatherFrame = true;
      function applyWeather() {
        owner.onWxrModeChanged(weather.get());
        owner.onWxrColorsChanged();
      }
      // A reference switch can bind a different native surface after the
      // subjects already sent their settings. The SDK initializes only its
      // first binding. Reapply the active settings without another bind.
      if (typeof onBound === 'function') {
        component.onMapBound = (binder, uid) => {
          if (dead || owner !== component || binder.friendlyName !== owner.props.id) return;
          const rebound = owner.isBound();
          const oldUid = owner.uid;
          onBound.call(owner, binder, uid);
          if (!rebound || owner.uid !== uid) return;
          if (uid !== oldUid) {
            state.uid = null;
            state.frameAt = 0;
            state.visible = state.texture = imageReady = failedImage = false;
            requested = Date.now();
            firstWeatherFrame = true;
          }
          // A sleeping display resumes its subscriptions in wake().
          const host = (window as any).Coherent;
          if (host) host.call('SHOW_MAP', uid, true);
          if (!owner.isAwake()) return;
          if (uid !== oldUid) owner.onResolutionChanged(owner.resolution.get());
          owner.onEarthColorsChanged();
          applyWeather();
          owner.sendPositionRadius();
        };
      }
      component.onMapUpdate = (uid, src) => {
        if (owner !== component || dead || owner.uid !== uid) return;
        onFrame(uid, src);
        if (component && component.uid === uid && src) {
          state.uid = uid;
          if (component.isAwake()) {
            state.frames++;
            state.frameAt = Date.now();
            if (firstWeatherFrame && state.video === 'WX' && typeof owner.onWxrModeChanged === 'function') {
              firstWeatherFrame = false;
              applyWeather();
            }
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
      const panel=panelState(read, side);
      const groundMap=video==='WX' && panel.ground;
      // Changing receiver gain only needs a new palette, not a new native scan.
      const nextImagery = groundMap ? panel.label : video;
      const changed = page !== mode || state.video !== video || imagery !== nextImagery;
      imagery = nextImagery;
      state.video = video;
      const taws = video === 'TERR' && mode !== 7;
      const ground = taws && read('SIM ON GROUND', 'Bool') === 1;
      const paletteChanged = state.groundTerrain !== ground;
      state.groundTerrain = ground;
      if (video === 'OFF' || (video==='WX' && (panel.off||panel.test)) || (mode===2 && read('L:RR17_'+side+'_MAP_POS','number')===2)) {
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
      if (video === 'WX' && !groundMap && !available(EWeatherRadar.HORIZONTAL)) {
        hide();
        state.status = 'UNAVAILABLE';
        return;
      }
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
        scale = centered ? 292 : chart ? 360 : ppi ? (taws ? 515 : wxScope.radius) : radar ? wxMap.radius : 476,
        half = centered ? scale : chart ? 405 : ppi ? (taws ? 590 : scale) : radar ? scale : 630,
        y = centered || chart ? 380 : ppi ? (taws ? 610 : wxScope.y) : radar ? wxMap.y : 565;
      const selected = panel.gain;
      if (radar && !groundMap && gain !== selected) {
        wxColors.set(rrWxPalette(window.rr17sdk.BingComponent, selected));
        gain = selected;
        requested = now;
        state.frameAt = 0;
      }
      if (changed || oldRange !== range) {
        requested = now;
        state.frameAt = 0;
      }
      if (changed || paletteChanged) {
        if(groundMap){
          // Native MSL terrain shading as a display approximation for ground mapping.
          const B=window.rr17sdk.BingComponent;
          colors.set(state.terrain!.map((_,i)=>{
            const level=Math.round(28+199*Math.pow(i/(state.terrain!.length-1),panel.label==='MAP1'?0.48:0.24));
            return i===0 ? B.hexaToRGBColor('#031828') : B.rgbColor(4,level,Math.floor(level*.43));
          }));
        }else colors.set(radar ? state.terrain!.map(() => 0) : ground ? groundColors : taws ? relative : state.terrain);
        if (ground) elevation.set(groundMin, groundMax);
        else elevation.set(taws ? minClearance : 0, taws ? maxClearance : 20000);
      }
      if (changed) {
        state.frameAt = 0;
        weather.set({
          mode: radar && !groundMap ? EWeatherRadar.HORIZONTAL : EWeatherRadar.OFF,
          arcRadians: radar && !ppi ? wxMap.arc : wxScope.arc,
        });
        // Set the final reference before resuming paused subscriptions.
        // Extra wake calls leak a repeating native map timer in this SDK.
        reference.set(taws ? EBingReference.PLANE : EBingReference.SEA);
        if (!component.isAwake()) component.wake();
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
        (!radar || groundMap) && (mode === 2 || centered || ppi)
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
        !!(component.isBound() && component.isAwake() && component.uid === state.uid &&
          state.frameAt && state.age < 6500 && ready);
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
  if (mode === 10 && layer.video === 'TERR') {
    // A heading-up terrain display, independent of the 90 degree weather sweep.
    const x = 400,
      y = 610,
      radius = 515,
      deg = Math.PI / 180;
    g.save();
    g.textBaseline = 'middle';
    g.beginPath();
    g.rect(14, 90, 772, 520);
    g.clip();
    g.beginPath();
    g.arc(x, y, radius, -Math.PI, 0);
    g.closePath();
    g.clip();
    if (layer.visible) {
      // Beyond 160 NM the manual specifies a blank TAWS background.
      g.save();
      g.beginPath(); g.arc(x, y, radius*Math.min(1,160/r), -Math.PI, 0); g.clip();
      g.clearRect(0,90,800,520); g.restore();
    }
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
      // Stagger the labels along the visible left side of each ring.
      const dx = Math.min(337,rr*0.89), dy = Math.sqrt(rr*rr-dx*dx) - (j===4 ? 49 : 0);
      g.fillStyle = '#010408';
      g.fillRect(x-dx-32,y-dy-15,64,30);
      text(String((j*r)/4),x-dx,y-dy,white,21);
    }
    g.setLineDash([16,12]);
    for (const bearing of [-30,0,30]) {
      g.beginPath();
      g.moveTo(x,y);
      g.lineTo(x+radius*Math.sin(bearing*deg),y-radius*Math.cos(bearing*deg));
      stroke(white);
    }
    g.setLineDash([]);
    if (!layer.visible) {
      const st = layer.status;
      g.fillStyle='#010308';
      g.fillRect(x-154,381,308,42);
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
    text(layer.groundTerrain ? 'TAWS RWY' : 'TAWS', layer.groundTerrain ? 588 : 552, 44, blue, 25);
    text(r + ' NM', 99, 44, white, 25);
    const gs = read('GROUND VELOCITY', 'knots');
    if (Number.isFinite(gs)) text('GS ' + Math.round(gs), 92, 703, '#60f082');
    text('TERR REL', 689, 703, blue);
    g.restore();
    return;
  }
  if (mode === 10) {
    const panel = panelState(read, side);
    const { y, radius, arc } = wxScope;
    const live = layer.visible && !panel.off && !panel.test;
    const cyan = '#00ffff';
    // The diagnostic spans the full width of the display. Live imagery is
    // clipped to exactly the angular scan requested from the native radar.
    const span = panel.test ? Math.PI : arc;
    const start = -(Math.PI + span) / 2, end = (span - Math.PI) / 2;
    if (panel.test) bandTest(g, y, radius, span, panel.ground);
    g.save();
    g.translate(400, y);
    g.textBaseline = 'middle';
    if (live) {
      g.save();
      g.beginPath();
      g.moveTo(0, 0);
      g.arc(0, 0, radius, start, end);
      g.clip();
      g.clearRect(-400, -radius, 800, radius);
      g.restore();
    }
    function stroke() {
      g.strokeStyle = 'rgba(0,0,0,.7)';
      g.lineWidth = 4;
      g.stroke();
      g.strokeStyle = white;
      g.lineWidth = 2;
      g.stroke();
    }
    // White 30-degree azimuth lines and quarter-scale range marks.
    g.setLineDash([17, 10]);
    g.beginPath();
    for (const angle of [-Math.PI / 6, 0, Math.PI / 6]) {
      g.moveTo(0, 0);
      g.lineTo(radius * Math.sin(angle), -radius * Math.cos(angle));
    }
    stroke();
    for (let i = 1; i <= 4; i++) {
      if (i === 4) g.setLineDash([]);
      const distance = radius * i / 4;
      g.beginPath();
      g.arc(0, 0, distance, start, end);
      stroke();
      const label = String((r * i) / 4);
      const x = Math.max(-385 + 7 * label.length, -distance / 2 - 12 - 6 * label.length);
      const yLabel = -distance * Math.sqrt(.75) + 15;
      g.fillStyle = '#010308';
      g.fillRect(x - 7 * label.length - 2, yLabel - 13, 14 * label.length + 4, 26);
      text(label, x, yLabel, white, 22);
    }
    g.beginPath();
    g.moveTo(-12, -22);
    g.lineTo(0, 0);
    g.lineTo(12, -22);
    stroke();
    if (!panel.off && !panel.test && !live) {
      const status = layer.status === 'STALE' ? 'STALE' :
        ['WAIT', 'BINDING', 'LOADING'].includes(layer.status) ? 'WAIT' : 'UNAVAILABLE';
      const warning = (panel.ground ? panel.label : 'WX') + ' ' + status;
      g.fillStyle = '#010308';
      g.fillRect(-132, -246, 264, 32);
      text(warning, 0, -230, amber);
    }
    g.restore();

    g.save();
    g.textBaseline = 'middle';
    const heading = ((Math.round(hdg) % 360) + 360) % 360 || 360;
    g.fillStyle = '#010308';
    g.fillRect(341, 47, 150, 50);
    g.strokeStyle = white;
    g.lineWidth = 2;
    g.strokeRect(346, 50, 108, 44);
    text(Number.isFinite(hdg) ? ('00' + heading).slice(-3) : '---', 400, 73, '#00ff00', 39);
    text('M', 474, 73, white, 23);
    text(panel.label, 686, 35, panel.off ? amber : cyan, 28);
    if (live && !panel.ground) {
      // Legend mirrors the native precipitation bins in rrWxPalette.
      ['#39df24', '#ffe712', '#fa2418'].forEach((color, i) => {
        g.fillStyle = color;
        g.fillRect(21, 408 + i * 20, 21, 20);
      });
    }
    if (!panel.off && !panel.test) {
      const gs = read('GROUND VELOCITY', 'knots');
      if (Number.isFinite(gs)) text('GS ' + Math.round(gs), 84, 730);
      text('TILT ' + panel.tilt, 244, 730, cyan, 20);
      if (panel.ground) text('MSL MAP', 687, 67, cyan, 18);
      if ([1, 2].includes(read('L:RR17_' + side + '_BCN', 'number')))
        text('BCN NO DATA', 115, 114, amber, 17);
      text('90 DEG ' + ['AUTO', 'HIGH', 'LOW'][panel.gain], 624, 730, cyan, 21);
    }
    g.restore();
    return;
  }

  if (mode !== 8) return;
  const tf = scope(read, side);
  g.save();
  g.beginPath();
  g.rect(12, 75, 776, 615);
  g.clip();
  g.translate(400, tf.y);
  g.strokeStyle = '#97aec4';
  g.lineWidth = 2;
  for (let i = 1; i <= 4; i++) {
    g.setLineDash(i === 4 ? [] : [16, 11]);
    g.beginPath();
    g.arc(0, 0, (tf.r * i) / 4, 0, 2 * Math.PI);
    g.stroke();
    text(String(tf.interval * i) + 'K', -40, (tf.pos === 2 ? 1 : -1) * (tf.r * i / 4 - 21), white, 18);
  }
  g.setLineDash([]);
  line(0, 20, 0, -26);
  line(-20, 0, 20, 0);
  line(-8, 12, 8, 12);
  for (let i = 0; i < 36; i++) {
    line(0, -tf.r, 0, -tf.r + (i % 3 ? 8 : 17));
    g.rotate(Math.PI / 18);
  }
  g.restore();
  text('TFC', 88, 45, blue);
  text(Number.isFinite(hdg) ? ('00' + (Math.round(hdg) % 360 || 360)).slice(-3) + ' M' : '---', 400, 45);
  text(tf.interval + ' KFT/DIV', 695, 45);
  const gs = read('GROUND VELOCITY', 'knots');
  if (Number.isFinite(gs)) text('GS ' + Math.round(gs), 100, 730);
}
