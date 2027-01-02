import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {catalogFrom} from '../src/catalog.js';
import {createBattle,step,chooseCPU,simulate,person} from '../src/battle.js';
import * as P from '../src/progression.js';
const read=p=>JSON.parse(fs.readFileSync(new URL('../'+p,import.meta.url)));
const cat=catalogFrom(read('design/roster-jodol.json'),read('design/roster-dandol.json'),read('assets/faces.json'));
const seeded=seed=>()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2**32);
test('v3 save migration retains active version-1 battle and existing roster, presets are independent',()=>{
 const s=P.freshSave();P.startGame(s,cat,'jodol:kayo',seeded(10));P.beginRun(s,cat,'rookie');P.selectNode(s,cat,'live',seeded(20));s.battle.version=1;s.schemaVersion=3;delete s.presets;
 const before=structuredClone(s);const m=P.migrateSave(s);assert.equal(m.schemaVersion,14);assert.deepEqual(m.idols,before.idols);assert.deepEqual(m.songs,before.songs);assert.deepEqual(m.battle,before.battle);assert.deepEqual(m.run,before.run);
 while(m.battle.winner===null)step(m.battle,cat,chooseCPU(m.battle,cat));P.settleBattle(m,cat);if(m.run)P.endRun(m);
 const orig=[...m.party];P.savePreset(m,cat,1);P.setParty(m,cat,[...orig].reverse());P.loadPreset(m,cat,1);assert.deepEqual(m.party,orig);assert.throws(()=>P.loadPreset(m,cat,2));assert.throws(()=>P.savePreset(m,cat,7));assert.deepEqual(P.migrateSave(m).presets,m.presets);
});
test('run-only bonuses are deterministic, one choice per win, survive reload and never enter permanent stats',()=>{
 const s=P.freshSave();P.startGame(s,cat,'dandol:kayo',seeded(4));P.beginRun(s,cat,'rookie');P.selectNode(s,cat,'live',seeded(5));s.battle.winner=0;P.settleBattle(s,cat);
 assert.equal(s.run.reward.length,3);assert.equal(new Set(s.run.reward).size,3);assert.equal(P.optionsFor(s.run).length,0);assert.throws(()=>P.selectNode(s,cat,'live'));
 const q=P.migrateSave(s);assert.deepEqual(q.run.reward,s.run.reward);const id=q.run.reward[0],old=structuredClone(q.idols);P.selectRelic(q,id);assert.equal(P.relicCount(q.run,id),1);assert.throws(()=>P.selectRelic(q,id));assert.deepEqual(old,q.idols);
 P.selectNode(q,cat,'live',seeded(6));const item=P.RELICS.find(x=>x.id===id),base=P.teamFor(q,cat)[0],c=cat.characters[base.id];
 if(item.stat){const plain=person(c,base.level,base.song,base.songLv,base.talent,base.gear,base.bond);assert.equal(q.battle.teams[0][0].stats[item.stat],plain.stats[item.stat]+item.value);}
 if(item.id==='gauge')assert.ok(q.battle.teams[0][0].gauge>=6);
 q.battle.winner=0;P.settleBattle(q,cat);if(q.run){P.endRun(q);assert.equal(q.run,null)}
});
test('fair first move samples and old battle-version compatibility',()=>{
 const id='jodol:kayo',first=[0,0];for(let seed=0;seed<1000;seed++){const b=createBattle(cat,[[{id,level:50}],[{id,level:50}]],seed);first[b.turn]++;assert.equal(b.version,2);}
 assert.ok(first.every(n=>n>400&&n<600),String(first));
});
test('full-HP bench healing is converted to a limited entry shield',()=>{
 const b=createBattle(cat,[[{id:'dandol:mitama'},{id:'dandol:kayo'}],[{id:'jodol:kayo'}]],13);
 assert.ok(b.teams[0][1].carryShield>0&&b.teams[0][1].carryShield<=.18);
});
