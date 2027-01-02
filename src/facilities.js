// New facilities start at level 1 (no bonus); every upgrade adds one bonus step.
export const FACILITIES=[
 {id:'studio',name:'レッスンスタジオ',icon:3,description:'獲得経験値 +5% / Lv',base:1200},
 {id:'office',name:'マネジメント室',icon:0,description:'周回経験値 +4% / Lv',base:1200},
 {id:'recording',name:'レコーディング室',art:0,description:'ライブ楽曲EXP +1 / Lv',base:1800},
 {id:'lounge',name:'ファン交流サロン',art:1,description:'ライブの獲得ファン +4% / Lv',base:1800},
 {id:'rehearsal',name:'リハーサル室',art:2,description:'ライブEXP +2% / Lv',base:1800},
 {id:'workshop',name:'衣装・装備工房',art:3,description:'アクセサリー価格 −2% / Lv',base:2200},
 {id:'publicity',name:'広報スタジオ',art:4,description:'ライブマネー +3% / Lv',base:1800},
 {id:'refresh',name:'リフレッシュ室',art:5,description:'遠征勝利後のコンディション回復 +1% / Lv',base:1800}
];
export const initialFacilities=()=>Object.fromEntries(FACILITIES.map(f=>[f.id,1]));
export const facilityLevel=(s,id)=>s.levels[id]??1;
export const facilitySteps=(s,id)=>facilityLevel(s,id)-1;
export function facilityCost(s,id){const f=FACILITIES.find(f=>f.id===id);if(!f)throw Error('施設なし');return f.base*facilityLevel(s,id)**2;}
export const accessoryCost=(s,item)=>Math.round(item.cost*(1-.02*facilitySteps(s,'workshop')));
