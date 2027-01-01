// Endgame records are independent of the historic "peak" (which counted support nodes).
export const ENDLESS=[
 {id:'infinity:bronze',name:'無限ライブ・BRONZE',level:25,nodes:0,bg:'stage',rank:5,endless:true,tier:1},
 {id:'infinity:silver',name:'無限ライブ・SILVER',level:55,nodes:0,bg:'stage',rank:11,endless:true,tier:2},
 {id:'infinity',name:'IDOL∞ 無限ライブ',level:100,nodes:0,bg:'stage',rank:21,endless:true,tier:3}
];
export const isEndless=st=>!!st&&(st.endless||ENDLESS.some(x=>x.id===st.id));
export const endlessTier=st=>ENDLESS.find(x=>x.id===st?.id)||st;
export const isBoss=r=>((r?.cleared||0)+1)%5===0;
export const ENDLESS_GOALS=[5,10,20,30,50,75,100];
export function endlessRecord(s,id){return s.record.endlessBest?.[id]||0}
export function endlessMonthly(s,id,now=Date.now()){const month=new Date(now+9*3600000).toISOString().slice(0,7);return s.record.endlessMonthly?.[month]?.[id]||0}
export function enemyGrowth(st,wins,boss){
 const z=Math.max(0,wins),tier=endlessTier(st).tier||1;
 // The displayed player level never exceeds 100. Gear represents increasing live pressure.
 const raw=st.level+Math.floor(z*.65)+(boss?3:0);
 const level=Math.min(100,raw);
 const pressure=Math.min(80,Math.floor(z/3)*2+Math.max(0,raw-100)+(boss?6:0));
 const songLv=Math.min(20,1+Math.floor(z/4)+(tier-1)*2+(boss?1:0));
 const hp=boss?1:Math.min(1,.86+Math.floor(z/10)*.02);
 return {level,pressure,songLv,hp,boss};
}
export function recordEndless(s,st,wins,now=Date.now()){
 s.record.endlessBest??={};s.record.endlessRewards??={};s.record.endlessMonthly??={};
 const month=new Date(now+9*3600000).toISOString().slice(0,7);
 s.record.endlessMonthly[month]??={};
 s.record.endlessBest[st.id]=Math.max(endlessRecord(s,st.id),wins);
 s.record.endlessMonthly[month][st.id]=Math.max(endlessMonthly(s,st.id,now),wins);
 const earned=[];
 for(const goal of ENDLESS_GOALS){
  const key=st.id+':'+goal;if(wins<goal||s.record.endlessRewards[key])continue;
  s.record.endlessRewards[key]=true;
  const medals=goal>=50?12:goal>=20?8:4;
  const tickets=goal===10||goal===30||goal===75?1:0;
  const jewels=goal===5?30:goal===20?60:0;
  s.medals+=medals;s.jewels+=jewels;s.styleTickets=(s.styleTickets||0)+tickets;
  earned.push({goal,medals,tickets,jewels});
 }
 return earned;
}
