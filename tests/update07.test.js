import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {catalogFrom} from '../src/catalog.js';
import * as P from '../src/progression.js';
import {FESTIVALS,festivalRivals,festivalReason,festivalReward} from '../src/festivals.js';
import {createBattle,step,chooseCPU} from '../src/battle.js';
const read=p=>JSON.parse(fs.readFileSync(new URL('../'+p,import.meta.url)));
const cat=catalogFrom(read('design/roster-jodol.json'),read('design/roster-dandol.json'));
const fresh=()=>{const s=P.freshSave();P.startGame(s,cat,'jodol:kayo',()=>.3);return s;};
test('v5 save migration retains the active run, styles, lessons and all records',()=>{
 const s=fresh();P.beginRun(s,cat,'rookie');P.selectNode(s,cat,'live');s.schemaVersion=5;delete s.record.festivalClears;s.styleTickets=9;s.record.endlessBest.infinity=18;
 const next=P.migrateSave(s);assert.equal(next.schemaVersion,14);assert.equal(next.styleTickets,9);assert.deepEqual(next.idols,s.idols);assert.deepEqual(next.run,s.run);assert.deepEqual(next.battle,s.battle);assert.deepEqual(next.record.endlessBest,s.record.endlessBest);assert.deepEqual(next.record.festivalClears,{});
});
test('twelve fixed festivals, legal entry and rival roster, tier and first reward checks',()=>{
 assert.equal(FESTIVALS.length,12);const s=fresh();P.stages.filter(x=>!x.endless).forEach(x=>s.record.clears[x.id]=1);
 for(const st of FESTIVALS){
  const rival=festivalRivals(st,cat);assert.deepEqual(rival,festivalRivals(st,cat));assert.equal(rival.length,st.size);assert.equal(new Set(rival.map(x=>x.id)).size,st.size);
  for(const x of rival)if(!s.idols[x.id])P.addIdol(s,cat,x.id);
  P.setParty(s,cat,rival.map(x=>x.id));if(st.tier>1){assert.ok(P.stageUnlocked(s,st,cat));}
  assert.equal(festivalReason(s,st,cat),null);
  P.beginRun(s,cat,st.id);let res;
  for(let i=0;i<st.nodes;i++){assert.equal(P.optionsFor(s.run).length,1);assert.equal(P.optionsFor(s.run)[0][0],'live');P.selectNode(s,cat,'live');assert.equal(s.battle.teams[1].length,st.size);
   if(st.boost==='gauge')assert.ok(s.battle.teams.flat().every(x=>x.gauge>=25));s.battle.winner=0;res=P.settleBattle(s,cat);if(s.run?.reward?.length)P.selectRelic(s,s.run.reward[0]);}
  assert.equal(s.run,null);assert.deepEqual(res.festivalBonus,festivalReward(st));assert.equal(s.record.festivalClears[st.id],1);
  P.beginRun(s,cat,st.id);for(let i=0;i<st.nodes;i++){P.selectNode(s,cat,'live');s.battle.winner=0;res=P.settleBattle(s,cat);if(s.run?.reward?.length)P.selectRelic(s,s.run.reward[0]);}
  assert.equal(res.festivalBonus,null);assert.equal(s.record.festivalClears[st.id],2);
 }
 assert.equal(s.styleTickets,4);assert.equal(P.rank(s),21);
});
test('illegal mixed and solo entries denied without mutating a run',()=>{
 const s=fresh();for(const st of P.stages.slice(0,2))s.record.clears[st.id]=1;
 const solo=FESTIVALS.find(x=>x.key==='solo');const cross=FESTIVALS.find(x=>x.key==='cross');assert.throws(()=>P.beginRun(s,cat,solo.id));assert.throws(()=>P.beginRun(s,cat,cross.id));assert.equal(s.run,null);
 const silver=FESTIVALS.find(x=>x.key==='solo'&&x.tier===2);s.record.clears=Object.fromEntries(P.stages.filter(x=>!x.endless).map(x=>[x.id,1]));P.setParty(s,cat,[s.party[0]]);assert.throws(()=>P.beginRun(s,cat,silver.id));
});
test('battle effect result reflects damage, critical flag, id and guard recovery',()=>{
 const ids=cat.chars.slice(0,2).map(x=>({id:x.id,level:20})),b=createBattle(cat,[[ids[0]],[ids[1]]],4);
 const actor=b.teams[b.turn][0],target=b.teams[1-b.turn][0];step(b,cat,'vocal');assert.equal(b.actionResult.actorId,actor.id);assert.equal(b.actionResult.targetId,target.id);assert.ok(b.actionResult.damage>0);assert.equal(typeof b.actionResult.critical,'boolean');
 const guard=b.teams[b.turn][0];guard.hp=Math.floor(guard.maxHp*.7);step(b,cat,'guard');assert.equal(b.actionResult.damage,0);assert.ok(b.actionResult.healing>0);assert.equal(b.actionResult.actorId,guard.id);
 while(b.winner===null)step(b,cat,chooseCPU(b,cat));assert.ok(b.actionResult.eliminated);
});
