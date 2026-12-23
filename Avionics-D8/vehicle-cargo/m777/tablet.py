"""Add six static M777A2s to the local C-17's existing Vehicles menu.

Only the caller writes the result to an offline stage. The controller keeps
the H-60 reservation protocol, extended with value 3 for six howitzers.
"""

from hashlib import sha256

BASELINE = "676edc42161923660ecc52bd13dd5f11c9e6b19ab3a99ee6d529cef66373c035"
STATION_LB = 30000
KIND = 3

# The visual is a bay schematic. The rear ramp is to the right.
PLAN = """  function howitzerPlan(){
    const edge='#c1d9b6', body='#536b50', panel='#7f9c74', dark='#172a22', timber='#dbad6d';
    const path=(d,fill,stroke,w)=>h('path',{d,fill:fill||'none',stroke:stroke||edge,strokeWidth:w||1.5,
      strokeLinejoin:'round',strokeLinecap:'round'});
    function unit(i){
      const row=Math.floor(i/2), x=144+row*244, y=i%2===0?49:143;
      return h('g',{key:i,'data-howitzer':i+1,transform:'translate('+x+' '+y+')'},
        path('M-69 -13L-103 -38M-69 13L-103 38M25 -13L58 -38M25 13L58 38',null,timber,2),
        path('M65 -18H79V18H65Z',dark,timber,2),
        path('M68 -21V21M76 -21V21',null,timber,3),
        ...[-1,1].map(side=>h('g',{key:side,transform:'scale(1 '+side+')'},
          path('M-45 9L-74 13L-97 25L-102 11L-76 5L-36 2Z',body),
          path('M-102 11L-97 25L-87 20L-91 8Z',panel),
          path('M-39 5L-51 22H-17L-7 12L24 17L31 11L26 6H-4L-22 3Z',body),
          path('M-39 21H-23V27H-39Z',panel),
          path('M-47 26H-17V36H-47Z',dark),
          path('M-41 28V34M-35 28V34M-29 28V34M-23 28V34',null,'#819085',1.5),
          path('M-65 9H-13L18 12L26 9',null,panel,3))),
        path('M-44 -6H42L52 -4H102V4H52L42 6H-44Z',panel),
        path('M101 -7H115V7H101Z',body),
        path('M105 -2H111V2H105Z',dark,dark,1),
        path('M-34 -8H10V8H-34Z',body),
        path('M-18 -7V7M-7 -7V7M23 -6V6M41 -6V6',null,dark,2),
        h('circle',{cx:-57,cy:0,r:12,fill:dark,stroke:edge,strokeWidth:1.25}),
        h('text',{x:-57,y:5,style:{fill:'#e3efd9',font:'bold 15px Arial',textAnchor:'middle'}},String(i+1)));
    }
    return h('svg',{'data-howitzer-plan':6,'aria-label':'Six M777A2 howitzers, two abreast in three rows',
      viewBox:'0 0 776 192',width:776,height:192,style:{position:'absolute',left:0,top:502,pointerEvents:'none'}},
      ...[0,1,2,3,4,5].map(unit));
  }
"""


def patch(source: bytes) -> bytes:
    """Apply only to the verified Quick Unload baseline. Preserve noncargo controls."""
    if sha256(source).hexdigest() != BASELINE:
        raise ValueError("Expected the C-17 Quick Unload tablet template")
    page = source.decode("utf-8")
    begin = page.index("/* RR17 M1A1 / vehicle transfer */")
    end = page.index("    const Cargo = () => {", begin)
    controller = transform_controller(page[begin:end])
    return (page[:begin] + controller + page[end:]).encode("utf-8")


def transform_controller(s: str) -> str:
    """Add the optional preset after build_ui.transform_controller, with LF line endings."""

    def replace(before: str, after: str) -> None:
        nonlocal s
        if s.count(before) != 1:
            raise ValueError("Unexpected tablet source around " + before[:65])
        s = s.replace(before, after)

    replace(
        "const safety = ch ? 'Black Hawks on board'",
        "const safety = ch ? 'Bay reserved for static cargo'",
    )
    replace(
        "// C-17 MH-60M quick placement.", "// C-17 MH-60M and M777A2 quick placement."
    )
    replace(
        "const share = 12511, limit = 585000;",
        f"const shareFor = kind => kind === {KIND} ? {STATION_LB} : 12511, limit = 585000;",
    )
    replace(
        "const empty = w => Math.abs(w) < 1, full = w => Math.abs(w - share) < 1;",
        "const empty = w => Math.abs(w) < 1;",
    )
    replace(
        "const variant = n => n === 1 || n === 2;",
        f"const variant = n => n === 1 || n === 2 || n === {KIND};",
    )
    replace("function inspect() {", "function inspect(choice) {")
    replace(
        "const reservation = read(flag, 'number'), active = variant(reservation);",
        """const reservation = read(flag, 'number'), active = variant(reservation);
    // The queue owns its weight until its last write is confirmed.
    const kind = q ? q.kind : active ? reservation : choice;
    const share = shareFor(kind), full = w => Math.abs(w - share) < 1;
    const name = kind === 3 ? 'M777A2' : 'Black Hawk';""",
    )
    replace(
        """q.mode === 'add' ? 'Verifying Black Hawk payload' :
      q.mode === 'cancel' ? 'Cancelling Black Hawk load' :
      q.mode === 'release' ? 'Releasing Black Hawk reservation' : 'Removing Black Hawk payload' :
      loaded ? 'Black Hawks on board' :""",
        """q.mode === 'add' ? 'Verifying '+name+' payload' :
      q.mode === 'cancel' ? 'Cancelling '+name+' load' :
      q.mode === 'release' ? 'Releasing '+name+' reservation' : 'Removing '+name+' payload' :
      loaded ? (kind === 3 ? 'Six M777A2s on board' : 'Black Hawks on board') :""",
    )
    replace(
        "return {result, weights, gross:s.gross, blocked, known};",
        "return {result, weights, gross:s.gross, blocked, known, share, full};",
    )
    replace(
        "const snapshot = () => inspect().result;",
        "const snapshot = choice => inspect(choice).result;",
    )
    replace(
        "const state = inspect(), s = state.result, w = state.weights;",
        "const state = inspect(), s = state.result, w = state.weights, {share, full} = state;",
    )
    replace(
        "const state = inspect(), s = state.result;",
        "const state = inspect(kind), s = state.result;",
    )
    replace(
        "return {snapshot, command, tick, share, pending:() => !!q};",
        "return {snapshot, command, tick, shareFor, pending:() => !!q};",
    )

    # Compute each preview with its own gross-weight margin. On a button press
    # command() reads the simulator again before any writes.
    replace(
        "const read=()=>({v:m.snapshot(),c:hawk.snapshot()});",
        """const [choice,setChoice]=react.useState(()=>hawk.snapshot().kind||0);
  const read=(next=choice)=>({v:m.snapshot(),c:hawk.snapshot(next)});""",
    )
    replace("  const [choice,setChoice]=react.useState(c.kind||0);\n", "")
    replace(
        "onClick:()=>{if(ok){onClick();update(read())}}",
        "onClick:()=>{if(ok){const next=onClick();update(read(type==='pick'&&vehicle?next:choice))}}",
    )
    replace(
        "  const helicopter=kind===1||kind===2;",
        "  const howitzer=kind===3, staticLoad=kind===1||kind===2||howitzer;",
    )
    replace("const selected=kind===1?", "const selected=howitzer?'m777':kind===1?")
    replace(
        """if(id==='dap'||id==='soar')setChoice(id==='dap'?1:2);
    else {m.command(id);setChoice(0)}""",
        """const next=id==='m777'?3:id==='dap'?1:id==='soar'?2:0;
    if(!next)m.command(id);
    setChoice(next);
    return next;""",
    )
    replace(
        "font:'bold '+(tab?18:17)+'px Arial'",
        "font:'bold '+(tab?18:type==='pick'&&vehicle?16:17)+'px Arial'",
    )
    replace(
        "[['solo','Abrams',112],['mix','Abrams + 2 Oshkosh',211],['dap','2 × MH-60M DAP',178],['soar','2 × 160th SOAR',174]]",
        "[['solo','Abrams',86],['mix','Abrams + 2 Oshkosh',184],['dap','2 × MH-60M DAP',148],['soar','2 × 160th SOAR',143],['m777','6 × M777A2',112]]",
    )
    replace("  function hawkPlan(){", PLAN + "  function hawkPlan(){")
    replace("if(!helicopter&&s.on", "if(!staticLoad&&s.on")
    replace("const status=helicopter?", "const status=staticLoad?")
    replace(
        "const name=kind===1?", "const name=howitzer?'6 × M777A2 HOWITZERS':kind===1?"
    )
    replace(
        "const lbs=helicopter?2*hawk.share:",
        "const lbs=staticLoad?2*hawk.shareFor(kind):",
    )
    replace("if(helicopter){", "if(staticLoad){")
    replace(
        "const note=helicopter?",
        """const note=howitzer?c.loaded&&c.canRemove?'Quick Unload clears all six howitzers and restores the racks.':
      c.reason||(c.canAdd?'Quick Add places all six howitzers in the bay.':'Waiting for data'):
      staticLoad?""",
    )
    replace(
        "const detail=helicopter?",
        "const detail=howitzer?'Three rows of two  /  Timber supports  /  Chain restraints':\n      staticLoad?",
    )
    replace("helicopter?hawkPlan()", "howitzer?howitzerPlan():staticLoad?hawkPlan()")
    return s
