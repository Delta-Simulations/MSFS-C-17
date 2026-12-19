'use strict';
const assert = require('node:assert/strict');
const { rrSystems } = require('./load-ts.cjs')('mfd/Systems');

function render(mode, signals, state = {}) {
  const text = [],
    rects = [],
    strokes = [], fills = [], outlines = [];
  let path = [];
  const g = {
    fillText(value, x, y) {
      text.push({ value, x, y, color: this.fillStyle, align: this.textAlign, font: this.font });
    },
    beginPath() { path = []; },
    moveTo(x, y) { path.push(['move', x, y]); },
    lineTo(x, y) { path.push(['line', x, y]); },
    arc(x, y, r, start, end) { path.push(['arc', x, y, r, start, end]); },
    stroke() { strokes.push({ path, color: this.strokeStyle }); },
    fillRect(x, y, width, height) {
      rects.push([x, y, width, height]);
      fills.push([x, y, width, height, this.fillStyle]);
    },
    strokeRect(x, y, width, height) {
      outlines.push([x, y, width, height, this.strokeStyle]);
    },
  };
  for (const op of [
    'save',
    'restore',
    'bezierCurveTo',
    'translate',
    'rotate',
  ])
    g[op] = () => {};
  const requests = [];
  rrSystems(g, mode, (key, unit) => {
    requests.push([key, unit]);
    return signals[key] ?? null;
  }, state);
  return {
    rects, fills, outlines,
    requests,
    text,
    strokes,
    at: (y) => text.filter((t) => t.y === y).map((t) => t.value),
    labels: text.map((t) => t.value),
  };
}

const white = '#f2f7ff', green = '#40ff56', yellow = '#ffdc38', red = '#ff5050', muted = '#abb8c4';
const cfg = render(6, {
  'FLAPS HANDLE INDEX': 3,
  'GEAR LEFT POSITION': 100,
  'GEAR RIGHT POSITION': 0,
  'GEAR CENTER POSITION': 100,
  'BRAKE LEFT POSITION': 0,
  'BRAKE RIGHT POSITION': 63,
  'BRAKE PARKING POSITION': 1,
});
function noReadings(frame) {
  assert(!frame.labels.some(t => t.includes('NOT BUILT')));
  for (const y of [651, 713]) {
    const readings = frame.text.filter(t => t.y === y && t.value !== '?');
    assert.equal(readings.length, 6);
    assert(readings.every(t => t.value === '---' && t.color === muted));
  }
  assert.deepEqual(frame.at(682), []);
}
noReadings(cfg);
assert(cfg.labels.includes('GEAR'));
const leftTemp = 'BRAKE LEFT TEMPERATURE', rightTemp = 'BRAKE RIGHT TEMPERATURE';
const celsius = String.fromCharCode(176) + 'C';
function brakes(left, right) {
  return render(6, {
    [leftTemp]: left,
    [rightTemp]: right,
    'GEAR LEFT POSITION': 100,
    'GEAR RIGHT POSITION': 100,
    'GEAR CENTER POSITION': 100,
  });
}
const hot = brakes(290.8, 611.4);
assert.deepEqual(hot.requests.filter(([key]) => key.endsWith(' TEMPERATURE')), [
  [leftTemp, 'kelvin'], [rightTemp, 'kelvin'],
]);
const row = y => hot.text.filter(t => t.y === y).map(t => [t.x, t.value, t.color]);
assert.deepEqual(row(607), [[229, 'BRAKE TEMP ' + celsius, white], [571, 'BRAKE TEMP ' + celsius, white]]);
assert.deepEqual(row(682), [[229, 'L 18\u00b0', green], [571, 'R 338\u00b0', green]]);
for (const [left, right, lc, rc] of [[650, 651, green, yellow], [750, 751, yellow, red], [-110, 1050, green, red]]) {
  const output = brakes(273.15 + left, 273.15 + right);
  assert.deepEqual(output.text.filter(t => t.y === 682).map(t => [t.value, t.color]),
    [['L ' + Math.max(-99, left) + '\u00b0', lc], ['R ' + Math.min(999, right) + '\u00b0', rc]]);
}
// Install-time profileBytes supplies this flag to all four 2020 MFD scripts.
const host = {};
const rel = 'html_ui/Pages/VCockpit/Instruments/C17/RR17_D1/MFD1.js';
const marker = require('../source/profile.cjs').profileBytes('2020', rel, Buffer.alloc(0));
require('node:vm').runInNewContext(marker.toString(), { window: host });
global.window = host;
try {
  const legacy = brakes(290.8, 611.4);
  noReadings(legacy);
  assert(!legacy.requests.some(([key]) => key.endsWith(' TEMPERATURE')));
} finally {
  delete global.window;
}
assert.deepEqual(brakes(273.15, undefined).at(682), ['L 0\u00b0']);
assert.deepEqual(brakes(0, 258.15).at(682), ['R -15\u00b0']);
for (const invalid of [undefined, null, 0, NaN, Infinity, -10, 1, 9999, '321']) {
  const missing = brakes(invalid, invalid);
  noReadings(missing);
}

assert(!cfg.labels.some(value => /PEDAL|PARK BRAKE|HANDLE/.test(value)));
assert(!cfg.requests.some(([key]) => /^BRAKE .* POSITION/.test(key)));
assert(!cfg.labels.includes('FLAPS FULL'));
assert.deepEqual(cfg.at(454), ['FLAPS 1/2']);
assert.deepEqual(cfg.at(488), ['INDEX ---']);
for(const v of [-1,0,1,68,100,101,NaN]) assert.deepEqual(render(6,{'L:RR17_FLAP_INDEX':v}).at(488),['INDEX '+(v>=0&&v<=100?v:'---')]);
assert.deepEqual(cfg.at(555), ['GEAR']);
assert.deepEqual(cfg.at(68), ['NL', 'NR']);
assert.deepEqual(cfg.at(97), ['10', '0', '10']);
for (const label of ['RUD TRIM', 'STAB', 'AIL', 'NU', 'ND', 'RWD', 'LWD']) {
  assert(cfg.text.some(t => t.value === label && t.color === white));
}
assert.deepEqual([95, 170, 195].map(y => cfg.at(y)[0]), ['15', '0', '5']);
assert.deepEqual([314, 364, 414].map(y => cfg.at(y)[0]), ['10', '0', '10']);
const outline = cfg.strokes.find(s => s.path.length > 15);
assert.equal(outline.color, muted);
for (const [x, y] of [[309, 150], [491, 150], [393, 365], [407, 365], [117, 353], [683, 353]]) {
  assert(outline.path.some(p => p[1] === x && p[2] === y));
}

// Local coordinates include the rudder's quarter-turn transform.
// A small input below the bar's minimum pixel height must still get a full
// range bracket. Returning to neutral or losing the sample clears it.
const surfaces = [
  ['ELEVATOR DEFLECTION PCT', 310, 148, 74, -32],
  ['ELEVATOR DEFLECTION PCT', 420, 148, 74, -32],
  ['RUDDER DEFLECTION PCT', 0, 0, 108, -33],
  ['AILERON LEFT DEFLECTION PCT', 144, 372, 78, 34],
  ['AILERON RIGHT DEFLECTION PCT', 582, 372, 78, -34],
  ['SPOILERS LEFT POSITION', 228, 363, 126, -32],
  ['SPOILERS RIGHT POSITION', 450, 363, 126, -32],
  ['TRAILING EDGE FLAPS LEFT PERCENT', 234, 381, 114, 34],
  ['TRAILING EDGE FLAPS RIGHT PERCENT', 456, 381, 114, 34],
];
function hasStroke(page, x, y, u, v) {
  return page.strokes.some(({color, path: [a,b]}) => color === muted && b &&
    a[1] === x && a[2] === y && b[1] === u && b[2] === v);
}
const neutralInputs = Object.fromEntries(surfaces.map(([key]) => [key, 0]));
for (const [name, x, y, width, travel] of surfaces) {
  const reversible = name.includes('DEFLECTION');
  for (const value of [null, NaN, 0, 1, 1.24, 1.25, 35, 50, 100, ...(reversible ? [-1, -100] : []), 0]) {
    const page = render(6, {...neutralInputs, 'FLAPS HANDLE INDEX': 5, [name]: value});
    for (const [key, left, base, span, range] of surfaces) {
      for (const direction of [-1, 1]) {
        const end = base + direction * range;
        const visible = key === name && Math.sign(value) === direction &&
          (!name.startsWith('TRAILING') || value >= 1.25);
        for (const [u, step] of [[left - 3, 7], [left + span - 1, -7]]) {
          assert.equal(hasStroke(page, u, base, u, end), visible, key + ' travel');
          assert.equal(hasStroke(page, u, end, u + step, end), visible, key + ' cap');
        }
      }
    }
    if (Number.isFinite(value)) {
      const mark = page.fills.find(([u,v]) => x === u && y === v);
      if (value === 0 || (name.startsWith('TRAILING') && value < 1.25)) {
        assert.equal(mark, undefined);
        continue;
      }
      assert.equal(mark[4], green);
      assert.equal(mark[3], (value < 0 ? -1 : 1) * Math.sign(travel) *
        Math.max(3, Math.abs(value * travel / 100)));
    }
  }
}

// The nose and two columns of main gear are independent. No implied wheel data.
const gear = page => page.fills.filter(([x,y]) => y > 560);
assert.deepEqual(gear(hot), [
  [383, 583, 34, 34, green],
  [354, 631, 40, 40, green], [354, 693, 40, 40, green],
  [406, 631, 40, 40, green], [406, 693, 40, 40, green],
]);
assert.deepEqual(gear(cfg), gear(hot).slice(0, 3));
const partial = render(6, { 'GEAR LEFT POSITION': 0, 'GEAR CENTER POSITION': 1000, 'GEAR RIGHT POSITION': 53 });
assert.deepEqual(gear(partial), [[406, 631, 40, 40, red], [406, 693, 40, 40, red]]);
assert.deepEqual(partial.at(600), ['?']);

function configFlaps(handle, left, right) {
  return render(6, {
    'FLAPS HANDLE INDEX': handle, 'L:RR17_FLAP_INDEX': 68,
    'TRAILING EDGE FLAPS LEFT PERCENT': left,
    'TRAILING EDGE FLAPS RIGHT PERCENT': right,
    'LEADING EDGE FLAPS LEFT PERCENT': 100,
    'LEADING EDGE FLAPS RIGHT PERCENT': 100,
    'AILERON LEFT DEFLECTION PCT': 25,
    'AILERON RIGHT DEFLECTION PCT': 25,
    'SPOILERS LEFT POSITION': 0,
    'SPOILERS RIGHT POSITION': 0,
  });
}
for (let n = 0; n <= 5; n++) {
  const extension = configFlaps(n, n * 20, n * 20);
  const label = ['UP', 'UP', '1/2', '1/2', '3/4', 'FULL'][n];
  assert.deepEqual(extension.at(454), ['FLAPS ' + label]);
  assert.deepEqual(extension.at(488), ['INDEX 68']);
}
const moving = configFlaps(5, 60, 60);
assert.deepEqual(moving.at(454), ['FLAPS FULL']);
assert.deepEqual(moving.at(458), ['L 24\u00b0', 'R 24\u00b0']);
assert.deepEqual(moving.at(488), ['INDEX 68']);
assert.deepEqual(moving.outlines, []);
assert.deepEqual(moving.fills.filter(r => r[1] === 381), [234, 291, 456, 513].map(x => [x, 381, 53, 20.4, green]));
assert.deepEqual(moving.fills.filter(r => r[1] === 372), [[144, 372, 74, 8.5, green], [582, 372, 74, -8.5, green]]);
assert.deepEqual(moving.fills.filter(r => r[1] === 512),
  [202, 237, 272, 307, 464, 499, 534, 569].map(x => [x, 512, 29, 20, green]));
const slats = render(6, {'LEADING EDGE FLAPS LEFT PERCENT': 0, 'LEADING EDGE FLAPS RIGHT PERCENT': 50});
assert.deepEqual(slats.outlines, [464, 499, 534, 569].map(x => [x, 512, 29, 20, green]));
assert.deepEqual(slats.fills.filter(r => r[1] === 512), []);
assert.deepEqual(configFlaps(5, 80, 100).at(458), ['L 32\u00b0', 'R 40\u00b0']);
assert.deepEqual(configFlaps(5, NaN, 100).at(458), ['L ---', 'R 40\u00b0']);
assert.deepEqual(configFlaps(5, 99.9, 100).at(458), ['L 40\u00b0', 'R 40\u00b0']);
assert.deepEqual(configFlaps(9, 101, -5).at(454), ['FLAPS ---']);
assert.equal(configFlaps(9, 101, -5).outlines.length, 0);

// Normal ENG is an independent EPR scale with one total FF readout.
const cyan = '#33f6ff', centers = [126, 285, 515, 674];
const eprSignals = {
  'L:C17_ENG_SET_EPR': 1.7, 'L:C17_THR_MODE': 4,
  'TURB ENG PRESSURE RATIO:1': 1, 'TURB ENG PRESSURE RATIO:2': 1.4,
  'TURB ENG PRESSURE RATIO:3': 1.95, 'TURB ENG PRESSURE RATIO:4': 0,
  'TURB ENG FUEL FLOW PPH:1': 4000, 'TURB ENG FUEL FLOW PPH:2': 4010,
  'TURB ENG FUEL FLOW PPH:3': 4020, 'TURB ENG FUEL FLOW PPH:4': 4030,
  'TURB ENG REVERSE NOZZLE PERCENT:1': 50, 'TURB ENG REVERSE NOZZLE PERCENT:2': 100,
  'TURB ENG REVERSE NOZZLE PERCENT:3': 0, 'TURB ENG REVERSE NOZZLE PERCENT:4': 150,
};
const epr = render(3, eprSignals);
assert.deepEqual(epr.outlines.filter(r => r[1] === 211), centers.map(x => [x - 11, 211, 22, 400, white]));
assert.deepEqual(epr.fills, [[118, 551, 16, 60, green],[277, 391, 16, 220, green],[507, 211, 16, 400, green]]);
assert(epr.labels.includes('N1'));
for (const [ratios, colors] of [
  [[1.69,1.695,1.4,1.6], [green,green,green,green]],
  [[1.70,1.69,1.71,1.6], [green,green,yellow,green]],
  [[1.7,1.7,1.7,1.7], [green,green,green,green]],
  [[1.7,1.6,1.7,1.5], [green,green,green,green]],
]) {
  const signals = { 'L:C17_ENG_SET_EPR':1.7, 'L:C17_THR_MODE':4 };
  ratios.forEach((v,i) => signals['TURB ENG PRESSURE RATIO:' + (i+1)] = v);
  const tapes = render(3,signals);
  assert.deepEqual(tapes.fills.map(t=>t[4]),colors);
  assert.deepEqual(tapes.text.filter(t=>t.y===646 && t.x!==400).map(t=>t.color),colors);
  assert(!tapes.labels.includes('N1'));
  assert(tapes.labels.includes('R') && tapes.labels.includes('L'));
  assert.deepEqual(tapes.strokes.filter(s => s.path[0][2]===271 && s.color!==white).map(s=>s.color),[yellow,yellow]);
}
assert.deepEqual(epr.at(117), ['16100']);
assert.deepEqual(epr.text.filter(t => t.y === 92).map(t => [t.x,t.value]), [[126,'UNLK'],[285,'REV']]);
for (const label of ['RATING  1.70', 'MAX']) assert(epr.text.some(t => t.value === label && t.color === cyan));
for (let n = 9; n <= 18; n++) {
  const y = 591 - (n-9)*40;
  assert(epr.text.some(t => t.x === 400 && t.y === y && t.value === (n === 9 ? '.9' : (n/10).toFixed(1))));
  const ticks = epr.strokes.filter(({path:[a,b],color}) => b && a[2] === y && b[2] === y && color === white);
  assert.equal(ticks.length,4);
}
const dark = render(3, { 'L:C17_THR_MODE':4 });
assert.deepEqual(dark.at(117), []);
assert(!dark.labels.some(v => ['UNLK','REV','MAX'].includes(v)));
assert.equal(dark.fills.length, 0);
for (const [i,label] of ['MAN','DRT','MCT','INT','MAX'].entries()) {
  const mode = render(3, {'L:C17_THR_MODE':i,'L:C17_ENG_SET_EPR':1.7});
  assert(mode.text.some(t => t.value === label && t.color === cyan));
}

{
  const mode = 3;
  const signals = {
    'L:C17_ENG_SET_EPR': 1.6,
    'L:AP N1 rating display': 1.35,
    'TURB ENG N1:1': 100, 'GENERAL ENG THROTTLE LEVER POSITION:1': 100,
    'GENERAL ENG EXHAUST GAS TEMPERATURE:2': 661,
  };
  const state = { seconds: 200 };
  const shown = render(mode, signals, state);
  assert(shown.labels.includes('RATING  1.60'));
  assert(shown.labels.includes('MAX EGT  661°C'));
  state.seconds += 61;
  assert(render(mode, signals, state).labels.includes('MAX THR TIME REM 03:59'));
  signals['L:C17_ENG_SET_EPR'] = 0;
  assert(render(mode, signals).labels.includes('RATING  1.35'));
  assert(render(mode, {}).labels.includes('***'));
}
// Expanded ENG. The four physical columns and the centre stack stay in
// place even if individual senders are missing or a reverser is stowed.
const expandedSignals = {
  'L:C17_ENG_SET_EPR': 1.6,
  'L:AP N1 rating display': 1.35,
  'TURB ENG N1:1': 83.6,
  'TURB ENG N1:2': 100.6,
  'TURB ENG N1:3': 14.7,
  'GENERAL ENG STARTER ACTIVE:3': 1,
  'TURB ENG N2:1': 93.6,
  'TURB ENG N2:2': 100.1,
  'TURB ENG N2:3': 53.9,
  'GENERAL ENG EXHAUST GAS TEMPERATURE:1': 482,
  'GENERAL ENG EXHAUST GAS TEMPERATURE:2': 630,
  'GENERAL ENG EXHAUST GAS TEMPERATURE:3': 495,
  'TURB ENG PRESSURE RATIO:1': 1.29,
  'TURB ENG PRESSURE RATIO:2': 1.71,
  'TURB ENG FUEL FLOW PPH:1': 4131,
  'TURB ENG REVERSE NOZZLE PERCENT:1': 0,
  'TURB ENG REVERSE NOZZLE PERCENT:2': 80,
  'TURB ENG REVERSE NOZZLE PERCENT:3': 100,
};
const clock = {seconds: 200};
const expanded = render(4, expandedSignals, clock);
const values = (page, y) => page.text.filter(t => t.y === y && t.x !== 400 && t.value !== '');
const centerLabels = [
  [182,'EPR'], [232,'N1'], [258,'%'], [284,'RPM'], [398,'N2'], [424,'%'], [450,'RPM'],
  [578,'EGT'], [604,celsius], [693,'FF'], [720,'PPH'],
];
const empty = render(4, {});
const deg = Math.PI / 180;
const close = (a,b) => Math.abs(a-b) < 1e-6;
const needles = (page,x,y) => page.strokes.filter(({path:[a]}) => a[0]==='move' && a[1]===x && a[2]===y);
for (const page of [expanded,empty]) {
  const labels = page.text.filter(t => t.x === 400 && t.y >= 182).sort((a,b)=>a.y-b.y);
  assert.deepEqual(labels.map(t=>[t.y,t.value]), centerLabels);
  assert(labels.every(t=>t.color===white && t.align==='center'));
  assert(!page.text.some(t=>t.color===green && /^[1-4]$/.test(t.value)));
  assert(!page.labels.some(t=>/ELAPSED|---|NOT SET/.test(t)));
  assert(!page.strokes.some(({path:[a,b]})=>b && Math.abs(b[1]-a[1])>700 && a[2]===b[2]));
  for (const x of centers) for (const y of [268,434,600]) {
    const arcs = page.strokes.filter(({path:[p]})=>p[0]==='arc' && p[1]===x && p[2]===y);
    assert.equal(arcs.length,1);
    assert.equal(arcs[0].color,white);
    const [, , , radius, start, end] = arcs[0].path[0];
    assert.equal(radius,66);
    assert(close(start,158*deg) && close(end,313*deg));
    // Exclude ticks inside the arc, while permitting the small outer marks.
    const marks = page.strokes.filter(({path:[a,b]}) =>
      b && a[0]==='move' && Math.hypot(a[1]-x,a[2]-y)>1 && Math.hypot(a[1]-x,a[2]-y)<74);
    assert(marks.length > 0);
    for(const {path:[a,b]} of marks) {
      assert(close(Math.hypot(a[1]-x,a[2]-y),64));
      assert(close(Math.hypot(b[1]-x,b[2]-y),74));
    }
    assert.equal(needles(empty,x,y).length,0);
  }
}
assert(empty.text.some(t=>t.value.trim()==='RATING' && t.color===cyan));
assert(!empty.labels.some(s=>/UNLK|REV|MAX EGT/.test(s)));
assert(!empty.text.some(t=>t.y>=182 && t.x!==400 && t.value.trim()));
assert.deepEqual(expanded.text.filter(t=>['UNLK','REV'].includes(t.value)).map(t=>[t.x,t.y,t.value,t.color]),
  [[285,60,'UNLK',yellow],[515,60,'REV',cyan]]);
const unlocked = render(4, Object.fromEntries([1,2,3,4].map(i=>['TURB ENG REVERSE NOZZLE PERCENT:'+i,42])));
assert.deepEqual(unlocked.text.filter(t=>t.value==='UNLK' && t.color===yellow && t.y===60).map(t=>t.x), centers);
assert(unlocked.labels.includes('LIMIT') && !unlocked.labels.some(t=>t.includes('1.70')));
const fullHeader = render(4, {...expandedSignals, 'TURB ENG REVERSE NOZZLE PERCENT:1':42,
  'TURB ENG REVERSE NOZZLE PERCENT:4':100, 'GENERAL ENG EXHAUST GAS TEMPERATURE:4':661});
// Allow for the stroke and the full text height on either side of the header.
const caps = fullHeader.strokes.map(s=>s.path[0]).filter(p=>p[0]==='arc' && p[2]<110);
assert.equal(caps.length,8);
for (const [,x,y,r] of caps) {
  assert(y-r-2 >= 16, 'Reverser clipped at top of glass');
  for (const t of fullHeader.text.filter(t=>/^(LIMIT|MAX EGT|RATING)/.test(t.value))) {
    const top = t.y-parseFloat(t.font.split(' ')[1])/2;
    assert(top-(y+r+2) >= 12, 'Header touches the reverser at '+x);
  }
}
assert(expanded.text.some(t=>t.value==='LIMIT' && t.color===white));
assert(expanded.text.some(t=>/^RATING\s+1\.60$/.test(t.value) && t.color===cyan));
const mirror = render(4,{...expandedSignals,'L:C17_ENG_SET_EPR':0});
assert(mirror.text.some(t=>/^RATING\s+1\.35$/.test(t.value) && t.color===cyan));
assert.deepEqual(values(expanded,182).map(t=>[t.x,t.value,t.color]), [[126,'1.29',white],[285,'1.71',white]]);
assert.deepEqual(values(expanded,706).map(t=>[t.x,t.value,t.color]), [[126,'4130',white]]);
for (const [y, readings, colors] of [
  [268, ['83.6','100.6','14.7'], [white,red,yellow]],
  [434, ['93.6','100.1','53.9'], [white,red,yellow]],
  [600, ['482','630','495'], [white,yellow,red]],
]) {
  const row = values(expanded,y+29);
  assert.deepEqual(row.map(t=>t.value),readings);
  assert.deepEqual(row.map(t=>t.color),colors);
  assert.deepEqual(row.map(t=>t.x),centers.slice(0,3).map(x=>x+12));
  for (const [i,x] of centers.entries()) {
    const scale = y === 600 ? 720 : 110;
    const angle = value => (158 + 155*value/scale)*deg;
    const limit = angle(y===268 ? 100.5 : y===434 ? 100 : i===2 ? 495 : 655);
    assert(expanded.strokes.some(({color,path:[,tip]})=>color===red && tip &&
      close(tip[1],x+74*Math.cos(limit)) && close(tip[2],y+74*Math.sin(limit))));
    const pointers=needles(expanded,x,y);
    assert.deepEqual(pointers.map(s=>s.color),i===3 ? [] : [colors[i]]);
    if(i===3) continue;
    const [,u,v]=pointers[0].path[1], a=angle(Number(readings[i]));
    assert(close(u,x+63*Math.cos(a)) && close(v,y+63*Math.sin(a)));
  }
}
// A real zero is meaningful for a stopped engine. A missing sender is not.
const stopped = render(4,{
  'TURB ENG N1:1':0, 'TURB ENG N2:1':0, 'GENERAL ENG EXHAUST GAS TEMPERATURE:1':0,
  'TURB ENG FUEL FLOW PPH:1':0, 'TURB ENG PRESSURE RATIO:1':0,
  'TURB ENG N1:2':NaN, 'TURB ENG N2:2':Infinity, 'TURB ENG REVERSE NOZZLE PERCENT:2':-1,
});
for (const [y,reading] of [[297,'0.0'],[463,'0.0'],[629,'0'],[706,'0']]) {
  assert.deepEqual(values(stopped,y).map(t=>t.value),[reading]);
}
assert.deepEqual(values(stopped,182),[]);
assert(!stopped.labels.some(s=>/UNLK|REV|MAX EGT/.test(s)));
const belowLimit = render(4,{'GENERAL ENG EXHAUST GAS TEMPERATURE:1':625});
assert(!belowLimit.labels.some(s=>s.includes('MAX EGT')));
clock.seconds += 61;
const overLimit = render(4,{...expandedSignals,'GENERAL ENG EXHAUST GAS TEMPERATURE:2':661},clock);
assert(overLimit.text.some(t=>/^MAX EGT\s+661/.test(t.value) && t.value.endsWith(celsius) && t.color===red));
assert(overLimit.labels.includes('TIME REM 03:59'));
// Check text bounds, including the clearance between the header and EPR.
for (const page of [expanded,empty,overLimit,unlocked,fullHeader]) {
  const bounds = [];
  for (const t of page.text) {
    if (!t.value.trim()) continue;
    const size = parseFloat(t.font.split(' ')[1]);
    const width = t.value.length * size * 0.64;
    const l = t.x - (t.align === 'right' ? width : t.align === 'left' ? 0 : width / 2);
    const r = l+width, top=t.y-size/2, bottom=t.y+size/2;
    assert(l>=0 && r<=800 && top>=0 && bottom<=760,t.value);
    for(const a of bounds)
      assert(l>=a.r || r<=a.l || top>=a.bottom || bottom<=a.top, t.value+' overlaps '+a.value);
    bounds.push({l,r,top,bottom,value:t.value});
  }
}

const oil = render(5, {
  'GENERAL ENG OIL PRESSURE:1': 135,
  'GENERAL ENG OIL TEMPERATURE:1': 155,
  'GENERAL ENG OIL LEAKED PERCENT:1': 0,
  'GENERAL ENG OIL LEAKED PERCENT:2': 100,
  'GENERAL ENG FUEL USED SINCE START:1': 1210,
});
assert.deepEqual(oil.at(249), ['135', '---', '---', '---']);
assert.deepEqual(oil.at(415), ['155', '---', '---', '---']);
assert.deepEqual(oil.at(581), ['23*', '0*', '---', '---']);
assert.deepEqual(oil.at(688), ['1210', '---', '---', '---']);
assert(oil.labels.includes('* DELTA EST'));
assert(!render(5, {}).labels.includes('* DELTA EST'));
for(const y of [218,384,550]) {
  const arcs = oil.strokes.filter(({path:[p]})=>p[0]==='arc' && p[2]===y);
  assert.deepEqual(arcs.map(({path:[p]})=>p[1]), centers);
  assert(arcs.every(({path:[p],color}) => color === white && p[5] > p[4] && p[5]-p[4] < Math.PI));
  const needles = oil.strokes.filter(({path:[p]})=>p[0]==='move' && p[2]===y && centers.includes(p[1]));
  assert.deepEqual(needles.map(({path:[p]})=>p[1]), y===550 ? [126,285] : [126]);
}
assert.deepEqual(oil.text.filter(t=>t.x===400).map(t=>t.value),
  ['ENGINE OIL','PRESS','PSI','TEMP',celsius,'QTY','QTS','FUEL','USED']);
console.log('OFFLINE ONLY - EPR, reversers, engine dials and limits, oil, CFG surfaces, brake support and gear');
