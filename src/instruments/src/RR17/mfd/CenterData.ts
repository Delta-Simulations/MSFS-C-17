import type { DisplayRoute, SimRead } from '../shared/Types';

// Compact data outside the compass rose. Use only a matching distance, fix
// and cross track source. Time estimates are to the active waypoint, in UTC.
export function rrCenterData(
  g: CanvasRenderingContext2D,
  read: SimRead,
  route: DisplayRoute,
  next: string,
  speed: number,
  range: number,
  show: boolean
) {
  const green = '#5af675',
    white = '#effaff',
    cyan = '#4ce4ed',
    amber = '#ffcc35';
  const val = (k: string) => read('L:RR17_D1_5_' + k, 'number');
  const fms = route.source === 5;
  const gps =
    !fms && read('GPS IS ACTIVE FLIGHT PLAN', 'Bool') === 1 && read('GPS IS ACTIVE WAY POINT', 'Bool') === 1;
  const id = fms
    ? next
    : gps
      ? String(read('GPS WP NEXT ID', 'string') || '')
          .trim()
          .slice(0, 7)
      : '';
  const distance = fms ? val('NEXTDIST') : read('GPS WP DISTANCE', 'nautical miles');
  const xtk = fms ? val('XTK') : read('GPS WP CROSS TRK', 'nautical miles');
  const ok = !!id && distance >= 0 && Number.isFinite(distance);
  const utc = read('E:ZULU TIME', 'seconds');
  const pad = (v: number) => ('0' + Math.floor(v)).slice(-2);
  const hms = (sec: number) => pad((sec / 3600) % 24) + ':' + pad((sec / 60) % 60) + ':' + pad(sec % 60);
  const text = (s: string, x: number, y: number, c: string, align: CanvasTextAlign = 'left', size = 21) => {
    g.fillStyle = c;
    g.font = 'bold ' + size + 'px Consolas, monospace';
    g.textAlign = align;
    g.textBaseline = 'middle';
    g.fillText(s, x, y);
  };
  g.save();
  const info = (k: string, v: string, y: number) => {
    text(k, 24, y, green);
    text(v, 87, y, white);
  };
  if (ok) {
    text(id, 24, 20, green);
    text(distance.toFixed(1) + ' NM', 126, 20, white);
    if (Number.isFinite(speed) && speed >= 15) {
      const seconds = (distance * 3600) / speed;
      if (Number.isFinite(utc)) info('ETA', hms(utc + seconds) + 'Z', 45);
      if (seconds < 86400) info('TTG', hms(seconds), 70);
    }
    if (Number.isFinite(xtk)) {
      text('XTK', 298, 19, green);
      text((xtk > 0 ? '+' : '') + xtk.toFixed(2) + ' NM', 353, 19, white);
    }
  } else if (route.status || (fms && val('SUSP') === 1)) {
    text(route.status || 'SUSP', 24, 20, amber);
  } else if (!route.points.length) text('NO FPL', 24, 20, green);
  if (Number.isFinite(speed)) info('GS', String(Math.round(speed)), 95);
  if (Number.isFinite(utc)) text(hms(utc) + 'Z', 774, 20, white, 'right');
  text('RNG', 25, 735, green);
  text(range + ' NM', 88, 735, white);
  const agl = read('RADIO HEIGHT', 'feet');
  if (Number.isFinite(agl) && agl >= 0 && agl <= 99999) {
    text('AGL', 773, 661, green, 'right');
    text(String(Math.round(agl)), 773, 685, white, 'right');
  }
  for (const n of [1, 2]) {
    const freq = read('NAV ACTIVE FREQUENCY:' + n, 'MHz');
    if (!(freq >= 108 && freq < 118)) continue;
    const x = 615 + (n - 1) * 112;
    const has = read('NAV HAS NAV:' + n, 'Bool') === 1;
    const ident = has
      ? String(read('NAV IDENT:' + n, 'string') || '')
          .trim()
          .slice(0, 4)
      : '';
    text('V' + n + (ident ? ' ' + ident : ''), x, 711, green, 'center', 20);
    text(freq.toFixed(2), x, 737, white, 'center', 20);
  }
  const status = !show ? 'FPL OFF' : route.status || (route.state === 3 ? 'PREVIEW' : '');
  if (status) text(status, 378, 725, amber, 'center', 20);
  else if (route.points.length > 1)
    text(route.points[0].id + ' / ' + route.points[route.points.length - 1].id, 378, 725, cyan, 'center', 20);
  g.restore();
}
