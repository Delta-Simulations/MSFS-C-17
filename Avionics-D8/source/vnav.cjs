'use strict';
const assert = require('node:assert/strict');

// Send one press to the same FMS that handles the CDU. Snapshot the route
// before advancing the counter, so a click cannot engage a replacement plan.
module.exports = function vnav(g, xml) {
  const pattern = /(<NODE_ID>BUTTON_VNAV<\/NODE_ID>\s*<TOOLTIPID>VNAV<\/TOOLTIPID>\s*<LEFT_SINGLE_CODE>)[\s\S]*?(<\/LEFT_SINGLE_CODE>)/g;
  assert.equal(xml.match(pattern)?.length, 1, 'Missing or duplicate VNAV control');
  const code = [
    '',
    '            (E:SIMULATION TIME,seconds) (&gt;L:RR17_VNAV_TIME,number)',
    '            (L:RR17_D1_5_STATE,number) 2 == if{',
    '              (L:RR17_D1_5_SERIALHI,number) (&gt;L:RR17_VNAV_SERIALHI,number)',
    '              (L:RR17_D1_5_SERIAL,number) (&gt;L:RR17_VNAV_SERIAL,number)',
    '              0 (&gt;L:RR17_D1_5_VNOTICE,number)',
    '              (L:RR17_VNAV_PRESS,number) 1 + 65536 % (&gt;L:RR17_VNAV_PRESS,number)',
    '            } els{',
    '              1 (&gt;L:RR17_D1_5_VNOTICE,number)',
    '            }',
    '          ',
  ].join(xml.includes('\r\n') ? '\r\n' : '\n');
  return { g, xml: xml.replace(pattern, (_, before, after) => before + code + after) };
};
