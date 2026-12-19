import type { SimRead } from '../shared/Types';
import { reference, altitudeDisplay, altitudeValue } from '../shared/FlightDisplay';
import { ilsDisplay } from '../shared/Ils';

function draw(g: CanvasRenderingContext2D, read: SimRead, surface: object) {
  const num = (k, u = 'number') => read(k, u),
    yes = (k) => !!num(k, 'bool'),
    deg = (k) => num(k, 'degrees'),
    feet = (k) => num(k, 'feet'),
    ap = (k) => yes('AUTOPILOT ' + k);
  const ok = Number.isFinite,
    lim = (v, a, b) => Math.max(a, Math.min(b, v)),
    D = Math.PI / 180,
    diff = (x) => (((x % 360) + 540) % 360) - 180;
  g.clearRect(0, 0, 1170, 1280);
  if (!yes('CIRCUIT ON:81') || (yes('L:C17_HUD_DISABLE') && yes('L:RR17_HUD_CP_STOW')) || !num('L:C17_HUD_CNTRL', 'enum')) return;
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
      for (let j = 2; j < p.length; j += 2) g.lineTo(p[j], p[j + 1]);
      g.stroke();
    }
    function t(v, x, y, s = 9, a: CanvasTextAlign = 'center') {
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
      for (const [x,y] of [[34,180],[180,151],[326,180]]) {
        l(x-12,y,x+12,y); l(x,y-12,x,y+12);
      }
    }
    if (yes('L:C17_HUD_TEST')) {
      l(15, 34, 45, 4, 315, 4, 345, 34, 345, 326, 315, 356, 45, 356, 15, 326, 15, 34);
      for (let r = 25; r <= 150; r += 25) c(180, 180, r);
      l(15, 180, 345, 180);
      l(180, 5, 180, 355);
      t('HUD TEST', 180, 16, 12);
      return;
    }
    const ref = reference(read, 'P');
    const alt = altitudeDisplay(read, 'P', surface);
    const ils = ilsDisplay(read);
    const pitch = deg('PLANE PITCH DEGREES'),
      bank = deg('PLANE BANK DEGREES'),
      hdg = ref.heading,
      ias = num('AIRSPEED INDICATED', 'knots');
    const vs = num('VERTICAL SPEED', 'feet per minute'),
      gs = num('GROUND VELOCITY', 'knots'),
      clean = yes('L:C17_DCLT'),
      gps = yes('GPS DRIVES NAV1');
    const take = ap('TAKEOFF POWER ACTIVE'),
      src = gps ? 'GPS' : (ils.localizer ? 'LOC' : 'VOR') + ils.rx;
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
          if (!a || Math.abs(pitch + a) > 14 || (a % 5 && Math.abs(a) > 10)) continue;
          let y = -a * 14.55,
            out = a % 5 ? 63 : 70;
          for (let d of [-1, 1]) {
            if (a < 0) g.setLineDash([7, 4]);
            l(d * 24, y, d * out, y);
            g.setLineDash([]);
            l(d * out, y, d * out, y + Math.sign(a) * 5);
            if (!(a % 5)) t(Math.abs(a), d * (out + 8), y, 8);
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
        let u = Math.sin(a * D),
          v = -Math.cos(a * D),
          r = a % 10 ? 71 : 74;
        l(68 * u, 68 * v, r * u, r * v);
      }
      l(-4, -77, 4, -77, 0, -69, -4, -77);
      g.rotate(lim(bank, -30, 30) * D);
      l(0, -67, -4, -56, 4, -56, 0, -67);
      g.restore();
      let drift = diff(deg('GPS GROUND TRUE TRACK') - deg('PLANE HEADING DEGREES TRUE'));
      if (hasHeading && gs > 5 && ok(drift) && ok(vs)) {
        let x = 180 + (yes('L:C17_HUD_Cage') ? 0 : lim(drift * 14.55, -74, 74)),
          y = lim(104 - (pitch + Math.atan2(vs, gs * 101.2686) / D) * 14.55, 65, 246);
        c(x, y, 6);
        l(x - 15, y, x - 6, y);
        l(x + 6, y, x + 15, y);
        l(x, y - 6, x, y - 16);
      }
      if (ap('FLIGHT DIRECTOR ACTIVE:1')) {
        let v = deg('AUTOPILOT FLIGHT DIRECTOR PITCH'),
          u = deg('AUTOPILOT FLIGHT DIRECTOR BANK');
        if (ok(v) && ok(u)) {
          let x = 180 + lim(diff(bank - u) * 2, -44, 44),
            y = 104 + lim((v - pitch) * 3, -42, 90);
          l(x - 22, y, x + 22, y);
          l(x, y - 14, x, y + 14);
        }
      }
    } else if (!ref.noTaxi) t('ATT', 180, 86, 12);
    // The fixed aircraft reference remains visible without valid attitude.
    l(168, 104, 174, 104, 177, 111, 180, 105, 183, 111, 186, 104, 192, 104);
    if (ref.noTaxi) t('DO NOT TAXI', 180, 88, 14);
    if (ref.disagree) t('HEADING', 180, 263, 14);

    if (ok(ias) && !yes('PARTIAL PANEL AIRSPEED')) {
      t(Math.round(ias), 145, 116, 13);
      if (!clean) {
        for (let i = Math.max(0, Math.floor(ias / 5) * 5 - 40); i <= ias + 40; i += 5) {
          let y = 124 + (i - ias) * 1.3;
          if (y < 74 || y > 175) continue;
          l(i % 20 ? 57 : 52, y, 61, y);
          if (!(i % 20)) t(i, 48, y, 9, 'right');
        }
        c(67, 124, 5);
        let v = num('AUTOPILOT AIRSPEED HOLD VAR', 'knots');
        if (v > 0 && !ap('MACH HOLD')) bug(68, lim(124 + (v - ias) * 1.3, 68, 183), -1);
      }
    } else t('IAS', 145, 116);
    if (ok(alt.primary)) {
      t(altitudeValue(alt.primary), 228, 116, 13);
      if (!clean) {
        const scale = 0.26;
        alt.ticks(200, (value, shift, major) => {
          const y = 124 + shift * scale;
          l(299, y, major ? 307 : 303, y);
          if (major) t(value, 310, y, 8, 'left');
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
    } else t('ALT', 228, 116);
    if (ok(vs) && !yes('PARTIAL PANEL VERTICAL VELOCITY')) t(Math.round(vs / 10) * 10, 232, 129, 10);
    if (!alt.radar && ok(alt.ra) && alt.ra <= 2500) t('RA ' + altitudeValue(alt.ra), 335, 205, 9, 'right');
    if (alt.radar) t('RA', 228, 103);
    if (alt.target) t(alt.label + '   ' + alt.target + alt.suffix, 336, 254, 10, 'right');
    if (alt.callout) t(alt.callout, 180, 211, 12);
    if (hasHeading) {
      for (let i = Math.ceil((hdg - 24) / 5) * 5; i <= hdg + 24; i += 5) {
        let x = 180 + (i - hdg) * 3.8;
        l(x, i % 10 ? 303 : 298, x, 309);
        if (!(i % 10)) t(('0' + (((i + 360) % 360) / 10 || 36)).slice(-2), x, 319, 10);
      }
      l(175, 285, 185, 285, 180, 297, 175, 285);
      t('M', 283, 318);
      let h = deg('AUTOPILOT HEADING LOCK DIR');
      if (ok(h)) b(175 + lim(diff(h - hdg), -24, 24) * 3.8, 296, 10, 6);
    }
    if (ils.category) t(ils.category, 303, 18, 10);
    const notice = ils.issue || ils.notice;
    if (notice) t(notice, 180, 256, 10);
    if (ref.noTaxi) {
      for (let i = -2; i <= 2; i++) c(180 + 20 * i, 276, 2);
    }
    if (clean) return;
    const hasGs = ils.localizer && yes('NAV HAS GLIDE SLOPE:' + ils.rx);
    if (hasGs) {
      const deviation = num('NAV GSI:' + ils.rx);
      if (ok(deviation)) {
        for (const i of [-2, -1, 1, 2]) c(256, 124 + i * 16, 1.7);
        l(251, 124, 261, 124);
        const y = 124 + lim(deviation / 127, -1.1, 1.1) * 32;
        l(252, y, 256, y - 4, 260, y, 256, y + 4, 252, y);
      }
    }
    if (!ref.noTaxi && (gps ? yes('GPS IS ACTIVE WAY POINT') : yes('NAV HAS NAV:' + ils.rx))) {
      for (let i of [-2, -1, 1, 2]) c(180 + i * 20, 276, 2);
      b(178, 273, 4, 6);
      const value = gps ? num('HSI CDI NEEDLE') : num('NAV CDI:' + ils.rx);
      const x = 180 + lim(value / 127, -1.1, 1.1) * 40;
      if (ok(value)) l(x - 4, 276, x, 272, x + 4, 276, x, 280, x - 4, 276);
      let d = gps
        ? num('GPS WP DISTANCE', 'nautical miles')
        : yes('NAV HAS DME:' + ils.rx)
          ? num('NAV DME:' + ils.rx, 'nautical miles')
          : null;
      if (ok(d) && d >= 0) t('D' + d.toFixed(1), 106, 291);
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
    if (ils.armed) t('LOC ARM', 53, 266);
    const gsActive = hasGs && ap('GLIDESLOPE ACTIVE');
    const gp = gps ? num('L:RR17_D1_5_GP_STATE') : 0;
    if (!gsActive) {
      if (hasGs && ap('GLIDESLOPE ARM')) t('GS ARM', 303, 60);
      else if (gp === 1) t('GP ARM', 303, 60);
      else if (num('L:RR17_D1_5_VSTATE') === 1) t('VNAV ARM', 303, 60);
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
      if (ok(h)) t('ALT ' + ('00' + Math.round(h / 100)).slice(-3), 303, 48);
    }
    if (take) t('TOGA', 106, 35);
    const mode = ap('AIRSPEED HOLD') ? 'IAS' : ap('MACH HOLD') ? 'MACH' : ap('MASTER') ? 'AP' : '';
    if (mode) {
      b(34, 28, 49, 21);
      l(34, 39, 83, 39);
      t(mode, 58, 34);
    }
  } finally {
    g.restore();
  }
}
class Hud extends BaseInstrument {
  rrTimer: number | null;
  rrLast: number;
  face: number;
  rrFrames: number;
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
        if (this.isConnected !== false) this.rrPaint();
      }, 40);
    this.rrPaint();
  }
  disconnectedCallback() {
    if (this.rrTimer != null) clearInterval(this.rrTimer);
    this.rrTimer = null;
    this.rrLast = 0;
    if (typeof super.disconnectedCallback === 'function') super.disconnectedCallback();
  }
  Update() {
    super.Update();
    this.rrPaint();
  }
  rrPaint() {
    const now = Date.now();
    if (this.rrLast && now >= this.rrLast && now - this.rrLast < 30) return;
    const a = this.querySelectorAll('canvas');
    if (a.length < 2) return;
    let i = this.face ? 0 : 1;
    const context = a[i].getContext('2d');
    if (!context) return;
    draw(
      context,
      (k, u) => {
        try {
          const n = SimVar.GetSimVarValue(k, u);
          return typeof n === 'boolean' ? +n : n;
        } catch (e) {
          return null;
        }
      },
      this
    );
    a[i].style.visibility = 'visible';
    a[1 - i].style.visibility = 'hidden';
    this.face = i;
    this.rrLast = now;
    this.rrFrames = (this.rrFrames || 0) + 1;
  }
}
registerInstrument('legacy-hud-element', Hud);
