// 整層的指路：十六條路連成一張網，從目的地往回算一次距離，走到哪裡都知道下一段往哪走。不需要畫面，可以直接測
import {roads,regions,stops,gates,LAKE,REACH_R} from './land.js';
// 走路能去的地方：七區、路站和四個出口
export const goals=()=>[
 {id:'town',kind:'lake',x:10,z:182,zh:'繫舟鎮',en:'Moorwick'},
 ...regions.map(q=>({id:'r'+q.i,kind:'region',sea:q.i,x:q.x,z:q.z})),
 ...stops.map(s=>({id:s.id,kind:'stop',x:s.x,z:s.z,zh:s.zh,en:s.en}))];
let N=null,E=null;
function net(){
 if(N)return;N=[];E=[];const at=new Map(),add=(x,z)=>{const k=Math.round(x/3)+','+Math.round(z/3);if(at.has(k))return at.get(k);const i=N.push([x,z])-1;E.push([]);at.set(k,i);return i},
  link=(a,b,w=1)=>{if(a===b)return;const d=Math.hypot(N[a][0]-N[b][0],N[a][1]-N[b][1])*w;E[a].push([b,d]);E[b].push([a,d])};
 // 直線那幾段也每 24 公尺放一點，走到一半才不會以為越走越遠
 const chain=(a,b,w=1)=>{const [p,q]=[N[a],N[b]],n=Math.max(1,Math.round(Math.hypot(p[0]-q[0],p[1]-q[1])/24));let k=a;for(let i=1;i<=n;i++){const m=i===n?b:add(p[0]+(q[0]-p[0])*i/n,p[1]+(q[1]-p[1])*i/n);link(k,m,w);k=m}};
 const starts=[];
 for(const {line,way} of roads()){let p=-1;line.forEach(([x,,z],i)=>{const k=add(x,z);if(p>=0)link(p,k);p=k;if(!i&&Math.hypot(x-LAKE.x,z-LAKE.z)<330)starts.push([k,way.id])})}
 // 一區裡面走直線到中央再出去
 for(const q of regions){const c=add(q.x,q.z);for(const s of gates(q.i))chain(c,add(s.x+q.x,s.z+q.z))}
 const town=add(0,150);for(const [k,id] of starts)chain(town,k,id==='north'?1.35:1.1)
}
const near=(x,z,want)=>{let b=-1,d=1e18;N.forEach(([a,c],i)=>{const e=(a-x)**2+(c-z)**2;if(e<d&&(!want||want(i))){d=e;b=i}});return [b,Math.sqrt(d)]};
export function plan(goal){
 net();const [root]=near(goal.x,goal.z),D=new Float64Array(N.length).fill(1e12),next=new Int32Array(N.length).fill(-1),Q=[[0,root]];D[root]=0;
 while(Q.length){let m=0;for(let i=1;i<Q.length;i++)if(Q[i][0]<Q[m][0])m=i;const [d,a]=Q.splice(m,1)[0];if(d>D[a])continue;for(const [b,w] of E[a])if(d+w<D[b]){D[b]=d+w;next[b]=a;Q.push([d+w,b])}}
 return {goal,D,next,
  // 從這裡出發：先回到路上，再沿路往前看 ahead 公尺。回傳那一點和全程剩多遠
  lead(x,z,ahead=70){
   let b=-1,s=1e18;N.forEach(([a,c],i)=>{const e=Math.hypot(a-x,c-z),q=(e<40?e:40+(e-40)*5)+D[i];if(e<1400&&q<s){s=q;b=i}});if(b<0)return null;
   let k=b,left=ahead-Math.hypot(N[b][0]-x,N[b][1]-z);while(left>0&&next[k]>=0){left-=Math.hypot(N[k][0]-N[next[k]][0],N[k][1]-N[next[k]][1]);k=next[k]}
   return {x:next[k]<0?goal.x:N[k][0],z:next[k]<0?goal.z:N[k][1],left:Math.hypot(N[b][0]-x,N[b][1]-z)+D[b]}
  }}
}
export const size=()=>{net();return {nodes:N.length,links:E.reduce((a,e)=>a+e.length,0)/2}};
