'use strict';
// Compose a separate gauge from the owner's locally installed Delta template.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const folder = 'html_ui/Pages/VCockpit/Instruments/C17/READOUT/';
const original = folder + 'template.html';
const generated = folder + 'RR17.html';
function render(html) {
  const start = 'const RadioDisp = () => {';
  const stop = 'const StbyEngDisp = ';
  const a = html.indexOf(start);
  const b = html.indexOf(stop);
  assert(a >= 0 && a === html.lastIndexOf(start) && b > a && b === html.lastIndexOf(stop),
    'Expected a Delta 4.7.0 READOUT radio component');
  for (const marker of ['const useSimVar = ', 'jsxRuntime.jsx(RadioDisp,', '/C17/READOUT/template.js']) {
    assert(html.includes(marker), 'Incompatible READOUT. Missing ' + marker);
  }
  const component = fs.readFileSync(path.join(__dirname, 'radio-display.js'), 'utf8');
  assert(!component.toLowerCase().includes('</script'));
  let result = html.slice(0, a) + component +
    '\nconst RadioDisp = () => RR17Radio(useSimVar, jsxRuntime);\n' + html.slice(b);
  result = require('./wacap.cjs')(result);
  result = require('./afcs-readout.cjs')(result);
  result = require('./overhead.cjs').readout(result);
  // Match XML_Warnings, used by the WAP, AFCS and overhead display materials.
  // Delta's default gate is the wiper circuit. Its switch is independent.
  const gate = 'circuit: "81"';
  assert.equal(result.split(gate).length, 2, 'Unexpected READOUT power gate');
  result = result.replace(gate, 'circuit: "65"');
  result = require('./display-tester.cjs').readout(result);
  const match = /<script id="READOUT_BUNDLED_LOGIC">([\s\S]*?)<\/script>/.exec(result);
  assert(match && match[1].includes('RR17Radio(useSimVar, jsxRuntime)'));
  new vm.Script(match[1], { filename: generated });
  return Buffer.from(result);
}
module.exports = { original, generated, render };
