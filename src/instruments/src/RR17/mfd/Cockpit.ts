import type {SimRead, DisplayRoute} from '../shared/Types';
import {rrProject} from './Projection';

// Keep the SDK texture, test pattern, range scale and flight plan registered.
export const wxScope = { y: 734, radius: 700, arc: Math.PI / 2 };

export function panelState(read: SimRead, side: string = 'P') {
  const mode = read('L:RR17_WX_PANEL', 'number');
  const test = read('L:RR17_WX_TEST', 'Bool') === 1;
  const tilt = Math.max(-14, Math.min(14, read('L:RR17_WX_TILT', 'number') || 0));
  const selected = read('L:RR17_' + side + '_WX_GAIN', 'number');
  // The panel's AUTO detent selects the normal receiver gain. Tilt is a
  // control indication only, as the simulator exposes a horizontal scan.
  const gain = selected === 1 || selected === 2 ? selected : 0;
  return {
    test, gain,
    off: !test && mode === 1,
    ground: mode === 3 || mode === 4,
    label: test ? 'RDR TEST' : mode === 1 ? 'RDR OFF' : mode === 3 ? 'MAP1' : mode === 4 ? 'MAP2' :
      gain === 0 ? 'WX AUTO' : 'WX MAN',
    tilt: (tilt > 0 ? '+' : '') + tilt + '\u00b0',
  };
}
// TO 1C-17A-1, display alignment test. Keep MFD page and source selection.
export function alignment(g:CanvasRenderingContext2D){
  g.fillStyle='#000';g.fillRect(0,0,800,760);
  g.save();g.translate(400,380);g.lineWidth=2;g.strokeStyle='#fff';
  g.beginPath();
  for(let i=-6;i<=6;i++){
    g.moveTo(i*60,-360);g.lineTo(i*60,360);g.moveTo(-360,i*60);g.lineTo(360,i*60);
  }
  g.stroke();g.lineWidth=5;
  ['#ff3340','#28fe51','#386aff'].forEach((c,i)=>{
    g.strokeStyle=c;g.beginPath();g.arc(0,0,60+i*120,0,Math.PI*2);g.stroke();
  });g.restore();
}
// Explicit TEST only. Retain the FM Fig 1-268 green ground-map bands.
// The supplied WX AUTO reference has a magenta central sector in TEST.
// Native precipitation data cannot identify turbulence or windshear.
export function bandTest(g: CanvasRenderingContext2D, y: number, r: number, arc: number, ground: boolean) {
  g.save();
  g.translate(400, y);
  function sector(color: string, fraction: number, width = arc) {
    g.fillStyle = color;
    g.beginPath();
    g.moveTo(0, 0);
    g.arc(0, 0, r * fraction, -(Math.PI + width) / 2, (width - Math.PI) / 2);
    g.closePath();
    g.fill();
  }
  if (ground) {
    const bands = ['#4fff54', '#13612c', '#32cb45', '#93ff85', '#2ea441', '#010308', '#42cd48'];
    for (let i = bands.length - 1; i >= 0; i--) sector(bands[i], (i + 1) / 8);
  } else {
    sector('#ff0000', .82);
    sector('#ffff00', .75);
    sector('#ff00ff', .75, Math.min(arc, Math.PI / 3));
    sector('#00ff00', .48);
    sector('#010308', .38);
  }
  g.restore();
}
export function scope(read:SimRead,side:string){
 const k='L:RR17_'+side+'_';
 const pos=read(k+'TFC_POS','number')||0;
 const interval=2**Math.max(0,Math.min(4,read(k+'RING','number')||0));
 return {pos,interval,range:4000*interval/6076.1155,y:[664,375,90][pos]||375,r:pos===1?296:565};
}
export function ppiPlan(g:CanvasRenderingContext2D,read:SimRead,side:string,route:DisplayRoute,taws:boolean){
 const pos={lat:read('PLANE LATITUDE','degrees'),lon:read('PLANE LONGITUDE','degrees')};
 const h=read('PLANE HEADING DEGREES TRUE','degrees');
 const range=[5,10,20,40,80,160,320][read('L:RR17_'+side+'_RADAR_RANGE','enum')]||20;
 const r=taws?515:wxScope.radius,y=taws?610:wxScope.y;
 g.save();g.font='bold 19px Consolas,monospace';g.textAlign='left';g.fillStyle='#ff72ec';
 const ok=route.points.length>0&&[pos.lat,pos.lon,h].every(Number.isFinite);
 g.fillText(ok?'PLN':'NO PLAN',28,88);
 if(ok){
   g.beginPath();g.moveTo(400,y);g.arc(400,y,r,taws?-Math.PI:-(Math.PI+wxScope.arc)/2,taws?0:(wxScope.arc-Math.PI)/2);g.clip();
   g.strokeStyle='#ff72ec';g.lineWidth=2;g.beginPath();let connect=false;
   const points=route.samples||route.points;
   for(const pt of points){
     if(!pt||!Number.isFinite(pt.lat)||!Number.isFinite(pt.lon)){connect=false;continue;}
     const [a,b]=rrProject(pos,pt,h);
     if(connect && !(pt as {gap?:boolean}).gap)g.lineTo(400+a*r/range,y+b*r/range);else g.moveTo(400+a*r/range,y+b*r/range);
     connect=true;
   }g.stroke();
   for(const pt of route.points){
     if(pt.hidden||!Number.isFinite(pt.lat)||!Number.isFinite(pt.lon))continue;
     const [a,b]=rrProject(pos,pt,h);g.fillRect(397+a*r/range,y-3+b*r/range,6,6);
   }
 }g.restore();
}
