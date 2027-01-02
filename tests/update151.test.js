import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {catalogFrom} from '../src/catalog.js';
import * as P from '../src/progression.js';
import {accessoryCost} from '../src/facilities.js';
const read=p=>JSON.parse(fs.readFileSync(new URL('../'+p,import.meta.url)));
const cat=catalogFrom(read('design/roster-jodol.json'),read('design/roster-dandol.json'),read('assets/faces.json'));
const fresh=()=>{const s=P.freshSave();P.startGame(s,cat,'jodol:kayo',()=>.2);return s};
const seq=(...a)=>()=>a.shift();
test('gear pricing and remaining stock count include all equipped idols',()=>{
 const s=fresh();s.money=1000000;
 for(const [value,cost] of [[8,5000],[15,25000],[25,150000]])assert.ok(P.ACCESSORIES.filter(i=>i.value===value).every(i=>i.cost===cost));
 const item=P.ACCESSORIES[0],id=item.id;
 P.buyAccessory(s,id);assert.equal(P.accessoryRemaining(s,id),1);
 P.equipAccessory(s,s.party[0],id);assert.equal(P.accessoryRemaining(s,id),0);
 assert.throws(()=>P.equipAccessory(s,s.party[1],id));P.equipAccessory(s,s.party[0],id);
 P.equipAccessory(s,s.party[0],null);assert.equal(P.accessoryRemaining(s,id),1);
 s.levels.workshop=10;assert.equal(accessoryCost(s,item),4100);
});
test('rare drops select only rivals; unowned shards survive saving and transfer on recruitment',()=>{
 const s=fresh(),owned=s.party[0],missing=cat.chars.find(c=>!s.idols[c.id]).id;
 const rivals=[{id:owned},{id:missing}];
 assert.equal(P.rivalShardDrop(s,cat,rivals,seq(.05)),null);
 assert.deepEqual(P.rivalShardDrop(s,cat,rivals,seq(0,0,0)),{id:owned,count:1});
 assert.equal(s.idols[owned].shards,1);
 assert.deepEqual(P.rivalShardDrop(s,cat,rivals,seq(0,.99,.99)),{id:missing,count:5});
 const restored=P.migrateSave(JSON.parse(JSON.stringify(s)));assert.equal(restored.pendingShards[missing],5);
 P.addIdol(restored,cat,missing);assert.equal(restored.idols[missing].shards,5);assert.equal(restored.pendingShards[missing],undefined);
});
test('settlement grants one drop per victory only; defeat and duplicate settlement do not award',()=>{
 const s=fresh();P.beginRun(s,cat,'rookie');P.selectNode(s,cat,'live',()=>.4);
 const id=s.battle.teams[1][0].id;s.battle.winner=0;
 const r=P.settleBattle(s,cat,Date.now(),false,seq(0,0,.99));
 assert.deepEqual(r.shardDrop,{id,count:5});
 assert.throws(()=>P.settleBattle(s,cat));P.selectRelic(s,s.run.reward[0]);P.selectNode(s,cat,'live',()=>.4);s.battle.winner=1;
 const loss=P.settleBattle(s,cat,Date.now(),false,()=>{throw Error('defeat must not roll')});assert.equal(loss.shardDrop,null);
});
