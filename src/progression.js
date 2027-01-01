import {clamp,createBattle,simulate} from './battle.js';
export const SAVE_VERSION=1,MAX_LEVEL=100,MAX_SONG_LEVEL=20;
export const XP_CAP=1200000,SCOUT_PRICE=300,SONG_PRICE=180;
export const xpAt=l=>Math.round(XP_CAP*Math.pow((clamp(l,1,100)-1)/99,2.4));
export function levelAt(xp){let lo=1,hi=100;while(lo<hi){const mid=Math.ceil((lo+hi)/2);if(xpAt(mid)<=xp)lo=mid;else hi=mid-1}return lo;}
const dateKey=now=>new Date(now+9*3600000).toISOString().slice(0,10);
const unique=(arr)=>[...new Set(arr)];
export function freshSave(now=Date.now()){return {schemaVersion:SAVE_VERSION,catalogVersion:'0.1',id:globalThis.crypto?.randomUUID?.()||'save-'+now,createdAt:now,updatedAt:now,started:false,money:1000,jewels:180,medals:0,universal:0,idols:{},songs:{},party:[],favorite:null,levels:{studio:1,office:1},record:{wins:0,losses:0,clears:{},peak:0,draws:0,songDraws:0},daily:{date:dateKey(now),rewardedWins:0},offline:null,run:null,battle:null,settings:{speed:1,auto:false}}}
export function validateSave(x){
 if(!x||typeof x!=='object'||!Number.isInteger(x.schemaVersion)||x.schemaVersion<1||x.schemaVersion>SAVE_VERSION)throw Error('セーブ形式またはバージョンが不明です');
 if(!x.id||!x.idols||!x.songs||!Array.isArray(x.party)||!x.record||!x.daily||!x.levels)throw Error('セーブの必須データがありません');
 for(const key of ['money','jewels','medals','universal'])if(!Number.isFinite(x[key])||x[key]<0)throw Error('所持資産が不正です');
 for(const v of Object.values(x.idols)){if(!Number.isFinite(v.xp)||v.xp<0||!Number.isFinite(v.shards)||v.shards<0)throw Error('育成データが不正です')}
 for(const v of Object.values(x.songs))if(!Number.isFinite(v.xp)||v.xp<0)throw Error('楽曲データが不正です');
 return x;
}
export function migrateSave(x){return validateSave(structuredClone(x))}
const pick=(a,rng)=>a[Math.min(a.length-1,Math.floor(rng()*a.length))];
const shuffle=(a,rng)=>{a=[...a];for(let i=a.length-1;i>0;i--){const j=Math.floor(rng()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a;};
export function addIdol(s,cat,id,now=Date.now()){
 const c=cat.characters[id];if(!c)throw Error('キャラクター不明');
 if(s.idols[id]){const own=s.idols[id];if(levelAt(own.xp)===100&&own.talent>=5){s.universal+=5;return {id,duplicate:true,universal:5}}own.shards+=10;return {id,duplicate:true,shards:10}}
 s.idols[id]={xp:0,shards:0,talent:0,song:null,obtainedAt:now,mastery:0,accessory:null};
 return {id,duplicate:false};
}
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
 return results;
}
export function exchange(s,cat,type,id){
 const fee=type==='idol'?120:80;if(s.medals<fee)throw Error('メダル不足');
 const owned=type==='idol'?s.idols:s.songs;if(owned[id])throw Error('未所持のみ交換できます');s.medals-=fee;
 return type==='idol'?addIdol(s,cat,id):addSong(s,cat,id);
}
export function setParty(s,cat,ids){
 if(!Array.isArray(ids)||ids.length<1||ids.length>5||unique(ids).length!==ids.length||ids.some(x=>!s.idols[x]||!cat.characters[x]))throw Error('編成が不正です');
 if(s.run||s.battle)throw Error('ライブ進行中は編成変更できません');s.party=[...ids];
}
export function equip(s,cat,id,songId){if(!s.idols[id]||!s.songs[songId]||!cat.songMap[songId])throw Error('未所持');if(s.run||s.battle)throw Error('ライブ中は変更不可');s.idols[id].song=songId;}
export function train(s,id,amount=1){
 if(!s.idols[id])throw Error('未所持');const cost=300*amount;if(s.money<cost)throw Error('マネー不足');if(s.idols[id].xp>=XP_CAP)throw Error('最大レベルです');
 s.money-=cost;s.idols[id].xp=Math.min(XP_CAP,s.idols[id].xp+Math.round(500*amount*(1+.1*(s.levels.studio-1))));
}
export function awaken(s,id){const a=s.idols[id];if(!a||a.talent>=5)throw Error('これ以上開花できません');const cost=15+5*a.talent;const use=Math.min(a.shards,cost);if(s.universal<cost-use)throw Error('才能の欠片不足');a.shards-=use;s.universal-=cost-use;a.talent++;}
export function levelFacility(s,key){
 if(!['studio','office'].includes(key))throw Error('施設なし');const lv=s.levels[key];if(lv>=10)throw Error('最大レベル');const price=1200*lv*lv;if(s.money<price)throw Error('マネー不足');s.money-=price;s.levels[key]++;
}
export function teamFor(s,cat,ids=s.party){
 const fallback=Object.keys(s.songs).find(x=>cat.songMap[x]);
 return ids.filter(id=>cat.characters[id]&&s.idols[id]).map(id=>{const a=s.idols[id],song=s.songs[a.song]&&cat.songMap[a.song]?a.song:fallback||cat.characters[id].signatureSongId;return {id,level:levelAt(a.xp),song,songLv:songLevel(s.songs[song]?.xp||0),talent:a.talent||0}})
}
export const stages=[
 {id:'rookie',name:'デビューライブ',level:1,nodes:3,bg:'atrium',rank:1},
 {id:'local',name:'地方アイドルリーグ',level:6,nodes:4,bg:'atrium',rank:2},
 ...Array.from({length:18},(_,i)=>({id:'league-'+(i+1),name:(i<5?'地区リーグ':i<10?'全国予選':i<15?'全国本戦':'スターリーグ')+' '+(i+1),level:11+i*5,nodes:5,bg:'stage',rank:i+3})),
 {id:'infinity',name:'IDOL∞ 無限ライブ',level:100,nodes:0,bg:'stage',rank:21}
];
export function rank(s){return 1+Object.values(s.record.clears).filter(v=>v>0).length;}
export function stageUnlocked(s,st){return st.rank<=rank(s)}
function cpuTeam(cat,st,depth,count=5,rng=Math.random){
 const groups=Object.values(cat.chars.reduce((a,c)=>{(a[c.unitId]??=[]).push(c);return a},{}));
 const group=pick(groups,rng);
 const selected=unique([...shuffle(group,rng).map(c=>c.id),...shuffle(cat.chars,rng).map(c=>c.id)]).slice(0,count);
 return selected.map(id=>({id,level:clamp(st.level+depth*2+Math.floor(rng()*3)-1,1,100),song:cat.characters[id].signatureSongId,songLv:clamp(1+Math.floor(depth/2),1,20)}));
}
export function beginRun(s,cat,id){
 const st=stages.find(x=>x.id===id);if(!st||!stageUnlocked(s,st)||s.run||s.battle||!teamFor(s,cat).length)throw Error('遠征を開始できません');
 s.run={stageId:id,depth:0,choiceSeed:Date.now(),xp:0,money:0,cleared:0,boost:0,party:[...s.party],condition:{},pending:false};
}
export function optionsFor(run){const r=run.depth;const st=stages.find(x=>x.id===run.stageId);if(st?.nodes&&r===st.nodes-1)return [['live','決勝ライブ']];return r===0?[['live','ライブ'],['training','特訓']]:r%3===1?[['live','ライブ'],['rest','休憩']]:[['elite','強敵'],['live','ライブ']];}
export function selectNode(s,cat,type,rng=Math.random){
 const run=s.run,st=stages.find(x=>x.id===run?.stageId);if(!run||!st||s.battle||!optionsFor(run).some(x=>x[0]===type))throw Error('選択不可');
 if(type==='training'){run.boost=Math.min(4,run.boost+1);run.depth++;return{type}}
 if(type==='rest'){for(const id of run.party)run.condition[id]=Math.min(1,(run.condition[id]??1)+.3);run.depth++;return{type}}
 const players=teamFor(s,cat,run.party),cpus=cpuTeam(cat,st,run.depth+(type==='elite'?2:0),Math.min(5,st.rank===1?3:players.length),rng);
 s.battle=createBattle(cat,[players,cpus],Math.floor(rng()*4294967296));
 for(const p of s.battle.teams[0]){if(run.boost)p.gauge=clamp(p.gauge+run.boost*5,0,100);p.nextPower+=run.boost*.04;p.hp=Math.max(1,Math.round(p.maxHp*(run.condition[p.id]??1)));}
 run.pending=true;return{type:'battle'};
}
export function grantXp(s,ids,amount){
 const used=new Set(ids);const highest=Math.max(1,...Object.values(s.idols).map(x=>levelAt(x.xp)));
 for(const [id,a] of Object.entries(s.idols)){
  const mentor=levelAt(a.xp)<highest-20?1.4:1;
  const exp=amount*(used.has(id)?1:.12)*(1+.10*(s.levels.studio-1))*mentor;
  a.xp=Math.min(XP_CAP,a.xp+Math.round(exp));if(used.has(id)){a.mastery=(a.mastery||0)+1;if(a.mastery%10===0)a.shards+=3;if(s.songs[a.song])s.songs[a.song].xp+=8;}
 }
}
function dailyReward(s,now){const date=dateKey(now);if(s.daily.date!==date)s.daily={date,rewardedWins:0};if(s.daily.rewardedWins<4){s.jewels+=30;s.daily.rewardedWins++;return 30}return 0}
export function settleBattle(s,cat,now=Date.now()){
 const b=s.battle,r=s.run;if(!b||b.winner===null||!r||!r.pending)throw Error('確定前');
 const st=stages.find(x=>x.id===r.stageId);const win=b.winner===0;
 const xp=Math.round((600+st.level*25+r.depth*45)*(win?1:.25)),money=Math.round((250+st.level*8)*(win?1:.2));
 grantXp(s,r.party,xp);s.money+=money;r.xp+=xp;r.money+=money;
 let jewels=0;if(win){for(const p of b.teams[0])r.condition[p.id]=Math.min(1,Math.max(.38,p.hp/p.maxHp+.22));s.record.wins++;jewels=dailyReward(s,now);r.depth++;r.cleared++;s.record.peak=Math.max(s.record.peak,r.depth*(st.rank===21?1:0));}
 else s.record.losses++;
 s.battle=null;r.pending=false;
 let ended=!win||!!(st.nodes&&r.depth>=st.nodes);
 if(ended&&win){const first=!s.record.clears[st.id];s.record.clears[st.id]=(s.record.clears[st.id]||0)+1;if(first){s.jewels+=90;jewels+=90;s.medals+=5}}
 const result={win,xp,money,jewels,ended,depth:r.depth,stage:st.name};if(ended)s.run=null;return result;
}
export function endRun(s){if(s.battle)throw Error('ライブ中です');s.run=null;}
export function finishRouteIfNeeded(s){
 const r=s.run,st=stages.find(x=>x.id===r?.stageId);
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
 const xp=Math.floor(hours*(210+st.level*9)*(1+.12*(s.levels.office-1))),money=Math.floor(hours*(120+st.level*3));
 return {xp,money,hours,stage:st.name};
}
export function claimOffline(s,now=Date.now()){
 const q=offlinePreview(s,now);if(!q)throw Error('放置周回なし');grantXp(s,s.offline.party,q.xp);s.money+=q.money;s.offline=null;return q;
}
