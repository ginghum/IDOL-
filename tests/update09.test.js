import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {catalogFrom} from '../src/catalog.js';
import * as P from '../src/progression.js';
import * as D from '../src/development.js';
import {TOURS,tourTeams,tourReward} from '../src/tour.js';
const read=p=>JSON.parse(fs.readFileSync(new URL('../'+p,import.meta.url)));
const cat=catalogFrom(read('design/roster-jodol.json'),read('design/roster-dandol.json'));
const fresh=()=>{const s=P.freshSave();P.startGame(s,cat,'jodol:kayo',()=>.3);return s;};
test('v7 migration keeps prior progress and starts history empty',()=>{
 const s=fresh();s.schemaVersion=7;delete s.scoutHistory;delete s.record.tourClears;s.activity.fans[s.party[0]]=123;s.styleTickets=2;P.beginRun(s,cat,'rookie');P.selectNode(s,cat,'live');
 const m=P.migrateSave(s);assert.equal(m.schemaVersion,13);assert.deepEqual(m.battle,s.battle);assert.deepEqual(m.fanclub,s.fanclub);assert.deepEqual(m.activity,s.activity);assert.deepEqual(m.scoutHistory,[]);assert.deepEqual(m.record.tourClears,{});
});
test('scout history is capped at 30, immutable snapshots, no charge when insufficient',()=>{
 const s=fresh();s.jewels=50000;const before=s.jewels;const r=P.draw(s,cat,{series:'jodol',type:'idol',n:10},()=>.5);assert.equal(s.jewels,before-1500);assert.deepEqual(s.scoutHistory[0].results,r);assert.equal(s.scoutHistory[0].price,1500);r[0].id='fake';assert.notEqual(s.scoutHistory[0].results[0].id,'fake');
 for(let i=0;i<35;i++)P.draw(s,cat,{series:'dandol',type:'song'},()=>.5);assert.equal(s.scoutHistory.length,30);s.jewels=0;assert.throws(()=>P.draw(s,cat,{series:'jodol',type:'idol'}));assert.equal(s.scoutHistory.length,30);
});
test('bulk training previews costs and never charges beyond XP cap',()=>{
 const s=fresh(),id=s.party[0];s.money=100000;s.levels.studio=3;const q=P.trainQuote(s,id,100);assert.equal(q.count,100);assert.equal(q.cost,45000);const r=P.train(s,id,100);assert.deepEqual(r,q);assert.equal(s.idols[id].xp,q.xp);assert.equal(s.money,55000);
 s.idols[id].xp=P.XP_CAP-5;const cap=P.trainQuote(s,id,100);assert.equal(cap.count,1);assert.equal(cap.xp,5);P.train(s,id,100);assert.equal(s.idols[id].xp,P.XP_CAP);assert.equal(s.money,54550);assert.throws(()=>P.train(s,id,'max'));
 const b=s.party[1];s.money=1000;const m=P.trainQuote(s,b,'max');assert.equal(m.count,2);P.train(s,b,'max');assert.equal(s.money,100);
});
test('tour validates distinct presets and snapshots teams; relay, lesson exclusion, win rewards',()=>{
 const s=fresh();for(const x of P.stages.filter(x=>!x.endless))s.record.clears[x.id]=1;
 const ids=cat.chars.slice(0,20).map(c=>c.id);for(const id of ids)if(!s.idols[id])P.addIdol(s,cat,id);
 for(let i=1;i<=4;i++)s.presets[i]=ids.slice((i-1)*5,i*5);
 const original=[...s.party];assert.throws(()=>P.beginTour(s,cat,TOURS[1].id,[1,2,3]));assert.throws(()=>P.beginTour(s,cat,TOURS[0].id,[1,1]));s.presets[5]=[...s.presets[1]];assert.throws(()=>tourTeams(s,cat,TOURS[0],[1,5]));
 for(const st of TOURS){
  const slots=Array.from({length:st.nodes},(_,i)=>i+1);P.beginTour(s,cat,st.id,slots);const copy=structuredClone(s.run.tourTeams);assert.ok(!D.lessonEligible(s,copy[1][0],P.levelAt));assert.deepEqual(P.optionsFor(s.run).map(x=>x[0]),['live']);
  let res;for(let i=0;i<st.nodes;i++){if(s.run.reward?.length)P.selectRelic(s,s.run.reward[0]);assert.deepEqual(s.run.party,copy[i]);P.selectNode(s,cat,'live');assert.deepEqual(s.battle.teams[0].map(p=>p.id),copy[i]);s.battle.winner=0;res=P.settleBattle(s,cat);}
  assert.equal(s.run,null);assert.equal(s.record.tourClears[st.id],1);assert.deepEqual(res.tourBonus,tourReward(st));assert.deepEqual(s.party,original);
 }
 assert.equal(s.styleTickets,4);assert.equal(s.record.peak,0);
 P.beginTour(s,cat,TOURS[0].id,[1,2]);for(let i=0;i<2;i++){if(s.run.reward?.length)P.selectRelic(s,s.run.reward[0]);P.selectNode(s,cat,'live');s.battle.winner=0;const r=P.settleBattle(s,cat);assert.equal(r.tourBonus,null);}assert.equal(s.record.tourClears[TOURS[0].id],2);assert.equal(s.styleTickets,4);
});

test('half-price normal idol and song draws for both series and both pull counts',()=>{
 assert.equal(P.SCOUT_PRICE,150);assert.equal(P.SONG_PRICE,90);
 for(const series of ['jodol','dandol'])for(const [type,price] of [['idol',150],['song',90]])for(const n of [1,10]){
  const s=fresh();s.jewels=price*n-1;const before=structuredClone(s);
  assert.throws(()=>P.draw(s,cat,{series,type,n},()=>.5),/ジュエル不足/);assert.deepEqual(s,before);
  s.jewels=price*n;const r=P.draw(s,cat,{series,type,n},()=>.5);
  assert.equal(r.length,n);assert.equal(s.jewels,0);assert.equal(s.scoutHistory[0].price,price*n);
  s.jewels=price*n;P.draw(s,cat,{series,type,n},()=>.5);assert.equal(s.jewels,0);assert.equal(s.scoutHistory[0].price,price*n);
 }
});
