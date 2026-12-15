import { timeout } from './IO';
import { rrProof, rr5Match } from '../shared/RouteComparison';
import { readFms } from './FlightPlan';
import { rr17Include } from '../shared/LoadScript';
// Optional legacy GPS interface for Delta panels that lack a route manager consumer.
// Only the lower pilot unit can ask for a load. No automatic retries or plan clears.
function rrPanelGps(head: number, host, sdk, resolve, timeout) {
  let registration: Promise<boolean> | null = null;
  const verified = new Map();
  const read = (name, unit = 'Bool') => host.SimVar.GetSimVarValue(name, unit);
  async function ready() {
    if (
      typeof host.RegisterViewListener !== 'function' ||
      !host.Coherent ||
      typeof host.Coherent.call !== 'function'
    )
      throw Error('GPS API MISSING');
    try {
      if (!registration)
        registration = new Promise((ok) =>
          host.RegisterViewListener('JS_LISTENER_FLIGHTPLAN', () => ok(true))
        );
      await timeout(registration, 3500);
    } catch (_) {
      registration = null;
      throw Error('GPS API OFFLINE');
    }
  }
  function safe(alive) {
    if (!alive()) throw Error('NO POWER');
    if (
      read('SIM ON GROUND') !== 1 ||
      Math.abs(read('GROUND VELOCITY', 'knots')) >= 1 ||
      !Number.isFinite(read('GROUND VELOCITY', 'knots'))
    )
      throw Error('PARK FIRST');
    for (const name of [
      'AUTOPILOT MASTER',
      'AUTOPILOT NAV1 LOCK',
      'AUTOPILOT APPROACH HOLD',
      'GPS IS DIRECTTO FLIGHTPLAN',
      'GPS IS APPROACH ACTIVE',
    ])
      if (read(name) !== 0) throw Error('CHECK NAV MODE');
  }
  async function snapshot() {
    let plan;
    try {
      plan = await timeout(host.Coherent.call('GET_FLIGHTPLAN'), 2500);
    } catch (_) {
      throw Error('GPS READ OFFLINE');
    }
    if (
      !plan ||
      !Array.isArray(plan.waypoints) ||
      plan.isDirectTo ||
      plan.isApproachActive ||
      ['departureProcIndex', 'arrivalProcIndex', 'approachIndex'].some((k) => plan[k] >= 0)
    )
      throw Error('CHECK SIM PLAN');
    return plan.waypoints;
  }
  function matches(list, points) {
    return (
      list.length === points.length &&
      points.every((f, i) => {
        const p = list[i],
          q = p && p.lla;
        return (
          p &&
          q &&
          typeof p.icao === 'string' &&
          p.icao.replace(/\s+$/, '') === f.code.replace(/\s+$/, '') &&
          Number.isFinite(q.lat) &&
          Number.isFinite(q.long) &&
          Math.abs(q.lat - f.lat) < 0.001 &&
          Math.abs(q.long - f.lon) < 0.001
        );
      })
    );
  }
  function active(route) {
    const list = verified.get(route);
    if (!list) return null;
    const idx = read('GPS FLIGHT PLAN WP INDEX', 'number'),
      count = read('GPS FLIGHT PLAN WP COUNT', 'number');
    const j = Number.isInteger(idx) && idx >= 1 && idx < list.length && count === list.length ? idx : 1;
    const rec = list[j];
    return (!count || count === list.length) && (!idx || idx === j) && live(list, j)
      ? { icaoStruct: { ident: rec.id }, lat: rec.lat, lon: rec.lon }
      : null;
  }
  function activeCount(points) {
    return (
      read('GPS FLIGHT PLAN WP COUNT', 'number') === points.length &&
      read('GPS FLIGHT PLAN WP INDEX', 'number') === 1
    );
  }
  function legIssue(points) {
    const count = read('GPS FLIGHT PLAN WP COUNT', 'number'),
      index = read('GPS FLIGHT PLAN WP INDEX', 'number');
    if (!Number.isInteger(count) || count !== points.length) return 'GPS COUNT DIFF';
    if (index !== 1) return 'GPS INDEX DIFF';
    if (!points[1]) return 'NO NEXT FIX';
    if (read('GPS WP NEXT ID', 'string') !== points[1].id) return 'EXPECT ' + points[1].id;
    return 'CHECK ACTIVE LEG';
  }
  function live(points, index = 1) {
    const p = points[index],
      lat = read('GPS WP NEXT LAT', 'degrees'),
      lon = read('GPS WP NEXT LON', 'degrees');
    return (
      read('GPS IS ACTIVE FLIGHT PLAN') === 1 &&
      read('GPS IS ACTIVE WAY POINT') === 1 &&
      read('GPS IS DIRECTTO FLIGHTPLAN') === 0 &&
      read('GPS IS APPROACH ACTIVE') === 0 &&
      read('GPS WP NEXT ID', 'string') === p.id &&
      Number.isFinite(lat) &&
      Number.isFinite(lon) &&
      Math.abs(p.lat - lat) < 0.001 &&
      Math.abs(p.lon - lon) < 0.001
    );
  }
  async function check(route, alive) {
    const points = verified.get(route);
    if (!points || !alive() || !matches(await snapshot(), points) || !alive() || !active(route))
      throw Error('SIM PLAN CHANGED');
    return 'GPS PLAN MATCH';
  }
  async function load(route, alive, insert, expanded, reselect) {
    if (read('L:RR17_D1_5_GUIDE', 'number') === 1 || read('GPS OVERRIDDEN', 'Bool'))
      throw Error('FMS GPS ACTIVE');
    if (head !== 1) throw Error('USE PILOT LOWER');
    verified.clear();
    if (
      !route.enroute ||
      !expanded ||
      expanded.length > 50 ||
      route.enroute.some((e) => e.isPpos || e.hasLatLon || e.hasPointBearingDistance) ||
      route.enroute.length > 50 ||
      route.departure ||
      route.arrival ||
      (route.approach && route.approach.type)
    )
      throw Error('DIRECT FIXES ONLY');
    safe(alive);
    await ready();
    const points: { id: string; code: string; lat: number; lon: number }[] = [];
    for (const icao of [route.departureAirport].concat(expanded, [route.destinationAirport])) {
      const f = await resolve(icao),
        code = sdk.ICAO.valueToStringV1(icao);
      if (!code || !code.trim() || points.some((p) => p.code === code)) throw Error('CHECK GPS FIX');
      points.push({ lat: f.lat, lon: f.lon, id: icao.ident, code });
    }
    const before = await snapshot();
    safe(alive);
    const pair = [points[0], points[points.length - 1]];
    const mayInsert = () =>
      points.length === 3 &&
      live(pair) &&
      read('GPS FLIGHT PLAN WP COUNT', 'number') === 2 &&
      read('GPS FLIGHT PLAN WP INDEX', 'number') === 1;
    const partial = matches(before, pair) && mayInsert();
    const eligible = () =>
      points.length === 3 &&
      live(pair) &&
      read('GPS FLIGHT PLAN WP INDEX', 'number') === 1 &&
      [2, 3].includes(read('GPS FLIGHT PLAN WP COUNT', 'number'));
    const existing = matches(before, points) && eligible();
    if (reselect && !existing) throw Error('SIM PLAN CHANGED');
    if (insert && !partial) throw Error('SIM PLAN CHANGED');
    if (partial && !insert) throw Error('FIX MISSING');
    if (before.length && !partial) {
      if (!matches(before, points)) throw Error('SIM PLAN IN USE');
      if (existing) {
        if (!reselect) throw Error('SELECT FIRST FIX');
        if (!matches(await snapshot(), points) || !eligible()) throw Error('SIM PLAN CHANGED');
        safe(alive);
        if ((await timeout(host.Coherent.call('SET_ACTIVE_WAYPOINT_INDEX', 1), 3000)) === false)
          throw Error('GPS SELECT REFUSED');
        for (let pass = 0; pass < 30; pass++) {
          safe(alive);
          if (activeCount(points) && live(points)) break;
          await new Promise((ok) => setTimeout(ok, 100));
        }
        if (!matches(await snapshot(), points)) throw Error('SIM PLAN CHANGED');
        safe(alive);
      }
      if (!live(points) || !activeCount(points)) throw Error(legIssue(points));
      verified.set(route, points);
      return 'GPS PLAN MATCH';
    }
    if (!partial && (read('GPS IS ACTIVE FLIGHT PLAN') !== 0 || read('GPS IS ACTIVE WAY POINT') !== 0))
      throw Error('SIM PLAN IN USE');
    const stage = partial ? pair.slice() : [];
    async function apply(name, args, next) {
      if (!matches(await snapshot(), stage)) throw Error('SIM PLAN CHANGED');
      safe(alive);
      if (partial && name === 'ADD_WAYPOINT' && !mayInsert()) throw Error('SIM PLAN CHANGED');
      const result = await timeout(host.Coherent.call.apply(host.Coherent, [name].concat(args)), 3000);
      if (result === false) throw Error('GPS WRITE REFUSED');
      for (let i = 0; i < 12; i++) {
        if (!alive()) throw Error('NO POWER');
        const state = await snapshot();
        if (matches(state, next)) {
          stage.splice.apply(stage, [0, stage.length].concat(next));
          return;
        }
        if (!matches(state, stage)) throw Error('SIM PLAN CHANGED');
        await new Promise((ok) => setTimeout(ok, 100));
      }
      throw Error('GPS NOT UPDATED');
    }
    try {
      if (!partial) await apply('SET_ORIGIN', [points[0].code, false], [points[0]]);
      const dest = points[points.length - 1];
      if (!partial) await apply('SET_DESTINATION', [dest.code, false], [points[0], dest]);
      for (let i = 1; i < points.length - 1; i++)
        await apply(
          'ADD_WAYPOINT',
          [points[i].code, i, points.length === 3 && i === 1],
          points.slice(0, i + 1).concat([dest])
        );
      if (!live(points)) {
        await new Promise((ok) => setTimeout(ok, 350));
        safe(alive);
      }
      if (!live(points)) await apply('SET_ACTIVE_WAYPOINT_INDEX', [1], points);
      for (let i = 0; i < 16; i++) {
        safe(alive);
        if (
          activeCount(points) &&
          live(points) &&
          matches(await snapshot(), points) &&
          alive() &&
          activeCount(points) &&
          live(points)
        ) {
          verified.set(route, points);
          return 'GPS PLAN MATCH';
        }
        await new Promise((ok) => setTimeout(ok, 125));
      }
      throw Error(legIssue(points));
    } catch (e) {
      if (
        [
          'SIM PLAN CHANGED',
          'GPS WRITE REFUSED',
          'NO POWER',
          'CHECK NAV MODE',
          'PARK FIRST',
          'GPS READ OFFLINE',
        ].includes(e.message)
      )
        throw e;
      if (stage.length === points.length) throw Error(legIssue(points));
      if (stage.length === 2 && points.length === 3) throw Error('CHECK FIX ' + points[1].id);
      throw Error('CHECK SIM PLAN');
    }
  }
  return { load, check, active, has: (r) => verified.has(r) };
}
export function navService(host, head: number) {
  let sdk = host.rr17sdk || host.msfssdk2024 || host.msfsSdk || host.msfssdk || host.MSFS_SDK || host;
  let loader: any = null,
    manager: any = null,
    init: Promise<void> | null = null;
  const id = (i) => (i && i.ident) || '';
  const same = (a, b) =>
    !!a &&
    !!b &&
    !!a.type &&
    !!a.ident &&
    (sdk.ICAO && typeof sdk.ICAO.valueEquals === 'function'
      ? sdk.ICAO.valueEquals(a, b)
      : a.type === b.type &&
        a.ident === b.ident &&
        a.airport === b.airport &&
        (a.type === 'A' || a.region === b.region));
  let gps = rrPanelGps(head, host, sdk, facility, timeout);
  const first = new Map(),
    expanded = new Map();
  let online = false,
    routeInit = null;
  async function requestSDK() {
    if (sdk.FacilityLoader && sdk.FlightPlanRouteManager) return;
    if (!host.document) throw Error('SDK UNAVAILABLE');
    if (!host.rr17sdk) {
      if (!host.Avionics)
        try {
          await rr17Include(host, '/JS/Avionics.js');
        } catch (_) {}
      await rr17Include(host, '/Pages/VCockpit/Instruments/C17/RR_CENTER_01/C2SDK.js');
    }
    if (!host.rr17sdk) throw Error(host.rr17sdkError || 'SDK UNAVAILABLE');
    sdk = host.rr17sdk;
    gps = rrPanelGps(head, host, sdk, facility, timeout);
  }
  async function ready() {
    await requestSDK();
    if (
      !sdk.FacilityLoader ||
      !sdk.EventBus ||
      !sdk.FacilityRepository ||
      !sdk.ICAO ||
      !sdk.FacilitySearchType
    )
      throw Error(host.rr17sdkError || 'SDK UNAVAILABLE');
    if (!init)
      init = (async () => {
        if (!loader) {
          const bus = new sdk.EventBus();
          loader = new sdk.FacilityLoader(sdk.FacilityRepository.getRepository(bus));
        }
        await timeout(loader.awaitInitialization(), 10000);
      })();
    try {
      await init;
      online = true;
    } catch (e) {
      init = null;
      online = false;
      throw Error('FACILITY OFFLINE');
    }
  }
  async function routeReady() {
    await requestSDK();
    if (!sdk.FlightPlanRouteManager) throw Error(host.rr17sdkError || 'NO ROUTE API');
    try {
      if (!routeInit) routeInit = sdk.FlightPlanRouteManager.getManager();
      manager = await timeout(routeInit, 9000);
    } catch (e) {
      routeInit = null;
      throw Error('ROUTE API OFFLINE');
    }
  }
  async function facility(icao) {
    const t = sdk.ICAO.getFacilityTypeFromValue(icao);
    let v;
    try {
      v = await timeout(loader.getFacility(t, icao), 4000);
    } catch (_) {
      throw Error(id(icao) + ' NOT LOADED');
    }
    if (!v || !v.icaoStruct) throw Error(id(icao) + ' NO RECORD');
    if (!same(v.icaoStruct, icao)) throw Error(id(icao) + ' ICAO DIFF');
    if (!Number.isFinite(v.lat) || !Number.isFinite(v.lon) || Math.abs(v.lat) > 90 || Math.abs(v.lon) > 180)
      throw Error(id(icao) + ' NO POSITION');
    return v;
  }
  async function lookup(text, airport, hint?) {
    await ready();
    const kinds = sdk.FacilitySearchType;
    const search = (k) => timeout(loader.searchByIdentWithIcaoStructs(k, text, 256), 4000);
    let raw = await search(airport ? kinds.Airport : kinds.All);
    if (!airport && (raw.length >= 256 || !raw.some((i) => id(i) === text && 'WVNA'.includes(i.type)))) {
      const groups = await Promise.all(
        [kinds.Airport, kinds.Intersection, kinds.Vor, kinds.Ndb].map(search)
      );
      if (groups.some((g) => g.length >= 256)) throw Error('TOO MANY MATCHES');
      raw = [].concat(...groups);
    } else if (raw.length >= 256) throw Error('TOO MANY MATCHES');
    const matches = raw.filter(
      (i) => id(i) === text && (airport ? i.type === 'A' : ['W', 'V', 'N', 'A'].includes(i.type))
    );
    const unique = matches.filter((a, i) => matches.findIndex((b) => same(a, b)) === i);
    if (!airport && hint && hint.choices) {
      if (!unique.length) throw Error(text + ' NOT FOUND');
      return unique;
    }
    if (!airport && hint && hint.selected) {
      const exact = unique.filter((q) => same(q, hint.selected));
      if (exact.length !== 1) throw Error(text + ' ICAO DIFF');
      const f = await facility(exact[0]);
      if (
        f.icaoStruct.type !== hint.type ||
        Math.abs(f.lat - hint.lat) > 0.0001 ||
        Math.abs(f.lon - hint.lon) > 0.0001
      )
        throw Error(text + ' POS DIFF');
      return f;
    }
    if (!airport && hint && unique.length) {
      const options = unique.filter(
        (q) =>
          (!hint.type || q.type === hint.type) &&
          (!hint.boundaries || hint.boundaries.every((set) => set.some((end) => same(end, q))))
      );
      if (!options.length && hint.boundaries && hint.boundaries.length) throw Error(text + ' TRANS DIFF');
      const found = (
        await Promise.all(
          options.map((q) => facility(q)) as Promise<{ lat: number; lon: number; icaoStruct: any }>[]
        )
      ).filter((f) => {
        const dy = f.lat - hint.lat,
          dx = (((f.lon - hint.lon + 540) % 360) - 180) * Math.cos((hint.lat * Math.PI) / 180);
        return dx * dx + dy * dy <= 0.0004;
      });
      if (found.length > 1) {
        const exact = found.filter(
          (f) => Math.abs(f.lat - hint.lat) < 0.0001 && Math.abs(f.lon - hint.lon) < 0.0001
        );
        if (exact.length === 1) return exact[0];
      }
      if (found.length !== 1) throw Error(text + (found.length ? ' AMBIGUOUS' : ' POS DIFF'));
      return found[0];
    }
    if (unique.length !== 1) throw Error(text + (unique.length ? ' AMBIGUOUS' : ' NOT FOUND'));
    return facility(unique[0]);
  }
  async function airwayPoints(entry, via) {
    if (!entry || !via) throw Error('AIRWAY GAP');
    await ready();
    const f = await timeout(loader.getFacility(sdk.FacilityType.Intersection, entry), 4000);
    const route = (f.routes || []).filter((r) => r.name === via);
    if (route.length !== 1) throw Error('AIRWAY GAP');
    const aw = await timeout(loader.getAirway(via, route[0].type, entry), 4000);
    if (!aw || aw.name !== via || !Array.isArray(aw.waypoints)) throw Error('AIRWAY GAP');
    return aw.waypoints;
  }
  async function airway(entry, exit, via) {
    if (!exit) throw Error('AIRWAY GAP');
    const points = (await airwayPoints(entry, via)).map((w) => w.icaoStruct);
    const uniqueIndex = (i) =>
      points.filter((p) => same(i, p)).length === 1 ? points.findIndex((p) => same(i, p)) : -1;
    const a = uniqueIndex(entry),
      b = uniqueIndex(exit);
    if (a < 0 || b < 0 || a === b) throw Error('AIRWAY GAP');
    const leg = a < b ? points.slice(a + 1, b + 1) : points.slice(b, a).reverse();
    if (!leg.length || leg.length > 100 || leg.some((x) => !id(x))) throw Error('AIRWAY GAP');
    return leg;
  }
  async function current() {
    await ready();
    await routeReady();
    const route = await timeout(manager.getEfbRoute(), 4000);
    if (!route || !Array.isArray(route.enroute)) throw Error('NO EFB ROUTE');
    const rows: string[][] & { rrImport?: { candidate: any; signature: string } } = [];
    const add = async (i, via) => {
      try {
        if (!id(i)) throw Error();
        await facility(i);
        rows.push([id(i), via]);
      } catch (_) {
        rows.push([id(i) || 'UNKNOWN', 'GAP']);
      }
    };
    if (id(route.departureAirport)) await add(route.departureAirport, 'ORIGIN');
    if (route.departure || route.departureRunwayTransition) rows.push(['DEPARTURE', 'GAP']);
    let prev = null;
    for (const e of route.enroute.slice(0, 100)) {
      if (!e || e.isPpos || e.hasLatLon || e.hasPointBearingDistance || !id(e.fixIcao)) {
        rows.push(['UNSUPPORTED', 'GAP']);
        prev = null;
        continue;
      }
      if (e.via) {
        try {
          for (const q of await airway(prev, e.fixIcao, e.via)) await add(q, e.via);
        } catch (_) {
          rows.push([String(e.via).slice(0, 6) + ' ' + id(e.fixIcao), 'GAP']);
        }
      } else await add(e.fixIcao, '');
      prev = e.fixIcao;
    }
    if (route.enroute.length > 100) rows.push(['TRUNCATED', 'GAP']);
    if (route.arrival || (route.approach && route.approach.type)) rows.push(['ARR / APP', 'GAP']);
    if (id(route.destinationAirport)) await add(route.destinationAirport, 'DEST');
    if (!rows.length) throw Error('NO EFB ROUTE');
    const type = (i) => i && i.type;
    const procedure =
      route.departure ||
      route.arrival ||
      route.departureRunwayTransition ||
      route.arrivalRunwayTransition ||
      route.departureTransition ||
      route.arrivalTransition ||
      route.approachTransition ||
      type(route.approach) ||
      type(route.departureVfrPattern) ||
      type(route.approachVfrPattern);
    const runway = (i) => i && (i.number || i.runwayNumber);
    const parts = route.enroute;
    if (
      !procedure &&
      !runway(route.departureRunway) &&
      !runway(route.destinationRunway) &&
      type(route.departureAirport) === 'A' &&
      type(route.destinationAirport) === 'A' &&
      parts.length <= 40 &&
      !rows.some((row) => row[1] === 'GAP') &&
      parts.every(
        (q) =>
          q &&
          !q.altitude &&
          !q.isPpos &&
          !q.hasLatLon &&
          !q.hasPointBearingDistance &&
          ['N', 'V', 'W'].includes(type(q.fixIcao))
      )
    ) {
      const candidate = {
        from: id(route.departureAirport),
        to: id(route.destinationAirport),
        legs: [] as import('../shared/SimBrief').ImportLeg[],
      };
      for (const q of parts) {
        const f = await facility(q.fixIcao);
        candidate.legs.push({
          id: id(q.fixIcao),
          via: q.via || '',
          hint: { lat: f.lat, lon: f.lon, type: q.fixIcao.type },
        });
      }
      Object.defineProperty(rows, 'rrImport', { value: { candidate, signature: JSON.stringify(route) } });
    }
    return rows;
  }
  async function prepare(draft) {
    if (!draft.from || !draft.to || draft.from === draft.to) throw Error('CHECK ENDPOINTS');
    await ready();
    const utils = sdk.FlightPlanRouteUtils;
    if (!utils || !utils.emptyRoute || !utils.emptyEnrouteLeg) throw Error('NO ROUTE API');
    const r = utils.emptyRoute();
    r.departureAirport = (await lookup(draft.from, true)).icaoStruct;
    r.destinationAirport = (await lookup(draft.to, true)).icaoStruct;
    const full: any[] = [];
    let prev = null;
    const distance = (a, b) => {
      const rad = Math.PI / 180;
      const x =
        Math.sin(((a.lat - b.lat) * rad) / 2) ** 2 +
        Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(((a.lon - b.lon) * rad) / 2) ** 2;
      return 6880.13 * Math.asin(Math.sqrt(Math.max(0, Math.min(1, x))));
    };
    const startA = await facility(r.departureAirport),
      endA = await facility(r.destinationAirport),
      direct = distance(startA, endA);
    const setRw = (field, runway) => {
      if (!runway) return;
      const m = /^([0-9]{2})([LCRABW]?)$/.exec(runway);
      if (!m) throw Error('CHECK RUNWAY');
      field.number = m[1];
      field.designator = m[2];
    };
    const sid = draft.sid,
      star = draft.star,
      app = draft.app;
    if (
      (sid && sid.airport !== draft.from) ||
      (star && star.airport !== draft.to) ||
      (app && app.airport !== draft.to)
    )
      throw Error('CHECK AIRPORT');
    if (sid) {
      r.departure = sid.name;
      r.departureTransition = sid.tr;
      setRw(r.departureRunway, sid.rw);
    }
    if (star) {
      r.arrival = star.name;
      r.arrivalTransition = star.tr;
      setRw(r.destinationRunway, star.rw);
    }
    if (app) {
      if (star && star.rw && app.rw && star.rw !== app.rw) throw Error('RWY MISMATCH');
      setRw(r.destinationRunway, app.rw);
      setRw(r.approach.runway, app.rw);
      r.approach.type = app.type;
      r.approach.suffix = app.suffix;
      r.approachTransition = app.tr;
      if (!app.rw) r.approach.runway.number = sdk.RunwayUtils.getNumberString(0);
      const indexes = sdk.AirportUtils.findApproachIndexesFromIdentifier(endA, r.approach, app.tr);
      if (
        indexes.approachIndex < 0 ||
        (app.tr && indexes.transitionIndex < 0) ||
        endA.approaches[indexes.approachIndex].name !== app.name
      )
        throw Error('APPROACH DIFF');
    }
    for (const leg of draft.legs) {
      const q = utils.emptyEnrouteLeg();
      const resolved = await lookup(leg.id, false, leg.hint);
      const detour = distance(startA, resolved) + distance(resolved, endA);
      if (!Number.isFinite(detour) || detour > Math.max(3 * direct, direct + 650))
        throw Error(leg.id + ' FAR CHECK ID');
      q.fixIcao = resolved.icaoStruct;
      if (leg.via) {
        for (const point of await airway(prev, q.fixIcao, leg.via)) full.push(point);
        q.via = leg.via;
      } else full.push(q.fixIcao);
      r.enroute.push(q);
      prev = q.fixIcao;
    }
    expanded.clear();
    expanded.set(r, full);
    first.clear();
    first.set(r, await facility(r.enroute.length ? r.enroute[0].fixIcao : r.destinationAirport));
    return r;
  }
  async function rrProcedure(t) {
    const spec = t.proc,
      log = t.plan.legs;
    if (!t.only || !spec) throw Error('NO PROCEDURE');
    await ready();
    const a = await lookup(t.plan.from, true),
      b = await lookup(t.plan.to, true);
    const near = (x, y) => !!x && !!y && Math.abs(x.lat - y.lat) < 0.05 && Math.abs(x.lon - y.lon) < 0.05;
    if (!near(a, log[0]) || !near(b, log[log.length - 1])) throw Error('AIRPORT DIFF');
    const f: { icao: any; index: number }[] = [];
    for (let j = 0; j < spec.fixes.length; j++) {
      const name = spec.fixes[j],
        hits = log.map((l, i) => (l.id === name ? i : -1)).filter((i) => i >= 0);
      if (hits.length !== 1 || (j && (hits[0] !== f[j - 1].index + 1 || log[hits[0]].via !== 'DCT')))
        throw Error(name + ' LOG GAP');
      const pos = log[hits[0]];
      if (!Number.isFinite(pos.lat) || !Number.isFinite(pos.lon)) throw Error(name + ' POS DIFF');
      const boundaries: any[][] = [];
      for (const [enabled, options, label, dep] of [
        [j === 0, a.departures, spec.sid, true],
        [j === spec.fixes.length - 1, b.arrivals, spec.star, false],
      ]) {
        if (!enabled || !label) continue;
        const selected = (options || []).filter((o) => o.name === label);
        if (selected.length !== 1) throw Error(label + ' NOT FOUND');
        const proc = selected[0],
          trans = proc.enRouteTransitions || [];
        const ends = (trans.length ? trans.filter((x) => x.name).map((x) => x.legs) : [proc.commonLegs])
          .map((legs) => legs && legs[dep ? legs.length - 1 : 0])
          .map((l) => l && l.fixIcaoStruct)
          .filter((q) => q && id(q) === name);
        if (!ends.length) throw Error(label + ' TRANS DIFF');
        boundaries.push(ends);
      }
      const loc = await lookup(name, false, { lat: pos.lat, lon: pos.lon, boundaries });
      if (!near(loc, log[hits[0]])) throw Error(name + ' POS DIFF');
      f.push({ icao: loc.icaoStruct, index: hits[0] });
    }
    function match(airport, label, departure, runway, point) {
      const options = (departure ? airport.departures : airport.arrivals) || [];
      const list = options.filter((x) => x.name === label);
      if (list.length !== 1) throw Error(label + ' NOT FOUND');
      const proc = list[0],
        runways = proc.runwayTransitions || [];
      if (runways.length) {
        if (!runway) throw Error(label + ' NEED RWY');
        const hit = runways.filter(
          (x) => sdk.RunwayUtils.getRunwayNameString(x.runwayNumber, x.runwayDesignation) === runway
        );
        if (hit.length !== 1) throw Error(label + ' RWY DIFF');
      } else if (runway) {
        const found = (airport.runways || []).some((rw, i) =>
          sdk.RunwayUtils.getOneWayRunways(rw, i).some((end) => end.designation === runway)
        );
        if (!found) throw Error(label + ' RWY DIFF');
      }
      const endsAt = (legs) => {
        const leg = legs && legs[departure ? legs.length - 1 : 0];
        return leg && same(leg.fixIcaoStruct, point);
      };
      const transitions = proc.enRouteTransitions || [],
        matched = transitions.filter((x) => x.name && endsAt(x.legs));
      if (matched.length === 1) return matched[0].name;
      if (!transitions.length && endsAt(proc.commonLegs)) return '';
      throw Error(label + ' TRANS DIFF');
    }
    const utils = sdk.FlightPlanRouteUtils,
      route = utils.emptyRoute();
    route.departureAirport = a.icaoStruct;
    route.destinationAirport = b.icaoStruct;
    route.departure = spec.sid;
    route.arrival = spec.star;
    route.departureTransition = spec.sid ? match(a, spec.sid, true, spec.dep, f[0].icao) : '';
    route.arrivalTransition = spec.star ? match(b, spec.star, false, spec.arr, f[f.length - 1].icao) : '';
    for (const pair of [
      [route.departureRunway, spec.dep],
      [route.destinationRunway, spec.arr],
    ]) {
      if (pair[1]) {
        pair[0].number = pair[1].slice(0, 2);
        pair[0].designator = pair[1].slice(2);
      }
    }
    // Retain the explicit DCT to the arrival entry so WTLine can merge its duplicate IF.
    for (const q of f.slice(spec.sid ? 1 : 0)) {
      const leg = utils.emptyEnrouteLeg();
      leg.fixIcao = q.icao;
      route.enroute.push(leg);
    }
    return route;
  }
  const matches = rr5Match;
  async function execute(route, stillPowered, send = true) {
    await routeReady();
    if (
      !manager.avionicsRouteRequestResponse ||
      !manager.avionicsRouteRequestResponse.on ||
      !manager.sendRouteToAvionics ||
      !manager.requestAvionicsRoute
    )
      throw Error('NO READBACK API');
    if (!stillPowered()) throw Error('NO POWER');
    const expected = JSON.parse(JSON.stringify(route));
    const input = { read: (n, u) => host.SimVar.GetSimVarValue(n, u) };
    const before = readFms(input, null),
      proof = rrProof(expected);
    if (send) await timeout(manager.sendRouteToAvionics(route), 3000);
    if (!stillPowered()) throw Error('NOT CONFIRMED');
    let sub;
    try {
      const response = new Promise((ok, fail) => {
        let requestId,
          early = [] as { requestId: number; route: any }[];
        sub = manager.avionicsRouteRequestResponse.on((_, data) => {
          if (!data) return;
          if (requestId === undefined) {
            early.push(data);
            return;
          }
          if (data.requestId === requestId) ok(data.route);
        });
        Promise.resolve(manager.requestAvionicsRoute()).then((n) => {
          if (!Number.isInteger(n)) {
            fail(Error('BAD REQUEST ID'));
            return;
          }
          requestId = n;
          for (const d of early) if (d.requestId === n) ok(d.route);
          early = [];
        }, fail);
      });
      let reply: any = null;
      response.then(
        (r) => {
          reply = r;
        },
        () => {}
      );
      const start = Date.now();
      let cached = before;
      while (Date.now() - start < 20000) {
        if (!stillPowered()) throw Error('NO POWER');
        cached = readFms(input, cached);
        if (cached && (!before || cached.serial > before.serial) && !cached.mod) {
          if (cached.proof !== proof) throw Error('FMS ROUTE DIFF');
          return 'AVIONICS MATCH';
        }
        await new Promise((ok) => setTimeout(ok, 120));
      }
      throw Error(reply && !matches(expected, reply) ? 'FMS ROUTE DIFF' : 'NO FMS COMMIT');
    } finally {
      if (sub) sub.destroy();
    }
  }
  return {
    ready,
    airwayPoints,
    rrProcedure,
    lookup,
    current,
    airway,
    facility,
    prepare,
    execute,
    matches,
    routesAvailable: () => !!sdk.FlightPlanRouteManager || (!!host.document && !host.rr17sdkError),
    status: () => (online ? 'READY' : sdk.FacilityLoader ? 'LOADED' : 'MISSING'),
    first: (r) => first.get(r),
    gpsActive: (r) => gps.active(r),
    loadGps: (r, alive, insert, reselect) => gps.load(r, alive, insert, expanded.get(r), reselect),
    check: (r, alive) => (gps.has(r) ? gps.check(r, alive) : execute(r, alive, false)),
  };
}
