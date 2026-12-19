import type { SimRead } from './Types';

export const MAX_TARGETS = 32;
export interface TrafficTarget {
  lat: number;
  lon: number;
  altitude: number;
  verticalSpeed: number;
  level: number;
}
export interface TrafficFrame {
  status: 'LIVE' | 'GROUND' | 'WAIT';
  primary: string;
  secondary: string;
  targets: TrafficTarget[];
}
export function emptyTraffic(status: TrafficFrame['status']): TrafficFrame {
  return { status, primary: '', secondary: '', targets: [] };
}

// The legacy HTML instruments are isolated Coherent views. Only the hidden gauge
// writes. Every display reads the same completed bank, even during a frame change.
const prefix = 'L:RR17_TCAS_';
const stampPeriod = 10000000;
const commands = [
  '',
  'Climb',
  'CrossingClimb',
  'MaintainClimb',
  'CrossingMaintainClimb',
  'IncreaseClimb',
  'ReversalClimb',
  'ReduceDescent',
  'DoNotDescend0',
  'DoNotDescend500',
  'DoNotDescend1000',
  'DoNotDescend1500',
  'DoNotDescend2000',
  'Descend',
  'CrossingDescend',
  'MaintainDescend',
  'CrossingMaintainDescend',
  'IncreaseDescend',
  'ReversalDescend',
  'ReduceClimb',
  'DoNotClimb0',
  'DoNotClimb500',
  'DoNotClimb1000',
  'DoNotClimb1500',
  'DoNotClimb2000',
];
type Send = (name: string, unit: string, value: number) => Promise<void>;

export function trafficWriter(send: Send) {
  let bank = 0;
  return async (frame: TrafficFrame, now: number) => {
    const next = 1 - bank;
    const put = (key: string, value: number) => send(prefix + next + '_' + key, 'number', value);
    const pending = [
      put('N', frame.status === 'GROUND' ? -2 : frame.status === 'WAIT' ? -1 : frame.targets.length),
      put('RA', commands.indexOf(frame.primary)),
      put('RA2', commands.indexOf(frame.secondary)),
    ];
    frame.targets.forEach((p, i) => {
      pending.push(
        put('Y' + i, p.lat),
        put('X' + i, p.lon),
        put('A' + i, p.altitude),
        put('V' + i, p.verticalSpeed),
        put('L' + i, p.level)
      );
    });
    await Promise.all(pending);
    await send(prefix + 'FRAME', 'number', 2 * (1 + Math.floor(now % stampPeriod)) + next);
    bank = next;
  };
}
export function trafficReader() {
  let last = 0;
  let cache = emptyTraffic('WAIT');
  return (read: SimRead, now: number): TrafficFrame => {
    const get = () => read(prefix + 'FRAME', 'number');
    if (read('SIM ON GROUND', 'Bool')) return emptyTraffic('GROUND');
    const stamp = get();
    if (!Number.isInteger(stamp) || stamp < 2) return emptyTraffic('WAIT');
    const age = ((now % stampPeriod) - Math.floor(stamp / 2) + 1 + stampPeriod) % stampPeriod;
    if (age > 3000) return emptyTraffic('WAIT');
    if (stamp === last) return cache;
    const fetch = (key: string) => read(prefix + (stamp % 2) + '_' + key, 'number');
    const n = fetch('N');
    if (n === -2) return emptyTraffic('GROUND');
    if (!Number.isInteger(n) || n < 0 || n > MAX_TARGETS) return emptyTraffic('WAIT');
    const frame = emptyTraffic('LIVE');
    frame.primary = commands[fetch('RA')] || '';
    frame.secondary = commands[fetch('RA2')] || '';
    for (let i = 0; i < n; i++) {
      const p = {
        lat: fetch('Y' + i),
        lon: fetch('X' + i),
        altitude: fetch('A' + i),
        verticalSpeed: fetch('V' + i),
        level: fetch('L' + i),
      };
      if (
        ![p.lat, p.lon, p.altitude, p.verticalSpeed, p.level].every(Number.isFinite) ||
        Math.abs(p.lat) > 90 ||
        Math.abs(p.lon) > 180 ||
        !Number.isInteger(p.level) ||
        p.level < 0 ||
        p.level > 3
      )
        return emptyTraffic('WAIT');
      frame.targets.push(p);
    }
    if (get() !== stamp) return cache;
    cache = frame;
    last = stamp;
    return cache;
  };
}
