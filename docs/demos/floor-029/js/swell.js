// 外航各區的地面起伏。獨立成一個檔，整層的地形和地圖也要用
export function terrain(i,x,z){
 const r=Math.hypot(x,z),edge=Math.max(0,(r-188)/70);
 if(i===2)return 0;
 if(i===6)return 12+Math.max(-12,Math.min(0,z*.26))+Math.sin(x*.05)*.5;
 const a=[.42,2.5,.16,1.15,4,1.6,0,.5][i];
 return 1+a*(1.6+Math.sin(x*.054)*Math.cos(z*.035)+.37*Math.sin((x+z)*.113))+edge*edge*9
}
