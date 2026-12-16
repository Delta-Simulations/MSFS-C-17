'use strict';

// MAIN FUSE side islands. All distances below use the 4096 px material grid
// and texel centres. The steps at each frame on both sides are intentional.
// Compare the Charleston and Hickam profiles, USAF 7306274 and 7011926.
module.exports = function relieveAftLaps({ color, norm, mat, painted }) {
  const N = 4096, size = N*N;
  if (color.length < 16*size || !(norm instanceof Int8Array) || norm.length < 2*size ||
      mat.length < 4*size || painted.length < size) throw Error('Unexpected aft skin maps');
  const { abs, exp, floor, min, max, round } = Math;
  const clamp = (x, lo=0, hi=1) => min(hi, max(lo, x));
  const byte = x => clamp(round(x),0,255);
  const signed = x => clamp(round(x),-127,127);
  const bell = (d,w) => exp(-(d*d)/(w*w));
  // Colour has four independent 8K samples per 4K material texel. Keep
  // the original alpha, and never clear coverage written by earlier passes.
  function samples(x,y,fn) {
    const off = 8*(2*N*y+x);
    for (let j=0;j<2;j++) for (let i=0;i<2;i++)
      fn(off+4*(i+2*N*j),x+i*.5+.25,y+j*.5+.25);
  }
  for (const side of [1,-1]) {
    const atlas = v => side===1 ? v : 2013-v;
    const first = v => 512.0+.7035*v;
    const second = v => 841.9+.785*v;
    // Restore only the displaced double groove and fastener track. Sample
    // intact paint above and below in the same frame, avoiding diagonal
    // frame lines and circular service ports. Half-texel noise in the donor
    // rows is retained to avoid replacing the brushed skin with flat bands.
    function lap(begin,end,centre,from,to) {
      for (let x=begin; x<end; x++) {
        const u=x+.5, c=centre(u);
        const upper=floor(c-10), lower=floor(c+8);
        const donor = v => clamp(x,Math.ceil(from(v+.5)+4),floor(to(v+.5)-4)) + N*floor(atlas(v+.5));
        const a=donor(upper), b=donor(lower);
        for (let j=upper+1;j<lower;j++) {
          const v=j+.5, edge=min(u-from(v),to(v)-u);
          const w=clamp((edge-1.2)/1.6)*clamp((v-c+9)/1.6)*clamp((c+6.8-v)/1.7);
          if (!w) continue;
          const y=floor(atlas(v)), k=y*N+x, t=(j-upper)/(lower-upper);
          function restore(arr,off,i0,i1,channels) {
            for (let i=0;i<channels;i++) {
              const s=arr[i0+i]*(1-t)+arr[i1+i]*t;
              arr[off+i]=round(arr[off+i]*(1-w)+w*s);
            }
          }
          samples(x,y,(off,X,Y)=>{
            const sub=off-8*(2*N*y+x);
            const base=q=>8*(q+N*floor(q/N))+sub;
            restore(color,off,base(a),base(b),3);
            const d=atlas(Y)-centre(X);
            const ink=w*(5.5*bell(d+1.55,.74)-8.7*bell(d-1.55,.76)-1.4*bell(d-1.75,1.5));
            for(let i=0;i<3;i++)color[off+i]=byte(color[off+i]+ink);
          });
          restore(norm,2*k,2*a,2*b,2);
          restore(mat,4*k,4*a,4*b,3);
          const d=v-c, slope=centre(u+.5)-centre(u-.5);
          const lip=w*4.6*(bell(d+1.55,.98)-bell(d-1.55,.98));
          norm[2*k]=signed(norm[2*k]-slope*lip);
          norm[2*k+1]=signed(norm[2*k+1]+side*lip);
          mat[k*4+1]=byte(mat[k*4+1]-w*2.1*bell(d,2.5));
          painted[k]=1;
        }
      }
    }
    lap(350,614,u=>{
      const t=u-350;
      return 160.6-.136*t+.000125*t*t-(side<0?1:0);
    },()=>350.9,first);
    lap(638,999,u=>{
      const t=u-650;
      return 193.55-.038*t+.000055*t*t;
    },first,second);
    // Forward of the second frame the joints bound the star-and-bars.
    // Scale the original profile in place to preserve the UV boundary
    // and its bleed region on the crown.
    for(let x=915;x<1727;x++){
      for(const c of [100+.064*(x-915),322.5]){
        for(let j=floor(c)-10;j<=floor(c)+8;j++){
          const v=j+.5,y=floor(atlas(v)),k=y*N+x;
          if(!painted[k])continue;
          const w=.63*clamp((x-second(v)-1)/4)*clamp((1727-x)/5)*clamp((9-abs(v-c))/3);
          if(!w)continue;
          samples(x,y,off=>{
            const G=color[off+1];if(G<24||G>139)return;
            const f=w*clamp((abs(G-107)-3)/11);
            for(let i=0;i<3;i++)color[off+i]=byte(color[off+i]*(1-f)+(99+8*i)*f);
          });
          norm[2*k]=signed(norm[2*k]*(1-w));norm[2*k+1]=signed(norm[2*k+1]*(1-w));
          mat[4*k]=byte(mat[4*k]*(1-w)+254*w);
          mat[4*k+2]=byte(mat[4*k+2]*(1-w)+3*w);
        }
      }
    }

  }
};
