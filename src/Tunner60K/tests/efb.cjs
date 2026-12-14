const fs=require('fs'),path=require('path'),assert=require('assert/strict');
const {chromium}=require('playwright');
const template=path.join(__dirname,'../../../PackageSources/html_ui/Pages/VCockpit/Instruments/C17/C17EFB/template.html');
const html=fs.readFileSync(process.argv[2]||template,'utf8');
const bundle=html.split('<script id="C17EFB_BUNDLED_LOGIC">')[1].split('</script>')[0];
const css=html.split('<style id="C17EFB_BUNDLED_STYLE">')[1].split('</style>')[0];
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true,args:['--disable-gpu','--disable-background-networking']});
 try{
 const page=await browser.newPage({viewport:{width:1040,height:810}});
 page.setDefaultTimeout(5000);
 const errors=[];
 page.on('pageerror',e=>{errors.push(e.toString());console.error(e);});
 await page.route('**/*',r=>r.abort());
 await page.setContent('<html><head><style>body{margin:0;font-family:Arial}'+css+'</style></head><body><div id="root"><div id="MSFS_REACT_MOUNT"></div></div></body></html>');
 await page.evaluate(()=>{
   window.writes=[];window.vars={'L:RR_C17_TUNNER_READY':1,'SIM ON GROUND':1,'BRAKE PARKING POSITION':1,'TOTAL WEIGHT':355000};
   window.SimVar={GetSimVarValue:(n,u)=>vars[n]||0,SetSimVarValue:(n,u,v)=>{writes.push([n,v]);vars[n]=v;return Promise.resolve();},GetGlobalVarValue:()=>0};
   window.RegisterViewListener=()=>({on(){}});window.GetStoredData=()=>'';window.SetStoredData=()=>{};
   window.Coherent={on(){},call(){return Promise.resolve();},trigger(){}};
   setInterval(()=>document.getElementById('root').dispatchEvent(new CustomEvent('update',{detail:100})),40);
 });
 await page.addScriptTag({content:bundle});
 const open=async label=>page.getByRole('tab',{name:label,exact:true}).click();
 const sim=async data=>{await page.evaluate(d=>Object.assign(vars,d),data);await page.waitForTimeout(250);};
 const button=name=>page.getByRole('button',{name,exact:true});
 const press=async name=>button(name).click();
 console.log('tabs',await page.getByRole('tab').allTextContents());
 await open('Tunner 60K');
 const choices=['6 pallets','12 pallets','6 ISUs','12 ISUs','22 A-22s'];
 const pref='L:RR_C17_TUNNER_';
 const flag = (name,value)=>sim({[pref+name]:value});
 const choice=i=>page.getByRole('button',{name:new RegExp('^'+choices[i]+' ')});
 const draw=async name=>{
   if(process.env.TUNNER_SCREENSHOTS)await page.screenshot({path:path.join(process.env.TUNNER_SCREENSHOTS,name+'.png')});
 };
 const current=async name=>page.evaluate(k=>vars[k],pref+name);
 // Read the rendered plan in its own SVG units, independent of tablet scaling.
 const plan=()=>page.evaluate(()=>{
    const svg=document.querySelector('g[data-load="0"]').ownerSVGElement;
    const inv=svg.getCTM().inverse();
    const pos=el=>{
      const m=inv.multiply(el.getCTM());
      return {x:m.e,y:m.f,sin:m.b,cos:m.a};
    };
    const trucks=Array.from(svg.querySelectorAll('g[data-tunner]'),el=>({
      ...pos(el),bridge:Number(el.lastElementChild.getAttribute('width'))
    }));
    const loads=Array.from(svg.querySelectorAll('g[data-load]'),pos);
    const labels=Array.from(svg.querySelectorAll('text'),el=>{
      const {x,y,width,height}=el.getBBox();
      return {x,y,width,height};
    });
    return {trucks,loads,labels};
 });
 const near=(x,y,tol=.02)=>assert(Math.abs(x-y)<tol,'expected '+y+', got '+x);
 const parked=({trucks,labels})=>{
    assert.equal(trucks.length,2);
    for(const [i,t] of trucks.entries()){
      near(t.x,817-61*10.5); near(t.y,95+(i?-1:1)*4.25*10.5);
      near(t.sin,0);near(t.cos,1);near(t.bridge,0);
    }
    for(const l of labels)assert(l.x>=0&&l.y>=0&&l.x+l.width<=976&&l.y+l.height<=190,'clipped label');
 };
 const cargoOnDeck=({loads,trucks},drop)=>{
    assert.equal(loads.length,drop?22:12);
    for(const [n,item] of loads.entries()){
      const rear=n>=(drop?12:6), t=trucks[rear?1:0], i=n%(drop?12:6);
      const forward=drop?(rear?3.80:4.75)-1.90*Math.floor(i/2):6.075-2.43*i;
      const lateral=drop?(i%2?.69:-.69):0;
      near(item.x,t.x+10.5*(forward*t.cos-lateral*t.sin));
      near(item.y,t.y+10.5*(forward*t.sin+lateral*t.cos));
    }
 };
 await page.waitForTimeout(300);
 assert(await button('Load 6 pallets').isDisabled());
 await sim({[pref+'ISU_SUPPORTED']:1,[pref+'A22_SUPPORTED']:1});
 await press('Level ramp');
 await sim({'LIGHT BEACON:4':1});
 for (const [key,value,initial] of [['SIM ON GROUND',0,1],['BRAKE PARKING POSITION',0,1],['PAYLOAD STATION WEIGHT:3',100,0],['PAYLOAD STATION WEIGHT:4',100,0],['L:C17_PAYLOAD_MODE',1,0],['L:RR_C17_TUNNER_READY',0,1],['TOTAL WEIGHT',577000,355000]]){
   await sim({[key]:value}); assert(await button('Load 6 pallets').isDisabled(),key);
   await sim({[key]:initial});assert(await button('Load 6 pallets').isEnabled(),key);
 }
 for(const i of [1,3,4])assert(await choice(i).isDisabled(),'0.2.4 cannot supply split trucks');
 await flag('INDEPENDENT_SUPPORTED',1);
 await flag('A22_SUPPORTED',0);assert(await choice(4).isDisabled());await flag('A22_SUPPORTED',1);
 for(let i=0;i<5;i++){
   const full=+(i===1||i>=3),kind=Math.floor(i/2),weight=[14000,14000,22000,22000,12000][i];
   const load=button('Load '+choices[i]);
   await choice(i).click();await page.waitForTimeout(180);
   assert.equal(await current('CARGO'),kind);assert.equal(await current('FULL'),full);
   assert.equal(await choice(i).getAttribute('aria-pressed'),'true');
   if(i===4){assert(await load.isDisabled());await sim({'L:C17_PAYLOAD_MODE':1});}
   const gross=585000-weight*(full+1);
   await sim({'TOTAL WEIGHT':gross+1});assert(await load.isDisabled());
   await sim({'TOTAL WEIGHT':gross});assert(await load.isEnabled());
   if(full){
     assert(await page.getByText(/60 m clear behind the ramp and 10 m on each side/).isVisible());
     const start=await plan(); parked(start);cargoOnDeck(start,i===4);
   }else assert.equal((await plan()).trucks.length,1);
   if(i===3)await draw('Tunner-full-load');
   if(i===4)await draw('Tunner-airdrop');
   await load.click();assert.equal(await current('REQUEST'),1);
   const update=values=>sim(Object.fromEntries(Object.entries(values).map(([k,v])=>[pref+k,v])));
   if(full){
     await update({REQUEST:0,ACTIVE_CARGO:kind,ACTIVE_FULL:full,PHASE:3,PASS:1,APPROACH:.35,REAR_APPROACH:0});
     assert(await page.getByText('Tunner 1 approaching ramp',{exact:true}).isVisible());
     const lead=await plan(); cargoOnDeck(lead,i===4);
     near(lead.trucks[0].x,817-(61-.35*39.5)*10.5);assert(lead.trucks[0].sin<-.2);
     near(lead.trucks[1].x,817-61*10.5);near(lead.trucks[1].y,95-4.25*10.5);near(lead.trucks[1].sin,0);
     if(i===3)await draw('Tunner-lead');
     await update({APPROACH:1,REAR_APPROACH:.4});
     assert(await page.getByText('Tunner 2 lining up behind Tunner 1',{exact:true}).isVisible());
     const join=await plan(); cargoOnDeck(join,i===4);
     near(join.trucks[0].x,817-21.5*10.5);near(join.trucks[0].y,95);near(join.trucks[0].sin,0);
     near(join.trucks[1].x,817-(61-.4*24.2)*10.5);assert(join.trucks[1].sin>.3);
     if(i===3)await draw('Tunner-joining');
     await update({PHASE:4,REAR_APPROACH:1,BRIDGE:1,REAR_BRIDGE:.25,DECK_M:1.74,REAR_DECK_M:1.71});
     assert(await page.getByText('1.74 / 1.71 m',{exact:true}).isVisible());
     const docked=await plan();cargoOnDeck(docked,i===4);
     near(docked.trucks[0].x-docked.trucks[1].x,15.3*10.5);
     near(docked.trucks[1].y,95);near(docked.trucks[1].sin,0);
     near(docked.trucks[0].bridge,8);near(docked.trucks[1].bridge,2);
   }
   await update({REQUEST:0,ACTIVE_CARGO:kind,ACTIVE_FULL:full,PHASE:5,PASS:1,APPROACH:1,REAR_APPROACH:full,
     BRIDGE:1,REAR_BRIDGE:full,TRANSFER:.49,DECK_M:1.74,LOADED:2});
   assert(await load.isDisabled());
   for(let n=0;n<5;n++)assert(await choice(n).isDisabled());
   if(full){
     if(i!==4)await sim({'PAYLOAD STATION WEIGHT:3':weight});
     await update({PASS:2,TRANSFER:1,REAR_TRANSFER:.34,LOADED:i===4?12:6});
     if(i===3)await draw('Tunner-feeding');
     if(i===4)await draw('A22-feeding');
   }
   await sim({'PAYLOAD STATION WEIGHT:3':weight,'PAYLOAD STATION WEIGHT:4':weight*full});
   await update({PHASE:8,TRANSFER:1,REAR_TRANSFER:full,LOADED:i===4?22:full?12:6,
      BRIDGE:0,REAR_BRIDGE:0,APPROACH:full,REAR_APPROACH:full*.4,DECK_M:1.43,REAR_DECK_M:1.43});
   if(full){
     assert(await page.getByText('Tunner 2 backing clear',{exact:true}).isVisible());
     const departing=await plan();
     near(departing.trucks[0].x,817-21.5*10.5);near(departing.trucks[1].x,817-(61-.4*24.2)*10.5);
     await update({APPROACH:.35,REAR_APPROACH:0});
     assert(await page.getByText('Tunner 1 returning to park',{exact:true}).isVisible());
     const backing=await plan();
     near(backing.trucks[0].x,817-(61-.35*39.5)*10.5);near(backing.trucks[1].x,817-61*10.5);
     await update({APPROACH:0});
     const clear=await plan();parked(clear);
     assert.deepEqual(clear.loads,departing.loads,'accepted cargo stays on the aircraft');
     assert(await page.getByText(/parked side by side for 15 seconds/).isVisible());
     if(i===3)await draw('Tunner-parked');
   }
   assert(await page.getByText('Parked clear',{exact:true}).isVisible());
   assert(await button('Cancel').isEnabled());
   await update({PHASE:9});assert.equal((await plan()).trucks.length,0);
   assert(await page.getByText('Load complete',{exact:true}).isVisible());
   assert(await load.isDisabled());
   await sim({'TOTAL WEIGHT':355000,'PAYLOAD STATION WEIGHT:3':0,'PAYLOAD STATION WEIGHT:4':0,'L:C17_PAYLOAD_MODE':0});
   await update({PHASE:0,TRANSFER:0,REAR_TRANSFER:0,LOADED:0,PASS:0});
   console.log('PASS',choices[i],weight*(1+full),'lb');
 }
 await choice(0).click();await flag('PHASE',3);
 await open('Cargo');await open('Tunner 60K');await press('Cancel');
 assert.equal(await current('ABORT'),1);
 await sim({[pref+'ABORT']:0,[pref+'PHASE']:10,[pref+'ERROR']:14});
 assert(await page.getByText(/Ramp contact unconfirmed/).isVisible());
 assert(!(await page.evaluate(()=>writes)).some(([k])=>k.includes('STATION WEIGHT')||k.includes('AD_')||k==='L:C17_PAYLOAD_MODE'));
 await open('Settings');await open('Aircraft');await open('Tunner 60K');
 assert.deepEqual(errors,[]);
 console.log('PASS gates, navigation, cancel, requests, latching, weight limits, split approaches, parking and handoff');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
