// 手機戰鬥負載護欄：不改動戰鬥、碰撞、計時或傷害；只改渲染。
export function combatBudget(on){
 let mode=false,slow=0,stable=0,scale=1,level=0;
 return {get scale(){return scale},get level(){return level},sample(ms,combat){
  if(!on)return false;
  const prev=scale,prevL=level;
  if(!combat){slow=stable=0;mode=false;scale=1;level=0;}
  else if(!mode){mode=true;scale=.88;level=1;slow=stable=0;}
  else if(ms>0&&ms<250){
   slow=ms>41?slow+1:0;stable=ms<24?stable+ms:0;
   if(slow>=4){scale=Math.max(.65,scale-.10);level=Math.min(3,level+1);slow=stable=0;}
   if(stable>=4500){scale=Math.min(.88,scale+.05);level=Math.max(1,level-1);stable=0;}
  }
  return prev!==scale||prevL!==level;
 }};
}
