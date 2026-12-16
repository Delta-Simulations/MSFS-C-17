'use strict';
const assert = require('node:assert/strict');
const rr17Environment = require('./environment.cjs');
const rr17Reservoirs = require('./reservoirs.cjs');

// Embedded in the local READOUT only. Keep all subscriptions unconditional.
// Delta uses the legacy hydraulic and pneumatic models, plus four fuel tanks.
function rr17OverheadInputs(useSimVar, memory = {}) {
  const read = (name, unit) => useSimVar('A:' + name, unit)[0];
  const valid = value => Number.isFinite(value) && value >= 0;
  const on = value => value === true || value === 1;
  const missing = 'NOT BUILT';
  const integer = (value, max) => valid(value) && Math.round(value) <= max ? Math.round(value) : missing;
  const rpm = integer(read('APU PCT RPM', 'percent'), 999);
  const apu = read('APU BLEED PRESSURE RECEIVED BY ENGINE', 'psi');
  const apuBleed = on(read('BLEED AIR APU', 'Bool'));
  const sources = [[], []];
  const hyd = [], pressurePsi = [], fuel = [];
  for (let i = 1; i <= 4; i++) {
    const pressure = read('ENG HYDRAULIC PRESSURE:' + i, 'psf');
    const pounds = read('FUELSYSTEM TANK WEIGHT:' + i, 'pounds');
    const psi = read('TURB ENG BLEED AIR:' + i, 'psi');
    const enabled = on(read('BLEED AIR ENGINE:' + i, 'Bool'));
    hyd.push(valid(pressure) ? integer(pressure / 144, 9999) : missing);
    pressurePsi.push(valid(pressure) ? pressure / 144 : NaN);
    fuel.push(valid(pounds) ? integer(Math.round(pounds / 100) * 100, 99999) : missing);
    if (enabled && valid(psi)) sources[i <= 2 ? 0 : 1].push(psi);
  }
  // There is no left/right manifold sensor. Explicitly identify the highest
  // selected source pressure on each side. Never add two pressure readings.
  const supply = sources.map(side => {
    if (apuBleed && valid(apu)) side.push(apu);
    return side.length ? integer(Math.max(...side), 999) : missing;
  });
  const air = rr17Environment(useSimVar, memory, supply);
  const reservoirs = rr17Reservoirs(read, memory.hyd || (memory.hyd = {}), air.dt,
    air.cargoC, air.ambientC, pressurePsi);
  return { rpm, hyd, fuel, supply, missing, discharge: air.discharge, inlet: air.inlet,
    zones: air.zones, temp: reservoirs.temp, qty: reservoirs.qty };
}

function rr17OverheadText(value, size, source) {
  if (value === 'NOT BUILT' || source) {
    const label = value === 'NOT BUILT' ? value : 'SRC ' + value;
    return { children: label, fill: '#00EE00', style: {
      fontFamily: 'monospace', fontSize: label === 'NOT BUILT' ? 9 : 13,
    }, dy: -6 };
  }
  return { className: 'OHPNL', fontSize: size, fill: '#00EE00', children: value };
}

function once(s, re, fn) {
  assert.equal(s.match(re)?.length, 1, 'Unexpected Delta overhead anchor ' + re);
  return s.replace(re, fn);
}

function readout(html) {
  const marker = '/* RR17 overhead inputs */';
  if (html.includes(marker)) return html;
  const start = html.indexOf('const Ap_Disp = ');
  const end = html.indexOf('\n\t};', start);
  assert(start >= 0 && start === html.lastIndexOf('const Ap_Disp = ') && end > start, 'Missing Ap_Disp');
  const nl = html.includes('\r\n') ? '\r\n' : '\n';
  let part = html.slice(start, end);
  // Preserve the selector's five-second display test for actual changes
  // between all three positions. Mounting the gauge is not a selector change.
  part = once(part, /let \[Fuel_Disp_Mode\] = useSimVar\('L:C17_Fuel_Qty_Sel', 'bool'\);/g,
    "let [Fuel_Disp_Mode] = useSimVar('L:C17_Fuel_Qty_Sel', 'enum');" + nl +
    'const rrPrevFuel = react.useRef(Fuel_Disp_Mode);');
  part = once(part, /setFuelDisplayMode\('8888'\);/g,
    "if (rrPrevFuel.current === Fuel_Disp_Mode) return;" + nl +
    "rrPrevFuel.current = Fuel_Disp_Mode;" + nl + "setFuelDisplayMode('8888');");
  part = once(part, /let \[Fuel_1\] = useSimVar\('A:FUELSYSTEM TANK WEIGHT:1'[\s\S]*?let APU_EGT = APU_PCT \* 4;/g,
    [marker, String(rr17Environment), String(rr17Reservoirs), String(rr17OverheadInputs), String(rr17OverheadText),
      'const rrOH = rr17OverheadInputs(useSimVar, react.useRef({}).current);'].join(nl).replace(/\r?\n/g, nl));

  // Coordinates identify Delta's independent UV windows. Do not move the
  // neighboring AFCS, pedestal or warning windows on this shared texture.
  const slots = new Map();
  function row(y, xs, get) {
    xs.forEach((x, i) => slots.set(x + ',' + y, get(i)));
  }
  row(48, [205, 485], i => 'rrOH.supply[' + i + '], 32, true');
  row(425, [325, 410, 532, 646], i => 'rrOH.hyd[' + i + '], 30');
  row(408, [145], () => 'rrOH.rpm, 32');
  row(482, [305, 410, 540, 642], i => "fuelDisplayMode === 'normal' ? rrOH.fuel[" + i + "] : '88888', 27");
  row(115, [319, 406], i => 'rrOH.discharge[' + i + '], 28');
  row(181, [261, 366, 467], i => 'rrOH.inlet[' + i + '], 28');
  row(235, [261, 366, 467], i => 'rrOH.zones[' + i + '], 28');
  [[302, 152, 225], [302, 320, 395], [300, 504, 577], [299, 678, 746]].forEach(([y, t, q], i) => {
    row(y, [t], () => 'rrOH.temp[' + i + '], 27');
    row(y, [q], () => 'rrOH.qty[' + i + '], 25');
  });
  // Delta has no APU exhaust temperature probe. Avoid scaling APU RPM.
  row(448, [145], () => 'rrOH.missing');
  const text = /\{\s*x:\s*(\d+),\s*y:\s*(\d+),\s*fontSize:\s*\d+,\s*(?:fill:\s*"#[0-9A-F]+",\s*)?className:\s*"OHPNL",\s*textAnchor:\s*"end",\s*children:\s*([^\r\n]+)\s*\}/g;
  part = part.replace(text, (_, x, y, old) => {
    const key = x + ',' + y;
    const args = slots.get(key);
    assert(args && /^(?:"-{3,6}"|APU_(?:EGT|PCT)|fuelDisplayMode .+)$/.test(old.trim()), 'Unknown overhead window ' + key);
    slots.delete(key);
    // Keep the shared Coherent gauge within Delta's ES2015 syntax.
    return 'Object.assign({ x: ' + x + ', y: ' + y + ', textAnchor: "end" }, rr17OverheadText(' + args + '))';
  });
  assert.equal(slots.size, 0, 'Incomplete overhead mapping');
  return html.slice(0, start) + part + html.slice(end);
}

function model(g, xml) {
  const nodes = new Set(g.nodes.map(n => n.name));
  const requireNode = id => assert(nodes.has(id), 'Missing Delta lamp ' + id);
  const nl = xml.includes('\r\n') ? '\r\n' : '\n';
  function signal(id, code) {
    requireNode(id);
    const re = new RegExp('(<NODE_ID>' + id + '</NODE_ID>\\s*<TRUECODE>)[^<]*(</TRUECODE>)', 'g');
    xml = once(xml, re, '$1' + code + '$2');
  }
  signal('KORRY_ELEC_BATT_BUS_OFF', '(A:ELECTRICAL BATTERY BUS VOLTAGE,volts) 0 &lt;=');
  signal('KORRY_APU_IN_USE', '(A:APU GENERATOR ACTIVE:1,bool)');
  signal('KORRY_EXTPWR_AVAIL', '(A:EXTERNAL POWER AVAILABLE:1,bool)');
  signal('KORRY_EXTPWR_IN_USE', '(A:EXTERNAL POWER ON:1,bool) (A:EXTERNAL POWER AVAILABLE:1,bool) and');

  // Replace the stock pressure-in-flow-units comparison only. Reuse the
  // local Korry template for the circuit, ANNUN TEST and emissive response.
  for (let engine = 1; engine <= 4; engine++) {
    for (const position of ['FWD', 'AFT', 'XFEED']) {
      const aft = position === 'AFT' ? 1 : 0;
      const transfer = position === 'XFEED';
      const pump = transfer ? 8 + engine : engine * 2 - 1 + aft;
      const outlet = engine * 4 - 1 + aft;
      const id = 'KORRY_' + position + '_PUMP_LOW_ENG' + engine;
      requireNode(id);
      let code = '(A:FUELSYSTEM PUMP SWITCH:' + pump + ',bool) (A:FUELSYSTEM PUMP ACTIVE:' + pump + ',bool) !';
      // Transfer lines 40-43 are upstream. They cannot measure pump output.
      if (!transfer) code += ' (A:FUELSYSTEM LINE FUEL PRESSURE:' + outlet + ',psi) 0 &lt;= or';
      code += ' and';
      const replacement = ['<UseTemplate Name="Korry_Emmis_DELTASIM">', '  <NODE_ID>' + id + '</NODE_ID>',
        '  <TRUECODE>' + code + '</TRUECODE>', '</UseTemplate>'].join(nl);
      if (xml.includes(replacement)) continue;
      const re = new RegExp('<UseTemplate Name="Korry_Emmis_FuelPump_Low_DELTASIM">\\s*<ENG>' + engine +
        '</ENG>\\s*<POSITION>' + position + '</POSITION>\\s*<INDEX>' + pump + '</INDEX>\\s*</UseTemplate>', 'g');
      xml = once(xml, re, replacement);
    }
  }
  requireNode('WAP_Disp');
  // Gate both brightness levels with XML_Warnings, including the dim floor.
  xml = once(xml, /<EMISSIVE_CODE>\(L:C17_WACAP_BRT,\s*bool\)[^<]+<\/EMISSIVE_CODE>/g,
    '<EMISSIVE_CODE>(L:C17_WACAP_BRT,bool) 3 * 0.5 + (A:CIRCUIT ON:65,bool) *</EMISSIVE_CODE>');
  return { g, xml };
}
module.exports = { model, readout, inputs: rr17OverheadInputs, text: rr17OverheadText };
