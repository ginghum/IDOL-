// Cosmetic outfits are separate from the 108-card roster; never modify battle stats.
export const emptyCostumes=()=>({owned:{},equipped:{},pity:{},draws:0});
export const COSTUME_RATE=.08,COSTUME_PITY=20;
export function validateCostumeCatalog(data,characters){
 if(!data||!Array.isArray(data.outfits)||!Array.isArray(data.banners))throw Error('衣装カタログ不正');
 const outfits={},banners={};
 for(const x of data.outfits){
  if(!x.id||outfits[x.id]||!characters[x.baseId]||!x.name||typeof x.portrait!=='string'||!/^assets\/[a-zA-Z0-9_\-/]+\.(webp|png|jpg|jpeg)$/.test(x.portrait)||x.portrait.includes('..'))throw Error('衣装データ不正');
  outfits[x.id]=x;
 }
 for(const b of data.banners){
  if(!b.id||banners[b.id]||!b.name||!Array.isArray(b.outfitIds)||new Set(b.outfitIds).size!==b.outfitIds.length||b.outfitIds.some(id=>!outfits[id]))throw Error('衣装スカウト不正');
  banners[b.id]=b;
 }
 return {outfits,banners};
}
export function drawCostume(s,cat,bannerId,rng=Math.random){
 const banner=cat.costumeBanners?.[bannerId];if(!banner||!banner.outfitIds.length)throw Error('衣装スカウトは開催前です');
 if((s.styleTickets||0)<1)throw Error('衣装チケット不足');
 s.costumes??=emptyCostumes();const c=s.costumes;const count=c.pity[bannerId]||0;
 const rare=count+1>=COSTUME_PITY||rng()<COSTUME_RATE;
 let result;
 if(rare){const id=banner.outfitIds[Math.min(banner.outfitIds.length-1,Math.floor(rng()*banner.outfitIds.length))];const duplicate=!!c.owned[id];if(duplicate)s.universal+=5;else c.owned[id]=true;c.pity[bannerId]=0;result={id,duplicate,rare:true,universal:duplicate?5:0};}
 else{s.medals+=2;c.pity[bannerId]=count+1;result={rare:false,medals:2};}
 s.styleTickets--;c.draws++;return result;
}
export function equipCostume(s,cat,baseId,outfitId){
 if(!s.idols[baseId]||!cat.characters[baseId])throw Error('アイドル未所持');
 if(s.battle||s.run)throw Error('遠征中は衣装を変更できません');
 s.costumes??=emptyCostumes();
 if(!outfitId){delete s.costumes.equipped[baseId];return;}
 if(cat.costumeMap?.[outfitId]?.baseId!==baseId||!s.costumes.owned[outfitId])throw Error('衣装未所持');
 s.costumes.equipped[baseId]=outfitId;
}
export function equippedCostume(s,cat,id){const key=s?.costumes?.equipped?.[id];return key&&s.costumes.owned[key]&&cat.costumeMap?.[key]?.baseId===id?cat.costumeMap[key]:null}
