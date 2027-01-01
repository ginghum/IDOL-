import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {catalogFrom,TYPES,songDescription} from '../src/catalog.js';
import {simulate,createBattle,step,legalActions,chooseCPU} from '../src/battle.js';
import * as P from '../src/progression.js';
const read=p=>JSON.parse(fs.readFileSync(new URL('../'+p,import.meta.url)));
const cat=catalogFrom(read('design/roster-jodol.json'),read('design/roster-dandol.json'),read('assets/faces.json'));
const gen=seed=>()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2**32);
test('108 unique characters and 108 fully configured songs; all 24 units, balanced base budgets and sprites',()=>{
 assert.equal(cat.chars.length,108);assert.equal(cat.songs.length,108);assert.equal(new Set(cat.chars.map(c=>c.unitId)).size,24);
 for(const c of cat.chars){assert.equal(Object.values(c.stats).reduce((a,b)=>a+b,0),360);assert.ok(cat.faces[c.id]);assert.ok(cat.songMap[c.signatureSongId]);assert.ok(c.passive.rule)}
 assert.equal(new Set(cat.songs.map(x=>[x.attribute,x.power,x.effect,x.value].join('|'))).size,108);
 assert.ok(cat.songs.every(x=>TYPES.includes(x.attribute)&&typeof x.power==='number'&&songDescription(x).includes('/')));
});
test('all starters: chosen plus four different same-series idols and five initial songs',()=>{
 for(const c of cat.chars){const s=P.freshSave();const ids=P.startGame(s,cat,c.id,gen(123));assert.equal(ids[0],c.id);assert.equal(new Set(ids).size,5);assert.equal(Object.keys(s.songs).length,5);assert.ok(ids.every(id=>cat.characters[id].series===c.series));assert.equal(s.started,true)}
});
test('108 even draws: both pools every slot can be selected with identical-width random interval; duplicates award shards',()=>{
 for(const series of ['jodol','dandol']){const s=P.freshSave();s.jewels=100000;P.startGame(s,cat,cat.chars.find(c=>c.series===series).id,gen(19));const seen=new Set();
 for(let i=0;i<54;i++){const r=P.draw(s,cat,{series,type:'idol'},()=>((i+.5)/54));seen.add(r[0].id)}assert.equal(seen.size,54);assert.equal(Object.keys(s.idols).length,54);
 for(let i=0;i<54;i++)assert.equal(P.draw(s,cat,{series,type:'idol'},()=>((i+.5)/54))[0].duplicate,true);
 assert.ok(Object.values(s.idols).every(x=>x.shards>=10));
 }
});
test('all songs can be executed by alternate owner and legal battle state remains finite',()=>{
 for(const [i,song] of cat.songs.entries()){
 const id=cat.chars[(i+13)%108].id,foe=cat.chars[(i+30)%108].id;
 const b=createBattle(cat,[[{id,level:30,song:song.id}],[{id:foe,level:30}]],i);
 b.turn=0;b.teams[0][0].gauge=100;assert.ok(legalActions(b,0).includes('ultimate'));step(b,cat,'ultimate');assert.ok(b.logs.at(-1));assert.ok(b.teams.flat().every(a=>Number.isFinite(a.hp)&&a.hp>=0&&a.hp<=a.maxHp&&a.gauge>=0&&a.gauge<=100));
 }
});
test('540 CPU-v-CPU simulations finish, cover all roster IDs and both seats',()=>{
 const won=[0,0],seen=new Set();
 for(let i=0;i<540;i++){const t=s=>Array.from({length:5},(_,j)=>{const id=cat.chars[(i*7+j*17+s*31)%108].id;seen.add(id);return {id,level:20+i%41}});const b=simulate(cat,[t(0),t(1)],i);assert.ok([-1,0,1].includes(b.winner));assert.ok(b.totalActions<=900);if(b.winner>=0)won[b.winner]++;}assert.equal(seen.size,108);assert.ok(won[0]&&won[1]);console.log('random matchup wins',won);
});
test('daily cap, long-term XP curve, offline reward claim only once and capped at 24h',()=>{
 assert.equal(P.levelAt(0),1);assert.equal(P.levelAt(P.XP_CAP),100);assert.ok(P.xpAt(20)<30000);assert.ok(P.xpAt(80)>600000);
 const s=P.freshSave(1000);P.startGame(s,cat,'jodol:kayo',gen(2));s.record.clears.rookie=1;
 P.startOffline(s,'rookie',1000);assert.equal(P.offlinePreview(s,1000-1).xp,0);const r=P.claimOffline(s,1000+48*3600000);assert.equal(r.hours,24);assert.throws(()=>P.claimOffline(s));
 assert.ok(s.idols['jodol:kayo'].xp>0);
});
test('route settlement grants XP only once and final node requires live',()=>{
 const s=P.freshSave();P.startGame(s,cat,'dandol:kayo',gen(5));P.beginRun(s,cat,'rookie');P.selectNode(s,cat,'training');s.run.choiceSeed=1;while(P.optionsFor(s.run)[1][0]!=='rest')s.run.choiceSeed++;P.selectNode(s,cat,'rest');assert.deepEqual(P.optionsFor(s.run),[['live','決勝ライブ']]);
 P.selectNode(s,cat,'live',gen(1));let n=0;while(s.battle.winner===null&&n++<900)step(s.battle,cat,chooseCPU(s.battle,cat));const b=P.settleBattle(s,cat);assert.equal(b.ended,true);assert.throws(()=>P.settleBattle(s,cat));assert.ok(s.idols['dandol:kayo'].xp>0);
});
test('save migration preserves unknown entries, IDs, assets and current route; rejects newer or broken format',()=>{
 const s=P.freshSave();P.startGame(s,cat,'jodol:kayo',gen(7));s.idols['future:rare']={xp:123,shards:0,obtainedAt:123};P.beginRun(s,cat,'rookie');s.money=12345;const copy=P.migrateSave(JSON.parse(JSON.stringify(s)));assert.deepEqual(copy,s);assert.equal(copy.idols['future:rare'].xp,123);assert.throws(()=>P.migrateSave({...s,schemaVersion:999}));assert.throws(()=>P.migrateSave({...s,jewels:-5}));
});

test('v1 migration and v2 equipment, periodic events and bond state',()=>{
 const s=P.freshSave();P.startGame(s,cat,'jodol:kayo',gen(5));s.schemaVersion=1;s.catalogVersion='0.1';delete s.accessories;delete s.bonds;delete s.record.eventClears;
 const m=P.migrateSave(s);assert.equal(m.schemaVersion,10);assert.deepEqual(m.party,s.party);assert.deepEqual(m.idols,s.idols);assert.equal(m.money,s.money);
 m.money=10000;P.buyAccessory(m,'microphone');P.equipAccessory(m,m.party[0],'microphone');assert.equal(P.teamFor(m,cat)[0].gear.vocal,8);assert.throws(()=>P.equipAccessory(m,m.party[1],'microphone'));P.equipAccessory(m,m.party[0],null);P.equipAccessory(m,m.party[1],'microphone');
 const ev=P.eventStages(m);assert.equal(ev.length,3);P.beginRun(m,cat,ev[0].id);assert.equal(P.runStage(m.run).id,ev[0].id);P.selectNode(m,cat,'live',gen(10));m.battle.winner=0;P.settleBattle(m,cat);assert.equal(m.bonds[P.bondKey(m.party[0],m.party[1])],1);
 const opt=P.optionsFor(m.run);assert.deepEqual(P.optionsFor(P.migrateSave(m).run),opt);
});

test('72 unit cups: roster gate, tier gate, CPU opponents and first-clear reward',()=>{
 const s=P.freshSave();P.startGame(s,cat,'jodol:kayo',gen(11));
 const units=P.unitStages(cat);assert.equal(units.length,72);assert.equal(new Set(units.map(x=>x.id)).size,72);
 assert.ok(units.every(x=>cat.chars.filter(c=>c.unitId===x.unitId).length>=x.required));
 const bronze=units[0],silver=units[1];assert.equal(P.stageUnlocked(s,bronze,cat),false);
 for(const st of P.stages.slice(0,15))s.record.clears[st.id]=1;
 const ids=cat.chars.filter(c=>c.unitId===bronze.unitId).map(x=>x.id);
 for(const id of ids)if(!s.idols[id])P.addIdol(s,cat,id);
 P.setParty(s,cat,ids);
 assert.equal(P.stageUnlocked(s,bronze,cat),true);assert.equal(P.stageUnlocked(s,silver,cat),false);
 for(let i=0;i<2;i++){
  P.beginRun(s,cat,bronze.id);while(s.run){if(s.run.reward?.length)P.selectRelic(s,s.run.reward[0]);P.selectNode(s,cat,'live',gen(i+10));assert.ok(s.battle.teams[1].filter(x=>x.unit===bronze.unitId).length>=2);s.battle.winner=0;P.settleBattle(s,cat);}
  assert.equal(s.record.unitClears[bronze.id],i+1);assert.equal(s.medals,3);
 }
 assert.equal(P.stageUnlocked(s,silver,cat),true);
});
