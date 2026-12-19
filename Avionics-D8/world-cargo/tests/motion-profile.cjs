'use strict';
// Independent acceptance targets for the installed and staged packages.
const fs=require('node:fs'), path=require('node:path');
module.exports = folder => {
  const file=path.join(folder,'rr17-world-cargo/manifest.json');
  const version=JSON.parse(fs.readFileSync(file,'utf8').replace(/^\uFEFF/,'')).package_version;
  if(version==='1.0.17') return {sink:8.00,first:37.25,fast:true,preload:true,slowRoll:8,rollHz:8,
    deployAt:1.85,inflateTime:2.10,collapseTime:1.90,cargoOnly:true,forward116:true,
    rigEnvelope:rigEnvelope};
  throw new Error('No motion profile for '+version);
};

// Estimate spacing in the northbound test scenarios using the nylon and
// streamer bounds sampled from each rig's 37 deployment keys.
const rigFrames=require('./rig116.json');
if(rigFrames.length!==37 || rigFrames.some((key,i)=>key.frame!==i))
  throw new Error('Unexpected deployment key sequence');
function rigEnvelope(o) {
  if(!(o.reef>=0 && o.reef<=100)) throw new Error('Missing deployment fraction');
  const frame=36*(1-o.reef/100), u=frame%1;
  const a=rigFrames[Math.floor(frame)], b=rigFrames[Math.ceil(frame)];
  const bound=(key,index)=>(1-u)*a[key][index]+u*b[key][index];
  const front=bound('nylonMax',2), rear=bound('nylonMin',2);
  const radius=Math.max(-bound('nylonMin',0),bound('nylonMax',0),(front-rear)/2);
  return {aft:-(front+rear)/2,radius:radius+.05};
}
