const fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path');
const root=fs.existsSync('guidance.js')?'.':'source';
const source=fs.readFileSync(path.join(root,'guidance.js'),'utf8');
const motion=Function(source.slice(source.indexOf('function rrGroundMotion'),source.indexOf('function d6Start'))+';return rrGroundMotion')();
for(const [east,north,track] of [[0,1,0],[1,0,90],[0,-1,180],[-1,0,270],[-1,1,315],[0,0,45]]){
 const result=motion(east,north,45);
 assert.equal(result.track,track);assert(Math.abs(result.gs-Math.sqrt(east**2+north**2))<1e-8)
}
const sample=motion(-150.5539301648573,-417.5742808823891,197.4566863006267);
assert(Math.abs(sample.gs-443.885983)<0.01&&Math.abs(sample.track-199.83)<.1);
assert.equal(motion(NaN,0,90),null);
assert.equal(motion(null,0,90),null);
assert(!/read\('GPS GROUND (SPEED|TRUE TRACK)'/.test(source));
console.log('OFFLINE ONLY: world velocity sample, compass quadrants, slow movement and invalid input',sample)
