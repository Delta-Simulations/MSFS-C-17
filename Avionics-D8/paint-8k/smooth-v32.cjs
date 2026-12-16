'use strict';
// Work in 4K material texels. Only the two side sheets of node 91 are
// eligible. Keep the roof and all marked-up areas as authored in V3.1.
const assert=require('node:assert/strict');
const {min,max,abs,round}=Math,N=4096;
const sat=x=>min(1,max(0,x)), ease=t=>sat(t)**2*(3-2*sat(t));
function reserved(x,v){
  if(x>=1776&&x<1998&&v>=295&&v<=560)return true;
  if(x>=3713&&v>=358&&v<456)return true;
  if(x>=3110&&abs(v-178.55-max(0,x-3310)*(.023+.000187*max(0,x-3310)))<10)return true;
  if(x>=3310&&abs(v-355.7)<10)return true;
  if(x<1728&&abs(v-322.5)<10)return true;
  if(x<1000&&abs(v-(193.55-.038*(x-650)+.000055*(x-650)**2))<10)return true;
  return false;
}
module.exports=function({color,mat,norm,grain,painted,patina}){
  const changed=new Uint8Array(N*N);
  let total=0;
  // Evaluate the mean and the narrow vertical component separately. This
  // leaves grain within each 2x2 group of 8K samples intact, and preserves
  // actual hue, alpha, cavity shading, metallic and all normal components.
  for(const flip of [false,true]){
    const H=660,index=(x,v)=>(flip?2010-v:v)*N+x;
    // Keep both source fields immutable while the sliding window advances.
    const clean=new Uint8Array(N*H),green=new Float32Array(N*H),finish=new Uint8Array(N*H);
    for(let v=132;v<H;v++)for(let x=360;x<3790;x++){
      const k=index(x,v),i=k*4;
      if(!painted[k]||!grain[k*3+1]||patina[k]||reserved(x,v))continue;
      if(mat[i]<249||mat[i+2]>12||mat[i+1]<118||mat[i+1]>162||
         abs(norm[k*2])>4||abs(norm[k*2+1])>4)continue;
      let sum=0;
      const j=8*(k+(k-x));
      for(const s of [j,j+4,j+32768,j+32772]){
        const r=color[s],g=color[s+1],b=color[s+2];
        if(g<94||g>123||b-r<8||b-r>24||r>g||g>b){sum=0;break}
        sum+=g;
      }
      if(!sum)continue;
      const m=v*N+x;
      clean[m]=1;green[m]=sum*.25;finish[m]=mat[i+1];
    }
    // A rolling vertical average follows the short weathering streaks.
    // Reject samples on seams and fade naturally near excluded material.
    const cols=new Float32Array(N),sheen=new Float32Array(N),count=new Uint8Array(N);
    for(let v=132;v<650;v++){
      const row=v*N;
      for(let x=360;x<3790;x++){
        const add=row+4*N+x,drop=row-5*N+x;
        if(clean[add]){
          cols[x]+=green[add];sheen[x]+=finish[add];count[x]++;
        }
        if(v>=141&&clean[drop]){
          cols[x]-=green[drop];sheen[x]-=finish[drop];count[x]--;
        }
      }
      // For v>=146 this window always contains exactly the nominated rows.
      if(v<146)continue;
      let sum=0,rough=0,samples=0;
      for(let x=352;x<3784;x++){
        sum+=cols[x+8]-cols[x-9];rough+=sheen[x+8]-sheen[x-9];
        samples+=count[x+8]-count[x-9];
        const m=row+x;
        if(!clean[m]||count[x]<7||samples<85||!clean[m-1]||!clean[m+1])continue;
        const w=ease((v-170)/50)*ease((646-v)/58)*ease((x-360)/65)*
          ease((3790-x)/50)*ease((samples-85)/45);
        if(!w)continue;
        const k=index(x,v),i=4*k+1,base=8*(k+k-x);
        const vertical=cols[x]/count[x]-sum/samples;
        const gloss=sheen[x]/count[x]-rough/samples;
        const delta=round(w*(.34*(green[m]-109.5)+.44*vertical));
        const dr=round(w*(.31*(mat[i]-140)+.44*gloss));
        if(!delta&&!dr)continue;
        if(delta)for(const j of [base,base+4,base+32768,base+32772])
          for(let c=0;c<3;c++)color[j+c]-=delta;
        mat[i]-=dr;changed[k]=1;total++;
      }
    }
  }
  assert(total>450000&&total<3300000,'Unexpected clean side coverage: '+total);
  console.log('V3.2 clean side paint texels adjusted',total);
  return changed;
};
