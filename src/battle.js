import {TYPES,STATS,LABEL} from './catalog.js';
import {passiveValue as pv} from './awakening.js';
export const clamp=(n,a,b)=>Math.min(b,Math.max(a,n));
const pct=a=>a.maxHp? a.hp/a.maxHp:0;
const sum=a=>STATS.reduce((n,k)=>n+a.stats[k],0);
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
 const maxHp=Math.round(260+1.5*stats.stamina+.4*stats.mental);
 return {id:c.id,name:c.shortName,unit:c.unitId,series:c.series,stats,level,talent:clamp(talent,0,5),maxHp,hp:maxHp,gauge:0,song:song||c.signatureSongId,songLv,wins:0,stageNormal:0,songsUsed:0,prevNormal:null,stageFlags:{},carry:0,flags:{},normalCount:0,seq:[],lastAction:null,lastNormal:null,lastDamage:0,guard:0,guardCD:0,guardCount:0,nextPower:0,nextCrit:0,nextGauge:0,nextHeal:0,weak:0,weakGauge:0,shield:0,ultimateBoost:0,attrBoost:{},stacks:0};
}
export function createBattle(catalog,teams,seed=Date.now()){
 if(!Array.isArray(teams)||teams.length!==2||teams.some(t=>!t.length||t.length>5))throw Error('編成人数は1〜5人');
 const b={version:2,teams:teams.map(t=>t.map(x=>{const c=catalog.characters[x.id];if(!c)throw Error('不明なアイドル '+x.id);return person(c,x.level||1,x.song,x.songLv,x.talent,x.gear,x.bond)})),index:[0,0],turn:0,duel:1,turnCount:0,totalActions:0,rng:mixSeed(seed),winner:null,logs:[],last:[null,null],songHistory:[0,0]};
 startDuel(b);return b;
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
 case 'jodol:kayo':if(a.stats.charm<d.stats.charm)a.nextPower+=pv(a,"power");else gain(a,pv(a,"gauge"));break;
 case 'jodol:shio':if(a.gauge<d.gauge)gain(a,pv(a,"gauge"));break;
 case 'jodol:tenko':gain(a,Math.min(pv(a,"cap"),(b.songHistory[s]-a.songsUsed)*pv(a,"gauge")));break;
 case 'jodol:mitsuha':a.attrBoost[maxAttr(d)]=pv(a,"power");break;
 case 'jodol:mimino':if(lost(b,s)>=2){heal(a,a.maxHp*pv(a,"heal"));gain(a,pv(a,"gauge"))}break;
 case 'jodol:ichiru':if(prev)gain(a,prev.unit===a.unit?pv(a,"same"):pv(a,"other"));break;
 case 'dandol:tenko':gain(a,pv(a,"gauge")*b.teams[s].slice(b.index[s]+1).filter(x=>x.hp>0).length);break;
 case 'dandol:mitama':if(n)supportHeal(b,n,n.maxHp*pv(a,"heal"));else heal(a,a.maxHp*pv(a,"self"));break;
 case 'dandol:kokone':a.resistAttr=maxAttr(d);break;
 case 'dandol:queen':if(prev&&(prev.level<a.level||(prev.level===a.level&&sum(prev)<sum(a))))gain(a,pv(a,"gauge"));break;
 case 'dandol:ichiru':if(prev)gain(a,prev.series==='jodol'?pv(a,"jodol"):prev.unit===a.unit?pv(a,"same"):pv(a,"other"));break;
 case 'dandol:mizuchi':if(prev)a.attrBoost[maxAttr(prev)]=pv(a,"power");break;
 }
}
function preNormal(b,a,d,attr){
 const s=side(b,a),p=b.last[s];let boost=(a.nextPower||0)+(a.attrBoost[attr]||0),crit=a.nextCrit||0,charge=a.nextGauge||0,flat=0,pierce=0;
 a.nextPower=0;a.nextCrit=0;a.nextGauge=0;
 if(a.weak){boost-=a.weak;a.weak=0;}
 switch(a.id){
 case 'jodol:machi':if(pct(d)<=.4)boost+=pv(a,"power");break;
 case 'jodol:mimizuku':if(!a.normalCount){boost+=pv(a,"power");gain(d,-pv(a,"drain"))}break;
 case 'jodol:natsume':boost+=Math.min(pv(a,"cap"),lost(b,s)*pv(a,"power"));break;
 case 'jodol:shiro':if(a.lastNormal&&a.lastNormal!==attr)charge+=pv(a,"gauge");break;
 case 'jodol:hibiki':if(a.lastNormal===attr)boost+=Math.min(pv(a,"cap"),Math.max(0,a.stacks-1)*pv(a,"power"));break;
 case 'jodol:kana':if(d.lastAction==='guard')pierce=pv(a,"pierce");break;
 case 'jodol:kokone':if(higher(d,a))boost+=pv(a,"power");break;
 case 'jodol:mio':if(attr==='dance')boost+=Math.min(pv(a,"cap"),a.stageNormal*pv(a,"power"));break;
 case 'jodol:homura':if(a.normalCount<2)charge+=pv(a,"gauge");break;
 case 'jodol:hataori':if(pct(a)<=.25)charge+=pv(a,"gauge");break;
 case 'jodol:iehime':if(a.normalCount>=4)boost+=pv(a,"power");break;
 case 'jodol:sickle':if(!a.normalCount&&a.prevNormal===attr)boost+=pv(a,"power");break;
 case 'jodol:shion':boost+=Math.min(pv(a,"cap"),d.wins*pv(a,"power"));break;
 case 'dandol:kayo':if(!a.normalCount&&pct(a)>=.8){boost+=pv(a,"power");charge+=pv(a,"gauge")}break;
 case 'dandol:haru':if(!a.diverse.includes(attr))boost+=pv(a,"power");break;
 case 'dandol:akina':crit+=Math.min(pv(a,"cap"),(a.stageFlags.nonCrit||0)*pv(a,"crit"));break;
 case 'dandol:machi':if(a.normalCount<2)pierce=Math.max(pierce,pv(a,"pierce"));break;
 case 'dandol:mimizuku':if(!a.normalCount&&a.stats.dance>d.stats.dance)boost+=pv(a,"power");break;
 case 'dandol:hibiki':if(a.lastNormal===attr&&a.stacks===2)boost+=pv(a,"power");break;
 case 'dandol:shio':if(pct(a)>=(b.version===1?.9:.70))crit+=b.version===1?.08:pv(a,"crit");break;
 case 'dandol:chie':if(!a.normalCount&&p?.lastNormal===attr)boost+=pv(a,"power");break;
 case 'dandol:mitsuha':if(!a.normalCount&&pct(d)===1&&attr==='dance')boost+=pv(a,"power");break;
 case 'dandol:rai':if(!a.normalCount&&p)flat=Math.min((p.lastDamage||0)*pv(a,"power"),basePower(a,attr,b)*pv(a,"cap"));break;
 case 'dandol:chitose':if(!a.normalCount){boost+=Math.min(pv(a,"cap"),(a.stageFlags.memCritical||0)*pv(a,"power"));a.stageFlags.memCritical=0}break;
 case 'dandol:hana':if(attr==='charm')charge+=pct(a)>=.5?pv(a,"high"):pv(a,"low");break;
 case 'dandol:kazuna':if(a.lastNormal&&a.lastNormal!==attr)crit+=pv(a,"crit");break;
 case 'dandol:dragon':if(!a.normalCount&&isBuff(d))boost+=pv(a,"power");break;
 case 'dandol:sickle':if(a.normalCount===2)boost+=pv(a,"power");break;
 case 'dandol:ageha':if(a.normalCount>0&&a.normalCount<3&&a.seq[0]!==attr)boost+=pv(a,"power");break;
 case 'dandol:shion':if(attr==='charm'&&pct(a)>=.7)boost+=pv(a,"power");break;
 case 'dandol:madoka':if(attr==='dance'&&pct(a)<=.3)boost+=pv(a,"power");break;
 }
 if(a.weakGauge){charge-=a.weakGauge;a.weakGauge=0}
 return {boost:clamp(boost,-.5,1.5),crit,charge,flat,pierce};
}
const basePower=(a,k,b)=>b?.version===1?20+.64*a.stats[k]+.16*a.stats.technique:32+.55*a.stats[k]+.18*a.stats.technique+.05*(a.stats.vocal+a.stats.dance+a.stats.charm)/3;
const isBuff=a=>a.nextPower>0||a.nextCrit>0||a.shield>0||a.ultimateBoost>0||a.nextGauge>0;
function mitigation(a,d,attr,ultimate,pierce,b){
 let base=b?.version===1?Math.min(.28,d.stats.mental/(d.stats.mental+300)*.7):Math.min(.29,d.stats.mental/(d.stats.mental+240)*.75);let extra=0;
 if(d.guard){extra+=d.guard;d.guard=0}
 if(d.shield){extra+=d.shield;d.shield=0}
 if(d.id==='dandol:kokone'&&d.resistAttr===attr)extra+=pv(d,"reduce");
 if(!ultimate&&d.id==='dandol:mio'&&pct(d)<=.3)extra+=pv(d,"reduce");
 if(!ultimate&&d.id==='dandol:kana'&&a.lastNormal===attr&&flag(d,'echo',2))extra+=pv(d,"reduce");
 if(ultimate&&d.id==='jodol:fukurou'&&flag(d,'medical')){extra+=pv(d,"reduce");gain(d,pv(d,"gauge"))}
 if(ultimate&&d.id==='dandol:fukurou'&&d.flags.wall){extra=Math.max(extra,pv(d,"reduce"));d.flags.wall=0}
 return clamp(base*(1-pierce)+extra*(1-pierce),0,.55);
}
function songPre(b,a,d,song){
 const s=side(b,a),effectValue=song.value;let power=song.power*(1+(a.songLv-1)*.015),boost=a.ultimateBoost||0,crit=0,pierce=0;
 a.ultimateBoost=0;
 switch(song.effect){
 case 'lowBoost':if(pct(a)<=.5)boost+=effectValue;break;
 case 'highBoost':if(pct(a)>=.8)boost+=effectValue;break;
 case 'execute':if(pct(d)<=.4)boost+=effectValue;break;
 case 'crit':crit=effectValue;break;
 case 'pierce':pierce=effectValue;break;
 case 'random':boost+=(rng(b)*2-1)*effectValue;break;
 case 'allyLost':boost+=Math.min(3,lost(b,s))*effectValue;break;
 case 'diverse':boost+=new Set(a.seq).size*effectValue;break;
 case 'counter':if(d.lastAction==='guard')boost+=effectValue;break;
 case 'history':boost+=Math.min(3,b.songHistory[s]-a.songsUsed)*effectValue;break;
 case 'guardBoost':if(a.lastAction==='guard')boost+=effectValue;break;
 case 'underdog':if(higher(d,a))boost+=effectValue;break;
 case 'turnBoost':boost+=Math.min(5,a.normalCount)*effectValue;break;
 case 'afterEnemySong':if(d.songsUsed)boost+=effectValue;break;
 case 'antiBuff':if(isBuff(d))boost+=effectValue;break;
 case 'repeat':if(a.lastNormal===song.attribute)boost+=effectValue;break;
 case 'foeWins':boost+=Math.min(3,d.wins)*effectValue;break;
 case 'wins':boost+=Math.min(3,a.wins)*effectValue;break;
 }
 if(a.id==='jodol:mizuchi')boost+=(b.version===1?0:pv(a,"power"))+Math.min(pv(a,"cap"),a.wins*pv(a,"win"));
 if(a.id==='jodol:juliet'&&b.last[s]?.songsUsed&&flag(a,'juliet'))boost+=pv(a,"power");
 if(a.id==='dandol:hikari'){boost+=pv(a,"power")*(a.flags.sleep||0);a.flags.sleep=0}
 // original artist affinity, mild enough that alternate songs are viable.
 if(song.ownerId===a.id)boost+=.08;
 return {power,boost:clamp(boost,-.5,1.5),crit,pierce};
}
function songAfter(b,a,d,song){
 const s=side(b,a),effectValue=song.value,n=next(b,s);switch(song.effect){
 case 'drain':debuffGauge(b,a,d,effectValue);break;
 case 'nextAlly':if(n)n.carry=clamp(n.carry+effectValue,0,100);break;
 case 'heal':recover(b,a,d,a.maxHp*effectValue);break;
 case 'refund':gain(a,effectValue);break;
 case 'weaken':d.weak=Math.max(d.weak,effectValue);onDebuff(b,d);break;
 case 'shield':a.shield=Math.max(a.shield,effectValue);break;
 case 'recoil':a.hp=Math.max(1,a.hp-Math.round(a.maxHp*effectValue));break;
 case 'boost':a.nextPower=Math.max(a.nextPower,effectValue);break;
 case 'cleanseHeal':clearWeak(a);recover(b,a,d,a.maxHp*effectValue);break;
 case 'teamHeal':if(n)supportHeal(b,n,n.maxHp*effectValue);else recover(b,a,d,a.maxHp*effectValue*.5);break;
 }
 switch(a.id){
 case 'jodol:moe':debuffGauge(b,a,d,pv(a,"drain"));d.weak=Math.max(d.weak,pv(a,"weak"));if(d.id==='jodol:dragon')onDebuff(b,d);break;
 case 'jodol:hakka':a.nextPower+=pv(a,"power");break;
 case 'jodol:mitama':recover(b,a,d,a.maxHp*pv(a,"heal"));break;
 case 'jodol:nitro':a.nextGauge=pv(a,"gauge");break;
 case 'dandol:ayame':d.weakGauge=pv(a,"drain");break;
 case 'dandol:chris':if(flag(a,'angel'))a.shield=Math.max(pv(a,"reduce"),a.shield);break;
 }
}
function onDebuff(b,d){
 if(d.id==='jodol:urumi')d.nextPower=Math.min(pv(d,"cap"),d.nextPower+pv(d,"power"));
 if(d.id==='jodol:dragon'&&d.weak>0){d.weak=0;gain(d,pv(d,"gauge"));}
}
function debuffGauge(b,a,d,n){if(d.gauge>0){gain(d,-n);onDebuff(b,d)}}
function recover(b,a,d,n){
 const h=heal(a,n);if(!h)return;
 if(d.id==='jodol:minerva'&&flag(d,'feed',2))heal(d,Math.min(d.maxHp*pv(d,"cap"),h*pv(d,"heal")));
 if(d.id==='dandol:misa')d.nextPower=Math.max(d.nextPower,pv(d,"power"));
 return h;
}
function onBuff(b,a,d){
 if(d.id==='jodol:nanaho'&&flag(d,'mischief',2))gain(d,pv(d,"gauge"));
}
function afterNormal(b,a,d,attr,crit,damage){
 const s=side(b,a),repeat=a.lastNormal===attr,old=a.lastNormal;
 a.normalCount++;a.stageNormal++;a.stacks=repeat?(a.stacks||1)+1:1;
 a.seq.push(attr);if(a.seq.length>30)a.seq.shift();
 if(!a.diverse.includes(attr))a.diverse.push(attr);
 a.lastNormal=attr;a.prevNormal=attr;a.lastDamage=damage;
 switch(a.id){
 case 'jodol:ayame':if(rng(b)<pv(a,"chance"))gain(a,pv(a,"gauge"));break;
 case 'jodol:nina':if(a.normalCount%3===0)recover(b,a,d,a.maxHp*pv(a,"heal"));break;
 case 'jodol:miyabi':if(crit)debuffGauge(b,a,d,pv(a,"drain"));break;
 case 'jodol:rai':if(!crit)debuffGauge(b,a,d,pv(a,"drain"));break;
 case 'jodol:kazuna':if(a.diverse.length===3&&flag(a,'all3'))gain(a,pv(a,"gauge"));break;
 case 'jodol:ageha':if(a.seq.slice(-3).join(',')==='vocal,dance,charm'&&flag(a,'future'))a.ultimateBoost+=pv(a,"power");break;
 case 'dandol:akina':if(!crit)a.stageFlags.nonCrit=(a.stageFlags.nonCrit||0)+1;break;
 case 'dandol:emi':if(attr==='vocal'&&old==='vocal')a.nextHeal=pv(a,"heal");break;
 case 'dandol:hibiki':if(a.stacks>=3)a.stacks=0;break;
 case 'dandol:miyabi':if(crit)a.nextGauge=Math.max(a.nextGauge,pv(a,"gauge"));break;
 case 'dandol:kono':if(attr==='charm'){a.flags.charm=(a.flags.charm||0)+1;if(a.flags.charm%2===0)recover(b,a,d,a.maxHp*pv(a,"heal"))}break;
 case 'dandol:homura':if(crit&&flag(a,'laugh',2))gain(a,pv(a,"gauge"));break;
 case 'dandol:nitro':if((old==='vocal'&&attr==='dance')||(old==='dance'&&attr==='vocal'))a.flags.prep=1;if(attr==='charm'&&a.flags.prep){a.flags.prep=0}break;
 case 'dandol:hataori':if(a.diverse.length===3&&flag(a,'board'))a.nextGauge+=pv(a,"gauge");break;
 case 'dandol:minerva':if(a.wins&&stageFlag(a,'sun'))gain(a,pv(a,"gauge"));break;
 }
 if(d.id==='jodol:akina'&&repeat)d.nextPower=Math.max(d.nextPower,pv(d,"power"));
 if(d.id==='dandol:moe'&&repeat)debuffGauge(b,d,a,pv(d,"drain"));
 if(d.id==='dandol:kagami'&&repeat)d.nextCrit=Math.max(d.nextCrit,pv(d,"crit"));
}
function onDamage(b,a,d,crit,ultimate,oldHp){
 if(crit){
  if(d.id==='jodol:riri'&&flag(d,'joker')){d.nextCrit=1;gain(d,pv(d,"gauge"));}
  if(d.id==='jodol:madoka'&&flag(d,'taunt',2))gain(d,pv(d,"gauge"));
  if(d.id==='dandol:chitose')d.stageFlags.memCritical=Math.min(3,(d.stageFlags.memCritical||0)+1);
  if(d.id==='dandol:iehime')d.nextHeal=Math.max(d.nextHeal,pv(d,"heal"));
 }
 if(d.hp>0&&pct(d)<=.5&&oldHp>d.maxHp*.5){
  if(d.id==='jodol:hikari'&&flag(d,'courage')){gain(d,b.version===1?25:pv(d,"gauge"));d.nextPower+=b.version===1?.20:pv(d,"power")}
  if(d.id==='jodol:yuu'&&flag(d,'chance')){clearWeak(d);d.nextPower+=pv(d,"power")}
  if(d.id==='dandol:hotaru'&&flag(d,'love')){heal(d,d.maxHp*pv(d,"heal"));d.ultimateBoost+=pv(d,"power")}
 }
 if(ultimate&&d.hp>0){
  if(d.id==='jodol:hotaru'&&flag(d,'objection'))d.nextPower+=pv(d,"power");
  if(d.id==='dandol:riri')d.nextPower=Math.max(d.nextPower,pv(d,"power"));
 }
}
function guard(b,a,d){
 const s=side(b,a),n=next(b,s);a.guardCD=3;a.guardCount++;a.guard=.3;recover(b,a,d,a.maxHp*.05*(1+(a.nextHeal||0)));a.nextHeal=0;gain(a,12);
 switch(a.id){
 case 'jodol:emi':a.nextPower+=pv(a,"power");break;
 case 'jodol:misa':recover(b,a,d,a.maxHp*pv(a,"heal"));break;
 case 'jodol:chitose':if(flag(a,'nap'))a.nextPower+=pv(a,"power");break;
 case 'jodol:queen':if(n&&stageFlag(a,'throne',3))n.carry+=pv(a,"gauge");break;
 case 'dandol:hikari':a.flags.sleep=Math.min(2,(a.flags.sleep||0)+1);break;
 case 'dandol:nina':if(flag(a,'anko'))gain(a,pv(a,"gauge"));break;
 case 'dandol:fukurou':a.flags.wall=1;break;
 case 'dandol:maimai':if(n&&stageFlag(a,'share',3))supportHeal(b,n,n.maxHp*pv(a,"heal"));break;
 case 'dandol:juliet':if(pct(a)<=.5)a.shield=Math.max(a.shield,pv(a,"reduce"));break;
 }
 if(d.id==='dandol:shiro'&&flag(d,'cat',2))gain(d,pv(d,"gauge"));
 a.stacks=0;a.lastNormal=null;a.lastAction='guard';onBuff(b,a,d);log(b,a.name+'はコンディションを整えた。');
}
function afterVictory(b,a,d,s){
 a.wins++;
 const n=next(b,s);
 switch(a.id){
 case 'jodol:haru':heal(a,a.maxHp*pv(a,"heal"));break;
 case 'jodol:kono':if(stageFlag(a,'business'))gain(a,pv(a,"gauge"));break;
 case 'jodol:hana':if(n)n.carry=Math.max(n.carry,pv(a,"gauge"));break;
 case 'jodol:maimai':a.afterWin=pv(a,"power");break;
 case 'dandol:hakka':if(pct(a)===1)a.afterWin=pv(a,"power");else heal(a,a.maxHp*pv(a,"heal"));break;
 case 'dandol:yuu':if(n)supportHeal(b,n,n.maxHp*pv(a,"heal"));else heal(a,a.maxHp*pv(a,"self"));break;
 case 'dandol:urumi':if(d.prevNormal)a.stageFlags['attr:'+d.prevNormal]=Math.min(pv(a,"cap"),(a.stageFlags['attr:'+d.prevNormal]||0)+pv(a,"power"));break;
 }
}
function afterDefeat(b,a,s){
 const n=next(b,s);if(!n)return;
 switch(a.id){
 case 'jodol:aya':supportHeal(b,n,n.maxHp*pv(a,"heal"));n.carry+=pv(a,"gauge");break;
 case 'jodol:chris':{const t=b.teams[s].slice(b.index[s]+1).filter(x=>x.hp>0).sort((x,y)=>pct(x)-pct(y))[0];if(t)supportHeal(b,t,t.maxHp*pv(a,"heal"))}break;
 case 'dandol:aya':n.entryAttr={type:minAttr(n),value:pv(a,"power")};break;
 case 'dandol:natsume':n.entryHeal=pv(a,"heal");break;
 case 'dandol:mimino':clearWeak(n);n.carry+=pv(a,"gauge");break;
 }
}
export function legalActions(b,s){if(b.winner!==null||s!==b.turn)return [];const a=active(b,s);if(!a)return [];return [...TYPES,...(a.guardCD<=0?['guard']:[]),...(a.gauge>=100?['ultimate']:[])]}
export function step(b,cat,action){
 if(b.winner!==null)return b;
 const s=b.turn,a=active(b,s),d=active(b,1-s);
 if(!legalActions(b,s).includes(action))throw Error('選択不可: '+action);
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
   if(a.id==='dandol:nitro'&&attr==='charm'&&a.flags.prep)ctx.boost+=pv(a,"power");
   if(a.id==='dandol:urumi')ctx.boost+=a.stageFlags['attr:'+attr]||0;
  }
  const chance=clamp(.05+a.stats.technique/1000+(ctx.crit||0),0,ctx.crit===1?1:.4);
  const crit=rng(b)<chance;const mit=mitigation(a,d,attr,ultimate,ctx.pierce||0,b);
  let damage=Math.max(1,Math.round((basePower(a,attr,b)*(ctx.power||1)*(1+clamp(ctx.boost,-.6,1.5))+(ctx.flat||0))*(1-mit)*(crit?1.4:1)));
  const oldHp=d.hp;damage=Math.min(damage,d.hp);
  if(d.hp-damage<=0&&d.id==='jodol:chie'&&stageFlag(d,'survive')){damage=Math.max(0,d.hp-1);gain(d,pv(d,"gauge"));announce(b,d,'ひとすじの勇気')}
  d.hp=Math.max(0,d.hp-damage);feedback.damage=damage;feedback.critical=crit;gain(d,8);
  if(ultimate){a.gauge=0;a.songsUsed++;b.songHistory[s]++;a.lastDamage=damage;songAfter(b,a,d,song);a.lastNormal=null;a.stacks=0}
  else {const amount=Math.max(0,18+(ctx.charge||0));gain(a,amount);if(d.id==='jodol:kagami'&&amount>=20)debuffGauge(b,d,a,pv(d,"drain"));afterNormal(b,a,d,attr,crit,damage);if(a.entryHeal){recover(b,a,d,a.maxHp*a.entryHeal);a.entryHeal=0}}
  if(d.id==='dandol:nanaho'&&a.gauge>=80&&flag(d,'prank'))debuffGauge(b,d,a,pv(d,"drain"));
  if(a.id==='dandol:nanaho'&&d.gauge>=80&&flag(a,'prank'))debuffGauge(b,a,d,pv(a,"drain"));
  onDamage(b,a,d,crit,ultimate,oldHp);
  if(isBuff(a))onBuff(b,a,d);
  a.lastAction=ultimate?'ultimate':attr;
  log(b,a.name+'：'+(ultimate?'♪ '+song.title:LABEL[attr])+' '+damage+(crit?' CRITICAL!':''));
 }
 if(a.guardCD>0)a.guardCD--;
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
 feedback.healing=Math.max(0,a.hp-beforeHp);b.actionResult=feedback;
 return b;
}
export function chooseCPU(b,cat){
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
  if(a.id==='jodol:mio'&&t==='dance')v+=Math.min(pv(a,'cap'),a.stageNormal*pv(a,'power'));
  if(a.id==='jodol:ageha'&&!a.flags.future&&t===(a.seq.at(-2)==='vocal'&&a.seq.at(-1)==='dance'?'charm':a.seq.at(-1)==='vocal'?'dance':'vocal'))v+=.04+pv(a,'power');
  if(a.id==='dandol:ageha'&&a.normalCount>0&&a.normalCount<3&&t!==a.seq[0])v+=pv(a,'power');
  if(a.id==='dandol:nitro'&&a.flags.prep&&t==='charm')v+=pv(a,'power');
  if(a.id==='dandol:nitro'&&!a.flags.prep&&['dance','vocal'].includes(t)&&a.lastNormal&&a.lastNormal!==t)v+=.13;
  if(['dandol:kono','dandol:hana'].includes(a.id)&&t==='charm')v+=.16;
  if(a.id==='dandol:mitsuha'&&!a.normalCount&&t==='dance'&&pct(d)===1)v+=pv(a,'power');
  if(a.id==='dandol:madoka'&&t==='dance'&&pct(a)<=.3)v+=pv(a,'power');
  if(d.id==='dandol:kokone'&&d.resistAttr===t)v-=pv(d,'reduce');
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
export function simulate(cat,teams,seed){const b=createBattle(cat,teams,seed);let n=0;while(b.winner===null&&n++<1100)step(b,cat,chooseCPU(b,cat));if(b.winner===null)throw Error('対戦未完走');return b;}
