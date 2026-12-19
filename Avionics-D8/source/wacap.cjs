'use strict';
const assert = require('node:assert/strict');

// This function is embedded only in the owner's local READOUT. Read every
// hook before combining values, so switching one lamp cannot reorder hooks.
function rr17WacapInputs(useSimVar) {
  const flag = (key) => {
    const value = useSimVar('A:' + key, 'Bool')[0];
    return value === true || value === 1;
  };
  const deployed = (key) => {
    const value = useSimVar('A:SPOILERS ' + key + ' POSITION', 'percent over 100')[0];
    return Number.isFinite(value) && value > 0 && value <= 1;
  };
  const park = flag('BRAKE PARKING POSITION');
  const handle = deployed('HANDLE');
  const left = deployed('LEFT');
  const right = deployed('RIGHT');
  // Delta's four landing and two taxi circuits can be switched separately.
  const landing = [flag('LIGHT LANDING')];
  const taxi = [flag('LIGHT TAXI')];
  for (let i = 1; i <= 4; i++) landing.push(flag('LIGHT LANDING ON:' + i));
  for (let i = 1; i <= 2; i++) taxi.push(flag('LIGHT TAXI ON:' + i));
  return {
    Park_brake: park,
    // One wing's spoileron can deflect for roll alone.
    Speed_brake: handle || (left && right),
    Landing_light: landing.some(Boolean),
    Taxi_light: taxi.some(Boolean),
  };
}

// Keep the original list and dedicated warning window. A new caution
// returns its column to the top. Cancel overscroll so the next UP click
// responds even after repeated presses against the end of the list.
function rr17WacapScroll(react, messages, requested, limit, setScroll) {
  const ids = messages.map(message => message.id);
  const previous = react.useRef([]);
  const reset = ids.some(id => previous.current.indexOf(id) < 0);
  const pos = reset || !Number.isFinite(requested) ? 0 : Math.max(0, Math.min(Math.trunc(requested), limit));
  react.useEffect(() => {
    previous.current = ids;
    if (requested !== pos) setScroll(pos);
  }, [ids.join(','), requested, pos]);
  return pos;
}

function wacap(html) {
  const marker = '/* RR17 WACAP inputs */';
  if (html.includes(marker)) return html;
  const nl = html.includes('\r\n') ? '\r\n' : '\n';
  function edit(name, change) {
    const anchor = 'const ' + name + ' = ';
    const start = html.indexOf(anchor);
    const end = html.indexOf('\n\t};', start);
    assert(start >= 0 && start === html.lastIndexOf(anchor) && end > start, 'Unexpected READOUT ' + name);
    const updated = change(html.slice(start, end));
    html = html.slice(0, start) + updated + html.slice(end);
  }
  function once(part, pattern, replacement) {
    const matches = part.match(pattern);
    assert.equal(matches?.length, 1, 'Unexpected READOUT WACAP structure for ' + pattern);
    return part.replace(pattern, () => replacement);
  }
  edit('WACAP', (part) => {
    const bindings = /const \[Park_brake\][^;\r\n]*;\s*const \[Speed_brake\][^;\r\n]*;\s*const \[Landing_light\][^;\r\n]*;\s*const \[Taxi_light\][^;\r\n]*;/g;
    const code = [marker, String(rr17WacapInputs).replace(/\r?\n/g, nl),
      'const { Park_brake, Speed_brake, Landing_light, Taxi_light } = rr17WacapInputs(useSimVar);'].join(nl);
    part = once(part, bindings, code);
    // A transfer between tanks can change the imbalance at constant total fuel.
    part = once(part, /SlatDisable\]\);/g, 'SlatDisable, Fuel_Delta]);');
    // Reserve the top, third and seventh lines for the three fixed advisories.
    // Leave their slots empty when the respective switches are off.
    return once(part, /609 \+ index \* 13/g,
      '609 + ({ 1: 0, 5: 2, 2: 6, 4: 3, 8: 4, 6: 7, 7: 8 })[message.id] * 21');
  });
  edit('WACAP_Right', (part) => {
    part = once(part, /Para_R,\s*MAIN_PWR,\s*MAIN_PWR\]\);/g,
      'Para_R, MAIN_PWR, OilPressEng3, OilPressEng4]);');
    // Accommodate both literal Unicode and legacy control-code arrows.
    return part.replace(/children:\s*['"][\x19\u2193]['"]/g, 'children: "\\u2193"');
  });
  for (const side of ['L', 'R']) {
    edit(side === 'L' ? 'WACAP_Left' : 'WACAP_Right', part => {
      const scroll = 'Scroll_' + side;
      part = once(part, /let \[Scroll_[LR]\]/g, 'let [' + scroll + ', rrSetScroll]');
      // Nine lines per side, leaving the center advisory and red warning
      // areas unchanged. Both arrows indicate actual travel remaining.
      part = once(part, /const maxMessages = 14;/g, 'const maxMessages = 9;');
      part = once(part, /609 \+ index \* 13/g, '609 + index * 21');
      part = once(part, /const clampedScroll_L = Math.min\(Scroll_[LR], maxScroll\);/g,
        String(rr17WacapScroll).replace(/\r?\n/g, nl) + nl +
        'const clampedScroll_L = rr17WacapScroll(react, visibleMessages, ' + scroll + ', maxScroll, rrSetScroll);');
      part = once(part, /children: "\\u2191"/g, 'children: clampedScroll_L > 0 ? "\\u2191" : ""');
      part = once(part, /children: "\\u2193"/g, 'children: clampedScroll_L < maxScroll ? "\\u2193" : ""');
      for (const n of side === 'L' ? [1, 2] : [3, 4]) {
        part = once(part, new RegExp('A:General Eng' + n + ' oil pressure', 'g'), 'A:GENERAL ENG OIL PRESSURE:' + n);
        part = once(part, new RegExp('OilPressEng' + n + ' > 70', 'g'), 'OilPressEng' + n + ' >= 70');
      }
      return part;
    });
  }
  return html;
}
module.exports = wacap;
module.exports.inputs = rr17WacapInputs;
module.exports.scroll = rr17WacapScroll;
