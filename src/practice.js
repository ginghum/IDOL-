import {createRealtimeBattle} from './battle.js';
// Deliberately separate from persistent career state: no XP, gems or fans.
export function makePractice(cat,teams,level=50,seed=Date.now()){
 if(![1,3,5].includes(teams?.[0]?.length)||teams[0].length!==teams?.[1]?.length||![1,25,50,100].includes(level))throw Error('模擬ライブの設定が不正です');
 for(const t of teams)if(new Set(t).size!==t.length||t.some(id=>!cat.characters[id]))throw Error('同じチームに同じアイドルを複数編成できません');
 return createRealtimeBattle(cat,teams.map(t=>t.map(id=>({id,level,song:cat.characters[id].signatureSongId,songLv:1}))),seed);
}
