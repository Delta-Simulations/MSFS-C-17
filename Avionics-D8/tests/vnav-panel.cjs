'use strict';
// Run the actual VNAV LEFT_SINGLE_CODE against the same sim values read by
// the staged D5 gauge, then let the normal request consumer process it.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vnav = require('../source/vnav.cjs');
const xml = fs.readFileSync(path.join(__dirname, '../overlay/SimObjects/Airplanes/C17/model/C17INT.xml'), 'utf8');
assert.equal(vnav({}, xml).xml, xml);
assert.throws(() => vnav({}, xml + xml));
const code = xml.split('<NODE_ID>BUTTON_VNAV</NODE_ID>')[1]
  .split('<LEFT_SINGLE_CODE>')[1].split('</LEFT_SINGLE_CODE>')[0];
assert(!/K:|AP_VNAV_|XMLVAR_VNAV/.test(code));
function press(vars) {
  let enabled = true;
  const stack = [];
  for (const word of code.match(/\([^)]*\)|\S+/g)) {
    if (word === 'if{') enabled = stack.pop();
    else if (word === 'els{') enabled = !enabled;
    else if (!enabled || word === '}') continue;
    else if (word.startsWith('(&gt;')) vars[word.slice(5).split(',')[0]] = stack.pop();
    else if (word.startsWith('(')) stack.push(vars[word.slice(1).split(',')[0]] ?? 0);
    else if (Number.isFinite(+word)) stack.push(+word);
    else {
      const b = stack.pop(), a = stack.pop();
      assert(['==', '+', '%'].includes(word));
      stack.push(word === '==' ? a === b : word === '+' ? a + b : a % b);
    }
  }
  assert.equal(stack.length, 0);
}

module.exports = async function checkPanel(h, vars) {
  const p = 'L:RR17_D1_5_';
  const empty = {};
  press(empty);
  assert.equal(empty[p + 'VNOTICE'], 1);
  assert.equal(empty['L:RR17_VNAV_PRESS'], undefined);
  const tap = async () => { press(vars); await h.d6.poll(); };
  assert.equal(vars[p + 'STATE'], 2);
  assert.equal(vars[p + 'SERIALHI'] * 1e6 + vars[p + 'SERIAL'], h.lastSerial);
  press(vars);
  vars['E:SIMULATION TIME'] += 2;
  await h.d6.poll();
  assert(!h.d6.vertical.active());
  press(vars);
  vars['L:RR17_VNAV_SERIAL']++;
  await h.d6.poll();
  assert.equal(vars[p + 'VNOTICE'], 15);
  press(vars);
  await tap();
  assert(!h.d6.vertical.active());
  vars['AUTOPILOT GLIDESLOPE ARM'] = 1;
  await tap();
  assert.equal(vars[p + 'VNOTICE'], 5);
  vars['AUTOPILOT GLIDESLOPE ARM'] = 0;
  vars['AUTOPILOT ALTITUDE LOCK VAR'] = 8000;
  await tap();
  assert.equal(vars[p + 'VNOTICE'], 7);
  assert(!vars['K:AP_PANEL_VS_ON']);
  vars['AUTOPILOT ALTITUDE LOCK VAR'] = 5000;
  h.d6.step(Date.now());
  await tap();
  assert.equal(vars[p + 'VSTATE'], 1);
  assert.equal(vars['K:AP_PANEL_VS_ON'], 1);
  vars['AUTOPILOT VERTICAL HOLD'] = 1;
  const now = Date.now();
  h.d6.step(now);
  const rate = vars['K:AP_VS_VAR_SET_ENGLISH'];
  assert(rate < 0);
  assert.equal(vars[p + 'VSTATE'], 1);
  vars['AUTOPILOT VERTICAL HOLD VAR'] = rate;
  h.d6.step(now + 300);
  assert.equal(vars[p + 'VSTATE'], 2);
  await tap();
  assert(!h.d6.vertical.active());
  assert.equal(vars[p + 'VSTATE'], 0);
  assert.equal(vars[p + 'VNOTICE'], 14);
  assert.equal(vars['K:AP_VS_VAR_SET_ENGLISH'], 0);
  assert.equal(vars['AUTOPILOT NAV1 LOCK'], 1);
  assert.equal(vars['AUTOPILOT MASTER'], 1);
  vars['AUTOPILOT VERTICAL HOLD'] = 0;
  vars['AUTOPILOT VERTICAL HOLD VAR'] = 0;
  delete vars['K:AP_PANEL_VS_ON'];
  delete vars['K:AP_VS_VAR_SET_ENGLISH'];
  console.log('OFFLINE ONLY - VNAV panel guarded, armed, confirmed', rate, 'ft/min to 5000 ft, canceled');
};
