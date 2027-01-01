import test from 'node:test';
import assert from 'node:assert/strict';
import {freshSave,validateSave} from '../src/progression.js';
import {debugGrant,resetConfirmed,RESET_PHRASE} from '../src/debug.js';
test('debug code adds the specified currencies, rejects wrong codes without mutation',()=>{
 const s=freshSave();s.started=true;
 const before=structuredClone(s);
 assert.throws(()=>debugGrant(s,'20069165'));assert.deepEqual(s,before);
 const r=debugGrant(s,'20069164');assert.equal(r.jewels,1000000);assert.equal(r.money,100000000);
 assert.equal(s.jewels,before.jewels+1000000);assert.equal(s.money,before.money+100000000);
 debugGrant(s,'20069164');assert.equal(s.jewels,before.jewels+2000000);
 assert.deepEqual(s.record,before.record);
});
test('reset confirmation is exact; fresh save has no progress and normal starting balances',()=>{
 assert.equal(resetConfirmed(''),false);assert.equal(resetConfirmed(RESET_PHRASE+' '),false);assert.equal(resetConfirmed(RESET_PHRASE),true);
 const s=freshSave();assert.equal(s.started,false);assert.deepEqual(s.idols,{});assert.equal(s.jewels,180);assert.equal(s.money,1000);assert.doesNotThrow(()=>validateSave(s));
});
test('debug grants are atomic at numerical bounds',()=>{
 const s=freshSave();s.started=true;s.money=Number.MAX_SAFE_INTEGER;const old=structuredClone(s);
 assert.throws(()=>debugGrant(s,'20069164'));assert.deepEqual(s,old);
});
