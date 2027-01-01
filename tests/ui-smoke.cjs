const {chromium}=require('playwright');const fs=require('fs');const path=require('path');
(async()=>{
 const browser=await chromium.launch({headless:true,args:['--no-sandbox'],...(process.env.CHROMIUM_EXECUTABLE?{executablePath:process.env.CHROMIUM_EXECUTABLE}:{})});
 const context=await browser.newContext({viewport:{width:1280,height:720}});
 await context.route('https://ginghum.github.io/IDOL/**',route=>route.abort());
 const page=await context.newPage();let errs=[];page.on('pageerror',e=>errs.push(e.message));
 await page.goto('http://127.0.0.1:8765/');await page.waitForSelector('.starter-grid');
 await page.screenshot({path:'ui-starter.png'});
 await page.locator('[data-act=begin]').click();await page.locator('[data-act=close-modal]').click();await page.waitForSelector('.home-layout');
 await page.screenshot({path:'ui-home.png'});
 await page.locator('nav [data-value=live]').click();await page.locator('[data-act=run][data-value=rookie]').click();await page.locator('[data-act=node][data-value=live]').click();
 await page.waitForSelector('.rt-arena');if(await page.locator('[data-act=action]').count())throw Error('Legacy command buttons on realtime live');
 const initial=await page.locator('[data-rt-unit="0"]').getAttribute('style');await page.waitForFunction(x=>document.querySelector('[data-rt-unit="0"]').getAttribute('style')!==x,initial);
 await page.locator('[data-act=auto]').click();const frozen=await page.locator('[data-rt-unit="0"]').getAttribute('style');await page.waitForTimeout(300);if(await page.locator('[data-rt-unit="0"]').getAttribute('style')!==frozen)throw Error('Pause failed');await page.screenshot({path:'ui-battle.png'});
 await page.locator('[data-act=speed]').click();await page.locator('[data-act=speed]').click();await page.locator('[data-act=speed]').click();await page.locator('[data-act=auto]').click();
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
 await page.locator('nav [data-value=settings]').click();const download=page.waitForEvent('download');await page.locator('[data-act=export-previous]').click();const file=await download;const backup=JSON.parse(fs.readFileSync(await file.path(),'utf8'));if(backup.schemaVersion!==10||!backup.idols)throw Error('Previous save export invalid');
 // Precached application and save must open with the network off.
 await page.evaluate(()=>navigator.serviceWorker.ready);await page.reload();await page.waitForSelector('.app-shell');await page.waitForFunction(()=>!!navigator.serviceWorker.controller);await context.setOffline(true);await page.reload();await page.waitForSelector('.app-shell');await context.setOffline(false);
 // Free live is isolated from career data; both teams are automatically controlled.
 await page.locator('nav [data-value=live]').click();await page.locator('[data-value=practice]').click();
 await page.locator('[data-act=practice-mode][data-value=local]').click();await page.locator('[data-act=practice-size][data-value="1"]').click();
 const careerBefore=await page.evaluate(()=>localStorage.getItem('idol-infinity-save-v1'));
 await page.locator('[data-act=practice-start]').click();await page.waitForSelector('.battle-layout');
 await page.waitForSelector('.rt-arena');await page.locator('[data-act=auto]').click();if(await page.locator('[data-act=action]').count())throw Error('Free battle has manual controls');const arena=await page.locator('.rt-arena').boundingBox();if(!arena||arena.width<120||Math.abs(arena.width-arena.height)>3)throw Error('Mobile arena is not square');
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

 console.log(JSON.stringify({errors:errs,metrics,saves:5,battleWins:snap.record.wins,battleLosses:snap.record.losses}));if(errs.length)throw Error(errs.join('\n'));
 await browser.close();
})().catch(e=>{console.error(e);process.exit(1)});
