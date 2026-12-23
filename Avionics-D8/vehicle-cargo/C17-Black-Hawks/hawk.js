// C-17 MH-60M quick placement. Only the reservation and stations 3/4 are writable.
const RR17H60 = (function () {
  const flag = 'L:RR17_H60_LOAD', station = 'PAYLOAD STATION WEIGHT:';
  const share = 12511, limit = 585000;
  const empty = w => Math.abs(w) < 1, full = w => Math.abs(w - share) < 1;
  const read = (key, unit) => {
    try {
      const x = SimVar.GetSimVarValue(key, unit || 'number');
      return x == null ? NaN : Number(x);
    } catch (_) { return NaN; }
  };
  const write = (key, unit, value) => {
    try {
      const p = SimVar.SetSimVarValue(key, unit, value);
      if (p && p.catch) p.catch(() => {});
    } catch (_) {} // Successful calls and failed calls both require readback.
  };
  const binary = x => x === 0 || x === 1;
  const variant = n => n === 1 || n === 2;
  let q = null, elapsed = 0, foreign = false, confirmed = 0;
  function inspect() {
    const s = RR17M1.snapshot(), weights = s.weights;
    const reservation = read(flag, 'number'), active = variant(reservation);
    const known = s.known && (reservation === 0 || active) && weights.length === 2 &&
      weights.every(Number.isFinite) && s.gross > 100000 && Number.isFinite(s.gross) &&
      ['L:RR17_M1_ACTIVE','L:C17_PAYLOAD_MODE','L:C17_FARPSHOW','L:C17_FARP_TANK',
       'L:RR17_AD_RUNNING','L:RR17_AD_VISIBLE'].every(k => binary(read(k,'bool'))) &&
      ['L:RR_C17_TUNNER_PHASE','L:RR_C17_TUNNER_REQUEST','L:RR_C17_TUNNER_ABORT']
        .every(k => Number.isFinite(read(k)));
    const unsafe = !known ? 'Waiting for aircraft data' :
      s.on || s.quickPending ? 'Clear the active vehicle transfer' :
      !s.ground ? 'Aircraft must be on the ground' :
      !s.parked ? 'Stop and set the parking brake' :
      !s.staticMode ? 'Select Static Cargo under Payload Options' :
      s.busy ? s.hold || 'Finish the other cargo service' : '';
    const idle = ['QUICK','POS','TARGET','CREW','SEC','INBOUND','SECURE']
      .every(k => read('L:RR17_M1_'+k) === 0);
    const safety = unsafe || (!idle ? 'Waiting for the vehicle transfer to reset' : '');
    const allFull = weights.every(full);
    const adding = q && q.mode === 'add';
    // A station we have never written, or which changed after confirmation,
    // belongs to another service. Never adopt or clear its replacement.
    const conflict = q && q.mode !== 'release' && q.step !== 'release' &&
      (q.claimed && !active || active && reservation !== q.kind || weights.some((w,i) => adding ?
        !(empty(w) && !q.seen[i] || full(w) && q.sent[i]) :
        !(empty(w) && (!q.seen[i] || q.clearing[i]) || full(w) && q.sent[i] && !q.cleared[i])));
    // Once another service changes the load, matching numbers later do
    // not grant us ownership again. Explicit release clears the reservation.
    if (!q && known && !active) { foreign = false; confirmed = 0; }
    if (!q && known && active && !confirmed) confirmed = reservation;
    if (known && (q ? conflict : active && (!allFull || reservation !== confirmed))) foreign = true;
    const external = !!(known && (!q || q.mode !== 'release') && (foreign || (q && q.external)));
    const remaining = weights.filter(empty).length * share;
    const excess = Math.ceil(s.gross + remaining - limit);
    const heavy = excess > 0 ? 'Reduce weight by ' + excess + ' lb' : '';
    const blocked = safety || (external && !(q && q.mode === 'release') ?
      'Payload changed externally. Keep external weights.' : adding ? heavy : '');
    const exhausted = !!q && q.tries >= 3 && q.wait <= 0;
    const loaded = !!(active && !q && allFull && !external);
    const reason = blocked || (q ? exhausted ? 'Check station readback and retry' :
      q.mode === 'add' ? 'Verifying Black Hawk payload' :
      q.mode === 'cancel' ? 'Cancelling Black Hawk load' :
      q.mode === 'release' ? 'Releasing Black Hawk reservation' : 'Removing Black Hawk payload' :
      loaded ? 'Black Hawks on board' :
      !s.clear ? 'Select Empty under Payload Options' : heavy);
    const result = {
      active, pending:!!q, loaded, external, reason, kind:active ? reservation : q ? q.kind : 0,
      canAdd: !q && !active && !safety && s.clear && weights.every(empty) && !heavy,
      canRemove: loaded && !safety,
      canRelease: external && !safety && (!q || q.mode !== 'release'),
      canCancel: !!adding && !safety && !external,
      canRetry: exhausted && !blocked
    };
    return {result, weights, gross:s.gross, blocked, known};
  }
  const snapshot = () => inspect().result;

  function start(mode, state, kind) {
    const owned = mode === 'remove';
    q = {mode, kind, claimed:state.result.active, base:state.gross,
      sent:[owned,owned], seen:[owned,owned], clearing:[false,false], cleared:[false,false],
      step:'', tries:0, wait:0, settle:0, external:mode === 'release'};
  }
  function request(step, fn) {
    if (q.step !== step) { q.step = step; q.tries = 0; q.wait = 0; }
    if (q.tries >= 3 || q.wait > 0) return;
    q.tries++; q.wait = 1500;
    if (fn) fn();
  }
  function advance() {
    if (!q) return;
    const state = inspect(), s = state.result, w = state.weights;
    if (!state.known) return;
    if (s.external) q.external = true;
    if (state.blocked || q.settle > 0) return;
    // Reserve before the first payload write. On a subsequent tick recheck
    // all interlocks, gross limit and the other station before each change.
    if (q.mode === 'add') {
      if (!s.active) return request('reserve', () => write(flag,'number',q.kind));
      q.claimed = true;
      for (let i=0;i<2;i++) {
        if (q.sent[i] && full(w[i])) q.seen[i] = true;
        if (empty(w[i])) return request('fill'+i, () => {
          q.sent[i] = true;
          write(station+(i+3),'pounds',share);
        });
      }
      // TOTAL WEIGHT is asynchronous. Allow the same fuel burn tolerance as M1.
      if (state.gross < q.base + 2*share - 1000) return request('gross');
      confirmed = q.kind; q = null; foreign = false;
      return;
    }

    if (q.mode !== 'release' && q.step !== 'release') {
      for (let i=0;i<2;i++) {
        if (empty(w[i])) { q.cleared[i] = true; continue; }
        if (q.sent[i] && full(w[i])) return request('clear'+i, () => {
          q.clearing[i] = true;
          write(station+(i+3),'pounds',0);
        });
      }
      if (q.mode === 'remove' && state.gross > q.base - 2*share + 1000)
        return request('gross');
    }
    // A manual release never touches either station.
    if (s.active) return request('release', () => write(flag,'number',0));
    q = null; foreign = false; confirmed = 0;
  }

  function command(key, kind) {
    const state = inspect(), s = state.result;
    if (key !== 'add' && kind != null && kind !== s.kind) return;
    if (key === 'add' && variant(kind) && s.canAdd || key === 'remove' && s.canRemove ||
        key === 'release' && s.canRelease) start(key, state, key === 'add' ? kind : s.kind);
    else if (key === 'cancel' && s.canCancel) {
      // Wait out an in-flight request before removing confirmed owned values.
      q.mode = 'cancel'; q.settle = Math.max(0,q.wait);
      q.step = ''; q.tries = 0; q.wait = 0;
    } else if (key === 'retry' && s.canRetry) {
      q.tries = 0; q.wait = 0;
    } else return;
    advance();
  }
  function tick(dt) {
    if (!q) { elapsed = 0; return; }
    elapsed += Number.isFinite(dt) && dt > 0 ? Math.min(300,dt) : 100;
    if (elapsed < 100) return;
    q.wait -= elapsed; q.settle -= elapsed; elapsed = 0;
    advance();
  }
  return {snapshot, command, tick, share, pending:() => !!q};
})();
