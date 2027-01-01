// Cache only this project's own resources; never clear save storage.
const PREFIX='idol-infinity-app-',CACHE=PREFIX+'0.9.0';
const CORE=['./','./index.html','./style.css','./manifest.webmanifest','./src/app.js','./src/catalog.js','./src/battle.js','./src/progression.js','./src/save.js','./src/activity.js','./src/practice.js','./src/endgame.js','./src/festivals.js','./src/fanclub.js','./src/tour.js','./src/development.js','./src/costumes.js','./design/costumes.json','./design/roster-jodol.json','./design/roster-dandol.json','./assets/faces.json','./assets/nav.webp','./assets/atrium.webp','./assets/stage.webp','./assets/city.webp','./assets/gacha.webp','./assets/audience.webp','./assets/status-icons.webp','./assets/training-icons.webp','./assets/reveal-effects.webp',...['jodol','dandol'].flatMap(x=>Array.from({length:6},(_,i)=>'./assets/'+x+'-faces-'+(i+1)+'.webp'))];
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(CORE.map(p=>new Request(p,{cache:'reload'}))))));
// No skipWaiting: running battles finish under their existing code version.
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(x=>x.startsWith(PREFIX)&&x!==CACHE).map(x=>caches.delete(x))))));
self.addEventListener('fetch',e=>{
 const u=new URL(e.request.url);
 if(e.request.method!=='GET'||u.origin!==self.location.origin||!u.href.startsWith(self.registration.scope))return;
 e.respondWith((async()=>{const c=await caches.open(CACHE);if(e.request.mode==='navigate')return (await c.match('./index.html'))||fetch(e.request);const hit=await c.match(e.request);return hit||fetch(e.request);})());
});
