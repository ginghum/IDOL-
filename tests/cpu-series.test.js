import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {catalogFrom} from '../src/catalog.js';
import * as P from '../src/progression.js';
const read=p=>JSON.parse(fs.readFileSync(new URL('../'+p,import.meta.url)));
const cat=catalogFrom(read('design/roster-jodol.json'),read('design/roster-dandol.json'),read('assets/faces.json'));
const gen=seed=>()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2**32);
function setup(){const s=P.freshSave();P.startGame(s,cat,'jodol:kayo',gen(6));for(const st of P.stages.slice(0,-1))s.record.clears[st.id]=1;return s;}
function verify(team,expected){
 assert.equal(team.length,5);assert.equal(new Set(team.map(x=>x.id)).size,5);
 const series=new Set(team.map(x=>cat.characters[x.id].series));assert.equal(series.size,1);
 if(expected)assert.equal([...series][0],expected);
 return [...series][0];
}
test('random CPU five-person teams never mix JODOL/DANDOL; both series remain selectable',()=>{
 const seen=new Set();
 for(let i=0;i<120;i++){const s=setup();P.beginRun(s,cat,'local');P.selectNode(s,cat,'live',gen((i+1)*19027));seen.add(verify(s.battle.teams[1]));}
 assert.deepEqual([...seen].sort(),['dandol','jodol']);
});
test('all 24 unit cups keep the chosen unit and add only same-series unique members',()=>{
 for(const st of P.unitStages(cat).filter(x=>x.tier===1)){
  const s=setup(),members=cat.chars.filter(c=>c.unitId===st.unitId),ids=[...new Set([...members.map(c=>c.id),...s.party])].slice(0,5);
  for(const id of ids)if(!s.idols[id])P.addIdol(s,cat,id);
  P.setParty(s,cat,ids);P.beginRun(s,cat,st.id);P.selectNode(s,cat,'live',gen(19));
  const team=s.battle.teams[1];verify(team,members[0].series);assert.equal(team.filter(p=>p.unit===st.unitId).length,Math.min(5,members.length));
 }
});
test('cross-over festival explicitly maintains both series',()=>{
 const s=setup(),ids=cat.chars.filter(c=>c.series==='jodol').slice(0,3).concat(cat.chars.filter(c=>c.series==='dandol').slice(0,2)).map(c=>c.id);
 for(const id of ids)if(!s.idols[id])P.addIdol(s,cat,id);P.setParty(s,cat,ids);
 P.beginRun(s,cat,'festival:cross:1');P.selectNode(s,cat,'live',gen(13));for(const series of ['jodol','dandol'])assert.ok(s.battle.teams[1].filter(x=>x.series===series).length>=2);
});
