'use strict';
const fs=require("node:fs"),path=require("node:path");
const root=path.dirname(__dirname);
let js=fs.readFileSync(path.join(root,"controls_test.cjs"),"utf8").replace(/\r\n/g,"\n");
js=js.replace("const template = path.join(__dirname,","const template = path.join(__dirname,'..',")
     .replace(/^for\(let k=0;k<4;k\+\+\)xml\+=.*$/m,'')
     .replace("['TruckLocks','TruckLocksFront'", "['HMV1Support','HMV1Pitch','HMV2Support','HMV2Pitch','M1A1Support','M1A1Pitch','CrewStep0','CrewStep1','CrewStep2','CrewStep3','CrewStations','Seated1','Seated2','M1A1_Workers0','M1A1_Workers1','M1A1_Workers2','TruckLocks','TruckLocksFront'");
const verify=String.raw`
const pl={"PLANE ALT ABOVE GROUND":3.69445,"PLANE PITCH DEGREES":-.11969*Math.PI/180,[id+"MARSHAL_GRADE_HOLD"]:(.0843-4*Math.sin(-.13978*Math.PI/180))/18.3};
const base={...air,...pl,[active]:1,[mix]:1,[crew]:0,[pos]:0,[sec]:0,[secure]:0};
for (const [state,op] of [[base,true],[{...base,[mix]:0},false],[{...base,[ground]:0},false],[{...base,[active]:0},false],[{...base,[sec]:254},false]]){
    for (let i=1;i<=2;i++) assert.equal(e['Seated'+i+'V'](state),+op);
}
function val(key,v){return (e[key+'A'](v)/50-1)*.45}
const sample=[];
for (let t=0;t<=254*30;t++){
    const s=t/30;
    const v={...base,[sec]:s,[pos]:Math.max(0,(s-138)/116*100)};
    const line=[s];
    for(let name of ['HMV1','HMV2','M1A1']){
        const h=val(name+'Support',v),r=e[name+'PitchA'](v);
        assert(isFinite(h) && r>=0 && r<=100);
        if(t>0)assert(Math.abs(h-sample[t-1][line.length])<.009,[s,name,h,sample[t-1][line.length]].join(","));
        if(s==0)assert(h>.17 && h<.25);
        if(s>=({HMV1:27,HMV2:97,M1A1:205.05})[name])assert(Math.abs(h)<.000001);
        line.push(h,r);
    }
    for(let i=0;i<4;i++){
        assert.equal(e['M1A1_Workers'+i+'V'](v),+(s>136 && s<168));
        assert.equal(val('CrewStep'+i,v),0);
    }
    sample.push(line);
}
for (let pass of [0,1])for(let direction of [0,1]){
    let prev=Array(4).fill(0);
    for(let j=0;j<=775;j++){
        const v={...base,[mix]:pass,[sec]:pass?254:0,[pos]:100,[crew]:j/7.75,[inbound]:direction};
        assert.equal(e.CrewStationsA(v),100*pass);
        for(let i=0;i<4;i++){
            let step=val('CrewStep'+i,v);
            assert.equal(e['M1A1_Workers'+i+'V'](v),+(j>0 && j<775));
            if(j<=400)assert.equal(step,0);
            assert(Math.abs(step-prev[i])<.025);
            prev[i]=step;
        }
    }
}
fs.writeFileSync(path.join(__dirname,'support.json'),JSON.stringify(sample));
console.log("PASS actual apron, ramp and deck bindings for drivers, four rigid workers and three vehicles");
`;
new Function('require','__dirname',js+'\n'+verify)(require,__dirname);
