'use strict';

// Simulation for the legacy pneumatic model. All values in the feedback loop
// are degrees F. Duct and thermal time constants approximate the lag of a
// smaller flight deck, a crew rest area and the much larger cargo volume.
module.exports = function rr17Environment(useSimVar, memory, bleed) {
  const ambientC = useSimVar('A:AMBIENT TEMPERATURE', 'celsius', 500)[0];
  const ground = useSimVar('A:SIM ON GROUND', 'Bool', 250)[0];
  const tick = useSimVar('E:ABSOLUTE TIME', 'seconds', 250)[0];
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const settings = ['FLTCOMP', 'CREWREST', 'CARGO'].map(name => {
    const knob = useSimVar('L:RR17_' + name + '_TEMP', 'number', 100)[0];
    return 75 + (Number.isFinite(knob) ? clamp(knob, -50, 50) / 5 : 0);
  });
  const missing = 'NOT BUILT';
  const outside = Number.isFinite(ambientC) && ambientC >= -100 && ambientC <= 80 ?
    ambientC * 1.8 + 32 : NaN;
  const goodTime = Number.isFinite(tick) && tick > 0;
  const delta = tick - memory.clock;
  if (goodTime) memory.clock = tick;
  // Discard a previous session on clock rewind. Never integrate the duration
  // of a pause, a date jump, or a reload as a single huge heating step.
  if (goodTime && delta < 0) {
    delete memory.air;
    delete memory.hyd;
  }
  const dt = goodTime && delta > 0 && delta <= 10 ? delta : 0;
  if (!Number.isFinite(outside) || !goodTime) return {
    discharge: [missing, missing], inlet: [missing, missing, missing],
    zones: [missing, missing, missing], dt: 0, cargoC: NaN, ambientC: NaN,
  };
  const flow = bleed.map(psi => Number.isFinite(psi) ? clamp(psi / 20, 0, 1) : 0);
  const side = [0, 0, 1];
  if (!memory.air) {
    // A reload in cruise should not start with a cabin at stratospheric OAT.
    const initial = settings.map((set, i) => (ground === 0 || ground === false) && flow[side[i]] > 0 ?
      set : outside);
    memory.air = { zones: initial, inlet: initial.slice(), pack: [initial[0], initial[2]] };
  }
  const air = memory.air;
  const move = (current, target, tau) => current + (target - current) * (1 - Math.exp(-dt / tau));
  const demand = settings.map((set, i) =>
    clamp(set + 2 * (set - air.zones[i]) + 0.04 * (set - outside), 20, 160));
  const coldest = [Math.min(demand[0], demand[1]), demand[2]];
  // The left-hand pack supplies both forward zones. Trim air can warm
  // their individual ducts independently. The right pack serves cargo.
  for (let p = 0; p < 2; p++) {
    const target = outside + flow[p] * (coldest[p] - outside);
    air.pack[p] = move(air.pack[p], target, flow[p] ? 12 : 45);
  }
  for (let i = 0; i < 3; i++) {
    const p = side[i];
    const duct = air.pack[p] + flow[p] * (demand[i] - coldest[p]);
    air.inlet[i] = move(air.inlet[i], duct, 6);
    const conditioned = flow[p] / [90, 150, 280][i];
    const loss = 1 / [2250, 3750, 7000][i];
    const target = (conditioned * air.inlet[i] + loss * outside) / (conditioned + loss);
    air.zones[i] = move(air.zones[i], target, 1 / (conditioned + loss));
  }
  const digits = value => String(Math.round(value));
  return { discharge: air.pack.map(digits), inlet: air.inlet.map(digits), zones: air.zones.map(digits),
    dt, ambientC, cargoC: (air.zones[2] - 32) / 1.8 };
};
