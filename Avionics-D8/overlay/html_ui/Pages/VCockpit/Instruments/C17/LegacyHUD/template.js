(function () {
    'use strict';

    function draw(g, read) {
        const num = (k, u = 'number') => read(k, u), yes = (k) => !!num(k, 'bool'), deg = (k) => num(k, 'degrees'), feet = (k) => num(k, 'feet'), ap = (k) => yes('AUTOPILOT ' + k);
        const ok = Number.isFinite, lim = (v, a, b) => Math.max(a, Math.min(b, v)), D = Math.PI / 180, diff = (x) => (((x % 360) + 540) % 360) - 180;
        g.clearRect(0, 0, 1170, 1280);
        if (!yes('CIRCUIT ON:81') || yes('L:C17_HUD_DISABLE') || !num('L:C17_HUD_CNTRL', 'enum'))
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
                g.font = s + 'px Consolas,monospace';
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
            if (yes('L:C17_HUD_TEST')) {
                l(15, 34, 45, 4, 315, 4, 345, 34, 345, 326, 315, 356, 45, 356, 15, 326, 15, 34);
                for (let r = 25; r <= 150; r += 25)
                    c(180, 180, r);
                l(15, 180, 345, 180);
                l(180, 5, 180, 355);
                t('HUD TEST', 180, 16, 12);
                return;
            }
            const pitch = deg('PLANE PITCH DEGREES'), bank = deg('PLANE BANK DEGREES'), hdg = deg('PLANE HEADING DEGREES MAGNETIC');
            const ra = feet('RADIO HEIGHT'), radio = yes('L:C17_HUD_RaBa'), alt = radio ? ra : feet('INDICATED ALTITUDE'), ias = num('AIRSPEED INDICATED', 'knots');
            const vs = num('VERTICAL SPEED', 'feet per minute'), gs = num('GROUND VELOCITY', 'knots'), clean = yes('L:C17_DCLT'), gps = yes('GPS DRIVES NAV1');
            const take = ap('TAKEOFF POWER ACTIVE'), src = gps ? 'GPS' : yes('HSI HAS LOCALIZER') ? 'LOC1' : 'VOR1';
            if (ok(pitch) && ok(bank) && !yes('PARTIAL PANEL ATTITUDE')) {
                g.save();
                g.translate(180, 104);
                g.beginPath();
                g.rect(-92, -54, 184, 211);
                g.clip();
                g.rotate(bank * D);
                g.translate(0, -pitch * 14.55);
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
                l(168, 104, 174, 104, 177, 111, 180, 105, 183, 111, 186, 104, 192, 104);
                let drift = diff(deg('GPS GROUND TRUE TRACK') - deg('PLANE HEADING DEGREES TRUE'));
                if (gs > 5 && ok(drift) && ok(vs)) {
                    let x = 180 + (yes('L:C17_HUD_Cage') ? 0 : lim(drift * 14.55, -74, 74)), y = lim(104 - (pitch + Math.atan2(vs, gs * 101.2686) / D) * 14.55, 65, 246);
                    c(x, y, 6);
                    l(x - 15, y, x - 6, y);
                    l(x + 6, y, x + 15, y);
                    l(x, y - 6, x, y - 16);
                }
                if (ap('FLIGHT DIRECTOR ACTIVE')) {
                    let v = deg('AUTOPILOT FLIGHT DIRECTOR PITCH'), u = deg('AUTOPILOT FLIGHT DIRECTOR BANK');
                    if (ok(v) && ok(u)) {
                        let x = 180 + lim(diff(bank - u) * 2, -44, 44), y = 104 + lim((v - pitch) * 3, -42, 90);
                        l(x - 22, y, x + 22, y);
                        l(x, y - 14, x, y + 14);
                    }
                }
            }
            else
                t('ATT', 180, 104, 14);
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
            if (ok(alt) && (radio || !yes('PARTIAL PANEL ALTIMETER'))) {
                t(Math.round(alt / 10) * 10, 232, 116, 13);
                if (!clean) {
                    for (let i = Math.floor(alt / 100) * 100 - 1000; i <= alt + 1000; i += 100) {
                        let y = 124 + (alt - i) * 0.052;
                        if (y < 70 || y > 176)
                            continue;
                        l(299, y, i % 500 ? 303 : 307, y);
                        if (!(i % 500))
                            t(i, 310, y, 8, 'left');
                    }
                    c(292, 124, 5);
                    let v = feet('AUTOPILOT ALTITUDE LOCK VAR');
                    if (!radio && ok(v))
                        bug(292, lim(124 + (alt - v) * 0.052, 62, 183), 1);
                }
            }
            else
                t('ALT', 232, 116);
            if (ok(vs) && !yes('PARTIAL PANEL VERTICAL VELOCITY'))
                t(Math.round(vs / 10) * 10, 232, 129, 10);
            if (ok(ra) && ra <= 2500)
                t('RA ' + Math.max(0, Math.round(ra)), 335, 205, 9, 'right');
            if (radio)
                t('RA', 232, 103);
            if (ok(hdg) && !yes('PARTIAL PANEL HEADING')) {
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
            if (clean)
                return;
            if (!gps && yes('HSI GSI NEEDLE VALID')) {
                const deviation = num('HSI GSI NEEDLE');
                if (ok(deviation)) {
                    for (const i of [-2, -1, 1, 2])
                        c(256, 124 + i * 16, 1.7);
                    l(251, 124, 261, 124);
                    const y = 124 + lim(deviation / 127, -1.1, 1.1) * 32;
                    l(252, y, 256, y - 4, 260, y, 256, y + 4, 252, y);
                }
            }
            if (gps ? yes('GPS IS ACTIVE WAY POINT') : yes('NAV HAS NAV:1')) {
                for (let i of [-2, -1, 1, 2])
                    c(180 + i * 20, 276, 2);
                b(178, 273, 4, 6);
                let x = 180 + lim(num('HSI CDI NEEDLE') / 127, -1.1, 1.1) * 40;
                if (ok(x))
                    l(x - 4, 276, x, 272, x + 4, 276, x, 280, x - 4, 276);
                let d = gps
                    ? num('GPS WP DISTANCE', 'nautical miles')
                    : yes('NAV HAS DME:1')
                        ? num('NAV DME:1', 'nautical miles')
                        : null;
                if (ok(d))
                    t('D' + d.toFixed(1), 106, 291);
            }
            t(src, 106, 280);
            let lat = ap('HEADING LOCK') ? 'HDG' : ap('NAV1 LOCK') ? src : take ? 'TAKE OFF' : '';
            if (ap('GLIDESLOPE ARM') && !ap('GLIDESLOPE ACTIVE'))
                t('GS ARM', 303, 60);
            if (lat) {
                t(lat, 53, 282);
                l(28, 288, 78, 288);
                t(src, 53, 295);
            }
            let vert = take
                ? 'TAKE OFF'
                : ap('GLIDESLOPE ACTIVE')
                    ? 'G/S'
                    : ap('ALTITUDE LOCK')
                        ? 'ALT'
                        : ap('VERTICAL HOLD')
                            ? num('L:RR17_D1_5_VSTATE') === 2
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
            });
            a[i].style.visibility = 'visible';
            a[1 - i].style.visibility = 'hidden';
            this.face = i;
            this.rrLast = now;
            this.rrFrames = (this.rrFrames || 0) + 1;
        }
    }
    registerInstrument('legacy-hud-element', Hud);

})();
