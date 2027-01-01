import fs from 'node:fs';
import {catalogFrom} from '../src/catalog.js';
import * as P from '../src/progression.js';
import {TOURS} from '../src/tour.js';
import {step,chooseCPU} from '../src/battle.js';
const read=p=>JSON.parse(fs.readFileSync(new URL('../'+p,import.meta.url)));
const cat=catalogFrom(read('design/roster-jodol.json'),read('design/roster-dandol.json'));
const rng=seed=>()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2**32),samples=Number(process.argv[2]||200);
for(const st of TOURS){let clears=0,battles=0,wins=0;
 for(let i=0;i<samples;i++){const random=rng(i*31991+st.tier),s=P.freshSave();P.startGame(s,cat,cat.chars[i%108].id,random);const pool=[...cat.chars];for(let j=pool.length-1;j>0;j--){const k=Math.floor(random()*(j+1));[pool[j],pool[k]]=[pool[k],pool[j]];}const roster=pool.slice(0,st.nodes*5);for(const c of roster){if(!s.idols[c.id])P.addIdol(s,cat,c.id);s.idols[c.id].xp=P.xpAt(st.level);if(!s.songs[c.signatureSongId])P.addSong(s,cat,c.signatureSongId);s.idols[c.id].song=c.signatureSongId;s.songs[c.signatureSongId].xp=50*(Math.floor(st.level/8)-1)**2;}
 for(const x of P.stages.filter(x=>!x.endless))s.record.clears[x.id]=1;if(st.tier>1)s.record.tourClears['tour:'+(st.tier-1)]=1;
 for(let n=1;n<=st.nodes;n++)s.presets[n]=roster.slice((n-1)*5,n*5).map(c=>c.id);
 P.beginTour(s,cat,st.id,Array.from({length:st.nodes},(_,i)=>i+1));while(s.run){if(s.run.reward?.length)P.selectRelic(s,s.run.reward[0]);P.selectNode(s,cat,'live',random);while(s.battle.winner===null)step(s.battle,cat,chooseCPU(s.battle,cat));const r=P.settleBattle(s,cat);battles++;if(r.win)wins++;if(r.ended){if(r.win)clears++;break;}}
 }console.log(st.id,'clear',Math.round(1000*clears/samples)/10+'%','battle',Math.round(1000*wins/battles)/10+'%');}
