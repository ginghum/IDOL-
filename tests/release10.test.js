import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {catalogFrom} from '../src/catalog.js';
import * as P from '../src/progression.js';
import {guideSteps,claimGuide,GUIDE_REWARD} from '../src/guide.js';
import {activityTick} from '../src/activity.js';
import {validBackup,chooseValidBackup} from '../src/save.js';
const read=p=>JSON.parse(fs.readFileSync(new URL('../'+p,import.meta.url)));
const faces=read('assets/faces.json'),cat=catalogFrom(read('design/roster-jodol.json'),read('design/roster-dandol.json'),faces,read('design/costumes.json'));
const fresh=()=>{const s=P.freshSave();P.startGame(s,cat,'jodol:kayo',()=>.3);return s;};
test('v8 migration and future identifiers preserved; corrupt save shapes rejected',()=>{
 const s=fresh();s.schemaVersion=8;delete s.guideClaimed;s.idols['later:variant']={xp:123,shards:0};P.beginRun(s,cat,'rookie');P.selectNode(s,cat,'live');
 const m=P.migrateSave(s);assert.equal(m.schemaVersion,14);assert.equal(m.guideClaimed,false);assert.deepEqual(m.idols,{...s.idols,'later:variant':{...s.idols['later:variant'],xp:246}});assert.deepEqual(m.battle,s.battle);assert.deepEqual(m.run,s.run);
 for(const bad of [{party:[m.party[0],m.party[0]]},{activity:null},{fanclub:{used:[]}},{levels:{office:0,studio:10}},{scoutHistory:{}},{battle:{teams:[]}}])assert.throws(()=>P.migrateSave({...m,...bad}));
 assert.throws(()=>P.migrateSave({...m,schemaVersion:999}));
});
test('backup selection ignores invalid and newer incompatible copies',()=>{
 const old=fresh(),good={...structuredClone(old),updatedAt:100},bad={...structuredClone(old),updatedAt:300,money:-1},newer={...structuredClone(old),updatedAt:400,schemaVersion:999};assert.ok(validBackup(good));assert.ok(!validBackup(bad));old.updatedAt=10;assert.equal(chooseValidBackup([old,bad,good,newer]).updatedAt,100);assert.equal(chooseValidBackup([bad,newer]),undefined);
});
test('optional guide tracks real steps and grants reward exactly once',()=>{
 const s=fresh();assert.equal(guideSteps(s).filter(x=>x.done).length,0);assert.throws(()=>claimGuide(s));
 s.record.wins=1;s.record.clears.rookie=1;activityTick(s,'train',1);activityTick(s,'offline',1);s.record.songDraws=1;
 assert.ok(guideSteps(s).every(x=>x.done));const j=s.jewels,m=s.money;claimGuide(s);assert.equal(s.jewels,j+GUIDE_REWARD.jewels);assert.equal(s.money,m+GUIDE_REWARD.money);assert.throws(()=>claimGuide(P.migrateSave(s)));
});
test('108 unique idols and songs, all face positions and local files, app cache includes guide and icon',()=>{
 assert.equal(cat.chars.length,108);assert.equal(cat.songs.length,108);
 for(const c of cat.chars){const f=faces[c.id];assert.ok(f&&typeof f.path==='string'&&f.x>=0&&f.x<=100&&f.y>=0&&f.y<=100,c.id);assert.ok(fs.existsSync(new URL('../'+f.path,import.meta.url)),f.path);assert.ok(cat.songMap[c.signatureSongId]);assert.match(c.sourcePortrait,/^assets\/art\//);}
 const sw=fs.readFileSync(new URL('../sw.js',import.meta.url),'utf8');for(const k of ['src/guide.js','assets/icon.svg','src/tour.js','src/fanclub.js'])assert.ok(sw.includes(k));
 assert.equal(read('manifest.webmanifest').icons[0].src,'assets/icon.svg');
});
