import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {catalogFrom} from '../src/catalog.js';
import * as A from '../src/activity.js';
import * as P from '../src/progression.js';
const read=p=>JSON.parse(fs.readFileSync(new URL('../'+p,import.meta.url)));
const cat=catalogFrom(read('design/roster-jodol.json'),read('design/roster-dandol.json'),read('assets/faces.json'));
const now=Date.parse('2027-01-03T14:59:59Z');
test('JST day, week, month boundaries and one-time claims',()=>{
 assert.equal(A.periods(now).day,'2027-01-03');assert.equal(A.periods(now+1000).day,'2027-01-04');assert.equal(A.periods(now).week,'2026-12-28');assert.equal(A.periods(now+1000).week,'2027-01-04');
 const s=P.freshSave(now);P.startGame(s,cat,'jodol:kayo',()=>.2);A.activityTick(s,'win',2,now);
 const t=A.missions(s,cat,now,P.levelAt).find(x=>x.id==='day:2027-01-03:win');assert.ok(t.ready);
 const before=s.jewels;A.claimMission(s,cat,t.id,P.levelAt,now);assert.equal(s.jewels,before+10);
 assert.throws(()=>A.claimMission(s,cat,t.id,P.levelAt,now));assert.throws(()=>A.claimMission(s,cat,t.id,P.levelAt,now+1000));
 assert.equal(A.missions(s,cat,now+1000,P.levelAt).find(x=>x.id==='day:2027-01-04:win').value,0);
});
test('v2 migration preserves unknown assets, in-progress run, records and currency',()=>{
 const s=P.freshSave(now);P.startGame(s,cat,'jodol:kayo',()=>.3);P.beginRun(s,cat,'rookie');s.idols['future:variant']={xp:671,shards:10};s.schemaVersion=2;delete s.activity;delete s.record.unitClears;
 const m=P.migrateSave(s);assert.equal(m.schemaVersion,14);assert.deepEqual(m.idols,{...s.idols,'future:variant':{...s.idols['future:variant'],xp:1342}});assert.deepEqual(m.run,s.run);assert.equal(m.jewels,s.jewels);assert.deepEqual(m.activity,A.emptyActivity());
});
test('achievement is based on owned data; title unlock and persistence',()=>{
 const s=P.freshSave(now);P.startGame(s,cat,'jodol:kayo',()=>.2);s.idols[s.party[0]].xp=P.XP_CAP;
 const t=A.missions(s,cat,now,P.levelAt).find(x=>x.id==='achievement:level-100');assert.ok(t.ready);A.claimMission(s,cat,t.id,P.levelAt,now);A.equipTitle(s,t.id);
 assert.equal(P.migrateSave(s).activity.title,t.id);assert.throws(()=>A.equipTitle(s,'invalid'));assert.throws(()=>A.claimMission(s,cat,t.id,P.levelAt,now));
});
test('fan reward favors idols who actually appear, and battles increment useful activity',()=>{
 const s=P.freshSave(now);P.startGame(s,cat,'jodol:kayo',()=>.2);P.beginRun(s,cat,'rookie');P.selectNode(s,cat,'live',()=>.1);
 s.battle.winner=0;P.settleBattle(s,cat,now);assert.ok(s.activity.fans[s.party[0]]>s.activity.fans[s.party.at(-1)]);assert.equal(s.activity.periods['day:2027-01-03'].win,1);assert.equal(s.activity.periods['day:2027-01-03'].live,1);
 assert.throws(()=>P.settleBattle(s,cat,now));
});
