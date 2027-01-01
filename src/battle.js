import {TYPES,STATS,LABEL} from './catalog.js';
import {liveProfile} from './live-profiles.js';
export const clamp=(n,a,b)=>Math.min(b,Math.max(a,n));
const pct=a=>a.maxHp? a.hp/a.maxHp:0;
const sum=a=>STATS.reduce((n,k)=>n+a.stats[k],0);
const meanStats=stats=>STATS.reduce((n,k)=>n+stats[k],0)/6;
const tuned=(stats,k,weight=.55)=>meanStats(stats)+(stats[k]-meanStats(stats))*weight;
const higher=(a,b)=>a.level>b.level||(a.level===b.level&&sum(a)>sum(b));
const name=a=>a.name;
const maxAttr=a=>TYPES.reduce((best,k)=>a.stats[k]>a.stats[best]?k:best,TYPES[0]);
const minAttr=a=>TYPES.reduce((best,k)=>a.stats[k]<a.stats[best]?k:best,TYPES[0]);
const log=(b,t)=>{b.logs.push(t);if(b.logs.length>100)b.logs.shift()};
const announce=(b,a,msg)=>log(b,'✦ '+a.name+'：'+msg);
const gain=(a,n)=>a.gauge=clamp(a.gauge+Math.round(n),0,100);
const heal=(a,n)=>{const before=a.hp;a.hp=clamp(a.hp+Math.max(0,Math.round(n)),0,a.maxHp);return a.hp-before};
const supportHeal=(b,a,n)=>{const h=heal(a,n);const excess=Math.max(0,n-h);if(b.version!==1&&excess>0)a.carryShield=Math.max(a.carryShield||0,Math.min(.18,excess/a.maxHp));return h};
const clearWeak=a=>{a.weak=0;a.weakGauge=0};
const next=(b,s)=>b.teams[s].slice(b.index[s]+1).find(a=>a.hp>0);
const lost=(b,s)=>b.index[s];
const side=(b,a)=>b.teams[0].includes(a)?0:1;
const active=(b,s)=>b.teams[s][b.index[s]];
const stack=(a,k,n,limit=1)=>{a[k]=Math.min((a[k]||0)+n,limit)};
const flag=(a,k,limit=1)=>{if((a.flags[k]||0)>=limit)return false;a.flags[k]=(a.flags[k]||0)+1;return true};
const stageFlag=(a,k,limit=1)=>{if((a.stageFlags[k]||0)>=limit)return false;a.stageFlags[k]=(a.stageFlags[k]||0)+1;return true};
function mixSeed(n){n=(n>>>0)^0x9e3779b9;n=Math.imul(n^(n>>>16),0x85ebca6b);n=Math.imul(n^(n>>>13),0xc2b2ae35);return (n^(n>>>16))>>>0;}
export function rng(b){let n=b.rng>>>0;n=(Math.imul(1664525,n)+1013904223)>>>0;b.rng=n;return n/4294967296}
export function person(c,level=1,song=null,songLv=1,talent=0,gear={},bond=0){
 const stats=Object.fromEntries(STATS.map(k=>[k,Math.round(c.stats[k]*(1+1.25*(clamp(level,1,100)-1)/99)*(1+.02*clamp(talent,0,5)+clamp(bond,0,.05)))+(gear[k]||0)]));
 const maxHp=Math.round(260+1.5*tuned(stats,'stamina',.65)+.4*stats.mental);
 return {id:c.id,name:c.shortName,unit:c.unitId,series:c.series,stats,level,maxHp,hp:maxHp,gauge:0,song:song||c.signatureSongId,songLv,wins:0,stageNormal:0,songsUsed:0,prevNormal:null,stageFlags:{},carry:0,flags:{},normalCount:0,seq:[],lastAction:null,lastNormal:null,lastDamage:0,guard:0,guardCD:0,guardCount:0,nextPower:0,nextCrit:0,nextGauge:0,nextHeal:0,weak:0,weakGauge:0,shield:0,ultimateBoost:0,attrBoost:{},stacks:0};
}
export function createBattle(catalog,teams,seed=Date.now(),version=2){
 if(!Array.isArray(teams)||teams.length!==2||teams.some(t=>!t.length||t.length>5))throw Error('編成人数は1〜5人');
 const b={version,teams:teams.map(t=>t.map(x=>{const c=catalog.characters[x.id];if(!c)throw Error('不明なアイドル '+x.id);return person(c,x.level||1,x.song,x.songLv,x.talent,x.gear,x.bond)})),index:[0,0],turn:0,duel:1,turnCount:0,totalActions:0,rng:mixSeed(seed),winner:null,logs:[],last:[null,null],songHistory:[0,0]};
 if(version===3)for(const p of b.teams.flat()){p.maxHp=realtimeMaxHp(p.stats);p.hp=p.maxHp;}
 startDuel(b);if(version===3)initializeField(b);return b;
}
function reset(a){a.flags={};a.normalCount=0;a.seq=[];a.lastAction=null;a.lastNormal=null;a.guard=0;a.guardCD=0;a.guardCount=0;a.nextCrit=0;a.weak=0;a.weakGauge=0;a.shield=0;a.nextPower=0;a.nextGauge=0;a.attrBoost={};a.diverse=[];a.nextHeal=0;a.stacks=0;}
function startDuel(b){
 const a=active(b,0),d=active(b,1);if(!a||!d)return;
 for(const x of [a,d]){reset(x);gain(x,x.carry||0);x.carry=0;}
 b.turnCount=0;
 const speed=x=>.7*x.stats.technique+.3*x.stats.dance;
 if(b.version===1)b.turn=speed(a)===speed(d)?(rng(b)<.5?0:1):speed(a)>speed(d)?0:1;
 else b.turn=rng(b)<clamp(.5+(speed(a)-speed(d))*.004,.25,.75)?0:1;
 if(a.id==='dandol:mimizuku'&&a.stats.dance>d.stats.dance&&(b.version===1||stageFlag(a,'shadowEntry')))b.turn=0;
 if(d.id==='dandol:mimizuku'&&d.stats.dance>a.stats.dance&&(b.version===1||stageFlag(d,'shadowEntry')))b.turn=1;
 if(b.version!==1)for(const x of [a,d]){if(x.runBoost&&!x.stageFlags.runBoost){x.nextPower+=x.runBoost*.04;x.stageFlags.runBoost=1}if(x.carryShield){x.shield=Math.max(x.shield,x.carryShield);x.carryShield=0;}}
 for(let s=0;s<2;s++){const x=active(b,s),y=active(b,1-s);entry(b,x,y,s);}
 log(b,'LIVE '+b.duel+'　'+a.name+' vs '+d.name);
}
function entry(b,a,d,s){
 const prev=b.last[s];const n=next(b,s);
 switch(a.id){
 case 'jodol:kayo':if(a.stats.charm<d.stats.charm)a.nextPower+=.25;else gain(a,12);break;
 case 'jodol:shio':if(a.gauge<d.gauge)gain(a,20);break;
 case 'jodol:tenko':gain(a,Math.min(24,(b.songHistory[s]-a.songsUsed)*6));break;
 case 'jodol:mitsuha':a.attrBoost[maxAttr(d)]=.10;break;
 case 'jodol:mimino':if(lost(b,s)>=2){heal(a,a.maxHp*.1);gain(a,12)}break;
 case 'jodol:ichiru':if(prev)gain(a,prev.unit===a.unit?24:12);break;
 case 'dandol:tenko':gain(a,5*b.teams[s].slice(b.index[s]+1).filter(x=>x.hp>0).length);break;
 case 'dandol:mitama':if(n)supportHeal(b,n,n.maxHp*.08);else heal(a,a.maxHp*.04);break;
 case 'dandol:kokone':a.resistAttr=maxAttr(d);break;
 case 'dandol:queen':if(prev&&(prev.level<a.level||(prev.level===a.level&&sum(prev)<sum(a))))gain(a,20);break;
 case 'dandol:ichiru':if(prev)gain(a,prev.series==='jodol'?20:prev.unit===a.unit?8:12);break;
 case 'dandol:mizuchi':if(prev)a.attrBoost[maxAttr(prev)]=.12;break;
 }
}
function preNormal(b,a,d,attr){
 const s=side(b,a),p=b.last[s];let boost=(a.nextPower||0)+(a.attrBoost[attr]||0),crit=a.nextCrit||0,charge=a.nextGauge||0,flat=0,pierce=0;
 a.nextPower=0;a.nextCrit=0;a.nextGauge=0;
 if(a.weak){boost-=a.weak;a.weak=0;}
 switch(a.id){
 case 'jodol:machi':if(pct(d)<=.4)boost+=.18;break;
 case 'jodol:mimizuku':if(!a.normalCount){boost+=.20;gain(d,-8)}break;
 case 'jodol:natsume':boost+=Math.min(.16,lost(b,s)*.04);break;
 case 'jodol:shiro':if(a.lastNormal&&a.lastNormal!==attr)charge+=6;break;
 case 'jodol:hibiki':if(a.lastNormal===attr)boost+=Math.min(.2,Math.max(0,a.stacks-1)*.05);break;
 case 'jodol:kana':if(d.lastAction==='guard')pierce=.5;break;
 case 'jodol:kokone':if(higher(d,a))boost+=.1;break;
 case 'jodol:mio':if(attr==='dance')boost+=Math.min(.18,a.stageNormal*.03);break;
 case 'jodol:homura':if(a.normalCount<2)charge+=8;break;
 case 'jodol:hataori':if(pct(a)<=.25)charge+=8;break;
 case 'jodol:iehime':if(a.normalCount>=4)boost+=.15;break;
 case 'jodol:sickle':if(!a.normalCount&&a.prevNormal===attr)boost+=.28;break;
 case 'jodol:shion':boost+=Math.min(.18,d.wins*.06);break;
 case 'dandol:kayo':if(!a.normalCount&&pct(a)>=.8){boost+=.15;charge+=8}break;
 case 'dandol:haru':if(!a.diverse.includes(attr))boost+=.16;break;
 case 'dandol:akina':crit+=Math.min(.12,(a.stageFlags.nonCrit||0)*.03);break;
 case 'dandol:machi':if(a.normalCount<2)pierce=Math.max(pierce,1/3);break;
 case 'dandol:mimizuku':if(!a.normalCount&&a.stats.dance>d.stats.dance)boost+=.1;break;
 case 'dandol:hibiki':if(a.lastNormal===attr&&a.stacks===2)boost+=.25;break;
 case 'dandol:shio':if(pct(a)>=(b.version===1?.9:.70))crit+=b.version===1?.08:.12;break;
 case 'dandol:chie':if(!a.normalCount&&p?.lastNormal===attr)boost+=.25;break;
 case 'dandol:mitsuha':if(!a.normalCount&&pct(d)===1&&attr==='dance')boost+=.28;break;
 case 'dandol:rai':if(!a.normalCount&&p)flat=Math.min((p.lastDamage||0)*.1,basePower(a,attr,b)*.25);break;
 case 'dandol:chitose':if(!a.normalCount){boost+=Math.min(.18,(a.stageFlags.memCritical||0)*.06);a.stageFlags.memCritical=0}break;
 case 'dandol:hana':if(attr==='charm')charge+=pct(a)>=.5?7:5;break;
 case 'dandol:kazuna':if(a.lastNormal&&a.lastNormal!==attr)crit+=.1;break;
 case 'dandol:dragon':if(!a.normalCount&&isBuff(d))boost+=.24;break;
 case 'dandol:sickle':if(a.normalCount===2)boost+=.3;break;
 case 'dandol:ageha':if(a.normalCount>0&&a.normalCount<3&&a.seq[0]!==attr)boost+=.15;break;
 case 'dandol:shion':if(attr==='charm'&&pct(a)>=.7)boost+=.15;break;
 case 'dandol:madoka':if(attr==='dance'&&pct(a)<=.3)boost+=.22;break;
 }
 if(a.weakGauge){charge-=a.weakGauge;a.weakGauge=0}
 return {boost:clamp(boost,-.5,1.5),crit,charge,flat,pierce};
}
const basePower=(a,k,b)=>b?.version===3?30+.48*tuned(a.stats,'vocal',.45)+.17*tuned(a.stats,k,.6):b?.version===1?20+.64*a.stats[k]+.16*a.stats.technique:32+.55*a.stats[k]+.18*a.stats.technique+.05*(a.stats.vocal+a.stats.dance+a.stats.charm)/3;
const isBuff=a=>a.nextPower>0||a.nextCrit>0||a.shield>0||a.ultimateBoost>0||a.nextGauge>0;
function mitigation(a,d,attr,ultimate,pierce,b){
 let base=b?.version===1?Math.min(.28,d.stats.mental/(d.stats.mental+300)*.7):Math.min(.29,d.stats.mental/(d.stats.mental+240)*.75);let extra=0;
 if(d.guard){extra+=d.guard;d.guard=0}
 if(d.shield){extra+=d.shield;d.shield=0}
 if(d.id==='dandol:kokone'&&d.resistAttr===attr)extra+=.10;
 if(!ultimate&&d.id==='dandol:mio'&&pct(d)<=.3)extra+=.10;
 if(!ultimate&&d.id==='dandol:kana'&&a.lastNormal===attr&&flag(d,'echo',2))extra+=.15;
 if(ultimate&&d.id==='jodol:fukurou'&&flag(d,'medical')){extra+=.15;gain(d,8)}
 if(ultimate&&d.id==='dandol:fukurou'&&d.flags.wall){extra=Math.max(extra,.25);d.flags.wall=0}
 return clamp(base*(1-pierce)+extra*(1-pierce),0,.55);
}
function songPre(b,a,d,song){
 const s=side(b,a),v=song.value;let power=song.power*(1+(a.songLv-1)*.015),boost=a.ultimateBoost||0,crit=0,pierce=0;
 a.ultimateBoost=0;
 switch(song.effect){
 case 'lowBoost':if(pct(a)<=.5)boost+=v;break;
 case 'highBoost':if(pct(a)>=.8)boost+=v;break;
 case 'execute':if(pct(d)<=.4)boost+=v;break;
 case 'crit':crit=v;break;
 case 'pierce':pierce=v;break;
 case 'random':boost+=(rng(b)*2-1)*v;break;
 case 'allyLost':boost+=Math.min(3,lost(b,s))*v;break;
 case 'diverse':boost+=new Set(a.seq).size*v;break;
 case 'counter':if(d.lastAction==='guard')boost+=v;break;
 case 'history':boost+=Math.min(3,b.songHistory[s]-a.songsUsed)*v;break;
 case 'guardBoost':if(a.lastAction==='guard')boost+=v;break;
 case 'underdog':if(higher(d,a))boost+=v;break;
 case 'turnBoost':boost+=Math.min(5,a.normalCount)*v;break;
 case 'afterEnemySong':if(d.songsUsed)boost+=v;break;
 case 'antiBuff':if(isBuff(d))boost+=v;break;
 case 'repeat':if(a.lastNormal===song.attribute)boost+=v;break;
 case 'foeWins':boost+=Math.min(3,d.wins)*v;break;
 case 'wins':boost+=Math.min(3,a.wins)*v;break;
 }
 if(a.id==='jodol:mizuchi')boost+=(b.version===1?0:.10)+Math.min(.18,a.wins*.06);
 if(a.id==='jodol:juliet'&&b.last[s]?.songsUsed&&flag(a,'juliet'))boost+=.18;
 if(a.id==='dandol:hikari'){boost+=.12*(a.flags.sleep||0);a.flags.sleep=0}
 // original artist affinity, mild enough that alternate songs are viable.
 if(song.ownerId===a.id)boost+=.08;
 return {power,boost:clamp(boost,-.5,1.5),crit,pierce};
}
function songAfter(b,a,d,song){
 const s=side(b,a),v=song.value,n=next(b,s);switch(song.effect){
 case 'drain':debuffGauge(b,a,d,v);break;
 case 'nextAlly':if(n)n.carry=clamp(n.carry+v,0,100);break;
 case 'heal':recover(b,a,d,a.maxHp*v);break;
 case 'refund':gain(a,v);break;
 case 'weaken':d.weak=Math.max(d.weak,v);onDebuff(b,d);break;
 case 'shield':a.shield=Math.max(a.shield,v);break;
 case 'recoil':a.hp=Math.max(1,a.hp-Math.round(a.maxHp*v));break;
 case 'boost':a.nextPower=Math.max(a.nextPower,v);break;
 case 'cleanseHeal':clearWeak(a);recover(b,a,d,a.maxHp*v);break;
 case 'teamHeal':if(n)supportHeal(b,n,n.maxHp*v);else recover(b,a,d,a.maxHp*v*.5);break;
 }
 switch(a.id){
 case 'jodol:moe':debuffGauge(b,a,d,10);d.weak=Math.max(d.weak,.1);break;
 case 'jodol:hakka':a.nextPower+=.2;break;
 case 'jodol:mitama':recover(b,a,d,a.maxHp*.08);break;
 case 'jodol:nitro':a.nextGauge=15;break;
 case 'dandol:ayame':d.weakGauge=10;break;
 case 'dandol:chris':if(flag(a,'angel'))a.shield=Math.max(.18,a.shield);break;
 }
}
function onDebuff(b,d){
 if(d.id==='jodol:urumi')d.nextPower=Math.min(.20,d.nextPower+.05);
 if(d.id==='jodol:dragon')d.weak=0;
}
function debuffGauge(b,a,d,n){if(d.gauge>0){gain(d,-n);onDebuff(b,d)}}
function recover(b,a,d,n){
 const h=heal(a,b.version===3&&b.field?.sudden?n*.45:n);if(!h)return;
 if(d.id==='jodol:minerva'&&flag(d,'feed',2))heal(d,Math.min(d.maxHp*.08,h*.35));
 if(d.id==='dandol:misa')d.nextPower=Math.max(d.nextPower,.16);
 return h;
}
function onBuff(b,a,d){
 if(d.id==='jodol:nanaho'&&flag(d,'mischief',2))gain(d,9);
}
function afterNormal(b,a,d,attr,crit,damage){
 const s=side(b,a),repeat=a.lastNormal===attr,old=a.lastNormal;
 a.normalCount++;a.stageNormal++;a.stacks=repeat?(a.stacks||1)+1:1;
 a.seq.push(attr);if(a.seq.length>30)a.seq.shift();
 if(!a.diverse.includes(attr))a.diverse.push(attr);
 a.lastNormal=attr;a.prevNormal=attr;a.lastDamage=damage;
 switch(a.id){
 case 'jodol:ayame':if(rng(b)<.2)gain(a,15);break;
 case 'jodol:nina':if(a.normalCount%3===0)recover(b,a,d,a.maxHp*.06);break;
 case 'jodol:miyabi':if(crit)debuffGauge(b,a,d,7);break;
 case 'jodol:rai':if(!crit)debuffGauge(b,a,d,3);break;
 case 'jodol:kazuna':if(a.diverse.length===3&&flag(a,'all3'))gain(a,20);break;
 case 'jodol:ageha':if(a.seq.slice(-3).join(',')==='vocal,dance,charm'&&flag(a,'future'))a.ultimateBoost+=.35;break;
 case 'dandol:akina':if(!crit)a.stageFlags.nonCrit=(a.stageFlags.nonCrit||0)+1;break;
 case 'dandol:emi':if(attr==='vocal'&&old==='vocal')a.nextHeal=.5;break;
 case 'dandol:hibiki':if(a.stacks>=3)a.stacks=0;break;
 case 'dandol:miyabi':if(crit)a.nextGauge=Math.max(a.nextGauge,7);break;
 case 'dandol:kono':if(attr==='charm'){a.flags.charm=(a.flags.charm||0)+1;if(a.flags.charm%2===0)recover(b,a,d,a.maxHp*.05)}break;
 case 'dandol:homura':if(crit&&flag(a,'laugh',2))gain(a,10);break;
 case 'dandol:nitro':if((old==='vocal'&&attr==='dance')||(old==='dance'&&attr==='vocal'))a.flags.prep=1;if(attr==='charm'&&a.flags.prep){a.flags.prep=0}break;
 case 'dandol:hataori':if(a.diverse.length===3&&flag(a,'board'))a.nextGauge+=20;break;
 case 'dandol:minerva':if(a.wins&&stageFlag(a,'sun'))gain(a,20);break;
 }
 if(d.id==='jodol:akina'&&repeat)d.nextPower=Math.max(d.nextPower,.18);
 if(d.id==='dandol:moe'&&repeat)debuffGauge(b,d,a,6);
 if(d.id==='dandol:kagami'&&repeat)d.nextCrit=Math.max(d.nextCrit,.12);
}
function onDamage(b,a,d,crit,ultimate,oldHp){
 if(crit){
  if(d.id==='jodol:riri'&&flag(d,'joker'))d.nextCrit=1;
  if(d.id==='jodol:madoka'&&flag(d,'taunt',2))gain(d,10);
  if(d.id==='dandol:chitose')d.stageFlags.memCritical=Math.min(3,(d.stageFlags.memCritical||0)+1);
  if(d.id==='dandol:iehime')d.nextHeal=Math.max(d.nextHeal,.8);
 }
 if(d.hp>0&&pct(d)<=.5&&oldHp>d.maxHp*.5){
  if(d.id==='jodol:hikari'&&flag(d,'courage')){gain(d,b.version===1?25:18);d.nextPower+=b.version===1?.20:.15}
  if(d.id==='jodol:yuu'&&flag(d,'chance')){clearWeak(d);d.nextPower+=.18}
  if(d.id==='dandol:hotaru'&&flag(d,'love')){heal(d,d.maxHp*.07);d.ultimateBoost+=.12}
 }
 if(ultimate&&d.hp>0){
  if(d.id==='jodol:hotaru'&&flag(d,'objection'))d.nextPower+=.3;
  if(d.id==='dandol:riri')d.nextPower=Math.max(d.nextPower,.2);
 }
}
function guard(b,a,d){
 const s=side(b,a),n=next(b,s);a.guardCD=3;a.guardCount++;a.guard=.3;recover(b,a,d,a.maxHp*.05*(1+(a.nextHeal||0)));a.nextHeal=0;gain(a,12);
 switch(a.id){
 case 'jodol:emi':a.nextPower+=.22;break;
 case 'jodol:misa':recover(b,a,d,a.maxHp*.04);break;
 case 'jodol:chitose':if(flag(a,'nap'))a.nextPower+=.30;break;
 case 'jodol:queen':if(n&&stageFlag(a,'throne',3))n.carry+=6;break;
 case 'dandol:hikari':a.flags.sleep=Math.min(2,(a.flags.sleep||0)+1);break;
 case 'dandol:nina':if(flag(a,'anko'))gain(a,10);break;
 case 'dandol:fukurou':a.flags.wall=1;break;
 case 'dandol:maimai':if(n&&stageFlag(a,'share',3))supportHeal(b,n,n.maxHp*.03);break;
 case 'dandol:juliet':if(pct(a)<=.5)a.shield=Math.max(a.shield,.12);break;
 }
 if(d.id==='dandol:shiro'&&flag(d,'cat',2))gain(d,8);
 a.stacks=0;a.lastNormal=null;a.lastAction='guard';onBuff(b,a,d);log(b,a.name+'はコンディションを整えた。');
}
function afterVictory(b,a,d,s){
 a.wins++;
 const n=next(b,s);
 switch(a.id){
 case 'jodol:haru':heal(a,a.maxHp*.10);break;
 case 'jodol:kono':if(stageFlag(a,'business'))gain(a,12);break;
 case 'jodol:hana':if(n)n.carry=Math.max(n.carry,18);break;
 case 'jodol:maimai':a.afterWin=.25;break;
 case 'dandol:hakka':if(pct(a)===1)a.afterWin=.06;else heal(a,a.maxHp*.06);break;
 case 'dandol:yuu':if(n)supportHeal(b,n,n.maxHp*.08);else heal(a,a.maxHp*.04);break;
 case 'dandol:urumi':if(d.prevNormal)a.stageFlags['attr:'+d.prevNormal]=Math.min(.16,(a.stageFlags['attr:'+d.prevNormal]||0)+.08);break;
 }
}
function afterDefeat(b,a,s){
 const n=next(b,s);if(!n)return;
 switch(a.id){
 case 'jodol:aya':supportHeal(b,n,n.maxHp*.12);n.carry+=15;break;
 case 'jodol:chris':{const t=b.teams[s].slice(b.index[s]+1).filter(x=>x.hp>0).sort((x,y)=>pct(x)-pct(y))[0];if(t)supportHeal(b,t,t.maxHp*.14)}break;
 case 'dandol:aya':n.entryAttr={type:minAttr(n),value:.18};break;
 case 'dandol:natsume':n.entryHeal=.1;break;
 case 'dandol:mimino':clearWeak(n);n.carry+=10;break;
 }
}
export function legalActions(b,s){if(b.winner!==null||s!==b.turn)return [];const a=active(b,s);if(!a)return [];return [...TYPES,...(a.guardCD<=0?['guard']:[]),...(a.gauge>=100?['ultimate']:[])]}
function resolveAction(b,cat,s,action,scale=1){
 const a=active(b,s),d=active(b,1-s);
 b.turnCount++;b.totalActions++;
 const beforeHp=a.hp;let feedback={action,side:s,actorId:a.id,targetId:d.id,damage:0,critical:false,healing:0,eliminated:null};
 if(action==='guard')guard(b,a,d);
 else{
  const old=a.lastNormal,ultimate=action==='ultimate',song=ultimate?cat.songMap[a.song]:null,attr=ultimate?(song?.attribute||TYPES[0]):action;
  if(ultimate&&!song)throw Error('楽曲未登録: '+a.song);
  let ctx=ultimate?songPre(b,a,d,song):preNormal(b,a,d,attr);
  if(!ultimate){
   if(a.afterWin){ctx.boost+=a.afterWin;a.afterWin=0}
   if(a.entryAttr?.type===attr){ctx.boost+=a.entryAttr.value;a.entryAttr=null}
   if(a.id==='dandol:nitro'&&attr==='charm'&&a.flags.prep)ctx.boost+=.25;
   if(a.id==='dandol:urumi')ctx.boost+=a.stageFlags['attr:'+attr]||0;
  }
  const chance=clamp((.05+(b.version===3?tuned(a.stats,'charm')/700:a.stats.technique/1000))+(ctx.crit||0),0,ctx.crit===1?1:b.version===3?.38:.4);
  const crit=rng(b)<chance;const mit=mitigation(a,d,attr,ultimate,ctx.pierce||0,b);
  let damage=Math.max(1,Math.round((basePower(a,attr,b)*(ctx.power||1)*(1+clamp(ctx.boost,-.6,1.5))+(ctx.flat||0))*(1-mit)*(crit?1.4:1)*scale*(b.version===3&&b.field.sudden?1.8:1)));
  const oldHp=d.hp;damage=Math.min(damage,d.hp);
  if(d.hp-damage<=0&&d.id==='jodol:chie'&&stageFlag(d,'survive')){damage=Math.max(0,d.hp-1);gain(d,15);announce(b,d,'ひとすじの勇気')}
  d.hp=Math.max(0,d.hp-damage);feedback.damage=damage;feedback.critical=crit;gain(d,b.version===3?5:8);
  if(ultimate){a.gauge=0;a.songsUsed++;b.songHistory[s]++;a.lastDamage=damage;songAfter(b,a,d,song);a.lastNormal=null;a.stacks=0}
  else {const amount=Math.max(0,(b.version===3?12+tuned(a.stats,'technique')/12:18)+(ctx.charge||0));gain(a,amount);if(d.id==='jodol:kagami'&&amount>=20)debuffGauge(b,d,a,5);afterNormal(b,a,d,attr,crit,damage);if(a.entryHeal){recover(b,a,d,a.maxHp*a.entryHeal);a.entryHeal=0}}
  if(d.id==='dandol:nanaho'&&a.gauge>=80&&flag(d,'prank'))debuffGauge(b,d,a,12);
  if(a.id==='dandol:nanaho'&&d.gauge>=80&&flag(a,'prank'))debuffGauge(b,a,d,12);
  onDamage(b,a,d,crit,ultimate,oldHp);
  if(isBuff(a))onBuff(b,a,d);
  a.lastAction=ultimate?'ultimate':attr;
  log(b,a.name+'：'+(ultimate?'♪ '+song.title:LABEL[attr])+' '+damage+(crit?' CRITICAL!':''));
 }
 if(a.guardCD>0)a.guardCD--;
 feedback.healing=Math.max(0,a.hp-beforeHp);return feedback;
}
export function step(b,cat,action){
 if(b.winner!==null)return b;
 if(b.version===3){const before=b.totalActions,duel=b.duel;for(let n=0;n<5401&&b.winner===null&&b.totalActions===before&&b.duel===duel;n++)tickRealtime(b,cat);return b;}
 const s=b.turn,a=active(b,s),d=active(b,1-s);
 if(!legalActions(b,s).includes(action))throw Error('選択不可: '+action);
 const feedback=resolveAction(b,cat,s,action);
 if(d.hp<=0){
  feedback.eliminated=d.id;d.prevNormal=d.lastNormal||d.prevNormal;
  afterDefeat(b,d,1-s);afterVictory(b,a,d,s);b.last[1-s]=d;
  log(b,d.name+'が出番を終えた。');
  b.index[1-s]++;b.duel++;
  if(!active(b,1-s)){b.winner=s;log(b,(s===0?'あなた':'CPU')+'の勝利！')}
  else startDuel(b);
 }else if(b.turnCount>=100){
  // No infinite battle: decide duel by remaining HP ratio, then HP, then seeded tie.
  const loser=pct(a)===pct(d)?(a.hp===d.hp?(rng(b)<.5?s:1-s):a.hp<d.hp?s:1-s):pct(a)<pct(d)?s:1-s;
  const l=active(b,loser),w=active(b,1-loser);feedback.eliminated=l.id;l.hp=0;afterDefeat(b,l,loser);afterVictory(b,w,l,1-loser);b.last[loser]=l;b.index[loser]++;b.duel++;
  if(!active(b,loser))b.winner=1-loser;else startDuel(b);
  log(b,'時間切れ：判定決着');
 }else b.turn=1-s;
 b.actionResult=feedback;
 return b;
}
export function chooseCPU(b,cat){if(b.version===3)return 'auto';return chooseAction(b,cat)}
function chooseAction(b,cat){
 const a=active(b,b.turn),d=active(b,1-b.turn),options=legalActions(b,b.turn);
 if(b.version===1){
  if(options.includes('ultimate'))return 'ultimate';
  if(options.includes('guard')&&pct(a)<.34&&d.gauge<85&&rng(b)<.38)return 'guard';
  return TYPES.map(t=>({t,score:basePower(a,t,b)*(1+(a.attrBoost[t]||0)+(rng(b)-.5)*.16)+(t!==a.lastNormal?2:0)})).sort((x,y)=>y.score-x.score)[0].t;
 }
 const boost=t=>{
  let v=a.attrBoost[t]||0;
  if(['jodol:kazuna','dandol:hataori','dandol:haru'].includes(a.id)&&!a.diverse?.includes(t))v+=.24;
  if(['jodol:shiro','dandol:kazuna'].includes(a.id)&&a.lastNormal&&a.lastNormal!==t)v+=.14;
  if(['jodol:hibiki','dandol:hibiki','dandol:emi'].includes(a.id)&&a.lastNormal===t)v+=.13;
  if(a.id==='jodol:mio'&&t==='dance')v+=Math.min(.18,a.stageNormal*.03);
  if(a.id==='jodol:ageha'&&!a.flags.future&&t===(a.seq.at(-2)==='vocal'&&a.seq.at(-1)==='dance'?'charm':a.seq.at(-1)==='vocal'?'dance':'vocal'))v+=.39;
  if(a.id==='dandol:ageha'&&a.normalCount>0&&a.normalCount<3&&t!==a.seq[0])v+=.15;
  if(a.id==='dandol:nitro'&&a.flags.prep&&t==='charm')v+=.25;
  if(a.id==='dandol:nitro'&&!a.flags.prep&&['dance','vocal'].includes(t)&&a.lastNormal&&a.lastNormal!==t)v+=.13;
  if(['dandol:kono','dandol:hana'].includes(a.id)&&t==='charm')v+=.16;
  if(a.id==='dandol:mitsuha'&&!a.normalCount&&t==='dance'&&pct(d)===1)v+=.28;
  if(a.id==='dandol:madoka'&&t==='dance'&&pct(a)<=.3)v+=.22;
  if(d.id==='dandol:kokone'&&d.resistAttr===t)v-=.10;
  if(d.id==='dandol:moe'&&a.lastNormal===t)v-=.09;
  return v;
 };
 const choice=TYPES.map(t=>({t,score:basePower(a,t,b)*(1+boost(t)+(rng(b)-.5)*.12)})).sort((x,y)=>y.score-x.score)[0];
 // Preserve a charged ultimate for the next opponent only if a normal move can safely finish.
 const normalEstimate=basePower(a,choice.t,b)*(1+(a.attrBoost[choice.t]||0)+(a.nextPower||0)-(a.weak||0))*(1-Math.min(.55,.18+(d.shield||0)+(d.guard||0)));
 if(options.includes('ultimate')&&!(next(b,1-b.turn)&&d.hp<normalEstimate*.7))return 'ultimate';
 if(options.includes('guard')&&pct(a)<.34&&d.gauge<85&&rng(b)<.38)return 'guard';
 if(options.includes('guard')&&a.gauge<100&&d.gauge>=100&&pct(a)<.4&&pct(a)>.19&&rng(b)<.30)return 'guard';
 return choice.t;
}
export function simulate(cat,teams,seed){const b=createRealtimeBattle(cat,teams,seed);let n=0;while(b.winner===null&&n++<1100)step(b,cat,chooseCPU(b,cat));if(b.winner===null)throw Error('対戦未完走');return b;}

// Real-time live engine. Positions, RNG, timers and events are serializable;
// a fixed simulation tick is independent of rendering FPS and playback speed.
export const LIVE_TPS=60, LIVE_RADIUS=300, LIVE_BODY=18, LIVE_ULT_RANGE=150;
export function createRealtimeBattle(cat,teams,seed=Date.now()){return createBattle(cat,teams,seed,3)}
export const realtimeActive=b=>b.teams.map((t,i)=>t[b.index[i]]);
export const realtimeMaxHp=stats=>Math.round(260+1.5*tuned(stats,'stamina',.65));
function initializeField(b){
 const prior=b.field,old=realtimeActive(b);const orientation=prior?.orientation??(rng(b)*Math.PI*2);
 const units=[0,1].map(s=>{
  const p=old[s],angle=orientation+s*Math.PI;
  const previous=prior?.units[s];return {id:p.id,x:400+Math.cos(angle)*148,y:400+Math.sin(angle)*148,vx:0,vy:0,retreat:0,cd:previous?.id===p.id?previous.cd:(p.id==='dandol:mimizuku'&&b.turn===s?0:0.35),guardCd:previous?.id===p.id?previous.guardCd:0,phase:previous?.id===p.id?previous.phase:rng(b)*6.28};
 });
 b.field={tick:prior?.tick||0,duelTick:0,orientation,radius:LIVE_RADIUS,sudden:false,units,effects:[],lastEvent:prior?.lastEvent||0};
}
const dt=1/LIVE_TPS;
function boundary(u,radius){const dx=u.x-400,dy=u.y-400,d=Math.hypot(dx,dy),r=radius-LIVE_BODY;if(d>r){const nx=dx/d,ny=dy/d;u.x=400+nx*r;u.y=400+ny*r;const dot=u.vx*nx+u.vy*ny;if(dot>0){u.vx-=1.5*dot*nx;u.vy-=1.5*dot*ny}}}
function movement(b,s,p,q){
 const f=b.field,u=f.units[s],v=f.units[1-s],profile=liveProfile(p.id);
 const dx=v.x-u.x,dy=v.y-u.y,d=Math.hypot(dx,dy)||.0001,nx=dx/d,ny=dy/d;
 const t=f.duelTick/LIVE_TPS,phase=t*1.75+u.phase,ready=u.cd<=.04;
 const reach=profile.reach;let radial=1,tangent=0;
 if(profile.style==='charge'){radial=1;tangent=Math.sin(phase)*.13}
 if(profile.style==='balanced'){radial=1;tangent=Math.sin(phase)*.28}
 if(profile.style==='counter'){radial=d>reach+25?0.75:ready?1:-.2;tangent=.48*Math.cos(phase)}
 if(profile.style==='evade'){radial=ready||d>reach+65?1:-.7;tangent=.7*Math.sin(phase)}
 if(profile.style==='trick'){radial=ready||d>reach+45?1:.35;tangent=.85*Math.sin(phase)}
 if(profile.range&&d<reach*.72&&!f.sudden)radial=-.55;
 if(p.gauge>=100&&d>LIVE_ULT_RANGE)radial=1;
 // When a fighter has been kited for too long both deliberately close distance.
 if(f.sudden||t%8>=6){radial=1;tangent*=.25;}
 if(u.retreat>0&&!f.sudden){radial=-.95;tangent=.48*Math.sin(phase);}
 const speed=Math.min(230,70+.9*tuned(p.stats,'dance',.55))*(f.sudden?1.65:1);
 const m=Math.max(.8,Math.hypot(radial,tangent));const tx=speed*(nx*radial-ny*tangent)/m,ty=speed*(ny*radial+nx*tangent)/m;
 u.vx+=(tx-u.vx)*.12;u.vy+=(ty-u.vy)*.12;
}
function separate(f){
 const [u,v]=f.units;let dx=v.x-u.x,dy=v.y-u.y,d=Math.hypot(dx,dy);if(d>=LIVE_BODY*2)return false;
 if(d<.000001){dx=1;dy=0;d=1;}
 const nx=dx/d,ny=dy/d,over=(LIVE_BODY*2-d)/2;
 u.x-=nx*over;u.y-=ny*over;v.x+=nx*over;v.y+=ny*over;
 boundary(u,f.radius);boundary(v,f.radius);return true;
}
function nextRealtimeDuel(b,losers){
 const old=realtimeActive(b),f=b.field;
 for(const s of losers){old[s].hp=0;old[s].prevNormal=old[s].lastNormal||old[s].prevNormal;afterDefeat(b,old[s],s);b.last[s]=old[s];log(b,old[s].name+'が出番を終えた。');}
 if(losers.length===1){const s=1-losers[0];afterVictory(b,old[s],old[1-s],s);}
 for(const s of losers)b.index[s]++;
 const dead=b.index.map((n,s)=>n>=b.teams[s].length);
 if(dead[0]||dead[1]){b.winner=dead[0]&&dead[1]?-1:dead[0]?1:0;log(b,b.winner===-1?'DRAW：両チーム出番終了':(b.winner===0?'PLAYER 1':'PLAYER 2 / CPU')+' WIN');return;}
 b.duel++;b.turnCount=0;const pair=realtimeActive(b);
 for(let s=0;s<2;s++){
  const p=pair[s],q=pair[1-s];
  if(losers.includes(s)){reset(p);gain(p,p.carry||0);p.carry=0;if(p.runBoost&&!p.stageFlags.runBoost){p.nextPower+=p.runBoost*.04;p.stageFlags.runBoost=1;}if(p.carryShield){p.shield=Math.max(p.shield,p.carryShield);p.carryShield=0;}entry(b,p,q,s);}
  else {p.prevNormal=p.lastNormal||p.prevNormal;p.flags={};p.normalCount=0;p.seq=[];p.diverse=[];p.stacks=0;p.lastNormal=null;p.guardCount=0;
   // Re-evaluate only matchup-dependent entry effects, not bench/entry bonuses.
   if(['jodol:kayo','jodol:shio','jodol:mitsuha','dandol:kokone'].includes(p.id)){p.attrBoost={};entry(b,p,q,s);}
  }
 }
 b.turn=0;if(pair[0].id==='dandol:mimizuku'&&pair[0].stats.dance>pair[1].stats.dance&&!pair[0].stageFlags.shadowEntry){pair[0].stageFlags.shadowEntry=1;b.turn=0;}else if(pair[1].id==='dandol:mimizuku'&&pair[1].stats.dance>pair[0].stats.dance&&!pair[1].stageFlags.shadowEntry){pair[1].stageFlags.shadowEntry=1;b.turn=1;}
 log(b,'LIVE '+b.duel+'　'+pair[0].name+' vs '+pair[1].name);
 initializeField(b);b.field.effects=f.effects.slice(-4);
}
function makeEffect(b,s,feedback,kind){
 const f=b.field,u=f.units[s],v=f.units[1-s];return {...feedback,kind,tick:f.tick,seq:++f.lastEvent,x:u.x,y:u.y,tx:v.x,ty:v.y};
}
export function tickRealtime(b,cat){
 if(b.version!==3||b.winner!==null)return b;
 const f=b.field,[a,d]=realtimeActive(b);if(!a||!d)throw Error('ライブ状態不正');
 f.tick++;f.duelTick++;const t=f.duelTick/LIVE_TPS;
 f.radius=Math.max(180,300-Math.max(0,t-20)*4);
 if(t>=50&&!f.sudden){f.sudden=true;log(b,'SUDDEN DEATH！ アピール強化');}
 f.effects=f.effects.filter(x=>f.tick-x.tick<90);
 for(const u of f.units){u.cd=Math.max(0,u.cd-dt);u.retreat=Math.max(0,(u.retreat||0)-dt);u.guardCd=Math.max(0,u.guardCd-dt);}
 movement(b,0,a,d);movement(b,1,d,a);
 for(const u of f.units){u.x+=u.vx*dt;u.y+=u.vy*dt;boundary(u,f.radius);}
 const distance=Math.hypot(f.units[0].x-f.units[1].x,f.units[0].y-f.units[1].y),contact=separate(f);
 const pair=[a,d],planned=[];
 for(let s=0;s<2;s++){
  const p=pair[s],q=pair[1-s],u=f.units[s],profile=liveProfile(p.id);if(u.cd>0)continue;
  if(p.gauge>=100&&distance<=LIVE_ULT_RANGE){planned.push({s,action:'ultimate',kind:'ultimate',scale:1});continue;}
  // A short self-recovery action is automatic and on its own, bounded cooldown.
  const specialist=['jodol:emi','jodol:misa','jodol:chitose','jodol:queen','dandol:hikari','dandol:nina','dandol:fukurou','dandol:maimai','dandol:juliet','dandol:emi','dandol:iehime'].includes(p.id);
  if(!f.sudden&&u.guardCd<=0&&p.guardCount<(specialist?2:1)&&p.hp/p.maxHp<(specialist?.76:.30)){planned.push({s,action:'guard',kind:'guard',scale:1});continue;}
  if(!contact&&distance>profile.reach+.001)continue;
  b.turn=s;const action=chooseAction(b,cat);const normal=TYPES.includes(action)?action:TYPES.reduce((best,k)=>p.stats[k]>p.stats[best]?k:best,TYPES[0]);
  planned.push({s,action:normal,kind:profile.range||'contact',scale:profile.range?.84:1});
 }
 // Both ready actions are reserved before any hit. Deterministic initiative
 // resolves effect ordering, but a reserved reply still lands on a KO tick.
 if(planned.length===2&&rng(b)<.5)planned.reverse();
 const knocked=new Set();
 for(const x of planned){
  const p=pair[x.s],q=pair[1-x.s],u=f.units[x.s],profile=liveProfile(p.id);
  b.turn=x.s;const feedback=resolveAction(b,cat,x.s,x.action,x.scale);
  if(q.hp<=0)knocked.add(1-x.s);if(p.hp<=0)knocked.add(x.s);
  if(knocked.has(x.s))p.hp=0;if(knocked.has(1-x.s))q.hp=0;
  let cd=Math.max(.65,2.1-.006*tuned(p.stats,'dance',.5))*(profile.range?1.20:1);
  if(x.action==='ultimate')cd=Math.max(cd,1.1);if(x.action==='guard'){u.guardCd=8;cd=Math.max(cd,1.3);}
  u.cd=cd;
  b.actionResult=feedback;f.effects.push(makeEffect(b,x.s,feedback,x.kind));
 }
 if(contact&&planned.some(x=>x.kind==='contact')){
  const [u,v]=f.units,dx=v.x-u.x,dy=v.y-u.y,dist=Math.hypot(dx,dy)||1;u.vx=-dx/dist*170;u.vy=-dy/dist*170;v.vx=dx/dist*170;v.vy=dy/dist*170;u.retreat=.38;v.retreat=.38;
 }
 if(knocked.size){const losers=[...knocked];if(b.actionResult)b.actionResult.eliminated=pair[losers[0]].id;nextRealtimeDuel(b,losers);}
 else if(t>=90){const delta=a.hp/a.maxHp-d.hp/d.maxHp,losers=Math.abs(delta)<1e-10?(a.hp===d.hp?[0,1]:[a.hp<d.hp?0:1]):[delta<0?0:1];log(b,'時間切れ：判定決着');nextRealtimeDuel(b,losers);}
 return b;
}
export function advanceRealtime(b,cat,ticks=1){for(let n=0;n<ticks&&b.winner===null;n++)tickRealtime(b,cat);return b}
