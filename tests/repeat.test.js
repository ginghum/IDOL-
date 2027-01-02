import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {catalogFrom} from '../src/catalog.js';
import * as P from '../src/progression.js';
import {step,chooseCPU} from '../src/battle.js';
import {guideSteps} from '../src/guide.js';
const read=p=>JSON.parse(fs.readFileSync(new URL('../'+p,import.meta.url)));
const cat=catalogFrom(read('design/roster-jodol.json'),read('design/roster-dandol.json'),read('assets/faces.json'));
const gen=seed=>()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2**32);
function setup(){const s=P.freshSave();P.startGame(s,cat,'jodol:kayo',gen(6));for(const a of Object.values(s.idols))a.xp=P.XP_CAP;return s;}
test('auto repeat only starts already cleared eligible finite stages',()=>{
 const s=setup();assert.throws(()=>P.beginAutoRepeat(s,cat,'rookie'));s.record.clears.rookie=1;s.record.clears.infinity=1;
 assert.deepEqual(P.repeatableStages(s,cat).map(x=>x.id),['rookie']);assert.throws(()=>P.beginAutoRepeat(s,cat,'infinity'));P.beginAutoRepeat(s,cat,'rookie');assert.throws(()=>P.beginAutoRepeat(s,cat,'rookie'));assert.equal(s.run.depth,0);
});
test('two complete replay routes automatically choose bonuses, fight, grant rewards once and reset route bonuses',()=>{
 const s=setup();s.record.clears.rookie=1;s.levels.office=3;
 const money=s.money,jewels=s.jewels,now=Date.now(),rng=gen(71);
 let count=0,relics=0;
 for(let loop=0;loop<2;loop++){
  P.beginAutoRepeat(s,cat,'rookie');assert.deepEqual(s.run.relics,{});
  while(s.run){
   const r=P.autoRouteStep(s,cat,'rookie',rng);
   if(r.type==='relic'){relics++;assert.equal(s.run.reward,null);continue;}
   assert.equal(r.type,'battle');
   let actions=0;while(s.battle.winner===null&&actions++<900)step(s.battle,cat,chooseCPU(s.battle,cat));
   const result=P.settleBattle(s,cat,now,true);assert.equal(result.win,true);count++;assert.throws(()=>P.settleBattle(s,cat,now,true));
  }
 }
 assert.equal(count,6);assert.equal(relics,4);assert.equal(s.record.clears.rookie,3);assert.equal(s.record.wins,6);
 assert.equal(s.money,money+6*258);assert.equal(s.jewels,jewels+120+2*P.FINAL_CLEAR_JEWELS);assert.ok(guideSteps(s).find(x=>x.id==='idle').done);
 assert.equal(P.migrateSave(s).record.clears.rookie,3);
});
test('loss ends a replay without giving clear progress; first clear does not count as repeat',()=>{
 const s=setup();P.beginRun(s,cat,'rookie');for(let i=0;i<3;i++){if(s.run.reward)P.selectRelic(s,s.run.reward[0]);P.selectNode(s,cat,'live',gen(i));s.battle.winner=0;P.settleBattle(s,cat,Date.now(),true);}
 assert.equal(s.record.clears.rookie,1);assert.equal(guideSteps(s).find(x=>x.id==='idle').done,false);
 P.beginAutoRepeat(s,cat,'rookie');P.autoRouteStep(s,cat,'rookie');s.battle.winner=1;const result=P.settleBattle(s,cat,Date.now(),true);assert.equal(result.ended,true);assert.equal(result.win,false);assert.equal(s.run,null);assert.equal(s.record.clears.rookie,1);
});

test('a defeated round can restart the same cleared stage with fresh relics and no duplicate payout',()=>{
 const s=setup();s.record.clears.rookie=1;const money=s.money;
 P.beginAutoRepeat(s,cat,'rookie');P.autoRouteStep(s,cat,'rookie');s.battle.winner=0;P.settleBattle(s,cat,Date.now(),true);
 P.autoRouteStep(s,cat,'rookie');assert.ok(Object.keys(s.run.relics).length);P.autoRouteStep(s,cat,'rookie');s.battle.winner=1;
 const loss=P.settleBattle(s,cat,Date.now(),true);assert.equal(loss.win,false);assert.equal(loss.ended,true);assert.equal(s.run,null);assert.equal(s.record.losses,1);assert.equal(s.record.clears.rookie,1);assert.equal(s.money,money+258+52);assert.throws(()=>P.settleBattle(s,cat));
 P.beginAutoRepeat(s,cat,'rookie');assert.equal(s.run.depth,0);assert.deepEqual(s.run.relics,{});assert.deepEqual(s.run.condition,{});assert.equal(s.money,money+258+52);
 P.autoRouteStep(s,cat,'rookie');assert.equal(s.battle.winner,null);
});
