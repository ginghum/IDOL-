// Fan milestones and promotion work are independent from combat, gacha and existing XP.
import {periods,activityTick} from './activity.js';
export const emptyFanclub=()=>({idolClaims:{},unitClaims:{},job:null,day:null,starts:0,used:[],completed:0});
export const FAN_GOALS=[
 {id:'rookie',name:'期待の新人',goal:500,reward:{money:350}},
 {id:'notice',name:'注目株',goal:2500,reward:{universal:2,medals:1}},
 {id:'popular',name:'人気アイドル',goal:10000,reward:{jewels:25,medals:3}},
 {id:'top',name:'トップアイドル',goal:30000,reward:{universal:5,medals:5}},
 {id:'national',name:'国民的アイドル',goal:100000,reward:{styleTickets:1,medals:10}}
];
export const fanCount=(s,id)=>s.activity?.fans?.[id]||0;
export function idolFanGoals(s,id){
 if(!s.idols[id])return [];
 return FAN_GOALS.map(g=>({...g,value:fanCount(s,id),claimed:!!s.fanclub?.idolClaims?.[id]?.[g.id],ready:fanCount(s,id)>=g.goal&&!s.fanclub?.idolClaims?.[id]?.[g.id]}));
}
function award(s,reward){for(const [key,n] of Object.entries(reward))s[key]=(s[key]||0)+n}
export function claimFanGoal(s,id,key){
 const g=idolFanGoals(s,id).find(x=>x.id===key);if(!g?.ready)throw Error('ファン報酬は未達成または受取済みです');
 s.fanclub??=emptyFanclub();s.fanclub.idolClaims[id]??={};s.fanclub.idolClaims[id][key]=true;award(s,g.reward);return g;
}
export function unitBook(s,cat){
 const groups=new Map();
 for(const c of cat.chars){if(!groups.has(c.unitId))groups.set(c.unitId,{id:c.unitId,name:c.unitName,series:c.series,members:[]});groups.get(c.unitId).members.push(c.id)}
 return [...groups.values()].map(g=>{const owned=g.members.filter(id=>s.idols[id]).length,fans=g.members.reduce((n,id)=>n+fanCount(s,id),0),full=owned===g.members.length;
 const goals=[{key:'collect',name:'全員所属',goal:g.members.length,value:owned,reward:{medals:5}},{key:'fans30k',name:'ユニットファン3万人',goal:30000,value:fans,reward:{jewels:40,medals:4}},{key:'fans100k',name:'ユニットファン10万人',goal:100000,value:fans,reward:{styleTickets:1,universal:5}}].map(t=>({...t,claimed:!!s.fanclub?.unitClaims?.[g.id]?.[t.key],ready:full&&t.value>=t.goal&&!s.fanclub?.unitClaims?.[g.id]?.[t.key]}));
 return {...g,owned,full,fans,goals};});
}
export function claimUnitGoal(s,cat,id,key){
 const t=unitBook(s,cat).find(g=>g.id===id)?.goals.find(x=>x.key===key);if(!t?.ready)throw Error('ユニット報酬は未達成または受取済みです');
 s.fanclub??=emptyFanclub();s.fanclub.unitClaims[id]??={};s.fanclub.unitClaims[id][key]=true;award(s,t.reward);return t;
}
export const PROMOTIONS=[
 {id:'interview',name:'メディア取材',stat:'charm',hours:4,fans:70,money:120,icon:2},
 {id:'radio',name:'ラジオ出演',stat:'vocal',hours:8,fans:140,money:220,icon:0},
 {id:'showcase',name:'ミニステージ',stat:'dance',hours:12,fans:220,money:340,icon:1}
];
export const DAILY_PROMOTIONS=2;
function today(s,now){const day=periods(now).day,fc=s.fanclub||emptyFanclub();return fc.day===day?{day,starts:fc.starts,used:fc.used}:{day,starts:0,used:[]}}
export function promotionStatus(s,now=Date.now()){
 const d=today(s,now),j=s.fanclub?.job;return {...d,left:Math.max(0,DAILY_PROMOTIONS-d.starts),job:j?{...j,remaining:Math.max(0,j.end-now),ready:now>=j.end}:null};
}
export function promotionQuote(s,cat,id,key,levelAt){
 const p=PROMOTIONS.find(x=>x.id===key),c=cat.characters[id],a=s.idols[id];if(!p||!c||!a)throw Error('依頼またはアイドル不明');
 const bonus=1+Math.min(.5,(c.stats[p.stat]||0)/300+levelAt(a.xp)/500);
 return {id,key,name:p.name,hours:p.hours,fans:Math.round(p.fans*bonus),money:p.money};
}
export function startPromotion(s,cat,id,key,levelAt,now=Date.now()){
 const q=promotionQuote(s,cat,id,key,levelAt),d=promotionStatus(s,now);
 if(s.run||s.battle)throw Error('遠征中は依頼を開始できません');
 if(d.job)throw Error('受注中の依頼を受け取ってください');if(!d.left)throw Error('本日の依頼上限です');if(d.used.includes(id))throw Error('同じアイドルは1日1回まで');
 const fc=s.fanclub??=emptyFanclub();fc.day=d.day;fc.starts=d.starts+1;fc.used=[...d.used,id];fc.job={...q,start:now,end:now+q.hours*3600000};return fc.job;
}
export function claimPromotion(s,now=Date.now()){
 const j=promotionStatus(s,now).job;if(!j?.ready||!s.idols[j.id])throw Error('依頼はまだ完了していません');
 s.activity.fans[j.id]=fanCount(s,j.id)+j.fans;activityTick(s,'fans',j.fans,now);s.money+=j.money;s.fanclub.completed++;s.fanclub.job=null;return j;
}
export function fanReady(s,cat){return cat.chars.reduce((n,c)=>n+idolFanGoals(s,c.id).filter(g=>g.ready).length,0)+unitBook(s,cat).reduce((n,g)=>n+g.goals.filter(x=>x.ready).length,0)}
