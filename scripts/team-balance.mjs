import fs from 'node:fs';
import {catalogFrom} from '../src/catalog.js';
import {simulate} from '../src/battle.js';
const read=p=>JSON.parse(fs.readFileSync(new URL('../'+p,import.meta.url)));
const cat=catalogFrom(read('design/roster-jodol.json'),read('design/roster-dandol.json'),read('assets/faces.json'));
let seed=71289;const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2**32);
const ids=cat.chars.map(c=>c.id),N=Number(process.argv[2]||10000);
const report={};
for(const level of [1,50,100]){
 const stats=Object.fromEntries(ids.map(id=>[id,{w:0,n:0,k:0,pos:[0,0,0,0,0]}]));
 for(let i=0;i<N;i++){
  const p=[...ids];for(let j=0;j<10;j++){const k=j+Math.floor(rand()*(p.length-j));[p[j],p[k]]=[p[k],p[j]]}
  const b=simulate(cat,[p.slice(0,5),p.slice(5,10)].map(t=>t.map(id=>({id,level}))),Math.floor(rand()*4294967296));
  for(const [side,team] of b.teams.entries())for(const [pos,a] of team.entries()){const s=stats[a.id];s.n++;s.w+=b.winner===-1?.5:Number(side===b.winner);s.k+=a.wins;s.pos[pos]++}
 }
 const list=ids.map(id=>({id,n:stats[id].n,rate:Math.round(stats[id].w/stats[id].n*1000)/10,ko:Math.round(stats[id].k/stats[id].n*100)/100})).sort((a,b)=>b.rate-a.rate);
 report[level]={matches:N,chars:list};console.log(level,list.slice(0,7),list.slice(-7));
}
if(process.argv[3])fs.writeFileSync(process.argv[3],JSON.stringify(report,null,2)+'\n');
