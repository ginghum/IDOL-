// Optional producer orientation; no character dialogue and no forced spending.
export function guideSteps(s){
 const history=Object.values(s.activity?.periods||{}).filter(x=>x&&typeof x==='object');
 const did=k=>history.some(x=>(x[k]||0)>0);
 return [
 {id:'live',title:'最初のライブに勝利',done:s.record.wins>0,screen:'live',hint:'デビューライブでアピールを選ぶ'},
 {id:'clear',title:'デビューライブを制覇',done:!!s.record.clears.rookie,screen:'live',hint:'ルートの最終公演まで勝利する'},
 {id:'train',title:'アイドルを特訓',done:did('train'),screen:'idols',hint:'アイドル画面からマネーで特訓'},
 {id:'idle',title:'オート周回で大会をクリア',done:did('offline'),screen:'live',hint:'クリア済み大会をオート周回で1回完走'},
 {id:'scout',title:'スカウトを1回実施',done:(s.record.draws||0)+(s.record.songDraws||0)>0,screen:'scout',hint:'アイドルまたは楽曲のスカウト'}
 ];
}
export const GUIDE_REWARD={money:1000,jewels:60};
export function claimGuide(s){
 if(s.guideClaimed||!guideSteps(s).every(x=>x.done))throw Error('研修は未達成または報酬受取済みです');
 s.guideClaimed=true;for(const [k,v] of Object.entries(GUIDE_REWARD))s[k]+=v;return GUIDE_REWARD;
}
