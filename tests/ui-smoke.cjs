const {chromium}=require('playwright');const fs=require('fs');const path=require('path');
(async()=>{
 const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
 const context=await browser.newContext({viewport:{width:1280,height:720}});
 await context.route('https://ginghum.github.io/IDOL/**',route=>route.request().url().includes('/idol-')?route.fulfill({contentType:'image/svg+xml',headers:{'access-control-allow-origin':'*'},body:'<svg xmlns="http://www.w3.org/2000/svg" width="100" height="150"><rect width="100" height="150" fill="#16081c"/><rect x="25" y="15" width="50" height="120" fill="#b68ca7"/></svg>'}):route.abort());
 const page=await context.newPage();let errs=[];page.on('pageerror',e=>errs.push(e.message));
 await page.goto('http://127.0.0.1:8765/');await page.waitForSelector('.starter-grid');
 await page.waitForSelector('.portrait-ready img');
 const alpha=await page.locator('.portrait-ready img').evaluate(img=>{const c=document.createElement('canvas');c.width=img.naturalWidth;c.height=img.naturalHeight;const x=c.getContext('2d');x.drawImage(img,0,0);return [x.getImageData(0,0,1,1).data[3],x.getImageData(50,75,1,1).data[3]]});if(alpha[0]!==0||alpha[1]!==255)throw Error('Portrait transparency failed '+alpha);
 await page.screenshot({path:'ui-starter.png'});
 await page.locator('[data-act=begin]').click();await page.locator('[data-act=close-modal]').click();await page.waitForSelector('.home-layout');
 await page.screenshot({path:'ui-home.png'});
 await page.locator('nav [data-value=live]').click();await page.locator('[data-act=run][data-value=rookie]').click();await page.locator('[data-act=node][data-value=live]').click();
 await page.waitForSelector('.battle-layout');await page.screenshot({path:'ui-battle.png'});
 await page.locator('[data-act=auto]').click();await page.locator('[data-act=speed]').click();await page.locator('[data-act=speed]').click();await page.locator('[data-act=speed]').click();
 await page.waitForSelector('.result-heading',{timeout:90000});await page.locator('[data-act=close-modal]').click();await page.waitForFunction(()=>{const s=JSON.parse(localStorage.getItem('idol-infinity-save-v1')||'null');return s&&s.record.wins+s.record.losses===1});await page.reload();await page.waitForSelector('.app-shell');
 const snap=await page.evaluate(()=>JSON.parse(localStorage.getItem('idol-infinity-save-v1')));
 if(Object.keys(snap.idols).length!==5||snap.record.wins+snap.record.losses!==1)throw Error('Save round-trip mismatch');
 if(snap.run?.reward?.length){await page.waitForSelector('.relic-card');await page.screenshot({path:'ui-relic.png'});await page.locator('[data-act=relic]').first().click();await page.waitForFunction(()=>Object.keys(JSON.parse(localStorage.getItem('idol-infinity-save-v1')).run.relics).length>0);}
 if(snap.run){await page.locator('[data-act=run-end]').click();await page.locator('[data-act=run-end-confirm]').click();}
 await page.locator('nav [data-value=home]').click();await page.locator('.quick-grid [data-value=activity]').click();
 await page.waitForSelector('.mission-card');await page.screenshot({path:'ui-activity.png'});
 await page.locator('[data-act=claim-mission]').first().click();await page.waitForFunction(()=>Object.keys(JSON.parse(localStorage.getItem('idol-infinity-save-v1')).activity.claims).length>0);
 await page.locator('nav [data-value=home]').click();await page.locator('.quick-grid [data-value=dex]').click();await page.waitForSelector('.dex-grid');await page.locator('[data-act=dex-detail]').first().click();await page.waitForSelector('.dex-modal');await page.locator('[data-act=close-modal]').click();await page.screenshot({path:'ui-dex.png'});
 await page.locator('nav [data-value=live]').click();await page.locator('[data-act=stage-mode][data-value=unit]').first().click();await page.waitForSelector('[data-act=run][data-value^="unit:"]');await page.screenshot({path:'ui-unit.png'});
 
 await page.locator('nav [data-value=scout]').click();await page.locator('[data-act=draw][data-value="song:1"]').click();await page.waitForSelector('.draw-results');await page.locator('[data-act=close-modal]').click();await page.locator('nav [data-value=idols]').click();await page.screenshot({path:'ui-idols.png'});
 await page.locator('[data-act=preset-menu]').click();await page.locator('[data-act=preset-save][data-value="1"]').click();await page.waitForFunction(()=>JSON.parse(localStorage.getItem('idol-infinity-save-v1')).presets?.[1]?.length===5);await page.screenshot({path:'ui-presets.png'});await page.locator('[data-act=preset-load][data-value="1"]').click();
 await page.locator('nav [data-value=songs]').click();await page.locator('[data-act=song-owned][data-value=all]').click();await page.locator('[data-act=song-detail]').first().click();await page.waitForSelector('.song-detail');await page.locator('[data-act=close-modal]').click();await page.screenshot({path:'ui-songs.png'});
 await page.locator('nav [data-value=live]').click();await page.locator('[data-act=stage-mode][data-value=festival]').click();await page.locator('[data-act=festival-preview]').first().click();await page.waitForSelector('.festival-hero');if(await page.locator('.festival-rivals .face').count()!==1)throw Error('Solo festival lineup missing');await page.screenshot({path:'ui-festival.png'});await page.locator('[data-act=close-modal]').click();
 await page.locator('nav [data-value=live]').click();await page.locator('[data-act=stage-mode][data-value=endless]').click();if(await page.locator('.endless-grid .stage-card').count()!==3)throw Error('Endless tiers missing');
 await page.locator('nav [data-value=scout]').click();await page.locator('[data-act=costume-menu]').click();await page.waitForSelector('.costume-banner');if(await page.locator('[data-act=costume-draw]').count())throw Error('Empty costume banner is drawable');await page.locator('[data-act=close-modal]').click();
 await page.locator('nav [data-value=shop]').click();await page.locator('[data-value=development]').click();await page.waitForSelector('.lesson-grid');if(await page.locator('.lesson-card').count()!==2)throw Error('Lesson rooms missing');
 await page.locator('nav [data-value=idols]').click();await page.locator('[data-act=detail-tab][data-value=growth]').click();await page.locator('[data-act=idol-goals]').click();if(await page.locator('.goal-row').count()!==4)throw Error('Individual goals missing');await page.locator('[data-act=close-modal]').click();
 await page.locator('nav [data-value=home]').click();await page.locator('.quick-grid [data-value=fanclub]').click();await page.waitForSelector('.promotion-grid');if(await page.locator('.promotion-card').count()!==3)throw Error('Promotion cards missing');await page.screenshot({path:'ui-fanclub.png'});await page.locator('[data-act=promotion-start]').first().click();await page.waitForSelector('.promotion-active');await page.waitForFunction(()=>JSON.parse(localStorage.getItem('idol-infinity-save-v1')).fanclub.job);
 await page.locator('[data-act=fan-mode][data-value=rank]').click();await page.locator('[data-act=fan-goals]').first().click();await page.waitForSelector('.fan-modal-heading');if(await page.locator('.goal-row').count()!==5)throw Error('Fan milestones missing');await page.locator('[data-act=close-modal]').click();
 await page.locator('nav [data-value=home]').click();await page.locator('.quick-grid [data-value=dex]').click();await page.locator('[data-act=dex-mode][data-value=unit]').click();if(await page.locator('.unit-book-card').count()!==6)throw Error('Unit book missing');await page.locator('[data-act=unit-book-detail]').first().click();await page.waitForSelector('.unit-member-list');await page.locator('[data-act=close-modal]').click();await page.screenshot({path:'ui-unit-book.png'});await page.locator('[data-act=dex-mode][data-value=idol]').click();
 await page.locator('nav [data-value=scout]').click();await page.locator('[data-act=scout-history]').click();await page.waitForSelector('.history-row');await page.locator('[data-act=history-detail]').first().click();await page.waitForSelector('.draw-results');await page.locator('[data-act=scout-history]').last().click();await page.locator('[data-act=close-modal]').click();
 await page.locator('[data-act=draw][data-value="idol:10"]').click();await page.waitForSelector('.modal');await page.locator('[data-act=close-modal]').click();
 await page.locator('nav [data-value=idols]').click();await page.locator('[data-act=training-menu]').click();if(await page.locator('.training-choice').count()!==5)throw Error('Bulk training choices missing');await page.screenshot({path:'ui-bulk-training.png'});await page.locator('[data-act=close-modal]').click();
 await page.locator('nav [data-value=live]').click();await page.locator('[data-act=stage-mode][data-value=tour]').click();await page.locator('[data-act=tour-preview]').first().click();if(await page.locator('.tour-slot').count()!==2)throw Error('Tour squads missing');await page.screenshot({path:'ui-tour.png'});await page.locator('[data-act=close-modal]').click();
 await page.setViewportSize({width:390,height:844});await page.locator('nav [data-value=home]').click();await page.screenshot({path:'ui-mobile.png'});
 const metrics=await page.evaluate(()=>({width:innerWidth,scrollWidth:document.documentElement.scrollWidth,height:innerHeight,scrollHeight:document.documentElement.scrollHeight}));
 if(metrics.scrollWidth>metrics.width||metrics.scrollHeight>metrics.height)throw Error('viewport overflow '+JSON.stringify(metrics));
 await page.locator('nav [data-value=idols]').click();await page.screenshot({path:'ui-mobile-idols.png'});
 await page.locator('nav [data-value=home]').click();await page.locator('.quick-grid [data-value=activity]').click();await page.screenshot({path:'ui-mobile-activity.png'});
 await page.locator('nav [data-value=home]').click();await page.locator('.quick-grid [data-value=dex]').click();await page.screenshot({path:'ui-mobile-dex.png'});
 const mobile=await page.evaluate(()=>({w:innerWidth,sw:document.documentElement.scrollWidth,h:innerHeight,sh:document.documentElement.scrollHeight}));if(mobile.sw>mobile.w||mobile.sh>mobile.h)throw Error('Mobile overflow '+JSON.stringify(mobile));
 await page.locator('nav [data-value=home]').click();await page.locator('[data-act=guide-menu]').click();if(await page.locator('.guide-step').count()!==5)throw Error('Guide incomplete');await page.locator('[data-act=help-menu]').click();await page.waitForSelector('.help-pages');await page.locator('[data-act=guide-menu]').last().click();await page.locator('[data-act=close-modal]').click();
 await page.locator('nav [data-value=idols]').click();await page.locator('[data-act=detail-tab][data-value=gear]').click();await page.waitForSelector('#equipment');await page.locator('[data-act=detail-tab][data-value=stats]').click();await page.waitForSelector('.stat-bars');await page.screenshot({path:'ui-mobile-idol-stats.png'});
 await page.locator('nav [data-value=settings]').click();const download=page.waitForEvent('download');await page.locator('[data-act=export-previous]').click();const file=await download;const backup=JSON.parse(fs.readFileSync(await file.path(),'utf8'));if(backup.schemaVersion!==(await import('../src/progression.js')).SAVE_VERSION||!backup.idols)throw Error('Previous save export invalid');
 // Precached application and save must open with the network off.
 await page.evaluate(()=>navigator.serviceWorker.ready);await page.reload();await page.waitForSelector('.app-shell');await page.waitForFunction(()=>!!navigator.serviceWorker.controller);await context.setOffline(true);await page.reload();await page.waitForSelector('.app-shell');await context.setOffline(false);
 // Free live is isolated from career data and supports both human turns.
 await page.locator('nav [data-value=live]').click();await page.locator('[data-value=practice]').click();
 await page.locator('[data-act=practice-mode][data-value=local]').click();await page.locator('[data-act=practice-size][data-value="1"]').click();
 const careerBefore=await page.evaluate(()=>localStorage.getItem('idol-infinity-save-v1'));
 await page.locator('[data-act=practice-start]').click();await page.waitForSelector('.battle-layout');
 await page.locator('[data-act=action][data-value=vocal]').click();await page.locator('[data-act=action][data-value=dance]').click();
 await page.screenshot({path:'ui-practice.png'});await page.locator('[data-act=practice-stop]').click();
 const careerAfter=await page.evaluate(()=>localStorage.getItem('idol-infinity-save-v1'));if(careerBefore!==careerAfter)throw Error('Practice changed career storage');
 // Two pages cannot overwrite an older snapshot after another page saves.
 const second=await context.newPage();await second.goto('http://127.0.0.1:8765/');await second.waitForSelector('.app-shell');
 await page.locator('nav [data-value=idols]').click();const oldRevision=await page.evaluate(()=>JSON.parse(localStorage.getItem('idol-infinity-save-v1')).saveRevision);
 await page.locator('[data-act=train]').click();await page.waitForFunction(old=>JSON.parse(localStorage.getItem('idol-infinity-save-v1')).saveRevision!==old,oldRevision);
 await second.locator('nav [data-value=idols]').click();await second.locator('[data-act=train]').click();await second.waitForSelector('.save-conflict');
 await second.close();
 // Debug reward and opt-in reset, including a fresh reload and dedicated backup.
 await page.locator('nav [data-value=settings]').click();
 const pre=await page.evaluate(()=>JSON.parse(localStorage.getItem('idol-infinity-save-v1')));
 await page.locator('[data-act=debug-menu]').click();
 await page.locator('#debug-code').fill('20069165');await page.locator('[data-act=debug-execute]').click();
 await page.waitForSelector('#debug-code');
 await page.locator('#debug-code').fill('20069164');await page.locator('[data-act=debug-execute]').click();
 await page.waitForFunction(p=>{const s=JSON.parse(localStorage.getItem('idol-infinity-save-v1'));return s.jewels===p.jewels+1000000&&s.money===p.money+100000000},pre);
 await page.waitForSelector('.modal',{state:'hidden'});
 await page.locator('[data-act=maintenance-menu]').click();await page.locator('[data-act=reset-menu]').click();await page.locator('[data-act=reset-phrase]').click();
 if(await page.locator('[data-act=reset-confirm]').isEnabled())throw Error('Reset button initially enabled');
 await page.locator('#reset-phrase').fill('リセット');if(await page.locator('[data-act=reset-confirm]').isEnabled())throw Error('Wrong reset phrase accepted');
 await page.locator('[data-act=close-modal]').click();
 if(!(await page.evaluate(()=>JSON.parse(localStorage.getItem('idol-infinity-save-v1')).started)))throw Error('Cancel reset lost save');
 await page.locator('[data-act=maintenance-menu]').click();await page.locator('[data-act=reset-menu]').click();await page.locator('[data-act=reset-phrase]').click();
 await page.locator('#reset-phrase').fill('データをリセット');await page.locator('[data-act=reset-confirm]').click();
 await page.waitForSelector('.starter-grid');await page.reload();await page.waitForSelector('.starter-grid');
 const reset=await page.evaluate(()=>({current:JSON.parse(localStorage.getItem('idol-infinity-save-v1')),backup:JSON.parse(localStorage.getItem('idol-infinity-save-v1-pre-reset'))}));
 if(reset.current.started||reset.current.jewels!==180||reset.current.money!==1000||Object.keys(reset.current.idols).length||reset.backup.jewels!==pre.jewels+1000000)throw Error('Reset or backup invalid');
 await page.locator('[data-act=recovery-menu]').click();const resetDownload=page.waitForEvent('download');await page.locator('[data-act=export-reset]').click();const resetFile=await resetDownload;const restored=JSON.parse(fs.readFileSync(await resetFile.path(),'utf8'));if(!restored.started||restored.jewels!==pre.jewels+1000000)throw Error('Reset backup not recoverable');

 // Separate seeded career: repeat completed stages and verify compact scout/shop UI.
 const P=await import('../src/progression.js'), {catalogFrom}=await import('../src/catalog.js');
 const read=p=>JSON.parse(fs.readFileSync(path.join(__dirname,'..',p),'utf8'));
 const cat=catalogFrom(read('design/roster-jodol.json'),read('design/roster-dandol.json'),read('assets/faces.json'));
 const seed=P.freshSave();P.startGame(seed,cat,'jodol:kayo');for(const a of Object.values(seed.idols))a.xp=P.XP_CAP;
 seed.record.clears.rookie=1;seed.money=100000000;seed.jewels=1000000;seed.universal=200;seed.idols["jodol:kayo"].talent=2;
 const replayCtx=await browser.newContext({viewport:{width:390,height:844}});await replayCtx.route('https://ginghum.github.io/IDOL/**',route=>route.abort());
 await replayCtx.addInitScript(data=>{if(!localStorage.getItem('idol-infinity-save-v1'))localStorage.setItem('idol-infinity-save-v1',JSON.stringify(data))},seed);
 const replay=await replayCtx.newPage();replay.on('pageerror',e=>errs.push(e.message));await replay.goto('http://127.0.0.1:8765/');await replay.waitForSelector('.app-shell');
 // Home quick links must not overlap the collection metrics on short mobile viewports.
 for(const size of [{width:364,height:620},{width:320,height:568},{width:390,height:844}]){
  await replay.setViewportSize(size);
  const fits=await replay.locator('.dashboard').evaluate(n=>{
   const items=['.dashboard-top','.party-panel','.quick-grid','.collection'].map(s=>n.querySelector(s).getBoundingClientRect());
   const links=[...n.querySelectorAll('.quick-grid button')].map(x=>x.getBoundingClientRect());
   return items.slice(1).every((r,i)=>r.top>=items[i].bottom-1)&&links.every(r=>r.bottom<=items[3].top);
  });
  if(!fits)throw Error('Home panels overlap '+JSON.stringify(size));
 }
 // Talent III unlocks the actual upgraded effect and the comparison is readable on mobile.
 await replay.locator('nav [data-value=idols]').click();
 await replay.locator('.roster-item[data-value="jodol:kayo"]').click();
 await replay.locator('[data-act=detail-tab][data-value=growth]').click();
 await replay.locator('[data-act=awaken]').click();
 await replay.waitForFunction(()=>JSON.parse(localStorage.getItem('idol-infinity-save-v1')).idols['jodol:kayo'].talent===3);
 await replay.locator('[data-act=awakening-preview]').click();
 const highlighted=await replay.locator('.awakening-table .active-tier').allTextContents();
 if(highlighted.join(',')!=='30%,15')throw Error('Talent III comparison incorrect '+JSON.stringify(highlighted));
 await replay.screenshot({path:'ui-awakening.png'});
 await replay.locator('[data-act=close-modal]').click();
 await replay.locator('nav [data-value=scout]').click();
 for(const size of [{width:390,height:844},{width:320,height:568},{width:740,height:360},{width:1280,height:720}]){
  await replay.setViewportSize(size);
  const visible=await replay.locator('.draw-option[data-value$=":10"]').evaluateAll(nodes=>nodes.length===2&&nodes.every(n=>{const r=n.getBoundingClientRect(),card=n.closest('.scout-card').getBoundingClientRect();return n.innerText.includes('10連')&&r.width>0&&r.height>0&&r.top>=card.top&&r.bottom<=card.bottom+1&&r.right<=card.right+1&&r.left>=card.left-1&&r.bottom<=innerHeight&&r.right<=innerWidth}));
  if(!visible){const details=await replay.locator('.draw-option[data-value$=":10"]').evaluateAll(nodes=>nodes.map(n=>({text:n.innerText,rect:n.getBoundingClientRect().toJSON(),card:n.closest('.scout-card').getBoundingClientRect().toJSON(),view:n.closest('.view').getBoundingClientRect().toJSON()})));throw Error('10連 button clipped '+JSON.stringify({size,details}));}
  const colorCheck=await replay.locator('.draw-option[data-value$=":10"]').evaluateAll(nodes=>{
   const lum=color=>{const channels=color.match(/[\d.]+/g).slice(0,3).map(Number).map(v=>v/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);return .2126*channels[0]+.7152*channels[1]+.0722*channels[2]};
   return nodes.flatMap(n=>[...n.querySelectorAll('b,small')].map(c=>{const fg=getComputedStyle(c).color,bg=getComputedStyle(n).backgroundColor,ratio=(Math.max(lum(fg),lum(bg))+.05)/(Math.min(lum(fg),lum(bg))+.05);return {text:c.innerText,fg,bg,ratio};}));
  });
  if(colorCheck.length!==4||colorCheck.some(x=>x.ratio<4.5))throw Error('10連 text contrast '+JSON.stringify({size,colorCheck}));
 }
 await replay.setViewportSize({width:390,height:844});await replay.locator('[data-value="idol:10"]').click();await replay.locator('[data-act=draw-confirmed]').click();
 const drawn=await replay.locator('.draw-results').evaluate(n=>n.children.length);if(drawn!==10)throw Error('10連 results '+drawn);
 await replay.locator('[data-act=draw-again]').click();await replay.locator('[data-act=draw-confirmed]').click();await replay.waitForFunction(()=>JSON.parse(localStorage.getItem('idol-infinity-save-v1')).record.draws===20);if(await replay.locator('.draw-result').count()!==10)throw Error('Repeat 10-pull failed');
 await replay.locator('[data-act=close-modal]').click();await replay.locator('nav [data-value=shop]').click();const gear=replay.locator('.gear-scroll');
 const iconsVisible=()=>replay.locator('.facility-icon > span').evaluateAll(nodes=>nodes.length===4&&nodes.every(n=>{const r=n.getBoundingClientRect(),p=n.closest('.facility').getBoundingClientRect();return r.width>=24&&r.height>=24&&r.top>=p.top&&r.bottom<=p.bottom&&getComputedStyle(n).backgroundImage!=='none'}));
 if(!(await iconsVisible()))throw Error('First facility page icons missing');
 await replay.locator('[data-act=facility-page][data-value="1"]').click();
 if(!(await iconsVisible()))throw Error('Second facility page icons missing');
 await replay.locator('[data-act=facility][data-value=workshop]').click();
 await replay.waitForFunction(()=>JSON.parse(localStorage.getItem('idol-infinity-save-v1')).levels.workshop===2);
 await replay.screenshot({path:'ui-expanded-office.png'});
 await gear.evaluate(n=>n.scrollLeft=n.scrollWidth);
 const scrollBefore=await gear.evaluate(n=>n.scrollLeft);if(scrollBefore<20)throw Error('Gear scroll test invalid');
 const lastGear=replay.locator('[data-act=buy-gear]').last();const gearId=await lastGear.getAttribute('data-value');
 await lastGear.click();await replay.waitForFunction(id=>JSON.parse(localStorage.getItem('idol-infinity-save-v1')).accessories[id]===1,gearId);
 const scrollAfter=await gear.evaluate(n=>n.scrollLeft);if(Math.abs(scrollBefore-scrollAfter)>2)throw Error('Gear scroll reset '+scrollBefore+' -> '+scrollAfter);
 await replay.locator('nav [data-value=live]').click();await replay.locator('#repeat-stage').selectOption('rookie');await replay.locator('[data-act=repeat-start]').click();
 await replay.waitForSelector('.battle-layout');for(let i=0;i<3;i++)await replay.locator('[data-act=speed]').click();
 await replay.waitForSelector('.repeat-choice',{timeout:90000});
 const started=Date.now();await replay.waitForSelector('.repeat-choice',{state:'hidden',timeout:3000});
 if(Date.now()-started<1400)throw Error('Repeat confirmation vanished too early');
 await replay.waitForSelector('.repeat-choice',{timeout:90000});
 await replay.locator('[data-act=repeat-next]').click();
 await replay.waitForSelector('.repeat-choice',{state:'hidden'});
 await replay.waitForSelector('.repeat-choice',{timeout:90000});
 await replay.locator('.modal [data-act=repeat-stop]').click();
 await replay.waitForFunction(()=>!document.querySelector('[data-act=repeat-stop]'));await replay.screenshot({path:'ui-auto-repeat.png'});
 await replayCtx.close();
 // Separate manual-only tournament, including reload while a battle is in progress.
 const limitSeed=P.freshSave();P.startGame(limitSeed,cat,'jodol:kayo');limitSeed.idols[limitSeed.party[0]].xp=P.xpAt(80);
 const limitCtx=await browser.newContext({viewport:{width:390,height:844}});await limitCtx.route('https://ginghum.github.io/IDOL/**',route=>route.abort());
 await limitCtx.addInitScript(s=>{if(!localStorage.getItem('idol-infinity-save-v1'))localStorage.setItem('idol-infinity-save-v1',JSON.stringify(s))},limitSeed);
 const limitPage=await limitCtx.newPage();limitPage.on('pageerror',e=>errs.push(e.message));await limitPage.goto('http://127.0.0.1:8765/');await limitPage.waitForSelector('.app-shell');
 await limitPage.locator('nav [data-value=live]').click();await limitPage.locator('[data-act=stage-mode][data-value=capped]').click();await limitPage.screenshot({path:'ui-limit-cup.png'});await limitPage.locator('[data-act=run][data-value="capped:50"]').click();
 if(await limitPage.locator('[data-act=auto]').count())throw Error('Limit cup route exposes auto');
 await limitPage.locator('[data-act=node][data-value=live]').click();await limitPage.waitForFunction(()=>JSON.parse(localStorage.getItem('idol-infinity-save-v1')).battle?.teams[1].length===5);
 const lb=await limitPage.evaluate(()=>JSON.parse(localStorage.getItem('idol-infinity-save-v1')).battle);if(lb.teams[0][0].level!==50||lb.teams[1].some(x=>x.level!==50))throw Error('Limit cup levels');
 if(await limitPage.locator('[data-act=auto]').count())throw Error('Limit cup battle exposes auto');
 await limitPage.reload();await limitPage.waitForSelector('.battle-layout');if(await limitPage.locator('[data-act=auto]').count())throw Error('Limit cup auto after reload');await limitPage.screenshot({path:'ui-limit-battle.png'});await limitCtx.close();
 // Force a defeat in a cleared high-level stage, then check actual automatic re-entry.
 const lossSeed=P.freshSave();P.startGame(lossSeed,cat,'jodol:kayo');P.setParty(lossSeed,cat,[lossSeed.party[0]]);
 for(const st of P.stages.slice(0,-1))lossSeed.record.clears[st.id]=1;
 const hard='league-18';P.beginRun(lossSeed,cat,hard);P.selectNode(lossSeed,cat,'live');
 const first=lossSeed.battle;first.turn=0;first.teams[0][0].hp=1;
 for(const k of ['vocal','dance','charm'])first.teams[1][0].stats[k]=10000;
 const lossCtx=await browser.newContext({viewport:{width:390,height:844}});await lossCtx.route('https://ginghum.github.io/IDOL/**',route=>route.abort());
 await lossCtx.addInitScript(data=>{if(!localStorage.getItem('idol-infinity-save-v1'))localStorage.setItem('idol-infinity-save-v1',JSON.stringify(data))},lossSeed);
 const lossPage=await lossCtx.newPage();lossPage.on('pageerror',e=>errs.push(e.message));await lossPage.goto('http://127.0.0.1:8765/');await lossPage.waitForSelector('.battle-layout');
 await lossPage.locator('[data-act=auto]').click();
 await lossPage.waitForFunction(()=>{const s=JSON.parse(localStorage.getItem('idol-infinity-save-v1'));return s.record.losses>=1&&s.run?.stageId==='league-18'&&s.run.depth===0&&s.battle?.winner===null},{},{timeout:45000});
 await lossPage.waitForSelector('.battle-layout');await lossPage.locator('[data-act=repeat-stop]').click();await lossPage.waitForFunction(()=>!document.querySelector('[data-act=repeat-stop]'));
 await lossPage.screenshot({path:'ui-auto-retry-after-loss.png'});await lossCtx.close();

 console.log(JSON.stringify({errors:errs,metrics,saves:5,battleWins:snap.record.wins,battleLosses:snap.record.losses}));if(errs.length)throw Error(errs.join('\n'));
 await browser.close();
})().catch(e=>{console.error(e);process.exit(1)});

