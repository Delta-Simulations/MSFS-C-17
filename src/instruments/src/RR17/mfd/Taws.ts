import type { DisplayRoute, Side, SimRead } from '../shared/Types';
import { rrProject } from './Projection';
import { rrSamples } from './Navigation';

// Fig 1-220C. Keep the route on its own plane above the native terrain image.
// Ground references are a separate ND MAP/CHART layer, never a TAWS warning.
export function drawTaws(g: CanvasRenderingContext2D, read: SimRead, side: Side,
  route: DisplayRoute = { points: [] }, visible: boolean) {
  const key = 'L:RR17_' + side + '_';
  if (read(key + 'PPI_PLN', 'bool') !== 1) return;
  const range = [5, 10, 20, 40, 80, 160, 320][read(key + 'RADAR_RANGE','enum')] || 20;
  const h = read('PLANE HEADING DEGREES TRUE','degrees');
  const pos = {lat:read('PLANE LATITUDE','degrees'),lon:read('PLANE LONGITUDE','degrees')};
  const ok = route.state === 2 && route.points.length >= 2 &&
    [pos.lat, pos.lon, h].every(Number.isFinite) && Math.abs(pos.lat) <= 90 && Math.abs(pos.lon) <= 180;
  const color = '#ff46ed';
  const project = p => {
    const [east, south] = rrProject(pos, p, h);
    return [400 + east * 515/range, 610 + south * 515/range];
  };
  function star(x: number,y: number) {
    g.beginPath();
    for (let i=0;i<8;i++) {
      const r = i%2 ? 3 : 12, a = Math.PI*i/4;
      const u=x+Math.cos(a)*r, v=y+Math.sin(a)*r;
      if(i) g.lineTo(u,v); else g.moveTo(u,v);
    }
    g.closePath();
    g.fillStyle='#030609'; g.fill();
    g.strokeStyle=color; g.lineWidth=2; g.stroke();
  }
  g.save();
  g.textBaseline='middle';
  g.textAlign='left';
  g.fillStyle=color; g.font='bold 21px Consolas, monospace';
  if (!ok) {
    g.fillText('NO PLAN',32,85);
    g.restore();
    return;
  }
  star(195,44);
  g.save();
  g.beginPath(); g.rect(15,92,770,516); g.clip();
  g.beginPath(); g.arc(400,610,512,-Math.PI,0); g.closePath(); g.clip();
  // Mask the aircraft marker and loss-of-video annunciation when present.
  function excluded(x: number, y: number, w: number, height: number) {
    g.beginPath(); g.rect(0,0,800,760); g.rect(x,y,w,height); g.clip('evenodd');
  }
  excluded(383,584,34,32);
  if(!visible) excluded(246,381,308,42);
  const samples = route.samples || (route.samples = rrSamples(route.points));
  let prev: number[] | null = null;
  g.beginPath();
  for (const p of samples) {
    if (!p || !Number.isFinite(p.lat) || !Number.isFinite(p.lon)) {prev=null; continue;}
    const next = project(p);
    if (prev && Math.hypot(next[0]-prev[0],next[1]-prev[1]) <= 64*515/range) {
      g.moveTo(prev[0],prev[1]); g.lineTo(next[0],next[1]);
    }
    prev=next;
  }
  g.strokeStyle='#08040d'; g.lineWidth=5; g.stroke();
  g.strokeStyle=color; g.lineWidth=2.5; g.stroke();
  for(const p of route.points) {
    if(p.hidden) continue;
    const [x,y]=project(p);
    if (y<603 && Math.hypot(x-400,y-610)<508) star(x,y);
  }
  g.restore();
  if(read('GPS IS ACTIVE WAY POINT','Bool')===1 && read('GPS IS ACTIVE FLIGHT PLAN','Bool')===1) {
    const id=read('GPS WP NEXT ID','string'), lat=read('GPS WP NEXT LAT','degrees'), lon=read('GPS WP NEXT LON','degrees');
    const p=route.points.find(pt=>pt.id===id && Math.abs(pt.lat-lat)<0.001 && Math.abs(pt.lon-lon)<0.001);
    if(p && !p.hidden && id && Number.isFinite(lat) && Number.isFinite(lon)) {
      const d=read('GPS WP DISTANCE','nautical miles'), t=read('GPS WP ETE','seconds');
      const course=read('GPS WP DESIRED TRACK','degrees');
      g.fillStyle='#56ff7e';
      g.fillText(String(id).slice(0,7),208,685);
      if(Number.isFinite(course)) g.fillText('C '+('00'+(Math.round((course+360)%360)%360||360)).slice(-3),208,719);
      if(Number.isFinite(d) && d>=0 && d<1000) g.fillText('D '+d.toFixed(1),413,685);
      if(Number.isFinite(t) && t>0 && t<6000)
        g.fillText('T '+Math.floor(t/60)+'M'+('0'+Math.floor(t%60)).slice(-2),413,719);
    }
  }
  g.restore();
}
