// Explicit movement assignments for the 108 original idols. Ranged exceptions
// are deliberately limited, with reduced power and a longer cooldown.
const groups={
 jodol:{
  charge:'hikari haru machi hibiki miyabi hakka rai homura maimai dragon mizuchi',
  evade:'kayo akina shiro shio kana yuu hataori nanaho sickle minerva',
  counter:'emi moe fukurou misa kono chie riri chitose kagami hotaru urumi',
  trick:'ayame mimizuku natsume tenko mitsuha mitama kokone mio nitro mimino ageha madoka',
  balanced:'aya nina hana kazuna chris queen ichiru iehime shion juliet'
 },
 dandol:{
  charge:'kayo machi hibiki miyabi hakka mitsuha rai homura dragon madoka',
  evade:'hikari mimizuku shiro shio kana mio sickle nanaho',
  counter:'emi moe fukurou misa kokone chitose kagami maimai iehime urumi juliet',
  trick:'haru akina ayame natsume chie tenko nitro hataori ageha riri hotaru mizuchi',
  balanced:'aya nina kono mitama kazuna hana yuu chris ichiru mimino queen shion minerva'
 }
};
export const RANGED=Object.freeze({
 'jodol:moe':'pulse','jodol:shiro':'beam','jodol:mio':'beam','jodol:nitro':'pulse','jodol:kazuna':'pulse','jodol:ageha':'beam',
 'dandol:haru':'beam','dandol:kana':'pulse','dandol:hataori':'beam','dandol:nitro':'pulse','dandol:kokone':'pulse','dandol:shion':'beam'
});
export const STYLE_LABEL={charge:'積極型',evade:'回避型',counter:'迎撃型',trick:'技巧型',balanced:'安定型'};
export const LIVE_PROFILES=Object.fromEntries(Object.entries(groups).flatMap(([series,types])=>Object.entries(types).flatMap(([style,ids])=>ids.split(' ').map(id=>{
 const key=series+':'+id,range=RANGED[key]||null;
 return [key,Object.freeze({style,range,reach:range==='beam'?112:range==='pulse'?88:36})];
}))));
export function liveProfile(id){return LIVE_PROFILES[id]||{style:'balanced',range:null,reach:36}}
