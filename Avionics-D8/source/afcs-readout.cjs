'use strict';
const assert = require('node:assert/strict');

// This function is also emitted into the local READOUT gauge. Keep it self-contained.
// The five windows share the original 1024px texture, Digital font and dimming mode.
function rr17AfcsWindows({
  jsxRuntime, AFCS_Color, AP_API, IAS_SPD, MACH_SPD, AT_MODE, AT_CMMD_MODE,
  AP_HDG, HDG_LOCK, AP_VertSpd, VS_HOLD, AP_ALT,
}) {
  const digits = [];
  const text = (x, y, fontSize, children, textAnchor = 'end') => {
    const props = { x, y, fontSize, textAnchor, children, className: 'FrontPNL',
      fill: AFCS_Color ? '#C6C6C6' : '#00EE00' };
    digits.push(jsxRuntime.jsx('text', props, digits.length));
  };
  const on = (v) => v === 1 || v === true;
  const off = (v) => v === 0 || v === false;
  const inRange = (v, min, max) => Number.isFinite(v) && v >= min && v <= max;

  // The approach-path knob supplies tenths. Its window is only 49 px wide.
  const angle = inRange(AP_API, 0, 10) ? AP_API.toFixed(1) : '---';
  text(38, 555, angle.length > 3 ? 23 : 30, angle, 'middle');

  let speed = '---';
  if (on(AT_MODE) && inRange(MACH_SPD, 0.005, 9.99)) speed = (Math.round(MACH_SPD * 100) / 100).toFixed(2);
  if (off(AT_MODE) && inRange(IAS_SPD, 1, 999)) speed = String(Math.round(IAS_SPD));
  const command = on(AT_CMMD_MODE) ? 'PCH' : off(AT_CMMD_MODE) ? 'THR' : '';
  text(152, 555, speed.length > 3 ? 35 : 40, speed + command, 'middle');

  // Delta has no separate bug-set flag. Keep a preselected heading visible,
  // treating zero as unset until heading hold confirms a north target.
  const set = inRange(AP_HDG, 0, 360) && (AP_HDG !== 0 || on(HDG_LOCK));
  const heading = set ? ('00' + (Math.round(AP_HDG) % 360)).slice(-3) + 'M' : '---';
  text(292, 555, 40, heading, 'middle');

  // The small digits are the lower three places, even on a two-digit target.
  // Blank leading places use Delta's paired strokes. A missing target dashes out.
  const split = (x, value, signed) => {
    const n = Number.isFinite(value) ? Math.round(value / 5) * 5 : NaN;
    if (!inRange(n, signed ? -99999 : -9999, 99999)) {
      text(x, 555, 40, '--');
      text(x + 40, 549, 27, '---');
      return;
    }
    if (signed && n !== 0) text(x - 42, 553, 30, n < 0 ? '-' : '+');
    const magnitude = Math.abs(n) < 100 ? ('00' + Math.abs(n)).slice(-3) : String(Math.abs(n));
    const upper = (!signed && n < 0 ? '-' : '') + magnitude.slice(0, -3);
    for (let i = upper.length; i < 2; i++) {
      text(x - 2 - i * 20, 552, 27, '-');
      text(x - 2 - i * 20, 563, 27, '-');
    }
    if (upper) text(x, 555, 40, upper);
    text(x + 40, 549, 27, magnitude.slice(-3));
  };
  split(448, on(VS_HOLD) ? AP_VertSpd : NaN, true);
  split(578, AP_ALT, false);
  return jsxRuntime.jsxs('g', { children: digits });
}

function unique(s, marker) {
  const pos = s.indexOf(marker);
  assert(pos >= 0 && pos === s.lastIndexOf(marker), 'Unexpected Delta READOUT layout at ' + marker);
  return pos;
}

module.exports = function afcsReadout(html) {
  const start = unique(html, 'const Ap_Disp = ');
  const end = unique(html, 'const WACAP_Left = ');
  assert(start < end && !html.includes('rr17AfcsWindows'), 'Incompatible or repeated AFCS READOUT');
  let body = html.slice(start, end);
  const replace = (first, next, value) => {
    const a = unique(body, first), b = unique(body, next);
    assert(a < b && !/\b(?:use\w+|react\.\w+)\s*\(/.test(body.slice(a, b)), 'Unexpected READOUT hook');
    body = body.slice(0, a) + value + body.slice(b);
  };

  // Keep the original subscriptions in order and pass their unrounded values.
  // Only the two mode flags are new, both unconditional after the last old hook.
  replace('const Disp_AT_CMMD = ', 'let [AP_HDG]', '');
  replace('AP_HDG = Math.round(', 'let [Fuel_Disp_Mode]', '');
  replace('AP_API = Math.round(', 'let [AFCS_Color]', '');
  replace('AP_ALT = Math.round(', 'let [AP_VertSpd]', '');
  replace('const AP_VS_SIGN = ', 'let [Landing_Alt_P]', '');
  const hook = unique(body, 'let [Landing_Alt_CP]');
  const at = unique(body, 'return /*#__PURE__*/jsxRuntime.jsxs("g",');
  assert(hook < at);
  body = body.slice(0, at) +
    "const [HDG_LOCK] = useSimVar('A:AUTOPILOT HEADING LOCK', 'bool');\n" +
    "const [VS_HOLD] = useSimVar('A:AUTOPILOT VERTICAL HOLD', 'bool');\n" + body.slice(at);

  const marker = (x, y) => {
    const tag = new RegExp('jsxRuntime\\.jsx\\("text", \\{\\s*x: ' + x + ',\\s*y: ' + y + ',', 'g');
    const matches = body.match(tag);
    assert(matches && matches.length === 1, 'Unexpected AFCS window at ' + x);
    return matches[0];
  };
  replace(marker(64, 555), marker(265, 735),
    'rr17AfcsWindows({ jsxRuntime, AFCS_Color, AP_API, IAS_SPD, MACH_SPD, AT_MODE, AT_CMMD_MODE, ' +
    'AP_HDG, HDG_LOCK, AP_VertSpd, VS_HOLD, AP_ALT }), ');
  return html.slice(0, start) + rr17AfcsWindows.toString() + '\n' + body + html.slice(end);
};
module.exports.windows = rr17AfcsWindows;
