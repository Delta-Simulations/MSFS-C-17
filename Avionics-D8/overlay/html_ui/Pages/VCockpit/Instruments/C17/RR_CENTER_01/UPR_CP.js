(function () {
    'use strict';

    const alignPrefix = 'L:RR17_ALIGN_';
    const stamp$1 = (now) => Math.floor(now / 1000) % 1000000;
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
        const fresh = live > 0 && (stamp$1(Date.now()) - live + 1000000) % 1000000 <= 3;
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
            const beat = stamp$1(now);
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

    function rr17Include(host, path) {
        const d = host.document;
        if (!d || !d.createElement)
            return Promise.reject(Error('SDK UNAVAILABLE'));
        const cache = host.rr17Pending || (host.rr17Pending = {});
        if (cache[path])
            return cache[path];
        const task = new Promise((ok, fail) => {
            const s = d.createElement('script');
            let done = false;
            const finish = (loaded) => {
                if (done)
                    return;
                done = true;
                clearTimeout(timer);
                s.onerror = s.onload = null;
                loaded ? ok() : fail(Error('RESOURCE OFFLINE'));
            };
            const timer = setTimeout(() => finish(false), 8000);
            s.onload = () => finish(true);
            s.onerror = () => finish(false);
            s.async = true;
            s.src = path;
            (d.head || d.body).appendChild(s);
        });
        cache[path] = task;
        task.catch(() => {
            delete cache[path];
        });
        return task;
    }

    // Delta 4.7.0 cockpit profile. Match the installed MCK legends in the A1 screenshot.
    function decodeEvent(e) {
        if (typeof e !== 'string')
            return null;
        let m = /^RR17_([1-4])_(L[1-6]|R[1-6]|PREVPAGE|NEXTPAGE|IDX|COMM|INDEX|SKE|MSG)$/.exec(e);
        if (m)
            return { head: +m[1], key: m[2] };
        m = /^RR17_MCP_([12])_(CDI|CRS1|CRS2|FPL|PFP|DATA|NVAD|ARPT|DCLT)$/.exec(e);
        if (m)
            return { seat: +m[1], mcp: true, key: m[2] };
        m = /^B747_8_FMC_([12])_BTN_([A-Z0-9]+(?:_Long)?)$/.exec(e);
        if (!m)
            return null;
        const key = m[2];
        if (/^(?:[LR][1-6]|PREVPAGE|NEXTPAGE)$/.test(key))
            return { head: +m[1], key };
        const mapped = {
            INIT: 'INIT',
            HOLD: 'HOLD',
            DEPARR: 'AD',
            RTE: 'FPL',
            VNAV: 'VNAV',
            FIX: 'DIRECT',
            LEGS: 'LEGS',
            MENU: 'IDX',
            FMCCOMM: 'COMM',
            PROG: 'PROG',
            EXEC: 'EXEC',
            NAVRAD: 'NAV',
            CLR: 'CLR',
            CLR_Long: 'CLEAR',
            DOT: '.',
            SP: 'SPACE',
            DEL: 'DELETE',
            DIV: '/',
            PLUSMINUS: 'SIGN',
        }[key];
        if (!mapped && !/^[A-Z0-9]$/.test(key))
            return null;
        return { seat: +m[1], key: mapped || key };
    }

    // MSFS-only boundary. No files, external requests, COM transmit, ATC filing or EFB writes.
    const timeout = (p, ms) => new Promise((ok, fail) => {
        const id = setTimeout(() => fail(Error('NO READBACK')), ms);
        Promise.resolve(p).then((x) => {
            clearTimeout(id);
            ok(x);
        }, (e) => {
            clearTimeout(id);
            fail(e);
        });
    });
    function createIO(sim) {
        const read = (n, u = 'number') => {
            try {
                const value = sim.GetSimVarValue(n, u), v = typeof value === 'boolean' ? +value : value;
                return u === 'string'
                    ? typeof v === 'string'
                        ? v.trim().toUpperCase()
                        : ''
                    : Number.isFinite(v)
                        ? v
                        : null;
            }
            catch (_) {
                return u === 'string' ? '' : null;
            }
        };
        const yes = (n) => read(n, 'Bool') === 1;
        const put = (n, u, v) => timeout(sim.SetSimVarValue(n, u, v), 1800);
        function powered(i) {
            const loc = ['LWR_P', 'LWR_CP', 'UPR_P', 'UPR_CP'][i - 1];
            return (!!loc &&
                yes('CIRCUIT ON:' + (69 + i)) &&
                yes('L:C17_Cpit_Pacs') &&
                read('L:C17_DU_' + loc + '_BRT', 'enum') > 0);
        }
        function radio(n) {
            if (![1, 2].includes(n) ||
                !yes('CIRCUIT ON:' + (n === 1 ? 52 : 54)) ||
                read('COM STATUS:' + n, 'Enum') !== 0)
                return null;
            const active = read('COM ACTIVE FREQUENCY:' + n, 'Hz'), stby = read('COM STANDBY FREQUENCY:' + n, 'Hz'), spacing = read('COM SPACING MODE:' + n, 'Enum');
            if (![active, stby].every((x) => x >= 118000000 && x <= 136990000))
                return null;
            return { active: Math.round(active), stby: Math.round(stby), spacing };
        }
        async function command(head, n, swap, entry) {
            const before = radio(n);
            if (!powered(head) || !before)
                throw Error('COM UNAVAILABLE');
            let want = before.active;
            if (!swap) {
                if (!/^\d{3}\.?\d{3}$/.test(entry))
                    throw Error('ENTER XXX.XXX');
                const ch = Number(entry.replace('.', ''));
                if (ch < 118000 || ch > 136990 || ![0, 5, 10, 15].includes(ch % 25))
                    throw Error('BAD CHANNEL');
                if (ch % 25 !== 0 && before.spacing !== 1)
                    throw Error('CHECK SPACING');
                want = ch * 1000;
            }
            if (before.stby === want)
                return 'NO CHANGE';
            const event = swap
                ? n === 1
                    ? 'COM_STBY_RADIO_SWAP'
                    : 'COM2_RADIO_SWAP'
                : n === 1
                    ? 'COM_STBY_RADIO_SET_HZ'
                    : 'COM2_STBY_RADIO_SET_HZ';
            await put('K:' + event, swap ? 'number' : 'Hz', swap ? 0 : want);
            for (let i = 0; i < 18; i++) {
                if (!powered(head))
                    throw Error('NO POWER');
                const after = radio(n);
                if (after && after.stby === want && after.active === (swap ? before.stby : before.active))
                    return 'COM ' + n + ' CONFIRMED';
                await new Promise((r) => setTimeout(r, 55));
            }
            throw Error('COM UNCONFIRMED');
        }
        return { read, yes, put, powered, radio, command };
    }
    // Optional resources never block instrument registration. All URLs are local MSFS assets.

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

    function endpoint(legs, departure) {
        const last = legs && legs[departure ? legs.length - 1 : 0];
        return last && last.fixIcaoStruct && last.fixIcaoStruct.ident ? last.fixIcaoStruct : null;
    }
    function runwayPart(airport, proc, choice, sdk) {
        const runways = proc.runwayTransitions || [];
        if (runways.length) {
            if (!choice.rw)
                throw Error(choice.name + ' NEED RWY');
            const matches = runways.filter((x) => sdk.RunwayUtils.getRunwayNameString(x.runwayNumber, x.runwayDesignation) === choice.rw);
            if (matches.length !== 1)
                throw Error(choice.name + ' RWY DIFF');
            return matches[0].legs;
        }
        if (choice.rw &&
            !(airport.runways || []).some((rw, i) => sdk.RunwayUtils.getOneWayRunways(rw, i).some((end) => end.designation === choice.rw)))
            throw Error(choice.name + ' RWY DIFF');
        return [];
    }
    // Use the actual last leg of the selected branch. Never bridge a trailing vector.
    function boundary(airport, choice, departure, sdk) {
        const procs = (departure ? airport.departures : airport.arrivals) || [];
        const selected = procs.filter((p) => p.name === choice.name);
        if (selected.length !== 1)
            throw Error(choice.name + ' NOT FOUND');
        const proc = selected[0], rw = runwayPart(airport, proc, choice, sdk);
        const transitions = (proc.enRouteTransitions || []).filter((t) => t.name === choice.tr);
        if (choice.tr && transitions.length !== 1)
            throw Error(choice.name + ' TRANS DIFF');
        const legs = choice.tr && transitions[0].legs;
        return endpoint(legs && legs.length ? legs : proc.commonLegs && proc.commonLegs.length ? proc.commonLegs : rw, departure);
    }
    function choiceFor(airport, proc, rw, dep, words, log, sdk) {
        const options = (proc.enRouteTransitions || []).filter((t) => t.name && t.legs && t.legs.length);
        const edge = words[dep ? 0 : words.length - 1];
        const matches = options.filter((t) => { var _a; return t.name === edge || ((_a = endpoint(t.legs, dep)) === null || _a === void 0 ? void 0 : _a.ident) === edge; });
        const logged = options.filter((t) => log.some((l) => { var _a; return l.id === ((_a = endpoint(t.legs, dep)) === null || _a === void 0 ? void 0 : _a.ident); }));
        const unique = matches.length ? matches : logged.length ? logged : options;
        if (unique.length > 1)
            throw Error(proc.name + ' CHECK TRANS');
        const tr = unique.length ? unique[0].name : '';
        const record = { airport: airport.icaoStruct.ident, name: proc.name, rw, tr };
        const fix = boundary(airport, record, dep, sdk);
        // A transition name may stand in for its terminal fix in a dispatch string.
        if (tr && tr === edge && fix && fix.ident !== edge)
            words[dep ? 0 : words.length - 1] = fix.ident;
        return record;
    }
    const located = (p) => p && Number.isFinite(p.lat) && Number.isFinite(p.lon);
    function verifyPosition(record, point) {
        if (located(point) &&
            (Math.abs(record.lat - point.lat) > 0.05 ||
                Math.abs(((record.lon - point.lon + 540) % 360) - 180) > 0.05))
            throw Error(point.id + ' POS DIFF');
    }
    // Resolve the untrusted dispatch words against this simulator's facilities. Only a
    // published route at the preceding fix can consume the next word as an airway exit.
    async function resolveDraft(transfer, db, sdk) {
        const { plan, proc } = transfer;
        const words = proc.words.slice(), log = plan.legs || [];
        const [a, b] = await Promise.all([db.lookup(plan.from, true), db.lookup(plan.to, true)]);
        if (log.length && log[0].id === plan.from)
            verifyPosition(a, log[0]);
        if (log.length && log[log.length - 1].id === plan.to)
            verifyPosition(b, log[log.length - 1]);
        const draft = { from: plan.from, to: plan.to, dep: proc.dep || '', arr: proc.arr || '', legs: [] };
        const sid = (a.departures || []).find((p) => p.name === words[0]);
        if (sid)
            words.shift();
        const star = (b.arrivals || []).find((p) => p.name === words[words.length - 1]);
        if (star)
            words.pop();
        if (sid)
            draft.sid = choiceFor(a, sid, draft.dep, true, words, log, sdk);
        if (star)
            draft.star = choiceFor(b, star, draft.arr, false, words, log, sdk);
        let prev = draft.sid ? boundary(a, draft.sid, true, sdk) : null;
        const entry = draft.star ? boundary(b, draft.star, false, sdk) : null;
        let cursor = 0;
        const findPoint = (name) => {
            const at = log.findIndex((p, i) => i >= cursor && p.id === name);
            if (at < 0)
                return;
            cursor = at + 1;
            return log[at];
        };
        if (prev && words[0] === prev.ident) {
            verifyPosition(await db.facility(prev), findPoint(words.shift()));
        }
        let direct = false;
        for (let i = 0; i < words.length; i++) {
            const token = words[i];
            if (token === 'DCT') {
                if (direct)
                    throw Error('DCT GAP');
                direct = true;
                continue;
            }
            let via = '', name = token;
            let airwayFix = null;
            if (!direct && prev && (await db.hasAirway(prev, token))) {
                via = token;
                name = words[++i];
                if (!name || name === 'DCT')
                    throw Error(via + ' NEED EXIT');
                const waypoints = await db.airwayPoints(prev, via);
                const options = waypoints.filter((f) => f.icaoStruct.ident === name);
                if (!options.length)
                    throw Error(name + ' NOT ON ' + via);
                if (options.length === 1)
                    airwayFix = options[0].icaoStruct;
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
        if (!draft.sid && !draft.star && !draft.legs.length && !direct)
            throw Error('EMPTY ROUTE');
        return draft;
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

    // Display choice is independent of both autopilot tuning and the opposite seat.
    function rrNavDisplay(read, side, mission = rrNext(read)) {
        const key = 'L:RR17_' + side + '_NAV_DISPLAY';
        const drives = read('GPS DRIVES NAV1', 'Bool');
        const rx = read('AUTOPILOT NAV SELECTED', 'number') === 2 ? 2 : 1;
        const knob = read(key, 'number');
        const manual = read(key + '_SET', 'Bool') === 1;
        const auto = !manual &&
            !knob &&
            drives === 0 &&
            ['NAV1 LOCK', 'APPROACH HOLD', 'GLIDESLOPE ARM', 'GLIDESLOPE ACTIVE'].some((k) => read('AUTOPILOT ' + k, 'Bool') === 1);
        const pair = !manual && !knob && drives === 0 && read('L:RR17_CAT_II', 'Bool') === 1;
        const pos = pair ? (side === 'CP' ? 2 : 1) : auto ? rx : knob || 0;
        const finite = (n) => (typeof n === 'number' && Number.isFinite(n) ? n : null);
        const miles = (d) => (d >= 0 ? finite(d) : null);
        const empty = {
            name: '',
            supported: true,
            gps: false,
            selected: false,
            valid: false,
            loc: false,
            ident: '',
            course: null,
            distance: null,
            cdi: null,
            gsi: null,
        };
        if (pos === 1 || pos === 2) {
            const nav = (name, unit = 'Bool') => read('NAV ' + name + ':' + pos, unit);
            const valid = nav('HAS NAV') === 1;
            const dme = nav('HAS DME') === 1;
            const loc = nav('HAS LOCALIZER') === 1;
            const selected = drives === 0 && pos === rx;
            let gsi = null;
            if (valid && loc && nav('HAS GLIDE SLOPE') === 1) {
                gsi = finite(nav('GSI', 'number'));
                if (gsi === null && selected && read('HSI GSI NEEDLE VALID', 'Bool') === 1)
                    gsi = finite(read('HSI GSI NEEDLE', 'number'));
            }
            return Object.assign(Object.assign({}, empty), { name: (loc ? 'LOC ' : 'VOR ') + pos, valid,
                selected,
                loc, ident: valid || dme ? nav('IDENT', 'string') || '' : '', course: valid ? finite(nav('OBS', 'degrees')) : null, distance: dme ? miles(nav('DME', 'nautical miles')) : null, cdi: valid ? finite(nav('CDI', 'number')) : null, gsi });
        }
        if (pos !== 0)
            return Object.assign(Object.assign({}, empty), { name: ['TAC', 'ETAC', 'SKE'][pos + 3] || 'NAV', supported: false });
        const active = read('GPS IS ACTIVE WAY POINT', 'Bool') === 1;
        const id = active ? read('GPS WP NEXT ID', 'string') || '' : '';
        const selected = drives === 1;
        // If the hidden FMS is tracking a route without owning the simulator GPS,
        // never pair its fix with the course or deviation from an unrelated GPS leg.
        if (mission && read('L:RR17_D1_5_GUIDE', 'number') !== 1 && (!active || id !== mission)) {
            return Object.assign(Object.assign({}, empty), { name: 'MSN', gps: true, valid: true, ident: mission, distance: miles(read('L:RR17_D1_5_NEXTDIST', 'number')) });
        }
        let cdi = null;
        if (active && selected)
            cdi = finite(read('HSI CDI NEEDLE', 'number'));
        if (active && cdi === null) {
            const scale = finite(read('GPS CDI SCALING', 'meters'));
            const xtk = finite(read('GPS WP CROSS TRK', 'meters'));
            if (scale !== null && scale > 0 && xtk !== null)
                cdi = (127 * xtk) / scale;
        }
        return Object.assign(Object.assign({}, empty), { name: 'MSN GPS', gps: true, selected, valid: active, ident: id || mission, course: active ? finite(read('GPS WP DESIRED TRACK', 'degrees')) : null, distance: active ? miles(read('GPS WP DISTANCE', 'nautical miles')) : null, cdi });
    }
    function rrNext(read) {
        const val = (k) => read('L:RR17_D1_5_' + k, 'number');
        const age = Date.now() - (val('BEATHI') * 1000000 + val('BEAT'));
        if (!Number.isFinite(age) ||
            age > 6000 ||
            age < -5000 ||
            val('STATE') !== 2 ||
            val('TRACK') !== 1 ||
            (val('SUSP') && val('RW_TRACK') !== 1))
            return '';
        let code = val('NEXT'), name = '';
        if (!Number.isSafeInteger(code) || code <= 0 || code >= Math.pow(37, 7))
            return '';
        while (code) {
            const n = code % 37;
            if (!n)
                return '';
            name = (n - 1).toString(36).toUpperCase() + name;
            code = Math.floor(code / 37);
        }
        return name;
    }

    // NEXT and NEXTDIST describe the active LNAV leg. The CDU leg list can be
    // unavailable during publication or show a pending MOD with different indices.
    function progressRows(read, plan) {
        const get = (key) => read('L:RR17_D1_5_' + key, 'number');
        const stamp = (key) => get(key + 'HI') * 1000000 + get(key);
        const status = (message) => ({ next: [message, '', 'STATUS'], detail: [] });
        const target = (source, name, distance, offPath = false) => ({
            next: [
                name,
                Number.isFinite(distance) && distance >= 0 ? distance.toFixed(1) + ' NM' : 'NO DATA',
                source + ' NEXT',
                'DISTANCE',
            ],
            detail: offPath ? ['OFF PATH'] : [],
        });
        if (get('STATE') === 2) {
            const age = Date.now() - stamp('BEAT');
            if (!Number.isFinite(age) || age > 6000 || age < -5000)
                return status('FMS STALE');
            const serial = stamp('SERIAL');
            if (!(serial > 0) || stamp('COMMIT') !== serial)
                return status('FMS UPDATING');
            const index = get('LEG');
            const legs = plan && !plan.mod && plan.serial === serial ? plan.legs : null;
            const last = legs && legs.length && index === legs.length;
            if (get('SUSP') === 1 && get('RW_TRACK') !== 1)
                return status(last ? 'END / SUSP' : 'SUSPENDED');
            if (get('TRACK') !== 1) {
                if (legs && legs.length && index > legs.length)
                    return status('END OF PLAN');
                return status('NO TRACK');
            }
            const name = rrNext(read);
            const distance = get('NEXTDIST');
            const offPath = Math.abs(get('XTK')) > 5;
            if (stamp('COMMIT') !== serial || stamp('SERIAL') !== serial)
                return status('FMS UPDATING');
            return name ? target('FMS', name, distance, offPath) : status('NO FIX ID');
        }
        // Native GPS direct-to can have a valid waypoint without a full flight plan.
        const active = read('GPS IS ACTIVE WAY POINT', 'Bool') === 1;
        const id = active && String(read('GPS WP NEXT ID', 'string') || '').trim();
        if (id)
            return target('GPS', id, read('GPS WP DISTANCE', 'nautical miles'));
        return status(active || read('GPS IS ACTIVE FLIGHT PLAN', 'Bool') === 1 ? 'NO TARGET' : 'NO ROUTE');
    }
    function readFms(io, cache) {
        const get = (k) => io.read('L:RR17_D1_5_' + k, 'number'), stamp = (k) => get(k + 'HI') * 1000000 + get(k === 'CDU_' ? 'CDU_LO' : k);
        const id = stamp('SERIAL'), age = Date.now() - stamp('BEAT');
        const valid = () => id > 0 &&
            get('STATE') === 2 &&
            get('CDU_VALID') === 2 &&
            stamp('CDU_') === id &&
            stamp('COMMIT') === id &&
            stamp('SERIAL') === id;
        if (age > 6000 || age < -5000 || !valid())
            return null;
        if (cache && cache.serial === id && (cache.revision || 0) === (get('CDU_REV') || 0))
            return cache;
        const size = get('CDU_SIZE');
        if (!Number.isInteger(size) || size < 10 || size > 16384)
            return null;
        let raw = '';
        for (let i = 0; i < size; i += 4) {
            const v = get('CDU_D' + i / 4);
            if (!Number.isInteger(v) || v < 0 || v >= 268435456)
                return null;
            raw += String.fromCharCode(v >> 21, (v >> 14) & 127, (v >> 7) & 127, v & 127);
        }
        if (!valid())
            return null;
        try {
            const data = JSON.parse(raw.slice(0, size));
            if (!data.from || !data.to || !Array.isArray(data.legs))
                return null;
            data.serial = id;
            return data;
        }
        catch (_) {
            return null;
        }
    }

    // Optional legacy GPS interface for Delta panels that lack a route manager consumer.
    // Only the lower pilot unit can ask for a load. No automatic retries or plan clears.
    function rrPanelGps(head, host, sdk, resolve, timeout) {
        let registration = null;
        const verified = new Map();
        const read = (name, unit = 'Bool') => host.SimVar.GetSimVarValue(name, unit);
        async function ready() {
            if (typeof host.RegisterViewListener !== 'function' ||
                !host.Coherent ||
                typeof host.Coherent.call !== 'function')
                throw Error('GPS API MISSING');
            try {
                if (!registration)
                    registration = new Promise((ok) => host.RegisterViewListener('JS_LISTENER_FLIGHTPLAN', () => ok(true)));
                await timeout(registration, 3500);
            }
            catch (_) {
                registration = null;
                throw Error('GPS API OFFLINE');
            }
        }
        function safe(alive) {
            if (!alive())
                throw Error('NO POWER');
            if (read('SIM ON GROUND') !== 1 ||
                Math.abs(read('GROUND VELOCITY', 'knots')) >= 1 ||
                !Number.isFinite(read('GROUND VELOCITY', 'knots')))
                throw Error('PARK FIRST');
            for (const name of [
                'AUTOPILOT MASTER',
                'AUTOPILOT NAV1 LOCK',
                'AUTOPILOT APPROACH HOLD',
                'GPS IS DIRECTTO FLIGHTPLAN',
                'GPS IS APPROACH ACTIVE',
            ])
                if (read(name) !== 0)
                    throw Error('CHECK NAV MODE');
        }
        async function snapshot() {
            let plan;
            try {
                plan = await timeout(host.Coherent.call('GET_FLIGHTPLAN'), 2500);
            }
            catch (_) {
                throw Error('GPS READ OFFLINE');
            }
            if (!plan ||
                !Array.isArray(plan.waypoints) ||
                plan.isDirectTo ||
                plan.isApproachActive ||
                ['departureProcIndex', 'arrivalProcIndex', 'approachIndex'].some((k) => plan[k] >= 0))
                throw Error('CHECK SIM PLAN');
            return plan.waypoints;
        }
        function matches(list, points) {
            return (list.length === points.length &&
                points.every((f, i) => {
                    const p = list[i], q = p && p.lla;
                    return (p &&
                        q &&
                        typeof p.icao === 'string' &&
                        p.icao.replace(/\s+$/, '') === f.code.replace(/\s+$/, '') &&
                        Number.isFinite(q.lat) &&
                        Number.isFinite(q.long) &&
                        Math.abs(q.lat - f.lat) < 0.001 &&
                        Math.abs(q.long - f.lon) < 0.001);
                }));
        }
        function active(route) {
            const list = verified.get(route);
            if (!list)
                return null;
            const idx = read('GPS FLIGHT PLAN WP INDEX', 'number'), count = read('GPS FLIGHT PLAN WP COUNT', 'number');
            const j = Number.isInteger(idx) && idx >= 1 && idx < list.length && count === list.length ? idx : 1;
            const rec = list[j];
            return (!count || count === list.length) && (!idx || idx === j) && live(list, j)
                ? { icaoStruct: { ident: rec.id }, lat: rec.lat, lon: rec.lon }
                : null;
        }
        function activeCount(points) {
            return (read('GPS FLIGHT PLAN WP COUNT', 'number') === points.length &&
                read('GPS FLIGHT PLAN WP INDEX', 'number') === 1);
        }
        function legIssue(points) {
            const count = read('GPS FLIGHT PLAN WP COUNT', 'number'), index = read('GPS FLIGHT PLAN WP INDEX', 'number');
            if (!Number.isInteger(count) || count !== points.length)
                return 'GPS COUNT DIFF';
            if (index !== 1)
                return 'GPS INDEX DIFF';
            if (!points[1])
                return 'NO NEXT FIX';
            if (read('GPS WP NEXT ID', 'string') !== points[1].id)
                return 'EXPECT ' + points[1].id;
            return 'CHECK ACTIVE LEG';
        }
        function live(points, index = 1) {
            const p = points[index], lat = read('GPS WP NEXT LAT', 'degrees'), lon = read('GPS WP NEXT LON', 'degrees');
            return (read('GPS IS ACTIVE FLIGHT PLAN') === 1 &&
                read('GPS IS ACTIVE WAY POINT') === 1 &&
                read('GPS IS DIRECTTO FLIGHTPLAN') === 0 &&
                read('GPS IS APPROACH ACTIVE') === 0 &&
                read('GPS WP NEXT ID', 'string') === p.id &&
                Number.isFinite(lat) &&
                Number.isFinite(lon) &&
                Math.abs(p.lat - lat) < 0.001 &&
                Math.abs(p.lon - lon) < 0.001);
        }
        async function check(route, alive) {
            const points = verified.get(route);
            if (!points || !alive() || !matches(await snapshot(), points) || !alive() || !active(route))
                throw Error('SIM PLAN CHANGED');
            return 'GPS PLAN MATCH';
        }
        async function load(route, alive, insert, expanded, reselect) {
            if (read('L:RR17_D1_5_GUIDE', 'number') === 1 || read('GPS OVERRIDDEN', 'Bool'))
                throw Error('FMS GPS ACTIVE');
            if (head !== 1)
                throw Error('USE PILOT LOWER');
            verified.clear();
            if (!route.enroute ||
                !expanded ||
                expanded.length > 50 ||
                route.enroute.some((e) => e.isPpos || e.hasLatLon || e.hasPointBearingDistance) ||
                route.enroute.length > 50 ||
                route.departure ||
                route.arrival ||
                (route.approach && route.approach.type))
                throw Error('DIRECT FIXES ONLY');
            safe(alive);
            await ready();
            const points = [];
            for (const icao of [route.departureAirport].concat(expanded, [route.destinationAirport])) {
                const f = await resolve(icao), code = sdk.ICAO.valueToStringV1(icao);
                if (!code || !code.trim() || points.some((p) => p.code === code))
                    throw Error('CHECK GPS FIX');
                points.push({ lat: f.lat, lon: f.lon, id: icao.ident, code });
            }
            const before = await snapshot();
            safe(alive);
            const pair = [points[0], points[points.length - 1]];
            const mayInsert = () => points.length === 3 &&
                live(pair) &&
                read('GPS FLIGHT PLAN WP COUNT', 'number') === 2 &&
                read('GPS FLIGHT PLAN WP INDEX', 'number') === 1;
            const partial = matches(before, pair) && mayInsert();
            const eligible = () => points.length === 3 &&
                live(pair) &&
                read('GPS FLIGHT PLAN WP INDEX', 'number') === 1 &&
                [2, 3].includes(read('GPS FLIGHT PLAN WP COUNT', 'number'));
            const existing = matches(before, points) && eligible();
            if (reselect && !existing)
                throw Error('SIM PLAN CHANGED');
            if (insert && !partial)
                throw Error('SIM PLAN CHANGED');
            if (partial && !insert)
                throw Error('FIX MISSING');
            if (before.length && !partial) {
                if (!matches(before, points))
                    throw Error('SIM PLAN IN USE');
                if (existing) {
                    if (!reselect)
                        throw Error('SELECT FIRST FIX');
                    if (!matches(await snapshot(), points) || !eligible())
                        throw Error('SIM PLAN CHANGED');
                    safe(alive);
                    if ((await timeout(host.Coherent.call('SET_ACTIVE_WAYPOINT_INDEX', 1), 3000)) === false)
                        throw Error('GPS SELECT REFUSED');
                    for (let pass = 0; pass < 30; pass++) {
                        safe(alive);
                        if (activeCount(points) && live(points))
                            break;
                        await new Promise((ok) => setTimeout(ok, 100));
                    }
                    if (!matches(await snapshot(), points))
                        throw Error('SIM PLAN CHANGED');
                    safe(alive);
                }
                if (!live(points) || !activeCount(points))
                    throw Error(legIssue(points));
                verified.set(route, points);
                return 'GPS PLAN MATCH';
            }
            if (!partial && (read('GPS IS ACTIVE FLIGHT PLAN') !== 0 || read('GPS IS ACTIVE WAY POINT') !== 0))
                throw Error('SIM PLAN IN USE');
            const stage = partial ? pair.slice() : [];
            async function apply(name, args, next) {
                if (!matches(await snapshot(), stage))
                    throw Error('SIM PLAN CHANGED');
                safe(alive);
                if (partial && name === 'ADD_WAYPOINT' && !mayInsert())
                    throw Error('SIM PLAN CHANGED');
                const result = await timeout(host.Coherent.call.apply(host.Coherent, [name].concat(args)), 3000);
                if (result === false)
                    throw Error('GPS WRITE REFUSED');
                for (let i = 0; i < 12; i++) {
                    if (!alive())
                        throw Error('NO POWER');
                    const state = await snapshot();
                    if (matches(state, next)) {
                        stage.splice.apply(stage, [0, stage.length].concat(next));
                        return;
                    }
                    if (!matches(state, stage))
                        throw Error('SIM PLAN CHANGED');
                    await new Promise((ok) => setTimeout(ok, 100));
                }
                throw Error('GPS NOT UPDATED');
            }
            try {
                if (!partial)
                    await apply('SET_ORIGIN', [points[0].code, false], [points[0]]);
                const dest = points[points.length - 1];
                if (!partial)
                    await apply('SET_DESTINATION', [dest.code, false], [points[0], dest]);
                for (let i = 1; i < points.length - 1; i++)
                    await apply('ADD_WAYPOINT', [points[i].code, i, points.length === 3 && i === 1], points.slice(0, i + 1).concat([dest]));
                if (!live(points)) {
                    await new Promise((ok) => setTimeout(ok, 350));
                    safe(alive);
                }
                if (!live(points))
                    await apply('SET_ACTIVE_WAYPOINT_INDEX', [1], points);
                for (let i = 0; i < 16; i++) {
                    safe(alive);
                    if (activeCount(points) &&
                        live(points) &&
                        matches(await snapshot(), points) &&
                        alive() &&
                        activeCount(points) &&
                        live(points)) {
                        verified.set(route, points);
                        return 'GPS PLAN MATCH';
                    }
                    await new Promise((ok) => setTimeout(ok, 125));
                }
                throw Error(legIssue(points));
            }
            catch (e) {
                if ([
                    'SIM PLAN CHANGED',
                    'GPS WRITE REFUSED',
                    'NO POWER',
                    'CHECK NAV MODE',
                    'PARK FIRST',
                    'GPS READ OFFLINE',
                ].includes(e.message))
                    throw e;
                if (stage.length === points.length)
                    throw Error(legIssue(points));
                if (stage.length === 2 && points.length === 3)
                    throw Error('CHECK FIX ' + points[1].id);
                throw Error('CHECK SIM PLAN');
            }
        }
        return { load, check, active, has: (r) => verified.has(r) };
    }
    function navService(host, head) {
        let sdk = host.rr17sdk || host.msfssdk2024 || host.msfsSdk || host.msfssdk || host.MSFS_SDK || host;
        let loader = null, manager = null, init = null;
        const id = (i) => (i && i.ident) || '';
        const same = (a, b) => !!a &&
            !!b &&
            !!a.type &&
            !!a.ident &&
            (sdk.ICAO && typeof sdk.ICAO.valueEquals === 'function'
                ? sdk.ICAO.valueEquals(a, b)
                : a.type === b.type &&
                    a.ident === b.ident &&
                    a.airport === b.airport &&
                    (a.type === 'A' || a.region === b.region));
        let gps = rrPanelGps(head, host, sdk, facility, timeout);
        const first = new Map(), expanded = new Map();
        let legacyBus;
        let online = false, routeInit = null;
        async function requestSDK() {
            if (sdk.FacilityLoader && sdk.FlightPlanRouteManager)
                return;
            if (!host.document)
                throw Error('SDK UNAVAILABLE');
            if (!host.rr17sdk) {
                if (!host.Avionics)
                    try {
                        await rr17Include(host, '/JS/Avionics.js');
                    }
                    catch (_) { }
                await rr17Include(host, '/Pages/VCockpit/Instruments/C17/RR_CENTER_01/C2SDK.js');
            }
            if (!host.rr17sdk)
                throw Error(host.rr17sdkError || 'SDK UNAVAILABLE');
            sdk = host.rr17sdk;
            gps = rrPanelGps(head, host, sdk, facility, timeout);
        }
        async function ready() {
            await requestSDK();
            if (!sdk.FacilityLoader ||
                !sdk.EventBus ||
                !sdk.FacilityRepository ||
                !sdk.ICAO ||
                !sdk.FacilitySearchType)
                throw Error(host.rr17sdkError || 'SDK UNAVAILABLE');
            if (!init)
                init = (async () => {
                    if (!loader) {
                        if (host.rr17Sim2020)
                            installLegacyFacilities(sdk);
                        const bus = rrBus(sdk, host);
                        if (host.rr17Sim2020)
                            legacyBus = bus;
                        loader = new sdk.FacilityLoader(sdk.FacilityRepository.getRepository(bus));
                    }
                    await timeout(loader.awaitInitialization(), 10000);
                })();
            try {
                await init;
                online = true;
            }
            catch (e) {
                init = null;
                online = false;
                throw Error('FACILITY OFFLINE');
            }
        }
        async function routeReady() {
            await requestSDK();
            if (host.rr17Sim2020) {
                await ready();
                if (!manager)
                    manager = legacyRoutes(sdk, legacyBus, false, host);
                return;
            }
            if (!sdk.FlightPlanRouteManager)
                throw Error(host.rr17sdkError || 'NO ROUTE API');
            try {
                if (!routeInit)
                    routeInit = sdk.FlightPlanRouteManager.getManager();
                manager = await timeout(routeInit, 9000);
            }
            catch (e) {
                routeInit = null;
                throw Error('ROUTE API OFFLINE');
            }
        }
        async function facility(icao) {
            const t = sdk.ICAO.getFacilityTypeFromValue(icao);
            let v;
            try {
                v = await timeout(loader.getFacility(t, icao), 4000);
            }
            catch (_) {
                throw Error(id(icao) + ' NOT LOADED');
            }
            if (!v || !v.icaoStruct)
                throw Error(id(icao) + ' NO RECORD');
            if (!same(v.icaoStruct, icao))
                throw Error(id(icao) + ' ICAO DIFF');
            if (!Number.isFinite(v.lat) || !Number.isFinite(v.lon) || Math.abs(v.lat) > 90 || Math.abs(v.lon) > 180)
                throw Error(id(icao) + ' NO POSITION');
            return v;
        }
        async function lookup(text, airport, hint) {
            await ready();
            const kinds = sdk.FacilitySearchType;
            const search = (k) => timeout(loader.searchByIdentWithIcaoStructs(k, text, 256), 4000);
            let raw = await search(airport ? kinds.Airport : kinds.All);
            if (!airport && (raw.length >= 256 || !raw.some((i) => id(i) === text && 'WVNA'.includes(i.type)))) {
                const groups = await Promise.all([kinds.Airport, kinds.Intersection, kinds.Vor, kinds.Ndb].map(search));
                if (groups.some((g) => g.length >= 256))
                    throw Error('TOO MANY MATCHES');
                raw = [].concat(...groups);
            }
            else if (raw.length >= 256)
                throw Error('TOO MANY MATCHES');
            const matches = raw.filter((i) => id(i) === text && (airport ? i.type === 'A' : ['W', 'V', 'N', 'A'].includes(i.type)));
            const unique = matches.filter((a, i) => matches.findIndex((b) => same(a, b)) === i);
            if (!airport && hint && hint.choices) {
                if (!unique.length)
                    throw Error(text + ' NOT FOUND');
                return unique;
            }
            if (!airport && hint && hint.selected) {
                const exact = unique.filter((q) => same(q, hint.selected));
                if (exact.length !== 1)
                    throw Error(text + ' ICAO DIFF');
                const f = await facility(exact[0]);
                if (f.icaoStruct.type !== hint.type ||
                    Math.abs(f.lat - hint.lat) > 0.0001 ||
                    Math.abs(f.lon - hint.lon) > 0.0001)
                    throw Error(text + ' POS DIFF');
                return f;
            }
            if (!airport && hint && unique.length) {
                const options = unique.filter((q) => (!hint.type || q.type === hint.type) &&
                    (!hint.boundaries || hint.boundaries.every((set) => set.some((end) => same(end, q)))));
                if (!options.length && hint.boundaries && hint.boundaries.length)
                    throw Error(text + ' TRANS DIFF');
                const found = (await Promise.all(options.map((q) => facility(q)))).filter((f) => {
                    const dy = f.lat - hint.lat, dx = (((f.lon - hint.lon + 540) % 360) - 180) * Math.cos((hint.lat * Math.PI) / 180);
                    return dx * dx + dy * dy <= 0.0004;
                });
                if (found.length > 1) {
                    const exact = found.filter((f) => Math.abs(f.lat - hint.lat) < 0.0001 && Math.abs(f.lon - hint.lon) < 0.0001);
                    if (exact.length === 1)
                        return exact[0];
                }
                if (found.length !== 1)
                    throw Error(text + (found.length ? ' AMBIGUOUS' : ' POS DIFF'));
                return found[0];
            }
            if (unique.length !== 1)
                throw Error(text + (unique.length ? ' AMBIGUOUS' : ' NOT FOUND'));
            return facility(unique[0]);
        }
        async function sidExit(draft) {
            if (!draft.sid)
                return null;
            const airport = await lookup(draft.from, true);
            return boundary(airport, draft.sid, true, sdk);
        }
        async function hasAirway(entry, via) {
            if (!entry || !'WV'.includes(entry.type))
                return false;
            const record = await timeout(loader.getFacility(sdk.FacilityType.Intersection, entry), 4000);
            return !!record && (record.routes || []).some((r) => r.name === via);
        }
        async function airwayPoints(entry, via) {
            if (!entry || !via)
                throw Error('AIRWAY GAP');
            await ready();
            const f = await timeout(loader.getFacility(sdk.FacilityType.Intersection, entry), 4000);
            const route = (f.routes || []).filter((r) => r.name === via);
            if (route.length !== 1)
                throw Error('AIRWAY GAP');
            const aw = await timeout(loader.getAirway(via, route[0].type, entry), 4000);
            if (!aw || aw.name !== via || !Array.isArray(aw.waypoints))
                throw Error('AIRWAY GAP');
            return aw.waypoints;
        }
        async function airway(entry, exit, via) {
            if (!exit)
                throw Error('AIRWAY GAP');
            const points = (await airwayPoints(entry, via)).map((w) => w.icaoStruct);
            const uniqueIndex = (i) => points.filter((p) => same(i, p)).length === 1 ? points.findIndex((p) => same(i, p)) : -1;
            const a = uniqueIndex(entry), b = uniqueIndex(exit);
            if (a < 0 || b < 0 || a === b)
                throw Error('AIRWAY GAP');
            const leg = a < b ? points.slice(a + 1, b + 1) : points.slice(b, a).reverse();
            if (!leg.length || leg.length > 100 || leg.some((x) => !id(x)))
                throw Error('AIRWAY GAP');
            return leg;
        }
        async function current() {
            await ready();
            await routeReady();
            const route = await timeout(manager.getEfbRoute(), 4000);
            if (!route || !Array.isArray(route.enroute))
                throw Error('NO EFB ROUTE');
            const rows = [];
            const add = async (i, via) => {
                try {
                    if (!id(i))
                        throw Error();
                    await facility(i);
                    rows.push([id(i), via]);
                }
                catch (_) {
                    rows.push([id(i) || 'UNKNOWN', 'GAP']);
                }
            };
            if (id(route.departureAirport))
                await add(route.departureAirport, 'ORIGIN');
            if (route.departure || route.departureRunwayTransition)
                rows.push(['DEPARTURE', 'GAP']);
            let prev = null;
            for (const e of route.enroute.slice(0, 100)) {
                if (!e || e.isPpos || e.hasLatLon || e.hasPointBearingDistance || !id(e.fixIcao)) {
                    rows.push(['UNSUPPORTED', 'GAP']);
                    prev = null;
                    continue;
                }
                if (e.via) {
                    try {
                        for (const q of await airway(prev, e.fixIcao, e.via))
                            await add(q, e.via);
                    }
                    catch (_) {
                        rows.push([String(e.via).slice(0, 6) + ' ' + id(e.fixIcao), 'GAP']);
                    }
                }
                else
                    await add(e.fixIcao, '');
                prev = e.fixIcao;
            }
            if (route.enroute.length > 100)
                rows.push(['TRUNCATED', 'GAP']);
            if (route.arrival || (route.approach && route.approach.type))
                rows.push(['ARR / APP', 'GAP']);
            if (id(route.destinationAirport))
                await add(route.destinationAirport, 'DEST');
            if (!rows.length)
                throw Error('NO EFB ROUTE');
            const type = (i) => i && i.type;
            const procedure = route.departure ||
                route.arrival ||
                route.departureRunwayTransition ||
                route.arrivalRunwayTransition ||
                route.departureTransition ||
                route.arrivalTransition ||
                route.approachTransition ||
                type(route.approach) ||
                type(route.departureVfrPattern) ||
                type(route.approachVfrPattern);
            const runway = (i) => i && (i.number || i.runwayNumber);
            const parts = route.enroute;
            if (!procedure &&
                !runway(route.departureRunway) &&
                !runway(route.destinationRunway) &&
                type(route.departureAirport) === 'A' &&
                type(route.destinationAirport) === 'A' &&
                parts.length <= 40 &&
                !rows.some((row) => row[1] === 'GAP') &&
                parts.every((q) => q &&
                    !q.altitude &&
                    !q.isPpos &&
                    !q.hasLatLon &&
                    !q.hasPointBearingDistance &&
                    ['N', 'V', 'W'].includes(type(q.fixIcao)))) {
                const candidate = {
                    from: id(route.departureAirport),
                    to: id(route.destinationAirport),
                    legs: [],
                };
                for (const q of parts) {
                    const f = await facility(q.fixIcao);
                    candidate.legs.push({
                        id: id(q.fixIcao),
                        via: q.via || '',
                        hint: { lat: f.lat, lon: f.lon, type: q.fixIcao.type },
                    });
                }
                Object.defineProperty(rows, 'rrImport', { value: { candidate, signature: JSON.stringify(route) } });
            }
            return rows;
        }
        async function prepare(draft) {
            if (!draft.from || !draft.to || draft.from === draft.to)
                throw Error('CHECK ENDPOINTS');
            await ready();
            const utils = sdk.FlightPlanRouteUtils;
            if (!utils || !utils.emptyRoute || !utils.emptyEnrouteLeg)
                throw Error('NO ROUTE API');
            const r = utils.emptyRoute();
            r.departureAirport = (await lookup(draft.from, true)).icaoStruct;
            r.destinationAirport = (await lookup(draft.to, true)).icaoStruct;
            const full = [];
            let prev = null;
            const distance = (a, b) => {
                const rad = Math.PI / 180;
                const x = Math.sin(((a.lat - b.lat) * rad) / 2) ** 2 +
                    Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(((a.lon - b.lon) * rad) / 2) ** 2;
                return 6880.13 * Math.asin(Math.sqrt(Math.max(0, Math.min(1, x))));
            };
            const startA = await facility(r.departureAirport), endA = await facility(r.destinationAirport), direct = distance(startA, endA);
            const setRw = (field, runway) => {
                if (!runway)
                    return;
                const m = /^([0-9]{2})([LCRABW]?)$/.exec(runway);
                if (!m)
                    throw Error('CHECK RUNWAY');
                field.number = m[1];
                field.designator = m[2];
            };
            const sid = draft.sid, star = draft.star, app = draft.app;
            if ((sid && sid.airport !== draft.from) ||
                (star && star.airport !== draft.to) ||
                (app && app.airport !== draft.to))
                throw Error('CHECK AIRPORT');
            if (sid) {
                prev = boundary(startA, sid, true, sdk);
                r.departure = sid.name;
                r.departureTransition = sid.tr;
                setRw(r.departureRunway, sid.rw);
            }
            if (star) {
                boundary(endA, star, false, sdk);
                r.arrival = star.name;
                r.arrivalTransition = star.tr;
                setRw(r.destinationRunway, star.rw);
            }
            if (!sid && draft.dep)
                setRw(r.departureRunway, draft.dep);
            if (!star && !app && draft.arr)
                setRw(r.destinationRunway, draft.arr);
            if (app) {
                if (star && star.rw && app.rw && star.rw !== app.rw)
                    throw Error('RWY MISMATCH');
                setRw(r.destinationRunway, app.rw);
                setRw(r.approach.runway, app.rw);
                r.approach.type = app.type;
                r.approach.suffix = app.suffix;
                r.approachTransition = app.tr;
                if (!app.rw)
                    r.approach.runway.number = sdk.RunwayUtils.getNumberString(0);
                const indexes = sdk.AirportUtils.findApproachIndexesFromIdentifier(endA, r.approach, app.tr);
                if (indexes.approachIndex < 0 ||
                    (app.tr && indexes.transitionIndex < 0) ||
                    endA.approaches[indexes.approachIndex].name !== app.name)
                    throw Error('APPROACH DIFF');
            }
            for (const leg of draft.legs) {
                const q = utils.emptyEnrouteLeg();
                const resolved = await lookup(leg.id, false, leg.hint);
                const detour = distance(startA, resolved) + distance(resolved, endA);
                if (!Number.isFinite(detour) || detour > Math.max(3 * direct, direct + 650))
                    throw Error(leg.id + ' FAR CHECK ID');
                q.fixIcao = resolved.icaoStruct;
                if (!leg.via && !r.enroute.length && sid && same(prev, q.fixIcao))
                    continue;
                if (leg.via) {
                    for (const point of await airway(prev, q.fixIcao, leg.via))
                        full.push(point);
                    q.via = leg.via;
                }
                else
                    full.push(q.fixIcao);
                r.enroute.push(q);
                prev = q.fixIcao;
            }
            expanded.clear();
            expanded.set(r, full);
            first.clear();
            first.set(r, await facility(r.enroute.length ? r.enroute[0].fixIcao : r.destinationAirport));
            return r;
        }
        async function rrProcedure(t) {
            if (!t.only || !t.proc || !Array.isArray(t.proc.words))
                throw Error('NO PROCEDURE');
            await ready();
            const draft = await resolveDraft(t, { lookup, facility, hasAirway, airwayPoints, same }, sdk);
            const route = await prepare(draft);
            t.draft = draft;
            return route;
        }
        const matches = rr5Match;
        async function execute(route, stillPowered, send = true) {
            await routeReady();
            if (!manager.avionicsRouteRequestResponse ||
                !manager.avionicsRouteRequestResponse.on ||
                !manager.sendRouteToAvionics ||
                !manager.requestAvionicsRoute)
                throw Error('NO READBACK API');
            if (!stillPowered())
                throw Error('NO POWER');
            const expected = JSON.parse(JSON.stringify(route));
            const input = { read: (n, u) => host.SimVar.GetSimVarValue(n, u) };
            const before = readFms(input, null), proof = rrProof(expected);
            if (send)
                await timeout(manager.sendRouteToAvionics(route), 3000);
            if (!stillPowered())
                throw Error('NOT CONFIRMED');
            let sub;
            try {
                const response = new Promise((ok, fail) => {
                    let requestId, early = [];
                    sub = manager.avionicsRouteRequestResponse.on((_, data) => {
                        if (!data)
                            return;
                        if (requestId === undefined) {
                            early.push(data);
                            return;
                        }
                        if (data.requestId === requestId)
                            ok(data.route);
                    });
                    Promise.resolve(manager.requestAvionicsRoute()).then((n) => {
                        if (!Number.isInteger(n)) {
                            fail(Error('BAD REQUEST ID'));
                            return;
                        }
                        requestId = n;
                        for (const d of early)
                            if (d.requestId === n)
                                ok(d.route);
                        early = [];
                    }, fail);
                });
                let reply = null;
                response.then((r) => {
                    reply = r;
                }, () => { });
                const start = Date.now();
                let cached = before;
                while (Date.now() - start < 20000) {
                    if (!stillPowered())
                        throw Error('NO POWER');
                    cached = readFms(input, cached);
                    if (cached && (!before || cached.serial > before.serial) && !cached.mod) {
                        if (cached.proof !== proof)
                            throw Error('FMS ROUTE DIFF');
                        return 'AVIONICS MATCH';
                    }
                    await new Promise((ok) => setTimeout(ok, 120));
                }
                throw Error(reply && !matches(expected, reply) ? 'FMS ROUTE DIFF' : 'NO FMS COMMIT');
            }
            finally {
                if (sub)
                    sub.destroy();
            }
        }
        return {
            ready,
            airwayPoints,
            sidExit,
            rrProcedure,
            lookup,
            current,
            airway,
            facility,
            prepare,
            execute,
            matches,
            destroy: () => {
                if (host.rr17Sim2020 && manager)
                    manager.destroy();
            },
            routesAvailable: () => !!sdk.FlightPlanRouteManager || (!!host.document && !host.rr17sdkError),
            status: () => (online ? 'READY' : sdk.FacilityLoader ? 'LOADED' : 'MISSING'),
            first: (r) => first.get(r),
            gpsActive: (r) => gps.active(r),
            loadGps: (r, alive, insert, reselect) => gps.load(r, alive, insert, expanded.get(r), reselect),
            check: (r, alive) => (gps.has(r) ? gps.check(r, alive) : execute(r, alive, false)),
        };
    }

    const glyph = {
        A: 'M0 7L2.5 0 5 7M1 4.5H4',
        B: 'M0 7V0H3Q5 0 5 1.7T3 3.4H0M3 3.4Q5 3.4 5 5.2T3 7H0',
        C: 'M5 1Q4 0 2.5 0Q0 0 0 3.5T2.5 7Q4 7 5 6',
        D: 'M0 7V0H2Q5 0 5 3.5T2 7Z',
        E: 'M5 0H0V7H5M0 3.5H4',
        F: 'M5 0H0V7M0 3.5H4',
        G: 'M5 1Q4 0 2.5 0Q0 0 0 3.5T2.5 7Q4 7 5 6V3.8H3',
        H: 'M0 0V7M5 0V7M0 3.5H5',
        I: 'M1 0H4M2.5 0V7M1 7H4',
        J: 'M1 0H5V5Q5 7 2.5 7T0 5',
        K: 'M0 0V7M5 0L0 4.5M2 2.7L5 7',
        L: 'M0 0V7H5',
        M: 'M0 7V0L2.5 5 5 0V7',
        N: 'M0 7V0L5 7V0',
        O: 'M2.5 0Q0 0 0 3.5T2.5 7T5 3.5T2.5 0Z',
        P: 'M0 7V0H3Q5 0 5 2T3 4H0',
        Q: 'M2.5 0Q0 0 0 3.5T2.5 7T5 3.5T2.5 0M3 5L5 7',
        R: 'M0 7V0H3Q5 0 5 2T3 4H0M2.5 4L5 7',
        S: 'M5 1Q4 0 2.5 0Q0 0 0 1.7Q0 3 2.5 3.5T5 5.3Q5 7 2.5 7Q1 7 0 6',
        T: 'M0 0H5M2.5 0V7',
        U: 'M0 0V4.8Q0 7 2.5 7T5 4.8V0',
        V: 'M0 0L2.5 7 5 0',
        W: 'M0 0L1 7 2.5 2.5 4 7 5 0',
        X: 'M0 0L5 7M5 0L0 7',
        Y: 'M0 0L2.5 3.5 5 0M2.5 3.5V7',
        Z: 'M0 0H5L0 7H5',
        0: 'M2.5 0Q0 0 0 3.5T2.5 7T5 3.5T2.5 0ZM.5 5.8L4.5 1.2',
        1: 'M1 1.5L2.5 0V7M1 7H4',
        2: 'M0 1.6Q.6 0 2.5 0Q5 0 5 1.7Q5 3 3 4.4L0 7H5',
        3: 'M0 .7Q1 0 2.5 0Q5 0 5 1.6T2.5 3.4H2Q5 3.4 5 5.2T2.5 7Q1 7 0 6.3',
        4: 'M4 7V0L0 4.8H5',
        5: 'M5 0H.6L0 3.4Q1 3 2.5 3Q5 3 5 5T2.5 7Q1 7 0 6.3',
        6: 'M4.5 0Q0 0 0 4.8Q0 7 2.5 7T5 5T2.5 3Q1 3 0 4',
        7: 'M0 0H5L1.5 7',
        8: 'M2.5 0Q.2 0 .2 1.7T2.5 3.4T4.8 1.7T2.5 0M2.5 3.4Q0 3.4 0 5.2T2.5 7T5 5.2T2.5 3.4',
        9: 'M.5 7Q5 7 5 2.2Q5 0 2.5 0T0 2T2.5 4Q4 4 5 3',
        '<': 'M4.5 1.4L.5 3.5 4.5 5.6',
        '>': 'M.5 1.4L4.5 3.5 .5 5.6',
        '(': 'M3.5 0Q1 3.5 3.5 7',
        ')': 'M1.5 0Q4 3.5 1.5 7',
        '-': 'M.5 3.5H4.5',
        '+': 'M0 3.5H5M2.5 1V6',
        '/': 'M0 7L5 0',
        '.': 'M2.5 6.5V7',
        ':': 'M2.5 1.8V2M2.5 5V5.2',
        '?': 'M0 1.5Q.4 0 2.5 0Q5 0 5 1.8Q5 3 2.5 4V4.8M2.5 6.7V7',
        '*': 'M2.5 1V6M0 2L5 5M0 5L5 2',
        '→': 'M0 3.5H5M2.5 1L5 3.5 2.5 6',
        '←': 'M5 3.5H0M2.5 1L0 3.5 2.5 6',
        'Δ': 'M0 7L2.5 0 5 7Z',
        '°': 'M2.5 0A1.4 1.4 0 1 1 2.49 0Z',
        "'": 'M3 0L2 2',
    };
    const phosphors = {
        amber: { glass: '#241005', text: '#fff125', highlight: '#ffed20', ink: '#482008', weight: 0.93 },
        green: { glass: '#010605', text: '#63ff4c', highlight: '#58f941', ink: '#063609', weight: 0.8 },
    };
    function drawPanel(view) {
        const palette = view.amber ? phosphors.amber : phosphors.green;
        const out = [
            '<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1004" viewBox="0 0 1080 1004">' +
                '<rect width="1080" height="1004" fill="' + palette.glass + '"/>',
        ];
        function text(t, x, y, w, h, align, rev) {
            if (!t)
                return;
            t = String(t).toUpperCase();
            const len = t.length * w;
            x -= align === 'right' ? len : align === 'center' ? len / 2 : 0;
            if (rev)
                out.push('<rect x="' +
                    (x - 2) +
                    '" y="' +
                    (y - h * 0.7) +
                    '" width="' +
                    (len + 4) +
                    '" height="' +
                    h * 1.4 +
                    '" fill="' +
                    palette.highlight +
                    '"/>');
            out.push('<g fill="none" stroke-linejoin="round" stroke-linecap="round" stroke-width="' +
                (rev ? 0.48 : palette.weight) +
                '" stroke="' +
                (rev ? palette.ink : palette.text) +
                '">');
            for (let i = 0; i < t.length; i++) {
                const d = glyph[t[i]];
                if (d)
                    out.push('<path transform="translate(' +
                        (x + (i + 0.17) * w) +
                        ' ' +
                        (y - h / 2) +
                        ') scale(' +
                        w * 0.131 +
                        ' ' +
                        h / 7 +
                        ')" d="' +
                        d +
                        '"/>');
            }
            out.push('</g>');
        }
        const maxWidth = view.msgLit || view.focus ? 820 : 1020;
        text(view.title, 540, 53, Math.min(41, maxWidth / view.title.length), 44, 'center');
        if (view.msgLit) {
            out.push('<g aria-label="MSG">');
            text('MSG', 32, 53, 27, 30, 'left', true);
            out.push('</g>');
        }
        if (view.focus)
            text('MCK', 1048, 53, 27, 30, 'right', true);
        for (let i = 0; i < 6; i++) {
            const row = view.rows[i] || [], y = [197, 333, 469, 605, 741, 877][i];
            if (view.airdrop && row[6]) {
                const center = row[6];
                const mid = center.x || 540;
                for (const [label, data, x, align, limit, reverse] of [
                    [row[2], row[0], 30, 'left', mid - 188, row[4]],
                    [center.label, center.value, mid, 'center', 262, center.reverse],
                    [row[3], row[1], 1050, 'right', 890 - mid, row[5]],
                ]) {
                    text(label, x, y - 59, Math.min(38, limit / Math.max(1, (label || '').length)), 36, align);
                    text(data, x, y, Math.min(43, limit / Math.max(1, (data || '').length)), 48, align, reverse);
                }
                continue;
            }
            for (let j = 0; j < 2; j++) {
                const t = row[j] || '', align = j ? 'right' : 'left', x = j ? 1050 : 30;
                if (view.airdrop) {
                    const label = row[j + 2] || '';
                    const limit = row[3 - j] ? 488 : 1010;
                    text(label, x, y - 59, Math.min(38, limit / Math.max(1, label.length)), 36, align);
                    text(t, x, y, Math.min(43, (row[1 - j] ? 494 : 1010) / Math.max(1, t.length)), 48, align, !!row[j + 4]);
                }
                else {
                    text(row[j + 2], x, y - 61, 30, 33, align);
                    text(t, x, y, Math.min(42, 494 / Math.max(1, t.length)), 53, align, !!row[j + 4]);
                }
            }
        }
        text('(' + (view.message || view.scratch || '').slice(0, 18), 28, 965, 40, 44, 'left');
        text(')', 788, 965, 40, 44, 'left');
        text(view.count || '1/1', 1046, 965, Math.min(38, 195 / (view.count || '1/1').length), 42, 'right');
        out.push('</svg>');
        return out.join('');
    }

    function draft(id) {
        return {
            id,
            fields: {},
            on: true,
            over: false,
            slow: false,
            dual: false,
            deck: false,
            timed: false,
            updateWind: false,
            exit: 'RAMP',
            chute: 'G12E',
            quantity: '1',
            config: 'FLAPS',
            complete: false,
        };
    }
    const dash = '----';
    function value(n, digits = 0) {
        return n == null || !Number.isFinite(n) ? dash : n.toFixed(digits);
    }
    function heading(n) {
        return n == null ? '---' : String(((Math.round(n) % 360) + 360) % 360).padStart(3, '0');
    }
    function position(n, lat) {
        if (n == null || Math.abs(n) > (lat ? 90 : 180))
            return dash;
        const seconds = Math.round(Math.abs(n) * 36000);
        return ((lat ? (n < 0 ? 'S' : 'N') : n < 0 ? 'W' : 'E') +
            String(Math.floor(seconds / 36000)).padStart(lat ? 2 : 3, '0') +
            '°' +
            String(Math.floor(seconds / 600) % 60).padStart(2, '0') +
            "'" +
            ((seconds % 600) / 10).toFixed(1).padStart(4, '0'));
    }
    function stamp(n) {
        if (n == null || n < 0 || n >= 86400)
            return dash;
        const tenths = Math.floor(n / 6);
        return (String(Math.floor(tenths / 600)).padStart(2, '0') +
            ((tenths % 600) / 10).toFixed(1).padStart(4, '0') +
            'Z');
    }
    function snapshot(r) {
        const h = r('PLANE HEADING DEGREES TRUE', 'degrees'), tr = r('GPS GROUND TRUE TRACK', 'degrees');
        const diff = h == null || tr == null ? null : Math.round(((tr - h + 540) % 360) - 180);
        const drift = diff == null ? '---' : (diff < 0 ? 'L' : 'R') + Math.abs(diff);
        return {
            gs: value(r('GROUND VELOCITY', 'knots')) + '/' + drift,
            hdg: h == null ? dash : value(h, 1) + 'T',
            radar: value(r('RADIO HEIGHT', 'feet')),
            wind: heading(r('AMBIENT WIND DIRECTION', 'degrees')) + '/' + value(r('AMBIENT WIND VELOCITY', 'knots')),
            lat: position(r('PLANE LATITUDE', 'degrees'), true),
            lon: position(r('PLANE LONGITUDE', 'degrees'), false),
            time: stamp(r('E:ZULU TIME', 'seconds')),
        };
    }
    const fields = {
        L1: ['name', /^[A-Z0-9 -]{1,10}$/],
        R1: ['axis', /^(?:[0-2]?\d?\d|3[0-5]\d|360)(?:\.\d)?[MT]?$/],
        R4: ['ipdist', /^\d{1,3}(?:\.\d)?$/],
        L5: ['stab', /^\d{1,3}(?:\.\d)?$/],
        R5: ['slowdown', /^\d{1,3}(?:\.\d)?$/],
        '1L1': ['tot', /^(?:[01]\d|2[0-3])[0-5]\d(?:\.\d)?Z?$/],
        '1R1': ['baro', /^(?:2[0-9]|3[0-4])\.\d\d$/],
        '1L2': ['alt', /^\d{1,5}$/],
        '1R2': ['entry', /^\d{1,3}(?:\.\d)?\/\d{1,3}(?:\.\d)?$/],
        '1L3': ['safety', /^\d{1,4}\/\d{1,4}$/],
        '1R3': ['exitAlt', /^\d{1,5}$/],
        '1L4': ['elev', /^-?\d{1,5}\/-?\d{1,5}$/],
        '1R4': ['esc', /^\d{1,4}$/],
        '1L5': ['wind', /^\d{1,3}\/\d{1,3}$/],
        '1R5': ['temp', /^-?\d{1,2}\/-?\d{1,2}$/],
        '1L6': ['dimensions', /^\d{1,5}\/\d{1,5}$/],
        '2L1': ['weight', /^\d{1,6}\/\d{1,4}$/],
        '2R1': ['lock', /^\d{1,3}$/],
        '2R2': ['fall', /^\d{1,3}(?:\.\d)?$/],
        '2L3': ['extract', /^[A-Z0-9 -]{1,8}$/],
        '2R3': ['vdt', /^\d{1,4}\/\d{1,3}(?:\.\d)?$/],
        '2R4': ['et', /^\d{1,3}(?:\.\d)?\/\d{1,3}(?:\.\d)?$/],
        '2L5': ['station', /^\d{1,4}$/],
        '2R5': ['ft', /^\d{1,3}(?:\.\d)?\/\d{1,5}$/],
        '3L2': ['ias', /^\d{1,3}$/],
        '3L3': ['angle', /^-?\d{1,2}(?:\.\d)?$/],
        '3L5': ['usable', /^\d{1,3}(?:\.\d)?$/],
        '3R3': ['entryIas', /^\d{1,3}$/],
        '3R5': ['exitIas', /^\d{1,3}$/],
        '3R4': ['entryVs', /^-?\d{1,4}$/],
        '3R6': ['vs', /^-?\d{1,4}$/],
        '4L2': ['adjust', /^-?\d{1,4}\/-?\d{1,4}$/],
        comboR1: ['gate', /^\d{1,3}$/],
        comboL6: ['correction', /^[LR]\d{1,3}\/[+-]?\d{1,3}$/],
        haloR1: ['dcel', /^\d{1,3}(?:\.\d)?$/],
        haloL2: ['dval', /^-?\d{1,4}$/],
        haloR2: ['hv', /^\d{1,3}(?:\.\d)?$/],
        haloR3: ['dist', /^\d{1,5}$/],
        haloR4: ['delay', /^\d{1,3}(?:\.\d)?$/],
        haloL5: ['act', /^\d{1,5}\/-?\d{1,2}$/],
    };
    function coordinate(s) {
        // Accept packed tenths as well as whole seconds within the 18-character scratchpad.
        const m = /^([NS])(\d{2})([0-5]\d)([0-5]\d)([EW])(\d{3})([0-5]\d)([0-5]\d)$/.exec(s.replace(/[ /]/g, '').replace(/^([NS]\d{6})\d([EW]\d{7})\d$/, '$1$2'));
        const frac = /^[NS]\d{6}(\d)[EW]\d{7}(\d)$/.exec(s.replace(/[ /]/g, ''));
        if (!m ||
            +m[2] > 90 ||
            +m[6] > 180 ||
            (+m[2] === 90 && +m[3] + +m[4] + +((frac === null || frac === void 0 ? void 0 : frac[1]) || 0) > 0) ||
            (+m[6] === 180 && +m[7] + +m[8] + +((frac === null || frac === void 0 ? void 0 : frac[2]) || 0) > 0))
            return null;
        return [
            m[1] + m[2] + '°' + m[3] + "'" + m[4] + '.' + ((frac === null || frac === void 0 ? void 0 : frac[1]) || '0'),
            m[5] + m[6] + '°' + m[7] + "'" + m[8] + '.' + ((frac === null || frac === void 0 ? void 0 : frac[2]) || '0'),
        ];
    }
    const sessionVar = 'L:RR17_CARGO_SESSION';
    const planKey = 'RR17_CARGO_PLANS_V1';
    const recallKey = 'RR17_CARGO_RECALL_V1';
    function storage() {
        const host = window;
        return typeof host.GetStoredData === 'function' && typeof host.SetStoredData === 'function' ? host : null;
    }
    function validDraft(p, i) {
        const shape = draft('AD0' + (i + 1));
        if (!p ||
            p.id !== shape.id ||
            !p.fields ||
            Array.isArray(p.fields) ||
            Object.keys(p).length !== Object.keys(shape).length ||
            !Object.keys(shape).every((k) => typeof p[k] === typeof shape[k]))
            return false;
        const limits = { G12D: 3, G12E: 3, G14: 1, 'T-10A': 1, RK: 2, RRC: 1 };
        if (!['FLAPS', '0/RET'].includes(p.config) ||
            !['DOOR', 'RAMP'].includes(p.exit) ||
            !/^[1-3]$/.test(p.quantity) ||
            !(+p.quantity <= limits[p.chute]))
            return false;
        return Object.keys(p.fields).every((key) => {
            const v = p.fields[key];
            if (typeof v !== 'string')
                return false;
            if (/^(ip|pi|carp)Lat$/.test(key))
                return /^[NS]\d{2}\u00b0\d{2}'\d{2}\.\d$/.test(v);
            if (/^(ip|pi|carp)Lon$/.test(key))
                return /^[EW]\d{3}\u00b0\d{2}'\d{2}\.\d$/.test(v);
            return Object.values(fields).some(([name, rule]) => key === name && rule.test(v));
        });
    }
    function cargoState(r) {
        const loaded = r('L:C17_PAYLOAD_MODE', 'enum') === 1 &&
            [3, 4].every((i) => r('PAYLOAD STATION WEIGHT:' + i, 'pounds') >= 10000);
        const mode = r('L:C17_AD_MODE', 'bool'), wp = r('L:C17_AD_DROP_WP', 'enum'), n = r('GPS FLIGHT PLAN WP COUNT');
        const count = Number.isInteger(n) && n > 0 ? n : 0;
        const valid = Number.isInteger(wp) && wp >= 1 && wp <= count;
        const active = loaded &&
            mode === 0 &&
            valid &&
            r('GPS FLIGHT PLAN WP INDEX') === wp &&
            r('GPS IS ACTIVE WAY POINT', 'bool') === 1;
        const seconds = active ? r('GPS WP ETE', 'seconds') : null;
        const meters = active ? r('GPS WP DISTANCE', 'meters') : null;
        const time = seconds != null && seconds >= 0 && seconds < 6000
            ? String(Math.floor(seconds / 60)).padStart(2, '0') +
                ':' +
                String(Math.floor(seconds % 60)).padStart(2, '0')
            : '--:--';
        return {
            loaded,
            mode,
            modeName: mode === 1 ? 'MANUAL' : mode === 0 ? 'AUTO' : dash,
            wp,
            count,
            valid,
            waypoint: (valid ? wp : '--') + '/' + (count || '--'),
            time,
            next: active ? (r('GPS WP NEXT ID', 'string') || dash).slice(0, 10) : dash,
            distance: meters != null && meters >= 0 ? (meters / 1852).toFixed(1) + 'NM' : dash,
        };
    }
    class Airdrop {
        constructor() {
            this.sheet = 'menu';
            this.index = 0;
            this.page = 0;
            this.returnTo = 'MSN';
            this.plans = [draft('AD01'), draft('AD02')];
            this.parent = 'menu';
            this.token = 0;
            this.raw = '';
            this.selected = 0;
            this.linkStatus = 'LOCAL';
        }
        pull(r) {
            var _a;
            const s = storage();
            if (!s) {
                this.linkStatus = 'LOCAL';
                return;
            }
            const token = (_a = r(sessionVar)) !== null && _a !== void 0 ? _a : 0;
            if (!Number.isInteger(token) || token < 0)
                throw Error('NO LINK');
            if (token !== this.token) {
                this.token = token;
                this.plans = [draft('AD01'), draft('AD02')];
                this.raw = '';
                this.selected = 0;
                if (!token)
                    this.index = 0;
                this.last = undefined;
            }
            this.linkStatus = 'READY';
            if (!token)
                return;
            const raw = s.GetStoredData(planKey);
            if (!raw || raw.length > 8192)
                throw Error('NO DATA');
            if (raw !== this.raw) {
                const data = JSON.parse(raw);
                if (data.token !== token ||
                    !Array.isArray(data.plans) ||
                    data.plans.length !== 2 ||
                    !data.plans.every(validDraft) ||
                    ![0, 1].includes(data.selected))
                    throw Error('BAD DATA');
                this.plans = data.plans;
                this.selected = data.selected;
                this.raw = raw;
            }
            if (this.sheet === 'menu' || this.sheet === 'link')
                this.index = this.selected;
            this.linkStatus = 'LINKED';
        }
        refresh(r) {
            try {
                this.pull(r);
                if (this.token && storage()) {
                    const raw = storage().GetStoredData(recallKey);
                    if (raw && raw.length < 1024) {
                        const { token, last } = JSON.parse(raw);
                        if (token === this.token &&
                            last &&
                            ['AD01', 'AD02'].includes(last.id) &&
                            ['gs', 'hdg', 'radar', 'wind', 'lat', 'lon', 'time'].every((k) => typeof last[k] === 'string' && last[k].length <= 24))
                            this.last = last;
                    }
                }
            }
            catch (_a) {
                this.linkStatus = 'CHECK LINK';
            }
        }
        async writeControl(io, key, unit, n) {
            await io.put(key, unit, n);
            for (let i = 0; i < 10; i++) {
                if (io.read(key, unit) === n)
                    return;
                await new Promise((resolve) => setTimeout(resolve, 50));
            }
            throw Error('READBACK');
        }
        async input(k, x, io) {
            var _a;
            if (this.sheet === 'link' && /^[LR][1-6]$/.test(k) && k !== 'R6') {
                const state = cargoState(io.read);
                if (!['L1', 'R1', 'L2'].includes(k))
                    return 'READ ONLY';
                if (!state.loaded)
                    return 'LOAD VIA TABLET';
                try {
                    if (k === 'L2') {
                        if (state.mode !== 0)
                            return 'SELECT AUTO';
                        if (!state.count)
                            return 'NO FLIGHT PLAN';
                        if (!x && state.valid)
                            return 'COPY ' + state.wp;
                        if (!/^\d{1,5}$/.test(x) || +x < 1 || +x > state.count)
                            return 'CHECK WAYPOINT';
                        if (+x !== state.wp)
                            await this.writeControl(io, 'L:C17_AD_DROP_WP', 'enum', +x);
                    }
                    else {
                        if (x)
                            return 'CLEAR ENTRY';
                        const mode = k === 'L1' ? 1 : 0;
                        if (state.mode !== mode)
                            await this.writeControl(io, 'L:C17_AD_MODE', 'bool', mode);
                    }
                    return 'USED';
                }
                catch (_b) {
                    return 'CHECK EFB MODE';
                }
            }
            const s = storage();
            if (!s) {
                // Do not accept isolated edits while cross-gauge storage is loading.
                if ((this.sheet === 'menu' && k === 'L6') ||
                    this.sheet === 'link' ||
                    k === 'INDEX' ||
                    (this.sheet === 'menu' && k === 'R6'))
                    return this.press(k, x);
                return 'EFB LINK OFFLINE';
            }
            try {
                this.pull(io.read);
            }
            catch (_c) {
                this.linkStatus = 'CHECK LINK';
                if (k === 'INDEX' ||
                    (k === 'R6' && this.sheet === 'menu') ||
                    (this.sheet === 'menu' && k === 'L6') ||
                    this.sheet === 'link')
                    return this.press(k, x);
                return 'CHECK EFB LINK';
            }
            const before = JSON.stringify(this.plans);
            const oldIndex = this.index, oldSheet = this.sheet, oldPage = this.page;
            const result = this.press(k, x);
            const edited = before !== JSON.stringify(this.plans);
            const choosing = oldSheet === 'menu' && /^[LR][12]$/.test(k);
            if (!edited && (!choosing || this.index === this.selected))
                return result;
            const target = edited ? oldIndex : this.index;
            try {
                // Publish the session marker only after the first packet is readable.
                const token = this.token || 1 + Math.floor(Math.random() * 16000000);
                if (((_a = io.read(sessionVar)) !== null && _a !== void 0 ? _a : 0) !== this.token || (this.token && s.GetStoredData(planKey) !== this.raw))
                    throw Error('CHANGED');
                const data = JSON.stringify({ token, selected: target, plans: this.plans });
                s.SetStoredData(planKey, data);
                if (s.GetStoredData(planKey) !== data)
                    throw Error('STORE');
                if (!this.token) {
                    await this.writeControl(io, sessionVar, 'number', token);
                    if (io.read(sessionVar) !== token || s.GetStoredData(planKey) !== data)
                        throw Error('SESSION');
                }
                this.token = token;
                this.selected = target;
                this.raw = data;
                this.linkStatus = 'LINKED';
                return result;
            }
            catch (_d) {
                this.plans = JSON.parse(before);
                this.index = oldIndex;
                this.sheet = oldSheet;
                this.page = oldPage;
                this.linkStatus = 'CHECK LINK';
                return 'RETRY EFB LINK';
            }
        }
        get d() {
            return this.plans[this.index];
        }
        // Delta's two simulated cargo stations lose 10,000 lb per bundle.
        // The green light alone is not evidence that a bundle left the aircraft.
        observe(r) {
            if (r('L:C17_PAYLOAD_MODE', 'enum') !== 1 || r('SIM ON GROUND', 'Bool') !== 0) {
                this.prior = undefined;
                return;
            }
            const weights = [3, 4].map((i) => r('PAYLOAD STATION WEIGHT:' + i, 'pounds'));
            const ok = weights.every((n) => n != null && n >= 0);
            if (ok &&
                this.prior &&
                r('L:C17_AD_GreenLT', 'Bool') === 1 &&
                weights.some((n, i) => Math.abs(this.prior[i] - n - 10000) < 1)) {
                this.refresh(r);
                const fingerprint = weights.join('/');
                if (this.token && this.linkStatus === 'LINKED') {
                    try {
                        const saved = JSON.parse(storage().GetStoredData(recallKey) || '{}');
                        if (saved.token === this.token &&
                            saved.fingerprint === fingerprint &&
                            Math.abs(Date.now() - saved.at) < 1500 &&
                            this.last) {
                            this.prior = weights;
                            return;
                        }
                    }
                    catch (_a) {
                        /* Replace an invalid previous recall. */
                    }
                }
                this.last = Object.assign(Object.assign({}, snapshot(r)), { id: this.plans[this.token ? this.selected : this.index].id });
                if (this.token && this.linkStatus === 'LINKED') {
                    try {
                        storage().SetStoredData(recallKey, JSON.stringify({ token: this.token, last: this.last, fingerprint, at: Date.now() }));
                    }
                    catch (_b) {
                        this.linkStatus = 'CHECK LINK';
                    }
                }
            }
            this.prior = ok ? weights : undefined;
        }
        enter(origin) {
            this.returnTo = origin;
            this.sheet = 'menu';
            this.page = 0;
        }
        open(sheet, page = 0) {
            this.sheet = sheet;
            this.page = sheet === 'main' || sheet === 'chutes' ? page : 0;
        }
        pages() {
            return this.sheet === 'main' ? 5 : this.sheet === 'chutes' ? 2 : 1;
        }
        back() {
            if (this.sheet === 'menu')
                return 'BACK';
            if (this.sheet === 'chutes' && this.parent !== 'menu')
                this.open(this.parent, 2);
            else
                this.open('menu');
            return '';
        }
        press(k, x) {
            const d = this.d, f = d.fields;
            if (k === 'EXEC')
                return 'DISPLAY ONLY';
            if (k === 'INDEX') {
                if (this.sheet === 'menu')
                    return 'BACK';
                this.open('menu');
                return '';
            }
            if (k === 'NEXTPAGE' || k === 'PREVPAGE') {
                this.page = (this.page + (k === 'NEXTPAGE' ? 1 : this.pages() - 1)) % this.pages();
                return '';
            }
            if (this.sheet === 'menu') {
                if (k === 'R6')
                    return this.back();
                if (k === 'L1' || k === 'L2') {
                    this.index = +k[1] - 1;
                    this.open('main');
                }
                else if (k === 'R1' || k === 'R2') {
                    this.index = +k[1] - 1;
                    this.open(k === 'R1' ? 'combo' : 'halo');
                }
                else if (k === 'L3') {
                    this.parent = 'menu';
                    this.open('chutes');
                }
                else if (k === 'R3')
                    this.open('recall');
                else if (k === 'L4')
                    this.open('main', 3);
                else if (k === 'R4')
                    this.open('main', 4);
                else if (k === 'L6')
                    this.open('link');
                else
                    return 'NOT AVAILABLE';
                return '';
            }
            if (this.sheet === 'chutes') {
                if (k === 'R6')
                    return this.back();
                const pick = this.choices()[+k[1] - 1];
                if (!pick)
                    return 'NOT AVAILABLE';
                const qty = x || '1';
                if (!/^[1-9]$/.test(qty) || +qty > pick[1])
                    return 'CHECK QTY';
                d.chute = pick[0];
                d.quantity = qty;
                this.back();
                return 'USED';
            }
            if (k === 'R6' && (this.sheet !== 'main' || (this.page !== 0 && this.page !== 3 && this.page !== 4)))
                return this.back();
            if (this.sheet === 'recall')
                return 'READ ONLY';
            if ((this.sheet === 'combo' && k === 'L3') || (this.sheet === 'main' && this.page === 2 && k === 'L4')) {
                this.parent = this.sheet;
                this.open('chutes', 1);
                return '';
            }
            if (this.sheet === 'main' && this.page === 4 && k === 'R1') {
                d.timed = !d.timed;
                return '';
            }
            if (this.sheet === 'combo' && k === 'L2') {
                d.exit = d.exit === 'DOOR' ? 'RAMP' : 'DOOR';
                return '';
            }
            if (this.sheet === 'main') {
                if (this.page === 0) {
                    if (k === 'R6') {
                        d.on = !d.on;
                        return '';
                    }
                    if (k === 'L4') {
                        d.over = !d.over;
                        return '';
                    }
                    if (k === 'L6') {
                        d.slow = !d.slow;
                        return '';
                    }
                    if (k === 'L2' || k === 'R2' || k === 'L3' || k === 'R3') {
                        const key = k[1] === '2' ? 'ip' : d.on ? 'pi' : 'carp';
                        if (x === 'DELETE') {
                            delete f[key + 'Lat'];
                            delete f[key + 'Lon'];
                            return 'USED';
                        }
                        const parts = coordinate(x);
                        if (!parts)
                            return 'NDDMMSSWDDDMMSS';
                        [f[key + 'Lat'], f[key + 'Lon']] = parts;
                        return 'USED';
                    }
                }
                if (this.page === 2) {
                    if (k === 'L2') {
                        d.exit = d.exit === 'DOOR' ? 'RAMP' : 'DOOR';
                        return '';
                    }
                    if (k === 'L6') {
                        d.dual = !d.dual;
                        return '';
                    }
                }
                if (this.page === 3) {
                    if (k === 'L1') {
                        d.config = d.config === 'FLAPS' ? '0/RET' : 'FLAPS';
                        d.deck = d.config === '0/RET';
                        return '';
                    }
                    if (k === 'R1') {
                        d.deck = !d.deck;
                        return '';
                    }
                    if (k === 'R6' && !x)
                        return this.back();
                }
                if (this.page === 4) {
                    if (k === 'L3') {
                        d.updateWind = !d.updateWind;
                        return '';
                    }
                    if (k === 'R6') {
                        d.complete = !d.complete;
                        return '';
                    }
                }
            }
            const prefix = this.sheet === 'main' ? String(this.page || '') : this.sheet;
            const rule = fields[prefix + k] ||
                (this.sheet === 'combo' && ['L1', 'R2', 'R3', 'R4', 'R5'].includes(k) ? fields['2' + k] : null);
            if (!rule)
                return 'READ ONLY';
            const [key, matcher] = rule;
            if (x === 'DELETE')
                delete f[key];
            else if (!x)
                return f[key] ? 'COPY ' + f[key] : 'ENTER DATA';
            else if (!x.trim() || !matcher.test(x) || (key === 'axis' && parseFloat(x) > 360))
                return 'INVALID ENTRY';
            else
                f[key] = x;
            return 'USED';
        }
        choices() {
            return this.page
                ? [
                    ['G12E', 3, '600-2.7K'],
                    ['G14', 1, '50-5K'],
                    ['RK', 2, 'KIT'],
                    ['RRC', 1, 'CRAFT'],
                ]
                : [
                    ['G12D', 3, ''],
                    ['G12E', 3, ''],
                    ['G14', 1, ''],
                    ['T-10A', 1, ''],
                ];
        }
        model(r, scratch, message) {
            var _a;
            const d = this.d, f = d.fields;
            const field = (k, suffix = '') => (f[k] ? f[k] + suffix : dash);
            const pick = (v) => (v ? 'YES' : 'NO');
            const tot = field('tot').replace(/(\d)$/, '$1Z');
            let title = d.id + ' ', rows = [], count = this.page + 1 + '/' + this.pages();
            if (this.sheet === 'menu') {
                title = 'AIRDROP INDEX';
                rows = [
                    ['<AD01', 'COMBO>', this.plans[0].fields.name || 'WAYPOINTS', 'AD01'],
                    ['<AD02', 'HALO>', this.plans[1].fields.name || 'WAYPOINTS', 'AD02'],
                    ['<CDS CHUTES', 'RECALL>', d.id, ((_a = this.last) === null || _a === void 0 ? void 0 : _a.id) || 'NO DROP'],
                    ['<FLIGHT DATA', 'PROGRESS>'],
                    [
                        r('L:C17_AD_GreenLT', 'Bool') === 1
                            ? 'GREEN'
                            : r('L:C17_AD_AmberLT', 'Bool') === 1
                                ? 'AMBER'
                                : r('L:C17_AD_RedLT', 'Bool') === 1
                                    ? 'RED'
                                    : '---',
                        r('L:C17_PAYLOAD_MODE', 'enum') === 1 ? 'AIRDROP' : 'STATIC',
                        'DROP LIGHT',
                        'PAYLOAD',
                    ],
                    ['<EFB LINK', 'RETURN>'],
                ];
            }
            else if (this.sheet === 'link') {
                title = 'EFB AIRDROP';
                const s = cargoState(r);
                rows = [
                    [
                        '<MANUAL',
                        'AUTO>',
                        'DROP MODE',
                        s.loaded ? s.modeName : 'NO LOAD',
                        s.loaded && s.mode === 1,
                        s.loaded && s.mode === 0,
                    ],
                    ['<' + s.waypoint, s.next, 'WP / COUNT', 'ACTIVE WP'],
                    [s.distance, s.time, 'WP DIST', 'WP ETE'],
                    [s.loaded ? 'LOADED' : 'USE TABLET', this.linkStatus, 'CARGO', 'DRAFT SYNC'],
                    [d.id, d.fields.name || dash, 'PLAN', 'CODE NAME'],
                    ['', 'RETURN>'],
                ];
            }
            else if (this.sheet === 'chutes') {
                title = 'CARP:CDS CHUTES';
                rows = this.choices().map(([name, max, desc], j) => {
                    const selected = name === d.chute;
                    return [
                        '→' + (selected ? d.quantity : '1'),
                        (desc ? desc + ' ' : '') + '*',
                        name + ':' + (max === 1 ? '1' : '1-' + max),
                        this.page ? ['LBS', '', 'RECOVERY', 'RAIDING'][j] : 'MAIN',
                        selected,
                        false,
                    ];
                });
                rows.push([], ['', 'RETURN>']);
            }
            else if (this.sheet === 'recall') {
                const s = this.last;
                title = ((s === null || s === void 0 ? void 0 : s.id) || d.id) + ' RECALL';
                rows = [
                    [(s === null || s === void 0 ? void 0 : s.gs) || dash, dash, 'GS/DRIFT', 'MEW'],
                    [(s === null || s === void 0 ? void 0 : s.hdg) || dash, dash, 'HDG', 'SFC WIND'],
                    [(s === null || s === void 0 ? void 0 : s.radar) || dash, (s === null || s === void 0 ? void 0 : s.wind) || dash, 'RADAR ALT', 'ALT WIND'],
                    [(s === null || s === void 0 ? void 0 : s.lat) || dash, (s === null || s === void 0 ? void 0 : s.lon) || dash, 'RELEASE LAT', '/ LONG'],
                    [dash, dash, 'CARP', 'REL POSN'],
                    [(s === null || s === void 0 ? void 0 : s.time) || dash, 'RETURN>', 'TOT'],
                ];
            }
            else if (this.sheet === 'halo') {
                title += 'HALO BALLISTICS';
                rows = [
                    ['', field('dcel'), '', 'DCEL TIME'],
                    [field('dval'), field('hv'), 'D VALUE', 'HV RT OF FALL'],
                    ['', field('dist'), '', 'DCEL DIST'],
                    ['', field('delay'), '', 'DELAY TIME'],
                    [field('act'), '', 'ACTUATION ALT AGL/TEMP'],
                    ['', 'RETURN>'],
                ];
            }
            else if (this.sheet === 'combo') {
                title += 'COMBO BALLISTICS';
                rows = [
                    [field('weight'), field('gate'), 'ELEM WT/STN', 'GATE'],
                    ['→' + d.exit, field('fall'), 'EXIT STN', 'RATE OF FALL'],
                    [d.chute + '/' + d.quantity, field('vdt'), 'MAIN/QTY', 'VD/TFC'],
                    ['', field('et'), '', 'ET/DQ'],
                    ['', field('ft'), '', 'FTT/FTD'],
                    [field('correction'), 'RETURN>', 'PI CORRECTION', ''],
                ];
            }
            else if (this.page === 0) {
                title += 'WAYPOINTS';
                const target = d.on ? 'pi' : 'carp';
                rows = [
                    [field('name'), field('axis'), 'CODE NAME', 'DZ AXIS'],
                    [field('ipLat'), field('ipLon'), 'IP'],
                    [field(target + 'Lat'), field(target + 'Lon'), target.toUpperCase()],
                    ['→' + pick(d.over), field('ipdist', 'NM'), 'IP OVERFLY', 'IP DIST'],
                    [field('stab', 'NM'), field('slowdown', 'NM'), 'STAB', 'SLOWDOWN'],
                    ['→' + (d.slow ? 'SLOW' : 'NORMAL'), (d.on ? 'ON' : 'OFF') + '←', 'DECEL', 'BALLISTICS'],
                ];
            }
            else if (this.page === 1) {
                title += 'DATA';
                rows = [
                    [tot, field('baro'), 'TOT', 'DZ BARO'],
                    [field('alt', 'AGL'), field('entry', 'NM'), 'DROP ALT', 'DZ ENTRY/EXIT'],
                    [field('safety'), field('exitAlt', 'FT'), 'TE/SAFETY', 'EXIT ALT'],
                    [field('elev'), field('esc'), 'EL/HI PT', 'DZ ESC'],
                    [field('wind'), field('temp'), 'PRED WIND', 'SFC/ALT TEMP'],
                    [field('dimensions'), 'RETURN>', 'LEAD/WIDTH'],
                ];
            }
            else if (this.page === 2) {
                title += 'BALLISTICS';
                rows = [
                    [field('weight'), field('lock'), 'ELEM WT/STN', 'LOCK'],
                    ['→' + d.exit, field('fall'), 'EXIT STN', 'RATE OF FALL'],
                    [field('extract'), field('vdt'), 'EXTRACTION', 'VD/TFC'],
                    [d.chute + '/' + d.quantity, field('et'), 'MAIN/QTY', 'ET/DQ'],
                    [field('station'), field('ft'), 'FWD STN', 'FTT/FTD'],
                    ['→' + pick(d.dual), 'RETURN>', 'DUAL ROW'],
                ];
            }
            else if (this.page === 3) {
                title += 'FLIGHT DATA';
                const stats = snapshot(r);
                const idx = r('FLAPS HANDLE INDEX', 'number');
                const pos = r('TRAILING EDGE FLAPS LEFT ANGLE', 'degrees');
                const head = d.deck
                    ? ['→' + d.config, 'DECK←', 'CONFIG', 'DECK/IAS']
                    : ['→' + d.config, value(idx) + '    ' + value(pos), 'CONFIG', 'FLAP IDX POS'];
                rows = [
                    head,
                    [f.ias || value(r('AIRSPEED INDICATED', 'knots')), dash, 'IAS', 'DECK RANGE'],
                    [field('angle'), field('entryIas'), 'DECK ANGLE', 'ENTRY IAS'],
                    [stats.hdg + '/' + stats.gs.split('/')[1], field('entryVs'), 'HDG/DRIFT', 'ENTRY V/S'],
                    [field('usable', 'S'), field('exitIas'), 'USABLE DZ', 'EXIT IAS'],
                    [dash, field('vs'), 'VIS DIST/TIME', 'EXIT V/S'],
                ];
            }
            else {
                title += 'PROGRESS';
                const gps = cargoState(r);
                const stats = snapshot(r);
                rows = [
                    [
                        d.on ? dash : 'BLSTICS OFF',
                        d.timed ? 'TIME*' : 'TMR*',
                        'CARP',
                        'VIS',
                        !d.on,
                        false,
                        { label: 'IND ALT', value: value(r('INDICATED ALTITUDE', 'feet')), x: 650 },
                    ],
                    [field('adjust'), dash, 'ADJUSTMENT', 'XTRK ERROR'],
                    ['→' + (d.updateWind ? 'AUTO' : 'ENT'), stats.wind, 'UPDT WIND', 'ALT WIND'],
                    [
                        gps.distance,
                        dash,
                        'WP DIST',
                        'MEW',
                        true,
                        false,
                        { label: 'WP ETE', value: gps.time, reverse: true },
                    ],
                    [tot, dash, 'TOT', 'SFC WIND', false, false, { label: 'ΔT', value: '----' }],
                    [dash, pick(d.complete) + '←', 'AD RNP/ANP', 'COMPLETE'],
                ];
            }
            return { title, rows, count, scratch, message, airdrop: true };
        }
    }

    const MAX_ROUTE_LENGTH = 4096;
    // Normalise the OFP text only. The CDU's FacilityLoader determines whether a
    // word is a SID, STAR, fix or airway in the current airport/route context.
    function rrProcSpec(raw, from, to, dep, arr) {
        if (typeof raw !== 'string' || raw.length > MAX_ROUTE_LENGTH)
            return null;
        const words = raw.trim().toUpperCase().split(/\s+/);
        function runway(s) {
            const value = String(s || '')
                .trim()
                .toUpperCase()
                .replace(/^RWY?/, '');
            return /^(0?[1-9]|[12][0-9]|3[0-6])[LCR]?$/.test(value)
                ? value.replace(/^([1-9])([LCR]?)$/, '0$1$2')
                : '';
        }
        function airport(first, expected, selected) {
            const planned = runway(selected);
            if (selected && !planned)
                return null;
            const word = words[first ? 0 : words.length - 1] || '';
            if (!expected || (word !== expected && !word.startsWith(expected + '/')))
                return planned;
            if (first)
                words.shift();
            else
                words.pop();
            if (word === expected)
                return planned;
            const specified = runway(word.slice(expected.length + 1));
            return specified && (!planned || specified === planned) ? specified : null;
        }
        const departure = airport(true, from, dep);
        const arrival = airport(false, to, arr);
        if (departure === null ||
            arrival === null ||
            !words.length ||
            words.some((w) => !/^[A-Z0-9]{1,8}$/.test(w)))
            return null;
        return { words, dep: departure, arr: arrival };
    }

    const MAX_LOG = 500;
    const MAX_DRAFT_LEGS = 158;
    const MAX_PACKET = 65536;
    const inlet = (v) => (typeof v === 'string' ? v.trim().toUpperCase() : '');
    const present = (v) => (typeof v === 'string' ? !!v.trim() && !/^(NONE|0)$/i.test(v.trim()) : !!v);
    function rrTransferProc(x) {
        if (!x)
            return null;
        let words = x.words;
        // A previous EFB can leave an explicit DCT-only procedure record in storage.
        // Convert its fields once. No procedure roles are inferred from the identifiers.
        if (words === undefined &&
            Array.isArray(x.fixes) &&
            x.fixes.length &&
            [x.sid, x.star].every((v) => typeof v === 'string' && /^[A-Z0-9]{0,8}$/.test(v)) &&
            x.fixes.every((v) => typeof v === 'string' && /^[A-Z0-9]{1,7}$/.test(v))) {
            words = [x.sid, ...x.fixes.join(' DCT ').split(' '), x.star].filter(Boolean);
        }
        if (!Array.isArray(words) || !words.every((w) => typeof w === 'string'))
            return null;
        const spec = rrProcSpec(words.join(' '), '', '', x.dep, x.arr);
        if (!spec ||
            spec.dep !== x.dep ||
            spec.arr !== x.arr ||
            spec.words.length !== words.length ||
            spec.words.some((w, i) => w !== words[i]))
            return null;
        return spec;
    }
    function rrOnly(data) {
        const bad = () => {
            throw Error('CHECK PREVIEW');
        };
        if (!data ||
            data.schema !== 2 ||
            !Number.isSafeInteger(data.time) ||
            data.time > Date.now() + 5000 ||
            Date.now() - data.time > 1800000 ||
            !Array.isArray(data.points) ||
            data.points.length < 2 ||
            data.points.length > MAX_LOG + 2)
            bad();
        const proc = data.reason ? null : rrTransferProc(data.proc);
        const { labels, types } = data;
        if (labels != null &&
            (!Array.isArray(labels) ||
                labels.length !== data.points.length ||
                labels.some((v) => typeof v !== 'string' || !/^[A-Z0-9]{0,8}$/.test(v))))
            bad();
        if (types != null &&
            (!Array.isArray(types) ||
                types.length !== data.points.length ||
                types.some((v) => !['', 'W', 'V', 'N', 'A'].includes(v))))
            bad();
        const points = data.points.map((p, i) => {
            if (!Array.isArray(p) || p.length !== 4)
                bad();
            const [id, lat, lon, direct] = p;
            const end = i === 0 || i === data.points.length - 1;
            const missing = lat === null && lon === null;
            if (typeof id !== 'string' ||
                !(end ? /^[A-Z][A-Z0-9]{3}$/ : /^[A-Z0-9]{1,7}$/).test(id) ||
                (!missing &&
                    (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180)) ||
                ![0, 1].includes(direct) ||
                (direct && end))
                bad();
            const label = labels && labels[i];
            const via = !i
                ? 'DEP'
                : end
                    ? 'ARR'
                    : direct
                        ? 'DCT'
                        : label && label !== 'DCT'
                            ? label
                            : proc
                                ? 'CHECK'
                                : 'GAP';
            return { id, lat, lon, via, type: types ? types[i] : '' };
        });
        if (points[0].id === points[points.length - 1].id)
            bad();
        return {
            time: data.time,
            only: true,
            reason: proc
                ? ''
                : [
                    'APPROACH',
                    'CHECK SID STAR',
                    'NAVLOG GAP',
                    'ROUTE FORMAT',
                    'UNSUPPORTED FIX',
                    'FIX GAP',
                    'CHECK DIRECT',
                    'NO NAVLOG',
                    'CHECK DEST',
                    'ROUTE TOO LONG',
                    'EMPTY ROUTE',
                    'CHECK FIX DATA',
                ].includes(data.reason)
                    ? data.reason
                    : 'CHECK TRANSFER',
            proc,
            plan: { preview: true, from: points[0].id, to: points[points.length - 1].id, legs: points },
        };
    }
    function logPosition(f) {
        function coordinate(x) {
            if (x == null || x === '')
                return null;
            if (typeof x === 'number')
                return x;
            if (typeof x === 'string' && /^-?[0-9]+(?:[.][0-9]+)?$/.test(x.trim()))
                return Number(x);
            return NaN;
        }
        const lat = coordinate(f.pos_lat), lon = coordinate(f.pos_long);
        if (lat === null && lon === null)
            return [null, null];
        if (lat === null ||
            lon === null ||
            !Number.isFinite(lat) ||
            !Number.isFinite(lon) ||
            Math.abs(lat) > 90 ||
            Math.abs(lon) > 180)
            throw Error('CHECK FIX DATA');
        return [lat, lon];
    }
    function rrRouteTools(host) {
        const key = 'RR17.C2.REVIEW.1';
        const code = (s, re) => typeof s === 'string' && re.test(s.trim().toUpperCase()) ? s.trim().toUpperCase() : '';
        const apt = (s) => code(s, /^[A-Z][A-Z0-9]{3}$/), fix = (s) => code(s, /^[A-Z0-9]{2,7}$/);
        function bad(m) {
            throw Error(m);
        }
        function validate(p) {
            if (!p ||
                !apt(p.from) ||
                !apt(p.to) ||
                p.from === p.to ||
                !Array.isArray(p.legs) ||
                p.legs.length > MAX_DRAFT_LEGS)
                bad('CHECK ROUTE');
            const legs = [];
            for (let a of p.legs) {
                if (!a ||
                    !fix(a.id) ||
                    (a.via && !code(a.via, /^[A-Z0-9]{1,7}$/)) ||
                    (!legs.length && a.via) ||
                    (legs.length && legs[legs.length - 1].id === fix(a.id)))
                    bad('CHECK LEGS');
                const leg = { id: fix(a.id), via: a.via || '' };
                if (a.hint != null) {
                    const h = a.hint;
                    if (!Number.isFinite(h.lat) ||
                        !Number.isFinite(h.lon) ||
                        Math.abs(h.lat) > 90 ||
                        Math.abs(h.lon) > 180 ||
                        !['V', 'N', 'W', 'A', ''].includes(h.type))
                        bad('CHECK FIX DATA');
                    leg.hint = { lat: h.lat, lon: h.lon, type: h.type };
                }
                legs.push(leg);
            }
            if (apt(p.from) === apt(p.to))
                bad('CHECK ROUTE');
            return { from: apt(p.from), to: apt(p.to), legs };
        }
        function decode(data) {
            const o = data && data.origin, d = data && data.destination, g = data && data.general;
            if (!o || !d || !g || !apt(o.icao_code) || !apt(d.icao_code) || typeof g.route !== 'string')
                bad('CHECK OFP');
            const from = apt(o.icao_code), to = apt(d.icao_code);
            const raw = g.route.trim().toUpperCase().replace(/\s+/g, ' ');
            if (from === to || raw.length > MAX_ROUTE_LENGTH || /[^A-Z0-9 /.+_-]/.test(raw))
                bad('CHECK ROUTE');
            const spec = rrProcSpec(raw, from, to, o.plan_rwy, d.plan_rwy);
            const words = spec ? spec.words : [];
            const warnings = [];
            const warn = (message) => {
                if (!warnings.includes(message))
                    warnings.push(message);
            };
            if (!raw)
                warn('EMPTY ROUTE');
            if (!spec)
                warn('ROUTE FORMAT');
            if (present(g.approach) || present(d.approach))
                warn('APPROACH');
            const procedureNames = [g.sid, o.sid, g.star, d.star].filter(present);
            if (procedureNames.some((v) => !words.includes(inlet(v))))
                warn('CHECK SID STAR');
            // The OFP route is authoritative. The log can provide position and facility
            // hints but can omit an exit or include every point on an airway.
            const navlog = data.navlog && data.navlog.fix;
            const points = navlog == null ? [] : Array.isArray(navlog) ? navlog : [navlog];
            if (points.length > MAX_LOG)
                bad('CHECK NAVLOG');
            const log = [[from, ...logPosition(o), 0]];
            const labels = [''], types = ['A'];
            let destination = false, direct = procedureNames.length === 0;
            for (const item of points) {
                if (!item || typeof item.ident !== 'string') {
                    warn('FIX GAP');
                    continue;
                }
                const id = inlet(item.ident), type = inlet(item.type), via = inlet(item.via_airway);
                if (id === from && log.length === 1)
                    continue;
                if (id === to && !destination) {
                    destination = true;
                    continue;
                }
                if (destination) {
                    warn('CHECK DEST');
                    continue;
                }
                if (!words.includes(id) &&
                    (id === 'TOD' || id === 'TOC') &&
                    ['LTLG', 'PSEUDO', 'MISC', 'WPT', ''].includes(type))
                    continue;
                if (['RWY', 'RUNWAY', 'SID', 'STAR'].includes(type)) {
                    direct = false;
                    continue;
                }
                if (!/^[A-Z0-9]{1,7}$/.test(id) ||
                    (type === 'APT' && !apt(id)) ||
                    !['WPT', 'VOR', 'NDB', 'FIX', 'INT', 'DME', 'VOR/DME', 'VORDME', 'APT', ''].includes(type)) {
                    warn('UNSUPPORTED FIX');
                    continue;
                }
                if (via !== 'DCT' || String(item.is_sid_star) === '1')
                    direct = false;
                const kind = ['VOR', 'VORDME', 'VOR/DME', 'DME'].includes(type)
                    ? 'V'
                    : type === 'NDB'
                        ? 'N'
                        : type === 'APT'
                            ? 'A'
                            : '';
                labels.push(via !== 'DCT' && words.includes(via) ? via : '');
                types.push(kind);
                log.push([id, ...logPosition(item), via === 'DCT' ? 1 : 0]);
            }
            log.push([to, ...logPosition(d), 0]);
            labels.push('');
            types.push('A');
            // Keep the existing draft transfer for positively identified direct legs.
            // Any additional route word (including an airway) goes through the CDU
            // database, even if the log is missing all the intermediate waypoints.
            const ids = words.filter((w) => w !== 'DCT'), fixes = log.slice(1, -1);
            let plan = null;
            if (!warnings.length &&
                direct &&
                fixes.length <= MAX_DRAFT_LEGS &&
                fixes.length === ids.length &&
                !words.some((w, i) => w === 'DCT' && i && words[i - 1] === 'DCT') &&
                (fixes.length > 0 || (words.length === 1 && words[0] === 'DCT')) &&
                fixes.every(([id], i) => id === ids[i] && fix(id) && (!i || id !== ids[i - 1]))) {
                const legs = fixes.map(([id, lat, lon], i) => {
                    const leg = { id, via: '' };
                    if (lat !== null && lon !== null)
                        leg.hint = { lat, lon, type: types[i + 1] };
                    return leg;
                });
                plan = validate({ from, to, legs });
            }
            const reason = warnings[0] || '';
            return {
                reason,
                proc: reason || plan ? null : spec,
                log: plan ? null : log,
                labels: plan ? undefined : labels,
                types: plan ? undefined : types,
                from,
                to,
                plan,
                warnings,
                route: raw,
                cycle: code(data.params && data.params.airac, /^\d{4}$/) || '----',
            };
        }
        async function fetchOFP(user) {
            if (!/^[1-9][0-9]{0,9}$/.test(user))
                bad('CHECK PILOT ID');
            let timer;
            const controller = typeof host.AbortController === 'function' ? new host.AbortController() : null;
            try {
                const req = async () => {
                    const options = {
                        method: 'GET',
                        credentials: 'omit',
                        cache: 'no-store',
                        redirect: 'error',
                        referrerPolicy: 'no-referrer',
                    };
                    if (controller)
                        options.signal = controller.signal;
                    const res = await host.fetch('https://www.simbrief.com/api/xml.fetcher.php?userid=' + user + '&json=1&stamp=' + Date.now(), options);
                    if (!res.ok)
                        bad(res.status === 400 || res.status === 404 ? 'NO OFP FOUND' : 'SIMBRIEF OFFLINE');
                    const body = await res.text();
                    if (body.length > 6000000)
                        bad('OFP TOO LARGE');
                    return decode(JSON.parse(body));
                };
                return await Promise.race([
                    req(),
                    new Promise((_, reject) => {
                        timer = setTimeout(() => {
                            if (controller)
                                controller.abort();
                            reject(Error('REQUEST TIMEOUT'));
                        }, 15000);
                    }),
                ]);
            }
            catch (e) {
                bad(/^[A-Z ]{1,22}$/.test(e.message) ? e.message : 'SIMBRIEF OFFLINE');
            }
            finally {
                clearTimeout(timer);
            }
        }
        function read() {
            if (typeof host.GetStoredData !== 'function')
                bad('NO TABLET LINK');
            const s = host.GetStoredData(key);
            if (!s)
                bad('NO TABLET DRAFT');
            if (typeof s !== 'string' || s.length > MAX_PACKET)
                bad('CHECK TRANSFER');
            let obj;
            try {
                obj = JSON.parse(s);
            }
            catch (e) {
                bad('CHECK TRANSFER');
            }
            if (obj && obj.schema === 2)
                return rrOnly(obj);
            if (!obj ||
                obj.schema !== 1 ||
                !Number.isSafeInteger(obj.time) ||
                obj.time > Date.now() + 5000 ||
                Date.now() - obj.time > 30 * 60000)
                bad('DRAFT EXPIRED');
            return { time: obj.time, plan: validate(obj.plan) };
        }
        function publish(preview) {
            if (preview && !preview.plan && preview.log) {
                const packet = {
                    schema: 2,
                    time: Date.now(),
                    points: preview.log,
                    labels: preview.labels,
                    types: preview.types,
                    reason: preview.reason,
                    proc: preview.proc || null,
                };
                const expected = rrOnly(packet);
                if (typeof host.SetStoredData !== 'function')
                    bad('NO TABLET LINK');
                const encoded = JSON.stringify(packet);
                if (encoded.length > MAX_PACKET)
                    bad('ROUTE TOO LONG');
                host.SetStoredData(key, encoded);
                if (JSON.stringify(read()) !== JSON.stringify(expected))
                    bad('CHECK PREVIEW');
                return;
            }
            if (!preview || !preview.plan || preview.warnings.length)
                bad('CHECK ROUTE');
            if (typeof host.SetStoredData !== 'function')
                bad('NO TABLET LINK');
            const data = { schema: 1, time: Date.now(), plan: validate(preview.plan) };
            host.SetStoredData(key, JSON.stringify(data));
            if (JSON.stringify(read()) !== JSON.stringify({ time: data.time, plan: data.plan }))
                bad('CHECK TRANSFER');
        }
        function clear() {
            if (typeof host.SetStoredData !== 'function')
                bad('NO TABLET LINK');
            host.SetStoredData(key, '');
            if (host.GetStoredData(key))
                bad('CHECK TRANSFER');
        }
        return { read, publish, clear, fetchOFP, decode, validate };
    }

    // The D2 request and D3 feedback slots are one-based. Legacy MFDX only has
    // one MAP enum, even though the ND buttons select two separate map formats.
    const mfdLabels = ['OFF', 'PFD', 'CMP', 'MAP', 'ENG', 'EXP', 'OIL', 'CFG', 'CHT', 'TFC', 'SKE', 'WXR', 'CTR'];
    const legacyMfdMode = (slot) => slot === 12 ? 2 : slot - 1;
    const nextNdMode = (mode) => mode === 2 ? 1 : mode === 1 ? 7 : mode === 7 ? 11 : 2;
    function registerCdu(head, tag) {
        // Simulator only. No implicit autopilot command on import, validation or execution.
        // A cockpit key may request a GPS source or NAV hold only for a verified route.
        // The physical Delta LNAV button sends its request directly to the shared FMS.
        async function rrLink(h, command) {
            const { io, nav } = h, verified = h.ack;
            const guard = () => {
                if (!io.powered(head) || !verified || h.ack !== verified || h.page !== 'LINK')
                    throw Error('CHECK EXEC');
                if (!verified.gps)
                    throw Error('USE PILOT GPS');
                if (verified.draft !== JSON.stringify(h.plan))
                    throw Error('DRAFT CHANGED');
                if (io.read('AUTOPILOT APPROACH HOLD', 'Bool') !== 0 ||
                    io.read('GPS IS DIRECTTO FLIGHTPLAN', 'Bool') !== 0)
                    throw Error('CHECK NAV MODE');
                if (!io.yes('GPS IS ACTIVE FLIGHT PLAN') || !io.yes('GPS IS ACTIVE WAY POINT'))
                    throw Error('NO GPS LEG');
                const point = verified.gps ? nav.gpsActive(verified.route) : verified.first;
                const lat = io.read('GPS WP NEXT LAT', 'degrees'), lon = io.read('GPS WP NEXT LON', 'degrees');
                if (!point ||
                    !Number.isFinite(lat) ||
                    !Number.isFinite(lon) ||
                    !Number.isFinite(point.lat) ||
                    !Number.isFinite(point.lon) ||
                    io.read('GPS WP NEXT ID', 'string') !== point.icaoStruct.ident ||
                    Math.abs(point.lat - lat) > 0.001 ||
                    Math.abs(point.lon - lon) > 0.001)
                    throw Error('LEG MISMATCH');
            };
            guard();
            await nav.check(verified.route, () => io.powered(head));
            guard();
            const gps = () => io.read('GPS DRIVES NAV1', 'Bool'), hold = () => io.read('AUTOPILOT NAV1 LOCK', 'Bool');
            if (command === 'SOURCE') {
                if (gps() === 1)
                    return 'GPS SELECTED';
                if (gps() !== 0 || hold() !== 0 || io.read('AUTOPILOT MASTER', 'Bool') !== 0)
                    throw Error('CHECK AP SOURCE');
                await io.put('K:TOGGLE_GPS_DRIVES_NAV1', 'number', 0);
            }
            else if (command === 'TRACK') {
                if (gps() !== 1)
                    throw Error('SELECT GPS');
                if (!io.yes('AUTOPILOT MASTER') && !io.yes('AUTOPILOT FLIGHT DIRECTOR ACTIVE'))
                    throw Error('CHECK AP OR FD');
                if (hold() === 1)
                    return 'NAV HOLD ON';
                if (hold() !== 0)
                    throw Error('CHECK NAV HOLD');
                await io.put('K:AP_NAV1_HOLD_ON', 'number', 0);
            }
            else
                throw Error('CHECK REQUEST');
            for (let i = 0; i < 18; i++) {
                guard();
                if (gps() === 1 && (command === 'SOURCE' || hold() === 1))
                    return command === 'SOURCE' ? 'GPS SELECTED' : 'NAV HOLD ON';
                await new Promise((resolve) => setTimeout(resolve, 60));
            }
            throw Error('MODE UNCONFIRMED');
        }
        // Original single-line glyphs. All drawing is in the 1080 by 1004 panel texture.
        // Local X extents on DU glass: +83.48 to -79.08 mm. L1..L6 +51.6 to -59 mm.
        const side = ((head - 1) % 2) + 1, seat = side === 1 ? 'P' : 'CP', paired = head > 2 ? head - 2 : head + 2;
        const focusName = 'L:RR17_' + seat + '_FWD';
        // The preview channel has room for 160 points including both airports.
        const draftLimit = 158;
        const blankPlan = () => ({ from: '', to: '', legs: [] });
        const fmt = (x, d = 0) => (Number.isFinite(x) ? x.toFixed(d) : '---');
        const trim = (x, n = 12) => String(x || '').slice(0, n);
        const mhz = (x) => (x ? (x / 1000000).toFixed(3) : '---.---');
        // Numeric aircraft-local route channel. Each CDU owns one slot. No database or account data persisted.
        // Publish only complete geometry, then commit the positive serial last.
        function rrPreview(h, secondary = false) {
            const prefix = (secondary ? 'L:RR17_SEC_' : 'L:RR17_D1_') + head + '_';
            const put = (k, v) => {
                const send = (key, x) => h.io.put(prefix + key, 'number', x);
                if (!['BEAT', 'SERIAL', 'COMMIT'].includes(k))
                    return send(k, v);
                return Promise.all([send(k + 'HI', Math.floor(v / 1000000)), send(k, v % 1000000)]);
            };
            let nextBeat = 0, last = '', serial = 0, when = 0, dirty = false, accepted = false, writing = false, retryAt = 0, active = false;
            const clean = (p) => ({
                from: p.from,
                to: p.to,
                sid: p.sid,
                legs: p.legs.map((l) => ({ id: l.id, via: l.via || '', hint: l.hint })),
            });
            const current = () => secondary ? clean(h.sec) : h.page === 'TABLET' && h.transfer && h.transfer.only ? h.transfer.plan : clean(h.plan);
            const pack = (s) => {
                let n = 0;
                if (!/^[A-Z0-9]{1,7}$/.test(s))
                    throw Error('IDENT');
                for (const ch of s)
                    n = n * 37 + parseInt(ch, 36) + 1;
                return n;
            };
            function point(f) {
                const i = f.icaoStruct;
                if (!Number.isFinite(f.lat) ||
                    Math.abs(f.lat) > 90 ||
                    !Number.isFinite(f.lon) ||
                    Math.abs(f.lon) > 180)
                    throw Error('POS');
                return [pack(i.ident), f.lat, f.lon, Math.max(0, 'AWVN'.indexOf(i.type) + 1)];
            }
            async function resolve(p, valid) {
                if (!p.from || !p.to || p.from === p.to || p.legs.length > draftLimit)
                    throw Error('GAP');
                const list = [point(await h.nav.lookup(p.from, true))];
                let prev = p.sid ? await h.nav.sidExit(p) : null;
                if (prev && p.legs.length && (p.legs[0].via || p.legs[0].id !== prev.ident)) {
                    list.push(point(await h.nav.facility(prev)));
                }
                for (const l of p.legs) {
                    if (!valid())
                        throw Error('CHANGED');
                    const f = await h.nav.lookup(l.id, false, l.hint);
                    if (l.via) {
                        const chain = await h.nav.airway(prev, f.icaoStruct, l.via);
                        if (!chain.length)
                            throw Error('GAP');
                        if (list.length + chain.length >= 160)
                            return [];
                        for (const i of chain) {
                            if (!valid())
                                throw Error('CHANGED');
                            list.push(point(await h.nav.facility(i)));
                        }
                    }
                    else
                        list.push(point(f));
                    prev = f.icaoStruct;
                }
                list.push(point(await h.nav.lookup(p.to, true)));
                if (list.length > 160)
                    return [];
                return list;
            }
            async function publish(id, p, ack) {
                const valid = () => serial === id && h.root && h.power && JSON.stringify(current()) === last;
                try {
                    let list = [], state = 0;
                    if (p.preview) {
                        // An OFP may have a valid route string but no positional navlog. Never invent coordinates.
                        if (p.legs.length > 2 &&
                            p.legs.length <= 160 &&
                            p.legs.every((l) => Number.isFinite(l.lat) && Number.isFinite(l.lon))) {
                            list = p.legs.map((l, i) => [
                                pack(l.id),
                                l.lat,
                                l.lon,
                                (i === 0 || i === p.legs.length - 1 ? 1 : 2) + (l.via === 'GAP' ? 10 : 0),
                            ]);
                            state = 3;
                        }
                    }
                    else if (p.from || p.to || p.legs.length) {
                        try {
                            list = await resolve(p, valid);
                            state = !list.length ? 0 : ack ? 2 : 1;
                        }
                        catch (_) {
                            state = -1;
                            retryAt = Date.now() + 30000;
                        }
                    }
                    if (!valid())
                        return;
                    for (let j = 0; j < list.length; j += 5) {
                        if (!valid())
                            return;
                        const values = [];
                        list
                            .slice(j, j + 5)
                            .forEach((pt, i) => pt.forEach((x, k) => values.push(put('P' + (j + i) + '_' + k, x))));
                        await Promise.all(values);
                    }
                    if (!valid())
                        return;
                    await Promise.all([put('N', list.length), put('STATE', state)]);
                    if (valid())
                        await put('COMMIT', id);
                }
                catch (_) {
                    retryAt = Date.now() + 8000;
                }
                finally {
                    writing = false;
                }
            }
            return function tick(on) {
                const now = Date.now();
                if (!on) {
                    if (active) {
                        active = false;
                        serial++;
                        dirty = false;
                        last = '';
                        retryAt = 0;
                        put('BEAT', 0).catch(() => { });
                    }
                    return;
                }
                const p = current(), key = JSON.stringify(p);
                const ack = !secondary && !p.preview && !!h.ack && h.ack.gps && h.ack.draft === JSON.stringify(h.plan);
                if (!p.from && !p.to && !p.legs.length) {
                    if (active) {
                        active = false;
                        serial++;
                        dirty = false;
                        last = '';
                        retryAt = 0;
                        put('BEAT', 0).catch(() => { });
                    }
                    return;
                }
                if (!active || key !== last || accepted !== ack) {
                    active = true;
                    last = key;
                    accepted = ack;
                    serial = Math.max(now, serial + 1);
                    when = now + (ack ? 0 : 650);
                    dirty = true;
                    retryAt = 0;
                    nextBeat = 0;
                    put('SERIAL', serial).catch(() => { });
                }
                if (now >= nextBeat) {
                    nextBeat = now + 1500;
                    put('BEAT', now).catch(() => { });
                }
                if (!writing && retryAt && now >= retryAt) {
                    retryAt = 0;
                    dirty = true;
                }
                if (!writing && dirty && now >= when) {
                    writing = true;
                    dirty = false;
                    publish(serial, p, ack);
                }
            };
        }
        class RRDisplay extends BaseInstrument {
            constructor() {
                super(...arguments);
                // Local to this display for the instrument session, independent of the
                // selected page, material brightness, and the shared route.
                this.amber = false;
                this.airdrop = new Airdrop();
                this.lamp = 'L:RR17_DU_' + tag + '_MSG';
                this.root = null;
                this.pickDirect = false;
            }
            get templateID() {
                return 'RR17_' + tag;
            }
            get isInteractive() {
                return true;
            }
            get IsGlassCockpit() {
                return true;
            }
            connectedCallback() {
                super.connectedCallback();
                this.boot();
                if (this.recover == null && typeof setInterval === 'function')
                    this.recover = setInterval(() => this.refresh(), 350);
            }
            refresh() {
                const node = this.querySelector('.rr17');
                if (!node)
                    return;
                if (!this.root)
                    this.boot();
                else if (this.root !== node) {
                    this.root = node;
                    this.signature = '';
                    this.paint();
                }
                else if (Date.now() - (this.last || 0) > 340)
                    this.paint();
                this.updateLamp();
            }
            Init() {
                super.Init();
                this.boot();
            }
            disconnectedCallback() {
                if (this.recover != null)
                    clearInterval(this.recover);
                this.recover = null;
                if (this.io)
                    this.updateLamp(false);
                if (this.nav)
                    this.nav.destroy();
                this.session = (this.session || 0) + 1;
                this.root = null;
                if (typeof super.disconnectedCallback === 'function')
                    super.disconnectedCallback();
            }
            boot() {
                if (this.root)
                    return;
                this.root = this.querySelector('.rr17');
                if (!this.root)
                    return;
                this.io = createIO(typeof SimVar === 'undefined' ? window.SimVar : SimVar);
                this.nav = navService(window, head);
                this.link = rrRouteTools(window);
                this.ack = null;
                this.transfer = null;
                this.navReady = false;
                this.plan = blankPlan();
                this.sec = blankPlan();
                this.page = head === 3 ? 'PROG' : head === 4 ? 'COMM' : 'IDX';
                this.start = this.page;
                this.pageNo = 0;
                this.scratch = '';
                this.msg = '';
                this.busy = false;
                this.efb = [];
                this.readyRoute = null;
                this.session = 1;
                this.power = false;
                this.paint();
            }
            Update() {
                super.Update();
                if (!this.root || this.root.isConnected === false)
                    this.refresh();
                if (!this.root || Date.now() - (this.last || 0) < 180)
                    return;
                this.paint();
                this.updateLamp();
            }
            // The MSG lamp follows settled messages, never keystrokes or short-lived busy prompts.
            updateLamp(lit = this.power && !this.busy && !!this.msg) {
                const desired = lit ? 1 : 0;
                if (this.io.read(this.lamp) === desired)
                    return;
                try {
                    this.io.put(this.lamp, 'number', desired).catch(() => { });
                }
                catch (_) {
                    // A missing annunciator must never disable the screen.
                }
            }
            target() {
                return this.io.powered(paired) ? (this.io.yes(focusName) ? side + 2 : side) : head;
            }
            onInteractionEvent(args) {
                const e = decodeEvent(typeof args === 'string' ? args : args && args[0]);
                if (!e || !this.root || !this.io.powered(head))
                    return;
                if ((e.head && e.head !== head) || (e.seat && e.seat !== side))
                    return;
                if (e.mcp) {
                    if (this.page === 'MAP')
                        this.paint();
                    return;
                }
                if (e.seat && this.target() !== head)
                    return;
                if (this.busy)
                    return;
                return this.press(e.key);
            }
            syncFms() {
                const old = this.shared;
                this.shared = readFms(this.io, old);
                if (this.shared !== old) {
                    if (this.page === 'ALEGS' || this.page === 'AFPL')
                        this.pageNo = 0;
                }
            }
            async candidates(id, plan, j) {
                const ids = await this.nav.lookup(id, false, { choices: true }), list = [];
                for (let i = 0; i < ids.length; i += 6) {
                    const part = await Promise.all(ids.slice(i, i + 6).map((q) => this.nav.facility(q).catch(() => null)));
                    for (const f of part)
                        if (f)
                            list.push(f);
                }
                if (!list.length)
                    throw Error(id + ' NOT LOADED');
                if (list.length !== ids.length)
                    throw Error(id + ' RETRY SEARCH');
                if (list.length > 1) {
                    let ref = j && plan.legs[j - 1] && plan.legs[j - 1].hint;
                    if (!ref && plan.from)
                        try {
                            ref = await this.nav.lookup(plan.from, true);
                        }
                        catch (_) { }
                    if (!ref)
                        ref = {
                            lat: this.io.read('PLANE LATITUDE', 'degrees'),
                            lon: this.io.read('PLANE LONGITUDE', 'degrees'),
                        };
                    if (Number.isFinite(ref.lat) && Number.isFinite(ref.lon)) {
                        const r = Math.PI / 180, dist = (f) => Math.acos(Math.min(1, Math.max(-1, Math.sin(ref.lat * r) * Math.sin(f.lat * r) +
                            Math.cos(ref.lat * r) * Math.cos(f.lat * r) * Math.cos((ref.lon - f.lon) * r))));
                        list.sort((a, b) => dist(a) - dist(b));
                    }
                }
                return list;
            }
            async draftSelect(key, x) {
                const plan = this.plan, field = { L1: 'sid', R1: 'star', R2: 'app' }[key], origin = field === 'sid';
                const airport = origin ? plan.from : plan.to;
                if (!airport)
                    return this.fail(origin ? 'ENTER ORIGIN' : 'ENTER DEST');
                if (x === 'DELETE') {
                    delete plan[field];
                    this.ack = null;
                    this.scratch = '';
                    this.msg = 'REMOVED';
                    return;
                }
                if (x)
                    return this.fail('CLEAR ENTRY');
                await this.run('READ ' + airport, async () => {
                    const apt = await this.nav.lookup(airport, true);
                    const procs = (origin ? apt.departures : field === 'star' ? apt.arrivals : apt.approaches) || [];
                    if (!procs.length)
                        throw Error('NO ' + field.toUpperCase() + ' AT ' + airport);
                    return { airport, field, procs, stage: 0, list: procs };
                }, (a) => {
                    this.draftPicker = a;
                    this.goto('DRAFTLIST');
                });
            }
            draftPick(row) {
                const a = this.draftPicker, p = this.plan;
                if (row === 6) {
                    this.goto('DRAFTAD');
                    return;
                }
                if (!a || a.airport !== (a.field === 'sid' ? p.from : p.to))
                    return this.fail('CHECK AIRPORT');
                const choice = a.list[this.pageNo * 5 + row - 1], s = window.rr17sdk;
                if (!choice)
                    return this.fail('SELECT ITEM');
                if (a.stage === 0) {
                    const q = (a.selected = choice);
                    a.rw = '';
                    a.tr = '';
                    if (a.field === 'app') {
                        if (q.runwayNumber)
                            a.rw = s.RunwayUtils.getRunwayNameString(q.runwayNumber, q.runwayDesignator);
                    }
                    else if (q.runwayTransitions && q.runwayTransitions.length) {
                        a.list = q.runwayTransitions.map((v) => ({
                            name: s.RunwayUtils.getRunwayNameString(v.runwayNumber, v.runwayDesignation),
                        }));
                        a.stage = 1;
                        this.pageNo = 0;
                        return;
                    }
                }
                else if (a.stage === 1)
                    a.rw = choice.name;
                else
                    a.tr = choice.none ? '' : choice.name;
                const q = a.selected, ts = (a.field === 'app' ? q.transitions : q.enRouteTransitions) || [];
                if (a.stage !== 2 && ts.length) {
                    a.list = ts
                        .filter((v) => v.name)
                        .concat([{ name: a.field === 'app' ? 'VECTORS' : 'NONE', none: true }]);
                    a.stage = 2;
                    this.pageNo = 0;
                    return;
                }
                const other = a.field === 'app' ? p.star : a.field === 'star' ? p.app : null;
                if (other && other.rw && a.rw && other.rw !== a.rw)
                    return this.fail('RWY MISMATCH');
                const rec = { name: q.name, airport: a.airport, tr: a.tr, rw: a.rw };
                if (a.field === 'app') {
                    rec.type = s.ApproachUtils.typeToName(q.approachType);
                    rec.suffix = q.approachSuffix || '';
                    if (!rec.type)
                        return this.fail('UNSUPPORTED APP');
                }
                if (!rec.name || a.procs.filter((v) => v.name === q.name).length !== 1)
                    return this.fail('CHECK PROC NAME');
                p[a.field] = rec;
                this.ack = null;
                this.goto('DRAFTAD');
                this.msg = 'DRAFT UPDATED';
            }
            primary(k) {
                this.syncFms();
                this.goto(this.shared && ['FPL', 'LEGS'].includes(k) ? 'A' + k : k);
            }
            goto(p) {
                this.skeReturn = undefined;
                this.d6hold = false;
                this.pickDirect = false;
                this.rrSelect = false;
                this.rrInsert = false;
                this.gpsLoad = false;
                this.page = p;
                this.pageNo = 0;
                this.readyRoute = null;
            }
            fail(t) {
                this.msg = t;
            }
            activePlan() {
                return this.page === 'SEC' || this.page === 'SLEGS' ? this.sec : this.plan;
            }
            async run(message, fn, success) {
                const token = this.session;
                this.busy = true;
                this.msg = message;
                this.paint();
                try {
                    const value = await fn();
                    if (token === this.session && this.io.powered(head)) {
                        this.msg = '';
                        success(value);
                    }
                }
                catch (e) {
                    if (token === this.session)
                        this.msg = e && /^[A-Z0-9 .]+$/.test(e.message) ? trim(e.message, 18) : 'DATA UNAVAILABLE';
                }
                finally {
                    if (token === this.session) {
                        this.busy = false;
                        this.paint();
                    }
                }
            }
            async d6(op, index, arg) {
                const f = this.shared, io = this.io;
                if (!f)
                    return this.fail('NO FMS PLAN');
                const base = 'L:RR17_D6_' + head + '_', get = (k) => io.read(base + k, 'number'), put = (k, v) => io.put(base + k, 'number', v);
                await this.run('FMS REQUEST', async () => {
                    const when = Date.now(), id = (((get('REQ') || 0) + 1) % 999999) + 1, txt = arg || '';
                    await Promise.all([
                        put('SER', f.serial % 1e6),
                        put('SERHI', Math.floor(f.serial / 1e6)),
                        put('TIMEHI', Math.floor(when / 1e6)),
                        put('TIMELO', when % 1e6),
                        put('REV', f.revision || 0),
                        put('IDX', index || 0),
                        put('OP', op),
                    ].concat(Array.from({ length: 18 }, (_, i) => put('C' + i, txt.charCodeAt(i) || 0))));
                    await put('REQ', id);
                    while (Date.now() - when < 7000) {
                        await new Promise((ok) => setTimeout(ok, 100));
                        if (get('ACK') === id) {
                            if (get('RESULT') !== 1)
                                throw Error(Array.from({ length: 18 }, (_, i) => String.fromCharCode(get('E' + i) || 32))
                                    .join('')
                                    .trim());
                            return;
                        }
                    }
                    throw Error('CHECK FMS STATE');
                }, () => {
                    this.scratch = '';
                    this.syncFms();
                    this.goto(op === 14 ? 'LINK' : op >= 12 ? 'VNAV' : op >= 6 && op <= 8 ? 'LINK' : 'ALEGS');
                    this.msg =
                        op === 14
                            ? 'NAV HOLD ON'
                            : op >= 12
                                ? op === 12
                                    ? 'CHECK VS MODE'
                                    : 'CHECK AP MODE'
                                : op === 4
                                    ? 'EXEC COMPLETE'
                                    : op === 5
                                        ? 'CANCELLED'
                                        : op >= 6 && op <= 8
                                            ? 'CHECK GUIDANCE'
                                            : 'REVIEW MOD';
                });
            }
            // The on-side inner MFD reports its actual format independently of the requested page.
            skeDisplay() {
                const mfd = side + 1, r = this.io.read;
                const slot = 'L:RR17_D2_MFD' + mfd;
                const live = r('L:RR17_D3_LIVE_' + mfd, 'number');
                const age = ((Math.floor(Date.now() / 1000) % 1000000) - live + 1000000) % 1000000;
                const shown = Number.isFinite(live) && age <= 4 ? r('L:RR17_D3_SHOWN_' + mfd, 'number') : null;
                const request = r(slot, 'number');
                const current = request > 0 ? request : shown;
                return { mfd, slot, shown, current };
            }
            async selectSke(restore) {
                const { mfd, slot, current } = this.skeDisplay();
                if (restore && (!this.skeRestore || current !== 10))
                    return this.fail('NO RESTORE');
                if (!restore && current === 10)
                    return;
                const mode = restore ? this.skeRestore : 10;
                await this.run('SELECT MFD', async () => {
                    await this.io.put(slot, 'number', mode);
                    await this.io.put('L:MFDX' + mfd + ' mode', 'enum', legacyMfdMode(mode));
                }, () => {
                    this.skeRestore = !restore && Number.isInteger(current) && current >= 1 && current < mfdLabels.length
                        ? current : undefined;
                });
            }
            checkedTransfer() {
                const pending = (this.rrSource || this.link).read();
                if (!pending || JSON.stringify(pending) !== JSON.stringify(this.transfer))
                    throw Error('RELOAD TABLET');
                return pending;
            }
            async prepareTransfer() {
                // Resolve the complete dispatch without mutating the stored packet or the current local draft.
                const candidate = Object.assign({}, this.checkedTransfer());
                if (!candidate.only) {
                    if (!candidate.plan || candidate.plan.preview)
                        throw Error('CHECK TRANSFER');
                    return { draft: candidate.plan, route: await this.nav.prepare(candidate.plan) };
                }
                if (!candidate.proc)
                    throw Error(candidate.reason || 'GAPS NO EXEC');
                const route = await this.nav.rrProcedure(candidate);
                if (!candidate.draft)
                    throw Error('CHECK DRAFT');
                if (candidate.draft.legs.length > draftLimit)
                    throw Error('ROUTE TOO LONG');
                return { draft: candidate.draft, route };
            }
            async executeComplete() {
                const page = this.page, token = this.session, io = this.io;
                const tablet = page === 'TABLET' || page === 'LOADTAB' || page === 'PROC';
                const native = page === 'EFB' || page === 'EFBLOAD';
                const snapshot = JSON.stringify(this.plan);
                const powered = () => token === this.session && io.powered(head);
                const check = () => {
                    if (!powered())
                        throw Error('NO POWER');
                    if (this.page !== page || this.scratch || JSON.stringify(this.plan) !== snapshot)
                        throw Error('DRAFT CHANGED');
                    if (this.shared && this.shared.mod)
                        throw Error('CHECK MOD');
                    if (io.read('L:RR17_D1_5_GUIDE', 'number') === 1)
                        throw Error('GUIDANCE ACTIVE');
                    // Retain the existing parked-import guard for SimBrief procedure transfers.
                    if (tablet && this.transfer && this.transfer.only && this.transfer.proc) {
                        const gs = io.read('GROUND VELOCITY', 'knots');
                        if (io.read('SIM ON GROUND', 'Bool') !== 1 ||
                            !Number.isFinite(gs) ||
                            Math.abs(gs) >= 1 ||
                            [
                                'AUTOPILOT MASTER',
                                'AUTOPILOT NAV1 LOCK',
                                'AUTOPILOT APPROACH HOLD',
                                'GPS IS DIRECTTO FLIGHTPLAN',
                                'GPS IS APPROACH ACTIVE',
                            ].some((k) => io.read(k, 'Bool') !== 0))
                            throw Error('PARK AND NAV OFF');
                    }
                };
                await this.run('CHECK FULL ROUTE', async () => {
                    var _a;
                    check();
                    let draft = this.plan, route;
                    if (page === 'PROC' || page === 'REVIEW') {
                        if (!this.readyRoute)
                            throw Error('CHECK DRAFT');
                        route = this.readyRoute;
                    }
                    else if (tablet) {
                        ({ draft, route } = await this.prepareTransfer());
                    }
                    else if (native) {
                        const source = this.efb.rrImport;
                        if (!source)
                            throw Error(this.efb.some((r) => r[0] === 'DEPARTURE' || r[0] === 'ARR / APP')
                                ? 'EFB PROC UNSUP'
                                : 'EFB READ ONLY');
                        const fresh = (await this.nav.current()).rrImport;
                        if (!fresh || fresh.signature !== source.signature)
                            throw Error('RELOAD EFB');
                        draft = this.link.validate(fresh.candidate);
                        route = await this.nav.prepare(draft);
                        if (((_a = (await this.nav.current()).rrImport) === null || _a === void 0 ? void 0 : _a.signature) !== source.signature)
                            throw Error('RELOAD EFB');
                    }
                    else
                        route = await this.nav.prepare(draft);
                    check();
                    // One submit, then wait for the newly committed serial and proof. Never engage guidance.
                    this.msg = 'WAIT READBACK';
                    let submitted = false;
                    const result = await this.nav.execute(route, () => {
                        if (!submitted) {
                            check();
                            if (tablet)
                                this.checkedTransfer();
                            submitted = true;
                        }
                        return powered();
                    });
                    return { draft, route, result };
                }, ({ draft, route, result }) => {
                    this.plan = draft;
                    this.ack = { route, gps: false, first: this.nav.first(route), draft: JSON.stringify(draft) };
                    this.goto('AFPL');
                    this.msg = result;
                });
            }
            async press(k) {
                if (!this.io.powered(head) || this.busy)
                    return;
                const prev = this.msg;
                this.msg = '';
                const x = this.scratch, p = this.page, plan = this.activePlan(), io = this.io;
                if (p === 'AIRDROP' && (/^[LR][1-6]$/.test(k) || ['INDEX', 'EXEC', 'PREVPAGE', 'NEXTPAGE'].includes(k))) {
                    const ad = this.airdrop;
                    this.busy = true;
                    let result;
                    try {
                        result = await ad.input(k, x, io);
                    }
                    finally {
                        if (this.airdrop === ad)
                            this.busy = false;
                    }
                    if (ad !== this.airdrop || this.page !== p)
                        return;
                    if (result === 'BACK') {
                        this.goto(this.airdrop.returnTo);
                        this.pageNo = 1;
                    }
                    else if (result === 'USED')
                        this.scratch = '';
                    else if (result.startsWith('COPY '))
                        this.scratch = result.slice(5);
                    else if (result)
                        this.fail(result);
                    return this.paint();
                }
                if ((p === 'MSN' || p === 'IDX') && this.pageNo === 1 && k === 'L5') {
                    if (!window.GetStoredData && window.document) {
                        rr17Include(window, '/JS/dataStorage.js').catch(() => { });
                    }
                    this.airdrop.enter(p);
                    this.goto('AIRDROP');
                    return this.paint();
                }
                if (k === 'MSG') {
                    this.updateLamp(false);
                    return this.paint();
                }
                if (k === 'SKE' || (p === 'SKE' && k === 'L6')) {
                    // Visit the status page without forfeiting a draft, its review position or scratchpad.
                    if (p === 'SKE' && this.skeReturn) {
                        this.page = this.skeReturn.page;
                        this.pageNo = Math.min(this.skeReturn.pageNo, Math.max(0, this.pages() - 1));
                        this.skeReturn = undefined;
                    }
                    else {
                        this.skeReturn = { page: p, pageNo: this.pageNo };
                        this.page = 'SKE';
                        this.pageNo = 0;
                    }
                    return this.paint();
                }
                if (k === 'AD' && (!this.shared || ['FPL', 'LEGS', 'DRAFTLIST', 'DRAFTAD'].includes(p))) {
                    this.goto('DRAFTAD');
                    return this.paint();
                }
                if (k === 'HOLD' && !this.shared) {
                    this.fail('NO FMS PLAN');
                    return this.paint();
                }
                if (k === 'HOLD') {
                    this.goto('ALEGS');
                    this.msg = 'COURSE L/R THEN L';
                    this.d6hold = true;
                    return this.paint();
                }
                if (k === 'EXEC' && x) {
                    this.fail('CLEAR ENTRY');
                    return this.paint();
                }
                if (this.shared && this.shared.mod && k === 'EXEC' && ['AFPL', 'ALEGS', 'AD'].includes(p))
                    return this.d6(4);
                if (k === 'EXEC' &&
                    !this.gpsLoad &&
                    ['TABLET', 'LOADTAB', 'PROC', 'REVIEW', 'FPL', 'LEGS', 'DRAFTAD', 'EFB', 'EFBLOAD'].includes(p))
                    return this.executeComplete();
                if (p === 'PROC' && k === 'L6')
                    this.goto('TABLET');
                else if (k === 'EXEC') {
                    // Only the explicit pilot GPS LOAD fallback can modify the legacy panel GPS.
                    if (p !== 'REVIEW' || !this.gpsLoad || !this.readyRoute)
                        this.fail(['FIXLIST', 'DRAFTLIST', 'D6LIST'].includes(p) ? 'FINISH SELECTION' : 'USE FLT PLN');
                    else if (this.pageNo !== this.pages() - 1)
                        this.fail('CHECK ALL PAGES');
                    else {
                        const route = this.readyRoute, token = this.session;
                        this.readyRoute = null;
                        this.ack = null;
                        await this.run('WAIT READBACK', () => this.nav.loadGps(route, () => this.session === token && io.powered(head), this.rrInsert, this.rrSelect), (m) => {
                            this.ack = {
                                route,
                                gps: m === 'GPS PLAN MATCH',
                                first: this.nav.first(route),
                                draft: JSON.stringify(this.plan),
                            };
                            this.goto(this.ack.gps ? 'FPL' : 'AFPL');
                            this.msg = m;
                        });
                        if (this.page === 'REVIEW' &&
                            this.gpsLoad &&
                            !this.rrSelect &&
                            !this.rrInsert &&
                            this.msg === 'SELECT FIRST FIX' &&
                            token === this.session &&
                            io.powered(head)) {
                            this.rrSelect = true;
                            this.readyRoute = route;
                            this.msg = 'EXEC SELECTS LEG';
                        }
                        else if (this.page === 'REVIEW' &&
                            this.gpsLoad &&
                            !this.rrInsert &&
                            this.msg === 'FIX MISSING' &&
                            token === this.session &&
                            io.powered(head)) {
                            this.rrInsert = true;
                            this.readyRoute = route;
                            this.msg = 'EXEC TO INSERT';
                        }
                        else if (this.page === 'REVIEW')
                            this.goto('FPL');
                    }
                }
                else if (k === 'DELETE' || k === 'SIGN') {
                    if (p === 'REVIEW') {
                        this.goto('FPL');
                        this.fail('REVIEW CANCELLED');
                    }
                    else if (k === 'DELETE')
                        this.scratch = 'DELETE';
                    else if (x === 'DELETE')
                        this.scratch = '';
                    else if (x.startsWith('-'))
                        this.scratch = x.slice(1);
                    else if (x.length < 18)
                        this.scratch = '-' + x;
                    else
                        this.fail('ENTRY TOO LONG');
                }
                else if (k === 'FOCUS' || (p === 'IDX' && this.pageNo === 1 && k === 'L6')) {
                    if (!io.powered(paired))
                        this.fail('OTHER DU OFF');
                    else {
                        const forward = !io.yes(focusName);
                        await this.run('SELECT MCK', async () => {
                            await io.put(focusName, 'Bool', forward ? 1 : 0);
                            if (io.yes(focusName) !== forward)
                                throw Error('MCK UNCONFIRMED');
                        }, () => (this.msg = forward ? 'MCK FWD' : 'MCK AFT'));
                    }
                }
                else if (k === 'CLR' || k === 'CLEAR') {
                    if (k === 'CLEAR' || x === 'DELETE')
                        this.scratch = '';
                    else if (!prev)
                        this.scratch = x.slice(0, -1);
                    if (p === 'REVIEW')
                        this.goto('FPL');
                }
                else if (k === 'IDX' || k === 'INDEX')
                    this.goto(k === 'IDX' ? 'IDX' : 'MSN');
                else if ([
                    'COMM',
                    'PROG',
                    'DIRECT',
                    'FPL',
                    'PERF',
                    'POS',
                    'SEC',
                    'TOLD',
                    'AD',
                    'LEGS',
                    'NAV',
                    'INIT',
                    'VNAV',
                ].includes(k))
                    this.primary(k);
                else if (k === 'NEXTPAGE' || k === 'PREVPAGE') {
                    const max = this.pages();
                    if (p === 'REVIEW')
                        this.pageNo = Math.min(max - 1, Math.max(0, this.pageNo + (k === 'NEXTPAGE' ? 1 : -1)));
                    else
                        this.pageNo = (this.pageNo + (k === 'NEXTPAGE' ? 1 : max - 1)) % max;
                }
                else if (/^[A-Z0-9.+/-]$/.test(k) || k === 'SPACE') {
                    if (p === 'REVIEW') {
                        this.goto('FPL');
                        this.fail('REVIEW CANCELLED');
                    }
                    else if (x === 'DELETE')
                        this.scratch = k === 'SPACE' ? '' : k;
                    else if (x.length >= 18)
                        this.fail('ENTRY TOO LONG');
                    else
                        this.scratch += k === 'SPACE' ? ' ' : k;
                }
                else if (/^[LR][1-6]$/.test(k)) {
                    const n = k[0] === 'L' ? 1 : 2;
                    const row = Number(k[1]);
                    if (p === 'SKE') {
                        if (k === 'L3' || k === 'R3')
                            await this.selectSke(k === 'R3');
                        else if (k === 'R6')
                            this.goto('IDX');
                        else
                            this.fail('USE SHOW SKE');
                        return this.paint();
                    }
                    if (p === 'DRAFTLIST') {
                        this.draftPick(row);
                        return this.paint();
                    }
                    if (p === 'DRAFTAD') {
                        if (['L1', 'R1', 'R2'].includes(k))
                            await this.draftSelect(k, x);
                        else if (k === 'L6')
                            this.goto('FPL');
                        else if (k === 'R6')
                            this.goto('IDX');
                        else
                            this.fail('SELECT PROCEDURE');
                        return this.paint();
                    }
                    if (p === 'VNAV' && this.shared && ['L5', 'R5'].includes(k))
                        return this.d6(k === 'L5' ? 12 : 13);
                    if (p === 'ALEGS' && this.shared && !this.shared.mod && !this.d6hold && k === 'R6') {
                        if (x) {
                            const matches = [];
                            this.shared.legs.forEach((l, i) => { if (l[0] === x && x !== 'DISCONT')
                                matches.push(i); });
                            if (!matches.length)
                                return this.fail('NOT IN ACT PLAN');
                            if (matches.length === 1)
                                return this.d6(1, matches[0], '');
                            this.pageNo = Math.floor(matches[0] / 5);
                            this.scratch = '';
                            this.pickDirect = true;
                            this.msg = 'SELECT DUPLICATE';
                        }
                        else {
                            this.pickDirect = !this.pickDirect;
                            if (this.pickDirect)
                                this.msg = 'LEFT KEY OR IDENT';
                        }
                        return this.paint();
                    }
                    if (p === 'ALEGS' && this.shared && row <= 5) {
                        const idx = this.pageNo * 5 + row - 1;
                        if (!this.shared.legs[idx])
                            return this.fail('SELECT FIX');
                        if (this.shared.mod)
                            return this.fail('EXEC OR CANCEL');
                        if (this.pickDirect && n === 2)
                            return this.fail('USE LEFT KEY');
                        if (n === 2)
                            return this.d6(3, idx, x);
                        if (this.d6hold)
                            return this.d6(2, idx, x);
                        if (x && x !== 'DCT')
                            return this.fail('USE DCT OR HOLD');
                        return this.d6(1, idx, '');
                    }
                    else if (p === 'ALEGS' && this.shared && this.shared.mod && k === 'R6')
                        return this.d6(5);
                    else if (p === 'AD' && this.shared && ['L1', 'R1', 'R2'].includes(k)) {
                        const op = { L1: 9, R1: 10, R2: 11 }[k], f = this.shared;
                        if (x)
                            return this.d6(op, 0, x);
                        await this.run('READ PROCEDURES', async () => {
                            const apt = await this.nav.lookup(op === 9 ? f.from : f.to, true);
                            const list = op === 9 ? apt.departures : op === 10 ? apt.arrivals : apt.approaches;
                            if (!list || !list.length)
                                throw Error('NO PROCEDURES');
                            return list;
                        }, (list) => {
                            this.procs = { op, list, serial: f.serial, revision: f.revision };
                            this.goto('D6LIST');
                        });
                    }
                    else if (p === 'D6LIST') {
                        const a = this.procs;
                        if (!a || !this.shared || a.serial !== this.shared.serial || a.revision !== this.shared.revision)
                            return this.fail('PLAN CHANGED');
                        if (row === 6) {
                            this.goto('AD');
                            return this.paint();
                        }
                        const selected = a.list[this.pageNo * 5 + row - 1];
                        if (!selected)
                            return this.fail('SELECT PROC');
                        const norm = (v) => String(v || '')
                            .toUpperCase()
                            .replace(/[^A-Z0-9]/g, '');
                        const ts = selected.enRouteTransitions || selected.transitions || [];
                        if (!a.proc && ts.length) {
                            a.proc = norm(selected.name);
                            a.list = [{ name: 'NONE' }].concat(ts);
                            this.pageNo = 0;
                            return this.paint();
                        }
                        const text = a.proc
                            ? a.proc + (selected.name === 'NONE' ? '' : '/' + norm(selected.name))
                            : norm(selected.name);
                        if (text.length > 18 || !text || text.endsWith('/'))
                            return this.fail('CHECK PROC NAME');
                        return this.d6(a.op, 0, text);
                    }
                    else if (((p === 'AFPL' && k === 'R6') || (p === 'LINK' && k === 'R1')) && this.shared)
                        return this.d6(14);
                    else if (p === 'AFPL' && k === 'L5')
                        this.goto('LINK');
                    else if (p === 'LINK' && this.shared && ['L3', 'L4', 'L5'].includes(k))
                        return this.d6({ L3: 6, L4: 7, L5: 8 }[k]);
                    else if (p === 'LINK' && this.shared && ['R3', 'R4'].includes(k)) {
                        const q = (t) => io.read('L:RR17_D1_5_' + t, 'number');
                        if (!q('GUIDE') ||
                            !q('TRACK') ||
                            q('SUSP') ||
                            !io.yes('GPS OVERRIDDEN') ||
                            !io.yes('GPS IS ACTIVE WAY POINT') ||
                            io.yes('AUTOPILOT APPROACH HOLD'))
                            this.fail('CHECK FMS GPS');
                        else if (k === 'R3' && !io.yes('GPS DRIVES NAV1')) {
                            if (io.yes('AUTOPILOT NAV1 LOCK'))
                                this.fail('DISENGAGE NAV');
                            else
                                await io.put('K:TOGGLE_GPS_DRIVES_NAV1', 'number', 0);
                        }
                        else if (k === 'R4') {
                            if (!io.yes('GPS DRIVES NAV1') ||
                                (!io.yes('AUTOPILOT MASTER') && !io.yes('AUTOPILOT FLIGHT DIRECTOR ACTIVE')))
                                this.fail('CHECK AP OR FD');
                            else
                                await io.put('K:AP_NAV1_HOLD_ON', 'number', 0);
                        }
                    }
                    else if (p === 'AFPL' && k === 'L3')
                        this.goto('ALEGS');
                    else if (p === 'AFPL' && k === 'R5')
                        this.goto('FPL');
                    else if (p === 'FPL' && k === 'R4' && this.shared)
                        this.goto('AFPL');
                    else if (p === 'ALEGS' && k === 'L6')
                        this.goto('AFPL');
                    else if ((p === 'AFPL' || p === 'ALEGS') && (k === 'R6' || k === 'L6'))
                        this.goto('IDX');
                    else if (p === 'ALEGS' || (p === 'AFPL' && !['L2', 'R2', 'R3'].includes(k)))
                        this.fail('USE DRAFT');
                    else if (p === 'AFPL' && k === 'R3')
                        await this.loadRoute();
                    else if (p === 'FIXLIST') {
                        const q = this.pick, leg = q.plan.legs[q.j], f = q.list[this.pageNo * 5 + row - 1];
                        if (row === 6) {
                            this.goto(q.page);
                            this.pageNo = q.o;
                        }
                        else if (!f)
                            this.fail('SELECT FIX');
                        else if (q.lookup) {
                            this.fix = f;
                            this.goto('DIRECT');
                            this.msg = 'FIX FOUND';
                        }
                        else if (!leg || JSON.stringify(leg) !== q.original || this.session !== q.session)
                            this.fail('LEG CHANGED');
                        else {
                            const hint = { lat: f.lat, lon: f.lon, type: f.icaoStruct.type, selected: f.icaoStruct };
                            if (q.via)
                                q.plan.legs.splice(q.j + 1, 0, { id: f.icaoStruct.ident, via: q.via, hint });
                            else
                                leg.hint = hint;
                            this.ack = null;
                            this.goto(q.page);
                            this.pageNo = q.o;
                            this.msg = 'REVIEW REQUIRED';
                        }
                    }
                    else if ((p === 'FPL' || p === 'AFPL') && k === 'L2') {
                        if (!/^[1-9][0-9]{0,9}$/.test(x))
                            this.fail('ENTER PILOT ID');
                        else {
                            this.scratch = '';
                            this.transfer = null;
                            this.rrSource = null;
                            await this.run('SB REQUEST', async () => {
                                if (typeof window.fetch !== 'function')
                                    throw Error('USE TABLET');
                                const ofp = await this.link.fetchOFP(x);
                                let raw = '';
                                const local = rrRouteTools({
                                    GetStoredData: () => raw,
                                    SetStoredData: (k, v) => {
                                        raw = v;
                                    },
                                });
                                local.publish(ofp);
                                return { source: local, transfer: local.read() };
                            }, (v) => {
                                this.rrSource = v.source;
                                this.transfer = v.transfer;
                                this.goto('TABLET');
                            });
                        }
                    }
                    else if ((p === 'IDX' && this.pageNo === 1 && k === 'L4') ||
                        ((p === 'FPL' || p === 'AFPL') && k === 'R2')) {
                        this.rrSource = null;
                        try {
                            if (!window.GetStoredData && window.document)
                                await rr17Include(window, '/JS/dataStorage.js');
                            this.transfer = (this.rrSource || this.link).read();
                            this.goto('TABLET');
                        }
                        catch (e) {
                            this.transfer = null;
                            this.fail(e.message === 'NO TABLET DRAFT'
                                ? 'NO TABLET DRAFT'
                                : e.message === 'DRAFT EXPIRED'
                                    ? 'DRAFT EXPIRED'
                                    : 'CHECK TRANSFER');
                        }
                    }
                    else if (p === 'TABLET') {
                        if (k === 'L6') {
                            this.transfer = null;
                            this.goto('IDX');
                        }
                        else if (k === 'R6' && this.pageNo < this.pages() - 1)
                            this.pageNo++;
                        else if (k === 'R6' && this.transfer.only && this.transfer.proc) {
                            await this.run('CHECK PROCEDURES', () => this.prepareTransfer(), ({ draft, route }) => {
                                this.plan = draft;
                                this.ack = null;
                                this.goto('PROC');
                                this.readyRoute = route;
                            });
                        }
                        else if (this.transfer.only)
                            this.fail(this.transfer.reason);
                        else if (k === 'R6' && this.pageNo === this.pages() - 1)
                            this.goto('LOADTAB');
                        else
                            this.fail('CHECK ALL PAGES');
                    }
                    else if (p === 'LOADTAB') {
                        if (k === 'L1') {
                            try {
                                const pending = (this.rrSource || this.link).read();
                                if (JSON.stringify(pending) !== JSON.stringify(this.transfer))
                                    throw Error();
                                if (pending.only || pending.plan.preview)
                                    throw Error();
                                this.plan = pending.plan;
                                this.ack = null;
                                this.scratch = '';
                                this.transfer = null;
                                this.goto('FPL');
                                this.msg = 'DRAFT ONLY';
                            }
                            catch (_) {
                                this.transfer = null;
                                this.goto('IDX');
                                this.fail('RELOAD TABLET');
                            }
                        }
                        else if (k === 'R1' || k === 'L6') {
                            this.transfer = null;
                            this.goto('IDX');
                        }
                        else
                            this.fail('NOT AVAILABLE');
                    }
                    else if (p === 'AP' && (k === 'L6' || k === 'L5')) {
                        this.goto('LINK');
                    }
                    else if (p === 'LINK' && ['R3', 'R4'].includes(k)) {
                        if (!this.ack || this.ack.draft !== JSON.stringify(this.plan))
                            this.fail('CHECK EXEC');
                        else
                            await this.run('CHECK GPS LEG', () => rrLink(this, k === 'R3' ? 'SOURCE' : 'TRACK'), (m) => (this.msg = m));
                    }
                    else if (p === 'MSN') {
                        const target = (this.pageNo
                            ? { L1: 'NAV', L2: 'MFD', R1: 'PERF', R3: 'DATABASE', R6: 'IDX' }
                            : {
                                L1: 'FPL',
                                L2: 'POS',
                                L3: 'LEGS',
                                L4: 'WEIGHT',
                                L5: 'FUEL',
                                L6: 'PROG',
                                R1: 'TOLD',
                                R2: 'APP',
                                R3: 'AD',
                                R4: 'AP',
                                R5: 'NAV',
                                R6: 'IDX',
                            })[k];
                        if (target)
                            this.primary(target);
                        else
                            this.fail('NOT AVAILABLE');
                    }
                    else if (p === 'IDX') {
                        const target = (this.pageNo
                            ? { L1: 'AP', L2: 'CFG', L3: 'ENGINE', R1: 'MFD', R2: 'MAP', R3: 'PERF', R6: 'IDX' }
                            : {
                                L1: 'FPL',
                                L2: 'POS',
                                L3: 'LEGS',
                                L4: 'EFB',
                                L5: 'PROG',
                                L6: 'RADIO',
                                R1: 'COMM',
                                R2: 'NAV',
                                R3: 'AP',
                                R4: 'CFG',
                                R5: 'MFD',
                                R6: 'MAP',
                            })[k];
                        if (target === 'EFB')
                            await this.loadRoute();
                        else if (target)
                            this.primary(target);
                        else
                            this.fail('NOT AVAILABLE');
                    }
                    else if (p === 'EFB' && k === 'R6' && this.efb.rrImport && this.pageNo === this.pages() - 1) {
                        this.goto('EFBLOAD');
                    }
                    else if (p === 'EFBLOAD' && k === 'L1') {
                        await this.run('RECHECK EFB', async () => {
                            const fresh = (await this.nav.current()).rrImport;
                            if (!fresh || fresh.signature !== this.efb.rrImport.signature)
                                throw Error('RELOAD EFB');
                            return this.link.validate(fresh.candidate);
                        }, (plan) => {
                            this.ack = null;
                            this.plan = plan;
                            this.scratch = '';
                            this.goto('FPL');
                            this.msg = 'LATERAL DRAFT';
                        });
                    }
                    else if (p === 'EFBLOAD' && (k === 'R1' || k === 'L6'))
                        this.goto('EFB');
                    else if (k === 'R6' && !['RADIO', 'IDX', 'REVIEW', 'FPL', 'SEC'].includes(p))
                        this.goto('IDX');
                    else if (p === 'CFG' && k === 'R5')
                        this.amber = !this.amber;
                    else if (p === 'COMM') {
                        if (k === 'L1' || k === 'R1')
                            this.goto('RADIO');
                        else
                            this.fail('NOT AVAILABLE');
                    }
                    else if (p === 'RADIO') {
                        if (k === 'R6')
                            this.goto('IDX');
                        else if (k === 'L6')
                            this.goto('COMM');
                        else if (row === 1 || row === 2) {
                            const com = io.radio(n);
                            if (!com)
                                this.fail('COM UNAVAILABLE');
                            else if (row === 1 && !x)
                                this.scratch = mhz(com.stby);
                            else if (row === 2 && x)
                                this.fail('CLEAR ENTRY');
                            else
                                await this.run('VERIFY COM ' + n, () => io.command(head, n, row === 2, x), (s) => {
                                    this.scratch = '';
                                    this.msg = s;
                                });
                        }
                        else
                            this.fail('NOT AVAILABLE');
                    }
                    else if (p === 'FPL' || p === 'SEC') {
                        if (row === 1) {
                            const field = n === 1 ? 'from' : 'to';
                            if (!x)
                                this.scratch = plan[field];
                            else if (x === 'DELETE') {
                                if (n === 1)
                                    delete plan.sid;
                                else {
                                    delete plan.star;
                                    delete plan.app;
                                }
                                plan[field] = '';
                                this.scratch = '';
                            }
                            else if (!/^[A-Z][A-Z0-9]{3}$/.test(x))
                                this.fail('CHECK AIRPORT');
                            else {
                                if (plan[field] !== x) {
                                    if (n === 1)
                                        delete plan.sid;
                                    else {
                                        delete plan.star;
                                        delete plan.app;
                                    }
                                }
                                plan[field] = x;
                                this.scratch = '';
                                this.msg = 'DRAFT ONLY';
                            }
                        }
                        else if (k === 'L4' && p === 'FPL')
                            this.goto('DRAFTAD');
                        else if (k === 'L3')
                            this.goto(p === 'SEC' ? 'SLEGS' : 'LEGS');
                        else if (k === 'R3')
                            await this.loadRoute();
                        else if (k === 'L5') {
                            this.goto(p === 'SEC' ? 'ERASESEC' : 'ERASE');
                        }
                        else if (k === 'R5' && p === 'SEC') {
                            this.goto('COPY');
                        }
                        else if (k === 'L6')
                            this.goto('IDX');
                        else if ((k === 'R6' || (k === 'R5' && head === 1)) && p === 'FPL') {
                            if (k === 'R5' && (plan.sid || plan.star || plan.app))
                                this.fail('USE REVIEW');
                            else if (x)
                                this.fail('CLEAR ENTRY');
                            else
                                await this.run('CHECK NAVDATA', () => this.nav.prepare(plan), (route) => {
                                    this.goto('REVIEW');
                                    this.readyRoute = route;
                                    this.gpsLoad = head === 1 && k === 'R5';
                                    if (this.gpsLoad)
                                        this.msg = 'EXEC LOADS GPS';
                                });
                        }
                        else
                            this.fail('NOT AVAILABLE');
                    }
                    else if (['ERASE', 'ERASESEC', 'COPY'].includes(p)) {
                        if (k === 'L1') {
                            if (p === 'COPY')
                                this.plan = JSON.parse(JSON.stringify(this.sec));
                            else if (p === 'ERASESEC')
                                this.sec = blankPlan();
                            else
                                this.plan = blankPlan();
                            this.scratch = '';
                            this.goto(p === 'ERASESEC' ? 'SEC' : 'FPL');
                            this.msg = 'LOCAL DRAFT';
                        }
                        else if (k === 'R1')
                            this.goto(p === 'ERASE' ? 'FPL' : 'SEC');
                        else
                            this.fail('NOT AVAILABLE');
                    }
                    else if (p === 'REVIEW') {
                        if (k === 'L6')
                            this.goto('FPL');
                        else if (k === 'R6' && this.pageNo < this.pages() - 1)
                            this.pageNo++;
                        else
                            this.fail('PRESS EXEC KEY');
                    }
                    else if (p === 'LEGS' || p === 'SLEGS') {
                        if (k === 'L6')
                            this.goto(p === 'LEGS' ? 'FPL' : 'SEC');
                        else if (n === 2 && row <= 5) {
                            const j = this.pageNo * 5 + row - 1, leg = plan.legs[j];
                            if (x && leg && /^[A-Z0-9]{1,7}$/.test(x)) {
                                if (plan.legs.length >= draftLimit)
                                    this.fail('ROUTE FULL');
                                else
                                    await this.run('CHECK AIRWAY', async () => {
                                        const entry = (await this.nav.lookup(leg.id, false, leg.hint)).icaoStruct;
                                        const all = await this.nav.airwayPoints(entry, x);
                                        const at = all.findIndex((f) => window.rr17sdk.ICAO.valueEquals(entry, f.icaoStruct));
                                        if (at < 0)
                                            throw Error('ENTRY NOT ON VIA');
                                        const list = all.filter((f, i) => i !== at && Number.isFinite(f.lat) && Number.isFinite(f.lon));
                                        if (!list.length)
                                            throw Error('NO EXITS');
                                        return list;
                                    }, (list) => {
                                        this.scratch = '';
                                        this.pick = {
                                            via: x,
                                            list,
                                            plan,
                                            j,
                                            o: this.pageNo,
                                            page: p,
                                            session: this.session,
                                            original: JSON.stringify(leg),
                                        };
                                        this.goto('FIXLIST');
                                    });
                            }
                            else if (x)
                                this.fail('CLEAR ENTRY');
                            else if (!leg)
                                this.fail('ENTER FIX LEFT');
                            else if (!leg.id)
                                this.fail('ENTER FIX LEFT');
                            else
                                await this.run('SEARCH FIXES', async () => {
                                    return this.candidates(leg.id, plan, j);
                                }, (list) => {
                                    this.pick = {
                                        list,
                                        plan,
                                        j,
                                        o: this.pageNo,
                                        page: p,
                                        session: this.session,
                                        original: JSON.stringify(leg),
                                    };
                                    this.goto('FIXLIST');
                                });
                        }
                        else if (n === 1 && row <= 5) {
                            const j = this.pageNo * 5 + row - 1, old = plan.legs[j];
                            const m = /^(?:([A-Z0-9]{1,7})\/)?([A-Z0-9]{2,7})$/.exec(x);
                            if (!x && old)
                                this.scratch = (old.via ? old.via + '/' : '') + old.id;
                            else if (j > plan.legs.length)
                                this.fail('USE FIRST EMPTY');
                            else if (x === 'DELETE' && old) {
                                plan.legs.splice(j, 1);
                                this.scratch = '';
                                this.pageNo = Math.min(this.pageNo, this.pages() - 1);
                            }
                            else if (!m)
                                this.fail('FIX OR VIA/FIX');
                            else if (j === 0 && m[1] && m[1] !== 'DCT' && !plan.sid)
                                this.fail('ENTER ENTRY FIX');
                            else if (j >= draftLimit)
                                this.fail('ROUTE FULL');
                            else if ([plan.legs[j - 1], plan.legs[j + 1]].some((v) => v && v.id === m[2]))
                                this.fail('DUPLICATE FIX');
                            else {
                                const leg = { id: m[2], via: m[1] === 'DCT' ? '' : m[1] || '' };
                                plan.legs[j] = leg;
                                this.scratch = '';
                                this.ack = null;
                                await this.run('SEARCHING', async () => {
                                    return this.candidates(leg.id, plan, j);
                                }, (list) => {
                                    if (list.length === 1) {
                                        this.msg = leg.via ? 'VIA UNVERIFIED' : 'DRAFT ONLY';
                                        return;
                                    }
                                    this.pick = {
                                        list,
                                        plan,
                                        j,
                                        o: this.pageNo,
                                        page: p,
                                        session: this.session,
                                        original: JSON.stringify(leg),
                                    };
                                    this.goto('FIXLIST');
                                });
                            }
                        }
                        else
                            this.fail('NOT AVAILABLE');
                    }
                    else if (p === 'EFB' && k === 'L6')
                        await this.loadRoute();
                    else if (p === 'DATABASE' && k === 'L5')
                        this.goto('DIRECT');
                    else if (p === 'DIRECT' && k === 'R5') {
                        const f = this.fix, d = this.plan;
                        if (x || !f)
                            return this.fail('SEARCH FIX FIRST');
                        const id = f.icaoStruct.ident;
                        if (d.legs.length >= draftLimit)
                            return this.fail('ROUTE FULL');
                        if (d.legs.length && d.legs[d.legs.length - 1].id === id)
                            return this.fail('DUPLICATE FIX');
                        d.legs.push({
                            id,
                            via: '',
                            hint: { lat: f.lat, lon: f.lon, type: f.icaoStruct.type, selected: f.icaoStruct },
                        });
                        this.ack = null;
                        this.goto('LEGS');
                        this.pageNo = Math.floor((d.legs.length - 1) / 5);
                        this.msg = 'ADDED TO DRAFT';
                    }
                    else if (p === 'DIRECT' && k === 'L1') {
                        this.fix = null;
                        if (!/^[A-Z0-9]{2,7}$/.test(x))
                            this.fail('ENTER FIX');
                        else
                            await this.run('SEARCHING', async () => {
                                return this.candidates(x, this.plan, this.plan.legs.length);
                            }, (list) => {
                                this.scratch = '';
                                if (list.length === 1) {
                                    this.fix = list[0];
                                    this.msg = 'FIX FOUND';
                                }
                                else {
                                    this.pick = { lookup: true, list, j: 0, plan: { legs: [{ id: x }] }, page: p, o: 0 };
                                    this.goto('FIXLIST');
                                }
                            });
                    }
                    else if (p === 'MAP') {
                        if (k === 'L6') {
                            const gv = 'L:RR17_' + seat + '_WX_GAIN';
                            await io.put(gv, 'number', ((io.read(gv, 'number') || 0) + 1) % 3);
                            return this.paint();
                        }
                        const item = {
                            L1: 'CRS1',
                            R1: 'CRS2',
                            L2: 'CDI',
                            R2: 'PFP',
                            L3: 'FPL',
                            R3: 'DATA',
                            L4: 'NVAD',
                            R4: 'ARPT',
                            L5: 'DCLT',
                            R5: 'RANGE',
                        }[k];
                        if (!item)
                            this.fail('USE MAP KEYS');
                        else
                            await this.run('MAP SET', async () => {
                                const range = item === 'RANGE', apt = item === 'ARPT', unit = apt || range ? 'enum' : 'Bool';
                                const slot = apt ? 'L:MFDX' + (side + 1) + ' MAP mode' : 'L:RR17_' + seat + '_' + item;
                                const value = io.read(slot, unit);
                                if (!Number.isInteger(value) || value < 0 || value > (range ? 6 : apt ? 3 : 1))
                                    throw Error('MAP DATA UNAVAIL');
                                const next = range ? (value + 1) % 7 : apt ? value ^ 1 : 1 - value;
                                await io.put(slot, unit, next);
                                return range ? [5, 10, 20, 40, 80, 160, 320][next] + ' NM' : '';
                            }, (m) => (this.msg = m));
                    }
                    else if (p === 'MFD' && k === 'L5')
                        this.goto('SELECTMFD');
                    else if (p === 'SELECTMFD') {
                        if (k === 'L6')
                            this.goto('MFD');
                        else if (row <= 4) {
                            const d = (side === 1 ? 0 : 2) + n, slot = 'L:RR17_D2_MFD' + d, raw = io.read(slot, 'number');
                            const prev = raw > 0 ? raw - 1 : [0, 0, 3, 6, 0][d];
                            const mode = row === 1
                                ? 0
                                : row === 2
                                    ? nextNdMode(prev)
                                    : row === 3
                                        ? prev === 3
                                            ? 4
                                            : prev === 4
                                                ? 5
                                                : 3
                                        : 6;
                            await this.run('SELECT MFD', async () => {
                                await io.put(slot, 'number', mode + 1);
                                await io.put('L:MFDX' + d + ' mode', 'enum', legacyMfdMode(mode + 1));
                                return 'MFD ' + d + ' REQUEST';
                            }, (m) => (this.msg = m));
                        }
                        else
                            this.fail('SELECT ROW 1 TO 4');
                    }
                    else if (p === 'MFD' && k === 'L1')
                        this.goto('ENGINE');
                    else if (p === 'POS' && k === 'R5') {
                        const a = alignmentView(io.read);
                        if (!a.accept)
                            this.fail(a.label === 'PREALIGN' ? a.action : a.label);
                        else {
                            const request = alignPrefix + 'ACCEPT';
                            await this.run('ACCEPTING', () => io.put(request, 'number', ((io.read(request) || 0) + 1) % 1000000), () => { });
                        }
                    }
                    else if (p === 'NAV' && k === 'L1')
                        this.goto('POS');
                    else if (p === 'NAV' && k === 'L2')
                        await this.loadRoute();
                    else
                        this.fail('NOT AVAILABLE');
                }
                else
                    this.fail('NOT AVAILABLE');
                this.paint();
            }
            async loadRoute() {
                this.navReady = false;
                await this.run('READ EFB ROUTE', () => this.nav.current(), (rows) => {
                    this.navReady = true;
                    this.efb = rows;
                    this.goto('EFB');
                });
            }
            transferRows() {
                const { plan, proc, only } = this.transfer;
                const legs = only ? plan.legs.slice(1, -1) : plan.legs;
                if (proc && (!legs.length || plan.legs.length > 160)) {
                    // The nav database classifies each word when CHECK PROC is pressed.
                    return proc.words.map((word, i) => [word, String(i + 1)]);
                }
                return legs.map((l) => [l.id, proc && (!l.via || l.via === 'GAP') ? 'CHECK' : l.via || 'DCT']);
            }
            pages() {
                if (this.page === 'AIRDROP')
                    return this.airdrop.pages();
                if (this.page === 'DRAFTLIST' && this.draftPicker)
                    return Math.max(1, Math.ceil(this.draftPicker.list.length / 5));
                if (this.page === 'D6LIST' && this.procs)
                    return Math.max(1, Math.ceil(this.procs.list.length / 5));
                if (this.page === 'ALEGS' && this.shared)
                    return Math.max(1, Math.ceil(this.shared.legs.length / 5));
                if (this.page === 'FIXLIST')
                    return Math.ceil(this.pick.list.length / 5);
                if (this.page === 'IDX' || this.page === 'MSN')
                    return 2;
                if (this.page === 'TABLET')
                    return Math.max(1, Math.ceil(this.transferRows().length / 4));
                if (this.page === 'EFB')
                    return Math.max(1, Math.ceil(this.efb.length / 5));
                if (this.page === 'REVIEW')
                    return Math.max(1, Math.ceil(this.plan.legs.length / 4) + (this.plan.sid || this.plan.star || this.plan.app ? 1 : 0));
                if (this.page === 'LEGS' || this.page === 'SLEGS')
                    return 1 + Math.floor(this.activePlan().legs.length / 5);
                return 1;
            }
            model() {
                var _a, _b, _c, _d;
                if (this.page === 'AIRDROP')
                    return this.airdrop.model(this.io.read, this.scratch, this.msg);
                const p = this.page, o = this.pageNo, plan = this.activePlan(), io = this.io, r = io.read;
                const number = (n, u, d) => fmt(r(n, u), d);
                const flag = (n) => (r(n, 'Bool') === 1 ? 'ON' : r(n, 'Bool') === 0 ? 'OFF' : '---');
                const simPos = (n, u, d) => number('GPS POSITION ' + n, u, d);
                const next = trim(r('GPS WP NEXT ID', 'string')), mfd = side + 1;
                const flight = io.yes('GPS IS ACTIVE FLIGHT PLAN') && next;
                const rr = (k) => flag('L:RR17_' + seat + '_' + k);
                const end = ['', 'INDEX>'];
                let title = '', rows = [];
                if (p === 'DRAFTAD') {
                    const d = this.plan;
                    title = 'DRAFT DEP / ARR';
                    rows = [
                        [
                            '<' + (d.sid ? d.sid.name : 'SID'),
                            (d.star ? d.star.name : 'STAR') + '>',
                            d.from || 'ORIGIN',
                            d.to || 'DEST',
                        ],
                        ['', (d.app ? d.app.name : 'APPROACH') + '>'],
                        [
                            (d.sid && d.sid.rw) || '--',
                            (d.app && d.app.rw) || (d.star && d.star.rw) || '--',
                            'DEP RWY',
                            'ARR RWY',
                        ],
                        [(d.sid && d.sid.tr) || '--', (d.star && d.star.tr) || '--', 'SID EXIT', 'STAR ENTRY'],
                        ['DEL TO CLEAR', (d.app && d.app.tr) || '', '', d.app ? 'APP VIA' : ''],
                        ['<FLT PLN', 'INDEX>'],
                    ];
                }
                else if (p === 'DRAFTLIST' && this.draftPicker) {
                    const a = this.draftPicker;
                    title =
                        a.airport +
                            ' ' +
                            (a.stage === 1 ? 'RUNWAY' : a.stage === 2 ? 'TRANSITION' : a.field.toUpperCase());
                    for (let i = 0; i < 5; i++) {
                        const q = a.list[o * 5 + i];
                        rows.push(q ? ['<' + String(q.name || '---').slice(0, 18), q.runway || ''] : []);
                    }
                    rows.push(['<CANCEL', 'BACK>']);
                }
                else if (p === 'D6LIST' && this.procs) {
                    const a = this.procs;
                    title = a.proc
                        ? 'TRANSITION'
                        : a.op === 9
                            ? 'SELECT SID'
                            : a.op === 10
                                ? 'SELECT STAR'
                                : 'APPROACH';
                    for (let i = 0; i < 5; i++) {
                        const q = a.list[o * 5 + i];
                        rows.push(q ? ['<' + String(q.name || '---').slice(0, 16), q.runway || ''] : []);
                    }
                    rows.push(['<DEP ARR', 'RETURN>']);
                }
                else if (p === 'AFPL' || p === 'ALEGS') {
                    const f = this.shared;
                    if (!f) {
                        title = 'FMS PLAN';
                        rows = [['SYNC PENDING'], [], [], [], p === 'AFPL' ? ['', 'DRAFT>'] : [], ['<INDEX', 'INDEX>']];
                    }
                    else if (p === 'AFPL') {
                        title = f.mod ? 'MOD FLT PLN' : 'ACT FLT PLN';
                        rows = [
                            [f.from + ' ' + f.dep, f.to + ' ' + f.arr, 'FROM', 'TO'],
                            ['<SB RECALL', 'TABLET>'],
                            ['<LEGS', window.rr17Sim2020 ? 'SIM PLAN>' : 'EFB ROUTE>'],
                            [f.sid || '----', f.star || '----', 'SID', 'STAR'],
                            ['<GUIDANCE', 'DRAFT>'],
                            ['<INDEX', 'FOLLOW>'],
                        ];
                    }
                    else {
                        title = f.mod ? 'MOD LEGS EXEC' : this.d6hold ? 'HOLD 090R' : this.pickDirect ? 'DIRECT TO' : 'ACT LEGS';
                        for (let i = 0; i < 5; i++) {
                            const j = o * 5 + i, l = f.legs[j];
                            if (!l) {
                                rows.push([]);
                                continue;
                            }
                            rows.push(l[0] === 'DISCONT'
                                ? ['DISCONTINUITY']
                                : [
                                    this.pickDirect && !f.mod ? '<' + l[0] : l[0],
                                    l[2] || l[3] ? (l[3] || '---') + '/' + (l[2] || '----') : l[1],
                                    (!f.mod && r('L:RR17_D1_5_LEG', 'number') === j + 1 ? 'ACT ' : '') + String(j + 1),
                                    l[0] === f.exit ? 'SID EXIT' : l[0] === f.entry ? 'STAR ENTRY' : '',
                                ]);
                        }
                        rows.push(['<FLT PLN', f.mod ? 'CANCEL>' : this.d6hold ? 'INDEX>' : this.pickDirect ? 'BACK>' : 'DIRECT TO>']);
                    }
                }
                else if (p === 'FIXLIST') {
                    const q = this.pick;
                    title = q.via ? q.via + ' EXIT' : 'SELECT ' + q.plan.legs[q.j].id;
                    for (let i = 0; i < 5; i++) {
                        const f = q.list[o * 5 + i];
                        if (!f) {
                            rows.push([]);
                            continue;
                        }
                        const c = f.icaoStruct, kind = { V: 'VOR', W: 'FIX', N: 'NDB', A: 'APT' }[c.type];
                        rows.push(q.via
                            ? ['<' + c.ident, c.region, kind, f.lat.toFixed(2) + ' ' + f.lon.toFixed(2)]
                            : ['<' + f.lat.toFixed(4), f.lon.toFixed(4), kind + ' ' + c.region, c.airport || '']);
                    }
                    rows.push(['<CANCEL', q.lookup ? 'SEARCH>' : 'LEGS>']);
                }
                else if (p === 'PROC') {
                    title = 'PROCEDURE REVIEW';
                    const w = this.transfer.proc;
                    rows = [
                        [this.transfer.plan.from + ' ' + w.dep, this.transfer.plan.to + ' ' + w.arr, 'FROM', 'TO'],
                        [((_a = plan.sid) === null || _a === void 0 ? void 0 : _a.name) || 'NONE', ((_b = plan.star) === null || _b === void 0 ? void 0 : _b.name) || 'NONE', 'SID', 'STAR'],
                        [((_c = plan.sid) === null || _c === void 0 ? void 0 : _c.tr) || '--', ((_d = plan.star) === null || _d === void 0 ? void 0 : _d.tr) || '--', 'EXIT', 'ENTRY'],
                        ['MSFS AVIONICS'],
                        ['NO GPS LOAD'],
                        ['<CANCEL', 'USE EXEC'],
                    ];
                }
                else if (p === 'TABLET') {
                    title = this.transfer.only
                        ? this.transfer.proc
                            ? 'SIMBRIEF / EXEC'
                            : 'PREVIEW / GAPS'
                        : 'SIMBRIEF / EXEC';
                    const x = this.transfer.plan;
                    rows = [[x.from, x.to, 'DEP', 'ARR']];
                    const transferRows = this.transferRows();
                    for (let j = 0; j < 4; j++)
                        rows.push(transferRows[o * 4 + j] || []);
                    rows.push([
                        '<CANCEL',
                        o === this.pages() - 1
                            ? this.transfer.only
                                ? this.transfer.proc
                                    ? 'CHECK PROC>'
                                    : 'NO EXEC'
                                : 'LOAD>'
                            : 'NEXT PAGE',
                    ]);
                }
                else if (p === 'LOADTAB') {
                    title = 'REPLACE FLT DRAFT?';
                    rows = [
                        ['<YES', 'NO>'],
                        [this.transfer.plan.from, this.transfer.plan.to],
                        [],
                        [],
                        ['LOCAL ONLY'],
                        ['<CANCEL'],
                    ];
                }
                else if (p === 'LINK' && this.shared) {
                    const v = (t) => r('L:RR17_D1_5_' + t, 'number');
                    title = 'FMS GUIDANCE';
                    rows = [
                        [v('TRACK') ? 'TRACKING' : 'NO TRACK', v('SUSP') ? 'SUSP' : 'FOLLOW>'],
                        [v('GUIDE') ? 'GPS OUT ON' : 'GPS OUT OFF', flag('AUTOPILOT NAV1 LOCK'), 'FMS', 'NAV HOLD'],
                        ['<GPS OUT', 'USE GPS>'],
                        ['<RELEASE', 'NAV HOLD>'],
                        ['<RESUME', next || '-----'],
                        end,
                    ];
                }
                else if (p === 'AD' && this.shared) {
                    const f = this.shared;
                    title = 'DEP / ARR';
                    rows = [
                        ['<' + (f.sid || 'SID'), (f.star || 'STAR') + '>'],
                        ['', (f.app || 'APPROACH') + '>'],
                        ['PRESS FOR LIST'],
                        ['USE ACT RWY'],
                        ['REVIEW LEGS'],
                        end,
                    ];
                }
                else if (p === 'VNAV' && this.shared) {
                    const v = (t) => r('L:RR17_D1_5_' + t, 'number');
                    const state = v('VSTATE') || 0;
                    title = state === 2 ? 'VNAV AUTO VS' : state === 1 ? 'VNAV ARM' : 'VNAV ADVISORY';
                    rows = [
                        [v('ALT') || '----', v('SPD') || '---', 'AT FT', 'IAS KT'],
                        [v('DIST') ? v('DIST').toFixed(1) : '---', v('VS') || '---', 'DIST NM', 'REQ FPM'],
                        [
                            number('INDICATED ALTITUDE', 'feet'),
                            number('AUTOPILOT ALTITUDE LOCK VAR', 'feet'),
                            'ALT FT',
                            'ALT SEL',
                        ],
                        [
                            [
                                'OFF',
                                'ARMING',
                                'ACTIVE',
                                'ALT HOLD',
                                'CHECK AP',
                                'NO CAPTURE',
                                'CAPTURING',
                                'HANDOFF',
                                'CHECK PATH',
                            ][state] || '---',
                            number('AUTOPILOT VERTICAL HOLD VAR', 'feet per minute'),
                            'AUTO VS',
                            'SEL FPM',
                        ],
                        ['<AUTO VS', 'CANCEL>'],
                        end,
                    ];
                }
                else if (p === 'LINK') {
                    const valid = !!(this.ack &&
                        this.ack.gps &&
                        this.ack.draft === JSON.stringify(this.plan) &&
                        (!this.ack.gps || this.nav.gpsActive(this.ack.route)));
                    const gps = flag('GPS DRIVES NAV1'), isGps = gps === 'ON';
                    title = 'GPS / LNAV';
                    rows = [
                        [valid ? 'MATCHED' : 'NO MATCH', flight || '-----', 'AVIONICS', 'GPS NEXT'],
                        [
                            isGps ? 'GPS' : gps === 'OFF' ? 'NAV1' : '---',
                            flag('AUTOPILOT NAV1 LOCK'),
                            'SOURCE',
                            'NAV HOLD',
                        ],
                        [flag('AUTOPILOT MASTER'), 'USE GPS>', 'AP MASTER', '', 0, !valid || !flight],
                        [flag('AUTOPILOT FLIGHT DIRECTOR ACTIVE'), 'NAV HOLD>', 'FD', '', 0, !valid || !flight || !isGps],
                        ['SIM GPS', flag('GPS IS ACTIVE FLIGHT PLAN')],
                        end,
                    ];
                }
                else if (p === 'INIT') {
                    title = 'INIT REF';
                    rows = [
                        [simPos('LAT', 'degrees', 5), simPos('LON', 'degrees', 5), 'GPS LAT', 'GPS LONG'],
                        [plan.from || '----', plan.to || '----', 'DRAFT FROM', 'DRAFT TO'],
                        [
                            number('TOTAL WEIGHT', 'pounds'),
                            number('FUEL TOTAL QUANTITY WEIGHT', 'pounds'),
                            'GROSS LB',
                            'FUEL LB',
                        ],
                        [],
                        ['READ ONLY', ''],
                        end,
                    ];
                }
                else if (p === 'VNAV') {
                    title = 'VERTICAL DATA';
                    rows = [
                        [
                            number('INDICATED ALTITUDE', 'feet'),
                            number('AUTOPILOT ALTITUDE LOCK VAR', 'feet'),
                            'ALT FT',
                            'ALT SEL',
                        ],
                        [
                            number('VERTICAL SPEED', 'feet per minute'),
                            number('AUTOPILOT VERTICAL HOLD VAR', 'feet per minute'),
                            'VS FPM',
                            'VS SEL',
                        ],
                        [flag('AUTOPILOT ALTITUDE LOCK'), flag('AUTOPILOT VERTICAL HOLD'), 'ALT HOLD', 'VS HOLD'],
                        [],
                        ['READ ONLY', ''],
                        end,
                    ];
                }
                else if (p === 'MSN') {
                    title = 'MSN INDEX ' + (o + 1);
                    rows = o
                        ? [['<NAV DATA', 'PERF>'], ['<MFD MODE', ''], ['', 'DATABASE>'], [], ['<AIRDROP'], ['', 'RETURN>']]
                        : [
                            ['<FLT PLN', 'TOLD MENU>'],
                            ['<NAV SENSOR', 'APPROACH>'],
                            ['<ROUTE DATA', 'A/D MENU>'],
                            ['<WT-CG', 'AUTOPILOT>'],
                            ['<FUEL PLAN', 'NAV DATA>'],
                            ['<PROGRESS', 'INDEX>'],
                        ];
                }
                else if (p === 'WEIGHT') {
                    title = 'WEIGHT / CG';
                    rows = [
                        [number('TOTAL WEIGHT', 'pounds'), number('CG PERCENT', 'percent', 1), 'GROSS LB', 'CG PCT'],
                        [number('FUEL TOTAL QUANTITY WEIGHT', 'pounds'), '', 'FUEL LB'],
                        [],
                        [],
                        [],
                        end,
                    ];
                }
                else if (p === 'FUEL') {
                    const ff = [1, 2, 3, 4].map((j) => r('TURB ENG FUEL FLOW PPH:' + j, 'pounds per hour'));
                    const total = ff.every(Number.isFinite) ? ff.reduce((a, b) => a + b, 0) : null;
                    title = 'FUEL DATA';
                    rows = [
                        [number('FUEL TOTAL QUANTITY WEIGHT', 'pounds'), fmt(total), 'FUEL LB', 'FLOW LB/H'],
                        [fmt(ff[0]), fmt(ff[1]), 'ENG 1', 'ENG 2'],
                        [fmt(ff[2]), fmt(ff[3]), 'ENG 3', 'ENG 4'],
                        [],
                        ['DATA ONLY', ''],
                        end,
                    ];
                }
                else if (p === 'APP') {
                    title = 'APPROACH DATA';
                    rows = [
                        [number('NAV ACTIVE FREQUENCY:1', 'MHz', 2), number('NAV OBS:1', 'degrees'), 'NAV 1', 'CRS 1'],
                        [flag('NAV HAS LOCALIZER:1'), flag('NAV HAS GLIDE SLOPE:1'), 'LOC', 'GS'],
                        [flag('AUTOPILOT APPROACH HOLD'), number('L:C17_Alt_Set_' + seat, 'feet'), 'APP HOLD', 'MIN FT'],
                        [],
                        ['DATA ONLY', ''],
                        end,
                    ];
                }
                else if (p === 'AD') {
                    title = 'ARR / DEP DATA';
                    rows = [
                        [plan.from || '----', plan.to || '----', 'DRAFT DEP', 'DRAFT ARR'],
                        [flight || '-----', '', 'GPS NEXT'],
                        [],
                        [],
                        ['DATA ONLY', ''],
                        end,
                    ];
                }
                else if (p === 'DATABASE') {
                    let navdate = '';
                    try {
                        navdate = String(SimVar.GetGameVarValue('FLIGHT NAVDATA DATE RANGE', 'string') || '')
                            .trim()
                            .toUpperCase();
                    }
                    catch (_) { }
                    if (!this.dbInit && !(Date.now() < this.dbRetry)) {
                        this.dbInit = true;
                        this.nav.ready().catch(() => {
                            this.dbInit = false;
                            this.dbRetry = Date.now() + 10000;
                        });
                    }
                    let cycle;
                    try {
                        const u = window.rr17sdk && window.rr17sdk.AiracUtils;
                        if (u && navdate)
                            cycle = u.parseFacilitiesCycle(navdate);
                    }
                    catch (_) { }
                    title = 'DATABASE';
                    rows = [
                        [
                            cycle && /^\d{4}$/.test(cycle.ident) ? cycle.ident : '----',
                            trim(navdate, 13) || 'UNAVAILABLE',
                            'AIRAC',
                            'SIM DATE',
                        ],
                        [
                            this.navReady ? 'READ OK' : 'UNCHECKED',
                            this.nav.routesAvailable() ? 'LOADED' : 'MISSING',
                            'EFB',
                            'ROUTE SDK',
                        ],
                        [this.nav.status(), window.rr17sdk ? '2.3.3' : '---', 'FACILITY', 'BUNDLE'],
                        [flag('GPS IS ACTIVE FLIGHT PLAN'), flight || '-----', 'GPS PLAN', 'GPS NEXT'],
                        ['<SEARCH'],
                        end,
                    ];
                }
                else if (p === 'IDX') {
                    title = 'INDEX ' + (o + 1);
                    rows = o
                        ? [
                            ['<AUTOPILOT', 'MFD MODE>'],
                            ['<CONFIG', 'MAP DATA>'],
                            ['<ENGINES', 'PERF>'],
                            ['<TABLET', ''],
                            ['<AIRDROP'],
                            [this.target() === side ? '<MCK FWD' : '<MCK AFT', 'RETURN>'],
                        ]
                        : [
                            ['<FLT PLN', 'COMM>'],
                            ['<NAV SENSOR', 'NAV>'],
                            ['<ROUTE DATA', 'AUTOPILOT>'],
                            [
                                window.rr17Sim2020 ? '<SIM PLAN' : '<EFB ROUTE',
                                'CONFIG>',
                                '',
                                '',
                                !this.nav.routesAvailable(),
                            ],
                            ['<PROGRESS', 'MFD MODE>'],
                            ['<VHF RADIO', 'MAP DATA>'],
                        ];
                }
                else if (p === 'COMM') {
                    title = 'COMM INDEX 1';
                    rows = [['<VHF RADIOS', 'RADIOS>'], [], [], [], [], end];
                }
                else if (p === 'RADIO') {
                    const a = io.radio(1), b = io.radio(2), spacing = (x) => !x ? 'OFF / N/A' : x.spacing === 0 ? '25 KHZ' : x.spacing === 1 ? '8.33 KHZ' : '---';
                    title = 'VHF RADIOS';
                    rows = [
                        [mhz(a && a.stby), mhz(b && b.stby), 'COM1 STBY', 'COM2 STBY'],
                        ['<XFER', 'XFER>'],
                        [mhz(a && a.active), mhz(b && b.active), 'COM1 ACT', 'COM2 ACT'],
                        [spacing(a), spacing(b)],
                        [],
                        ['<COMM', 'INDEX>'],
                    ];
                }
                else if (p === 'FPL' || p === 'SEC') {
                    const matched = p === 'FPL' &&
                        this.ack &&
                        this.ack.draft === JSON.stringify(plan) &&
                        (!this.ack.gps || this.nav.gpsActive(this.ack.route));
                    title = p === 'SEC' ? 'SEC PLN DRAFT' : matched ? 'FLT PLN REVIEW' : 'FLT PLN DRAFT';
                    rows = [
                        [plan.from || '----', plan.to || '----', 'FROM', 'TO'],
                        p === 'FPL' ? ['<SB RECALL', 'TABLET>', 'PILOT ID', ''] : [],
                        [
                            '<LEGS',
                            window.rr17Sim2020 ? 'SIM PLAN>' : 'EFB ROUTE>',
                            '',
                            '',
                            0,
                            !this.nav.routesAvailable(),
                        ],
                        [
                            p === 'FPL' ? '<DEP/ARR' : plan.legs.length + ' FIXES',
                            p === 'FPL' && this.shared
                                ? 'ACTIVE>'
                                : matched
                                    ? this.ack.gps
                                        ? 'GPS LEG'
                                        : 'AVIONICS'
                                    : this.ack && p === 'FPL' && this.ack.draft === JSON.stringify(plan)
                                        ? 'CHECK GPS'
                                        : 'LOCAL',
                        ],
                        [
                            '<ERASE',
                            p === 'SEC' ? 'COPY>' : head === 1 && !plan.sid && !plan.star && !plan.app ? 'GPS LOAD>' : '',
                        ],
                        ['<INDEX', p === 'SEC' ? '' : 'REVIEW>'],
                    ];
                }
                else if (p === 'REVIEW') {
                    title = this.rrSelect
                        ? 'SELECT ' + plan.legs[0].id + '?'
                        : this.rrInsert
                            ? 'INSERT ' + plan.legs[0].id + '?'
                            : this.gpsLoad
                                ? 'LOAD SIM GPS?'
                                : 'REVIEW DRAFT';
                    rows = [[plan.from, plan.to, 'FROM', 'TO']];
                    for (let j = 0; j < 4; j++) {
                        const q = plan.legs[o * 4 + j];
                        rows.push(q ? [q.id, q.via || ''] : []);
                    }
                    if ((plan.sid || plan.star || plan.app) && o === this.pages() - 1) {
                        title = 'REVIEW PROCEDURES';
                        rows = [
                            [
                                plan.from + ' ' + ((plan.sid && plan.sid.rw) || ''),
                                plan.to + ' ' + ((plan.app && plan.app.rw) || (plan.star && plan.star.rw) || ''),
                            ],
                        ];
                        for (const key of ['sid', 'star', 'app']) {
                            const proc = plan[key];
                            rows.push([proc ? proc.name : 'NONE', proc ? proc.tr || '--' : '', key.toUpperCase(), 'TRANS']);
                        }
                        rows.push(['CHECK LEGS']);
                    }
                    if (this.rrInsert || this.rrSelect) {
                        rows[2] = ['GPS NOW', plan.to];
                        rows[3] = ['NEW NEXT', plan.legs[0].id];
                        rows[4] = ['KEEP ENDPOINTS'];
                    }
                    rows.push(['<CANCEL', o === this.pages() - 1 ? 'USE EXEC' : 'NEXT PAGE']);
                }
                else if (['ERASE', 'COPY', 'ERASESEC'].includes(p)) {
                    title = p === 'COPY' ? 'REPLACE FLT DRAFT?' : 'ERASE DRAFT?';
                    rows = [['<YES', 'NO>'], [], [], [], [], end];
                }
                else if (p === 'EFBLOAD') {
                    const v = this.efb.rrImport.candidate;
                    title = 'REPLACE FLT DRAFT?';
                    rows = [
                        ['<YES', 'NO>'],
                        [v.from, v.to, 'FROM', 'TO'],
                        [v.legs.length + ' FIXES'],
                        ['LATERAL ONLY'],
                        ['NO ALT OR SPEED'],
                        ['<CANCEL', 'INDEX>'],
                    ];
                }
                else if (p === 'LEGS' || p === 'SLEGS' || p === 'EFB') {
                    title =
                        p === 'EFB'
                            ? this.efb.rrImport
                                ? 'EFB LATERAL'
                                : 'EFB READ ONLY'
                            : p === 'LEGS'
                                ? 'LEGS DRAFT'
                                : 'SEC LEGS DRAFT';
                    for (let i = 0; i < 5; i++) {
                        const j = o * 5 + i, l = plan.legs[j];
                        rows.push(p === 'EFB'
                            ? this.efb[j] || []
                            : l
                                ? [
                                    l.id,
                                    'SELECT>',
                                    l.via || '',
                                    l.hint && l.hint.selected ? l.hint.type + ' ' + l.hint.selected.region : '',
                                ]
                                : j === plan.legs.length && j < draftLimit
                                    ? ['-----', '']
                                    : []);
                    }
                    rows.push([
                        p === 'EFB' ? '<RELOAD' : p === 'LEGS' ? '<FLT PLN' : '<SEC PLN',
                        p === 'EFB' && this.efb.rrImport && o === this.pages() - 1 ? 'LOAD>' : 'INDEX>',
                    ]);
                }
                else if (p === 'PROG') {
                    title = 'PROGRESS';
                    const progress = progressRows(r, this.shared);
                    rows = [
                        progress.next,
                        [
                            number('GROUND VELOCITY', 'knots'),
                            number('GPS GROUND MAGNETIC TRACK', 'degrees'),
                            'GS KT',
                            'TRK MAG',
                        ],
                        [
                            number('INDICATED ALTITUDE', 'feet'),
                            number('VERTICAL SPEED', 'feet per minute'),
                            'ALT FT',
                            'VS FPM',
                        ],
                        [number('FUEL TOTAL QUANTITY WEIGHT', 'pounds'), '', 'FUEL LB'],
                        progress.detail,
                        end,
                    ];
                }
                else if (p === 'POS') {
                    const a = alignmentView(r);
                    title = 'NAV SENSOR';
                    rows = [
                        [simPos('LAT', 'degrees', 5), simPos('LON', 'degrees', 5), 'LAT', 'LONG'],
                        [
                            simPos('ALT', 'feet'),
                            number('PLANE HEADING DEGREES MAGNETIC', 'degrees'),
                            'GPS ALT FT',
                            'HDG MAG',
                        ],
                        [a.switches, a.label, 'IRU ON', 'ALIGNMENT'],
                        [],
                        [a.noTaxi ? 'NO TAXI' : '', a.action, '', a.legend, false, a.accept],
                        end,
                    ];
                }
                else if (p === 'NAV') {
                    title = 'NAV DATA';
                    rows = [
                        ['<NAV SENSOR', flight || '-----', '', 'NEXT'],
                        [window.rr17Sim2020 ? '<SIM PLAN' : '<EFB ROUTE', '', '', '', !this.nav.routesAvailable()],
                        [number('NAV OBS:1', 'degrees'), number('NAV OBS:2', 'degrees'), '1 CRS', '2 CRS'],
                        [
                            number('NAV ACTIVE FREQUENCY:1', 'MHz', 2),
                            number('NAV ACTIVE FREQUENCY:2', 'MHz', 2),
                            'NAV 1',
                            'NAV 2',
                        ],
                        [],
                        end,
                    ];
                }
                else if (p === 'DIRECT') {
                    title = 'NAVDATA SEARCH';
                    const q = this.fix, c = q && q.icaoStruct;
                    rows = [
                        ['<IDENT', q ? trim(c.ident) : '-----'],
                        [q ? fmt(q.lat, 5) : '---', q ? fmt(q.lon, 5) : '---', 'LAT', 'LONG'],
                        q
                            ? [{ A: 'AIRPORT', V: 'VOR', W: 'FIX', N: 'NDB' }[c.type], c.region || '--', 'TYPE', 'REGION']
                            : [],
                        q && q.freqMHz ? [String(q.freqMHz), c.type === 'N' ? 'KHZ' : 'MHZ', 'FREQ', ''] : [],
                        q ? ['', 'ADD DRAFT>'] : ['APT FIX VOR NDB', ''],
                        end,
                    ];
                }
                else if (p === 'MAP') {
                    title = 'MAP SELECT';
                    const a = r('L:MFDX' + mfd + ' MAP mode', 'enum');
                    rows = [
                        [rr('CRS1'), rr('CRS2'), '1 CRS', '2 CRS'],
                        [rr('CDI'), rr('PFP'), 'CDI', '1 MIN'],
                        [rr('FPL'), rr('DATA'), 'FLT PLN', 'DATA'],
                        [rr('NVAD'), a === null ? '---' : a % 2 ? 'OFF' : 'ON', 'NVAD', 'ARPT'],
                        [
                            rr('DCLT'),
                            fmt([5, 10, 20, 40, 80, 160, 320][r('L:RR17_' + seat + '_RANGE', 'enum')]),
                            'DCLT',
                            'RANGE NM',
                        ],
                        [
                            '<WX ' + (['NORM', 'HIGH', 'LOW'][r('L:RR17_' + seat + '_WX_GAIN', 'number')] || 'NORM'),
                            'INDEX>',
                        ],
                    ];
                }
                else if (p === 'SKE') {
                    const { mfd, shown, current } = this.skeDisplay();
                    title = 'STATION KEEPING';
                    rows = [
                        ['NO LINK', '', 'SKE SOURCE'],
                        ['MFD ' + mfd, shown === null ? 'NO REPORT' : mfdLabels[shown] || 'ERR', 'ON SIDE', 'DISPLAY'],
                        ['<SHOW SKE', this.skeRestore && current === 10 ? 'RESTORE>' : ''],
                        [],
                        [],
                        ['<RETURN', 'INDEX>'],
                    ];
                }
                else if (p === 'SELECTMFD') {
                    const d = side === 1 ? 1 : 3;
                    const state = (i) => {
                        const slot = r('L:RR17_D2_MFD' + i, 'number'), shown = r('L:RR17_D3_SHOWN_' + i, 'number'), age = ((Math.floor(Date.now() / 1000) % 1000000) - r('L:RR17_D3_LIVE_' + i, 'number') + 1000000) %
                            1000000;
                        const cmd = slot > 0 ? slot : [0, 1, 4, 7, 1][i];
                        return (mfdLabels[cmd] || 'ERR') + '/' + (age > 4 ? '---' : mfdLabels[shown] || 'ERR');
                    };
                    title = 'MFD ' + d + '      MFD ' + (d + 1);
                    rows = [
                        ['<PFD', 'PFD>'],
                        ['<ND', 'ND>'],
                        ['<ENG', 'ENG>'],
                        ['<CFG', 'CFG>'],
                        [state(d), state(d + 1), 'CMD/DRAW', 'CMD/DRAW'],
                        ['<BACK', 'INDEX>'],
                    ];
                }
                else if (p === 'MFD') {
                    const slot = r('L:RR17_D2_MFD' + mfd, 'number'), z = slot > 0 ? slot - 1 : mfd === 2 ? 3 : 6, off = !io.yes('CIRCUIT GENERAL PANEL ON') || io.yes('L:MFDX' + mfd + ' on');
                    title = 'MFD ' + mfd + ' STATUS';
                    rows = [
                        [
                            '<ENG DATA',
                            off
                                ? 'OFF'
                                : [
                                    'PFD',
                                    'COMPASS',
                                    'MAP',
                                    'ENG NORM',
                                    'ENG EXP',
                                    'ENG OIL',
                                    'CONFIG',
                                    'ROUTE CHART',
                                    'TRAFFIC',
                                    'SKE',
                                    'WX RADAR',
                                    'CENTER MAP',
                                ][z] || '---',
                        ],
                        [
                            number('L:C17_Alt_Set_' + seat, 'feet'),
                            ['BARO', 'RA'][r('L:C17_Alt_RaBARO_' + seat)] || '---',
                            'MIN FT',
                            'SOURCE',
                        ],
                        [['MDA', 'MKR', 'DH'][r('L:C17_Alt_Ref_' + seat)] || '---', '', 'ALT REF'],
                        [],
                        ['<SELECT', 'D5 NAV'],
                        end,
                    ];
                }
                else if (p === 'AP') {
                    title = 'AP STATUS';
                    rows = [
                        [flag('AUTOPILOT MASTER'), flag('AUTOPILOT FLIGHT DIRECTOR ACTIVE'), 'AP', 'FD'],
                        [
                            number('AUTOPILOT HEADING LOCK DIR', 'degrees'),
                            flag('AUTOPILOT HEADING LOCK'),
                            'HDG SEL',
                            'HDG HOLD',
                        ],
                        [
                            number('AUTOPILOT ALTITUDE LOCK VAR', 'feet'),
                            flag('AUTOPILOT ALTITUDE LOCK'),
                            'ALT SEL',
                            'ALT HOLD',
                        ],
                        [flag('AUTOPILOT NAV1 LOCK'), flag('AUTOPILOT APPROACH HOLD'), 'NAV', 'APP'],
                        [
                            number('AUTOPILOT AIRSPEED HOLD VAR', 'knots'),
                            number('AUTOPILOT VERTICAL HOLD VAR', 'feet per minute'),
                            'IAS SEL',
                            'VS SEL',
                        ],
                        ['<GPS LINK', flight || '-----'],
                    ];
                }
                else if (p === 'CFG' || p === 'TOLD' || p === 'PERF') {
                    title = p === 'CFG' ? 'CONFIGURATION' : p === 'PERF' ? 'PERF DATA' : 'T/O LDG DATA';
                    rows = [
                        [
                            number('TOTAL WEIGHT', 'pounds'),
                            number('FUEL TOTAL QUANTITY WEIGHT', 'pounds'),
                            'GROSS LB',
                            'FUEL LB',
                        ],
                        [
                            number('FLAPS HANDLE INDEX', 'number'),
                            number('GEAR TOTAL PCT EXTENDED', 'percent'),
                            'FLAP HANDLE',
                            'GEAR PCT',
                        ],
                        [
                            number('ELEVATOR POSITION', 'percent'),
                            number('RUDDER POSITION', 'percent'),
                            'ELEV PCT',
                            'RUD PCT',
                        ],
                        [
                            number('AILERON POSITION', 'percent'),
                            number('SPOILERS HANDLE POSITION', 'percent'),
                            'AIL PCT',
                            'SPLR PCT',
                        ],
                        p === 'CFG'
                            ? [flag('BRAKE PARKING POSITION'), this.amber ? 'AMBER>' : 'GREEN>', 'PARK BRK', 'DU COLOR', false, true]
                            : [flag('BRAKE PARKING POSITION'), 'NO CALC', 'PARK BRK'],
                        end,
                    ];
                }
                else if (p === 'ENGINE') {
                    title = 'ENGINE DATA';
                    rows = [['N1 PCT', 'EGT C']];
                    for (let j = 1; j <= 4; j++)
                        rows.push([
                            j + ' ' + number('TURB ENG N1:' + j, 'percent', 1),
                            number('GENERAL ENG EXHAUST GAS TEMPERATURE:' + j, 'celsius'),
                        ]);
                    rows.push(end);
                }
                return { title, rows, count: o + 1 + '/' + this.pages(), scratch: this.scratch, message: this.msg };
            }
            paint() {
                if (!this.root)
                    return;
                this.last = Date.now();
                const power = this.io.powered(head);
                try {
                    if (!this.d1)
                        this.d1 = rrPreview(this);
                    this.d1(power);
                    if (!this.secondaryPreview)
                        this.secondaryPreview = rrPreview(this, true);
                    this.secondaryPreview(power && this.io.yes('L:RR17_' + seat + '_SEC_PLN'));
                }
                catch (_) {
                    /* Optional map output cannot block CDU draw. */
                }
                if (!power) {
                    if (this.power) {
                        this.session++;
                        this.rrSource = null;
                        this.skeRestore = undefined;
                        this.ack = null;
                        this.transfer = null;
                        this.msg = '';
                        this.scratch = '';
                        this.busy = false;
                        this.readyRoute = null;
                        this.goto(this.start);
                        this.airdrop = new Airdrop();
                    }
                    this.power = false;
                    this.signature = '';
                    this.root.style.visibility = 'hidden';
                    this.root.innerHTML = '';
                    return;
                }
                this.power = true;
                try {
                    if (this.page === 'AIRDROP' && !this.busy)
                        this.airdrop.refresh(this.io.read);
                    this.airdrop.observe(this.io.read);
                }
                catch (_) {
                    // An unavailable optional payload channel must not blank other pages.
                }
                try {
                    this.syncFms();
                }
                catch (_) {
                    this.shared = null;
                }
                // Delta controls the material brightness separately on each DU. Do not dim it twice.
                try {
                    const v = Object.assign(Object.assign({}, this.model()), { focus: false, amber: this.amber, msgLit: !this.busy && !!this.msg });
                    v.focus = this.io.yes(focusName) && this.target() === head;
                    const key = JSON.stringify(v);
                    if (key !== this.signature) {
                        this.root.innerHTML = drawPanel(v);
                        this.signature = key;
                    }
                    this.root.style.visibility = 'visible';
                }
                catch (e) {
                    this.root.textContent = 'MCD DATA UNAVAILABLE';
                    this.signature = '';
                    this.root.style.visibility = 'visible';
                }
            }
        }
        registerInstrument('rr17-' + tag.toLowerCase().replace(/_/g, '-') + '-element', RRDisplay);
    }

    registerCdu(4, 'UPR_CP');

})();
