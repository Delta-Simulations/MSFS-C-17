import { alignmentView, alignPrefix } from '../shared/Alignment';
import { rr17Include } from '../shared/LoadScript';
import { decodeEvent } from './Keys';
import { createIO, timeout } from './IO';
import { navService } from './Navigation';
import { progressRows, readFms } from './FlightPlan';
import { drawPanel } from './Panel';
import { Airdrop } from './Airdrop';
import { rrRouteTools } from '../shared/SimBrief';

// The D2 request and D3 feedback slots are one-based. Legacy MFDX only has
// one MAP enum, even though the ND buttons select two separate map formats.
const mfdLabels = ['OFF', 'PFD', 'CMP', 'MAP', 'ENG', 'EXP', 'OIL', 'CFG', 'CHT', 'TFC', 'SKE', 'WXR', 'CTR'];
const legacyMfdMode = (slot: number) => slot === 12 ? 2 : slot - 1;
const nextNdMode = (mode: number) => mode === 2 ? 1 : mode === 1 ? 7 : mode === 7 ? 11 : 2;

export function registerCdu(head: 1 | 2 | 3 | 4, tag: 'LWR_P' | 'LWR_CP' | 'UPR_P' | 'UPR_CP') {
  // Simulator only. No implicit autopilot command on import, validation or execution.
  // A cockpit key may request a GPS source or NAV hold only for a verified route.
  // The physical Delta LNAV button sends its request directly to the shared FMS.
  async function rrLink(h, command) {
    const { io, nav } = h,
      verified = h.ack;
    const guard = () => {
      if (!io.powered(head) || !verified || h.ack !== verified || h.page !== 'LINK')
        throw Error('CHECK EXEC');
      if (!verified.gps) throw Error('USE PILOT GPS');
      if (verified.draft !== JSON.stringify(h.plan)) throw Error('DRAFT CHANGED');
      if (
        io.read('AUTOPILOT APPROACH HOLD', 'Bool') !== 0 ||
        io.read('GPS IS DIRECTTO FLIGHTPLAN', 'Bool') !== 0
      )
        throw Error('CHECK NAV MODE');
      if (!io.yes('GPS IS ACTIVE FLIGHT PLAN') || !io.yes('GPS IS ACTIVE WAY POINT'))
        throw Error('NO GPS LEG');
      const point = verified.gps ? nav.gpsActive(verified.route) : verified.first;
      const lat = io.read('GPS WP NEXT LAT', 'degrees'),
        lon = io.read('GPS WP NEXT LON', 'degrees');
      if (
        !point ||
        !Number.isFinite(lat) ||
        !Number.isFinite(lon) ||
        !Number.isFinite(point.lat) ||
        !Number.isFinite(point.lon) ||
        io.read('GPS WP NEXT ID', 'string') !== point.icaoStruct.ident ||
        Math.abs(point.lat - lat) > 0.001 ||
        Math.abs(point.lon - lon) > 0.001
      )
        throw Error('LEG MISMATCH');
    };
    guard();
    await nav.check(verified.route, () => io.powered(head));
    guard();
    const gps = () => io.read('GPS DRIVES NAV1', 'Bool'),
      hold = () => io.read('AUTOPILOT NAV1 LOCK', 'Bool');
    if (command === 'SOURCE') {
      if (gps() === 1) return 'GPS SELECTED';
      if (gps() !== 0 || hold() !== 0 || io.read('AUTOPILOT MASTER', 'Bool') !== 0)
        throw Error('CHECK AP SOURCE');
      await io.put('K:TOGGLE_GPS_DRIVES_NAV1', 'number', 0);
    } else if (command === 'TRACK') {
      if (gps() !== 1) throw Error('SELECT GPS');
      if (!io.yes('AUTOPILOT MASTER') && !io.yes('AUTOPILOT FLIGHT DIRECTOR ACTIVE'))
        throw Error('CHECK AP OR FD');
      if (hold() === 1) return 'NAV HOLD ON';
      if (hold() !== 0) throw Error('CHECK NAV HOLD');
      await io.put('K:AP_NAV1_HOLD_ON', 'number', 0);
    } else throw Error('CHECK REQUEST');
    for (let i = 0; i < 18; i++) {
      guard();
      if (gps() === 1 && (command === 'SOURCE' || hold() === 1))
        return command === 'SOURCE' ? 'GPS SELECTED' : 'NAV HOLD ON';
      await new Promise((resolve) => setTimeout(resolve, 60));
    }
    throw Error('MODE UNCONFIRMED');
  }
  // Original single-line glyphs. All drawing is in the 1080 by 1004 panel texture.
  // Local X extents on DU glass: +83.48 to -79.08 mm. L1..L6 +51.6 to -59 mm.
  const side = ((head - 1) % 2) + 1,
    seat = side === 1 ? 'P' : 'CP',
    paired = head > 2 ? head - 2 : head + 2;
  const focusName = 'L:RR17_' + seat + '_FWD';
  interface DraftLeg {
    id: string;
    via?: string;
    hint?: any;
  }
  interface Draft {
    from: string;
    to: string;
    legs: DraftLeg[];
    sid?: any;
    star?: any;
    app?: any;
    dep?: string;
    arr?: string;
    preview?: boolean;
  }
  type ScreenRow = (string | number | boolean | undefined | null)[];
  // The preview channel has room for 160 points including both airports.
  const draftLimit = 158;
  const blankPlan = (): Draft => ({ from: '', to: '', legs: [] });
  const fmt = (x, d = 0) => (Number.isFinite(x) ? x.toFixed(d) : '---');
  const trim = (x, n = 12) => String(x || '').slice(0, n);
  const mhz = (x) => (x ? (x / 1000000).toFixed(3) : '---.---');
  // Numeric aircraft-local route channel. Each CDU owns one slot. No database or account data persisted.
  // Publish only complete geometry, then commit the positive serial last.
  function rrPreview(h,secondary=false) {
    const prefix = (secondary?'L:RR17_SEC_':'L:RR17_D1_') + head + '_';
    const put = (k, v) => {
      const send = (key, x) => h.io.put(prefix + key, 'number', x);
      if (!['BEAT', 'SERIAL', 'COMMIT'].includes(k)) return send(k, v);
      return Promise.all([send(k + 'HI', Math.floor(v / 1000000)), send(k, v % 1000000)]);
    };
    let nextBeat = 0,
      last = '',
      serial = 0,
      when = 0,
      dirty = false,
      accepted = false,
      writing = false,
      retryAt = 0,
      active = false;
    const clean = (p) => ({
      from: p.from,
      to: p.to,
      sid: p.sid,
      legs: p.legs.map((l) => ({ id: l.id, via: l.via || '', hint: l.hint })),
    });
    const current = () =>
      secondary ? clean(h.sec) : h.page === 'TABLET' && h.transfer && h.transfer.only ? h.transfer.plan : clean(h.plan);
    const pack = (s) => {
      let n = 0;
      if (!/^[A-Z0-9]{1,7}$/.test(s)) throw Error('IDENT');
      for (const ch of s) n = n * 37 + parseInt(ch, 36) + 1;
      return n;
    };
    function point(f) {
      const i = f.icaoStruct;
      if (
        !Number.isFinite(f.lat) ||
        Math.abs(f.lat) > 90 ||
        !Number.isFinite(f.lon) ||
        Math.abs(f.lon) > 180
      )
        throw Error('POS');
      return [pack(i.ident), f.lat, f.lon, Math.max(0, 'AWVN'.indexOf(i.type) + 1)];
    }
    async function resolve(p, valid) {
      if (!p.from || !p.to || p.from === p.to || p.legs.length > draftLimit) throw Error('GAP');
      const list = [point(await h.nav.lookup(p.from, true))];
      let prev = p.sid ? await h.nav.sidExit(p) : null;
      if (prev && p.legs.length && (p.legs[0].via || p.legs[0].id !== prev.ident)) {
        list.push(point(await h.nav.facility(prev)));
      }
      for (const l of p.legs) {
        if (!valid()) throw Error('CHANGED');
        const f = await h.nav.lookup(l.id, false, l.hint);
        if (l.via) {
          const chain = await h.nav.airway(prev, f.icaoStruct, l.via);
          if (!chain.length) throw Error('GAP');
          if (list.length + chain.length >= 160) return [];
          for (const i of chain) {
            if (!valid()) throw Error('CHANGED');
            list.push(point(await h.nav.facility(i)));
          }
        } else list.push(point(f));
        prev = f.icaoStruct;
      }
      list.push(point(await h.nav.lookup(p.to, true)));
      if (list.length > 160) return [];
      return list;
    }
    async function publish(id, p, ack) {
      const valid = () => serial === id && h.root && h.power && JSON.stringify(current()) === last;
      try {
        let list: number[][] = [],
          state = 0;
        if (p.preview) {
          // An OFP may have a valid route string but no positional navlog. Never invent coordinates.
          if (
            p.legs.length > 2 &&
            p.legs.length <= 160 &&
            p.legs.every((l) => Number.isFinite(l.lat) && Number.isFinite(l.lon))
          ) {
            list = p.legs.map((l, i) => [
              pack(l.id),
              l.lat,
              l.lon,
              (i === 0 || i === p.legs.length - 1 ? 1 : 2) + (l.via === 'GAP' ? 10 : 0),
            ]);
            state = 3;
          }
        } else if (p.from || p.to || p.legs.length) {
          try {
            list = await resolve(p, valid);
            state = !list.length ? 0 : ack ? 2 : 1;
          } catch (_) {
            state = -1;
            retryAt = Date.now() + 30000;
          }
        }
        if (!valid()) return;
        for (let j = 0; j < list.length; j += 5) {
          if (!valid()) return;
          const values: Promise<void>[] = [];
          list
            .slice(j, j + 5)
            .forEach((pt, i) => pt.forEach((x, k) => values.push(put('P' + (j + i) + '_' + k, x))));
          await Promise.all(values);
        }
        if (!valid()) return;
        await Promise.all([put('N', list.length), put('STATE', state)]);
        if (valid()) await put('COMMIT', id);
      } catch (_) {
        retryAt = Date.now() + 8000;
      } finally {
        writing = false;
      }
    }
    return function tick(on) {
      const now = Date.now();
      if (!on) {
        if (active) {
          active = false;
          serial++;
          dirty = false;
          last = '';
          retryAt = 0;
          put('BEAT', 0).catch(() => {});
        }
        return;
      }
      const p = current(),
        key = JSON.stringify(p);
      const ack = !secondary && !p.preview && !!h.ack && h.ack.gps && h.ack.draft === JSON.stringify(h.plan);
      if (!p.from && !p.to && !p.legs.length) {
        if (active) {
          active = false;
          serial++;
          dirty = false;
          last = '';
          retryAt = 0;
          put('BEAT', 0).catch(() => {});
        }
        return;
      }
      if (!active || key !== last || accepted !== ack) {
        active = true;
        last = key;
        accepted = ack;
        serial = Math.max(now, serial + 1);
        when = now + (ack ? 0 : 650);
        dirty = true;
        retryAt = 0;
        nextBeat = 0;
        put('SERIAL', serial).catch(() => {});
      }
      if (now >= nextBeat) {
        nextBeat = now + 1500;
        put('BEAT', now).catch(() => {});
      }
      if (!writing && retryAt && now >= retryAt) {
        retryAt = 0;
        dirty = true;
      }
      if (!writing && dirty && now >= when) {
        writing = true;
        dirty = false;
        publish(serial, p, ack);
      }
    };
  }
  class RRDisplay extends BaseInstrument {
    // Local to this display for the instrument session, independent of the
    // selected page, material brightness, and the shared route.
    amber = false;
    airdrop = new Airdrop();
    lamp = 'L:RR17_DU_' + tag + '_MSG';
    recover?: number | null;
    root: HTMLElement | null = null;
    signature: string;
    session: number;
    io: ReturnType<typeof createIO>;
    nav: ReturnType<typeof navService>;
    link: ReturnType<typeof rrRouteTools>;
    ack: any;
    transfer: any;
    navReady: boolean;
    plan: Draft;
    sec: Draft;
    page: string;
    start: string;
    pageNo: number;
    scratch: string;
    msg: string;
    busy: boolean;
    efb: ScreenRow[] & { rrImport?: any };
    readyRoute: any;
    skeReturn?: { page: string; pageNo: number };
    skeRestore?: number;
    power: boolean;
    shared: ReturnType<typeof readFms>;
    draftPicker: any;
    d6hold: boolean;
    pickDirect = false;
    rrSelect: boolean;
    rrInsert: boolean;
    gpsLoad: boolean;
    procs: any;
    fix: any;
    rrSource: any;
    pick: any;
    dbInit: boolean;
    dbRetry: number;
    last: number;
    d1: ReturnType<typeof rrPreview>;
    secondaryPreview: ReturnType<typeof rrPreview>;
    get templateID() {
      return 'RR17_' + tag;
    }
    get isInteractive() {
      return true;
    }
    get IsGlassCockpit() {
      return true;
    }
    connectedCallback() {
      super.connectedCallback();
      this.boot();
      if (this.recover == null && typeof setInterval === 'function')
        this.recover = setInterval(() => this.refresh(), 350);
    }
    refresh() {
      const node = this.querySelector<HTMLElement>('.rr17');
      if (!node) return;
      if (!this.root) this.boot();
      else if (this.root !== node) {
        this.root = node;
        this.signature = '';
        this.paint();
      } else if (Date.now() - (this.last || 0) > 340) this.paint();
      this.updateLamp();
    }
    Init() {
      super.Init();
      this.boot();
    }
    disconnectedCallback() {
      if (this.recover != null) clearInterval(this.recover);
      this.recover = null;
      if (this.io) this.updateLamp(false);
      if (this.nav) this.nav.destroy();
      this.session = (this.session || 0) + 1;
      this.root = null;
      if (typeof super.disconnectedCallback === 'function') super.disconnectedCallback();
    }
    boot() {
      if (this.root) return;
      this.root = this.querySelector('.rr17');
      if (!this.root) return;
      this.io = createIO(typeof SimVar === 'undefined' ? window.SimVar : SimVar);
      this.nav = navService(window, head);
      this.link = rrRouteTools(window);
      this.ack = null;
      this.transfer = null;
      this.navReady = false;
      this.plan = blankPlan();
      this.sec = blankPlan();
      this.page = head === 3 ? 'PROG' : head === 4 ? 'COMM' : 'IDX';
      this.start = this.page;
      this.pageNo = 0;
      this.scratch = '';
      this.msg = '';
      this.busy = false;
      this.efb = [];
      this.readyRoute = null;
      this.session = 1;
      this.power = false;
      this.paint();
    }
    Update() {
      super.Update();
      if (!this.root || this.root.isConnected === false) this.refresh();
      if (!this.root || Date.now() - (this.last || 0) < 180) return;
      this.paint();
      this.updateLamp();
    }
    // The MSG lamp follows settled messages, never keystrokes or short-lived busy prompts.
    updateLamp(lit = this.power && !this.busy && !!this.msg) {
      const desired = lit ? 1 : 0;
      if (this.io.read(this.lamp) === desired) return;
      try {
        this.io.put(this.lamp, 'number', desired).catch(() => {});
      } catch (_) {
        // A missing annunciator must never disable the screen.
      }
    }
    target() {
      return this.io.powered(paired) ? (this.io.yes(focusName) ? side + 2 : side) : head;
    }
    onInteractionEvent(args) {
      const e = decodeEvent(typeof args === 'string' ? args : args && args[0]);
      if (!e || !this.root || !this.io.powered(head)) return;
      if ((e.head && e.head !== head) || (e.seat && e.seat !== side)) return;
      if (e.mcp) {
        if (this.page === 'MAP') this.paint();
        return;
      }
      if (e.seat && this.target() !== head) return;
      if (this.busy) return;
      return this.press(e.key);
    }
    syncFms() {
      const old = this.shared;
      this.shared = readFms(this.io, old);
      if (this.shared !== old) {
        if (this.page === 'ALEGS' || this.page === 'AFPL') this.pageNo = 0;
      }
    }
    async candidates(id, plan, j) {
      const ids = await this.nav.lookup(id, false, { choices: true }),
        list: any[] = [];
      for (let i = 0; i < ids.length; i += 6) {
        const part = await Promise.all(
          ids.slice(i, i + 6).map((q) => this.nav.facility(q).catch(() => null))
        );
        for (const f of part) if (f) list.push(f);
      }
      if (!list.length) throw Error(id + ' NOT LOADED');
      if (list.length !== ids.length) throw Error(id + ' RETRY SEARCH');
      if (list.length > 1) {
        let ref = j && plan.legs[j - 1] && plan.legs[j - 1].hint;
        if (!ref && plan.from)
          try {
            ref = await this.nav.lookup(plan.from, true);
          } catch (_) {}
        if (!ref)
          ref = {
            lat: this.io.read('PLANE LATITUDE', 'degrees'),
            lon: this.io.read('PLANE LONGITUDE', 'degrees'),
          };
        if (Number.isFinite(ref.lat) && Number.isFinite(ref.lon)) {
          const r = Math.PI / 180,
            dist = (f) =>
              Math.acos(
                Math.min(
                  1,
                  Math.max(
                    -1,
                    Math.sin(ref.lat * r) * Math.sin(f.lat * r) +
                      Math.cos(ref.lat * r) * Math.cos(f.lat * r) * Math.cos((ref.lon - f.lon) * r)
                  )
                )
              );
          list.sort((a, b) => dist(a) - dist(b));
        }
      }
      return list;
    }
    async draftSelect(key, x) {
      const plan = this.plan,
        field = { L1: 'sid', R1: 'star', R2: 'app' }[key],
        origin = field === 'sid';
      const airport = origin ? plan.from : plan.to;
      if (!airport) return this.fail(origin ? 'ENTER ORIGIN' : 'ENTER DEST');
      if (x === 'DELETE') {
        delete plan[field];
        this.ack = null;
        this.scratch = '';
        this.msg = 'REMOVED';
        return;
      }
      if (x) return this.fail('CLEAR ENTRY');
      await this.run(
        'READ ' + airport,
        async () => {
          const apt = await this.nav.lookup(airport, true);
          const procs = (origin ? apt.departures : field === 'star' ? apt.arrivals : apt.approaches) || [];
          if (!procs.length) throw Error('NO ' + field.toUpperCase() + ' AT ' + airport);
          return { airport, field, procs, stage: 0, list: procs };
        },
        (a) => {
          this.draftPicker = a;
          this.goto('DRAFTLIST');
        }
      );
    }
    draftPick(row) {
      const a = this.draftPicker,
        p = this.plan;
      if (row === 6) {
        this.goto('DRAFTAD');
        return;
      }
      if (!a || a.airport !== (a.field === 'sid' ? p.from : p.to)) return this.fail('CHECK AIRPORT');
      const choice = a.list[this.pageNo * 5 + row - 1],
        s = window.rr17sdk;
      if (!choice) return this.fail('SELECT ITEM');
      if (a.stage === 0) {
        const q = (a.selected = choice);
        a.rw = '';
        a.tr = '';
        if (a.field === 'app') {
          if (q.runwayNumber) a.rw = s.RunwayUtils.getRunwayNameString(q.runwayNumber, q.runwayDesignator);
        } else if (q.runwayTransitions && q.runwayTransitions.length) {
          a.list = q.runwayTransitions.map((v) => ({
            name: s.RunwayUtils.getRunwayNameString(v.runwayNumber, v.runwayDesignation),
          }));
          a.stage = 1;
          this.pageNo = 0;
          return;
        }
      } else if (a.stage === 1) a.rw = choice.name;
      else a.tr = choice.none ? '' : choice.name;
      const q = a.selected,
        ts = (a.field === 'app' ? q.transitions : q.enRouteTransitions) || [];
      if (a.stage !== 2 && ts.length) {
        a.list = ts
          .filter((v) => v.name)
          .concat([{ name: a.field === 'app' ? 'VECTORS' : 'NONE', none: true }]);
        a.stage = 2;
        this.pageNo = 0;
        return;
      }
      const other = a.field === 'app' ? p.star : a.field === 'star' ? p.app : null;
      if (other && other.rw && a.rw && other.rw !== a.rw) return this.fail('RWY MISMATCH');
      const rec: { name: string; airport: string; tr: string; rw: string; type?: string; suffix?: string } =
        { name: q.name, airport: a.airport, tr: a.tr, rw: a.rw };
      if (a.field === 'app') {
        rec.type = s.ApproachUtils.typeToName(q.approachType);
        rec.suffix = q.approachSuffix || '';
        if (!rec.type) return this.fail('UNSUPPORTED APP');
      }
      if (!rec.name || a.procs.filter((v) => v.name === q.name).length !== 1)
        return this.fail('CHECK PROC NAME');
      p[a.field] = rec;
      this.ack = null;
      this.goto('DRAFTAD');
      this.msg = 'DRAFT UPDATED';
    }
    primary(k) {
      this.syncFms();
      this.goto(this.shared && ['FPL', 'LEGS'].includes(k) ? 'A' + k : k);
    }
    goto(p) {
      this.skeReturn = undefined;
      this.d6hold = false;
      this.pickDirect = false;
      this.rrSelect = false;
      this.rrInsert = false;
      this.gpsLoad = false;
      this.page = p;
      this.pageNo = 0;
      this.readyRoute = null;
    }
    fail(t) {
      this.msg = t;
    }
    activePlan() {
      return this.page === 'SEC' || this.page === 'SLEGS' ? this.sec : this.plan;
    }
    async run(message, fn, success) {
      const token = this.session;
      this.busy = true;
      this.msg = message;
      this.paint();
      try {
        const value = await fn();
        if (token === this.session && this.io.powered(head)) {
          this.msg = '';
          success(value);
        }
      } catch (e) {
        if (token === this.session)
          this.msg = e && /^[A-Z0-9 .]+$/.test(e.message) ? trim(e.message, 18) : 'DATA UNAVAILABLE';
      } finally {
        if (token === this.session) {
          this.busy = false;
          this.paint();
        }
      }
    }
    async d6(op, index?, arg?) {
      const f = this.shared,
        io = this.io;
      if (!f) return this.fail('NO FMS PLAN');
      const base = 'L:RR17_D6_' + head + '_',
        get = (k) => io.read(base + k, 'number'),
        put = (k, v) => io.put(base + k, 'number', v);
      await this.run(
        'FMS REQUEST',
        async () => {
          const when = Date.now(),
            id = (((get('REQ') || 0) + 1) % 999999) + 1,
            txt = arg || '';
          await Promise.all(
            [
              put('SER', f.serial % 1e6),
              put('SERHI', Math.floor(f.serial / 1e6)),
              put('TIMEHI', Math.floor(when / 1e6)),
              put('TIMELO', when % 1e6),
              put('REV', f.revision || 0),
              put('IDX', index || 0),
              put('OP', op),
            ].concat(Array.from({ length: 18 }, (_, i) => put('C' + i, txt.charCodeAt(i) || 0)))
          );
          await put('REQ', id);
          while (Date.now() - when < 7000) {
            await new Promise((ok) => setTimeout(ok, 100));
            if (get('ACK') === id) {
              if (get('RESULT') !== 1)
                throw Error(
                  Array.from({ length: 18 }, (_, i) => String.fromCharCode(get('E' + i) || 32))
                    .join('')
                    .trim()
                );
              return;
            }
          }
          throw Error('CHECK FMS STATE');
        },
        () => {
          this.scratch = '';
          this.syncFms();
          this.goto(op === 14 ? 'LINK' : op >= 12 ? 'VNAV' : op >= 6 && op <= 8 ? 'LINK' : 'ALEGS');
          this.msg =
            op === 14
              ? 'NAV HOLD ON'
              : op >= 12
                ? op === 12
                  ? 'CHECK VS MODE'
                  : 'CHECK AP MODE'
                : op === 4
                  ? 'EXEC COMPLETE'
                  : op === 5
                    ? 'CANCELLED'
                    : op >= 6 && op <= 8
                      ? 'CHECK GUIDANCE'
                      : 'REVIEW MOD';
        }
      );
    }
    // The on-side inner MFD reports its actual format independently of the requested page.
    skeDisplay() {
      const mfd = side + 1,
        r = this.io.read;
      const slot = 'L:RR17_D2_MFD' + mfd;
      const live = r('L:RR17_D3_LIVE_' + mfd, 'number');
      const age = ((Math.floor(Date.now() / 1000) % 1000000) - live + 1000000) % 1000000;
      const shown = Number.isFinite(live) && age <= 4 ? r('L:RR17_D3_SHOWN_' + mfd, 'number') : null;
      const request = r(slot, 'number');
      const current = request > 0 ? request : shown;
      return { mfd, slot, shown, current };
    }
    async selectSke(restore: boolean) {
      const { mfd, slot, current } = this.skeDisplay();
      if (restore && (!this.skeRestore || current !== 10)) return this.fail('NO RESTORE');
      if (!restore && current === 10) return;
      const mode = restore ? this.skeRestore! : 10;
      await this.run(
        'SELECT MFD',
        async () => {
          await this.io.put(slot, 'number', mode);
          await this.io.put('L:MFDX' + mfd + ' mode', 'enum', legacyMfdMode(mode));
        },
        () => {
          this.skeRestore = !restore && Number.isInteger(current) && current >= 1 && current < mfdLabels.length
            ? current : undefined;
        }
      );
    }
    checkedTransfer() {
      const pending = (this.rrSource || this.link).read();
      if (!pending || JSON.stringify(pending) !== JSON.stringify(this.transfer))
        throw Error('RELOAD TABLET');
      return pending;
    }
    async prepareTransfer() {
      // Resolve the complete dispatch without mutating the stored packet or the current local draft.
      const candidate = { ...this.checkedTransfer() };
      if (!candidate.only) {
        if (!candidate.plan || candidate.plan.preview) throw Error('CHECK TRANSFER');
        return { draft: candidate.plan, route: await this.nav.prepare(candidate.plan) };
      }
      if (!candidate.proc) throw Error(candidate.reason || 'GAPS NO EXEC');
      const route = await this.nav.rrProcedure(candidate);
      if (!candidate.draft) throw Error('CHECK DRAFT');
      if (candidate.draft.legs.length > draftLimit) throw Error('ROUTE TOO LONG');
      return { draft: candidate.draft, route };
    }
    async executeComplete() {
      const page = this.page,
        token = this.session,
        io = this.io;
      const tablet = page === 'TABLET' || page === 'LOADTAB' || page === 'PROC';
      const native = page === 'EFB' || page === 'EFBLOAD';
      const snapshot = JSON.stringify(this.plan);
      const powered = () => token === this.session && io.powered(head);
      const check = () => {
        if (!powered()) throw Error('NO POWER');
        if (this.page !== page || this.scratch || JSON.stringify(this.plan) !== snapshot)
          throw Error('DRAFT CHANGED');
        if (this.shared && this.shared.mod) throw Error('CHECK MOD');
        if (io.read('L:RR17_D1_5_GUIDE', 'number') === 1) throw Error('GUIDANCE ACTIVE');
        // Retain the existing parked-import guard for SimBrief procedure transfers.
        if (tablet && this.transfer && this.transfer.only && this.transfer.proc) {
          const gs = io.read('GROUND VELOCITY', 'knots');
          if (
            io.read('SIM ON GROUND', 'Bool') !== 1 ||
            !Number.isFinite(gs) ||
            Math.abs(gs) >= 1 ||
            [
              'AUTOPILOT MASTER',
              'AUTOPILOT NAV1 LOCK',
              'AUTOPILOT APPROACH HOLD',
              'GPS IS DIRECTTO FLIGHTPLAN',
              'GPS IS APPROACH ACTIVE',
            ].some((k) => io.read(k, 'Bool') !== 0)
          )
            throw Error('PARK AND NAV OFF');
        }
      };
      await this.run(
        'CHECK FULL ROUTE',
        async () => {
          check();
          let draft = this.plan,
            route;
          if (page === 'PROC' || page === 'REVIEW') {
            if (!this.readyRoute) throw Error('CHECK DRAFT');
            route = this.readyRoute;
          } else if (tablet) {
            ({ draft, route } = await this.prepareTransfer());
          } else if (native) {
            const source = this.efb.rrImport;
            if (!source)
              throw Error(
                this.efb.some((r) => r[0] === 'DEPARTURE' || r[0] === 'ARR / APP')
                  ? 'EFB PROC UNSUP'
                  : 'EFB READ ONLY'
              );
            const fresh = (await this.nav.current()).rrImport;
            if (!fresh || fresh.signature !== source.signature) throw Error('RELOAD EFB');
            draft = this.link.validate(fresh.candidate);
            route = await this.nav.prepare(draft);
            if ((await this.nav.current()).rrImport?.signature !== source.signature)
              throw Error('RELOAD EFB');
          } else route = await this.nav.prepare(draft);
          check();
          // One submit, then wait for the newly committed serial and proof. Never engage guidance.
          this.msg = 'WAIT READBACK';
          let submitted = false;
          const result = await this.nav.execute(route, () => {
            if (!submitted) {
              check();
              if (tablet) this.checkedTransfer();
              submitted = true;
            }
            return powered();
          });
          return { draft, route, result };
        },
        ({ draft, route, result }) => {
          this.plan = draft;
          this.ack = { route, gps: false, first: this.nav.first(route), draft: JSON.stringify(draft) };
          this.goto('AFPL');
          this.msg = result;
        }
      );
    }
    async press(k) {
      if (!this.io.powered(head) || this.busy) return;
      const prev = this.msg;
      this.msg = '';
      const x = this.scratch,
        p = this.page,
        plan = this.activePlan(),
        io = this.io;
      if (p === 'AIRDROP' && (/^[LR][1-6]$/.test(k) || ['INDEX', 'EXEC', 'PREVPAGE', 'NEXTPAGE'].includes(k))) {
        const ad=this.airdrop;
        this.busy=true;
        let result;
        try {
          result=await ad.input(k,x,io);
        } finally {
          if(this.airdrop===ad)this.busy=false;
        }
        if(ad!==this.airdrop||this.page!==p)return;
        if (result === 'BACK') {
          this.goto(this.airdrop.returnTo);
          this.pageNo = 1;
        } else if (result === 'USED') this.scratch = '';
        else if (result.startsWith('COPY ')) this.scratch = result.slice(5);
        else if (result) this.fail(result);
        return this.paint();
      }
      if ((p === 'MSN' || p === 'IDX') && this.pageNo === 1 && k === 'L5') {
        if(!window.GetStoredData && window.document) {
          rr17Include(window,'/JS/dataStorage.js').catch(()=>{});
        }
        this.airdrop.enter(p);
        this.goto('AIRDROP');
        return this.paint();
      }
      if (k === 'MSG') {
        this.updateLamp(false);
        return this.paint();
      }
      if (k === 'SKE' || (p === 'SKE' && k === 'L6')) {
        // Visit the status page without forfeiting a draft, its review position or scratchpad.
        if (p === 'SKE' && this.skeReturn) {
          this.page = this.skeReturn.page;
          this.pageNo = Math.min(this.skeReturn.pageNo, Math.max(0, this.pages() - 1));
          this.skeReturn = undefined;
        } else {
          this.skeReturn = { page: p, pageNo: this.pageNo };
          this.page = 'SKE';
          this.pageNo = 0;
        }
        return this.paint();
      }
      if (k === 'AD' && (!this.shared || ['FPL', 'LEGS', 'DRAFTLIST', 'DRAFTAD'].includes(p))) {
        this.goto('DRAFTAD');
        return this.paint();
      }
      if (k === 'HOLD' && !this.shared) {
        this.fail('NO FMS PLAN');
        return this.paint();
      }
      if (k === 'HOLD') {
        this.goto('ALEGS');
        this.msg = 'COURSE L/R THEN L';
        this.d6hold = true;
        return this.paint();
      }
      if (k === 'EXEC' && x) {
        this.fail('CLEAR ENTRY');
        return this.paint();
      }
      if (this.shared && this.shared.mod && k === 'EXEC' && ['AFPL', 'ALEGS', 'AD'].includes(p))
        return this.d6(4);
      if (
        k === 'EXEC' &&
        !this.gpsLoad &&
        ['TABLET', 'LOADTAB', 'PROC', 'REVIEW', 'FPL', 'LEGS', 'DRAFTAD', 'EFB', 'EFBLOAD'].includes(p)
      )
        return this.executeComplete();
      if (p === 'PROC' && k === 'L6') this.goto('TABLET');
      else if (k === 'EXEC') {
        // Only the explicit pilot GPS LOAD fallback can modify the legacy panel GPS.
        if (p !== 'REVIEW' || !this.gpsLoad || !this.readyRoute)
          this.fail(['FIXLIST', 'DRAFTLIST', 'D6LIST'].includes(p) ? 'FINISH SELECTION' : 'USE FLT PLN');
        else if (this.pageNo !== this.pages() - 1) this.fail('CHECK ALL PAGES');
        else {
          const route = this.readyRoute,
            token = this.session;
          this.readyRoute = null;
          this.ack = null;
          await this.run(
            'WAIT READBACK',
            () =>
              this.nav.loadGps(
                route,
                () => this.session === token && io.powered(head),
                this.rrInsert,
                this.rrSelect
              ),
            (m) => {
              this.ack = {
                route,
                gps: m === 'GPS PLAN MATCH',
                first: this.nav.first(route),
                draft: JSON.stringify(this.plan),
              };
              this.goto(this.ack.gps ? 'FPL' : 'AFPL');
              this.msg = m;
            }
          );
          if (
            this.page === 'REVIEW' &&
            this.gpsLoad &&
            !this.rrSelect &&
            !this.rrInsert &&
            this.msg === 'SELECT FIRST FIX' &&
            token === this.session &&
            io.powered(head)
          ) {
            this.rrSelect = true;
            this.readyRoute = route;
            this.msg = 'EXEC SELECTS LEG';
          } else if (
            this.page === 'REVIEW' &&
            this.gpsLoad &&
            !this.rrInsert &&
            this.msg === 'FIX MISSING' &&
            token === this.session &&
            io.powered(head)
          ) {
            this.rrInsert = true;
            this.readyRoute = route;
            this.msg = 'EXEC TO INSERT';
          } else if (this.page === 'REVIEW') this.goto('FPL');
        }
      } else if (k === 'DELETE' || k === 'SIGN') {
        if (p === 'REVIEW') {
          this.goto('FPL');
          this.fail('REVIEW CANCELLED');
        } else if (k === 'DELETE') this.scratch = 'DELETE';
        else if (x === 'DELETE') this.scratch = '';
        else if (x.startsWith('-')) this.scratch = x.slice(1);
        else if (x.length < 18) this.scratch = '-' + x;
        else this.fail('ENTRY TOO LONG');
      } else if (k === 'FOCUS' || (p === 'IDX' && this.pageNo === 1 && k === 'L6')) {
        if (!io.powered(paired)) this.fail('OTHER DU OFF');
        else {
          const forward = !io.yes(focusName);
          await this.run(
            'SELECT MCK',
            async () => {
              await io.put(focusName, 'Bool', forward ? 1 : 0);
              if (io.yes(focusName) !== forward) throw Error('MCK UNCONFIRMED');
            },
            () => (this.msg = forward ? 'MCK FWD' : 'MCK AFT')
          );
        }
      } else if (k === 'CLR' || k === 'CLEAR') {
        if (k === 'CLEAR' || x === 'DELETE') this.scratch = '';
        else if (!prev) this.scratch = x.slice(0, -1);
        if (p === 'REVIEW') this.goto('FPL');
      } else if (k === 'IDX' || k === 'INDEX') this.goto(k === 'IDX' ? 'IDX' : 'MSN');
      else if (
        [
          'COMM',
          'PROG',
          'DIRECT',
          'FPL',
          'PERF',
          'POS',
          'SEC',
          'TOLD',
          'AD',
          'LEGS',
          'NAV',
          'INIT',
          'VNAV',
        ].includes(k)
      )
        this.primary(k);
      else if (k === 'NEXTPAGE' || k === 'PREVPAGE') {
        const max = this.pages();
        if (p === 'REVIEW')
          this.pageNo = Math.min(max - 1, Math.max(0, this.pageNo + (k === 'NEXTPAGE' ? 1 : -1)));
        else this.pageNo = (this.pageNo + (k === 'NEXTPAGE' ? 1 : max - 1)) % max;
      } else if (/^[A-Z0-9.+/-]$/.test(k) || k === 'SPACE') {
        if (p === 'REVIEW') {
          this.goto('FPL');
          this.fail('REVIEW CANCELLED');
        } else if (x === 'DELETE') this.scratch = k === 'SPACE' ? '' : k;
        else if (x.length >= 18) this.fail('ENTRY TOO LONG');
        else this.scratch += k === 'SPACE' ? ' ' : k;
      } else if (/^[LR][1-6]$/.test(k)) {
        const n = k[0] === 'L' ? 1 : 2;
        const row = Number(k[1]);
        if (p === 'SKE') {
          if (k === 'L3' || k === 'R3') await this.selectSke(k === 'R3');
          else if (k === 'R6') this.goto('IDX');
          else this.fail('USE SHOW SKE');
          return this.paint();
        }
        if (p === 'DRAFTLIST') {
          this.draftPick(row);
          return this.paint();
        }
        if (p === 'DRAFTAD') {
          if (['L1', 'R1', 'R2'].includes(k)) await this.draftSelect(k, x);
          else if (k === 'L6') this.goto('FPL');
          else if (k === 'R6') this.goto('IDX');
          else this.fail('SELECT PROCEDURE');
          return this.paint();
        }
        if (p === 'VNAV' && this.shared && ['L5', 'R5'].includes(k)) return this.d6(k === 'L5' ? 12 : 13);
        if (p === 'ALEGS' && this.shared && !this.shared.mod && !this.d6hold && k === 'R6') {
          if (x) {
            const matches: number[] = [];
            this.shared.legs.forEach((l, i) => { if (l[0] === x && x !== 'DISCONT') matches.push(i); });
            if (!matches.length) return this.fail('NOT IN ACT PLAN');
            if (matches.length === 1) return this.d6(1, matches[0], '');
            this.pageNo = Math.floor(matches[0] / 5);
            this.scratch = '';
            this.pickDirect = true;
            this.msg = 'SELECT DUPLICATE';
          } else {
            this.pickDirect = !this.pickDirect;
            if (this.pickDirect) this.msg = 'LEFT KEY OR IDENT';
          }
          return this.paint();
        }
        if (p === 'ALEGS' && this.shared && row <= 5) {
          const idx = this.pageNo * 5 + row - 1;
          if (!this.shared.legs[idx]) return this.fail('SELECT FIX');
          if (this.shared.mod) return this.fail('EXEC OR CANCEL');
          if (this.pickDirect && n === 2) return this.fail('USE LEFT KEY');
          if (n === 2) return this.d6(3, idx, x);
          if (this.d6hold) return this.d6(2, idx, x);
          if (x && x !== 'DCT') return this.fail('USE DCT OR HOLD');
          return this.d6(1, idx, '');
        } else if (p === 'ALEGS' && this.shared && this.shared.mod && k === 'R6') return this.d6(5);
        else if (p === 'AD' && this.shared && ['L1', 'R1', 'R2'].includes(k)) {
          const op = { L1: 9, R1: 10, R2: 11 }[k],
            f = this.shared;
          if (x) return this.d6(op, 0, x);
          await this.run(
            'READ PROCEDURES',
            async () => {
              const apt = await this.nav.lookup(op === 9 ? f.from : f.to, true);
              const list = op === 9 ? apt.departures : op === 10 ? apt.arrivals : apt.approaches;
              if (!list || !list.length) throw Error('NO PROCEDURES');
              return list;
            },
            (list) => {
              this.procs = { op, list, serial: f.serial, revision: f.revision };
              this.goto('D6LIST');
            }
          );
        } else if (p === 'D6LIST') {
          const a = this.procs;
          if (!a || !this.shared || a.serial !== this.shared.serial || a.revision !== this.shared.revision)
            return this.fail('PLAN CHANGED');
          if (row === 6) {
            this.goto('AD');
            return this.paint();
          }
          const selected = a.list[this.pageNo * 5 + row - 1];
          if (!selected) return this.fail('SELECT PROC');
          const norm = (v) =>
            String(v || '')
              .toUpperCase()
              .replace(/[^A-Z0-9]/g, '');
          const ts = selected.enRouteTransitions || selected.transitions || [];
          if (!a.proc && ts.length) {
            a.proc = norm(selected.name);
            a.list = [{ name: 'NONE' }].concat(ts);
            this.pageNo = 0;
            return this.paint();
          }
          const text = a.proc
            ? a.proc + (selected.name === 'NONE' ? '' : '/' + norm(selected.name))
            : norm(selected.name);
          if (text.length > 18 || !text || text.endsWith('/')) return this.fail('CHECK PROC NAME');
          return this.d6(a.op, 0, text);
        } else if (((p === 'AFPL' && k === 'R6') || (p === 'LINK' && k === 'R1')) && this.shared)
          return this.d6(14);
        else if (p === 'AFPL' && k === 'L5') this.goto('LINK');
        else if (p === 'LINK' && this.shared && ['L3', 'L4', 'L5'].includes(k))
          return this.d6({ L3: 6, L4: 7, L5: 8 }[k]);
        else if (p === 'LINK' && this.shared && ['R3', 'R4'].includes(k)) {
          const q = (t) => io.read('L:RR17_D1_5_' + t, 'number');
          if (
            !q('GUIDE') ||
            !q('TRACK') ||
            q('SUSP') ||
            !io.yes('GPS OVERRIDDEN') ||
            !io.yes('GPS IS ACTIVE WAY POINT') ||
            io.yes('AUTOPILOT APPROACH HOLD')
          )
            this.fail('CHECK FMS GPS');
          else if (k === 'R3' && !io.yes('GPS DRIVES NAV1')) {
            if (io.yes('AUTOPILOT NAV1 LOCK')) this.fail('DISENGAGE NAV');
            else await io.put('K:TOGGLE_GPS_DRIVES_NAV1', 'number', 0);
          } else if (k === 'R4') {
            if (
              !io.yes('GPS DRIVES NAV1') ||
              (!io.yes('AUTOPILOT MASTER') && !io.yes('AUTOPILOT FLIGHT DIRECTOR ACTIVE'))
            )
              this.fail('CHECK AP OR FD');
            else await io.put('K:AP_NAV1_HOLD_ON', 'number', 0);
          }
        } else if (p === 'AFPL' && k === 'L3') this.goto('ALEGS');
        else if (p === 'AFPL' && k === 'R5') this.goto('FPL');
        else if (p === 'FPL' && k === 'R4' && this.shared) this.goto('AFPL');
        else if (p === 'ALEGS' && k === 'L6') this.goto('AFPL');
        else if ((p === 'AFPL' || p === 'ALEGS') && (k === 'R6' || k === 'L6')) this.goto('IDX');
        else if (p === 'ALEGS' || (p === 'AFPL' && !['L2', 'R2', 'R3'].includes(k))) this.fail('USE DRAFT');
        else if (p === 'AFPL' && k === 'R3') await this.loadRoute();
        else if (p === 'FIXLIST') {
          const q = this.pick,
            leg = q.plan.legs[q.j],
            f = q.list[this.pageNo * 5 + row - 1];
          if (row === 6) {
            this.goto(q.page);
            this.pageNo = q.o;
          } else if (!f) this.fail('SELECT FIX');
          else if (q.lookup) {
            this.fix = f;
            this.goto('DIRECT');
            this.msg = 'FIX FOUND';
          } else if (!leg || JSON.stringify(leg) !== q.original || this.session !== q.session)
            this.fail('LEG CHANGED');
          else {
            const hint = { lat: f.lat, lon: f.lon, type: f.icaoStruct.type, selected: f.icaoStruct };
            if (q.via) q.plan.legs.splice(q.j + 1, 0, { id: f.icaoStruct.ident, via: q.via, hint });
            else leg.hint = hint;
            this.ack = null;
            this.goto(q.page);
            this.pageNo = q.o;
            this.msg = 'REVIEW REQUIRED';
          }
        } else if ((p === 'FPL' || p === 'AFPL') && k === 'L2') {
          if (!/^[1-9][0-9]{0,9}$/.test(x)) this.fail('ENTER PILOT ID');
          else {
            this.scratch = '';
            this.transfer = null;
            this.rrSource = null;
            await this.run(
              'SB REQUEST',
              async () => {
                if (typeof window.fetch !== 'function') throw Error('USE TABLET');
                const ofp = await this.link.fetchOFP(x);
                let raw = '';
                const local = rrRouteTools({
                  GetStoredData: () => raw,
                  SetStoredData: (k, v) => {
                    raw = v;
                  },
                });
                local.publish(ofp);
                return { source: local, transfer: local.read() };
              },
              (v) => {
                this.rrSource = v.source;
                this.transfer = v.transfer;
                this.goto('TABLET');
              }
            );
          }
        } else if (
          (p === 'IDX' && this.pageNo === 1 && k === 'L4') ||
          ((p === 'FPL' || p === 'AFPL') && k === 'R2')
        ) {
          this.rrSource = null;
          try {
            if (!window.GetStoredData && window.document) await rr17Include(window, '/JS/dataStorage.js');
            this.transfer = (this.rrSource || this.link).read();
            this.goto('TABLET');
          } catch (e) {
            this.transfer = null;
            this.fail(
              e.message === 'NO TABLET DRAFT'
                ? 'NO TABLET DRAFT'
                : e.message === 'DRAFT EXPIRED'
                  ? 'DRAFT EXPIRED'
                  : 'CHECK TRANSFER'
            );
          }
        } else if (p === 'TABLET') {
          if (k === 'L6') {
            this.transfer = null;
            this.goto('IDX');
          } else if (k === 'R6' && this.pageNo < this.pages() - 1) this.pageNo++;
          else if (k === 'R6' && this.transfer.only && this.transfer.proc) {
            await this.run(
              'CHECK PROCEDURES',
              () => this.prepareTransfer(),
              ({ draft, route }) => {
                this.plan = draft;
                this.ack = null;
                this.goto('PROC');
                this.readyRoute = route;
              }
            );
          } else if (this.transfer.only) this.fail(this.transfer.reason);
          else if (k === 'R6' && this.pageNo === this.pages() - 1) this.goto('LOADTAB');
          else this.fail('CHECK ALL PAGES');
        } else if (p === 'LOADTAB') {
          if (k === 'L1') {
            try {
              const pending = (this.rrSource || this.link).read();
              if (JSON.stringify(pending) !== JSON.stringify(this.transfer)) throw Error();
              if (pending.only || pending.plan.preview) throw Error();
              this.plan = pending.plan;
              this.ack = null;
              this.scratch = '';
              this.transfer = null;
              this.goto('FPL');
              this.msg = 'DRAFT ONLY';
            } catch (_) {
              this.transfer = null;
              this.goto('IDX');
              this.fail('RELOAD TABLET');
            }
          } else if (k === 'R1' || k === 'L6') {
            this.transfer = null;
            this.goto('IDX');
          } else this.fail('NOT AVAILABLE');
        } else if (p === 'AP' && (k === 'L6' || k === 'L5')) {
          this.goto('LINK');
        } else if (p === 'LINK' && ['R3', 'R4'].includes(k)) {
          if (!this.ack || this.ack.draft !== JSON.stringify(this.plan)) this.fail('CHECK EXEC');
          else
            await this.run(
              'CHECK GPS LEG',
              () => rrLink(this, k === 'R3' ? 'SOURCE' : 'TRACK'),
              (m) => (this.msg = m)
            );
        } else if (p === 'MSN') {
          const target = (
            this.pageNo
              ? { L1: 'NAV', L2: 'MFD', R1: 'PERF', R3: 'DATABASE', R6: 'IDX' }
              : {
                  L1: 'FPL',
                  L2: 'POS',
                  L3: 'LEGS',
                  L4: 'WEIGHT',
                  L5: 'FUEL',
                  L6: 'PROG',
                  R1: 'TOLD',
                  R2: 'APP',
                  R3: 'AD',
                  R4: 'AP',
                  R5: 'NAV',
                  R6: 'IDX',
                }
          )[k];
          if (target) this.primary(target);
          else this.fail('NOT AVAILABLE');
        } else if (p === 'IDX') {
          const target = (
            this.pageNo
              ? { L1: 'AP', L2: 'CFG', L3: 'ENGINE', R1: 'MFD', R2: 'MAP', R3: 'PERF', R6: 'IDX' }
              : {
                  L1: 'FPL',
                  L2: 'POS',
                  L3: 'LEGS',
                  L4: 'EFB',
                  L5: 'PROG',
                  L6: 'RADIO',
                  R1: 'COMM',
                  R2: 'NAV',
                  R3: 'AP',
                  R4: 'CFG',
                  R5: 'MFD',
                  R6: 'MAP',
                }
          )[k];
          if (target === 'EFB') await this.loadRoute();
          else if (target) this.primary(target);
          else this.fail('NOT AVAILABLE');
        } else if (p === 'EFB' && k === 'R6' && this.efb.rrImport && this.pageNo === this.pages() - 1) {
          this.goto('EFBLOAD');
        } else if (p === 'EFBLOAD' && k === 'L1') {
          await this.run(
            'RECHECK EFB',
            async () => {
              const fresh = (await this.nav.current()).rrImport;
              if (!fresh || fresh.signature !== this.efb.rrImport.signature) throw Error('RELOAD EFB');
              return this.link.validate(fresh.candidate);
            },
            (plan) => {
              this.ack = null;
              this.plan = plan;
              this.scratch = '';
              this.goto('FPL');
              this.msg = 'LATERAL DRAFT';
            }
          );
        } else if (p === 'EFBLOAD' && (k === 'R1' || k === 'L6')) this.goto('EFB');
        else if (k === 'R6' && !['RADIO', 'IDX', 'REVIEW', 'FPL', 'SEC'].includes(p)) this.goto('IDX');
        else if (p === 'CFG' && k === 'R5') this.amber = !this.amber;
        else if (p === 'COMM') {
          if (k === 'L1' || k === 'R1') this.goto('RADIO');
          else this.fail('NOT AVAILABLE');
        } else if (p === 'RADIO') {
          if (k === 'R6') this.goto('IDX');
          else if (k === 'L6') this.goto('COMM');
          else if (row === 1 || row === 2) {
            const com = io.radio(n);
            if (!com) this.fail('COM UNAVAILABLE');
            else if (row === 1 && !x) this.scratch = mhz(com.stby);
            else if (row === 2 && x) this.fail('CLEAR ENTRY');
            else
              await this.run(
                'VERIFY COM ' + n,
                () => io.command(head, n, row === 2, x),
                (s) => {
                  this.scratch = '';
                  this.msg = s;
                }
              );
          } else this.fail('NOT AVAILABLE');
        } else if (p === 'FPL' || p === 'SEC') {
          if (row === 1) {
            const field = n === 1 ? 'from' : 'to';
            if (!x) this.scratch = plan[field];
            else if (x === 'DELETE') {
              if (n === 1) delete plan.sid;
              else {
                delete plan.star;
                delete plan.app;
              }
              plan[field] = '';
              this.scratch = '';
            } else if (!/^[A-Z][A-Z0-9]{3}$/.test(x)) this.fail('CHECK AIRPORT');
            else {
              if (plan[field] !== x) {
                if (n === 1) delete plan.sid;
                else {
                  delete plan.star;
                  delete plan.app;
                }
              }
              plan[field] = x;
              this.scratch = '';
              this.msg = 'DRAFT ONLY';
            }
          } else if (k === 'L4' && p === 'FPL') this.goto('DRAFTAD');
          else if (k === 'L3') this.goto(p === 'SEC' ? 'SLEGS' : 'LEGS');
          else if (k === 'R3') await this.loadRoute();
          else if (k === 'L5') {
            this.goto(p === 'SEC' ? 'ERASESEC' : 'ERASE');
          } else if (k === 'R5' && p === 'SEC') {
            this.goto('COPY');
          } else if (k === 'L6') this.goto('IDX');
          else if ((k === 'R6' || (k === 'R5' && head === 1)) && p === 'FPL') {
            if (k === 'R5' && (plan.sid || plan.star || plan.app)) this.fail('USE REVIEW');
            else if (x) this.fail('CLEAR ENTRY');
            else
              await this.run(
                'CHECK NAVDATA',
                () => this.nav.prepare(plan),
                (route) => {
                  this.goto('REVIEW');
                  this.readyRoute = route;
                  this.gpsLoad = head === 1 && k === 'R5';
                  if (this.gpsLoad) this.msg = 'EXEC LOADS GPS';
                }
              );
          } else this.fail('NOT AVAILABLE');
        } else if (['ERASE', 'ERASESEC', 'COPY'].includes(p)) {
          if (k === 'L1') {
            if (p === 'COPY') this.plan = JSON.parse(JSON.stringify(this.sec));
            else if (p === 'ERASESEC') this.sec = blankPlan();
            else this.plan = blankPlan();
            this.scratch = '';
            this.goto(p === 'ERASESEC' ? 'SEC' : 'FPL');
            this.msg = 'LOCAL DRAFT';
          } else if (k === 'R1') this.goto(p === 'ERASE' ? 'FPL' : 'SEC');
          else this.fail('NOT AVAILABLE');
        } else if (p === 'REVIEW') {
          if (k === 'L6') this.goto('FPL');
          else if (k === 'R6' && this.pageNo < this.pages() - 1) this.pageNo++;
          else this.fail('PRESS EXEC KEY');
        } else if (p === 'LEGS' || p === 'SLEGS') {
          if (k === 'L6') this.goto(p === 'LEGS' ? 'FPL' : 'SEC');
          else if (n === 2 && row <= 5) {
            const j = this.pageNo * 5 + row - 1,
              leg = plan.legs[j];
            if (x && leg && /^[A-Z0-9]{1,7}$/.test(x)) {
              if (plan.legs.length >= draftLimit) this.fail('ROUTE FULL');
              else
                await this.run(
                  'CHECK AIRWAY',
                  async () => {
                    const entry = (await this.nav.lookup(leg.id, false, leg.hint)).icaoStruct;
                    const all = await this.nav.airwayPoints(entry, x);
                    const at = all.findIndex((f) => window.rr17sdk.ICAO.valueEquals(entry, f.icaoStruct));
                    if (at < 0) throw Error('ENTRY NOT ON VIA');
                    const list = all.filter(
                      (f, i) => i !== at && Number.isFinite(f.lat) && Number.isFinite(f.lon)
                    );
                    if (!list.length) throw Error('NO EXITS');
                    return list;
                  },
                  (list) => {
                    this.scratch = '';
                    this.pick = {
                      via: x,
                      list,
                      plan,
                      j,
                      o: this.pageNo,
                      page: p,
                      session: this.session,
                      original: JSON.stringify(leg),
                    };
                    this.goto('FIXLIST');
                  }
                );
            } else if (x) this.fail('CLEAR ENTRY');
            else if (!leg) this.fail('ENTER FIX LEFT');
            else if (!leg.id) this.fail('ENTER FIX LEFT');
            else
              await this.run(
                'SEARCH FIXES',
                async () => {
                  return this.candidates(leg.id, plan, j);
                },
                (list) => {
                  this.pick = {
                    list,
                    plan,
                    j,
                    o: this.pageNo,
                    page: p,
                    session: this.session,
                    original: JSON.stringify(leg),
                  };
                  this.goto('FIXLIST');
                }
              );
          } else if (n === 1 && row <= 5) {
            const j = this.pageNo * 5 + row - 1,
              old = plan.legs[j];
            const m = /^(?:([A-Z0-9]{1,7})\/)?([A-Z0-9]{2,7})$/.exec(x);
            if (!x && old) this.scratch = (old.via ? old.via + '/' : '') + old.id;
            else if (j > plan.legs.length) this.fail('USE FIRST EMPTY');
            else if (x === 'DELETE' && old) {
              plan.legs.splice(j, 1);
              this.scratch = '';
              this.pageNo = Math.min(this.pageNo, this.pages() - 1);
            } else if (!m) this.fail('FIX OR VIA/FIX');
            else if (j === 0 && m[1] && m[1] !== 'DCT' && !plan.sid) this.fail('ENTER ENTRY FIX');
            else if (j >= draftLimit) this.fail('ROUTE FULL');
            else if ([plan.legs[j - 1], plan.legs[j + 1]].some((v) => v && v.id === m[2]))
              this.fail('DUPLICATE FIX');
            else {
              const leg = { id: m[2], via: m[1] === 'DCT' ? '' : m[1] || '' };
              plan.legs[j] = leg;
              this.scratch = '';
              this.ack = null;
              await this.run(
                'SEARCHING',
                async () => {
                  return this.candidates(leg.id, plan, j);
                },
                (list) => {
                  if (list.length === 1) {
                    this.msg = leg.via ? 'VIA UNVERIFIED' : 'DRAFT ONLY';
                    return;
                  }
                  this.pick = {
                    list,
                    plan,
                    j,
                    o: this.pageNo,
                    page: p,
                    session: this.session,
                    original: JSON.stringify(leg),
                  };
                  this.goto('FIXLIST');
                }
              );
            }
          } else this.fail('NOT AVAILABLE');
        } else if (p === 'EFB' && k === 'L6') await this.loadRoute();
        else if (p === 'DATABASE' && k === 'L5') this.goto('DIRECT');
        else if (p === 'DIRECT' && k === 'R5') {
          const f = this.fix,
            d = this.plan;
          if (x || !f) return this.fail('SEARCH FIX FIRST');
          const id = f.icaoStruct.ident;
          if (d.legs.length >= draftLimit) return this.fail('ROUTE FULL');
          if (d.legs.length && d.legs[d.legs.length - 1].id === id) return this.fail('DUPLICATE FIX');
          d.legs.push({
            id,
            via: '',
            hint: { lat: f.lat, lon: f.lon, type: f.icaoStruct.type, selected: f.icaoStruct },
          });
          this.ack = null;
          this.goto('LEGS');
          this.pageNo = Math.floor((d.legs.length - 1) / 5);
          this.msg = 'ADDED TO DRAFT';
        } else if (p === 'DIRECT' && k === 'L1') {
          this.fix = null;
          if (!/^[A-Z0-9]{2,7}$/.test(x)) this.fail('ENTER FIX');
          else
            await this.run(
              'SEARCHING',
              async () => {
                return this.candidates(x, this.plan, this.plan.legs.length);
              },
              (list) => {
                this.scratch = '';
                if (list.length === 1) {
                  this.fix = list[0];
                  this.msg = 'FIX FOUND';
                } else {
                  this.pick = { lookup: true, list, j: 0, plan: { legs: [{ id: x }] }, page: p, o: 0 };
                  this.goto('FIXLIST');
                }
              }
            );
        } else if (p === 'MAP') {
          if (k === 'L6') {
            const gv = 'L:RR17_' + seat + '_WX_GAIN';
            await io.put(gv, 'number', ((io.read(gv, 'number') || 0) + 1) % 3);
            return this.paint();
          }
          const item = {
            L1: 'CRS1',
            R1: 'CRS2',
            L2: 'CDI',
            R2: 'PFP',
            L3: 'FPL',
            R3: 'DATA',
            L4: 'NVAD',
            R4: 'ARPT',
            L5: 'DCLT',
            R5: 'RANGE',
          }[k];
          if (!item) this.fail('USE MAP KEYS');
          else
            await this.run(
              'MAP SET',
              async () => {
                const range = item === 'RANGE',
                  apt = item === 'ARPT',
                  unit = apt || range ? 'enum' : 'Bool';
                const slot = apt ? 'L:MFDX' + (side + 1) + ' MAP mode' : 'L:RR17_' + seat + '_' + item;
                const value = io.read(slot, unit);
                if (!Number.isInteger(value) || value < 0 || value > (range ? 6 : apt ? 3 : 1))
                  throw Error('MAP DATA UNAVAIL');
                const next = range ? (value + 1) % 7 : apt ? value ^ 1 : 1 - value;
                await io.put(slot, unit, next);
                return range ? [5, 10, 20, 40, 80, 160, 320][next] + ' NM' : '';
              },
              (m) => (this.msg = m)
            );
        } else if (p === 'MFD' && k === 'L5') this.goto('SELECTMFD');
        else if (p === 'SELECTMFD') {
          if (k === 'L6') this.goto('MFD');
          else if (row <= 4) {
            const d = (side === 1 ? 0 : 2) + n,
              slot = 'L:RR17_D2_MFD' + d,
              raw = io.read(slot, 'number');
            const prev = raw > 0 ? raw - 1 : [0, 0, 3, 6, 0][d];
            const mode =
              row === 1
                ? 0
                : row === 2
                  ? nextNdMode(prev)
                  : row === 3
                    ? prev === 3
                      ? 4
                      : prev === 4
                        ? 5
                        : 3
                    : 6;
            await this.run(
              'SELECT MFD',
              async () => {
                await io.put(slot, 'number', mode + 1);
                await io.put('L:MFDX' + d + ' mode', 'enum', legacyMfdMode(mode + 1));
                return 'MFD ' + d + ' REQUEST';
              },
              (m) => (this.msg = m)
            );
          } else this.fail('SELECT ROW 1 TO 4');
        } else if (p === 'MFD' && k === 'L1') this.goto('ENGINE');
        else if (p === 'POS' && k === 'R5') {
          const a = alignmentView(io.read);
          if (!a.accept) this.fail(a.label === 'PREALIGN' ? a.action : a.label);
          else {
            const request = alignPrefix + 'ACCEPT';
            await this.run(
              'ACCEPTING',
              () => io.put(request, 'number', ((io.read(request) || 0) + 1) % 1000000),
              () => {}
            );
          }
        } else if (p === 'NAV' && k === 'L1') this.goto('POS');
        else if (p === 'NAV' && k === 'L2') await this.loadRoute();
        else this.fail('NOT AVAILABLE');
      } else this.fail('NOT AVAILABLE');
      this.paint();
    }
    async loadRoute() {
      this.navReady = false;
      await this.run(
        'READ EFB ROUTE',
        () => this.nav.current(),
        (rows) => {
          this.navReady = true;
          this.efb = rows;
          this.goto('EFB');
        }
      );
    }
    transferRows(): ScreenRow[] {
      const { plan, proc, only } = this.transfer;
      const legs = only ? plan.legs.slice(1, -1) : plan.legs;
      if (proc && (!legs.length || plan.legs.length > 160)) {
        // The nav database classifies each word when CHECK PROC is pressed.
        return proc.words.map((word: string, i: number) => [word, String(i + 1)]);
      }
      return legs.map((l) => [l.id, proc && (!l.via || l.via === 'GAP') ? 'CHECK' : l.via || 'DCT']);
    }
    pages() {
      if (this.page === 'AIRDROP') return this.airdrop.pages();
      if (this.page === 'DRAFTLIST' && this.draftPicker)
        return Math.max(1, Math.ceil(this.draftPicker.list.length / 5));
      if (this.page === 'D6LIST' && this.procs) return Math.max(1, Math.ceil(this.procs.list.length / 5));
      if (this.page === 'ALEGS' && this.shared) return Math.max(1, Math.ceil(this.shared.legs.length / 5));
      if (this.page === 'FIXLIST') return Math.ceil(this.pick.list.length / 5);
      if (this.page === 'IDX' || this.page === 'MSN') return 2;
      if (this.page === 'TABLET') return Math.max(1, Math.ceil(this.transferRows().length / 4));
      if (this.page === 'EFB') return Math.max(1, Math.ceil(this.efb.length / 5));
      if (this.page === 'REVIEW')
        return Math.max(
          1,
          Math.ceil(this.plan.legs.length / 4) + (this.plan.sid || this.plan.star || this.plan.app ? 1 : 0)
        );
      if (this.page === 'LEGS' || this.page === 'SLEGS')
        return 1 + Math.floor(this.activePlan().legs.length / 5);
      return 1;
    }
    model() {
      if (this.page === 'AIRDROP') return this.airdrop.model(this.io.read, this.scratch, this.msg);
      const p = this.page,
        o = this.pageNo,
        plan = this.activePlan(),
        io = this.io,
        r = io.read;
      const number = (n, u, d?) => fmt(r(n, u), d);
      const flag = (n) => (r(n, 'Bool') === 1 ? 'ON' : r(n, 'Bool') === 0 ? 'OFF' : '---');
      const simPos = (n, u, d?) => number('GPS POSITION ' + n, u, d);
      const next = trim(r('GPS WP NEXT ID', 'string')),
        mfd = side + 1;
      const flight = io.yes('GPS IS ACTIVE FLIGHT PLAN') && next;
      const rr = (k) => flag('L:RR17_' + seat + '_' + k);
      const end = ['', 'INDEX>'];
      let title = '',
        rows: ScreenRow[] = [];
      if (p === 'DRAFTAD') {
        const d = this.plan;
        title = 'DRAFT DEP / ARR';
        rows = [
          [
            '<' + (d.sid ? d.sid.name : 'SID'),
            (d.star ? d.star.name : 'STAR') + '>',
            d.from || 'ORIGIN',
            d.to || 'DEST',
          ],
          ['', (d.app ? d.app.name : 'APPROACH') + '>'],
          [
            (d.sid && d.sid.rw) || '--',
            (d.app && d.app.rw) || (d.star && d.star.rw) || '--',
            'DEP RWY',
            'ARR RWY',
          ],
          [(d.sid && d.sid.tr) || '--', (d.star && d.star.tr) || '--', 'SID EXIT', 'STAR ENTRY'],
          ['DEL TO CLEAR', (d.app && d.app.tr) || '', '', d.app ? 'APP VIA' : ''],
          ['<FLT PLN', 'INDEX>'],
        ];
      } else if (p === 'DRAFTLIST' && this.draftPicker) {
        const a = this.draftPicker;
        title =
          a.airport +
          ' ' +
          (a.stage === 1 ? 'RUNWAY' : a.stage === 2 ? 'TRANSITION' : a.field.toUpperCase());
        for (let i = 0; i < 5; i++) {
          const q = a.list[o * 5 + i];
          rows.push(q ? ['<' + String(q.name || '---').slice(0, 18), q.runway || ''] : []);
        }
        rows.push(['<CANCEL', 'BACK>']);
      } else if (p === 'D6LIST' && this.procs) {
        const a = this.procs;
        title = a.proc
          ? 'TRANSITION'
          : a.op === 9
            ? 'SELECT SID'
            : a.op === 10
              ? 'SELECT STAR'
              : 'APPROACH';
        for (let i = 0; i < 5; i++) {
          const q = a.list[o * 5 + i];
          rows.push(q ? ['<' + String(q.name || '---').slice(0, 16), q.runway || ''] : []);
        }
        rows.push(['<DEP ARR', 'RETURN>']);
      } else if (p === 'AFPL' || p === 'ALEGS') {
        const f = this.shared;
        if (!f) {
          title = 'FMS PLAN';
          rows = [['SYNC PENDING'], [], [], [], p === 'AFPL' ? ['', 'DRAFT>'] : [], ['<INDEX', 'INDEX>']];
        } else if (p === 'AFPL') {
          title = f.mod ? 'MOD FLT PLN' : 'ACT FLT PLN';
          rows = [
            [f.from + ' ' + f.dep, f.to + ' ' + f.arr, 'FROM', 'TO'],
            ['<SB RECALL', 'TABLET>'],
            ['<LEGS', window.rr17Sim2020 ? 'SIM PLAN>' : 'EFB ROUTE>'],
            [f.sid || '----', f.star || '----', 'SID', 'STAR'],
            ['<GUIDANCE', 'DRAFT>'],
            ['<INDEX', 'FOLLOW>'],
          ];
        } else {
          title = f.mod ? 'MOD LEGS EXEC' : this.d6hold ? 'HOLD 090R' : this.pickDirect ? 'DIRECT TO' : 'ACT LEGS';
          for (let i = 0; i < 5; i++) {
            const j = o * 5 + i,
              l = f.legs[j];
            if (!l) {
              rows.push([]);
              continue;
            }
            rows.push(
              l[0] === 'DISCONT'
                ? ['DISCONTINUITY']
                : [
                    this.pickDirect && !f.mod ? '<' + l[0] : l[0],
                    l[2] || l[3] ? (l[3] || '---') + '/' + (l[2] || '----') : l[1],
                    (!f.mod && r('L:RR17_D1_5_LEG', 'number') === j + 1 ? 'ACT ' : '') + String(j + 1),
                    l[0] === f.exit ? 'SID EXIT' : l[0] === f.entry ? 'STAR ENTRY' : '',
                  ]
            );
          }
          rows.push(['<FLT PLN', f.mod ? 'CANCEL>' : this.d6hold ? 'INDEX>' : this.pickDirect ? 'BACK>' : 'DIRECT TO>']);
        }
      } else if (p === 'FIXLIST') {
        const q = this.pick;
        title = q.via ? q.via + ' EXIT' : 'SELECT ' + q.plan.legs[q.j].id;
        for (let i = 0; i < 5; i++) {
          const f = q.list[o * 5 + i];
          if (!f) {
            rows.push([]);
            continue;
          }
          const c = f.icaoStruct,
            kind = { V: 'VOR', W: 'FIX', N: 'NDB', A: 'APT' }[c.type];
          rows.push(
            q.via
              ? ['<' + c.ident, c.region, kind, f.lat.toFixed(2) + ' ' + f.lon.toFixed(2)]
              : ['<' + f.lat.toFixed(4), f.lon.toFixed(4), kind + ' ' + c.region, c.airport || '']
          );
        }
        rows.push(['<CANCEL', q.lookup ? 'SEARCH>' : 'LEGS>']);
      } else if (p === 'PROC') {
        title = 'PROCEDURE REVIEW';
        const w = this.transfer.proc;
        rows = [
          [this.transfer.plan.from + ' ' + w.dep, this.transfer.plan.to + ' ' + w.arr, 'FROM', 'TO'],
          [plan.sid?.name || 'NONE', plan.star?.name || 'NONE', 'SID', 'STAR'],
          [plan.sid?.tr || '--', plan.star?.tr || '--', 'EXIT', 'ENTRY'],
          ['MSFS AVIONICS'],
          ['NO GPS LOAD'],
          ['<CANCEL', 'USE EXEC'],
        ];
      } else if (p === 'TABLET') {
        title = this.transfer.only
          ? this.transfer.proc
            ? 'SIMBRIEF / EXEC'
            : 'PREVIEW / GAPS'
          : 'SIMBRIEF / EXEC';
        const x = this.transfer.plan;
        rows = [[x.from, x.to, 'DEP', 'ARR']];
        const transferRows = this.transferRows();
        for (let j = 0; j < 4; j++) rows.push(transferRows[o * 4 + j] || []);
        rows.push([
          '<CANCEL',
          o === this.pages() - 1
            ? this.transfer.only
              ? this.transfer.proc
                ? 'CHECK PROC>'
                : 'NO EXEC'
              : 'LOAD>'
            : 'NEXT PAGE',
        ]);
      } else if (p === 'LOADTAB') {
        title = 'REPLACE FLT DRAFT?';
        rows = [
          ['<YES', 'NO>'],
          [this.transfer.plan.from, this.transfer.plan.to],
          [],
          [],
          ['LOCAL ONLY'],
          ['<CANCEL'],
        ];
      } else if (p === 'LINK' && this.shared) {
        const v = (t) => r('L:RR17_D1_5_' + t, 'number');
        title = 'FMS GUIDANCE';
        rows = [
          [v('TRACK') ? 'TRACKING' : 'NO TRACK', v('SUSP') ? 'SUSP' : 'FOLLOW>'],
          [v('GUIDE') ? 'GPS OUT ON' : 'GPS OUT OFF', flag('AUTOPILOT NAV1 LOCK'), 'FMS', 'NAV HOLD'],
          ['<GPS OUT', 'USE GPS>'],
          ['<RELEASE', 'NAV HOLD>'],
          ['<RESUME', next || '-----'],
          end,
        ];
      } else if (p === 'AD' && this.shared) {
        const f = this.shared;
        title = 'DEP / ARR';
        rows = [
          ['<' + (f.sid || 'SID'), (f.star || 'STAR') + '>'],
          ['', (f.app || 'APPROACH') + '>'],
          ['PRESS FOR LIST'],
          ['USE ACT RWY'],
          ['REVIEW LEGS'],
          end,
        ];
      } else if (p === 'VNAV' && this.shared) {
        const v = (t) => r('L:RR17_D1_5_' + t, 'number');
        const state = v('VSTATE') || 0;
        title = state === 2 ? 'VNAV AUTO VS' : state === 1 ? 'VNAV ARM' : 'VNAV ADVISORY';
        rows = [
          [v('ALT') || '----', v('SPD') || '---', 'AT FT', 'IAS KT'],
          [v('DIST') ? v('DIST').toFixed(1) : '---', v('VS') || '---', 'DIST NM', 'REQ FPM'],
          [
            number('INDICATED ALTITUDE', 'feet'),
            number('AUTOPILOT ALTITUDE LOCK VAR', 'feet'),
            'ALT FT',
            'ALT SEL',
          ],
          [
            [
              'OFF',
              'ARMING',
              'ACTIVE',
              'ALT HOLD',
              'CHECK AP',
              'NO CAPTURE',
              'CAPTURING',
              'HANDOFF',
              'CHECK PATH',
            ][state] || '---',
            number('AUTOPILOT VERTICAL HOLD VAR', 'feet per minute'),
            'AUTO VS',
            'SEL FPM',
          ],
          ['<AUTO VS', 'CANCEL>'],
          end,
        ];
      } else if (p === 'LINK') {
        const valid = !!(
          this.ack &&
          this.ack.gps &&
          this.ack.draft === JSON.stringify(this.plan) &&
          (!this.ack.gps || this.nav.gpsActive(this.ack.route))
        );
        const gps = flag('GPS DRIVES NAV1'),
          isGps = gps === 'ON';
        title = 'GPS / LNAV';
        rows = [
          [valid ? 'MATCHED' : 'NO MATCH', flight || '-----', 'AVIONICS', 'GPS NEXT'],
          [
            isGps ? 'GPS' : gps === 'OFF' ? 'NAV1' : '---',
            flag('AUTOPILOT NAV1 LOCK'),
            'SOURCE',
            'NAV HOLD',
          ],
          [flag('AUTOPILOT MASTER'), 'USE GPS>', 'AP MASTER', '', 0, !valid || !flight],
          [flag('AUTOPILOT FLIGHT DIRECTOR ACTIVE'), 'NAV HOLD>', 'FD', '', 0, !valid || !flight || !isGps],
          ['SIM GPS', flag('GPS IS ACTIVE FLIGHT PLAN')],
          end,
        ];
      } else if (p === 'INIT') {
        title = 'INIT REF';
        rows = [
          [simPos('LAT', 'degrees', 5), simPos('LON', 'degrees', 5), 'GPS LAT', 'GPS LONG'],
          [plan.from || '----', plan.to || '----', 'DRAFT FROM', 'DRAFT TO'],
          [
            number('TOTAL WEIGHT', 'pounds'),
            number('FUEL TOTAL QUANTITY WEIGHT', 'pounds'),
            'GROSS LB',
            'FUEL LB',
          ],
          [],
          ['READ ONLY', ''],
          end,
        ];
      } else if (p === 'VNAV') {
        title = 'VERTICAL DATA';
        rows = [
          [
            number('INDICATED ALTITUDE', 'feet'),
            number('AUTOPILOT ALTITUDE LOCK VAR', 'feet'),
            'ALT FT',
            'ALT SEL',
          ],
          [
            number('VERTICAL SPEED', 'feet per minute'),
            number('AUTOPILOT VERTICAL HOLD VAR', 'feet per minute'),
            'VS FPM',
            'VS SEL',
          ],
          [flag('AUTOPILOT ALTITUDE LOCK'), flag('AUTOPILOT VERTICAL HOLD'), 'ALT HOLD', 'VS HOLD'],
          [],
          ['READ ONLY', ''],
          end,
        ];
      } else if (p === 'MSN') {
        title = 'MSN INDEX ' + (o + 1);
        rows = o
          ? [['<NAV DATA', 'PERF>'], ['<MFD MODE', ''], ['', 'DATABASE>'], [], ['<AIRDROP'], ['', 'RETURN>']]
          : [
              ['<FLT PLN', 'TOLD MENU>'],
              ['<NAV SENSOR', 'APPROACH>'],
              ['<ROUTE DATA', 'A/D MENU>'],
              ['<WT-CG', 'AUTOPILOT>'],
              ['<FUEL PLAN', 'NAV DATA>'],
              ['<PROGRESS', 'INDEX>'],
            ];
      } else if (p === 'WEIGHT') {
        title = 'WEIGHT / CG';
        rows = [
          [number('TOTAL WEIGHT', 'pounds'), number('CG PERCENT', 'percent', 1), 'GROSS LB', 'CG PCT'],
          [number('FUEL TOTAL QUANTITY WEIGHT', 'pounds'), '', 'FUEL LB'],
          [],
          [],
          [],
          end,
        ];
      } else if (p === 'FUEL') {
        const ff = [1, 2, 3, 4].map((j) => r('TURB ENG FUEL FLOW PPH:' + j, 'pounds per hour'));
        const total = ff.every(Number.isFinite) ? ff.reduce((a, b) => a + b, 0) : null;
        title = 'FUEL DATA';
        rows = [
          [number('FUEL TOTAL QUANTITY WEIGHT', 'pounds'), fmt(total), 'FUEL LB', 'FLOW LB/H'],
          [fmt(ff[0]), fmt(ff[1]), 'ENG 1', 'ENG 2'],
          [fmt(ff[2]), fmt(ff[3]), 'ENG 3', 'ENG 4'],
          [],
          ['DATA ONLY', ''],
          end,
        ];
      } else if (p === 'APP') {
        title = 'APPROACH DATA';
        rows = [
          [number('NAV ACTIVE FREQUENCY:1', 'MHz', 2), number('NAV OBS:1', 'degrees'), 'NAV 1', 'CRS 1'],
          [flag('NAV HAS LOCALIZER:1'), flag('NAV HAS GLIDE SLOPE:1'), 'LOC', 'GS'],
          [flag('AUTOPILOT APPROACH HOLD'), number('L:C17_Alt_Set_' + seat, 'feet'), 'APP HOLD', 'MIN FT'],
          [],
          ['DATA ONLY', ''],
          end,
        ];
      } else if (p === 'AD') {
        title = 'ARR / DEP DATA';
        rows = [
          [plan.from || '----', plan.to || '----', 'DRAFT DEP', 'DRAFT ARR'],
          [flight || '-----', '', 'GPS NEXT'],
          [],
          [],
          ['DATA ONLY', ''],
          end,
        ];
      } else if (p === 'DATABASE') {
        let navdate = '';
        try {
          navdate = String(SimVar.GetGameVarValue('FLIGHT NAVDATA DATE RANGE', 'string') || '')
            .trim()
            .toUpperCase();
        } catch (_) {}
        if (!this.dbInit && !(Date.now() < this.dbRetry)) {
          this.dbInit = true;
          this.nav.ready().catch(() => {
            this.dbInit = false;
            this.dbRetry = Date.now() + 10000;
          });
        }
        let cycle;
        try {
          const u = window.rr17sdk && window.rr17sdk.AiracUtils;
          if (u && navdate) cycle = u.parseFacilitiesCycle(navdate);
        } catch (_) {}
        title = 'DATABASE';
        rows = [
          [
            cycle && /^\d{4}$/.test(cycle.ident) ? cycle.ident : '----',
            trim(navdate, 13) || 'UNAVAILABLE',
            'AIRAC',
            'SIM DATE',
          ],
          [
            this.navReady ? 'READ OK' : 'UNCHECKED',
            this.nav.routesAvailable() ? 'LOADED' : 'MISSING',
            'EFB',
            'ROUTE SDK',
          ],
          [this.nav.status(), window.rr17sdk ? '2.3.3' : '---', 'FACILITY', 'BUNDLE'],
          [flag('GPS IS ACTIVE FLIGHT PLAN'), flight || '-----', 'GPS PLAN', 'GPS NEXT'],
          ['<SEARCH'],
          end,
        ];
      } else if (p === 'IDX') {
        title = 'INDEX ' + (o + 1);
        rows = o
          ? [
              ['<AUTOPILOT', 'MFD MODE>'],
              ['<CONFIG', 'MAP DATA>'],
              ['<ENGINES', 'PERF>'],
              ['<TABLET', ''],
              ['<AIRDROP'],
              [this.target() === side ? '<MCK FWD' : '<MCK AFT', 'RETURN>'],
            ]
          : [
              ['<FLT PLN', 'COMM>'],
              ['<NAV SENSOR', 'NAV>'],
              ['<ROUTE DATA', 'AUTOPILOT>'],
              [
                window.rr17Sim2020 ? '<SIM PLAN' : '<EFB ROUTE',
                'CONFIG>',
                '',
                '',
                !this.nav.routesAvailable(),
              ],
              ['<PROGRESS', 'MFD MODE>'],
              ['<VHF RADIO', 'MAP DATA>'],
            ];
      } else if (p === 'COMM') {
        title = 'COMM INDEX 1';
        rows = [['<VHF RADIOS', 'RADIOS>'], [], [], [], [], end];
      } else if (p === 'RADIO') {
        const a = io.radio(1),
          b = io.radio(2),
          spacing = (x) =>
            !x ? 'OFF / N/A' : x.spacing === 0 ? '25 KHZ' : x.spacing === 1 ? '8.33 KHZ' : '---';
        title = 'VHF RADIOS';
        rows = [
          [mhz(a && a.stby), mhz(b && b.stby), 'COM1 STBY', 'COM2 STBY'],
          ['<XFER', 'XFER>'],
          [mhz(a && a.active), mhz(b && b.active), 'COM1 ACT', 'COM2 ACT'],
          [spacing(a), spacing(b)],
          [],
          ['<COMM', 'INDEX>'],
        ];
      } else if (p === 'FPL' || p === 'SEC') {
        const matched =
          p === 'FPL' &&
          this.ack &&
          this.ack.draft === JSON.stringify(plan) &&
          (!this.ack.gps || this.nav.gpsActive(this.ack.route));
        title = p === 'SEC' ? 'SEC PLN DRAFT' : matched ? 'FLT PLN REVIEW' : 'FLT PLN DRAFT';
        rows = [
          [plan.from || '----', plan.to || '----', 'FROM', 'TO'],
          p === 'FPL' ? ['<SB RECALL', 'TABLET>', 'PILOT ID', ''] : [],
          [
            '<LEGS',
            window.rr17Sim2020 ? 'SIM PLAN>' : 'EFB ROUTE>',
            '',
            '',
            0,
            !this.nav.routesAvailable(),
          ],
          [
            p === 'FPL' ? '<DEP/ARR' : plan.legs.length + ' FIXES',
            p === 'FPL' && this.shared
              ? 'ACTIVE>'
              : matched
                ? this.ack.gps
                  ? 'GPS LEG'
                  : 'AVIONICS'
                : this.ack && p === 'FPL' && this.ack.draft === JSON.stringify(plan)
                  ? 'CHECK GPS'
                  : 'LOCAL',
          ],
          [
            '<ERASE',
            p === 'SEC' ? 'COPY>' : head === 1 && !plan.sid && !plan.star && !plan.app ? 'GPS LOAD>' : '',
          ],
          ['<INDEX', p === 'SEC' ? '' : 'REVIEW>'],
        ];
      } else if (p === 'REVIEW') {
        title = this.rrSelect
          ? 'SELECT ' + plan.legs[0].id + '?'
          : this.rrInsert
            ? 'INSERT ' + plan.legs[0].id + '?'
            : this.gpsLoad
              ? 'LOAD SIM GPS?'
              : 'REVIEW DRAFT';
        rows = [[plan.from, plan.to, 'FROM', 'TO']];
        for (let j = 0; j < 4; j++) {
          const q = plan.legs[o * 4 + j];
          rows.push(q ? [q.id, q.via || ''] : []);
        }
        if ((plan.sid || plan.star || plan.app) && o === this.pages() - 1) {
          title = 'REVIEW PROCEDURES';
          rows = [
            [
              plan.from + ' ' + ((plan.sid && plan.sid.rw) || ''),
              plan.to + ' ' + ((plan.app && plan.app.rw) || (plan.star && plan.star.rw) || ''),
            ],
          ];
          for (const key of ['sid', 'star', 'app']) {
            const proc = plan[key];
            rows.push([proc ? proc.name : 'NONE', proc ? proc.tr || '--' : '', key.toUpperCase(), 'TRANS']);
          }
          rows.push(['CHECK LEGS']);
        }
        if (this.rrInsert || this.rrSelect) {
          rows[2] = ['GPS NOW', plan.to];
          rows[3] = ['NEW NEXT', plan.legs[0].id];
          rows[4] = ['KEEP ENDPOINTS'];
        }
        rows.push(['<CANCEL', o === this.pages() - 1 ? 'USE EXEC' : 'NEXT PAGE']);
      } else if (['ERASE', 'COPY', 'ERASESEC'].includes(p)) {
        title = p === 'COPY' ? 'REPLACE FLT DRAFT?' : 'ERASE DRAFT?';
        rows = [['<YES', 'NO>'], [], [], [], [], end];
      } else if (p === 'EFBLOAD') {
        const v = this.efb.rrImport.candidate;
        title = 'REPLACE FLT DRAFT?';
        rows = [
          ['<YES', 'NO>'],
          [v.from, v.to, 'FROM', 'TO'],
          [v.legs.length + ' FIXES'],
          ['LATERAL ONLY'],
          ['NO ALT OR SPEED'],
          ['<CANCEL', 'INDEX>'],
        ];
      } else if (p === 'LEGS' || p === 'SLEGS' || p === 'EFB') {
        title =
          p === 'EFB'
            ? this.efb.rrImport
              ? 'EFB LATERAL'
              : 'EFB READ ONLY'
            : p === 'LEGS'
              ? 'LEGS DRAFT'
              : 'SEC LEGS DRAFT';
        for (let i = 0; i < 5; i++) {
          const j = o * 5 + i,
            l = plan.legs[j];
          rows.push(
            p === 'EFB'
              ? this.efb[j] || []
              : l
                ? [
                    l.id,
                    'SELECT>',
                    l.via || '',
                    l.hint && l.hint.selected ? l.hint.type + ' ' + l.hint.selected.region : '',
                  ]
                : j === plan.legs.length && j < draftLimit
                  ? ['-----', '']
                  : []
          );
        }
        rows.push([
          p === 'EFB' ? '<RELOAD' : p === 'LEGS' ? '<FLT PLN' : '<SEC PLN',
          p === 'EFB' && this.efb.rrImport && o === this.pages() - 1 ? 'LOAD>' : 'INDEX>',
        ]);
      } else if (p === 'PROG') {
        title = 'PROGRESS';
        const progress = progressRows(r, this.shared);
        rows = [
          progress.next,
          [
            number('GROUND VELOCITY', 'knots'),
            number('GPS GROUND MAGNETIC TRACK', 'degrees'),
            'GS KT',
            'TRK MAG',
          ],
          [
            number('INDICATED ALTITUDE', 'feet'),
            number('VERTICAL SPEED', 'feet per minute'),
            'ALT FT',
            'VS FPM',
          ],
          [number('FUEL TOTAL QUANTITY WEIGHT', 'pounds'), '', 'FUEL LB'],
          progress.detail,
          end,
        ];
      } else if (p === 'POS') {
        const a = alignmentView(r);
        title = 'NAV SENSOR';
        rows = [
          [simPos('LAT', 'degrees', 5), simPos('LON', 'degrees', 5), 'LAT', 'LONG'],
          [
            simPos('ALT', 'feet'),
            number('PLANE HEADING DEGREES MAGNETIC', 'degrees'),
            'GPS ALT FT',
            'HDG MAG',
          ],
          [a.switches, a.label, 'IRU ON', 'ALIGNMENT'],
          [],
          [a.noTaxi ? 'NO TAXI' : '', a.action, '', a.legend, false, a.accept],
          end,
        ];
      } else if (p === 'NAV') {
        title = 'NAV DATA';
        rows = [
          ['<NAV SENSOR', flight || '-----', '', 'NEXT'],
          [window.rr17Sim2020 ? '<SIM PLAN' : '<EFB ROUTE', '', '', '', !this.nav.routesAvailable()],
          [number('NAV OBS:1', 'degrees'), number('NAV OBS:2', 'degrees'), '1 CRS', '2 CRS'],
          [
            number('NAV ACTIVE FREQUENCY:1', 'MHz', 2),
            number('NAV ACTIVE FREQUENCY:2', 'MHz', 2),
            'NAV 1',
            'NAV 2',
          ],
          [],
          end,
        ];
      } else if (p === 'DIRECT') {
        title = 'NAVDATA SEARCH';
        const q = this.fix,
          c = q && q.icaoStruct;
        rows = [
          ['<IDENT', q ? trim(c.ident) : '-----'],
          [q ? fmt(q.lat, 5) : '---', q ? fmt(q.lon, 5) : '---', 'LAT', 'LONG'],
          q
            ? [{ A: 'AIRPORT', V: 'VOR', W: 'FIX', N: 'NDB' }[c.type], c.region || '--', 'TYPE', 'REGION']
            : [],
          q && q.freqMHz ? [String(q.freqMHz), c.type === 'N' ? 'KHZ' : 'MHZ', 'FREQ', ''] : [],
          q ? ['', 'ADD DRAFT>'] : ['APT FIX VOR NDB', ''],
          end,
        ];
      } else if (p === 'MAP') {
        title = 'MAP SELECT';
        const a = r('L:MFDX' + mfd + ' MAP mode', 'enum');
        rows = [
          [rr('CRS1'), rr('CRS2'), '1 CRS', '2 CRS'],
          [rr('CDI'), rr('PFP'), 'CDI', '1 MIN'],
          [rr('FPL'), rr('DATA'), 'FLT PLN', 'DATA'],
          [rr('NVAD'), a === null ? '---' : a % 2 ? 'OFF' : 'ON', 'NVAD', 'ARPT'],
          [
            rr('DCLT'),
            fmt([5, 10, 20, 40, 80, 160, 320][r('L:RR17_' + seat + '_RANGE', 'enum')]),
            'DCLT',
            'RANGE NM',
          ],
          [
            '<WX ' + (['NORM', 'HIGH', 'LOW'][r('L:RR17_' + seat + '_WX_GAIN', 'number')] || 'NORM'),
            'INDEX>',
          ],
        ];
      } else if (p === 'SKE') {
        const { mfd, shown, current } = this.skeDisplay();
        title = 'STATION KEEPING';
        rows = [
          ['NO LINK', '', 'SKE SOURCE'],
          ['MFD ' + mfd, shown === null ? 'NO REPORT' : mfdLabels[shown] || 'ERR', 'ON SIDE', 'DISPLAY'],
          ['<SHOW SKE', this.skeRestore && current === 10 ? 'RESTORE>' : ''],
          [],
          [],
          ['<RETURN', 'INDEX>'],
        ];
      } else if (p === 'SELECTMFD') {
        const d = side === 1 ? 1 : 3;
        const state = (i) => {
          const slot = r('L:RR17_D2_MFD' + i, 'number'),
            shown = r('L:RR17_D3_SHOWN_' + i, 'number'),
            age =
              ((Math.floor(Date.now() / 1000) % 1000000) - r('L:RR17_D3_LIVE_' + i, 'number') + 1000000) %
              1000000;
          const cmd = slot > 0 ? slot : [0, 1, 4, 7, 1][i];
          return (mfdLabels[cmd] || 'ERR') + '/' + (age > 4 ? '---' : mfdLabels[shown] || 'ERR');
        };
        title = 'MFD ' + d + '      MFD ' + (d + 1);
        rows = [
          ['<PFD', 'PFD>'],
          ['<ND', 'ND>'],
          ['<ENG', 'ENG>'],
          ['<CFG', 'CFG>'],
          [state(d), state(d + 1), 'CMD/DRAW', 'CMD/DRAW'],
          ['<BACK', 'INDEX>'],
        ];
      } else if (p === 'MFD') {
        const slot = r('L:RR17_D2_MFD' + mfd, 'number'),
          z = slot > 0 ? slot - 1 : mfd === 2 ? 3 : 6,
          off = !io.yes('CIRCUIT GENERAL PANEL ON') || io.yes('L:MFDX' + mfd + ' on');
        title = 'MFD ' + mfd + ' STATUS';
        rows = [
          [
            '<ENG DATA',
            off
              ? 'OFF'
              : [
                  'PFD',
                  'COMPASS',
                  'MAP',
                  'ENG NORM',
                  'ENG EXP',
                  'ENG OIL',
                  'CONFIG',
                  'ROUTE CHART',
                  'TRAFFIC',
                  'SKE',
                  'WX RADAR',
                  'CENTER MAP',
                ][z] || '---',
          ],
          [
            number('L:C17_Alt_Set_' + seat, 'feet'),
            ['BARO', 'RA'][r('L:C17_Alt_RaBARO_' + seat)] || '---',
            'MIN FT',
            'SOURCE',
          ],
          [['MDA', 'MKR', 'DH'][r('L:C17_Alt_Ref_' + seat)] || '---', '', 'ALT REF'],
          [],
          ['<SELECT', 'D5 NAV'],
          end,
        ];
      } else if (p === 'AP') {
        title = 'AP STATUS';
        rows = [
          [flag('AUTOPILOT MASTER'), flag('AUTOPILOT FLIGHT DIRECTOR ACTIVE'), 'AP', 'FD'],
          [
            number('AUTOPILOT HEADING LOCK DIR', 'degrees'),
            flag('AUTOPILOT HEADING LOCK'),
            'HDG SEL',
            'HDG HOLD',
          ],
          [
            number('AUTOPILOT ALTITUDE LOCK VAR', 'feet'),
            flag('AUTOPILOT ALTITUDE LOCK'),
            'ALT SEL',
            'ALT HOLD',
          ],
          [flag('AUTOPILOT NAV1 LOCK'), flag('AUTOPILOT APPROACH HOLD'), 'NAV', 'APP'],
          [
            number('AUTOPILOT AIRSPEED HOLD VAR', 'knots'),
            number('AUTOPILOT VERTICAL HOLD VAR', 'feet per minute'),
            'IAS SEL',
            'VS SEL',
          ],
          ['<GPS LINK', flight || '-----'],
        ];
      } else if (p === 'CFG' || p === 'TOLD' || p === 'PERF') {
        title = p === 'CFG' ? 'CONFIGURATION' : p === 'PERF' ? 'PERF DATA' : 'T/O LDG DATA';
        rows = [
          [
            number('TOTAL WEIGHT', 'pounds'),
            number('FUEL TOTAL QUANTITY WEIGHT', 'pounds'),
            'GROSS LB',
            'FUEL LB',
          ],
          [
            number('FLAPS HANDLE INDEX', 'number'),
            number('GEAR TOTAL PCT EXTENDED', 'percent'),
            'FLAP HANDLE',
            'GEAR PCT',
          ],
          [
            number('ELEVATOR POSITION', 'percent'),
            number('RUDDER POSITION', 'percent'),
            'ELEV PCT',
            'RUD PCT',
          ],
          [
            number('AILERON POSITION', 'percent'),
            number('SPOILERS HANDLE POSITION', 'percent'),
            'AIL PCT',
            'SPLR PCT',
          ],
          p === 'CFG'
            ? [flag('BRAKE PARKING POSITION'), this.amber ? 'AMBER>' : 'GREEN>', 'PARK BRK', 'DU COLOR', false, true]
            : [flag('BRAKE PARKING POSITION'), 'NO CALC', 'PARK BRK'],
          end,
        ];
      } else if (p === 'ENGINE') {
        title = 'ENGINE DATA';
        rows = [['N1 PCT', 'EGT C']];
        for (let j = 1; j <= 4; j++)
          rows.push([
            j + ' ' + number('TURB ENG N1:' + j, 'percent', 1),
            number('GENERAL ENG EXHAUST GAS TEMPERATURE:' + j, 'celsius'),
          ]);
        rows.push(end);
      }
      return { title, rows, count: o + 1 + '/' + this.pages(), scratch: this.scratch, message: this.msg };
    }
    paint() {
      if (!this.root) return;
      this.last = Date.now();
      const power = this.io.powered(head);
      try {
        if (!this.d1) this.d1 = rrPreview(this);
        this.d1(power);
        if(!this.secondaryPreview)this.secondaryPreview=rrPreview(this,true);
        this.secondaryPreview(power && this.io.yes('L:RR17_'+seat+'_SEC_PLN'));
      } catch (_) {
        /* Optional map output cannot block CDU draw. */
      }
      if (!power) {
        if (this.power) {
          this.session++;
          this.rrSource = null;
          this.skeRestore = undefined;
          this.ack = null;
          this.transfer = null;
          this.msg = '';
          this.scratch = '';
          this.busy = false;
          this.readyRoute = null;
          this.goto(this.start);
          this.airdrop = new Airdrop();
        }
        this.power = false;
        this.signature = '';
        this.root.style.visibility = 'hidden';
        this.root.innerHTML = '';
        return;
      }
      this.power = true;
      try {
        if(this.page==='AIRDROP'&&!this.busy)this.airdrop.refresh(this.io.read);
        this.airdrop.observe(this.io.read);
      } catch (_) {
        // An unavailable optional payload channel must not blank other pages.
      }
      try {
        this.syncFms();
      } catch (_) {
        this.shared = null;
      }
      // Delta controls the material brightness separately on each DU. Do not dim it twice.
      try {
        const v = { ...this.model(), focus: false, amber: this.amber, msgLit: !this.busy && !!this.msg };
        v.focus = this.io.yes(focusName) && this.target() === head;
        const key = JSON.stringify(v);
        if (key !== this.signature) {
          this.root.innerHTML = drawPanel(v);
          this.signature = key;
        }
        this.root.style.visibility = 'visible';
      } catch (e) {
        this.root.textContent = 'MCD DATA UNAVAILABLE';
        this.signature = '';
        this.root.style.visibility = 'visible';
      }
    }
  }
  registerInstrument('rr17-' + tag.toLowerCase().replace(/_/g, '-') + '-element', RRDisplay);
}
