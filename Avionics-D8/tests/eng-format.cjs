'use strict';
const assert = require('node:assert/strict');
const { rrSystems, rrEngineClock } = require('./load-ts.cjs')('mfd/Systems');
const green = '#40ff56', yellow = '#ffdc38', cyan = '#33f6ff', red = '#ff5050';
const mode = 'L:C17_THR_MODE', target = 'L:C17_ENG_SET_EPR';
const lever = 'GENERAL ENG THROTTLE LEVER POSITION:', epr = 'TURB ENG PRESSURE RATIO:';
const flow = 'TURB ENG FUEL FLOW PPH:', egt = 'GENERAL ENG EXHAUST GAS TEMPERATURE:';
const reverse = 'TURB ENG REVERSE NOZZLE PERCENT:', seconds = 'E:ABSOLUTE TIME';
function page(signals, state = {}, format = 3) {
  const labels = [], lines = [], tapes = [], drums = [];
  let start, end, stack = 0;
  const g = {
    save() { stack++; }, restore() { stack--; },
    beginPath() { start = end = null; }, strokeRect() {}, arc() {},
    rect(...args) { drums.push(args); }, clip() {},
    moveTo(x,y) { start = [x,y]; }, lineTo(x,y) { end = [x,y]; },
    stroke() { if (end) lines.push([this.strokeStyle,...start,...end]); },
    fillRect(x,y,w,h) { tapes.push([this.fillStyle,x,y,w,h]); },
    fillText(s,x,y) { labels.push([s,x,y,this.fillStyle]); },
  };
  rrSystems(g, format, key => signals[key] ?? null, state);
  assert.equal(stack,0);
  return {
    labels,lines,tapes,drums,
    has: (name,c) => labels.some(([s,,,color]) => s===name && (c===undefined || color===c)),
  };
}
// Mock the photographed MAX rating, preserving each transducer's extra precision.
const example = { [mode]:4, [target]:1.44 };
[1.4409,1.438,1.441,1.444].forEach((v,i) => {
  example[epr+(i+1)] = v;
  example[lever+(i+1)] = 100;
  example[flow+(i+1)] = 14825;
});
const screen = page(example,{seconds:200,thrAt:162});
assert(screen.has('LIMIT   1.44') && screen.has('RATING  1.44',cyan));
assert(screen.has('MAX THR TIME REM 04:22',cyan));
assert(screen.has('59300',green));
assert.deepEqual(screen.tapes.map(t=>t[0]),[yellow,green,yellow,yellow]);
const tips = screen.lines.filter(([c]) => c===cyan);
assert.equal(tips.length,8);
assert.deepEqual(tips.map(t=>t[3]), [115,115,274,274,526,526,685,685]);
assert(tips.every(t=>Math.abs(t[4]-375)<1e-6));
// Missing flow is blank. At the halfway point, digits roll through a clipped window.
assert(!page({...example,[flow+4]:null}).labels.some(t=>t[2]===117));
const rolling = page({...example,[flow+4]:14875,[epr+4]:1.445});
assert(rolling.drums.some(t=>t[1]===97));
assert(rolling.drums.some(t=>t[1]===629));
const drt = page({...example,[mode]:1,[target]:1.35});
assert(drt.has('LIMIT   1.70') && drt.has('RATING  1.35') && drt.has('R',cyan));
assert(drt.tapes.every(t=>t[0]===green));
const high = page({...example,'INDICATED ALTITUDE':17001,[target]:1.7});
assert(high.has('LIMIT   1.60') && !high.has('R'));
const rev = page({...example,[reverse+2]:50,[reverse+3]:100});
assert(rev.has('N1') && rev.has('UNLK',yellow) && rev.has('REV',cyan));
assert(!rev.has('L') && !rev.has('R'));
for (const [temp,c] of [[199,null],[200,green],[651,yellow],[751,red]]) {
  const frame = page({'BRAKE LEFT TEMPERATURE':temp+273.15,'BRAKE RIGHT TEMPERATURE':400});
  assert.equal(frame.has('BRAKE '+temp+'\u00b0C',c || undefined),!!c);
}
assert(page({'L:RR17_BRAKE_RIGHT_6_K':1024.15}).has('BRAKE 751\u00b0C',red));
const state = {};
function advance(t, signals, format) {
  const read = k=>k===seconds ? t : signals[k]??null;
  rrEngineClock(read,state,format===3 || format===4);
  if (format===3 || format===4) return page(signals,state,format);
}
const hot = {[lever+1]:96,[egt+2]:626};
advance(200,hot,1);
assert(advance(238,hot,3).has('MAX THR TIME REM 04:22',cyan));
assert(advance(238,hot,4).has('TIME REM 04:22',green));
assert(advance(500,hot,4).has('TIME REM 00:00',green));
assert(advance(501,hot,3).has('TIME OVER 00:01',yellow));
assert(advance(800,hot,4).has('TIME OVER 05:00',red));
assert(advance(2000,hot,3).has('MAX THR TIME OVER 15:00',cyan));
advance(2001,{[lever+1]:94,[egt+2]:625},2);
assert.equal(state.thrAt,undefined);
assert.equal(state.egtAt,undefined);
advance(2200,hot,5);
assert(advance(100,hot,4).has('MAX THR TIME REM 05:00',cyan));
advance(101,{...hot,[reverse+1]:100},6);
assert.equal(state.thrAt,undefined);
advance(102,{[lever+1]:100,'TURB ENG N1:1':0},1);
assert.equal(state.thrAt,undefined);
console.log('OFFLINE ONLY - Fig 1-36 engine limits, tapes, demand chevrons, counters, brakes and cross-page timers');
