// The aircraft has two cargo modes. Vehicles reserve the static mode only while
// needed. Browsing presets never writes either station or opens the rear ramp.
function RR17Payload(props) {
  const h=react.createElement, m=RR17M1, hawk=RR17H60;
  const fmt=n=>Number.isFinite(n)?Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g,','):'--';
  const read=()=>({v:m.snapshot(),c:hawk.snapshot()});
  const [data,update]=react.useState(read), age=react.useRef(0);
  useUpdate(dt=>{age.current+=dt>0?dt:100;if(age.current>=150){age.current=0;update(read())}});
  const s=data.v,c=data.c, hawkBusy=c.active||c.pending, locked=hawkBusy||s.quickPending||s.on;
  const [browse,setBrowse]=react.useState(s.clear||locked?'vehicle':'static');
  const [choice,setChoice]=react.useState(c.kind||0);
  const mode=locked?'vehicle':props.cargoMode?'ad':browse;
  const kind=hawkBusy?c.kind:(!s.on&&!s.quickPending?choice:0);
  const helicopter=kind===1||kind===2;
  const selected=kind===1?'dap':kind===2?'soar':s.mix?'mix':'solo', vehicle=mode==='vehicle', ad=mode==='ad';
  const active=locked;
  const sky='#8bd1ff',quiet='#b4c5d1',amber='#ffcd71',green='#89deba';
  const row={display:'flex',alignItems:'center',justifyContent:'space-between'};
  const card={position:'absolute',boxSizing:'border-box',left:273,width:739,padding:'15px 19px',background:'#343a40',
    borderRadius:6,boxShadow:'0 2px 8px #161d22',color:'#f2f7fa',font:'17px Arial',textAlign:'left'};
  const line=(extra,...children)=>h('div',{style:Object.assign({},row,extra)},...children);
  const label=(text,color,size,more)=>h('span',{style:Object.assign({font:'bold '+(size||16)+'px Arial',color:color||quiet},more)},text);
  function button(text,onClick,ok,width,type,chosen){
    const tab=type==='tab',hot=type==='hot',light=type==='light';
    return h('button',{key:text,type:'button',disabled:!ok,'aria-pressed':tab||type==='pick'?!!chosen:undefined,
      onClick:()=>{if(ok){onClick();update(read())}},style:{font:'bold '+(tab?18:17)+'px Arial',
      boxSizing:'border-box',width,height:tab?41:48,padding:'0 5px',
      border:tab?'none':chosen?'2px solid #e4ae50':'1px solid '+(hot?'#76c4fa':light?'#73add2':'#647785'),
      borderBottom:tab?'3px solid '+(chosen?'#f1b850':'#53616a'):chosen?'2px solid #e4ae50':'1px solid '+(hot?'#76c4fa':light?'#73add2':'#647785'),
      color:chosen?amber:hot?'white':light?'#a5dbff':'#e4edf3',cursor:ok?'pointer':'default',
      background:tab?'transparent':chosen?'#584b35':hot?'#156fa7':light?'#2e485a':'#3a4954',
      opacity:ok||chosen?1:.49,borderRadius:tab?0:5}},text);
  }
  function chooseTab(id){
    if(m.active()||!m.snapshot().ground)return;
    if(id!=='ad')setBrowse(id);
    if(!!props.cargoMode!==(id==='ad'))props.setCargoMode(id==='ad'?1:0);
  }
  const tabs=line({},
    ...[['static','Static Cargo'],['vehicle','Vehicles'],['ad','Airdrop Cargo']].map(([id,text])=>
      button(text,()=>chooseTab(id),mode!==id&&!locked&&s.ground,233,'tab',mode===id)));
  function selectPreset(id){
    if(m.active())return;
    if(id==='dap'||id==='soar')setChoice(id==='dap'?1:2);
    else {m.command(id);setChoice(0)}
  }
  const staticItems=ad?[['Empty',0],['Pallet',12000]]:
    [['Empty',0],['Pallet',14000],['ISU',22000],['UH-60',35000],['Fuel Bladder',50000]];
  function setWeight(w){
    if(m.active()||!m.snapshot().ground)return;
    props.setFwdCargo_Station(w);props.setAftCargo_Station(w);
  }
  const pair=s.weights, weight=pair[0]+pair[1];
  const stock=staticItems.find(([name,w])=>pair.every(n=>Math.abs(n-w)<1));
  const picks=vehicle?
    [['solo','Abrams',112],['mix','Abrams + 2 Oshkosh',211],['dap','2 × MH-60M DAP',178],['soar','2 × 160th SOAR',174]].map(([id,text,w])=>
       button(text,()=>selectPreset(id),!locked&&id!==selected,w,'pick',selected===id)):
    staticItems.map(([text,w])=>button(text,()=>setWeight(w),s.ground&&!locked,ad?344:w===50000?161:126,'pick',stock&&stock[1]===w));
  const header=h('div',{style:Object.assign({},card,{top:15,height:165,paddingTop:12})},
    line({height:23},label('PAYLOAD OPTIONS',quiet,15,{letterSpacing:1.25}),
      label(locked?'VEHICLE LOAD':!s.known?'WAITING FOR DATA':s.clear?'BAY EMPTY':fmt(weight)+' LB ON BOARD',locked?sky:quiet,14)),
    tabs,line({marginTop:17},...picks));
  const grossLine=()=>line({marginTop:17},
    label('FWD  '+fmt(pair[0])+' LB    /    AFT  '+fmt(pair[1])+' LB',quiet,15),
    label('GROSS  '+fmt(s.gross)+' / 585,000 LB',s.gross>585000?amber:quiet,15));
  function hawkPlan(){
    const dap=kind===1,edge=dap?'#b2dcf7':'#b8d8c3',body=dap?'#475e6d':'#52665c';
    const panel=dap?'#657f8e':'#748778',deep='#17252e';
    const path=(d,fill,stroke,width)=>h('path',{d,fill:fill||'none',stroke:stroke||edge,strokeWidth:width||1.6,strokeLinejoin:'round'});
    // Plan coordinates are relative to each rotor mast, 33 px per metre.
    const side=flip=>h('g',{transform:flip?'scale(1 -1)':'translate(0 0)'},
      path('M72 33L98 44H146L158 33Z',panel),
      path('M122 42H141Q145 45 141 48H122Q118 45 122 42Z',deep,edge,1),
      path('M92 39L98 48H120L123 40Z',body),
      path('M77 48H116V52H77Z',deep,edge,1.2),
      dap&&path('M129 28L135 70H155L168 35Z',panel),
      dap&&path('M109 63H160V72H109L103 68Z',deep),
      dap&&path('M135 73H154V76H135Z',panel,edge,1));
    const top=flip=>h('g',{transform:flip?'scale(1 -1)':'translate(0 0)'},
      path('M27 3Q30 23 57 29L65 4Z',deep),
      path('M64 31L73 6H95L91 36Z',deep),
      path('M103 31V7H190V32 M132 7V34 M158 10V34 M103 22H190',null,deep,1.3),
      path('M173 14L192 34H250L279 25L275 17L227 12Z',panel),
      path('M194 19H239M200 25H236M201 29H243',null,deep,1.6),
      path('M227 29L235 17L280 22L278 29Z',deep),
      path('M239 19L237 28M249 21L248 28M259 22L258 28',null,edge,1),
      path('M155 0L168 15L181 0 M168 15V27',null,deep,2));
    function aircraft(i){
      const rear=i===2,station=rear?-2.35:8.37;
      const lateral=rear?(dap ? .21 : .41):(dap?-.255:-.50);
      const yaw=(rear?180:0)-(dap?8:5.5);
      const transform='translate('+(388+(3.245-station)*33)+' '+(96+lateral*33)+') rotate('+yaw+') translate(-168 0)';
      return h('g',{'data-hawk':i,transform},
        side(false),side(true),
        path('M20 0Q20 -28 63 -36L107 -40H201L273 -37L291 -14L425 -5V5L291 14L273 37L201 40H107L63 36Q20 28 20 0Z',body,edge,2),
        path('M21 -9H9L1 -4V4L9 9H21Z',deep),
        path('M71 -35V35M205 -30V30M298 -13V13 M344 -10V10 M389 -7V7',null,deep,1.3),
        // Extended pylon, upright stabilator panels and paired tail blades.
        path('M416 -6L465 -6L503 -4L513 0L503 4L465 6H416Z',body),
        path('M464 -6L470 -11H527L532 -8L493 -6Z M464 6L470 11H527L532 8L493 6Z',panel,edge,1.2),
        path('M440 -12L548 -15V-11L440 -9Z',deep,edge,1.1),
        path('M498 -2V-12',null,edge,3),
        h('circle',{cx:498,cy:-12,r:4,fill:panel,stroke:edge}),
        top(false),top(true),
        path('M123 0L144 -18L185 -15L208 0L185 15L144 18Z',panel),
        path('M151 -15L185 15M185 -15L151 15',null,deep,5),
        h('circle',{cx:168,cy:0,r:9,stroke:edge,strokeWidth:2,fill:deep}),
        path('M163 0H173 M168 -5V5',null,edge,2),
        ...[-1,1].map(d=>h('g',{key:d,transform:'scale(1 '+d+')'},
          path('M150 16L147 33L377 15L382 11L153 27L157 17Z',deep,edge,1),
          path('M182 14L196 22L428 15L433 10L200 16L188 11Z',deep,edge,1),
          path('M298 13L299 21 M362 10L363 18',null,'#c97a5d',4))));
    }
    return h('svg',{'data-hawk-plan':kind,viewBox:'0 0 776 192',width:776,height:192,style:{position:'absolute',left:0,top:502,pointerEvents:'none'}},
      aircraft(1),aircraft(2));
  }
  const base=Object.assign({},card,{top:198,height:221,paddingTop:19});
  function vehicleCard(){
    if(!helicopter&&s.on&&!s.quickPending)return h(m.Panel,{});
    const status=helicopter?c.loaded?'ON BOARD':c.external?'CHECK WEIGHT':c.pending?'VERIFYING':c.canAdd?'READY':'STANDBY':
      s.quickPending?s.quickHold||s.quickRetry?'CHECK LOAD':s.quickUnloading?'UNLOADING':'VERIFYING':s.canQuick?'READY':'STANDBY';
    const accent=status==='READY'?sky:status==='ON BOARD'?green:amber;
    const name=kind===1?'2 × MH-60M DAP':kind===2?'2 × 160th SOAR':s.mix?'MIXED LOAD':'M1A1 ABRAMS';
    const lbs=helicopter?2*hawk.share:s.mix?140000:126000;
    const op=m.instruction(s);
    const commands=[];
    const add=(text,action,ok,w,style)=>commands.push(button(text,action,ok,w,style));
    if(helicopter){
      if(c.canRelease||c.external)add('Keep external weights',()=>hawk.command('release',kind),c.canRelease,700,'light');
      else if(c.pending){
        add('Cancel',()=>hawk.command('cancel',kind),c.canCancel,222);
        add(c.canRetry?'Retry':'Verifying',()=>hawk.command('retry',kind),c.canRetry,463,'hot');
      }else if(c.active)add('Quick Unload',()=>hawk.command('remove',kind),c.canRemove,700,'light');
      else add('Quick Add',()=>hawk.command('add',kind),c.canAdd,700,'hot');
    }else if(s.quickUnloading){
      if(s.canKeepWeights)add('Keep external weights',()=>m.command('keepQuick'),true,700,'light');
      else add(op.text,()=>m.command(op.key),op.ok,700,'hot');
    }else if(s.quickPending){
      add('Cancel',()=>m.command('cancelQuick'),s.canCancelQuick,222);
      add(op.text,()=>m.command(op.key),op.ok,463,'hot');
    }else{
      const ramp=s.ready?'Ramp down':s.lower?'Lowering ramp':'Lower ramp';
      add(ramp,()=>m.command('ramp'),m.rampEnabled(s),186);
      add(s.mix?'Stage':op.text,()=>m.command(op.key),op.ok,247,'light');
      add('Quick Add',()=>m.command('quick',!!s.mix),s.canQuick,240,'hot');
    }
    const note=helicopter?c.loaded&&c.canRemove?'Quick Unload clears both Black Hawks and their payload weights.':c.reason||(c.canAdd?'Quick Add places both Black Hawks in the bay.':'Waiting for data'):
      s.quickReason||(s.mix?'Stage the convoy for animated loading, or add it now.':
      s.ready?'Load with the crew, or place the tank on board now.':'Lower the ramp for animated loading. Quick Add works with it closed.');
    const detail=helicopter?'12,511 lb each  /  Main blades folded  /  Covers and 24 chains':
      s.mix?'Abrams and two Oshkosh 4x4s  /  5 min 16 sec animated':'80 s drive, 32 s tie-down, 30 s crew exit.';
    return h(react.Fragment,null,
      h('div',{style:base},
        line({},h('div',null,label(name,'#f5f9ff',21),label(fmt(lbs)+' LB (SIM)',quiet,16,{marginLeft:16})),label(status,accent,16,{letterSpacing:1})),
        h('div',{style:{font:'16px Arial',color:quiet,marginTop:9}},detail),
        h('div',{style:{height:41,lineHeight:'41px',color:'#f2f6fa'}},note),
        line({marginTop:4},...commands),grossLine()),
      (s.clear||active)&&h('div',{style:{position:'absolute',top:0,left:0,width:1026,height:705,pointerEvents:'none',opacity:c.loaded?1:.74}},
        helicopter?hawkPlan():s.mix?m.convoy({on:1,mix:1,sec:254,pos:100}):m.vehicle({on:1,pos:100})));
  }
  function stockCard(){
    const compact=ad&&pair.every(w=>w>=10000);
    const field=(name,n)=>h('div',null,label(name,quiet,14),h('div',{style:{font:'bold 21px Arial',marginTop:6}},fmt(n)+' LB'));
    return h('div',{style:Object.assign({},base,compact?{width:361}:{})},
      line({},label(ad?'AIRDROP CARGO':'STATIC CARGO','#f2f6fa',20),label(s.clear?'EMPTY':stock?stock[0].toUpperCase():'CUSTOM',s.clear?quiet:green,16)),
      line({height:91},field('FORWARD',pair[0]),field('AFT',pair[1]),compact?null:field('TOTAL PAYLOAD',weight)),
      h('div',{style:{height:6,background:'#202b33',borderRadius:3,overflow:'hidden'}},
        h('div',{style:{height:6,width:Math.min(100,s.gross/5850)+'%',background:s.gross>585000?amber:sky}})),
      line({marginTop:17},label('GROSS',quiet,15),label(fmt(s.gross)+' / 585,000 LB',s.gross>585000?amber:quiet,16)));
  }
  const side=active?h('div',{style:Object.assign({},card,{left:15,width:240,top:198,height:221,padding:16})},
    label('LOAD STATUS',quiet,15,{letterSpacing:1}),
    ...[['Aircraft',s.parked?'Parked':s.ground?'On ground':'In flight'],['Rear ramp',s.ready?'Down':s.lower?'Moving':s.level?'Level':'Raised'],['Payload',fmt(weight)+' lb']].map(([k,v])=>line({height:52,borderBottom:'1px solid #4e5c65'},label(k,quiet,16),label(v,'#eef4fa',16)))):null;
  return h(react.Fragment,null,header,vehicle?vehicleCard():stockCard(),side,
    h('div',{style:Object.assign({},row,{position:'absolute',left:18,top:444,width:987,height:25})},
      label('FWD',quiet,15,{letterSpacing:1}),
      label(vehicle&&((!locked&&s.clear)||s.quickPending||c.pending||c.external)?'LOAD PREVIEW':'CARGO BAY',quiet,15,{letterSpacing:1.5}),
      label('AFT   /   RAMP',quiet,15,{letterSpacing:1})));
}
