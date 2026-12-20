'use strict';

// Embedded by value in READOUT. Delta supplies legacy fluid percentages and
// pressures. Both gallons and reservoir temperatures below are estimates.
module.exports = function rr17Reservoirs(read, state, dt, cargoC, ambientC, psi) {
  const missing = 'NOT BUILT';
  const elapsed = Number.isFinite(dt) && dt > 0 && dt <= 10 ? dt : 0;
  const zone = Number.isFinite(cargoC) ? cargoC : ambientC;
  const channels = state.reservoirs || (state.reservoirs = [{}, {}, {}, {}]);
  const percent = value => Number.isFinite(value) && value >= 0 && value <= 100;
  // Use travel, not handle position. Integrating distance keeps actuator
  // heating independent of refresh rate. Missing samples break the interval.
  function travel(key, value) {
    const previous = state[key];
    state[key] = value;
    return elapsed && percent(previous) && percent(value) ? Math.abs(value - previous) / 100 : 0;
  }
  // The Delta aggregate extension signal reports 1 at full extension even
  // in percent units. The main strut position reports the expected 0..100.
  const gear = travel('hydGear', read('GEAR LEFT POSITION', 'percent'));
  const flaps = travel('hydFlaps', read('TRAILING EDGE FLAPS RIGHT PERCENT', 'percent'));
  const slats = travel('hydSlats', read('LEADING EDGE FLAPS RIGHT PERCENT', 'percent'));
  const motion = [flaps, slats, slats + gear, flaps];
  const resting = [7.7, 17.2, 8.7, 7.7];
  const charged = [7.2, 11.7, 7.4, 7.2];
  const temp = [], qty = [];
  for (let i = 0; i < 4; i++) {
    // Keep both hooks unconditional even when one channel loses data.
    const level = read('ENG HYDRAULIC QUANTITY:' + (i + 1), 'percent');
    const n2 = read('TURB ENG N2:' + (i + 1), 'percent');
    const p = psi[i], c = channels[i];
    if (!Number.isFinite(p) || p < 0 || p > 9999) {
      temp.push(missing);
      qty.push(missing);
      continue;
    }

    // Normal service volumes at each end of the pressure range. Systems
    // 2 and 3 retain accumulator charge after pump shutdown. Time constants
    // are simulator tuning, not measurements of the actual aircraft.
    const pressure = Math.min(1, p / 4000);
    if (!Number.isFinite(c.charge)) c.charge = pressure;
    const release = i === 1 || i === 2 ? 90 : 8;
    const tau = pressure > c.charge ? 4 : release;
    c.charge += (pressure - c.charge) * (1 - Math.exp(-elapsed / tau));
    const gallons = resting[i] + (charged[i] - resting[i]) * c.charge;
    const tenths = percent(level) ? Math.round(gallons * level / 10) : NaN;
    qty.push(Number.isFinite(tenths) ? (tenths / 10).toFixed(1) : missing);

    if (!Number.isFinite(zone)) {
      temp.push(missing);
      continue;
    }
    // A warm reload in flight starts at compartment temperature. At a
    // depressurized cold start the reservoirs soak at the outside temperature.
    if (!Number.isFinite(c.celsius)) c.celsius = p > 0 || !Number.isFinite(ambientC) ? zone : ambientC;
    // AUX-only circulation at nominal pressure adds about 0.3 C/min.
    // Engine heat, travel gains and cooling time are model approximations.
    const rpm = Number.isFinite(n2) ? Math.max(0, Math.min(1, n2 / 100)) : 0;
    const equilibrium = zone + pressure * (0.005 + 0.012 * rpm) * 2400;
    c.celsius += (equilibrium - c.celsius) * (1 - Math.exp(-elapsed / 2400));
    c.celsius += pressure * motion[i] * 0.3;
    temp.push(String(Math.round(c.celsius)));
  }
  return { temp, qty };
};
