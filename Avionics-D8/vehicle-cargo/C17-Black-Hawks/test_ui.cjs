'use strict';
// Offline test only. The browser is temporary, headless, denied network access and simulator-free.
const fs=require('node:fs'), path=require('node:path'), assert=require('node:assert/strict');
const {chromium}=require('playwright-core');
const input=process.argv.slice(2).find(x=>!x.startsWith('--')) ||
  path.join(__dirname,'stage/deltasimulations-c17/html_ui/Pages/VCockpit/Instruments/C17/C17EFB/template.html');
const template=fs.readFileSync(input,'utf8');
const dir=path.join(__dirname,'preview');
const extract=(open,close)=>{
  const a=template.indexOf(open),b=template.indexOf(close,a+open.length);
  assert(a>=0 && b>a,open);return template.slice(a+open.length,b);
};
const js=extract('<script id="C17EFB_BUNDLED_LOGIC">','</script>');
const css=extract('<style id="C17EFB_BUNDLED_STYLE">','</style>');
const browserPath=[process.env.CARGO_TEST_BROWSER,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  chromium.executablePath()].find(x=>x && fs.existsSync(x));
assert(browserPath,'Install Chrome/Edge or set CARGO_TEST_BROWSER.');
const mock=`
window.instrument=document.querySelector('#host');
window.__writes=[];
window.__sim={'TOTAL WEIGHT':420000,'SIM ON GROUND':1,'BRAKE PARKING POSITION':1,
  'LIGHT BEACON:5':1,'L:C17_CargoDoor_POS':100,'L:RR17_M1_RAMP':15,
  'L:RR17_H60_LOAD':0,'L:RR17_M1_ACTIVE':0,'PAYLOAD STATION WEIGHT:3':0,'PAYLOAD STATION WEIGHT:4':0};
window.SimVar={
  GetSimVarValue:k=>window.__sim[k]??0, GetGlobalVarValue:()=>0,
  SetSimVarValue(k,u,n){
    const v=window.__sim;window.__writes.push([k,u,n]);
    if(k==='PAYLOAD STATION WEIGHT:3'||k==='PAYLOAD STATION WEIGHT:4')v['TOTAL WEIGHT']+=n-v[k];
    v[k]=n;return Promise.resolve();
  }
};
`;
const station='PAYLOAD STATION WEIGHT:',fwd=station+3,aft=station+4;
const hawk='L:RR17_H60_LOAD',id='L:RR17_M1_',gross='TOTAL WEIGHT';
const quickUnload=/^Quick Unload$/i, animatedUnload=/^Unload(?: M1A1)?$/i;
const slugs=['abrams','convoy','dap','soar'];
const labels=[/^Abrams$/i,/Abrams\s*\+\s*2\s+Oshkosh/i,/2\s*\u00d7\s*MH-60M DAP/i,/2\s*\u00d7\s*160th SOAR/i];
const withM777=process.argv.includes('--m777');
const weights=[[63000,63000],[77000,63000],[12511,12511],[12511,12511]];
if(withM777){
  slugs.push('m777');
  labels.push(/6\s*\u00d7\s*M777A2$/i);
  weights.push([30000,30000]);
}
const print=msg=>console.log('PASS '+msg);
async function run(){
  const browser=await chromium.launch({headless:true,executablePath:browserPath,args:['--disable-background-networking','--disable-sync','--disable-extensions']});
  const context=await browser.newContext({viewport:{width:1040,height:810},deviceScaleFactor:1,offline:true,serviceWorkers:'block'});
  // A private mock origin lets Chromium resolve the gauge's relative image
  // paths. Nothing is fetched. Only ordinary files directly under the
  // offline C17 EFB image directory may be served to this temporary page.
  const origin='https://c17-efb.invalid';
  assert(process.env.C17_CARGO_INPUT, 'Set C17_CARGO_INPUT to the offline package root.');
  const images=path.join(process.env.C17_CARGO_INPUT,'deltasimulations-c17/html_ui/images/EFB');
  const mediaTypes={'.png':'image/png','.svg':'image/svg+xml','.jpg':'image/jpeg'};
  const assets=new Map(), served=new Set();
  for(const node of fs.readdirSync(images,{withFileTypes:true})) {
    const mime=mediaTypes[path.extname(node.name).toLowerCase()];
    if(!node.isFile()||!mime)continue;
    assets.set('/images/EFB/'+encodeURIComponent(node.name),{path:path.join(images,node.name),contentType:mime});
  }
  await context.route('**/*',r=>{
    const req=r.request(),url=new URL(req.url()),item=assets.get(url.pathname);
    if(url.origin===origin&&req.method()==='GET'&&req.resourceType()==='image'&&item){
      served.add(url.pathname);return r.fulfill(item);
    }
    return r.abort();
  });
  const errors=[];
  let page;
  const content=()=>page.locator('body').innerText();
  const buttons=async ()=>page.locator('a,button,[role=button]').evaluateAll(els=>els.filter(n=>n.getClientRects().length).map(n=>[n.innerText.trim().replace(/\s+/g,' '),!!n.disabled]));
  const snap=()=>page.evaluate(()=>({v:window.__sim,writes:window.__writes}));
  async function tick(n=4) {
    await page.evaluate(async count=>{
      for(let i=0;i<count;i++){
        window.instrument.dispatchEvent(new CustomEvent('update',{detail:160}));
        await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)));
      }
    },n);
  }
  const alter=async data=>{await page.evaluate(x=>Object.assign(window.__sim,x),data);await tick(5)};
  async function control(regex) {
    const candidates=page.locator('a:visible,button:visible,[role=button]:visible').filter({hasText:regex});
    if(await candidates.count())return candidates.first();
    return page.getByText(regex).first();
  }
  async function click(regex,n=4) {
    const b=await control(regex);await b.click({timeout:2200});await tick(n);
  }
  async function select(regex) {
    const b=await control(regex);
    assert(await b.isVisible(),String(regex));
    // The current tab or vehicle is disabled in some EFB builds.
    if(await b.isEnabled())await b.click({timeout:2200});
    await tick(4);
  }
  async function enabled(regex,want=true) {
    const b=await control(regex);assert(await b.isVisible(),String(regex));
    assert.equal(await b.isEnabled(),want,String(regex));
  }
  async function checkPlan(index) {
    if(slugs[index]==='m777') {
      assert.equal(await page.locator('[data-howitzer-plan] [data-howitzer]').count(),6);
      assert.equal(await page.locator('[data-hawk]').count(),0);
      assert((await content()).includes('60,000 LB (SIM)'));
      assert(!(await content()).includes('Black Hawks'));
    } else if(index>=2) {
      assert.equal(await page.locator('[data-hawk-plan="'+(index-1)+'"] [data-hawk]').count(),2);
      assert.equal(await page.locator('[data-howitzer]').count(),0);
    }
  }
  async function checkQuickUnload(index) {
    const button=page.locator('button:visible').filter({hasText:quickUnload});
    assert.equal(await button.count(),1,slugs[index]+' must have one Quick Unload');
    assert(await button.isEnabled());
    const layout=await button.evaluate(e=>{
      const r=e.getBoundingClientRect(),row=e.parentElement.getBoundingClientRect();
      const text=document.createRange();
      text.selectNodeContents(e);
      const lines=text.getClientRects();
      const overlap=Array.from(e.parentElement.querySelectorAll('button')).some(b=>{
        const a=b.getBoundingClientRect();
        return b!==e && a.right>r.left && a.left<r.right && a.bottom>r.top && a.top<r.bottom;
      });
      return {visible:r.width>0 && r.height>0 && r.left>=0 && r.right<=innerWidth &&
        r.top>=0 && r.bottom<=innerHeight && r.left>=row.left-1 && r.right<=row.right+1,
        fits:lines.length===1 && e.scrollWidth<=e.clientWidth+1 && e.scrollHeight<=e.clientHeight+1,
        overlap};
    });
    assert.deepEqual(layout,{visible:true,fits:true,overlap:false},slugs[index]+' Quick Unload button layout');
  }
  async function unloadNow(index){
    await checkQuickUnload(index);
    const before=await snap(),door='L:C17_CargoDoor_POS';
    await click(quickUnload,14);
    const {v,writes}=await snap();
    assert.deepEqual([v[fwd],v[aft],v[gross],v[hawk],v[id+'ACTIVE']],[0,0,420000,0,0]);
    for(const key of ['POS','SEC','CREW','TARGET','INBOUND','SECURE','QUICK'])
      assert.equal(v[id+key]??0,0,slugs[index]+' leftover '+key);
    assert.equal(v[door],before.v[door]);
    const changes=writes.slice(before.writes.length);
    assert(!changes.some(([k])=>k===door||k===id+'RAMP'||k==='L:C17_PAYLOAD_MODE'));
    assert.deepEqual(changes.filter(([k])=>k.startsWith(station)).sort(),
      [[fwd,'pounds',0],[aft,'pounds',0]],slugs[index]+' station reset');
    await enabled(/^Quick Add$/i);
    assert.equal(await page.locator('button:visible').filter({hasText:quickUnload}).count(),0);
  }
  async function capture(tag) {
    await page.mouse.move(1038,808);
    const bounds=await page.locator('button:visible, a:visible').evaluateAll(els=>els.map(e=>{
      const r=e.getBoundingClientRect();
      return [e.innerText.trim(),r.left,r.top,r.right,r.bottom,e.scrollWidth-e.clientWidth,e.scrollHeight-e.clientHeight];
    }));
    const outside=bounds.filter(([k,x,y,r,b])=>x< -1||y< -1||r>1041||b>811);
    assert.deepEqual(outside,[],tag+' buttons outside 1040x810: '+JSON.stringify(outside));
    const overflow=bounds.filter(([k,x,y,r,b,dx,dy])=>dx>2 || dy>2);
    if(overflow.length)console.warn('Check text overflow',tag,JSON.stringify(overflow));
    const review=process.argv.includes('--review-images');
    if(!process.argv.includes('--no-images') && (!review || ['convoy-loaded','dap-loaded','m777-loaded'].includes(tag))){
      const folder=review?path.join(__dirname,'../docs'):dir;
      fs.mkdirSync(folder,{recursive:true});
      await page.screenshot({path:path.join(folder,'ui-'+tag+'.png'),animations:'disabled'});
    }
    assert.deepEqual(errors,[],tag+' page errors');
  }
  async function open() {
    if(page)await page.close();
    page=await context.newPage();page.setDefaultTimeout(2100);
    page.on('pageerror',e=>errors.push(e.message));
    await page.setContent('<!doctype html><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; connect-src \'none\'; style-src \'unsafe-inline\'; img-src data: https://c17-efb.invalid; script-src \'unsafe-inline\'"><base href="https://c17-efb.invalid/"><style>html,body{width:1040px;height:810px;margin:0;overflow:hidden;font-family:Arial}</style><style>'+css+'</style><body><main id="host"><div id="MSFS_REACT_MOUNT"></div></main><script>'+mock+'</script><script>'+js+'</script></body>');
    await page.locator('.EFBContainer').waitFor();
    await tick(3);
    await click(/^Cargo$/i,5);
    assert.deepEqual(errors,[]);
  }
  try {
    await open();
    if(process.argv.includes('--probe')){
      console.log(await buttons());console.log('Assets',Array.from(served));
      console.log('Camera icons',await page.locator('button svg').count());return;
    }
    const tabs=[/^Vehicles$/i,/^Static Cargo$/i,/^Airdrop Cargo$/i];
    await select(tabs[0]);
    for(const rx of labels)assert(await (await control(rx)).isVisible(),String(rx));
    if(withM777){
      const layout=await page.locator('button[aria-pressed]').evaluateAll(btns=>
        btns.filter(e=>e.offsetHeight===48).map(e=>{
          const range=document.createRange();range.selectNodeContents(e);
          return {label:e.innerText,lines:range.getClientRects().length,overflow:e.scrollWidth-e.clientWidth};
        }));
      assert.equal(layout.length,labels.length,JSON.stringify(layout));
      assert(layout.every(b=>b.lines===1&&b.overflow<=1),JSON.stringify(layout));
    }
    await capture('vehicles');
    const baseline=(await snap()).v;
    assert.equal(await page.locator('button svg').count()>=2,true,'Camera SVGs not found');
    for(const [index,tag] of [[1,'static'],[2,'airdrop'],[0,'vehicles']]){
      await select(tabs[index]);
      if(index)await capture(tag);
      const {v}=await snap();
      assert.equal(v[fwd],baseline[fwd]);assert.equal(v[aft],baseline[aft]);assert.equal(v[gross],baseline[gross]);
    }
    console.log('Rendered EFB images',Array.from(served));
    assert(served.has('/images/EFB/Cargoflooring.svg'),'Check EFB cargo floor path');
    print('cargo tab navigation and unchanged station weights');
    // The bezel toggles this LVar in C17INT.xml. The power switch only
    // unmounts the display. Check that reopening it preserves cargo ownership.
    const powerCycle=async()=>{
      const before=(await snap()).v;
      await alter({'L:C17_EFB_PWR':1});
      assert.equal(await page.locator('.EFBContainer').count(),0);
      await alter({'L:C17_EFB_PWR':0});
      await page.locator('.EFBContainer').waitFor();
      const now=(await snap()).v;
      for(const k of [hawk,fwd,aft,gross,id+'ACTIVE',id+'SECURE','L:C17_PAYLOAD_MODE'])
        assert.equal(now[k],before[k],k+' changed on power cycle');
      assert.deepEqual(errors,[]);
    };
    await powerCycle();
    await select(tabs[0]);
    await select(labels[2]);
    await click(/^Quick Add$/i,10);
    await enabled(quickUnload);
    await powerCycle();
    await enabled(quickUnload);
    await click(quickUnload,10);
    assert.deepEqual([(await snap()).v[fwd],(await snap()).v[aft]],[0,0]);
    print('bezel power off/on while browsing and with a DAP pair secured');
    if(process.argv.includes('--power-only'))return;
    // The original navigation bar overhangs the viewport by 2 px. A click on
    // Cargo scrolls it into view. Reopen the normal route for layout checks.
    await open();

    await select(tabs[1]);
    for(const [button,amt] of [[/^Pallet$/i,14000],[/^ISU$/i,22000],[/^UH-60$/i,35000],[/^Fuel Bladder$/i,50000],[/^Empty$/i,0]]) {
      await click(button,4);
      const {v}=await snap();assert.deepEqual([v[fwd],v[aft]],[amt,amt]);
      if(amt===35000)await capture('uh60');
    }
    await select(tabs[2]);await click(/^Pallet$/i);
    const dropped=(await snap()).v;
    assert.deepEqual([dropped[fwd],dropped[aft]],[12000,12000]);
    await capture('airdrop-loaded');
    await click(/^Empty$/i);await select(tabs[0]);
    print('stock cargo choices, UH-60, airdrop pallets and empty reset');
    await open();await select(tabs[0]);await select(labels[1]);await click(/^Stage$/i,6);
    await enabled(/^Quick Add$/i);await enabled(/^Clear stage$/i);await enabled(/^Load$/i);
    await capture('staged');await click(/^Quick Add$/i,12);
    const stage=(await snap()).v;
    assert.deepEqual([stage[fwd],stage[aft],stage[id+'SECURE']],[77000,63000,1]);
    await unloadNow(1);
    print('Quick Add and Quick Unload after normal convoy staging');
    // Reuse the same mounted tablet to catch lingering crew or vehicle reservations.
    await alter({'L:C17_CargoDoor_POS':0,'L:RR17_M1_RAMP':0,'LIGHT BEACON:5':0});
    for(let i=0;i<labels.length;i++){
      await select(labels[i]);
      await click(/^Quick Add$/i,12);
      const {v}=await snap();
      assert.deepEqual([v[fwd],v[aft]],weights[i]);
      assert.equal(v['L:C17_CargoDoor_POS'],0);
      if(i<2){await enabled(animatedUnload,false);await enabled(/^Lower ramp$/i);}
      await unloadNow(i);
    }
    print('closed ramp Quick Add, Quick Unload and preset switching for all '+labels.length+' loads');
    for(let i=0;i<labels.length;i++){
      await open();await select(tabs[0]);
      await select(labels[i]);
      await enabled(/Quick Add/i);
      const initial=await snap();
      assert.equal(initial.v[fwd]+initial.v[aft],0);
      await checkPlan(i);
      if(slugs[i]==='m777'){
        await alter({[gross]:525001});
        await enabled(/Quick Add/i,false);
        await alter({[gross]:420000});
        await enabled(/Quick Add/i);
      }
      await capture(slugs[i]);
      await click(/Quick Add/i,12);
      const {v}=await snap(), staticLoad=i>=2;
      const expected=weights[i];
      assert.deepEqual([v[fwd],v[aft]],expected);
      assert.equal(v[gross],420000+expected[0]+expected[1]);
      assert.equal(v[hawk],staticLoad?i-1:0); assert.equal(v[id+'ACTIVE'],+!staticLoad);
      if(!staticLoad)assert.equal(v[id+'SECURE'],1);
      await checkQuickUnload(i);
      if(!staticLoad)await enabled(animatedUnload);
      if(staticLoad){
        await checkPlan(i);
        for(const rx of [tabs[1],tabs[2],...labels])await enabled(rx,false);
      }
      await capture(slugs[i]+'-loaded');
      if(slugs[i]==='m777'){await powerCycle();await enabled(quickUnload);}
      await alter({'BRAKE PARKING POSITION':0});
      await enabled(quickUnload,false);
      if(!staticLoad)await enabled(animatedUnload,false);
      await alter({'BRAKE PARKING POSITION':1});
      await unloadNow(i);
      if(!staticLoad){
        await click(/^Quick Add$/i,12);
        await click(animatedUnload,10);
        const state=(await snap()).v;
        assert.equal(state[id+'TARGET'],0);
        assert.equal(state[id+'ACTIVE'],1);
        assert.deepEqual([state[fwd],state[aft]],expected);
      }
      print(slugs[i]+' Quick Add, parked protection, Quick Unload'+(staticLoad?'':' and animated Unload'));
    }
    // Do not depend on unmounting the tablet between types. Both Black Hawk
    // presets have the same weight, so distinguish them by the number LVar.
    await open();await select(tabs[0]);await select(labels[1]);
    for(const i of (withM777?[2,4,3,4,2]:[2,3,2])){
      await select(labels[i]);await enabled(/^Quick Add$/i);
      const before=await snap();
      assert.deepEqual([before.v[hawk],before.v[fwd],before.v[aft]],[0,0,0]);
      await click(/^Quick Add$/i,8);await enabled(quickUnload);
      const after=await snap();
      assert.deepEqual(after.writes.slice(before.writes.length).filter(([k])=>[hawk,fwd,aft].includes(k)),
        [[hawk,'number',i-1],[fwd,'pounds',weights[i][0]],[aft,'pounds',weights[i][1]]]);
      await checkPlan(i);
      await click(quickUnload,8);
    }
    await select(tabs[1]);await click(/^UH-60$/i);await select(tabs[0]);await select(labels[2]);
    await enabled(/^Quick Add$/i,false);
    await select(tabs[1]);await click(/^Empty$/i);await select(tabs[0]);await select(labels[0]);
    await click(/^Quick Add$/i,12);
    const next=(await snap()).v;
    assert.deepEqual([next[hawk],next[fwd],next[aft],next[id+'SECURE']],[0,63000,63000,1]);
    print('repeated static preset switching after Quick Unload, stock UH-60 blocking, then Abrams Quick Add');
    await open();await select(tabs[0]);await select(labels[2]);
    for (const [k,n] of [['BRAKE PARKING POSITION',0],['L:RR_C17_TUNNER_PHASE',2],[gross,559979],[fwd,9000]]){
      const old=(await snap()).v[k] || 0;
      await alter({[k]:n});
      await enabled(/Quick Add/i,false);
      await alter({[k]:old});
    }
    await enabled(/Quick Add/i);
    await click(/Quick Add/i,0);
    await click(/^Aircraft$/i,10);
    const end=(await snap()).v;
    assert.deepEqual([end[fwd],end[aft],end[hawk]],[12511,12511,1]);
    await click(/^Cargo$/i,4);await select(tabs[0]);await select(labels[2]);await enabled(quickUnload);
    await alter({[fwd]:23000,[gross]:455511});
    await enabled(/Keep external weights/i);
    await click(/Keep external weights/i,5);
    const kept=(await snap()).v;
    assert.deepEqual([kept[hawk],kept[fwd],kept[aft]],[0,23000,12511]);
    assert.deepEqual(errors,[]);
    print('aircraft interlocks, gross margin, external cargo and global MH-60M tick while viewing Aircraft');
    if(withM777){
      await open();await select(tabs[0]);await select(labels[4]);
      await click(/^Quick Add$/i,0);await click(/^Aircraft$/i,10);
      const artillery=(await snap()).v;
      assert.deepEqual([artillery[fwd],artillery[aft],artillery[hawk]],[30000,30000,3]);
      await click(/^Cargo$/i,4);await enabled(quickUnload);
      await alter({[fwd]:11000,[gross]:461000});await enabled(/Keep external weights/i);
      await click(/Keep external weights/i,5);
      const left=(await snap()).v;
      assert.deepEqual([left[hawk],left[fwd],left[aft]],[0,11000,30000]);
      assert.deepEqual(errors,[]);
      print('M777A2 reservation, off-tab tick and external edits');
    }
  } catch(e) {
    if(page && !page.isClosed()){
      console.error('Page errors',errors,'Visible controls',JSON.stringify(await buttons()));
      console.error((await content()).slice(0,1100));
      if(!process.argv.includes('--no-images') && !process.argv.includes('--review-images')){
        fs.mkdirSync(dir,{recursive:true});
        await page.screenshot({path:path.join(dir,'ui-debug.png')});
      }
    }
    throw e;
  } finally {
    await browser.close();
  }
}
run().catch(e=>{console.error(e.stack);process.exitCode=1;});
