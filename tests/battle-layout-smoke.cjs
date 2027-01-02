const {chromium}=require('playwright');
const fs=require('fs'),path=require('path'),assert=require('node:assert/strict');
const read=p=>JSON.parse(fs.readFileSync(path.join(__dirname,'..',p),'utf8'));
(async()=>{
 const P=await import('../src/progression.js'),{catalogFrom}=await import('../src/catalog.js');
 const cat=catalogFrom(read('design/roster-jodol.json'),read('design/roster-dandol.json'),read('assets/faces.json'));
 const seed=P.freshSave();P.startGame(seed,cat,'jodol:kayo');
 const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
 try{
  const ctx=await browser.newContext({viewport:{width:364,height:620},serviceWorkers:'block',reducedMotion:'reduce'});
  let release;const gate=new Promise(resolve=>{release=resolve});
  await ctx.route('https://ginghum.github.io/IDOL/**',async route=>{
   if(!route.request().url().includes('/idol-'))return route.abort();
   await gate;
   // The two source illustrations intentionally have very different aspect ratios.
   const wide=route.request().url().includes('/dandol/');
   const w=wide?240:72,h=wide?72:240;
   return route.fulfill({contentType:'image/svg+xml',headers:{'access-control-allow-origin':'*'},body:`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><rect width="${w}" height="${h}" fill="#16081c"/><rect x="${w/4}" y="${h/10}" width="${w/2}" height="${h*.8}" fill="#b68ca7"/></svg>`});
  });
  await ctx.addInitScript(data=>{if(!localStorage.getItem('idol-infinity-save-v1'))localStorage.setItem('idol-infinity-save-v1',JSON.stringify(data))},seed);
  const page=await ctx.newPage();const errors=[];page.on('pageerror',err=>errors.push(err.message));
  await page.goto('http://127.0.0.1:8765/',{waitUntil:'domcontentloaded'});await page.waitForSelector('.app-shell');
  await page.locator('nav [data-value=live]').click();await page.locator('[data-value=practice]').click();
  await page.locator('[data-act=practice-mode][data-value=local]').click();await page.locator('[data-act=practice-size][data-value="5"]').click();
  await page.locator('[data-act=practice-start]').click();await page.waitForSelector('.battle-layout');
  const measure=()=>page.evaluate(()=>{
   const sels=['.battle-layout','.battle-top','.battle-stage','.battle-controls','.battle-bottom','.control-row','.battle-person.one','.battle-person.two','.battle-stats.left .status-row','.battle-stats.right .status-row','.battle-stats.left .queue','.battle-stats.right .queue','.appeal.a0','.appeal.ultimate','.battle-call'];
   const rect=n=>{const r=n.getBoundingClientRect();return [r.x,r.y,r.width,r.height]};
   return Object.fromEntries(sels.map(s=>[s,rect(document.querySelector(s))]));
  });
  const same=(a,b,tag)=>{for(const s of Object.keys(a))assert.ok(a[s].every((v,i)=>Math.abs(v-b[s][i])<=.55),tag+' '+s+' '+JSON.stringify([a[s],b[s]]));};
  const initial=await measure();
  assert.equal(await page.locator('.battle-person img[hidden]').count(),2);
  release();await page.waitForFunction(()=>document.querySelectorAll('.battle-person .portrait-ready img:not([hidden])').length===2);
  same(initial,await measure(),'image load shifted battle');
  await page.evaluate(()=>{window.__stage=document.querySelector('.battle-stage');window.__people=[...document.querySelectorAll('.battle-person img')];});
  // Guard creates a status; the other side's normal appeal consumes it.
  await page.locator('[data-act=action][data-value=guard]').click();
  assert.ok(await page.locator('.status-row .sheet-icon').count()>0);
  same(initial,await measure(),'guard shifted battle');
  assert.equal(await page.evaluate(()=>window.__stage===document.querySelector('.battle-stage')&&window.__people.every((n,i)=>n===document.querySelectorAll('.battle-person img')[i]&&!n.hidden)),true);
  await page.locator('[data-act=action][data-value=vocal]').click();
  same(initial,await measure(),'appeal shifted battle');
  assert.equal(await page.evaluate(()=>window.__stage===document.querySelector('.battle-stage')&&window.__people.every((n,i)=>n===document.querySelectorAll('.battle-person img')[i]&&!n.hidden)),true);
  // Exercise narrow portrait screens, short landscape and desktop. Simulate worst-case
  // strings/status combinations to detect intrinsic-size-driven layout changes.
  for(const size of [{width:320,height:568},{width:364,height:620},{width:390,height:844},{width:740,height:360},{width:1280,height:720}]){
   await page.setViewportSize(size);const before=await measure();
   const result=await page.evaluate(()=>{
    const root=document.querySelector('.battle-layout'),stage=root.querySelector('.battle-stage');
    const restore=[];
    for(const n of root.querySelectorAll('.battle-stats h2,.battle-stats .hp-line span,.versus span,.appeal.ultimate b,.battle-bottom>span,.battle-call')){
     restore.push([n,n.textContent]);n.textContent='とても長い名前・状態変化・999999999999'.repeat(4);
    }
    const slots=[...root.querySelectorAll('.status-slot')];const replaced=slots.map(n=>[n,[...n.childNodes]]);
    for(const n of slots){const icon=document.createElement('span');icon.className='sheet-icon status';n.replaceChildren(icon)}
    window.__restore=()=>{for(const [n,t] of restore)n.textContent=t;for(const [n,children] of replaced)n.replaceChildren(...children)};
    const r=root.getBoundingClientRect(),s=stage.getBoundingClientRect(),c=root.querySelector('.battle-controls').getBoundingClientRect();
    return {inside:r.left>=0&&r.right<=innerWidth+.5&&s.height>0&&c.bottom<=innerHeight+.5,slots:slots.length};
   });
   assert.equal(result.slots,14);assert.ok(result.inside,'battle clipped at '+JSON.stringify(size));
   same(before,await measure(),'long content at '+JSON.stringify(size));
   await page.evaluate(()=>window.__restore());same(before,await measure(),'status removed at '+JSON.stringify(size));
   if(size.width===364)await page.screenshot({path:'ui-battle-fixed-mobile.png'});
   if(size.width===740)await page.screenshot({path:'ui-battle-fixed-landscape.png'});
  }
  // Drive the local battle until a real idol hand-off. The frame must stay put
  // while only the changed portrait element is replaced.
  await page.setViewportSize({width:364,height:620});const beforeHandoff=await measure();
  const handoff=await page.evaluate(()=>{
   const nodes=[...document.querySelectorAll('.battle-person img')],stage=document.querySelector('.battle-stage');
   for(let i=0;i<160;i++){
    const action=document.querySelector('[data-act=action][data-value="'+['vocal','dance','charm'][i%3]+'"]');
    if(!action||action.disabled)return false;
    action.click();
    const after=[...document.querySelectorAll('.battle-person img')];
    if(after.length!==2)return false;
    const changes=after.map((n,j)=>n!==nodes[j]);
    if(changes.some(Boolean))return changes.filter(Boolean).length===1&&stage===document.querySelector('.battle-stage');
   }
   return false;
  });
  assert.equal(handoff,true,'no stable idol hand-off observed');
  same(beforeHandoff,await measure(),'handoff shifted battle');
  await page.waitForFunction(()=>document.querySelectorAll('.battle-person .portrait-ready img:not([hidden])').length===2);
  same(beforeHandoff,await measure(),'new portrait shifted battle');
  assert.deepEqual(errors,[]);
  console.log('Battle layout: image load, status effects, turns, 5 viewport sizes and idol handoff are stable.');
  await ctx.close();
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exit(1)});
