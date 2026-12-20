// Opt in only for the MSFS 2020 gauge profile, before the first FacilityLoader.
// Microsoft v1 navigation/FacilityLoader.ts uses 12-character ICAO strings and full
// airport records. Keep the bundled SDK's planner, caches, nearest sessions and
// airway builder. Translate only the four native facility calls and their replies.
declare const Coherent: { call(name: string, icao: string): Promise<boolean> };

function convertFacility(sdk, raw, icaoStruct) {
  const { ICAO, FlightPlan, AirportFacilityDataFlags: flags } = sdk;
  const value = (s) => (typeof s === 'string' ? ICAO.stringV1ToValue(s) : ICAO.emptyValue());
  const record = (f) => f && { ...f, icaoStruct: f.icaoStruct || value(f.icao) };
  // createLeg reconciles fix, origin and arc-center string/struct pairs and
  // supplies the bundled SDK defaults for fields missing from v1.
  const legs = (items) => items.map((l) => FlightPlan.createLeg(l));
  function procedure(p) {
    const copy = { ...p };
    for (const key of ['commonLegs', 'finalLegs', 'missedLegs']) {
      if (Array.isArray(p[key])) copy[key] = legs(p[key]);
    }
    for (const key of ['runwayTransitions', 'enRouteTransitions', 'transitions']) {
      if (Array.isArray(p[key])) copy[key] = p[key].map((t) => ({ ...t, legs: legs(t.legs || []) }));
    }
    return copy;
  }
  const facility = { ...raw, icaoStruct };
  if (Array.isArray(raw.routes)) {
    facility.routes = raw.routes.map((r) => ({
      ...r,
      prevIcaoStruct: r.prevIcaoStruct || value(r.prevIcao),
      nextIcaoStruct: r.nextIcaoStruct || value(r.nextIcao),
    }));
    if (raw.nearestVorICAO) facility.nearestVorIcaoStruct = value(raw.nearestVorICAO);
  }
  if (icaoStruct.type === sdk.IcaoType.Airport && !Array.isArray(raw.routes)) {
    let loaded = flags.Minimal;
    for (const [key, flag] of [
      ['departures', flags.Departures],
      ['arrivals', flags.Arrivals],
      ['approaches', flags.Approaches],
    ]) {
      if (Array.isArray(raw[key])) {
        facility[key] = raw[key].map(procedure);
        loaded |= flag;
      }
    }
    if (Array.isArray(raw.frequencies)) {
      facility.frequencies = raw.frequencies.map(record);
      loaded |= flags.Frequencies;
    }
    if (Array.isArray(raw.runways)) {
      facility.runways = raw.runways.map((r) => ({
        ...r,
        primaryILSFrequency: record(r.primaryILSFrequency),
        secondaryILSFrequency: record(r.secondaryILSFrequency),
      }));
      loaded |= flags.Runways;
    }
    if (Array.isArray(raw.gates)) loaded |= flags.Gates;
    if (Array.isArray(raw.holdingPatterns)) loaded |= flags.HoldingPatterns;
    facility.loadedDataFlags = loaded;
  }
  return facility;
}

export function installLegacyFacilities(
  sdk,
  call = (name: string, icao: string) => Coherent.call(name, icao)
) {
  const { FacilityLoader: Loader, FacilityType: types, FacilitySearchType: search, ICAO } = sdk;
  if (Loader.rr17Legacy) return;
  if (Loader.listenerInitPromise) throw Error('LEGACY FACILITY INIT ORDER');
  const api = Loader.prototype;
  const commands = {
    [types.Airport]: 'LOAD_AIRPORT',
    [types.Intersection]: 'LOAD_INTERSECTION',
    [types.VOR]: 'LOAD_VOR',
    [types.NDB]: 'LOAD_NDB',
  };
  const asValue = (id) => (typeof id === 'string' ? ICAO.stringV1ToValue(id) : id);
  // A VOR and its airway-bearing intersection can share the same ICAO.
  // Their requests, events and caches must remain distinct.
  type Pending = { promise: Promise<any>; finish: (data: any) => void };
  const pending = new Map<string, Pending>();
  Loader.onFacilityReceived = (raw) => {
    if (!raw) return;
    const id = raw.icaoStruct || asValue(raw.icao);
    if (!id || !ICAO.isValueFacility(id)) return;
    const type =
      raw.__Type === 'JS_FacilityIntersection' || Array.isArray(raw.routes)
        ? types.Intersection
        : ICAO.getFacilityTypeFromValue(id);
    const request = pending.get(type + ':' + ICAO.getUid(id));
    if (!request) return;
    try {
      request.finish(convertFacility(sdk, raw, id));
    } catch (_) {
      request.finish(null);
    }
  };
  api.getFacilityFromCoherent = async function (type, input) {
    const id = asValue(input);
    if (!commands[type] || !id || !ICAO.isValueFacility(id)) return null;
    const alternate = type !== ICAO.getFacilityTypeFromValue(id);
    if (alternate && type !== types.Intersection) return null;
    await this.awaitInitialization();
    const uid = ICAO.getUid(id),
      key = type + ':' + uid;
    const cache = this.facCache;
    const hit = alternate ? cache.getIntersectionFacility(uid) : cache.getFacility(uid);
    if (hit !== undefined) return hit;
    let request = pending.get(key);
    if (!request) {
      const wire = ICAO.valueToStringV1(id);
      let finish: (data: any) => void;
      const promise = new Promise((resolve) => {
        finish = resolve;
      });
      const job: Pending = {
        promise,
        finish(data) {
          if (pending.get(key) !== job) return;
          pending.delete(key);
          clearTimeout(timer);
          finish(data);
        },
      };
      pending.set(key, job);
      const timer = setTimeout(() => job.finish(null), 4000);
      request = job;
      try {
        Promise.resolve(call(commands[type], wire)).then(
          (valid) => {
            if (!valid) job.finish(null);
          },
          () => job.finish(null)
        );
      } catch (_) {
        job.finish(null);
      }
    }
    const found = await request.promise;
    if (found) {
      if (alternate) cache.addIntersectionFacility(found);
      else cache.addFacility(found);
    }
    return found;
  };
  api.searchByIdentWithIcaoStructs = async function (type, ident, limit) {
    return (await this.searchByIdent(type, ident, limit)).map(asValue);
  };
  const start = api.startNearestSearchSessionWithIcaoStructs;
  api.startNearestSearchSessionWithIcaoStructs = async function (type) {
    if (type === search.User || type === search.Visual) return start.call(this, type);
    const session = await this.startNearestSearchSession(type);
    if (type === search.Boundary) return session;
    const nearest = session.searchNearest.bind(session);
    session.searchNearest = async (...args) => {
      const results = await nearest(...args);
      return { ...results, added: results.added.map(asValue), removed: results.removed.map(asValue) };
    };
    session.icaoDataType = sdk.NearestIcaoSearchSessionDataType.Struct;
    return session;
  };
  Loader.rr17Legacy = true;
}
