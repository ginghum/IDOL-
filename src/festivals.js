// Fixed, replayable challenges. Stable IDs and predetermined rivals make each cup comparable.
const THEMES=[
 {key:'solo',title:'ソロコンテスト',size:1,rule:'1人編成',boost:'vocal',effect:'双方の歌唱 +12'},
 {key:'trio',title:'トリオフェス',size:3,rule:'3人・全員異なるユニット',boost:'dance',effect:'双方のダンス +12'},
 {key:'cross',title:'クロスオーバー杯',size:5,rule:'5人・JODOL/DANDOL各2人以上',boost:'charm',effect:'双方の魅力 +12'},
 {key:'allstar',title:'オールスター祭',size:5,rule:'5人・全員異なるユニット',boost:'gauge',effect:'双方の全員がゲージ25%で開始'}
];
export const FESTIVALS=THEMES.flatMap(x=>[0,1,2].map(i=>({...x,id:'festival:'+x.key+':'+(i+1),festival:true,tier:i+1,name:x.title+' '+['BRONZE','SILVER','GOLD'][i],level:[20,50,80][i],rank:[3,8,14][i],nodes:[3,4,5][i],bg:x.key==='solo'?'atrium':'stage'})));
export function festivalReason(s,st,cat){
 if(st.tier>1&&!s.record.festivalClears?.['festival:'+st.key+':'+(st.tier-1)])return '前の級を制覇';
 const chars=s.party.map(id=>cat?.characters[id]);if(chars.length!==st.size||chars.some(c=>!c))return st.rule;
 if(['trio','allstar'].includes(st.key)&&new Set(chars.map(c=>c.unitId)).size!==chars.length)return st.rule;
 if(st.key==='cross'&&['jodol','dandol'].some(k=>chars.filter(c=>c.series===k).length<2))return st.rule;
 return null;
}
function seedOf(str){let h=2166136261;for(const c of str)h=Math.imul(h^c.charCodeAt(0),16777619);return h>>>0}
export function festivalRivals(st,cat,depth=0){
 let seed=seedOf(st.id+':'+depth);const rng=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
 const pool=[...cat.chars];for(let i=pool.length-1;i>0;i--){const j=Math.floor(rng()*(i+1));[pool[i],pool[j]]=[pool[j],pool[i]]}
 const selected=[];
 for(const c of pool){
  if(['trio','allstar'].includes(st.key)&&selected.some(x=>x.unitId===c.unitId))continue;
  if(st.key==='cross'&&selected.filter(x=>x.series===c.series).length>=3)continue;
  selected.push(c);if(selected.length===st.size)break;
 }
 return selected.map(c=>({id:c.id,level:Math.min(100,st.level+depth),song:c.signatureSongId,songLv:Math.min(20,1+Math.floor(st.level/10)+depth)}));
}
export function festivalReward(st){return {jewels:60*st.tier,medals:5*st.tier,styleTickets:st.tier===3?1:0}}
