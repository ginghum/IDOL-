// Individual development goals and background lessons. No new dialogue.
export const IDOL_GOALS=[
 {id:'debut',name:'ステージ経験',level:10,mastery:5,fans:0,reward:{money:800,universal:1}},
 {id:'growth',name:'成長の証',level:30,mastery:30,fans:500,reward:{medals:2,universal:2}},
 {id:'star',name:'スターへの道',level:60,mastery:100,fans:2500,reward:{medals:3,universal:3}},
 {id:'complete',name:'夢の到達点',level:100,mastery:200,fans:10000,reward:{medals:5,universal:5,styleTickets:1}}
];
export function idolGoals(s,id,levelAt){
 const a=s.idols[id];if(!a)return [];
 return IDOL_GOALS.map(g=>{const level=levelAt(a.xp),mastery=a.mastery||0,fans=s.activity?.fans?.[id]||0,claimed=!!s.development?.claims?.[id]?.[g.id];return {...g,progress:{level,mastery,fans},claimed,ready:!claimed&&level>=g.level&&mastery>=g.mastery&&fans>=g.fans}});
}
export function claimIdolGoal(s,id,key,levelAt){
 const g=idolGoals(s,id,levelAt).find(x=>x.id===key);if(!g?.ready)throw Error('育成目標は未達成です');
 s.development??={claims:{},lessons:{}};s.development.claims??={};s.development.claims[id]??={};s.development.claims[id][key]=true;
 for(const [k,v] of Object.entries(g.reward))s[k]=(s[k]||0)+v;return g;
}
export const LESSON_DURATION=8*60*60*1000,LESSON_PRICE=400;
export function lessonSlots(s){return s.levels.office>=7?2:s.levels.office>=3?1:0}
export function lessonEligible(s,id,levelAt){
 const a=s.idols[id];if(!a||s.party.includes(id)||s.run?.party?.includes(id)||s.run?.tourTeams?.flat().includes(id))return false;
 const highest=Math.max(1,...Object.values(s.idols).map(x=>levelAt(x.xp)));
 return levelAt(a.xp)<Math.max(15,highest-10)&&levelAt(a.xp)<100;
}
export function startLesson(s,id,slot,levelAt,now=Date.now()){
 if(!Number.isInteger(slot)||slot<1||slot>lessonSlots(s))throw Error('研修枠が未解放です');
 if(!lessonEligible(s,id,levelAt))throw Error('編成外の育成対象を選んでください');
 const d=s.development??={claims:{},lessons:{}};d.lessons??={};if(d.lessons[slot]||Object.values(d.lessons).some(x=>x.id===id))throw Error('研修中です');
 if(s.money<LESSON_PRICE)throw Error('マネー不足');s.money-=LESSON_PRICE;
 d.lessons[slot]={id,start:now,duration:LESSON_DURATION,xp:Math.round(900*(1+.05*(s.levels.studio-1)))};
}
export function lessonPreview(s,slot,now=Date.now()){
 const x=s.development?.lessons?.[slot];if(!x)return null;return {...x,remaining:Math.max(0,x.start+x.duration-now),ready:now>=x.start+x.duration};
}
export function claimLesson(s,slot,xpCap,now=Date.now()){
 const x=lessonPreview(s,slot,now);if(!x?.ready||!s.idols[x.id])throw Error('研修はまだ終わっていません');const a=s.idols[x.id];const actual=Math.min(x.xp,Math.max(0,xpCap-a.xp));a.xp+=actual;delete s.development.lessons[slot];return {id:x.id,xp:actual};
}
export function cancelLesson(s,slot){if(!s.development?.lessons?.[slot])throw Error('研修中ではありません');delete s.development.lessons[slot];}
