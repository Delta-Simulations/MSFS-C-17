// MSFS simulator only. The pilot selects a lower altitude and explicitly arms AUTO VS.
// Re-evaluate distance along the calculated leg, including curved legs, on every update.
export interface DescentInput {
  altitude: number;
  agl: number;
  selected: number;
  speed: number;
  distance: number;
  xtk: number;
  target: number;
  runway: boolean;
  ap: boolean;
  nav: boolean;
}
type Guidance = { status: 'PILOT' | 'CHECK GUIDANCE' | 'HANDOFF' | 'TRACK'; rate: number };
export function approachDescent(x: DescentInput): Guidance {
  if (!x.ap || !x.nav) return { status: 'PILOT', rate: 0 };
  if (
    ![x.altitude, x.selected, x.agl, x.xtk, x.distance, x.target, x.speed].every(Number.isFinite) ||
    x.speed < 60 ||
    x.distance < 0 ||
    Math.abs(x.xtk) > 0.8
  )
    return { status: 'CHECK GUIDANCE', rate: 0 };
  if (x.agl <= 1000 || x.altitude <= x.selected + 50) return { status: 'HANDOFF', rate: 0 };
  // Guide toward the runway elevation on final. The selected altitude is a stop, not a runway waypoint.
  const delta = x.altitude - (x.runway ? x.target : Math.max(x.selected, x.target));
  const rate = -100 * Math.round((Math.max(0, delta) * x.speed) / (6000 * Math.max(0.25, x.distance)));
  return { status: 'TRACK', rate: Math.max(-1800, rate) || 0 };
}

// Published altitude windows apply at the fix. Leave a small margin at a lower bound.
// Never infer a path past a manual vector, hold, discontinuity or missed approach.
export function rnavConstraint(p, i: number, airports, s) {
  const details = p.procedureDetails,
    dest = airports && airports[1];
  const app = dest && details && dest.approaches[details.approachIndex];
  if (
    !app ||
    app.approachType !== 10 ||
    p.getSegment(p.getSegmentIndex(i)).segmentType !== s.FlightPlanSegmentType.Approach
  )
    return;
  const v = s.AltitudeRestrictionType;
  let extra = 0;
  for (let j = i; j < p.length; j++) {
    const l = p.getLeg(j),
      a = l.leg;
    if (
      (l.flags & s.LegDefinitionFlags.MissedApproach) !== 0 ||
      [
        s.LegType.Discontinuity,
        s.LegType.ThruDiscontinuity,
        s.LegType.HM,
        s.LegType.HA,
        s.LegType.HF,
        s.LegType.VM,
        s.LegType.FM,
      ].includes(a.type)
    )
      return;
    if (j > i) {
      if (!l.calculated || !Number.isFinite(l.calculated.distanceWithTransitions)) return;
      extra += l.calculated.distanceWithTransitions / 1852;
    }
    const runway = a.fixIcaoStruct && a.fixIcaoStruct.type === 'R';
    const z = l.verticalData && l.verticalData.altDesc ? l.verticalData : a;
    if (!runway && z.altDesc === v.Unused) continue;
    if (!runway && z.altDesc !== v.At && z.altDesc !== v.AtOrAbove) return;
    let target = Math.round(z.altitude1 / 0.3048);
    if (!Number.isFinite(target) || (!runway && target <= 0)) return;
    if (!runway && z.altDesc === v.AtOrAbove) target += 120;
    return { target, runway, leg: j, extra, buffered: !runway && z.altDesc === v.AtOrAbove };
  }
}
