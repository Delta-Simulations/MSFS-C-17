(function () {
    'use strict';

    const alignPrefix = 'L:RR17_ALIGN_';
    const stamp = (now) => Math.floor(now / 1000) % 1000000;
    const units = [1, 2, 3, 4];
    const labels = ['READY', 'PREALIGN', 'ALIGNING', 'DEGRADED', 'NAV', 'OFF'];
    function inputs(read) {
        const lat = read('GPS POSITION LAT', 'degrees'), lon = read('GPS POSITION LON', 'degrees'), speed = read('GROUND VELOCITY', 'knots'), time = read('E:SIMULATION TIME', 'seconds'), ground = !!read('SIM ON GROUND', 'Bool'), switches = units.map((n) => (read('L:C17_IRU' + n, 'number') === 1 ? String(n) : '-')).join('');
        let reason = '';
        if (!ground)
            reason = 'AIRBORNE';
        else if (switches === '----')
            reason = 'IRU OFF';
        else if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180)
            reason = 'CHECK GPS';
        else if (Math.abs(lat) > 78)
            reason = 'NOT BUILT';
        else if (!Number.isFinite(time) || !Number.isFinite(speed))
            reason = 'NO DATA';
        else if (Math.abs(speed) >= 0.5)
            reason = 'STOP ACFT';
        return { lat, lon, time, ground, switches, reason };
    }
    // Any CDU can request acceptance. Only the hidden gauge samples and times the accepted position.
    function alignmentView(read) {
        const pos = inputs(read), live = read(alignPrefix + 'LIVE', 'number'), state = read(alignPrefix + 'STATE', 'number'), remaining = read(alignPrefix + 'REMAIN', 'number');
        const fresh = live > 0 && (stamp(Date.now()) - live + 1000000) % 1000000 <= 3;
        const label = (fresh && labels[state]) || 'NO DATA';
        const accept = label === 'PREALIGN' && !pos.reason;
        const noTaxi = pos.ground && (label === 'PREALIGN' || label === 'ALIGNING');
        let action = '', legend = '';
        if (label === 'PREALIGN') {
            action = pos.reason || 'ACCEPT>';
            legend = 'GPS POS';
        }
        else if (label === 'OFF') {
            action = 'TURN ON IRU';
        }
        else if (label === 'ALIGNING' || label === 'DEGRADED') {
            action = Number.isFinite(remaining) ? remaining + ' SEC' : 'NO DATA';
            legend = label === 'ALIGNING' ? 'TO DEGRADED' : 'TO NAV';
        }
        return { label, switches: pos.switches, accept, noTaxi, action, legend };
    }
    function createAlignment() {
        let state = 0, lastRequest, due = 0, writing = false;
        let origin;
        let sentAt = -1, sentState = -1, sentRemaining = -1;
        return async (now) => {
            if (writing || now < due)
                return;
            due = now + 250;
            const read = (k, u) => SimVar.GetSimVarValue(k, u);
            const pos = inputs(read);
            const request = read(alignPrefix + 'ACCEPT', 'number');
            const accepted = Number.isFinite(lastRequest) && Number.isFinite(request) && request !== lastRequest;
            lastRequest = request;
            // Only a cold all-off sample arms this sequence. Existing powered selectors,
            // running engines and airborne starts cannot initiate alignment.
            const cold = () => pos.ground && !units.some((n) => read('GENERAL ENG COMBUSTION:' + n, 'Bool'));
            if (pos.switches === '----') {
                state = cold() ? 5 : 0;
                origin = undefined;
            }
            else if (state === 5) {
                state = cold() ? 1 : 0;
            }
            else if (!pos.ground && state < 3) {
                state = 0;
                origin = undefined;
            }
            else if (state === 1 && accepted && !pos.reason) {
                origin = pos;
                state = 2;
            }
            let remaining = 0;
            if (origin && state < 4) {
                const elapsed = pos.time - origin.time;
                const dlon = ((pos.lon - origin.lon + 540) % 360) - 180;
                const drift = Math.hypot(pos.lat - origin.lat, dlon * Math.cos(origin.lat * Math.PI / 180));
                const low = Math.abs(origin.lat) < 45;
                const degraded = low ? 90 : 240, full = low ? 240 : 480;
                // Taxi, slew (> 5 m) or time reset before degraded nav requires a fresh acceptance.
                if (state === 2 && (pos.reason || drift * 111120 > 5 || elapsed < 0)) {
                    state = 1;
                    origin = undefined;
                }
                else if (!Number.isFinite(elapsed) || (state === 3 && elapsed < degraded)) {
                    state = 0;
                    origin = undefined;
                }
                else {
                    state = elapsed >= full ? 4 : elapsed >= degraded ? 3 : 2;
                    remaining = Math.max(0, Math.ceil((state === 2 ? degraded : full) - elapsed));
                }
            }
            const beat = stamp(now);
            if (beat === sentAt && state === sentState && remaining === sentRemaining)
                return;
            const put = (key, value) => SimVar.SetSimVarValue(alignPrefix + key, 'number', value);
            writing = true;
            try {
                await Promise.all([put('STATE', state), put('REMAIN', remaining)]);
                await put('LIVE', beat);
                sentAt = beat;
                sentState = state;
                sentRemaining = remaining;
            }
            finally {
                writing = false;
            }
        };
    }

    // Earlier MSFS 2020 hosts only provide the SDK's FlowEvent transport.
    function rrBus(sdk, host) {
        host = host || (typeof window !== 'undefined' ? window : undefined);
        return new sdk.EventBus((host === null || host === void 0 ? void 0 : host.rr17Sim2020) === true && typeof host.RegisterGenericDataListener !== 'function');
    }

    function convertFacility(sdk, raw, icaoStruct) {
        const { ICAO, FlightPlan, AirportFacilityDataFlags: flags } = sdk;
        const value = (s) => (typeof s === 'string' ? ICAO.stringV1ToValue(s) : ICAO.emptyValue());
        const record = (f) => f && Object.assign(Object.assign({}, f), { icaoStruct: f.icaoStruct || value(f.icao) });
        // createLeg reconciles fix, origin and arc-center string/struct pairs and
        // supplies the bundled SDK defaults for fields missing from v1.
        const legs = (items) => items.map((l) => FlightPlan.createLeg(l));
        function procedure(p) {
            const copy = Object.assign({}, p);
            for (const key of ['commonLegs', 'finalLegs', 'missedLegs']) {
                if (Array.isArray(p[key]))
                    copy[key] = legs(p[key]);
            }
            for (const key of ['runwayTransitions', 'enRouteTransitions', 'transitions']) {
                if (Array.isArray(p[key]))
                    copy[key] = p[key].map((t) => (Object.assign(Object.assign({}, t), { legs: legs(t.legs || []) })));
            }
            return copy;
        }
        const facility = Object.assign(Object.assign({}, raw), { icaoStruct });
        if (Array.isArray(raw.routes)) {
            facility.routes = raw.routes.map((r) => (Object.assign(Object.assign({}, r), { prevIcaoStruct: r.prevIcaoStruct || value(r.prevIcao), nextIcaoStruct: r.nextIcaoStruct || value(r.nextIcao) })));
            if (raw.nearestVorICAO)
                facility.nearestVorIcaoStruct = value(raw.nearestVorICAO);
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
                facility.runways = raw.runways.map((r) => (Object.assign(Object.assign({}, r), { primaryILSFrequency: record(r.primaryILSFrequency), secondaryILSFrequency: record(r.secondaryILSFrequency) })));
                loaded |= flags.Runways;
            }
            if (Array.isArray(raw.gates))
                loaded |= flags.Gates;
            if (Array.isArray(raw.holdingPatterns))
                loaded |= flags.HoldingPatterns;
            facility.loadedDataFlags = loaded;
        }
        return facility;
    }
    function installLegacyFacilities(sdk, call = (name, icao) => Coherent.call(name, icao)) {
        const { FacilityLoader: Loader, FacilityType: types, FacilitySearchType: search, ICAO } = sdk;
        if (Loader.rr17Legacy)
            return;
        if (Loader.listenerInitPromise)
            throw Error('LEGACY FACILITY INIT ORDER');
        const api = Loader.prototype;
        const commands = {
            [types.Airport]: 'LOAD_AIRPORT',
            [types.Intersection]: 'LOAD_INTERSECTION',
            [types.VOR]: 'LOAD_VOR',
            [types.NDB]: 'LOAD_NDB',
        };
        const asValue = (id) => (typeof id === 'string' ? ICAO.stringV1ToValue(id) : id);
        const pending = new Map();
        Loader.onFacilityReceived = (raw) => {
            if (!raw)
                return;
            const id = raw.icaoStruct || asValue(raw.icao);
            if (!id || !ICAO.isValueFacility(id))
                return;
            const type = raw.__Type === 'JS_FacilityIntersection' || Array.isArray(raw.routes)
                ? types.Intersection
                : ICAO.getFacilityTypeFromValue(id);
            const request = pending.get(type + ':' + ICAO.getUid(id));
            if (!request)
                return;
            try {
                request.finish(convertFacility(sdk, raw, id));
            }
            catch (_) {
                request.finish(null);
            }
        };
        api.getFacilityFromCoherent = async function (type, input) {
            const id = asValue(input);
            if (!commands[type] || !id || !ICAO.isValueFacility(id))
                return null;
            const alternate = type !== ICAO.getFacilityTypeFromValue(id);
            if (alternate && type !== types.Intersection)
                return null;
            await this.awaitInitialization();
            const uid = ICAO.getUid(id), key = type + ':' + uid;
            const cache = this.facCache;
            const hit = alternate ? cache.getIntersectionFacility(uid) : cache.getFacility(uid);
            if (hit !== undefined)
                return hit;
            let request = pending.get(key);
            if (!request) {
                const wire = ICAO.valueToStringV1(id);
                let finish;
                const promise = new Promise((resolve) => {
                    finish = resolve;
                });
                const job = {
                    promise,
                    finish(data) {
                        if (pending.get(key) !== job)
                            return;
                        pending.delete(key);
                        clearTimeout(timer);
                        finish(data);
                    },
                };
                pending.set(key, job);
                const timer = setTimeout(() => job.finish(null), 4000);
                request = job;
                try {
                    Promise.resolve(call(commands[type], wire)).then((valid) => {
                        if (!valid)
                            job.finish(null);
                    }, () => job.finish(null));
                }
                catch (_) {
                    job.finish(null);
                }
            }
            const found = await request.promise;
            if (found) {
                if (alternate)
                    cache.addIntersectionFacility(found);
                else
                    cache.addFacility(found);
            }
            return found;
        };
        api.searchByIdentWithIcaoStructs = async function (type, ident, limit) {
            return (await this.searchByIdent(type, ident, limit)).map(asValue);
        };
        const start = api.startNearestSearchSessionWithIcaoStructs;
        api.startNearestSearchSessionWithIcaoStructs = async function (type) {
            if (type === search.User || type === search.Visual)
                return start.call(this, type);
            const session = await this.startNearestSearchSession(type);
            if (type === search.Boundary)
                return session;
            const nearest = session.searchNearest.bind(session);
            session.searchNearest = async (...args) => {
                const results = await nearest(...args);
                return Object.assign(Object.assign({}, results), { added: results.added.map(asValue), removed: results.removed.map(asValue) });
            };
            session.icaoDataType = sdk.NearestIcaoSearchSessionDataType.Struct;
            return session;
        };
        Loader.rr17Legacy = true;
    }

    // 2020 has no native EFB route manager. Only the transport changes:
    // WTLine still calculates, checks, commits and reads back the actual plan.
    const channel = 'rr17_2020_plan_';
    function legacyRoutes(sdk, bus, core, host) {
        const received = new sdk.SubEvent(), requested = new sdk.SubEvent();
        const current = sdk.Subject.create(null);
        const sub = bus.getSubscriber();
        const emit = (topic, data) => bus.pub(channel + topic, data, true, false);
        const watch = (topic, fn) => sub.on(channel + topic).handle(fn);
        const subscriptions = [];
        const deliveries = new Map();
        let id = Math.floor(Math.random() * 0x3fffffff);
        const next = () => (id = (id + 1) % 0x7fffffff);
        const requests = new Set();
        const api = {
            avionicsRouteRequested: requested,
            avionicsRouteRequestResponse: received,
            syncedAvionicsRoute: current,
            pendingAvionicsRouteRequests: sdk.Subject.create([]),
            getEfbRoute: () => readWorldMap(sdk, host),
            async sendRouteToAvionics(route) {
                if (core)
                    throw Error('CDU ONLY');
                const serial = next();
                await new Promise((resolve, reject) => {
                    const timer = setTimeout(() => {
                        deliveries.delete(serial);
                        reject(Error('FMS LINK OFFLINE'));
                    }, 2450);
                    deliveries.set(serial, (ok) => {
                        clearTimeout(timer);
                        deliveries.delete(serial);
                        if (ok)
                            resolve();
                        else
                            reject(Error('FMS LINK OFFLINE'));
                    });
                    emit('submit', { serial, route });
                });
            },
            async requestAvionicsRoute() {
                const requestId = next();
                if (requests.size >= 16)
                    requests.delete(requests.values().next().value);
                requests.add(requestId);
                emit('request', requestId);
                return requestId;
            },
            async replyToAvionicsRouteRequest(requestId, route) {
                if (core)
                    emit('reply', { requestId, route });
            },
            destroy() {
                subscriptions.forEach((s) => s.destroy());
                deliveries.forEach((f) => f(false));
                requests.clear();
            },
        };
        if (core) {
            subscriptions.push(watch('submit', (packet) => {
                var _a;
                if (!packet || !Number.isInteger(packet.serial) || !Array.isArray((_a = packet.route) === null || _a === void 0 ? void 0 : _a.enroute))
                    return;
                current.set(packet.route);
                // Receipt only. The CDU still waits for a new serial and matching plan proof.
                emit('receipt', packet.serial);
            }), watch('request', (n) => {
                if (Number.isInteger(n))
                    requested.notify(api, n);
            }));
        }
        else {
            subscriptions.push(watch('receipt', (n) => {
                const confirm = deliveries.get(n);
                if (confirm)
                    confirm(true);
            }), watch('reply', (r) => {
                if (r && requests.delete(r.requestId))
                    received.notify(api, r);
            }));
        }
        return api;
    }
    // The native 2020 World Map can expose ordinary GPS waypoints. Refuse to
    // flatten a procedure into fixes. The aircraft tablet handles SimBrief.
    let listening;
    async function readWorldMap(sdk, host) {
        var _a;
        if (!((_a = host === null || host === void 0 ? void 0 : host.Coherent) === null || _a === void 0 ? void 0 : _a.call) || !host.RegisterViewListener)
            throw Error('SIM PLAN OFFLINE');
        if (!listening)
            listening = new Promise((ok) => host.RegisterViewListener('JS_LISTENER_FLIGHTPLAN', () => ok()));
        await listening;
        const plan = await host.Coherent.call('GET_FLIGHTPLAN');
        if (!Array.isArray(plan === null || plan === void 0 ? void 0 : plan.waypoints) || plan.waypoints.length < 2)
            throw Error('NO SIM PLAN');
        if (plan.isDirectTo ||
            plan.isApproachActive ||
            ['departureProcIndex', 'arrivalProcIndex', 'approachIndex'].some((k) => plan[k] >= 0))
            throw Error('USE SB RECALL');
        const ids = plan.waypoints.map((point) => {
            const code = point === null || point === void 0 ? void 0 : point.icao;
            if (typeof code !== 'string' || !code.trim())
                throw Error('CHECK SIM FIX');
            const id = sdk.ICAO.stringV1ToValue(code);
            if (!id.ident || !['A', 'V', 'W', 'N'].includes(id.type))
                throw Error('CHECK SIM FIX');
            return id;
        });
        const route = sdk.FlightPlanRouteUtils.emptyRoute();
        route.departureAirport = ids.shift();
        route.destinationAirport = ids.pop();
        if (route.departureAirport.type !== 'A' || route.destinationAirport.type !== 'A')
            throw Error('CHECK AIRPORTS');
        route.enroute = ids.map((fixIcao) => (Object.assign(Object.assign({}, sdk.FlightPlanRouteUtils.emptyEnrouteLeg()), { fixIcao })));
        return route;
    }

    // D6. WTLine owns both the active and temporary plans. No automatic AP engagement.
    // GPS override makes GPS GROUND SPEED and GPS GROUND TRUE TRACK outputs.
    // Use the simulator's world velocity for the LNAV input, including in a crosswind.
    function rrGroundMotion(east, north, heading) {
        if (!Number.isFinite(east) || !Number.isFinite(north))
            return null;
        const gs = Math.hypot(east, north);
        const track = gs < 0.5 ? heading : ((Math.atan2(east, north) * 180) / Math.PI + 360) % 360;
        return Number.isFinite(track) ? { gs, track } : null;
    }

    const MAX_TARGETS = 32;
    function emptyTraffic(status) {
        return { status, primary: '', secondary: '', targets: [] };
    }
    // The legacy HTML instruments are isolated Coherent views. Only the hidden gauge
    // writes. Every display reads the same completed bank, even during a frame change.
    const prefix$1 = 'L:RR17_TCAS_';
    const stampPeriod = 10000000;
    const commands = [
        '',
        'Climb',
        'CrossingClimb',
        'MaintainClimb',
        'CrossingMaintainClimb',
        'IncreaseClimb',
        'ReversalClimb',
        'ReduceDescent',
        'DoNotDescend0',
        'DoNotDescend500',
        'DoNotDescend1000',
        'DoNotDescend1500',
        'DoNotDescend2000',
        'Descend',
        'CrossingDescend',
        'MaintainDescend',
        'CrossingMaintainDescend',
        'IncreaseDescend',
        'ReversalDescend',
        'ReduceClimb',
        'DoNotClimb0',
        'DoNotClimb500',
        'DoNotClimb1000',
        'DoNotClimb1500',
        'DoNotClimb2000',
    ];
    function trafficWriter(send) {
        let bank = 0;
        return async (frame, now) => {
            const next = 1 - bank;
            const put = (key, value) => send(prefix$1 + next + '_' + key, 'number', value);
            const pending = [
                put('N', frame.status === 'GROUND' ? -2 : frame.status === 'WAIT' ? -1 : frame.targets.length),
                put('RA', commands.indexOf(frame.primary)),
                put('RA2', commands.indexOf(frame.secondary)),
            ];
            frame.targets.forEach((p, i) => {
                pending.push(put('Y' + i, p.lat), put('X' + i, p.lon), put('A' + i, p.altitude), put('V' + i, p.verticalSpeed), put('L' + i, p.level));
            });
            await Promise.all(pending);
            await send(prefix$1 + 'FRAME', 'number', 2 * (1 + Math.floor(now % stampPeriod)) + next);
            bank = next;
        };
    }
    function trafficReader() {
        let last = 0;
        let cache = emptyTraffic('WAIT');
        return (read, now) => {
            const get = () => read(prefix$1 + 'FRAME', 'number');
            if (read('SIM ON GROUND', 'Bool'))
                return emptyTraffic('GROUND');
            const stamp = get();
            if (!Number.isInteger(stamp) || stamp < 2)
                return emptyTraffic('WAIT');
            const age = ((now % stampPeriod) - Math.floor(stamp / 2) + 1 + stampPeriod) % stampPeriod;
            if (age > 3000)
                return emptyTraffic('WAIT');
            if (stamp === last)
                return cache;
            const fetch = (key) => read(prefix$1 + (stamp % 2) + '_' + key, 'number');
            const n = fetch('N');
            if (n === -2)
                return emptyTraffic('GROUND');
            if (!Number.isInteger(n) || n < 0 || n > MAX_TARGETS)
                return emptyTraffic('WAIT');
            const frame = emptyTraffic('LIVE');
            frame.primary = commands[fetch('RA')] || '';
            frame.secondary = commands[fetch('RA2')] || '';
            for (let i = 0; i < n; i++) {
                const p = {
                    lat: fetch('Y' + i),
                    lon: fetch('X' + i),
                    altitude: fetch('A' + i),
                    verticalSpeed: fetch('V' + i),
                    level: fetch('L' + i),
                };
                if (![p.lat, p.lon, p.altitude, p.verticalSpeed, p.level].every(Number.isFinite) ||
                    Math.abs(p.lat) > 90 ||
                    Math.abs(p.lon) > 180 ||
                    !Number.isInteger(p.level) ||
                    p.level < 0 ||
                    p.level > 3)
                    return emptyTraffic('WAIT');
                frame.targets.push(p);
            }
            if (get() !== stamp)
                return cache;
            cache = frame;
            last = stamp;
            return cache;
        };
    }

    // One non-looping sound for each encounter, even if several intruders are
    // acquired together. A TA becoming an RA and then a TA is still one encounter.
    function trafficCallout() {
        let announced = false;
        let playing = false;
        let clearSince;
        let last = 0;
        return (frame, now, enabled) => {
            if (now < last || frame.status === 'GROUND') {
                announced = false;
                playing = false;
                clearSince = undefined;
            }
            last = now;
            if (!enabled)
                playing = false;
            if (frame.status !== 'LIVE') {
                clearSince = undefined;
                playing = false;
                return 0;
            }
            const advisory = frame.targets.some(({ level }) => level === 2 || level === 3);
            if (advisory) {
                clearSince = undefined;
                if (enabled && !announced) {
                    announced = true;
                    playing = true;
                }
            }
            else if (announced) {
                if (clearSince === undefined)
                    clearSince = now;
                if (now - clearSince >= 2000) {
                    announced = false;
                    playing = false;
                }
            }
            return playing ? 1 : 0;
        };
    }
    // A private bus keeps the FMS's indicated altitude and route-dependent clock out of TCAS.
    // All classifications and maneuver commands come from MSFS SDK 2.3.3.
    function createTraffic(sdk, read) {
        class PanelTcas extends sdk.Tcas {
            constructor(bus, instrument) {
                super(bus, instrument, {
                    maxIntruderCount: MAX_TARGETS,
                    realTimeUpdateFreq: 5,
                    simTimeUpdateFreq: 5,
                    hasActiveSurveillance: true,
                });
            }
            createSensitivity() {
                return new sdk.TcasIISensitivity();
            }
            createIntruderEntry(contact) {
                return new sdk.DefaultTcasIntruder(contact);
            }
            updateSensitivity() {
                const own = this.ownAirplaneSubs;
                this.sensitivity.updateLevel(own.pressureAltitude.get(), own.radarAltitude.get());
            }
        }
        const bus = rrBus(sdk);
        const instrument = new sdk.TrafficInstrument(bus, {
            realTimeUpdateFreq: 2,
            simTimeUpdateFreq: 2,
            contactDeprecateTime: 4000,
        });
        const tcas = new PanelTcas(bus, instrument);
        const modes = sdk.TcasOperatingMode;
        instrument.init();
        tcas.init();
        let alive = true;
        function publish(topic, value) {
            bus.pub(topic, value, false, true);
        }
        function update() {
            if (!alive)
                return emptyTraffic('WAIT');
            const lat = read('PLANE LATITUDE', 'degrees'), long = read('PLANE LONGITUDE', 'degrees'), alt = read('PLANE ALTITUDE', 'meters'), pressure = read('PRESSURE ALTITUDE', 'feet'), vertical = read('VERTICAL SPEED', 'feet per minute'), radio = read('RADIO HEIGHT', 'feet'), ground = read('SIM ON GROUND', 'Bool'), simTime = Math.round(read('E:ABSOLUTE TIME', 'seconds') * 1000);
            const motion = rrGroundMotion(read('VELOCITY WORLD X', 'knots'), read('VELOCITY WORLD Z', 'knots'), read('PLANE HEADING DEGREES TRUE', 'degrees'));
            if (!motion ||
                !(simTime > 0) ||
                ![lat, long, alt, pressure, vertical, radio, simTime].every(Number.isFinite) ||
                Math.abs(lat) > 90 ||
                Math.abs(long) > 180 ||
                ground == null) {
                tcas.setOperatingMode(modes.Standby);
                return emptyTraffic('WAIT');
            }
            tcas.setOperatingMode(ground ? modes.Standby : modes.TA_RA);
            publish('gps-position', { lat, long, alt });
            publish('ground_speed', motion.gs);
            publish('track_deg_true', motion.track);
            publish('pressure_alt', pressure);
            publish('radio_alt', radio);
            publish('vertical_speed', vertical);
            publish('on_ground', !!ground);
            // Both TrafficInstrument and Tcas consume this event. Send it after the sample.
            publish('simTime', simTime);
            if (ground)
                return emptyTraffic('GROUND');
            // In this SDK a completed GET_AIR_TRAFFIC (even an empty list) updates these timestamps.
            // A hung listener must not leave an old RA on screen.
            if (!instrument.lastUpdateRealTime ||
                Math.abs(Date.now() - instrument.lastUpdateRealTime) > 4000 ||
                Math.abs(simTime - instrument.lastUpdateSimTime) > 4000)
                return emptyTraffic('WAIT');
            const frame = emptyTraffic('LIVE');
            for (const i of tcas.getIntruders()) {
                const target = {
                    lat: i.position.lat,
                    lon: i.position.lon,
                    altitude: Math.round(i.relativePositionVec[2] / 0.3048),
                    verticalSpeed: Math.round(i.verticalSpeed.asUnit(sdk.UnitType.FPM)),
                    level: i.alertLevel.get(),
                };
                if ([target.lat, target.lon, target.altitude, target.verticalSpeed, target.level].every(Number.isFinite))
                    frame.targets.push(target);
            }
            const host = tcas.getResolutionAdvisoryHost();
            const command = (v) => (v && v !== sdk.TcasResolutionAdvisoryType.Clear ? v : '');
            frame.primary = command(host.primaryType);
            frame.secondary = command(host.secondaryType);
            return frame;
        }
        function destroy() {
            alive = false;
            tcas.setOperatingMode(modes.Standby);
            for (const owner of [tcas, instrument, bus])
                if (typeof owner.destroy === 'function')
                    owner.destroy();
        }
        return { bus, instrument, tcas, update, destroy };
    }

    async function rr5Libraries() {
        const base = '/Pages/VCockpit/Instruments/C17/';
        async function include(path) {
            await new Promise((ok, no) => {
                const tag = document.createElement('script');
                const timer = setTimeout(() => no(Error('TIMEOUT ' + path)), 15000);
                tag.onload = () => {
                    clearTimeout(timer);
                    ok();
                };
                tag.onerror = () => {
                    clearTimeout(timer);
                    no(Error('IMPORT ' + path));
                };
                tag.async = false;
                tag.src = path;
                (document.head || document.body).appendChild(tag);
            });
        }
        if (!window.Avionics)
            await include('/JS/Avionics.js');
        if (!window.rr17sdk)
            await include(base + 'RR_CENTER_01/C2SDK.js');
        if (!window.rr17sdk)
            throw Error(window.rr17sdkError || 'SDK OFFLINE');
        window.msfssdk = window.rr17sdk;
        if (!window.wtlinesdk)
            await include(base + 'RR17_D5/wtlinesdk-iife.js');
        if (!window.wtlinesdk)
            throw Error('WTLINE OFFLINE');
    }

    function rrAppKey(r) {
        const a = r.approach || {}, w = a.runway || {};
        return a.type
            ? [a.type, a.suffix || '', Number(w.number) || 0, w.designator || '', r.approachTransition || ''].join('|')
            : '';
    }
    function rrProof(r) {
        const airport = (q) => (q && q.ident) || '', runway = (q) => (q && q.number ? String(Number(q.number)) + (q.designator || '') : '');
        return JSON.stringify([
            airport(r.departureAirport),
            airport(r.destinationAirport),
            runway(r.departureRunway),
            runway(r.destinationRunway),
            r.departure || '',
            r.departureTransition || '',
            r.arrival || '',
            r.arrivalTransition || '',
            rrAppKey(r),
            r.enroute.map((e) => {
                const f = e.fixIcao || {};
                return [f.type, f.region || '', f.airport || '', f.ident, e.via || ''];
            }),
        ]);
    }
    const text = (v) => String(v || '')
        .trim()
        .toUpperCase();
    const id = (q) => text(q && q.ident);
    function rrRouteHeadersMatch(a, b) {
        const rw = (q) => {
            const n = q && (q.number || q.runwayNumber);
            return n ? String(Number(n)) + text(q.designator) : '';
        };
        if (!a || !b || !Array.isArray(a.enroute) || !Array.isArray(b.enroute))
            return false;
        for (const field of ['departureAirport', 'destinationAirport'])
            if (!id(a[field]) || id(a[field]) !== id(b[field]))
                return false;
        for (const field of ['departureRunway', 'destinationRunway'])
            if (rw(a[field]) !== rw(b[field]))
                return false;
        for (const field of ['departure', 'arrival', 'departureTransition', 'arrivalTransition'])
            if (text(a[field]) !== text(b[field]))
                return false;
        return rrAppKey(a) === rrAppKey(b);
    }
    function rr5Match(a, b) {
        if (!a || !b || !rrRouteHeadersMatch(a, b))
            return false;
        const ids = (r) => r.enroute.map((e) => id(e && e.fixIcao));
        const left = ids(a), right = ids(b);
        if (left.some((x) => !x) || right.some((x) => !x))
            return false;
        if (left.length > right.length &&
            left[left.length - 1] === text(a.arrivalTransition) &&
            right[right.length - 1] !== left[left.length - 1])
            left.pop();
        // Some serializers repeat a boundary already specified by the named transition.
        if (right.length > left.length && right[0] === text(a.departureTransition) && left[0] !== right[0])
            right.shift();
        if (right.length > left.length &&
            right[right.length - 1] === text(a.arrivalTransition) &&
            left[left.length - 1] !== right[right.length - 1])
            right.pop();
        if (left.length !== right.length || !left.every((x, i) => x === right[i]))
            return false;
        const offset = b.enroute.length > left.length &&
            id(b.enroute[0].fixIcao) === text(a.departureTransition) &&
            left[0] !== id(b.enroute[0].fixIcao)
            ? 1
            : 0;
        return left.every((_, i) => {
            const u = a.enroute[i].fixIcao, v = b.enroute[i + offset].fixIcao;
            return (u.type === v.type &&
                (u.type === 'A' || (text(u.region) === text(v.region) && text(u.airport) === text(v.airport))));
        });
    }

    // Join only the shared endpoint of adjacent segments. Internal repetitions (holds,
    // revisiting a fix, and ident collisions in different regions) are significant.
    function append(s, out, points) {
        const join = out.length && points.length && s.ICAO.valueEquals(out[out.length - 1], points[0]);
        for (let i = join ? 1 : 0; i < points.length; i++)
            out.push(points[i]);
    }
    async function airway(s, fac, entry, exit, via) {
        if (!entry || !entry.ident)
            throw Error(via + ' NO ENTRY');
        const ix = await fac.getFacility(s.FacilityType.Intersection, entry);
        const routes = (ix.routes || []).filter((r) => r.name === via);
        if (routes.length !== 1)
            throw Error(via + ' AIRWAY GAP');
        const aw = await fac.getAirway(via, routes[0].type, entry);
        if (!aw || aw.name !== via || !Array.isArray(aw.waypoints))
            throw Error(via + ' AIRWAY GAP');
        const fixes = aw.waypoints.map((w) => w.icaoStruct);
        const index = (q) => {
            const hits = fixes.filter((i) => s.ICAO.valueEquals(q, i));
            return hits.length === 1 ? fixes.indexOf(hits[0]) : -1;
        };
        const a = index(entry), b = index(exit);
        if (a < 0 || b < 0 || a === b)
            throw Error(via + ' AIRWAY GAP');
        return a < b ? fixes.slice(a, b + 1) : fixes.slice(b, a + 1).reverse();
    }
    // Rebuild the requested procedures from navdata with the bundled WTLine builders.
    // These account for runway legs, initial fixes, and interception leg remapping.
    async function procedure(s, fms, airport, route, departure) {
        const name = departure ? route.departure : route.arrival;
        if (!name)
            return [];
        const transition = (departure ? route.departureTransition : route.arrivalTransition) || '';
        const runway = (departure ? route.departureRunway : route.destinationRunway) || s.RunwayUtils.emptyIdentifier();
        const index = s.AirportUtils.findDepartureArrivalIndexesFromName(departure ? airport.departures : airport.arrivals, name, transition, runway);
        const { procedureIndex: p, enrouteTransitionIndex: t, runwayTransitionIndex: r } = index;
        if (p < 0 || (transition && t < 0))
            throw Error(name + ' TRANS DIFF');
        const legs = departure
            ? await fms.buildDepartureLegs(airport, p, t, r, runway.number
                ? s.RunwayUtils.matchOneWayRunwayFromDesignation(airport, runway.number + runway.designator)
                : undefined, true)
            : await fms.buildArrivalLegs(airport, p, t, r, true);
        return legs.procedureLegs;
    }
    // Serialized routes can lose an airway exit when its shared fix moves into the
    // STAR. Check the calculated MOD plan itself before EXEC, independently of how
    // the serializer chooses to compress its enroute segments.
    async function rrExpandedMatch(s, fac, fms, route, check, plan, origin, destination) {
        if (!rrRouteHeadersMatch(route, check))
            return false;
        const seg = s.FlightPlanSegmentType;
        const points = (legs) => legs.map((l) => l.fixIcaoStruct).filter((q) => q && !!q.ident);
        const [sid, star] = await Promise.all([
            procedure(s, fms, origin, route, true),
            procedure(s, fms, destination, route, false),
        ]);
        const expected = points(sid);
        let entry = sid.length ? sid[sid.length - 1].fixIcaoStruct : undefined;
        for (const e of route.enroute) {
            if (!e || !e.fixIcao || !e.fixIcao.ident)
                return false;
            if (e.via)
                append(s, expected, await airway(s, fac, entry, e.fixIcao, e.via));
            else if (!entry || !s.ICAO.valueEquals(entry, e.fixIcao) || e !== route.enroute[0])
                expected.push(e.fixIcao);
            entry = e.fixIcao;
        }
        const actual = [];
        for (const section of plan.segments()) {
            const kind = section.segmentType;
            if (kind !== seg.Enroute &&
                !(route.departure && kind === seg.Departure) &&
                !(route.arrival && kind === seg.Arrival))
                continue;
            const legs = section.legs.map((l) => l.leg);
            if (kind === seg.Enroute && legs.some((l) => !l.fixIcaoStruct || !l.fixIcaoStruct.ident))
                return false;
            append(s, actual, points(legs));
        }
        let arrival = points(star);
        if (route.approach && route.approach.type) {
            // WTLine joins a STAR directly to a matching approach fix, removing the
            // rest of the STAR. Count that shared fix from the approach in this case.
            const app = plan.segmentsOfType(seg.Approach).next().value;
            const first = app && points(app.legs.map((l) => l.leg))[0];
            if (!first)
                return false;
            const join = arrival.findIndex((q) => s.ICAO.valueEquals(first, q));
            if (join >= 0)
                arrival = arrival.slice(0, join);
            arrival.push(first);
            append(s, actual, [first]);
        }
        append(s, expected, arrival);
        return expected.length === actual.length && expected.every((q, i) => s.ICAO.valueEquals(q, actual[i]));
    }

    // Read the executed WTLine plan, never the temporary plan or map samples.
    function shareActivePlan() {
        if (window.rrActiveTimer != null)
            clearInterval(window.rrActiveTimer);
        const put = (k, n) => SimVar.SetSimVarValue('L:RR17_D1_5_CDU_' + k, 'number', n);
        async function send(h) {
            if (!h ||
                !h.alive ||
                !h.published ||
                !h.lastSerial ||
                h.editing ||
                h.loading ||
                h.rrWriting ||
                h.rrSent4 === h.lastSerial)
                return;
            const serial = h.lastSerial;
            const p = h.pending ? h.fms.getPrimaryModFlightPlan() : h.planner.getFlightPlan(0), r = h.rrExecuted || h.readback;
            if (!r || !p)
                return;
            const rw = (a) => (a && a.number ? a.number + (a.designator || '') : '');
            const legList = [];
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
            const data = {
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
                const d = p.procedureDetails, A = h.airports[0], B = h.airports[1];
                const dep = A.departures[d.departureIndex], arr = B.arrivals[d.arrivalIndex], app = B.approaches[d.approachIndex];
                data.dep = p.originRunway ? p.originRunway.designation : data.dep;
                data.arr = p.destinationRunway ? p.destinationRunway.designation : data.arr;
                data.sid = dep ? dep.name : '';
                data.star = arr ? arr.name : '';
                data.app = app ? app.name : '';
                const t = dep && dep.enRouteTransitions[d.departureTransitionIndex], u = arr && arr.enRouteTransitions[d.arrivalTransitionIndex];
                data.exit = t ? t.name : '';
                data.entry = u ? u.name : '';
            }
            const s = JSON.stringify(data).replace(/[^ -~]/g, '?');
            if (s.length > 16384)
                throw Error('CDU plan exceeds capacity');
            h.rrWriting = true;
            try {
                await put('VALID', 0);
                for (let i = 0; i < s.length; i += 240) {
                    const batch = [];
                    for (let j = i; j < Math.min(i + 240, s.length); j += 4) {
                        let v = 0;
                        for (let t = 0; t < 4; t++)
                            v = v * 128 + (s.charCodeAt(j + t) || 0);
                        batch.push(put('D' + j / 4, v));
                    }
                    await Promise.all(batch);
                    if (h.lastSerial !== serial || !h.alive)
                        return;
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
            }
            finally {
                h.rrWriting = false;
            }
        }
        function tick() {
            const h = window.RR17D5;
            send(h).catch((e) => {
                if (h)
                    h.rrPublishError = String(e);
            });
        }
        window.rrActiveTimer = setInterval(tick, 500);
        tick();
    }

    const prefix = 'L:RR17_D1_5_';
    const write = (k, v) => SimVar.SetSimVarValue(prefix + k, 'number', v);
    const split = (k, v) => Promise.all([write(k + 'HI', Math.floor(v / 1000000)), write(k, v % 1000000)]);
    function report(state, detail) {
        window.RR17D5.status = state;
        console.log('[RR17 D5]', state, detail || '');
    }
    function geometry(s, plan, origin, dest) {
        const rows = [], point = new s.GeoPoint(0, 0), circle = new s.GeoCircle(new Float64Array([0, 0, 1]), Math.PI / 2);
        let gap = false;
        function add(lat, lon, id, type) {
            if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180)
                throw Error('INVALID PATH POINT');
            const prev = rows[rows.length - 1], name = String(id || '')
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
            const leg = def.leg, c = def.calculated;
            if (leg.type === s.LegType.Discontinuity || leg.type === s.LegType.ThruDiscontinuity) {
                gap = true;
                continue;
            }
            if (!c) {
                throw Error('UNCALCULATED ' + def.name);
            }
            const vectors = (c.ingress || []).concat(c.ingressToEgress && c.ingressToEgress.length
                ? c.ingressToEgress
                : !c.ingress.length && !c.egress.length
                    ? c.flightPath
                    : [], c.egress || []);
            for (const v of vectors) {
                add(v.startLat, v.startLon, '', 9);
                if (Math.abs(v.radius - Math.PI / 2) > 0.00001) {
                    s.FlightPathUtils.setGeoCircleFromVector(v, circle);
                    const count = Math.min(24, Math.ceil(v.distance / 650));
                    const a = new s.GeoPoint(v.startLat, v.startLon);
                    for (let j = 1; j < count; j++) {
                        circle.offsetDistanceAlong(a, s.UnitType.METER.convertTo((v.distance * j) / count, s.UnitType.GA_RADIAN), point, Math.PI);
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
                }
                else if (!vectors.length)
                    add(c.endLat, c.endLon, ident, 2);
            }
            else if (!vectors.length)
                gap = true;
        }
        // A terminal marker must never connect a missed approach or vectors back to the field.
        const end = rows[rows.length - 1];
        if (end && Math.abs(end.lat - dest.lat) + Math.abs(end.lon - dest.lon) > 0.00001)
            gap = true;
        add(dest.lat, dest.lon, dest.icaoStruct.ident, 1);
        if (rows.length < 2)
            throw Error('NO CALCULATED PATH');
        if (rows.length > 512)
            throw Error('PATH TOO LONG');
        return rows;
    }
    async function publish(rows, owner) {
        const pack = (x) => Array.from(x).reduce((v, c) => 37 * v + parseInt(c, 36) + 1, 0);
        const now = Math.max(Date.now(), (owner.lastSerial || 0) + 1);
        owner.lastSerial = now;
        await split('COMMIT', 0);
        await write('N', 0);
        await write('STATE', 0);
        await write('NEXT', 0);
        await write('TRACK', 0);
        await split('SERIAL', now);
        for (let i = 0; i < rows.length; i += 16) {
            const batch = [];
            rows
                .slice(i, i + 16)
                .forEach((p, j) => [pack(p.name), p.lat, p.lon, p.type].forEach((v, k) => batch.push(write('P' + (i + j) + '_' + k, v))));
            await Promise.all(batch);
        }
        if (!owner.alive)
            throw Error('GAUGE CLOSED');
        await Promise.all([write('N', rows.length), write('STATE', 2)]);
        await split('COMMIT', now);
        await split('BEAT', Date.now());
        owner.published = true;
    }

    // The AFCS lever is a request. Only valid, independent inputs can clear its caution.
    function catIssue(read, now = Date.now()) {
        const yes = (k) => Number(read(k, 'Bool')) === 1;
        const nav = (n, field, unit) => read('NAV ' + field + ':' + n, unit);
        const stamp = Math.floor(now / 1000) % 1000000;
        function mode(n) {
            const live = read('L:RR17_D3_LIVE_' + n, 'number');
            if (!Number.isInteger(live) || live < 0 || live >= 1000000 || (stamp - live + 1000000) % 1000000 > 3)
                return 0;
            return read('L:RR17_D3_SHOWN_' + n, 'number');
        }
        const height = read('RADIO HEIGHT', 'feet');
        if (!Number.isFinite(height) || height < 0 || yes('PARTIAL PANEL ATTITUDE') || yes('PARTIAL PANEL HEADING'))
            return 'CHECK REF';
        let hz = 0, ident = '';
        for (const n of [1, 2]) {
            if (!yes('AUTOPILOT FLIGHT DIRECTOR ACTIVE:' + n))
                return 'CHECK FD' + n;
            const key = 'L:RR17_' + (n === 1 ? 'P' : 'CP') + '_NAV_DISPLAY';
            const pos = read(key, 'number');
            if ((yes(key + '_SET') || pos) && pos !== n)
                return 'CHECK SRC' + n;
            const screens = [mode(n * 2 - 1), mode(n * 2)];
            if (!screens.includes(1) || !screens.some((v) => v === 2 || v === 3 || v === 12))
                return 'CHECK DISP';
            const frequency = Math.round(nav(n, 'ACTIVE FREQUENCY', 'Hz'));
            const station = String(nav(n, 'IDENT', 'string') || '')
                .trim()
                .toUpperCase();
            if (!yes('NAV HAS NAV:' + n) ||
                !yes('NAV HAS LOCALIZER:' + n) ||
                !yes('NAV HAS GLIDE SLOPE:' + n) ||
                frequency < 108100000 ||
                frequency > 111950000 ||
                frequency % 50000 !== 0 ||
                Math.floor(frequency / 100000) % 2 !== 1 ||
                (n === 2 && (hz !== frequency || (ident && station && ident !== station))))
                return 'CHECK NAV' + n;
            hz = frequency;
            ident = station;
        }
        if (yes('AUTOPILOT GLIDESLOPE ACTIVE') && !yes('AUTOPILOT APPROACH CAPTURED'))
            return 'CHECK LOC';
        return '';
    }
    const status = [
        '',
        'TUNING',
        'CHECK ILS',
        'CHECK AP',
        'CHECK NAV',
        'CHECK CAT',
        'CHECK APR',
        'APR ON',
        'CANCELED',
        'INTERCEPT',
    ];
    function ilsDisplay(read) {
        const yes = (k) => Number(read(k, 'Bool')) === 1;
        const ap = (k) => yes('AUTOPILOT ' + k);
        const dual = yes('L:RR17_CAT_II');
        const rx = read('AUTOPILOT NAV SELECTED', 'number') === 2 ? 2 : 1;
        const localizer = read('GPS DRIVES NAV1', 'Bool') === 0 && yes('NAV HAS NAV:' + rx) && yes('NAV HAS LOCALIZER:' + rx);
        const captured = localizer && ap('APPROACH CAPTURED');
        const armed = localizer && !captured && (ap('APPROACH HOLD') || ap('APPROACH ARM'));
        const issue = dual ? catIssue(read) : '';
        const category = dual ? (issue ? 'NO CAT II' : 'CAT II') : localizer ? 'CAT I' : '';
        const code = read('L:RR17_D1_5_ILS_STATUS', 'number');
        const press = read('L:RR17_ILS_TIME', 'number'), now = read('E:SIMULATION TIME', 'seconds');
        const recent = Number.isFinite(press) && Number.isFinite(now) && now >= press && now - press < 10;
        return { rx, localizer, captured, armed, category, issue, code, notice: (recent && status[code]) || '' };
    }

    // MSFS only. APPR requests a native receiver handoff, never vertical guidance.
    const difference = (a, b) => Math.abs(((a - b + 900) % 360) - 180);
    function target(s, x, app) {
        var _a, _b, _c, _d, _e, _f, _g, _h, _j;
        const { plan: p, airport, index: i } = x;
        if (!((_a = airport === null || airport === void 0 ? void 0 : airport.icaoStruct) === null || _a === void 0 ? void 0 : _a.ident) ||
            !p.destinationAirportIcao ||
            !s.ICAO.valueEquals(airport.icaoStruct, p.destinationAirportIcao) ||
            i !== p.activeLateralLeg ||
            i < 0 ||
            i >= p.length)
            return null;
        const seg = p.getSegment(p.getSegmentIndex(i));
        if ((seg === null || seg === void 0 ? void 0 : seg.segmentType) !== s.FlightPlanSegmentType.Approach || i < seg.offset)
            return null;
        // Don't use the SDK's fallback frequency lookup by substring.
        const rw = s.RunwayUtils.matchOneWayRunway(airport, app.runwayNumber, app.runwayDesignator);
        const mhz = (_b = rw === null || rw === void 0 ? void 0 : rw.ilsFrequency) === null || _b === void 0 ? void 0 : _b.freqMHz;
        const hz = Math.round(mhz * 1e6);
        if (!Number.isFinite(mhz) ||
            !(hz >= 108100000 && hz <= 111950000 && hz % 50000 === 0 && Math.floor(hz / 100000) % 2 === 1) ||
            ![rw.course, rw.latitude, rw.longitude].every(Number.isFinite))
            return null;
        const faf = (_d = (_c = app.finalLegs) === null || _c === void 0 ? void 0 : _c.find((l) => l.fixTypeFlags & s.FixTypeFlags.FAF)) === null || _d === void 0 ? void 0 : _d.fixIcaoStruct;
        const end = (_f = (_e = app.finalLegs) === null || _e === void 0 ? void 0 : _e.find((l) => l.fixTypeFlags & s.FixTypeFlags.MAP)) === null || _f === void 0 ? void 0 : _f.fixIcaoStruct;
        if (!(faf === null || faf === void 0 ? void 0 : faf.ident) ||
            (end === null || end === void 0 ? void 0 : end.type) !== 'R' ||
            end.airport !== airport.icaoStruct.ident ||
            end.ident !== 'RW' + rw.designation)
            return null;
        // Only a continuous final to the actual selected runway. Require the
        // pilot to retry if a leg sequences while an action is pending.
        let found = false;
        for (let j = i; j < seg.offset + seg.legs.length; j++) {
            const def = p.getLeg(j), l = def.leg;
            if (def.flags & s.LegDefinitionFlags.MissedApproach ||
                ![s.LegType.TF, s.LegType.CF, s.LegType.DF, s.LegType.IF].includes(l.type) ||
                !((_g = l.fixIcaoStruct) === null || _g === void 0 ? void 0 : _g.ident) ||
                !Number.isFinite((_h = def.calculated) === null || _h === void 0 ? void 0 : _h.distanceWithTransitions))
                return null;
            if (s.ICAO.valueEquals(l.fixIcaoStruct, faf))
                found = true;
            if (l.fixIcaoStruct.type === 'R') {
                if (!found || !s.ICAO.valueEquals(l.fixIcaoStruct, end))
                    return null;
                const pos = new s.GeoPoint(x.lat, x.lon);
                return {
                    hz,
                    course: rw.course,
                    bearing: pos.bearingTo(rw.latitude, rw.longitude),
                    ident: (_j = rw.ilsFrequency.icaoStruct) === null || _j === void 0 ? void 0 : _j.ident,
                };
            }
        }
        return null;
    }
    function createIls(s, read, write, send) {
        const key = (k) => finite('L:RR17_ILS_' + k, 'number');
        const yes = (k) => Number(read(k, 'Bool')) === 1;
        const finite = (k, u) => {
            const v = read(k, u);
            return Number.isFinite(v) ? v : NaN;
        };
        const gps = () => {
            const v = read('GPS DRIVES NAV1', 'Bool');
            return typeof v === 'boolean' ? +v : v;
        };
        const armed = () => yes('AUTOPILOT APPROACH ARM') ||
            yes('AUTOPILOT APPROACH HOLD') ||
            yes('AUTOPILOT GLIDESLOPE ARM') ||
            yes('AUTOPILOT GLIDESLOPE ACTIVE');
        const freq = (n) => Math.round(finite('NAV ACTIVE FREQUENCY:' + n, 'Hz'));
        const obs = (n) => finite('NAV OBS:' + n, 'degrees');
        let seen = key('PRESS'), shown = -1, plan = -1, until = 0;
        let pending = null;
        function show(status) {
            if (shown !== status)
                write('ILS_STATUS', (shown = status));
        }
        function route(value) {
            if (plan !== value)
                write('ILS_PLAN', (plan = value));
        }
        function reset() {
            pending = null;
            seen = key('PRESS');
            route(0);
            show(0);
        }
        // All commands are sent inline, once per stage. Delayed promises never
        // issue a follow-up event, even after a cancellation or a new press.
        function event(q, name, value) {
            const result = send(name, value);
            if (result === null || result === void 0 ? void 0 : result.catch)
                result.catch(() => {
                    q.failed = true;
                });
        }
        function step(x) {
            var _a, _b, _c;
            const now = x.now;
            const stop = (status) => {
                pending = null;
                until = now + 5000;
                show(status);
            };
            const app = (_b = (_a = x.airport) === null || _a === void 0 ? void 0 : _a.approaches) === null || _b === void 0 ? void 0 : _b[(_c = x.plan.procedureDetails) === null || _c === void 0 ? void 0 : _c.approachIndex];
            route(+((app === null || app === void 0 ? void 0 : app.approachType) === 4));
            const press = key('PRESS'), delta = (press - seen + 65536) % 65536;
            seen = press;
            if (!plan) {
                if (pending || shown !== 0)
                    stop(0);
                return;
            }
            if (!pending && delta === 0) {
                if ((shown === 7 && (!armed() || gps())) || now >= until)
                    show(0);
                return;
            }
            const sim = finite('E:SIMULATION TIME', 'seconds');
            const cat = yes('L:RR17_CAT_II');
            if (!Number.isInteger(delta) || ![0, 1].includes(gps()))
                return stop(8);
            if (delta) {
                const age = sim - key('TIME');
                if (pending ||
                    delta !== 1 ||
                    !(age >= 0 && age < 1.5) ||
                    !x.serial ||
                    key('SERIALHI') * 1e6 + key('SERIAL') !== x.serial ||
                    key('CAT') !== +cat ||
                    key('LEG') !== x.index + 1)
                    return stop(8);
            }
            if (pending &&
                (pending.failed ||
                    cat !== pending.cat ||
                    x.serial !== pending.serial ||
                    x.index !== pending.leg ||
                    !(sim >= pending.time && sim - pending.time <= 10) ||
                    !(now >= pending.last && now - pending.last <= 1200)))
                return stop(8);
            if (x.changing ||
                !x.owns ||
                !x.good ||
                x.suspended ||
                ![x.lat, x.lon, x.track, x.agl, x.gs, x.xtk, now].every(Number.isFinite))
                return stop(2);
            if (!yes('AUTOPILOT MASTER') ||
                yes('AUTOPILOT HEADING LOCK') ||
                yes('AUTOPILOT BACKCOURSE HOLD') ||
                yes('SIM ON GROUND') ||
                x.agl <= 0 ||
                x.gs < 40 ||
                read('AUTOPILOT NAV SELECTED', 'number') !== 1 ||
                ((pending === null || pending === void 0 ? void 0 : pending.stage) !== 'apr' && armed()))
                return stop(3);
            if ((pending === null || pending === void 0 ? void 0 : pending.stage) === 'apr') {
                if (gps())
                    return stop(8);
                if (armed())
                    return stop(7);
            }
            else if ((pending === null || pending === void 0 ? void 0 : pending.stage) !== 'source' && !gps())
                return stop(8);
            if (!yes('AUTOPILOT NAV1 LOCK'))
                return stop(3);
            const path = target(s, x, app);
            if (!path || !Number.isFinite(path.bearing) || (pending && path.hz !== pending.hz))
                return stop(2);
            const { hz, course, bearing } = path;
            if (!(difference(x.track, course) <= 30 && difference(course, bearing) <= 20 && Math.abs(x.xtk) <= 1))
                return stop(9);
            if (!pending) {
                const radios = (cat ? [1, 2] : [1]).map((n) => ({ n, freq: freq(n), obs: obs(n) }));
                if (radios.some((r) => !(r.freq >= 108000000 && r.freq <= 117950000 && r.obs >= 0 && r.obs <= 360)))
                    return stop(4);
                pending = {
                    stage: 'tune',
                    serial: x.serial,
                    leg: x.index,
                    cat,
                    hz,
                    time: sim,
                    last: now,
                    issued: now,
                    radios,
                    failed: false,
                };
                show(1);
                for (const r of radios)
                    if (r.freq !== hz)
                        event(pending, 'NAV' + r.n + '_RADIO_SET_HZ', hz);
                return;
            }
            const q = pending;
            q.last = now;
            if (now - q.issued > 2500)
                return stop(q.stage === 'source' || q.stage === 'apr' ? 6 : 4);
            const advance = (stage) => {
                q.stage = stage;
                q.issued = now;
            };
            let waiting = false;
            for (const r of q.radios) {
                const f = freq(r.n), o = obs(r.n);
                if (!Number.isFinite(f) || !Number.isFinite(o))
                    return stop(4);
                if (f !== hz) {
                    if (q.stage !== 'tune' || f !== r.freq)
                        return stop(8);
                    waiting = true;
                }
                else
                    r.freq = f;
                if (q.course === undefined || difference(o, q.course) > 0.51) {
                    if (o !== r.obs || (q.course !== undefined && q.stage !== 'obs'))
                        return stop(8);
                    if (q.course !== undefined)
                        waiting = true;
                }
                else
                    r.obs = o;
            }
            if (waiting)
                return;
            if (q.stage === 'tune')
                advance('signal');
            const mag = finite('MAGVAR', 'degrees');
            let received;
            for (const { n } of q.radios) {
                // C2SDK's NavProcessor receives NAV LOCALIZER as a raw radian angle.
                const raw = finite('NAV LOCALIZER:' + n, 'number');
                const degrees = (raw * 180) / Math.PI;
                if ((path.ident &&
                    String(read('NAV IDENT:' + n, 'string') || '')
                        .trim()
                        .toUpperCase() !== path.ident) ||
                    !yes('NAV HAS NAV:' + n) ||
                    !yes('NAV HAS LOCALIZER:' + n) ||
                    !yes('NAV HAS GLIDE SLOPE:' + n) ||
                    !(finite('NAV SIGNAL:' + n, 'number') > 0 &&
                        Math.abs(raw) <= 2 * Math.PI &&
                        difference(degrees + mag, course) <= 5 &&
                        Math.abs(finite('NAV CDI:' + n, 'number')) < 127)) {
                    if (q.stage === 'signal')
                        return;
                    return stop(4);
                }
                const error = finite('NAV GLIDE SLOPE ERROR:' + n, 'degrees');
                if (!(error >= -1.5 && error <= 0.05))
                    return stop(9);
                const obsTarget = Math.round(degrees + 360) % 360;
                if ((received !== undefined && received !== obsTarget) ||
                    (q.course !== undefined && q.course !== obsTarget))
                    return stop(4);
                received = obsTarget;
            }
            if (q.stage === 'signal') {
                if (received === undefined)
                    return stop(4);
                q.course = received;
                advance('obs');
                for (const r of q.radios)
                    if (difference(r.obs, received) > 0.51)
                        event(q, 'VOR' + r.n + '_SET', received);
                return;
            }
            if (cat && catIssue(read))
                return stop(5);
            if (q.stage === 'obs') {
                advance('source');
                event(q, 'TOGGLE_GPS_DRIVES_NAV1', 0);
            }
            else if (q.stage === 'source' && !gps()) {
                advance('apr');
                event(q, 'AP_APR_HOLD_ON', 0);
            }
        }
        reset();
        return {
            reset,
            update(x) {
                try {
                    step(x);
                }
                catch (_a) {
                    pending = null;
                    until = x.now + 5000;
                    show(2);
                }
            },
        };
    }

    // Indexed messages shared through RR17_D1_5_VNOTICE. Zero clears a refusal.
    const vnavNotices = [
        '', 'NO FPL', 'CHECK VNAV', 'CHECK NAV', 'CHECK AP', 'AP MODE',
        'LOWER ALT', 'SET ALT', 'NO AT ALT', 'CHECK PATH', 'BELOW PATH',
        'STEEP PATH', 'GP ACTIVE', 'CHECK MOD', 'VNAV OFF', 'PLAN CHG',
    ];
    function vnavRefusal(message) {
        switch (message) {
            case 'CHECK GPS NAV': return 3;
            case 'CHECK AP AIRBORNE': return 4;
            case 'CHECK AP MODE': return 5;
            case 'SET LOWER ALT': return 6;
            case 'SET ALT SEL': return 7;
            case 'NO AT CONSTRAINT': return 8;
            case 'CHECK PATH':
            case 'CHECK GUIDANCE': return 9;
            case 'BELOW PATH': return 10;
            case 'PATH TOO STEEP': return 11;
            case 'GP ACTIVE': return 12;
            case 'CHECK MOD': return 13;
            default: return 2;
        }
    }

    const angleDiff = (a, b) => Math.abs(((a - b + 540) % 360) - 180);
    // WTLine can replace the runway leg with a generated TF with verticalAngle=0.
    // Read the actual angle and threshold crossing altitude from that same runway
    // in the selected facility. Never assume a standard angle on an unknown path.
    function finalPath(s, x, app) {
        var _a, _b, _c, _d, _e;
        const { plan: p, index: i } = x;
        if (!x.owns ||
            !x.good ||
            !app ||
            app.approachType !== 10 ||
            ![x.alt, x.agl, x.gs, x.lat, x.lon, x.track, x.xtk, x.remaining].every(Number.isFinite) ||
            x.remaining < 0 ||
            Math.abs(x.xtk) > 1 ||
            x.gs < 40 ||
            Math.abs(x.lat) > 90 ||
            Math.abs(x.lon) > 180)
            return null;
        const seg = p.getSegment(p.getSegmentIndex(i));
        if (!seg || seg.segmentType !== s.FlightPlanSegmentType.Approach)
            return null;
        const legs = app.finalLegs || [];
        const faf = legs.find((l) => l.fixTypeFlags & s.FixTypeFlags.FAF);
        const end = legs.find((l) => { var _a; return ((_a = l.fixIcaoStruct) === null || _a === void 0 ? void 0 : _a.type) === 'R' && l.fixTypeFlags & s.FixTypeFlags.MAP; });
        if (!((_a = faf === null || faf === void 0 ? void 0 : faf.fixIcaoStruct) === null || _a === void 0 ? void 0 : _a.ident) ||
            !((_b = end === null || end === void 0 ? void 0 : end.fixIcaoStruct) === null || _b === void 0 ? void 0 : _b.ident) ||
            ![s.AltitudeRestrictionType.At, s.AltitudeRestrictionType.AtOrAbove].includes(end.altDesc) ||
            !Number.isFinite(end.altitude1) ||
            !Number.isFinite(end.verticalAngle))
            return null;
        const angle = 360 - end.verticalAngle;
        if (angle < 1 || angle > 6)
            return null;
        let f = -1, r = -1;
        for (let j = seg.offset; j < seg.offset + seg.legs.length; j++) {
            const l = p.getLeg(j);
            if (l.flags & s.LegDefinitionFlags.MissedApproach)
                break;
            if (s.ICAO.valueEquals(l.leg.fixIcaoStruct, faf.fixIcaoStruct))
                f = j;
            if (((_c = l.leg.fixIcaoStruct) === null || _c === void 0 ? void 0 : _c.type) === 'R' && l.leg.fixIcaoStruct.ident === end.fixIcaoStruct.ident) {
                r = j;
                break;
            }
        }
        if (f < 0 || r <= f || i > r || i < seg.offset)
            return null;
        // LNavComputer suspends sequencing on entry to the last leg. A
        // final runway remains trackable all the way to its MAP. No other
        // suspension (hold, vector, discontinuity) is eligible.
        if (x.suspended && !(i === r && r === p.length - 1))
            return null;
        const runway = p.getLeg(r), c = runway.calculated;
        if (!c ||
            ![c.endLat, c.endLon].every(Number.isFinite) ||
            (end.fixIcaoStruct.airport && end.fixIcaoStruct.airport !== ((_d = x.airport.icaoStruct) === null || _d === void 0 ? void 0 : _d.ident)))
            return null;
        let meters = x.remaining * 1852, afterFaf = 0;
        for (let j = Math.min(i, f); j <= r; j++) {
            const l = p.getLeg(j), d = (_e = l.calculated) === null || _e === void 0 ? void 0 : _e.distanceWithTransitions;
            if (!Number.isFinite(d) ||
                d < 0 ||
                l.flags & s.LegDefinitionFlags.MissedApproach ||
                ![s.LegType.TF, s.LegType.IF, s.LegType.DF, s.LegType.CF, s.LegType.RF, s.LegType.AF].includes(l.leg.type))
                return null;
            if (j > i)
                meters += d;
            if (j > f)
                afterFaf += d;
        }
        if (!(meters > 0 && meters <= 30 * 1852 && afterFaf > 0))
            return null;
        const altitude = (d) => (end.altitude1 + s.VNavUtils.altitudeForDistance(angle, d)) / 0.3048;
        const deviation = altitude(meters) - x.alt;
        const scale = Math.max(49, Math.min(492, s.VNavUtils.altitudeForDistance(0.7, meters) / 0.3048));
        const vs = s.VNavUtils.getVerticalSpeedFromFpa(-angle, x.gs);
        const pos = new s.GeoPoint(x.lat, x.lon);
        const bearing = pos.bearingTo(c.endLat, c.endLon);
        const straight = s.UnitType.GA_RADIAN.convertTo(pos.distance(c.endLat, c.endLon), s.UnitType.METER);
        const final = i >= f;
        const aligned = final &&
            Math.abs(x.xtk) < 0.25 &&
            angleDiff(x.track, bearing) < 15 &&
            Math.abs(straight - meters) < 0.4 * 1852;
        const crossing = altitude(afterFaf);
        // Use the stricter of the procedure and any edited crossing. Allow
        // rounding of published runway coordinates to within a few feet.
        const v = s.AltitudeRestrictionType;
        const constraints = [faf, p.getLeg(f).verticalData];
        for (const z of constraints) {
            if (!z || z.altDesc === v.Unused)
                continue;
            const a = z.altitude1 / 0.3048;
            if (!Number.isFinite(a))
                return null;
            if (z.altDesc === v.At && Math.abs(crossing - a) > 15)
                return null;
            if (z.altDesc === v.AtOrAbove && crossing < a - 15)
                return null;
            if (z.altDesc === v.AtOrBelow && crossing > a + 15)
                return null;
            if (z.altDesc === v.Between) {
                const b = z.altitude2 / 0.3048;
                if (!Number.isFinite(b) || crossing < Math.min(a, b) - 15 || crossing > Math.max(a, b) + 15)
                    return null;
            }
        }
        if (![crossing, deviation, vs, scale].every(Number.isFinite))
            return null;
        return { angle, meters, deviation, scale, vs, aligned, final, faf: f, crossing };
    }
    function createGlidepath(s, read, write, pub, send, vertical) {
        const press = () => read('L:RR17_GP_PRESS', 'number');
        let sampleTime = 0;
        let path = null, hadPath = false, routed = false;
        let seen = press(), state = 0, serial = 0, engaging = false, requestedAt = 0, lastSent = 0, rate = null, lastUpdate = -Infinity, alertUntil = 0, epoch = 0, selected = 0;
        const yes = (k) => !!read(k, 'Bool');
        const ap = (k) => yes('AUTOPILOT ' + k);
        const setpoint = () => read('AUTOPILOT VERTICAL HOLD VAR', 'feet per minute');
        const active = () => state === 1 || state === 2;
        const status = (n) => {
            state = n;
            write('GP_STATE', n);
        };
        function publish(g, rnav, now) {
            // GPS synchronizer contract: deviation and scale in feet, distance in
            // feet, angle in degrees, required vertical speed in ft/min.
            pub('gp_fpa', (g === null || g === void 0 ? void 0 : g.angle) || 0);
            pub('gp_distance', g ? g.meters / 0.3048 : 0);
            pub('gp_vertical_deviation', (g === null || g === void 0 ? void 0 : g.deviation) || 0);
            pub('gp_gsi_scaling', (g === null || g === void 0 ? void 0 : g.scale) || 0);
            pub('gp_required_vs', (g === null || g === void 0 ? void 0 : g.vs) || 0);
            pub('gp_available', !!g);
            write('GP_RNAV', +rnav);
            write('GP_VALID', +!!g);
            write('GP_DEV', (g === null || g === void 0 ? void 0 : g.deviation) || 0);
            write('GP_SCALE', (g === null || g === void 0 ? void 0 : g.scale) || 0);
            lastUpdate = now;
            hadPath = !!g;
            routed = rnav;
        }
        function command(k, v) {
            const key = epoch;
            const fail = () => {
                if (epoch === key && active())
                    stop(3, false);
            };
            try {
                Promise.resolve(send(k, v)).catch(fail);
            }
            catch (_) {
                fail();
            }
        }
        function stop(n, level) {
            // Remove our last rate only while it is still ours. Never override a
            // pilot disconnect, different setpoint, AP mode change or a native ILS.
            const ours = level &&
                rate !== null &&
                ap('MASTER') &&
                ap('VERTICAL HOLD') &&
                !ap('ALTITUDE LOCK') &&
                !yes('SIM ON GROUND') &&
                !ap('GLIDESLOPE ARM') &&
                !ap('GLIDESLOPE ACTIVE') &&
                !ap('APPROACH HOLD') &&
                !ap('FLIGHT LEVEL CHANGE') &&
                Math.abs(setpoint() - rate) <= 60;
            ++epoch;
            engaging = false;
            rate = null;
            alertUntil = sampleTime + 6000;
            status(n);
            if (ours) {
                const id = epoch;
                const failed = () => {
                    if (epoch === id)
                        status(3);
                };
                try {
                    Promise.resolve(send('AP_VS_VAR_SET_ENGLISH', 0)).catch(failed);
                }
                catch (_) {
                    failed();
                }
            }
        }
        function reset() {
            if (active())
                stop(3, true);
            else
                status(0);
            path = null;
            seen = press();
            publish(null, false, -Infinity);
        }
        function update(x) {
            var _a, _b;
            const { plan: p, index: i, now } = x;
            sampleTime = now;
            const app = (_b = (_a = x.airport) === null || _a === void 0 ? void 0 : _a.approaches) === null || _b === void 0 ? void 0 : _b[p.procedureDetails.approachIndex];
            const rnav = (app === null || app === void 0 ? void 0 : app.approachType) === 10;
            const g = (path = finalPath(s, x, app));
            if (!!g !== hadPath ||
                routed !== rnav ||
                now < lastUpdate ||
                (g && now - lastUpdate >= 100) ||
                press() !== seen)
                publish(g, rnav, now);
            const token = press();
            const locked = ap('MASTER') &&
                ap('NAV1 LOCK') &&
                yes('GPS DRIVES NAV1') &&
                !yes('SIM ON GROUND') &&
                !ap('HEADING LOCK') &&
                !ap('APPROACH HOLD') &&
                !ap('GLIDESLOPE ARM') &&
                !ap('GLIDESLOPE ACTIVE') &&
                !ap('FLIGHT LEVEL CHANGE');
            const selection = read('AUTOPILOT ALTITUDE LOCK VAR', 'feet');
            if (!active() && state === 3 && now > alertUntil)
                status(0);
            if (state === 4 && (!rnav || x.serial !== serial || x.agl > 1300))
                status(0);
            if (token !== seen) {
                seen = token;
                const age = read('E:SIMULATION TIME', 'seconds') - read('L:RR17_GP_TIME', 'number');
                if (!(age >= -0.1 && age < 1.5))
                    return;
                if (active()) {
                    stop(0, true);
                    return;
                }
                if (!g ||
                    !locked ||
                    x.changing ||
                    !Number.isFinite(selection) ||
                    x.agl <= 1000 ||
                    x.gs < 60 ||
                    x.gs > 300 ||
                    (g.final && g.deviation < -100)) {
                    stop(3, false);
                    return;
                }
                ++epoch;
                serial = x.serial;
                selected = selection;
                status(1);
            }
            if (!active())
                return;
            if (!locked ||
                x.changing ||
                x.serial !== serial ||
                !Number.isFinite(selection) ||
                Math.abs(selected - selection) > 1 ||
                !g ||
                x.gs < 60 ||
                x.gs > 300) {
                stop(3, true);
                return;
            }
            if (x.agl <= 1000) {
                stop(4, true);
                return;
            }
            if (!engaging && state === 1) {
                if (!g.final)
                    return;
                if (g.deviation < -100 || g.meters < 0.5 * 1852) {
                    stop(3, false);
                    return;
                }
                // Capture from below, in the guarded +45/-15 ft capture band.
                if (!g.aligned || g.deviation > 45 || g.deviation < -15)
                    return;
                if (!ap('VERTICAL HOLD') && !ap('ALTITUDE LOCK'))
                    return;
                vertical.stop(0, true);
                engaging = true;
                requestedAt = now;
                if (!ap('VERTICAL HOLD')) {
                    command('AP_PANEL_VS_ON', 1);
                    return;
                }
            }
            if (!g.aligned || Math.abs(g.deviation) > 200) {
                stop(3, true);
                return;
            }
            if (!ap('VERTICAL HOLD')) {
                if (state === 2 || now - requestedAt > 2200)
                    stop(3, false);
                return;
            }
            const feedback = setpoint();
            if (rate === null && !Number.isFinite(feedback)) {
                stop(3, false);
                return;
            }
            if (rate !== null && (!Number.isFinite(feedback) || Math.abs(feedback - rate) > 60)) {
                if (now - lastSent > 900)
                    stop(3, false);
                return;
            }
            if (engaging && rate !== null && now - lastSent >= 200) {
                engaging = false;
                status(2);
            }
            // Native MSFS VS is the servo. Follow the published slope plus a bounded
            // correction for actual displacement. No scripted pilot inputs or teleport.
            const desired = Math.round(Math.max(-1800, Math.min(-100, g.vs + Math.max(-400, Math.min(400, 4 * g.deviation)))) / 100) * 100;
            if (rate === null || (now - lastSent >= 800 && rate !== desired)) {
                rate = desired;
                lastSent = now;
                command('AP_VS_VAR_SET_ENGLISH', desired);
            }
        }
        status(0);
        write('GP_RNAV', 0);
        write('GP_VALID', 0);
        return {
            update,
            reset,
            active,
            runwayTracked: () => !!path && path.final && path.aligned,
            fafTarget: (leg) => (path && path.faf === leg ? Math.floor(path.crossing) : null),
            tracking: () => state === 2 || engaging,
            state: () => state,
        };
    }

    // MSFS AUTO VS. remainingNM is only the active leg's remaining track distance.
    // Work backwards from the selected exact constraint to reject unreachable paths,
    // then aim for it without leaving any intervening altitude window.
    function arrivalRate(p, start, finish, remainingNM, altitudeFeet, speedKnots, targetFeet, sdk) {
        var _a;
        if (!p ||
            !Number.isInteger(start) ||
            !Number.isInteger(finish) ||
            start < 0 ||
            finish < start ||
            finish >= p.length ||
            ![remainingNM, altitudeFeet, speedKnots, targetFeet].every(Number.isFinite) ||
            remainingNM < 0 ||
            speedKnots <= 0)
            return NaN;
        const v = sdk.AltitudeRestrictionType;
        const windows = [];
        let nm = remainingNM;
        for (let j = start; j <= finish; j++) {
            const a = p.getLeg(j);
            if (!a)
                return NaN;
            if (j > start) {
                const meters = (_a = a.calculated) === null || _a === void 0 ? void 0 : _a.distanceWithTransitions;
                if (!Number.isFinite(meters) || meters < 0)
                    return NaN;
                nm += meters / 1852;
            }
            const z = a.verticalData;
            if (j < finish && (!z || z.altDesc === v.Unused))
                continue;
            if (!z || !Number.isFinite(z.altitude1))
                return NaN;
            const ft = Math.round(z.altitude1 / 0.3048);
            if (j === finish && (z.altDesc !== v.At || ft !== targetFeet))
                return NaN;
            let low = ft, high = ft;
            if (z.altDesc === v.AtOrAbove)
                high = Infinity;
            else if (z.altDesc === v.AtOrBelow)
                low = -Infinity;
            else if (z.altDesc === v.Between) {
                if (!Number.isFinite(z.altitude2))
                    return NaN;
                const other = Math.round(z.altitude2 / 0.3048);
                low = Math.min(ft, other);
                high = Math.max(ft, other);
            }
            else if (z.altDesc !== v.At)
                return NaN;
            windows.push({ minutes: (nm * 60) / speedKnots, low, high });
        }
        const end = windows[windows.length - 1];
        if (!end || !Number.isFinite(end.minutes) || end.minutes <= 0)
            return NaN;
        // Match the existing controller's direction and 3000 fpm ceiling.
        const minRate = targetFeet < altitudeFeet ? -3000 : 0, maxRate = targetFeet > altitudeFeet ? 3000 : 0;
        for (let j = windows.length - 2; j >= 0; j--) {
            const curr = windows[j], next = windows[j + 1], dt = next.minutes - curr.minutes;
            curr.low = Math.max(curr.low, next.low - maxRate * dt);
            curr.high = Math.min(curr.high, next.high - minRate * dt);
            if (curr.low > curr.high + 1e-6)
                return NaN;
        }
        let low = minRate, high = maxRate, desired = (targetFeet - altitudeFeet) / end.minutes;
        for (let j = 0; j < windows.length; j++) {
            const w = windows[j];
            if (!w.minutes) {
                if (altitudeFeet < w.low || altitudeFeet > w.high)
                    return NaN;
                continue;
            }
            const floor = (w.low - altitudeFeet) / w.minutes, ceiling = (w.high - altitudeFeet) / w.minutes;
            if (floor > high + 1e-6 || ceiling < low - 1e-6) {
                // A change of rate at an earlier fix is required. The backward pass
                // ensures an allowed continuation from that fix.
                if (j === 0)
                    return NaN;
                desired = floor > high ? high : low;
                break;
            }
            if (j < windows.length - 1) {
                low = Math.max(low, floor);
                high = Math.min(high, ceiling);
            }
        }
        const aim = Math.max(low, Math.min(high, desired));
        // Do not let AUTO VS rounding push a crossing outside the feasible range.
        const rounded = Math.sign(aim) * 100 * Math.round(Math.abs(aim) / 100);
        if (rounded < low && Math.ceil(low / 100) * 100 <= high)
            return Math.ceil(low / 100) * 100;
        if (rounded > high && Math.floor(high / 100) * 100 >= low)
            return Math.floor(high / 100) * 100;
        return Math.max(low, Math.min(high, Math.round(aim))) || 0;
    }

    function approachDescent(x) {
        if (!x.ap || !x.nav)
            return { status: 'PILOT', rate: 0 };
        if (![x.altitude, x.selected, x.agl, x.xtk, x.distance, x.target, x.speed].every(Number.isFinite) ||
            x.speed < 60 ||
            x.distance < 0 ||
            Math.abs(x.xtk) > 0.8)
            return { status: 'CHECK GUIDANCE', rate: 0 };
        if (x.agl <= 1000 || x.altitude <= x.selected + 50)
            return { status: 'HANDOFF', rate: 0 };
        // Guide toward the runway elevation on final. The selected altitude is a stop, not a runway waypoint.
        const delta = x.altitude - (x.runway ? x.target : Math.max(x.selected, x.target));
        const rate = -100 * Math.round((Math.max(0, delta) * x.speed) / (6000 * Math.max(0.25, x.distance)));
        return { status: 'TRACK', rate: Math.max(-1800, rate) || 0 };
    }
    // Published altitude windows apply at the fix. Leave a small margin at a lower bound.
    // Never infer a path past a manual vector, hold, discontinuity or missed approach.
    function rnavConstraint(p, i, airports, s) {
        const details = p.procedureDetails, dest = airports && airports[1];
        const app = dest && details && dest.approaches[details.approachIndex];
        if (!app ||
            app.approachType !== 10 ||
            p.getSegment(p.getSegmentIndex(i)).segmentType !== s.FlightPlanSegmentType.Approach)
            return;
        const v = s.AltitudeRestrictionType;
        let extra = 0;
        for (let j = i; j < p.length; j++) {
            const l = p.getLeg(j), a = l.leg;
            if ((l.flags & s.LegDefinitionFlags.MissedApproach) !== 0 ||
                [
                    s.LegType.Discontinuity,
                    s.LegType.ThruDiscontinuity,
                    s.LegType.HM,
                    s.LegType.HA,
                    s.LegType.HF,
                    s.LegType.VM,
                    s.LegType.FM,
                ].includes(a.type))
                return;
            if (j > i) {
                if (!l.calculated || !Number.isFinite(l.calculated.distanceWithTransitions))
                    return;
                extra += l.calculated.distanceWithTransitions / 1852;
            }
            const runway = a.fixIcaoStruct && a.fixIcaoStruct.type === 'R';
            const z = l.verticalData && l.verticalData.altDesc ? l.verticalData : a;
            if (!runway && z.altDesc === v.Unused)
                continue;
            if (!runway && z.altDesc !== v.At && z.altDesc !== v.AtOrAbove)
                return;
            let target = Math.round(z.altitude1 / 0.3048);
            if (!Number.isFinite(target) || (!runway && target <= 0))
                return;
            if (!runway && z.altDesc === v.AtOrAbove)
                target += 120;
            return { target, runway, leg: j, extra, buffered: !runway && z.altDesc === v.AtOrAbove };
        }
    }

    // Simulator-only vertical speed coupling to the next exact altitude constraint.
    // The pilot owns AP master, lateral mode and the altitude selector.
    function d6Vertical(read, write, send) {
        let armed = null, latest = null, reason = 0, capture = 0;
        const yes = (k) => !!read(k, 'Bool'), ap = (k) => yes('AUTOPILOT ' + k);
        const selected = () => read('AUTOPILOT ALTITUDE LOCK VAR', 'feet');
        const setpoint = () => read('AUTOPILOT VERTICAL HOLD VAR', 'feet per minute');
        function status(n) {
            reason = n;
            write('VSTATE', n);
        }
        // Removing the coupling alone leaves MSFS flying the last VS setpoint.
        // Drop only a rate that still belongs to us. GP and ALT capture take over
        // directly, so a zero-rate command must not race those transfers.
        function stop(n, transfer = false) {
            const previous = armed;
            armed = null;
            status(n || 0);
            if (transfer ||
                !previous ||
                previous.rate === null ||
                previous.rate === 0 ||
                !ap('MASTER') ||
                yes('SIM ON GROUND') ||
                !ap('VERTICAL HOLD') ||
                ap('ALTITUDE LOCK') ||
                ap('APPROACH HOLD') ||
                ap('GLIDESLOPE ARM') ||
                ap('GLIDESLOPE ACTIVE') ||
                ap('FLIGHT LEVEL CHANGE'))
                return;
            const feedback = setpoint();
            if (!Number.isFinite(feedback) || Math.abs(feedback - previous.rate) > 60)
                return;
            const failed = () => {
                if (!armed && reason === n)
                    status(5);
            };
            try {
                Promise.resolve(send('AP_VS_VAR_SET_ENGLISH', 0)).catch(failed);
            }
            catch (_) {
                failed();
            }
        }
        function descent(x) {
            return approachDescent({
                altitude: x.alt,
                agl: x.path.agl,
                xtk: x.path.xtk,
                speed: x.gs,
                distance: x.dist,
                selected: selected(),
                target: x.target,
                runway: x.path.runway,
                ap: ap('MASTER'),
                nav: ap('NAV1 LOCK') && yes('GPS DRIVES NAV1'),
            });
        }
        function check(x) {
            if (!x || !x.good || !x.owns || x.suspended || !yes('GPS DRIVES NAV1') || !ap('NAV1 LOCK'))
                return 'CHECK GPS NAV';
            if (yes('SIM ON GROUND') || !ap('MASTER') || !Number.isFinite(x.gs) || x.gs < 60)
                return 'CHECK AP AIRBORNE';
            if (ap('APPROACH HOLD') || ap('GLIDESLOPE ARM') || ap('GLIDESLOPE ACTIVE') || ap('FLIGHT LEVEL CHANGE'))
                return 'CHECK AP MODE';
            if (x.path) {
                if (!Number.isFinite(selected()) || selected() >= x.alt - 50)
                    return 'SET LOWER ALT';
                if (descent(x).status !== 'TRACK')
                    return 'CHECK GUIDANCE';
                return '';
            }
            if (!x.target || ![x.alt, x.vs, x.dist, x.target].every(Number.isFinite))
                return 'NO AT CONSTRAINT';
            if (!Number.isFinite(selected()) || Math.abs(selected() - x.target) > 50)
                return 'SET ALT SEL';
            return '';
        }
        function command(k, v) {
            const token = armed;
            try {
                Promise.resolve(send(k, v)).catch(() => {
                    if (token && token === armed)
                        stop(5);
                });
            }
            catch (e) {
                stop(5);
                throw e;
            }
        }
        function arm(now) {
            const x = latest, err = check(x);
            if (!x || err)
                throw Error(err);
            if (armed)
                throw Error('ALREADY ACTIVE');
            if (now - x.now > 1200 ||
                now < x.now ||
                x.dist < 0.5 ||
                (!x.path && (Math.abs(x.alt - x.target) < 100 || !x.vs)))
                throw Error('CHECK PATH');
            if (x.path && x.alt < x.target - 50)
                throw Error('BELOW PATH');
            if (Math.abs(x.vs) > 3000)
                throw Error('PATH TOO STEEP');
            armed = {
                floor: x.path ? selected() : undefined,
                target: x.target,
                serial: x.serial,
                leg: x.leg,
                direction: Math.sign(x.target - x.alt),
                start: now,
                sent: 0,
                rate: null,
            };
            status(1);
            if (!ap('VERTICAL HOLD'))
                command('AP_PANEL_VS_ON', 1);
        }
        function tick(x) {
            latest = x;
            if (!armed) {
                if (reason === 6) {
                    if (ap('ALTITUDE LOCK') && !ap('VERTICAL HOLD'))
                        status(3);
                    else if (x.now - capture > 2200)
                        status(5);
                }
                else if (reason === 3 && !ap('ALTITUDE LOCK'))
                    status(0);
                return;
            }
            const a = armed, t = x.now;
            if (t < a.start ||
                !ap('MASTER') ||
                yes('SIM ON GROUND') ||
                ap('APPROACH HOLD') ||
                ap('GLIDESLOPE ACTIVE') ||
                ap('GLIDESLOPE ARM'))
                return stop(4);
            if (a.floor !== undefined) {
                if (a.serial !== x.serial ||
                    !Number.isFinite(selected()) ||
                    Math.abs(a.floor - selected()) > 1 ||
                    ap('FLIGHT LEVEL CHANGE') ||
                    !ap('NAV1 LOCK') ||
                    !yes('GPS DRIVES NAV1'))
                    return stop(4);
                if (!ap('VERTICAL HOLD')) {
                    if (ap('ALTITUDE LOCK') && Math.abs(x.alt - a.floor) < 100)
                        return stop(3);
                    if (a.rate !== null || t - a.start > 2200)
                        stop(5);
                    return;
                }
                if (a.rate !== null &&
                    t - a.sent > 900 &&
                    (!Number.isFinite(setpoint()) || Math.abs(setpoint() - a.rate) > 60))
                    return stop(4);
                const cue = x.path && x.good && x.owns && !x.suspended ? descent(x) : undefined;
                if (!cue || cue.status !== 'TRACK') {
                    if (cue && cue.status === 'PILOT')
                        return stop(4);
                    return stop(cue && cue.status === 'HANDOFF' ? 7 : 8);
                }
                if (a.rate === null || (t - a.sent >= 1000 && cue.rate !== a.rate)) {
                    command('AP_VS_VAR_SET_ENGLISH', cue.rate);
                    a.rate = cue.rate;
                    a.sent = t;
                }
                if (reason === 1 && t - a.sent >= 250 && Math.abs(setpoint() - cue.rate) <= 60)
                    status(2);
                return;
            }
            const remaining = (a.target - x.alt) * a.direction;
            if (ap('ALTITUDE LOCK') && !ap('VERTICAL HOLD') && Math.abs(remaining) < 100)
                return stop(3);
            if (check(x) || a.serial !== x.serial || x.target !== a.target || x.leg !== a.leg)
                return stop(4);
            if (!ap('VERTICAL HOLD')) {
                if (a.rate !== null || t - a.start > 2200)
                    stop(5);
                return;
            }
            if (a.rate !== null &&
                t - a.sent > 900 &&
                (!Number.isFinite(setpoint()) || Math.abs(setpoint() - a.rate) > 60))
                return stop(4);
            if (remaining <= 35) {
                capture = t;
                command('AP_ALT_HOLD_ON', 1);
                stop(6, true);
                return;
            }
            if (x.dist <= 0.2 || Math.abs(x.vs) > 3300 || Math.sign(x.vs) !== a.direction)
                return stop(4);
            const rate = a.direction * Math.min(3000, Math.max(100, Math.round(Math.abs(x.vs) / 100) * 100));
            if (a.rate === null || (t - a.sent >= 1000 && rate !== a.rate)) {
                command('AP_VS_VAR_SET_ENGLISH', rate);
                a.rate = rate;
                a.sent = t;
            }
            if (reason === 1 && t - a.sent >= 250 && Math.abs(setpoint() - rate) <= 60)
                status(2);
        }
        return { arm, tick, stop, active: () => !!armed };
    }

    function d6Start(h, s, repo) {
        const { bus, planner, fac, fms } = h, read = (n, u) => SimVar.GetSimVarValue(n, u || 'number');
        // Keep the SDK synchronizer isolated when the pilot releases GPS output.
        const output = rrBus(s), out = output.getSubscriber();
        const plans = Object.create(planner);
        plans.onEvent = (k) => out.on(k);
        const pub = (k, v) => {
            bus.pub(k, v, false, true);
            if (owns)
                output.pub(k, v, false, true);
        }, d = Object.create(null), mag = (a) => (a + 720) % 360;
        const sub = bus.getSubscriber(), subs = [];
        for (const k of ['dtk', 'xtk', 'is_tracking', 'is_suspended', 'leg_distance_remaining', 'course_to_steer'])
            subs.push(sub.on('lnav_' + k).handle((v) => (d[k] = v)));
        const ln = new s.LNavComputer(0, bus, planner, undefined, {});
        let gps = null, owns = false, lock = false, last = 0, wp = '', revision = -1, lastTracked = -Infinity;
        const vertical = d6Vertical(read, write, (k, v) => SimVar.SetSimVarValue('K:' + k, 'number', v));
        const ils = createIls(s, read, write, (k, v) => SimVar.SetSimVarValue('K:' + k, 'number', v));
        const gp = createGlidepath(s, read, write, pub, (k, v) => SimVar.SetSimVarValue('K:' + k, 'number', v), vertical);
        write('VSTATE', 0);
        write('GUIDE', 0);
        const active = () => planner.getFlightPlan(0);
        const press = () => read('L:RR17_LNAV_PRESS');
        const wanted = () => read('L:RR17_LNAV_WANT') === 1;
        const clearRequest = () => SimVar.SetSimVarValue('L:RR17_LNAV_WANT', 'number', 0);
        const verticalPress = () => read('L:RR17_VNAV_PRESS');
        let seenVertical = verticalPress();
        let seen = press(), noticeUntil = 0;
        clearRequest();
        write('LNAV', 0);
        write('VNOTICE', 0);
        function release() {
            ils.reset();
            gp.reset();
            vertical.stop(0);
            if (owns)
                SimVar.SetSimVarValue('GPS OVERRIDDEN', 'Bool', false);
            owns = false;
            write('GUIDE', 0);
        }
        function step(now) {
            var _a;
            if (!h.published || !h.alive)
                return;
            if (noticeUntil && now >= noticeUntil) {
                noticeUntil = 0;
                write('LNAV', 0);
            }
            const p = active(), lat = read('PLANE LATITUDE', 'degrees'), lon = read('PLANE LONGITUDE', 'degrees');
            const hdg = read('PLANE HEADING DEGREES TRUE', 'degrees'), v = read('MAGVAR', 'degrees'), alt = read('INDICATED ALTITUDE', 'feet');
            const motion = rrGroundMotion(read('VELOCITY WORLD X', 'knots'), read('VELOCITY WORLD Z', 'knots'), hdg);
            if (!motion || ![lat, lon, hdg, v, alt].every(Number.isFinite))
                return release();
            const gs = motion.gs;
            pub('gps-position', { lat, long: lon, alt: alt * 0.3048 });
            pub('magvar', v);
            pub('ground_speed', gs);
            pub('hdg_deg_true', hdg);
            pub('track_deg_true', motion.track);
            pub('zulu_time', read('E:ZULU TIME', 'seconds'));
            if (!h.editingPlan)
                ln.update();
            const i = p.activeLateralLeg, l = p.tryGetLeg(i), c = l && l.calculated;
            const good = !!(d.is_tracking &&
                c &&
                [d.dtk, d.xtk, d.leg_distance_remaining, c.endLat, c.endLon].every(Number.isFinite));
            // The SDK advances activeLateralLeg before publishing the new leg's
            // distance. Never pair the new runway with the last yards to the FAF.
            // Keep the last coherent outputs only for a short recalculation.
            if (!ln.isAwaitingCalculate && good)
                lastTracked = now;
            if (ln.isAwaitingCalculate &&
                good &&
                now >= lastTracked &&
                now - lastTracked <= 500 &&
                !h.editingPlan &&
                !h.loading &&
                !repo.planInMod.get() &&
                (!gp.active() ||
                    (read('AUTOPILOT MASTER', 'Bool') &&
                        read('AUTOPILOT NAV1 LOCK', 'Bool') &&
                        read('GPS DRIVES NAV1', 'Bool') &&
                        read('RADIO HEIGHT', 'feet') > 1000)))
                return;
            const dis = good ? Math.max(0, d.leg_distance_remaining) : 0;
            let total = dis, target = 0, leg = -1, vs = 0, dist = 0, spd = 0;
            for (let j = i; good && j < p.length; j++) {
                const a = p.getLeg(j), z = a.verticalData;
                if ([
                    s.LegType.Discontinuity,
                    s.LegType.ThruDiscontinuity,
                    s.LegType.HM,
                    s.LegType.VM,
                    s.LegType.FM,
                ].includes(a.leg.type))
                    break;
                if (j > i)
                    total += ((a.calculated && a.calculated.distanceWithTransitions) || 0) / 1852;
                if (!spd && z.speedDesc && z.speedUnit === s.SpeedUnit.IAS)
                    spd = z.speed;
                if (!target && z.altDesc === s.AltitudeRestrictionType.At && z.altitude1 > 0) {
                    leg = j;
                    target = Math.round(z.altitude1 / 0.3048);
                    dist = total;
                    if (total > 0.2 && gs > 30)
                        vs = arrivalRate(p, i, j, dis, alt, gs, target, s);
                }
            }
            const path = good && rnavConstraint(p, i, h.airports, s);
            if (path) {
                leg = path.leg;
                target = path.target;
                dist = dis + path.extra;
                vs = dist > 0.2 ? Math.round(((target - alt) * gs) / dist / 60) : 0;
            }
            if (good) {
                pub('lnavdata_dtk_mag', mag(d.dtk - v));
                pub('lnavdata_xtk', d.xtk);
                pub('lnavdata_waypoint_distance', dis);
                pub('lnavdata_waypoint_bearing_mag', mag(new s.GeoPoint(lat, lon).bearingTo(c.endLat, c.endLon) - v));
                pub('lnavdata_destination_distance', total);
                pub('lnavdata_cdi_scale', 1);
            }
            if (owns && good) {
                output.pub('lnav_course_to_steer', d.course_to_steer, false, true);
                gps.update();
                if (revision !== h.lastSerial) {
                    revision = h.lastSerial;
                    output.pub('fplSegmentChange', {}, false, false);
                    wp = '';
                }
                if (wp !== String(i)) {
                    wp = String(i);
                    output.pub('fplActiveLegChange', {}, false, false);
                }
            }
            if (owns && !good && !ln.isAwaitingCalculate)
                release();
            const agl = read('RADIO HEIGHT', 'feet');
            const sample = {
                plan: p,
                index: i,
                airport: h.airports[1],
                serial: h.lastSerial,
                lat,
                lon,
                alt,
                agl,
                gs,
                track: motion.track,
                remaining: dis,
                xtk: d.xtk,
                good: good && !ln.isAwaitingCalculate,
                suspended: !!d.is_suspended,
                owns,
                now,
                changing: !!(h.editingPlan || h.loading || repo.planInMod.get()),
            };
            gp.update(sample);
            ils.update(Object.assign(Object.assign({}, sample), { changing: sample.changing || !!h.editing || vertical.active() || gp.active() }));
            if (path && path.buffered && gp.active() && !gp.tracking() && vertical.active()) {
                // Remove the advisory +120 ft buffer at the FAF during an armed
                // intercept, while respecting its published minimum altitude.
                const intercept = gp.fafTarget(leg);
                if (intercept !== null && intercept <= target && intercept >= target - 120) {
                    target = intercept;
                    vs = dist > 0.2 ? Math.round(((target - alt) * gs) / dist / 60) : 0;
                }
            }
            vertical.tick({
                now,
                serial: h.lastSerial,
                leg,
                target,
                alt,
                dist,
                vs,
                gs,
                owns,
                good,
                suspended: d.is_suspended,
                path: path ? { runway: !!path.runway, xtk: d.xtk, agl } : undefined,
            });
            if (now - last >= 250 || now < last) {
                last = now;
                const label = good
                    ? String(l.name || l.leg.fixIcaoStruct.ident || '')
                        .toUpperCase()
                        .replace(/[^A-Z0-9]/g, '')
                        .slice(0, 6)
                    : '';
                const next = Array.from(label).reduce((v, ch) => 37 * v + parseInt(ch, 36) + 1, 0);
                const data = {
                    NEXT: next,
                    NEXTDIST: dis,
                    LEG: i + 1,
                    TRACK: +good,
                    SUSP: +!!d.is_suspended,
                    // The SDK suspends on entry to the last leg, even miles before the runway.
                    RW_TRACK: +(!!d.is_suspended &&
                        i === p.length - 1 &&
                        gp.runwayTracked() &&
                        ((_a = l.leg.fixIcaoStruct) === null || _a === void 0 ? void 0 : _a.type) === 'R'),
                    GUIDE: +owns,
                    ALT: target,
                    VS: Number.isFinite(vs) ? vs : 0,
                    DIST: dist,
                    SPD: spd,
                    XTK: good ? d.xtk : 0,
                };
                for (const k of Object.keys(data))
                    write(k, data[k]);
            }
            h.d6Good = good;
        }
        async function preview(rows) {
            await write('MODN', 0);
            if (!rows)
                return;
            for (let i = 0; i < rows.length; i += 24) {
                const batch = [];
                rows.slice(i, i + 24).forEach((point, j) => {
                    const k = 'MOD' + (i + j);
                    batch.push(write(k + 'A', point.lat), write(k + 'B', point.lon), write(k + 'G', +(point.type >= 10)));
                });
                await Promise.all(batch);
            }
            await write('MODREV', (h.revision || 0) + 1);
            await write('MODN', rows.length);
        }
        async function action(op, index, arg) {
            const p = active(), a = h.airports[0], b = h.airports[1], mod = repo.planInMod.get();
            if (op === 13) {
                if (gp.active())
                    gp.reset();
                vertical.stop(0);
                return;
            }
            if (op === 12) {
                if (gp.tracking())
                    throw Error('GP ACTIVE');
                if (mod)
                    throw Error('CHECK MOD');
                vertical.arm(Date.now());
                return;
            }
            if (op === 14) {
                const yes = (k) => !!read(k, 'Bool'), armed = () => yes('AUTOPILOT NAV1 LOCK');
                const token = press(), planSerial = h.lastSerial, initialHeading = yes('AUTOPILOT HEADING LOCK');
                const guard = () => {
                    if (token !== press() ||
                        (arg === 'PANEL' && !wanted()) ||
                        (!initialHeading && yes('AUTOPILOT HEADING LOCK')) ||
                        h.lastSerial !== planSerial)
                        throw Error('CANCELLED');
                    if (!h.alive || !h.d6Good || d.is_suspended || repo.planInMod.get())
                        throw Error('CHECK LEG');
                    if (yes('AUTOPILOT APPROACH HOLD') ||
                        yes('AUTOPILOT GLIDESLOPE ACTIVE') ||
                        yes('AUTOPILOT GLIDESLOPE ARM'))
                        throw Error('APPROACH ACTIVE');
                    if (!yes('AUTOPILOT MASTER'))
                        throw Error('AP MASTER OFF');
                    if (yes('SIM ON GROUND'))
                        throw Error('AIRBORNE ONLY');
                };
                const wait = async (fn, msg) => {
                    for (let n = 0; n < 18; n++) {
                        guard();
                        if (fn())
                            return;
                        await new Promise((ok) => setTimeout(ok, 85));
                    }
                    throw Error(msg);
                };
                const gpsSource = () => yes('GPS DRIVES NAV1');
                const valid = () => {
                    const l = p.tryGetLeg(p.activeLateralLeg), c = l && l.calculated;
                    if (!c ||
                        !l.name ||
                        !owns ||
                        !yes('GPS OVERRIDDEN') ||
                        !yes('GPS IS ACTIVE WAY POINT') ||
                        !yes('GPS IS ACTIVE FLIGHT PLAN'))
                        return false;
                    const id = String(read('GPS WP NEXT ID', 'string') || '')
                        .trim()
                        .toUpperCase();
                    const lat = read('GPS WP NEXT LAT', 'degrees'), lon = read('GPS WP NEXT LON', 'degrees');
                    if (![lat, lon, c.endLat, c.endLon].every(Number.isFinite) ||
                        Math.abs(lat - c.endLat) >= 0.002 ||
                        Math.abs(lon - c.endLon) >= 0.002)
                        return false;
                    if (id)
                        return id === String(l.name).trim().toUpperCase();
                    // Some simulator sessions report an empty identifier while the numeric guidance is valid.
                    const bearing = (read('GPS WP DESIRED TRACK', 'radians') * 180) / Math.PI;
                    const distance = read('GPS WP DISTANCE', 'meters') / 1852;
                    const expected = mag(d.dtk - read('MAGVAR', 'degrees'));
                    return (revision === h.lastSerial &&
                        wp === String(p.activeLateralLeg) &&
                        d.is_tracking &&
                        [expected, bearing, distance, d.leg_distance_remaining].every(Number.isFinite) &&
                        Math.abs(((bearing - expected + 540) % 360) - 180) < 1 &&
                        distance > 0 &&
                        Math.abs(distance - d.leg_distance_remaining) < 0.1);
                };
                guard();
                if (armed() && (!gpsSource() || !owns))
                    throw Error('DISENGAGE NAV');
                if (!owns)
                    await action(6);
                await wait(valid, 'CHECK GPS WP');
                if (!gpsSource()) {
                    if (armed())
                        throw Error('DISENGAGE NAV');
                    await SimVar.SetSimVarValue('K:TOGGLE_GPS_DRIVES_NAV1', 'number', 0);
                    await wait(gpsSource, 'CHECK GPS SOURCE');
                }
                guard();
                if (!valid() || !gpsSource())
                    throw Error('CHECK GPS WP');
                if (!armed())
                    await SimVar.SetSimVarValue('K:AP_NAV1_HOLD_ON', 'number', 0);
                await wait(() => armed() && gpsSource() && valid(), 'NAV UNCONFIRMED');
                return;
            }
            if (op === 6) {
                if (!h.d6Good || d.is_suspended || mod || read('AUTOPILOT APPROACH HOLD', 'Bool'))
                    throw Error('CHECK LEG');
                if (!owns && read('GPS OVERRIDDEN', 'Bool'))
                    throw Error('GPS BUSY');
                if (!gps)
                    gps = new s.GpsSynchronizer(output, plans, fac);
                revision = -1;
                wp = '';
                owns = true;
                last = 0;
                return;
            }
            if (op === 7) {
                if (read('AUTOPILOT NAV1 LOCK', 'Bool') && read('GPS DRIVES NAV1', 'Bool'))
                    throw Error('DISENGAGE NAV');
                release();
                return;
            }
            if (op === 8) {
                if (!d.is_suspended)
                    throw Error('NOT SUSPENDED');
                pub('suspend_sequencing', false);
                return;
            }
            if (op === 4 || op === 5) {
                if (op === 4 && (vertical.active() || gp.active()))
                    throw Error('CANCEL VNAV');
                if (!mod || !h.pending)
                    throw Error('NO MOD');
                await preview(null);
                if (op === 4) {
                    const plan = fms.getPrimaryModFlightPlan();
                    await plan.calculate(0);
                    const rows = geometry(s, plan, a, b);
                    fms.execModFlightPlan();
                    h.path = rows;
                    h.pending = null;
                    await publish(rows, h);
                }
                else {
                    fms.cancelMod();
                    h.pending = null;
                }
            }
            else {
                if (mod)
                    throw Error('EXEC OR CANCEL');
                const l = p.tryGetLeg(index);
                if (op <= 3 && (!l || !l.leg.fixIcaoStruct.ident))
                    throw Error('SELECT FIX');
                const seg = l ? p.getSegmentIndex(index) : 0, j = l ? index - p.getSegment(seg).offset : 0;
                try {
                    if (op === 1) {
                        if (!fms.canDirectTo(seg, j))
                            throw Error('INVALID DTO');
                        fms.createDirectTo(seg, j);
                    }
                    else if (op === 2) {
                        const m = /^(\d{1,3})([LR])$/.exec(arg);
                        if (!m || +m[1] > 360)
                            throw Error('USE 090R');
                        const hold = s.FlightPlan.createLeg({
                            type: s.LegType.HM,
                            fixIcaoStruct: l.leg.fixIcaoStruct,
                            course: +m[1],
                            turnDirection: m[2] === 'L' ? s.LegTurnDirection.Left : s.LegTurnDirection.Right,
                            distanceMinutes: true,
                            distance: 1,
                        });
                        if (!fms.insertHold(seg, j, hold))
                            throw Error('HOLD REFUSED');
                    }
                    else if (op === 3) {
                        const m = /^(\d{2,3})\/(\d{1,5})$/.exec(arg);
                        if (!m || +m[1] < 60 || +m[1] > 450 || +m[2] > 50000)
                            throw Error('USE 220/6000');
                        if (!fms.setUserConstraint(index, {
                            altDesc: s.AltitudeRestrictionType.At,
                            altitude1: +m[2] * 0.3048,
                            speedDesc: s.SpeedRestrictionType.At,
                            speed: +m[1],
                            speedUnit: s.SpeedUnit.IAS,
                        }))
                            throw Error('INVALID FIX');
                    }
                    else if (op >= 9 && op <= 11) {
                        const [name, tr] = arg.split('/'), norm = (x) => String(x || '')
                            .toUpperCase()
                            .replace(/[^A-Z0-9]/g, '');
                        const apt = op === 9 ? a : b, choices = op === 9 ? a.departures : op === 10 ? b.arrivals : b.approaches;
                        const find = (items, test) => {
                            const hits = items.map((x, i) => (test(x) ? i : -1)).filter((i) => i >= 0);
                            if (hits.length !== 1)
                                throw Error(hits.length ? 'AMBIGUOUS' : 'NO PROC MATCH');
                            return hits[0];
                        };
                        const idx = find(choices, (x) => norm(x.name) === norm(name)), proc = choices[idx], ts = proc.enRouteTransitions || proc.transitions || [];
                        const ti = tr ? find(ts, (x) => norm(x.name) === norm(tr)) : -1;
                        const rw = op === 9 ? p.originRunway : p.destinationRunway;
                        if (op === 11) {
                            if (rw && proc.runwayNumber && norm(proc.runway) !== norm(rw.designation))
                                throw Error('RUNWAY MISMATCH');
                            const inserted = await fms.insertApproach(b, idx, ti);
                            if (!inserted)
                                throw Error('CHECK APPROACH');
                        }
                        else {
                            const ri = rw && proc.runwayTransitions.length
                                ? find(proc.runwayTransitions, (x) => x.runwayNumber === rw.direction && x.runwayDesignation === rw.runwayDesignator)
                                : -1;
                            if (op === 9)
                                fms.insertDeparture(a, idx, ri, ti, rw);
                            else
                                fms.insertArrival(b, idx, ri, ti, rw);
                        }
                    }
                    else
                        throw Error('UNKNOWN ACTION');
                    if (!repo.planInMod.get())
                        throw Error('NO MOD');
                    const m = fms.getPrimaryModFlightPlan();
                    await m.calculate(0);
                    await preview(geometry(s, m, a, b));
                    h.pending = { op, index, arg };
                }
                catch (e) {
                    if (repo.planInMod.get())
                        fms.cancelMod();
                    throw e;
                }
            }
            h.rrSent4 = 0;
            h.revision = (h.revision || 0) + 1;
        }
        const key = (i, k) => 'L:RR17_D6_' + i + '_' + k;
        async function poll() {
            // Use CDU AUTO VS with the same constraint, altitude and capture checks.
            // A stale press or two taps within one poll must never engage guidance.
            const verticalId = verticalPress();
            if (Number.isInteger(verticalId) && verticalId !== seenVertical) {
                const count = (verticalId - seenVertical + 65536) % 65536;
                seenVertical = verticalId;
                const age = read('E:SIMULATION TIME', 'seconds') - read('L:RR17_VNAV_TIME');
                const serial = read('L:RR17_VNAV_SERIALHI') * 1e6 + read('L:RR17_VNAV_SERIAL');
                if (count !== 1 || !(age >= -0.1 && age < 1.5))
                    return;
                if (!h.alive || !h.published || h.rrWriting || h.loading || serial !== h.lastSerial) {
                    write('VNOTICE', 15);
                    return;
                }
                if (vertical.active()) {
                    // A separate approach arm belongs to APR. Leave it intact.
                    vertical.stop(0);
                    write('VNOTICE', 14);
                    return;
                }
                if (lock || h.editing || ln.isAwaitingCalculate || !h.d6Good) {
                    write('VNOTICE', 2);
                    return;
                }
                try {
                    await action(12);
                    write('VNOTICE', 0);
                }
                catch (error) {
                    h.lastError = String(error.message || error);
                    write('VNOTICE', vnavRefusal(h.lastError));
                }
                return;
            }
            // Only an explicit click starts FOLLOW. Do not infer intent from NAV or AP
            // state. Ignore stale requests, and never queue one behind a route change.
            const id = press();
            if (id !== seen) {
                seen = id;
                if (!wanted())
                    return;
                const age = read('E:SIMULATION TIME', 'seconds') - read('L:RR17_LNAV_TIME');
                if (lock || !h.published || h.rrWriting || h.loading || !(age >= -0.1 && age < 1.5)) {
                    await clearRequest();
                    return;
                }
                lock = true;
                h.editing = true;
                const wasOwner = owns;
                try {
                    write('LNAV', 1);
                    await action(14, 0, 'PANEL');
                    write('LNAV', 0);
                }
                catch (e) {
                    const why = String(e.message || e);
                    h.lastError = why;
                    if (!wasOwner && owns && !read('AUTOPILOT NAV1 LOCK', 'Bool'))
                        release();
                    const code = why === 'AP MASTER OFF'
                        ? 2
                        : why === 'AIRBORNE ONLY'
                            ? 3
                            : why === 'CHECK LEG'
                                ? 4
                                : why === 'APPROACH ACTIVE'
                                    ? 5
                                    : why === 'CANCELLED'
                                        ? 0
                                        : 6;
                    write('LNAV', code);
                    noticeUntil = Date.now() + 5000;
                }
                finally {
                    lock = false;
                    h.editing = false;
                    if (press() === id)
                        await clearRequest();
                }
                return;
            }
            if (lock || !h.published || h.rrWriting || h.loading)
                return;
            for (let i = 1; i <= 4; i++) {
                const get = (k) => read(key(i, k)), id = get('REQ');
                if (!id || id === get('ACK') || Math.abs(Date.now() - (get('TIMEHI') * 1e6 + get('TIMELO'))) > 6000)
                    continue;
                lock = true;
                h.editing = true;
                h.editingPlan = [1, 2, 3, 4, 5, 9, 10, 11].includes(get('OP'));
                let result = 1;
                try {
                    if (get('SERHI') * 1e6 + get('SER') !== h.lastSerial || get('REV') !== (h.revision || 0))
                        throw Error('STALE');
                    let arg = '';
                    for (let j = 0; j < 18; j++) {
                        const n = get('C' + j);
                        if (!n)
                            break;
                        arg += String.fromCharCode(n);
                    }
                    await action(get('OP'), get('IDX'), arg);
                }
                catch (e) {
                    h.lastError = String(e.message || e) + ' ' + String(e.stack || '');
                    result = 2;
                    const msg = String(e.message).toUpperCase().slice(0, 17);
                    await Promise.all(Array.from({ length: 18 }, (_, j) => SimVar.SetSimVarValue(key(i, 'E' + j), 'number', msg.charCodeAt(j) || 0)));
                }
                finally {
                    lock = false;
                    h.editing = false;
                    h.editingPlan = false;
                }
                await SimVar.SetSimVarValue(key(i, 'RESULT'), 'number', result);
                await SimVar.SetSimVarValue(key(i, 'ACK'), 'number', id);
                break;
            }
        }
        h.d6 = {
            vertical,
            gp,
            step,
            poll,
            action,
            ln,
            close() {
                if (owns)
                    release();
                else
                    ils.reset();
                subs.forEach((x) => x.destroy());
            },
        };
    }

    async function boot(owner) {
        await rr5Libraries();
        const s = window.rr17sdk, w = window.wtlinesdk;
        if (!s || !w)
            throw Error('SDK LOAD FAILED ' + window.rr17sdkError);
        if (!owner.alive)
            return;
        // Traffic has no flight plan or CDU power dependency and cannot prevent FMS initialization.
        owner.startTraffic(s);
        if (window.rr17Sim2020)
            installLegacyFacilities(s);
        const bus = rrBus(s), fac = new s.FacilityLoader(s.FacilityRepository.getRepository(bus));
        const calc = new s.FlightPathCalculator(fac, {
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
        }, bus);
        const planner = s.FlightPlanner.getPlanner(bus, calc, w.WTLineFmsUtils.buildWT21LegName);
        const repo = new w.WTLineLegacyDefaultFlightPlanRepository(planner);
        const fms = new w.WTLineFms(bus, fac, planner, new s.SmoothingPathCalculator(bus, planner, 0), new w.WTLineFixInfoManager(bus, fac, 0, planner), repo);
        Object.assign(owner, { bus, fac, planner, fms });
        await fms.initFlightPlans();
        report('WAIT FACILITY');
        await fac.awaitInitialization();
        try {
            d6Start(owner, s, repo);
        }
        catch (e) {
            owner.guidanceError = String(e.stack || e);
        }
        const manager = window.rr17Sim2020
            ? legacyRoutes(s, bus, true)
            : await s.FlightPlanRouteManager.getManager();
        if (window.rr17Sim2020)
            owner.closeLegacy = () => manager.destroy();
        class Loader extends w.WTLineFlightPlanRouteLoader {
            constructor(fmsInstance, index) {
                super(fmsInstance, index);
            }
            setCruiseAltitude() { }
            async loadFromRoute(op, route) {
                if (!route ||
                    !route.departureAirport ||
                    !route.departureAirport.ident ||
                    !route.destinationAirport ||
                    !route.destinationAirport.ident ||
                    !owner.alive)
                    return false;
                if (owner.pending ||
                    owner.editing ||
                    owner.loading ||
                    (owner.published && SimVar.GetSimVarValue(prefix + 'GUIDE', 'number') === 1))
                    return false;
                owner.loading = true;
                report('LOAD', route.departure + ' ' + route.arrival);
                try {
                    const loaded = await w.WTLineFlightPlanRouteLoader.prototype.loadFromRoute.call(this, op, route, false);
                    if (!loaded)
                        throw Error('WT LOAD REFUSED');
                    const mod = fms.getPrimaryModFlightPlan();
                    // WTLine can store an airport as metadata without a flyable terminal leg.
                    if (!route.arrival &&
                        !(route.approach && route.approach.type) &&
                        mod.procedureDetails.approachIndex < 0 &&
                        mod.procedureDetails.arrivalIndex < 0) {
                        const dest = route.destinationAirport, tail = mod.tryGetLeg(mod.length - 1);
                        if (tail &&
                            !s.ICAO.valueEquals(tail.leg.fixIcaoStruct, dest) &&
                            !route.destinationRunway.number) {
                            const end = mod.segmentCount;
                            mod.addSegment(end, s.FlightPlanSegmentType.Destination);
                            mod.addLeg(end, s.FlightPlan.createLeg({ type: s.LegType.TF, fixIcaoStruct: dest }));
                        }
                    }
                    await mod.calculate(0);
                    const check = await w.WTLineFlightPlanRouteUtils.createRouteFromFlightPlan(fac, mod);
                    owner.readback = check;
                    const expectedLegs = Array.from(mod.legs(), (l) => [l.leg.type, l.leg.fixIcao]);
                    const [a, b] = await Promise.all([route.departureAirport, route.destinationAirport].map((q) => fac.getFacility(s.FacilityType.Airport, q)));
                    if (!(await rrExpandedMatch(s, fac, fms, route, check, mod, a, b)))
                        throw Error('MOD ROUTE DIFF');
                    const rows = geometry(s, mod, a, b);
                    if (!owner.alive || op !== this.loadOpId)
                        return false;
                    fms.execModFlightPlan();
                    const committed = planner.getFlightPlan(0);
                    const actualLegs = Array.from(committed.legs(), (l) => [l.leg.type, l.leg.fixIcao]);
                    if (JSON.stringify(expectedLegs) !== JSON.stringify(actualLegs))
                        throw Error('EXEC LEGS DIFF');
                    owner.proof = rrProof(route);
                    await write('MODN', 0);
                    owner.airports = [a, b];
                    owner.rrExecuted = check;
                    await publish(rows, owner);
                    owner.proofSerial = owner.lastSerial;
                    owner.path = rows;
                    report('ACTIVE', rows.length);
                    return true;
                }
                catch (e) {
                    report('REJECTED', e.stack || String(e));
                    if (repo.planInMod.get())
                        fms.cancelMod();
                    return false;
                }
                finally {
                    owner.loading = false;
                }
            }
        }
        if (!owner.alive)
            return;
        const loader = new Loader(fms, 0), sync = new w.WTLineFlightPlanRouteSyncManager(fms);
        Object.assign(owner, { loader, sync, manager });
        sync.init(manager, loader);
        sync.startAutoReply();
        sync.startAutoSync();
        report('READY');
    }
    class RR17D5 extends BaseInstrument {
        constructor() {
            super(...arguments);
            this.trafficError = '';
            this.trafficDue = 0;
            this.sendingTraffic = false;
            this.callout = trafficCallout();
            this.writeTraffic = trafficWriter((k, u, v) => SimVar.SetSimVarValue(k, u, v));
        }
        updateCallout(frame, now) {
            // Only this gauge owns the audio edge. Audio failures must not block the MFD feed.
            try {
                const enabled = frame.status === 'LIVE' && !!SimVar.GetSimVarValue('L:C17_AURAL_ACTIVE', 'Bool');
                const value = this.callout(frame, now, enabled);
                if (value === this.lastCallout)
                    return;
                this.lastCallout = value;
                Promise.resolve(SimVar.SetSimVarValue('L:RR17_AUDIO_TRAFFIC', 'number', value)).catch(() => {
                    this.lastCallout = undefined;
                });
            }
            catch (_a) {
                this.lastCallout = undefined;
            }
        }
        startTraffic(sdk) {
            if (this.traffic || typeof RegisterViewListener !== 'function')
                return;
            try {
                this.traffic = createTraffic(sdk, (key, unit) => SimVar.GetSimVarValue(key, unit));
            }
            catch (e) {
                this.trafficError = String(e);
            }
        }
        updateTraffic(now) {
            if (!this.alive || this.sendingTraffic || now < this.trafficDue)
                return;
            if (!this.traffic) {
                this.trafficDue = now + 3000;
                if (window.rr17sdk)
                    this.startTraffic(window.rr17sdk);
                if (!this.traffic)
                    return;
            }
            this.trafficDue = now + 250;
            try {
                const frame = this.traffic.update();
                this.updateCallout(frame, now);
                this.sendingTraffic = true;
                this.writeTraffic(frame, now).then(() => {
                    this.trafficError = '';
                    this.sendingTraffic = false;
                }, (e) => {
                    this.trafficError = String(e);
                    this.sendingTraffic = false;
                });
            }
            catch (e) {
                this.trafficError = String(e);
            }
        }
        get templateID() {
            return 'RR17_D5_CORE';
        }
        connectedCallback() {
            super.connectedCallback();
            if (this.alive)
                return;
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
            if (this.alive && this.align)
                this.align(now).catch(() => { });
            if (this.alive && this.d6 && this.published && !this.loading) {
                try {
                    this.d6.step(now);
                }
                catch (e) {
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
            if (this.traffic)
                this.traffic.destroy();
            this.traffic = undefined;
            if (this.d6)
                this.d6.close();
            if (this.sync)
                this.sync.destroy();
            if (this.closeLegacy)
                this.closeLegacy();
            if (typeof super.disconnectedCallback === 'function')
                super.disconnectedCallback();
        }
    }
    registerInstrument('rr17-d5-core-element', RR17D5);
    shareActivePlan();

})();
