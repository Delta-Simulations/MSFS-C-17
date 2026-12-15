const assert=require('assert');const fs=require('fs'),path=require('path');
process.chdir(__dirname);
const read=f=>fs.readFileSync(path.join('source',f),'utf8');
function stage(p,s){
 new (require('vm').Script)(s);
 const dest=path.join('overlay/html_ui/Pages/VCockpit/Instruments/C17',p);
 if(process.argv.includes('--check'))require('assert').ok(fs.readFileSync(dest,'utf8')===s,p);
 else fs.writeFileSync(dest,s)
}
function bundle(...units){return '(function(){\n"use strict";\n'+units.join('\n')+'\n})();\n'}
function withSpec(name){
 const parts=read(name).split('/* shared import */').join(read('import.js')).split('/* shared procedure parser */');assert.equal(parts.length,2);
 return parts.join(read('Spec.js'))
}
stage('RR_CENTER_01/H1Map.js',read('H1Map.js').split('/* route reader */').join(read('MFD.js').split('function rrActive(')[0].split('function rrReadRoute(').map((v,i)=>i?'function rrReadRoute('+v:'').join('')));
stage('RR_CENTER_01/H1Routes.js',withSpec('H1Routes.js'));
for(const [i,tag] of ['LWR_P','LWR_CP','UPR_P','UPR_CP'].entries()){
 stage('RR_CENTER_01/'+tag+'.js',bundle('const head='+(i+1)+',tag="'+tag+'";',read('compare.js'),withSpec('CDU.js')));
 stage('RR17_D1/MFD'+(i+1)+'.js',bundle('const device='+(i+1)+';',read('PFD.js'),read('MFD.js').split('/* native layers */').join(read('displayLayers.js'))))
}
stage('RR17_D5/core.js',bundle(read('startup.js'),read('compare.js'),read('core.js').split('/* guidance */').join(read('vertical.js')+'\n'+read('guidance.js')),read('active.js')));

// The two stock-derived model files already in the overlay also support
// a repeated build. Verify the specific pedestal parts on every run.
const mdl=path.join('overlay','SimObjects','Airplanes','C17','model');
const gltf=path.join(mdl,'C17int.gltf'),xml=path.join(mdl,'C17INT.xml');
const model=require('./source/pedestal.cjs')(JSON.parse(fs.readFileSync(gltf,'utf8')),fs.readFileSync(xml,'utf8'));
for(const [name,content] of [[gltf,JSON.stringify(model.g)],[xml,model.xml]]){
 const current=fs.readFileSync(name,'utf8');
 if(process.argv.includes('--check'))assert.ok(content===current,name);
 else if(content!==current)fs.writeFileSync(name,content)
}


