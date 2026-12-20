export const prefix = 'L:RR17_D1_5_';
export const write = (k: string, v: number) => SimVar.SetSimVarValue(prefix + k, 'number', v);
export const split = (k: string, v: number) =>
  Promise.all([write(k + 'HI', Math.floor(v / 1000000)), write(k, v % 1000000)]);
export function report(state, detail?) {
  window.RR17D5.status = state;
  console.log('[RR17 D5]', state, detail || '');
}
export function geometry(s, plan, origin, dest) {
  const rows: { name: string; lat: number; lon: number; type: number }[] = [],
    point = new s.GeoPoint(0, 0),
    circle = new s.GeoCircle(new Float64Array([0, 0, 1]), Math.PI / 2);
  let gap = false;
  function add(lat, lon, id, type) {
    if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180)
      throw Error('INVALID PATH POINT');
    const prev = rows[rows.length - 1],
      name = String(id || '')
        .toUpperCase()
        .replace(/[^A-Z0-9]/g, '')
        .slice(0, 6);
    if (!gap && prev && Math.abs(lat - prev.lat) + Math.abs(lon - prev.lon) < 0.00001) {
      if (name) {
        prev.name = name;
        prev.type = (prev.type >= 10 ? 10 : 0) + type;
      }
      return;
    }
    rows.push({ name: name || 'X', lat, lon, type: (name ? type : 9) + (gap ? 10 : 0) });
    gap = false;
  }
  add(origin.lat, origin.lon, origin.icaoStruct.ident, 1);
  for (const def of plan.legs()) {
    const leg = def.leg,
      c = def.calculated;
    if (leg.type === s.LegType.Discontinuity || leg.type === s.LegType.ThruDiscontinuity) {
      gap = true;
      continue;
    }
    if (!c) {
      throw Error('UNCALCULATED ' + def.name);
    }
    const vectors = (c.ingress || []).concat(
      c.ingressToEgress && c.ingressToEgress.length
        ? c.ingressToEgress
        : !c.ingress.length && !c.egress.length
          ? c.flightPath
          : [],
      c.egress || []
    );
    for (const v of vectors) {
      add(v.startLat, v.startLon, '', 9);
      if (Math.abs(v.radius - Math.PI / 2) > 0.00001) {
        s.FlightPathUtils.setGeoCircleFromVector(v, circle);
        const count = Math.min(24, Math.ceil(v.distance / 650));
        const a = new s.GeoPoint(v.startLat, v.startLon);
        for (let j = 1; j < count; j++) {
          circle.offsetDistanceAlong(
            a,
            s.UnitType.METER.convertTo((v.distance * j) / count, s.UnitType.GA_RADIAN),
            point,
            Math.PI
          );
          add(point.lat, point.lon, '', 9);
        }
      }
      add(v.endLat, v.endLon, '', 9);
    }
    const ident = leg.fixIcaoStruct && leg.fixIcaoStruct.ident;
    if (Number.isFinite(c.endLat) && Number.isFinite(c.endLon)) {
      const last = rows[rows.length - 1];
      if (ident && vectors.length && last.type % 10 === 9) {
        last.name = ident;
        last.type = (last.type >= 10 ? 10 : 0) + (leg.fixIcaoStruct.type === 'V' ? 3 : 2);
      } else if (!vectors.length) add(c.endLat, c.endLon, ident, 2);
    } else if (!vectors.length) gap = true;
  }
  // A terminal marker must never connect a missed approach or vectors back to the field.
  const end = rows[rows.length - 1];
  if (end && Math.abs(end.lat - dest.lat) + Math.abs(end.lon - dest.lon) > 0.00001) gap = true;
  add(dest.lat, dest.lon, dest.icaoStruct.ident, 1);
  if (rows.length < 2) throw Error('NO CALCULATED PATH');
  if (rows.length > 512) throw Error('PATH TOO LONG');
  return rows;
}
export async function publish(rows, owner) {
  const pack = (x: string) => Array.from(x).reduce((v, c) => 37 * v + parseInt(c, 36) + 1, 0);
  const now = Math.max(Date.now(), (owner.lastSerial || 0) + 1);
  owner.lastSerial = now;
  await split('COMMIT', 0);
  await write('N', 0);
  await write('STATE', 0);
  await write('NEXT', 0);
  await write('TRACK', 0);
  await split('SERIAL', now);
  for (let i = 0; i < rows.length; i += 16) {
    const batch: Promise<void>[] = [];
    rows
      .slice(i, i + 16)
      .forEach((p, j) =>
        [pack(p.name), p.lat, p.lon, p.type].forEach((v, k) =>
          batch.push(write('P' + (i + j) + '_' + k, v))
        )
      );
    await Promise.all(batch);
  }
  if (!owner.alive) throw Error('GAUGE CLOSED');
  await Promise.all([write('N', rows.length), write('STATE', 2)]);
  await split('COMMIT', now);
  await split('BEAT', Date.now());
  owner.published = true;
}
