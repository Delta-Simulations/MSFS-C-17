// 2020 has no native EFB route manager. Only the transport changes:
// WTLine still calculates, checks, commits and reads back the actual plan.
const channel = 'rr17_2020_plan_';
export function legacyRoutes(sdk, bus, core: boolean, host?: any) {
  const received = new sdk.SubEvent(),
    requested = new sdk.SubEvent();
  const current = sdk.Subject.create(null);
  const sub = bus.getSubscriber();
  const emit = (topic: string, data) => bus.pub(channel + topic, data, true, false);
  const watch = (topic: string, fn) => sub.on(channel + topic).handle(fn);
  const subscriptions: { destroy(): void }[] = [];
  const deliveries = new Map<number, (ok: boolean) => void>();
  let id = Math.floor(Math.random() * 0x3fffffff);
  const next = () => (id = (id + 1) % 0x7fffffff);
  const requests = new Set<number>();
  const api = {
    avionicsRouteRequested: requested,
    avionicsRouteRequestResponse: received,
    syncedAvionicsRoute: current,
    pendingAvionicsRouteRequests: sdk.Subject.create([]),
    getEfbRoute: () => readWorldMap(sdk, host),
    async sendRouteToAvionics(route) {
      if (core) throw Error('CDU ONLY');
      const serial = next();
      await new Promise<void>((resolve, reject) => {
        const timer = setTimeout(() => {
          deliveries.delete(serial);
          reject(Error('FMS LINK OFFLINE'));
        }, 2450);
        deliveries.set(serial, (ok) => {
          clearTimeout(timer);
          deliveries.delete(serial);
          if (ok) resolve();
          else reject(Error('FMS LINK OFFLINE'));
        });
        emit('submit', { serial, route });
      });
    },
    async requestAvionicsRoute() {
      const requestId = next();
      if (requests.size >= 16) requests.delete(requests.values().next().value);
      requests.add(requestId);
      emit('request', requestId);
      return requestId;
    },
    async replyToAvionicsRouteRequest(requestId, route) {
      if (core) emit('reply', { requestId, route });
    },
    destroy() {
      subscriptions.forEach((s) => s.destroy());
      deliveries.forEach((f) => f(false));
      requests.clear();
    },
  };
  if (core) {
    subscriptions.push(
      watch('submit', (packet) => {
        if (!packet || !Number.isInteger(packet.serial) || !Array.isArray(packet.route?.enroute)) return;
        current.set(packet.route);
        // Receipt only. The CDU still waits for a new serial and matching plan proof.
        emit('receipt', packet.serial);
      }),
      watch('request', (n) => {
        if (Number.isInteger(n)) requested.notify(api, n);
      })
    );
  } else {
    subscriptions.push(
      watch('receipt', (n) => {
        const confirm = deliveries.get(n);
        if (confirm) confirm(true);
      }),
      watch('reply', (r) => {
        if (r && requests.delete(r.requestId)) received.notify(api, r);
      })
    );
  }
  return api;
}

// The native 2020 World Map can expose ordinary GPS waypoints. Refuse to
// flatten a procedure into fixes. The aircraft tablet handles SimBrief.
let listening: Promise<void> | undefined;
async function readWorldMap(sdk, host) {
  if (!host?.Coherent?.call || !host.RegisterViewListener) throw Error('SIM PLAN OFFLINE');
  if (!listening)
    listening = new Promise<void>((ok) => host.RegisterViewListener('JS_LISTENER_FLIGHTPLAN', () => ok()));
  await listening;
  const plan = await host.Coherent.call('GET_FLIGHTPLAN');
  if (!Array.isArray(plan?.waypoints) || plan.waypoints.length < 2) throw Error('NO SIM PLAN');
  if (
    plan.isDirectTo ||
    plan.isApproachActive ||
    ['departureProcIndex', 'arrivalProcIndex', 'approachIndex'].some((k) => plan[k] >= 0)
  )
    throw Error('USE SB RECALL');
  const ids = plan.waypoints.map((point) => {
    const code = point?.icao;
    if (typeof code !== 'string' || !code.trim()) throw Error('CHECK SIM FIX');
    const id = sdk.ICAO.stringV1ToValue(code);
    if (!id.ident || !['A', 'V', 'W', 'N'].includes(id.type)) throw Error('CHECK SIM FIX');
    return id;
  });
  const route = sdk.FlightPlanRouteUtils.emptyRoute();
  route.departureAirport = ids.shift();
  route.destinationAirport = ids.pop();
  if (route.departureAirport.type !== 'A' || route.destinationAirport.type !== 'A')
    throw Error('CHECK AIRPORTS');
  route.enroute = ids.map((fixIcao) => ({ ...sdk.FlightPlanRouteUtils.emptyEnrouteLeg(), fixIcao }));
  return route;
}
