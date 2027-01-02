import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {catalogFrom} from '../src/catalog.js';
import {AWAKENING,passiveTier,passiveValue,awakeningEffects} from '../src/awakening.js';
import {person,createBattle,step,simulate} from '../src/battle.js';
import * as P from '../src/progression.js';
const read=p=>JSON.parse(fs.readFileSync(new URL('../'+p,import.meta.url)));
const cat=catalogFrom(read('design/roster-jodol.json'),read('design/roster-dandol.json'),read('assets/faces.json'));
test('108 idols have concrete base, awakening III and V parameter definitions; every upgrade is actually used by battle code',()=>{
 const engine=fs.readFileSync(new URL('../src/battle.js',import.meta.url),'utf8');
 assert.deepEqual(Object.keys(AWAKENING).sort(),cat.chars.map(c=>c.id).sort());
 for(const c of cat.chars){
  const params=AWAKENING[c.id];
  assert.ok(Object.keys(params).length>0);
  for(const [key,[label,unit,base,first,second]] of Object.entries(params)){
   assert.ok(label&&[base,first,second].every(Number.isFinite));
   assert.ok(first>base&&second>first,c.id+' '+key);
   for(const [talent,expected] of [[0,base],[1,base],[2,base],[3,first],[4,first],[5,second]])assert.equal(passiveValue({id:c.id,talent},key),expected);
   assert.equal(passiveValue({id:c.id},key),base);
   assert.ok(engine.includes('pv(a,"'+key+'")')||engine.includes('pv(d,"'+key+'")'));
  }
  assert.equal(awakeningEffects(c.id,3).length,Object.keys(params).length);
 }
 assert.deepEqual([0,1,2,3,4,5].map(passiveTier),[0,0,0,1,1,2,2].slice(0,6).map((x,i)=>i>=5?2:i>=3?1:0));
});
test('opening gauges, guard bonuses, normal gauge and defense use the awakening snapshot',()=>{
 const levels=[0,2,3,4,5];
 for(const talent of levels){
  const b=createBattle(cat,[[{id:'jodol:emi',level:50,talent}],[{id:'dandol:kayo',level:50}]],123);
  assert.equal(b.teams[0][0].talent,talent);
  b.turn=0;step(b,cat,'guard');
  assert.equal(b.teams[0][0].nextPower,passiveValue({id:'jodol:emi',talent},'power'));
  const g=createBattle(cat,[[{id:'dandol:tenko',talent},{id:'dandol:kayo'}],[{id:'jodol:emi'}]],7);
  assert.equal(g.teams[0][0].gauge,passiveValue({id:'dandol:tenko',talent},'gauge'));
  const h=createBattle(cat,[[{id:'jodol:homura',talent}],[{id:'dandol:kayo'}]],8);
  h.turn=0;step(h,cat,'vocal');
  assert.equal(h.teams[0][0].gauge,18+passiveValue({id:'jodol:homura',talent},'gauge'));
  const f=createBattle(cat,[[{id:'jodol:emi'}],[{id:'jodol:fukurou',talent}]],12);
  f.turn=0;f.teams[0][0].gauge=100;step(f,cat,'ultimate');
  assert.equal(f.teams[1][0].gauge,8+passiveValue({id:'jodol:fukurou',talent},'gauge'));
 }
});
test('enhanced support uses the defeated idol talent, not the recipient talent',()=>{
 const b=createBattle(cat,[[{id:'jodol:aya',talent:5},{id:'jodol:emi',talent:0}],[{id:'dandol:kayo'}]],9);
 b.teams[0][0].hp=1;b.teams[0][1].hp=100;b.turn=1;step(b,cat,'vocal');
 assert.equal(b.index[0],1);
 assert.equal(b.teams[0][1].gauge,21);
 assert.equal(b.teams[0][1].hp,100+Math.round(b.teams[0][1].maxHp*.18));
});
test('all idols finish max-awakening full-party battles with finite resources',()=>{
 const ids=cat.chars.map(c=>c.id),seen=new Set();
 for(let i=0;i<432;i++){
  const teams=[0,1].map(side=>Array.from({length:5},(_,j)=>{const id=ids[(i*7+j*17+side*31)%ids.length];seen.add(id);return {id,level:50+i%51,talent:i%2?3:5};}));
  const b=simulate(cat,teams,i+500);
  assert.ok([0,1].includes(b.winner)&&b.totalActions<=1000);
  assert.ok(b.teams.flat().every(a=>Number.isFinite(a.hp)&&Number.isFinite(a.gauge)&&a.hp>=0&&a.hp<=a.maxHp&&a.gauge>=0&&a.gauge<=100));
 }
 assert.equal(seen.size,108);
});
test('existing awakening levels activate at next battle, XP doubles exactly without level regression or a second migration',()=>{
 const s=P.freshSave();P.startGame(s,cat,'jodol:kayo',()=>.2);s.idols[s.party[0]].talent=5;
 s.schemaVersion=13;s.catalogVersion='1.5.3';
 for(let l=1;l<=100;l++){s.idols['future:'+l]={xp:P.xpAt(l)/2,shards:5,talent:3};}
 const id=s.party[0];s.idols[id].xp=P.xpAt(60)/2+23;
 const migrated=P.migrateSave(s);
 assert.equal(migrated.schemaVersion,14);assert.equal(migrated.idols[id].xp,s.idols[id].xp*2);assert.equal(P.levelAt(migrated.idols[id].xp),60);assert.equal(migrated.idols[id].talent,5);
 for(let l=1;l<=100;l++)assert.equal(P.levelAt(migrated.idols['future:'+l].xp),l);
 assert.deepEqual(P.migrateSave(migrated),migrated);
 P.beginRun(migrated,cat,'rookie');P.selectNode(migrated,cat,'live',()=>.2);
 assert.equal(migrated.battle.teams[0][0].talent,5);
 assert.equal(person(cat.characters[id],60,null,1,5).stats.vocal,Math.round(cat.characters[id].stats.vocal*(1+1.25*59/99)*1.1));
});
