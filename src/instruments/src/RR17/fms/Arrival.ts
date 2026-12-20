type Crossing = { minutes: number; low: number; high: number };

// MSFS AUTO VS. remainingNM is only the active leg's remaining track distance.
// Work backwards from the selected exact constraint to reject unreachable paths,
// then aim for it without leaving any intervening altitude window.
export function arrivalRate(
  p,
  start: number,
  finish: number,
  remainingNM: number,
  altitudeFeet: number,
  speedKnots: number,
  targetFeet: number,
  sdk
): number {
  if (
    !p ||
    !Number.isInteger(start) ||
    !Number.isInteger(finish) ||
    start < 0 ||
    finish < start ||
    finish >= p.length ||
    ![remainingNM, altitudeFeet, speedKnots, targetFeet].every(Number.isFinite) ||
    remainingNM < 0 ||
    speedKnots <= 0
  )
    return NaN;
  const v = sdk.AltitudeRestrictionType;
  const windows: Crossing[] = [];
  let nm = remainingNM;
  for (let j = start; j <= finish; j++) {
    const a = p.getLeg(j);
    if (!a) return NaN;
    if (j > start) {
      const meters = a.calculated?.distanceWithTransitions;
      if (!Number.isFinite(meters) || meters < 0) return NaN;
      nm += meters / 1852;
    }
    const z = a.verticalData;
    if (j < finish && (!z || z.altDesc === v.Unused)) continue;
    if (!z || !Number.isFinite(z.altitude1)) return NaN;
    const ft = Math.round(z.altitude1 / 0.3048);
    if (j === finish && (z.altDesc !== v.At || ft !== targetFeet)) return NaN;
    let low = ft,
      high = ft;
    if (z.altDesc === v.AtOrAbove) high = Infinity;
    else if (z.altDesc === v.AtOrBelow) low = -Infinity;
    else if (z.altDesc === v.Between) {
      if (!Number.isFinite(z.altitude2)) return NaN;
      const other = Math.round(z.altitude2 / 0.3048);
      low = Math.min(ft, other);
      high = Math.max(ft, other);
    } else if (z.altDesc !== v.At) return NaN;
    windows.push({ minutes: (nm * 60) / speedKnots, low, high });
  }
  const end = windows[windows.length - 1];
  if (!end || !Number.isFinite(end.minutes) || end.minutes <= 0) return NaN;

  // Match the existing controller's direction and 3000 fpm ceiling.
  const minRate = targetFeet < altitudeFeet ? -3000 : 0,
    maxRate = targetFeet > altitudeFeet ? 3000 : 0;
  for (let j = windows.length - 2; j >= 0; j--) {
    const curr = windows[j],
      next = windows[j + 1],
      dt = next.minutes - curr.minutes;
    curr.low = Math.max(curr.low, next.low - maxRate * dt);
    curr.high = Math.min(curr.high, next.high - minRate * dt);
    if (curr.low > curr.high + 1e-6) return NaN;
  }
  let low = minRate,
    high = maxRate,
    desired = (targetFeet - altitudeFeet) / end.minutes;
  for (let j = 0; j < windows.length; j++) {
    const w = windows[j];
    if (!w.minutes) {
      if (altitudeFeet < w.low || altitudeFeet > w.high) return NaN;
      continue;
    }
    const floor = (w.low - altitudeFeet) / w.minutes,
      ceiling = (w.high - altitudeFeet) / w.minutes;
    if (floor > high + 1e-6 || ceiling < low - 1e-6) {
      // A change of rate at an earlier fix is required. The backward pass
      // ensures an allowed continuation from that fix.
      if (j === 0) return NaN;
      desired = floor > high ? high : low;
      break;
    }
    if (j < windows.length - 1) {
      low = Math.max(low, floor);
      high = Math.min(high, ceiling);
    }
  }
  const aim = Math.max(low, Math.min(high, desired));
  // Do not let AUTO VS rounding push a crossing outside the feasible range.
  const rounded = Math.sign(aim) * 100 * Math.round(Math.abs(aim) / 100);
  if (rounded < low && Math.ceil(low / 100) * 100 <= high) return Math.ceil(low / 100) * 100;
  if (rounded > high && Math.floor(high / 100) * 100 >= low) return Math.floor(high / 100) * 100;
  return Math.max(low, Math.min(high, Math.round(aim))) || 0;
}
