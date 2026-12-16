'use strict';
// Atlas-space vector scan converter. One unit is one pixel in the original 4K
// layout. Work at twice that resolution, integrating each pixel at four Y
// sub-samples and using exact horizontal span coverage. No font dependencies.
const assert=require('node:assert/strict');
const SIDE=8192, SS=4;
const coords=(a)=>{const p=[];for(let i=0;i<a.length;i+=2)p.push([a[i],a[i+1]]);return p};
const rect=(x,y,w,h)=>coords([x,y,x+w,y,x+w,y+h,x,y+h]);
const map=(p,f)=>p.map(([x,y])=>f(x,y));
const star=(x,y,r)=>Array.from({length:10},(_,i)=>{
  const a=Math.PI*i/5,k=i%2?r*.38196601125:r;return [x+k*Math.sin(a),y-k*Math.cos(a)];
});
// Only absolute move, line and cubic commands are needed for this decal set.
function path(s) {
  const t=s.match(/[MLCZ]|[-+]?(?:\d+(?:\.\d*)?|\.\d+)/g);
  const shapes=[]; let i=0,p,cmd;
  const point=()=>[+t[i++],+t[i++]];
  while(i<t.length){
    if(/^[MLCZ]$/.test(t[i]))cmd=t[i++];
    if(cmd==='M'){p=[point()];shapes.push(p);cmd='L';}
    else if(cmd==='L')p.push(point());
    else if(cmd==='C'){
      const a=p.at(-1),b=point(),c=point(),d=point();
      for(let j=1;j<=30;j++){
        const u=j/30,v=1-u;
        p.push([0,1].map(k=>a[k]*v*v*v+3*b[k]*v*v*u+3*c[k]*v*u*u+d[k]*u*u*u));
      }
    }else if(cmd==='Z')cmd=null;
    else throw Error('Unrecognized path '+s);
  }
  return shapes;
}
class Atlas {
  constructor(){this.pixels=Buffer.alloc(SIDE*SIDE*4)}
  fill(hex,rings) {
    const line=new Map();let minX=Infinity,maxX=-Infinity;
    for(const p of rings){
      let [x0,y0]=p[p.length-1];x0*=2;y0*=2;
      for(const [x,y] of p){
        const x1=x*2,y1=y*2;
        assert(x1>=0&&x1<=SIDE&&y1>=0&&y1<=SIDE,'outside atlas');
        minX=Math.min(x1,minX);maxX=Math.max(x1,maxX);
        if(y1!==y0){
          const from=Math.ceil(Math.min(y0,y1)*SS-.5),to=Math.ceil(Math.max(y0,y1)*SS-.5);
          for(let j=from;j<to;j++){
            const at=x0+((j+.5)/SS-y0)*(x1-x0)/(y1-y0);
            if(!line.has(j))line.set(j,[]);
            line.get(j).push(at);
          }
        }
        x0=x1;y0=y1;
      }
    }
    const left=Math.floor(minX),right=Math.ceil(maxX);
    const rr=(hex>>16)&255,gg=(hex>>8)&255,bb=hex&255;
    const acc=new Float32Array(SIDE),buf=this.pixels;
    const rows=[...new Set([...line.keys()].map(y=>Math.floor(y/SS)))];
    for(const y of rows) {
      acc.fill(0,left,right);
      for(let j=SS*y;j<SS*(y+1);j++){
        const edges=line.get(j);if(!edges)continue;
        edges.sort((a,b)=>a-b);
        assert.equal(edges.length%2,0);
        for(let k=0;k<edges.length;k+=2){
          const a=edges[k],b=edges[k+1];
          for(let x=Math.floor(a);x<b;x++)acc[x]+=Math.min(x+1,b)-Math.max(x,a);
        }
      }
      for(let x=left;x<right;x++){
        const t=Math.min(1,acc[x]/SS);if(t<=0)continue;
        const pos=4*(y*SIDE+x),behind=(1-t)*buf[pos+3]/255,a=behind+t;
        buf[pos]=Math.round((t*bb+behind*buf[pos])/a);
        buf[pos+1]=Math.round((t*gg+behind*buf[pos+1])/a);
        buf[pos+2]=Math.round((t*rr+behind*buf[pos+2])/a);
        buf[pos+3]=Math.round(a*255);
      }
    }
  }
  writeTGA(file) {
    // DXT5 encodes RGB independently from alpha. Extend colour beneath
    // transparent exterior texels within one block to avoid dark outlines.
    const b=this.pixels;
    for(let y=1;y<SIDE-1;y++)for(let i=4*(y*SIDE+1),last=4*((y+1)*SIDE-1);i<last;i+=4){
      if(!b[i+3]||!(b[i]|b[i+1]|b[i+2]))continue;
      if(b[i-1]&&b[i+7]&&b[i+3-4*SIDE]&&b[i+3+4*SIDE])continue;
      for(let dy=-3;dy<=3;dy++)for(let dx=-3;dx<=3;dx++){
        const k=i+4*(dy*SIDE+dx);if(b[k+3]===0){b[k]=b[i];b[k+1]=b[i+1];b[k+2]=b[i+2]}
      }
    }
    const fs=require('node:fs'),head=Buffer.alloc(18);
    head[2]=2;head.writeUInt16LE(SIDE,12);head.writeUInt16LE(SIDE,14);head[16]=32;head[17]=0x28;
    fs.writeFileSync(file,head);fs.appendFileSync(file,b);
  }
}
module.exports={Atlas,map,path,coords,rect,star};
