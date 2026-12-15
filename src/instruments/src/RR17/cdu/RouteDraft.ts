import type { Icao } from '../shared/Types';

interface ProcedureChoice {
  name: string;
  airport: string;
  rw: string;
  tr: string;
}
interface ResolvedLeg {
  id: string;
  via: string;
  hint: { type: string; lat: number; lon: number; selected: Icao };
}
interface Draft {
  from: string;
  to: string;
  sid?: ProcedureChoice;
  star?: ProcedureChoice;
  dep: string;
  arr: string;
  legs: ResolvedLeg[];
}
interface NavPoint {
  id: string;
  lat?: number;
  lon?: number;
  type?: string;
}
interface Facility {
  icaoStruct: Icao;
  lat: number;
  lon: number;
}
interface Database {
  lookup: (ident: string, airport: boolean, hint?: any) => Promise<any>;
  facility: (q: Icao) => Promise<any>;
  same: (a: Icao, b: Icao) => boolean;
  hasAirway: (entry: Icao, word: string) => Promise<boolean>;
  airwayPoints: (entry: Icao, via: string) => Promise<Facility[]>;
}
function endpoint(legs, departure: boolean): Icao | null {
  const last = legs && legs[departure ? legs.length - 1 : 0];
  return last && last.fixIcaoStruct && last.fixIcaoStruct.ident ? last.fixIcaoStruct : null;
}

function runwayPart(airport, proc, choice: ProcedureChoice, sdk) {
  const runways = proc.runwayTransitions || [];
  if (runways.length) {
    if (!choice.rw) throw Error(choice.name + ' NEED RWY');
    const matches = runways.filter(
      (x) => sdk.RunwayUtils.getRunwayNameString(x.runwayNumber, x.runwayDesignation) === choice.rw
    );
    if (matches.length !== 1) throw Error(choice.name + ' RWY DIFF');
    return matches[0].legs;
  }
  if (
    choice.rw &&
    !(airport.runways || []).some((rw, i) =>
      sdk.RunwayUtils.getOneWayRunways(rw, i).some((end) => end.designation === choice.rw)
    )
  )
    throw Error(choice.name + ' RWY DIFF');
  return [];
}

// Use the actual last leg of the selected branch. Never bridge a trailing vector.
export function boundary(airport, choice: ProcedureChoice, departure: boolean, sdk): Icao | null {
  const procs = (departure ? airport.departures : airport.arrivals) || [];
  const selected = procs.filter((p) => p.name === choice.name);
  if (selected.length !== 1) throw Error(choice.name + ' NOT FOUND');
  const proc = selected[0],
    rw = runwayPart(airport, proc, choice, sdk);
  const transitions = (proc.enRouteTransitions || []).filter((t) => t.name === choice.tr);
  if (choice.tr && transitions.length !== 1) throw Error(choice.name + ' TRANS DIFF');
  const legs = choice.tr && transitions[0].legs;
  return endpoint(
    legs && legs.length ? legs : proc.commonLegs && proc.commonLegs.length ? proc.commonLegs : rw,
    departure
  );
}
function choiceFor(airport, proc, rw: string, dep: boolean, words: string[], log: NavPoint[], sdk) {
  const options = (proc.enRouteTransitions || []).filter((t) => t.name && t.legs && t.legs.length);
  const edge = words[dep ? 0 : words.length - 1];
  const matches = options.filter((t) => t.name === edge || endpoint(t.legs, dep)?.ident === edge);
  const logged = options.filter((t) => log.some((l) => l.id === endpoint(t.legs, dep)?.ident));
  const unique = matches.length ? matches : logged.length ? logged : options;
  if (unique.length > 1) throw Error(proc.name + ' CHECK TRANS');
  const tr = unique.length ? unique[0].name : '';
  const record = { airport: airport.icaoStruct.ident, name: proc.name, rw, tr };
  const fix = boundary(airport, record, dep, sdk);
  // A transition name may stand in for its terminal fix in a dispatch string.
  if (tr && tr === edge && fix && fix.ident !== edge) words[dep ? 0 : words.length - 1] = fix.ident;
  return record;
}
const located = (p) => p && Number.isFinite(p.lat) && Number.isFinite(p.lon);
function verifyPosition(record, point) {
  if (
    located(point) &&
    (Math.abs(record.lat - point.lat) > 0.05 ||
      Math.abs(((record.lon - point.lon + 540) % 360) - 180) > 0.05)
  )
    throw Error(point.id + ' POS DIFF');
}

// Resolve the untrusted dispatch words against this simulator's facilities. Only a
// published route at the preceding fix can consume the next word as an airway exit.
export async function resolveDraft(transfer, db: Database, sdk): Promise<Draft> {
  const { plan, proc } = transfer;
  const words: string[] = proc.words.slice(),
    log: NavPoint[] = plan.legs || [];
  const [a, b] = await Promise.all([db.lookup(plan.from, true), db.lookup(plan.to, true)]);
  if (log.length && log[0].id === plan.from) verifyPosition(a, log[0]);
  if (log.length && log[log.length - 1].id === plan.to) verifyPosition(b, log[log.length - 1]);
  const draft: Draft = { from: plan.from, to: plan.to, dep: proc.dep || '', arr: proc.arr || '', legs: [] };
  const sid = (a.departures || []).find((p) => p.name === words[0]);
  if (sid) words.shift();
  const star = (b.arrivals || []).find((p) => p.name === words[words.length - 1]);
  if (star) words.pop();
  if (sid) draft.sid = choiceFor(a, sid, draft.dep, true, words, log, sdk);
  if (star) draft.star = choiceFor(b, star, draft.arr, false, words, log, sdk);
  let prev = draft.sid ? boundary(a, draft.sid, true, sdk) : null;
  const entry = draft.star ? boundary(b, draft.star, false, sdk) : null;
  let cursor = 0;
  const findPoint = (name: string) => {
    const at = log.findIndex((p, i) => i >= cursor && p.id === name);
    if (at < 0) return;
    cursor = at + 1;
    return log[at];
  };
  if (prev && words[0] === prev.ident) {
    verifyPosition(await db.facility(prev), findPoint(words.shift()!));
  }
  let direct = false;
  for (let i = 0; i < words.length; i++) {
    const token = words[i];
    if (token === 'DCT') {
      if (direct) throw Error('DCT GAP');
      direct = true;
      continue;
    }
    let via = '',
      name = token;
    let airwayFix: Icao | null = null;
    if (!direct && prev && (await db.hasAirway(prev, token))) {
      via = token;
      name = words[++i];
      if (!name || name === 'DCT') throw Error(via + ' NEED EXIT');
      const waypoints = await db.airwayPoints(prev, via);
      const options = waypoints.filter((f) => f.icaoStruct.ident === name);
      if (!options.length) throw Error(name + ' NOT ON ' + via);
      if (options.length === 1) airwayFix = options[0].icaoStruct;
    }
    direct = false;
    const hint = findPoint(name);
    const exact = airwayFix || (i === words.length - 1 && entry && entry.ident === name ? entry : null);
    const f = exact
      ? await db.facility(exact)
      : await db.lookup(name, false, located(hint) ? hint : undefined);
    verifyPosition(f, hint);
    if (i === words.length - 1 && entry && entry.ident === name && !db.same(entry, f.icaoStruct))
      throw Error(name + ' TRANS DIFF');
    draft.legs.push({
      id: name,
      via,
      hint: { selected: f.icaoStruct, type: f.icaoStruct.type, lat: f.lat, lon: f.lon },
    });
    prev = f.icaoStruct;
  }
  if (!draft.sid && !draft.star && !draft.legs.length && !direct) throw Error('EMPTY ROUTE');
  return draft;
}
