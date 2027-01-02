import {clamp,createBattle,simulate} from './battle.js';
import {emptyActivity,activityTick,awardFans} from './activity.js';
import {ENDLESS,isEndless,endlessTier,isBoss,enemyGrowth,recordEndless} from './endgame.js';
import {emptyCostumes} from './costumes.js';
import {emptyFanclub} from './fanclub.js';
import {TOURS,tourReason,tourTeams,tourReward} from './tour.js';
import {FESTIVALS,festivalReason,festivalRivals,festivalReward} from './festivals.js';
import {FACILITIES,initialFacilities,facilityLevel,facilitySteps,facilityCost,accessoryCost} from './facilities.js';
export const SAVE_VERSION=14,MAX_LEVEL=100,MAX_SONG_LEVEL=20;
export const XP_CAP=7200000,SCOUT_PRICE=300,SONG_PRICE=180,TRAIN_PRICE=450,TRAIN_XP=192;
// Preserve the old early-game curve through Lv.10; progressively widen the
// later thresholds to triple the total EXP required at Lv.100.
const LEGACY_XP_CAP=1200000;
const legacyXpAt=l=>Math.round(LEGACY_XP_CAP*Math.pow((clamp(l,1,MAX_LEVEL)-1)/99,2.4));
const progressiveXpAt=l=>{
 const lv=clamp(l,1,MAX_LEVEL),t=(lv-1)/99,late=Math.max(0,(lv-10)/90);
 return Math.round(LEGACY_XP_CAP*Math.pow(t,2.4)*(1+2*late*late));
};
export const xpAt=l=>2*progressiveXpAt(l);
function levelAtWith(xp,threshold){let lo=1,hi=MAX_LEVEL;while(lo<hi){const mid=Math.ceil((lo+hi)/2);if(threshold(mid)<=xp)lo=mid;else hi=mid-1}return lo;}
export const levelAt=xp=>levelAtWith(xp,xpAt);
// Interpolate between the old and new thresholds, retaining the earned level
// and the fraction of progress toward the next one (within one EXP of rounding).
function migrateIdolXp(xp){
 const lv=levelAtWith(xp,legacyXpAt);if(lv===MAX_LEVEL)return progressiveXpAt(MAX_LEVEL);
 const old=legacyXpAt(lv),oldNext=legacyXpAt(lv+1),next=progressiveXpAt(lv),nextLevel=progressiveXpAt(lv+1);
 return Math.min(nextLevel-1,next+Math.floor((xp-old)*(nextLevel-next)/(oldNext-old)));
}
const dateKey=now=>new Date(now+9*3600000).toISOString().slice(0,10);
const unique=(arr)=>[...new Set(arr)];
export function freshSave(now=Date.now()){return {schemaVersion:SAVE_VERSION,catalogVersion:'1.5.4',id:globalThis.crypto?.randomUUID?.()||'save-'+now,createdAt:now,updatedAt:now,started:false,money:1000,jewels:180,medals:0,universal:0,styleTickets:0,costumes:emptyCostumes(),development:{claims:{},lessons:{}},idols:{},songs:{},accessories:{},bonds:{},activity:emptyActivity(),fanclub:emptyFanclub(),scoutHistory:[],guideClaimed:false,party:[],presets:{},favorite:null,levels:initialFacilities(),record:{wins:0,losses:0,clears:{},eventClears:{},unitClears:{},festivalClears:{},tourClears:{},cappedClears:{},peak:0,endlessBest:{},endlessRewards:{},endlessMonthly:{},draws:0,songDraws:0},daily:{date:dateKey(now),rewardedWins:0},offline:null,run:null,battle:null,settings:{speed:1,auto:false}}}
const objectMap=x=>!!x&&typeof x==='object'&&!Array.isArray(x);
const nonnegative=x=>Number.isFinite(x)&&x>=0;
export function validateSave(x){
 if(!x||typeof x!=='object'||!Number.isInteger(x.schemaVersion)||x.schemaVersion<1||x.schemaVersion>SAVE_VERSION)throw Error('セーブ形式またはバージョンが不明です');
 if(x.schemaVersion>=5&&(!Number.isFinite(x.styleTickets)||x.styleTickets<0))throw Error('衣装チケットが不正です');
 if(typeof x.id!=='string'||!x.id||!objectMap(x.idols)||!objectMap(x.songs)||!Array.isArray(x.party)||!objectMap(x.record)||!objectMap(x.daily)||!objectMap(x.levels))throw Error('セーブの必須データがありません');
 for(const key of ['money','jewels','medals','universal'])if(!Number.isFinite(x[key])||x[key]<0)throw Error('所持資産が不正です');
 for(const v of Object.values(x.idols)){if(!v||!Number.isFinite(v.xp)||v.xp<0||!Number.isFinite(v.shards)||v.shards<0)throw Error('育成データが不正です')}
 for(const v of Object.values(x.songs))if(!v||!Number.isFinite(v.xp)||v.xp<0)throw Error('楽曲データが不正です');
 if(x.party.length>5||new Set(x.party).size!==x.party.length||x.party.some(id=>typeof id!=='string'||!x.idols[id])||(x.started&&x.party.length===0))throw Error('編成データが不正です');
 for(const k of ['office','studio'])if(!Number.isInteger(x.levels[k])||x.levels[k]<1||x.levels[k]>10)throw Error('施設データが不正です');
 if(!objectMap(x.record.clears)||!nonnegative(x.record.wins)||!nonnegative(x.record.losses))throw Error('戦績データが不正です');
 if(x.schemaVersion>=9){
  if(!objectMap(x.activity)||!objectMap(x.activity.fans)||!objectMap(x.activity.claims)||!objectMap(x.activity.periods)||!objectMap(x.activity.titles)||Object.values(x.activity.fans).some(v=>!nonnegative(v)))throw Error('ファン活動データが不正です');
  if(!objectMap(x.fanclub)||!objectMap(x.fanclub.idolClaims)||!objectMap(x.fanclub.unitClaims)||!Array.isArray(x.fanclub.used)||!nonnegative(x.fanclub.starts)||!nonnegative(x.fanclub.completed))throw Error('広報データが不正です');
  if(!objectMap(x.development)||!objectMap(x.development.claims)||!objectMap(x.development.lessons)||!objectMap(x.costumes)||!objectMap(x.costumes.owned)||!objectMap(x.costumes.equipped)||!objectMap(x.costumes.pity)||!Array.isArray(x.scoutHistory)||!objectMap(x.presets)||typeof x.guideClaimed!=='boolean')throw Error('拡張データが不正です');
  if(!objectMap(x.record.tourClears)||!objectMap(x.record.festivalClears)||!objectMap(x.record.endlessBest)||!objectMap(x.record.endlessMonthly)||!objectMap(x.record.endlessRewards)||!objectMap(x.record.unitClears))throw Error('大会記録が不正です');
 }
 if(x.pendingShards!==undefined&&(!objectMap(x.pendingShards)||Object.values(x.pendingShards).some(v=>!Number.isSafeInteger(v)||v<0)))throw Error('未所属アイドルの欠片データが不正です');
 if(x.run&&(!objectMap(x.run)||!Array.isArray(x.run.party)||!x.run.party.length||x.run.party.some(id=>!x.idols[id])||!nonnegative(x.run.depth)||!nonnegative(x.run.cleared)))throw Error('遠征データが不正です');
 if(x.schemaVersion>=12&&(!objectMap(x.record.cappedClears)||Object.values(x.record.cappedClears).some(v=>!nonnegative(v))||FACILITIES.some(f=>!Number.isInteger(x.levels[f.id])||x.levels[f.id]<1||x.levels[f.id]>10)))throw Error('追加施設・大会データが不正です');
 if(x.schemaVersion>=11&&x.battle?.version===3)throw Error('旧リアルタイムライブは移行が必要です');
 if(x.battle&&(!x.run||!Array.isArray(x.battle.teams)||x.battle.teams.length!==2||x.battle.teams.some(t=>!Array.isArray(t)||!t.length||t.length>5)))throw Error('対戦データが不正です');
 return x;
}
// v1.2 battles kept the same roster, duel order and effect state, but used
// different HP scaling and a spatial clock. Resume the same match in the
// original command engine; do not reroll opponents, restart the route, or pay rewards.
export function restoreTurnBattle(b){
 if(!b||b.version!==3)return b;
 if(!Array.isArray(b.index)||b.index.length!==2||b.index.some((n,s)=>!Number.isInteger(n)||n<0||n>b.teams[s].length||(b.winner===null&&n===b.teams[s].length)))throw Error('リアルタイムライブの編成位置が不正です');
 const convert=p=>{
  if(!p||!Number.isFinite(p.hp)||!Number.isFinite(p.maxHp)||p.maxHp<=0||p.hp<0||p.hp>p.maxHp||!Number.isFinite(p.stats?.stamina)||!Number.isFinite(p.stats?.mental)||!Number.isFinite(p.gauge))throw Error('リアルタイムライブのコンディションが不正です');
  const oldMax=Math.round(260+1.5*p.stats.stamina+.4*p.stats.mental);
  p.hp=p.hp===0?0:clamp(Math.round(p.hp/p.maxHp*oldMax),1,oldMax);p.maxHp=oldMax;
  p.gauge=clamp(p.gauge,0,100);p.diverse??=[];return p;
 };
 for(const team of b.teams)for(const p of team)convert(p);
 if(Array.isArray(b.last))b.last=b.last.map((p,s)=>p?(b.teams[s].find(a=>a.id===p.id)||convert(p)):null);
 b.version=2;b.turn=b.turn===1?0:1;b.turnCount=0;delete b.field;delete b.actionResult;
 b.logs??=[];b.logs.push('ライブを以前のターン制に復帰しました。');if(b.logs.length>100)b.logs.shift();
 return b;
}
export function migrateSave(x){
 const next=validateSave(structuredClone(x));
 if(next.schemaVersion===1){next.accessories??={};next.bonds??={};next.record.eventClears??={};next.schemaVersion=2;next.catalogVersion='0.2';}
 if(next.schemaVersion===2){next.activity??=emptyActivity();next.record.unitClears??={};next.schemaVersion=3;next.catalogVersion='0.3';}
 if(next.schemaVersion===3){next.presets??={};next.schemaVersion=4;next.catalogVersion='0.5';}
 if(next.schemaVersion===4){next.styleTickets??=0;next.costumes??=emptyCostumes();next.development??={claims:{},lessons:{}};next.record.endlessBest??={};next.record.endlessRewards??={};next.record.endlessMonthly??={};next.schemaVersion=5;next.catalogVersion='0.6';}
 if(next.schemaVersion===5){next.record.festivalClears??={};next.schemaVersion=6;next.catalogVersion='0.7';}
 if(next.schemaVersion===6){next.fanclub??=emptyFanclub();next.schemaVersion=7;next.catalogVersion='0.8';}
 if(next.schemaVersion===7){next.record.tourClears??={};next.scoutHistory??=[];next.schemaVersion=8;next.catalogVersion='0.9';}
 if(next.schemaVersion===8){next.guideClaimed??=false;next.schemaVersion=9;next.catalogVersion='1.0';}
 if(next.schemaVersion===9||next.schemaVersion===10){restoreTurnBattle(next.battle);next.schemaVersion=11;next.catalogVersion='1.3';}
 if(next.schemaVersion===11){next.levels={...initialFacilities(),...next.levels};next.record.cappedClears??={};next.schemaVersion=12;next.catalogVersion='1.5';}
 if(next.schemaVersion===12){for(const a of Object.values(next.idols))a.xp=migrateIdolXp(a.xp);next.schemaVersion=13;next.catalogVersion='1.5.3';}
 if(next.schemaVersion===13){for(const a of Object.values(next.idols))a.xp=Math.min(XP_CAP,a.xp*2);next.schemaVersion=14;next.catalogVersion='1.5.4';}
 validateSave(next);return next;
}
const pick=(a,rng)=>a[Math.min(a.length-1,Math.floor(rng()*a.length))];
const shuffle=(a,rng)=>{a=[...a];for(let i=a.length-1;i>0;i--){const j=Math.floor(rng()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a;};
export function addIdol(s,cat,id,now=Date.now()){
 const c=cat.characters[id];if(!c)throw Error('キャラクター不明');
 if(s.idols[id]){const own=s.idols[id];if(levelAt(own.xp)===100&&own.talent>=5){s.universal+=5;return {id,duplicate:true,universal:5}}own.shards+=10;return {id,duplicate:true,shards:10}}
 s.idols[id]={xp:0,shards:s.pendingShards?.[id]||0,talent:0,song:null,obtainedAt:now,mastery:0,accessory:null};
 if(s.pendingShards)delete s.pendingShards[id];
 return {id,duplicate:false};
}
export const SONG_TRAIN_PRICE=600,SONG_TRAIN_XP=100;
export function trainSong(s,id,n=1){if(!s.songs[id]||![1,10].includes(n))throw Error('楽曲未所持または回数不正');if(s.run||s.battle)throw Error('遠征中は楽曲を強化できません');if(songLevel(s.songs[id].xp)>=MAX_SONG_LEVEL)throw Error('最大レベルです');const remaining=50*(MAX_SONG_LEVEL-1)**2-s.songs[id].xp,actual=Math.min(n,Math.ceil(remaining/SONG_TRAIN_XP));if(s.money<SONG_TRAIN_PRICE*actual)throw Error('マネー不足');s.money-=SONG_TRAIN_PRICE*actual;s.songs[id].xp=Math.min(50*(MAX_SONG_LEVEL-1)**2,s.songs[id].xp+SONG_TRAIN_XP*actual);}
export function addSong(s,cat,id,now=Date.now()){
 if(!cat.songMap[id])throw Error('楽曲不明');
 if(s.songs[id]){let x=s.songs[id];if(songLevel(x.xp)>=MAX_SONG_LEVEL){s.medals+=5;return {id,duplicate:true,medals:5}}x.xp+=100;return {id,duplicate:true,xp:100}}
 s.songs[id]={xp:0,obtainedAt:now};return {id,duplicate:false};
}
export const songLevel=x=>clamp(1+Math.floor(Math.sqrt(Math.max(0,x)/50)),1,MAX_SONG_LEVEL);
export function startGame(s,cat,id,rng=Math.random){
 if(s.started)throw Error('既に開始しています');
 const c=cat.characters[id];if(!c)throw Error('選択できないアイドル');
 const ids=[id,...shuffle(cat.chars.filter(x=>x.series===c.series&&x.id!==id).map(x=>x.id),rng).slice(0,4)];
 for(const x of ids){addIdol(s,cat,x);const song=cat.characters[x].signatureSongId;addSong(s,cat,song);s.idols[x].song=song}
 s.favorite=id;s.party=ids;s.started=true;return ids;
}
export function draw(s,cat,{series,type,n=1},rng=Math.random){
 if(!['jodol','dandol'].includes(series)||!['idol','song'].includes(type)||![1,10].includes(n))throw Error('抽選条件不正');
 const price=(type==='idol'?SCOUT_PRICE:SONG_PRICE)*n;if(s.jewels<price)throw Error('ジュエル不足');
 const pool=(type==='idol'?cat.chars:cat.songs).filter(x=>x.series===series&&(type==='song'||x.variant==='standard'));if(!pool.length)throw Error('プール未設定');
 s.jewels-=price;const results=[];
 for(let i=0;i<n;i++){const id=pick(pool,rng).id;results.push(type==='idol'?addIdol(s,cat,id):addSong(s,cat,id));}
 if(type==='idol')s.record.draws+=n;else s.record.songDraws+=n;
 s.scoutHistory??=[];s.scoutHistory.unshift({at:Date.now(),type,series,n,price,results:structuredClone(results)});s.scoutHistory=s.scoutHistory.slice(0,30);
 return results;
}
export function exchange(s,cat,type,id){
 if(!['idol','song'].includes(type)||!(type==='idol'?cat.characters[id]:cat.songMap[id]))throw Error('交換対象不明');const fee=type==='idol'?120:80;if(s.medals<fee)throw Error('メダル不足');
 const owned=type==='idol'?s.idols:s.songs;if(owned[id])throw Error('未所持のみ交換できます');s.medals-=fee;
 return type==='idol'?addIdol(s,cat,id):addSong(s,cat,id);
}
export function setParty(s,cat,ids){
 if(!Array.isArray(ids)||ids.length<1||ids.length>5||unique(ids).length!==ids.length||ids.some(x=>!s.idols[x]||!cat.characters[x]))throw Error('編成が不正です');
 if(s.run||s.battle)throw Error('ライブ進行中は編成変更できません');if(Object.values(s.development?.lessons||{}).some(l=>ids.includes(l.id)))throw Error('研修中のアイドルは編成できません');s.party=[...ids];
}
export const PRESET_SLOTS=6;
const slotKey=slot=>{if(!Number.isInteger(slot)||slot<1||slot>PRESET_SLOTS)throw Error('編成枠が不正です');return String(slot)};
export function savePreset(s,cat,slot){const k=slotKey(slot);if(!s.party.length||s.party.some(id=>!cat.characters[id]||!s.idols[id]))throw Error('編成が不正です');s.presets??={};s.presets[k]=[...s.party];}
export function loadPreset(s,cat,slot){const k=slotKey(slot),ids=s.presets?.[k];if(!ids?.length)throw Error('未登録の編成です');setParty(s,cat,ids)}
export function clearPreset(s,slot){const k=slotKey(slot);if(s.presets)delete s.presets[k];}
export function equip(s,cat,id,songId){if(!s.idols[id]||!s.songs[songId]||!cat.songMap[songId])throw Error('未所持');if(s.run||s.battle)throw Error('ライブ中は変更不可');s.idols[id].song=songId;}
export function trainQuote(s,id,amount=1){
 const a=s.idols[id];if(!a||![1,10,100,'max','next'].includes(amount))throw Error('特訓条件不正');
 const step=Math.round(TRAIN_XP*(1+.05*(s.levels.studio-1))),remaining=Math.max(0,XP_CAP-a.xp),cap=Math.ceil(remaining/step),afford=Math.floor(s.money/TRAIN_PRICE);
 const requested=amount==='max'?afford:amount==='next'?Math.ceil(Math.max(0,xpAt(Math.min(100,levelAt(a.xp)+1))-a.xp)/step):amount;
 const count=Math.min(cap,requested),xp=Math.min(remaining,count*step),cost=count*TRAIN_PRICE;
 return {count,xp,cost,level:levelAt(a.xp+xp),available:count>0&&count<=afford&&!s.run&&!s.battle};
}
export function train(s,id,amount=1){
 const q=trainQuote(s,id,amount);if(s.run||s.battle)throw Error('遠征中は特訓できません');if(!q.count)throw Error('最大レベルまたはマネー不足');if(!q.available)throw Error('マネー不足');
 s.money-=q.cost;activityTick(s,'train',q.count);s.idols[id].xp+=q.xp;return q;
}
export function awaken(s,id){if(s.run||s.battle)throw Error('遠征中は才能開花できません');const a=s.idols[id];if(!a||a.talent>=5)throw Error('これ以上開花できません');const cost=15+5*a.talent;const use=Math.min(a.shards,cost);if(s.universal<cost-use)throw Error('才能の欠片不足');a.shards-=use;s.universal-=cost-use;a.talent++;}
export function levelFacility(s,key){
 const price=facilityCost(s,key),lv=facilityLevel(s,key);if(lv>=10)throw Error('最大レベル');if(s.money<price)throw Error('マネー不足');s.money-=price;s.levels[key]=lv+1;
}
export const ACCESSORIES=[
 {id:'microphone',name:'ステージマイク',stat:'vocal',value:8,cost:5000,icon:0},
 {id:'sneaker',name:'ダンススニーカー',stat:'dance',value:8,cost:5000,icon:1},
 {id:'headphones',name:'モニターイヤホン',stat:'technique',value:8,cost:5000,icon:2},
 {id:'ribbon',name:'スターリボン',stat:'charm',value:8,cost:5000,icon:3},
 {id:'bracelet',name:'お守りブレスレット',stat:'mental',value:8,cost:5000,icon:4},
 {id:'pendant',name:'スタミナペンダント',stat:'stamina',value:8,cost:5000,icon:5},
 {id:'star',name:'星のブローチ',stat:'charm',value:15,cost:25000,icon:6},
 {id:'ring',name:'双星リング',stat:'technique',value:15,cost:25000,icon:7},
 {id:'wristband',name:'リストバンド',stat:'stamina',value:15,cost:25000,icon:8},
 {id:'monitor',name:'プロモニター',stat:'vocal',value:15,cost:25000,icon:9},
 {id:'medallion',name:'栄誉のメダル',stat:'mental',value:15,cost:25000,icon:10},
 {id:'charm',name:'スターキーチェーン',stat:'dance',value:15,cost:25000,icon:11},
 {id:'crystal-mic',name:'クリスタルマイク',stat:'vocal',value:25,cost:150000,art:0},
 {id:'star-shoes',name:'スターダンスシューズ',stat:'dance',value:25,cost:150000,art:1},
 {id:'royal-tiara',name:'ロイヤルティアラ',stat:'charm',value:25,cost:150000,art:2},
 {id:'premium-monitor',name:'プレミアムイヤーモニター',stat:'technique',value:25,cost:150000,art:3},
 {id:'moon-charm',name:'月光のお守り',stat:'mental',value:25,cost:150000,art:4},
 {id:'sun-bangle',name:'太陽の腕輪',stat:'stamina',value:25,cost:150000,art:5}
];
export function buyAccessory(s,id){const item=ACCESSORIES.find(x=>x.id===id);if(!item)throw Error('商品不明');const price=accessoryCost(s,item);if(s.money<price)throw Error('マネー不足');s.money-=price;s.accessories??={};s.accessories[id]=(s.accessories[id]||0)+1;}
export function accessoryRemaining(s,itemId){return Math.max(0,(s.accessories?.[itemId]||0)-Object.values(s.idols).filter(a=>a.accessory===itemId).length);}
export function equipAccessory(s,id,itemId){if(!s.idols[id])throw Error('未所持');if(s.run||s.battle)throw Error('ライブ中は変更不可');if(!itemId){s.idols[id].accessory=null;return;}const item=ACCESSORIES.find(x=>x.id===itemId);if(!item||(s.idols[id].accessory!==itemId&&accessoryRemaining(s,itemId)<1))throw Error('未所持または装備中');s.idols[id].accessory=itemId;}
export const bondKey=(a,b)=>[a,b].sort().join('|');
export const bondLevel=x=>clamp(Math.floor(Math.sqrt((x||0)/3)),0,5);
export function teamFor(s,cat,ids=s.party){
 const fallback=Object.keys(s.songs).find(x=>cat.songMap[x]);
 return ids.filter(id=>cat.characters[id]&&s.idols[id]).map(id=>{const a=s.idols[id],song=s.songs[a.song]&&cat.songMap[a.song]?a.song:fallback||cat.characters[id].signatureSongId;const item=ACCESSORIES.find(x=>x.id===a.accessory);const relation=Math.min(.05,ids.filter(x=>x!==id).reduce((n,x)=>n+bondLevel(s.bonds?.[bondKey(id,x)])*.002+(cat.characters[x]?.unitId===cat.characters[id].unitId ? .005 : 0),0));return {id,level:levelAt(a.xp),song,songLv:songLevel(s.songs[song]?.xp||0),talent:a.talent||0,gear:item?{[item.stat]:item.value}:{},bond:relation}})
}
export const CAPPED_STAGE={id:'capped:50',name:'Lv.50 リミット杯',level:50,nodes:3,bg:'limit-stage',rank:1,capped:true};
export const FINAL_CLEAR_JEWELS=5;
export const stages=[
 {id:'rookie',name:'デビューライブ',level:1,nodes:3,bg:'atrium',rank:1},
 {id:'local',name:'地方アイドルリーグ',level:6,nodes:4,bg:'atrium',rank:2},
 ...Array.from({length:18},(_,i)=>({id:'league-'+(i+1),name:(i<5?'地区リーグ':i<10?'全国予選':i<15?'全国本戦':'スターリーグ')+' '+(i+1),level:11+i*5,nodes:5,bg:'stage',rank:i+3})),
 ENDLESS[2]
];
export function rank(s){return 1+stages.filter(x=>x.id!=='infinity'&&s.record.clears[x.id]>0).length;}
export function eventStages(s,now=Date.now()){
 const local=new Date(now+9*3600000),date=local.toISOString().slice(0,10);
 const monday=new Date(local);monday.setUTCDate(local.getUTCDate()-((local.getUTCDay()+6)%7));
 const week=monday.toISOString().slice(0,10),month=date.slice(0,7);
 const lv=clamp(Math.round(s.party.reduce((n,id)=>n+levelAt(s.idols[id]?.xp||0),0)/Math.max(1,s.party.length)),1,100);
 return [{id:'daily:'+date,name:'デイリーライブ',event:'daily',level:lv,nodes:3,bg:'atrium',rank:1},
 {id:'weekly:'+week,name:'週間チャレンジ',event:'weekly',level:Math.min(100,lv+3),nodes:4,bg:'stage',rank:2},
 {id:'monthly:'+month,name:'月間オールスター杯',event:'monthly',level:Math.min(100,lv+7),nodes:5,bg:'stage',rank:3}];
}
export function runStage(run){return run?.stage||[...stages,...ENDLESS,...FESTIVALS,...TOURS,CAPPED_STAGE].find(x=>x.id===run?.stageId);}
export function unitStages(cat){
 const groups=new Map();for(const c of cat.chars)if(!groups.has(c.unitId))groups.set(c.unitId,c);
 return [...groups.values()].flatMap(c=>[1,2,3].map(t=>({id:'unit:'+c.unitId+':'+t,unitId:c.unitId,series:c.series,tier:t,name:c.unitName+' 杯 '+['','BRONZE','SILVER','GOLD'][t],level:[0,20,50,80][t],nodes:t+2,bg:'stage',rank:[0,3,8,14][t],required:t===3?3:2})));
}
export function stageUnlocked(s,st,cat){if(st.rank>rank(s))return false;if(st.capped)return s.party.length===5;if(isEndless(st)&&s.party.length!==5)return false;if(st.tour)return !tourReason(s,st);if(st.festival)return !festivalReason(s,st,cat);if(!st.unitId)return true;if(!cat)return false;if(st.tier>1&&!s.record.unitClears?.['unit:'+st.unitId+':'+(st.tier-1)])return false;return s.party.filter(id=>cat.characters[id]?.unitId===st.unitId).length>=st.required}
export function stageReason(s,st,cat){if(st.rank>rank(s))return '事務所ランク '+st.rank+' 必要';if(st.capped&&s.party.length!==5)return '5人編成で挑戦';if(isEndless(st)&&s.party.length!==5)return '5人編成で挑戦';if(st.tour)return tourReason(s,st);if(st.festival)return festivalReason(s,st,cat);if(st.unitId&&st.tier>1&&!s.record.unitClears?.['unit:'+st.unitId+':'+(st.tier-1)])return '前の杯を制覇';if(st.unitId&&s.party.filter(id=>cat.characters[id]?.unitId===st.unitId).length<st.required)return '同所属 '+st.required+'人以上を編成';return null}
export function stageCleared(s,st){return st.capped?s.record.cappedClears?.[st.id]:st.tour?s.record.tourClears?.[st.id]:st.festival?s.record.festivalClears?.[st.id]:st.unitId?s.record.unitClears?.[st.id]:st.event?s.record.eventClears?.[st.id]:s.record.clears[st.id]}

// Auto replay only uses finite, currently available, already cleared stages.
export function repeatableStages(s,cat,now=Date.now()){
 return [...stages,...eventStages(s,now),...unitStages(cat),...FESTIVALS].filter(st=>st.nodes>0&&!st.tour&&!isEndless(st)&&stageCleared(s,st)>0&&stageUnlocked(s,st,cat));
}
export function canAutoRepeat(s,cat,stageId,now=Date.now()){return repeatableStages(s,cat,now).some(st=>st.id===stageId);}
export function beginAutoRepeat(s,cat,stageId){
 if(!canAutoRepeat(s,cat,stageId))throw Error('現在挑戦できるクリア済み大会のみ周回できます');
 beginRun(s,cat,stageId);
}
export function autoRouteStep(s,cat,stageId,rng=Math.random){
 if(!s.run||runStage(s.run)?.capped||s.run.stageId!==stageId||s.battle)throw Error('自動周回の進行が不正です');
 if(s.run.reward?.length){
  const choices=relicChoices(s.run);
  const totals={vocal:0,dance:0,charm:0};for(const id of s.run.party)for(const k of Object.keys(totals))totals[k]+=cat.characters[id]?.stats[k]||0;
  const best=Object.keys(totals).sort((a,b)=>totals[b]-totals[a])[0];
  const order=['rest','gauge',best,'stamina','mental','technique','vocal','dance','charm'];
  const choice=choices.sort((a,b)=>order.indexOf(a.id)-order.indexOf(b.id))[0];
  if(!choice)throw Error('遠征ボーナスがありません');
  selectRelic(s,choice.id);return {type:'relic',message:choice.label};
 }
 return selectNode(s,cat,'live',rng);
}

function cpuTeam(cat,st,depth,count=5,rng=Math.random){
 const groups=Object.values(cat.chars.reduce((a,c)=>{(a[c.unitId]??=[]).push(c);return a},{}));
 const group=st.unitId?groups.find(g=>g[0].unitId===st.unitId)||pick(groups,rng):pick(groups,rng);
 // The nucleus and every extra member must belong to the same idol series.
 const series=group[0].series;
 const sameSeries=cat.chars.filter(c=>c.series===series);
 const selected=unique([...shuffle(group,rng).map(c=>c.id),...shuffle(sameSeries,rng).map(c=>c.id)]).slice(0,count);
 return selected.map(id=>({id,level:clamp(st.level+depth+Math.floor(rng()*3)-2,1,100),song:cat.characters[id].signatureSongId,songLv:clamp(1+Math.floor(depth/2),1,20)}));
}
export function beginRun(s,cat,id){
 const st=[...stages,...ENDLESS.slice(0,2),...FESTIVALS,CAPPED_STAGE,...eventStages(s),...unitStages(cat)].find(x=>x.id===id);if(!st||!stageUnlocked(s,st,cat)||s.run||s.battle||!teamFor(s,cat).length)throw Error('遠征を開始できません');
 s.run={stageId:id,stage:{...st},depth:0,choiceSeed:Date.now(),xp:0,money:0,cleared:0,boost:0,party:[...s.party],condition:{},pending:false,relics:{},reward:null};
}
export function beginTour(s,cat,id,slots){
 const st=TOURS.find(x=>x.id===id);if(!st||!stageUnlocked(s,st,cat)||s.run||s.battle)throw Error('ツアーを開始できません');
 const teams=tourTeams(s,cat,st,slots);
 s.run={stageId:id,stage:{...st},depth:0,choiceSeed:Date.now(),xp:0,money:0,cleared:0,boost:0,party:[...teams[0]],tourTeams:teams,condition:{},pending:false,relics:{},reward:null};
}
// Run-only coaching cards: never affect permanent XP, currencies or collection.
export const RELICS=[
 {id:'vocal',label:'ボーカルレッスン',stat:'vocal',value:4,icon:0},
 {id:'dance',label:'ダンスレッスン',stat:'dance',value:4,icon:1},
 {id:'charm',label:'表現レッスン',stat:'charm',value:4,icon:2},
 {id:'technique',label:'リズム特訓',stat:'technique',value:4,icon:5},
 {id:'mental',label:'集中トレーニング',stat:'mental',value:4,icon:4},
 {id:'stamina',label:'体力づくり',stat:'stamina',value:4,icon:3},
 {id:'gauge',label:'開幕の歓声',value:6,icon:9},
 {id:'rest',label:'休息の心得',value:4,icon:11}
];
export const relicCount=(r,id)=>r?.relics?.[id]||0;
export function relicChoices(r){return (r?.reward||[]).map(id=>RELICS.find(x=>x.id===id)).filter(Boolean)}
export function rollRelics(r){
 const a=RELICS.filter(x=>relicCount(r,x.id)<3).map(x=>x.id);
 let seed=(r.choiceSeed^Math.imul(r.depth+1,2654435761))>>>0;
 const rng=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
 return shuffle(a,rng).slice(0,3);
}
export function selectRelic(s,id){
 const r=s.run;if(!r||s.battle||!r.reward?.includes(id)||!RELICS.some(x=>x.id===id)||relicCount(r,id)>=3)throw Error('ボーナスを選択できません');
 r.relics??={};r.relics[id]=relicCount(r,id)+1;r.reward=null;
}
export function relicText(x){return x.stat?({vocal:'歌唱',dance:'ダンス',charm:'魅力',technique:'技術',mental:'精神',stamina:'体力'}[x.stat])+' +'+x.value:x.id==='gauge'?'ライブ開始ゲージ +'+x.value:'勝利時のコンディション回復 +'+x.value+'%'}
export function optionsFor(run){
 if(run.reward?.length)return [];const r=run.depth,st=runStage(run);
 if(st?.capped)return [['live',r===st.nodes-1?'決勝ライブ':'リミット公演']];
 if(st?.tour)return [['live',r===st.nodes-1?'ツアー最終公演':'ツアー公演']];
 if(st?.festival)return [['live',r===st.nodes-1?'決勝ライブ':'課題ライブ']];
 if(isEndless(st)&&isBoss(run))return [['boss','ボスライブ']];
 if(isEndless(st)&&run.endlessSupportUsed)return [['live','ライブ']];
 if(st?.nodes&&r===st.nodes-1)return [['live','決勝ライブ']];
 if(r===0)return [['live','ライブ'],['training','特訓']];
 // Seeded per node; reload changes neither the choice nor the outcome.
 const n=(Math.imul((run.choiceSeed||1)>>>0,1664525)+Math.imul(r,1013904223))>>>0;
 return [['live','ライブ'],[['rest','休憩'],['elite','強敵'],['event','ファンイベント'],['draw','抽選'],['training','特訓']][n%5]];
}
export function selectNode(s,cat,type,rng=Math.random){
 const run=s.run,st=runStage(run);if(!run||!st||s.battle||!optionsFor(run).some(x=>x[0]===type))throw Error('選択不可');
 if(isEndless(st)&&!['live','elite','boss'].includes(type))run.endlessSupportUsed=true;
 if(type==='event'){const n=((run.choiceSeed+run.depth*13)>>>0)%3;if(n===0){run.boost=Math.min(4,run.boost+2);run.depth++;return {type,message:'ファンの大歓声！ 遠征強化 +2'}}if(n===1){for(const id of run.party)run.condition[id]=Math.min(1,(run.condition[id]??1)+.20);run.depth++;return{type,message:'差し入れを受け取った！ コンディション回復'}}s.money+=120;run.depth++;return{type,message:'物販大成功！ マネー +120'}}
 if(type==='draw'){const n=((run.choiceSeed+run.depth*17)>>>0)%3;run.boost=Math.min(4,run.boost+n+1);run.depth++;return{type,message:'抽選結果：遠征強化 +'+(n+1)}}
 if(type==='training'){run.boost=Math.min(4,run.boost+1);run.depth++;return{type}}
 if(type==='rest'){for(const id of run.party)run.condition[id]=Math.min(1,(run.condition[id]??1)+.3);run.depth++;return{type}}
 const endless=isEndless(st),growth=endless?enemyGrowth(st,(run.cleared||0)+(type==='elite'?3:0),type==='boss'):null;
 const players=teamFor(s,cat,run.party).map(p=>{const gear={...p.gear};for(const x of RELICS)if(x.stat)gear[x.stat]=(gear[x.stat]||0)+x.value*relicCount(run,x.id);return {...p,gear}}),cpus=st.festival?festivalRivals(st,cat,run.depth):cpuTeam(cat,st,run.depth+(type==='elite'?2:0),Math.min(5,endless||st.capped?5:st.rank===1?3:players.length),rng);
 if(st.capped){for(const p of players)p.level=Math.min(p.level,50);for(const p of cpus){p.level=50;p.songLv=10;const tier=run.depth===st.nodes-1?25:15;const gear=pick(ACCESSORIES.filter(x=>x.value===tier),rng);p.gear={[gear.stat]:gear.value};}}
 if(growth)for(const p of cpus){p.level=growth.level;p.songLv=growth.songLv;p.gear=Object.fromEntries(['vocal','dance','charm','technique','mental','stamina'].map(k=>[k,growth.pressure]));}
 if(st.tour)for(const p of cpus){p.level=Math.min(100,st.level+run.depth*2);p.songLv=Math.min(20,Math.floor(st.level/8)+run.depth);p.gear={vocal:st.tier*3,dance:st.tier*3,charm:st.tier*3,technique:st.tier*3,mental:st.tier*3,stamina:st.tier*3};}
 if(st.festival&&st.boost!=='gauge')for(const p of [...players,...cpus])p.gear={...p.gear,[st.boost]:(p.gear?.[st.boost]||0)+12};
 s.battle=createBattle(cat,[players,cpus],Math.floor(rng()*4294967296));
 if(st.festival&&st.boost==='gauge')for(const p of s.battle.teams.flat())p.gauge=Math.max(p.gauge,25);
 if(st.tour)for(const p of s.battle.teams[1])p.hp=Math.round(p.maxHp*(run.depth===st.nodes-1?.95:.88));
 if(st.festival)for(const p of s.battle.teams[1])p.hp=Math.round(p.maxHp*(run.depth===st.nodes-1?.90:.80));
 if(growth){for(const p of s.battle.teams[1])p.hp=Math.round(p.maxHp*growth.hp);}
 if(!st.unitId&&!st.event&&!st.festival&&!st.tour&&!st.capped&&!endless&&type!=='elite'){const final=st.nodes&&run.depth===st.nodes-1;for(const p of s.battle.teams[1])p.hp=Math.round(p.maxHp*(final?.91:.79));}
 for(const p of s.battle.teams[0]){p.gauge=clamp(p.gauge+run.boost*5+relicCount(run,'gauge')*6,0,100);p.nextPower+=run.boost*.04;p.runBoost=run.boost;if(p===s.battle.teams[0][0])p.stageFlags.runBoost=1;p.hp=Math.max(1,Math.round(p.maxHp*(run.condition[p.id]??1)));}
 run.pending=true;return{type:'battle'};
}
export function grantXp(s,ids,amount,participation=true){
 if(!Number.isFinite(amount)||amount<=0)return;const highest=Math.max(1,...Object.values(s.idols).map(x=>levelAt(x.xp)));
 for(const id of new Set(ids)){
  if(!Object.hasOwn(s.idols,id))continue;const a=s.idols[id];
  const mentor=levelAt(a.xp)<highest-20?1.4:1;
  const exp=amount*(1+.05*(s.levels.studio-1))*mentor;
  a.xp=Math.min(XP_CAP,a.xp+Math.round(exp));if(participation){a.mastery=(a.mastery||0)+1;if(a.mastery%10===0)a.shards+=3;if(s.songs[a.song])s.songs[a.song].xp+=8+facilitySteps(s,'recording');}
 }
}
function dailyReward(s,now){const date=dateKey(now);if(s.daily.date!==date)s.daily={date,rewardedWins:0};if(s.daily.rewardedWins<4){s.jewels+=30;s.daily.rewardedWins++;return 30}return 0}
export const SHARD_DROP_RATE=.05;
export function rivalShardDrop(s,cat,rivals,rng=Math.random){
 const ids=unique(rivals.map(x=>x.id).filter(id=>cat.characters[id]));
 if(!ids.length||rng()>=SHARD_DROP_RATE)return null;
 const id=pick(ids,rng),count=1+Math.min(4,Math.floor(rng()*5));
 if(s.idols[id])s.idols[id].shards+=count;else{s.pendingShards??={};s.pendingShards[id]=(s.pendingShards[id]||0)+count;}
 return {id,count};
}
export function settleBattle(s,cat,now=Date.now(),autoRepeat=false,rng=Math.random){
 const b=s.battle,r=s.run;if(!b||b.winner===null||!r||!r.pending)throw Error('確定前');
 const st=runStage(r);const win=b.winner===0,endless=isEndless(st);
 const oldFans=Object.values(s.activity?.fans||{}).reduce((n,v)=>n+v,0);awardFans(s,r.party,b.teams[0].slice(0,Math.min(b.teams[0].length,b.index[0]+1)).map(x=>x.id),win,st.level);activityTick(s,'fans',Object.values(s.activity.fans).reduce((n,v)=>n+v,0)-oldFans,now);activityTick(s,'live',1,now);if(win)activityTick(s,'win',1,now);
 // A completed finite stage awards half EXP even when replayed manually.
 // Auto still receives the existing management-room bonus; money and other rewards are unchanged.
 const clearedReplay=!!(st.nodes&&!endless&&stageCleared(s,st));
 const repeat=autoRepeat&&!st.capped&&!st.tour&&clearedReplay;
 const xpBase=Math.round((380+st.level*12+Math.min(r.depth,30)*30)*.8*(1+.02*facilitySteps(s,'rehearsal'))*(win?1:.25)*(repeat?1+.04*(s.levels.office-1):1));
 const xp=xpBase,money=Math.round((250+st.level*8)*(1+.03*facilitySteps(s,'publicity'))*(win?1:.2));
 grantXp(s,r.party,xp);s.money+=money;r.xp+=xp;r.money+=money;
 let jewels=0,endlessRewards=[],festivalBonus=null,tourBonus=null;if(win){s.bonds??={};for(let i=0;i<r.party.length;i++)for(let j=i+1;j<r.party.length;j++){const k=bondKey(r.party[i],r.party[j]);s.bonds[k]=Math.min(75,(s.bonds[k]||0)+1)}for(const p of b.teams[0])r.condition[p.id]=Math.min(1,Math.max(st.festival?.92:.78,p.hp/p.maxHp+.45+.01*facilitySteps(s,'refresh')+relicCount(r,'rest')*.04));s.record.wins++;jewels=dailyReward(s,now);r.depth++;r.cleared++;r.endlessSupportUsed=false;if(endless){endlessRewards=recordEndless(s,st,r.cleared,now);jewels+=endlessRewards.reduce((n,x)=>n+x.jewels,0);}if(!endless&&!st.tour)s.record.peak=Math.max(s.record.peak,r.depth*(st.rank===21?1:0));}
 else s.record.losses++;
 s.battle=null;r.pending=false;
 let ended=!win||!!(st.nodes&&r.depth>=st.nodes);
 const shardDrop=win?rivalShardDrop(s,cat,b.teams[1],rng):null;
 if(ended&&win){s.jewels+=FINAL_CLEAR_JEWELS;jewels+=FINAL_CLEAR_JEWELS;if(repeat)activityTick(s,'offline',1,now);activityTick(s,'clear',1,now);if(st.unitId)activityTick(s,'unit',1,now);const records=st.capped?(s.record.cappedClears??={}):st.tour?(s.record.tourClears??={}):st.festival?(s.record.festivalClears??={}):st.unitId?(s.record.unitClears??={}):st.event?(s.record.eventClears??={}):s.record.clears;const first=!records[st.id];records[st.id]=(records[st.id]||0)+1;if(first&&st.tour){tourBonus=tourReward(st);s.jewels+=tourBonus.jewels;jewels+=tourBonus.jewels;s.medals+=tourBonus.medals;s.styleTickets+=tourBonus.styleTickets;}else if(first&&st.festival){festivalBonus=festivalReward(st);s.jewels+=festivalBonus.jewels;jewels+=festivalBonus.jewels;s.medals+=festivalBonus.medals;s.styleTickets+=festivalBonus.styleTickets;}else if(first){const bonus=st.unitId?30*st.tier:st.event?(st.event==='monthly'?60:0):90;s.jewels+=bonus;jewels+=bonus;s.medals+=st.unitId?3*st.tier:st.event==='monthly'?15:st.event==='weekly'?8:st.event==='daily'?3:5}}
 if(win&&!ended){if(st.tour)r.party=[...r.tourTeams[r.depth]];r.relics??={};r.reward=rollRelics(r);}
 const result={win,xp,clearedReplay,money,jewels,shardDrop,ended,depth:r.depth,stage:st.name,finalBonus:ended&&win?FINAL_CLEAR_JEWELS:0,endlessRewards,festivalBonus,tourBonus,endlessWins:endless?r.cleared:null};if(ended)s.run=null;return result;
}
export function endRun(s){if(s.battle)throw Error('ライブ中です');s.run=null;}
export function finishRouteIfNeeded(s){
 const r=s.run,st=runStage(r);
 // Final node must be a battle; support opportunities cannot clear a route alone.
 if(st?.nodes&&r.depth>=st.nodes)r.depth=st.nodes-1;
}
export function startOffline(s,stageId,now=Date.now()){
 if(s.run||s.battle)throw Error('遠征中です');if(!s.record.clears[stageId])throw Error('クリア済みステージのみ');if(s.offline)throw Error('放置周回中です');
 s.offline={stageId,start:now,party:[...s.party]};
}
export function offlinePreview(s,now=Date.now()){
 if(!s.offline)return null;const st=stages.find(x=>x.id===s.offline.stageId);if(!st)return null;
 const hours=clamp((now-s.offline.start)/3600000,0,24);
 const xp=Math.floor(hours*(110+st.level*2)*.8*(1+.04*(s.levels.office-1))),money=Math.floor(hours*(120+st.level*3));
 return {xp,money,hours,stage:st.name};
}
export function claimOffline(s,now=Date.now()){
 const q=offlinePreview(s,now);if(!q)throw Error('放置周回なし');grantXp(s,s.offline.party,q.xp,false);s.money+=q.money;if(q.hours>=1)activityTick(s,'offline',1,now);s.offline=null;return q;
}

