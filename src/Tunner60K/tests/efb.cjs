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
 await page.waitForTimeout(300);
 assert.deepEqual(await page.getByRole('button').allTextContents(),['Level ramp','Load six pallets','Cancel','−','+']);
 assert(await button('Load six pallets').isDisabled());
 await press('Level ramp');
 assert.deepEqual(await page.evaluate(()=>writes),[['L:C17_CargoDoor_POS',50]]);
 await sim({'LIGHT BEACON:4':1});
 assert(await button('Load six pallets').isEnabled());
 for (const [key,value,initial] of [['SIM ON GROUND',0,1],['BRAKE PARKING POSITION',0,1],['PAYLOAD STATION WEIGHT:3',100,0],['PAYLOAD STATION WEIGHT:4',100,0],['L:C17_PAYLOAD_MODE',1,0],['L:RR_C17_TUNNER_READY',0,1],['TOTAL WEIGHT',577000,355000]]){
   await sim({[key]:value}); assert(await button('Load six pallets').isDisabled(),key);
   await sim({[key]:initial});assert(await button('Load six pallets').isEnabled(),key);
 }
 await press('Load six pallets');
 await sim({'L:RR_C17_TUNNER_PHASE':5,'L:RR_C17_TUNNER_REQUEST':0,'L:RR_C17_TUNNER_APPROACH':1,'L:RR_C17_TUNNER_TRANSFER':.48,'L:RR_C17_TUNNER_DECK_M':1.74,'L:RR_C17_TUNNER_LOADED':3});
 assert(await button('Load six pallets').isDisabled());
 await open('Cargo');await open('Tunner 60K');
 await press('Cancel');await sim({'L:RR_C17_TUNNER_ABORT':0,'L:RR_C17_TUNNER_PHASE':10});
 await sim({'L:RR_C17_TUNNER_ERROR':14});
 assert(await page.getByText(/Ramp contact unconfirmed/).isVisible());
 await sim({'L:RR_C17_TUNNER_ERROR':0});
 assert.deepEqual(await page.evaluate(()=>writes),[['L:C17_CargoDoor_POS',50],['L:RR_C17_TUNNER_REQUEST',1],['L:RR_C17_TUNNER_ABORT',1]]);
 await sim({'L:RR_C17_TUNNER_PHASE':8,'L:RR_C17_TUNNER_APPROACH':.38,'L:RR_C17_TUNNER_TRANSFER':1,'L:RR_C17_TUNNER_LOADED':6,'PAYLOAD STATION WEIGHT:3':14000});
 const transforms=()=>page.locator('svg g[transform^="translate("]').evaluateAll(groups=>groups.map(g=>g.getAttribute('transform')).slice(-6));
 const unloaded=await transforms();
 assert.equal(unloaded.length,6);
 await sim({'L:RR_C17_TUNNER_APPROACH':0});
 assert(await page.getByText('Parked clear',{exact:true}).isVisible());
 assert(await button('Cancel').isEnabled());
 assert.deepEqual(await transforms(),unloaded);
 await sim({'L:RR_C17_TUNNER_PHASE':9,'L:RR_C17_TUNNER_APPROACH':0,'L:RR_C17_TUNNER_DECK_M':1.43});
 assert.deepEqual(await transforms(),unloaded);
 assert(await button('Load six pallets').isDisabled());
 await open('Settings');await open('Aircraft');await open('Tunner 60K');
 assert.deepEqual(errors,[]);
 console.log('PASS full EFB bundle, 5 tabs, safety gates, navigation, request, cancel, completed payload lockout, no browser errors');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
