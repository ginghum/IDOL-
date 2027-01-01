import {loadCatalog,LABEL,STATS,TYPES,ASSET_BASE,songDescription} from './catalog.js';
import {step,chooseCPU,legalActions} from './battle.js';
import * as P from './progression.js';
import {loadSave,persist,exportSave,importSave} from './save.js';
let cat,S,screen='home',series='jodol',selectId=null,page=0,stagePage=0,auto=false,speed=1,modal=null,timer=null,locked=false,starterPicked=null;
const app=document.querySelector('#app'),toastEl=document.querySelector('#toast');
const e=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const num=n=>Math.floor(n||0).toLocaleString('ja-JP');
const fmt=id=>cat.characters[id]?.shortName||id;
const med=(c,k)=>e(c?.[k]||'');
const btn=(label,action,value='',cls='')=>`<button class="btn ${cls}" data-act="${action}" data-value="${e(value)}">${label}</button>`;
const navs=[['home','ホーム',0],['live','ライブ',2],['idols','アイドル',1],['songs','楽曲',4],['scout','スカウト',6],['shop','事務所',7],['settings','設定',11]];
const icon=i=>`<span class="nav-icon" style="--nx:${i%4*100/3}%;--ny:${Math.floor(i/4)*50}%"></span>`;
function face(id,cls=''){const f=cat.faces[id];return f?`<span class="face ${cls}" style="background-image:url('${e(f.path)}');background-position:${f.x}% ${f.y}%"></span>`:`<span class="face fallback ${cls}">${e(fmt(id).slice(0,2))}</span>`;}
function portrait(id,cls=''){const c=cat.characters[id];return c?`<div class="portrait ${cls}">${face(id,'portrait-fallback')}<img src="${ASSET_BASE+e(c.sourcePortrait)}" alt="${e(c.name)}" loading="eager" onerror="this.hidden=true"></div>`:'';}
function logo(){return '<span class="logo">IDOL<span>∞</span></span>'}
function toast(m){toastEl.textContent=m;toastEl.classList.add('active');clearTimeout(toastEl.t);toastEl.t=setTimeout(()=>toastEl.classList.remove('active'),3200);}
function persistNow(){persist(S).catch(x=>toast(x.message))}
function seriesToggle(){return `<div class="seg">${btn('JODOL','series','jodol',series==='jodol'?'current':'')}${btn('DANDOL','series','dandol',series==='dandol'?'current':'')}</div>`;}
function header(){return `<header><button class="brand" data-act="screen" data-value="home">${logo()}</button><div class="rank"><small>事務所ランク</small><b>${P.rank(S)}</b></div><div class="currency"><span><i class="money">¥</i>${num(S.money)}</span><span><i class="gem">◆</i>${num(S.jewels)}</span><span><i class="medal">★</i>${num(S.medals)}</span></div></header>`}
function nav(){return `<nav>${navs.map(([k,l,i])=>`<button class="${screen===k?'active':''}" data-act="screen" data-value="${k}">${icon(i)}<span>${l}</span></button>`).join('')}</nav>`;}
function viewHead(title,sub='',right=''){return `<div class="view-head"><div><h1>${title}</h1>${sub?`<p>${sub}</p>`:''}</div><div>${right}</div></div>`;}
function statBars(c){const lv=S.idols[c.id]?P.levelAt(S.idols[c.id].xp):1;return '<div class="stat-bars">'+STATS.map((k,i)=>`<div><span>${LABEL[k]}</span><b>${Math.round(c.stats[k]*(1+1.25*(lv-1)/99))}</b><i style="--p:${Math.min(100,c.stats[k])}%;--h:${[350,195,45,270,145,20][i]}"></i></div>`).join('')+'</div>'}
function initial(){
 const all=cat.chars.filter(x=>x.series===series);const per=12,pages=Math.ceil(all.length/per);page=Math.min(page,pages-1);const list=all.slice(page*per,(page+1)*per);
 const c=cat.characters[starterPicked||list[0]?.id];starterPicked=c?.id;
 return `<main class="onboarding"><div class="intro-header">${logo()}<span>あなたの事務所をスタート</span></div><div class="intro-grid"><section class="starter-preview">${portrait(c?.id)}<div class="starter-caption"><small>${e(c?.unitName)}</small><h2>${e(c?.name)}</h2><p>${e(c?.passive.name)}</p>${statBars(c)}</div></section><section class="starter-select"><h1>最初のアイドルを選択</h1><p>選んだ1人と同じシリーズから、あと4人の仲間が加わります。</p>${seriesToggle()}<div class="starter-grid">${list.map(x=>`<button class="mini-card ${x.id===c.id?'selected':''}" data-act="starter" data-value="${x.id}">${face(x.id)}<b>${e(x.shortName)}</b><small>${e(x.unitName)}</small></button>`).join('')}</div><div class="pagination">${btn('‹','page','-1')}${page+1} / ${pages}${btn('›','page','1')}</div>${btn('このアイドルで始める','begin',c.id,'primary wide')}</section></div></main>`;
}
function home(){
 const id=S.favorite&&cat.characters[S.favorite]?S.favorite:S.party[0],c=cat.characters[id];
 const own=Object.keys(S.idols).length,st=P.stages.find(x=>P.stageUnlocked(S,x)&&!S.record.clears[x.id])||P.stages.at(-1);
 return `<div class="home-layout"><section class="hero"><div class="hero-shade"></div>${portrait(id,'hero-portrait')}<div class="hero-info"><small>${e(c?.unitName)}</small><h1>${e(c?.name)}</h1><p>Lv.${P.levelAt(S.idols[id]?.xp||0)}　${e(c?.passive.name)}</p>${btn('アイドル詳細','detail',id,'light')}</div><div class="hero-title">YOUR<br>STAGE<span>∞</span></div></section><section class="dashboard"><div class="dashboard-top"><div><small>次のライブ</small><h2>${e(st.name)}</h2><p>推奨 Lv.${st.level}</p></div>${btn(S.run?'遠征再開':'ライブへ','screen','live','primary')}</div><div class="party-panel"><div class="section-title"><h3>出場メンバー</h3>${btn('編成','screen','idols','small')}</div><div class="party-list">${S.party.map(x=>`<button data-act="detail" data-value="${e(x)}">${face(x)}<span>${e(fmt(x))}</span><small>Lv.${P.levelAt(S.idols[x]?.xp||0)}</small></button>`).join('')}</div></div><div class="quick-grid">${[['idols','育成',3],['songs','楽曲',4],['scout','スカウト',6],['shop','施設',0]].map(([k,l,i])=>`<button data-act="screen" data-value="${k}">${icon(i)}<b>${l}</b></button>`).join('')}</div><div class="collection"><span>所属アイドル <b>${own}/108</b></span><span>楽曲 <b>${Object.keys(S.songs).length}/108</b></span><span>勝利 <b>${S.record.wins}</b></span></div></section></div>`;
}
function live(){
 if(S.battle)return battleView();
 if(S.run){const st=P.runStage(S.run);return `<div class="route-view">${viewHead(e(st.name),`第 ${S.run.depth+1} 公演　${st.nodes?'/ '+st.nodes:'無限'}　遠征強化 +${S.run.boost}`,btn('遠征終了','run-end','','ghost'))}<div class="route-overview"><div class="map-stage"></div><div class="route-progress">${Array.from({length:st.nodes||Math.min(7,S.run.depth+3)},(_,i)=>`<span class="${i<S.run.depth?'done':i===S.run.depth?'now':''}">${i<S.run.depth?'✓':i+1}</span>`).join('<i></i>')}</div><div class="route-choices">${P.optionsFor(S.run).map(([k,l])=>`<button class="route-choice" data-act="node" data-value="${k}">${icon(k==='training'?3:k==='rest'?8:k==='elite'?9:k==='event'?1:k==='draw'?6:2)}<strong>${l}</strong><small>${{live:'CPUライブ',elite:'難易度上昇',training:'一時強化',rest:'コンディション回復',event:'ランダムな恩恵',draw:'遠征強化を抽選'}[k]}</small></button>`).join('')}</div></div><div class="route-party">${S.run.party.map(id=>`<div>${face(id)}<span>${e(fmt(id))}</span><div class="meter"><i style="width:${Math.round((S.run.condition[id]??1)*100)}%"></i></div></div>`).join('')}</div></div>`}
 const per=8,all=P.stages,pages=Math.ceil(all.length/per),slice=all.slice(stagePage*per,(stagePage+1)*per),off=P.offlinePreview(S);
 return `${viewHead('ライブ','大会を攻略して次のステージを解放',`<span class="pill">クリア ${Object.keys(S.record.clears).length}/${P.stages.length-1}</span>`)}<div class="live-layout"><div class="stage-grid">${slice.map(st=>`<button class="stage-card ${P.stageUnlocked(S,st)?'':'locked'}" data-act="run" data-value="${st.id}" style="--bg:url('assets/${st.bg}.webp')"><div><small>${S.record.clears[st.id]?'CLEARED':P.stageUnlocked(S,st)?'LIVE':'LOCKED'}</small><h3>${e(st.name)}</h3><span>推奨 Lv.${st.level}</span></div></button>`).join('')}<div class="pagination wide">${btn('‹','stage-page','-1')}${stagePage+1} / ${pages}${btn('›','stage-page','1')}</div></div><aside class="side-panel"><div class="section-title"><h2>放置周回</h2>${icon(8)}</div>${off?`<div class="offline-result"><b>${e(off.stage)}</b><p>${off.hours.toFixed(1)} / 24時間</p><div class="meter"><i style="width:${off.hours/24*100}%"></i></div><p>EXP ${num(off.xp)}　¥ ${num(off.money)}</p>${btn('報酬受取','offline-claim','','primary wide')}</div>`:`<p>クリア済みの大会で放置周回を開始できます。</p><select id="offline-stage"><option value="">大会を選択</option>${P.stages.filter(st=>S.record.clears[st.id]).map(st=>`<option value="${st.id}">${e(st.name)}</option>`).join('')}</select>${btn('周回開始','offline-start','','primary wide')}`}<div class="event-list"><h3>期間ライブ</h3>${P.eventStages(S).map(st=>btn(e(st.name)+' · Lv.'+st.level+(S.record.eventClears?.[st.id]?' ✓':''),'run',st.id,'small '+(P.stageUnlocked(S,st)?'':'ghost'))).join('')}</div></aside></div>`;
}
function meter(a){return `<div class="hp-line"><b>HP</b><span>${a.hp}/${a.maxHp}</span></div><div class="meter hp"><i style="width:${a.hp/a.maxHp*100}%"></i></div><div class="meter gauge"><i style="width:${a.gauge}%"></i><span>必殺技 ${a.gauge}%</span></div>`;}
function battleView(){
 const b=S.battle, a=b.teams[0][b.index[0]],d=b.teams[1][b.index[1]],act=legalActions(b,0);if(!a||!d)return '<div class="loading">結果を集計中…</div>';
 const sc=cat.songMap[a.song];return `<div class="battle-layout"><div class="battle-top"><div class="battle-stats left"><small>YOUR IDOL　Lv.${a.level}</small><h2>${e(a.name)}</h2>${meter(a)}<div class="queue">${b.teams[0].map((x,i)=>`<span class="${i<b.index[0]?'dead':i===b.index[0]?'now':''}">${face(x.id)}</span>`).join('')}</div></div><div class="versus"><b>VS</b><small>第 ${b.duel} 対決</small><span>${b.turn===0?'あなたのアピール':'CPUのアピール'}</span></div><div class="battle-stats right"><small>RIVAL　Lv.${d.level}</small><h2>${e(d.name)}</h2>${meter(d)}<div class="queue">${b.teams[1].map((x,i)=>`<span class="${i<b.index[1]?'dead':i===b.index[1]?'now':''}">${face(x.id)}</span>`).join('')}</div></div></div><div class="battle-stage"><div class="battle-person one ${b.turn===0?'performing':''}">${portrait(a.id)}</div><div class="battle-person two ${b.turn===1?'performing':''}">${portrait(d.id)}</div><div class="audience"></div><div class="battle-call">${e(b.logs.at(-1)||'SHOW TIME')}</div></div><div class="battle-controls"><div class="control-row">${TYPES.map((k,i)=>`<button class="appeal a${i}" data-act="action" data-value="${k}" ${!act.includes(k)||auto?'disabled':''}><small>APPEAL</small><b>${LABEL[k]}</b><span>${a.stats[k]}</span></button>`).join('')}<button class="appeal guard" data-act="action" data-value="guard" ${!act.includes('guard')||auto?'disabled':''}><small>SUPPORT</small><b>整える</b></button><button class="appeal ultimate" data-act="action" data-value="ultimate" ${!act.includes('ultimate')||auto?'disabled':''}><small>ULTIMATE</small><b>${e(sc?.title||'必殺技')}</b></button></div><div class="battle-bottom"><span>${e(b.logs.slice(-3,-1).join(' / '))}</span><div>${btn(auto?'AUTO ON':'AUTO OFF','auto','','small '+(auto?'primary':''))}${btn(speed+'×','speed','','small')}</div></div></div></div>`;
}
function ownedList(){return Object.keys(S.idols).filter(id=>cat.characters[id]).sort((a,b)=>Number(S.party.includes(b))-Number(S.party.includes(a))||P.levelAt(S.idols[b].xp)-P.levelAt(S.idols[a].xp));}
function idols(){
 const list=ownedList();if(!list.length)return '<p>アイドル未所持</p>';if(!list.includes(selectId))selectId=list[0];const c=cat.characters[selectId],a=S.idols[selectId],lv=P.levelAt(a.xp),p=S.party.includes(c.id);
 return `${viewHead('アイドル',`所属 ${list.length} 人　出場 ${S.party.length}/5`,btn('編成順','party-order','','ghost'))}<div class="idol-layout"><aside class="roster-list">${list.map(id=>`<button class="roster-item ${selectId===id?'selected':''}" data-act="detail" data-value="${id}">${face(id)}<div><b>${e(fmt(id))}</b><small>Lv.${P.levelAt(S.idols[id].xp)}</small></div>${S.party.includes(id)?'<span class="party-tag">出場</span>':''}</button>`).join('')}</aside><div class="idol-preview">${portrait(c.id)}<div class="idol-name"><small>${e(c.unitName)}</small><h2>${e(c.name)}</h2><b>Lv.${lv}</b></div></div><aside class="detail-panel"><div class="section-title"><h3>ステータス</h3>${btn(p?'編成解除':'編成追加','party',c.id,'small '+(p?'':'primary'))}</div>${statBars(c)}<div class="exp-line"><span>EXP ${num(a.xp)}</span><span>${lv===100?'MAX':num(P.xpAt(lv+1)-a.xp)+' 次のLv'}</span></div><div class="meter"><i style="width:${lv===100?100:Math.max(0,(a.xp-P.xpAt(lv))/(P.xpAt(lv+1)-P.xpAt(lv))*100)}%"></i></div><div class="ability"><small>固有能力</small><b>${e(c.passive.name)}</b><p>${e(c.passive.rule)}</p></div><label>装備楽曲<select id="equipment" data-id="${c.id}">${Object.keys(S.songs).filter(id=>cat.songMap[id]).map(id=>`<option value="${id}" ${a.song===id?'selected':''}>${e(cat.songMap[id].title)} Lv.${P.songLevel(S.songs[id].xp)}</option>`).join('')}</select></label><label>アクセサリー<select id="accessory" data-id="${c.id}"><option value="">装備なし</option>${P.ACCESSORIES.filter(x=>S.accessories?.[x.id]).map(x=>`<option value="${x.id}" ${a.accessory===x.id?'selected':''}>${e(x.name)} (${LABEL[x.stat]}+${x.value})</option>`).join('')}</select></label><small>編成メンバーとの絆 ${S.party.filter(id=>id!==c.id).map(id=>e(fmt(id))+':Lv.'+P.bondLevel(S.bonds?.[P.bondKey(c.id,id)])).join(' / ')||'なし'}</small><div class="detail-actions">${btn('特訓 ¥300','train',c.id,'primary')}${btn('才能開花 '+(a.talent||0)+'/5','awaken',c.id)}${btn('ホームに設定','favorite',c.id,'small')}</div><small>才能の欠片 ${a.shards}　万能 ${S.universal}　熟練 ${a.mastery}</small></aside></div>`;
}
function songs(){
 const list=cat.songs.filter(x=>S.songs[x.id]);return `${viewHead('楽曲',`獲得済み ${list.length}/108`)}<div class="song-list">${list.map(s=>`<article class="song-card"><div class="song-art"><img src="${ASSET_BASE+e(s.sourceArtwork)}" alt="" loading="lazy" onerror="this.hidden=true"><span>♪</span></div><div><small>${e(cat.characters[s.ownerId].shortName)}　Lv.${P.songLevel(S.songs[s.id].xp)}</small><h3>${e(s.title)}</h3><p>${e(songDescription(s))}</p><div class="meter"><i style="width:${Math.min(100,P.songLevel(S.songs[s.id].xp)/20*100)}%"></i></div></div></article>`).join('')}</div>`;
}
function scout(){
 return `${viewHead('スカウト','通常アイドルはシリーズ内で全員同じ排出確率',seriesToggle()+btn('交換所','exchange-menu','','small'))}<div class="scout-grid"><section class="scout-card idol-scout"><small>${series.toUpperCase()} / 54人</small><h2>アイドルスカウト</h2><div class="scout-faces">${cat.chars.filter(c=>c.series===series).slice(0,4).map(c=>face(c.id)).join('')}</div><p>キャラクター1人につき 1/54</p><div class="draw-buttons">${btn('1回 ◆300','draw','idol:1','primary')}${btn('10回 ◆3,000','draw','idol:10')}</div></section><section class="scout-card song-scout"><small>${series.toUpperCase()} / 54曲</small><h2>楽曲スカウト</h2><div class="vinyl"><i></i><b>♪</b></div><p>108曲の必殺技を集めよう</p><div class="draw-buttons">${btn('1回 ◆180','draw','song:1','primary')}${btn('10回 ◆1,800','draw','song:10')}</div></section></div>`;
}
function shop(){return `${viewHead('事務所','施設を強化して育成を効率化')}<div class="office-layout"><div class="facility-grid">${[['studio','レッスンスタジオ',3,'獲得経験値 +10% / Lv'],['office','マネジメント室',0,'放置経験値 +12% / Lv']].map(([k,t,i,d])=>`<article class="facility"><div class="facility-icon">${icon(i)}</div><h2>${t}</h2><p>Lv.${S.levels[k]} / 10</p><p>${d}</p>${btn('強化 ¥'+num(1200*S.levels[k]*S.levels[k]),'facility',k,'primary wide')}</article>`).join('')}</div><section class="gear-shop"><h3>アクセサリーショップ</h3><div class="gear-scroll">${P.ACCESSORIES.map(x=>`<article class="gear-card">${icon(x.icon)}<b>${e(x.name)}</b><small>${LABEL[x.stat]}+${x.value} / 所持 ${S.accessories?.[x.id]||0}</small>${btn('¥'+num(x.cost),'buy-gear',x.id,'small')}</article>`).join('')}</div></section></div>`;}
function settings(){return `${viewHead('設定','セーブのバックアップ・復旧')}<div class="settings-grid"><article class="side-panel"><h2>セーブデータ</h2><p>自動保存中。端末のデータ削除に備え、JSONを定期的に保存してください。</p>${btn('エクスポート','export','','primary wide')}<label class="import-label">インポート<input type="file" id="import-file" accept=".json,application/json"></label><small>取り込み前のデータはバックアップされます。</small></article><article class="side-panel"><h2>プレイ記録</h2><p>勝利数 ${S.record.wins} / 敗北数 ${S.record.losses}</p><p>スカウト ${S.record.draws} 回 / 楽曲 ${S.record.songDraws} 回</p><p>無限ライブ最高 ${S.record.peak} 公演</p><p>データ形式 v${S.schemaVersion}</p><p>初期開発版 0.2</p></article></div>`;}
function modalHtml(){
 if(!modal)return '';
 let body='';
 if(modal.kind==='starter'){body=`<h2>事務所に仲間が加わりました！</h2><div class="result-idols">${modal.ids.map(id=>`<div>${face(id)}<b>${e(fmt(id))}</b></div>`).join('')}</div>${btn('ホームへ','close-modal','','primary wide')}`;}
 else if(modal.kind==='draw'){body=`<h2>スカウト結果</h2><div class="draw-results">${modal.results.map(r=>modal.type==='idol'?`<div class="draw-result">${face(r.id)}<b>${e(fmt(r.id))}</b><small>${r.duplicate?'欠片 +'+(r.shards||r.universal||0):'NEW'}</small></div>`:`<div class="draw-result"><div class="mini-record">♪</div><b>${e(cat.songMap[r.id]?.title)}</b><small>${r.duplicate?'強化素材':'NEW'}</small></div>`).join('')}</div>${btn('閉じる','close-modal','','primary wide')}`;}
 else if(modal.kind==='result'){const r=modal.result;body=`<div class="result-heading ${r.win?'win':'lose'}">${r.win?'VICTORY':'LIVE END'}</div><h2>${r.win?'ライブ成功！':'ライブ終了'}</h2><div class="rewards"><div><small>経験値</small><b>+${num(r.xp)}</b></div><div><small>マネー</small><b>+${num(r.money)}</b></div><div><small>ジュエル</small><b>+${num(r.jewels)}</b></div></div>${btn(r.ended?'大会一覧へ':'次の公演へ','close-modal','','primary wide')}`;}
 else if(modal.kind==='order'){body=`<h2>出場順</h2><div class="order-list">${S.party.map((id,i)=>`<div>${face(id)}<b>${i+1}. ${e(fmt(id))}</b>${btn('↑','reorder',i+':-1','small')}${btn('↓','reorder',i+':1','small')}</div>`).join('')}</div>${btn('完了','close-modal','','primary wide')}`;}
 else if(modal.kind==='exchange'){body=`<h2>メダル交換所</h2><p>未所持のアイドル ★120 / 楽曲 ★80</p><label>アイドル<select id="exchange-idol"><option value="">選択</option>${cat.chars.filter(x=>!S.idols[x.id]).map(x=>`<option value="${x.id}">${e(x.name)} / ${x.series.toUpperCase()}</option>`).join('')}</select></label>${btn('アイドルを交換','exchange','idol','primary wide')}<label>楽曲<select id="exchange-song"><option value="">選択</option>${cat.songs.filter(x=>!S.songs[x.id]).map(x=>`<option value="${x.id}">${e(x.title)} / ${e(fmt(x.ownerId))}</option>`).join('')}</select></label>${btn('楽曲を交換','exchange','song','primary wide')}${btn('閉じる','close-modal','','wide')}`;}
 else if(modal.kind==='import'){body=`<h2>セーブデータを取り込む？</h2><p>現在のデータを置き換えます。エクスポートしてから取り込むことをおすすめします。</p>${btn('取り込む','confirm-import','','primary wide')}${btn('キャンセル','close-modal','','wide')}`;}
 return `<div class="modal-back"><section class="modal ${modal.kind==='draw'?'reveal':''}" role="dialog" aria-modal="true">${body}</section></div>`;
}
function render(){
 if(!S.started){app.innerHTML=initial()+modalHtml();return;}
 const views={home,live,idols,songs,scout,shop,settings};
 app.innerHTML=`<div class="app-shell">${header()}<main class="view view-${screen}">${(views[screen]||home)()}</main>${nav()}</div>${modalHtml()}`;
}
function stopTimer(){if(timer){clearTimeout(timer);timer=null}}
function schedule(){
 stopTimer();if(!S.battle||S.battle.winner!==null||modal)return;if(S.battle.turn===0&&!auto)return;
 timer=setTimeout(()=>{if(!S.battle||modal)return;perform(chooseCPU(S.battle,cat))},Math.max(70,650/speed));
}
function commit(){render();persistNow();schedule()}
function perform(action){
 try{if(!S.battle)return;step(S.battle,cat,action);if(S.battle.winner!==null){const result=P.settleBattle(S,cat);modal={kind:'result',result};auto=false;}commit()}catch(x){toast(x.message)}
}
app.addEventListener('click',async ev=>{
 const el=ev.target.closest('[data-act]');if(!el||el.disabled||locked)return;
 const k=el.dataset.act,v=el.dataset.value;
 try{
 switch(k){
 case 'series':series=v;page=0;if(!S.started)starterPicked=cat.chars.find(c=>c.series===series)?.id;break;
 case 'page':page=Math.max(0,Math.min(Math.ceil(cat.chars.filter(c=>c.series===series).length/12)-1,page+Number(v)));break;
 case 'starter':starterPicked=v;break;
 case 'begin':{const ids=P.startGame(S,cat,v);screen='home';modal={kind:'starter',ids};break;}
 case 'screen':if(S.battle&&v!=='live')throw Error('ライブ中は画面を移動できません');screen=v;break;
 case 'detail':selectId=v;screen='idols';break;
 case 'close-modal':modal=null;break;
 case 'stage-page':stagePage=Math.max(0,Math.min(Math.ceil(P.stages.length/8)-1,stagePage+Number(v)));break;
 case 'run':P.beginRun(S,cat,v);screen='live';break;
 case 'run-end':P.endRun(S);break;
 case 'node':{const r=P.selectNode(S,cat,v);if(r.message)toast(r.message);break;}
 case 'action':perform(v);return;
 case 'auto':auto=!auto;break;
 case 'speed':speed=speed===8?1:speed*2;break;
 case 'party':{const p=S.party.includes(v)?S.party.filter(x=>x!==v):[...S.party,v];P.setParty(S,cat,p);break;}
 case 'party-order':modal={kind:'order'};break;
 case 'reorder':{let [i,d]=v.split(':').map(Number);let a=[...S.party];if(i+d>=0&&i+d<a.length){[a[i],a[i+d]]=[a[i+d],a[i]];P.setParty(S,cat,a)}break;}
 case 'favorite':S.favorite=v;toast('ホームのアイドルを設定しました');break;
 case 'train':P.train(S,v);toast('特訓完了');break;
 case 'awaken':P.awaken(S,v);toast('才能開花！');break;
 case 'draw':{const [type,n]=v.split(':');const results=P.draw(S,cat,{series,type,n:Number(n)});modal={kind:'draw',type,results};break;}
 case 'exchange-menu':modal={kind:'exchange'};break;
 case 'exchange':{const id=document.querySelector('#exchange-'+v)?.value;const r=P.exchange(S,cat,v,id);modal={kind:'draw',type:v,results:[r]};break;}
 case 'buy-gear':P.buyAccessory(S,v);toast('アクセサリーを購入しました');break;
 case 'facility':P.levelFacility(S,v);toast('施設を強化しました');break;
 case 'offline-start':P.startOffline(S,document.querySelector('#offline-stage')?.value);break;
 case 'offline-claim':{const r=P.claimOffline(S);toast('放置報酬 EXP '+num(r.xp)+' / ¥'+num(r.money));break;}
 case 'export':exportSave(S);toast('セーブをエクスポートしました');return;
 case 'confirm-import':S=modal.save;modal=null;screen=S.battle||S.run?'live':'home';break;
 default:return;
 }
 commit();
 }catch(err){toast(err.message)}
});
app.addEventListener('change',async ev=>{
 try{
  if(ev.target.id==='equipment'){P.equip(S,cat,ev.target.dataset.id,ev.target.value);commit()}
  if(ev.target.id==='accessory'){P.equipAccessory(S,ev.target.dataset.id,ev.target.value);commit()}
  if(ev.target.id==='import-file'&&ev.target.files[0]){modal={kind:'import',save:await importSave(ev.target.files[0])};render()}
 }catch(err){toast(err.message)}
});
try{cat=await loadCatalog();S=await loadSave();if(S.battle||S.run)screen='live';render();schedule();}catch(err){app.innerHTML='<div class="loading"><h1>読み込みエラー</h1><p>'+e(err.message)+'</p><button onclick="location.reload()">再試行</button></div>'}

if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js').catch(()=>{});
