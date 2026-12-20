import { rrBus } from '../shared/SimulatorBus';
import { installLegacyFacilities } from '../shared/LegacyFacilities';
import type { Coordinates, DisplayRoute, SimRead, Side } from '../shared/Types';
import { rrNavDisplay, rrNext } from '../shared/NavDisplay';
import { rrCenterData } from './CenterData';
import { rrProject } from './Projection';
import { obstacles, drawObstacles } from './Obstacles';
import { rrVideo, wxMap } from './Controls';
import { rrClearPrediction, rrPredictionPath, rrPredictMotion } from './Predictor';
import { rr17Include } from '../shared/LoadScript';
// TO 1C-17A-1, Fig. 1-182. The CDU also has a binary NVAD selector.
// Keep it as the master so a cached nearest-search result cannot re-enable a layer.
function stationOptions(read: SimRead, side: Side) {
  const key = 'L:RR17_' + side + '_';
  const mode = read(key + 'NVAD_MODE', 'number');
  const on = read(key + 'NVAD', 'Bool') === 1;
  const apt = read('L:MFDX' + (side === 'P' ? 2 : 3) + ' MAP mode', 'enum');
  return { Airport: apt === 0 || apt === 2, Vor: on && mode !== 3, Ndb: on && mode !== 1 };
}
function rrMod(read: SimRead, route: DisplayRoute) {
  const v = (k) => read('L:RR17_D1_5_MOD' + k, 'number'),
    n = v('N'),
    id = v('REV');
  if (route.source !== 5 || !Number.isInteger(n) || n < 2 || n > 512 || !id) return null;
  if (route.modId === id) return route.modified;
  const list: { lat: number; lon: number; gap: boolean }[] = [];
  for (let i = 0; i < n; i++) {
    const lat = v(i + 'A'),
      lon = v(i + 'B');
    if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180)
      return null;
    list.push({ lat, lon, gap: !!v(i + 'G') });
  }
  if (n !== v('N') || id !== v('REV')) return null;
  route.modId = id;
  return (route.modified = rrSamples(list));
}
function rrActive(read: SimRead, route: DisplayRoute) {
  if (
    route.state !== 2 ||
    read('GPS IS ACTIVE FLIGHT PLAN', 'Bool') !== 1 ||
    read('GPS IS ACTIVE WAY POINT', 'Bool') !== 1 ||
    read('GPS IS DIRECTTO FLIGHTPLAN', 'Bool') !== 0 ||
    read('GPS IS APPROACH ACTIVE', 'Bool') !== 0
  )
    return -1;
  const name = read('GPS WP NEXT ID', 'string'),
    lat = read('GPS WP NEXT LAT', 'degrees'),
    lon = read('GPS WP NEXT LON', 'degrees');
  if (!name || !Number.isFinite(lat) || !Number.isFinite(lon)) return -1;
  const hits: number[] = [];
  route.points.forEach((p, i) => {
    if (i && p.id === name && Math.abs(p.lat - lat) < 0.001 && Math.abs(p.lon - lon) < 0.001) hits.push(i);
  });
  return hits.length === 1 &&
    read('GPS FLIGHT PLAN WP COUNT', 'number') === route.points.length &&
    read('GPS FLIGHT PLAN WP INDEX', 'number') === hits[0]
    ? hits[0]
    : -1;
}
// Sample great circles so legs that cross the date line stay on the correct side of the plane.
export function rrSamples(points: (Coordinates & { gap: boolean })[]) {
  const result: ({ lat: number; lon: number } | null)[] = [],
    r = Math.PI / 180;
  function vec(p) {
    const a = p.lat * r,
      b = p.lon * r;
    return [Math.cos(a) * Math.cos(b), Math.cos(a) * Math.sin(b), Math.sin(a)];
  }
  for (let i = 1; i < points.length; i++) {
    if (points[i].gap) {
      result.push(null);
      continue;
    }
    const a = vec(points[i - 1]),
      b = vec(points[i]);
    const angle = Math.acos(Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2])));
    if (angle > Math.PI - 0.0001) {
      result.push(null);
      continue;
    }
    const n = Math.max(1, Math.ceil((angle * 3440.065) / 20));
    result.push(points[i - 1]);
    for (let j = 1; j < n; j++) {
      const f = Math.sin(angle * (1 - j / n)),
        g = Math.sin((angle * j) / n),
        v = a.map((x, k) => x * f + b[k] * g);
      result.push({ lat: Math.atan2(v[2], Math.hypot(v[0], v[1])) / r, lon: Math.atan2(v[1], v[0]) / r });
    }
    result.push(points[i]);
  }
  return result;
}
export function rrNav(
  g: CanvasRenderingContext2D,
  mode: number,
  read: SimRead,
  side: Side,
  route: DisplayRoute,
  near: Nearby,
  nativeMap?: boolean,
  secondary?: DisplayRoute,
) {
  const fmsNext = rrNext(read);
  const white = '#f3f6ff',
    grey = '#929eab',
    green = '#51ff76',
    cyan = '#26e9ff',
    mag = '#ff51fa',
    warn = '#ffd654';
  const R = Math.PI / 180,
    centered = mode === 11,
    map = mode === 2 || centered,
    prefix = 'L:RR17_' + side + '_',
    aft = mode === 2 && read(prefix + 'MAP_POS', 'number') === 2,
    wx = map && !aft && rrVideo(mode, read, side) === 'WX',
    forwardWx = !centered && wx,
    video = map && (wx || !!nativeMap);
  const magnetic = read('PLANE HEADING DEGREES MAGNETIC', 'degrees'),
    trueH = read('PLANE HEADING DEGREES TRUE', 'degrees'),
    reference = read(prefix + 'HDG_REF', 'number'),
    useTrue = reference === 1 && Number.isFinite(trueH),
    hdg = useTrue ? trueH : magnetic,
    adjustment = useTrue && Number.isFinite(magnetic) ? trueH - magnetic : 0;
  // Compass labels follow the reference selector. Magnetic bugs and courses
  // retain their physical bearing; the actual AP and nav settings never change.
  const pos = { lat: read('PLANE LATITUDE', 'degrees'), lon: read('PLANE LONGITUDE', 'degrees') };
  const owner = g.canvas && typeof g.canvas === 'object' ? g.canvas.parentNode || g.canvas : g;
  if (!map || !Number.isFinite(hdg)) rrClearPrediction(owner);
  const motion = map && Number.isFinite(hdg) ? rrPredictMotion(owner, read, pos, trueH, Date.now()) : null;
  const gs = map ? (motion?.gs ?? NaN) : read('GPS GROUND SPEED', 'knots'),
    rawTrack = map ? NaN : read('GPS GROUND MAGNETIC TRACK', 'degrees'),
    track = map
      ? motion
        ? hdg + motion.track - trueH
        : NaN
      : Number.isFinite(rawTrack)
        ? rawTrack + adjustment
        : NaN;
  const flag = (k) => read('L:RR17_' + side + '_' + k, 'Bool') === 1,
    range = [5, 10, 20, 40, 80, 160, 320][read('L:RR17_' + side + '_RANGE', 'enum')] || 20;
  const diff = (x) => ((x + 540) % 360) - 180,
    fmt = (v) => (Number.isFinite(v) ? ('00' + (Math.round((v + 360) % 360) % 360 || 360)).slice(-3) : '---');
  const x = 400,
    y = aft ? 155 : centered ? 380 : forwardWx ? wxMap.y : map ? 565 : 362,
    r = centered ? 292 : forwardWx ? wxMap.radius : map ? 476 : 272,
    span = aft ? 90 : centered ? 180 : forwardWx ? wxMap.degrees / 2 : map ? 45 : 180;
  function tx(s, a, b, c, size, align?) {
    g.fillStyle = c || white;
    g.font = 'bold ' + (size || 25) + 'px Consolas, monospace';
    g.textAlign = align || 'center';
    g.textBaseline = 'middle';
    if (video) {
      g.save();
      g.lineWidth = 4;
      g.strokeStyle = '#010308';
      g.strokeText?.(String(s), a, b);
      g.restore();
    }
    g.fillText(s, a, b);
  }
  function line(c, w, p) {
    g.strokeStyle = c;
    g.lineWidth = w;
    g.beginPath();
    g.moveTo(p[0], p[1]);
    for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]);
    g.stroke();
  }
  function arc(a, b, rad, c, w, start?, end?) {
    g.strokeStyle = c;
    g.lineWidth = w;
    g.beginPath();
    g.arc(a, b, rad, start || 0, end === undefined ? Math.PI * 2 : end);
    g.stroke();
  }
  function box(str, a, b, width) {
    g.strokeStyle = map ? white : grey;
    g.lineWidth = 3;
    g.strokeRect(a - width / 2, b - 21, width, 42);
    tx(str, a, b, green, 35);
  }
  function drawMod(project) {
    const path = rrMod(read, route);
    if (!path) return;
    g.save();
    g.setLineDash([18, 6, 3, 6]);
    g.beginPath();
    let prev = null;
    for (const p of path) {
      if (!p) {
        prev = null;
        continue;
      }
      const a = project(p);
      if (!prev || Math.hypot(a[0] - prev[0], a[1] - prev[1]) > 1200) g.moveTo(a[0], a[1]);
      else g.lineTo(a[0], a[1]);
      prev = a;
    }
    g.strokeStyle = mag;
    g.lineWidth = 3;
    g.stroke();
    g.restore();
    tx('MOD', 723, 114, mag, 21);
  }
  function rotate(deg, fn) {
    g.save();
    g.translate(x, y);
    g.rotate(deg * R);
    fn();
    g.restore();
  }
  // Reserve actual text extents before the lower-priority station and airway
  // layer. Never force an overlapping fallback when all positions are taken.
  const occupied: number[][] = [];
  const reserve = (u: number, v: number, w: number, h: number) => {
    occupied.push([u - w, v - h, u + w, v + h]);
  };
  const free = (u: number, v: number, w: number, h: number) =>
    occupied.every(([l, t, r, b]) => u + w < l || u - w > r || v + h < t || v - h > b);
  // A route drawn above a VO label must remain readable, especially close
  // to a terminal. Reserve a narrow corridor only along visible segments.
  function protectLegs(project: (p: Coordinates) => number[], scale: number) {
    if (!vo.items.length || !flag('FPL')) return;
    const samples=route.samples || (route.samples=rrSamples(route.points));
    let previous: number[] | null=null;
    for(const pt of samples) {
      if(!pt) { previous=null; continue; }
      const end=project(pt), start=previous;
      previous=end;
      if(!start || Math.hypot(end[0]-start[0],end[1]-start[1])>35*scale ||
         Math.max(start[0],end[0])<0 || Math.min(start[0],end[0])>800 ||
         Math.max(start[1],end[1])<0 || Math.min(start[1],end[1])>760) continue;
      const dx=end[0]-start[0], dy=end[1]-start[1];
      const count=Math.ceil(Math.hypot(dx,dy)/14);
      for(let j=0;j<count;j++) {
        const u=start[0]+dx*j/count, v=start[1]+dy*j/count;
        if (u>=0 && u<=800 && v>=0 && v<=760) reserve(u,v,8,8);
      }
    }
  }
  function place(id: string, u: number, v: number, size: number, station = false) {
    g.font = 'bold ' + size + 'px Consolas, monospace';
    const w = (g.measureText?.(id)?.width || id.length * size * 0.64) / 2 + 4;
    const h = size / 2 + 3,
      gap = station ? 10 : 16;
    for (const offset of station ? [-10, 11] : [-15, 15, -45, 45, -75, 75]) {
      const b = v + offset;
      if (mode === 7 ? b < 66 || b > 687 : !centered && (b < 153 || b > 603)) continue;
      for (const sign of [1, -1]) {
        const a = u + sign * (gap + w);
        if (a - w < 18 || a + w > 782) continue;
        if (centered && Math.hypot(Math.abs(a - x) + w, Math.abs(b - y) + h) > r - 48) continue;
        if (!free(a, b, w, h)) continue;
        reserve(a, b, w, h);
        return [a, b];
      }
    }
    return null;
  }
  function waypoints(project: (p: Coordinates) => number[], size: number) {
    const fixes = route.points
      .filter((p) => !p.hidden)
      .map((p) => {
        const [a, b] = project(p);
        return { p, a, b, label: null as number[] | null };
      })
      .filter(({ a, b }) => {
        if (!Number.isFinite(a) || !Number.isFinite(b)) return false;
        if (mode === 7) return a >= 0 && a <= 800 && b >= 0 && b <= 760;
        if (Math.hypot(a - x, b - y) > r + 1e-6) return false;
        return centered || (a >= 15 && a <= 785 && b <= 631 && (!aft || b >= y));
      });
    for (const { a, b } of fixes) reserve(a, b, 14, 14);
    const next = route.source === 5 && route.state === 2 ? fmsNext : '';
    if (next) fixes.sort((a, b) => Number(b.p.id === next) - Number(a.p.id === next));
    const placed = new Map<string, number[]>();
    for (const f of fixes) {
      if (placed.size >= 64) break;
      const previous = placed.get(f.p.id);
      if (previous && Math.hypot(f.a - previous[0], f.b - previous[1]) < 24) continue;
      f.label = place(f.p.id, f.a, f.b, size);
      if (f.label) placed.set(f.p.id, [f.a, f.b]);
    }
    return fixes;
  }
  const stations = stationOptions(read, side);
  const declutter = flag('DCLT');
  const vo = (map || mode === 7) && !(wx && read('L:RR17_WX_TEST','Bool') === 1)
    ? obstacles(read,side,owner,range,Date.now()) : {items:[], missing:false};
  function onPlan(p: Station) {
    return route.points.some(
      (f) => f.id === p.id && Math.abs(f.lat - p.lat) < 0.002 && Math.abs(f.lon - p.lon) < 0.002,
    );
  }
  // Fig. 1-198 sheets 9/10. Use received radial and DME, falling back to
  // the matching database station if the receiver has bearing only.
  function courses(project: (p: Coordinates) => number[], unit: number) {
    for (const n of [1, 2]) {
      if (!flag('CRS' + n) || read('NAV HAS NAV:' + n, 'Bool') !== 1) continue;
      const course = read('NAV OBS:' + n, 'degrees');
      const radial = read('NAV RADIAL:' + n, 'degrees');
      const dme = read('NAV HAS DME:' + n, 'Bool') === 1 ? read('NAV DME:' + n, 'nautical miles') : null;
      const ident = read('NAV IDENT:' + n, 'string');
      const station = ident && near?.find((p) => p.kind === 'Vor' && p.id === ident);
      const axis = mode === 7 ? (Number.isFinite(trueH) ? trueH - magnetic : NaN) : -magnetic;
      if (!Number.isFinite(course) || !Number.isFinite(magnetic) || !Number.isFinite(axis)) continue;
      let u: number, v: number;
      if (Number.isFinite(dme) && dme > 0 && Number.isFinite(radial)) {
        const t = (radial + 180 + axis) * R;
        u = x + Math.sin(t) * dme * unit;
        v = (mode === 7 ? 380 : y) - Math.cos(t) * dme * unit;
      } else if (station) [u, v] = project(station);
      else continue;
      if (!Number.isFinite(u) || !Number.isFinite(v)) continue;
      g.save();
      g.translate(u, v);
      g.rotate((course + axis) * R);
      g.setLineDash(n === 1 ? [25, 10] : [10, 8]);
      line(white, 2, [0, -1800, 0, 1800]);
      g.setLineDash([]);
      line(white, 2, [-9, -30, 0, -46, 9, -30]);
      g.restore();
      g.strokeStyle = white;
      g.lineWidth = 2;
      g.strokeRect(u - 16, v - 13, 32, 26);
      tx('V' + n, u, v, white, 17);
      reserve(u, v, 18, 15);
    }
  }
  function deviation() {
    if (!flag('CDI') || !Number.isFinite(magnetic)) return;
    const nav = rrNavDisplay(read, side, fmsNext);
    const { course, cdi } = nav;
    if (nav.gps && (mission || owned) && (!mission || nav.ident !== mission)) return;
    if (!nav.valid || course === null || cdi === null || !Number.isFinite(cdi) || !Number.isFinite(course)) return;
    rotate(course - magnetic, () => {
      const c = mag;
      const off = Math.max(-1, Math.min(1, cdi / 127)) * 88;
      for (const i of [-2, -1, 1, 2]) arc(i * 44, 0, 4, white, 2);
      line(c, 3, [off, 54, off, -54]);
      line(c, 3, [off - 10, -39, off, -54, off + 10, -39]);
    });
  }
  // Draw only a resolved secondary route from this seat. Flag any missing data.
  const hasSecondary=!!secondary && secondary.points.length>1 && !declutter && flag('SEC_PLN');
  function showSecondary(project:(p:Coordinates)=>number[]){
    if(!secondary||!hasSecondary)return;
    g.save();
    g.strokeStyle=cyan;g.lineWidth=2.5;g.setLineDash([13,7]);g.beginPath();
    let connected=false;
    if(!secondary.samples)secondary.samples=rrSamples(secondary.points);
    for(const p of secondary.samples){
      if(!p){connected=false;continue;}
      const [a,b]=project(p);
      if(connected)g.lineTo(a,b);else g.moveTo(a,b);
      connected=true;
    }
    g.stroke();g.setLineDash([]);
    for(const p of secondary.points){
      const [a,b]=project(p);
      g.beginPath();g.arc(a,b,4,0,Math.PI*2);g.stroke();
    }
    g.restore();
  }
  function options() {
    const missing: string[] = [];
    const beacon = read(prefix + 'BCN', 'number');
    if (!declutter) {
      if (vo.missing) missing.push('VO');
      if (flag('TACT')) missing.push('TACT');
      if (flag('SEC_PLN') && !hasSecondary) missing.push('SEC PLN');
    }
    if (map && (beacon === 1 || beacon === 2)) missing.push('BCN');
    if (map && flag('RZ_TAC')) missing.push('RZ TAC');
    if (flag('TAC_CRS')) missing.push('TAC CRS');
    if (map && reference === 2) missing.push('GRID');
    if (map && reference === 1 && !useTrue) missing.push('TRUE');
    if (missing.length) {
      const note = 'NO DATA  ' + missing.join(' / ');
      const y0 = centered ? 642 : mode === 7 ? 681 : 614;
      g.save();
      const width = Math.min(428, 13 * note.length + 12);
      reserve(400, y0, width / 2, 12);
      g.fillStyle = '#010308';
      g.fillRect(400 - width / 2, y0 - 12, width, 24);
      tx(note, 400, y0, warn, Math.min(19, 600 / note.length));
      g.restore();
    }
  }
  if (mode === 7) {
    // This is a north-up map. Match the native image's center and radius.
    const cx = 400,
      cy = 380,
      scale = 360 / range,
      ink = '#05090f',
      show = flag('FPL');
    const xy = (p: Coordinates) => {
      const a = rrProject(pos, p, 0);
      return [cx + a[0] * scale, cy + a[1] * scale];
    };
    g.save();
    g.beginPath();
    g.rect(0, 0, 800, 760);
    g.clip();
    g.lineJoin = 'round';
    g.lineCap = 'round';
    g.textBaseline = 'middle';
    g.setLineDash([]);
    function label(
      s: string,
      a: number,
      b: number,
      color: string,
      size: number,
      align: CanvasTextAlign = 'center',
    ) {
      g.font = 'bold ' + size + 'px Consolas, "Lucida Console", monospace';
      g.textAlign = align;
      g.strokeStyle = ink;
      g.lineWidth = 4;
      g.strokeText(s, a, b);
      g.fillStyle = color;
      g.fillText(s, a, b);
    }
    const valid = Number.isFinite(pos.lat) && Number.isFinite(pos.lon) &&
      Math.abs(pos.lat) <= 90 && Math.abs(pos.lon) <= 180;
    const grid: [string, number, number][] = [];
    // Fig. 1-199. Coordinates are also needed with the native MSL image.
    if (valid) {
      const step = range / 120,
        dx = step / Math.max(0.08, Math.cos(pos.lat * R));
      for (let j = -3; j <= 3; j++)
        for (let k = -3; k <= 3; k++) {
          const lat = Math.round(pos.lat / step) * step + j * step,
            lon = Math.round(pos.lon / dx) * dx + k * dx;
          if (Math.abs(lat) > 90) continue;
          const [u, v] = xy({ lat, lon });
          if (v < 85 || v > 655 || u < 50 || u > 750) continue;
          if (nativeMap) {
            line(ink, 4, [u - 8, v, u + 8, v]);
            line(ink, 4, [u, v - 8, u, v + 8]);
          }
          line(grey, 1.4, [u - 8, v, u + 8, v]);
          line(grey, 1.4, [u, v - 8, u, v + 8]);
          if (k === -1 || j === 1) {
            const coord = k === -1 ? lat : ((lon + 540) % 360) - 180;
            const cardinal = k === -1 ? (coord < 0 ? 'S' : 'N') : (coord < 0 ? 'W' : 'E');
            grid.push([cardinal + Math.abs(coord).toFixed(2), u, v - 20]);
          }
        }
    }
    if (valid && show) {
      // Break at discontinuities. Stroke the same path twice to preserve contrast on terrain.
      const trace = (points: (Coordinates | null)[], dash: number[]) => {
        g.setLineDash(dash);
        g.beginPath();
        let prev: number[] | null = null;
        for (const p of points) {
          if (!p) {
            prev = null;
            continue;
          }
          const a = xy(p);
          if (!a.every(Number.isFinite)) {
            prev = null;
            continue;
          }
          if (!prev || Math.hypot(a[0] - prev[0], a[1] - prev[1]) > 35 * scale) g.moveTo(a[0], a[1]);
          else g.lineTo(a[0], a[1]);
          prev = a;
        }
        g.strokeStyle = ink;
        g.lineWidth = 6;
        g.stroke();
        g.strokeStyle = mag;
        g.lineWidth = 3.5;
        g.stroke();
        g.setLineDash([]);
      };
      if (!route.samples) route.samples = rrSamples(route.points);
      trace(route.samples, route.state === 2 ? [] : [13, 5, 3, 5]);
      const modified = rrMod(read, route);
      if (modified) trace(modified, [18, 6, 3, 6]);
      reserve(cx, cy, 28, 35);
      for (const { p, a, b, label: spot } of waypoints(xy, 24)) {
        arc(a, b, 6, ink, 6);
        arc(a, b, 6, mag, 3);
        if (spot) label(p.id, spot[0], spot[1], white, 24);
      }
      if (modified) label('MOD', 775, 728, mag, 25, 'right');
    }
    if (valid) {courses(xy, scale);showSecondary(xy);}
    if (valid && near && !declutter) {
      reserve(cx, cy, 28, 35);
      for (const p of near) {
        if (!stations[p.kind] || onPlan(p)) continue;
        const [u, v] = xy(p);
        if (!(u > 20 && u < 780 && v > 73 && v < 655) || !free(u, v, 10, 10)) continue;
        const color = p.kind === 'Airport' ? cyan : green;
        arc(u, v, 7, ink, 5);
        arc(u, v, 7, color, 2);
        if (p.kind === 'Ndb') arc(u, v, 3, color, 1);
        if (p.kind === 'Airport') line(color, 2, [u - 5, v + 5, u + 5, v - 5]);
        reserve(u, v, 8, 8);
        const pt = place(p.id, u, v, 18, true);
        if (pt) label(p.id, pt[0], pt[1], color, 18);
      }
    }
    reserve(cx, cy, 28, 35);
    for (const [name, u, v] of grid) {
      if (!free(u, v, 55, 13)) continue;
      reserve(u, v, 55, 13);
      label(name, u, v, grey, 21);
    }
    options();
    if (valid) protectLegs(xy,scale);
    if (valid) drawObstacles(g,vo,flag('DATA'),xy,
      (u,v) => u>20 && u<780 && v>80 && v<650,free,reserve);
    if (valid) {
      g.save();
      g.translate(cx, cy);
      if (Number.isFinite(trueH)) {
        g.rotate(trueH * R);
        const ship = [0, -21, -13, 14, 0, 8, 13, 14, 0, -21];
        line(ink, 7, ship);
        line(white, 3.5, ship);
      } else {
        arc(0, 0, 6, ink, 7);
        arc(0, 0, 6, white, 3);
        label('HDG', 0, -25, warn, 23);
      }
      g.restore();
    } else label('POS', cx, cy, warn, 30);
    label('ROUTE CHART', 25, 33, white, 27, 'left');
    label('N UP', cx, 33, cyan, 26);
    label(range + ' NM', 775, 33, white, 27, 'right');
    if (valid)
      label(
        !show
          ? 'FPL OFF'
          : route.status || (!route.points.length ? 'NO CDU PLAN' : route.state === 2 ? 'ACTIVE' : 'PREVIEW'),
        cx,
        728,
        show && route.state === 2 ? mag : warn,
        25,
      );
    g.restore();
    return;
  }
  // The MAP follows the coupled source. Its pilot/copilot NAV DISPLAY
  // selector controls COMPASS/PFD independently, plus the optional MAP CDI.
  const drives = read('GPS DRIVES NAV1', 'Bool') === 1;
  const receiver = read('AUTOPILOT NAV SELECTED', 'number') === 2 ? 2 : 1;
  const mission = map ? (route.source === 5 && route.state === 2 ? fmsNext : '') : fmsNext;
  const owned = (!map || route.source === 5) && read('L:RR17_D1_5_GUIDE', 'number') === 1;
  const mapGps = drives || (!!mission && read('NAV HAS NAV:' + receiver, 'Bool') !== 1);
  const mapRead: SimRead = (key, unit) =>
    key === prefix + 'NAV_DISPLAY' ? (mapGps ? 0 : receiver) :
      key === prefix + 'NAV_DISPLAY_SET' ? 1 : read(key, unit);
  const source = rrNavDisplay(map ? mapRead : read, side, mission);
  const gps = source.gps;
  // The source label is assigned by rrNavDisplay from the selected receiver.
  const rx = source.name === 'VOR 2' || source.name === 'LOC 2' ? 2 : 1;
  const radio = source.supported && !gps;
  const nativeId = gps && read('GPS IS ACTIVE WAY POINT', 'Bool') === 1
    ? String(read('GPS WP NEXT ID', 'string') || '').trim() : '';
  // The FMS heartbeat identifies the current leg. A GPS override may still
  // contain a previous fix after sequencing. Never reuse its guidance.
  const match = gps && !!nativeId && (mission ? nativeId === mission : !owned);
  const activeMission = gps && !!mission;
  const good = gps ? match : source.valid;
  const course = good ? source.course : null;
  const obs = course !== null && Number.isFinite(course) && Number.isFinite(magnetic) ? course + adjustment : NaN;
  const engaged = good && source.selected &&
    (read('AUTOPILOT NAV1 LOCK', 'Bool') === 1 ||
      (source.loc && read('AUTOPILOT APPROACH HOLD', 'Bool') === 1));
  const dataColor = engaged ? green : white;
  // Optional FMS accuracy source. Unset simulator L-vars are zero. A fresh,
  // valid pair of positive nautical-mile values is required for annunciation.
  const accuracy = 'L:RR17_D1_5_';
  const rnp = read(accuracy+'RNP_NM','number'), anp = read(accuracy+'ANP_NM','number');
  const age = Date.now() - (read(accuracy+'ACC_HI','number')*1000000 + read(accuracy+'ACC_LO','number'));
  const unable = gps && activeMission && Number.isFinite(rnp) && Number.isFinite(anp) &&
    rnp>0 && anp>rnp && age>=-500 && age<3000;
  if (unable && !map) tx('UNABLE RNP',400,700,warn,32);
  const distance = activeMission ? read('L:RR17_D1_5_NEXTDIST', 'number')
    : radio || match ? source.distance : null;
  const distText = (max: number) =>
    Number.isFinite(distance) && distance >= 0 && distance <= max ? distance.toFixed(1) : '---';
  if (centered) {
    rrCenterData(g, read, route, fmsNext, gs, range, flag('FPL'));
    if (near?.status) tx(near.status, 774, 75, warn, 19, 'right');
    if (flag('DCLT')) tx('DCLT', 774, 48, cyan, 20, 'right');
    g.save();
    for (let j = 1; j <= 5; j++) {
      const radius = (r * j) / 5;
      g.setLineDash(j === 5 ? [] : [5, 5]);
      arc(x, y, radius, '#021008', j === 5 ? 6 : 4);
      arc(x, y, radius, wx ? white : j === 5 ? green : '#48c764', j === 5 ? 3 : 2);
      if (j !== 5) {
        const a = x - radius * 0.68,
          b = y - radius * 0.733;
        const label = String((range * j) / 5);
        const w = label.length * 13 + 7;
        g.fillStyle = '#010308';
        g.fillRect(a - w / 2, b - 10, w, 20);
        reserve(a, b, w / 2, 12);
        tx(label, a, b, wx ? white : green, 19);
      }
    }
    g.restore();
  } else if (map) {
    tx('RNG ' + range, 38, 40, white, 25, 'left');
    if (flag('FPL')) tx('FPL', 48, 77, mag, 23, 'left');
    if (near?.status) tx(near.status, 774, 25, warn, 17, 'right');
    if (flag('DCLT')) tx('DCLT', 125, 77, cyan, 23, 'left');
    // Range geometry does not depend on radar returns, position or heading.
    // Outline each stroke to keep the rings readable against bright imagery.
    g.save();
    // WX MAP shows the complete dashed mid-range circle, including aft of
    // ownship. Only native returns inside the forward sector are exposed.
    for (let j = forwardWx ? 2 : 1; j <= 4; j += forwardWx ? 2 : 1) {
      const radius = (r * j) / 4,
        outer = j === 4;
      const extent = outer ? span : j === 3 ? 53 : 90;
      const start = aft ? 0 : !outer && forwardWx ? 0 : (-90 - extent) * R;
      const end = aft ? Math.PI : !outer && forwardWx ? 2 * Math.PI : (extent - 90) * R;
      g.setLineDash(outer ? [] : forwardWx ? [9, 7] : [13, 10]);
      arc(x, y, radius, '#010308', outer ? 6 : 5, start, end);
      arc(x, y, radius, white, outer ? 3 : 2.5, start, end);
      if (!outer) {
        g.fillStyle = '#010308';
        const a = x - radius * Math.sin((aft ? 45 : extent) * R),
          b = y + radius * (aft ? Math.SQRT1_2 : -Math.cos(extent * R));
        reserve(a, b, 31, 14);
        g.fillRect(a - 31, b - 14, 62, 28);
        tx(String((range * j) / 4), a, b, white, 21);
      }
    }
    g.restore();
  }
  if (map) options();
  if (!Number.isFinite(hdg)) {
    tx('HDG', 400, 340, warn, 40);
    return;
  }
  if (centered) {
    g.lineWidth = 2.5;
    g.strokeStyle = white;
    g.strokeRect(359, 39, 82, 36);
    tx(fmt(hdg), 400, 58, white, 30);
    if (useTrue) tx('T', 462, 58, white, 21);
    line(white, 3, [400, 75, 400, y - r]);
  } else {
    box(fmt(hdg), 400, 40, 98);
    tx(useTrue ? 'T' : 'M', 471, 42, white, 23);
    if (aft) tx('AFT', 302, 42, cyan, 23);
    else line(white, 3, [400, 62, 400, y - r + 13]);
  }
  if (!map) {
    if (radio || source.name === 'TAC') {
      box(distText(999.9), 122, 40, 142);
      tx('DIST', 122, 83, white, 25);
      box(fmt(obs), 678, 40, 104);
      tx('CRS', 678, 83, white, 25);
    }
    arc(x, y, r, '#c3ccd4', 3);
  }
  for (let i = 0; i < 360; i += 5) {
    const a = diff(i - hdg);
    if (aft || Math.abs(a) > span) continue;
    if (centered) {
      const sn = Math.sin(a * R),
        cos = Math.cos(a * R),
        d = r - (i % 10 ? 9 : 17);
      if (wx) line('#010308', 5, [x + sn * r, y - cos * r, x + sn * d, y - cos * d]);
      line(wx ? white : green, 2.5, [x + sn * r, y - cos * r, x + sn * d, y - cos * d]);
      if (i % 30 === 0) {
        const lbl = i % 90 === 0 ? 'NESW'[i / 90] : String(i / 10);
        tx(lbl, x + sn * (r - 33), y - cos * (r - 33), wx ? white : green, 24);
      }
      continue;
    }
    if (map && i % 30 === 0) {
      const u = x + Math.sin(a * R) * (r - 48);
      const v = y - Math.cos(a * R) * (r - 48);
      const label = i % 90 === 0 ? 'NESW'[i / 90] : String(i / 10);
      reserve(u, v, 23, 23);
      tx(label, u, v, white, 28);
    }
    rotate(a, () => {
      if (video) line('#010308', 5, [0, -r, 0, -r + (i % 10 ? 11 : 22)]);
      line(white, 2.7, [0, -r, 0, -r + (i % 10 ? 11 : 22)]);
      if (!map && i % 30 === 0) {
        const label = i % 90 === 0 ? 'NESW'[i / 90] : ('0' + i / 10).slice(-2);
        tx(label, 0, -r + 43, white, 28);
      }
    });
  }
  const bug = read('AUTOPILOT HEADING LOCK DIR', 'degrees');
  if (!aft && Number.isFinite(bug) && Number.isFinite(magnetic))
    rotate(Math.max(-span, Math.min(span, diff(bug - magnetic))), () =>
      line(read('AUTOPILOT HEADING LOCK', 'Bool') === 1 ? green : cyan, 4, [
        -17,
        -r - 14,
        -17,
        -r,
        -6,
        -r,
        0,
        -r - 7,
        6,
        -r,
        17,
        -r,
        17,
        -r - 14,
        -17,
        -r - 14,
      ]),
    );
  if (!aft && gs > 2 && Number.isFinite(track) && Math.abs(diff(track - hdg)) <= span)
    rotate(track - hdg, () => {
      line(green, 3, [-8, -r, 0, -r - 12, 8, -r, 0, -r + 12, -8, -r]);
    });
  if (map) {
    if (
      !Number.isFinite(pos.lat) ||
      !Number.isFinite(pos.lon) ||
      !Number.isFinite(trueH) ||
      Math.abs(pos.lat) > 90 ||
      Math.abs(pos.lon) > 180
    ) {
      tx('POS', 400, 365, warn, 32);
      return;
    }
    const loc = (p) => {
      const v = rrProject(pos, p, trueH);
      return [x + (v[0] * r) / range, y + (v[1] * r) / range];
    };
    g.save();
    g.beginPath();
    if (centered) g.arc(x, y, r - 2, 0, Math.PI * 2);
    else if (aft) {
      g.moveTo(x, y);
      g.arc(x, y, r, 0, Math.PI);
    } else g.rect(15, 90, 770, 541);
    g.clip();
    reserve(x, y, 32, 34);
    if (!centered) {
      reserve(754, 389, 23, 134);
      reserve(114, 580, 96, 36);
      reserve(695, 605, 90, 22);
      if (!aft && !forwardWx) reserve(212, 595, 182, 19);
    }
    courses(loc, r / range);
    showSecondary(loc);
    const shown = flag('FPL');
    const fixes = shown ? waypoints(loc, 22) : [];
    if (near && range <= 40 && flag('DATA') && !flag('DCLT')) {
      const names = new Set();
      for (const edge of near.airways || []) {
        const a = loc(edge.a),
          b = loc(edge.b);
        if (!a.concat(b).every(Number.isFinite)) continue;
        line('#496b88', 1.6, a.concat(b));
        const u = (a[0] + b[0]) / 2,
          v = (a[1] + b[1]) / 2;
        if (
          names.size >= 10 ||
          names.has(edge.name) ||
          u < 60 ||
          u > 735 ||
          v < 126 ||
          v > 580 ||
          Math.hypot(a[0] - b[0], a[1] - b[1]) < 55 ||
          !free(u, v, 35, 11)
        )
          continue;
        reserve(u, v, 35, 11);
        names.add(edge.name);
        tx(edge.name, u, v, '#98bed2', 16);
      }
    }
    if (near && !flag('DCLT'))
      for (const p of near) {
        if (
          (p.kind === 'Intersection' && (range > 40 || !flag('DATA'))) ||
          (p.kind !== 'Intersection' && (!stations[p.kind] || onPlan(p)))
        )
          continue;
        const v = loc(p);
        if (
          centered
            ? Math.hypot(v[0] - x, v[1] - y) > r - 20
            : v[0] < 20 || v[0] > 780 || v[1] < 115 || v[1] > 605
        )
          continue;
        if (!free(v[0], v[1], 8, 8)) continue;
        const c = p.kind === 'Airport' ? cyan : p.kind === 'Intersection' ? '#bcc7d9' : green;
        if (p.kind === 'Intersection' || p.kind === 'Vor') {
          const n = p.kind === 'Vor' ? 6 : 3;
          g.beginPath();
          for (let b = 0; b < n; b++) {
            const a = (b * 2 * Math.PI) / n - Math.PI / 2,
              x = v[0] + 7 * Math.cos(a),
              y = v[1] + 7 * Math.sin(a);
            if (b) g.lineTo(x, y);
            else g.moveTo(x, y);
          }
          g.closePath();
          g.strokeStyle = c;
          g.lineWidth = 2;
          g.stroke();
        } else {
          arc(v[0], v[1], 7, c, 2);
          if (p.kind === 'Ndb') arc(v[0], v[1], 3, c, 1);
        }
        if (centered && p.kind === 'Airport') line(c, 2, [v[0] - 5, v[1] + 5, v[0] + 5, v[1] - 5]);
        reserve(v[0], v[1], 8, 8);
        const placeName = place(p.id, v[0], v[1], 18, true);
        if (placeName) tx(p.id, placeName[0], placeName[1], c, 18);
      }
    protectLegs(loc,r/range);
    drawObstacles(g,vo,flag('DATA'),loc,(u,v) =>
      u>25 && u<775 && v>112 && v<600 && Math.hypot(u-x,v-y)<r-18 &&
      (centered || (aft ? v>=y : v<=y)),free,reserve);
    const active = route.source === 5 && route.state === 2 ? 0 : rrActive(read, route);
    if (shown && route.points.length) {
      if (!route.samples) route.samples = rrSamples(route.points);
      g.strokeStyle = mag;
      g.lineWidth = 4;
      g.beginPath();
      let last: number[] | null = null;
      for (const p of route.samples) {
        if (!p) {
          last = null;
          continue;
        }
        const v = loc(p);
        if (!last || Math.hypot(v[0] - last[0], v[1] - last[1]) > (r * 35) / range) g.moveTo(v[0], v[1]);
        else g.lineTo(v[0], v[1]);
        last = v;
      }
      if (active < 0) g.setLineDash(route.state === 3 ? [14, 10] : [25, 8, 4, 8]);
      if (video) {
        g.strokeStyle = '#010308';
        g.lineWidth = 8;
        g.stroke();
        g.strokeStyle = mag;
        g.lineWidth = 4;
      }
      g.stroke();
      g.setLineDash([]);
      drawMod(loc);
      for (const { p, a, b } of fixes) {
        g.save();
        g.translate(a, b);
        g.fillStyle = '#000';
        g.beginPath();
        g.arc(0, 0, 9, 0, 2 * Math.PI);
        g.fill();
        if (p.type === 1) arc(0, 0, 11, mag, 3);
        else if (p.type === 3) line(mag, 3, [-12, 0, -6, -10, 6, -10, 12, 0, 6, 10, -6, 10, -12, 0]);
        else line(mag, 3, [0, -13, 4, -4, 13, 0, 4, 4, 0, 13, -4, 4, -13, 0, -4, -4, 0, -13]);
        g.restore();
      }
      // A dark halo keeps the white identifiers legible over weather and terrain.
      for (const { p, label } of fixes) {
        if (!label) continue;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.font = 'bold 22px Consolas, monospace';
        g.lineWidth = 4;
        g.strokeStyle = '#010308';
        g.strokeText(p.id, label[0], label[1]);
        tx(p.id, label[0], label[1], white, 22);
      }
    }
    if (!centered && !aft && gs > 2 && Number.isFinite(track)) {
      const a = diff(track - hdg);
      if (Math.abs(a) <= span) {
        const sn = Math.sin(a * R),
          cs = Math.cos(a * R);
        const u = x + sn * (r - 12),
          v = y - cs * (r - 12);
        line('#267338', 2, [x + sn * 26, y - cs * 26, u, v]);
      }
    }
    if (motion && !aft && (flag('PFP') || !read('L:RR17_D2_INIT_' + side, 'number'))) {
      const path = rrPredictionPath(motion, trueH, range, r, x, y);
      const tip = path[path.length - 1];
      // Never enlarge the prediction just to clear the ownship at wide ranges.
      if (tip && Math.hypot(tip[0] - x, tip[1] - y) > (centered ? 20 : 30)) {
        g.save();
        g.beginPath();
        g.moveTo(x, y);
        g.arc(x, y, r, centered ? 0 : -Math.PI, centered ? 2 * Math.PI : 0);
        g.clip();
        g.setLineDash([]);
        g.lineCap = 'round';
        g.lineJoin = 'round';
        g.beginPath();
        g.moveTo(x, y);
        for (let i = 1; i < path.length; i++) g.lineTo(path[i][0], path[i][1]);
        g.strokeStyle = '#010308';
        g.lineWidth = 5;
        g.stroke();
        g.strokeStyle = cyan;
        g.lineWidth = 2.5;
        g.stroke();
        arc(tip[0], tip[1], 4, '#010308', 5);
        arc(tip[0], tip[1], 4, white, 2);
        g.restore();
      }
    }
    g.restore();
    if (centered || forwardWx) {
      // A small white aircraft keeps the track visible at tighter zooms.
      const points = [
        0, -16, 3, -13, 3, -5, 16, 1, 16, 4, 3, 2, 3, 10, 9, 13, 9, 15, 0, 13, -9, 15, -9, 13, -3, 10, -3, 2,
        -16, 4, -16, 1, -3, -5, -3, -13, 0, -16,
      ];
      g.save();
      g.translate(x, y);
      line('#010308', 4, points);
      g.fillStyle = white;
      g.fill();
      g.restore();
      if (centered) {
        deviation();
        if (unable) tx('UNABLE RNP',400,685,warn,27);
        return;
      }
    }
    if (unable) tx('UNABLE RNP',400,665,warn,32);
    else if (shown) {
      const note =
        route.status ||
        (active >= 0
          ? ''
          : route.state === 2
            ? 'CHECK GPS'
            : route.state === 3
              ? route.points.some((p) => p.gap)
                ? 'PREVIEW / GAPS'
                : 'PREVIEW'
              : 'PROVISIONAL');
      if (note) tx(note, 400, 650, route.status || route.state === 2 ? warn : mag, 23);
      if (route.points.length)
        tx(route.points[0].id + ' / ' + route.points[route.points.length - 1].id, 400, 683, mag, 21);
    } else tx('FLT PLN OFF', 400, 679, grey, 20);
  }
  // TO 1C-17A-1, Figs. 1-196 and 1-198. Bearing is independent of
  // selected course. NAV RADIAL is FROM the VOR, hence the reciprocal.
  if (radio && good && !source.loc && Number.isFinite(magnetic)) {
    const radial = read('NAV RADIAL:' + rx, 'degrees');
    if (Number.isFinite(radial) && radial >= 0 && radial <= 360) {
      for (const head of [true, false]) {
        const a = diff(radial + (head ? 180 : 0) - magnetic);
        if (aft ? Math.abs(a) < 90 : Math.abs(a) > span) continue;
        rotate(a, () => {
          const outer = map ? r - 74 : r - 32;
          const inner = map ? outer - 112 : 94;
          if (video) line('#010308', 7, [0, -outer, 0, -inner]);
          line(cyan, 3, [0, -outer, 0, -inner]);
          if (head) line(cyan, 3, [-10, -outer + 24, 0, -outer, 10, -outer + 24]);
          else line(cyan, 3, [-10, -outer, 0, -outer + 22, 10, -outer]);
        });
      }
    }
  }
  function warningFlag(u: number, v: number) {
    g.lineWidth = 2;
    g.strokeStyle = warn;
    g.strokeRect(u - 14, v - 10, 28, 20);
    line(warn, 2, [u - 14, v - 10, u, v + 10]);
    line(warn, 2, [u, v - 10, u + 14, v + 10]);
  }
  if (!aft && Number.isFinite(obs)) {
    const angle = diff(obs - hdg);
    rotate(Math.max(-span, Math.min(span, angle)), () => {
      const color = engaged ? green : cyan;
      line(color, 3, [0, -r - 10, 0, -r + 13]);
      line(color, 3, [-10, -r, 10, -r]);
      if (map) return;
      line(mag, 4, [0, -r + 12, 0, -92]);
      line(mag, 4, [0, 92, 0, r - 12]);
      g.beginPath();
      g.moveTo(-13, -147);
      g.lineTo(0, -178);
      g.lineTo(13, -147);
      g.fillStyle = mag;
      g.fill();
      for (const j of [-2, -1, 1, 2]) arc(j * 61, 0, 6, white, 2);
      if (source.cdi !== null && Number.isFinite(source.cdi)) {
        const off = Math.max(-1.1, Math.min(1.1, source.cdi / 127)) * 122;
        line(mag, 5, [off, -90, off, 90]);
      } else warningFlag(0, 52);
    });
  } else if (!map && radio && !good) warningFlag(x, y + 56);
  if (!forwardWx) {
    const half = map ? 24 : 31;
    for (const points of [
      [x, y - half, x, y + half + 4],
      [x - half, y - 4, x + half, y - 4],
      [x - 11, y + half - 2, x + 11, y + half - 2],
    ]) {
      if (video) line('#010308', 8, points);
      line(white, 4, points);
    }
  }
  if (map) deviation();

  // Keep the edge scales separate from the rotating MAP CDI. They use
  // the same full-scale values and glidepath polarity as the PFD.
  function edgeScale(vertical: boolean, value: number | null) {
    g.save();
    g.translate(vertical ? 754 : 400, vertical ? 389 : 731);
    if (vertical) g.rotate(Math.PI / 2);
    for (const n of [-2, -1, 1, 2]) {
      if (video) arc(n * 51, 0, 6, '#010308', 5);
      arc(n * 51, 0, 6, white, 2.5);
    }
    if (value !== null && Number.isFinite(value)) {
      g.strokeStyle = white;
      g.lineWidth = 2;
      g.strokeRect(-5, -10, 10, 20);
      const u = Math.max(-1.1, Math.min(1.1, value / (vertical ? 119 : 127))) * 102;
      const diamond = [u - 11, 0, u, -11, u + 11, 0, u, 11, u - 11, 0];
      if (video) line('#010308', 6, diamond);
      line(mag, 3, diamond);
    } else warningFlag(0, 0);
    g.restore();
  }
  if (map && (radio || activeMission || match)) edgeScale(false, good ? source.cdi : null);
  if (source.loc) edgeScale(true, good ? source.gsi : null);
  else if (match && drives && read('L:RR17_D1_5_GP_VALID', 'number') === 1) {
    const state = read('L:RR17_D1_5_GP_STATE', 'number');
    const dev = read('L:RR17_D1_5_GP_DEV', 'number');
    const scale = read('L:RR17_D1_5_GP_SCALE', 'number');
    if ([0, 1, 2].includes(state) && Number.isFinite(dev) && Number.isFinite(scale) && scale > 0 && Math.abs(dev) <= scale)
      edgeScale(true, -119 * dev / scale);
  }
  if (radio && good && Number.isFinite(obs)) {
    const sense = read('NAV TOFROM:' + rx, 'enum');
    if (sense === 1 || sense === 2) {
      const v = map ? 547 : 590;
      g.strokeStyle = '#c3ccd4';
      g.lineWidth = 2;
      g.strokeRect(30, v - 16, 86, 32);
      tx(sense === 1 ? 'TO' : 'FROM', 73, v, cyan, 23);
    }
  }
  const moving = Number.isFinite(gs) && gs > 2 && Number.isFinite(track);
  if (read('SIM ON GROUND', 'Bool') === 0 && Number.isFinite(trueH)) {
    const speed = read('AMBIENT WIND VELOCITY', 'knots');
    const from = read('AMBIENT WIND DIRECTION', 'degrees');
    if (Number.isFinite(speed) && speed >= 4 && Number.isFinite(from) && from >= 0 && from <= 360) {
      const relative = (from - trueH) * R;
      const component = (kts: number, horizontal: boolean) => {
        if (Math.abs(kts) < 4 || Math.abs(kts) > 299) return;
        const u = horizontal ? 138 : 48,
          v = 632,
          sign = Math.sign(kts);
        const dx = horizontal ? sign : 0,
          dy = horizontal ? 0 : sign;
        const p = u + dx * 10,
          q = v + dy * 10;
        line(green, 3, [u - dx * 10, v - dy * 10, p, q]);
        line(green, 3, [
          p - dx * 7 + dy * 7,
          q - dy * 7 + dx * 7,
          p,
          q,
          p - dx * 7 - dy * 7,
          q - dy * 7 - dx * 7,
        ]);
        tx(String(Math.round(Math.abs(kts))), u + 17, v, green, 22, 'left');
      };
      component(speed * Math.cos(relative), false);
      component(-speed * Math.sin(relative), true);
    }
  }
  const speed = Number.isFinite(gs) && gs >= 0 && Math.round(gs) <= 999 ? Math.round(gs) : '---';
  tx('GS ' + speed, 38, 702, green, 26, 'left');
  const drift = moving ? Math.round(diff(track - hdg)) : NaN;
  const driftText = !(Math.abs(drift) <= 90) ? '---' : drift ? Math.abs(drift) + (drift < 0 ? 'L' : 'R') : '0';
  tx('DA ' + driftText, 38, 666, green, 24, 'left');
  if (!source.supported) {
    tx(source.name, 760, 644, warn, 23, 'right');
    tx('NOT BUILT', 760, 674, warn, 22, 'right');
    return;
  }

  // Zone 6. Course is never inferred from measured ground track. A live
  // mission with no matching GPS leg may still supply its distance and ETE.
  const id = activeMission ? mission : radio || match ? source.ident : '';
  const name = radio ? source.name : activeMission ? (drives && (owned || match) ? 'GPS MSN' : 'MSN') : 'GPS';
  tx(name, 760, 614, dataColor, 23, 'right');
  tx(id || '---', 760, 644, dataColor, 24, 'right');
  tx('C ' + fmt(obs), 760, 674, dataColor, 24, 'right');
  tx('D ' + distText(9999.9), 760, 704, dataColor, 24, 'right');
  if (!gps || !id) return;
  const seconds = distText(9999.9) !== '---' && Number.isFinite(gs) && gs >= 15
    ? Math.round((distance * 3600) / gs) : NaN;
  if (seconds >= 20 * 3600) return;
  const pad = (n: number) => ('0' + n).slice(-2);
  const short = seconds < 60;
  const ete = short ? '0M' + pad(seconds)
    : Number.isFinite(seconds) ? Math.floor(seconds / 3600) + ':' + pad(Math.floor(seconds / 60) % 60) : '---';
  tx('T', 674, 734, dataColor, 23, 'right');
  tx(ete, 760, 734, seconds <= 120 ? warn : dataColor, 23, 'right');
  if (short) {
    g.strokeStyle = white;
    g.lineWidth = 2;
    g.strokeRect(699, 719, 66, 29);
  }
}
// Independent MFD instruments. All data reads are through the sim, never the EFB DOM.
type Station = { kind: string; id: string; lat: number; lon: number; type: number };
type Nearby = Station[] & { status?: string; airways?: { a: Station; b: Station; name: string }[] };
export function rrNearby() {
  let loader,
    bus,
    pending = false,
    next = 0,
    rows: Nearby = [],
    status = '',
    request = '';
  const sessions = {};
  async function scan(kinds, lat, lon, rng) {
    if (!window.rr17sdk) {
      if (!window.Avionics)
        try {
          await rr17Include(window, '/JS/Avionics.js');
        } catch (_) {}
      await rr17Include(window, '/Pages/VCockpit/Instruments/C17/RR_CENTER_01/C2SDK.js');
    }
    const sdk = window.rr17sdk;
    if (!loader) {
      if (window.rr17Sim2020) installLegacyFacilities(sdk);
      bus = rrBus(sdk);
      loader = new sdk.FacilityLoader(sdk.FacilityRepository.getRepository(bus));
    }
    await loader.awaitInitialization();
    const out: Nearby = [],
      nodes = new Map(),
      edges = new Map();
    const code = (i) => [i.type, i.region, i.airport, i.ident].join('/');
    const near = (f) =>
      Math.hypot(
        (f.lat - lat) * 60,
        (((f.lon - lon + 540) % 360) - 180) * 60 * Math.cos((lat * Math.PI) / 180),
      ) <= rng;
    for (const key of kinds) {
      const type = sdk.FacilitySearchType[key];
      if (!sessions[key])
        sessions[key] = {
          set: new Map(),
          search: await loader.startNearestSearchSessionWithIcaoStructs(type),
        };
      const q = sessions[key],
        change = await q.search.searchNearest(lat, lon, rng * 1852 * 1.14, key === 'Intersection' ? 24 : 10);
      for (const i of change.removed) q.set.delete(code(i));
      for (const i of change.added) q.set.set(code(i), i);
      await Promise.all(
        Array.from(q.set.values()).map(async (i: any) => {
          try {
            const f = await loader.getFacility(sdk.ICAO.getFacilityTypeFromValue(i), i);
            if (!f || !Number.isFinite(f.lat) || !Number.isFinite(f.lon) || !near(f)) return;
            out.push({ kind: key, id: i.ident, lat: f.lat, lon: f.lon, type });
            if ((key === 'Intersection' || key === 'Vor') && kinds.includes('Intersection')) {
              const q =
                key === 'Intersection' ? f : await loader.getFacility(sdk.FacilityType.Intersection, i);
              if (q) nodes.set(code(i), { i, f: q });
            }
          } catch (_) {
            status = 'PARTIAL NAV';
          }
        }),
      );
    }
    const missing = new Map();
    for (const [a, { f }] of nodes) {
      for (const route of f.routes || [])
        for (const q of [route.prevIcaoStruct, route.nextIcaoStruct]) {
          if (!q || !q.ident || !route.name || edges.size >= 36) continue;
          const b = code(q);
          if (a === b) continue;
          if (!nodes.has(b) && !missing.has(b)) {
            if (missing.size >= 16) continue;
            missing.set(b, q);
          }
          edges.set([a, b].sort().join('|') + '|' + route.name, { a, b, name: route.name });
        }
    }
    await Promise.all(
      Array.from(missing, async ([k, i]) => {
        try {
          const f = await loader.getFacility(sdk.FacilityType.Intersection, i);
          if (f && Number.isFinite(f.lat) && Number.isFinite(f.lon)) nodes.set(k, { i, f });
        } catch (_) {}
      }),
    );
    out.airways = [];
    for (const e of edges.values())
      if (nodes.has(e.b)) out.airways.push({ a: nodes.get(e.a).f, b: nodes.get(e.b).f, name: e.name });
    return out;
  }
  return (read, side, now) => {
    const selection = stationOptions(read, side);
    const kinds = Object.keys(selection).filter((k) => selection[k]);
    const data = read('L:RR17_' + side + '_DATA', 'Bool') === 1;
    if (read('L:RR17_' + side + '_DCLT', 'Bool') === 1) return [];
    const lat = read('PLANE LATITUDE', 'degrees'),
      lon = read('PLANE LONGITUDE', 'degrees'),
      range = [5, 10, 20, 40, 80, 160, 320][read('L:RR17_' + side + '_RANGE', 'enum')] || 20;
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) return [];
    if (data && range <= 40) {
      kinds.push('Intersection');
      if (!kinds.includes('Vor')) kinds.push('Vor');
    }
    if (!kinds.length) return [];
    const key = kinds.join() + range;
    if (!pending && (key !== request || now >= next)) {
      pending = true;
      next = now + 12000;
      status = '';
      if (key !== request) rows = [];
      request = key;
      let timer;
      Promise.race([
        scan(kinds, lat, lon, range),
        new Promise<never>((ok, bad) => {
          timer = setTimeout(() => bad(Error()), 10000);
        }),
      ])
        .then(
          (r) => {
            rows = r;
          },
          () => {
            rows = [];
            status = 'NAV DB N/A';
          },
        )
        .then(() => {
          clearTimeout(timer);
          pending = false;
        });
    }
    if (key !== request) return [];
    rows.status = status;
    return rows;
  };
}
// D2 display state. A zero slot means no selection, so an unset value is distinct from PFD.
// Physical button sends an absolute selection on both paths, never a relative advance.
