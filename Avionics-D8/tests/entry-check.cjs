const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const base = path.resolve(__dirname, '../overlay/html_ui/Pages/VCockpit/Instruments/C17');
function gauge(file, expected, api = false) {
  const registrations = [];
  const context = {
    BaseInstrument: class {},
    registerInstrument: (tag) => registrations.push(tag),
    setInterval: () => 1,
  };
  context.window = context;
  vm.runInNewContext(fs.readFileSync(path.join(base, file + '.js'), 'utf8'), context, { filename: file });
  if (api) assert.equal(typeof context[expected], 'function', file);
  else assert.deepEqual(registrations, [expected], file);
}
for (const [index, tag] of ['LWR_P', 'LWR_CP', 'UPR_P', 'UPR_CP'].entries()) {
  gauge('RR_CENTER_01/' + tag, 'rr17-' + tag.toLowerCase().replace(/_/g, '-') + '-element');
  gauge('RR17_D1/MFD' + (index + 1), 'rr17-d1-mfd' + (index + 1) + '-element');
}
gauge('RR17_AUX/template', 'rr17-aux-element');
gauge('LegacyHUD/template', 'legacy-hud-element');
gauge('RR_CENTER_01/Mount', 'rr17-mount-element');
gauge('RR17_D5/core', 'rr17-d5-core-element');
gauge('RR_CENTER_01/H1Map', 'rr17OpenMap', true);
gauge('RR_CENTER_01/H1Routes', 'rr17OpenRoutes', true);
console.log('OFFLINE ONLY — 12 gauge registrations and 2 EFB entry points');
