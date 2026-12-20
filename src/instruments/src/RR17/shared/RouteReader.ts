import type { RouteCache, DisplayRoute, DisplayPoint, SimRead } from '../shared/Types';
// D1, ordinary sim navigation. C-17 FM figures 1-196 and 1-198.
// A short-lived committed slot prevents a partially updated route drawing as direct.
export function rrReadRoute(read: SimRead, mem: RouteCache, now: number, secondary?: 'P'|'CP'): DisplayRoute {
  const stamp = (k, name) => {
    const hi = read(k + name + 'HI', 'number'),
      lo = read(k + name, 'number');
    return Number.isInteger(hi) && hi > 0 && Number.isInteger(lo) && lo >= 0 && lo < 1000000
      ? hi * 1000000 + lo
      : 0;
  };
  let latest = 0,
    prefix = '',
    source = 0;
  for (let i = 1; i <= 5; i++) {
    if(secondary && (i===5 || i%2!==(secondary==='P'?1:0)))continue;
    const k = (secondary?'L:RR17_SEC_':'L:RR17_D1_') + i + '_',
      beat = stamp(k, 'BEAT');
    if (!beat || beat < now - 6000 || beat > now + 5000) continue;
    const serial = stamp(k, 'SERIAL');
    if (
      serial > 0 &&
      serial <= now + 5000 &&
      ((serial > latest && i !== 5) ||
        (i === 5 && (!source || serial >= latest || read(prefix + 'STATE', 'number') !== 2)))
    ) {
      latest = serial;
      prefix = k;
      source = i;
    }
  }
  if (!prefix) return { points: [], status: 'NO CDU PLAN' };
  const get = (k) => (k === 'COMMIT' || k === 'SERIAL' ? stamp(prefix, k) : read(prefix + k, 'number'));
  if (get('COMMIT') !== latest) return { points: [], status: 'RESOLVING' };
  const state = get('STATE'),
    n = get('N');
  if (!state) return { points: [], status: 'NO CDU PLAN' };
  const gap = { points: [], status: 'ROUTE GAP' };
  if (![1, 2, 3].includes(state) || !Number.isInteger(n) || n < 2 || n > (source === 5 ? 512 : 160))
    return gap;
  if (mem.value && mem.source === source && mem.serial === latest && state === mem.value.state)
    return mem.value;
  const points: DisplayPoint[] = [];
  for (let i = 0; i < n; i++) {
    const f = (j) => get('P' + i + '_' + j),
      lat = f(1),
      lon = f(2),
      type = f(3);
    let code = f(0),
      id = '';
    if (
      !Number.isSafeInteger(code) ||
      code <= 0 ||
      code >= Math.pow(37, 7) ||
      !Number.isFinite(lat) ||
      !Number.isFinite(lon) ||
      Math.abs(lat) > 90 ||
      Math.abs(lon) > 180
    )
      return gap;
    while (code) {
      const digit = code % 37;
      if (!digit) return gap;
      id = (digit - 1).toString(36).toUpperCase() + id;
      code = Math.floor(code / 37);
    }
    points.push({
      id,
      lat,
      lon,
      type: type % 10,
      gap: type >= 10,
      hidden: source === 5 && type % 10 === 9,
    });
  }
  if (get('SERIAL') !== latest || get('COMMIT') !== latest) return gap;
  mem.serial = latest;
  mem.source = source;
  return (mem.value = { state, points, source });
}
