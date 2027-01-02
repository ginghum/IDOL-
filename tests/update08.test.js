import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {catalogFrom} from '../src/catalog.js';
import * as P from '../src/progression.js';
import * as F from '../src/fanclub.js';
const read=p=>JSON.parse(fs.readFileSync(new URL('../'+p,import.meta.url)));
const cat=catalogFrom(read('design/roster-jodol.json'),read('design/roster-dandol.json'));
const fresh=()=>{const s=P.freshSave();P.startGame(s,cat,'jodol:kayo',()=>.3);return s;};
test('v6 migration preserves fan counts, active battle and collection',()=>{
 const s=fresh(),id=s.party[0];s.schemaVersion=6;delete s.fanclub;s.activity.fans[id]=10000;P.beginRun(s,cat,'rookie');P.selectNode(s,cat,'live');
 const m=P.migrateSave(s);assert.equal(m.schemaVersion,12);assert.deepEqual(m.activity,s.activity);assert.deepEqual(m.battle,s.battle);assert.deepEqual(m.idols,s.idols);assert.deepEqual(m.fanclub,F.emptyFanclub());assert.equal(F.idolFanGoals(m,id).filter(g=>g.ready).length,3);
});
test('fan rank rewards require actual fans and are one-time, including imported saves',()=>{
 const s=fresh(),id=s.party[0];assert.throws(()=>F.claimFanGoal(s,id,'national'));s.activity.fans[id]=100000;
 const n=s.styleTickets;F.claimFanGoal(s,id,'national');assert.equal(s.styleTickets,n+1);
 const saved=P.migrateSave(s);assert.throws(()=>F.claimFanGoal(saved,id,'national'));assert.equal(saved.styleTickets,n+1);
});
test('unit albums contain all 108 idols, 24 units, independent one-time rewards',()=>{
 const s=fresh(),units=F.unitBook(s,cat);assert.equal(units.length,24);assert.equal(units.reduce((n,x)=>n+x.members.length,0),108);
 const g=units.find(g=>!g.full);assert.throws(()=>F.claimUnitGoal(s,cat,g.id,'collect'));for(const id of g.members){if(!s.idols[id])P.addIdol(s,cat,id);s.activity.fans[id]=100000;}
 const before=s.medals;F.claimUnitGoal(s,cat,g.id,'collect');assert.equal(s.medals,before+5);assert.throws(()=>F.claimUnitGoal(s,cat,g.id,'collect'));F.claimUnitGoal(s,cat,g.id,'fans100k');assert.equal(s.styleTickets,1);
 const x=F.unitBook(s,cat).find(x=>x.id===g.id);assert.equal(x.full,true);assert.equal(x.goals.filter(t=>t.claimed).length,2);
});
test('promotion snapshots payout, persists, respects once per day, two starts and JST boundaries',()=>{
 const s=fresh(),[id,other,third]=s.party,now=Date.UTC(2027,0,1,0),money=s.money,xp=s.idols[id].xp;
 const job=F.startPromotion(s,cat,id,'interview',P.levelAt,now);assert.equal(F.promotionStatus(s,now).left,1);assert.throws(()=>F.startPromotion(s,cat,other,'interview',P.levelAt,now));assert.throws(()=>F.claimPromotion(s,now));
 const m=P.migrateSave(s);const time=now+4*3600000;const done=F.claimPromotion(m,time);assert.equal(done.fans,job.fans);assert.equal(m.activity.fans[id],job.fans);assert.equal(m.money,money+job.money);assert.equal(m.idols[id].xp,xp);assert.throws(()=>F.claimPromotion(m,time));assert.throws(()=>F.startPromotion(m,cat,id,'interview',P.levelAt,time));
 F.startPromotion(m,cat,other,'interview',P.levelAt,time);F.claimPromotion(m,time+4*3600000);assert.throws(()=>F.startPromotion(m,cat,third,'interview',P.levelAt,time+4*3600000));
 const midnight=Date.UTC(2027,0,1,15);assert.equal(F.promotionStatus(m,midnight-1).left,0);assert.equal(F.promotionStatus(m,midnight).left,2);F.startPromotion(m,cat,id,'radio',P.levelAt,midnight);
 assert.equal(F.promotionStatus(m,midnight).left,1);assert.equal(m.fanclub.completed,2);
});
