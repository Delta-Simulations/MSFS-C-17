import type { Side, SimRead } from './Types';

interface Source {
  name: string;
  supported: boolean;
  gps: boolean;
  selected: boolean;
  valid: boolean;
  loc: boolean;
  ident: string;
  course: number | null;
  distance: number | null;
  cdi: number | null;
  gsi: number | null;
}

// Display choice is independent of both autopilot tuning and the opposite seat.
export function rrNavDisplay(read: SimRead, side: Side, mission = rrNext(read)): Source {
  const key = 'L:RR17_' + side + '_NAV_DISPLAY';
  const drives = read('GPS DRIVES NAV1', 'Bool');
  const rx = read('AUTOPILOT NAV SELECTED', 'number') === 2 ? 2 : 1;
  const knob = read(key, 'number');
  const manual = read(key + '_SET', 'Bool') === 1;
  const auto =
    !manual &&
    !knob &&
    drives === 0 &&
    ['NAV1 LOCK', 'APPROACH HOLD', 'GLIDESLOPE ARM', 'GLIDESLOPE ACTIVE'].some(
      (k) => read('AUTOPILOT ' + k, 'Bool') === 1
    );
  const pair = !manual && !knob && drives === 0 && read('L:RR17_CAT_II', 'Bool') === 1;
  const pos = pair ? (side === 'CP' ? 2 : 1) : auto ? rx : knob || 0;
  const finite = (n: unknown) => (typeof n === 'number' && Number.isFinite(n) ? n : null);
  const miles = (d: number) => (d >= 0 ? finite(d) : null);
  const empty: Source = {
    name: '',
    supported: true,
    gps: false,
    selected: false,
    valid: false,
    loc: false,
    ident: '',
    course: null,
    distance: null,
    cdi: null,
    gsi: null,
  };
  if (pos === 1 || pos === 2) {
    const nav = (name: string, unit = 'Bool') => read('NAV ' + name + ':' + pos, unit);
    const valid = nav('HAS NAV') === 1;
    const dme = nav('HAS DME') === 1;
    const loc = nav('HAS LOCALIZER') === 1;
    const selected = drives === 0 && pos === rx;
    let gsi: number | null = null;
    if (valid && loc && nav('HAS GLIDE SLOPE') === 1) {
      gsi = finite(nav('GSI', 'number'));
      if (gsi === null && selected && read('HSI GSI NEEDLE VALID', 'Bool') === 1)
        gsi = finite(read('HSI GSI NEEDLE', 'number'));
    }
    return {
      ...empty,
      name: (loc ? 'LOC ' : 'VOR ') + pos,
      valid,
      selected,
      loc,
      ident: valid || dme ? nav('IDENT', 'string') || '' : '',
      course: valid ? finite(nav('OBS', 'degrees')) : null,
      distance: dme ? miles(nav('DME', 'nautical miles')) : null,
      cdi: valid ? finite(nav('CDI', 'number')) : null,
      gsi,
    };
  }
  if (pos !== 0) return { ...empty, name: ['TAC', 'ETAC', 'SKE'][pos + 3] || 'NAV', supported: false };
  const active = read('GPS IS ACTIVE WAY POINT', 'Bool') === 1;
  const id = active ? read('GPS WP NEXT ID', 'string') || '' : '';
  const selected = drives === 1;
  // If the hidden FMS is tracking a route without owning the simulator GPS,
  // never pair its fix with the course or deviation from an unrelated GPS leg.
  if (mission && read('L:RR17_D1_5_GUIDE', 'number') !== 1 && (!active || id !== mission)) {
    return {
      ...empty,
      name: 'MSN',
      gps: true,
      valid: true,
      ident: mission,
      distance: miles(read('L:RR17_D1_5_NEXTDIST', 'number')),
    };
  }
  let cdi: number | null = null;
  if (active && selected) cdi = finite(read('HSI CDI NEEDLE', 'number'));
  if (active && cdi === null) {
    const scale = finite(read('GPS CDI SCALING', 'meters'));
    const xtk = finite(read('GPS WP CROSS TRK', 'meters'));
    if (scale !== null && scale > 0 && xtk !== null) cdi = (127 * xtk) / scale;
  }
  return {
    ...empty,
    name: 'MSN GPS',
    gps: true,
    selected,
    valid: active,
    ident: id || mission,
    course: active ? finite(read('GPS WP DESIRED TRACK', 'degrees')) : null,
    distance: active ? miles(read('GPS WP DISTANCE', 'nautical miles')) : null,
    cdi,
  };
}

export function rrNext(read: SimRead) {
  const val = (k) => read('L:RR17_D1_5_' + k, 'number');
  const age = Date.now() - (val('BEATHI') * 1000000 + val('BEAT'));
  if (
    !Number.isFinite(age) ||
    age > 6000 ||
    age < -5000 ||
    val('STATE') !== 2 ||
    val('TRACK') !== 1 ||
    (val('SUSP') && val('RW_TRACK') !== 1)
  )
    return '';
  let code = val('NEXT'),
    name = '';
  if (!Number.isSafeInteger(code) || code <= 0 || code >= Math.pow(37, 7)) return '';
  while (code) {
    const n = code % 37;
    if (!n) return '';
    name = (n - 1).toString(36).toUpperCase() + name;
    code = Math.floor(code / 37);
  }
  return name;
}
