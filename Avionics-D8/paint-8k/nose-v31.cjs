'use strict';
// Delta exterior material 2. Smooth the paint on the two windshield cheeks
// and the separate nose cap. Distances use the 4K PBR texel grid, evaluated
// at each 8K colour sample. The radial strips end short of the cap centre.
const assert=require('node:assert/strict');
const {abs,min,max,hypot,round,floor,ceil,exp}=Math;
const sat=t=>min(1,max(0,t)), smooth=t=>sat(t)**2*(3-2*sat(t));
const mix=(a,b,t)=>a+(b-a)*t, byte=t=>round(min(255,max(0,t)));
function seg(x,y,a,b){
 const dx=b[0]-a[0],dy=b[1]-a[1],t=sat(((x-a[0])*dx+(y-a[1])*dy)/(dx*dx+dy*dy));
 return hypot(x-a[0]-t*dx,y-a[1]-t*dy);
}
function range(x,y,path){
 let r=Infinity;
 for(let j=1;j<path.length;j++)r=min(r,seg(x,y,path[j-1],path[j]));
 return r;
}
module.exports=function({color,norm,mat,painted,noise,hash,uvpart}){
 const {uv,triangles}=uvpart(406),edges=new Set();
 for(const tri of triangles)for(let i=0;i<3;i++){
   const a=tri[i],b=tri[(i+1)%3],key=min(a,b)*uv.length+max(a,b);
   if(edges.has(key))edges.delete(key);else edges.add(key);
 }
 assert.equal(edges.size,44);
 const outline=Array.from(edges,key=>[uv[floor(key/uv.length)],uv[key%uv.length]]);
 const center=[3952,651];
 assert(uv.some(([x,y])=>x===3952&&y===547)&&uv.some(([x,y])=>x===3952&&y===760));
 function edgeDistance(x,y){
   let r=Infinity,inside=true;
   for(const [a,b] of outline){
     const cross=(X,Y)=>(X-a[0])*(b[1]-a[1])-(Y-a[1])*(b[0]-a[0]);
     if(cross(...center)*cross(x,y)<0)inside=false;
     r=min(r,seg(x,y,a,b));
   }
   return inside?r:-r;
 }
 // Physical joint shared by the cap and three distinct fuselage islands.
 // Keep the transitions short on the sides to protect the small panels.
 const bridge=[
  [[4074,164.875],[4068,177.875],[4060,191.375],[4052,205.125],[4042,220.25],[4036,230.5],[4028,240.5]],
  [[4074,1845],[4068,1832],[4060,1819],[4052,1805],[4042,1790],[4036,1780],[4028,1770]],
  [[4020,301.25],[4020,399],[4022,414.5],[4026,434],[4028,453.25],[4030,469]],
  [[4020,1710],[4020,1611],[4024,1594],[4026,1573],[4028,1552],[4030,1533]],
  [[4030,929],[4032,944],[4032,956],[4034,969.5],[4034,980.5],[4036,993],[4036,1018.5],[4034,1031],[4034,1042],[4032,1055],[4032,1067],[4030,1081]]
 ];
 const face=uvpart(91).uv;
 for(const path of bridge)for(const [x,y] of path)assert(face.some(([u,v])=>x===u&&y===v),'Check Delta nose UVs');
 const spine=[[[4034,136.125],[4054,150],[4074,164.875]],[[4034,1874],[4054,1860],[4074,1845]]];
 // Re-cut the native diverter strips on their existing trajectories. Retain
 // low relief and a slight satin highlight, with a round, fading tip.
 const bands=[[[3952,546.5],[3952,624]],[[3952,761],[3952,674]]];
 for(const side of [-1,1])for(const [a,b,c,d] of [[60,570,27.5,611.5],[87,626,38,637],[82,684,39,664.5],[50,736,24,691.5]])
   bands.push([[3952+side*a,b],[3952+side*c,d]]);
 let count=0,cap=0;
 function paint(x,y,path,isCap,front){
   const k=y*4096+x,i=k*4;
   let w=0,metal=0,rough=0,dx=0,dy=0,occlusion=0;
   for(let b=0;b<4;b++){
     const u=2*x+(b&1),v=2*y+(b>>1),X=(u+.5)/2,Y=(v+.5)/2,j=(v*8192+u)*4;
     const d=isCap?edgeDistance(X,Y):range(X,Y,path);
     if(isCap&&d< -3.5)continue;
     const mid=front>=0?range(X,Y,spine[front]):1e4;
     let f=isCap?smooth((d+3.5)/2.5):max(smooth(1-d/(front>=0?28:7)),.89*smooth(1-mid/17));
     if(f===0)continue;
     const mask=abs(d),wear=smooth((mask-2)/18);
     let dist=1e3,strip=null;
     if(isCap)for(const line of bands){
       const s=seg(X,Y,...line);
       if(s<dist){dist=s;strip=line;}
     }
     const replace=isCap?max(.64+.36*(1-wear),smooth((8-dist)/2.8)):1;
     // Keep local mottling away from the joint. Suppress the thick dark
     // pixels and associated highlights left over from the old strips.
     f*=replace;
     const seam=smooth((1.15-mask)/1.03),line=smooth((1.05-mid)/.95);
     const base=107.2+wear*(1.45*noise(X/21,Y/30,6)+.6*noise(X/5,Y/5,99))+.8*hash(u,v,43);
     const edge=max(seam,line);
     let ink=-8.5*edge-1.2*smooth((2.5-min(mask,mid))/2.4),polish=0;
     if(isCap&&dist<4){
       const [a,h]=strip,vx=h[0]-a[0],vy=h[1]-a[1],length=hypot(vx,vy);
       const r=((X-a[0])*vy-(Y-a[1])*vx)/length;
       const taper=.45+.55*smooth(hypot(X-h[0],Y-h[1])/4.5);
       const core=smooth((.98-dist)/.84)*taper;
       const lip=smooth((1.68-dist)/.78)*taper;
       ink+=-4.3*lip+6.9*core+2.3*lip*r;
       polish=core;
       const slope=-3.35*lip*r;
       dx+=slope*vy/length;dy-=slope*vx/length;
     }
     for(let ch=0;ch<3;ch++)color[j+ch]=byte(mix(color[j+ch],base+[-8.4,0,7.4][ch]+ink,f));
     w+=f;occlusion+=(254-6*edge)*f;
     rough+=(141+wear*3.4*noise(x/9,y/12,43)-7*polish+3*edge)*f;
     metal+=(2+9*polish)*f;
   }
   if(!w)return;
   const t=w/4;
   for(const [n,v] of [occlusion,rough,metal].entries())mat[i+n]=byte(mix(mat[i+n],v/w,t));
   norm[k*2]=round(norm[k*2]*(1-t)+dx*.25);
   norm[k*2+1]=round(norm[k*2+1]*(1-t)+dy*.25);
   painted[k]=1;count++;if(isCap)cap++;
 }
 for(let y=543;y<764;y++)for(let x=3856;x<4046;x++)paint(x,y,null,true,-1);
 for(const [i,path] of bridge.entries()){
   const pad=i<2?29:8,xs=path.map(t=>t[0]),ys=path.map(t=>t[1]);
   for(let y=floor(min(...ys))-pad-20;y<ceil(max(...ys))+pad+20;y++)
    for(let x=min(...xs)-pad;x<min(4096,max(...xs)+pad);x++)paint(x,y,path,false,i<2?i:-1);
 }
 assert(cap>29000&&cap<34500);
 console.log('Nose cap, shared joint and windshield cheeks',cap,count);
};
