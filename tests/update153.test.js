import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {catalogFrom} from '../src/catalog.js';
import * as P from '../src/progression.js';
const read=p=>JSON.parse(fs.readFileSync(new URL('../'+p,import.meta.url)));
const cat=catalogFrom(read('design/roster-jodol.json'),read('design/roster-dandol.json'),read('assets/faces.json'));
const fresh=()=>{const s=P.freshSave();P.startGame(s,cat,'jodol:kayo',()=>.2);return s};
const oldAt=l=>Math.round(1200000*((l-1)/99)**2.4);
const battle=(s,{auto=false,win=true,stage='rookie'}={})=>{
 P.beginRun(s,cat,stage);P.selectNode(s,cat,'live',()=>.2);s.battle.winner=win?0:1;
 return P.settleBattle(s,cat,Date.now(),auto,()=>.99);
};
test('live rewards grow only the current participating party, including the reserves in that party',()=>{
 const s=fresh(),id=cat.chars.find(c=>!s.idols[c.id]).id;P.addIdol(s,cat,id);
 const excluded=structuredClone(s.idols[id]),included=[...s.party];const result=battle(s);
 assert.ok(result.xp>0);for(const x of included){assert.equal(s.idols[x].xp,result.xp);assert.equal(s.idols[x].mastery,1);}
 assert.deepEqual(s.idols[id],excluded);
 // Repeated IDs and unknown IDs must never create extra rewards.
 const newcomer=s.idols[id];P.grantXp(s,[id,id,'missing'],100,false);assert.equal(newcomer.xp,100);assert.equal(newcomer.mastery,0);
});
test('cleared-stage EXP halves on manual and auto wins or losses, retaining office XP bonus, money and shards',()=>{
 for(const win of [true,false]){
  const first=fresh();const normal=battle(first,{win});
  assert.equal(normal.clearedReplay,false);
  const s=fresh();s.record.clears.rookie=1;const manual=battle(s,{win});
  assert.equal(manual.clearedReplay,true);assert.equal(manual.xp,Math.floor(normal.xp/2));assert.equal(manual.money,normal.money);assert.equal(s.idols[s.party[0]].xp,manual.xp);
  const a=fresh();a.record.clears.rookie=1;a.levels.office=6;const auto=battle(a,{auto:true,win});
  assert.equal(auto.xp,Math.floor(Math.round(392*.8*(win?1:.25)*1.2)/2));assert.equal(a.idols[a.party[0]].xp,auto.xp);assert.equal(auto.money,normal.money);
 }
 const s=fresh();s.record.cappedClears[P.CAPPED_STAGE.id]=1;assert.equal(battle(s,{stage:P.CAPPED_STAGE.id}).clearedReplay,true);
});
test('first complete route receives full EXP including its final; following route receives half',()=>{
 const s=fresh();for(const replay of [false,true]){
  P.beginRun(s,cat,'rookie');
  for(let i=0;i<3;i++){if(s.run.reward)P.selectRelic(s,s.run.reward[0]);P.selectNode(s,cat,'live',()=>.2);s.battle.winner=0;const r=P.settleBattle(s,cat,Date.now(),false,()=>.99);
   const normal=Math.round((392+i*30)*.8);
   assert.equal(r.xp,replay?Math.floor(normal/2):normal);assert.equal(r.clearedReplay,replay);}
 }
});
test('legacy offline XP is halved and applied to the saved roster, not other owned characters or changed party',()=>{
 const s=fresh();s.record.clears.rookie=1;const original=[...s.party],id=cat.chars.find(c=>!s.idols[c.id]).id;P.addIdol(s,cat,id);
 P.startOffline(s,'rookie',0);P.setParty(s,cat,[id]);const preview=P.offlinePreview(s,3600000);assert.equal(preview.xp,44);assert.equal(preview.money,123);
 const r=P.claimOffline(s,3600000);assert.deepEqual(r,preview);for(const x of original){assert.equal(s.idols[x].xp,44);assert.equal(s.idols[x].mastery,0);}assert.equal(s.idols[id].xp,0);
});
test('new curve keeps early thresholds, increases each later level gap and preserves legacy levels/progress on import',()=>{
 assert.equal(P.XP_CAP,3600000);assert.equal(P.xpAt(100),P.XP_CAP);
 for(let lv=1;lv<=10;lv++)assert.equal(P.xpAt(lv),oldAt(lv));
 let prev=0;for(let lv=1;lv<100;lv++){const gap=P.xpAt(lv+1)-P.xpAt(lv);assert.ok(gap>prev);prev=gap;assert.ok(gap>=oldAt(lv+1)-oldAt(lv));}
 const s=fresh();s.schemaVersion=12;s.catalogVersion='1.5';s.money=4567;s.jewels=1234;P.beginRun(s,cat,'rookie');P.selectNode(s,cat,'live',()=>.2);
 for(let lv=1;lv<100;lv++){
  for(const offset of [0,Math.floor((oldAt(lv+1)-oldAt(lv))/2),oldAt(lv+1)-oldAt(lv)-1]){
   const id='future:'+lv+':'+offset;s.idols[id]={xp:oldAt(lv)+offset,shards:8,talent:2};
  }
 }
 s.idols['max']={xp:oldAt(100),shards:3};const migrated=P.migrateSave(s);
 for(const [id,a] of Object.entries(s.idols)){
  if(id==='max'){assert.equal(migrated.idols[id].xp,P.XP_CAP);continue;}
  if(!id.startsWith('future:'))continue;
  const lv=Number(id.split(':')[1]),progress=(a.xp-oldAt(lv))/(oldAt(lv+1)-oldAt(lv));
  const actual=migrated.idols[id].xp;
  assert.equal(P.levelAt(actual),lv);assert.ok(Math.abs(actual-(P.xpAt(lv)+progress*(P.xpAt(lv+1)-P.xpAt(lv))))<1.000001);assert.equal(migrated.idols[id].shards,8);
 }
 for(const k of ['money','jewels','record','run','battle','party','songs','levels'])assert.deepEqual(migrated[k],s[k]);
 assert.deepEqual(P.migrateSave(migrated),migrated);assert.equal(s.schemaVersion,12);
});
