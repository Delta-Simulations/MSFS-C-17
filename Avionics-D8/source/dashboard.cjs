'use strict';
const assert = require('node:assert/strict');
const dashboardMaterials = require('./dashboard-materials.cjs');

// Give the printed legends their own dimmers, independent of the white
// floodlights, LCD brightness and the CDU keypad minimum.
module.exports = function dashboard(g, xml) {
  // These independent controls used to give the same tooltip in both directions.
  const display = /<NODE_ID>Knob_Center_DISP_PWR<\/NODE_ID>[\s\S]*?<\/UseTemplate>/g;
  assert.equal(xml.match(display)?.length, 1);
  xml = xml.replace(display, block => {
    assert(block.includes('(L:C17_AFCS_DISP_BACKLIGHT, percent)'));
    const labeled = block.replaceAll('AFCS PNL BACKLIGHT', 'AFCS DISP BACKLIGHT');
    assert.equal(labeled.match(/AFCS DISP BACKLIGHT/g)?.length, 2);
    return labeled;
  });
  const groups = dashboardMaterials(g);
  const nl = xml.includes('\r\n') ? '\r\n' : '\n';
  const tag = 'RR17_DASH_';
  const blocks = ['<!-- RR17 dashboard lettering -->'];
  const ids = new Set();
  for (const [knob, nodes] of Object.entries(groups)) {
    const input = '(L:C17_' + knob + '_PNL_BACKLIGHT, percent)';
    assert(xml.includes('<ANIM_CODE>' + input + '</ANIM_CODE>'), 'Missing panel dimmer ' + knob);
    for (const node of nodes) {
      const id = tag + knob + '_' + node.replace(/\W/g, '_');
      assert(!ids.has(id), 'Duplicate dashboard binding ' + id);
      ids.add(id);
      blocks.push(
        '<Component ID="' + id + '" Node="' + node + '">',
        '  <UseTemplate Name="ASOBO_GT_Material_Emissive_Code">',
        '    <EMISSIVE_CODE>' + input + ' 0 max 100 min 100 / (A:CIRCUIT ON:65,bool) *</EMISSIVE_CODE>',
        '    <DONT_OVERRIDE_BASE_EMISSIVE>True</DONT_OVERRIDE_BASE_EMISSIVE>',
        '  </UseTemplate>',
        '</Component>'
      );
    }
  }
  blocks.push('<!-- /RR17 dashboard lettering -->', '');
  const block = blocks.join(nl);
  const anchor = /<Component ID="INTERIOR_LIGHTING"\s*>/g;
  assert.equal(xml.match(anchor)?.length, 1, 'Expected one lighting section');

  // Moving both right-hand labels to the new bindings empties that one
  // legacy clip. Leave other clips in place for the remaining instruments.
  const old = /<Animation name="COPILOT_PNL_BACKLIGHT" guid="810b6411-b622-412f-ab10-699ce4af556d" [^>]*\/>\s*<PartInfo>\s*<Name>COPILOT_PNL_BACKLIGHT<\/Name>\s*<Materials>\s*<Emissive>\s*<Parameter>\s*<Code>\(L:C17_COPILOT_PNL_BACKLIGHT, percent\) 200 \/ \(A:CIRCUIT ON:65,bool\) \*<\/Code>\s*<\/Parameter>\s*<\/Emissive>\s*<\/Materials>\s*<\/PartInfo>\r?\n/g;
  assert(!g.animations.some((a) => a.name === 'CoPILOT_PNL_BACKLIGHT'));
  assert((xml.match(old) || []).length <= 1);
  xml = xml.replace(old, '');
  assert(!xml.includes('<Name>COPILOT_PNL_BACKLIGHT</Name>'), 'Unexpected copilot dimmer');
  const rest = xml.replace(block, '');
  assert(!rest.includes(tag) && !rest.includes('RR17 dashboard lettering'), 'Conflicting dash lighting');
  if (xml === rest) xml = xml.replace(anchor, (text) => block + text);
  return { g, xml };
};
