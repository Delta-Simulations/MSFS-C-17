// Shared cargo drafts. Page navigation and scratchpads stay on each display. Entries
// never write the route, send a release command or compute a release point.
import type { createIO } from './IO';
type Reader = ReturnType<typeof createIO>['read'];
type Row = (string | boolean | { label: string; value: string; reverse?: boolean; x?: number })[];
type Sheet = 'link' | 'menu' | 'main' | 'chutes' | 'recall' | 'combo' | 'halo';
type Draft = {
  id: string;
  fields: Record<string, string>;
  on: boolean;
  over: boolean;
  slow: boolean;
  dual: boolean;
  deck: boolean;
  timed: boolean;
  updateWind: boolean;
  exit: string;
  chute: string;
  quantity: string;
  config: string;
  complete: boolean;
};
function draft(id: string): Draft {
  return {
    id,
    fields: {},
    on: true,
    over: false,
    slow: false,
    dual: false,
    deck: false,
    timed: false,
    updateWind: false,
    exit: 'RAMP',
    chute: 'G12E',
    quantity: '1',
    config: 'FLAPS',
    complete: false,
  };
}
const dash = '----';
function value(n: number | null, digits = 0) {
  return n == null || !Number.isFinite(n) ? dash : n.toFixed(digits);
}
function heading(n: number | null) {
  return n == null ? '---' : String(((Math.round(n) % 360) + 360) % 360).padStart(3, '0');
}
function position(n: number | null, lat: boolean) {
  if (n == null || Math.abs(n) > (lat ? 90 : 180)) return dash;
  const seconds = Math.round(Math.abs(n) * 36000);
  return (
    (lat ? (n < 0 ? 'S' : 'N') : n < 0 ? 'W' : 'E') +
    String(Math.floor(seconds / 36000)).padStart(lat ? 2 : 3, '0') +
    '°' +
    String(Math.floor(seconds / 600) % 60).padStart(2, '0') +
    "'" +
    ((seconds % 600) / 10).toFixed(1).padStart(4, '0')
  );
}
function stamp(n: number | null) {
  if (n == null || n < 0 || n >= 86400) return dash;
  const tenths = Math.floor(n / 6);
  return (
    String(Math.floor(tenths / 600)).padStart(2, '0') +
    ((tenths % 600) / 10).toFixed(1).padStart(4, '0') +
    'Z'
  );
}
function snapshot(r: Reader) {
  const h = r('PLANE HEADING DEGREES TRUE', 'degrees'),
    tr = r('GPS GROUND TRUE TRACK', 'degrees');
  const diff = h == null || tr == null ? null : Math.round(((tr - h + 540) % 360) - 180);
  const drift = diff == null ? '---' : (diff < 0 ? 'L' : 'R') + Math.abs(diff);
  return {
    gs: value(r('GROUND VELOCITY', 'knots')) + '/' + drift,
    hdg: h == null ? dash : value(h, 1) + 'T',
    radar: value(r('RADIO HEIGHT', 'feet')),
    wind: heading(r('AMBIENT WIND DIRECTION', 'degrees')) + '/' + value(r('AMBIENT WIND VELOCITY', 'knots')),
    lat: position(r('PLANE LATITUDE', 'degrees'), true),
    lon: position(r('PLANE LONGITUDE', 'degrees'), false),
    time: stamp(r('E:ZULU TIME', 'seconds')),
  };
}
const fields: Record<string, [string, RegExp]> = {
  L1: ['name', /^[A-Z0-9 -]{1,10}$/],
  R1: ['axis', /^(?:[0-2]?\d?\d|3[0-5]\d|360)(?:\.\d)?[MT]?$/],
  R4: ['ipdist', /^\d{1,3}(?:\.\d)?$/],
  L5: ['stab', /^\d{1,3}(?:\.\d)?$/],
  R5: ['slowdown', /^\d{1,3}(?:\.\d)?$/],
  '1L1': ['tot', /^(?:[01]\d|2[0-3])[0-5]\d(?:\.\d)?Z?$/],
  '1R1': ['baro', /^(?:2[0-9]|3[0-4])\.\d\d$/],
  '1L2': ['alt', /^\d{1,5}$/],
  '1R2': ['entry', /^\d{1,3}(?:\.\d)?\/\d{1,3}(?:\.\d)?$/],
  '1L3': ['safety', /^\d{1,4}\/\d{1,4}$/],
  '1R3': ['exitAlt', /^\d{1,5}$/],
  '1L4': ['elev', /^-?\d{1,5}\/-?\d{1,5}$/],
  '1R4': ['esc', /^\d{1,4}$/],
  '1L5': ['wind', /^\d{1,3}\/\d{1,3}$/],
  '1R5': ['temp', /^-?\d{1,2}\/-?\d{1,2}$/],
  '1L6': ['dimensions', /^\d{1,5}\/\d{1,5}$/],
  '2L1': ['weight', /^\d{1,6}\/\d{1,4}$/],
  '2R1': ['lock', /^\d{1,3}$/],
  '2R2': ['fall', /^\d{1,3}(?:\.\d)?$/],
  '2L3': ['extract', /^[A-Z0-9 -]{1,8}$/],
  '2R3': ['vdt', /^\d{1,4}\/\d{1,3}(?:\.\d)?$/],
  '2R4': ['et', /^\d{1,3}(?:\.\d)?\/\d{1,3}(?:\.\d)?$/],
  '2L5': ['station', /^\d{1,4}$/],
  '2R5': ['ft', /^\d{1,3}(?:\.\d)?\/\d{1,5}$/],
  '3L2': ['ias', /^\d{1,3}$/],
  '3L3': ['angle', /^-?\d{1,2}(?:\.\d)?$/],
  '3L5': ['usable', /^\d{1,3}(?:\.\d)?$/],
  '3R3': ['entryIas', /^\d{1,3}$/],
  '3R5': ['exitIas', /^\d{1,3}$/],
  '3R4': ['entryVs', /^-?\d{1,4}$/],
  '3R6': ['vs', /^-?\d{1,4}$/],
  '4L2': ['adjust', /^-?\d{1,4}\/-?\d{1,4}$/],
  comboR1: ['gate', /^\d{1,3}$/],
  comboL6: ['correction', /^[LR]\d{1,3}\/[+-]?\d{1,3}$/],
  haloR1: ['dcel', /^\d{1,3}(?:\.\d)?$/],
  haloL2: ['dval', /^-?\d{1,4}$/],
  haloR2: ['hv', /^\d{1,3}(?:\.\d)?$/],
  haloR3: ['dist', /^\d{1,5}$/],
  haloR4: ['delay', /^\d{1,3}(?:\.\d)?$/],
  haloL5: ['act', /^\d{1,5}\/-?\d{1,2}$/],
};
function coordinate(s: string) {
  // Accept packed tenths as well as whole seconds within the 18-character scratchpad.
  const m = /^([NS])(\d{2})([0-5]\d)([0-5]\d)([EW])(\d{3})([0-5]\d)([0-5]\d)$/.exec(
    s.replace(/[ /]/g, '').replace(/^([NS]\d{6})\d([EW]\d{7})\d$/, '$1$2'),
  );
  const frac = /^[NS]\d{6}(\d)[EW]\d{7}(\d)$/.exec(s.replace(/[ /]/g, ''));
  if (
    !m ||
    +m[2] > 90 ||
    +m[6] > 180 ||
    (+m[2] === 90 && +m[3] + +m[4] + +(frac?.[1] || 0) > 0) ||
    (+m[6] === 180 && +m[7] + +m[8] + +(frac?.[2] || 0) > 0)
  )
    return null;
  return [
    m[1] + m[2] + '°' + m[3] + "'" + m[4] + '.' + (frac?.[1] || '0'),
    m[5] + m[6] + '°' + m[7] + "'" + m[8] + '.' + (frac?.[2] || '0'),
  ];
}
const sessionVar = 'L:RR17_CARGO_SESSION';
const planKey = 'RR17_CARGO_PLANS_V1';
const recallKey = 'RR17_CARGO_RECALL_V1';
type IO = ReturnType<typeof createIO>;
function storage() {
  const host = window as any;
  return typeof host.GetStoredData === 'function' && typeof host.SetStoredData === 'function' ? host : null;
}
function validDraft(p: any, i: number) {
  const shape = draft('AD0' + (i + 1));
  if (
    !p ||
    p.id !== shape.id ||
    !p.fields ||
    Array.isArray(p.fields) ||
    Object.keys(p).length !== Object.keys(shape).length ||
    !Object.keys(shape).every((k) => typeof p[k] === typeof shape[k])
  )
    return false;
  const limits = { G12D: 3, G12E: 3, G14: 1, 'T-10A': 1, RK: 2, RRC: 1 };
  if (
    !['FLAPS', '0/RET'].includes(p.config) ||
    !['DOOR', 'RAMP'].includes(p.exit) ||
    !/^[1-3]$/.test(p.quantity) ||
    !(+p.quantity <= limits[p.chute])
  )
    return false;
  return Object.keys(p.fields).every((key) => {
    const v = p.fields[key];
    if (typeof v !== 'string') return false;
    if (/^(ip|pi|carp)Lat$/.test(key)) return /^[NS]\d{2}\u00b0\d{2}'\d{2}\.\d$/.test(v);
    if (/^(ip|pi|carp)Lon$/.test(key)) return /^[EW]\d{3}\u00b0\d{2}'\d{2}\.\d$/.test(v);
    return Object.values(fields).some(([name, rule]) => key === name && rule.test(v));
  });
}
export function cargoState(r: Reader) {
  const loaded =
    r('L:C17_PAYLOAD_MODE', 'enum') === 1 &&
    [3, 4].every((i) => r('PAYLOAD STATION WEIGHT:' + i, 'pounds') >= 10000);
  const mode = r('L:C17_AD_MODE', 'bool'),
    wp = r('L:C17_AD_DROP_WP', 'enum'),
    n = r('GPS FLIGHT PLAN WP COUNT');
  const count = Number.isInteger(n) && n > 0 ? n : 0;
  const valid = Number.isInteger(wp) && wp >= 1 && wp <= count;
  const active =
    loaded &&
    mode === 0 &&
    valid &&
    r('GPS FLIGHT PLAN WP INDEX') === wp &&
    r('GPS IS ACTIVE WAY POINT', 'bool') === 1;
  const seconds = active ? r('GPS WP ETE', 'seconds') : null;
  const meters = active ? r('GPS WP DISTANCE', 'meters') : null;
  const time =
    seconds != null && seconds >= 0 && seconds < 6000
      ? String(Math.floor(seconds / 60)).padStart(2, '0') +
        ':' +
        String(Math.floor(seconds % 60)).padStart(2, '0')
      : '--:--';
  return {
    loaded,
    mode,
    modeName: mode === 1 ? 'MANUAL' : mode === 0 ? 'AUTO' : dash,
    wp,
    count,
    valid,
    waypoint: (valid ? wp : '--') + '/' + (count || '--'),
    time,
    next: active ? (r('GPS WP NEXT ID', 'string') || dash).slice(0, 10) : dash,
    distance: meters != null && meters >= 0 ? (meters / 1852).toFixed(1) + 'NM' : dash,
  };
}
export class Airdrop {
  sheet: Sheet = 'menu';
  index = 0;
  page = 0;
  returnTo = 'MSN';
  private plans = [draft('AD01'), draft('AD02')];
  private last?: ReturnType<typeof snapshot> & { id: string };
  private prior?: number[];
  private parent: Sheet = 'menu';

  private token = 0;
  private raw = '';
  private selected = 0;
  linkStatus = 'LOCAL';
  private pull(r: Reader) {
    const s = storage();
    if (!s) {
      this.linkStatus = 'LOCAL';
      return;
    }
    const token = r(sessionVar) ?? 0;
    if (!Number.isInteger(token) || token < 0) throw Error('NO LINK');
    if (token !== this.token) {
      this.token = token;
      this.plans = [draft('AD01'), draft('AD02')];
      this.raw = '';
      this.selected = 0;
      if (!token) this.index = 0;
      this.last = undefined;
    }
    this.linkStatus = 'READY';
    if (!token) return;
    const raw = s.GetStoredData(planKey);
    if (!raw || raw.length > 8192) throw Error('NO DATA');
    if (raw !== this.raw) {
      const data = JSON.parse(raw);
      if (
        data.token !== token ||
        !Array.isArray(data.plans) ||
        data.plans.length !== 2 ||
        !data.plans.every(validDraft) ||
        ![0, 1].includes(data.selected)
      )
        throw Error('BAD DATA');
      this.plans = data.plans;
      this.selected = data.selected;
      this.raw = raw;
    }
    if (this.sheet === 'menu' || this.sheet === 'link') this.index = this.selected;
    this.linkStatus = 'LINKED';
  }
  refresh(r: Reader) {
    try {
      this.pull(r);
      if (this.token && storage()) {
        const raw = storage().GetStoredData(recallKey);
        if (raw && raw.length < 1024) {
          const { token, last } = JSON.parse(raw);
          if (
            token === this.token &&
            last &&
            ['AD01', 'AD02'].includes(last.id) &&
            ['gs', 'hdg', 'radar', 'wind', 'lat', 'lon', 'time'].every(
              (k) => typeof last[k] === 'string' && last[k].length <= 24,
            )
          )
            this.last = last;
        }
      }
    } catch {
      this.linkStatus = 'CHECK LINK';
    }
  }
  private async writeControl(io: IO, key: string, unit: string, n: number) {
    await io.put(key, unit, n);
    for (let i = 0; i < 10; i++) {
      if (io.read(key, unit) === n) return;
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
    throw Error('READBACK');
  }
  async input(k: string, x: string, io: IO) {
    if (this.sheet === 'link' && /^[LR][1-6]$/.test(k) && k !== 'R6') {
      const state = cargoState(io.read);
      if (!['L1', 'R1', 'L2'].includes(k)) return 'READ ONLY';
      if (!state.loaded) return 'LOAD VIA TABLET';
      try {
        if (k === 'L2') {
          if (state.mode !== 0) return 'SELECT AUTO';
          if (!state.count) return 'NO FLIGHT PLAN';
          if (!x && state.valid) return 'COPY ' + state.wp;
          if (!/^\d{1,5}$/.test(x) || +x < 1 || +x > state.count) return 'CHECK WAYPOINT';
          if (+x !== state.wp) await this.writeControl(io, 'L:C17_AD_DROP_WP', 'enum', +x);
        } else {
          if (x) return 'CLEAR ENTRY';
          const mode = k === 'L1' ? 1 : 0;
          if (state.mode !== mode) await this.writeControl(io, 'L:C17_AD_MODE', 'bool', mode);
        }
        return 'USED';
      } catch {
        return 'CHECK EFB MODE';
      }
    }
    const s = storage();
    if (!s) {
      // Do not accept isolated edits while cross-gauge storage is loading.
      if (
        (this.sheet === 'menu' && k === 'L6') ||
        this.sheet === 'link' ||
        k === 'INDEX' ||
        (this.sheet === 'menu' && k === 'R6')
      )
        return this.press(k, x);
      return 'EFB LINK OFFLINE';
    }
    try {
      this.pull(io.read);
    } catch {
      this.linkStatus = 'CHECK LINK';
      if (
        k === 'INDEX' ||
        (k === 'R6' && this.sheet === 'menu') ||
        (this.sheet === 'menu' && k === 'L6') ||
        this.sheet === 'link'
      )
        return this.press(k, x);
      return 'CHECK EFB LINK';
    }
    const before = JSON.stringify(this.plans);
    const oldIndex = this.index,
      oldSheet = this.sheet,
      oldPage = this.page;
    const result = this.press(k, x);
    const edited = before !== JSON.stringify(this.plans);
    const choosing = oldSheet === 'menu' && /^[LR][12]$/.test(k);
    if (!edited && (!choosing || this.index === this.selected)) return result;
    const target = edited ? oldIndex : this.index;
    try {
      // Publish the session marker only after the first packet is readable.
      const token = this.token || 1 + Math.floor(Math.random() * 16000000);
      if ((io.read(sessionVar) ?? 0) !== this.token || (this.token && s.GetStoredData(planKey) !== this.raw))
        throw Error('CHANGED');
      const data = JSON.stringify({ token, selected: target, plans: this.plans });
      s.SetStoredData(planKey, data);
      if (s.GetStoredData(planKey) !== data) throw Error('STORE');
      if (!this.token) {
        await this.writeControl(io, sessionVar, 'number', token);
        if (io.read(sessionVar) !== token || s.GetStoredData(planKey) !== data) throw Error('SESSION');
      }
      this.token = token;
      this.selected = target;
      this.raw = data;
      this.linkStatus = 'LINKED';
      return result;
    } catch {
      this.plans = JSON.parse(before);
      this.index = oldIndex;
      this.sheet = oldSheet;
      this.page = oldPage;
      this.linkStatus = 'CHECK LINK';
      return 'RETRY EFB LINK';
    }
  }
  private get d() {
    return this.plans[this.index];
  }
  // Delta's two simulated cargo stations lose 10,000 lb per bundle.
  // The green light alone is not evidence that a bundle left the aircraft.
  observe(r: Reader) {
    if (r('L:C17_PAYLOAD_MODE', 'enum') !== 1 || r('SIM ON GROUND', 'Bool') !== 0) {
      this.prior = undefined;
      return;
    }
    const weights = [3, 4].map((i) => r('PAYLOAD STATION WEIGHT:' + i, 'pounds'));
    const ok = weights.every((n) => n != null && n >= 0);
    if (
      ok &&
      this.prior &&
      r('L:C17_AD_GreenLT', 'Bool') === 1 &&
      weights.some((n, i) => Math.abs(this.prior![i] - n - 10000) < 1)
    ) {
      this.refresh(r);
      const fingerprint = weights.join('/');
      if (this.token && this.linkStatus === 'LINKED') {
        try {
          const saved = JSON.parse(storage().GetStoredData(recallKey) || '{}');
          if (
            saved.token === this.token &&
            saved.fingerprint === fingerprint &&
            Math.abs(Date.now() - saved.at) < 1500 &&
            this.last
          ) {
            this.prior = weights;
            return;
          }
        } catch {
          /* Replace an invalid previous recall. */
        }
      }
      this.last = { ...snapshot(r), id: this.plans[this.token ? this.selected : this.index].id };
      if (this.token && this.linkStatus === 'LINKED') {
        try {
          storage().SetStoredData(
            recallKey,
            JSON.stringify({ token: this.token, last: this.last, fingerprint, at: Date.now() }),
          );
        } catch {
          this.linkStatus = 'CHECK LINK';
        }
      }
    }
    this.prior = ok ? weights : undefined;
  }
  enter(origin: string) {
    this.returnTo = origin;
    this.sheet = 'menu';
    this.page = 0;
  }
  private open(sheet: Sheet, page = 0) {
    this.sheet = sheet;
    this.page = sheet === 'main' || sheet === 'chutes' ? page : 0;
  }
  pages() {
    return this.sheet === 'main' ? 5 : this.sheet === 'chutes' ? 2 : 1;
  }
  private back() {
    if (this.sheet === 'menu') return 'BACK';
    if (this.sheet === 'chutes' && this.parent !== 'menu') this.open(this.parent, 2);
    else this.open('menu');
    return '';
  }
  press(k: string, x: string) {
    const d = this.d,
      f = d.fields;
    if (k === 'EXEC') return 'DISPLAY ONLY';
    if (k === 'INDEX') {
      if (this.sheet === 'menu') return 'BACK';
      this.open('menu');
      return '';
    }
    if (k === 'NEXTPAGE' || k === 'PREVPAGE') {
      this.page = (this.page + (k === 'NEXTPAGE' ? 1 : this.pages() - 1)) % this.pages();
      return '';
    }
    if (this.sheet === 'menu') {
      if (k === 'R6') return this.back();
      if (k === 'L1' || k === 'L2') {
        this.index = +k[1] - 1;
        this.open('main');
      } else if (k === 'R1' || k === 'R2') {
        this.index = +k[1] - 1;
        this.open(k === 'R1' ? 'combo' : 'halo');
      } else if (k === 'L3') {
        this.parent = 'menu';
        this.open('chutes');
      } else if (k === 'R3') this.open('recall');
      else if (k === 'L4') this.open('main', 3);
      else if (k === 'R4') this.open('main', 4);
      else if (k === 'L6') this.open('link');
      else return 'NOT AVAILABLE';
      return '';
    }
    if (this.sheet === 'chutes') {
      if (k === 'R6') return this.back();
      const pick = this.choices()[+k[1] - 1];
      if (!pick) return 'NOT AVAILABLE';
      const qty = x || '1';
      if (!/^[1-9]$/.test(qty) || +qty > pick[1]) return 'CHECK QTY';
      d.chute = pick[0];
      d.quantity = qty;
      this.back();
      return 'USED';
    }
    if (k === 'R6' && (this.sheet !== 'main' || (this.page !== 0 && this.page !== 3 && this.page !== 4)))
      return this.back();
    if (this.sheet === 'recall') return 'READ ONLY';
    if ((this.sheet === 'combo' && k === 'L3') || (this.sheet === 'main' && this.page === 2 && k === 'L4')) {
      this.parent = this.sheet;
      this.open('chutes', 1);
      return '';
    }
    if (this.sheet === 'main' && this.page === 4 && k === 'R1') {
      d.timed = !d.timed;
      return '';
    }
    if (this.sheet === 'combo' && k === 'L2') {
      d.exit = d.exit === 'DOOR' ? 'RAMP' : 'DOOR';
      return '';
    }
    if (this.sheet === 'main') {
      if (this.page === 0) {
        if (k === 'R6') {
          d.on = !d.on;
          return '';
        }
        if (k === 'L4') {
          d.over = !d.over;
          return '';
        }
        if (k === 'L6') {
          d.slow = !d.slow;
          return '';
        }
        if (k === 'L2' || k === 'R2' || k === 'L3' || k === 'R3') {
          const key = k[1] === '2' ? 'ip' : d.on ? 'pi' : 'carp';
          if (x === 'DELETE') {
            delete f[key + 'Lat'];
            delete f[key + 'Lon'];
            return 'USED';
          }
          const parts = coordinate(x);
          if (!parts) return 'NDDMMSSWDDDMMSS';
          [f[key + 'Lat'], f[key + 'Lon']] = parts;
          return 'USED';
        }
      }
      if (this.page === 2) {
        if (k === 'L2') {
          d.exit = d.exit === 'DOOR' ? 'RAMP' : 'DOOR';
          return '';
        }
        if (k === 'L6') {
          d.dual = !d.dual;
          return '';
        }
      }
      if (this.page === 3) {
        if (k === 'L1') {
          d.config = d.config === 'FLAPS' ? '0/RET' : 'FLAPS';
          d.deck = d.config === '0/RET';
          return '';
        }
        if (k === 'R1') {
          d.deck = !d.deck;
          return '';
        }
        if (k === 'R6' && !x) return this.back();
      }
      if (this.page === 4) {
        if (k === 'L3') {
          d.updateWind = !d.updateWind;
          return '';
        }
        if (k === 'R6') {
          d.complete = !d.complete;
          return '';
        }
      }
    }

    const prefix = this.sheet === 'main' ? String(this.page || '') : this.sheet;
    const rule =
      fields[prefix + k] ||
      (this.sheet === 'combo' && ['L1', 'R2', 'R3', 'R4', 'R5'].includes(k) ? fields['2' + k] : null);
    if (!rule) return 'READ ONLY';
    const [key, matcher] = rule;
    if (x === 'DELETE') delete f[key];
    else if (!x) return f[key] ? 'COPY ' + f[key] : 'ENTER DATA';
    else if (!x.trim() || !matcher.test(x) || (key === 'axis' && parseFloat(x) > 360)) return 'INVALID ENTRY';
    else f[key] = x;
    return 'USED';
  }
  private choices(): [string, number, string][] {
    return this.page
      ? [
          ['G12E', 3, '600-2.7K'],
          ['G14', 1, '50-5K'],
          ['RK', 2, 'KIT'],
          ['RRC', 1, 'CRAFT'],
        ]
      : [
          ['G12D', 3, ''],
          ['G12E', 3, ''],
          ['G14', 1, ''],
          ['T-10A', 1, ''],
        ];
  }
  model(r: Reader, scratch: string, message: string) {
    const d = this.d,
      f = d.fields;
    const field = (k: string, suffix = '') => (f[k] ? f[k] + suffix : dash);
    const pick = (v: boolean) => (v ? 'YES' : 'NO');
    const tot = field('tot').replace(/(\d)$/, '$1Z');
    let title = d.id + ' ',
      rows: Row[] = [],
      count = this.page + 1 + '/' + this.pages();
    if (this.sheet === 'menu') {
      title = 'AIRDROP INDEX';
      rows = [
        ['<AD01', 'COMBO>', this.plans[0].fields.name || 'WAYPOINTS', 'AD01'],
        ['<AD02', 'HALO>', this.plans[1].fields.name || 'WAYPOINTS', 'AD02'],
        ['<CDS CHUTES', 'RECALL>', d.id, this.last?.id || 'NO DROP'],
        ['<FLIGHT DATA', 'PROGRESS>'],
        [
          r('L:C17_AD_GreenLT', 'Bool') === 1
            ? 'GREEN'
            : r('L:C17_AD_AmberLT', 'Bool') === 1
              ? 'AMBER'
              : r('L:C17_AD_RedLT', 'Bool') === 1
                ? 'RED'
                : '---',
          r('L:C17_PAYLOAD_MODE', 'enum') === 1 ? 'AIRDROP' : 'STATIC',
          'DROP LIGHT',
          'PAYLOAD',
        ],
        ['<EFB LINK', 'RETURN>'],
      ];
    } else if (this.sheet === 'link') {
      title = 'EFB AIRDROP';
      const s = cargoState(r);
      rows = [
        [
          '<MANUAL',
          'AUTO>',
          'DROP MODE',
          s.loaded ? s.modeName : 'NO LOAD',
          s.loaded && s.mode === 1,
          s.loaded && s.mode === 0,
        ],
        ['<' + s.waypoint, s.next, 'WP / COUNT', 'ACTIVE WP'],
        [s.distance, s.time, 'WP DIST', 'WP ETE'],
        [s.loaded ? 'LOADED' : 'USE TABLET', this.linkStatus, 'CARGO', 'DRAFT SYNC'],
        [d.id, d.fields.name || dash, 'PLAN', 'CODE NAME'],
        ['', 'RETURN>'],
      ];
    } else if (this.sheet === 'chutes') {
      title = 'CARP:CDS CHUTES';
      rows = this.choices().map(([name, max, desc], j) => {
        const selected = name === d.chute;
        return [
          '→' + (selected ? d.quantity : '1'),
          (desc ? desc + ' ' : '') + '*',
          name + ':' + (max === 1 ? '1' : '1-' + max),
          this.page ? ['LBS', '', 'RECOVERY', 'RAIDING'][j] : 'MAIN',
          selected,
          false,
        ];
      });
      rows.push([], ['', 'RETURN>']);
    } else if (this.sheet === 'recall') {
      const s = this.last;
      title = (s?.id || d.id) + ' RECALL';
      rows = [
        [s?.gs || dash, dash, 'GS/DRIFT', 'MEW'],
        [s?.hdg || dash, dash, 'HDG', 'SFC WIND'],
        [s?.radar || dash, s?.wind || dash, 'RADAR ALT', 'ALT WIND'],
        [s?.lat || dash, s?.lon || dash, 'RELEASE LAT', '/ LONG'],
        [dash, dash, 'CARP', 'REL POSN'],
        [s?.time || dash, 'RETURN>', 'TOT'],
      ];
    } else if (this.sheet === 'halo') {
      title += 'HALO BALLISTICS';
      rows = [
        ['', field('dcel'), '', 'DCEL TIME'],
        [field('dval'), field('hv'), 'D VALUE', 'HV RT OF FALL'],
        ['', field('dist'), '', 'DCEL DIST'],
        ['', field('delay'), '', 'DELAY TIME'],
        [field('act'), '', 'ACTUATION ALT AGL/TEMP'],
        ['', 'RETURN>'],
      ];
    } else if (this.sheet === 'combo') {
      title += 'COMBO BALLISTICS';
      rows = [
        [field('weight'), field('gate'), 'ELEM WT/STN', 'GATE'],
        ['→' + d.exit, field('fall'), 'EXIT STN', 'RATE OF FALL'],
        [d.chute + '/' + d.quantity, field('vdt'), 'MAIN/QTY', 'VD/TFC'],
        ['', field('et'), '', 'ET/DQ'],
        ['', field('ft'), '', 'FTT/FTD'],
        [field('correction'), 'RETURN>', 'PI CORRECTION', ''],
      ];
    } else if (this.page === 0) {
      title += 'WAYPOINTS';
      const target = d.on ? 'pi' : 'carp';
      rows = [
        [field('name'), field('axis'), 'CODE NAME', 'DZ AXIS'],
        [field('ipLat'), field('ipLon'), 'IP'],
        [field(target + 'Lat'), field(target + 'Lon'), target.toUpperCase()],
        ['→' + pick(d.over), field('ipdist', 'NM'), 'IP OVERFLY', 'IP DIST'],
        [field('stab', 'NM'), field('slowdown', 'NM'), 'STAB', 'SLOWDOWN'],
        ['→' + (d.slow ? 'SLOW' : 'NORMAL'), (d.on ? 'ON' : 'OFF') + '←', 'DECEL', 'BALLISTICS'],
      ];
    } else if (this.page === 1) {
      title += 'DATA';
      rows = [
        [tot, field('baro'), 'TOT', 'DZ BARO'],
        [field('alt', 'AGL'), field('entry', 'NM'), 'DROP ALT', 'DZ ENTRY/EXIT'],
        [field('safety'), field('exitAlt', 'FT'), 'TE/SAFETY', 'EXIT ALT'],
        [field('elev'), field('esc'), 'EL/HI PT', 'DZ ESC'],
        [field('wind'), field('temp'), 'PRED WIND', 'SFC/ALT TEMP'],
        [field('dimensions'), 'RETURN>', 'LEAD/WIDTH'],
      ];
    } else if (this.page === 2) {
      title += 'BALLISTICS';
      rows = [
        [field('weight'), field('lock'), 'ELEM WT/STN', 'LOCK'],
        ['→' + d.exit, field('fall'), 'EXIT STN', 'RATE OF FALL'],
        [field('extract'), field('vdt'), 'EXTRACTION', 'VD/TFC'],
        [d.chute + '/' + d.quantity, field('et'), 'MAIN/QTY', 'ET/DQ'],
        [field('station'), field('ft'), 'FWD STN', 'FTT/FTD'],
        ['→' + pick(d.dual), 'RETURN>', 'DUAL ROW'],
      ];
    } else if (this.page === 3) {
      title += 'FLIGHT DATA';
      const stats = snapshot(r);
      const idx = r('FLAPS HANDLE INDEX', 'number');
      const pos = r('TRAILING EDGE FLAPS LEFT ANGLE', 'degrees');
      const head = d.deck
        ? ['→' + d.config, 'DECK←', 'CONFIG', 'DECK/IAS']
        : ['→' + d.config, value(idx) + '    ' + value(pos), 'CONFIG', 'FLAP IDX POS'];
      rows = [
        head,
        [f.ias || value(r('AIRSPEED INDICATED', 'knots')), dash, 'IAS', 'DECK RANGE'],
        [field('angle'), field('entryIas'), 'DECK ANGLE', 'ENTRY IAS'],
        [stats.hdg + '/' + stats.gs.split('/')[1], field('entryVs'), 'HDG/DRIFT', 'ENTRY V/S'],
        [field('usable', 'S'), field('exitIas'), 'USABLE DZ', 'EXIT IAS'],
        [dash, field('vs'), 'VIS DIST/TIME', 'EXIT V/S'],
      ];
    } else {
      title += 'PROGRESS';
      const gps = cargoState(r);
      const stats = snapshot(r);

      rows = [
        [
          d.on ? dash : 'BLSTICS OFF',
          d.timed ? 'TIME*' : 'TMR*',
          'CARP',
          'VIS',
          !d.on,
          false,
          { label: 'IND ALT', value: value(r('INDICATED ALTITUDE', 'feet')), x: 650 },
        ],
        [field('adjust'), dash, 'ADJUSTMENT', 'XTRK ERROR'],
        ['→' + (d.updateWind ? 'AUTO' : 'ENT'), stats.wind, 'UPDT WIND', 'ALT WIND'],
        [
          gps.distance,
          dash,
          'WP DIST',
          'MEW',
          true,
          false,
          { label: 'WP ETE', value: gps.time, reverse: true },
        ],
        [tot, dash, 'TOT', 'SFC WIND', false, false, { label: 'ΔT', value: '----' }],
        [dash, pick(d.complete) + '←', 'AD RNP/ANP', 'COMPLETE'],
      ];
    }
    return { title, rows, count, scratch, message, airdrop: true };
  }
}
