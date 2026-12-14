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
    'The loader did not spawn. Check the Tunner package.', 'Service timed out. Check both stations.',
    'Payload unconfirmed. Check the Cargo tab before retrying.', 'Loader removed. Check the Cargo tab.',
    'Ramp contact unconfirmed. Check the loader and try again on a level apron.'];
const prefix = 'L:RR_C17_TUNNER_';
const amber = '#ffb531', white = '#f0f3f5', grey = '#b0bbc1', mint = '#9ed8bd';
const label = {fontSize: 17, letterSpacing: 1.5, fontWeight: 600, color: grey};
const row: React.CSSProperties = {display:'flex',alignItems:'center',justifyContent:'space-between'};
const button: React.CSSProperties = {fontFamily:'inherit',fontSize:20,fontWeight:600,color:white,
    border:'1px solid #697881',borderRadius:5,background:'#343c42',height:56,cursor:'pointer',padding:'0 18px'};
const clamp = (x: number) => Math.min(1,Math.max(0,x));

function LoadPlan({approach,transfer,locked,finished,show}: {approach:number,transfer:number,locked:boolean,finished:boolean,show:boolean}) {
    // Scale is 13.5 px/m. The six trajectories follow the same handedness as the aircraft.
    const front = 542 - 324 * (1 - clamp(approach));
    const u=clamp(24*approach/19);
    const offset=1.65*(1-u*u*u*(10+u*(-15+6*u)))*13.5;
    const yaw=Math.atan(-1.65*30*u*u*(1-u)*(1-u)/19)*180/Math.PI;
    const truck='translate(0 '+offset+') rotate('+yaw+' '+(front-101.25)+' 112)';
    const slots = [8.97883,6.45867,3.9142];
    return <svg width="976" height="223" viewBox="0 0 976 223" style={{display:'block',backgroundColor:'#192126',borderRadius:6}}>
        <defs><pattern id="tunner-grid" width="27" height="27" patternUnits="userSpaceOnUse">
            <path d="M0 27V0H27" stroke="#283138" strokeWidth="1.3" fill="none"/></pattern></defs>
        <rect width="976" height="223" fill="url(#tunner-grid)"/>
        <path d="M338 73L501 94L614 63L671 47H977V177H671L614 161L501 130L338 151L321 140L457 112L321 84Z" fill="#28333b" stroke="#495861" strokeWidth="1.3"/>
        <path d="M692 47L791 -8H857L812 47M692 177L791 232H857L812 177" fill="#39474f" stroke="#586973"/>
        <path d="M545 84L631 76H954V148H631L545 140Z" stroke="#788891" fill="#1c262b" strokeWidth="1.5"/>
        <path d="M548 93H943M548 131H943M631 77V147" stroke="#495861" strokeWidth="2" strokeDasharray="8 5"/>
        <path d="M8 112H956" stroke="#b79759" strokeDasharray="9 7" strokeWidth="1.5"/>
        {slots.map(z=> <g key={z} fill="none" stroke="#81929b" strokeDasharray="4 3">
            <rect x={716+z*13.5} y={85} width={31} height={25}/><rect x={716+z*13.5} y={114} width={31} height={25}/></g>)}
        {!finished && <g transform={truck+' translate('+front+' 112)'} opacity={show?1:.32}>
            <rect x="-202" y="-26" width="202" height="52" rx="3" fill="#586756" stroke="#b8c7a7" strokeWidth="1.6"/>
            <rect x="-35" y="-37" width="28" height="16" rx="2" fill="#93a385" stroke="#c6d8be"/>
            <path d="M-14 -36V-23" stroke="#303b39" strokeWidth="4"/>
            {Array.from({length:40},(_,i)=><rect key={i} x={-199+i*5} y="-17" width="2.5" height="34" fill="#93a092"/>)}
            <path d="M-195 -21H-42M-195 21H-5" stroke="#d1d8cc" strokeWidth="1.8"/>
        </g>}
        {[0,1,2,3,4,5].map(i=>{
            const end=slots[Math.floor(i/2)];
            const z=Math.min(end,6.075-2.43*i-21.5+33*transfer);
            const u=clamp((z+12.4)/4.25);
            const x=locked?731+13.5*end:front+13.5*(14+z);
            const y=112+(i%2?1:-1)*14.59*(locked?1:u*u*(3-2*u));
            return <g key={i} transform={(locked?'':truck+' ')+'translate('+x+' '+y+')'} opacity={show?1:.28}>
                <rect x="-14.7" y="-12" width="29.4" height="24" rx="1" fill={locked||z>=end-.02?mint:'#e9b765'} stroke="#111a1e"/>
                <path d="M-9 -12V12M9 -12V12M-14.5 0H14.5" stroke="#3c3c32" strokeWidth="2" opacity=".63"/>
            </g>;
        })}
        <g style={{fontFamily:'system-ui',letterSpacing:1.2}}>
            <text x="21" y="31" style={{fontSize:15,fill:grey}}>APPROACH</text>
            <text x="545" y="31" style={{fontSize:15,fill:grey}}>RAMP</text>
            <text x="769" y="31" style={{fontSize:15,fill:grey}}>FWD</text>
            <text x="21" y="201" style={{fontSize:15,fill:grey}}>PLAN VIEW</text>
        </g>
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
    const busy=phase>=1 && phase<=8;
    const done=phase===9 && Math.abs(fwd-14000)<.5 && Math.abs(aft)<.1;
    const parked=!!onGround && !!brake && Math.abs(speed)<=.1;
    const level=door===50 && !!b4 && !b5;
    const empty=Math.abs(fwd)<=.1 && Math.abs(aft)<=.1;
    const enough=gross>100000 && gross+14000<=585000;
    const enabled=!!ready && parked && level && mode===0 && empty && enough && !busy && !request && !abort;
    const active=busy||done;
    const clearOfRamp=phase===8 && approach===0;
    const advice=!ready?'Waiting for the Tunner service. Check the package in Community.':
        clearOfRamp?'The empty loader will stay here for 15 seconds. Press Cancel to dismiss it now.':
        phase===5?'Loader aligned and bridge deployed. Keep the brake set and the ramp level.':
        busy?'Keep the brake set and the ramp level. You can leave this tab.':
        done?'Forward station confirmed. The loader is clear of the aircraft.':
        !parked?'Park on a level apron and set the parking brake.':
        mode!==0 || !empty?'On Cargo, choose Static Cargo and Empty to prepare both stations.':
        !level?'Select Level ramp below. This uses the aircraft’s AIRDROP position.':
        !enough?'Check the aircraft’s gross weight before loading.':
        error && faults[error]?faults[error]:'Leave 40 m of clear pavement behind the open ramp.';
    const status=!ready?'Service offline':clearOfRamp?'Parked clear':active?stages[phase]:phase===10?'Service stopped':enabled?'Ready to dispatch':'Prepare aircraft';
    const control=(text:string,fn:()=>void,ok:boolean,w:number,style:React.CSSProperties={})=>
        <button type="button" disabled={!ok} onClick={()=>{if(ok)fn();}} style={{...button,width:w,...style,opacity:ok?1:.45,cursor:ok?'pointer':'default'}}>{text}</button>;
    const indicator=(title:string,pass:boolean,txt:string)=><div style={{width:224}}>
        <div style={label}>{title}</div>
        <div style={{fontSize:23,color:pass?mint:white,fontWeight:600,marginTop:6}}>{txt}</div>
    </div>;
    return <div style={{position:'absolute',top:0,left:0,width:1040,height:755,padding:'22px 32px',boxSizing:'border-box',color:white,background:'#22262a',fontFamily:'system-ui'}}>
        <div style={{...row,height:60}}>
            <div style={{fontSize:34,fontWeight:600}}>Tunner 60K</div>
            <div style={{fontSize:21,color:grey}}>6 PALLETS &nbsp; / &nbsp; 14,000 LB &nbsp; / &nbsp; FWD</div>
        </div>
        <LoadPlan approach={active?approach:0} transfer={active?transfer:0} locked={done||phase===7||phase===8} finished={done} show={active||empty}/>
        <div style={{...row,height:85,borderBottom:'1px solid #495159'}}>
            {indicator('AIRCRAFT',parked,parked?'Parked':'Check brake')}
            {indicator('REAR RAMP',level,level?'Level':door===100?'Ground':door===50?'Opening':'Closed')}
            {indicator('FORWARD BAY',done||empty,active?inside+' / 6 aboard':empty?'Empty':Math.round(fwd)+' lb')}
            {indicator('ROLLER DECK',busy,active?Number(height).toFixed(2)+' m':'Standby')}
        </div>
        <div style={{...row,marginTop:20}}>
            <div style={{fontSize:27,color:done?mint:amber,fontWeight:600}}>{status}</div>
            <span style={{color:grey,fontSize:19}}>{active?Math.round(100*transfer)+'% transferred':'Static cargo'}</span>
        </div>
        <div style={{marginTop:9,height:6,background:'#454d54'}}><div style={{height:6,width:(active?100*transfer:0)+'%',background:done?mint:amber}}/></div>
        <div style={{fontSize:20,color:white,height:62,paddingTop:12,boxSizing:'border-box'}}>{advice}</div>
        <div style={row}>
            {control(level?'Ramp level':'Level ramp',()=>setDoor(50),parked&&!busy&&!level&&!!ready,216)}
            {control('Load six pallets',()=>setRequest(1),enabled,481,{background:amber,border:'0',color:'#192126',fontWeight:700})}
            {control('Cancel',()=>setAbort(1),!!ready&&(busy||!!request)&&!abort,234,{color:'#ffab9b'})}
        </div>
        <div style={{...row,marginTop:26,paddingTop:20,borderTop:'1px solid #495159'}}>
            <div style={{display:'flex',alignItems:'center'}}>
                <span style={{...label,marginRight:16}}>DECK TRIM</span>
                {control('−',()=>setTrim(trim-2),!busy&&!!ready&&trim>-20,58)}
                <div style={{fontSize:21,width:100,textAlign:'center'}}>{trim>0?'+':''}{trim} cm</div>
                {control('+',()=>setTrim(trim+2),!busy&&!!ready&&trim<20,58)}
            </div>
            <div style={{fontSize:17,color:grey}}>Trim adjusts the next lift in 2 cm steps.</div>
        </div>
    </div>;
};
