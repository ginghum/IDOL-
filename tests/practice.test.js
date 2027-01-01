import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {catalogFrom} from '../src/catalog.js';
import {makePractice} from '../src/practice.js';
import {chooseCPU,step} from '../src/battle.js';
const read=p=>JSON.parse(fs.readFileSync(new URL('../'+p,import.meta.url)));
const cat=catalogFrom(read('design/roster-jodol.json'),read('design/roster-dandol.json'),read('assets/faces.json'));
test('free practice supports 1, 3, 5 per side with fixed level and stable original ids',()=>{
 for(const n of [1,3,5]){const ids=[cat.chars.slice(0,n).map(c=>c.id),cat.chars.slice(54,54+n).map(c=>c.id)];const b=makePractice(cat,ids,50,100);assert.ok(b.teams.flat().every(x=>x.level===50));let i=0;while(b.winner===null&&i++<900)step(b,cat,chooseCPU(b,cat));assert.ok([-1,0,1].includes(b.winner));}
 assert.throws(()=>makePractice(cat,[['jodol:kayo','jodol:kayo','jodol:kayo'],['dandol:kayo','dandol:kayo','dandol:kayo']]));
});
