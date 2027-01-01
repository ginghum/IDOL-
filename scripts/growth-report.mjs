// Illustrative career pace: assumes a cleared league near the idol's current level,
// a fixed number of successful lives/day, and no real-money spending.
// Uses the real save, offline claim, training and XP-award functions.
import fs from 'node:fs';
import {catalogFrom} from '../src/catalog.js';
import * as P from '../src/progression.js';
const read=p=>JSON.parse(fs.readFileSync(new URL('../'+p,import.meta.url)));
const cat=catalogFrom(read('design/roster-jodol.json'),read('design/roster-dandol.json'));
const policies=[{name:'light',hours:8,wins:1,train:0,studio:1,office:1},{name:'regular',hours:16,wins:4,train:1,studio:3,office:3},{name:'intensive',hours:24,wins:8,train:3,studio:5,office:5}];
for(const p of policies){
 const s=P.freshSave(0);P.startGame(s,cat,'jodol:kayo',()=>.3);const id=s.party[0];s.levels={studio:p.studio,office:p.office};const milestones={};
 for(let day=1;day<=1000;day++){
  const level=P.levelAt(s.idols[id].xp),st=P.stages.filter(x=>!x.endless&&x.level<=Math.max(1,level)).at(-1);
  for(const x of P.stages.filter(x=>!x.endless&&x.rank<=st.rank))s.record.clears[x.id]=1;
  const now=Date.UTC(2027,0,1)+day*86400000;
  P.startOffline(s,st.id,now-p.hours*3600000);P.claimOffline(s,now);
  for(let i=0;i<p.wins;i++){
   if(!s.run)P.beginRun(s,cat,st.id);
   if(s.run.reward?.length)P.selectRelic(s,s.run.reward[0]);
   P.selectNode(s,cat,'live',()=>.3);s.battle.winner=0;P.settleBattle(s,cat,now);
  }
  if(s.run)P.endRun(s);
  for(let i=0;i<p.train&&s.money>=P.TRAIN_PRICE&&P.levelAt(s.idols[id].xp)<100;i++)P.train(s,id);
  const lv=P.levelAt(s.idols[id].xp);
  for(const target of [20,50,80,100])if(lv>=target&&!milestones[target])milestones[target]=day;
  if(lv===100)break;
 }
 console.log(p.name,JSON.stringify(milestones));
}
