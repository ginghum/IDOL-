import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {catalogFrom} from '../src/catalog.js';
import * as P from '../src/progression.js';
import * as E from '../src/endgame.js';
import * as D from '../src/development.js';
import * as C from '../src/costumes.js';
const read=p=>JSON.parse(fs.readFileSync(new URL('../'+p,import.meta.url)));
const j=read('design/roster-jodol.json'),d=read('design/roster-dandol.json'),faces=read('assets/faces.json');
const cat=catalogFrom(j,d,faces,read('design/costumes.json'));
const seeded=seed=>()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2**32);
const fresh=()=>{const s=P.freshSave();P.startGame(s,cat,'jodol:kayo',seeded(10));return s};
test('v4 migration retains the original collection and legacy peak',()=>{
 const s=fresh();s.schemaVersion=4;s.record.peak=27;delete s.styleTickets;delete s.costumes;delete s.development;delete s.record.endlessBest;delete s.record.endlessRewards;delete s.record.endlessMonthly;
 const m=P.migrateSave(s);assert.equal(m.schemaVersion,14);assert.deepEqual(m.idols,s.idols);assert.deepEqual(m.songs,s.songs);assert.equal(m.record.peak,27);assert.equal(m.styleTickets,0);assert.deepEqual(m.costumes,C.emptyCostumes());
});
test('endless requires five, support cannot inflate wins, fifth is boss and rewards once',()=>{
 const s=fresh();for(const st of P.stages.slice(0,4))s.record.clears[st.id]=1;
 const st=E.ENDLESS[0];assert.ok(P.stageUnlocked(s,st));P.setParty(s,cat,s.party.slice(0,4));assert.ok(!P.stageUnlocked(s,st));
 const extra=Object.keys(s.idols).find(id=>!s.party.includes(id));P.setParty(s,cat,[...s.party,extra]);P.beginRun(s,cat,st.id);
 P.selectNode(s,cat,'training');assert.deepEqual(P.optionsFor(s.run),[['live','ライブ']]);assert.throws(()=>P.selectNode(s,cat,'training'));
 const now=Date.UTC(2027,0,1);
 for(let i=0;i<10;i++){const boss=i%5===4;assert.equal(P.optionsFor(s.run)[0][0],boss?'boss':'live');P.selectNode(s,cat,boss?'boss':'live',seeded(i+1));assert.equal(s.battle.teams[1].length,5);s.battle.winner=0;const r=P.settleBattle(s,cat,now);assert.equal(r.endlessWins,i+1);if(s.run.reward?.length)P.selectRelic(s,s.run.reward[0]);}
 assert.equal(E.endlessRecord(s,st.id),10);assert.equal(E.endlessMonthly(s,st.id,now),10);assert.equal(s.styleTickets,1);assert.equal(s.record.peak,0);assert.equal(s.run.depth,11);
 const before=s.medals;assert.deepEqual(E.recordEndless(s,st,10,now),[]);assert.equal(s.medals,before);assert.equal(E.endlessMonthly(s,st.id,Date.UTC(2027,1,1)),0);
 const g=E.enemyGrowth(E.ENDLESS[2],500,true);assert.equal(g.level,100);assert.equal(g.songLv,20);assert.equal(g.pressure,80);
});
test('goals and lessons reward once, block assignment while active',()=>{
 const s=fresh(),id=s.party[0];s.idols[id].xp=P.XP_CAP;s.idols[id].mastery=200;s.activity.fans[id]=10000;
 assert.ok(D.idolGoals(s,id,P.levelAt).every(x=>x.ready));D.claimIdolGoal(s,id,'complete',P.levelAt);assert.equal(s.styleTickets,1);assert.throws(()=>D.claimIdolGoal(s,id,'complete',P.levelAt));
 const newId=cat.chars.find(c=>!s.idols[c.id]).id;P.addIdol(s,cat,newId);s.money=5000;assert.throws(()=>D.startLesson(s,newId,1,P.levelAt,0));s.levels.office=3;D.startLesson(s,newId,1,P.levelAt,0);assert.throws(()=>P.setParty(s,cat,[newId]));assert.throws(()=>D.claimLesson(s,1,P.XP_CAP,1));const r=D.claimLesson(s,1,P.XP_CAP,D.LESSON_DURATION);assert.equal(r.xp,720);assert.equal(s.idols[newId].xp,720);assert.throws(()=>D.claimLesson(s,1,P.XP_CAP,D.LESSON_DURATION));
});
test('costume pool is separate, inactive banner cannot spend, guaranteed draw and duplicate work',()=>{
 const s=fresh();s.styleTickets=22;assert.throws(()=>C.drawCostume(s,cat,'special-costume-01'));assert.equal(s.styleTickets,22);
 const id=s.party[0],fixture=catalogFrom(j,d,faces,{outfits:[{id:'test',baseId:id,name:'测试',portrait:'assets/test.webp'}],banners:[{id:'sample',name:'Test',outfitIds:['test']}]});
 const orig=structuredClone(s.idols);for(let i=0;i<19;i++)assert.equal(C.drawCostume(s,fixture,'sample',()=>.99).rare,false);
 assert.equal(C.drawCostume(s,fixture,'sample',()=>.99).id,'test');C.equipCostume(s,fixture,id,'test');assert.equal(C.equippedCostume(s,fixture,id).id,'test');assert.equal(C.drawCostume(s,fixture,'sample',()=>0).duplicate,true);assert.equal(s.universal,5);assert.deepEqual(s.idols,orig);assert.equal(cat.chars.length,108);
});
test('song training cap and offline claims cannot farm participation',()=>{
 const s=fresh(),id=s.party[0],song=s.idols[id].song;s.money=20000;const initial=s.songs[song].xp;P.trainSong(s,song,10);assert.equal(s.songs[song].xp,initial+1000);s.songs[song].xp=50*19**2-1;P.trainSong(s,song);assert.equal(P.songLevel(s.songs[song].xp),20);assert.throws(()=>P.trainSong(s,song));
 const mastery=s.idols[id].mastery;s.record.clears.rookie=1;P.startOffline(s,'rookie',0);P.claimOffline(s,0);assert.equal(s.idols[id].mastery,mastery);P.startOffline(s,'rookie',0);P.claimOffline(s,24*3600000);assert.equal(s.idols[id].mastery,mastery);assert.ok(s.idols[id].xp>0);
});
