import {validateCostumeCatalog} from './costumes.js';
export const STATS=['vocal','dance','charm','technique','mental','stamina'];
export const LABEL={vocal:'歌唱',dance:'ダンス',charm:'魅力',technique:'技術',mental:'精神',stamina:'体力'};
export const TYPES=STATS.slice(0,3);
export const ASSET_BASE='https://ginghum.github.io/IDOL/';
export function catalogFrom(j,d,faces={},costumes={outfits:[],banners:[]}){
 const chars=[...j.characters,...d.characters],songs=[...j.songs,...d.songs];
 const characters=Object.fromEntries(chars.map(x=>[x.id,x])),songMap=Object.fromEntries(songs.map(x=>[x.id,x]));
 if(chars.length!==new Set(chars.map(x=>x.id)).size||songs.length!==new Set(songs.map(x=>x.id)).size)throw Error('重複カタログID');
 for(const c of chars){if(!songMap[c.signatureSongId]||STATS.some(k=>!Number.isFinite(c.stats[k])))throw Error('不正カタログ: '+c.id)}
 const {outfits,banners}=validateCostumeCatalog(costumes,characters);return {chars,songs,characters,songMap,faces,costumeMap:outfits,costumeBanners:banners};
}
export async function loadCatalog(){const get=async p=>{const r=await fetch(p);if(!r.ok)throw Error(p);return r.json()};return catalogFrom(...await Promise.all(['design/roster-jodol.json','design/roster-dandol.json','assets/faces.json','design/costumes.json'].map(get)))}
export const songDescription=s=>{
 const n=Math.round(s.value*100),v=s.value;
 const effects={drain:'相手のゲージ-'+v,lowBoost:'自分のHP50%以下で威力+'+n+'%',nextAlly:'次の味方の開始ゲージ+'+v,heal:'自分のHPを'+n+'%回復',refund:'使用後ゲージ+'+v,crit:'会心率+'+n+'ポイント',weaken:'相手の次回通常アピール威力-'+n+'%',execute:'相手のHP40%以下で威力+'+n+'%',random:'威力が±'+n+'%変動',shield:'次に受けるアピールを'+n+'%軽減',pierce:'相手の軽減を'+n+'%無視',allyLost:'敗退味方1人につき威力+'+n+'%（最大3人）',diverse:'直前までに使った通常アピールの種類数×'+n+'%を加算',recoil:'自分のHPを'+n+'%消費',counter:'相手が直前にガードした場合は威力+'+n+'%',history:'味方の必殺技回数×'+n+'%を加算（最大3回）',boost:'次の通常アピール威力+'+n+'%',guardBoost:'直前にガードした時は威力+'+n+'%',underdog:'相手のレベルまたは総合値が高い時威力+'+n+'%',turnBoost:'自分の通常アピール回数×'+n+'%を加算（最大5回）',cleanseHeal:'弱体解除、HP'+n+'%回復',teamHeal:'次の控え味方HP'+n+'%回復（余剰は次の登場時の軽減に変換・最大18%。控え不在時は自身に半分）',afterEnemySong:'相手が必殺技を使用済みなら威力+'+n+'%',antiBuff:'相手が一時強化中なら威力+'+n+'%',repeat:'直前の通常アピールが同じ種類なら威力+'+n+'%',foeWins:'相手の勝利数×'+n+'%を加算（最大3勝）',wins:'自身の勝利数×'+n+'%を加算（最大3勝）',highBoost:'自身HP80%以上で威力+'+n+'%'};
 return (LABEL[s.attribute]||s.attribute)+' ×'+s.power.toFixed(2)+' / '+(effects[s.effect]||'');
};
