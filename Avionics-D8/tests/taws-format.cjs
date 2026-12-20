'use strict';
const assert = require('node:assert/strict');
const load = require('./load-ts.cjs');
const { obstacleList, obstacles } = load('mfd/Obstacles');
const { drawTaws } = load('mfd/Taws');
const { rrPpi } = load('mfd/Layers');
const { rrNav } = load('mfd/Navigation');

const abc = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
const encode = n => abc[n>>12]+abc[(n>>6)&63]+abc[n&63];
const rec = (a,b,top,t=1) => encode(Math.floor(a*262144))+encode(Math.floor(b*262144))+encode((top+1024)*8+t);
const data = { cells: { '32,-80': [
  rec(.58,.48,300),rec(.59,.55,299),rec(.59,.69,900),
  rec(.47,.5,900),rec(.9,.5,900),rec(.64,.53,1700,2)
].join('') } };
const pos = {lat:32.5,lon:-79.5};
function select(h=1300,track=0,gs=100,r=40) {
  return obstacleList(data,pos,h,track,gs,r).items.map(x=>x.top);
}
assert.deepEqual(select(),[300,1700],'FE altitude, cross-track, aft and time limits');
assert.deepEqual(select(1301),[1700]);
assert.deepEqual(select(1300,0,520),[300,1700,900]);
assert.deepEqual(select(1300,0,250,160),[]);
assert.deepEqual(select(1300,0,250,5),[300]);
assert.deepEqual(select(1300,180),[900]);
assert.deepEqual(select(4000),[]);
assert(obstacleList(data,{lat:50,lon:0},0,0,100,10).missing);
assert.equal(obstacleList({cells:{'32,-80':rec(.55,.5,200).repeat(170)}},pos,200,0,0,10).items.length,125);
const p = (id,lat,lon,gap=false)=>({id,lat,lon,gap,hidden:false,type:1});
const fix=p('FIX',32.62,-79.46), route={state:2,points:[p('A',32.53,-79.5),fix,p('C',32.69,-79.45,true)]};
function draw() {
  const labels=[],ops=[];
  const g=new Proxy({canvas:{}},{get:(t,k)=>t[k]||((...args)=>{
    if(k==='fillText') labels.push(String(args[0]));
    ops.push([k,...args]);
  })});
  return {g,labels,ops};
}
global.window={rr17VO:data};
for(const side of ['P','CP']) {
  const prefix='L:RR17_'+side+'_';
  const values={'PLANE LATITUDE':pos.lat,'PLANE LONGITUDE':pos.lon,'PLANE ALTITUDE':1300,
    'PLANE HEADING DEGREES TRUE':0,'PLANE HEADING DEGREES MAGNETIC':0,'GPS GROUND TRUE TRACK':0,
    'GROUND VELOCITY':100,'GPS WP NEXT ID':'FIX','GPS WP NEXT LAT':fix.lat,'GPS WP NEXT LON':fix.lon,
    'GPS IS ACTIVE WAY POINT':1,'GPS IS ACTIVE FLIGHT PLAN':1,'GPS WP ETE':71,
    'GPS WP DISTANCE':7.5,'GPS WP DESIRED TRACK':14,
    [prefix+'PPI_PLN']:1,[prefix+'GRP']:1,[prefix+'DATA']:1,[prefix+'RADAR_RANGE']:2,[prefix+'RANGE']:2};
  const read=k=>values[k]??0;
  const host={};
  assert.equal(obstacles(read,side,host,20,0).items.length,2);
  for (const mode of [2,7,11]) {
    const view=draw();
    rrNav(view.g,mode,read,side,{points:[]},[],false);
    assert(view.labels.includes('TOWER')||view.labels.includes('BLDG'),view.labels.join(' '));
    values[prefix+'DCLT']=1;
    const blank=draw();rrNav(blank.g,mode,read,side,{points:[]},[],false);
    assert(!blank.labels.includes('TOWER')&&!blank.labels.includes('BLDG'));
    values[prefix+'DCLT']=0;
  }
  values[prefix+'GRP']=0;
  assert.equal(obstacles(read,side,host,20,5).items.length,0);
  const view=draw();
  drawTaws(view.g,read,side,route,true);
  assert(view.labels.includes('FIX')&&view.labels.includes('T 1M11')&&view.labels.includes('C 014'));
  assert(route.samples.includes(null),'discontinuity preserved');
  const stale=draw();
  values['GPS WP NEXT LAT']=0;
  drawTaws(stale.g,read,side,route,true);
  assert(!stale.labels.includes('FIX'));
  values[prefix+'PPI_PLN']=0;
  const off=draw();drawTaws(off.g,read,side,route,true);assert.equal(off.ops.length,0);
  const long=draw();
  values[prefix+'RADAR_RANGE']=6;
  rrPpi(long.g,10,read,side,{visible:true,video:'TERR'});
  assert(long.ops.some(x=>x[0]==='arc'&&x[3]===257.5),'terrain cut off at 160 NM');
}
delete global.window;
console.log('PASS TAWS route, guidance, 160 NM mask, GRP/VO, DATA and DCLT on both sides');
