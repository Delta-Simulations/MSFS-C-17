'use strict';
// Playback reference for simulated traces. flight.cjs evaluates the aircraft
// gauge itself, including payload changes, native visibility and cancellation.
module.exports=function releaseClock(t,slowRoll) {
  if(slowRoll) {
    const rate=slowRoll===true ? 12 : slowRoll;
    const frame=t<38/rate ? t*rate : 38+(t-38/rate)*24;
    return {RR17_AD_RUNNING:+(frame<=530),RR17_AD_DEBITED:+(frame>=48),
      RR17_AD_FRAME:Math.min(530,frame)};
  }
  return {RR17_AD_RUNNING:+(t<22.84),RR17_AD_DEBITED:+(t>=2.75),
    RR17_AD_FRAME:Math.min(530,t*24-9*Math.min(2,Math.max(0,t-1/3)))};
};
