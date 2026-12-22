'use strict';
// Mock only the simulator. The two controllers are assembled from the same
// JS modules as the EFB. Drive the XML clock inputs by hand at each stop.
const assert = require('node:assert/strict');
const vm = require('node:vm');
const source = require('node:fs').readFileSync(0, 'utf8');
const prefix = 'L:RR17_M1_';
const fwd = 'PAYLOAD STATION WEIGHT:3', aft = 'PAYLOAD STATION WEIGHT:4';
const gross = 'TOTAL WEIGHT', ramp = 'L:C17_CargoDoor_POS';
const ground = 'SIM ON GROUND', brake = 'BRAKE PARKING POSITION';
const phase = 'L:RR_C17_TUNNER_PHASE', hawks = 'L:RR17_H60_LOAD';

function aircraft(mixed, initial = {}) {
    const v = {[ground]: 1, [brake]: 1, [gross]: 420000, [fwd]: 0, [aft]: 0,
        [prefix+'MIX']: Number(mixed), ...initial};
    const writes = [], blocked = new Set();
    const SimVar = {
        GetSimVarValue: key => v[key] ?? 0,
        SetSimVarValue(key, unit, value) {
            writes.push([key, value]);
            if (blocked.has(key)) return;
            if (key === fwd || key === aft) {
                assert.equal(unit, 'pounds');
                v[gross] += value - v[key];
            }
            v[key] = value;
        }
    };
    const {m, h} = vm.runInNewContext(source + '\n;({m:RR17M1, h:RR17H60})',
        {SimVar, react: {createElement() {}}});
    const tick = (count = 5) => {
        for (let i=0; i<count; ++i) { m.tick(100); h.tick(100); }
    };
    const stations = () => [v[fwd], v[aft]];
    return {m, h, tick, v, writes, blocked, stations};
}

for (const mixed of [false, true]) {
    const max = mixed ? 445000 : 459000;
    for (const [key, value] of [[brake, 0], [ground, 0], ['GROUND VELOCITY', .1],
        [phase, 1], ['L:RR_C17_TUNNER_REQUEST', 1], ['L:RR17_AD_RUNNING', 1],
        ['L:C17_FARP_TANK', 1], ['L:C17_PAYLOAD_MODE', 1], [hawks, 2],
        [fwd, 1], [aft, 22000], [gross, max+1], [gross, NaN]]) {
        const t = aircraft(mixed, {[key]: value});
        assert(!t.m.snapshot().canQuick, key);
        t.m.command('quick', mixed);
        t.tick(10);
        assert.deepEqual(t.writes, [], key);
    }
    const t = aircraft(mixed, {[gross]: max});
    t.m.command('quick', !mixed);
    assert.deepEqual(t.writes, []);
    t.m.command('quick', mixed);
    t.m.command('quick', mixed);
    t.h.command('add', 1);
    t.tick(15);
    assert.deepEqual(t.stations(), [mixed ? 77000 : 63000, 63000]);
    assert.equal(t.v[gross], 585000);
    assert.equal(t.v[prefix+'SECURE'], 1);
    assert.equal(t.m.snapshot().quickPending, false);
    assert.equal(t.writes.filter(([k]) => k===fwd || k===aft).length, 2);
    assert(!t.writes.some(([k]) => k===ramp || k===hawks || k===phase));

    const lost = aircraft(mixed);
    lost.blocked.add(aft);
    lost.m.command('quick', mixed);
    lost.tick(60);
    assert(lost.m.snapshot().quickRetry);
    assert.equal(lost.writes.filter(([k]) => k===aft).length, 3);
    lost.v[fwd] = 33000; // Edited externally during the failed operation.
    lost.m.command('cancelQuick');
    lost.tick(10);
    assert.deepEqual(lost.stations(), [33000, 0]);
    assert(!lost.m.snapshot().quickPending);
}
console.log('PASS Ground Quick Add, interlocks, gross limit, retries and external edits.');

const t = aircraft(true, {[ramp]: 100, 'LIGHT BEACON:5': 1, [prefix+'RAMP']: 15});
t.m.command('stage');
t.tick();
assert(t.m.snapshot().staged);
t.m.command('load');
t.tick();
function stop(seconds, front, rear) {
    t.v[prefix+'SEC'] = seconds;
    t.tick();
    assert.deepEqual(t.stations(), [front, rear], 'station handoff at ' + seconds);
}
stop(64, 7000, 0);
t.v[brake] = 0;
stop(135, 7000, 0);
t.v[brake] = 1;
stop(135, 14000, 0);
t.v[prefix+'POS'] = 100;
stop(254, 77000, 63000);
t.v[prefix+'CREW'] = 100;
t.tick();
assert(t.m.snapshot().done);
t.m.command('unload');
t.tick();
assert.deepEqual(t.stations(), [77000, 63000]);
t.v[prefix+'CREW'] = 0;
stop(254, 14000, 0);
t.v[prefix+'POS'] = 0;
stop(135, 7000, 0);
stop(64, 0, 0);
stop(0, 0, 0);
t.m.command('clear');
t.tick();
assert.equal(t.v[gross], 420000);
assert(!t.m.active());
console.log('PASS Mixed stage, brake pause, station handoffs, unload and clear.');
