import { createAlignment } from '../shared/Alignment';
import { rrBus } from '../shared/SimulatorBus';
import { installLegacyFacilities } from '../shared/LegacyFacilities';
import { legacyRoutes } from '../shared/LegacyRoutes';
import { createTraffic, trafficCallout } from './Traffic';
import type { TrafficFrame } from '../shared/TrafficLink';
import { trafficWriter } from '../shared/TrafficLink';
import { rr5Libraries } from './Startup';
import { rrProof } from '../shared/RouteComparison';
import { rrExpandedMatch } from '../shared/Expanded';
import { shareActivePlan } from './ActivePlan';
import { geometry, prefix, report, publish, write, split } from './Path';
import { d6Start } from './Guidance';

async function boot(owner) {
  await rr5Libraries();
  const s = window.rr17sdk,
    w = window.wtlinesdk;
  if (!s || !w) throw Error('SDK LOAD FAILED ' + window.rr17sdkError);
  if (!owner.alive) return;
  // Traffic has no flight plan or CDU power dependency and cannot prevent FMS initialization.
  owner.startTraffic(s);
  if (window.rr17Sim2020) installLegacyFacilities(s);
  const bus = rrBus(s),
    fac = new s.FacilityLoader(s.FacilityRepository.getRepository(bus));
  const calc = new s.FlightPathCalculator(
    fac,
    {
      defaultClimbRate: 1800,
      defaultSpeed: 220,
      bankAngle: 25,
      holdBankAngle: null,
      courseReversalBankAngle: null,
      turnAnticipationBankAngle: null,
      maxBankAngle: 25,
      airplaneSpeedMode: s.FlightPathAirplaneSpeedMode.Default,
      airplaneWindMode: s.FlightPathAirplaneWindMode.None,
      calculateDiscontinuityVectors: false,
    },
    bus
  );
  const planner = s.FlightPlanner.getPlanner(bus, calc, w.WTLineFmsUtils.buildWT21LegName);
  const repo = new w.WTLineLegacyDefaultFlightPlanRepository(planner);
  const fms = new w.WTLineFms(
    bus,
    fac,
    planner,
    new s.SmoothingPathCalculator(bus, planner, 0),
    new w.WTLineFixInfoManager(bus, fac, 0, planner),
    repo
  );
  Object.assign(owner, { bus, fac, planner, fms });
  await fms.initFlightPlans();
  report('WAIT FACILITY');
  await fac.awaitInitialization();
  try {
    d6Start(owner, s, repo);
  } catch (e) {
    owner.guidanceError = String(e.stack || e);
  }
  const manager = window.rr17Sim2020
    ? legacyRoutes(s, bus, true)
    : await s.FlightPlanRouteManager.getManager();
  if (window.rr17Sim2020) owner.closeLegacy = () => manager.destroy();
  class Loader extends w.WTLineFlightPlanRouteLoader {
    constructor(fmsInstance: typeof fms, index: number) {
      super(fmsInstance, index);
    }
    setCruiseAltitude() {}
    async loadFromRoute(op, route) {
      if (
        !route ||
        !route.departureAirport ||
        !route.departureAirport.ident ||
        !route.destinationAirport ||
        !route.destinationAirport.ident ||
        !owner.alive
      )
        return false;
      if (
        owner.pending ||
        owner.editing ||
        owner.loading ||
        (owner.published && SimVar.GetSimVarValue(prefix + 'GUIDE', 'number') === 1)
      )
        return false;
      owner.loading = true;
      report('LOAD', route.departure + ' ' + route.arrival);
      try {
        const loaded = await w.WTLineFlightPlanRouteLoader.prototype.loadFromRoute.call(
          this,
          op,
          route,
          false
        );
        if (!loaded) throw Error('WT LOAD REFUSED');
        const mod = fms.getPrimaryModFlightPlan();
        // WTLine can store an airport as metadata without a flyable terminal leg.
        if (
          !route.arrival &&
          !(route.approach && route.approach.type) &&
          mod.procedureDetails.approachIndex < 0 &&
          mod.procedureDetails.arrivalIndex < 0
        ) {
          const dest = route.destinationAirport,
            tail = mod.tryGetLeg(mod.length - 1);
          if (
            tail &&
            !s.ICAO.valueEquals(tail.leg.fixIcaoStruct, dest) &&
            !route.destinationRunway.number
          ) {
            const end = mod.segmentCount;
            mod.addSegment(end, s.FlightPlanSegmentType.Destination);
            mod.addLeg(end, s.FlightPlan.createLeg({ type: s.LegType.TF, fixIcaoStruct: dest }));
          }
        }
        await mod.calculate(0);
        const check = await w.WTLineFlightPlanRouteUtils.createRouteFromFlightPlan(fac, mod);
        owner.readback = check;
        const expectedLegs = Array.from(mod.legs(), (l: any) => [l.leg.type, l.leg.fixIcao]);
        const [a, b] = await Promise.all(
          [route.departureAirport, route.destinationAirport].map((q) =>
            fac.getFacility(s.FacilityType.Airport, q)
          )
        );
        if (!(await rrExpandedMatch(s, fac, fms, route, check, mod, a, b))) throw Error('MOD ROUTE DIFF');
        const rows = geometry(s, mod, a, b);
        if (!owner.alive || op !== this.loadOpId) return false;
        fms.execModFlightPlan();
        const committed = planner.getFlightPlan(0);
        const actualLegs = Array.from(committed.legs(), (l: any) => [l.leg.type, l.leg.fixIcao]);
        if (JSON.stringify(expectedLegs) !== JSON.stringify(actualLegs)) throw Error('EXEC LEGS DIFF');
        owner.proof = rrProof(route);
        await write('MODN', 0);
        owner.airports = [a, b];
        owner.rrExecuted = check;
        await publish(rows, owner);
        owner.proofSerial = owner.lastSerial;
        owner.path = rows;
        report('ACTIVE', rows.length);
        return true;
      } catch (e) {
        report('REJECTED', e.stack || String(e));
        if (repo.planInMod.get()) fms.cancelMod();
        return false;
      } finally {
        owner.loading = false;
      }
    }
  }
  if (!owner.alive) return;
  const loader = new Loader(fms, 0),
    sync = new w.WTLineFlightPlanRouteSyncManager(fms);
  Object.assign(owner, { loader, sync, manager });
  sync.init(manager, loader);
  sync.startAutoReply();
  sync.startAutoSync();
  report('READY');
}
class RR17D5 extends BaseInstrument {
  alive: boolean;
  published: boolean;
  next: number;
  ready: Promise<void>;
  d6: any;
  loading: boolean;
  guidanceError: string;
  pollAt: number;
  lastError: string;
  sync: any;
  closeLegacy?: () => void;
  traffic?: ReturnType<typeof createTraffic>;
  align?: ReturnType<typeof createAlignment>;
  trafficError = '';
  trafficDue = 0;
  sendingTraffic = false;
  callout = trafficCallout();
  lastCallout?: number;
  updateCallout(frame: TrafficFrame, now: number) {
    // Only this gauge owns the audio edge. Audio failures must not block the MFD feed.
    try {
      const enabled = frame.status === 'LIVE' && !!SimVar.GetSimVarValue('L:C17_AURAL_ACTIVE', 'Bool');
      const value = this.callout(frame, now, enabled);
      if (value === this.lastCallout) return;
      this.lastCallout = value;
      Promise.resolve(SimVar.SetSimVarValue('L:RR17_AUDIO_TRAFFIC', 'number', value)).catch(() => {
        this.lastCallout = undefined;
      });
    } catch {
      this.lastCallout = undefined;
    }
  }
  writeTraffic = trafficWriter((k, u, v) => SimVar.SetSimVarValue(k, u, v));
  startTraffic(sdk) {
    if (this.traffic || typeof RegisterViewListener !== 'function') return;
    try {
      this.traffic = createTraffic(sdk, (key, unit) => SimVar.GetSimVarValue(key, unit));
    } catch (e) {
      this.trafficError = String(e);
    }
  }
  updateTraffic(now: number) {
    if (!this.alive || this.sendingTraffic || now < this.trafficDue) return;
    if (!this.traffic) {
      this.trafficDue = now + 3000;
      if (window.rr17sdk) this.startTraffic(window.rr17sdk);
      if (!this.traffic) return;
    }
    this.trafficDue = now + 250;
    try {
      const frame = this.traffic.update();
      this.updateCallout(frame, now);
      this.sendingTraffic = true;
      this.writeTraffic(frame, now).then(
        () => {
          this.trafficError = '';
          this.sendingTraffic = false;
        },
        (e) => {
          this.trafficError = String(e);
          this.sendingTraffic = false;
        }
      );
    } catch (e) {
      this.trafficError = String(e);
    }
  }
  get templateID() {
    return 'RR17_D5_CORE';
  }
  connectedCallback() {
    super.connectedCallback();
    if (this.alive) return;
    this.alive = true;
    this.align = createAlignment();
    this.published = false;
    this.next = 0;
    window.RR17D5 = this;
    this.ready = boot(this).catch((e) => report('BOOT FAILED', e.stack || String(e)));
  }
  Update() {
    super.Update();
    const now = Date.now();
    this.updateTraffic(now);
    // Ground alignment remains available during SDK boot and without a route.
    if (this.alive && this.align) this.align(now).catch(() => {});
    if (this.alive && this.d6 && this.published && !this.loading) {
      try {
        this.d6.step(now);
      } catch (e) {
        this.guidanceError = String(e.stack || e);
      }
      if (!this.pollAt || now >= this.pollAt) {
        this.pollAt = now + 200;
        this.d6.poll().catch((e) => (this.lastError = String(e)));
      }
    }
    if (this.alive && this.published && now >= this.next) {
      this.next = now + 1000;
      split('BEAT', now).catch((e) => report('BEAT FAILED', e));
    }
  }
  disconnectedCallback() {
    this.alive = false;
    this.updateCallout({ status: 'GROUND', primary: '', secondary: '', targets: [] }, Date.now());
    if (this.traffic) this.traffic.destroy();
    this.traffic = undefined;
    if (this.d6) this.d6.close();
    if (this.sync) this.sync.destroy();
    if (this.closeLegacy) this.closeLegacy();
    if (typeof super.disconnectedCallback === 'function') super.disconnectedCallback();
  }
}
registerInstrument('rr17-d5-core-element', RR17D5);

shareActivePlan();
