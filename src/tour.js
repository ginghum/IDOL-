// Relay tours use completely separate teams at every stage; preset arrays are snapshotted.
export const TOURS=[
 {id:'tour:1',name:'グランドツアー I',tier:1,tour:true,rank:11,level:50,nodes:2,bg:'city'},
 {id:'tour:2',name:'グランドツアー II',tier:2,tour:true,rank:16,level:75,nodes:3,bg:'city'},
 {id:'tour:3',name:'グランドツアー FINAL',tier:3,tour:true,rank:21,level:100,nodes:4,bg:'stage'}
];
export function tourReason(s,st){
 if(st.tier>1&&!s.record.tourClears?.['tour:'+(st.tier-1)])return '前のツアーを制覇';
 if(Object.keys(s.idols).length<st.nodes*5)return '所属アイドル '+st.nodes*5+'人必要';
 return null;
}
export function tourTeams(s,cat,st,slots){
 if(!Array.isArray(slots)||slots.length!==st.nodes||new Set(slots).size!==slots.length||slots.some(n=>!Number.isInteger(n)||n<1||n>6))throw Error('異なる編成枠を選択してください');
 const teams=slots.map(n=>s.presets?.[n]);
 if(teams.some(t=>!Array.isArray(t)||t.length!==5))throw Error('各編成枠に5人を登録してください');
 const ids=teams.flat();
 if(new Set(ids).size!==ids.length)throw Error('ツアーでは同じアイドルを再使用できません');
 if(ids.some(id=>!cat.characters[id]||!s.idols[id]))throw Error('未所持アイドルが含まれています');
 if(Object.values(s.development?.lessons||{}).some(l=>ids.includes(l.id)))throw Error('研修中のアイドルが含まれています');
 return teams.map(t=>[...t]);
}
export function tourReward(st){return {jewels:100*st.tier,medals:10*st.tier,styleTickets:st.tier===3?2:1}}
