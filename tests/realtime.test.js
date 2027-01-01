import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {catalogFrom} from '../src/catalog.js';
import {LIVE_PROFILES,liveProfile} from '../src/live-profiles.js';
import {createRealtimeBattle,createBattle,advanceRealtime,tickRealtime,step,chooseCPU} from '../src/battle.js';
import * as P from '../src/progression.js';
const read=p=>JSON.parse(fs.readFileSync(new URL('../'+p,import.meta.url)));
const cat=catalogFrom(read('design/roster-jodol.json'),read('design/roster-dandol.json'),read('assets/faces.json'));
const teams=(a='jodol:hikari',d='dandol:kayo')=>[[{id:a,level:30}],[{id:d,level:30}]];
const finish=(b,n=60)=>{while(b.winner===null&&b.field.tick<60*900)advanceRealtime(b,cat,n);assert.ok([-1,0,1].includes(b.winner));return b};
test('108 profiles, five behavior styles, contact and limited range exceptions',()=>{
 assert.equal(Object.keys(LIVE_PROFILES).length,108);for(const c of cat.chars)assert.ok(LIVE_PROFILES[c.id],c.id);
 assert.equal(new Set(Object.values(LIVE_PROFILES).map(x=>x.style)).size,5);assert.ok(Object.values(LIVE_PROFILES).filter(x=>x.range).length>0);
});
test('independent fixed-time simulation, no distance-independent normal damage',()=>{
 const b=createRealtimeBattle(cat,teams(),123),initial=structuredClone(b.field.units);
 advanceRealtime(b,cat,10);assert.notDeepEqual(b.field.units,initial);assert.equal(b.totalActions,0);
 while(b.totalActions===0)tickRealtime(b,cat);assert.ok(b.field.effects.every(x=>x.kind!=='contact'||Math.hypot(x.tx-x.x,x.ty-x.y)<=36.1));
 assert.ok(b.teams.flat().every(x=>x.hp>=0&&x.hp<=x.maxHp));
});
test('ranged exceptions can hit before contact, normal contact fighters cannot',()=>{
 const b=createRealtimeBattle(cat,teams('jodol:shiro','dandol:kayo'),111);
 Object.assign(b.field.units[0],{x:350,y:400,cd:0});Object.assign(b.field.units[1],{x:435,y:400,cd:0});
 tickRealtime(b,cat);assert.equal(b.totalActions,1);assert.equal(b.field.effects[0].kind,'beam');assert.equal(b.field.effects[0].side,0);
});
test('both ready actions execute on the same tick, double KO draws fairly',()=>{
 const b=createRealtimeBattle(cat,teams(),101);
 for(let s=0;s<2;s++){b.teams[s][0].hp=1;b.teams[s][0].gauge=0;Object.assign(b.field.units[s],{x:382+s*35,y:400,cd:0,guardCd:99});}
 tickRealtime(b,cat);assert.equal(b.totalActions,2);assert.equal(b.winner,-1);
});
test('all songs run in new engine; different batching speeds and restored snapshots are deterministic',()=>{
 for(const [i,song] of cat.songs.entries()){
  const b=createRealtimeBattle(cat,[[{id:cat.chars[(i+13)%108].id,song:song.id}],[{id:cat.chars[(i+30)%108].id}]],i);
  b.teams[0][0].gauge=100;Object.assign(b.field.units[0],{x:370,y:400,cd:0});Object.assign(b.field.units[1],{x:430,y:400,cd:100});
  tickRealtime(b,cat);assert.equal(b.teams[0][0].songsUsed,1,song.id);assert.ok(Number.isFinite(b.teams[1][0].hp));
 }
 const seed=892,a=createRealtimeBattle(cat,teams('jodol:ageha','dandol:machi'),seed),b=structuredClone(a);
 advanceRealtime(a,cat,123);const restored=JSON.parse(JSON.stringify(a));
 const expected=finish(a,1);assert.deepEqual(finish(b,8),expected);assert.deepEqual(finish(restored,17),expected);
});
test('legacy matches survive, new careers strictly use physical live state and checkpoint migration',()=>{
 const old=createBattle(cat,teams(),12);assert.equal(old.version,2);const legacy=P.freshSave();P.startGame(legacy,cat,'jodol:kayo',()=>.2);P.beginRun(legacy,cat,'rookie');legacy.schemaVersion=9;legacy.catalogVersion='1.0';legacy.battle=structuredClone(old);legacy.run.pending=true;const migrated=P.migrateSave(legacy);assert.equal(migrated.schemaVersion,10);assert.deepEqual(migrated.battle,old);while(old.winner===null)step(old,cat,chooseCPU(old,cat));assert.ok([0,1].includes(old.winner));
 const s=P.freshSave();P.startGame(s,cat,'jodol:kayo',()=>.2);P.beginRun(s,cat,'rookie');P.selectNode(s,cat,'live',()=>.2);
 assert.equal(s.battle.version,3);assert.equal(s.battle.teams[1].length,5);advanceRealtime(s.battle,cat,100);
 const loaded=P.migrateSave(JSON.parse(JSON.stringify(s)));assert.deepEqual(loaded.battle,s.battle);finish(loaded.battle);P.settleBattle(loaded,cat);assert.throws(()=>P.settleBattle(loaded,cat));assert.equal(loaded.record.wins+loaded.record.losses,1);
});
