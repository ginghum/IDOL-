// Cache only this project's own resources; never clear save storage.
const PREFIX='idol-infinity-app-',CACHE=PREFIX+'1.5.5',ART='idol-infinity-art-v1';
const CORE=['./','./index.html','./style.css','./manifest.webmanifest','./src/app.js','./src/portraits.js','./src/battle-layout.js','./src/catalog.js','./src/battle.js','./src/awakening.js','./src/progression.js','./src/facilities.js','./src/save.js','./src/debug.js','./src/activity.js','./src/practice.js','./src/endgame.js','./src/festivals.js','./src/fanclub.js','./src/tour.js','./src/guide.js','./assets/icon.svg','./src/development.js','./src/costumes.js','./design/costumes.json','./design/roster-jodol.json','./design/roster-dandol.json','./assets/faces.json','./assets/nav.webp','./assets/atrium.webp','./assets/stage.webp','./assets/limit-stage.webp','./assets/facilities.webp','./assets/elite-accessories.webp','./assets/city.webp','./assets/gacha.webp','./assets/audience.webp','./assets/status-icons.webp','./assets/training-icons.webp','./assets/reveal-effects.webp',...['jodol','dandol'].flatMap(x=>Array.from({length:6},(_,i)=>'./assets/'+x+'-faces-'+(i+1)+'.webp'))];
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(CORE.map(p=>new Request(p,{cache:'reload'}))))));
// No skipWaiting: running battles finish under their existing code version.
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(x=>x.startsWith(PREFIX)&&x!==CACHE).map(x=>caches.delete(x))))));
self.addEventListener('fetch',e=>{
 const u=new URL(e.request.url);
 if(e.request.method!=='GET')return;
 // User-owned source portraits and song illustrations: cache on first successful use only.
 if(u.origin==='https://ginghum.github.io'&&u.pathname.startsWith('/IDOL/assets/art/')&&e.request.destination==='image'){
  e.respondWith((async()=>{const c=await caches.open(ART);const hit=await c.match(e.request);if(hit&&(e.request.mode!=='cors'||hit.type!=='opaque'))return hit;const response=await fetch(e.request);if(response.ok||response.type==='opaque'){try{await c.put(e.request,response.clone());const keys=await c.keys();if(keys.length>240)await c.delete(keys[0]);}catch{}}return response})());return;
 }
 if(u.origin!==self.location.origin||!u.href.startsWith(self.registration.scope))return;
 e.respondWith((async()=>{const c=await caches.open(CACHE);if(e.request.mode==='navigate')return (await c.match('./index.html'))||fetch(e.request);const hit=await c.match(e.request);return hit||fetch(e.request);})());
});

