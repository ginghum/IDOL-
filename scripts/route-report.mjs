import fs from 'node:fs';
import {catalogFrom} from '../src/catalog.js';
import * as P from '../src/progression.js';
import {step,chooseCPU} from '../src/battle.js';
const read=p=>JSON.parse(fs.readFileSync(new URL('../'+p,import.meta.url)));
const cat=catalogFrom(read('design/roster-jodol.json'),read('design/roster-dandol.json'),read('assets/faces.json'));
const rng=seed=>()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2**32);
for(const id of ['rookie','local','league-3','league-10','league-18']){
 const stage=P.stages.find(x=>x.id===id);
 for(const policy of ['support','live']){let victory=0,total=0,loss=0;
 for(let i=0;i<160;i++){
  const random=rng(i*31991+9),s=P.freshSave();P.startGame(s,cat,cat.chars[i%108].id,random);
  for(const c of Object.values(s.idols))c.xp=P.xpAt(stage.level);
  for(const st of P.stages.filter(st=>st.rank<stage.rank))s.record.clears[st.id]=1;
  P.beginRun(s,cat,id);s.run.choiceSeed=Math.floor(random()*4294967296);
  while(s.run){
   if(s.run.reward?.length)P.selectRelic(s,s.run.reward[0]);
   const opts=P.optionsFor(s.run),type=policy==='support'?(opts.find(([k])=>!['live','elite'].includes(k))?.[0]||'live'):'live';
   P.selectNode(s,cat,type,random);
   if(!s.battle)continue;
   while(s.battle.winner===null)step(s.battle,cat,chooseCPU(s.battle,cat));
   const res=P.settleBattle(s,cat);total++;if(!res.win){loss++;break}if(res.ended){victory++;break}
  }
 }
 console.log(id,stage.level,policy,Math.round(victory/160*1000)/10+'%',total,loss)
 }
}
