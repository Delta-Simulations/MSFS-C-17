import { rrBus } from '../shared/SimulatorBus';
import { installLegacyFacilities } from '../shared/LegacyFacilities';
import type { Coordinates, DisplayRoute, SimRead, Side } from '../shared/Types';
import { rrNavDisplay, rrNext } from '../shared/NavDisplay';
import { rrCenterData } from './CenterData';
import { rrProject } from './Projection';
import { rrVideo, wxMap } from './Controls';
import { rrClearPrediction, rrPredictionPath, rrPredictMotion } from './Predictor';
import { rr17Include } from '../shared/LoadScript';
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
function rrSamples(points: (Coordinates & { gap: boolean })[]) {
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
  nativeMap?: boolean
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
    wx = map && rrVideo(mode, read, side) === 'WX',
    forwardWx = !centered && wx;
  const hdg = read('PLANE HEADING DEGREES MAGNETIC', 'degrees'),
    trueH = read('PLANE HEADING DEGREES TRUE', 'degrees');
  const pos = { lat: read('PLANE LATITUDE', 'degrees'), lon: read('PLANE LONGITUDE', 'degrees') };
  const owner = g.canvas && typeof g.canvas === 'object' ? g.canvas.parentNode || g.canvas : g;
  if (!map || !Number.isFinite(hdg)) rrClearPrediction(owner);
  const motion = map && Number.isFinite(hdg) ? rrPredictMotion(owner, read, pos, trueH, Date.now()) : null;
  const gs = map ? (motion?.gs ?? NaN) : read('GPS GROUND SPEED', 'knots'),
    track = map ? (motion ? hdg + motion.track - trueH : NaN) : read('GPS GROUND MAGNETIC TRACK', 'degrees');
  const flag = (k) => read('L:RR17_' + side + '_' + k, 'Bool') === 1,
    range = [5, 10, 20, 40, 80, 160, 320][read('L:RR17_' + side + '_RANGE', 'enum')] || 20;
  const diff = (x) => ((x + 540) % 360) - 180,
    fmt = (v) => (Number.isFinite(v) ? ('00' + (Math.round((v + 360) % 360) % 360 || 360)).slice(-3) : '---');
  const x = 400,
    y = centered ? 380 : forwardWx ? wxMap.y : map ? 565 : 369,
    r = centered ? 292 : forwardWx ? wxMap.radius : map ? 476 : 235,
    span = centered ? 180 : forwardWx ? wxMap.degrees / 2 : map ? 45 : 180;
  function tx(s, a, b, c, size, align?) {
    g.fillStyle = c || white;
    g.font = 'bold ' + (size || 25) + 'px Consolas, monospace';
    g.textAlign = align || 'center';
    g.textBaseline = 'middle';
    if (wx && (c === white || c === green || c === cyan)) {
      g.save();
      g.lineWidth = 4;
      g.strokeStyle = '#010308';
      g.strokeText(String(s), a, b);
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
        return centered || (a >= 15 && a <= 785 && b <= 631);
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
      align: CanvasTextAlign = 'center'
    ) {
      g.font = 'bold ' + size + 'px Consolas, "Lucida Console", monospace';
      g.textAlign = align;
      g.strokeStyle = ink;
      g.lineWidth = 4;
      g.strokeText(s, a, b);
      g.fillStyle = color;
      g.fillText(s, a, b);
    }
    const valid = Number.isFinite(pos.lat) && Number.isFinite(pos.lon);
    if (valid && !nativeMap) {
      const step = range / 120,
        dx = step / Math.max(0.08, Math.cos(pos.lat * R));
      for (let j = -3; j <= 3; j++)
        for (let k = -3; k <= 3; k++) {
          const lat = Math.round(pos.lat / step) * step + j * step,
            lon = Math.round(pos.lon / dx) * dx + k * dx;
          if (Math.abs(lat) > 90) continue;
          const [u, v] = xy({ lat, lon });
          if (v < 85 || v > 655 || u < 50 || u > 750) continue;
          line(grey, 1.4, [u - 8, v, u + 8, v]);
          line(grey, 1.4, [u, v - 8, u, v + 8]);
          if (k === -1) label((lat < 0 ? 'S' : 'N') + Math.abs(lat).toFixed(2), u, v - 20, grey, 21);
          if (j === 1 && k !== -1)
            label((lon < 0 ? 'W' : 'E') + Math.abs(lon).toFixed(2), u, v - 20, grey, 21);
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
        25
      );
    g.restore();
    return;
  }
  const source = map ? null : rrNavDisplay(read, side, fmsNext);
  const gps = source ? source.gps : read('GPS DRIVES NAV1', 'Bool') === 1,
    rx = read('AUTOPILOT NAV SELECTED', 'number') === 2 ? 2 : 1;
  const obs = source
    ? source.course
    : gps
      ? read('GPS WP DESIRED TRACK', 'degrees')
      : read('NAV OBS:' + rx, 'degrees');
  const good = source
    ? source.valid
    : gps
      ? read('GPS IS ACTIVE WAY POINT', 'Bool') === 1
      : read('NAV HAS NAV:' + rx, 'Bool') === 1;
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
    tx('RNG ' + range, 48, 43, white, 25, 'left');
    if (flag('FPL')) tx('FPL', 48, 77, mag, 23, 'left');
    if (near && near.status) tx(near.status, 773, 26, warn, 18, 'right');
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
      const start = !outer && forwardWx ? 0 : (-90 - extent) * R;
      const end = !outer && forwardWx ? 2 * Math.PI : (extent - 90) * R;
      g.setLineDash(outer ? [] : forwardWx ? [9, 7] : [13, 10]);
      arc(x, y, radius, '#010308', outer ? 6 : 5, start, end);
      arc(x, y, radius, white, outer ? 3 : 2.5, start, end);
      if (!outer) {
        g.fillStyle = '#010308';
        const a = x - radius * Math.sin(extent * R),
          b = y - radius * Math.cos(extent * R);
        reserve(a, b, 31, 14);
        g.fillRect(a - 31, b - 14, 62, 28);
        tx(String((range * j) / 4), a, b, white, 21);
      }
    }
    g.restore();
  }
  if (!Number.isFinite(hdg)) {
    tx('HDG', 400, 340, warn, 40);
    return;
  }
  if (centered) {
    g.lineWidth = 2.5;
    g.strokeStyle = white;
    g.strokeRect(359, 39, 82, 36);
    tx(fmt(hdg), 400, 58, white, 30);
    line(white, 3, [400, 75, 400, y - r]);
  } else {
    box(fmt(hdg), 400, 40, 98);
    tx('M', 471, 42, white, 23);
    line(white, 3, [400, 62, 400, y - r + 13]);
  }
  if (source) {
    const dist = source.distance;
    box(dist !== null ? dist.toFixed(1) : '---', 111, 46, 133);
    tx('DIST', 111, 92, white, 23);
    box(good ? fmt(obs) : '---', 689, 46, 108);
    tx(gps ? 'DTK' : 'CRS', 689, 92, white, 23);
    arc(x, y, r, grey, 3, (-90 - span) * R, (span - 90) * R);
  }
  for (let i = 0; i < 360; i += 5) {
    const a = diff(i - hdg);
    if (Math.abs(a) > span) continue;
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
      if (forwardWx) line('#010308', 5, [0, -r, 0, -r + (i % 10 ? 11 : 22)]);
      line(white, 2.7, [0, -r, 0, -r + (i % 10 ? 11 : 22)]);
      if (!map && i % 30 === 0) tx(('0' + (i / 10 || 36)).slice(-2), 0, -r + 42, white, 26);
    });
  }
  const bug = read('AUTOPILOT HEADING LOCK DIR', 'degrees');
  if (Number.isFinite(bug))
    rotate(Math.max(-span, Math.min(span, diff(bug - hdg))), () =>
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
      ])
    );
  if (gs > 2 && Number.isFinite(track) && Math.abs(diff(track - hdg)) <= span)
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
    else g.rect(15, 90, 770, 541);
    g.clip();
    reserve(x, y, 32, 34);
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
          (p.kind === 'Vor' && !flag('NVAD'))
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
      if (wx) {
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
    if (!centered && gs > 2 && Number.isFinite(track)) {
      const a = diff(track - hdg);
      if (Math.abs(a) <= span) {
        const sn = Math.sin(a * R), cs = Math.cos(a * R);
        const u = x + sn * (r - 12), v = y - cs * (r - 12);
        line('#267338', 2, [x + sn * 26, y - cs * 26, u, v]);
      }
    }
    if (motion) {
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
      if (centered) return;
    }
    if (shown) {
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
      if (note) tx(note, 400, 652, route.status || route.state === 2 ? warn : mag, 23);
      if (route.points.length)
        tx(route.points[0].id + ' / ' + route.points[route.points.length - 1].id, 400, 698, mag, 21);
    } else tx('FLT PLN OFF', 400, 693, grey, 20);
  } else if (good && Number.isFinite(obs)) {
    rotate(obs - hdg, () => {
      const c = gps ? mag : green;
      line(c, 4, [0, -210, 0, -89]);
      line(c, 4, [-15, -177, 0, -205, 15, -177]);
      line(c, 4, [0, 89, 0, 210]);
      for (const j of [-2, -1, 1, 2]) arc(j * 43, 0, 5, white, 2);
      const raw = source && source.cdi;
      const fs = 127;
      if (raw !== null && Number.isFinite(raw) && fs > 0) {
        const off = Math.max(-1, Math.min(1, raw / fs)) * 86;
        line(c, 5, [off, -77, off, 77]);
      }
    });
  }
  if (!forwardWx) {
    line(white, 4, [x, y - 26, x, y + 25]);
    line(white, 4, [x - 24, y - 4, x + 24, y - 4]);
    line(white, 4, [x - 10, y + 19, x + 10, y + 19]);
  }
  const moving = gs > 2 && Number.isFinite(track);
  if (map && read('SIM ON GROUND', 'Bool') === 0 && Number.isFinite(trueH)) {
    const speed = read('AMBIENT WIND VELOCITY', 'knots');
    const from = read('AMBIENT WIND DIRECTION', 'degrees');
    if (Number.isFinite(speed) && speed >= 4 && Number.isFinite(from) && from >= 0 && from <= 360) {
      const relative = (from - trueH) * R;
      const component = (kts: number, horizontal: boolean) => {
        if (Math.abs(kts) < 4 || Math.abs(kts) > 299) return;
        const u = horizontal ? 128 : 48, v = 632, sign = Math.sign(kts);
        const dx = horizontal ? sign : 0, dy = horizontal ? 0 : sign;
        const p = u + dx * 10, q = v + dy * 10;
        line(green, 3, [u - dx * 10, v - dy * 10, p, q]);
        line(green, 3, [p - dx * 7 + dy * 7, q - dy * 7 + dx * 7, p, q,
          p - dx * 7 - dy * 7, q - dy * 7 - dx * 7]);
        tx(String(Math.round(Math.abs(kts))), u + 17, v, green, 22, 'left');
      };
      component(speed * Math.cos(relative), false);
      component(-speed * Math.sin(relative), true);
    }
  }
  tx('GS ' + (Number.isFinite(gs) && gs >= 0 ? Math.round(gs) : '---'), 38, 702, green, 26, 'left');
  const drift = moving ? Math.round(diff(track - hdg)) : NaN;
  const driftText = !moving ? '---' : map && drift ? Math.abs(drift) + (drift < 0 ? 'L' : 'R') : String(drift);
  tx('DA ' + driftText, 38, 666, map ? green : white, 23, 'left');
  if (source) {
    tx(source.name, 757, 658, source.supported ? (gps ? mag : green) : warn, 23, 'right');
    if (!source.supported) tx('NOT BUILT', 757, 691, warn, 22, 'right');
    else {
      tx(source.ident || '---', 757, 691, green, 25, 'right');
      tx('C ' + fmt(source.course), 757, 724, white, 22, 'right');
    }
    return;
  }
  // Do not couple the MAP to the compass selector, or pair a fresh FMS
  // waypoint with a stale native GPS distance. rrNext validates the heartbeat.
  const radio = !gps && good;
  const mission = !radio && route.source === 5 && route.state === 2 ? fmsNext : '';
  const fmsGps = route.source === 5 && read('L:RR17_D1_5_GUIDE', 'number') === 1;
  const gpsId = gps && good && !fmsGps ? String(read('GPS WP NEXT ID', 'string') || '').trim() : '';
  const coupled = gps && (fmsGps || gpsId === mission);
  const sourceName = mission
    ? coupled
      ? 'GPS MSN'
      : 'MSN'
    : gps
      ? 'GPS'
      : radio
        ? (read('NAV HAS LOCALIZER:' + rx, 'Bool') === 1 ? 'LOC ' : 'VOR ') + rx
        : '---';
  const id = mission || gpsId || (radio ? read('NAV IDENT:' + rx, 'string') : '');
  const miles = mission
    ? read('L:RR17_D1_5_NEXTDIST', 'number')
    : gpsId
      ? read('GPS WP DISTANCE', 'nautical miles')
      : radio && read('NAV HAS DME:' + rx, 'Bool') === 1
        ? read('NAV DME:' + rx, 'nautical miles')
        : null;
  // Use the selected waypoint's distance and measured ground speed only.
  // A radio DME, stale GPS fix or stationary aircraft has no waypoint ETE.
  const timed = !!(mission || gpsId);
  const validDistance = Number.isFinite(miles) && miles >= 0;
  const seconds = timed && validDistance && Number.isFinite(gs) && gs >= 15 ? Math.round(miles * 3600 / gs) : NaN;
  const pad = (n: number) => ('0' + n).slice(-2);
  const short = seconds < 60;
  const ete = short ? '0M' + pad(seconds) : seconds < 360000
    ? Math.floor(seconds / 3600) + ':' + pad(Math.floor(seconds / 60) % 60)
    : '---';
  tx(sourceName, 760, 614, green, 23, 'right');
  tx(id || '---', 760, 644, green, 25, 'right');
  tx('T ' + (moving ? fmt(track) : '---'), 760, 674, green, 23, 'right');
  tx(
    'D ' + (validDistance ? miles.toFixed(1) + ' NM' : '---'),
    760,
    704,
    green,
    23,
    'right'
  );
  if (timed) {
    const color = seconds < 120 ? warn : green;
    tx('T ' + ete, 760, 734, color, 23, 'right');
    if (short) {
      g.strokeStyle = color;
      g.lineWidth = 2;
      g.strokeRect(702, 720, 62, 28);
    }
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
        (((f.lon - lon + 540) % 360) - 180) * 60 * Math.cos((lat * Math.PI) / 180)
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
        })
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
      })
    );
    out.airways = [];
    for (const e of edges.values())
      if (nodes.has(e.b)) out.airways.push({ a: nodes.get(e.a).f, b: nodes.get(e.b).f, name: e.name });
    return out;
  }
  return (read, side, now) => {
    const m = read('L:MFDX' + (side === 'P' ? 2 : 3) + ' MAP mode', 'enum'),
      kinds: string[] = [];
    if (m === 0 || m === 2) kinds.push('Airport');
    if (read('L:RR17_' + side + '_NVAD', 'Bool') === 1) kinds.push('Vor', 'Ndb');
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
          }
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
