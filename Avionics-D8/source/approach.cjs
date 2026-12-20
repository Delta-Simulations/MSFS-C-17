'use strict';
const assert = require('node:assert/strict');

// Only the FMS may decide whether a requested RNAV glidepath can be flown.
// Keep routing presses to it while armed or tracking, even after a validity loss.
module.exports = function approach(g, xml) {
  const block =
    /(<NODE_ID>BUTTON_APPR<\/NODE_ID>\s*<TOOLTIPID>APPROACH<\/TOOLTIPID>\s*<LEFT_SINGLE_CODE>)[\s\S]*?(<\/LEFT_SINGLE_CODE>)/g;
  assert.equal((xml.match(block) || []).length, 1, 'Missing or duplicate approach control');
  const code = `
            (L:RR17_D1_5_GP_RNAV,number) 1 ==
            (L:RR17_D1_5_GP_STATE,number) 1 == or
            (L:RR17_D1_5_GP_STATE,number) 2 == or
            (A:GPS DRIVES NAV1,bool) and
            (A:AUTOPILOT APPROACH HOLD,bool)
            (A:AUTOPILOT GLIDESLOPE ARM,bool) or
            (A:AUTOPILOT GLIDESLOPE ACTIVE,bool) or ! and if{
              (E:SIMULATION TIME,seconds) (&gt;L:RR17_GP_TIME,number)
              (L:RR17_GP_PRESS,number) 1 + 65536 % (&gt;L:RR17_GP_PRESS,number)
            } els{
              (L:RR17_D1_5_ILS_PLAN,number) 1 ==
              (A:GPS DRIVES NAV1,bool)
              (L:RR17_D1_5_ILS_STATUS,number) 1 == or and
              (A:AUTOPILOT APPROACH HOLD,bool)
              (A:AUTOPILOT APPROACH ARM,bool) or
              (A:AUTOPILOT GLIDESLOPE ARM,bool) or
              (A:AUTOPILOT GLIDESLOPE ACTIVE,bool) or ! and if{
                (E:SIMULATION TIME,seconds) (&gt;L:RR17_ILS_TIME,number)
                (L:RR17_D1_5_SERIALHI,number) (&gt;L:RR17_ILS_SERIALHI,number)
                (L:RR17_D1_5_SERIAL,number) (&gt;L:RR17_ILS_SERIAL,number)
                (L:RR17_CAT_II,bool) (&gt;L:RR17_ILS_CAT,number)
                (L:RR17_D1_5_LEG,number) (&gt;L:RR17_ILS_LEG,number)
                (L:RR17_ILS_PRESS,number) 1 + 65536 % (&gt;L:RR17_ILS_PRESS,number)
              } els{
                (K:AP_APR_HOLD) ! (&gt;K:AP_APR_HOLD)
              }
            }
          `;
  return { g, xml: xml.replace(block, (_, before, after) => before + code + after) };
};
