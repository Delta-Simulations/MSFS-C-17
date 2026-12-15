import type { FlightPlanRoute, Runway } from '../shared/Types';
export function rrAppKey(r: FlightPlanRoute) {
  const a = r.approach || {},
    w: Partial<Runway> = a.runway || {};
  return a.type
    ? [a.type, a.suffix || '', Number(w.number) || 0, w.designator || '', r.approachTransition || ''].join(
        '|'
      )
    : '';
}
export function rrProof(r: FlightPlanRoute) {
  const airport = (q) => (q && q.ident) || '',
    runway = (q) => (q && q.number ? String(Number(q.number)) + (q.designator || '') : '');
  return JSON.stringify([
    airport(r.departureAirport),
    airport(r.destinationAirport),
    runway(r.departureRunway),
    runway(r.destinationRunway),
    r.departure || '',
    r.departureTransition || '',
    r.arrival || '',
    r.arrivalTransition || '',
    rrAppKey(r),
    r.enroute.map((e) => {
      const f: Partial<typeof e.fixIcao> = e.fixIcao || {};
      return [f.type, f.region || '', f.airport || '', f.ident, e.via || ''];
    }),
  ]);
}
const text = (v) =>
  String(v || '')
    .trim()
    .toUpperCase();
const id = (q) => text(q && q.ident);
export function rrRouteHeadersMatch(a: FlightPlanRoute | null, b: FlightPlanRoute | null): boolean {
  const rw = (q) => {
    const n = q && (q.number || q.runwayNumber);
    return n ? String(Number(n)) + text(q.designator) : '';
  };
  if (!a || !b || !Array.isArray(a.enroute) || !Array.isArray(b.enroute)) return false;
  for (const field of ['departureAirport', 'destinationAirport'])
    if (!id(a[field]) || id(a[field]) !== id(b[field])) return false;
  for (const field of ['departureRunway', 'destinationRunway'])
    if (rw(a[field]) !== rw(b[field])) return false;
  for (const field of ['departure', 'arrival', 'departureTransition', 'arrivalTransition'])
    if (text(a[field]) !== text(b[field])) return false;
  return rrAppKey(a) === rrAppKey(b);
}
export function rr5Match(a: FlightPlanRoute | null, b: FlightPlanRoute | null): boolean {
  if (!a || !b || !rrRouteHeadersMatch(a, b)) return false;
  const ids = (r: FlightPlanRoute) => r.enroute.map((e) => id(e && e.fixIcao));
  const left = ids(a),
    right = ids(b);
  if (left.some((x) => !x) || right.some((x) => !x)) return false;
  if (
    left.length > right.length &&
    left[left.length - 1] === text(a.arrivalTransition) &&
    right[right.length - 1] !== left[left.length - 1]
  )
    left.pop();
  // Some serializers repeat a boundary already specified by the named transition.
  if (right.length > left.length && right[0] === text(a.departureTransition) && left[0] !== right[0])
    right.shift();
  if (
    right.length > left.length &&
    right[right.length - 1] === text(a.arrivalTransition) &&
    left[left.length - 1] !== right[right.length - 1]
  )
    right.pop();
  if (left.length !== right.length || !left.every((x, i) => x === right[i])) return false;
  const offset =
    b.enroute.length > left.length &&
    id(b.enroute[0].fixIcao) === text(a.departureTransition) &&
    left[0] !== id(b.enroute[0].fixIcao)
      ? 1
      : 0;
  return left.every((_, i) => {
    const u = a.enroute[i].fixIcao,
      v = b.enroute[i + offset].fixIcao;
    return (
      u.type === v.type &&
      (u.type === 'A' || (text(u.region) === text(v.region) && text(u.airport) === text(v.airport)))
    );
  });
}
