import type { SimRead } from './Types';

// The AFCS lever is a request. Only valid, independent inputs can clear its caution.
export function catIssue(read: SimRead, now = Date.now()): string {
  const yes = (k: string) => Number(read(k, 'Bool')) === 1;
  const nav = (n: number, field: string, unit: string) => read('NAV ' + field + ':' + n, unit);
  const stamp = Math.floor(now / 1000) % 1000000;
  function mode(n: number) {
    const live = read('L:RR17_D3_LIVE_' + n, 'number');
    if (!Number.isInteger(live) || live < 0 || live >= 1000000 || (stamp - live + 1000000) % 1000000 > 3)
      return 0;
    return read('L:RR17_D3_SHOWN_' + n, 'number');
  }
  const height = read('RADIO HEIGHT', 'feet');
  if (!Number.isFinite(height) || height < 0 || yes('PARTIAL PANEL ATTITUDE') || yes('PARTIAL PANEL HEADING'))
    return 'CHECK REF';
  let hz = 0,
    ident = '';
  for (const n of [1, 2]) {
    if (!yes('AUTOPILOT FLIGHT DIRECTOR ACTIVE:' + n)) return 'CHECK FD' + n;
    const key = 'L:RR17_' + (n === 1 ? 'P' : 'CP') + '_NAV_DISPLAY';
    const pos = read(key, 'number');
    if ((yes(key + '_SET') || pos) && pos !== n) return 'CHECK SRC' + n;
    const screens = [mode(n * 2 - 1), mode(n * 2)];
    if (!screens.includes(1) || !screens.some((v) => v === 2 || v === 3 || v === 12)) return 'CHECK DISP';
    const frequency = Math.round(nav(n, 'ACTIVE FREQUENCY', 'Hz'));
    const station = String(nav(n, 'IDENT', 'string') || '')
      .trim()
      .toUpperCase();
    if (
      !yes('NAV HAS NAV:' + n) ||
      !yes('NAV HAS LOCALIZER:' + n) ||
      !yes('NAV HAS GLIDE SLOPE:' + n) ||
      frequency < 108100000 ||
      frequency > 111950000 ||
      frequency % 50000 !== 0 ||
      Math.floor(frequency / 100000) % 2 !== 1 ||
      (n === 2 && (hz !== frequency || (ident && station && ident !== station)))
    )
      return 'CHECK NAV' + n;
    hz = frequency;
    ident = station;
  }
  if (yes('AUTOPILOT GLIDESLOPE ACTIVE') && !yes('AUTOPILOT APPROACH CAPTURED')) return 'CHECK LOC';
  return '';
}

const status = [
  '',
  'TUNING',
  'CHECK ILS',
  'CHECK AP',
  'CHECK NAV',
  'CHECK CAT',
  'CHECK APR',
  'APR ON',
  'CANCELED',
  'INTERCEPT',
];

export function ilsDisplay(read: SimRead) {
  const yes = (k: string) => Number(read(k, 'Bool')) === 1;
  const ap = (k: string) => yes('AUTOPILOT ' + k);
  const dual = yes('L:RR17_CAT_II');
  const rx = read('AUTOPILOT NAV SELECTED', 'number') === 2 ? 2 : 1;
  const localizer =
    read('GPS DRIVES NAV1', 'Bool') === 0 && yes('NAV HAS NAV:' + rx) && yes('NAV HAS LOCALIZER:' + rx);
  const captured = localizer && ap('APPROACH CAPTURED');
  const armed = localizer && !captured && (ap('APPROACH HOLD') || ap('APPROACH ARM'));
  const issue = dual ? catIssue(read) : '';
  const category = dual ? (issue ? 'NO CAT II' : 'CAT II') : localizer ? 'CAT I' : '';
  const code = read('L:RR17_D1_5_ILS_STATUS', 'number');
  const press = read('L:RR17_ILS_TIME', 'number'),
    now = read('E:SIMULATION TIME', 'seconds');
  const recent = Number.isFinite(press) && Number.isFinite(now) && now >= press && now - press < 10;
  return { rx, localizer, captured, armed, category, issue, code, notice: (recent && status[code]) || '' };
}
