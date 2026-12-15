'use strict';
const assert = require('node:assert/strict');

// The panel is the only producer. Any OFF or second click invalidates a pending request.
// With no executed FMS plan the original NAV toggle remains available to radio navigation.
module.exports = function lnav(g, xml) {
  const block =
    /(<NODE_ID>BUTTON_LNAV<\/NODE_ID>\s*<TOOLTIPID>LNAV<\/TOOLTIPID>\s*<LEFT_SINGLE_CODE>)[\s\S]*?(<\/LEFT_SINGLE_CODE>)/g;
  assert.equal((xml.match(block) || []).length, 1, 'Missing or duplicate LNAV control');
  const code = `
            (A:AUTOPILOT APPROACH HOLD,bool) (A:AUTOPILOT GLIDESLOPE ARM,bool) or (A:AUTOPILOT GLIDESLOPE ACTIVE,bool) or ! if{
              (A:AUTOPILOT NAV1 LOCK,bool) if{
                0 (&gt;L:RR17_LNAV_WANT,number)
                1 (&gt;K:AP_NAV1_HOLD_OFF)
              } els{
                (L:RR17_D1_5_STATE,number) 2 == if{
                  (L:RR17_LNAV_WANT,number) ! (&gt;L:RR17_LNAV_WANT,number)
                  (E:SIMULATION TIME,seconds) (&gt;L:RR17_LNAV_TIME,number)
                  (L:RR17_LNAV_PRESS,number) 1 + 65536 % (&gt;L:RR17_LNAV_PRESS,number)
                } els{
                  1 (&gt;K:AP_NAV1_HOLD)
                }
              }
            }
          `;
  return { g, xml: xml.replace(block, (_, before, after) => before + code + after) };
};
