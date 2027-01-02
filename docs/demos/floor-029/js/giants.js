// 守層王的四個判定圓以舊版 1.25 模型為基準。幾何、落蹄與鏡位採相同比例。
export const growth=1.4;
export const chiefScale=(type,id)=>({guard:3.05,wolf:4.85,crab:3.55})[type]*(id>=7?1.06:1);
export function silhouette(id,base){
 const size=chiefScale(base,id);
 return {size,radius:base==='guard'?3.04:base==='wolf'?2.84:3.58,height:size*(base==='guard'?3.12:base==='wolf'?1.65:2.03)}
}
export function frame(duel,chief,portrait,distance=Infinity){
 if(!duel&&!chief)return {back:0,lift:0,lens:0};
 const edge=duel?8:chief.r+1;
 const u=Math.max(0,Math.min(1,(edge+5-distance)/5));
 const close=u*u*(3-2*u);
 const back=duel?(portrait?1.52:1.12):(portrait?3.6:3.1);
 const lift=duel?(portrait?.88:.73):(chief.D.h>9?1.28:.83);
 const wolf=!duel&&chief.base==='wolf';
 const room=wolf?(portrait?.8:1.55):0;
 return {back:back+1.7*close+room,lift:lift+.42*close+room*.57,lens:(portrait?9:7)+4*close+room*2}
}
