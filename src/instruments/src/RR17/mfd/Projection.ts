import type { Coordinates } from '../shared/Types';
export function rrProject(origin: Coordinates, point: Coordinates, heading: number): [number, number] {
  const r = Math.PI / 180,
    a = origin.lat * r,
    b = point.lat * r,
    d = (point.lon - origin.lon) * r;
  const east = Math.sin(d) * Math.cos(b),
    north = Math.cos(a) * Math.sin(b) - Math.sin(a) * Math.cos(b) * Math.cos(d);
  const nm =
    3440.065 *
    Math.atan2(
      Math.hypot(east, north),
      Math.sin(a) * Math.sin(b) + Math.cos(a) * Math.cos(b) * Math.cos(d)
    );
  const t = Math.atan2(east, north) - heading * r;
  return [Math.sin(t) * nm, -Math.cos(t) * nm];
}
