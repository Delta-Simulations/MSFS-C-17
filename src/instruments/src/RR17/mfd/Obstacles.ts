import { rr17Include } from '../shared/LoadScript';
import type { Coordinates, SimRead, Side } from '../shared/Types';
import { rrProject } from './Projection';

type Obstacle = Coordinates & { top: number; kind: string; distance: number };
type Data = { edition: string; count: number; cells: Record<string,string> };
type Result = { items: Obstacle[]; missing?: boolean };
type Cache = { at: number; range: number; pos: Coordinates; data: Data; result: Result };
const cache = new WeakMap<object,Cache>();
const types = ['UNK','TOWER','BLDG','CABLE','MOBIL','STRUC'];
const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
const chars = new Int16Array(128).fill(-1);
for(let i=0;i<64;i++) chars[alphabet.charCodeAt(i)]=i;
function unpack(str: string, i: number) {
  return chars[str.charCodeAt(i)]*4096 + chars[str.charCodeAt(i+1)]*64 + chars[str.charCodeAt(i+2)];
}

// TO 1C-17A-1 1-495, FE. Static FAA vertical obstructions only. This layer
// never drives TAWS warning logic or supplies synthetic terrain elevations.
export function obstacleList(data: Data, pos: Coordinates, alt: number, track: number, gs: number, range: number): Result {
  if (range>80) return {items:[]};
  if (![pos.lat,pos.lon,alt,track,gs].every(Number.isFinite) || Math.abs(pos.lat)>85 ||
      Math.abs(pos.lon)>180 || !data?.cells) return {items:[], missing:true};
  const ahead = Math.max(250,gs)*3/60;
  const delta = Math.min(range, Math.hypot(8,ahead))/59;
  const dl = delta/Math.cos((Math.abs(pos.lat)+delta)*Math.PI/180);
  const items: Obstacle[] = [];
  let cell = false;
  for(let a=Math.floor(pos.lat-delta);a<=Math.floor(pos.lat+delta);a++) {
    for(let j=Math.floor(pos.lon-dl);j<=Math.floor(pos.lon+dl);j++) {
      const b=(j+540)%360-180;
      const str=data.cells[a+','+b];
      if(!str || str.length%9) continue;
      cell=true;
      for(let k=0;k<str.length;k+=9) {
        const attr=unpack(str,k+6), top=(attr>>3)-1024;
        if(top<alt-1000) continue;
        const lat=a+unpack(str,k)/262144, lon=b+unpack(str,k+3)/262144;
        if(Math.abs(lat-pos.lat)>delta || Math.abs(lon-pos.lon)>dl && Math.abs(lon-pos.lon)<360-dl) continue;
        const [x,y]=rrProject(pos,{lat,lon},track);
        if(Math.abs(x)>8 || y>1 || y< -ahead) continue;
        const distance=Math.hypot(x,y);
        if(distance<=range) items.push({lat,lon,distance,top,kind:types[attr&7] || 'UNK'});
      }
    }
  }
  return {items:items.sort((a,b)=>a.distance-b.distance).slice(0,125),missing:!cell};
}

let retryAt = 0;
const file = '/Pages/VCockpit/Instruments/C17/RR17_D1/VO.js';
export function obstacles(read: SimRead, side: Side, owner: object, range: number, now: number): Result {
  const key='L:RR17_'+side+'_';
  if(range>80 || read(key+'GRP','Bool')!==1 || read(key+'DCLT','Bool')===1) return {items:[]};
  const host = typeof window === 'undefined' ? null : window as Window & {rr17VO?: Data};
  const data=host?.rr17VO;
  if (!data) {
    if (host && now>=retryAt) {
      retryAt=now+30000;
      rr17Include(host,file).catch(()=>{ /* Missing file is exposed as NO DATA on the ND. */ });
    }
    return {items:[],missing:true};
  }
  const pos={lat:read('PLANE LATITUDE','degrees'),lon:read('PLANE LONGITUDE','degrees')};
  const last=cache.get(owner);
  if(last && last.data===data && range===last.range && now>=last.at && now-last.at<1000 &&
    Math.abs(pos.lat-last.pos.lat)<0.005 && Math.abs(pos.lon-last.pos.lon)<0.005) return last.result;
  const gs=read('GROUND VELOCITY','knots');
  const track=read(gs>3?'GPS GROUND TRUE TRACK':'PLANE HEADING DEGREES TRUE','degrees');
  const result=obstacleList(data,pos,read('PLANE ALTITUDE','feet'),track,gs,range);
  cache.set(owner,{at:now,range,pos,data,result});
  return result;
}

export function drawObstacles(g: CanvasRenderingContext2D, list: Result, data: boolean,
  xy: (p:Coordinates)=>number[], inside: (u:number,v:number)=>boolean,
  free: (u:number,v:number,w:number,h:number)=>boolean,
  reserve: (u:number,v:number,w:number,h:number)=>void) {
  if (!list.items.length) return;
  g.save();
  g.font='bold 17px Consolas, monospace'; g.textAlign='right';g.textBaseline='middle';
  g.setLineDash([]);
  g.lineJoin='round';
  for (const p of list.items) {
    const [u,v]=xy(p);
    if(!inside(u,v) || !free(u,v,10,10)) continue;
    reserve(u,v,10,10);
    g.beginPath(); g.moveTo(u-9,v+7); g.lineTo(u,v-9); g.lineTo(u+9,v+7);
    g.moveTo(u-1,v+4);g.lineTo(u+1,v+4);
    g.strokeStyle='#01060d';g.lineWidth=5;g.stroke();
    g.strokeStyle='#3bf6ff';g.lineWidth=2.6;g.stroke();
    if(data && inside(u-76,v-10) && inside(u-76,v+10) && free(u-45,v,31,19)) {
      reserve(u-45,v,31,19);
      g.fillStyle='#3bf6ff';g.strokeStyle='#02121b';g.lineWidth=4;
      for (const [i,label] of [p.kind,String(p.top)].entries()) {
        g.strokeText(label,u-14,v-9+18*i);
        g.fillText(label,u-14,v-9+18*i);
      }
    }
  }
  g.restore();
}
