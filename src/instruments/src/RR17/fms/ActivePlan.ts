// Read the executed WTLine plan, never the temporary plan or map samples.
export function shareActivePlan() {
  if (window.rrActiveTimer != null) clearInterval(window.rrActiveTimer);
  const put = (k, n) => SimVar.SetSimVarValue('L:RR17_D1_5_CDU_' + k, 'number', n);
  async function send(h) {
    if (
      !h ||
      !h.alive ||
      !h.published ||
      !h.lastSerial ||
      h.editing ||
      h.loading ||
      h.rrWriting ||
      h.rrSent4 === h.lastSerial
    )
      return;
    const serial = h.lastSerial;
    const p = h.pending ? h.fms.getPrimaryModFlightPlan() : h.planner.getFlightPlan(0),
      r = h.rrExecuted || h.readback;
    if (!r || !p) return;
    const rw = (a) => (a && a.number ? a.number + (a.designator || '') : '');
    const legList: [string, string, number, number][] = [];
    for (const l of p.legs()) {
      const kind = window.rr17sdk.LegType[l.leg.type] || '';
      const name = /discontinuity/i.test(kind) ? 'DISCONT' : l.name || l.leg.fixIcaoStruct.ident || kind;
      legList.push([
        String(name).slice(0, 12),
        kind.length <= 4 ? kind : '',
        l.verticalData.altDesc ? Math.round(l.verticalData.altitude1 / 0.3048) : 0,
        l.verticalData.speedDesc ? l.verticalData.speed : 0,
      ]);
    }
    const data: {
      from: string;
      to: string;
      dep: string;
      arr: string;
      sid: string;
      star: string;
      exit: string;
      entry: string;
      app?: string;
      legs: typeof legList;
      proof?: string;
      revision?: number;
      mod?: unknown;
    } = {
      from: r.departureAirport.ident,
      to: r.destinationAirport.ident,
      dep: rw(r.departureRunway),
      arr: rw(r.destinationRunway),
      sid: r.departure || '',
      star: r.arrival || '',
      exit: r.departureTransition || '',
      entry: r.arrivalTransition || '',
      legs: legList,
    };
    data.proof = !h.pending && h.proofSerial === serial ? h.proof : '';
    data.revision = h.revision || 0;
    data.mod = h.pending || null;
    if (h.airports) {
      const d = p.procedureDetails,
        A = h.airports[0],
        B = h.airports[1];
      const dep = A.departures[d.departureIndex],
        arr = B.arrivals[d.arrivalIndex],
        app = B.approaches[d.approachIndex];
      data.dep = p.originRunway ? p.originRunway.designation : data.dep;
      data.arr = p.destinationRunway ? p.destinationRunway.designation : data.arr;
      data.sid = dep ? dep.name : '';
      data.star = arr ? arr.name : '';
      data.app = app ? app.name : '';
      const t = dep && dep.enRouteTransitions[d.departureTransitionIndex],
        u = arr && arr.enRouteTransitions[d.arrivalTransitionIndex];
      data.exit = t ? t.name : '';
      data.entry = u ? u.name : '';
    }
    const s = JSON.stringify(data).replace(/[^ -~]/g, '?');
    if (s.length > 16384) throw Error('CDU plan exceeds capacity');
    h.rrWriting = true;
    try {
      await put('VALID', 0);
      for (let i = 0; i < s.length; i += 240) {
        const batch: Promise<void>[] = [];
        for (let j = i; j < Math.min(i + 240, s.length); j += 4) {
          let v = 0;
          for (let t = 0; t < 4; t++) v = v * 128 + (s.charCodeAt(j + t) || 0);
          batch.push(put('D' + j / 4, v));
        }
        await Promise.all(batch);
        if (h.lastSerial !== serial || !h.alive) return;
      }
      await Promise.all([
        put('REV', data.revision),
        put('SIZE', s.length),
        put('HI', Math.floor(serial / 1000000)),
        put('LO', serial % 1000000),
      ]);
      await put('VALID', 2);
      h.rrSent4 = serial;
      h.rrPublishError = '';
    } finally {
      h.rrWriting = false;
    }
  }
  function tick() {
    const h = window.RR17D5;
    send(h).catch((e) => {
      if (h) h.rrPublishError = String(e);
    });
  }
  window.rrActiveTimer = setInterval(tick, 500);
  tick();
}
