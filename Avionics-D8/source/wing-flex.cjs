'use strict';
const assert = require('node:assert/strict');

// Keep Delta's two exterior clips, native per-wing load inputs and lag.
// Adjust only the displayed frame. At 80% the two positive slopes meet,
// leaving room for values above 100% without hitting the stop until 154%.
module.exports = function wingFlex(xml) {
  const compact = s => s.replace(/>\s+/g, '>').replace(/\s+</g, '<').replace(/\s+/g, ' ');
  const parts = xml.match(/<PartInfo>[\s\S]*?<\/PartInfo>/g) || [];
  for (const [name, index, guid] of [
    ['l_wing_flex', 1, '29b17cb1-6891-41c3-b88a-112c2bd91d5f'],
    ['r_wing_flex', 2, '4b8c8dca-b810-4c3c-98e5-576757872749'],
  ]) {
    const declaration = '<Animation name="' + name + '" guid="' + guid +
      '" length="100" type="Sim" typeParam="AutoPlay" />';
    assert(xml.includes(declaration) && xml.split(name).length === 3, 'Unexpected clip ' + name);
    const part = parts.find(p => p.includes('<Name>' + name + '</Name>'));
    assert(part, 'Missing PartInfo ' + name);
    const input = '(A:WING FLEX PCT:' + index + ', percent)';
    const stockUp = input + ' 0.33 * 50 +';
    const stockDown = input + ' 0.5 * 50 +';
    const up = input + ' 0.44 * ' + input + ' 0.2 * 19.2 + min 50 + 100 min';
    const down = stockDown + ' 0 max';
    const expected = (rise, fall) => '<PartInfo><Name>' + name +
      '</Name><AnimLength>100</AnimLength><Lag>70</Lag><Animation><Parameter><Code>' +
      input + ' 0 &gt; if{ ' + rise + ' } els{ ' + fall +
      ' }</Code></Parameter></Animation></PartInfo>';
    const normalized = compact(part);
    if (normalized === expected(up, down)) continue;
    assert.equal(normalized, expected(stockUp, stockDown), 'Unexpected wing flex driver ' + name);
    const patched = part.replace(stockUp, up).replace(stockDown, down);
    assert.equal(compact(patched), expected(up, down), 'Unexpected code spacing ' + name);
    xml = xml.replace(part, patched);
  }
  return xml;
};
