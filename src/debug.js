export const RESET_PHRASE='データをリセット';
export const DEBUG_REWARD=Object.freeze({jewels:1000000,money:100000000});
export function debugGrant(save,code){
 if(!save?.started)throw Error('事務所を開始してください');
 if(String(code).trim()!=='20069164')throw Error('コードが違います');
 for(const key of Object.keys(DEBUG_REWARD))if(!Number.isSafeInteger(save[key])||save[key]>Number.MAX_SAFE_INTEGER-DEBUG_REWARD[key])throw Error('所持上限を超えます');
 for(const key of Object.keys(DEBUG_REWARD))save[key]+=DEBUG_REWARD[key];
 return DEBUG_REWARD;
}
export function resetConfirmed(value){return value===RESET_PHRASE}
