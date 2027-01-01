import test from 'node:test';
import assert from 'node:assert/strict';
import {assertRevision,revision} from '../src/save.js';
test('a newer tab save never matches an older or unknown revision',()=>{
 const old={id:'s',updatedAt:1},changed={...old,saveRevision:'r2',updatedAt:2};
 assert.equal(revision(old),'s:1');assert.doesNotThrow(()=>assertRevision(revision(old),old));
 assert.throws(()=>assertRevision(revision(old),changed));assert.throws(()=>assertRevision(null,changed));
});
