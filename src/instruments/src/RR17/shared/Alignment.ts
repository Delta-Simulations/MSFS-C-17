// Simulator-only display state. Never drives an AP, GPS source or IRU selector.
import type { SimRead } from './Types';

export const alignPrefix = 'L:RR17_ALIGN_';
const stamp = (now: number) => Math.floor(now / 1000) % 1000000;
const units = [1, 2, 3, 4];
const labels = ['READY', 'PREALIGN', 'ALIGNING', 'DEGRADED', 'NAV', 'OFF'];

function inputs(read: SimRead) {
  const lat = read('GPS POSITION LAT', 'degrees'),
    lon = read('GPS POSITION LON', 'degrees'),
    speed = read('GROUND VELOCITY', 'knots'),
    time = read('E:SIMULATION TIME', 'seconds'),
    ground = !!read('SIM ON GROUND', 'Bool'),
    switches = units.map((n) => (read('L:C17_IRU' + n, 'number') === 1 ? String(n) : '-')).join('');
  let reason = '';
  if (!ground) reason = 'AIRBORNE';
  else if (switches === '----') reason = 'IRU OFF';
  else if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180)
    reason = 'CHECK GPS';
  else if (Math.abs(lat) > 78) reason = 'NOT BUILT';
  else if (!Number.isFinite(time) || !Number.isFinite(speed)) reason = 'NO DATA';
  else if (Math.abs(speed) >= 0.5) reason = 'STOP ACFT';
  return { lat, lon, time, ground, switches, reason };
}

// Any CDU can request acceptance. Only the hidden gauge samples and times the accepted position.
export function alignmentView(read: SimRead) {
  const pos = inputs(read),
    live = read(alignPrefix + 'LIVE', 'number'),
    state = read(alignPrefix + 'STATE', 'number'),
    remaining = read(alignPrefix + 'REMAIN', 'number');
  const fresh = live > 0 && (stamp(Date.now()) - live + 1000000) % 1000000 <= 3;
  const label = (fresh && labels[state]) || 'NO DATA';
  const accept = label === 'PREALIGN' && !pos.reason;
  const noTaxi = pos.ground && (label === 'PREALIGN' || label === 'ALIGNING');
  let action = '', legend = '';
  if (label === 'PREALIGN') {
    action = pos.reason || 'ACCEPT>';
    legend = 'GPS POS';
  } else if (label === 'OFF') {
    action = 'TURN ON IRU';
  } else if (label === 'ALIGNING' || label === 'DEGRADED') {
    action = Number.isFinite(remaining) ? remaining + ' SEC' : 'NO DATA';
    legend = label === 'ALIGNING' ? 'TO DEGRADED' : 'TO NAV';
  }
  return { label, switches: pos.switches, accept, noTaxi, action, legend };
}

export function createAlignment() {
  let state = 0, lastRequest: number, due = 0, writing = false;
  let origin: ReturnType<typeof inputs> | undefined;
  let sentAt = -1, sentState = -1, sentRemaining = -1;
  return async (now: number) => {
    if (writing || now < due) return;
    due = now + 250;
    const read = (k, u) => SimVar.GetSimVarValue(k, u);
    const pos = inputs(read);
    const request = read(alignPrefix + 'ACCEPT', 'number');
    const accepted = Number.isFinite(lastRequest) && Number.isFinite(request) && request !== lastRequest;
    lastRequest = request;

    // Only a cold all-off sample arms this sequence. Existing powered selectors,
    // running engines and airborne starts cannot initiate alignment.
    const cold = () => pos.ground && !units.some((n) => read('GENERAL ENG COMBUSTION:' + n, 'Bool'));
    if (pos.switches === '----') {
      state = cold() ? 5 : 0;
      origin = undefined;
    } else if (state === 5) {
      state = cold() ? 1 : 0;
    } else if (!pos.ground && state < 3) {
      state = 0;
      origin = undefined;
    } else if (state === 1 && accepted && !pos.reason) {
      origin = pos;
      state = 2;
    }

    let remaining = 0;
    if (origin && state < 4) {
      const elapsed = pos.time - origin.time;
      const dlon = ((pos.lon - origin.lon + 540) % 360) - 180;
      const drift = Math.hypot(pos.lat - origin.lat, dlon * Math.cos(origin.lat * Math.PI / 180));
      const low = Math.abs(origin.lat) < 45;
      const degraded = low ? 90 : 240, full = low ? 240 : 480;
      // Taxi, slew (> 5 m) or time reset before degraded nav requires a fresh acceptance.
      if (state === 2 && (pos.reason || drift * 111120 > 5 || elapsed < 0)) {
        state = 1;
        origin = undefined;
      } else if (!Number.isFinite(elapsed) || (state === 3 && elapsed < degraded)) {
        state = 0;
        origin = undefined;
      } else {
        state = elapsed >= full ? 4 : elapsed >= degraded ? 3 : 2;
        remaining = Math.max(0, Math.ceil((state === 2 ? degraded : full) - elapsed));
      }
    }
    const beat = stamp(now);
    if (beat === sentAt && state === sentState && remaining === sentRemaining) return;
    const put = (key, value) => SimVar.SetSimVarValue(alignPrefix + key, 'number', value);
    writing = true;
    try {
      await Promise.all([put('STATE', state), put('REMAIN', remaining)]);
      await put('LIVE', beat);
      sentAt = beat;
      sentState = state;
      sentRemaining = remaining;
    } finally {
      writing = false;
    }
  };
}
