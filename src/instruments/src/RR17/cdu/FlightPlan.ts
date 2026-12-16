import { rrNext } from '../shared/NavDisplay';
import type { SimRead } from '../shared/Types';

// NEXT and NEXTDIST describe the active LNAV leg. The CDU leg list can be
// unavailable during publication or show a pending MOD with different indices.
export function progressRows(read: SimRead, plan) {
  const get = (key: string) => read('L:RR17_D1_5_' + key, 'number');
  const stamp = (key: string) => get(key + 'HI') * 1000000 + get(key);
  const status = (message: string) => ({ next: [message, '', 'STATUS'], detail: [] });
  const target = (source: string, name: string, distance: number, offPath = false) => ({
    next: [
      name,
      Number.isFinite(distance) && distance >= 0 ? distance.toFixed(1) + ' NM' : 'NO DATA',
      source + ' NEXT',
      'DISTANCE',
    ],
    detail: offPath ? ['OFF PATH'] : [],
  });
  if (get('STATE') === 2) {
    const age = Date.now() - stamp('BEAT');
    if (!Number.isFinite(age) || age > 6000 || age < -5000) return status('FMS STALE');
    const serial = stamp('SERIAL');
    if (!(serial > 0) || stamp('COMMIT') !== serial) return status('FMS UPDATING');
    const index = get('LEG');
    const legs = plan && !plan.mod && plan.serial === serial ? plan.legs : null;
    const last = legs && legs.length && index === legs.length;
    if (get('SUSP') === 1 && get('RW_TRACK') !== 1) return status(last ? 'END / SUSP' : 'SUSPENDED');
    if (get('TRACK') !== 1) {
      if (legs && legs.length && index > legs.length) return status('END OF PLAN');
      return status('NO TRACK');
    }
    const name = rrNext(read);
    const distance = get('NEXTDIST');
    const offPath = Math.abs(get('XTK')) > 5;
    if (stamp('COMMIT') !== serial || stamp('SERIAL') !== serial) return status('FMS UPDATING');
    return name ? target('FMS', name, distance, offPath) : status('NO FIX ID');
  }
  // Native GPS direct-to can have a valid waypoint without a full flight plan.
  const active = read('GPS IS ACTIVE WAY POINT', 'Bool') === 1;
  const id = active && String(read('GPS WP NEXT ID', 'string') || '').trim();
  if (id) return target('GPS', id, read('GPS WP DISTANCE', 'nautical miles'));
  return status(active || read('GPS IS ACTIVE FLIGHT PLAN', 'Bool') === 1 ? 'NO TARGET' : 'NO ROUTE');
}

export function readFms(io, cache) {
  const get = (k) => io.read('L:RR17_D1_5_' + k, 'number'),
    stamp = (k) => get(k + 'HI') * 1000000 + get(k === 'CDU_' ? 'CDU_LO' : k);
  const id = stamp('SERIAL'),
    age = Date.now() - stamp('BEAT');
  const valid = () =>
    id > 0 &&
    get('STATE') === 2 &&
    get('CDU_VALID') === 2 &&
    stamp('CDU_') === id &&
    stamp('COMMIT') === id &&
    stamp('SERIAL') === id;
  if (age > 6000 || age < -5000 || !valid()) return null;
  if (cache && cache.serial === id && (cache.revision || 0) === (get('CDU_REV') || 0)) return cache;
  const size = get('CDU_SIZE');
  if (!Number.isInteger(size) || size < 10 || size > 16384) return null;
  let raw = '';
  for (let i = 0; i < size; i += 4) {
    const v = get('CDU_D' + i / 4);
    if (!Number.isInteger(v) || v < 0 || v >= 268435456) return null;
    raw += String.fromCharCode(v >> 21, (v >> 14) & 127, (v >> 7) & 127, v & 127);
  }
  if (!valid()) return null;
  try {
    const data = JSON.parse(raw.slice(0, size));
    if (!data.from || !data.to || !Array.isArray(data.legs)) return null;
    data.serial = id;
    return data;
  } catch (_) {
    return null;
  }
}
