(function () {
    'use strict';

    function rrProject(origin, point, heading) {
        const r = Math.PI / 180, a = origin.lat * r, b = point.lat * r, d = (point.lon - origin.lon) * r;
        const east = Math.sin(d) * Math.cos(b), north = Math.cos(a) * Math.sin(b) - Math.sin(a) * Math.cos(b) * Math.cos(d);
        const nm = 3440.065 *
            Math.atan2(Math.hypot(east, north), Math.sin(a) * Math.sin(b) + Math.cos(a) * Math.cos(b) * Math.cos(d));
        const t = Math.atan2(east, north) - heading * r;
        return [Math.sin(t) * nm, -Math.cos(t) * nm];
    }

    // Shared by the native video surface, canvas mask, route and traffic layers.
    // Keep MAP registration stable even between radar frames and in clear skies.
    const wxMap = { y: 445, radius: 356, degrees: 120, arc: (2 * Math.PI) / 3 };
    function rrVideo(mode, read, side) {
        const key = 'L:RR17_' + side;
        if (mode === 10)
            return read(key + '_PPI_TERR', 'Bool') ? 'TERR' : 'WX';
        if (mode === 7)
            return 'TERR'; // The chart stays north-up.
        if (mode !== 2 && mode !== 11)
            return 'OFF';
        switch (read(key + '_VIDEO', 'number')) {
            case 1:
                return 'OFF';
            case 2:
                return 'WX';
            default:
                return 'TERR';
        }
    }
    function rrLevel(device, read) {
        const key = 'L:RR17_MFD' + device;
        const level = (name) => Math.max(-4, Math.min(4, read(key + name, 'number') || 0));
        return { brightness: 1 + 0.16 * level('_BRT'), contrast: 1 + 0.12 * level('_BKGND') };
    }
    // Apply contrast to the whole instrument, including the native map behind the canvases.
    // For runtimes without filter support use a neutral veil and change symbol intensity.
    function rrAdjust(surface, device, read, g) {
        const { brightness, contrast } = rrLevel(device, read);
        if (surface.style &&
            typeof CSS !== 'undefined' &&
            CSS.supports &&
            CSS.supports('filter', 'contrast(1.1)')) {
            const value = brightness === 1 && contrast === 1
                ? 'none'
                : 'brightness(' + brightness + ') contrast(' + contrast + ')';
            if (surface.style.filter !== value)
                surface.style.filter = value;
            return;
        }
        if (brightness === 1 && contrast === 1)
            return;
        g.save();
        g.setTransform(1, 0, 0, 1, 0, 0);
        g.globalAlpha = 1;
        if (contrast < 1) {
            g.fillStyle = 'rgba(110,110,110,' + (1 - contrast) * 0.62 + ')';
            g.fillRect(0, 0, 1024, 1024);
        }
        const gain = brightness * Math.max(1, contrast);
        if (gain < 1) {
            g.fillStyle = 'rgba(0,0,0,' + (1 - gain) + ')';
            g.fillRect(0, 0, 1024, 1024);
        }
        else if (gain > 1) {
            g.globalCompositeOperation = 'lighter';
            g.globalAlpha = Math.min(1, gain - 1);
            g.drawImage(g.canvas, 0, 0);
        }
        g.restore();
    }

    const cyan = '#65e7ff', amber = '#ffcc35', red = '#ff4444', black = '#010308';
    function symbol(g, target, x, y, forward) {
        const level = target.level;
        const color = level === 3 ? red : level === 2 ? amber : forward ? '#f3f6ff' : cyan;
        g.save();
        g.translate(x, y);
        g.beginPath();
        if (level === 3)
            g.rect(-10, -10, 20, 20);
        else if (level === 2)
            g.arc(0, 0, 10, 0, Math.PI * 2);
        else {
            g.moveTo(0, -11);
            g.lineTo(9, 0);
            g.lineTo(0, 11);
            g.lineTo(-9, 0);
            g.closePath();
        }
        g.strokeStyle = black;
        g.lineWidth = 5;
        g.stroke();
        g.strokeStyle = color;
        g.lineWidth = 2.5;
        g.stroke();
        g.fillStyle = color;
        if (level !== 0)
            g.fill();
        // The arrow denotes the other aircraft's reported vertical trend, independently of its alert.
        if (Math.abs(target.verticalSpeed) >= 500) {
            const up = target.verticalSpeed > 0 ? -1 : 1;
            g.beginPath();
            g.moveTo(18, -10 * up);
            g.lineTo(18, 10 * up);
            g.lineTo(13, 4 * up);
            g.moveTo(18, 10 * up);
            g.lineTo(23, 4 * up);
            g.strokeStyle = black;
            g.lineWidth = 5;
            g.stroke();
            g.strokeStyle = color;
            g.lineWidth = 2.5;
            g.stroke();
        }
        const value = Math.round(Math.abs(target.altitude) / 100);
        const label = (target.altitude < 0 ? '-' : '+') + (value < 10 ? '0' : '') + value;
        const dy = target.altitude < 0 ? 28 : -25;
        g.font = 'bold 20px Consolas, monospace';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillStyle = 'rgba(0,3,8,0.85)';
        g.fillRect(-7 * label.length, dy - 11, 14 * label.length, 22);
        g.fillStyle = color;
        g.fillText(label, 0, dy);
        g.restore();
    }
    function commandText(key) {
        return key.replace(/([a-z])([A-Z0-9])/g, '$1 $2').toUpperCase();
    }
    function drawTraffic(g, mode, read, side, frame) {
        const centered = mode === 11, map = mode === 2 || centered;
        if (!map && mode !== 8)
            return;
        g.save();
        g.setLineDash([]);
        g.textBaseline = 'middle';
        g.textAlign = 'center';
        g.font = 'bold 23px Consolas, monospace';
        const pos = { lat: read('PLANE LATITUDE', 'degrees'), lon: read('PLANE LONGITUDE', 'degrees') };
        const heading = read('PLANE HEADING DEGREES TRUE', 'degrees');
        const ground = frame.status === 'GROUND' || !!read('SIM ON GROUND', 'Bool');
        const validPosition = [pos.lat, pos.lon, heading].every(Number.isFinite) && Math.abs(pos.lat) <= 90 && Math.abs(pos.lon) <= 180;
        const live = frame.status === 'LIVE' && validPosition;
        if (map || !live || ground) {
            const label = ground
                ? 'TFC STBY'
                : live
                    ? 'TCAS TA/RA'
                    : frame.status === 'LIVE'
                        ? 'TFC POS'
                        : 'TFC WAIT';
            g.fillStyle = ground || live ? cyan : amber;
            if (centered) {
                g.textAlign = 'left';
                g.fillText(label, 25, 704);
            }
            else if (map) {
                g.textAlign = 'right';
                g.fillText(label, 756, 59);
            }
            else
                g.fillText(label, 400, 472);
            g.textAlign = 'center';
        }
        if (ground || !live) {
            g.restore();
            return;
        }
        const range = [5, 10, 20, 40, 80, 160, 320][read('L:RR17_' + side + '_RANGE', 'enum')] || 20;
        const wx = mode === 2 && rrVideo(mode, read, side) === 'WX';
        const radius = centered ? 292 : wx ? wxMap.radius : map ? 476 : 296, cy = centered ? 380 : wx ? wxMap.y : map ? 565 : 375;
        g.save();
        g.beginPath();
        if (map && !centered)
            g.rect(15, 90, 770, 541);
        else
            g.arc(400, cy, radius + 2, 0, Math.PI * 2);
        g.clip();
        // Render the SDK's higher alert levels last, so ordinary traffic cannot obscure them.
        for (const target of frame.targets.slice().sort((a, b) => a.level - b.level)) {
            const [u, v] = rrProject(pos, target, heading);
            if (Math.hypot(u, v) > range)
                continue;
            symbol(g, target, 400 + (u * radius) / range, cy + (v * radius) / range, mode === 2);
        }
        g.restore();
        const commands = [frame.primary, frame.secondary].filter(Boolean).map(commandText);
        if (commands.length) {
            const y = map ? 115 : 108;
            g.fillStyle = black;
            g.fillRect(177, y - 17, 446, commands.length * 32 + 3);
            g.fillStyle = red;
            g.font = 'bold 24px Consolas, monospace';
            commands.forEach((command, i) => g.fillText('RA  ' + command, 400, y + 32 * i, 438));
        }
        else if (frame.targets.some((p) => p.level === 2)) {
            g.fillStyle = black;
            g.fillRect(310, 96, 180, 34);
            g.fillStyle = amber;
            g.fillText('TRAFFIC', 400, 113);
        }
        g.restore();
    }

    const MAX_TARGETS = 32;
    function emptyTraffic(status) {
        return { status, primary: '', secondary: '', targets: [] };
    }
    // The legacy HTML instruments are isolated Coherent views. Only the hidden gauge
    // writes. Every display reads the same completed bank, even during a frame change.
    const prefix = 'L:RR17_TCAS_';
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
            const put = (key, value) => send(prefix + next + '_' + key, 'number', value);
            const pending = [
                put('N', frame.status === 'GROUND' ? -2 : frame.status === 'WAIT' ? -1 : frame.targets.length),
                put('RA', commands.indexOf(frame.primary)),
                put('RA2', commands.indexOf(frame.secondary)),
            ];
            frame.targets.forEach((p, i) => {
                pending.push(put('Y' + i, p.lat), put('X' + i, p.lon), put('A' + i, p.altitude), put('V' + i, p.verticalSpeed), put('L' + i, p.level));
            });
            await Promise.all(pending);
            await send(prefix + 'FRAME', 'number', 2 * (1 + Math.floor(now % stampPeriod)) + next);
            bank = next;
        };
    }
    function trafficReader() {
        let last = 0;
        let cache = emptyTraffic('WAIT');
        return (read, now) => {
            const get = () => read(prefix + 'FRAME', 'number');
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
            const fetch = (key) => read(prefix + (stamp % 2) + '_' + key, 'number');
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

    const valid = Number.isFinite;
    const warned = new WeakMap();
    // Delta supplies a single gyro. Never compare a commanded course or magnetic track with it.
    // A second instrument provider must explicitly mark a pair of independent samples valid.
    function reference(read, side, now = Date.now()) {
        const stamp = Math.floor(now / 1000) % 1000000;
        function fresh(name) {
            const live = read('L:RR17_' + name + '_LIVE', 'number');
            return Number.isInteger(live) && live >= 0 && live < 1000000 && (stamp - live + 1000000) % 1000000 <= 3;
        }
        const state = read('SIM ON GROUND', 'Bool') === 1 && fresh('ALIGN') ? read('L:RR17_ALIGN_STATE', 'number') : 0;
        const off = state === 5, noTaxi = state === 1 || state === 2;
        const attitude = !off && !read('PARTIAL PANEL ATTITUDE', 'enum');
        const heading = !off && !noTaxi && !read('PARTIAL PANEL HEADING', 'enum');
        const pair = !off && read('L:RR17_HDG_PAIR_VALID', 'number') === 1 && fresh('HDG_PAIR');
        const suffix = pair && read('L:RR17_HDG_PAIR_TRUE', 'number') === 1 ? '_TRUE' : '_MAG';
        const p = pair ? read('L:RR17_P_HDG' + suffix, 'degrees') : null;
        const cp = pair ? read('L:RR17_CP_HDG' + suffix, 'degrees') : null;
        const independent = valid(p) && valid(cp) && p >= 0 && cp >= 0 && p <= 360 && cp <= 360;
        const trueRef = read('L:RR17_HDG_PAIR_TRUE', 'number') === 1;
        const disagree = independent && Math.abs(((p - cp + 540) % 360) - 180) > (trueRef ? 1 : 1.25);
        const gyro = independent && !trueRef ? (side === 'P' ? p : cp) : read('PLANE HEADING DEGREES GYRO', 'degrees');
        return {
            off,
            noTaxi,
            prealign: state === 1,
            attitude,
            disagree,
            heading: heading && valid(gyro) ? gyro : null,
        };
    }
    function altitudeDisplay(read, side, surface) {
        const radar = read(side === 'CP' ? 'L:RR17_CP_RABA' : 'L:C17_HUD_RaBa', 'Bool') === 1;
        const raw = read('RADIO HEIGHT', 'feet');
        const ra = valid(raw) && raw >= 0 ? raw : null;
        const indicated = read('INDICATED ALTITUDE', 'feet');
        const ba = valid(indicated) && !read('PARTIAL PANEL ALTIMETER', 'enum') ? indicated : null;
        const primary = radar ? ra : ba;
        const setting = read('L:C17_Alt_Set_' + side, 'feet');
        const kind = read('L:C17_Alt_Ref_' + side, 'number');
        const refRadio = read('L:C17_Alt_RaBARO_' + side, 'number') === 1;
        const label = ['MDA', 'MKR', 'DH'][kind] || '';
        const target = valid(setting) && setting > 0 && label ? Math.round(setting) : 0;
        const compared = refRadio ? ra : ba;
        const active = !!target && valid(compared);
        const below = active && compared <= target;
        const difference = active ? compared - target : null;
        // Keep elapsed time on the simulation clock, independently on each drawing surface.
        const key = [side, target, kind, Number(refRadio)].join('/');
        const now = read('E:SIMULATION TIME', 'seconds');
        let timer = warned.get(surface);
        let callout = '';
        if (!active || !valid(now) || read('SIM ON GROUND', 'Bool') !== 0) {
            warned.delete(surface);
        }
        else {
            if (!timer || timer.key !== key || timer.at > now)
                timer = { key, at: now, above: !below, until: 0 };
            if (below && timer.above)
                timer.until = now + 10;
            timer.above = !below;
            timer.at = now;
            warned.set(surface, timer);
            if (below && (kind === 1 || now < timer.until))
                callout = kind === 1 ? 'TOO LOW' : label;
        }
        const marker = radar === refRadio ? ['M', 'T', 'D'][kind] || '' : '';
        const suffix = refRadio ? 'R' : 'B';
        const edge = target ? target + 2250 : Infinity;
        // The two scale resolutions join continuously, including while crossing the changeover.
        function offset(a) {
            return Math.min(a, edge) + Math.max(0, a - edge) / 5;
        }
        function ticks(span, draw) {
            if (!valid(primary))
                return;
            const start = Math.max(radar ? 0 : -1000, Math.floor((primary - 5 * span) / 20) * 20);
            for (let a = start; a <= Math.min(50000, primary + 5 * span); a += 20) {
                const step = a <= edge ? 20 : 100;
                if (a % step)
                    continue;
                const shift = offset(primary) - offset(a);
                if (Math.abs(shift) <= span)
                    draw(a, shift, a % (step * 5) === 0);
            }
        }
        const shift = (amount) => offset(primary) - offset(primary - amount);
        return {
            ra,
            ba,
            primary,
            radar,
            below,
            refRadio,
            label,
            marker,
            target,
            suffix,
            callout,
            difference,
            shift,
            ticks,
        };
    }
    const altitudeValue = (n) => valid(n) ? (Math.abs(n) < 50 ? Math.round(n) : Math.round(n / 10) * 10) : '---';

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

    function rrPfd(g, read, bg, side, instrument = g) {
        const W = '#ffffff', H = '#ffffff', G = '#00ff11', C = '#00ffff', M = '#ff00ff', A = '#ffdc38', R = '#ff5050', B = '#010308';
        const D = Math.PI / 180, rad = 229, ky = 12.65, cy = 324, cx = 400, trim = (v, l, h) => Math.min(h, Math.max(l, v));
        const ok = Number.isFinite;
        const get = (name, unit) => {
            const n = read(name, unit);
            return ok(n) ? n : null;
        };
        const on = (name) => get(name, 'Bool') === 1, deg = (name) => get(name, 'degrees'), ft = (name) => get(name, 'feet');
        const ap = (name) => on('AUTOPILOT ' + name);
        const delta = (a) => (((a % 360) + 540) % 360) - 180;
        const fmt = (n, width) => ('0000' + n).slice(-width);
        const frame = (x, y, w, h, c) => {
            g.strokeStyle = c || W;
            g.lineWidth = 2.5;
            g.strokeRect(x, y, w, h);
        };
        function line(c, w, p, fill) {
            g.beginPath();
            g.moveTo(p[0], p[1]);
            for (let i = 2; i < p.length; i += 2)
                g.lineTo(p[i], p[i + 1]);
            if (fill) {
                g.closePath();
                g.fillStyle = fill;
                g.fill();
            }
            g.strokeStyle = c;
            g.lineWidth = w;
            g.stroke();
        }
        function circle(x, y, r, c, fill) {
            g.beginPath();
            g.arc(x, y, r, 0, Math.PI * 2);
            if (fill) {
                g.fillStyle = fill;
                g.fill();
            }
            g.strokeStyle = c;
            g.lineWidth = 2.6;
            g.stroke();
        }
        function t(s, x, y, sz, col, align) {
            g.fillStyle = col || W;
            g.textAlign = align || 'center';
            g.textBaseline = 'middle';
            g.font = 'bold ' + sz + 'px Consolas, "Lucida Console", monospace';
            g.fillText(String(s), x, y);
        }
        const copilot = side === 'CP', state = reference(read, side), heights = altitudeDisplay(read, side, instrument), approach = ilsDisplay(read);
        const roll = deg('ATTITUDE INDICATOR BANK DEGREES'), pit = deg('ATTITUDE INDICATOR PITCH DEGREES');
        const speed = on('PARTIAL PANEL AIRSPEED') ? null : get('AIRSPEED INDICATED', 'knots');
        const alt = heights.primary;
        const vs = on('PARTIAL PANEL VERTICAL VELOCITY') ? null : get('VERTICAL SPEED', 'feet per minute');
        const ra = heights.ra, mach = get('AIRSPEED MACH', 'mach'), hdg = state.heading;
        const fd = ap('FLIGHT DIRECTOR ACTIVE:' + (copilot ? 2 : 1)), master = ap('MASTER'), nav = ap('NAV1 LOCK'), gps = get('GPS DRIVES NAV1', 'Bool');
        const loc = approach.localizer || on('HSI HAS LOCALIZER'), ils = ap('APPROACH HOLD');
        const speedSet = get('AUTOPILOT AIRSPEED HOLD VAR', 'knots'), altSet = ft('AUTOPILOT ALTITUDE LOCK VAR');
        const hdgSet = deg('AUTOPILOT HEADING LOCK DIR'), iasMode = ap('AIRSPEED HOLD'), altMode = ap('ALTITUDE LOCK'), hdgMode = ap('HEADING LOCK');
        const rx = get('AUTOPILOT NAV SELECTED', 'number') === 2 ? 2 : 1;
        const navId = gps === 1 ? 'GPS' : gps === 0 ? (loc ? 'I' : 'V') + rx : '';
        const source = rrNavDisplay(read, side);
        const gs = get('GROUND VELOCITY', 'knots'), hdgTrue = deg('PLANE HEADING DEGREES TRUE'), track = deg('GPS GROUND TRUE TRACK');
        const navCol = nav && source.selected ? G : C;
        g.save();
        try {
            g.lineCap = 'butt';
            g.lineJoin = 'round';
            // The simulator reports nose-down as positive pitch; use Delta's same sign conventions.
            if (state.attitude && ok(pit) && ok(roll)) {
                g.save();
                g.translate(cx, cy);
                g.beginPath();
                g.rect(-197, -rad, 394, rad * 2);
                g.clip();
                g.beginPath();
                g.arc(0, 0, rad, 0, Math.PI * 2);
                g.clip();
                g.save();
                g.rotate(roll * D);
                g.translate(0, -pit * ky);
                if (!state.prealign) {
                    g.save();
                    g.globalAlpha *= ok(bg) ? trim(bg, 0.1, 1) : 1;
                    g.fillStyle = '#2584ae';
                    g.fillRect(-250, -1500, 500, 1500);
                    g.fillStyle = '#9d612e';
                    g.fillRect(-250, 0, 500, 1500);
                    g.restore();
                    line(W, 3, [-244, 0, 244, 0]);
                    for (let a = -90; a <= 90; a += 2.5) {
                        if (!a || Math.abs(pit + a) > 21)
                            continue;
                        const y = -a * ky, s = a > 0 ? 1 : -1;
                        for (let d = -1; d <= 1; d += 2) {
                            if (a % 5 && Math.abs(a) > 2.5)
                                continue;
                            const out = a % 5 ? 91 : a % 10 ? 132 : 139, inn = a % 5 ? 53 : a % 10 ? 61 : 78;
                            if (s === 1)
                                line(W, 3, [d * inn, y, d * out, y]);
                            else
                                for (let x = inn; x < out; x += 23)
                                    line(W, 3, [d * x, y, d * Math.min(x + 15, out), y]);
                            line(W, 3, [d * out, y, d * out, y + s * 15]);
                            if (Math.abs(a) > 30)
                                line(W, 3, [d * inn, y, d * (inn - 14), y + s * 16]);
                            if (a % 10 === 0)
                                t(Math.abs(a), d * 164, y, 23, W);
                        }
                    }
                }
                g.restore();
                g.save();
                g.rotate(roll * D);
                line(W, 3, [0, -232, -10, -212, 10, -212], B);
                const slip = get('TURN COORDINATOR BALL', 'position');
                if (ok(slip)) {
                    const k = trim(slip, -1, 1) * 17;
                    line(W, 3, [k - 11, -207, k + 11, -207, k + 15, -199, k - 15, -199], B);
                }
                g.restore();
                // Flight path vector approximated from MSFS true track, velocity and climb rate.
                if (speed >= 60 && gs > 1 && ok(track) && ok(hdgTrue) && ok(vs)) {
                    let x = delta(track - hdgTrue) * ky, y = -(pit + Math.atan2(vs, gs * 101.2686) / D) * ky;
                    const mult = Math.max(1, Math.abs(x) / 162, Math.sqrt(x * x + y * y) / 201);
                    if (mult === 1 || Math.floor(Date.now() / 320) % 2 === 0) {
                        x /= mult;
                        y /= mult;
                        circle(x, y, 14, W);
                        line(W, 3, [x - 34, y, x - 14, y]);
                        line(W, 3, [x + 14, y, x + 34, y]);
                        line(W, 3, [x, y - 14, x, y - 30]);
                    }
                }
                if (fd) {
                    const dp = deg('AUTOPILOT FLIGHT DIRECTOR PITCH'), db = deg('AUTOPILOT FLIGHT DIRECTOR BANK');
                    if (ok(dp)) {
                        const y = trim((dp - pit) * 3, -140, 140);
                        line(M, 6, [-124, y, 124, y]);
                    }
                    if (ok(db)) {
                        const x = trim(delta(roll - db) * 3, -140, 140);
                        line(M, 6, [x, -120, x, 120]);
                    }
                }
                const wing = [-43, 0, -29, 0, -13, 18, 0, 4, 13, 18, 29, 0, 43, 0];
                line(B, 8, wing);
                line(W, 3.5, wing);
                circle(0, -3, 3.8, B, W);
                g.restore();
                g.save();
                g.translate(cx, cy);
                g.beginPath();
                g.arc(0, 0, 235, -150 * D, -30 * D);
                g.strokeStyle = A;
                g.lineWidth = 2.6;
                g.stroke();
                for (let d = -1; d <= 1; d += 2) {
                    for (const a of [10, 20, 30, 45, 60]) {
                        const x = Math.sin(a * d * D), y = -Math.cos(a * d * D), r = a % 30 ? 252 : 263;
                        line(W, 3, [x * 239, y * 239, x * r, y * r]);
                    }
                }
                line(W, 3, [-13, -267, 13, -267, 0, -239], B);
                g.restore();
            }
            else {
                line(W, 4, [357, cy, 371, cy, 387, cy + 18, cx, cy + 4, 413, cy + 18, 429, cy, 443, cy]);
                if (!state.off)
                    t('ATT', cx, cy - 61, 30, R);
            }
            // Selected targets park at scale limits. Current IAS and BA stay in fixed windows.
            function chevron(x, raw, d, c) {
                const y = trim(raw, 121, 521);
                for (let j = 0; j < (raw !== y ? 2 : 1); j++) {
                    let k = x - d * 10 * j;
                    line(c, 4, [k - d * 13, y - 12, k, y, k - d * 13, y + 12]);
                }
            }
            if (ok(speed)) {
                for (let a = 40; a <= 450; a += 10) {
                    const y = cy + (a - speed) * 4.7;
                    if (y < 130 || y > 523)
                        continue;
                    line(W, 2.6, [a % 20 ? 118 : 106, y, 135, y]);
                    if (a % 20 === 0 && Math.abs(y - cy) > 48)
                        t(a, 98, y, 28, W, 'right');
                }
            }
            const scale = 0.87;
            if (ok(alt)) {
                heights.ticks(230, (a, shift, major) => {
                    const y = cy + shift * scale;
                    if (y < 129 || y > 524)
                        return;
                    line(H, 2.5, [642, y, major ? 670 : 659, y]);
                    if (major && Math.abs(y - cy) > 53)
                        t(a, 787, y, 26, H, 'right');
                });
                if (heights.radar) {
                    const floor = cy + heights.shift(alt) * scale;
                    for (let y = floor; y < 508; y += 15)
                        line(R, 3, [642, y, 659, y + 14]);
                }
                if (heights.difference !== null && ok(heights.difference)) {
                    const y = cy + heights.shift(heights.difference) * scale;
                    if (y > 128 && y < 523) {
                        line(C, 3, [642, y, 687, y]);
                        if (heights.marker)
                            t(heights.marker, 628, y, 20, C);
                    }
                }
            }
            line(H, 3, [
                14, 302, 82, 302, 82, 282, 116, 282, 116, 302, 139, 324, 116, 346, 116, 366, 82, 366, 82, 346, 14,
                346,
            ], B);
            line(H, 3, [640, 324, 659, 302, 729, 302, 729, 282, 788, 282, 788, 366, 729, 366, 729, 346, 659, 346], B);
            t(ok(speed) ? (speed < 40 ? '' : Math.round(speed)) : '---', 112, 325, 44, ok(speed) ? (on('OVERSPEED WARNING') ? R : G) : A, 'right');
            const ba = ok(alt) ? Number(altitudeValue(alt)) : null;
            t(ok(ba) ? ba : '----', 782, 325, ba !== null && ok(ba) && ba <= -10000 ? 30 : 37, ok(ba) ? G : A, 'right');
            if (ok(speed) && speedSet > 0 && !ap('MACH HOLD'))
                chevron(146, cy + (speedSet - speed) * 4.7, -1, iasMode ? G : C);
            if (ok(alt) && ok(altSet) && !heights.radar)
                chevron(637, cy + heights.shift(alt - altSet) * scale, 1, altMode ? G : C);
            // The scales follow this seat's NAV DISPLAY selector. The FMA below stays on the coupled source.
            function deviation(x, y, vertical, n) {
                g.save();
                g.translate(x, y);
                if (vertical)
                    g.rotate(Math.PI / 2);
                for (const i of [-2, -1, 1, 2])
                    circle(i * 50, 0, 5, W);
                if (ok(n)) {
                    frame(-5, -10, 10, 20, W);
                    let u = trim(n / (vertical ? 119 : 127), -1.1, 1.1) * 100;
                    line(M, 4, [u - 12, 0, u, -12, u + 12, 0, u, 12, u - 12, 0]);
                }
                else {
                    frame(-11, -10, 22, 20, A);
                    line(A, 3, [-11, 10, 11, -10]);
                }
                g.restore();
            }
            if (state.noTaxi || state.off) {
                for (let i = -2; i <= 2; i++)
                    circle(cx + 50 * i, 575, 6, W);
            }
            else if (source.supported)
                deviation(400, 575, false, source.cdi);
            const gpState = get('L:RR17_D1_5_GP_STATE', 'number');
            if (source.loc)
                deviation(617, cy, true, source.gsi);
            else if (gps === 1 &&
                source.gps &&
                source.selected &&
                (gpState === 0 || gpState === 1 || gpState === 2) &&
                get('L:RR17_D1_5_GP_VALID', 'number') === 1) {
                const dev = get('L:RR17_D1_5_GP_DEV', 'number'), scale = get('L:RR17_D1_5_GP_SCALE', 'number');
                // GP is positive above the aircraft. The rotated display axis increases down.
                if (ok(dev) && ok(scale) && scale > 0 && Math.abs(dev) <= scale)
                    deviation(610, cy, true, -119 * (dev / scale));
            }
            // Bottom magnetic heading strip, 5 degree ticks, shortest-turn parking.
            if (ok(hdg) && !state.disagree && !on('PARTIAL PANEL HEADING')) {
                for (let i = Math.ceil((hdg - 25) / 5) * 5; i <= hdg + 25; i += 5) {
                    const x = 400 + (i - hdg) * 6.3;
                    line(W, 2.7, [x, i % 10 ? 697 : 686, x, 711]);
                    if (i % 10 === 0)
                        t(fmt(((i + 360) % 360) / 10, 2), x, 734, 25, W);
                }
                line(G, 3, [390, 651, 410, 651, 400, 682], B);
                t('M', 592, 711, 23, W);
                if (ok(hdgSet))
                    frame(389 + trim(delta(hdgSet - hdg), -25, 25) * 6.3, 622, 22, 21, hdgMode ? G : C);
                const crs = source.course;
                if (crs !== null && ok(crs) && Math.abs(delta(crs - hdg)) <= 25) {
                    const x = 400 + delta(crs - hdg) * 6.3;
                    line(navCol, 3, [x - 10, 671, x + 10, 671]);
                    line(navCol, 3, [x, 661, x, 681]);
                }
            }
            function alertText(text, y, size, color) {
                g.save();
                g.fillStyle = color;
                g.textAlign = 'center';
                g.textBaseline = 'middle';
                g.font = 'italic ' + size + 'px Consolas, "Lucida Console", monospace';
                g.fillText(text, cx, y);
                g.restore();
            }
            if (state.noTaxi)
                alertText('NO TAXI', 210, 60, '#ff4039');
            else if (heights.callout)
                t(heights.callout, cx, 222, 36, A);
            if (state.disagree)
                alertText('HEADING', 624, 49, '#ffe52d');
            t('VV', 619, 562, 25, G, 'left');
            t(ok(vs) ? Math.round(vs / 20) * 20 : '---', 786, 562, 26, ok(vs) ? G : A, 'right');
            const raClr = heights.refRadio && heights.below ? A : G;
            if (heights.radar) {
                t('BA', 619, 111, 23, G, 'left');
                t(altitudeValue(heights.ba), 786, 111, 24, ok(heights.ba) ? G : R, 'right');
                t('RA', 705, 285, 18, raClr);
            }
            else {
                t('RA', 619, 599, 25, raClr, 'left');
                if (ok(ra))
                    t(altitudeValue(ra), 786, 599, 26, raClr, 'right');
                else {
                    frame(680, 588, 104, 22, R);
                    for (let x = 680; x <= 762; x += 21)
                        line(R, 2, [x, 588, x + 21, 610]);
                }
            }
            if (heights.target) {
                t(heights.label, 619, 635, 22, C, 'left');
                t(heights.target + ' ' + heights.suffix, 786, 635, 22, C, 'right');
            }
            if (ok(mach) && mach >= 0.4 && ok(speed))
                t('M' + mach.toFixed(3).replace(/^0/, ''), 15, 599, 25, G, 'left');
            t(state.noTaxi && source.gps ? 'MSN' : source.name, 150, 566, 22, source.supported ? navCol : A, 'left');
            if (!source.supported)
                t('NOT BUILT', 150, 599, 20, A, 'left');
            else {
                if (source.ident)
                    t(source.ident.slice(0, 8), 150, 596, 20, navCol, 'left');
                const dist = source.distance;
                if (dist !== null)
                    t('D' + (dist < 100 ? dist.toFixed(1) : Math.round(dist)), 150, 624, 22, navCol, 'left');
            }
            const baro = get('KOHLSMAN SETTING HG:' + (copilot ? '2' : '1'), 'inches of mercury');
            if (ok(baro) && baro > 0)
                t(baro.toFixed(2), 785, 672, 23, G, 'right');
            const force = get('G FORCE', 'G Force');
            if (ok(force) && (force >= 1.4 || force <= 0.8) && get('SIM ON GROUND', 'Bool') === 0)
                t(force.toFixed(1) + ' G', 785, 713, 26, G, 'right');
            // Display only reported simulator modes. Avoid inferring a captured mode from a selected target.
            function fma(s, x, y, detail = '') {
                if (!s)
                    return;
                frame(x, y, 157, detail ? 56 : 32, W);
                if (detail) {
                    line(W, 2, [x, y + 31, x + 157, y + 31]);
                    t(detail, x + 78, y + 45, 21, W);
                }
                t(s, x + 78, y + 16, 24, G);
            }
            const vState = get('L:RR17_D1_5_VSTATE', 'number');
            const vSet = get('AUTOPILOT VERTICAL HOLD VAR', 'feet per minute');
            const mSet = get('AUTOPILOT MACH HOLD VAR', 'mach');
            if (ap('TAKEOFF POWER ACTIVE'))
                t('TOGA', 236, 28, 24, C);
            if (iasMode)
                fma('IAS' + (speedSet > 0 ? ' ' + Math.round(speedSet) : ''), 17, 13);
            else if (ap('MACH HOLD'))
                fma('MACH' + (ok(mSet) ? ' ' + mSet.toFixed(2) : ''), 17, 13);
            let pitch = '';
            if (ap('TAKEOFF POWER ACTIVE'))
                pitch = 'TAKE OFF';
            else if (ap('GLIDESLOPE ACTIVE'))
                pitch = 'G/S';
            else if (altMode)
                pitch = 'ALT' + (ok(altSet) ? ' ' + Math.round(altSet) : '');
            else if (ap('FLIGHT LEVEL CHANGE'))
                pitch = 'FLC';
            else if (ap('VERTICAL HOLD'))
                pitch = (vState === 2 ? 'VNAV' : 'VS') + (ok(vSet) ? ' ' + Math.round(vSet) : '');
            else if (ap('PITCH HOLD'))
                pitch = 'PITCH';
            fma(pitch, 626, 13, !altMode && ok(altSet) ? 'ALT ' + fmt(Math.round(altSet / 100), 3) : '');
            const following = gps === 1 &&
                nav &&
                get('L:RR17_D1_5_GUIDE', 'number') === 1 &&
                get('L:RR17_D1_5_TRACK', 'number') === 1;
            const lateral = approach.captured
                ? 'LOC'
                : hdgMode
                    ? 'HDG' + (ok(hdgSet) ? ' ' + fmt(Math.round(hdgSet) % 360, 3) : '')
                    : nav && !(gps === 0 && loc)
                        ? following
                            ? 'LNAV'
                            : navId || 'NAV'
                        : ap('WING LEVELER')
                            ? 'LVL'
                            : '';
            fma(lateral, 17, 676, approach.armed ? 'LOC ARM' : '');
            if (approach.armed && !lateral)
                t('LOC ARM', 96, 695, 22, W);
            if (approach.category)
                t(approach.category, 98, 85, 24, approach.issue ? A : C);
            const info = approach.notice || approach.issue;
            if (info)
                t(info, 98, 111, 20, approach.code === 1 ? W : approach.code === 7 ? G : A);
            const request = get('L:RR17_D1_5_LNAV', 'number');
            const notice = ['', 'LNAV WAIT', 'AP OFF', 'ON GROUND', 'CHECK LEG', 'APPR ACTIVE', 'CHECK GPS'][request];
            if (notice)
                t(notice, 98, 653, 20, request === 1 ? C : A);
            if (ils && !ap('TAKEOFF POWER ACTIVE')) {
                if (!ap('GLIDESLOPE ACTIVE'))
                    t(ap('GLIDESLOPE ARM') ? 'GS ARM' : 'APPR', 236, 28, 22, W);
            }
            const refusal = get('L:RR17_D1_5_VNOTICE', 'number');
            const stamp = get('L:RR17_VNAV_TIME', 'number');
            const now = get('E:SIMULATION TIME', 'seconds');
            const message = refusal && vnavNotices[refusal];
            if (message && ok(stamp) && ok(now) && now >= stamp && now - stamp < 5) {
                t(message, 700, 86, 20, refusal === 14 ? W : A);
            }
            else if (vState === 1 && !ap('GLIDESLOPE ACTIVE') && gpState !== 2) {
                t('VNAV ARM', 700, 86, 20, W);
            }
            // The shared mode indication remains independent of each seat's NAV selector.
            if (gpState === 1 && gps === 1)
                t('GP ARM', cx, 29, 24, W);
            else if (gpState === 2 && gps === 1)
                t('GP', cx, 29, 24, G);
            else if (gpState === 3)
                t('CHECK GP', cx, 29, 24, A);
            else if (gpState === 4)
                t('HANDOFF', cx, 29, 24, A);
            if (master)
                t('AP', 513, 29, 24, G);
            if (fd)
                t('FD', 568, 29, 24, M);
        }
        finally {
            g.restore();
        }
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

    // The v1 SDK uses literal bits in BingComponent.modeFlags and referenceHandler.
    // v2.3.3 also reads FL_BINGMAP_3D for a flat, sea-referenced map. Supply only
    // the two v1 bits on legacy gauge hosts that have no native flag table.
    // MSFS 2024 Coherent exposes "Plane", "Sea", "Off" and "Horizontal".
    // Older hosts can use numeric enums, including zero.
    function available(value) {
        return Number.isFinite(value) || (typeof value === 'string' && value.length > 0);
    }
    function prepareNativeMap() {
        if (typeof LatLong !== 'function' ||
            typeof EWeatherRadar === 'undefined' ||
            typeof EBingMode === 'undefined' ||
            typeof EBingReference === 'undefined' ||
            !available(EBingMode.PLANE) ||
            !available(EBingReference.SEA) ||
            !available(EWeatherRadar.OFF))
            throw Error('Native map API unavailable');
        if (window.rr17Sim2020 === true && typeof BingMapsFlags === 'undefined') {
            Object.defineProperty(window, 'BingMapsFlags', {
                value: { FL_BINGMAP_3D: 4, FL_BINGMAP_REF_PLANE: 1 },
                configurable: true,
                writable: true,
            });
        }
        const flags = typeof BingMapsFlags === 'undefined' ? undefined : BingMapsFlags;
        if (!flags || !Number.isFinite(flags.FL_BINGMAP_3D))
            throw Error('Native map flags unavailable');
    }
    // MSFS may bind a persistent terrain or WX texture once. MapUpdated supplies its
    // handle, not a heartbeat. Ordinary bitmap sources still need fresh frames.
    function rrLiveTexture(bound, awake, uid, sourceUid, src, width, height, failed) {
        return (bound &&
            awake &&
            !failed &&
            uid === sourceUid &&
            Number.isFinite(uid) &&
            !!width &&
            width > 0 &&
            !!height &&
            height > 0 &&
            typeof src === 'string' &&
            /^JS_BINGMAP_RR17_NATIVE_[1-4]_[0-9]+_[0-9]+$/.test(src) &&
            src.endsWith('_' + uid));
    }
    // PLANE reference indexes the palette by clearance in feet (aircraft MSL minus
    // terrain MSL). Positive values put the terrain below the aircraft. The first
    // and last colors also cover all samples beyond these bounds.
    // Normal TAWS (TO 1C-17A-1, Fig 1-220A). The native shader floors the bin
    // index. Expand outward by a fraction of a foot so exact whole-foot boundaries
    // use the band nearest aircraft altitude on both sides, including 500 below.
    const minClearance = -2500.5;
    const maxClearance = 2500.5;
    const clearanceSteps = 50;
    function normalTerrainColor(ft) {
        if (ft < -2000)
            return '#ed2929';
        if (ft < -1000)
            return '#ff841c';
        if (ft <= 500)
            return '#fff03b';
        if (ft <= 1000)
            return '#41d655';
        if (ft <= 2000)
            return '#076043';
        return '#010509';
    }
    // Retain the SDK's four precipitation cutoffs including its transparent bin.
    // Custom colors use the same packed RGBA layout as BingComponent.
    function rrWxPalette(sdk, selected) {
        const factor = [1, 0.55, 1.8][selected] || 1;
        const colors = [0, 0xff24df39, 0xff12e7ff, 0xff1824fa];
        const defaults = sdk.DEFAULT_WEATHER_COLORS;
        return defaults.map(([color, cutoff], i) => [
            defaults.length === 4 ? colors[i] : color, cutoff * factor,
        ]);
    }
    // Native terrain and weather are behind both alternating Coherent canvases.
    function rrLayers(canvas, device) {
        let root, component, weather, wxColors, gain = -1, colors, reference, elevation, relative, loading = false, dead = false, retry = 0, last = 0, page = -1, oldRange = 0;
        const state = { status: 'WAIT', frameAt: 0, frames: 0 };
        let requested = 0, attempt = 0, imageReady = false, failedImage = false, started = 0;
        function dispose() {
            const old = component;
            component = null;
            if (old)
                try {
                    old.destroy();
                }
                catch (_) { }
            if (root)
                root.remove();
            root = null;
            page = -1;
            oldRange = 0;
            last = 0;
            state.frameAt = 0;
            state.uid = null;
            state.texture = false;
            state.visible = false;
            imageReady = false;
            failedImage = false;
            gain = -1;
        }
        async function create() {
            loading = true;
            started = Date.now();
            attempt++;
            state.attempt = attempt;
            state.status = 'LOADING';
            try {
                if (typeof EWeatherRadar === 'undefined' ||
                    typeof EBingMode === 'undefined' ||
                    typeof EBingReference === 'undefined' ||
                    (window.rr17Sim2020 !== true && typeof BingMapsFlags === 'undefined')) {
                    await rr17Include(window, '/JS/NetBingMap.js');
                }
                prepareNativeMap();
                if (!window.rr17sdk) {
                    if (!window.Avionics)
                        await rr17Include(window, '/JS/Avionics.js');
                    await rr17Include(window, '/Pages/VCockpit/Instruments/C17/RR_CENTER_01/C2SDK.js');
                }
                if (dead)
                    return;
                const sdk = window.rr17sdk, F = sdk.FSComponent, B = sdk.BingComponent;
                root = document.createElement('div');
                root.style.cssText =
                    'position:absolute;display:none;overflow:hidden;pointer-events:none;transform-origin:50% 50%';
                canvas.parentNode.insertBefore(root, canvas);
                const bands = [
                    '103f79',
                    '206048',
                    '327347',
                    '548547',
                    '86904c',
                    'af934e',
                    'ae7842',
                    '98623e',
                    '865039',
                    '774b3d',
                    '765c50',
                    '846e60',
                    '908074',
                    'a7998d',
                    'c1b7b0',
                    'd6d2ce',
                    'fbfbff',
                ];
                // 100 ft bands near sea level and smoother shading up to 20,000 ft MSL.
                const stops = [
                    0, 100, 300, 600, 1000, 1600, 2400, 3500, 5000, 6500, 8500, 10500, 12500, 15000, 17500, 20000,
                ];
                state.terrain = [B.hexaToRGBColor('#093a75')];
                for (let ft = 0; ft <= 20000; ft += 100) {
                    let i = 1;
                    while (stops[i] < ft)
                        i++;
                    const mix = (ft - stops[i - 1]) / (stops[i] - stops[i - 1]);
                    const rgb = [0, 2, 4].map((j) => Math.round((1 - mix) * parseInt(bands[i].slice(j, j + 2), 16) +
                        mix * parseInt(bands[i + 1].slice(j, j + 2), 16)));
                    state.terrain.push(B.rgbColor(rgb[0], rgb[1], rgb[2]));
                }
                // Display bands only. Terrain samples and aircraft reference come from MSFS.
                // Keep this separate from the geographic chart's sea-level palette.
                relative = [B.hexaToRGBColor('#031828')];
                const step = (maxClearance - minClearance) / clearanceSteps;
                for (let i = 0; i <= clearanceSteps; i++) {
                    const midpoint = minClearance + (i + 0.5) * step;
                    relative.push(B.hexaToRGBColor(normalTerrainColor(midpoint)));
                }
                reference = sdk.Subject.create(EBingReference.SEA);
                elevation = sdk.Vec2Subject.create(sdk.Vec2Math.create(0, 20000));
                // ArraySubject mutates its initial array on set(). Keep the MSL palette
                // intact for CHART and the transparent WX layer after leaving TAWS.
                colors = sdk.ArraySubject.create(state.terrain.slice());
                weather = sdk.Subject.create({ mode: EWeatherRadar.OFF, arcRadians: Math.PI / 2 });
                wxColors = sdk.ArraySubject.create(rrWxPalette(B, 0));
                const node = F.buildComponent(B, {
                    id: 'RR17_NATIVE_' + device + '_' + attempt,
                    mode: EBingMode.PLANE,
                    reference,
                    earthColors: colors,
                    earthColorsElevationRange: elevation,
                    wxrMode: weather,
                    wxrColors: wxColors,
                    resolution: sdk.Vec2Subject.create(sdk.Vec2Math.create(1024, 1024)),
                });
                component = node.instance;
                // Track the bound resource even if the first callback occurs before wake.
                const owner = component, onFrame = component.onMapUpdate;
                component.onMapUpdate = (uid, src) => {
                    if (owner !== component || dead)
                        return;
                    onFrame(uid, src);
                    if (component && component.uid === uid && src) {
                        state.uid = uid;
                        if (component.isAwake()) {
                            state.frames++;
                            state.frameAt = Date.now();
                        }
                    }
                };
                F.render(node, root);
                const image = root.querySelector('img');
                image.onload = () => {
                    if (owner === component) {
                        imageReady = true;
                        failedImage = false;
                    }
                };
                image.onerror = () => {
                    if (owner === component) {
                        imageReady = false;
                        failedImage = true;
                    }
                };
                component.sleep();
                state.status = 'BINDING';
            }
            catch (e) {
                state.error = String(e);
                state.status = 'ERROR';
                retry = Date.now() + 10000;
                dispose();
            }
            finally {
                loading = false;
            }
        }
        function hide() {
            if (root)
                root.style.display = 'none';
            if (component && component.isAwake())
                component.sleep();
            page = -1;
        }
        state.update = (mode, read, side, now) => {
            state.visible = false;
            try {
                const video = rrVideo(mode, read, side);
                const changed = page !== mode || state.video !== video;
                state.video = video;
                if (video === 'OFF') {
                    state.status = 'OFF';
                    hide();
                    return;
                }
                const lat = read('PLANE LATITUDE', 'degrees'), lon = read('PLANE LONGITUDE', 'degrees'), h = read('PLANE HEADING DEGREES TRUE', 'degrees');
                if (typeof RegisterViewListener !== 'function' ||
                    ![lat, lon, h].every(Number.isFinite) ||
                    Math.abs(lat) > 85) {
                    hide();
                    return;
                }
                if (!component) {
                    if (!loading && now >= retry)
                        create();
                    return;
                }
                // In legacy panels the SDK's gamestate attribute may not arrive after a late gauge load.
                if (!component.isBound() &&
                    !component.mapListener &&
                    now - started > 3000 &&
                    typeof component.registerListener === 'function') {
                    if (component.gameStateSub)
                        component.gameStateSub.destroy();
                    component.registerListener();
                }
                if (video === 'WX' && !available(EWeatherRadar.HORIZONTAL)) {
                    hide();
                    state.status = 'UNAVAILABLE';
                    return;
                }
                const taws = video === 'TERR' && mode !== 7;
                if (taws &&
                    (!available(EBingReference.PLANE) ||
                        !Number.isFinite(BingMapsFlags.FL_BINGMAP_REF_PLANE))) {
                    hide();
                    state.status = 'UNAVAILABLE';
                    return;
                }
                const range = [5, 10, 20, 40, 80, 160, 320][read('L:RR17_' + side + (mode === 10 ? '_RADAR_RANGE' : '_RANGE'), 'enum')] || 20;
                const radar = video === 'WX', ppi = mode === 10, chart = mode === 7, centered = mode === 11, scale = centered ? 292 : chart ? 360 : ppi ? (taws ? 515 : 590) : radar ? wxMap.radius : 476, half = centered ? scale : chart ? 405 : ppi ? 590 : radar ? scale : 630, y = centered || chart ? 380 : ppi ? (taws ? 610 : 676) : radar ? wxMap.y : 565;
                const selected = read('L:RR17_' + side + '_WX_GAIN', 'number') || 0;
                if (radar && gain !== selected) {
                    wxColors.set(rrWxPalette(window.rr17sdk.BingComponent, selected));
                    gain = selected;
                    requested = now;
                    state.frameAt = 0;
                }
                if (changed || oldRange !== range) {
                    requested = now;
                    state.frameAt = 0;
                }
                if (changed) {
                    component.wake();
                    state.frameAt = 0;
                    reference.set(taws ? EBingReference.PLANE : EBingReference.SEA);
                    colors.set(radar ? state.terrain.map(() => 0) : taws ? relative : state.terrain);
                    elevation.set(taws ? minClearance : 0, taws ? maxClearance : 20000);
                    weather.set({
                        mode: radar ? EWeatherRadar.HORIZONTAL : EWeatherRadar.OFF,
                        arcRadians: radar && !ppi ? wxMap.arc : Math.PI / 2,
                    });
                    state.wxMode = weather.get().mode;
                    Object.assign(root.style, {
                        left: 92 + (400 - half) * 1.045 + 'px',
                        top: 73 + (y - half) * 1.067 + 'px',
                        width: 2 * half * 1.045 + 'px',
                        height: 2 * half * 1.067 + 'px',
                        display: 'block',
                    });
                }
                if (changed || oldRange !== range || now - last >= 250 || now < last) {
                    component.setPositionRadius(new LatLong(lat, lon), (range * 1852 * half) / scale);
                    last = now;
                    oldRange = range;
                    state.center = [lat, lon];
                    state.positions = (state.positions || 0) + 1;
                }
                page = mode;
                root.style.transform =
                    !radar && (mode === 2 || centered || ppi)
                        ? 'scale(1.045,1.067) rotate(' + -h + 'deg) scale(' + 1 / 1.045 + ',' + 1 / 1.067 + ')'
                        : 'rotate(0deg)';
                const img = root.querySelector('img');
                state.age = now - (state.frameAt || requested);
                const src = img && img.getAttribute('src');
                const ready = img && src && !failedImage && (imageReady || img.naturalWidth > 0 || /^coui:\/\//i.test(src));
                state.texture = rrLiveTexture(component.isBound(), component.isAwake(), component.uid, state.uid, src, img && img.naturalWidth, img && img.naturalHeight, failedImage);
                state.visible =
                    state.texture ||
                        !!(component.isBound() && component.isAwake() && state.frameAt && state.age < 6500 && ready);
                state.status = state.visible
                    ? 'IMAGE'
                    : state.age >= 6500
                        ? 'STALE'
                        : !component.isBound()
                            ? 'BINDING'
                            : failedImage
                                ? 'IMAGE ERROR'
                                : 'WAIT';
                if (state.visible) {
                    state.error = '';
                    state.lastOk = now;
                }
                if (!state.visible && now - (state.lastOk || started) > 12000 && now - requested > 12000) {
                    state.error = component.isBound() ? 'No usable simulator image' : 'No native map binding';
                    state.status = 'RETRY';
                    state.lastOk = 0;
                    dispose();
                    retry = now + Math.min(30000, 1000 * attempt);
                }
            }
            catch (e) {
                state.error = String(e);
                state.status = 'ERROR';
                dispose();
                retry = now + 10000;
            }
        };
        state.destroy = () => {
            dead = true;
            dispose();
        };
        return state;
    }
    function rrPpi(g, mode, read, side, layer) {
        const r = [5, 10, 20, 40, 80, 160, 320][read('L:RR17_' + side + (mode === 10 ? '_RADAR_RANGE' : '_RANGE'), 'enum')] || 20;
        const white = '#e4f1ff', blue = '#56dfff', amber = '#ffd056', hdg = read('PLANE HEADING DEGREES MAGNETIC', 'degrees');
        function text(s, x, y, c, n) {
            g.font = 'bold ' + (n || 24) + 'px Consolas,monospace';
            g.fillStyle = c || white;
            g.textAlign = 'center';
            g.fillText(s, x, y);
        }
        function line(x, y, a, b) {
            g.beginPath();
            g.moveTo(x, y);
            g.lineTo(a, b);
            g.stroke();
        }
        if (mode === 9) {
            text('SKE', 86, 45, blue);
            text('STATION KEEPING', 400, 330, white, 29);
            text('NOT BUILT', 400, 389, amber, 30);
            return;
        }
        if (mode === 10 && layer.video === 'TERR') {
            // A heading-up terrain display, independent of the 90 degree weather sweep.
            const x = 400, y = 610, radius = 515, deg = Math.PI / 180;
            const valid = Number.isFinite(hdg);
            const norm = (v) => (v + 360) % 360;
            g.save();
            g.textBaseline = 'middle';
            g.beginPath();
            g.rect(14, 90, 772, 520);
            g.clip();
            g.beginPath();
            g.arc(x, y, radius, -Math.PI, 0);
            g.closePath();
            g.clip();
            if (layer.visible)
                g.clearRect(0, 90, 800, 520);
            const stroke = (color) => {
                g.strokeStyle = '#010406';
                g.lineWidth = 5;
                g.stroke();
                g.strokeStyle = color;
                g.lineWidth = 2;
                g.stroke();
            };
            for (let j = 1; j <= 4; j++) {
                const rr = (j * radius) / 4;
                g.setLineDash(j === 4 ? [] : [16, 12]);
                g.beginPath();
                g.arc(x, y, rr - 2, -Math.PI, 0);
                stroke(white);
                if (j < 4) {
                    g.fillStyle = '#010408';
                    g.fillRect(x - rr + 2, y - 35, 65, 30);
                    text(String((j * r) / 4), x - rr + 34, y - 19, white, 21);
                }
            }
            g.setLineDash([]);
            g.beginPath();
            g.moveTo(x, y);
            g.lineTo(x, y - radius);
            stroke('#43ee60');
            if (valid)
                for (let d = 0; d < 360; d += 5) {
                    const delta = norm(d - hdg + 180) - 180;
                    if (Math.abs(delta) > 48)
                        continue;
                    const u = Math.sin(delta * deg), v = -Math.cos(delta * deg);
                    const tick = d % 10 ? 10 : 21;
                    g.beginPath();
                    g.moveTo(x + radius * u, y + radius * v);
                    g.lineTo(x + (radius - tick) * u, y + (radius - tick) * v);
                    stroke(white);
                    if (d % 30 === 0) {
                        const tx = x + (radius - 46) * u, ty = y + (radius - 46) * v;
                        g.fillStyle = '#010408';
                        g.fillRect(tx - 22, ty - 15, 44, 30);
                        text(('0' + (d / 10 || 36)).slice(-2), tx, ty, white, 25);
                    }
                }
            if (!layer.visible) {
                const st = layer.status;
                text('TERR ' + (['LOADING', 'BINDING', 'WAIT'].includes(st) ? 'WAIT' : st || 'WAIT'), x, 402, amber);
            }
            g.restore();
            g.save();
            g.textBaseline = 'middle';
            g.beginPath();
            g.moveTo(x, y - 24);
            g.lineTo(x, y + 24);
            g.moveTo(x - 24, y);
            g.lineTo(x + 24, y);
            g.moveTo(x - 10, y + 16);
            g.lineTo(x + 10, y + 16);
            stroke(white);
            g.strokeStyle = white;
            g.lineWidth = 2;
            g.strokeRect(347, 18, 106, 48);
            text(valid ? ('00' + (Math.round(hdg) % 360 || 360)).slice(-3) : '---', x, 44, '#66ff83', 36);
            text('M', 476, 44, white, 22);
            text('TAWS', 552, 44, blue, 25);
            text(r + ' NM', 99, 44, white, 25);
            const gs = read('GROUND VELOCITY', 'knots');
            if (Number.isFinite(gs))
                text('GS ' + Math.round(gs), 92, 703, '#60f082');
            text('TERR REL', 689, 703, blue);
            g.restore();
            return;
        }
        const radar = mode === 10, traffic = mode === 8, Y = radar ? 676 : 375, R = radar ? 590 : 296;
        g.save();
        g.translate(400, Y);
        g.strokeStyle = radar ? white : '#97aec4';
        g.lineWidth = 2;
        if (radar) {
            if (layer.visible) {
                g.save();
                g.beginPath();
                g.moveTo(0, 0);
                g.arc(0, 0, R, (-3 * Math.PI) / 4, -Math.PI / 4);
                g.clip();
                g.clearRect(-400, -R, 800, R);
                g.restore();
            }
            line(0, 0, -400, -400);
            line(0, 0, 400, -400);
        }
        for (let i = 1; i <= 4; i++) {
            g.setLineDash(i === 4 ? [] : radar ? [9, 6] : [16, 11]);
            g.beginPath();
            g.arc(0, 0, (R * i) / 4, radar ? (-3 * Math.PI) / 4 : 0, radar ? -Math.PI / 4 : 2 * Math.PI);
            if (radar) {
                g.strokeStyle = '#010308';
                g.lineWidth = 5;
                g.stroke();
                g.strokeStyle = white;
                g.lineWidth = 2;
            }
            g.stroke();
            if (radar) {
                const radius = (R * i) / 4;
                const label = String((r * i) / 4);
                const x = -radius * .5, y = -radius * Math.sqrt(.75);
                g.fillStyle = '#010308';
                g.fillRect(x - label.length * 6 - 3, y - 12, label.length * 12 + 6, 24);
                g.textBaseline = 'middle';
                text(label, x, y, white, 19);
            }
            else
                text(String((r * i) / 4), -40, (-R * i) / 4 + 21, white, 18);
        }
        g.setLineDash([]);
        line(0, 20, 0, -26);
        line(-20, 0, 20, 0);
        line(-8, 12, 8, 12);
        if (!radar)
            for (let i = 0; i < 36; i++) {
                line(0, -R, 0, -R + (i % 3 ? 8 : 17));
                g.rotate(Math.PI / 18);
            }
        if (radar && !layer.visible)
            text('WX ' +
                (layer.status === 'STALE'
                    ? 'STALE'
                    : layer.status === 'WAIT' || layer.status === 'BINDING' || layer.status === 'LOADING'
                        ? 'WAIT'
                        : 'UNAVAILABLE'), 0, -180, amber);
        g.restore();
        text(traffic ? 'TFC' : 'WXR', 88, 45, blue);
        if (radar)
            text('WX ON', 216, 45, layer.visible ? '#7df3af' : amber, 23);
        text(Number.isFinite(hdg) ? ('00' + (Math.round(hdg) % 360 || 360)).slice(-3) + ' M' : '---', 400, 45);
        text(r + ' NM', 695, 45);
        const gs = read('GROUND VELOCITY', 'knots');
        if (Number.isFinite(gs))
            text('GS ' + Math.round(gs), 100, 730);
        if (radar)
            text('90 DEG ' + (['NORM', 'HIGH', 'LOW'][read('L:RR17_' + side + '_WX_GAIN', 'number')] || 'NORM'), 620, 730, blue, 21);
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

    // Compact data outside the compass rose. Use only a matching distance, fix
    // and cross track source. Time estimates are to the active waypoint, in UTC.
    function rrCenterData(g, read, route, next, speed, range, show) {
        const green = '#5af675', white = '#effaff', cyan = '#4ce4ed', amber = '#ffcc35';
        const val = (k) => read('L:RR17_D1_5_' + k, 'number');
        const fms = route.source === 5;
        const gps = !fms && read('GPS IS ACTIVE FLIGHT PLAN', 'Bool') === 1 && read('GPS IS ACTIVE WAY POINT', 'Bool') === 1;
        const id = fms
            ? next
            : gps
                ? String(read('GPS WP NEXT ID', 'string') || '')
                    .trim()
                    .slice(0, 7)
                : '';
        const distance = fms ? val('NEXTDIST') : read('GPS WP DISTANCE', 'nautical miles');
        const xtk = fms ? val('XTK') : read('GPS WP CROSS TRK', 'nautical miles');
        const ok = !!id && distance >= 0 && Number.isFinite(distance);
        const utc = read('E:ZULU TIME', 'seconds');
        const pad = (v) => ('0' + Math.floor(v)).slice(-2);
        const hms = (sec) => pad((sec / 3600) % 24) + ':' + pad((sec / 60) % 60) + ':' + pad(sec % 60);
        const text = (s, x, y, c, align = 'left', size = 21) => {
            g.fillStyle = c;
            g.font = 'bold ' + size + 'px Consolas, monospace';
            g.textAlign = align;
            g.textBaseline = 'middle';
            g.fillText(s, x, y);
        };
        g.save();
        const info = (k, v, y) => {
            text(k, 24, y, green);
            text(v, 87, y, white);
        };
        if (ok) {
            text(id, 24, 20, green);
            text(distance.toFixed(1) + ' NM', 126, 20, white);
            if (Number.isFinite(speed) && speed >= 15) {
                const seconds = (distance * 3600) / speed;
                if (Number.isFinite(utc))
                    info('ETA', hms(utc + seconds) + 'Z', 45);
                if (seconds < 86400)
                    info('TTG', hms(seconds), 70);
            }
            if (Number.isFinite(xtk)) {
                text('XTK', 298, 19, green);
                text((xtk > 0 ? '+' : '') + xtk.toFixed(2) + ' NM', 353, 19, white);
            }
        }
        else if (route.status || (fms && val('SUSP') === 1)) {
            text(route.status || 'SUSP', 24, 20, amber);
        }
        else if (!route.points.length)
            text('NO FPL', 24, 20, green);
        if (Number.isFinite(speed))
            info('GS', String(Math.round(speed)), 95);
        if (Number.isFinite(utc))
            text(hms(utc) + 'Z', 774, 20, white, 'right');
        text('RNG', 25, 735, green);
        text(range + ' NM', 88, 735, white);
        const agl = read('RADIO HEIGHT', 'feet');
        if (Number.isFinite(agl) && agl >= 0 && agl <= 99999) {
            text('AGL', 773, 661, green, 'right');
            text(String(Math.round(agl)), 773, 685, white, 'right');
        }
        for (const n of [1, 2]) {
            const freq = read('NAV ACTIVE FREQUENCY:' + n, 'MHz');
            if (!(freq >= 108 && freq < 118))
                continue;
            const x = 615 + (n - 1) * 112;
            const has = read('NAV HAS NAV:' + n, 'Bool') === 1;
            const ident = has
                ? String(read('NAV IDENT:' + n, 'string') || '')
                    .trim()
                    .slice(0, 4)
                : '';
            text('V' + n + (ident ? ' ' + ident : ''), x, 711, green, 'center', 20);
            text(freq.toFixed(2), x, 737, white, 'center', 20);
        }
        const status = !show ? 'FPL OFF' : route.status || (route.state === 3 ? 'PREVIEW' : '');
        if (status)
            text(status, 378, 725, amber, 'center', 20);
        else if (route.points.length > 1)
            text(route.points[0].id + ' / ' + route.points[route.points.length - 1].id, 378, 725, cyan, 'center', 20);
        g.restore();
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

    // Both alternating canvases of one instrument have the same parent. Do not
    // share a turn estimate between displays, even when both use the same seat.
    const history = new WeakMap();
    function rrClearPrediction(owner) {
        history.delete(owner);
    }
    function rrPredictMotion(owner, read, pos, heading, wall) {
        const motion = rrGroundMotion(read('VELOCITY WORLD X', 'knots'), read('VELOCITY WORLD Z', 'knots'), heading);
        const time = read('E:SIMULATION TIME', 'seconds');
        if (!motion ||
            !Number.isFinite(motion.gs) ||
            motion.gs > 1000 ||
            ![pos.lat, pos.lon, heading].every(Number.isFinite) ||
            Math.abs(pos.lat) > 90 ||
            Math.abs(pos.lon) > 180 ||
            read('IS SLEW ACTIVE', 'Bool') === 1) {
            history.delete(owner);
            return null;
        }
        const current = Object.assign(Object.assign(Object.assign({}, pos), motion), { time, wall, turn: 0, filtered: false });
        if (motion.gs < 15 || !Number.isFinite(time)) {
            history.delete(owner);
            return current;
        }
        const old = history.get(owner);
        if (old) {
            const dt = time - old.time;
            const delta = ((current.track - old.track + 540) % 360) - 180;
            const jump = Math.hypot(...rrProject(old, pos, 0));
            if (dt >= 0 &&
                dt <= 2 &&
                wall >= old.wall &&
                wall - old.wall <= 2000 &&
                jump <= 0.15 + (Math.max(old.gs, current.gs) * dt) / 1800 &&
                Math.abs(current.gs - old.gs) <= 30 &&
                Math.abs(delta) <= Math.max(1, 10 * dt)) {
                // A forced repaint may have the same simulator timestamp. Never divide
                // by a tiny interval or assimilate that sample again.
                if (dt < 0.05)
                    return Object.assign(Object.assign({}, current), { turn: old.turn, filtered: old.filtered });
                const rate = delta / dt;
                if (Math.abs(rate) <= 10) {
                    const alpha = 1 - Math.exp(-dt / 1.2);
                    current.turn = old.filtered ? old.turn + alpha * (rate - old.turn) : rate;
                    current.filtered = true;
                }
            }
        }
        history.set(owner, current);
        return current;
    }
    // Integral of constant-speed motion at a signed track rate. rrProject uses
    // the same local east/north distance in NM, rotated by true heading. The
    // midpoint chord avoids subtracting nearly equal cosines on shallow turns.
    function rrPredictionPath(motion, heading, range, radius, x, y) {
        const path = [];
        if (motion.gs < 15 || !Number.isFinite(motion.time) || !(range > 0))
            return path;
        const speed = motion.gs / 3600;
        const horizon = Math.min(45, 90 / Math.max(Math.abs(motion.turn), 0.01), (range * 0.94) / speed);
        const steps = Math.ceil(horizon);
        const rad = Math.PI / 180;
        for (let i = 0; i <= steps; i++) {
            const t = (i * horizon) / steps;
            const half = motion.turn * rad * t * 0.5;
            const d = ((speed * t * radius) / range) * (half === 0 ? 1 : Math.sin(half) / half);
            const bearing = (motion.track - heading) * rad + half;
            path.push([x + d * Math.sin(bearing), y - d * Math.cos(bearing)]);
        }
        return path;
    }

    function rrMod(read, route) {
        const v = (k) => read('L:RR17_D1_5_MOD' + k, 'number'), n = v('N'), id = v('REV');
        if (route.source !== 5 || !Number.isInteger(n) || n < 2 || n > 512 || !id)
            return null;
        if (route.modId === id)
            return route.modified;
        const list = [];
        for (let i = 0; i < n; i++) {
            const lat = v(i + 'A'), lon = v(i + 'B');
            if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180)
                return null;
            list.push({ lat, lon, gap: !!v(i + 'G') });
        }
        if (n !== v('N') || id !== v('REV'))
            return null;
        route.modId = id;
        return (route.modified = rrSamples(list));
    }
    function rrActive(read, route) {
        if (route.state !== 2 ||
            read('GPS IS ACTIVE FLIGHT PLAN', 'Bool') !== 1 ||
            read('GPS IS ACTIVE WAY POINT', 'Bool') !== 1 ||
            read('GPS IS DIRECTTO FLIGHTPLAN', 'Bool') !== 0 ||
            read('GPS IS APPROACH ACTIVE', 'Bool') !== 0)
            return -1;
        const name = read('GPS WP NEXT ID', 'string'), lat = read('GPS WP NEXT LAT', 'degrees'), lon = read('GPS WP NEXT LON', 'degrees');
        if (!name || !Number.isFinite(lat) || !Number.isFinite(lon))
            return -1;
        const hits = [];
        route.points.forEach((p, i) => {
            if (i && p.id === name && Math.abs(p.lat - lat) < 0.001 && Math.abs(p.lon - lon) < 0.001)
                hits.push(i);
        });
        return hits.length === 1 &&
            read('GPS FLIGHT PLAN WP COUNT', 'number') === route.points.length &&
            read('GPS FLIGHT PLAN WP INDEX', 'number') === hits[0]
            ? hits[0]
            : -1;
    }
    // Sample great circles so legs that cross the date line stay on the correct side of the plane.
    function rrSamples(points) {
        const result = [], r = Math.PI / 180;
        function vec(p) {
            const a = p.lat * r, b = p.lon * r;
            return [Math.cos(a) * Math.cos(b), Math.cos(a) * Math.sin(b), Math.sin(a)];
        }
        for (let i = 1; i < points.length; i++) {
            if (points[i].gap) {
                result.push(null);
                continue;
            }
            const a = vec(points[i - 1]), b = vec(points[i]);
            const angle = Math.acos(Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2])));
            if (angle > Math.PI - 0.0001) {
                result.push(null);
                continue;
            }
            const n = Math.max(1, Math.ceil((angle * 3440.065) / 20));
            result.push(points[i - 1]);
            for (let j = 1; j < n; j++) {
                const f = Math.sin(angle * (1 - j / n)), g = Math.sin((angle * j) / n), v = a.map((x, k) => x * f + b[k] * g);
                result.push({ lat: Math.atan2(v[2], Math.hypot(v[0], v[1])) / r, lon: Math.atan2(v[1], v[0]) / r });
            }
            result.push(points[i]);
        }
        return result;
    }
    function rrNav(g, mode, read, side, route, near, nativeMap) {
        var _a;
        const fmsNext = rrNext(read);
        const white = '#f3f6ff', grey = '#929eab', green = '#51ff76', cyan = '#26e9ff', mag = '#ff51fa', warn = '#ffd654';
        const R = Math.PI / 180, centered = mode === 11, map = mode === 2 || centered, wx = map && rrVideo(mode, read, side) === 'WX', forwardWx = !centered && wx;
        const hdg = read('PLANE HEADING DEGREES MAGNETIC', 'degrees'), trueH = read('PLANE HEADING DEGREES TRUE', 'degrees');
        const pos = { lat: read('PLANE LATITUDE', 'degrees'), lon: read('PLANE LONGITUDE', 'degrees') };
        const owner = g.canvas && typeof g.canvas === 'object' ? g.canvas.parentNode || g.canvas : g;
        if (!map || !Number.isFinite(hdg))
            rrClearPrediction(owner);
        const motion = map && Number.isFinite(hdg) ? rrPredictMotion(owner, read, pos, trueH, Date.now()) : null;
        const gs = map ? ((_a = motion === null || motion === void 0 ? void 0 : motion.gs) !== null && _a !== void 0 ? _a : NaN) : read('GPS GROUND SPEED', 'knots'), track = map ? (motion ? hdg + motion.track - trueH : NaN) : read('GPS GROUND MAGNETIC TRACK', 'degrees');
        const flag = (k) => read('L:RR17_' + side + '_' + k, 'Bool') === 1, range = [5, 10, 20, 40, 80, 160, 320][read('L:RR17_' + side + '_RANGE', 'enum')] || 20;
        const diff = (x) => ((x + 540) % 360) - 180, fmt = (v) => (Number.isFinite(v) ? ('00' + (Math.round((v + 360) % 360) % 360 || 360)).slice(-3) : '---');
        const x = 400, y = centered ? 380 : forwardWx ? wxMap.y : map ? 565 : 369, r = centered ? 292 : forwardWx ? wxMap.radius : map ? 476 : 235, span = centered ? 180 : forwardWx ? wxMap.degrees / 2 : map ? 45 : 180;
        function tx(s, a, b, c, size, align) {
            g.fillStyle = c || white;
            g.font = 'bold ' + (size || 25) + 'px Consolas, monospace';
            g.textAlign = align || 'center';
            g.textBaseline = 'middle';
            if (wx && (c === white || c === green || c === cyan)) {
                g.save();
                g.lineWidth = 4;
                g.strokeStyle = '#010308';
                g.strokeText(String(s), a, b);
                g.restore();
            }
            g.fillText(s, a, b);
        }
        function line(c, w, p) {
            g.strokeStyle = c;
            g.lineWidth = w;
            g.beginPath();
            g.moveTo(p[0], p[1]);
            for (let i = 2; i < p.length; i += 2)
                g.lineTo(p[i], p[i + 1]);
            g.stroke();
        }
        function arc(a, b, rad, c, w, start, end) {
            g.strokeStyle = c;
            g.lineWidth = w;
            g.beginPath();
            g.arc(a, b, rad, start || 0, end === undefined ? Math.PI * 2 : end);
            g.stroke();
        }
        function box(str, a, b, width) {
            g.strokeStyle = map ? white : grey;
            g.lineWidth = 3;
            g.strokeRect(a - width / 2, b - 21, width, 42);
            tx(str, a, b, green, 35);
        }
        function drawMod(project) {
            const path = rrMod(read, route);
            if (!path)
                return;
            g.save();
            g.setLineDash([18, 6, 3, 6]);
            g.beginPath();
            let prev = null;
            for (const p of path) {
                if (!p) {
                    prev = null;
                    continue;
                }
                const a = project(p);
                if (!prev || Math.hypot(a[0] - prev[0], a[1] - prev[1]) > 1200)
                    g.moveTo(a[0], a[1]);
                else
                    g.lineTo(a[0], a[1]);
                prev = a;
            }
            g.strokeStyle = mag;
            g.lineWidth = 3;
            g.stroke();
            g.restore();
            tx('MOD', 723, 114, mag, 21);
        }
        function rotate(deg, fn) {
            g.save();
            g.translate(x, y);
            g.rotate(deg * R);
            fn();
            g.restore();
        }
        // Reserve actual text extents before the lower-priority station and airway
        // layer. Never force an overlapping fallback when all positions are taken.
        const occupied = [];
        const reserve = (u, v, w, h) => {
            occupied.push([u - w, v - h, u + w, v + h]);
        };
        const free = (u, v, w, h) => occupied.every(([l, t, r, b]) => u + w < l || u - w > r || v + h < t || v - h > b);
        function place(id, u, v, size, station = false) {
            var _a, _b;
            g.font = 'bold ' + size + 'px Consolas, monospace';
            const w = (((_b = (_a = g.measureText) === null || _a === void 0 ? void 0 : _a.call(g, id)) === null || _b === void 0 ? void 0 : _b.width) || id.length * size * 0.64) / 2 + 4;
            const h = size / 2 + 3, gap = station ? 10 : 16;
            for (const offset of station ? [-10, 11] : [-15, 15, -45, 45, -75, 75]) {
                const b = v + offset;
                if (mode === 7 ? b < 66 || b > 687 : !centered && (b < 153 || b > 603))
                    continue;
                for (const sign of [1, -1]) {
                    const a = u + sign * (gap + w);
                    if (a - w < 18 || a + w > 782)
                        continue;
                    if (centered && Math.hypot(Math.abs(a - x) + w, Math.abs(b - y) + h) > r - 48)
                        continue;
                    if (!free(a, b, w, h))
                        continue;
                    reserve(a, b, w, h);
                    return [a, b];
                }
            }
            return null;
        }
        function waypoints(project, size) {
            const fixes = route.points
                .filter((p) => !p.hidden)
                .map((p) => {
                const [a, b] = project(p);
                return { p, a, b, label: null };
            })
                .filter(({ a, b }) => {
                if (!Number.isFinite(a) || !Number.isFinite(b))
                    return false;
                if (mode === 7)
                    return a >= 0 && a <= 800 && b >= 0 && b <= 760;
                if (Math.hypot(a - x, b - y) > r + 1e-6)
                    return false;
                return centered || (a >= 15 && a <= 785 && b <= 631);
            });
            for (const { a, b } of fixes)
                reserve(a, b, 14, 14);
            const next = route.source === 5 && route.state === 2 ? fmsNext : '';
            if (next)
                fixes.sort((a, b) => Number(b.p.id === next) - Number(a.p.id === next));
            const placed = new Map();
            for (const f of fixes) {
                if (placed.size >= 64)
                    break;
                const previous = placed.get(f.p.id);
                if (previous && Math.hypot(f.a - previous[0], f.b - previous[1]) < 24)
                    continue;
                f.label = place(f.p.id, f.a, f.b, size);
                if (f.label)
                    placed.set(f.p.id, [f.a, f.b]);
            }
            return fixes;
        }
        if (mode === 7) {
            // This is a north-up map. Match the native image's center and radius.
            const cx = 400, cy = 380, scale = 360 / range, ink = '#05090f', show = flag('FPL');
            const xy = (p) => {
                const a = rrProject(pos, p, 0);
                return [cx + a[0] * scale, cy + a[1] * scale];
            };
            g.save();
            g.beginPath();
            g.rect(0, 0, 800, 760);
            g.clip();
            g.lineJoin = 'round';
            g.lineCap = 'round';
            g.textBaseline = 'middle';
            g.setLineDash([]);
            function label(s, a, b, color, size, align = 'center') {
                g.font = 'bold ' + size + 'px Consolas, "Lucida Console", monospace';
                g.textAlign = align;
                g.strokeStyle = ink;
                g.lineWidth = 4;
                g.strokeText(s, a, b);
                g.fillStyle = color;
                g.fillText(s, a, b);
            }
            const valid = Number.isFinite(pos.lat) && Number.isFinite(pos.lon);
            if (valid && !nativeMap) {
                const step = range / 120, dx = step / Math.max(0.08, Math.cos(pos.lat * R));
                for (let j = -3; j <= 3; j++)
                    for (let k = -3; k <= 3; k++) {
                        const lat = Math.round(pos.lat / step) * step + j * step, lon = Math.round(pos.lon / dx) * dx + k * dx;
                        if (Math.abs(lat) > 90)
                            continue;
                        const [u, v] = xy({ lat, lon });
                        if (v < 85 || v > 655 || u < 50 || u > 750)
                            continue;
                        line(grey, 1.4, [u - 8, v, u + 8, v]);
                        line(grey, 1.4, [u, v - 8, u, v + 8]);
                        if (k === -1)
                            label((lat < 0 ? 'S' : 'N') + Math.abs(lat).toFixed(2), u, v - 20, grey, 21);
                        if (j === 1 && k !== -1)
                            label((lon < 0 ? 'W' : 'E') + Math.abs(lon).toFixed(2), u, v - 20, grey, 21);
                    }
            }
            if (valid && show) {
                // Break at discontinuities. Stroke the same path twice to preserve contrast on terrain.
                const trace = (points, dash) => {
                    g.setLineDash(dash);
                    g.beginPath();
                    let prev = null;
                    for (const p of points) {
                        if (!p) {
                            prev = null;
                            continue;
                        }
                        const a = xy(p);
                        if (!a.every(Number.isFinite)) {
                            prev = null;
                            continue;
                        }
                        if (!prev || Math.hypot(a[0] - prev[0], a[1] - prev[1]) > 35 * scale)
                            g.moveTo(a[0], a[1]);
                        else
                            g.lineTo(a[0], a[1]);
                        prev = a;
                    }
                    g.strokeStyle = ink;
                    g.lineWidth = 6;
                    g.stroke();
                    g.strokeStyle = mag;
                    g.lineWidth = 3.5;
                    g.stroke();
                    g.setLineDash([]);
                };
                if (!route.samples)
                    route.samples = rrSamples(route.points);
                trace(route.samples, route.state === 2 ? [] : [13, 5, 3, 5]);
                const modified = rrMod(read, route);
                if (modified)
                    trace(modified, [18, 6, 3, 6]);
                reserve(cx, cy, 28, 35);
                for (const { p, a, b, label: spot } of waypoints(xy, 24)) {
                    arc(a, b, 6, ink, 6);
                    arc(a, b, 6, mag, 3);
                    if (spot)
                        label(p.id, spot[0], spot[1], white, 24);
                }
                if (modified)
                    label('MOD', 775, 728, mag, 25, 'right');
            }
            if (valid) {
                g.save();
                g.translate(cx, cy);
                if (Number.isFinite(trueH)) {
                    g.rotate(trueH * R);
                    const ship = [0, -21, -13, 14, 0, 8, 13, 14, 0, -21];
                    line(ink, 7, ship);
                    line(white, 3.5, ship);
                }
                else {
                    arc(0, 0, 6, ink, 7);
                    arc(0, 0, 6, white, 3);
                    label('HDG', 0, -25, warn, 23);
                }
                g.restore();
            }
            else
                label('POS', cx, cy, warn, 30);
            label('ROUTE CHART', 25, 33, white, 27, 'left');
            label('N UP', cx, 33, cyan, 26);
            label(range + ' NM', 775, 33, white, 27, 'right');
            if (valid)
                label(!show
                    ? 'FPL OFF'
                    : route.status || (!route.points.length ? 'NO CDU PLAN' : route.state === 2 ? 'ACTIVE' : 'PREVIEW'), cx, 728, show && route.state === 2 ? mag : warn, 25);
            g.restore();
            return;
        }
        const source = map ? null : rrNavDisplay(read, side, fmsNext);
        const gps = source ? source.gps : read('GPS DRIVES NAV1', 'Bool') === 1, rx = read('AUTOPILOT NAV SELECTED', 'number') === 2 ? 2 : 1;
        const obs = source
            ? source.course
            : gps
                ? read('GPS WP DESIRED TRACK', 'degrees')
                : read('NAV OBS:' + rx, 'degrees');
        const good = source
            ? source.valid
            : gps
                ? read('GPS IS ACTIVE WAY POINT', 'Bool') === 1
                : read('NAV HAS NAV:' + rx, 'Bool') === 1;
        if (centered) {
            rrCenterData(g, read, route, fmsNext, gs, range, flag('FPL'));
            if (near === null || near === void 0 ? void 0 : near.status)
                tx(near.status, 774, 75, warn, 19, 'right');
            if (flag('DCLT'))
                tx('DCLT', 774, 48, cyan, 20, 'right');
            g.save();
            for (let j = 1; j <= 5; j++) {
                const radius = (r * j) / 5;
                g.setLineDash(j === 5 ? [] : [5, 5]);
                arc(x, y, radius, '#021008', j === 5 ? 6 : 4);
                arc(x, y, radius, wx ? white : j === 5 ? green : '#48c764', j === 5 ? 3 : 2);
                if (j !== 5) {
                    const a = x - radius * 0.68, b = y - radius * 0.733;
                    const label = String((range * j) / 5);
                    const w = label.length * 13 + 7;
                    g.fillStyle = '#010308';
                    g.fillRect(a - w / 2, b - 10, w, 20);
                    reserve(a, b, w / 2, 12);
                    tx(label, a, b, wx ? white : green, 19);
                }
            }
            g.restore();
        }
        else if (map) {
            tx('RNG ' + range, 48, 43, white, 25, 'left');
            if (flag('FPL'))
                tx('FPL', 48, 77, mag, 23, 'left');
            if (near && near.status)
                tx(near.status, 773, 26, warn, 18, 'right');
            if (flag('DCLT'))
                tx('DCLT', 125, 77, cyan, 23, 'left');
            // Range geometry does not depend on radar returns, position or heading.
            // Outline each stroke to keep the rings readable against bright imagery.
            g.save();
            // WX MAP shows the complete dashed mid-range circle, including aft of
            // ownship. Only native returns inside the forward sector are exposed.
            for (let j = forwardWx ? 2 : 1; j <= 4; j += forwardWx ? 2 : 1) {
                const radius = (r * j) / 4, outer = j === 4;
                const extent = outer ? span : j === 3 ? 53 : 90;
                const start = !outer && forwardWx ? 0 : (-90 - extent) * R;
                const end = !outer && forwardWx ? 2 * Math.PI : (extent - 90) * R;
                g.setLineDash(outer ? [] : forwardWx ? [9, 7] : [13, 10]);
                arc(x, y, radius, '#010308', outer ? 6 : 5, start, end);
                arc(x, y, radius, white, outer ? 3 : 2.5, start, end);
                if (!outer) {
                    g.fillStyle = '#010308';
                    const a = x - radius * Math.sin(extent * R), b = y - radius * Math.cos(extent * R);
                    reserve(a, b, 31, 14);
                    g.fillRect(a - 31, b - 14, 62, 28);
                    tx(String((range * j) / 4), a, b, white, 21);
                }
            }
            g.restore();
        }
        if (!Number.isFinite(hdg)) {
            tx('HDG', 400, 340, warn, 40);
            return;
        }
        if (centered) {
            g.lineWidth = 2.5;
            g.strokeStyle = white;
            g.strokeRect(359, 39, 82, 36);
            tx(fmt(hdg), 400, 58, white, 30);
            line(white, 3, [400, 75, 400, y - r]);
        }
        else {
            box(fmt(hdg), 400, 40, 98);
            tx('M', 471, 42, white, 23);
            line(white, 3, [400, 62, 400, y - r + 13]);
        }
        if (source) {
            const dist = source.distance;
            box(dist !== null ? dist.toFixed(1) : '---', 111, 46, 133);
            tx('DIST', 111, 92, white, 23);
            box(good ? fmt(obs) : '---', 689, 46, 108);
            tx(gps ? 'DTK' : 'CRS', 689, 92, white, 23);
            arc(x, y, r, grey, 3, (-90 - span) * R, (span - 90) * R);
        }
        for (let i = 0; i < 360; i += 5) {
            const a = diff(i - hdg);
            if (Math.abs(a) > span)
                continue;
            if (centered) {
                const sn = Math.sin(a * R), cos = Math.cos(a * R), d = r - (i % 10 ? 9 : 17);
                if (wx)
                    line('#010308', 5, [x + sn * r, y - cos * r, x + sn * d, y - cos * d]);
                line(wx ? white : green, 2.5, [x + sn * r, y - cos * r, x + sn * d, y - cos * d]);
                if (i % 30 === 0) {
                    const lbl = i % 90 === 0 ? 'NESW'[i / 90] : String(i / 10);
                    tx(lbl, x + sn * (r - 33), y - cos * (r - 33), wx ? white : green, 24);
                }
                continue;
            }
            if (map && i % 30 === 0) {
                const u = x + Math.sin(a * R) * (r - 48);
                const v = y - Math.cos(a * R) * (r - 48);
                const label = i % 90 === 0 ? 'NESW'[i / 90] : String(i / 10);
                reserve(u, v, 23, 23);
                tx(label, u, v, white, 28);
            }
            rotate(a, () => {
                if (forwardWx)
                    line('#010308', 5, [0, -r, 0, -r + (i % 10 ? 11 : 22)]);
                line(white, 2.7, [0, -r, 0, -r + (i % 10 ? 11 : 22)]);
                if (!map && i % 30 === 0)
                    tx(('0' + (i / 10 || 36)).slice(-2), 0, -r + 42, white, 26);
            });
        }
        const bug = read('AUTOPILOT HEADING LOCK DIR', 'degrees');
        if (Number.isFinite(bug))
            rotate(Math.max(-span, Math.min(span, diff(bug - hdg))), () => line(read('AUTOPILOT HEADING LOCK', 'Bool') === 1 ? green : cyan, 4, [
                -17,
                -r - 14,
                -17,
                -r,
                -6,
                -r,
                0,
                -r - 7,
                6,
                -r,
                17,
                -r,
                17,
                -r - 14,
                -17,
                -r - 14,
            ]));
        if (gs > 2 && Number.isFinite(track) && Math.abs(diff(track - hdg)) <= span)
            rotate(track - hdg, () => {
                line(green, 3, [-8, -r, 0, -r - 12, 8, -r, 0, -r + 12, -8, -r]);
            });
        if (map) {
            if (!Number.isFinite(pos.lat) ||
                !Number.isFinite(pos.lon) ||
                !Number.isFinite(trueH) ||
                Math.abs(pos.lat) > 90 ||
                Math.abs(pos.lon) > 180) {
                tx('POS', 400, 365, warn, 32);
                return;
            }
            const loc = (p) => {
                const v = rrProject(pos, p, trueH);
                return [x + (v[0] * r) / range, y + (v[1] * r) / range];
            };
            g.save();
            g.beginPath();
            if (centered)
                g.arc(x, y, r - 2, 0, Math.PI * 2);
            else
                g.rect(15, 90, 770, 541);
            g.clip();
            reserve(x, y, 32, 34);
            const shown = flag('FPL');
            const fixes = shown ? waypoints(loc, 22) : [];
            if (near && range <= 40 && flag('DATA') && !flag('DCLT')) {
                const names = new Set();
                for (const edge of near.airways || []) {
                    const a = loc(edge.a), b = loc(edge.b);
                    if (!a.concat(b).every(Number.isFinite))
                        continue;
                    line('#496b88', 1.6, a.concat(b));
                    const u = (a[0] + b[0]) / 2, v = (a[1] + b[1]) / 2;
                    if (names.size >= 10 ||
                        names.has(edge.name) ||
                        u < 60 ||
                        u > 735 ||
                        v < 126 ||
                        v > 580 ||
                        Math.hypot(a[0] - b[0], a[1] - b[1]) < 55 ||
                        !free(u, v, 35, 11))
                        continue;
                    reserve(u, v, 35, 11);
                    names.add(edge.name);
                    tx(edge.name, u, v, '#98bed2', 16);
                }
            }
            if (near && !flag('DCLT'))
                for (const p of near) {
                    if ((p.kind === 'Intersection' && (range > 40 || !flag('DATA'))) ||
                        (p.kind === 'Vor' && !flag('NVAD')))
                        continue;
                    const v = loc(p);
                    if (centered
                        ? Math.hypot(v[0] - x, v[1] - y) > r - 20
                        : v[0] < 20 || v[0] > 780 || v[1] < 115 || v[1] > 605)
                        continue;
                    if (!free(v[0], v[1], 8, 8))
                        continue;
                    const c = p.kind === 'Airport' ? cyan : p.kind === 'Intersection' ? '#bcc7d9' : green;
                    if (p.kind === 'Intersection' || p.kind === 'Vor') {
                        const n = p.kind === 'Vor' ? 6 : 3;
                        g.beginPath();
                        for (let b = 0; b < n; b++) {
                            const a = (b * 2 * Math.PI) / n - Math.PI / 2, x = v[0] + 7 * Math.cos(a), y = v[1] + 7 * Math.sin(a);
                            if (b)
                                g.lineTo(x, y);
                            else
                                g.moveTo(x, y);
                        }
                        g.closePath();
                        g.strokeStyle = c;
                        g.lineWidth = 2;
                        g.stroke();
                    }
                    else {
                        arc(v[0], v[1], 7, c, 2);
                        if (p.kind === 'Ndb')
                            arc(v[0], v[1], 3, c, 1);
                    }
                    if (centered && p.kind === 'Airport')
                        line(c, 2, [v[0] - 5, v[1] + 5, v[0] + 5, v[1] - 5]);
                    reserve(v[0], v[1], 8, 8);
                    const placeName = place(p.id, v[0], v[1], 18, true);
                    if (placeName)
                        tx(p.id, placeName[0], placeName[1], c, 18);
                }
            const active = route.source === 5 && route.state === 2 ? 0 : rrActive(read, route);
            if (shown && route.points.length) {
                if (!route.samples)
                    route.samples = rrSamples(route.points);
                g.strokeStyle = mag;
                g.lineWidth = 4;
                g.beginPath();
                let last = null;
                for (const p of route.samples) {
                    if (!p) {
                        last = null;
                        continue;
                    }
                    const v = loc(p);
                    if (!last || Math.hypot(v[0] - last[0], v[1] - last[1]) > (r * 35) / range)
                        g.moveTo(v[0], v[1]);
                    else
                        g.lineTo(v[0], v[1]);
                    last = v;
                }
                if (active < 0)
                    g.setLineDash(route.state === 3 ? [14, 10] : [25, 8, 4, 8]);
                if (wx) {
                    g.strokeStyle = '#010308';
                    g.lineWidth = 8;
                    g.stroke();
                    g.strokeStyle = mag;
                    g.lineWidth = 4;
                }
                g.stroke();
                g.setLineDash([]);
                drawMod(loc);
                for (const { p, a, b } of fixes) {
                    g.save();
                    g.translate(a, b);
                    g.fillStyle = '#000';
                    g.beginPath();
                    g.arc(0, 0, 9, 0, 2 * Math.PI);
                    g.fill();
                    if (p.type === 1)
                        arc(0, 0, 11, mag, 3);
                    else if (p.type === 3)
                        line(mag, 3, [-12, 0, -6, -10, 6, -10, 12, 0, 6, 10, -6, 10, -12, 0]);
                    else
                        line(mag, 3, [0, -13, 4, -4, 13, 0, 4, 4, 0, 13, -4, 4, -13, 0, -4, -4, 0, -13]);
                    g.restore();
                }
                // A dark halo keeps the white identifiers legible over weather and terrain.
                for (const { p, label } of fixes) {
                    if (!label)
                        continue;
                    g.textAlign = 'center';
                    g.textBaseline = 'middle';
                    g.font = 'bold 22px Consolas, monospace';
                    g.lineWidth = 4;
                    g.strokeStyle = '#010308';
                    g.strokeText(p.id, label[0], label[1]);
                    tx(p.id, label[0], label[1], white, 22);
                }
            }
            if (!centered && gs > 2 && Number.isFinite(track)) {
                const a = diff(track - hdg);
                if (Math.abs(a) <= span) {
                    const sn = Math.sin(a * R), cs = Math.cos(a * R);
                    const u = x + sn * (r - 12), v = y - cs * (r - 12);
                    line('#267338', 2, [x + sn * 26, y - cs * 26, u, v]);
                }
            }
            if (motion) {
                const path = rrPredictionPath(motion, trueH, range, r, x, y);
                const tip = path[path.length - 1];
                // Never enlarge the prediction just to clear the ownship at wide ranges.
                if (tip && Math.hypot(tip[0] - x, tip[1] - y) > (centered ? 20 : 30)) {
                    g.save();
                    g.beginPath();
                    g.moveTo(x, y);
                    g.arc(x, y, r, centered ? 0 : -Math.PI, centered ? 2 * Math.PI : 0);
                    g.clip();
                    g.setLineDash([]);
                    g.lineCap = 'round';
                    g.lineJoin = 'round';
                    g.beginPath();
                    g.moveTo(x, y);
                    for (let i = 1; i < path.length; i++)
                        g.lineTo(path[i][0], path[i][1]);
                    g.strokeStyle = '#010308';
                    g.lineWidth = 5;
                    g.stroke();
                    g.strokeStyle = cyan;
                    g.lineWidth = 2.5;
                    g.stroke();
                    arc(tip[0], tip[1], 4, '#010308', 5);
                    arc(tip[0], tip[1], 4, white, 2);
                    g.restore();
                }
            }
            g.restore();
            if (centered || forwardWx) {
                // A small white aircraft keeps the track visible at tighter zooms.
                const points = [
                    0, -16, 3, -13, 3, -5, 16, 1, 16, 4, 3, 2, 3, 10, 9, 13, 9, 15, 0, 13, -9, 15, -9, 13, -3, 10, -3, 2,
                    -16, 4, -16, 1, -3, -5, -3, -13, 0, -16,
                ];
                g.save();
                g.translate(x, y);
                line('#010308', 4, points);
                g.fillStyle = white;
                g.fill();
                g.restore();
                if (centered)
                    return;
            }
            if (shown) {
                const note = route.status ||
                    (active >= 0
                        ? ''
                        : route.state === 2
                            ? 'CHECK GPS'
                            : route.state === 3
                                ? route.points.some((p) => p.gap)
                                    ? 'PREVIEW / GAPS'
                                    : 'PREVIEW'
                                : 'PROVISIONAL');
                if (note)
                    tx(note, 400, 652, route.status || route.state === 2 ? warn : mag, 23);
                if (route.points.length)
                    tx(route.points[0].id + ' / ' + route.points[route.points.length - 1].id, 400, 698, mag, 21);
            }
            else
                tx('FLT PLN OFF', 400, 693, grey, 20);
        }
        else if (good && Number.isFinite(obs)) {
            rotate(obs - hdg, () => {
                const c = gps ? mag : green;
                line(c, 4, [0, -210, 0, -89]);
                line(c, 4, [-15, -177, 0, -205, 15, -177]);
                line(c, 4, [0, 89, 0, 210]);
                for (const j of [-2, -1, 1, 2])
                    arc(j * 43, 0, 5, white, 2);
                const raw = source && source.cdi;
                const fs = 127;
                if (raw !== null && Number.isFinite(raw) && fs > 0) {
                    const off = Math.max(-1, Math.min(1, raw / fs)) * 86;
                    line(c, 5, [off, -77, off, 77]);
                }
            });
        }
        if (!forwardWx) {
            line(white, 4, [x, y - 26, x, y + 25]);
            line(white, 4, [x - 24, y - 4, x + 24, y - 4]);
            line(white, 4, [x - 10, y + 19, x + 10, y + 19]);
        }
        const moving = gs > 2 && Number.isFinite(track);
        if (map && read('SIM ON GROUND', 'Bool') === 0 && Number.isFinite(trueH)) {
            const speed = read('AMBIENT WIND VELOCITY', 'knots');
            const from = read('AMBIENT WIND DIRECTION', 'degrees');
            if (Number.isFinite(speed) && speed >= 4 && Number.isFinite(from) && from >= 0 && from <= 360) {
                const relative = (from - trueH) * R;
                const component = (kts, horizontal) => {
                    if (Math.abs(kts) < 4 || Math.abs(kts) > 299)
                        return;
                    const u = horizontal ? 128 : 48, v = 632, sign = Math.sign(kts);
                    const dx = horizontal ? sign : 0, dy = horizontal ? 0 : sign;
                    const p = u + dx * 10, q = v + dy * 10;
                    line(green, 3, [u - dx * 10, v - dy * 10, p, q]);
                    line(green, 3, [p - dx * 7 + dy * 7, q - dy * 7 + dx * 7, p, q,
                        p - dx * 7 - dy * 7, q - dy * 7 - dx * 7]);
                    tx(String(Math.round(Math.abs(kts))), u + 17, v, green, 22, 'left');
                };
                component(speed * Math.cos(relative), false);
                component(-speed * Math.sin(relative), true);
            }
        }
        tx('GS ' + (Number.isFinite(gs) && gs >= 0 ? Math.round(gs) : '---'), 38, 702, green, 26, 'left');
        const drift = moving ? Math.round(diff(track - hdg)) : NaN;
        const driftText = !moving ? '---' : map && drift ? Math.abs(drift) + (drift < 0 ? 'L' : 'R') : String(drift);
        tx('DA ' + driftText, 38, 666, map ? green : white, 23, 'left');
        if (source) {
            tx(source.name, 757, 658, source.supported ? (gps ? mag : green) : warn, 23, 'right');
            if (!source.supported)
                tx('NOT BUILT', 757, 691, warn, 22, 'right');
            else {
                tx(source.ident || '---', 757, 691, green, 25, 'right');
                tx('C ' + fmt(source.course), 757, 724, white, 22, 'right');
            }
            return;
        }
        // Do not couple the MAP to the compass selector, or pair a fresh FMS
        // waypoint with a stale native GPS distance. rrNext validates the heartbeat.
        const radio = !gps && good;
        const mission = !radio && route.source === 5 && route.state === 2 ? fmsNext : '';
        const fmsGps = route.source === 5 && read('L:RR17_D1_5_GUIDE', 'number') === 1;
        const gpsId = gps && good && !fmsGps ? String(read('GPS WP NEXT ID', 'string') || '').trim() : '';
        const coupled = gps && (fmsGps || gpsId === mission);
        const sourceName = mission
            ? coupled
                ? 'GPS MSN'
                : 'MSN'
            : gps
                ? 'GPS'
                : radio
                    ? (read('NAV HAS LOCALIZER:' + rx, 'Bool') === 1 ? 'LOC ' : 'VOR ') + rx
                    : '---';
        const id = mission || gpsId || (radio ? read('NAV IDENT:' + rx, 'string') : '');
        const miles = mission
            ? read('L:RR17_D1_5_NEXTDIST', 'number')
            : gpsId
                ? read('GPS WP DISTANCE', 'nautical miles')
                : radio && read('NAV HAS DME:' + rx, 'Bool') === 1
                    ? read('NAV DME:' + rx, 'nautical miles')
                    : null;
        // Use the selected waypoint's distance and measured ground speed only.
        // A radio DME, stale GPS fix or stationary aircraft has no waypoint ETE.
        const timed = !!(mission || gpsId);
        const validDistance = Number.isFinite(miles) && miles >= 0;
        const seconds = timed && validDistance && Number.isFinite(gs) && gs >= 15 ? Math.round(miles * 3600 / gs) : NaN;
        const pad = (n) => ('0' + n).slice(-2);
        const short = seconds < 60;
        const ete = short ? '0M' + pad(seconds) : seconds < 360000
            ? Math.floor(seconds / 3600) + ':' + pad(Math.floor(seconds / 60) % 60)
            : '---';
        tx(sourceName, 760, 614, green, 23, 'right');
        tx(id || '---', 760, 644, green, 25, 'right');
        tx('T ' + (moving ? fmt(track) : '---'), 760, 674, green, 23, 'right');
        tx('D ' + (validDistance ? miles.toFixed(1) + ' NM' : '---'), 760, 704, green, 23, 'right');
        if (timed) {
            const color = seconds < 120 ? warn : green;
            tx('T ' + ete, 760, 734, color, 23, 'right');
            if (short) {
                g.strokeStyle = color;
                g.lineWidth = 2;
                g.strokeRect(702, 720, 62, 28);
            }
        }
    }
    function rrNearby() {
        let loader, bus, pending = false, next = 0, rows = [], status = '', request = '';
        const sessions = {};
        async function scan(kinds, lat, lon, rng) {
            if (!window.rr17sdk) {
                if (!window.Avionics)
                    try {
                        await rr17Include(window, '/JS/Avionics.js');
                    }
                    catch (_) { }
                await rr17Include(window, '/Pages/VCockpit/Instruments/C17/RR_CENTER_01/C2SDK.js');
            }
            const sdk = window.rr17sdk;
            if (!loader) {
                if (window.rr17Sim2020)
                    installLegacyFacilities(sdk);
                bus = rrBus(sdk);
                loader = new sdk.FacilityLoader(sdk.FacilityRepository.getRepository(bus));
            }
            await loader.awaitInitialization();
            const out = [], nodes = new Map(), edges = new Map();
            const code = (i) => [i.type, i.region, i.airport, i.ident].join('/');
            const near = (f) => Math.hypot((f.lat - lat) * 60, (((f.lon - lon + 540) % 360) - 180) * 60 * Math.cos((lat * Math.PI) / 180)) <= rng;
            for (const key of kinds) {
                const type = sdk.FacilitySearchType[key];
                if (!sessions[key])
                    sessions[key] = {
                        set: new Map(),
                        search: await loader.startNearestSearchSessionWithIcaoStructs(type),
                    };
                const q = sessions[key], change = await q.search.searchNearest(lat, lon, rng * 1852 * 1.14, key === 'Intersection' ? 24 : 10);
                for (const i of change.removed)
                    q.set.delete(code(i));
                for (const i of change.added)
                    q.set.set(code(i), i);
                await Promise.all(Array.from(q.set.values()).map(async (i) => {
                    try {
                        const f = await loader.getFacility(sdk.ICAO.getFacilityTypeFromValue(i), i);
                        if (!f || !Number.isFinite(f.lat) || !Number.isFinite(f.lon) || !near(f))
                            return;
                        out.push({ kind: key, id: i.ident, lat: f.lat, lon: f.lon, type });
                        if ((key === 'Intersection' || key === 'Vor') && kinds.includes('Intersection')) {
                            const q = key === 'Intersection' ? f : await loader.getFacility(sdk.FacilityType.Intersection, i);
                            if (q)
                                nodes.set(code(i), { i, f: q });
                        }
                    }
                    catch (_) {
                        status = 'PARTIAL NAV';
                    }
                }));
            }
            const missing = new Map();
            for (const [a, { f }] of nodes) {
                for (const route of f.routes || [])
                    for (const q of [route.prevIcaoStruct, route.nextIcaoStruct]) {
                        if (!q || !q.ident || !route.name || edges.size >= 36)
                            continue;
                        const b = code(q);
                        if (a === b)
                            continue;
                        if (!nodes.has(b) && !missing.has(b)) {
                            if (missing.size >= 16)
                                continue;
                            missing.set(b, q);
                        }
                        edges.set([a, b].sort().join('|') + '|' + route.name, { a, b, name: route.name });
                    }
            }
            await Promise.all(Array.from(missing, async ([k, i]) => {
                try {
                    const f = await loader.getFacility(sdk.FacilityType.Intersection, i);
                    if (f && Number.isFinite(f.lat) && Number.isFinite(f.lon))
                        nodes.set(k, { i, f });
                }
                catch (_) { }
            }));
            out.airways = [];
            for (const e of edges.values())
                if (nodes.has(e.b))
                    out.airways.push({ a: nodes.get(e.a).f, b: nodes.get(e.b).f, name: e.name });
            return out;
        }
        return (read, side, now) => {
            const m = read('L:MFDX' + (side === 'P' ? 2 : 3) + ' MAP mode', 'enum'), kinds = [];
            if (m === 0 || m === 2)
                kinds.push('Airport');
            if (read('L:RR17_' + side + '_NVAD', 'Bool') === 1)
                kinds.push('Vor', 'Ndb');
            const data = read('L:RR17_' + side + '_DATA', 'Bool') === 1;
            if (read('L:RR17_' + side + '_DCLT', 'Bool') === 1)
                return [];
            const lat = read('PLANE LATITUDE', 'degrees'), lon = read('PLANE LONGITUDE', 'degrees'), range = [5, 10, 20, 40, 80, 160, 320][read('L:RR17_' + side + '_RANGE', 'enum')] || 20;
            if (!Number.isFinite(lat) || !Number.isFinite(lon))
                return [];
            if (data && range <= 40) {
                kinds.push('Intersection');
                if (!kinds.includes('Vor'))
                    kinds.push('Vor');
            }
            if (!kinds.length)
                return [];
            const key = kinds.join() + range;
            if (!pending && (key !== request || now >= next)) {
                pending = true;
                next = now + 12000;
                status = '';
                if (key !== request)
                    rows = [];
                request = key;
                let timer;
                Promise.race([
                    scan(kinds, lat, lon, range),
                    new Promise((ok, bad) => {
                        timer = setTimeout(() => bad(Error()), 10000);
                    }),
                ])
                    .then((r) => {
                    rows = r;
                }, () => {
                    rows = [];
                    status = 'NAV DB N/A';
                })
                    .then(() => {
                    clearTimeout(timer);
                    pending = false;
                });
            }
            if (key !== request)
                return [];
            rows.status = status;
            return rows;
        };
    }
    // D2 display state. A zero slot means no selection, so an unset value is distinct from PFD.
    // Physical button sends an absolute selection on both paths, never a relative advance.

    // Delta C-17 MSFS only. Coordinates are in 800 x 760 active glass.
    // read is a read-only numeric SimVar adapter. Optional state.seconds is monotonic sim time.
    // Asterisk denotes a Delta model estimate. A dash denotes unavailable data.
    function rrSystems(g, mode, read, state) {
        'use strict';
        var W = '#f2f7ff', D = '#abb8c4', G = '#40ff56', C = '#33f6ff', Y = '#ffdc38', R = '#ff5050';
        var rad = Math.PI / 180, good = Number.isFinite;
        function get(name, unit) {
            try {
                var n = read(name, unit);
                return good(n) ? n : null;
            }
            catch (e) {
                return null;
            }
        }
        function bounded(n, a, b) {
            return good(n) && n >= a && n <= b ? n : null;
        }
        function clamp(n, a, b) {
            return Math.min(b, Math.max(a, n));
        }
        function num(n, p) {
            return good(n) ? n.toFixed(p || 0) : '---';
        }
        function txt(s, x, y, size, col, align) {
            g.font = 'bold ' + size + 'px Consolas, "Lucida Console", monospace';
            g.textAlign = align || 'center';
            g.textBaseline = 'middle';
            g.fillStyle = col || W;
            g.fillText(String(s), x, y);
        }
        function line(x, y, u, v, col, w) {
            g.beginPath();
            g.moveTo(x, y);
            g.lineTo(u, v);
            g.strokeStyle = col || W;
            g.lineWidth = w || 3;
            g.stroke();
        }
        function box(x, y, w, h, col, solid) {
            if (solid) {
                g.fillStyle = col;
                g.fillRect(x, y, w, h);
            }
            else {
                g.lineWidth = 2.6;
                g.strokeStyle = col;
                g.strokeRect(x, y, w, h);
            }
        }
        function arc(x, y, r, start, end, col, w) {
            g.beginPath();
            g.arc(x, y, r, start * rad, end * rad);
            g.strokeStyle = col;
            g.lineWidth = w || 3;
            g.stroke();
        }
        function pointer(x, y, angle) {
            g.save();
            g.translate(x, y);
            g.rotate(angle * rad);
            line(-9, -17, 0, 0, G, 4);
            line(0, 0, 9, -17, G, 4);
            g.restore();
        }
        function vert(x, y, lo, hi, value, label1, label2) {
            var h = 100, step = h / (hi - lo);
            line(x, y, x, y + h);
            for (var n = hi; n >= lo; n -= 5) {
                var pos = y + (hi - n) * step;
                line(x - 12, pos, x, pos);
                if (n === hi || n === lo || n === 0)
                    txt(n === lo && lo < 0 ? Math.abs(n) : n, x - 20, pos, 23, W, 'right');
            }
            if (label1)
                txt(label1, x + 28, y + 1, 24, W, 'left');
            if (label2)
                txt(label2, x + 28, y + h, 24, W, 'left');
            if (good(value))
                pointer(x + 3, y + (hi - clamp(value, lo, hi)) * step, 90);
            else
                txt('--', x + 18, y + 50, 18, D);
        }
        function deflect(x, y, w, n, sign, count, travel = 40) {
            if (!good(n)) {
                txt('?', x + w / 2, y + sign * 18, 20, D);
                return;
            }
            // Gate each pair of travel limits on measured deflection, independently
            // of the handle, trim, opposite wing and minimum visible stroke width.
            const neutral = Math.abs(n) <= 0.01;
            const dir = n < 0 ? -sign : sign;
            const extent = Math.min(100, Math.abs(n)) * travel / 100;
            for (let k = 0; k < count; k++) {
                box(x + (k * w) / count, y, w / count - 4, dir * Math.max(3, extent), G, true);
            }
            if (neutral)
                return;
            const limit = y + dir * travel;
            for (const u of [x - 3, x + w - 1]) {
                const inward = u < x ? 1 : -1;
                line(u, y, u, limit, W, 3);
                line(u, limit, u + inward * 7, limit, W, 3);
                // The outboard aileron scales also mark half travel.
                if (count === 1)
                    line(u, y + dir * travel / 2, u - inward * 6, y + dir * travel / 2, W, 3);
            }
        }
        function cfg() {
            const rud = get('RUDDER TRIM', 'degrees'), stab = get('ELEVATOR TRIM POSITION', 'degrees'), ail = get('AILERON TRIM', 'degrees');
            txt('RUD TRIM', 400, 28, 28);
            txt('NL', 291, 68, 24);
            txt('NR', 509, 68, 24);
            line(325, 68, 475, 68);
            for (let i = -10; i <= 10; i += 5) {
                const x = 400 + i * 7.5;
                line(x, 68, x, i % 10 === 0 ? 81 : 76);
                if (i % 10 === 0)
                    txt(Math.abs(i), x, 97, 23);
            }
            if (good(rud))
                pointer(400 + clamp(rud, -10, 10) * 7.5, 65, 0);
            else
                txt('--', 400, 53, 18, D);
            vert(553, 95, -5, 15, stab, 'NU', 'ND');
            txt('STAB', 640, 131, 25);
            txt('TRIM', 640, 160, 25);
            vert(750, 314, -10, 10, ail, '', '');
            txt('AIL', 730, 209, 25);
            txt('TRIM', 730, 238, 25);
            txt('RWD', 730, 277, 24);
            txt('LWD', 730, 452, 24);
            // Aft view, with the actual position of each moving surface.
            const elevator = get('ELEVATOR DEFLECTION PCT', 'percent'), rudder = get('RUDDER DEFLECTION PCT', 'percent');
            const handle = bounded(get('FLAPS HANDLE INDEX', 'number'), 0, 5);
            const selected = Number.isInteger(handle) ? handle : null;
            const onGround = get('SIM ON GROUND', 'bool'), spd = get('SPOILERS HANDLE POSITION', 'percent');
            g.beginPath();
            g.moveTo(400, 427);
            g.bezierCurveTo(365, 427, 351, 415, 353, 379);
            for (const [x, y] of [
                [110, 379], [100, 356], [111, 356], [120, 365], [390, 365],
                [393, 163], [300, 163], [300, 150], [500, 150], [500, 163], [407, 163],
                [410, 365], [680, 365], [689, 356], [700, 356], [690, 379], [447, 379],
            ])
                g.lineTo(x, y);
            g.bezierCurveTo(449, 415, 435, 427, 400, 427);
            g.strokeStyle = W;
            g.lineWidth = 3;
            g.stroke();
            const sides = ['LEFT', 'RIGHT'];
            const flaps = sides.map(side => bounded(get('TRAILING EDGE FLAPS ' + side + ' PERCENT', 'percent'), 0, 100));
            for (const [k, side] of sides.entries()) {
                const sp = get('SPOILERS ' + side + ' POSITION', 'percent'), a = get('AILERON ' + side + ' DEFLECTION PCT', 'percent'), sl = bounded(get('LEADING EDGE FLAPS ' + side + ' PERCENT', 'percent'), 0, 100);
                deflect(k ? 420 : 310, 148, 74, elevator, -1, 2, 32);
                // Opposing aileron signs on Delta's left and right surfaces.
                deflect(k ? 588 : 128, 372, 88, a, k ? -1 : 1, 1);
                const inner = k ? 460 : 228;
                deflect(inner, 363, 116, sp, -1, 4);
                deflect(inner, 381, 116, flaps[k], 1, 2);
                // Outlines show the command while the solid bars follow flap travel.
                if (selected !== null && selected > 0) {
                    for (let j = 0; j < 2; j++)
                        box(inner + j * 58, 381, 54, selected * 8, G);
                }
                if (sp > 1) {
                    const ann = onGround === 1 ? 'GND' : spd > 1 && selected !== null && selected < 2 ? 'SPD BR' : '';
                    if (ann)
                        txt(ann, k ? 516 : 284, 298, 23, C);
                }
                // The four panels share a measured extension on each wing.
                if (sl === null)
                    txt('---', k ? 533 : 267, 522, 23, D);
                else {
                    for (let j = 0; j < 4; j++) {
                        const x = (k ? 468 : 201) + j * 35;
                        if (sl < 99.99)
                            box(x, 511, 22, 22, D);
                        if (sl > 0.01) {
                            const height = 22 * sl / 100;
                            box(x, 533 - height, 22, height, G, true);
                        }
                    }
                }
            }
            g.save();
            g.translate(400, 202);
            g.rotate(Math.PI / 2);
            deflect(0, 0, 123, rudder, -1, 2);
            g.restore();
            // Actual trailing-edge travel is independent of the selected flap index.
            // Delta [FLAPS.1] has a 40-degree range and six evenly spaced detents.
            const flapText = (value) => {
                if (value === null)
                    return '---';
                if (value >= 99.99)
                    return 'FULL';
                if (value <= 0.01)
                    return 'UP';
                return num(value * 0.4, 1).replace(/\.0$/, '') + '\u00b0';
            };
            const [left, right] = flaps.map(flapText);
            const setting = left === right ? left : 'L ' + left + '  R ' + right;
            txt('FLAPS ' + setting, 400, 454, 28);
            // The unmounted X_FLAPS gauge has a separate selector. An absent LVar
            // would read as zero and falsely indicate 100, even with the flaps up.
            txt('INDEX NOT BUILT', 400, 488, 23, D);
            txt('SLATS', 400, 522, 25);
            txt('GEAR', 400, 555, 26);
            // Both main symbols on one side use the one extension state MSFS reports.
            function gear(x, y, n, size) {
                if (n === null)
                    txt('?', x, y, 25, D);
                else if (n > 0.01)
                    box(x - size / 2, y - size / 2, size, size, n >= 99.99 ? G : R, true);
            }
            gear(400, 600, bounded(get('GEAR CENTER POSITION', 'percent'), 0, 100), 34);
            // MSFS 2024 supplies one brake temperature per side. The bounds reject
            // invalid signals (including unsupported zero K), not overheat conditions.
            const brakeTemps = sides.map((side) => {
                if (typeof window !== 'undefined' && window.rr17Sim2020 === true)
                    return null;
                const kelvin = bounded(get('BRAKE ' + side + ' TEMPERATURE', 'kelvin'), 100, 2500);
                return kelvin === null ? null : Math.max(-99, Math.min(999, Math.round(kelvin - 273.15)));
            });
            const hasTemp = brakeTemps.some(good);
            for (const [i, side] of sides.entries()) {
                const main = bounded(get('GEAR ' + side + ' POSITION', 'percent'), 0, 100);
                for (const y of [651, 703])
                    gear(i ? 426 : 374, y, main, 40);
                if (hasTemp) {
                    const x = i ? 590 : 210, temp = brakeTemps[i];
                    txt('BRAKE TEMP \u00b0C', x, 603, 25);
                    txt(temp === null ? 'NOT BUILT' : temp, x, 658, temp === null ? 25 : 32, temp === null ? D : temp >= 751 ? R : temp >= 651 ? Y : G);
                }
            }
            if (!hasTemp)
                txt('BRAKE TEMP NOT BUILT', 400, 743, 22, D);
        }
        function oilSample(i) {
            function sim(key, u) {
                return get(key + ':' + i, u);
            }
            const data = {};
            data.p = sim('GENERAL ENG OIL PRESSURE', 'psi');
            data.t = sim('GENERAL ENG OIL TEMPERATURE', 'celsius');
            // Delta's oil page derives quarts from the simulator's leak percentage and 23 qt full scale.
            var leaked = bounded(sim('GENERAL ENG OIL LEAKED PERCENT', 'percent'), 0, 100);
            data.q = good(leaked) ? (100 - leaked) * 0.23 : null;
            data.used = bounded(sim('GENERAL ENG FUEL USED SINCE START', 'pounds'), 0, 999999);
            return data;
        }
        function engine(i) {
            function sim(key, u) {
                return get(key + ':' + i, u);
            }
            const data = {};
            data.flow = bounded(sim('TURB ENG FUEL FLOW PPH', 'pounds per hour'), 0, 99999);
            data.n1 = sim('TURB ENG N1', 'percent');
            data.n2 = sim('TURB ENG N2', 'percent');
            data.start = sim('GENERAL ENG STARTER ACTIVE', 'bool') === 1;
            data.rev = bounded(sim('TURB ENG REVERSE NOZZLE PERCENT', 'percent'), 0, 100);
            data.egt = sim('GENERAL ENG EXHAUST GAS TEMPERATURE', 'celsius');
            data.high = data.start ? 495 : 655;
            data.epr = bounded(sim('TURB ENG PRESSURE RATIO', 'ratio'), 0.01, 5);
            data.n1color = data.n1 > 100.5 ? R : data.start && data.n1 <= 15 ? Y : G;
            data.n2color = data.n2 > 100 ? R : data.start && data.n2 < 54 ? Y : G;
            data.ecolor = data.egt >= data.high ? R : data.egt > 625 ? Y : G;
            return data;
        }
        const columns = [126, 285, 515, 674];
        function dial(x, y, v, max, marks, color, precision, flag) {
            // Expanded ENG sweeps clockwise from lower left across the top, leaving the lower right for digits.
            // The oil page retains its original scale and needle convention.
            const expanded = mode === 4, r = expanded ? 66 : 69, lo = expanded ? 158 : 149, span = expanded ? 155 : 153;
            const ink = !good(v) ? D : expanded && color === G ? W : color;
            function angle(t) {
                return (lo + span * clamp(t / max, 0, 1)) * rad;
            }
            arc(x, y, r, lo, lo + span, W, expanded ? 5 : 3.3);
            marks.forEach(function (m) {
                var a = angle(m[0]), u = Math.cos(a), w = Math.sin(a);
                const inner = r - (expanded ? 2 : 4), outer = r + (expanded ? 8 : 10);
                line(x + inner * u, y + inner * w, x + outer * u, y + outer * w, m[1], 4);
            });
            if (good(v)) {
                var a = angle(v);
                line(x, y, x + (r - 3) * Math.cos(a), y + (r - 3) * Math.sin(a), ink, 4);
            }
            if (expanded) {
                if (good(v))
                    txt(num(v, precision), x + 12, y + 29, 29, ink);
            }
            else
                txt(num(v, precision) + (flag && good(v) ? '*' : ''), x + 12, y + 31, 32, ink);
        }
        function labels(name, unit, y) {
            txt(name, 400, y - 18, 26);
            txt(unit, 400, y + 14, 24);
        }
        function multi(es, oil, limit) {
            const X = columns;
            if (oil) {
                txt('ENGINE OIL', 400, 75, 32);
                if (es.some(e => good(e.q)))
                    txt('* DELTA EST', 671, 75, 19, D);
                labels('PRESS', 'PSI', 212);
                labels('TEMP', '\u00b0C', 378);
                labels('QTY', 'QTS', 544);
                labels('FUEL', 'USED', 690);
            }
            else {
                // Fixed white legends remain on the glass when sensor values are absent.
                const rpm = (name, y) => {
                    txt(name, 400, y, 28);
                    txt('%', 400, y + 26, 24);
                    txt('RPM', 400, y + 52, 26);
                };
                txt('EPR', 400, 182, 28);
                rpm('N1', 232);
                rpm('N2', 398);
                txt('EGT', 400, 578, 27);
                txt('\u00b0C', 400, 604, 25);
                txt('FF', 400, 693, 27);
                txt('PPH', 400, 720, 26);
            }
            es.forEach(function (e, i) {
                var x = X[i];
                if (oil) {
                    dial(x, 218, e.p, 250, [[70, R]], e.p < 70 ? R : G);
                    dial(x, 384, e.t, 200, [
                        [39, Y],
                        [163, Y],
                        [177, R],
                    ], e.t > 177 ? R : e.t < 39 || e.t > 163 ? Y : G);
                    dial(x, 550, e.q, 23, [[4, Y]], e.q < 4 ? Y : G, 0, true);
                    txt(good(e.used) ? Math.round(e.used / 10) * 10 : '---', x, 688, 29, good(e.used) ? G : D);
                }
                else {
                    if (good(e.epr))
                        txt(num(e.epr, 2), x, 182, 29, atEprLimit(e.epr, limit) ? Y : W);
                    dial(x, 268, e.n1, 110, e.start ? [[15, Y], [100.5, R]] : [[100.5, R]], e.n1color, 1);
                    dial(x, 434, e.n2, 110, e.start
                        ? [
                            [54, Y],
                            [100, R],
                        ]
                        : [[100, R]], e.n2color, 1);
                    dial(x, 600, e.egt, 720, e.start
                        ? [[495, R]]
                        : [
                            [625, Y],
                            [655, R],
                        ], e.ecolor);
                    if (good(e.flow))
                        txt(Math.round(e.flow / 10) * 10, x, 706, 29, W);
                }
            });
        }
        function atEprLimit(actual, limit) {
            // Delta caps its simulated EPR at epr_max. Include a saturated sample,
            // allowing the float32 representation, without rounding e.g. 1.696 up.
            return actual >= limit - 1e-6;
        }
        function normal(es, limit, rating) {
            // The tape extends half a division beyond the last numbered ticks.
            const top = 211, bottom = 611;
            const scale = (value) => bottom - (clamp(value, 0.85, 1.85) * 10 - 8.5) * 40;
            const total = es.every(e => e.flow !== null) ? es.reduce((sum, e) => { var _a; return sum + ((_a = e.flow) !== null && _a !== void 0 ? _a : 0); }, 0) : null;
            txt('FF  PPH', 400, 72, 26);
            box(328, 94, 144, 46, W);
            txt(total === null ? '---' : Math.round(total / 100) * 100, 400, 117, 32, total === null ? D : G);
            // Use the same thrust mode supplied to Delta's standby engine display.
            const modeId = get('L:C17_THR_MODE', 'enum');
            if (rating !== null && Number.isInteger(modeId) && modeId >= 0 && modeId <= 4) {
                txt(['MAN', 'DRT', 'MCT', 'INT', 'MAX'][modeId], 284, 186, 26, C);
            }
            for (let n = 9; n <= 18; n++) {
                txt(n === 9 ? '.9' : (n / 10).toFixed(1), 400, scale(n / 10), 26);
            }
            txt('EPR', 400, 646, 26);
            const showN1 = es.some(e => (e.rev !== null && e.rev > 0) || e.start || e.n1 > 100.5);
            if (showN1)
                labels('N1', '% RPM', 706);
            for (const [i, e] of es.entries()) {
                const x = columns[i], s = i < 2 ? 1 : -1;
                box(x - 11, top, 22, bottom - top, W);
                for (let n = 9; n <= 18; n++) {
                    const y = scale(n / 10);
                    line(x + s * 11, y, x + s * 36, y, W, 2.5);
                }
                const color = e.epr === null ? D : atEprLimit(e.epr, limit) ? Y : G;
                if (e.epr !== null) {
                    const y = scale(e.epr);
                    if (y < bottom)
                        box(x - 8, y, 16, bottom - y, color, true);
                }
                txt(num(e.epr, 2), x, 646, 32, color);
                if (showN1)
                    txt(num(e.n1, 1), x, 706, 32, good(e.n1) ? e.n1color : D);
            }
            function reference(v, color, key, x) {
                const y = scale(v);
                line(83, y, 360, y, color, 3);
                line(440, y, 717, y, color, 3);
                txt(key, x, y, 26, color);
            }
            reference(limit, Y, 'L', 62);
            if (rating !== null && rating >= 0.85 && !es.some(e => e.rev !== null && e.rev > 0)) {
                // At MAX the rating shares the limit line. Leave the full yellow line
                // visible, with the cyan rating identified on its right-hand end.
                if (Math.abs(scale(rating) - scale(limit)) < 3)
                    txt('R', 738, scale(rating), 26, C);
                else
                    reference(rating, C, 'R', 738);
            }
        }
        function time(k, on) {
            if (!state || !good(state.seconds))
                return '';
            if (!on) {
                state[k] = null;
                return '';
            }
            if (!good(state[k]) || state[k] > state.seconds)
                state[k] = state.seconds;
            // Count only time observed by the display. No model channel supplies
            // a remaining time budget and a page change resets the observer.
            const seconds = Math.floor(state.seconds - state[k]);
            return String(Math.floor(seconds / 60)).padStart(2, '0') + ':' + String(seconds % 60).padStart(2, '0');
        }
        function eng() {
            var _a;
            if (mode === 5) {
                multi([1, 2, 3, 4].map(oilSample), true);
                return;
            }
            const es = [1, 2, 3, 4].map(engine);
            // Delta 4.7.0 engines.cfg epr_max. Fixed simulator ceiling, not a computed rating.
            const limit = 1.7;
            // Mounted SYS!C17-SYS-ENG publishes the target and its display mirror.
            // The old standby display's SED mode is not a validity flag for this pair.
            const rating = (_a = bounded(get('L:C17_ENG_SET_EPR', 'number'), 0.85, limit)) !== null && _a !== void 0 ? _a : bounded(get('L:AP N1 rating display', 'number'), 0.85, limit);
            var expanded = mode === 4, revY = expanded ? 60 : 92, headerY = expanded ? 121 : 155, hot = null;
            for (const [i, e] of es.entries()) {
                if (e.rev !== null && e.rev > 0) {
                    var x = columns[i], col = e.rev >= 99 ? C : Y;
                    txt(e.rev >= 99 ? 'REV' : 'UNLK', x, revY, 24, col);
                    arc(x, revY, 32, 220, 320, col);
                    arc(x, revY, 32, 40, 140, col);
                }
                if (good(e.egt) && e.ecolor !== G && (!hot || e.egt > hot.egt))
                    hot = e;
            }
            var max = time('thrAt', es.some(function (e) {
                return e.n1 >= 99.5;
            }));
            var t = time('egtAt', !!hot);
            if (expanded) {
                txt(es.some(e => good(e.epr)) ? 'LIMIT   ' + num(limit, 2) : 'LIMIT', 40, headerY, 22, W, 'left');
                txt(good(rating) ? 'RATING  ' + num(rating, 2) : 'RATING', 40, headerY + 27, 22, C, 'left');
            }
            else {
                if (max)
                    txt('HI N1 ELAPSED ' + max, 50, 33, 25, G, 'left');
                txt('LIMIT   ' + num(limit, 2), 47, headerY, 26, W, 'left');
                txt('RATING  ' + (good(rating) ? num(rating, 2) : 'NOT SET'), 47, headerY + 31, 26, good(rating) ? C : D, 'left');
            }
            if (hot) {
                txt('MAX EGT  ' + num(hot.egt) + String.fromCharCode(176) + 'C', 740, headerY, 24, hot.ecolor, 'right');
                if (!expanded && t)
                    txt('ELAPSED ' + t, 740, headerY + 31, 25, hot.ecolor, 'right');
            }
            if (mode === 3)
                normal(es, limit, rating);
            else
                multi(es, false, limit);
        }
        g.save();
        try {
            if (mode === 6)
                cfg();
            else if (mode === 3 || mode === 4 || mode === 5)
                eng();
        }
        finally {
            g.restore();
        }
    }

    // D1, ordinary sim navigation. C-17 FM figures 1-196 and 1-198.
    // A short-lived committed slot prevents a partially updated route drawing as direct.
    function rrReadRoute(read, mem, now) {
        const stamp = (k, name) => {
            const hi = read(k + name + 'HI', 'number'), lo = read(k + name, 'number');
            return Number.isInteger(hi) && hi > 0 && Number.isInteger(lo) && lo >= 0 && lo < 1000000
                ? hi * 1000000 + lo
                : 0;
        };
        let latest = 0, prefix = '', source = 0;
        for (let i = 1; i <= 5; i++) {
            const k = 'L:RR17_D1_' + i + '_', beat = stamp(k, 'BEAT');
            if (!beat || beat < now - 6000 || beat > now + 5000)
                continue;
            const serial = stamp(k, 'SERIAL');
            if (serial > 0 &&
                serial <= now + 5000 &&
                ((serial > latest && i !== 5) ||
                    (i === 5 && (!source || serial >= latest || read(prefix + 'STATE', 'number') !== 2)))) {
                latest = serial;
                prefix = k;
                source = i;
            }
        }
        if (!prefix)
            return { points: [], status: 'NO CDU PLAN' };
        const get = (k) => (k === 'COMMIT' || k === 'SERIAL' ? stamp(prefix, k) : read(prefix + k, 'number'));
        if (get('COMMIT') !== latest)
            return { points: [], status: 'RESOLVING' };
        const state = get('STATE'), n = get('N');
        if (!state)
            return { points: [], status: 'NO CDU PLAN' };
        const gap = { points: [], status: 'ROUTE GAP' };
        if (![1, 2, 3].includes(state) || !Number.isInteger(n) || n < 2 || n > (source === 5 ? 512 : 160))
            return gap;
        if (mem.value && mem.source === source && mem.serial === latest && state === mem.value.state)
            return mem.value;
        const points = [];
        for (let i = 0; i < n; i++) {
            const f = (j) => get('P' + i + '_' + j), lat = f(1), lon = f(2), type = f(3);
            let code = f(0), id = '';
            if (!Number.isSafeInteger(code) ||
                code <= 0 ||
                code >= Math.pow(37, 7) ||
                !Number.isFinite(lat) ||
                !Number.isFinite(lon) ||
                Math.abs(lat) > 90 ||
                Math.abs(lon) > 180)
                return gap;
            while (code) {
                const digit = code % 37;
                if (!digit)
                    return gap;
                id = (digit - 1).toString(36).toUpperCase() + id;
                code = Math.floor(code / 37);
            }
            points.push({
                id,
                lat,
                lon,
                type: type % 10,
                gap: type >= 10,
                hidden: source === 5 && type % 10 === 9,
            });
        }
        if (get('SERIAL') !== latest || get('COMMIT') !== latest)
            return gap;
        mem.serial = latest;
        mem.source = source;
        return (mem.value = { state, points, source });
    }

    function registerMfd(device) {
        function rrKeys(n) {
            const first = [0, 0, 3, 6, 0][n], slot = 'L:RR17_D2_MFD' + n, legacy = 'L:MFDX' + n + ' mode';
            const put = (k, u, v) => {
                try {
                    const p = SimVar.SetSimVarValue(k, u, v);
                    if (p && p.catch)
                        p.catch(() => { });
                }
                catch (_) { }
            };
            let current = first, lastSlot = 0, queued = null, started = false;
            function event(args) {
                const name = typeof args === 'string' ? args : args && args[0];
                const hit = typeof name === 'string' && /^RR17_D2_([1-4])_([0-9]|10|11)$/.exec(name);
                if (!hit || Number(hit[1]) !== n)
                    return false;
                queued = Number(hit[2]);
                return true;
            }
            function sample(read) {
                const raw = read(slot, 'number');
                const valid = Number.isInteger(raw) && raw >= 1 && raw <= 12;
                if (!started) {
                    started = true;
                    if (n === 2 || n === 3) {
                        const side = n === 2 ? 'P' : 'CP', ready = 'L:RR17_D2_INIT_' + side;
                        if (read(ready, 'number') !== 1) {
                            if (read('L:MFDX' + n, 'Bool') !== 1) {
                                put('L:RR17_' + side + '_RANGE', 'enum', 2);
                                put('L:RR17_' + side + '_RADAR_RANGE', 'enum', 2);
                                put('L:RR17_' + side + '_FPL', 'Bool', 1);
                            }
                            put(ready, 'number', 1);
                        }
                    }
                    if (!valid && queued === null)
                        put(legacy, 'enum', first);
                }
                if (queued !== null) {
                    current = queued;
                    queued = null;
                }
                else if (valid && raw !== lastSlot)
                    current = raw - 1;
                if (valid)
                    lastSlot = raw;
                return current;
            }
            return { event, sample };
        }
        class RR17MFD extends BaseInstrument {
            constructor() {
                super(...arguments);
                this.readTraffic = trafficReader();
            }
            get templateID() {
                return 'RR17_D1_MFD' + device;
            }
            get IsGlassCockpit() {
                return true;
            }
            get isInteractive() {
                return true;
            }
            rrKeysForDisplay() {
                return this.rrControl || (this.rrControl = rrKeys(device));
            }
            onInteractionEvent(args) {
                if (this.rrKeysForDisplay().event(args))
                    this.rrDraw(true);
            }
            connectedCallback() {
                super.connectedCallback();
                this.attachGlass();
                if (this.rrFallback == null && typeof setInterval === 'function') {
                    this.rrFallback = setInterval(() => {
                        if (!this.rrFrame || Date.now() - this.rrFrame > 175)
                            this.rrDraw(true);
                    }, 120);
                }
            }
            Init() {
                super.Init();
                this.attachGlass();
            }
            disconnectedCallback() {
                if (this.rrFallback != null)
                    clearInterval(this.rrFallback);
                if (this.layers)
                    this.layers.destroy();
                this.layers = null;
                this.rrFallback = null;
                this.rrFrame = 0;
                this.rrFaces = null;
                this.canvas = null;
                this.g = null;
                if (typeof super.disconnectedCallback === 'function')
                    super.disconnectedCallback();
            }
            attachGlass() {
                const canvas = this.querySelector('canvas');
                if (!canvas || (this.rrFaces && this.rrFaces[0] === canvas))
                    return;
                let back = null;
                if (canvas.parentNode && canvas.cloneNode) {
                    back = canvas.parentNode.querySelector('canvas[data-rr-buffer]');
                    if (!back) {
                        back = canvas.cloneNode(false);
                        back.setAttribute('data-rr-buffer', '1');
                        canvas.parentNode.appendChild(back);
                    }
                    back.style.visibility = 'hidden';
                }
                if (this.layers)
                    this.layers.destroy();
                this.rrFaces = [canvas, back];
                this.canvas = canvas;
                this.g = canvas.getContext('2d');
                this.rrFrame = 0;
                this.mode = -1;
                this.layers = rrLayers(canvas, device);
                this.mem = {};
                this.timers = {};
                this.near = rrNearby();
                this.route = { points: [] };
                this.routeAt = 0;
            }
            rrReport(value, now) {
                if (this.rrSent === value && now >= this.rrAt && now - this.rrAt < 1000)
                    return;
                this.rrSent = value;
                this.rrAt = now;
                const send = (field, v) => {
                    try {
                        const p = SimVar.SetSimVarValue('L:RR17_D3_' + field + '_' + device, 'number', v);
                        if (p && p.catch)
                            p.catch(() => { });
                    }
                    catch (_) { }
                };
                send('SHOWN', value);
                send('LIVE', Math.floor(now / 1000) % 1000000);
            }
            Update() {
                super.Update();
                this.rrDraw(false);
            }
            rrDraw(force) {
                if (!this.canvas || this.canvas.isConnected === false)
                    this.attachGlass();
                const now = Date.now();
                if (!this.layers ||
                    !this.rrFaces ||
                    !this.canvas ||
                    !this.g ||
                    (!force && now - this.rrFrame < (this.mode === 0 ? 33 : 100) && now >= this.rrFrame))
                    return;
                this.rrFrame = now;
                const side = device < 3 ? 'P' : 'CP', key = 'L:MFDX' + device;
                const read = (name, unit) => {
                    try {
                        const raw = SimVar.GetSimVarValue(name, unit || 'number'), v = typeof raw === 'boolean' ? +raw : raw;
                        return unit === 'string'
                            ? typeof v === 'string'
                                ? v.trim().toUpperCase()
                                : ''
                            : Number.isFinite(v)
                                ? v
                                : null;
                    }
                    catch (_) {
                        return unit === 'string' ? '' : null;
                    }
                };
                const power = read('CIRCUIT GENERAL PANEL ON', 'Bool') === 1 &&
                    read('L:C17_Cpit_Pacs', 'Bool') === 1 &&
                    read('L:C17_PFD' + device + '_BRT', 'enum') > 0 &&
                    read(key + ' on', 'Bool') !== 1;
                if (!power) {
                    this.layers.update(-1, read, side, now);
                    this.canvas.style.visibility = 'hidden';
                    this.routeAt = 0;
                    this.mem = {};
                    this.timers = {};
                    this.mode = -1;
                    this.rrReport(0, now);
                    return;
                }
                const mode = this.rrKeysForDisplay().sample(read);
                const centered = mode === 11, map = centered || mode === 2;
                // Draw the new page completely before changing which surface Coherent composites.
                const prev = this.canvas, alternate = this.rrFaces[0] === prev ? this.rrFaces[1] : this.rrFaces[0];
                // Coherent can retain a canvas texture until the DOM surface changes.
                // Present every completed draw, including consecutive frames on the same page.
                const swap = !!alternate && this.mode >= 0;
                const next = alternate && swap ? alternate : prev;
                const g = swap ? next.getContext('2d') : this.g;
                if (!g) {
                    this.rrReport(-1, now);
                    return;
                }
                g.save();
                try {
                    g.fillStyle = '#010308';
                    g.fillRect(0, 0, 1024, 1024);
                    // C17int model texture bounds x .07379..92139, y .06116..87891.
                    g.translate(92, 73);
                    g.scale(1.045, 1.067);
                    g.beginPath();
                    g.rect(0, 0, 800, 760);
                    g.clip();
                    const dim = read('L:MFDX dim', 'enum');
                    g.globalAlpha = [1, 0.8, 0.58, 0.36][dim] || 1;
                    this.layers.update(mode, read, side, now);
                    if (this.layers.visible) {
                        const chart = mode === 7, left = chart ? 0 : 15, top = chart ? 0 : 87, width = chart ? 800 : 770, ht = chart ? 760 : 544;
                        next.style.background = 'transparent';
                        if (mode !== 10) {
                            g.save();
                            if (centered) {
                                g.beginPath();
                                if (this.layers.video === 'WX') {
                                    g.moveTo(400, 380);
                                    g.arc(400, 380, 292, -(Math.PI + wxMap.arc) / 2, (wxMap.arc - Math.PI) / 2);
                                }
                                else
                                    g.arc(400, 380, 292, 0, 2 * Math.PI);
                                g.clip();
                            }
                            else if (this.layers.video === 'WX') {
                                g.beginPath();
                                g.moveTo(400, wxMap.y);
                                g.arc(400, wxMap.y, wxMap.radius, -(Math.PI + wxMap.arc) / 2, (wxMap.arc - Math.PI) / 2);
                                g.clip();
                            }
                            if (mode === 2 && this.layers.video === 'TERR') {
                                g.beginPath();
                                g.arc(400, 565, 476, -Math.PI, 0);
                                g.clip();
                            }
                            g.clearRect(left, top, width, ht);
                            g.fillStyle = 'rgba(0,4,12,0.10)';
                            g.fillRect(left, top, width, ht);
                            g.restore();
                        }
                    }
                    if (!centered && mode >= 8)
                        rrPpi(g, mode, read, side, this.layers);
                    else if (mode === 0)
                        rrPfd(g, read, 1, side, this);
                    else if (mode === 1 || map || mode === 7) {
                        if ((map || mode === 7) &&
                            (this.mode !== mode || now >= this.routeAt || now < this.routeAt - 350)) {
                            this.routeAt = now + 350;
                            this.route = rrReadRoute(read, this.mem, now);
                        }
                        rrNav(g, mode, read, side, this.route, map ? this.near(read, side, now) : [], this.layers.visible);
                        if (map || mode === 7) {
                            const st = this.layers.status, video = this.layers.video || 'OFF';
                            g.fillStyle = this.layers.visible ? '#9be1bd' : '#ffd056';
                            g.font = mode === 7 ? '24px Consolas, monospace' : 'bold 20px Consolas, monospace';
                            g.textBaseline = 'middle';
                            g.textAlign = 'left';
                            const label = this.layers.visible
                                ? video === 'WX'
                                    ? 'WX ON   ' + wxMap.degrees + ' DEG'
                                    : mode === 7
                                        ? 'TERR MSL'
                                        : 'TAWS'
                                : video === 'OFF'
                                    ? 'RDR OFF'
                                    : (video === 'WX' ? 'WX ON' : video) +
                                        ' ' +
                                        (st === 'LOADING' || st === 'BINDING' ? 'WAIT' : st || 'WAIT');
                            if (mode === 7) {
                                g.lineWidth = 4;
                                g.strokeStyle = '#010308';
                                g.strokeText(label, 25, 728);
                            }
                            if (mode === 2 && video === 'TERR' && this.layers.visible) {
                                g.fillStyle = '#65e7ff';
                                g.font = 'bold 23px Consolas, monospace';
                                g.fillText(label, 508, 29);
                            }
                            else
                                g.fillText(label, 25, mode === 7 ? 728 : centered ? 672 : 593);
                        }
                    }
                    else if (mode >= 3 && mode <= 6) {
                        if (this.mode !== mode)
                            this.timers = {};
                        this.timers.seconds = read('E:ABSOLUTE TIME', 'seconds');
                        rrSystems(g, mode, read, this.timers);
                    }
                    else
                        throw Error('MODE');
                    if (map || mode === 8) {
                        const frame = this.readTraffic(read, now);
                        if (mode === 8 && frame.status === 'LIVE') {
                            g.font = 'bold 22px Consolas, monospace';
                            g.fillStyle = '#56dfff';
                            g.textAlign = 'right';
                            g.fillText('TA/RA', 750, 730);
                        }
                        drawTraffic(g, mode, read, side, frame);
                    }
                    rrAdjust(this, device, read, g);
                    this.mode = mode;
                    this.error = null;
                }
                catch (e) {
                    this.error = String(e);
                    g.setTransform(1, 0, 0, 1, 0, 0);
                    g.fillStyle = '#010308';
                    g.fillRect(0, 0, 1024, 1024);
                    g.fillStyle = '#ffcc45';
                    g.font = 'bold 32px monospace';
                    g.textAlign = 'center';
                    g.fillText('MFD ' + device + '  DATA UNAVAILABLE', 512, 475);
                }
                finally {
                    g.restore();
                }
                next.style.visibility = 'visible';
                if (swap)
                    prev.style.visibility = 'hidden';
                if (!alternate)
                    next.style.opacity = next.style.opacity === '1' ? '0.999' : '1';
                this.canvas = next;
                this.g = g;
                this.rrReport(this.error ? -1 : mode + 1, now);
            }
        }
        registerInstrument('rr17-d1-mfd' + device + '-element', RR17MFD);
    }

    registerMfd(1);

})();
