'use strict';
const assert = require('node:assert/strict');

// Each ND button advances its own page. The D2 slot is one-based, while
// legacy MFDX readers only know one MAP format, so both MAPs report 2.
module.exports = function centerMap(g, xml) {
  for (let n = 1; n <= 4; n++) {
    const component = new RegExp(
      '<Component ID="RR17_D2_' + n + '_ND" Node="PushButton_PFD_' + n + '_2">[\\s\\S]*?</Component>',
      'g'
    );
    const hit = xml.match(component) || [];
    assert.equal(hit.length, 1, 'Missing or duplicate ND control ' + n);
    const action = /(<TOOLTIPID>ND<\/TOOLTIPID>\s*<LEFT_SINGLE_CODE>)[^<]*(<\/LEFT_SINGLE_CODE>)/g;
    assert.equal((hit[0].match(action) || []).length, 1, 'Missing or duplicate ND click action ' + n);
    const slot = 'L:RR17_D2_MFD' + n + ',number';
    const select = (page) =>
      `${page + 1} (&gt;${slot}) ${page === 11 ? 2 : page} (&gt;L:MFDX${n} mode,enum) (&gt;H:RR17_D2_${n}_${page})`;
    const code = `(P:Absolute time,seconds) 0.14 + (&gt;O:RR17_DOWN,seconds)
    (${slot}) 3 == if{ ${select(1)} } els{
      (${slot}) 2 == if{ ${select(7)} } els{
        (${slot}) 8 == if{ ${select(11)} } els{ ${select(2)} }
      }
    }`;
    xml = xml.replace(component, (s) => s.replace(action, (_, before, after) => before + code + after));
  }
  return { g, xml };
};
