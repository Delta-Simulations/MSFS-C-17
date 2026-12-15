import type { FlightPlanRoute, Icao } from './Types';
import { rrRouteHeadersMatch } from './RouteComparison';

interface Leg {
  type: number;
  fixIcaoStruct: Icao;
}

// Join only the shared endpoint of adjacent segments. Internal repetitions (holds,
// revisiting a fix, and ident collisions in different regions) are significant.
function append(s, out: Icao[], points: Icao[]) {
  const join = out.length && points.length && s.ICAO.valueEquals(out[out.length - 1], points[0]);
  for (let i = join ? 1 : 0; i < points.length; i++) out.push(points[i]);
}

async function airway(s, fac, entry: Icao | undefined, exit: Icao, via: string): Promise<Icao[]> {
  if (!entry || !entry.ident) throw Error(via + ' NO ENTRY');
  const ix = await fac.getFacility(s.FacilityType.Intersection, entry);
  const routes = (ix.routes || []).filter((r) => r.name === via);
  if (routes.length !== 1) throw Error(via + ' AIRWAY GAP');
  const aw = await fac.getAirway(via, routes[0].type, entry);
  if (!aw || aw.name !== via || !Array.isArray(aw.waypoints)) throw Error(via + ' AIRWAY GAP');
  const fixes: Icao[] = aw.waypoints.map((w) => w.icaoStruct);
  const index = (q: Icao) => {
    const hits = fixes.filter((i) => s.ICAO.valueEquals(q, i));
    return hits.length === 1 ? fixes.indexOf(hits[0]) : -1;
  };
  const a = index(entry),
    b = index(exit);
  if (a < 0 || b < 0 || a === b) throw Error(via + ' AIRWAY GAP');
  return a < b ? fixes.slice(a, b + 1) : fixes.slice(b, a + 1).reverse();
}

// Rebuild the requested procedures from navdata with the bundled WTLine builders.
// These account for runway legs, initial fixes, and interception leg remapping.
async function procedure(s, fms, airport, route: FlightPlanRoute, departure: boolean): Promise<Leg[]> {
  const name = departure ? route.departure : route.arrival;
  if (!name) return [];
  const transition = (departure ? route.departureTransition : route.arrivalTransition) || '';
  const runway =
    (departure ? route.departureRunway : route.destinationRunway) || s.RunwayUtils.emptyIdentifier();
  const index = s.AirportUtils.findDepartureArrivalIndexesFromName(
    departure ? airport.departures : airport.arrivals,
    name,
    transition,
    runway
  );
  const { procedureIndex: p, enrouteTransitionIndex: t, runwayTransitionIndex: r } = index;
  if (p < 0 || (transition && t < 0)) throw Error(name + ' TRANS DIFF');
  const legs = departure
    ? await fms.buildDepartureLegs(
        airport,
        p,
        t,
        r,
        runway.number
          ? s.RunwayUtils.matchOneWayRunwayFromDesignation(airport, runway.number + runway.designator)
          : undefined,
        true
      )
    : await fms.buildArrivalLegs(airport, p, t, r, true);
  return legs.procedureLegs;
}

// Serialized routes can lose an airway exit when its shared fix moves into the
// STAR. Check the calculated MOD plan itself before EXEC, independently of how
// the serializer chooses to compress its enroute segments.
export async function rrExpandedMatch(
  s,
  fac,
  fms,
  route: FlightPlanRoute,
  check: FlightPlanRoute,
  plan,
  origin,
  destination
): Promise<boolean> {
  if (!rrRouteHeadersMatch(route, check)) return false;
  const seg = s.FlightPlanSegmentType;
  const points = (legs: Leg[]) => legs.map((l) => l.fixIcaoStruct).filter((q) => q && !!q.ident);
  const [sid, star] = await Promise.all([
    procedure(s, fms, origin, route, true),
    procedure(s, fms, destination, route, false),
  ]);
  const expected = points(sid);
  let entry: Icao | undefined = sid.length ? sid[sid.length - 1].fixIcaoStruct : undefined;
  for (const e of route.enroute) {
    if (!e || !e.fixIcao || !e.fixIcao.ident) return false;
    if (e.via) append(s, expected, await airway(s, fac, entry, e.fixIcao, e.via));
    else if (!entry || !s.ICAO.valueEquals(entry, e.fixIcao) || e !== route.enroute[0])
      expected.push(e.fixIcao);
    entry = e.fixIcao;
  }
  const actual: Icao[] = [];
  for (const section of plan.segments()) {
    const kind = section.segmentType;
    if (
      kind !== seg.Enroute &&
      !(route.departure && kind === seg.Departure) &&
      !(route.arrival && kind === seg.Arrival)
    )
      continue;
    const legs: Leg[] = section.legs.map((l) => l.leg);
    if (kind === seg.Enroute && legs.some((l) => !l.fixIcaoStruct || !l.fixIcaoStruct.ident)) return false;
    append(s, actual, points(legs));
  }
  let arrival = points(star);
  if (route.approach && route.approach.type) {
    // WTLine joins a STAR directly to a matching approach fix, removing the
    // rest of the STAR. Count that shared fix from the approach in this case.
    const app = plan.segmentsOfType(seg.Approach).next().value;
    const first = app && points(app.legs.map((l) => l.leg))[0];
    if (!first) return false;
    const join = arrival.findIndex((q) => s.ICAO.valueEquals(first, q));
    if (join >= 0) arrival = arrival.slice(0, join);
    arrival.push(first);
    append(s, actual, [first]);
  }
  append(s, expected, arrival);
  return expected.length === actual.length && expected.every((q, i) => s.ICAO.valueEquals(q, actual[i]));
}
