import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {catalogFrom} from '../src/catalog.js';
import * as P from '../src/progression.js';
import {FACILITIES,facilityCost,accessoryCost} from '../src/facilities.js';
import {person} from '../src/battle.js';
const read=p=>JSON.parse(fs.readFileSync(new URL('../'+p,import.meta.url)));
const cat=catalogFrom(read('design/roster-jodol.json'),read('design/roster-dandol.json'),read('assets/faces.json'));
const fresh=()=>{const s=P.freshSave();P.startGame(s,cat,'jodol:kayo',()=>.2);return s};
test('v11 migration preserves assets, levels, ongoing battle and unlocks new facilities at 1',()=>{
 const s=fresh();s.schemaVersion=11;s.catalogVersion='1.3';s.levels={studio:8,office:3};delete s.record.cappedClears;s.idols[s.party[0]].xp=Math.round(1200000*Math.pow(79/99,2.4));s.jewels=12345;s.money=9999;
 P.beginRun(s,cat,'rookie');P.selectNode(s,cat,'live');const m=P.migrateSave(s);
 for(const k of ['songs','run','battle','money','jewels','party'])assert.deepEqual(m[k],s[k]);
 const expected=structuredClone(s.idols);expected[s.party[0]].xp=P.xpAt(80);assert.deepEqual(m.idols,expected);
 assert.equal(m.schemaVersion,13);assert.equal(m.levels.studio,8);assert.equal(m.levels.office,3);assert.equal(m.levels.workshop,1);assert.equal(Object.keys(m.levels).length,8);assert.deepEqual(m.record.cappedClears,{});assert.deepEqual(P.migrateSave(m),m);
});
test('all facilities upgrade and elite gear is available, discounted and equipped',()=>{
 const s=fresh();s.money=1000000;
 for(const f of FACILITIES){const money=s.money,cost=facilityCost(s,f.id);P.levelFacility(s,f.id);assert.equal(s.levels[f.id],2);assert.equal(s.money,money-cost);}
 const items=P.ACCESSORIES.filter(x=>x.value===25);assert.equal(items.length,6);assert.equal(new Set(items.map(x=>x.stat)).size,6);
 const item=items[0],money=s.money;P.buyAccessory(s,item.id);assert.equal(s.money,money-accessoryCost(s,item));P.equipAccessory(s,s.party[0],item.id);assert.equal(P.teamFor(s,cat)[0].gear[item.stat],25);
});
test('Lv50 manual tournament caps only encounter levels, all five CPUs equipped and no replay',()=>{
 const s=fresh(),ids=s.party;ids.forEach((id,i)=>s.idols[id].xp=P.xpAt([75,51,50,32,1][i]));
 const before=ids.map(id=>s.idols[id].xp);P.beginRun(s,cat,P.CAPPED_STAGE.id);
 assert.throws(()=>P.autoRouteStep(s,cat,P.CAPPED_STAGE.id));
 for(let i=0;i<3;i++){if(s.run.reward)P.selectRelic(s,s.run.reward[0]);P.selectNode(s,cat,'live',()=>.4);const b=s.battle;assert.equal(b.teams[1].length,5);assert.equal(new Set(b.teams[1].map(x=>x.series)).size,1);assert.ok(b.teams[1].every(x=>x.level===50));
  for(const cpu of b.teams[1]){const base=person(cat.characters[cpu.id],50,cpu.song,cpu.songLv);const diffs=Object.keys(cpu.stats).map(k=>cpu.stats[k]-base.stats[k]);assert.equal(diffs.filter(x=>x>0).length,1);assert.equal(Math.max(...diffs),i===2?25:15);}
  if(i===0){assert.deepEqual(b.teams[0].map(p=>p.level),[50,50,50,32,1]);assert.deepEqual(ids.map(id=>s.idols[id].xp),before);}
  b.winner=0;const r=P.settleBattle(s,cat,Date.now(),true);assert.equal(r.finalBonus,i===2?5:0);
 }
 assert.equal(s.record.cappedClears[P.CAPPED_STAGE.id],1);assert.equal(P.rank(s),1);assert.equal(P.canAutoRepeat(s,cat,P.CAPPED_STAGE.id),false);assert.throws(()=>P.beginAutoRepeat(s,cat,P.CAPPED_STAGE.id));assert.ok(ids.every((id,i)=>s.idols[id].xp>=before[i]));
});
test('final reward paid on repeated wins, not loss, and base XP slowed',()=>{
 const s=fresh();s.daily.rewardedWins=4;const before=s.jewels;
 for(let j=0;j<2;j++){P.beginRun(s,cat,'rookie');for(let i=0;i<3;i++){if(s.run.reward)P.selectRelic(s,s.run.reward[0]);P.selectNode(s,cat,'live');s.battle.winner=0;const r=P.settleBattle(s,cat);assert.equal(r.finalBonus,i===2?5:0);if(i===0)assert.equal(r.xp,j===0?Math.round((380+12)*.8):Math.floor(Math.round((380+12)*.8)/2));}}
 assert.equal(s.jewels,before+90+10);
 P.beginRun(s,cat,'rookie');P.selectNode(s,cat,'live');s.battle.winner=1;assert.equal(P.settleBattle(s,cat).finalBonus,0);
 assert.equal(P.TRAIN_XP,192);
});
