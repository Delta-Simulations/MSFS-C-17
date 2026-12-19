(function () {
    'use strict';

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

    function draw(g, read, surface) {
        const num = (k, u = 'number') => read(k, u), yes = (k) => !!num(k, 'bool'), deg = (k) => num(k, 'degrees'), feet = (k) => num(k, 'feet'), ap = (k) => yes('AUTOPILOT ' + k);
        const ok = Number.isFinite, lim = (v, a, b) => Math.max(a, Math.min(b, v)), D = Math.PI / 180, diff = (x) => (((x % 360) + 540) % 360) - 180;
        g.clearRect(0, 0, 1170, 1280);
        if (!yes('CIRCUIT ON:81') || (yes('L:C17_HUD_DISABLE') && yes('L:RR17_HUD_CP_STOW')) || !num('L:C17_HUD_CNTRL', 'enum'))
            return;
        g.save();
        try {
            g.translate(0, 55);
            g.scale(3.25, 3.25);
            g.strokeStyle = g.fillStyle = '#00ff22';
            g.lineWidth = 0.9;
            g.textBaseline = 'middle';
            g.lineJoin = 'round';
            function l(...p) {
                g.beginPath();
                g.moveTo(p[0], p[1]);
                for (let j = 2; j < p.length; j += 2)
                    g.lineTo(p[j], p[j + 1]);
                g.stroke();
            }
            function t(v, x, y, s = 9, a = 'center') {
                g.textAlign = a;
                const alert = v === 'DO NOT TAXI' || v === 'HEADING';
                g.font = (alert ? 'italic bold ' : '') + s + 'px Consolas,monospace';
                g.fillText(String(v), x, y);
            }
            function c(x, y, r) {
                g.beginPath();
                g.arc(x, y, r, 0, 2 * Math.PI);
                g.stroke();
            }
            function b(x, y, w, h) {
                g.strokeRect(x, y, w, h);
            }
            function bug(x, y, d) {
                for (let j = 0; j < 2; j++) {
                    let a = x + j * 3 * d;
                    l(a, y - 5, a + d * 5, y, a, y + 5);
                }
            }
            // Both combiners share the HUD texture. Mechanical visibility is per lens.
            if ((yes('L:RR17_P_MCP_TEST') && !yes('L:C17_HUD_DISABLE')) ||
                (yes('L:RR17_CP_MCP_TEST') && !yes('L:RR17_HUD_CP_STOW'))) {
                for (const [x, y] of [[34, 180], [180, 151], [326, 180]]) {
                    l(x - 12, y, x + 12, y);
                    l(x, y - 12, x, y + 12);
                }
            }
            if (yes('L:C17_HUD_TEST')) {
                l(15, 34, 45, 4, 315, 4, 345, 34, 345, 326, 315, 356, 45, 356, 15, 326, 15, 34);
                for (let r = 25; r <= 150; r += 25)
                    c(180, 180, r);
                l(15, 180, 345, 180);
                l(180, 5, 180, 355);
                t('HUD TEST', 180, 16, 12);
                return;
            }
            const ref = reference(read, 'P');
            const alt = altitudeDisplay(read, 'P', surface);
            const ils = ilsDisplay(read);
            const pitch = deg('PLANE PITCH DEGREES'), bank = deg('PLANE BANK DEGREES'), hdg = ref.heading, ias = num('AIRSPEED INDICATED', 'knots');
            const vs = num('VERTICAL SPEED', 'feet per minute'), gs = num('GROUND VELOCITY', 'knots'), clean = yes('L:C17_DCLT'), gps = yes('GPS DRIVES NAV1');
            const take = ap('TAKEOFF POWER ACTIVE'), src = gps ? 'GPS' : (ils.localizer ? 'LOC' : 'VOR') + ils.rx;
            const hasHeading = ok(hdg) && !ref.disagree;
            if (ok(pitch) && ok(bank) && ref.attitude) {
                g.save();
                g.translate(180, 104);
                g.beginPath();
                g.rect(-92, -54, 184, 211);
                g.clip();
                g.rotate(bank * D);
                g.translate(0, -pitch * 14.55);
                if (!ref.prealign) {
                    l(-160, 0, 160, 0);
                    for (let a = -90; a <= 90; a += 2.5) {
                        if (!a || Math.abs(pitch + a) > 14 || (a % 5 && Math.abs(a) > 10))
                            continue;
                        let y = -a * 14.55, out = a % 5 ? 63 : 70;
                        for (let d of [-1, 1]) {
                            if (a < 0)
                                g.setLineDash([7, 4]);
                            l(d * 24, y, d * out, y);
                            g.setLineDash([]);
                            l(d * out, y, d * out, y + Math.sign(a) * 5);
                            if (!(a % 5))
                                t(Math.abs(a), d * (out + 8), y, 8);
                        }
                    }
                }
                g.restore();
                g.save();
                g.translate(180, 104);
                g.beginPath();
                g.arc(0, 0, 68, -120 * D, -60 * D);
                g.stroke();
                for (let a = -30; a <= 30; a += 5) {
                    let u = Math.sin(a * D), v = -Math.cos(a * D), r = a % 10 ? 71 : 74;
                    l(68 * u, 68 * v, r * u, r * v);
                }
                l(-4, -77, 4, -77, 0, -69, -4, -77);
                g.rotate(lim(bank, -30, 30) * D);
                l(0, -67, -4, -56, 4, -56, 0, -67);
                g.restore();
                let drift = diff(deg('GPS GROUND TRUE TRACK') - deg('PLANE HEADING DEGREES TRUE'));
                if (hasHeading && gs > 5 && ok(drift) && ok(vs)) {
                    let x = 180 + (yes('L:C17_HUD_Cage') ? 0 : lim(drift * 14.55, -74, 74)), y = lim(104 - (pitch + Math.atan2(vs, gs * 101.2686) / D) * 14.55, 65, 246);
                    c(x, y, 6);
                    l(x - 15, y, x - 6, y);
                    l(x + 6, y, x + 15, y);
                    l(x, y - 6, x, y - 16);
                }
                if (ap('FLIGHT DIRECTOR ACTIVE:1')) {
                    let v = deg('AUTOPILOT FLIGHT DIRECTOR PITCH'), u = deg('AUTOPILOT FLIGHT DIRECTOR BANK');
                    if (ok(v) && ok(u)) {
                        let x = 180 + lim(diff(bank - u) * 2, -44, 44), y = 104 + lim((v - pitch) * 3, -42, 90);
                        l(x - 22, y, x + 22, y);
                        l(x, y - 14, x, y + 14);
                    }
                }
            }
            else if (!ref.noTaxi)
                t('ATT', 180, 86, 12);
            // The fixed aircraft reference remains visible without valid attitude.
            l(168, 104, 174, 104, 177, 111, 180, 105, 183, 111, 186, 104, 192, 104);
            if (ref.noTaxi)
                t('DO NOT TAXI', 180, 88, 14);
            if (ref.disagree)
                t('HEADING', 180, 263, 14);
            if (ok(ias) && !yes('PARTIAL PANEL AIRSPEED')) {
                t(Math.round(ias), 145, 116, 13);
                if (!clean) {
                    for (let i = Math.max(0, Math.floor(ias / 5) * 5 - 40); i <= ias + 40; i += 5) {
                        let y = 124 + (i - ias) * 1.3;
                        if (y < 74 || y > 175)
                            continue;
                        l(i % 20 ? 57 : 52, y, 61, y);
                        if (!(i % 20))
                            t(i, 48, y, 9, 'right');
                    }
                    c(67, 124, 5);
                    let v = num('AUTOPILOT AIRSPEED HOLD VAR', 'knots');
                    if (v > 0 && !ap('MACH HOLD'))
                        bug(68, lim(124 + (v - ias) * 1.3, 68, 183), -1);
                }
            }
            else
                t('IAS', 145, 116);
            if (ok(alt.primary)) {
                t(altitudeValue(alt.primary), 228, 116, 13);
                if (!clean) {
                    const scale = 0.26;
                    alt.ticks(200, (value, shift, major) => {
                        const y = 124 + shift * scale;
                        l(299, y, major ? 307 : 303, y);
                        if (major)
                            t(value, 310, y, 8, 'left');
                    });
                    c(292, 124, 5);
                    const selected = feet('AUTOPILOT ALTITUDE LOCK VAR');
                    if (!alt.radar && ok(selected))
                        bug(292, lim(124 + alt.shift(alt.primary - selected) * scale, 62, 183), 1);
                    if (alt.target && alt.difference !== null && ok(alt.difference)) {
                        const y = 124 + alt.shift(alt.difference) * scale;
                        if (y >= 70 && y <= 178) {
                            t(alt.marker, 275, y, 10);
                            l(281, y, 287, y);
                        }
                    }
                }
            }
            else
                t('ALT', 228, 116);
            if (ok(vs) && !yes('PARTIAL PANEL VERTICAL VELOCITY'))
                t(Math.round(vs / 10) * 10, 232, 129, 10);
            if (!alt.radar && ok(alt.ra) && alt.ra <= 2500)
                t('RA ' + altitudeValue(alt.ra), 335, 205, 9, 'right');
            if (alt.radar)
                t('RA', 228, 103);
            if (alt.target)
                t(alt.label + '   ' + alt.target + alt.suffix, 336, 254, 10, 'right');
            if (alt.callout)
                t(alt.callout, 180, 211, 12);
            if (hasHeading) {
                for (let i = Math.ceil((hdg - 24) / 5) * 5; i <= hdg + 24; i += 5) {
                    let x = 180 + (i - hdg) * 3.8;
                    l(x, i % 10 ? 303 : 298, x, 309);
                    if (!(i % 10))
                        t(('0' + (((i + 360) % 360) / 10 || 36)).slice(-2), x, 319, 10);
                }
                l(175, 285, 185, 285, 180, 297, 175, 285);
                t('M', 283, 318);
                let h = deg('AUTOPILOT HEADING LOCK DIR');
                if (ok(h))
                    b(175 + lim(diff(h - hdg), -24, 24) * 3.8, 296, 10, 6);
            }
            if (ils.category)
                t(ils.category, 303, 18, 10);
            const notice = ils.issue || ils.notice;
            if (notice)
                t(notice, 180, 256, 10);
            if (ref.noTaxi) {
                for (let i = -2; i <= 2; i++)
                    c(180 + 20 * i, 276, 2);
            }
            if (clean)
                return;
            const hasGs = ils.localizer && yes('NAV HAS GLIDE SLOPE:' + ils.rx);
            if (hasGs) {
                const deviation = num('NAV GSI:' + ils.rx);
                if (ok(deviation)) {
                    for (const i of [-2, -1, 1, 2])
                        c(256, 124 + i * 16, 1.7);
                    l(251, 124, 261, 124);
                    const y = 124 + lim(deviation / 127, -1.1, 1.1) * 32;
                    l(252, y, 256, y - 4, 260, y, 256, y + 4, 252, y);
                }
            }
            if (!ref.noTaxi && (gps ? yes('GPS IS ACTIVE WAY POINT') : yes('NAV HAS NAV:' + ils.rx))) {
                for (let i of [-2, -1, 1, 2])
                    c(180 + i * 20, 276, 2);
                b(178, 273, 4, 6);
                const value = gps ? num('HSI CDI NEEDLE') : num('NAV CDI:' + ils.rx);
                const x = 180 + lim(value / 127, -1.1, 1.1) * 40;
                if (ok(value))
                    l(x - 4, 276, x, 272, x + 4, 276, x, 280, x - 4, 276);
                let d = gps
                    ? num('GPS WP DISTANCE', 'nautical miles')
                    : yes('NAV HAS DME:' + ils.rx)
                        ? num('NAV DME:' + ils.rx, 'nautical miles')
                        : null;
                if (ok(d) && d >= 0)
                    t('D' + d.toFixed(1), 106, 291);
            }
            t(src, 106, 280);
            const following = gps && num('L:RR17_D1_5_GUIDE') === 1 && num('L:RR17_D1_5_TRACK') === 1;
            const selected = deg('AUTOPILOT HEADING LOCK DIR');
            const headingMode = ap('HEADING LOCK') && hasHeading;
            const lat = ils.captured
                ? 'LOC'
                : headingMode
                    ? ok(selected)
                        ? 'HDG ' + String(Math.round(selected) % 360 || 360).padStart(3, '0') + 'M'
                        : 'HDG'
                    : ap('NAV1 LOCK')
                        ? following
                            ? 'LNAV'
                            : ils.localizer
                                ? ''
                                : src
                        : take
                            ? 'TAKE OFF'
                            : '';
            if (ils.armed)
                t('LOC ARM', 53, 266);
            const gsActive = hasGs && ap('GLIDESLOPE ACTIVE');
            const gp = gps ? num('L:RR17_D1_5_GP_STATE') : 0;
            if (!gsActive) {
                if (hasGs && ap('GLIDESLOPE ARM'))
                    t('GS ARM', 303, 60);
                else if (gp === 1)
                    t('GP ARM', 303, 60);
                else if (num('L:RR17_D1_5_VSTATE') === 1)
                    t('VNAV ARM', 303, 60);
            }
            if (lat) {
                t(lat, 53, 282);
                l(28, 288, 78, 288);
                t(src, 53, 295);
            }
            let vert = take
                ? 'TAKE OFF'
                : gsActive
                    ? 'G/S'
                    : ap('ALTITUDE LOCK')
                        ? 'ALT'
                        : ap('VERTICAL HOLD')
                            ? gp === 2
                                ? 'GP'
                                : num('L:RR17_D1_5_VSTATE') === 2
                                    ? 'VNAV'
                                    : 'VS'
                            : ap('PITCH HOLD')
                                ? 'PITCH'
                                : '';
            if (vert) {
                t(vert, 303, 35);
                l(276, 41, 330, 41);
                let h = feet('AUTOPILOT ALTITUDE LOCK VAR');
                if (ok(h))
                    t('ALT ' + ('00' + Math.round(h / 100)).slice(-3), 303, 48);
            }
            if (take)
                t('TOGA', 106, 35);
            const mode = ap('AIRSPEED HOLD') ? 'IAS' : ap('MACH HOLD') ? 'MACH' : ap('MASTER') ? 'AP' : '';
            if (mode) {
                b(34, 28, 49, 21);
                l(34, 39, 83, 39);
                t(mode, 58, 34);
            }
        }
        finally {
            g.restore();
        }
    }
    class Hud extends BaseInstrument {
        get templateID() {
            return 'LegacyHUD_TEMPLATE';
        }
        get IsGlassCockpit() {
            return true;
        }
        connectedCallback() {
            super.connectedCallback();
            if (this.rrTimer == null)
                this.rrTimer = setInterval(() => {
                    if (this.isConnected !== false)
                        this.rrPaint();
                }, 40);
            this.rrPaint();
        }
        disconnectedCallback() {
            if (this.rrTimer != null)
                clearInterval(this.rrTimer);
            this.rrTimer = null;
            this.rrLast = 0;
            if (typeof super.disconnectedCallback === 'function')
                super.disconnectedCallback();
        }
        Update() {
            super.Update();
            this.rrPaint();
        }
        rrPaint() {
            const now = Date.now();
            if (this.rrLast && now >= this.rrLast && now - this.rrLast < 30)
                return;
            const a = this.querySelectorAll('canvas');
            if (a.length < 2)
                return;
            let i = this.face ? 0 : 1;
            const context = a[i].getContext('2d');
            if (!context)
                return;
            draw(context, (k, u) => {
                try {
                    const n = SimVar.GetSimVarValue(k, u);
                    return typeof n === 'boolean' ? +n : n;
                }
                catch (e) {
                    return null;
                }
            }, this);
            a[i].style.visibility = 'visible';
            a[1 - i].style.visibility = 'hidden';
            this.face = i;
            this.rrLast = now;
            this.rrFrames = (this.rrFrames || 0) + 1;
        }
    }
    registerInstrument('legacy-hud-element', Hud);

})();
