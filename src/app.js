import {loadCatalog,LABEL,STATS,TYPES,ASSET_BASE,songDescription} from './catalog.js';
import {step,chooseCPU,legalActions,person} from './battle.js';
import * as P from './progression.js';
import * as A from './activity.js';
import * as E from './endgame.js';
import * as D from './development.js';
import * as C from './costumes.js';
import {makePractice} from './practice.js';
import {loadSave,persist,exportSave,importSave,backupBeforeImport,getImportBackup} from './save.js';
let cat,S,screen='home',series='jodol',selectId=null,page=0,stagePage=0,auto=false,speed=1,modal=null,timer=null,locked=false,starterPicked=null,stageMode='league',unitSeries='jodol',dexSeries='jodol',dexPage=0,dexFilter='all',taskScope='day',taskPage=0,lastFx=null,recoveryError=null,saveConflict=false,practiceMode='cpu',practiceSize=3,practiceLevel=50,practiceTeams=null,practiceBattle=null,rosterSeries='all',rosterUnit='all',rosterSort='party',songAttr='all',songOwned='owned',songPage=0;
const app=document.querySelector('#app'),toastEl=document.querySelector('#toast');
const e=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const num=n=>Math.floor(n||0).toLocaleString('ja-JP');
const fmt=id=>cat.characters[id]?.shortName||id;
const med=(c,k)=>e(c?.[k]||'');
const btn=(label,action,value='',cls='')=>`<button class="btn ${cls}" data-act="${action}" data-value="${e(value)}">${label}</button>`;
const navs=[['home','ホーム',0],['live','ライブ',2],['idols','アイドル',1],['songs','楽曲',4],['scout','スカウト',6],['shop','事務所',7],['settings','設定',11]];
const icon=i=>`<span class="nav-icon" style="--nx:${i%4*100/3}%;--ny:${Math.floor(i/4)*50}%"></span>`;
const sheetIcon=(kind,i,label)=>`<span class="sheet-icon ${kind}" style="--sx:${i%4*100/3}%;--sy:${Math.floor(i/4)*50}%" title="${e(label)}" aria-label="${e(label)}"></span>`;
function face(id,cls=''){const f=cat.faces[id];return f?`<span class="face ${cls}" style="background-image:url('${e(f.path)}');background-position:${f.x}% ${f.y}%"></span>`:`<span class="face fallback ${cls}">${e(fmt(id).slice(0,2))}</span>`;}
function portrait(id,cls=''){const c=cat.characters[id];return c?`<div class="portrait ${cls}">${face(id,'portrait-fallback')}<img src="${e(C.equippedCostume(S,cat,id)?.portrait||ASSET_BASE+c.sourcePortrait)}" alt="${e(c.name)}" loading="eager" onerror="this.hidden=true"></div>`:'';}
function logo(){return '<span class="logo">IDOL<span>∞</span></span>'}
function toast(m){toastEl.textContent=m;toastEl.classList.add('active');clearTimeout(toastEl.t);toastEl.t=setTimeout(()=>toastEl.classList.remove('active'),3200);}
function persistNow(){persist(S).catch(x=>{toast(x.message);if(x.message.includes('別の画面')){saveConflict=true;stopTimer();render()}})}
function seriesToggle(){return `<div class="seg">${btn('JODOL','series','jodol',series==='jodol'?'current':'')}${btn('DANDOL','series','dandol',series==='dandol'?'current':'')}</div>`;}
function header(){return `<header><button class="brand" data-act="screen" data-value="home">${logo()}</button><div class="rank"><small>事務所ランク</small><b>${P.rank(S)}</b></div><div class="currency"><span><i class="money">¥</i>${num(S.money)}</span><span><i class="gem">◆</i>${num(S.jewels)}</span><span><i class="medal">★</i>${num(S.medals)}</span></div></header>`}
function nav(){return `<nav>${navs.map(([k,l,i])=>`<button class="${(screen===k||(k==='home'&&['dex','activity'].includes(screen))||(k==='live'&&screen==='practice')||(k==='shop'&&screen==='development'))?'active':''}" data-act="screen" data-value="${k}">${icon(i)}<span>${l}</span></button>`).join('')}</nav>`;}
function viewHead(title,sub='',right=''){return `<div class="view-head"><div><h1>${title}</h1>${sub?`<p>${sub}</p>`:''}</div><div>${right}</div></div>`;}
function statBars(c){const t=P.teamFor(S,cat,[c.id])[0],lv=t?.level||1;const stats=t?person(c,lv,t.song,t.songLv,t.talent,t.gear,P.teamFor(S,cat)[S.party.indexOf(c.id)]?.bond||0).stats:c.stats;return '<div class="stat-bars">'+STATS.map((k,i)=>`<div><span>${sheetIcon('training',[0,1,2,5,4,3][i],LABEL[k])}${LABEL[k]}</span><b>${stats[k]}</b><i style="--p:${Math.min(100,stats[k]/2.2)}%;--h:${[350,195,45,270,145,20][i]}"></i></div>`).join('')+'</div>'}
function initial(){
 const all=cat.chars.filter(x=>x.series===series);const per=12,pages=Math.ceil(all.length/per);page=Math.min(page,pages-1);const list=all.slice(page*per,(page+1)*per);
 const c=cat.characters[starterPicked||list[0]?.id];starterPicked=c?.id;
 return `<main class="onboarding"><div class="intro-header">${logo()}<span>あなたの事務所をスタート</span></div><div class="intro-grid"><section class="starter-preview">${portrait(c?.id)}<div class="starter-caption"><small>${e(c?.unitName)}</small><h2>${e(c?.name)}</h2><p>${e(c?.passive.name)}</p>${statBars(c)}</div></section><section class="starter-select"><h1>最初のアイドルを選択</h1><p>選んだ1人と同じシリーズから、あと4人の仲間が加わります。</p>${seriesToggle()}<div class="starter-grid">${list.map(x=>`<button class="mini-card ${x.id===c.id?'selected':''}" data-act="starter" data-value="${x.id}">${face(x.id)}<b>${e(x.shortName)}</b><small>${e(x.unitName)}</small></button>`).join('')}</div><div class="pagination">${btn('‹','page','-1')}${page+1} / ${pages}${btn('›','page','1')}</div>${btn('このアイドルで始める','begin',c.id,'primary wide')}</section></div></main>`;
}
function home(){
 const id=S.favorite&&cat.characters[S.favorite]?S.favorite:S.party[0],c=cat.characters[id];
 const own=Object.keys(S.idols).length,ready=A.missions(S,cat,Date.now(),P.levelAt).filter(t=>t.ready).length,st=P.stages.find(x=>P.stageUnlocked(S,x)&&!S.record.clears[x.id])||P.stages.at(-1);
 return `<div class="home-layout"><section class="hero"><div class="hero-shade"></div>${portrait(id,'hero-portrait')}<div class="hero-info"><small>${e(c?.unitName)}</small><h1>${e(c?.name)}</h1><p>Lv.${P.levelAt(S.idols[id]?.xp||0)}　${e(c?.passive.name)}</p>${S.activity?.title?`<small class="equipped-title">${e(S.activity.titles[S.activity.title])}</small>`:''}${btn('アイドル詳細','detail',id,'light')}</div><div class="hero-title">YOUR<br>STAGE<span>∞</span></div></section><section class="dashboard"><div class="dashboard-top"><div><small>次のライブ</small><h2>${e(st.name)}</h2><p>推奨 Lv.${st.level}</p></div>${btn(S.run?'遠征再開':'ライブへ','screen','live','primary')}</div><div class="party-panel"><div class="section-title"><h3>出場メンバー</h3>${btn('編成','screen','idols','small')}</div><div class="party-list">${S.party.map(x=>`<button data-act="detail" data-value="${e(x)}">${face(x)}<span>${e(fmt(x))}</span><small>Lv.${P.levelAt(S.idols[x]?.xp||0)}</small></button>`).join('')}</div></div><div class="quick-grid">${[['idols','育成',3],['dex','図鑑',4],['activity','活動目標'+(ready?' '+ready:''),9],['scout','スカウト',6]].map(([k,l,i])=>`<button data-act="screen" data-value="${k}">${icon(i)}<b>${l}</b></button>`).join('')}</div><div class="collection"><span>所属アイドル <b>${own}/108</b></span><span>楽曲 <b>${Object.keys(S.songs).length}/108</b></span><span>勝利 <b>${S.record.wins}</b></span></div></section></div>`;
}
function stageList(){return stageMode==='unit'?P.unitStages(cat).filter(x=>x.series===unitSeries):stageMode==='event'?P.eventStages(S):stageMode==='endless'?E.ENDLESS:P.stages.filter(st=>!E.isEndless(st))}
function live(){
 if(S.battle)return battleView();
 if(S.run){const st=P.runStage(S.run);return `<div class="route-view">${viewHead(e(st.name),`${E.isEndless(st)?S.run.cleared+'勝 / '+(E.isBoss(S.run)?'ボス戦':'次の勝利へ'):'第 '+(S.run.depth+1)+' 公演 / '+st.nodes}　遠征強化 +${S.run.boost}`,btn('遠征終了','run-end','','ghost'))}<div class="route-overview"><div class="map-stage"></div><div class="route-progress">${Array.from({length:st.nodes||5},(_,i)=>`<span class="${i<(E.isEndless(st)?S.run.cleared%5:S.run.depth)?'done':i===(E.isEndless(st)?S.run.cleared%5:S.run.depth)?'now':''}">${i<(E.isEndless(st)?S.run.cleared%5:S.run.depth)?'✓':i+1+(E.isEndless(st)?Math.floor(S.run.cleared/5)*5:0)}</span>`).join('<i></i>')}</div>${S.run.reward?.length?`<div class="relic-prompt">遠征ボーナスを1つ選択</div><div class="route-choices relic-choices">${P.relicChoices(S.run).map(x=>`<button class="route-choice relic-card" data-act="relic" data-value="${x.id}">${sheetIcon('training',x.icon,x.label)}<strong>${e(x.label)}</strong><small>${e(P.relicText(x))}</small><small>${P.relicCount(S.run,x.id)}/3</small></button>`).join('')}</div>`:`<div class="route-choices">${P.optionsFor(S.run).map(([k,l])=>`<button class="route-choice" data-act="node" data-value="${k}">${icon(k==='training'?3:k==='rest'?8:(k==='elite'||k==='boss')?9:k==='event'?1:k==='draw'?6:2)}<strong>${l}</strong><small>${{live:'CPUライブ',elite:'難易度上昇',boss:'5勝ごとのボス',training:'一時強化',rest:'コンディション回復',event:'ランダムな恩恵',draw:'遠征強化を抽選'}[k]}</small></button>`).join('')}</div>`}<div class="relic-summary">${P.RELICS.filter(x=>P.relicCount(S.run,x.id)).map(x=>`<span title="${e(P.relicText(x))}">${sheetIcon('training',x.icon,x.label)} ×${P.relicCount(S.run,x.id)}</span>`).join('')}</div></div><div class="route-party">${S.run.party.map(id=>`<div>${face(id)}<span>${e(fmt(id))}</span><div class="meter"><i style="width:${Math.round((S.run.condition[id]??1)*100)}%"></i></div></div>`).join('')}</div></div>`}
 const per=8,all=stageList(),pages=Math.ceil(all.length/per);stagePage=Math.min(stagePage,pages-1);const slice=all.slice(stagePage*per,(stagePage+1)*per),off=P.offlinePreview(S);
 return `${viewHead('ライブ','大会を攻略して次のステージを解放',`<span class="pill">クリア ${Object.keys(S.record.clears).length}/${P.stages.length-1}</span>`)}<div class="live-layout"><div class="stage-browser"><div class="stage-tabs">${[['league','通常'],['event','期間'],['unit','ユニット杯'],['endless','無限']].map(([k,l])=>btn(l,'stage-mode',k,stageMode===k?'primary small':'small')).join('')}${stageMode==='unit'?btn(unitSeries.toUpperCase(),'unit-series','','small'):''}</div><div class="stage-grid ${stageMode==='endless'?'endless-grid':''}">${slice.map(st=>`<button class="stage-card ${P.stageUnlocked(S,st,cat)?'':'locked'}" data-act="run" data-value="${st.id}" style="--bg:url('assets/${st.bg}.webp')"><div><small>${P.stageCleared(S,st)?'CLEARED':P.stageUnlocked(S,st,cat)?'LIVE':'LOCKED'}</small><h3>${e(st.name)}</h3><span>推奨 Lv.${st.level}${P.stageReason(S,st,cat)?' · '+e(P.stageReason(S,st,cat)):st.unitId?' · 同所属 '+st.required+'人':''}</span>${E.isEndless(st)?`<small>最高 ${E.endlessRecord(S,st.id)}勝 / 今月 ${E.endlessMonthly(S,st.id)}勝</small>`:''}</div></button>`).join('')}<div class="pagination wide">${btn('‹','stage-page','-1')}${stagePage+1} / ${pages}${btn('›','stage-page','1')}</div></div></div><aside class="side-panel"><div class="section-title"><h2>放置周回</h2>${icon(8)}</div>${off?`<div class="offline-result"><b>${e(off.stage)}</b><p>${off.hours.toFixed(1)} / 24時間</p><div class="meter"><i style="width:${off.hours/24*100}%"></i></div><p>EXP ${num(off.xp)}　¥ ${num(off.money)}</p>${btn('報酬受取','offline-claim','','primary wide')}</div>`:`<p>クリア済みの大会で放置周回を開始できます。</p><select id="offline-stage"><option value="">大会を選択</option>${P.stages.filter(st=>S.record.clears[st.id]).map(st=>`<option value="${st.id}">${e(st.name)}</option>`).join('')}</select>${btn('周回開始','offline-start','','primary wide')}`}<div class="event-list"><h3>ユニット杯制覇</h3><p>${Object.keys(S.record.unitClears||{}).length} / 72</p>${btn('ユニット杯へ','stage-mode','unit','small')}${btn('活動目標','screen','activity','small')}${btn('フリーライブ','screen','practice','small')}</div></aside></div>`;
}
function statusIcons(a){
 const arr=[];if(a.nextPower>0||a.ultimateBoost>0||Object.values(a.attrBoost||{}).some(x=>x>0))arr.push([0,'アピール強化']);if(a.guard>0||a.shield>0)arr.push([1,'被アピール軽減']);if(a.nextHeal>0)arr.push([2,'次の回復']);if(a.nextGauge>0||a.carry>0)arr.push([3,'ゲージ強化']);if(a.weak>0||a.nextPower<0)arr.push([4,'アピール弱体']);if(a.weakGauge>0)arr.push([7,'ゲージ獲得弱体']);if(a.nextCrit>0)arr.push([8,'会心強化']);return `<div class="status-row">${arr.map(([i,l])=>sheetIcon('status',i,l)).join('')}</div>`;
}
function meter(a){return `<div class="hp-line"><b>HP</b><span>${a.hp}/${a.maxHp}</span></div><div class="meter hp"><i style="width:${a.hp/a.maxHp*100}%"></i></div><div class="meter gauge"><i style="width:${a.gauge}%"></i><span>必殺技 ${a.gauge}%</span></div>${statusIcons(a)}`;}
function battleView(b=S.battle,free=false){
 const a=b.teams[0][b.index[0]],d=b.teams[1][b.index[1]],local=free&&practiceMode==='local',control=local?b.turn:0,active=b.teams[control][b.index[control]],act=legalActions(b,control);if(!a||!d)return '<div class="loading">結果を集計中…</div>';
 const sc=cat.songMap[active.song],fx=lastFx;lastFx=null;return `<div class="battle-layout"><div class="battle-top"><div class="battle-stats left"><small>${local?'PLAYER 1':'YOUR IDOL'}　Lv.${a.level}</small><h2>${e(a.name)}</h2>${meter(a)}<div class="queue">${b.teams[0].map((x,i)=>`<span class="${i<b.index[0]?'dead':i===b.index[0]?'now':''}">${face(x.id)}</span>`).join('')}</div></div><div class="versus"><b>VS</b><small>第 ${b.duel} 対決</small><span>${local?'PLAYER '+(b.turn+1)+' のアピール':b.turn===0?'あなたのアピール':'CPUのアピール'}</span></div><div class="battle-stats right"><small>${local?'PLAYER 2':'RIVAL'}　Lv.${d.level}</small><h2>${e(d.name)}</h2>${meter(d)}<div class="queue">${b.teams[1].map((x,i)=>`<span class="${i<b.index[1]?'dead':i===b.index[1]?'now':''}">${face(x.id)}</span>`).join('')}</div></div></div><div class="battle-stage"><div class="battle-person one ${b.turn===0?'performing':''}">${portrait(a.id)}</div><div class="battle-person two ${b.turn===1?'performing':''}">${portrait(d.id)}</div><div class="audience"></div>${fx&&fx.action==='ultimate'?`<div class="song-cut-in"><div class="song-art"><img src="${ASSET_BASE+e(fx.art)}" alt="" onerror="this.hidden=true"><span>♪</span></div><div><small>ULTIMATE LIVE</small><b>${e(fx.title)}</b></div></div>`:''}${fx&&fx.action!=='ultimate'?`<div class="appeal-flash ${fx.side===0?'left':'right'}">${e(fx.action==='guard'?'ステージを整える':LABEL[fx.action])}${fx.damage>0?` <b>−${fx.damage}</b>`:''}</div>`:''}<div class="battle-call">${e(b.logs.at(-1)||'SHOW TIME')}</div></div><div class="battle-controls"><div class="control-row">${TYPES.map((k,i)=>`<button class="appeal a${i}" data-act="action" data-value="${k}" ${!act.includes(k)||auto?'disabled':''}><small>APPEAL</small><b>${sheetIcon('training',i,LABEL[k])}${LABEL[k]}</b><span>${active.stats[k]}</span></button>`).join('')}<button class="appeal guard" data-act="action" data-value="guard" ${!act.includes('guard')||auto?'disabled':''}><small>SUPPORT</small><b>${sheetIcon('training',4,'整える')}整える</b></button><button class="appeal ultimate" data-act="action" data-value="ultimate" ${!act.includes('ultimate')||auto?'disabled':''}><small>ULTIMATE</small><b>${e(sc?.title||'必殺技')}</b></button></div><div class="battle-bottom"><span>${e(b.logs.slice(-3,-1).join(' / '))}</span><div>${local?'':btn(auto?'AUTO ON':'AUTO OFF','auto','','small '+(auto?'primary':''))}${local?'':btn(speed+'×','speed','','small')}${free?btn('終了','practice-stop','','small'):''}</div></div></div></div>`;
}
function initPractice(){
 if(practiceTeams)return;
 const ids=cat.chars.map(c=>c.id);
 practiceTeams=[ids.slice(0,5),ids.slice(54,59)];
}
function practice(){
 if(practiceBattle)return battleView(practiceBattle,true);
 initPractice();
 return `${viewHead('フリーライブ','育成・通貨・実績には影響しません',btn('戻る','screen','live','small'))}<div class="practice-toolbar"><div class="seg">${[['cpu','CPU戦'],['local','2人対戦']].map(([k,l])=>btn(l,'practice-mode',k,practiceMode===k?'current':'')).join('')}</div><div class="seg">${[1,3,5].map(n=>btn(n+'対'+n,'practice-size',String(n),practiceSize===n?'current':'')).join('')}</div><label>固定Lv.<select id="practice-level">${[1,25,50,100].map(n=>`<option value="${n}" ${practiceLevel===n?'selected':''}>${n}</option>`).join('')}</select></label></div><div class="practice-teams">${practiceTeams.map((team,side)=>`<section class="practice-team"><h2>${side===0?'PLAYER 1':practiceMode==='cpu'?'CPU':'PLAYER 2'} ${btn('おまかせ','practice-random',String(side),'small')}</h2>${team.slice(0,practiceSize).map((id,i)=>`<label class="practice-slot">${face(id)}<span>${i+1}</span><select data-practice-side="${side}" data-practice-slot="${i}">${cat.chars.map(c=>`<option value="${c.id}" ${id===c.id?'selected':''}>${e(c.shortName)} · ${e(c.unitName)}</option>`).join('')}</select></label>`).join('')}</section>`).join('')}</div>${btn('ライブ開始','practice-start','','primary wide')}`;
}
function ownedList(){
 let list=Object.keys(S.idols).filter(id=>cat.characters[id]&&(rosterSeries==='all'||cat.characters[id].series===rosterSeries)&&(rosterUnit==='all'||cat.characters[id].unitId===rosterUnit));
 return list.sort((a,b)=>{if(rosterSort==='party')return Number(S.party.includes(b))-Number(S.party.includes(a))||S.idols[b].xp-S.idols[a].xp;if(rosterSort==='level')return S.idols[b].xp-S.idols[a].xp;if(rosterSort==='low')return S.idols[a].xp-S.idols[b].xp;if(rosterSort==='fans')return (S.activity?.fans[b]||0)-(S.activity?.fans[a]||0);return cat.characters[a].name.localeCompare(cat.characters[b].name,'ja')});
}
function idols(){
 const list=ownedList();if(!list.length)return viewHead('アイドル','条件に一致するアイドルがいません',btn('絞り込み','roster-filter','','small')+btn('編成保存','preset-menu','','small'));if(!list.includes(selectId))selectId=list[0];const c=cat.characters[selectId],a=S.idols[selectId],lv=P.levelAt(a.xp),p=S.party.includes(c.id);
 return `${viewHead('アイドル',`表示 ${list.length}/${Object.keys(S.idols).length} 人　出場 ${S.party.length}/5`,btn('絞込','roster-filter','','small')+btn('編成保存','preset-menu','','small')+btn('編成順','party-order','','ghost'))}<div class="idol-layout"><aside class="roster-list">${list.map(id=>`<button class="roster-item ${selectId===id?'selected':''}" data-act="detail" data-value="${id}">${face(id)}<div><b>${e(fmt(id))}</b><small>Lv.${P.levelAt(S.idols[id].xp)}</small></div>${S.party.includes(id)?'<span class="party-tag">出場</span>':''}</button>`).join('')}</aside><div class="idol-preview">${portrait(c.id)}<div class="idol-name"><small>${e(c.unitName)}</small><h2>${e(c.name)}</h2><b>Lv.${lv}</b><small>${A.fanRank(S.activity?.fans[c.id]||0)} · ${num(S.activity?.fans[c.id])} ファン</small></div></div><aside class="detail-panel"><div class="section-title"><h3>ステータス</h3>${btn(p?'編成解除':'編成追加','party',c.id,'small '+(p?'':'primary'))}</div>${statBars(c)}<div class="combat-values"><span>最大HP <b>${person(c,lv,a.song,1,a.talent,P.teamFor(S,cat,[c.id])[0]?.gear,P.teamFor(S,cat)[S.party.indexOf(c.id)]?.bond||0).maxHp}</b></span><span>先攻に影響：技術・ダンス</span></div><div class="exp-line"><span>EXP ${num(a.xp)}</span><span>${lv===100?'MAX':num(P.xpAt(lv+1)-a.xp)+' 次のLv'}</span></div><div class="meter"><i style="width:${lv===100?100:Math.max(0,(a.xp-P.xpAt(lv))/(P.xpAt(lv+1)-P.xpAt(lv))*100)}%"></i></div><div class="ability"><small>固有能力</small><b>${e(c.passive.name)}</b><p>${e(c.passive.rule)}</p></div><label>装備楽曲<select id="equipment" data-id="${c.id}">${Object.keys(S.songs).filter(id=>cat.songMap[id]).map(id=>`<option value="${id}" ${P.teamFor(S,cat,[c.id])[0]?.song===id?'selected':''}>${e(cat.songMap[id].title)} Lv.${P.songLevel(S.songs[id].xp)}</option>`).join('')}</select></label><label>アクセサリー<select id="accessory" data-id="${c.id}"><option value="">装備なし</option>${P.ACCESSORIES.filter(x=>S.accessories?.[x.id]).map(x=>`<option value="${x.id}" ${a.accessory===x.id?'selected':''}>${e(x.name)} (${LABEL[x.stat]}+${x.value})</option>`).join('')}</select></label><small>編成メンバーとの絆 ${S.party.filter(id=>id!==c.id).map(id=>e(fmt(id))+':Lv.'+P.bondLevel(S.bonds?.[P.bondKey(c.id,id)])).join(' / ')||'なし'}</small><div class="detail-actions">${btn('特訓 ¥'+num(P.TRAIN_PRICE),'train',c.id,'primary')}${btn('10回 ¥'+num(P.TRAIN_PRICE*10),'train10',c.id,'small')}${btn('才能開花 '+(a.talent||0)+'/5','awaken',c.id)}${btn('ホームに設定','favorite',c.id,'small')}${btn('育成目標','idol-goals',c.id,'small')}${Object.values(cat.costumeMap).some(x=>x.baseId===c.id&&S.costumes?.owned[x.id])?btn('衣装','costume-equip-menu',c.id,'small'):''}</div><small>才能の欠片 ${a.shards}　万能 ${S.universal}　熟練 ${a.mastery}</small></aside></div>`;
}
function visibleSongs(){return cat.songs.filter(x=>(songOwned==='all'||!!S.songs[x.id])&&(songAttr==='all'||x.attribute===songAttr))}
function songs(){
 const list=visibleSongs(),pages=Math.max(1,Math.ceil(list.length/6));songPage=Math.min(songPage,pages-1);
 return `${viewHead('楽曲',`獲得済み ${Object.keys(S.songs).length}/108`)}<div class="song-toolbar"><div class="seg">${[['owned','所持'],['all','全楽曲']].map(([k,l])=>btn(l,'song-owned',k,songOwned===k?'current':'')).join('')}</div><div class="seg">${[['all','全属性'],...TYPES.map(k=>[k,LABEL[k]])].map(([k,l])=>btn(l,'song-attr',k,songAttr===k?'current':'')).join('')}</div></div><div class="song-list paged-songs">${list.slice(songPage*6,(songPage+1)*6).map(s=>`<button class="song-card ${S.songs[s.id]?'':'song-missing'}" data-act="song-detail" data-value="${s.id}"><div class="song-art"><img src="${ASSET_BASE+e(s.sourceArtwork)}" alt="" loading="lazy" onerror="this.hidden=true"><span>♪</span></div><div><small>${e(cat.characters[s.ownerId].shortName)} · ${S.songs[s.id]?'Lv.'+P.songLevel(S.songs[s.id].xp):'未所持'}</small><h3>${e(s.title)}</h3><p>${sheetIcon('training',TYPES.indexOf(s.attribute),LABEL[s.attribute])}${LABEL[s.attribute]} ×${s.power.toFixed(2)}</p>${S.songs[s.id]?`<div class="meter"><i style="width:${Math.min(100,P.songLevel(S.songs[s.id].xp)/20*100)}%"></i></div>`:''}</div></button>`).join('')||'<p>該当する楽曲がありません</p>'}</div><div class="pagination">${btn('‹','song-page','-1')}${songPage+1} / ${pages}${btn('›','song-page','1')}</div>`;
}
function scout(){
 return `${viewHead('スカウト','通常アイドルはシリーズ内で全員同じ排出確率',seriesToggle()+btn('衣装','costume-menu','','small')+btn('交換所','exchange-menu','','small'))}<div class="scout-grid"><section class="scout-card idol-scout"><small>${series.toUpperCase()} / 54人</small><h2>アイドルスカウト</h2><div class="scout-faces">${cat.chars.filter(c=>c.series===series).slice(0,4).map(c=>face(c.id)).join('')}</div><p>キャラクター1人につき 1/54</p><div class="draw-buttons">${btn('1回 ◆300','draw','idol:1','primary')}${btn('10回 ◆3,000','draw','idol:10')}</div></section><section class="scout-card song-scout"><small>${series.toUpperCase()} / 54曲</small><h2>楽曲スカウト</h2><div class="vinyl"><i></i><b>♪</b></div><p>108曲の必殺技を集めよう</p><div class="draw-buttons">${btn('1回 ◆180','draw','song:1','primary')}${btn('10回 ◆1,800','draw','song:10')}</div></section></div>`;
}
function shop(){return `${viewHead('事務所','施設を強化して育成を効率化',btn('育成研修','screen','development','small'))}<div class="office-layout"><div class="facility-grid">${[['studio','レッスンスタジオ',3,'獲得経験値 +5% / Lv'],['office','マネジメント室',0,'放置経験値 +4% / Lv']].map(([k,t,i,d])=>`<article class="facility"><div class="facility-icon">${icon(i)}</div><h2>${t}</h2><p>Lv.${S.levels[k]} / 10</p><p>${d}</p>${btn('強化 ¥'+num(1200*S.levels[k]*S.levels[k]),'facility',k,'primary wide')}</article>`).join('')}</div><section class="gear-shop"><h3>アクセサリーショップ</h3><div class="gear-scroll">${P.ACCESSORIES.map(x=>`<article class="gear-card">${sheetIcon('training',({vocal:0,dance:1,charm:2,technique:5,mental:4,stamina:3}[x.stat]),LABEL[x.stat])}<b>${e(x.name)}</b><small>${LABEL[x.stat]}+${x.value} / 所持 ${S.accessories?.[x.id]||0}</small>${btn('¥'+num(x.cost),'buy-gear',x.id,'small')}</article>`).join('')}</div></section></div>`;}
function dexItems(){return cat.chars.filter(c=>c.series===dexSeries&&(dexFilter==='all'||(dexFilter==='owned'?!!S.idols[c.id]:!S.idols[c.id])))}
function dex(){
 const list=dexItems(),per=12,pages=Math.max(1,Math.ceil(list.length/per));dexPage=Math.min(dexPage,pages-1);
 return `${viewHead('アイドル図鑑',`所属 ${Object.keys(S.idols).length} / 108`,btn('活動目標','screen','activity','small'))}<div class="dex-controls"><div class="seg">${['jodol','dandol'].map(k=>btn(k.toUpperCase(),'dex-series',k,dexSeries===k?'current':'')).join('')}</div><div class="seg">${[['all','全員'],['owned','所持'],['missing','未所持']].map(([k,l])=>btn(l,'dex-filter',k,dexFilter===k?'current':'')).join('')}</div></div><div class="dex-grid">${list.slice(dexPage*per,(dexPage+1)*per).map(c=>`<button class="dex-card ${S.idols[c.id]?'owned':'missing'}" data-act="dex-detail" data-value="${c.id}">${face(c.id)}<div><small>${e(c.unitName)}</small><b>${e(c.shortName)}</b><span>${S.idols[c.id]?'Lv.'+P.levelAt(S.idols[c.id].xp):'未所持'}</span></div></button>`).join('')||'<p>該当するアイドルはいません</p>'}</div><div class="pagination">${btn('‹','dex-page','-1')}${dexPage+1} / ${pages}${btn('›','dex-page','1')}</div>`;
}
function tasks(){return A.missions(S,cat,Date.now(),P.levelAt).filter(x=>x.scope===taskScope)}
function rewardText(reward){return Object.entries(reward).map(([k,v])=>({money:'¥',jewels:'◆',medals:'★',universal:'万能欠片 ×',styleTickets:'衣装チケット ×'}[k]||'')+num(v)).join('　')}
function activity(){
 const list=tasks().sort((a,b)=>Number(b.ready)-Number(a.ready)||Number(a.claimed)-Number(b.claimed));const per=4,pages=Math.max(1,Math.ceil(list.length/per));taskPage=Math.min(taskPage,pages-1);
 return `${viewHead('活動目標','ミッション・実績・称号',btn('称号','title-menu','','small'))}<div class="activity-tabs">${[['day','毎日'],['week','週間'],['month','月間'],['achievement','実績']].map(([k,l])=>btn(l,'task-scope',k,taskScope===k?'primary small':'small')).join('')}</div><div class="mission-grid">${list.slice(taskPage*per,(taskPage+1)*per).map(t=>`<article class="mission-card ${t.ready?'ready':''}"><div class="mission-name"><b>${e(t.name)}</b><small>${num(t.value)} / ${num(t.goal)}</small></div><div class="meter"><i style="width:${100*t.value/t.goal}%"></i></div><div class="mission-reward"><span>${rewardText(t.reward)}${t.title?' · '+e(t.title):''}</span>${t.claimed?'<small>受取済み</small>':t.ready?btn('受取','claim-mission',t.id,'primary small'):'<small>進行中</small>'}</div></article>`).join('')}</div><div class="pagination">${btn('‹','task-page','-1')}${taskPage+1} / ${pages}${btn('›','task-page','1')}</div>`;
}
function settings(){return `${viewHead('設定','セーブのバックアップ・復旧')}<div class="settings-grid"><article class="side-panel"><h2>セーブデータ</h2><p>自動保存中。端末のデータ削除に備え、JSONを定期的に保存してください。</p>${btn('エクスポート','export','','primary wide')}<label class="import-label">インポート<input type="file" id="import-file" accept=".json,application/json"></label><small>取り込み前のデータはバックアップされます。</small>${btn('取込前バックアップを保存','export-backup','','small wide')}</article><article class="side-panel"><h2>プレイ記録</h2><p>勝利数 ${S.record.wins} / 敗北数 ${S.record.losses}</p><p>スカウト ${S.record.draws} 回 / 楽曲 ${S.record.songDraws} 回</p><p>旧無限記録 ${S.record.peak} 公演</p>${E.ENDLESS.map(st=>`<p>${e(st.name)}：${E.endlessRecord(S,st.id)}勝</p>`).join('')}<p>データ形式 v${S.schemaVersion}</p><p>開発版 0.6</p></article></div>`;}
function lessonRoom(){
 const available=Object.keys(S.idols).filter(id=>cat.characters[id]&&D.lessonEligible(S,id,P.levelAt)&&!Object.values(S.development.lessons).some(l=>l.id===id));
 return `${viewHead('育成研修','編成外のアイドルに8時間のレッスン',btn('戻る','screen','shop','small'))}<div class="lesson-grid">${[1,2].map(slot=>{const l=D.lessonPreview(S,slot),enabled=slot<=D.lessonSlots(S);return `<article class="side-panel lesson-card"><h2>研修室 ${slot}</h2>${!enabled?`<p>事務所施設 Lv.${slot===1?3:7} で解放</p>`:l?`<div class="lesson-idol">${face(l.id)}<b>${e(fmt(l.id))}</b></div><p>EXP +${num(l.xp)}</p><div class="meter"><i style="width:${100*(1-l.remaining/l.duration)}%"></i></div><p>${l.ready?'受取可能':'残り '+Math.ceil(l.remaining/60000)+'分'}</p>${l.ready?btn('研修報酬受取','lesson-claim',slot,'primary wide'):btn('更新','refresh','','small')}${btn('中止（返金なし）','lesson-cancel-menu',slot,'small')}`:`<p>¥${D.LESSON_PRICE} / 8時間</p><label>対象<select id="lesson-${slot}"><option value="">アイドルを選択</option>${available.map(id=>`<option value="${e(id)}">${e(fmt(id))} Lv.${P.levelAt(S.idols[id].xp)}</option>`).join('')}</select></label>${available.length?btn('研修開始','lesson-start',slot,'primary wide'):'<p>対象となる編成外アイドルがいません</p>'}`}</article>`}).join('')}</div>`;
}
function modalHtml(){
 if(!modal)return '';
 let body='';
 if(modal.kind==='starter'){body=`<h2>事務所に仲間が加わりました！</h2><div class="result-idols">${modal.ids.map(id=>`<div>${face(id)}<b>${e(fmt(id))}</b></div>`).join('')}</div>${btn('ホームへ','close-modal','','primary wide')}`;}
 else if(modal.kind==='idol-goals'){body=`<h2>${e(fmt(modal.id))} の育成目標</h2><div class="goal-list">${D.idolGoals(S,modal.id,P.levelAt).map(g=>`<article class="goal-row"><b>${e(g.name)}</b><small>Lv.${g.progress.level}/${g.level} · 熟練 ${g.progress.mastery}/${g.mastery} · ファン ${g.progress.fans}/${g.fans}</small><small>${rewardText(g.reward)}</small>${g.claimed?'<span>受取済</span>':g.ready?btn('受取','claim-idol-goal',modal.id+'|'+g.id,'primary small'):'<span>未達成</span>'}</article>`).join('')}</div>${btn('閉じる','close-modal','','wide')}`;}
 else if(modal.kind==='lesson-cancel'){body=`<h2>研修を中止しますか？</h2><p>経験値は得られず費用は戻りません。</p>${btn('中止する','lesson-cancel',modal.slot,'primary wide')}${btn('戻る','close-modal','','wide')}`;}
 else if(modal.kind==='costume'){const banners=Object.values(cat.costumeBanners).filter(b=>b.outfitIds.length);body=`<h2>特別衣装スカウト</h2><p>衣装チケット ${num(S.styleTickets)} 枚</p><small>衣装排出率 8% / 20回以内に衣装確定。性能は変化しません。</small>${banners.length?banners.map(b=>`<article class="costume-banner"><b>${e(b.name)}</b><p>確定まであと ${C.COSTUME_PITY-(S.costumes.pity[b.id]||0)}回</p>${btn('1回 / チケット1枚','costume-draw',b.id,'primary wide')}</article>`).join(''):'<div class="costume-banner"><b>開催前</b><p>衣装イラスト未登録。チケットは保存されます。</p></div>'}${btn('閉じる','close-modal','','wide')}`;}
 else if(modal.kind==='costume-result'){const r=modal.result,x=cat.costumeMap[r.id];body=`<h2>衣装スカウト結果</h2>${r.rare?`<div class="outfit-result"><img src="${e(x.portrait)}" alt="${e(x.name)}"><b>${e(x.name)}</b><p>${r.duplicate?'衣装重複：万能欠片 +5':'NEW COSTUME'}</p></div>`:'<p>メダル +2</p>'}${btn('戻る','costume-menu','','primary wide')}`;}
 else if(modal.kind==='costume-equip'){const id=modal.id;body=`<h2>衣装変更 · ${e(fmt(id))}</h2><select id="costume-equip"><option value="">通常衣装</option>${Object.values(cat.costumeMap).filter(x=>x.baseId===id&&S.costumes.owned[x.id]).map(x=>`<option value="${e(x.id)}" ${S.costumes.equipped[id]===x.id?'selected':''}>${e(x.name)}</option>`).join('')}</select>${btn('変更','costume-equip',id,'primary wide')}${btn('閉じる','close-modal','','wide')}`;}
 else if(modal.kind==='roster-filter'){
 const units=[...new Map(cat.chars.filter(c=>rosterSeries==='all'||c.series===rosterSeries).map(c=>[c.unitId,c])).values()];
 body=`<h2>アイドル絞り込み</h2><label>シリーズ<select id="roster-series">${[['all','すべて'],['jodol','JODOL'],['dandol','DANDOL']].map(([k,l])=>`<option value="${k}" ${rosterSeries===k?'selected':''}>${l}</option>`).join('')}</select></label><label>ユニット<select id="roster-unit"><option value="all">すべて</option>${units.map(c=>`<option value="${c.unitId}" ${rosterUnit===c.unitId?'selected':''}>${e(c.unitName)}</option>`).join('')}</select></label><label>並び順<select id="roster-sort">${[['party','出場メンバー優先'],['level','レベル高い順'],['low','レベル低い順'],['fans','ファン数順'],['name','名前順']].map(([k,l])=>`<option value="${k}" ${rosterSort===k?'selected':''}>${l}</option>`).join('')}</select></label>${btn('適用','close-modal','','primary wide')}`;
 }
 else if(modal.kind==='presets'){body=`<h2>編成プリセット</h2><p>最大6枠。メンバーと出場順を保存します。</p><div class="preset-grid">${Array.from({length:P.PRESET_SLOTS},(_,i)=>{const slot=i+1,ids=S.presets?.[slot];return `<article class="preset-slot"><div><b>編成 ${slot}</b><div class="preset-faces">${ids?.map(id=>face(id)).join('')||'<small>未登録</small>'}</div></div><div>${btn(ids?'上書き':'保存','preset-save',String(slot),'small')}${ids?btn('使用','preset-load',String(slot),'primary small'):''}</div></article>`}).join('')}</div>${btn('閉じる','close-modal','','wide')}`;}
 else if(modal.kind==='song'){const song=cat.songMap[modal.id],own=S.songs[song.id];body=`<div class="song-detail"><div class="song-art"><img src="${ASSET_BASE+e(song.sourceArtwork)}" alt="" onerror="this.hidden=true"><span>♪</span></div><div><small>${e(cat.characters[song.ownerId].name)}</small><h2>${e(song.title)}</h2><p>${e(songDescription(song))}</p><p>${own?'Lv.'+P.songLevel(own.xp):'未所持'} · 本人の装備は威力+8%</p></div></div>${own?`<label>装備するアイドル<select id="song-equip-id"><option value="">選択</option>${Object.keys(S.idols).filter(id=>cat.characters[id]).map(id=>`<option value="${id}">${e(fmt(id))}${S.idols[id].song===song.id?'（装備中）':''}</option>`).join('')}</select></label>${btn('装備','song-equip',song.id,'primary wide')}<div class="detail-actions">${btn('楽曲強化 ¥'+num(P.SONG_TRAIN_PRICE),'song-train',song.id,'small')}${btn('10回強化','song-train10',song.id,'small')}</div>`:''}${btn('閉じる','close-modal','','wide')}`;}
 else if(modal.kind==='swap'){body=`<h2>${e(fmt(modal.id))} と入れ替える</h2><div class="order-list">${S.party.map(id=>`<div>${face(id)}<b>${e(fmt(id))}</b>${btn('交代','swap-party',id,'small')}</div>`).join('')}</div>${btn('キャンセル','close-modal','','wide')}`;}
 else if(modal.kind==='dex'){const c=cat.characters[modal.id];body=`<div class="dex-modal">${portrait(c.id)}<div><small>${e(c.unitName)}</small><h2>${e(c.name)}</h2>${statBars(c)}<div class="ability"><b>${e(c.passive.name)}</b><p>${e(c.passive.rule)}</p></div><p>固有楽曲：${e(cat.songMap[c.signatureSongId].title)}</p></div></div>${S.idols[c.id]?btn('育成へ','dex-train',c.id,'primary wide'):''}${btn('閉じる','close-modal','','wide')}`;}
 else if(modal.kind==='title'){body=`<h2>称号</h2><label>ホームに表示<select id="title-select"><option value="">なし</option>${Object.entries(S.activity?.titles||{}).map(([id,t])=>`<option value="${e(id)}" ${S.activity.title===id?'selected':''}>${e(t)}</option>`).join('')}</select></label>${btn('完了','close-modal','','primary wide')}`;}
 else if(modal.kind==='draw'){body=`<h2>スカウト結果</h2><div class="draw-results">${modal.results.map((r,i)=>modal.type==='idol'?`<div class="draw-result ${r.duplicate?'':'new-reveal'}" style="--delay:${i*65}ms"><div class="reveal-frame ${r.duplicate?'repeat':'new'}">${face(r.id)}</div><b>${e(fmt(r.id))}</b><small>${r.duplicate?'欠片 +'+(r.shards||r.universal||0):'NEW'}</small></div>`:`<div class="draw-result ${r.duplicate?'':'new-reveal'}" style="--delay:${i*65}ms"><div class="reveal-frame music"><div class="song-art"><img src="${ASSET_BASE+e(cat.songMap[r.id]?.sourceArtwork)}" alt="" onerror="this.hidden=true"><span>♪</span></div></div><b>${e(cat.songMap[r.id]?.title)}</b><small>${r.duplicate?'強化素材':'NEW'}</small></div>`).join('')}</div>${btn('閉じる','close-modal','','primary wide')}`;}
 else if(modal.kind==='practice-result'){body=`<div class="result-heading win">${modal.winner===0?'PLAYER 1':practiceMode==='local'?'PLAYER 2':'CPU'} WIN</div><h2>フリーライブ終了</h2><p>この試合で育成・報酬は変化していません。</p>${btn('編成に戻る','close-modal','','primary wide')}`;}
 else if(modal.kind==='result'){const r=modal.result;body=`<div class="result-heading ${r.win?'win':'lose'}">${r.win?'VICTORY':'LIVE END'}</div><h2>${r.win?'ライブ成功！':'ライブ終了'}</h2><div class="rewards"><div><small>経験値</small><b>+${num(r.xp)}</b></div><div><small>マネー</small><b>+${num(r.money)}</b></div><div><small>ジュエル</small><b>+${num(r.jewels)}</b></div></div>${r.endlessWins!==null&&r.endlessWins!==undefined?`<p>無限ライブ：${r.endlessWins}勝</p>${(r.endlessRewards||[]).map(g=>`<small class="goal-row">${g.goal}勝達成 · ★${g.medals}${g.tickets?' / 衣装チケット '+g.tickets:''}</small>`).join('')}`:''}${btn(r.ended?'大会一覧へ':'次の公演へ','close-modal','','primary wide')}`;}
 else if(modal.kind==='order'){body=`<h2>出場順</h2><div class="order-list">${S.party.map((id,i)=>`<div>${face(id)}<b>${i+1}. ${e(fmt(id))}</b>${btn('↑','reorder',i+':-1','small')}${btn('↓','reorder',i+':1','small')}</div>`).join('')}</div>${btn('完了','close-modal','','primary wide')}`;}
 else if(modal.kind==='exchange'){body=`<h2>メダル交換所</h2><p>未所持のアイドル ★120 / 楽曲 ★80</p><label>アイドル<select id="exchange-idol"><option value="">選択</option>${cat.chars.filter(x=>!S.idols[x.id]).map(x=>`<option value="${x.id}">${e(x.name)} / ${x.series.toUpperCase()}</option>`).join('')}</select></label>${btn('アイドルを交換','exchange','idol','primary wide')}<label>楽曲<select id="exchange-song"><option value="">選択</option>${cat.songs.filter(x=>!S.songs[x.id]).map(x=>`<option value="${x.id}">${e(x.title)} / ${e(fmt(x.ownerId))}</option>`).join('')}</select></label>${btn('楽曲を交換','exchange','song','primary wide')}${btn('閉じる','close-modal','','wide')}`;}
 else if(modal.kind==='import'){body=`<h2>セーブデータを取り込む？</h2><p>現在のデータを置き換えます。エクスポートしてから取り込むことをおすすめします。</p>${btn('取り込む','confirm-import','','primary wide')}${btn('キャンセル','close-modal','','wide')}`;}
 return `<div class="modal-back"><section class="modal ${modal.kind==='draw'?'reveal':''}" role="dialog" aria-modal="true">${body}</section></div>`;
}
function render(){
 if(!S){app.innerHTML=`<div class="loading recovery"><h1>セーブの読み込みエラー</h1><p>${e(recoveryError)}</p><button data-act="reload" class="btn">再読み込み</button>${recoveryError?.includes('新しいバージョン')?'':`<label class="import-label">保存ファイルから復旧<input type="file" id="import-file" accept=".json,application/json"></label>`}${btn('取込前バックアップを保存','export-backup','','small')}</div>`+modalHtml();return;}
 if(!S.started){app.innerHTML=initial()+modalHtml();return;}
 const views={home,live,idols,songs,scout,shop,settings,dex,activity,practice,development:lessonRoom};
 app.innerHTML=`<div class="app-shell">${header()}<main class="view view-${screen}">${(views[screen]||home)()}</main>${nav()}</div>${modalHtml()}${saveConflict?`<div class="save-conflict"><p>ほかの画面でセーブが更新されました。</p>${btn('再読み込み','reload','','primary')}${btn('この画面の控えを保存','export','','small')}</div>`:''}`;
}
function stopTimer(){if(timer){clearTimeout(timer);timer=null}}
function schedule(){
 stopTimer();const b=practiceBattle||S.battle;if(saveConflict||!b||b.winner!==null||modal)return;if(practiceBattle&&practiceMode==='local')return;if(b.turn===0&&!auto)return;
 timer=setTimeout(()=>{const next=practiceBattle||S.battle;if(!next||modal)return;perform(chooseCPU(next,cat))},Math.max(70,650/speed));
}
function commit(save=true){render();if(S){if(save)persistNow();schedule()}}
function perform(action){
 try{const b=practiceBattle||S.battle;if(!b)return;const free=!!practiceBattle,side=b.turn,actor=b.teams[side][b.index[side]],target=b.teams[1-side][b.index[1-side]],hp=target.hp,song=cat.songMap[actor.song];step(b,cat,action);lastFx={action,side,damage:Math.max(0,hp-target.hp),title:song?.title,art:song?.sourceArtwork};if(b.winner!==null){if(free){modal={kind:'practice-result',winner:b.winner};practiceBattle=null;}else{const result=P.settleBattle(S,cat);modal={kind:'result',result};}auto=false;}commit(!free)}catch(x){toast(x.message)}
}
app.addEventListener('click',async ev=>{
 const el=ev.target.closest('[data-act]');if(!el||el.disabled||locked)return;
 const k=el.dataset.act,v=el.dataset.value;if(saveConflict&&!['reload','export'].includes(k))return;
 try{
 switch(k){
 case 'idol-goals':modal={kind:'idol-goals',id:v};break;
 case 'claim-idol-goal':{const [id,key]=v.split('|');const g=D.claimIdolGoal(S,id,key,P.levelAt);toast('報酬受取 '+rewardText(g.reward));break;}
 case 'lesson-start':D.startLesson(S,document.querySelector('#lesson-'+v)?.value,Number(v),P.levelAt);toast('研修を開始しました');break;
 case 'lesson-claim':{const r=D.claimLesson(S,Number(v),P.XP_CAP);toast(e(fmt(r.id))+' EXP +'+num(r.xp));break;}
 case 'lesson-cancel-menu':modal={kind:'lesson-cancel',slot:Number(v)};break;
 case 'lesson-cancel':D.cancelLesson(S,Number(v));modal=null;break;
 case 'refresh':break;
 case 'costume-menu':modal={kind:'costume'};break;
 case 'costume-draw':modal={kind:'costume-result',result:C.drawCostume(S,cat,v)};break;
 case 'costume-equip-menu':modal={kind:'costume-equip',id:v};break;
 case 'costume-equip':C.equipCostume(S,cat,v,document.querySelector('#costume-equip')?.value);modal=null;break;
 case 'song-train':case 'song-train10':P.trainSong(S,v,k==='song-train10'?10:1);toast('楽曲を強化しました');break;
 case 'series':series=v;page=0;if(!S.started)starterPicked=cat.chars.find(c=>c.series===series)?.id;break;
 case 'page':page=Math.max(0,Math.min(Math.ceil(cat.chars.filter(c=>c.series===series).length/12)-1,page+Number(v)));break;
 case 'starter':starterPicked=v;break;
 case 'begin':{const ids=P.startGame(S,cat,v);screen='home';modal={kind:'starter',ids};break;}
 case 'screen':if(practiceBattle&&v!=='practice')throw Error('フリーライブ終了後に画面を移動できます');if(S.battle&&v!=='live')throw Error('ライブ中は画面を移動できません');screen=v;break;
 case 'detail':if(!ownedList().includes(v)){rosterSeries='all';rosterUnit='all';}selectId=v;screen='idols';break;
 case 'close-modal':modal=null;break;
 case 'practice-mode':practiceMode=v;auto=false;break;
 case 'practice-size':practiceSize=Number(v);break;
 case 'practice-random':{initPractice();const ids=cat.chars.map(c=>c.id);for(let i=ids.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[ids[i],ids[j]]=[ids[j],ids[i]];}practiceTeams[Number(v)]=ids.slice(0,5);break;}
 case 'practice-start':{if(S.battle||S.run)throw Error('遠征終了後に開始できます');practiceBattle=makePractice(cat,practiceTeams.map(t=>t.slice(0,practiceSize)),practiceLevel);auto=false;lastFx=null;break;}
 case 'practice-stop':practiceBattle=null;auto=false;lastFx=null;break;
 case 'stage-mode':stageMode=v;stagePage=0;break;
 case 'unit-series':unitSeries=unitSeries==='jodol'?'dandol':'jodol';stagePage=0;break;
 case 'stage-page':stagePage=Math.max(0,Math.min(Math.ceil(stageList().length/8)-1,stagePage+Number(v)));break;
 case 'dex-series':dexSeries=v;dexPage=0;break;
 case 'dex-filter':dexFilter=v;dexPage=0;break;
 case 'dex-page':dexPage=Math.max(0,Math.min(Math.ceil(dexItems().length/12)-1,dexPage+Number(v)));break;
 case 'dex-detail':modal={kind:'dex',id:v};break;
 case 'dex-train':modal=null;screen='idols';rosterSeries='all';rosterUnit='all';selectId=v;break;
 case 'task-scope':taskScope=v;taskPage=0;break;
 case 'task-page':taskPage=Math.max(0,Math.min(Math.ceil(tasks().length/4)-1,taskPage+Number(v)));break;
 case 'claim-mission':{const t=A.claimMission(S,cat,v,P.levelAt);toast('報酬受取 '+rewardText(t.reward));break;}
 case 'title-menu':modal={kind:'title'};break;
 case 'run':{const st=stageList().find(x=>x.id===v);if(st&&P.stageReason(S,st,cat))throw Error(P.stageReason(S,st,cat));lastFx=null;P.beginRun(S,cat,v);screen='live';break;}
 case 'run-end':P.endRun(S);break;
 case 'relic':P.selectRelic(S,v);toast('遠征ボーナス獲得');break;
 case 'roster-filter':modal={kind:'roster-filter'};break;
 case 'preset-menu':modal={kind:'presets'};break;
 case 'preset-save':P.savePreset(S,cat,Number(v));toast('編成を記録しました');break;
 case 'preset-load':P.loadPreset(S,cat,Number(v));modal=null;toast('編成を変更しました');break;
 case 'song-owned':songOwned=v;songPage=0;break;
 case 'song-attr':songAttr=v;songPage=0;break;
 case 'song-page':songPage=Math.max(0,Math.min(Math.ceil(visibleSongs().length/6)-1,songPage+Number(v)));break;
 case 'song-detail':modal={kind:'song',id:v};break;
 case 'song-equip':{const id=document.querySelector('#song-equip-id')?.value;P.equip(S,cat,id,v);toast('楽曲を装備しました');break;}
 case 'node':{lastFx=null;const r=P.selectNode(S,cat,v);if(r.message)toast(r.message);break;}
 case 'action':perform(v);return;
 case 'auto':auto=!auto;break;
 case 'speed':speed=speed===8?1:speed*2;break;
 case 'party':{if(!S.party.includes(v)&&S.party.length===5){if(S.run||S.battle)throw Error('ライブ進行中は編成変更できません');modal={kind:'swap',id:v};break;}const p=S.party.includes(v)?S.party.filter(x=>x!==v):[...S.party,v];P.setParty(S,cat,p);break;}
 case 'swap-party':P.setParty(S,cat,S.party.map(id=>id===v?modal.id:id));modal=null;break;
 case 'party-order':modal={kind:'order'};break;
 case 'reorder':{let [i,d]=v.split(':').map(Number);let a=[...S.party];if(i+d>=0&&i+d<a.length){[a[i],a[i+d]]=[a[i+d],a[i]];P.setParty(S,cat,a)}break;}
 case 'favorite':S.favorite=v;toast('ホームのアイドルを設定しました');break;
 case 'train':P.train(S,v);toast('特訓完了');break;
 case 'train10':P.train(S,v,10);toast('10回特訓完了');break;
 case 'awaken':P.awaken(S,v);toast('才能開花！');break;
 case 'draw':{const [type,n]=v.split(':');const results=P.draw(S,cat,{series,type,n:Number(n)});modal={kind:'draw',type,results};break;}
 case 'exchange-menu':modal={kind:'exchange'};break;
 case 'exchange':{const id=document.querySelector('#exchange-'+v)?.value;const r=P.exchange(S,cat,v,id);modal={kind:'draw',type:v,results:[r]};break;}
 case 'buy-gear':P.buyAccessory(S,v);toast('アクセサリーを購入しました');break;
 case 'facility':P.levelFacility(S,v);toast('施設を強化しました');break;
 case 'offline-start':P.startOffline(S,document.querySelector('#offline-stage')?.value);break;
 case 'offline-claim':{const r=P.claimOffline(S);toast('放置報酬 EXP '+num(r.xp)+' / ¥'+num(r.money));break;}
 case 'reload':location.reload();return;
 case 'export-backup':exportSave(await getImportBackup());toast('取り込み前のバックアップを保存しました');return;
 case 'export':exportSave(S);toast('セーブをエクスポートしました');return;
 case 'confirm-import':{locked=true;try{await backupBeforeImport(S);S=modal.save;modal=null;screen=S.battle||S.run?'live':'home';}finally{locked=false}break;}
 default:return;
 }
 commit(!['idol-goals','lesson-cancel-menu','refresh','costume-menu','costume-equip-menu','series','page','starter','screen','detail','close-modal','stage-mode','unit-series','stage-page','dex-series','dex-filter','dex-page','dex-detail','dex-train','task-scope','task-page','title-menu','party-order','exchange-menu','auto','speed','practice-mode','practice-size','practice-random','practice-start','practice-stop','roster-filter','preset-menu','song-owned','song-attr','song-page','song-detail'].includes(k));
 }catch(err){toast(err.message)}
});
app.addEventListener('change',async ev=>{
 try{
  if(saveConflict)return;
  if(ev.target.id==='practice-level'){practiceLevel=Number(ev.target.value);render();return;}
  if(ev.target.dataset.practiceSide!==undefined){const side=Number(ev.target.dataset.practiceSide),slot=Number(ev.target.dataset.practiceSlot),team=practiceTeams[side],other=team.indexOf(ev.target.value);if(other!==-1)[team[slot],team[other]]=[team[other],team[slot]];else team[slot]=ev.target.value;render();return;}
  if(ev.target.id==='roster-series'){rosterSeries=ev.target.value;rosterUnit='all';render();return;}
  if(ev.target.id==='roster-unit'){rosterUnit=ev.target.value;render();return;}
  if(ev.target.id==='roster-sort'){rosterSort=ev.target.value;render();return;}
  if(ev.target.id==='title-select'){A.equipTitle(S,ev.target.value);commit()}
  if(ev.target.id==='equipment'){P.equip(S,cat,ev.target.dataset.id,ev.target.value);commit()}
  if(ev.target.id==='accessory'){P.equipAccessory(S,ev.target.dataset.id,ev.target.value);commit()}
  if(ev.target.id==='import-file'&&ev.target.files[0]){modal={kind:'import',save:await importSave(ev.target.files[0])};render()}
 }catch(err){toast(err.message)}
});
try{cat=await loadCatalog();try{S=await loadSave();}catch(err){recoveryError=err.message;S=null;}if(S?.battle||S?.run)screen='live';render();if(S)schedule();}catch(err){app.innerHTML='<div class="loading"><h1>読み込みエラー</h1><p>'+e(err.message)+'</p><button onclick="location.reload()">再試行</button></div>'}

if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js').catch(()=>{});
