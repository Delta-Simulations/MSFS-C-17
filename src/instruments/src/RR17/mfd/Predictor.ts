import { rrGroundMotion } from '../fms/Motion';
import type { Coordinates, SimRead } from '../shared/Types';
import { rrProject } from './Projection';

type Sample = Coordinates & {
  time: number;
  wall: number;
  gs: number;
  track: number;
  turn: number;
  filtered: boolean;
};

// Both alternating canvases of one instrument have the same parent. Do not
// share a turn estimate between displays, even when both use the same seat.
const history = new WeakMap<object, Sample>();
export function rrClearPrediction(owner: object) {
  history.delete(owner);
}

export function rrPredictMotion(
  owner: object,
  read: SimRead,
  pos: Coordinates,
  heading: number,
  wall: number
) {
  const motion = rrGroundMotion(
    read('VELOCITY WORLD X', 'knots'),
    read('VELOCITY WORLD Z', 'knots'),
    heading
  );
  const time = read('E:SIMULATION TIME', 'seconds');
  if (
    !motion ||
    !Number.isFinite(motion.gs) ||
    motion.gs > 1000 ||
    ![pos.lat, pos.lon, heading].every(Number.isFinite) ||
    Math.abs(pos.lat) > 90 ||
    Math.abs(pos.lon) > 180 ||
    read('IS SLEW ACTIVE', 'Bool') === 1
  ) {
    history.delete(owner);
    return null;
  }
  const current: Sample = { ...pos, ...motion, time, wall, turn: 0, filtered: false };
  if (motion.gs < 15 || !Number.isFinite(time)) {
    history.delete(owner);
    return current;
  }
  const old = history.get(owner);
  if (old) {
    const dt = time - old.time;
    const delta = ((current.track - old.track + 540) % 360) - 180;
    const jump = Math.hypot(...rrProject(old, pos, 0));
    if (
      dt >= 0 &&
      dt <= 2 &&
      wall >= old.wall &&
      wall - old.wall <= 2000 &&
      jump <= 0.15 + (Math.max(old.gs, current.gs) * dt) / 1800 &&
      Math.abs(current.gs - old.gs) <= 30 &&
      Math.abs(delta) <= Math.max(1, 10 * dt)
    ) {
      // A forced repaint may have the same simulator timestamp. Never divide
      // by a tiny interval or assimilate that sample again.
      if (dt < 0.05) return { ...current, turn: old.turn, filtered: old.filtered };
      const rate = delta / dt;
      if (Math.abs(rate) <= 10) {
        const alpha = 1 - Math.exp(-dt / 1.2);
        current.turn = old.filtered ? old.turn + alpha * (rate - old.turn) : rate;
        current.filtered = true;
      }
    }
  }
  history.set(owner, current);
  return current;
}

// Integral of constant-speed motion at a signed track rate. rrProject uses
// the same local east/north distance in NM, rotated by true heading. The
// midpoint chord avoids subtracting nearly equal cosines on shallow turns.
export function rrPredictionPath(
  motion: Sample,
  heading: number,
  range: number,
  radius: number,
  x: number,
  y: number
) {
  const path: [number, number][] = [];
  if (motion.gs < 15 || !Number.isFinite(motion.time) || !(range > 0)) return path;
  const speed = motion.gs / 3600;
  const horizon = Math.min(45, 90 / Math.max(Math.abs(motion.turn), 0.01), (range * 0.94) / speed);
  const steps = Math.ceil(horizon);
  const rad = Math.PI / 180;
  for (let i = 0; i <= steps; i++) {
    const t = (i * horizon) / steps;
    const half = motion.turn * rad * t * 0.5;
    const d = ((speed * t * radius) / range) * (half === 0 ? 1 : Math.sin(half) / half);
    const bearing = (motion.track - heading) * rad + half;
    path.push([x + d * Math.sin(bearing), y - d * Math.cos(bearing)]);
  }
  return path;
}
