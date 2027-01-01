import fs from 'node:fs';
import {catalogFrom} from '../src/catalog.js';
import * as P from '../src/progression.js';
import {FESTIVALS,festivalRivals} from '../src/festivals.js';
import {step,chooseCPU} from '../src/battle.js';
const read=p=>JSON.parse(fs.readFileSync(new URL('../'+p,import.meta.url)));
const cat=catalogFrom(read('design/roster-jodol.json'),read('design/roster-dandol.json'));
const seeded=seed=>()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2**32);
const samples=Number(process.argv[2]||80);
for(const st of FESTIVALS){
 let clear=0,battles=0,wins=0;
 for(let i=0;i<samples;i++){
  const rng=seeded(i*31991+st.tier*5+9),s=P.freshSave();P.startGame(s,cat,cat.chars[i%108].id,rng);
  // Vary player roster; keep legal constraints, comparable recommended levels.
  const ids=festivalRivals({...st,id:st.id+':player:'+i},cat).map(x=>x.id);
  for(const id of ids){P.addIdol(s,cat,id);s.idols[id].xp=P.xpAt(st.level);const song=cat.characters[id].signatureSongId;s.idols[id].song=song;s.songs[song]??={xp:0};s.songs[song].xp=50*(Math.max(1,Math.floor(st.level/10))-1)**2;}
  P.setParty(s,cat,ids);
  for(const x of P.stages.filter(x=>x.rank<st.rank))s.record.clears[x.id]=1;
  if(st.tier>1)s.record.festivalClears['festival:'+st.key+':'+(st.tier-1)]=1;
  P.beginRun(s,cat,st.id);
  while(s.run){if(s.run.reward?.length)P.selectRelic(s,s.run.reward[0]);P.selectNode(s,cat,'live',rng);while(s.battle.winner===null)step(s.battle,cat,chooseCPU(s.battle,cat));const r=P.settleBattle(s,cat);battles++;if(r.win)wins++;if(r.ended){if(r.win)clear++;break;}}
 }
 console.log(st.id,st.level,'clear',Math.round(1000*clear/samples)/10+'%','battle',Math.round(1000*wins/battles)/10+'%');
}
