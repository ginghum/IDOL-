import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {catalogFrom} from '../src/catalog.js';
import {step,chooseCPU,legalActions} from '../src/battle.js';
import {makePractice} from '../src/practice.js';
import * as P from '../src/progression.js';
const read=p=>JSON.parse(fs.readFileSync(new URL('../'+p,import.meta.url)));
const cat=catalogFrom(read('design/roster-jodol.json'),read('design/roster-dandol.json'),read('assets/faces.json'));
const fresh=()=> {const s=P.freshSave();P.startGame(s,cat,'jodol:kayo',()=>.2);return s;};
test('v1.3 starts the original turn engine in career and free live',()=>{
 const s=fresh();P.beginRun(s,cat,'rookie');P.selectNode(s,cat,'live',()=>.2);
 assert.equal(s.battle.version,2);assert.equal(s.battle.teams[1].length,3);assert.ok(legalActions(s.battle,s.battle.turn).includes('vocal'));assert.ok(!('field' in s.battle));
 const p=makePractice(cat,[['jodol:kayo'],['dandol:kayo']],50,1);assert.equal(p.version,2);
});
test('v1.2 active live is converted without changing ownership, money, route or already defeated idols',()=>{
 const s=fresh();s.schemaVersion=10;s.catalogVersion='1.2';s.jewels+=1000000;s.money+=100000000;P.beginRun(s,cat,'rookie');P.selectNode(s,cat,'live',()=>.2);
 const b=s.battle;b.version=3;b.field={tick:1800,duelTick:240,units:[],radius:300};b.index=[1,0];b.teams[0][0].hp=0;b.last[0]=b.teams[0][0];b.teams[0][1].maxHp=400;b.teams[0][1].hp=160;b.teams[0][1].gauge=68;
 const snapshot=JSON.parse(JSON.stringify(s)),m=P.migrateSave(snapshot);
 assert.equal(m.schemaVersion,14);assert.equal(m.battle.version,2);assert.ok(!('field' in m.battle));assert.deepEqual(m.battle.index,[1,0]);assert.equal(m.battle.teams[0][0].hp,0);
 const p=m.battle.teams[0][1];assert.equal(p.hp,Math.round(p.maxHp*.4));assert.equal(p.gauge,68);
 for(const key of ['idols','songs','money','jewels','record','run','party','activity','fanclub','presets','costumes'])assert.deepEqual(m[key],snapshot[key],key);
 assert.deepEqual(P.migrateSave(m),m);assert.equal(snapshot.battle.version,3);assert.equal(snapshot.schemaVersion,10);
 while(m.battle.winner===null)step(m.battle,cat,chooseCPU(m.battle,cat));P.settleBattle(m,cat);assert.equal(m.record.wins+m.record.losses,1);assert.throws(()=>P.settleBattle(m,cat));
});
test('v1.1 or v1.2 nonbattle saves retain all data, aside from schema metadata',()=>{
 for(const version of [9,10]){const s=fresh();s.schemaVersion=version;s.catalogVersion='old';const m=P.migrateSave(s);assert.deepEqual(m,{...s,schemaVersion:14,catalogVersion:'1.5.4'});}
});
