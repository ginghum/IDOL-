import fs from 'node:fs';
import {catalogFrom} from '../src/catalog.js';
import {simulate} from '../src/battle.js';
const read=p=>JSON.parse(fs.readFileSync(new URL('../'+p,import.meta.url)));
const cat=catalogFrom(read('design/roster-jodol.json'),read('design/roster-dandol.json'),read('assets/faces.json'));
const reps=Number(process.argv[2]||4),levels=[1,50,100],results={};
for(const lv of levels){
 const stats=Object.fromEntries(cat.chars.map(c=>[c.id,{w:0,n:0}]));let total=0;
 for(let i=0;i<cat.chars.length;i++)for(let j=i+1;j<cat.chars.length;j++)for(let k=0;k<reps;k++){
  const a=cat.chars[i].id,d=cat.chars[j].id,ids=k%2?[d,a]:[a,d],seed=(Math.imul(i+1,1664525)+Math.imul(j+1,7334147)+Math.imul(k+1,1013904223))>>>0;
  const b=simulate(cat,ids.map(id=>[{id,level:lv}]),seed);if(b.winner>=0)stats[ids[b.winner]].w++;else for(const id of ids)stats[id].w+=.5;for(const x of ids)stats[x].n++;total++;
 }
 const list=cat.chars.map(c=>({id:c.id,name:c.shortName,unit:c.unitName,rate:Math.round(stats[c.id].w/stats[c.id].n*1000)/10})).sort((a,b)=>b.rate-a.rate);
 results[lv]={total,chars:list};console.log('Lv',lv,total,'top',list.slice(0,8).map(c=>c.id+' '+c.rate).join(' / '),'bottom',list.slice(-8).map(c=>c.id+' '+c.rate).join(' / '));
}
if(process.argv[3])fs.writeFileSync(process.argv[3],JSON.stringify(results,null,2)+'\n');
