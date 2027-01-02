// Activity periods use Japan time, independent of the viewer's device time zone.
export function periods(now=Date.now()){
 const d=new Date(now+9*3600000),day=d.toISOString().slice(0,10);
 const monday=new Date(d);monday.setUTCDate(d.getUTCDate()-((d.getUTCDay()+6)%7));
 return {day,week:monday.toISOString().slice(0,10),month:day.slice(0,7)};
}
export const emptyActivity=()=>({periods:{},claims:{},fans:{},titles:{},title:null});
export function activityTick(s,kind,count=1,now=Date.now()){
 if(!Number.isFinite(count)||count<=0)return;
 s.activity??=emptyActivity();
 for(const [scope,key] of Object.entries(periods(now))){
  const p=s.activity.periods[scope+':'+key]??={};p[kind]=(p[kind]||0)+count;
 }
}
export function awardFans(s,participants,appeared,win,stageLevel){
 s.activity??=emptyActivity();const active=new Set(appeared),bonus=win?1:.25;
 for(const id of new Set(participants)){const gained=Math.round((20+stageLevel*3)*(active.has(id)?1:.25)*bonus*(1+.04*((s.levels?.lounge??1)-1)));s.activity.fans[id]=(s.activity.fans[id]||0)+gained;}
}
export const fanRank=n=>n>=100000?'国民的アイドル':n>=30000?'トップアイドル':n>=10000?'人気アイドル':n>=2500?'注目株':n>=500?'期待の新人':'新人';
const task=(id,scope,name,goal,value,reward)=>({id,scope,name,goal,value:Math.max(0,Math.min(goal,value||0)),reward});
export function missions(s,cat,now=Date.now(),levelAt=()=>1){
 const p=periods(now),a=s.activity||emptyActivity(),day=a.periods['day:'+p.day]||{},week=a.periods['week:'+p.week]||{},month=a.periods['month:'+p.month]||{};
 const out=[],add=(scope,key,name,goal,value,reward)=>out.push(task(scope+':'+p[scope]+':'+key,scope,name,goal,value,reward));
 for(const [id,name,goal,value,reward] of [
 ['appear','ライブに1回出場',1,day.live,{money:150}],['win','ライブで2勝',2,day.win,{jewels:10}],['work','特訓を1回行う',1,day.train,{money:150}],['idle','オート周回で大会をクリア',1,day.offline,{jewels:10}]])add('day',id,name,goal,value,reward);
 for(const [id,name,goal,value,reward] of [
 ['live','ライブに15回出場',15,week.live,{jewels:40}],['clear','遠征を3回完走',3,week.clear,{medals:3}],['train','特訓を5回行う',5,week.train,{money:1000}],['units','ユニット杯を1回制覇',1,week.unit,{medals:4}]])add('week',id,name,goal,value,reward);
 for(const [id,name,goal,value,reward] of [
 ['win','ライブで60勝',60,month.win,{jewels:100}],['clear','遠征を15回完走',15,month.clear,{medals:8}],['fans','ファンを1万人増やす',10000,month.fans,{money:5000}]])add('month',id,name,goal,value,reward);
 const owned=cat.chars.filter(c=>s.idols[c.id]),songs=cat.songs.filter(c=>s.songs[c.id]),units=new Map();
 for(const c of cat.chars){if(!units.has(c.unitId))units.set(c.unitId,[]);units.get(c.unitId).push(c.id);}
 const full=[...units.values()].filter(ids=>ids.every(id=>s.idols[id])).length;
 const highest=Math.max(1,...owned.map(c=>levelAt(s.idols[c.id].xp)));
 const allFans=Object.values(a.fans).reduce((n,v)=>n+v,0);
 const achieve=(id,name,goal,value,reward,title)=>out.push({...task('achievement:'+id,'achievement',name,goal,value,reward),title});
 for(const n of [10,25,54,81,108]){achieve('idols-'+n,'所属アイドル '+n+'人',n,owned.length,{medals:n===108?30:5},n===108?'星々のプロデューサー':null);achieve('songs-'+n,'楽曲 '+n+'曲を獲得',n,songs.length,{medals:n===108?25:3},n===108?'音楽の蒐集家':null);}
 for(const n of [10,30,50,75,100])achieve('level-'+n,'アイドル1人をLv.'+n+'に育成',n,highest,{money:n*50,jewels:n===100?100:20},n===100?'夢を叶えた人':null);
 for(const n of [1,6,12,24])achieve('unit-'+n,'全員が揃ったユニット '+n+'組',n,full,{medals:5+n},n===24?'オールスター':null);
 for(const n of [10,100,500,1000])achieve('wins-'+n,'ライブ通算 '+n+'勝',n,s.record.wins,{jewels:n>=500?100:30},n===1000?'無限の舞台':null);
 achieve('fans-100k','所属アイドル合計10万ファン',100000,allFans,{medals:15},'大歓声の向こうへ');
 return out.map(t=>({...t,claimed:!!a.claims[t.id],ready:t.value>=t.goal&&!a.claims[t.id]}));
}
export function claimMission(s,cat,id,levelAt,now=Date.now()){
 const t=missions(s,cat,now,levelAt).find(x=>x.id===id);
 if(!t||!t.ready)throw Error('報酬はまだ受け取れません');
 s.activity??=emptyActivity();s.activity.claims[t.id]=true;
 for(const [k,v] of Object.entries(t.reward))s[k]+=v;
 if(t.title)s.activity.titles[t.id]=t.title;
 return t;
}
export function equipTitle(s,id){if(id&&!s.activity?.titles[id])throw Error('未獲得の称号です');s.activity.title=id||null;}
