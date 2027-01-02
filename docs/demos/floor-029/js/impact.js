// 重擊後的碎冰沿命中形狀向外彈起。借用粒子池，不建立新物件或追加傷害。
export function fracture(g,c,tint){
 const {x,z,a=0,r,w=0,ang=0}=c,n=g.q.low?12:24;
 for(let i=0;i<n;i++){
  const u=(i+.5)/n,theta=a+(u-.5)*(ang?2*ang:Math.PI*2);
  const side=w?(i%2?1:-1)*w*.55:0,d=r*(w?u:.4+.19*(i%3));
  const X=x+Math.sin(w?a:theta)*d+Math.cos(a)*side;
  const Z=z+Math.cos(w?a:theta)*d-Math.sin(a)*side;
  const Y=g.env.floorY(X,Z)+.09;
  const v=.28+.12*(i%3);
  g.fx.add(2,X,Y,Z,(X-x)*v,3+i%5,(Z-z)*v,.56+.06*(i%4),.23+.06*(i%3),i%3?tint:'#fff',.9,-15,.8,-.15);
  if(i%3===0)g.fx.add(0,X,Y,Z,(X-x)*.5,1,(Z-z)*.5,.58,1.1,tint,.46,-1,2,1.3)
 }
}
export function force(distance,r){
 const u=Math.max(0,Math.min(1,1-distance/(r+8)));
 return .49*u*u*(3-2*u)
}
