import type { Side, SimRead } from './Types';

const valid = Number.isFinite;
const warned = new WeakMap<object, { key: string; at: number; until: number; above: boolean }>();

// Delta supplies a single gyro. Never compare a commanded course or magnetic track with it.
// A second instrument provider must explicitly mark a pair of independent samples valid.
export function reference(read: SimRead, side: Side, now = Date.now()) {
  const stamp = Math.floor(now / 1000) % 1000000;
  function fresh(name: string) {
    const live = read('L:RR17_' + name + '_LIVE', 'number');
    return Number.isInteger(live) && live >= 0 && live < 1000000 && (stamp - live + 1000000) % 1000000 <= 3;
  }
  const state =
    read('SIM ON GROUND', 'Bool') === 1 && fresh('ALIGN') ? read('L:RR17_ALIGN_STATE', 'number') : 0;
  const off = state === 5,
    noTaxi = state === 1 || state === 2;
  const attitude = !off && !read('PARTIAL PANEL ATTITUDE', 'enum');
  const heading = !off && !noTaxi && !read('PARTIAL PANEL HEADING', 'enum');
  const pair = !off && read('L:RR17_HDG_PAIR_VALID', 'number') === 1 && fresh('HDG_PAIR');
  const suffix = pair && read('L:RR17_HDG_PAIR_TRUE', 'number') === 1 ? '_TRUE' : '_MAG';
  const p = pair ? read('L:RR17_P_HDG' + suffix, 'degrees') : null;
  const cp = pair ? read('L:RR17_CP_HDG' + suffix, 'degrees') : null;
  const independent = valid(p) && valid(cp) && p >= 0 && cp >= 0 && p <= 360 && cp <= 360;
  const trueRef = read('L:RR17_HDG_PAIR_TRUE', 'number') === 1;
  const disagree = independent && Math.abs(((p - cp + 540) % 360) - 180) > (trueRef ? 1 : 1.25);
  const gyro =
    independent && !trueRef ? (side === 'P' ? p : cp) : read('PLANE HEADING DEGREES GYRO', 'degrees');
  return {
    off,
    noTaxi,
    prealign: state === 1,
    attitude,
    disagree,
    heading: heading && valid(gyro) ? gyro : null,
  };
}

export function altitudeDisplay(read: SimRead, side: Side, surface: object) {
  const radar = read(side === 'CP' ? 'L:RR17_CP_RABA' : 'L:C17_HUD_RaBa', 'Bool') === 1;
  const raw = read('RADIO HEIGHT', 'feet');
  const ra = valid(raw) && raw >= 0 ? raw : null;
  const indicated = read('INDICATED ALTITUDE', 'feet');
  const ba = valid(indicated) && !read('PARTIAL PANEL ALTIMETER', 'enum') ? indicated : null;
  const primary = radar ? ra : ba;
  const setting = read('L:C17_Alt_Set_' + side, 'feet');
  const kind = read('L:C17_Alt_Ref_' + side, 'number');
  const refRadio = read('L:C17_Alt_RaBARO_' + side, 'number') === 1;
  const label = ['MDA', 'MKR', 'DH'][kind] || '';
  const target = valid(setting) && setting > 0 && label ? Math.round(setting) : 0;
  const compared = refRadio ? ra : ba;
  const active = !!target && valid(compared);
  const below = active && compared <= target;
  const difference = active ? compared - target : null;
  // Keep elapsed time on the simulation clock, independently on each drawing surface.
  const key = [side, target, kind, Number(refRadio)].join('/');
  const now = read('E:SIMULATION TIME', 'seconds');
  let timer = warned.get(surface);
  let callout = '';
  if (!active || !valid(now) || read('SIM ON GROUND', 'Bool') !== 0) {
    warned.delete(surface);
  } else {
    if (!timer || timer.key !== key || timer.at > now) timer = { key, at: now, above: !below, until: 0 };
    if (below && timer.above) timer.until = now + 10;
    timer.above = !below;
    timer.at = now;
    warned.set(surface, timer);
    if (below && (kind === 1 || now < timer.until)) callout = kind === 1 ? 'TOO LOW' : label;
  }
  const marker = radar === refRadio ? ['M', 'T', 'D'][kind] || '' : '';
  const suffix = refRadio ? 'R' : 'B';
  const edge = target ? target + 2250 : Infinity;
  // The two scale resolutions join continuously, including while crossing the changeover.
  function offset(a: number) {
    return Math.min(a, edge) + Math.max(0, a - edge) / 5;
  }
  function ticks(span: number, draw: (a: number, shift: number, major: boolean) => void) {
    if (!valid(primary)) return;
    const start = Math.max(radar ? 0 : -1000, Math.floor((primary - 5 * span) / 20) * 20);
    for (let a = start; a <= Math.min(50000, primary + 5 * span); a += 20) {
      const step = a <= edge ? 20 : 100;
      if (a % step) continue;
      const shift = offset(primary) - offset(a);
      if (Math.abs(shift) <= span) draw(a, shift, a % (step * 5) === 0);
    }
  }
  const shift = (amount: number) => offset(primary) - offset(primary - amount);
  return {
    ra,
    ba,
    primary,
    radar,
    below,
    refRadio,
    label,
    marker,
    target,
    suffix,
    callout,
    difference,
    shift,
    ticks,
  };
}

export const altitudeValue = (n: number) =>
  valid(n) ? (Math.abs(n) < 50 ? Math.round(n) : Math.round(n / 10) * 10) : '---';
