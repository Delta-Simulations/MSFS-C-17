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
 await page.waitForTimeout(300);
 assert(await button('Load 6 pallets').isDisabled());
 await sim({[pref+'ISU_SUPPORTED']:1,[pref+'A22_SUPPORTED']:1});
 await press('Level ramp');
 await sim({'LIGHT BEACON:4':1});
 for (const [key,value,initial] of [['SIM ON GROUND',0,1],['BRAKE PARKING POSITION',0,1],['PAYLOAD STATION WEIGHT:3',100,0],['PAYLOAD STATION WEIGHT:4',100,0],['L:C17_PAYLOAD_MODE',1,0],['L:RR_C17_TUNNER_READY',0,1],['TOTAL WEIGHT',577000,355000]]){
   await sim({[key]:value}); assert(await button('Load 6 pallets').isDisabled(),key);
   await sim({[key]:initial});assert(await button('Load 6 pallets').isEnabled(),key);
 }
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
   if(i===3)await draw('Tunner-full-load');
   if(i===4)await draw('Tunner-airdrop');
   await load.click();assert.equal(await current('REQUEST'),1);
   const update=values=>sim(Object.fromEntries(Object.entries(values).map(([k,v])=>[pref+k,v])));
   await update({REQUEST:0,ACTIVE_CARGO:kind,ACTIVE_FULL:full,PHASE:5,PASS:1,APPROACH:1,BRIDGE:1,TRANSFER:.49,DECK_M:1.74,LOADED:2});
   assert(await load.isDisabled());
   for(let n=0;n<5;n++)assert(await choice(n).isDisabled());
   if(full){
     if(i!==4)await sim({'PAYLOAD STATION WEIGHT:3':weight});
     await update({PASS:2,TRANSFER:1,REAR_TRANSFER:.34,LOADED:i===4?12:6});
     if(i===3)await draw('Tunner-feeding');
     if(i===4)await draw('A22-feeding');
   }
   await sim({'PAYLOAD STATION WEIGHT:3':weight,'PAYLOAD STATION WEIGHT:4':weight*full});
   await update({PHASE:8,TRANSFER:1,REAR_TRANSFER:full,LOADED:i===4?22:full?12:6,BRIDGE:0,APPROACH:0});
   assert(await page.getByText('Parked clear',{exact:true}).isVisible());
   assert(await button('Cancel').isEnabled());
   await update({PHASE:9});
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
 console.log('PASS gates, navigation, cancel, requests, latching, weight limits, partial and complete handoff');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
