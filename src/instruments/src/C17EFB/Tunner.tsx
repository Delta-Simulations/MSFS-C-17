import React from 'react';
import { useSimVar } from '../Hooks/simVars';

const stages = ['Ready to dispatch', 'Checking ramp clearance', 'Calling loader', 'Approaching ramp',
    'Matching deck height', 'Transferring pallets', 'Checking payload', 'Lowering deck',
    'Backing clear', 'Load complete', 'Service stopped'];
const faults = ['', 'Use a supported Delta C-17 4.7.0 livery.', 'Stop and set the parking brake.',
    'Select the level ramp and let the rear door open.', 'Choose Static Cargo on the Cargo tab.',
    'Check both stations on the Cargo tab. This load needs an empty bay.',
    'Unable to read the payload stations.', 'The load would exceed the aircraft weight limit.',
    'Check apron slope and deck trim.', 'The aircraft moved during loading.',
    'Loader unavailable. Check the C-17 installation.', 'Service timed out. Check both stations.',
    'Payload unconfirmed. Check the Cargo tab before retrying.', 'Loader removed. Check the Cargo tab.',
    'Ramp contact unconfirmed. Check the loader and try again on a level apron.',
    'Select a supported cargo and Tunner combination.', 'Check the selected cargo mode.'];
const prefix = 'L:RR_C17_TUNNER_';
const amber = '#ffb531', white = '#f0f3f5', grey = '#b0bbc1', mint = '#9ed8bd';
const label = {fontSize: 17, letterSpacing: 1.5, fontWeight: 600, color: grey};
const row: React.CSSProperties = {display:'flex',alignItems:'center',justifyContent:'space-between'};
const button: React.CSSProperties = {fontFamily:'inherit',fontSize:20,fontWeight:600,color:white,
    border:'1px solid #697881',borderRadius:5,background:'#343c42',height:56,cursor:'pointer',padding:'0 18px'};
const presets = [
    {type:'pallets', count:6, lb:14000}, {type:'pallets', count:12, lb:28000},
    {type:'ISUs', count:6, lb:22000}, {type:'ISUs', count:12, lb:44000},
    {type:'A-22s', count:22, lb:24000}
];
const fmt = (lb:number) => Math.round(lb).toString().replace(/\B(?=(\d{3})+(?!\d))/g,',');
const clamp = (v:number) => Math.max(0,Math.min(1,v));
const smooth = (v:number) => clamp(v)**2*(3-2*clamp(v));

function Plan({isu,drop,full,approach,rearApproach,first,second,forward,aft,gone,bridge,rearBridge,show}:
    {isu:boolean,drop:boolean,full:boolean,approach:number,rearApproach:number,first:number,second:number,
     forward:boolean,aft:boolean,gone:boolean,bridge:number,rearBridge:number,show:boolean}) {
    const scale=10.5, zero=817, center=95;
    // The tablet's global SVG text rule overrides presentation attributes.
    const planLabel={fontSize:14,letterSpacing:1.5,fill:grey};
    // Project each truck from its own parking space using the same path as the controller.
    const project = (rear:boolean, progress:number) => {
        const dock=rear?36.8:21.5;
        const distance=rear?24.2:full?39.5:24;
        const merge=rear?19.2:full?29:19;
        const offset=rear?-4.25:full?4.25:1.65;
        const q=clamp(progress), u=clamp(distance*q/merge);
        const slope=-offset*30*u*u*(1-u)*(1-u)/merge;
        const x=zero-(dock+distance*(1-q))*scale;
        const y=center+offset*(1-u*u*u*(10+u*(-15+6*u)))*scale;
        const angle=Math.atan(slope)*180/Math.PI;
        // Keep the labels horizontal and outside the turning decks.
        const caption=rear?Math.max(18,y-30-43*Math.abs(slope)):Math.min(182,y+39+46*Math.abs(slope));
        return {x,y,dock,caption,extension:clamp(rear?rearBridge:bridge),
            pose:'translate('+x+' '+y+') rotate('+angle+')'};
    };
    const trucks=[project(false,approach)];
    // SimVars can arrive one frame apart when switching to A-22s.
    if(full||drop)trucks.push(project(true,rearApproach));
    const data = Array.from({length:drop?22:full?12:6},(_,n)=>{
        const rear=n>=(drop?12:6), i=n%(drop?12:6), line=Math.floor(i/2);
        const slot=drop?[9.032,7.503,5.999,4.514,2.981,1.481,-.017,-1.481,-2.973,-4.508,-6.066][Math.floor(n/2)]:isu?(rear?[1.543,-1.238,-3.998]:[9.808,7.027,4.268])[line]
                      :(rear?[1.331,-1.251,-3.859]:[8.979,6.459,3.914])[line];
        const parked=rear?aft:forward;
        const start=drop?(rear?3.8:4.75)-1.9*line:6.075-2.43*i;
        const truck=trucks[rear?1:0];
        const remaining=truck.dock+slot-start-(rear?41*second:33*first);
        const gap=remaining>=.8?remaining:Math.max(0,remaining+.8)**2/3.2;
        const z=slot-gap;
        const y=(i%2?1:-1)*(drop?.866355:isu?(i%2?1.05:.924):1.08)*scale;
        const tx=zero+slot*scale, ty=center+y;
        const lateral=y*(drop?(.69+.176355*smooth((z+12.4)/4.25))/.866355:smooth((z+12.4)/4.25));
        const pose=parked?'translate('+tx+' '+ty+')':truck.pose+' translate('+((truck.dock+z)*scale)+' '+lateral+')';
        return {n,parked,tx,ty,pose};
    });
    return <svg width="976" height="190" viewBox="0 0 976 190" style={{display:'block',background:'#141b20'}}>
        <defs><pattern id="tunnerGrid" width="42" height="42" patternUnits="userSpaceOnUse">
            <path d="M0 42V0H42" fill="none" stroke="#202a31" strokeWidth="1.4"/></pattern></defs>
        <rect width="976" height="190" fill="url(#tunnerGrid)"/>
        <path d="M470 50L622 75L724 48H975V142H724L622 115L470 140L465 133L553 95L465 57Z" fill="#2a353e" stroke="#46545f"/>
        <path d="M776 48L868 0H938L891 48M776 142L868 190H938L891 142" fill="#37454f"/>
        <path d="M673 76L721 66H952V124H721L673 114Z" fill="#1a242b" stroke="#8296a2"/>
        <path d="M12 95H953" stroke="#b79759" strokeDasharray="9 6"/>
        {full && [-1,1].map(sign=><rect key={sign} x={zero-61*scale-84} y={center+sign*4.25*scale-25}
            width="168" height="50" rx="3" fill="none" stroke="#6b787d" strokeDasharray="5 5"/>)}
        {data.map(d=><rect key={d.n} x={d.tx-(drop?7:12)} y={d.ty-(drop?7:10)} width={drop?14:24} height={drop?14:20} rx="1" fill="none" stroke="#84939d" strokeDasharray="3 3"/>)}
        {!gone && trucks.map((truck,i)=><g key={i} opacity={show?1:.35}>
            <g data-tunner={i+1} transform={truck.pose}>
                <rect x="-79" y="-20" width="158" height="40" rx="3" fill="#4f5f52" stroke="#bac9b6" strokeWidth="1.5"/>
                {Array.from({length:32},(_,j)=><path key={j} d={'M'+(-76+j*4.85)+' -16v32'} stroke="#81907b" strokeWidth="2"/>)}
                <rect x="49" y="-29" width="22" height="10" rx="2" fill="#91a492" stroke="#c0d0c1"/>
                <rect x="78" y="-14" width={truck.extension*8} height="28" fill="#baccba"/>
            </g>
            <text x={truck.x} y={truck.caption} textAnchor="middle" style={{...planLabel,fill:'#b5c5bc'}}>{i?'TUNNER 2':'TUNNER 1'}</text>
        </g>)}
        {data.map(d=><g key={d.n} data-load={d.n} transform={d.pose+(drop?' scale(.56 .67)':'')} opacity={show?1:.23}>
            <rect x="-11.8" y="-9.7" width="23.6" height="19.4" rx={isu?1:3} fill={d.parked?mint:amber} stroke="#131a21" strokeWidth="1.4"/>
            <path d={drop?'M-9 0H9M0 -7V7M-6 -5H6V5H-6Z':isu?'M-7 -7V7M-3 -7V7M1 -7V7M5 -7V7M9 -7V7':'M-9 -7L9 7M-9 7L9 -7M-6 -8V8M6 -8V8'} stroke="#393b36" strokeWidth="1.2" opacity=".75"/>
        </g>)}
        <text style={planLabel} x="14" y="22">PLAN VIEW</text>
        <text style={planLabel} x="674" y="32">RAMP</text>
        <text style={planLabel} x="778" y="60">AFT</text>
        <text style={planLabel} x="875" y="60">FWD</text>
    </svg>;
}

export const Tunner = () => {
    const [ready] = useSimVar(prefix+'READY','number',250);
    const [phase] = useSimVar(prefix+'PHASE','number',100);
    const [error] = useSimVar(prefix+'ERROR','number',100);
    const [request,setRequest] = useSimVar(prefix+'REQUEST','number',100);
    const [abort,setAbort] = useSimVar(prefix+'ABORT','number',100);
    const [approach] = useSimVar(prefix+'APPROACH','number',65);
    const [transfer] = useSimVar(prefix+'TRANSFER','number',65);
    const [height] = useSimVar(prefix+'DECK_M','number',100);
    const [inside] = useSimVar(prefix+'LOADED','number',100);
    const [trim,setTrim] = useSimVar(prefix+'TRIM_CM','number',100);
    const [onGround] = useSimVar('SIM ON GROUND','bool',200);
    const [brake] = useSimVar('BRAKE PARKING POSITION','bool',200);
    const [speed] = useSimVar('GROUND VELOCITY','meters per second',200);
    const [door,setDoor] = useSimVar('L:C17_CargoDoor_POS','enum',100);
    const [b4] = useSimVar('LIGHT BEACON:4','bool',100);
    const [b5] = useSimVar('LIGHT BEACON:5','bool',100);
    const [mode] = useSimVar('L:C17_PAYLOAD_MODE','BOOL',200);
    const [fwd] = useSimVar('PAYLOAD STATION WEIGHT:3','pounds',200);
    const [aft] = useSimVar('PAYLOAD STATION WEIGHT:4','pounds',200);
    const [gross] = useSimVar('TOTAL WEIGHT','pounds',300);
    const [cargo,setCargo] = useSimVar(prefix+'CARGO','number',75);
    const [full,setFull] = useSimVar(prefix+'FULL','number',75);
    const [latched] = useSimVar(prefix+'ACTIVE_CARGO','number',75);
    const [dual] = useSimVar(prefix+'ACTIVE_FULL','number',75);
    const [pass] = useSimVar(prefix+'PASS','number',75);
    const [rear] = useSimVar(prefix+'REAR_TRANSFER','number',65);
    const [bridge] = useSimVar(prefix+'BRIDGE','number',75);
    const [rearApproach] = useSimVar(prefix+'REAR_APPROACH','number',65);
    const [rearBridge] = useSimVar(prefix+'REAR_BRIDGE','number',75);
    const [rearHeight] = useSimVar(prefix+'REAR_DECK_M','number',100);
    const [independent] = useSimVar(prefix+'INDEPENDENT_SUPPORTED','number',250);
    const [expanded] = useSimVar(prefix+'ISU_SUPPORTED','number',250);
    const [airdrop] = useSimVar(prefix+'A22_SUPPORTED','number',250);
    const busy=phase>=1 && phase<=8;
    const empty=Math.abs(fwd)<=.1 && Math.abs(aft)<=.1;
    const finished=phase===9&&!empty;
    const active=busy||finished;
    const selected=active?latched:cargo;
    const two=!!(active?dual:full);
    const isu=selected===1, drop=selected===2;
    const index=drop?4:(isu?2:0)+(two?1:0);
    const item=presets[index];
    const available=(n:number)=>!!expanded&&(presets[n].count===6||!!independent)&&(n!==4||!!airdrop);
    const supported=available(index);
    const target=item.lb/(two?2:1);
    const frontOK=Math.abs(fwd-target)<.5;
    const rearOK=Math.abs(aft-(two?target:0))<.5;
    const done=finished&&frontOK&&rearOK;
    const parked=!!onGround && !!brake && Math.abs(speed)<=.1;
    const level=door===50 && !!b4 && !b5;
    const enough=gross>100000 && gross+item.lb<=585000;
    const free=!busy&&!request&&!abort;
    const correctMode=mode===(drop?1:0);
    const enabled=!!ready&&supported&&parked&&level&&correctMode&&empty&&enough&&free&&(!drop||two);
    const clearOfRamp=phase===8&&approach===0&&(!two||rearApproach===0);
    const percent=done?100:busy?Math.round(100*(two?(transfer+rear)/2:transfer)):0;
    const status=!ready?'Service offline':clearOfRamp?'Parked clear':
        two&&phase===2?'Calling both Tunners':
        two&&phase===3?(approach<1?'Tunner 1 approaching ramp':rearApproach===0?'Checking ramp contact':
            rearApproach<1?'Tunner 2 lining up behind Tunner 1':'Checking deck alignment'):
        two&&phase===4?(rearBridge>0?'Connecting decks':'Matching deck heights'):
        two&&phase===7?'Disconnecting and lowering decks':
        two&&phase===8?(rearApproach>0?'Tunner 2 backing clear':'Tunner 1 returning to park'):
        phase===5?
        (pass===2?'Feeding across front deck':'Loading forward bay'):
        busy?stages[phase]:done?'Load complete':phase===10?'Service stopped':enabled?'Ready to load':'Prepare aircraft';
    const advice=!ready?'Check that the C-17 build matches your simulator version.':
        !supported?'This C-17 build does not support the selected load.':
        clearOfRamp&&two?'Both Tunners are parked side by side for 15 seconds. Cancel dismisses them now.':
        clearOfRamp?'Parked for 15 seconds. Cancel dismisses the empty equipment now.':
        busy?'Keep the parking brake set and the ramp level. You can leave this tab.':
        done?(drop?'All 22 A-22s aboard. Use the C-17 Cargo tab for airdrop controls.':'Payload confirmed. The ramp is clear.'):
        phase===10&&error===4?'On the Cargo tab, choose '+(drop?'Airdrop Cargo.':'Static Cargo.'):
        phase===10&&error&&faults[error]?faults[error]:
        !parked?'Park on a level apron and set the parking brake.':
        !empty?'Cargo is already aboard. Empty both stations on the Cargo tab before loading.':
        !correctMode?'On the Cargo tab, choose '+(drop?'Airdrop Cargo.':'Static Cargo.'):
        !level?'Select Level ramp to prepare the rear door.':
        !enough?'This load would exceed the aircraft weight limit.':
        !independent?'Update the C-17 to use two independent trucks.':
        two?'Leave 60 m clear behind the ramp and 10 m on each side of the centerline.':
        'Leave 40 m of clear pavement behind the ramp.';
    const control=(text:string,fn:()=>void,ok:boolean,w:number,style:React.CSSProperties={})=>
        <button type="button" disabled={!ok} onClick={()=>{if(ok)fn();}} style={{...button,width:w,...style,opacity:ok?1:.45,cursor:ok?'pointer':'default'}}>{text}</button>;
    const indicator=(title:string,pass:boolean,txt:string)=><div style={{width:216}}>
        <div style={label}>{title}</div>
        <div style={{fontSize:21,color:pass?mint:white,fontWeight:600,marginTop:3}}>{txt}</div>
    </div>;
    const choose=(n:number)=>{
        if(!free||!empty||!available(n))return;
        setCargo(n===4?2:n>=2?1:0);
        setFull(n===1||n===3||n===4?1:0);
    };
    return <div style={{position:'absolute',top:0,left:0,width:1040,height:755,padding:'14px 32px',boxSizing:'border-box',color:white,background:'#22262a',fontFamily:'system-ui'}}>
        <div style={{...row,height:49}}>
            <div style={{fontSize:30,fontWeight:600}}>Tunner 60K</div>
            <span style={{fontSize:18,color:grey}}>{drop?'AIRDROP':two?'FWD + AFT':'FORWARD'} &nbsp; / &nbsp; {fmt(item.lb)} LB</span>
        </div>
        <div style={{...row,marginBottom:12}}>
            {presets.map((p,n)=>{
                const picked=index===n;
                const ok=free&&empty&&available(n);
                return <button type="button" key={n} disabled={!ok} aria-pressed={picked} onClick={()=>choose(n)}
                    style={{...button,width:188,height:82,padding:0,textAlign:'left',paddingLeft:14,opacity:ok||picked?1:.52,
                    border:picked?'2px solid '+amber:'1px solid #596670',background:picked?'#423a2a':'#30383e',cursor:ok?'pointer':'default'}}>
                    <span style={{display:'block',fontSize:21,color:picked?amber:white}}>{p.count} {p.type}</span>
                    <span style={{display:'block',marginTop:6,fontSize:15,fontWeight:500,color:picked?white:grey}}>
                    {p.count===6?'1 Tunner':'2 Tunners'} · {p.lb/1000}k lb</span>
                </button>;
            })}
        </div>
        <Plan isu={isu} drop={drop} full={two} approach={active?approach:0} first={active?transfer:0}
            rearApproach={active?rearApproach:0} rearBridge={busy?rearBridge:0}
            second={active?rear:0} forward={active&&frontOK&&(!drop||rearOK)}
            aft={active&&two&&rearOK&&frontOK} gone={done} bridge={busy?bridge:0} show={active||empty}/>
        <div style={{...row,height:74,borderBottom:'1px solid #495159'}}>
            {indicator('AIRCRAFT',parked,parked?'Parked':'Check brake')}
            {indicator('REAR RAMP',level,level?'Level':door===100?'Ground':door===50?'Opening':'Closed')}
            {indicator('CARGO BAY',done||empty,active?inside+' / '+item.count+' aboard':empty?'Empty':fmt(fwd+aft)+' lb')}
            {indicator(two?'DECKS 1 / 2':'DECK HEIGHT',busy,busy?
                height.toFixed(2)+(two?' / '+rearHeight.toFixed(2):'')+' m':'Standby')}
        </div>
        <div style={{...row,marginTop:13}}>
            <div style={{fontSize:25,color:done?mint:amber,fontWeight:600}}>{status}</div>
            <span style={{color:grey,fontSize:18}}>{active?percent+'% transferred':drop?'Delta A-22 · Airdrop Cargo':'Static Cargo'}</span>
        </div>
        <div style={{marginTop:8,height:5,background:'#454d54'}}><div style={{height:5,width:percent+'%',background:done?mint:amber}}/></div>
        <div style={{fontSize:19,height:55,paddingTop:11,boxSizing:'border-box'}}>{advice}</div>
        <div style={row}>
            {control(level?'Ramp level':'Level ramp',()=>setDoor(50),parked&&free&&!level&&!!ready,215)}
            {control('Load '+item.count+' '+item.type,()=>setRequest(1),enabled,495,{background:amber,border:0,color:'#192126',fontWeight:700})}
            {control('Cancel',()=>setAbort(1),!!ready&&(busy||!!request)&&!abort,230,{color:'#ffab9b'})}
        </div>
        <div style={{...row,marginTop:21,paddingTop:16,borderTop:'1px solid #495159'}}>
            <div style={{display:'flex',alignItems:'center'}}>
                <span style={{...label,marginRight:16}}>DECK TRIM</span>
                {control('−',()=>setTrim(trim-2),free&&!!ready&&trim>-20,58)}
                <div style={{fontSize:21,width:100,textAlign:'center'}}>{trim>0?'+':''}{trim} cm</div>
                {control('+',()=>setTrim(trim+2),free&&!!ready&&trim<20,58)}
            </div>
            <div style={{fontSize:17,color:grey}}>Trim adjusts the next lift in 2 cm steps.</div>
        </div>
    </div>;
};
