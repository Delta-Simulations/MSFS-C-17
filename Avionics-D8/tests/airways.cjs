// Synthetic navdata, production CDU key flow and the bundled Microsoft WTLine FMS.
// These checks cover route entry and loading, not flight in a running simulator.
const assert = require('node:assert/strict');
const load = require('./load-ts.cjs');

module.exports = async function routeMatrix({ s, h, Gauge, data, env, facility, fix, a, b }) {
  const { rrRouteTools } = load('shared/SimBrief');
  const { rrExpandedMatch } = load('shared/Expanded');
  facility(fix('PTONE'), 26.765, -80.58);
  facility(fix('PTTWO'), 26.942, -80.65);
  facility(fix('POINT'), 27.01, -80.68);
  const airways = {
    J12: ['PADUS', 'PTONE', 'QUIZR', 'SURFR'],
    V22: ['POINT', 'PTTWO', 'QUIZR'], // Traverse in reverse after the J12 junction.
  };
  for (const f of Object.values(data)) f.routes = [];
  for (const [name, ids] of Object.entries(airways)) {
    ids.forEach((id, i) => {
      data[id].routes.push({
        name,
        type: 1,
        prevIcaoStruct: data[ids[i - 1]]?.icaoStruct || s.ICAO.emptyValue(),
        nextIcaoStruct: data[ids[i + 1]]?.icaoStruct || s.ICAO.emptyValue(),
      });
    });
  }
  const loader = s.FacilityLoader.prototype;
  loader.searchByIdentWithIcaoStructs = async (_type, id) => (data[id] ? [data[id].icaoStruct] : []);
  loader.getAirway = async (name, type, point) => {
    const id = typeof point === 'string' ? s.ICAO.getIdent(point) : point.ident;
    if (!airways[name]?.includes(id)) throw Error('Not on ' + name + ' at ' + id);
    return { name, type, waypoints: airways[name].map((id) => data[id]) };
  };
  const dep = ['CSALT', 'DEALZ', 'LIIVV', 'PADUS'];
  const arr = ['SURFR', 'HIJON', 'PARRX', 'HAANZ', 'WONMR'];
  const long = [...dep, 'QUIZR', ...arr];
  const cases = [
    {
      label: 'SID + airway + STAR',
      raw: 'FOLZZ3 PADUS J12 SURFR ALYNA4',
      sid: true,
      star: true,
      typed: ['J12/SURFR'],
      expected: [...dep, 'PTONE', 'QUIZR', ...arr],
      via: { PTONE: 'J12', QUIZR: 'J12', SURFR: 'J12' },
    },
    {
      label: 'SID + two airways + DCT + STAR',
      raw: 'FOLZZ3 J12 QUIZR V22 POINT DCT SURFR ALYNA4',
      sid: true,
      star: true,
      typed: ['J12/QUIZR', 'V22/POINT', 'SURFR'],
      expected: [...dep, 'PTONE', 'QUIZR', 'PTTWO', 'POINT', ...arr],
      via: { PTONE: 'J12', QUIZR: 'J12', PTTWO: 'V22', POINT: 'V22' },
    },
    { label: 'SID only', raw: 'FOLZZ3', sid: true, typed: [], expected: dep },
    { label: 'STAR only', raw: 'ALYNA4', star: true, typed: [], expected: arr },
    {
      label: 'airway only',
      raw: 'PADUS J12 SURFR',
      typed: ['PADUS', 'J12/SURFR'],
      expected: airways.J12,
      via: { PTONE: 'J12', QUIZR: 'J12', SURFR: 'J12' },
    },
    { label: '10 fixes', raw: long.join(' DCT '), typed: long, expected: long },
  ];
  function importOfp(c) {
    const endpoint = (apt, rwy) => ({
      icao_code: apt.icaoStruct.ident,
      plan_rwy: rwy,
      pos_lat: apt.lat,
      pos_long: apt.lon,
    });
    const ofp = {
      origin: endpoint(a, c.sid ? '09' : ''),
      destination: endpoint(b, c.star ? '18' : ''),
      general: { route: c.raw },
      navlog: {
        fix: [...c.expected, 'KMCO'].map((ident) => {
          const departure = c.sid && dep.includes(ident);
          const arrival = c.star && arr.includes(ident) && ident !== 'SURFR';
          const via = c.via?.[ident] || (departure ? 'FOLZZ3' : arrival ? 'ALYNA4' : 'DCT');
          return {
            ident,
            type: ident === 'KMCO' ? 'apt' : 'wpt',
            via_airway: via,
            is_sid_star: departure || arrival ? '1' : '0',
            pos_lat: data[ident].lat,
            pos_long: data[ident].lon,
          };
        }),
      },
    };
    let packet = '';
    const storage = {
      GetStoredData: () => packet,
      SetStoredData: (_name, value) => {
        packet = value;
      },
    };
    const tablet = rrRouteTools(storage);
    tablet.publish(tablet.decode(ofp));
    env.GetStoredData = storage.GetStoredData;
  }
  const press = async (ui, ...keys) => {
    for (const key of keys) await ui.press(key);
  };
  async function importKeys(ui, c) {
    importOfp(c);
    await press(ui, 'IDX', 'NEXTPAGE', 'L4');
    assert.equal(ui.page, 'TABLET', ui.msg);
    const pages = ui.pages();
    for (let i = 0; i < pages; i++) {
      assert(!ui.model().rows.flat().includes('GAP'), c.raw);
      await ui.press('R6');
    }
    if (ui.page === 'LOADTAB') {
      await press(ui, 'L1', 'R6');
    }
  }
  async function typeKeys(ui, c) {
    ui.goto('FPL');
    ui.scratch = 'KMIA';
    await ui.press('L1');
    ui.scratch = 'KMCO';
    await ui.press('R1');
    if (c.sid || c.star) {
      await ui.press('L4');
      if (c.sid) await press(ui, 'L1', 'L1', 'L1', 'L1');
      if (c.star) await press(ui, 'R1', 'L1', 'L1', 'L1');
      await ui.press('L6');
    }
    await ui.press('L3');
    for (let j = 0; j < c.typed.length; j++) {
      if (j && j % 5 === 0) await ui.press('NEXTPAGE');
      ui.scratch = c.typed[j];
      await ui.press('L' + ((j % 5) + 1));
      assert.equal(ui.plan.legs.length, j + 1, c.label + ' ' + ui.msg);
    }
    await press(ui, 'L6', 'R6');
  }
  const steps = (plan) =>
    Array.from(plan.legs())
      .map((l) => l.leg.fixIcaoStruct)
      .filter((q) => q?.type === 'W')
      .map((q) => q.ident);
  let passed = 0;
  for (const c of cases) {
    for (const kind of ['typed', 'imported']) {
      const ui = new Gauge();
      ui.connectedCallback();
      await (kind === 'typed' ? typeKeys : importKeys)(ui, c);
      const label = kind + ' ' + c.label;
      assert(['REVIEW', 'PROC'].includes(ui.page), label + ' ' + ui.page + ' ' + ui.msg);
      const request = ui.readyRoute;
      assert(request, label);
      assert.equal(request.departure || '', c.sid ? 'FOLZZ3' : '', label);
      assert.equal(request.arrival || '', c.star ? 'ALYNA4' : '', label);
      assert.equal(request.departureTransition || '', c.sid ? 'PADUS' : '', label);
      assert.equal(request.arrivalTransition || '', c.star ? 'SURFR' : '', label);
      const compressed = Array.from(request.enroute, (e) => (e.via ? e.via + '/' : '') + e.fixIcao.ident);
      assert.deepEqual(compressed, c.typed, label + ' collapsed draft');
      if (ui.page === 'REVIEW') {
        const count = ui.pages();
        for (let page = 1; page < count; page++) await ui.press('R6');
      }
      const serial = h.lastSerial;
      await ui.press('EXEC');
      assert.equal(ui.msg, 'AVIONICS MATCH', label + ' ' + ui.msg + ' ' + (h.lastError || ''));
      assert(h.lastSerial > serial, label + ' stale revision');
      const active = h.planner.getFlightPlan(0);
      assert.deepEqual(steps(active), c.expected, label + ' calculated WTLine leg order');
      if (c === cases[0] && kind === 'typed') {
        const match = () => rrExpandedMatch(s, h.fac, h.fms, request, h.readback, active, a, b);
        assert(await match(), 'valid merged boundary');
        const interior = Array.from(active.legs()).find((l) => l.leg.fixIcaoStruct?.ident === 'PTONE');
        const save = interior.leg;
        try {
          interior.leg = s.FlightPlan.createLeg({
            ...save,
            fixIcaoStruct: fix('POINT'),
            fixIcao: data.POINT.icao,
          });
          assert.equal(await match(), false, 'wrong airway interior accepted');
        } finally {
          interior.leg = save;
        }
      }
      passed++;
      console.log('OFFLINE ONLY', label, ui.msg, steps(active).join(' '));
    }
  }
  assert.equal(passed, 12);
};
