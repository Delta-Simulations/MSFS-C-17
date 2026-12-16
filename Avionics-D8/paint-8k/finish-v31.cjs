'use strict';
// Charleston 7187 (USAF photo 9122764): the two forward lap strips catch
// the light on top, and cast a fine shadow below. The overlying lettering
// is a separate decal. The raised strip must not become two black lines.
const {max,min,abs,round,exp}=Math;
const clamp=x=>max(0,min(1,x)),smooth=x=>clamp(x)**2*(3-2*clamp(x));
const lerp=(a,b,f)=>a+(b-a)*f, bell=(x,s)=>exp(-.5*x*x/(s*s));
const N=4096;
function curve(x){
 const d=max(x-3310,0);
 return 178.55+d*(.023+.000187*d);
}
module.exports=function({color,norm,mat,painted}){
 let count=0;
 // Use undisturbed grey samples flanking each strip for the paint value,
 // not a single fill. Keep the natural colour and reflectance gradient.
 for(const side of [1,-1])for(let x=3110;x<=3798;x++){
   const u=x+.5,center=curve(u);
   for(const upper of [true,false]){
     const c=upper?center:355.7;
     const ends=smooth((3795-u)/5)*smooth((u-(upper?3121:3310))/6);
     const strength=ends*smooth(abs(u-3310)/4.5);
     if(!strength)continue;
     const at=v=>Math.floor(side===1?v:2011.5-v);
     const lo=at(c-12),hi=at(c+10);
     for(let r=-10;r<=9;r++){
       const y=at(c+r),v=side===1?y+.5:2011.5-y-.5,d=v-c;
       const k=y*N+x;
       if(!painted[k])continue;
       const weight=smooth((9.65-abs(d+.5))/3.4)*strength;
       if(weight<=0)continue;
       const w=(d+12)/22;
       for(let i=0;i<4;i++){
         const j=((2*y+(i>>1))*8192+2*x+(i&1))*4;
         const a=j+(lo-y)*65536,b=j+(hi-y)*65536;
         const pos=d+((i>>1)-.5)*side*.5;
         const value=5.2*bell(pos+1.5,.5)-8.5*bell(pos-1.5,.54)-1.55*bell(pos-1.7,1.2);
         for(let ch=0;ch<3;ch++){
           const ref=lerp(color[a+ch],color[b+ch],w);
           color[j+ch]=round(lerp(color[j+ch],ref+value,.94*weight));
         }
       }
       const slope=upper ? .023+.000374*max(0,u-3310) : 0;
       const relief=4.5*(bell(d+1.45,.64)-bell(d-1.45,.64));
       norm[2*k]=round(lerp(norm[2*k],-slope*relief,weight*.97));
       norm[2*k+1]=round(lerp(norm[2*k+1],side*relief,weight*.97));
       const i=4*k;
       mat[i]=round(lerp(mat[i],254-1.8*bell(d-1.5,.86),weight*.94));
       mat[i+1]=round(lerp(mat[i+1],lerp(mat[4*(lo*N+x)+1],mat[4*(hi*N+x)+1],w)-2.1*bell(d,1.5),weight*.96));
       mat[i+2]=round(lerp(mat[i+2],3,weight*.97));
       count++;
     }
   }
 }
 require('node:assert/strict')(count>32000&&count<48000);
 // Preserve the two vertical joints as shadows in the finish. Neither the
 // exposed upper frames nor the skin behind the insignia is bare metal.
 for(const side of [1,-1])for(const u of [3310,3795]){
   for(let v=125;v<=401;v++){
     const y=side>0?v:2010-v;
     const t=smooth((v-125)/27)*smooth((401-v)/37);
     for(let x=u-8;x<u+8;x++){
       const k=y*N+x;
       if(!painted[k])continue;
       const w=.54*t*smooth((8-abs(x+.5-u))/3.2);
       const a=4*k;
       for(let i=0;i<4;i++){
         const j=((2*y+(i>>1))*8192+2*x+(i&1))*4;
         if(color[j+1]<26||color[j+1]>146)continue;
         for(let z=0;z<3;z++){
           const left=color[j+z+8*(u-x-8)],right=color[j+z+8*(u-x+8)];
           if(min(left,right)>70&&max(left,right)<135)color[j+z]=round(lerp(color[j+z],(left+right)/2,w));
         }
       }
       norm[2*k]=round(norm[2*k]*(1-w));
       norm[2*k+1]=round(norm[2*k+1]*(1-w));
       mat[a]=round(lerp(mat[a],254,w));mat[a+2]=round(lerp(mat[a+2],3,w));
     }
   }
 }
 console.log('Flush forward lap bands',count);
};
