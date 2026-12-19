'use strict';
// Trace the intricate eagle, globe, text, scrollwork and feathers of the
// original service emblems. Interpolate contour crossings on the actual
// alpha field. Never sample a screenshot or magnify raster pixels.
const assert=require('node:assert/strict');
function trace({rgba,side},x0,y0,x1,y1) {
  const graph=new Map(),p=new Map(),rings=[];
  const a=k=>Math.max(0,rgba[4*k+3]-3)/252;
  for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){
    const k=y*side+x;
    const av=[a(k),a(k+1),a(k+1+side),a(k+side)];
    const above=av.map(n=>n>=.5);
    if(above.every(v=>v===above[0]))continue;
    const vertices=[[x,y],[x+1,y],[x+1,y+1],[x,y+1]];
    const ids=[2*k,2*k+3,2*(k+side),2*k+1],e=[];
    for(let i=0;i<4;i++){
      const j=(i+1)%4;
      if(above[i]===above[j])continue;
      const id=ids[i];e.push(id);
      if(!p.has(id)){
        const t=(.5-av[i])/(av[j]-av[i]);
        p.set(id,vertices[i].map((v,d)=>v+.5+t*(vertices[j][d]-v)));
        graph.set(id,[]);
      }
    }
    if(e.length===4 && above[0]!==(av.reduce((s,x)=>s+x,0)>=2))e.push(e.shift());
    for(let i=0;i<e.length;i+=2){
      graph.get(e[i]).push(e[i+1]);graph.get(e[i+1]).push(e[i]);
    }
  }
  const seen=new Set();
  for(const id of graph.keys()){
    if(seen.has(id))continue;
    let cur=id,prev=null;const points=[];
    do {
      assert(!seen.has(cur));seen.add(cur);
      points.push(p.get(cur));const pair=graph.get(cur);
      assert.equal(pair.length,2,'Contour must close within crest');
      const next=pair[0]===prev?pair[1]:pair[0];
      prev=cur;cur=next;
    }while(cur!==id);
    // Two mild curvature passes suppress block-compression steps but hold
    // sharp junctions and the enclosed counters in the smallest type.
    const smooth=q=>q.map(([x,y],i)=>{
      const a=q.at(i-1),b=q[(i+1)%q.length];
      const k=(a[0]-x)*(b[0]-x)+(a[1]-y)*(b[1]-y)<0?.19:.055;
      return [x+(a[0]+b[0]-2*x)*k,y+(a[1]+b[1]-2*y)*k];
    });
    rings.push(points.length>6?smooth(smooth(points)):points);
  }
  assert(rings.length>50);
  return rings;
}
module.exports=trace;
