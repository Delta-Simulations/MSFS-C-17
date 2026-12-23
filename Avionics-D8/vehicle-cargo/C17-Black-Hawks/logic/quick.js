  // Quick Add uses the same XML endpoints as a completed normal load.
  // Hold at the empty staging position (TARGET=0) until station readback.
  // Never ask for a ramp or change the payload mode here.
  let quick = null, selecting = null;
  const conceal = id+'QUICK';
  let orphanAge = 0;
  function recoverQuick(dt) {
    if (quick || flag(conceal)!==1) { orphanAge=0; return; }
    // A reloaded tablet must not permanently hide the vehicle service.
    orphanAge+=dt;
    if (orphanAge>=6000) { write(conceal,'bool',0); orphanAge=0; }
  }
  const otherCargo = () => read('L:RR17_H60_LOAD','number') !== 0 ||
    (typeof RR17H60 !== 'undefined' && RR17H60.pending());
  function quickSnapshot(s) {
    const q = quick, mix = !!s.mix, sec = read(id + 'SEC');
    const ch = otherCargo();
    const known = s.known && [0,1].includes(flag(id+'ACTIVE')) &&
      [0,1].includes(read(id+'SECURE')) && read(mixKey) === +mix &&
      Number.isFinite(sec) && Number.isFinite(read('L:RR_C17_TUNNER_REQUEST')) &&
      Number.isFinite(read('L:RR_C17_TUNNER_ABORT')) &&
      ['L:C17_FARPSHOW','L:C17_FARP_TANK','L:RR17_AD_RUNNING','L:RR17_AD_VISIBLE']
        .every(k => Number.isFinite(flag(k)));
    const safety = ch ? 'Black Hawks on board' : !known ? 'Waiting for aircraft data' :
      !s.parked || s.busy ? s.hold || 'Aircraft unavailable' : '';
    const rest = !s.secure && s.pos === 0 && s.target === 0 && s.crew === 0 &&
      sec === 0 && read(id+'INBOUND') === 0;
    const idle = rest && (!s.on || mix && s.staged);
    const final = mix ? pairs[3] : [lb,lb];
    const margin = limit - s.gross - final[0] - final[1];
    const idleHold = safety || (!idle ? 'Finish the active transfer' :
      !s.clear ? 'Select Empty under Payload Options' :
      lock > 0 && selecting !== mix && !s.staged ? 'Waiting for selection' :
      margin < 0 ? 'Reduce weight by ' + fmt(Math.ceil(-margin)) + ' lb' : '');
    s.otherCargo = ch;
    if (ch) { s.canMove = false; s.canStage = false; if (!s.busy) s.hold = safety; }
    s.canQuick = !q && !idleHold;
    s.quickPending = !!q;
    s.quickUnloading = !!(q && q.unload);
    const seated = s.on && s.secure && s.loaded && s.target === 100 && s.pos === 100 &&
      s.crew === 100 && sec === (mix ? 254 : 0) && read(id+'INBOUND') === 0;
    s.canQuickUnload = !q && !safety && seated && lock <= 0 && flag(conceal) === 0;
    s.canKeepWeights = false;
    s.canCancelQuick = false;
    s.quickRetry = false;
    s.quickHold = '';
    s.quickReason = idleHold;
    if (!q) return s;

    if (q.unload) {
      const conflict = q.mix !== mix || !q.releasing &&
        (!s.on || !s.secure || s.target !== 100 || s.pos !== 100 || s.crew !== 100 ||
         sec !== (mix ? 254 : 0) || read(id+'INBOUND') !== 0 ||
         s.weights.some((w,i) => !(empty(w) && q.sent[i] ||
           matches(w,q.pair[i]) && !q.cleared[i])));
      s.quickHold = safety || (![0,1].includes(flag(conceal)) ? 'Waiting for aircraft data' :
        !q.releasing && (q.foreign || conflict) ? 'Payload changed externally. Keep current weights.' : '');
      s.canKeepWeights = !safety && !q.releasing && (q.foreign || conflict);
      s.quickRetry = attempts >= 3 && retry <= 0;
      s.quickReason = s.quickHold || (s.quickRetry ? 'Check the payload and retry.' :
        q.releasing ? 'Clearing the vehicle display' : 'Verifying payload removal');
      return s;
    }
    const unsafe = q.mix !== mix ? 'Vehicle selection changed' :
      q.claimed && !s.on ? 'Vehicle control changed' :
      !q.finish && !rest ? 'Vehicle position changed' :
      !s.weights.every((w,i) => empty(w) && !q.seen[i] ||
        q.sent[i] && matches(w,q.pair[i])) ? 'Payload changed externally' : '';
    const remaining = q.pair.reduce((n,w,i) => n + (empty(s.weights[i]) ? w : 0),0);
    const extra = Math.ceil(s.gross + remaining - limit);
    s.quickHold = safety || (!q.cancel ? unsafe ||
      (extra > 0 ? 'Reduce weight by ' + fmt(extra) + ' lb' : '') : '');
    s.quickRetry = attempts >= 3 && retry <= 0;
    // Even a partially acknowledged placement can be cancelled if a late
    // station edit or dropped variable write prevents normal completion.
    s.canCancelQuick = !safety && !q.cancel &&
      (s.quickRetry || !!unsafe || !q.finish && retry <= 0 || q.finish && extra > 0);
    s.quickReason = s.quickHold || (s.quickRetry ? 'Check payload stations and retry' :
      q.cancel ? 'Removing quick load' : q.finish ? 'Confirming tie-downs' :
      'Verifying payload stations');
    return s;
  }
  function beginQuick(s, unload=false) {
    quick = {unload,cleared:[false,false],mix:!!s.mix,pair:s.mix ? pairs[3] : [lb,lb],base:s.gross,
      sent:[false,false],seen:[false,false],claimed:s.on,step:'',cancel:false,finish:false};
    reset(); lock = 0; selecting = null; checkpoint = '';
    quickTick(snapshot());
  }
  function quickTick(s) {
    const q = quick;
    if (s.canKeepWeights) q.foreign = true;
    if (s.quickHold) return;
    function request(step, fn) {
      if (q.step !== step) { q.step = step; reset(); }
      if (attempts >= 3 || retry > 0) return;
      attempts++; retry = 1500;
      fn();
    }
    function finished() {
      if (flag(conceal)===1) return request('reveal',()=>write(conceal,'bool',0));
      quick = null; reset(); checkpoint = ''; lock = 0;
    }
    if (q.unload) {
      // Wait for concealment before changing weight. Keep the service reserved
      // while writes are outstanding, even with the ramp fully raised.
      if (q.step==='reveal') return finished();
      if (flag(conceal)!==1) return request('conceal',()=>write(conceal,'bool',1));
      if (!q.releasing) {
        for (let i=0; i<2; i++) {
          if (empty(s.weights[i])) { q.cleared[i]=true; continue; }
          return request('empty'+i, () => {
            q.sent[i]=true;
            write(station+(3+i),'pounds',0);
          });
        }
        if (s.gross > q.base - q.pair[0] - q.pair[1] + 1000)
          return request('balance', () => {});
        q.releasing=true;
      }
      // Deactivate before resetting the XML clocks. This skips any reverse
      // transfer, staging, crew walk, or sound on the next animation frame.
      if (s.on) return request('deactivate',()=>write(id+'ACTIVE','bool',0));
      const fields=['TARGET','SECURE','SEC','POS','CREW','INBOUND'];
      const remaining=fields.filter(k => read(id+k)!==0);
      if (remaining.length) return request('reset', () => {
        for (const k of remaining) write(id+k,'number',0);
      });
      return finished();
    }
    if (q.cancel) {
      // Clear only the two values this operation actually requested.
      // A changed station belongs to someone else, including on retry.
      const owned = s.weights.map((w,i) => q.sent[i] && matches(w,q.pair[i]));
      if (owned.some(Boolean)) return request('clear', () => {
        owned.forEach((yes,i) => {
          if (yes) write(station + (3+i),'pounds',0);
          else q.sent[i] = false;
        });
      });
      if (s.on || s.secure || s.target) return request('release', () => {
        if (s.on) write(id+'ACTIVE','bool',0);
        if (s.secure) write(id+'SECURE','number',0);
        if (s.target) write(id+'TARGET','number',0);
      });
      return finished();
    }
    if (q.step==='reveal') return finished();
    if (flag(conceal)!==1) return request('conceal',()=>write(conceal,'bool',1));
    if (!s.on) return request('reserve', () => write(id+'ACTIVE','bool',1));
    q.claimed = true;
    q.pair.forEach((w,i) => { if (q.sent[i] && matches(w,s.weights[i])) q.seen[i] = true; });
    if (!q.seen.every(Boolean)) return request('stations', () => {
      q.pair.forEach((w,i) => {
        if (!q.seen[i] && empty(s.weights[i])) {
          q.sent[i] = true;
          write(station+(i+3),'pounds',w);
        }
      });
    });
    // TOTAL WEIGHT can lag the two separate payload reads by a few frames.
    // Allow for engine fuel burn while still requiring both station gains.
    if (s.gross < q.base + q.pair[0] + q.pair[1] - 1000)
      return request('gross', () => {});
    q.finish = true;
    if (s.target !== 100 || s.pos !== 100 || s.crew !== 100 || (q.mix && s.sec !== 254))
      return request('placement', () => {
        if (s.target !== 100) write(id+'TARGET','number',100);
        if (q.mix && s.sec !== 254) write(id+'SEC','number',254);
        if (s.pos !== 100) write(id+'POS','number',100);
        if (s.crew !== 100) write(id+'CREW','number',100);
      });
    if (!s.secure) return request('secure', () => write(id+'SECURE','number',1));
    finished();
  }
