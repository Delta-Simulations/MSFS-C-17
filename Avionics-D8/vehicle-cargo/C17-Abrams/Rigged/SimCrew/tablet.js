/* RR17 M1A1 / vehicle transfer */
const RR17M1 = (function () {
  const id = 'L:RR17_M1_', mode = 'L:C17_PAYLOAD_MODE', door = 'L:C17_CargoDoor_POS';
  const station = 'PAYLOAD STATION WEIGHT:', lb = 63000, limit = 585000;
  const driveSeconds = 80, crewSeconds = 62;
  const read = (key, unit) => {
    try {
      const value = SimVar.GetSimVarValue(key, unit || 'number');
      return value == null ? NaN : Number(value);
    } catch (_) { return NaN; }
  };
  const write = (key, unit, value) => {
    try {
      const p = SimVar.SetSimVarValue(key, unit, value);
      if (p && p.catch) p.catch(() => {});  // Always verify against subsequent simulator readback.
    } catch (_) {}
  };
  const flag = key => read(key, 'bool');
  const active = () => flag(id + 'ACTIVE') === 1;
  const moving = () => active() && (read(id + 'SECURE') !== 1 || read(id + 'TARGET') !== 100);
  const empty = x => Math.abs(x) < 1;
  const full = x => Math.abs(x - lb) < 1;
  const fmt = n => Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const validPair = a => a.every(x => empty(x) || full(x));
  function snapshot() {
    const phase = read('L:RR_C17_TUNNER_PHASE'), gross = read('TOTAL WEIGHT', 'pounds');
    const weights = [read(station + 3, 'pounds'), read(station + 4, 'pounds')];
    const on = active(), pos = read(id + 'POS'), crew = read(id + 'CREW'), secure = read(id + 'SECURE') === 1;
    const target = read(id + 'TARGET'), ramp = read(id + 'RAMP'), lower = read(door, 'enum') === 100;
    const ground = flag('SIM ON GROUND') === 1;
    const stopped = Math.abs(read('GROUND VELOCITY', 'meters per second')) < .1;
    const brake = flag('BRAKE PARKING POSITION') === 1;
    const ready = lower && !flag('LIGHT BEACON:4') && flag('LIGHT BEACON:5') === 1 && ramp >= 15;
    const blocked = phase >= 1 && phase <= 8 || read('L:RR_C17_TUNNER_REQUEST') > 0 || read('L:RR_C17_TUNNER_ABORT') > 0;
    const farp = flag('L:C17_FARPSHOW') || flag('L:C17_FARP_TANK');
    const drop = flag('L:RR17_AD_RUNNING') || flag('L:RR17_AD_VISIBLE');
    const staticMode = flag(mode) === 0;
    const clear = weights.every(empty), loaded = weights.every(full);
    const known = gross > 100000 && isFinite(gross) && weights.every(Number.isFinite) &&
      isFinite(phase) && pos >= 0 && pos <= 100 && crew >= 0 && crew <= 100 && isFinite(ramp) && (target === 0 || target === 100);
    // Only add explicitly missing weight, never credit a station mid-drive.
    const margin = limit - gross - (on && pos === 100 ? weights.filter(empty).length : 2) * lb;
    const parked = ground && stopped && brake;
    const busy = blocked || farp || drop || !staticMode;
    const pending = on && target === 100 && !secure;
    const hold = !known ? 'Waiting for aircraft data' : !ground ? 'Aircraft must be on the ground' :
      !stopped ? 'Bring the aircraft to a stop' : !brake ? 'Set the parking brake' :
      blocked ? 'Finish or cancel the Tunner transfer' : farp ? 'Turn off FARP on the Aircraft tab' :
      !staticMode ? 'Select Static Cargo under Payload Options' : drop ? 'Wait for airdrop cargo to clear' :
      !on && !clear ? 'Select Empty under Payload Options' :
      on && ((!clear && pos < 100) || !validPair(weights) || ((secure || crew > 0) && target === 100 && !loaded)) ?
        'Payload changed externally. Check both stations.' :
      (!on || pending) && margin < 0 ? 'Reduce aircraft weight by ' + fmt(-margin) + ' lb' :
      !lower ? 'Lower the ramp to the ground' :
      !ready ? 'Ramp deploying  /  ' + Math.max(0, Math.ceil(15 - ramp)) + ' s remaining' : '';
    const original = { on, pos, crew, secure, target, ramp, lower, ground, ready, staticMode, gross, weights, clear, loaded,
      known, parked, busy, hold, pending, margin, canMove: known && parked && !busy && ready };
    return mixed() ? mixSnapshot(original) : original;
  }


  // The XML clock stops at these three handoffs until the EFB reads back
  // the corresponding real payload. A reverse trip uses the same stops.
  const mixKey = id + 'MIX', mixed = () => read(mixKey) === 1;
  const pairs = [[0,0],[7000,0],[14000,0],[77000,63000]];
  const matches = (a,b) => Math.abs(a-b) < 1;
  const matchPair = (a,b) => matches(a[0],b[0]) && matches(a[1],b[1]);
  let checkpoint = '';
  function mixSnapshot(s) {
    const sec = read(id + 'SEC'), forward = s.target === 100;
    const index = sec >= 254 ? 3 : sec >= 135 ? 2 : sec >= 64 ? 1 : 0;
    const stop = sec === 64 || sec === 135 || sec === 254;
    const pre = pairs[stop ? index - 1 : index], post = pairs[index];
    const expected = forward ? post : pre;
    const loaded = matchPair(s.weights,pairs[3]);
    // Pre/post station combinations are ours only during a handoff. Once
    // chain work starts, losing even one station requires explicit release.
    const valid = (s.crew > 0 || s.secure) ? sec === 254 && loaded :
      s.weights.every((w,i) => matches(w,pre[i]) || matches(w,post[i]));
    const known = s.known && sec >= 0 && sec <= 254 && Number.isFinite(sec);
    const margin = limit - s.gross - 140000 + (s.on && valid ? s.weights[0]+s.weights[1] : 0);
    const staged = s.on && !forward && sec === 0 && s.crew === 0;
    const external = s.on && known && !valid;
    const done = s.on && forward && sec === 254 && s.pos === 100 && s.crew === 100 && loaded && s.secure;
    const waiting = stop && s.crew === 0 && !matchPair(s.weights,expected);
    const hazard = !known ? 'Waiting for aircraft data' : !s.parked || s.busy ? s.hold :
      external ? 'Payload changed externally. Check both stations.' :
      !s.on && !s.clear ? 'Select Empty under Payload Options' :
      !s.on && (sec !== 0 || s.crew !== 0 || s.pos !== 0) ? 'Waiting for reset' : '';
    const heavy = margin < 0 ? 'Reduce aircraft weight by ' + fmt(Math.ceil(-margin)) + ' lb' : '';
    const hold = hazard || ((!s.on || forward || staged) && !done && heavy) ||
      (!s.lower ? 'Lower the ramp to the ground' :
       !s.ready ? 'Ramp deploying  /  ' + Math.max(0, Math.ceil(15-s.ramp)) + ' s remaining' :
       s.crew > 0 && forward && !loaded ? 'Verify both payload stations' : '');
    return Object.assign({},s,{mix:true, sec, forward, index, stop, expected, valid, loaded, known,
      margin, staged, external, done, waiting, hazard, heavy, hold,
      canMove:!hazard && s.ready, canStage:!s.on && !hazard && !heavy});
  }

  function mixTick(s) {
    if (!s.canMove || !s.valid || s.staged || (s.forward && s.margin < 0)) return;
    if (!s.forward && s.secure) { write(id + 'SECURE','number',0); return; }
    if (s.secure) return;
    // Retries are per stop AND direction. Never empty a station just to
    // change the truck count, or overwrite an unrelated payload.
    const handoff = s.index + '/' + s.target;
    if (handoff !== checkpoint || !s.waiting) { reset(); checkpoint = handoff; }
    if (s.waiting) {
      if (attempts >= 3 || retry > 0) return;
      attempts++; retry = 1500;
      s.expected.forEach((w,i) => {
        if (!matches(s.weights[i],w)) write(station + (i+3),'pounds',w);
      });
      return;
    }
    if (s.forward && s.loaded && s.crew === 100 && s.sec === 254 && s.pos === 100)
      write(id + 'SECURE','number',1);
  }
  function mixInstruction(s) {
    if (!s.on) return {key:'stage',text:'Stage',ok:s.canStage};
    if (s.external) return {key:'release',text:'Keep external weights',ok:s.parked};
    if (s.staged) return {key:'load',text:'Load',ok:!s.hold};
    if (s.waiting && attempts >= 3 && retry <= 0)
      return {key:'retry',text:'Retry weights',ok:s.canMove && (!s.forward || s.margin >= 0)};
    if (!s.forward) return {key:'resume',text:'Resume loading',
      ok:s.canMove && s.margin >= 0 && (!s.crew || s.loaded) && !(s.waiting && retry > 0)};
    return {key:'unload',text:s.done?'Unload':'Return to stage',
      ok:s.canMove && !(s.waiting && retry > 0)};
  }
  function mixCommand(s,key,op) {
    const clear = key === 'clear' && s.staged && s.parked && s.known;
    const reverse = key === 'unload' && s.on && s.forward && s.canMove && !(s.waiting && retry > 0);
    if (!clear && !reverse && (key !== op.key || !op.ok)) return;
    lock=250;
    reset();
    if (clear || key === 'release') {
      write(id+'ACTIVE','bool',0);
      write(id+'TARGET','number',0);
      write(id+'SECURE','number',0);
    } else if (key === 'stage') {
      write(id+'SECURE','number',0);
      write(id+'TARGET','number',0);
      write(id+'ACTIVE','bool',1);
    } else if (key === 'load' || key === 'resume') {
      write(id+'TARGET','number',100);
    } else if (reverse) {
      write(id+'TARGET','number',0);
      if (s.secure) write(id+'SECURE','number',0);
    }
  }

  // The XML advances the tank using simulation time. This always-mounted
  // controller owns the station writes, even when the EFB page is hidden.
  // No station writes during travel, while airborne or over unrelated payload.
  let elapsed = 0, retry = 0, attempts = 0, lock = 0;
  function reset() { retry = 0; attempts = 0; }
  function commit(s, value) {
    if (attempts >= 3 || retry > 0) return;
    attempts++;
    retry = 1500;
    s.weights.forEach((w, i) => {
      if (value ? empty(w) : full(w)) write(station + (i + 3), 'pounds', value);
    });
  }
  function tick(dt) {
    elapsed += dt > 0 && isFinite(dt) ? Math.min(dt, 300) : 100;
    if (elapsed < 100) return;
    lock -= elapsed; retry -= elapsed; elapsed = 0;
    if (lock > 0 || !active()) return;
    // The tank must never be classified as an A-22 load by the release system.
    if (flag(mode) === 1) { write(mode, 'bool', 0); return; }
    const s = snapshot();
    if (s.mix) return mixTick(s);
    if (!s.canMove || !validPair(s.weights)) return;
    if (s.target === 100) {
      // Bring both stations online only once the model has stopped. XML
      // starts the crew as soon as both values are read back in the sim.
      if (s.secure || s.pos !== 100 || s.margin < 0) return;
      if (!s.loaded) {
        if (s.crew === 0) commit(s, lb);
        return;
      }
      reset();
      if (s.crew === 100) write(id + 'SECURE', 'number', 1);
      return;
    }
    // Unlatch first. Keep the vehicle's weight throughout the reverse crew
    // animation. Only release the stations once everyone is clear.
    if (s.secure) { write(id + 'SECURE', 'number', 0); return; }
    if (s.crew !== 0) return;
    if (s.pos === 100 && !s.clear) { commit(s, 0); return; }
    if (s.clear && s.pos <= .01) { reset(); write(id + 'ACTIVE', 'bool', 0); }
  }

  function canReturn(s) {
    return s.on && s.target === 100 && s.canMove && validPair(s.weights) && (s.clear || s.pos === 100);
  }
  function instruction(s) {
    if (s.mix) return mixInstruction(s);
    if (!s.on) return { key:'load', text:'Load M1A1', ok:!s.hold };
    if (!validPair(s.weights) || (!s.clear && s.pos < 100))
      return { key:'release', text:'Keep external weights', ok:s.known && s.parked };
    if (s.canMove && s.pos === 100 && s.crew === 0 && attempts >= 3 && retry <= 0 &&
        (s.target === 100 ? !s.loaded : !s.clear))
      return { key:'retry', text:'Retry weights', ok:!s.pending || s.margin >= 0 };
    if (s.target === 0) return { key:'resume', text:'Resume loading',
      ok:s.canMove && s.pos > .01 && s.margin >= 0 && (s.crew === 0 || s.loaded) };
    return { key:'unload', text:s.secure ? 'Unload M1A1' : 'Return to apron', ok:canReturn(s) };
  }
  function rampEnabled(s) { return s.known && s.parked && !s.busy && !s.lower; }
  function command(key) {
    if (lock > 0) return;
    const s = snapshot(), op = instruction(s);
    if (key === 'ramp') {
      if (rampEnabled(s)) write(door, 'enum', 100);
      return;
    }
    if (key === 'mix' || key === 'solo') {
      if (!s.on && !!s.mix !== (key === 'mix')) {
        reset();
        lock=250;
        write(mixKey,'number',key==='mix'?1:0);
      }
      return;
    }
    if (s.mix) return mixCommand(s,key,op);
    if (key === 'unload' ? !canReturn(s) : key !== op.key || !op.ok) return;
    lock = 250;
    reset();
    if (key === 'release') {
      // A user or external tool replaced our stations. Relinquish the
      // display without altering either of the new payload values.
      write(id + 'SECURE', 'number', 0);
      write(id + 'TARGET', 'number', 0);
      write(id + 'ACTIVE', 'bool', 0);
    } else if (key === 'load' || key === 'resume') {
      write(id + 'SECURE', 'number', 0);
      write(id + 'TARGET', 'number', 100);
      if (!s.on) write(id + 'ACTIVE', 'bool', 1);
    } else if (key === 'unload') {
      write(id + 'TARGET', 'number', 0);
      if (s.secure) write(id + 'SECURE', 'number', 0);
    }
  }

  // Silhouette follows the aft-to-forward path on the stock cargo floor plan.
  const h = react.createElement;
  function vehicle(s) {
    if (!s.on) return null;
    const p = Math.min(1, Math.max(0, s.pos / 100));
    const t = Math.min(p, 1-p);
    const z = (t < .16 ? .5 * (t - .16/Math.PI * Math.sin(t * Math.PI/.16)) : t - .08) / .84;
    const x = 1100 - (s.mix?787:855) * (p < .5 ? z : 1-z);
    const track = (y, key) => h('g', { key, transform:'translate(0,' + y + ')' },
      h('rect', { x:52, y:0, width:225, height:18, rx:4, fill:'#554735', stroke:'#e1c797' }),
      h('path', { d:'M56 9 H274', stroke:'#a88f68', strokeWidth:14, strokeDasharray:'4 3' }));
    return h('div', { style:{position:'absolute', left:0, top:500, width:1026, height:192, overflow:'hidden',pointerEvents:'none'} },
      h('svg', { width:292, height:122, viewBox:'0 0 292 122', style:{ position:'absolute', left:x, top:35 }},
        track(6, 'a'), track(98, 'b'),
        h('path', { d:'M51 25 L65 17 H244 L278 28 V94 L244 105 H65 L51 97 Z', fill:'#bba47c',stroke:'#f2d9ac',strokeWidth:2 }),
        h('path', { d:'M67 29 V93 M75 29 V93 M83 29 V93 M91 29 V93 M236 25 V97 M248 36 V86', stroke:'#78654b',strokeWidth:4 }),
        h('path', { d:'M98 40 L146 22 L222 30 L225 92 L146 100 L98 82 Z',fill:'#ddc295',stroke:'#635743',strokeWidth:2 }),
        h('path', { d:'M205 31 H233 V91 H205 Z M213 31 V91 M221 31 V91 M205 46 H233 M205 61 H233 M205 76 H233', fill:'#b79b71',stroke:'#64583f',strokeWidth:2 }),
        h('circle', {cx:173,cy:45,r:13,fill:'#ae926d',stroke:'#68543e',strokeWidth:2}),
        h('circle', {cx:170,cy:79,r:11,fill:'#ae926d',stroke:'#68543e',strokeWidth:2}),
        h('path', {d:'M120 61 H6',stroke:'#483d2d',strokeWidth:12}),
        h('path', {d:'M120 61 H6',stroke:'#e8c994',strokeWidth:8}),
        h('path', {d:'M118 61 H85 M53 61 H36',stroke:'#aa916b',strokeWidth:15})));
  }


  const lineMix={display:'flex',alignItems:'center',justifyContent:'space-between'};
  const panelMix={position:'absolute',left:290,top:70,width:710,height:218,boxSizing:'border-box',
    padding:'14px 20px',color:'#eef6ff',font:'16px Arial',background:'#343a40',
    textAlign:'left',borderRadius:6,boxShadow:'0 2px 8px #111'};
  function choice(s) {
    function preset(key,label,width,chosen) {
      const locked = s.on || chosen;
      return h('button',{type:'button',disabled:locked,'aria-pressed':chosen,onClick:()=>command(key),
        style:{font:'bold 18px Arial',height:44,width,background:chosen?'#665438':'#38454f',
          color:chosen?'#ffd27a':s.on?'#909ea9':'#e1ecf6',borderRadius:5,
          border:chosen?'2px solid #e9ab3e':'1px solid #637887',cursor:locked?'default':'pointer'}},label);
    }
    return h('div',{style:Object.assign({},lineMix,{position:'absolute',left:290,top:15,width:710})},
      preset('solo','Abrams',252,!s.mix),preset('mix','Abrams + 2 Oshkosh 4×4s',448,!!s.mix));
  }
  // The cargo page has a fixed 1026 px floor image. Project the turn at
  // the right edge, then slide each vehicle into its own deck position.
  function convoy(s) {
    if (!s.on) return null;
    function truck(i,start,duration) {
      const u = Math.min(1,Math.max(0,(s.sec-start)/duration));
      const turn = Math.min(1,Math.max(0,(u-.13)/.21));
      const f = Math.min(1,Math.max(0,(u-.30)/.70));
      const x = 1110 - 955*(f*(1.5-.5*f));
      const y = 96 + (i?1:-1)*39;
      return h('g',{transform:'translate('+x+','+y+') rotate('+(90*(1-turn))+')'},
        h('path',{d:'M-59 -29 H-33 M-59 29 H-33 M35 -29 H61 M35 29 H61',
          stroke:'#151c20',strokeWidth:10}),
        h('rect',{x:-66,y:-27,width:132,height:54,rx:4,fill:'#c9b38a',stroke:'#f1dcad',strokeWidth:2}),
        h('path',{d:'M-61 -19 V19 M-44 -14 V14 M-39 -14 V14 M-34 -14 V14 M-29 -14 V14',
          stroke:'#6d5c45',strokeWidth:3}),
        h('path',{d:'M-21 -24 V24 H-10 V-24Z M36 -24 V24 L56 20 V-20Z',fill:'#354855'}),
        h('rect',{x:-7,y:-22,width:40,height:44,rx:2,fill:'#807258'}),
        h('text',{x:13,y:8,fill:'#fff9de',fontFamily:'Arial',fontSize:24,fontWeight:700,textAnchor:'middle'},String(i+1)));
    }
    return h(react.Fragment,null,vehicle(s),
      h('div',{style:{position:'absolute',left:0,top:500,pointerEvents:'none',overflow:'hidden',width:1026,height:192}},
        h('svg',{width:1026,height:192,viewBox:'0 0 1026 192'},
          truck(0,0,64),truck(1,67,68))));
  }
  function mixPanel(s) {
    const op=mixInstruction(s);
    const amber='#ffc065',blue='#8bceff',green='#8cdeba',quiet='#acbecb';
    const fault=op.key==='retry' || s.external;
    // The tank stays tied down while the crew walks off or returns to it.
    const crewTime=62*s.crew/100, walking=crewTime>=32;
    // The two trucks share one tie-down clock while the Abrams turns.
    const truckWork=s.forward ? s.sec>=136 && s.sec<168 : s.sec>136 && s.sec<=168;
    const truckTag=truckWork ? (s.forward?'Securing':'Releasing') : s.sec>=168?'Secured':'Aboard';
    const time=s.sec+crewTime, total=254+62;
    const pct=Math.max(0,Math.min(99,Math.floor(100*(s.forward?time:total-time)/total)));
    const status=s.done?'SECURED':fault?'CHECK WEIGHT':!s.on?s.canStage?'READY':'STANDBY':
      s.staged?'STAGED':s.hold?'PAUSED':s.forward?'LOADING':'UNLOADING';
    const color=s.done?green:fault || s.hold&&!s.staged?amber:blue;
    const detail=s.done?(!s.ground?'Secured on board. Unload after landing.':
      s.hazard||(!s.ready?'Lower the ramp to unload.':'Ready to close the ramp on the Aircraft tab.')):
      !s.on?s.hazard||s.heavy||'Allow 36 m clear beside and behind aircraft.':
      s.hold || (s.staged?(read(id+'MARSHAL_ID')>0 ?
        'Marshaller on stand. Select Load to start.' :
        'No marshaller detected. Load is available.'):
      op.key==='retry'?'Check payload stations, then retry.':
      s.waiting?'Verifying payload stations':
      walking ? s.forward?'Crew exiting':'Crew returning to the Abrams':
      s.crew>0 || s.sec===254 ? s.forward?'Crew securing the Abrams':'Crew releasing the chains':
      truckWork ? s.forward?'Crew securing chains on both Oshkosh trucks':'Crew releasing chains on both Oshkosh trucks':
      s.sec<64?'Oshkosh 1':s.sec<67?'Changing vehicles':s.sec<135?'Oshkosh 2':
      s.sec<138?'Changing vehicles':s.sec<174?'Abrams turning':'Abrams on the ramp');
    function button(key,label,ok,primary,width) {
      return h('button',{type:'button',disabled:!ok,onClick:()=>command(key),
        style:{width,height:43,background:primary?'#126eaa':'#394b5a',borderRadius:5,
          border:'1px solid '+(primary?'#65bdff':'#6e889e'),color:'#f7fbff',font:'bold 17px Arial',
          cursor:ok?'pointer':'default',opacity:ok?1:.52}},label);
    }
    function phase(name,from,until,last) {
      const u=Math.max(0,Math.min(1,(s.sec-from)/(until-from)));
      const tag=!s.on?'':u===0?'Staged':u<1?(s.forward?'Boarding':'Returning'):
        !last?truckTag:!s.done&&s.crew?(walking?(s.forward?'Exiting':'Returning'):'Chains'):'Aboard';
      const tint=u===0?quiet:u===1&&(last||truckTag==='Secured')?green:blue;
      return h('div',{style:{width:215}},
        h('div',{style:Object.assign({},lineMix,{font:'bold 16px Arial',marginBottom:6})},
          h('span',null,name),h('span',{style:{color:tint,font:'15px Arial'}},tag)),
        h('div',{style:{height:5,borderRadius:3,overflow:'hidden',background:'#1d282f'}},
          h('div',{style:{width:(u*100)+'%',height:5,background:tint}})));
    }
    const clear=s.staged && op.key!=='release';
    const back=op.key==='retry' && s.forward && s.canMove;
    return h(react.Fragment,null,choice(s),convoy(s),
      h('div',{id:'rr17-abrams',style:panelMix},
        h('div',{style:lineMix},
          h('span',{style:{font:'bold 20px Arial'}},'MIXED LOAD',
            h('span',{style:{marginLeft:14,font:'bold 16px Arial',color:quiet}},'140,000 LB (SIM)')),
          h('span',{style:{font:'bold 17px Arial',letterSpacing:1,color}},status)),
        h('div',{style:Object.assign({},lineMix,{height:43})},
          h('span',{style:{fontSize:17}},detail),
          h('span',{style:{font:'bold 17px Arial',color}},s.done?'100%':s.on&&!s.staged?pct+'%':'5m 16s')),
        h('div',{style:lineMix},phase('Oshkosh 1',0,64),phase('Oshkosh 2',67,135),phase('Abrams',138,254,true)),
        h('div',{style:Object.assign({},lineMix,{marginTop:15})},
          button('ramp',s.ready?'Ramp down':s.lower?'Lowering ramp':'Lower ramp',rampEnabled(s),false,193),
          clear?button('clear','Clear stage',s.known&&s.parked,false,185):
            back?button('unload','Return to stage',true,false,185):
            !s.on?button('stage','Stage',op.ok,true,185):null,
          !s.on?button('load','Load',false,false,271):
            button(op.key,op.text,op.ok,true,clear||back?271:465)),
        h('div',{style:Object.assign({},lineMix,{marginTop:13,font:'15px Arial',color:'#bed0df'})},
          h('span',null,'FWD  '+fmt(s.weights[0])+' LB    /    AFT  '+fmt(s.weights[1])+' LB'),
          h('span',null,s.known?'GROSS  '+fmt(s.gross)+' / 585,000 LB':''))));
  }

  function Panel() {
    const [s, set] = react.useState(snapshot), age = react.useRef(0);
    useUpdate(dt => {
      age.current += dt > 0 ? dt : 100;
      if (age.current >= 150) { age.current = 0; set(snapshot()); }
    });
    if (s.mix) return mixPanel(s);
    const op = instruction(s);
    const done = s.on && s.secure && s.target === 100 && s.loaded && s.pos === 100 && s.crew === 100;
    const unloading = s.on && s.target === 0, retrying = op.key === 'retry';
    const walkOff = s.crew*crewSeconds >= 3200;
    const rigging = s.on && s.pos === 100 && (s.crew > 0 || (!unloading && s.loaded));
    // Two fixed-width phases in travel order, with a continuous total and
    // a separate phase counter. Reversing never resets either animation.
    const drive = Math.max(0, Math.min(100, s.pos || 0)), crew = Math.max(0, Math.min(100, s.crew || 0));
    const drivePct = unloading ? 100 - drive : drive, crewPct = unloading ? 100 - crew : crew;
    const progress = (driveSeconds * drivePct + crewSeconds * crewPct) / (driveSeconds + crewSeconds);
    const amber = '#ffc065', blue = '#8bcfff', green = '#88dfbd';
    const status = done ? 'SECURED' : retrying ? 'CHECK WEIGHT' : s.hold ? (s.on ? 'PAUSED' : 'STANDBY') :
      !s.on ? 'READY' : rigging && walkOff ? unloading ? 'CREW RETURNING' : 'CREW EXITING' : rigging ? unloading ? 'REMOVING CHAINS' : 'ATTACHING CHAINS' :
      s.pos === 100 ? 'PAYLOAD CHECK' : unloading ? 'UNLOADING' : 'LOADING';
    const color = done ? green : retrying || s.hold ? amber : blue;
    const note = retrying ? 'Check both payload stations, then retry.' :
      done ? !s.ground ? 'Secured on board. Unload after landing.' :
        s.hold || 'Secured on board. Close the ramp on the Aircraft tab.' :
      s.hold || (!s.on ? '80 s drive, 32 s tie-down, 30 s crew exit.' :
        rigging && walkOff ? unloading ? 'Crew returning to the Abrams' : 'Crew exiting the aircraft' :
        rigging ? (unloading ? 'Crew releasing tie-downs' : 'Crew securing the tank') + '  /  ' + Math.floor(crewPct) + '%' :
        drive === 100 ? 'Confirming both payload stations' :
        (unloading ? 'Returning to apron' : 'Backing into cargo bay') + '  /  ' + Math.floor(drivePct) + '%');
    function bar(seconds, pct, label) {
      return h('div', {key:label, style:{height:6, flex:seconds, background:'#1d282f',borderRadius:3,overflow:'hidden'}},
        h('div', {style:{height:6,width:pct+'%',background:color}}));
    }
    const driveBar = bar(driveSeconds, drivePct, 'drive');
    const crewBar = bar(crewSeconds, crewPct, 'crew');
    const line = {display:'flex',alignItems:'center',justifyContent:'space-between'};
    function control(key, label, enabled, primary) {
      const color = primary ? '#146ea8' : '#354755';
      return h('button', { type:'button', disabled:!enabled, onClick:() => command(key),
        style:{width:325,height:44,background:color,border:'1px solid '+(primary?'#65bdff':'#6e889e'),
          borderRadius:5, color:'#f7fbff',font:'bold 17px Arial',opacity:enabled ? 1 : .52,
          cursor:enabled?'pointer':'default'} }, label);
    }
    return h(react.Fragment, null, choice(s), vehicle(s),
      h('div', {id:'rr17-abrams',style:{position:'absolute',left:290,top:70,width:710,height:196,
        background:'#343a40',borderRadius:6,boxShadow:'0 2px 8px #111',color:'#eef6ff',font:'16px Arial',
        boxSizing:'border-box',padding:'17px 20px',textAlign:'left'}},
        h('div', {style:line},
          h('div', {style:{font:'bold 21px Arial'}}, 'M1A1 ABRAMS',
            h('span', {style:{marginLeft:16,font:'bold 16px Arial',color:'#b3c4d6'}}, '126,000 LB')),
          h('span', {style:{color,font:'bold 17px Arial',letterSpacing:'1px'}}, status)),
        h('div', {style:Object.assign({},line,{height:48})},
          h('span', {style:{fontSize:17}}, note),
          h('span', {style:{color,font:'bold 17px Arial'}}, done ? '100%' : s.on ?
            Math.min(99, Math.floor(progress)) + '% total' : '')),
        h('div', {style:line}, unloading ? crewBar : driveBar, h('div',{style:{width:6}}), unloading ? driveBar : crewBar),
        h('div', {style:Object.assign({},line,{marginTop:13})},
          retrying && s.target === 100 ? control('unload', 'Return to apron', canReturn(s), false) :
            control('ramp', s.ready ? 'Ramp down' : s.lower ? 'Lowering ramp' : 'Lower ramp', rampEnabled(s), false),
          control(op.key, op.text, op.ok, true)),
        h('div', {style:Object.assign({},line,{marginTop:10,font:'15px Arial',color:'#bed0df'})},
          h('span', null, 'FWD  ' + fmt(s.weights[0]) + ' LB     /     AFT  ' + fmt(s.weights[1]) + ' LB'),
          h('span', null, s.known ? 'GROSS  ' + fmt(s.gross) + ' / 585,000 LB' : ''))));
  }
  return { Panel, tick, active, moving, snapshot, command, instruction };
})();
