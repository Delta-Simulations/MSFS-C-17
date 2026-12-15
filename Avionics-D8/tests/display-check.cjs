const fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path');
const root=fs.existsSync('displayLayers.js')?'.':'source';
const layers=fs.readFileSync(path.join(root,'displayLayers.js'),'utf8');
const timing=layers.slice(layers.indexOf('function rrLiveTerrain'),layers.indexOf('// Native terrain'));
const isTexture=Function(timing+';return rrLiveTerrain')();
const live=[false,true,true,13,13,'JS_BINGMAP_RR17_NATIVE_2_6_13',1024,1024,false];
assert.equal(isTexture(...live),true);
for(const [k,value] of [[0,true],[1,false],[2,false],[3,14],[4,14],[5,'JS_BINGMAP_RR17_NATIVE_2_6_15'],[5,'image.png'],[5,''],[6,0],[7,0],[8,true]]){
 const a=live.slice();a[k]=value;assert.equal(isTexture(...a),false,'reject '+k+' '+value)
}
console.log('OFFLINE ONLY: terrain texture identity, binding, dimensions, sleep, error and radar exclusions');
