// 九個新招：以實際冰、雪、船角與閘門為因，保留三階、破甲及原冷卻。
// 幾何、預警、傷害都使用同一個不可變形狀；每次出招捕捉一次方位/落點。
import {clamp,smooth,TAU,wrapA} from './math.js';
import {fracture} from './impact.js';
export const EXTRA = [
 {id:'bow-plough',phase:1,name:'船首鏟冰',tip:'船首角壓地，往直線兩側閃避。',end:2.25},
 {id:'hind-kick',phase:1,name:'後蹄碎冰',tip:'後蹄揚起，離開後方扇形。',end:1.95},
 {id:'side-crush',phase:1,name:'側身壓冰',tip:'側腹向下，離開身側長條。',end:2.20},
 {id:'snow-breath',phase:2,name:'雪沫鼻息',tip:'鼻息吹起雪沫，離開扇形以保住耐力。',end:2.40},
 {id:'triple-stamp',phase:2,name:'三踏裂環',tip:'三次蹄響，裂圈依序擴大。',end:3.52},
 {id:'anchor-snap',phase:2,name:'收錨彈纜',tip:'錨繩慢慢繃直，向線的兩側躲。',end:2.45},
 {id:'ice-leap',phase:3,name:'騰身破冰',tip:'落點已固定，立即離開赤圈。',end:2.50},
 {id:'icicle-rows',phase:3,name:'井口落凌',tip:'兩排冰柱交替落下，站在沒有預警的地方。',end:3.25},
 {id:'sluice-flood',phase:3,name:'開閘湧水',tip:'快站上藍色厚冰標記，閘水即將漫過大廳。',end:3.85},
];
const byId=new Map(EXTRA.map(m=>[m.id,m]));
const pos=(p,a,t)=>({x:p.x+Math.sin(a)*t,z:p.z+Math.cos(a)*t});
const circle=(p,r)=>({x:p.x,z:p.z,r,a:0});
const fan=(p,a,r,ang)=>({x:p.x,z:p.z,a,r,ang});
const line=(p,a,r,w)=>({x:p.x,z:p.z,a,r,w});
export function inside(s,p){
 const dx=p.x-s.x,dz=p.z-s.z;
 if(s.w){const u=dx*Math.cos(s.a)-dz*Math.sin(s.a),v=dx*Math.sin(s.a)+dz*Math.cos(s.a);return Math.abs(u)<=s.w&&v>=0&&v<=s.r}
 return Math.hypot(dx,dz)<=s.r&&(!s.ang||Math.hypot(dx,dz)<1e-7||Math.abs(wrapA(Math.atan2(dx,dz)-s.a))<=s.ang)
}
export const threatened=(event,p)=>inside(event.shape,p)&&!(event.safe||[]).some(s=>inside(s,p));
function limited(p,r){const d=Math.hypot(p.x,p.z);return d>r?{x:p.x*r/d,z:p.z*r/d}:{x:p.x,z:p.z}}
const event=(at,lead,shape,damage,opts={})=>({at,lead,shape,damage,...opts});
function freeLanding(h,p,r){return Math.hypot(p.x,p.z)+r<h.R-.35&&!(h.wrecks||[]).some(w=>!w.gone&&Math.hypot(w.x-p.x,w.z-p.z)<w.r+r+.5)}
function landing(h,p,start){
 const q=limited(p,h.R-8);
 for(const k of [0,1,2,3,4,5,6,7]){
  const v=k?pos(q,k/7*TAU,5):q;
  if(freeLanding(h,v,4.0))return v
 }
 return limited(start,h.R-8);
}
function islands(h,p){
 const q=[];const r=3.35;
 for(const ring of [7,12,17,21])for(let i=0;i<12;i++){
  const a=i/12*TAU+(ring%2)*.12,v=pos({x:0,z:0},a,ring);
  if(!freeLanding(h,v,r))continue;
  if(h.ice.kind(v.x,v.z)!=='blue'||Array.from({length:8},(_,j)=>pos(v,j/8*TAU,r*.75)).some(c=>h.ice.kind(c.x,c.z)!=='blue'))continue;
  q.push(v)
 }
 q.sort((a,b)=>Math.hypot(a.x-p.x,a.z-p.z)-Math.hypot(b.x-p.x,b.z-p.z));
 const keep=[];for(const v of q){if(keep.every(o=>Math.hypot(v.x-o.x,v.z-o.z)>r*2+.5))keep.push(circle(v,r));if(keep.length===3)break}
 return keep
}
export function makeAttack(id,boss,player,h){
 const m=byId.get(id);if(!m)return null;
 const p={x:boss.x,z:boss.z},a=boss.yaw,side=Math.sin(Math.atan2(player.x-p.x,player.z-p.z)-a)>=0?1:-1,q={...m,p,a,events:[]},v=(u,d)=>pos(p,a+u,d);
 switch(id){
 case 'bow-plough':q.events.push(event(1.30,1.30,line(v(0,3.4),a,14,2.6),.19,{crack:.30,knock:8}));break;
 case 'hind-kick':q.events.push(event(1.02,1.02,fan(v(Math.PI,1.1),a+Math.PI,6.8,1.05),.17,{crack:.19,knock:9}));break;
 case 'side-crush':q.side=side;q.events.push(event(1.25,1.25,line(v(side*Math.PI/2,1.2),a+side*Math.PI/2,7,3.9),.20,{crack:.4,knock:10}));break;
 case 'snow-breath':q.events.push(event(1.45,1.45,fan(v(0,2.7),a,14,.72),.07,{stamina:24,knock:3,snow:true}));break;
 case 'triple-stamp':for(let i=0;i<3;i++)q.events.push(event(1.00+i*.82,.79,circle(v(0,2.7),4.2+2.4*i),[.09,.11,.15][i],{crack:.17+i*.06,knock:6+i}));break;
 case 'anchor-snap':{
  const aim=Math.atan2(player.x-p.x,player.z-p.z);q.events.push(event(1.42,1.42,line(v(0,0),aim,17,1.65),.20,{crack:.25,knock:11}));break;
 }
 case 'ice-leap':{
  q.landing=landing(h,player,p);q.events.push(event(1.58,1.58,circle(q.landing,5.2),.24,{punch:2.5,crack:.42,knock:12}));break;
 }
 case 'icicle-rows':{
  // 兩組落凌：用王房固定方位，避免預警追著玩家走。各組有休息走廊。
  const theta=a+Math.PI/2;
  for(let j=0;j<2;j++)for(const k of [-15,-5,5,15]){
   const x=Math.cos(theta)*k-Math.sin(theta)*(j?7:-7),z=Math.sin(theta)*k+Math.cos(theta)*(j?7:-7);
   if(Math.hypot(x,z)+3.5<h.R-.4)q.events.push(event(1.38+j*.95,1.20,circle({x,z},3.2),.14,{crack:.22,icicle:true,knock:6}));
  }break;
 }
 case 'sluice-flood':{
  const safe=islands(h,player);if(!safe.length)return null;
  q.events.push(event(2.65,2.65,circle({x:0,z:0},h.R-.1),.22,{safe,water:true,knock:4}));break;
 }
 }
 return q;
}
export function chooseExtra(phase,d,da,last){
 const ids=EXTRA.filter(m=>m.phase===phase).map(m=>m.id);
 // 後蹄僅在玩家繞背時使用；貼身偏側身；每輪仍可循環出場。
 const order=phase===1?Math.abs(da)>1.7?['hind-kick','side-crush','bow-plough']:d<5?['side-crush','hind-kick','bow-plough']:['bow-plough','side-crush','hind-kick']:ids;
 return order.filter(id=>id!==last)
}
const center=e=>({x:e.shape.x,y:.1,z:e.shape.z});
export class ExtraCast {
 constructor(plan){this.plan=plan;this.events=plan.events.map(e=>({...e,warning:[],fired:false,shown:false}));this.cancelled=false}
 cancel(){if(this.cancelled)return;this.cancelled=true;for(const e of this.events){for(const w of e.warning)w.end();e.warning=[]}}
 step(t,g,B){
  if(this.cancelled)return true;
  if(g.reel||g.mode!=='play'||g.p.dead||g.p.state==='sink'||!B.alive||B.phase!==this.plan.phase){this.cancel();return true}
  for(const e of this.events){
   if(!e.shown&&t>=e.at-e.lead){e.shown=true;e.warning.push(g.fx.telegraph({...e.shape,d:Math.max(.02,e.at-t)}));for(const s of e.safe||[])e.warning.push(g.fx.telegraph({...s,y:.025,col:'#43c6ff',d:Math.max(.02,e.at-t)}))}
   if(e.icicle&&!e.falling&&t>=e.at-.32){e.falling=true;for(let j=0;j<5;j++)g.fx.add(2,e.shape.x+(j-2)*.55,6.5,e.shape.z+Math.sin(j)*.55,0,-17,0,.5,.26,'#bceaff',.8,-10);}
   if(!e.fired&&t>=e.at){
    e.fired=true;for(const w of e.warning)w.end();e.warning=[];
    const c=center(e);g.snd.play(e.snow?'snort':e.water?'boom':'slam',c,.65);g.shake(e.water?.7:e.icicle?.28:.48);
    if(e.water){g.fx.ring(c,e.shape.r,'#5cb9eb',1.1);for(const s of e.safe)g.fx.ring({x:s.x,z:s.z,y:.1},s.r,'#a8ecff',.55)}
    else{fracture(g,e.shape,e.snow?'#e6f1f7':'#9aeaff');if(!e.shape.w&&!e.shape.ang)g.fx.ring(c,e.shape.r,'#cfeaff',.52);
     if(e.icicle)g.fx.chunk(c,10,4,.45,4);
     if(e.crack){const s=e.shape;if(s.w||s.ang){for(const f of [.25,.5,.75]){const k=pos(s,s.a,s.r*f);B.H.ice.crack(k.x,k.z,s.w||1.7,e.crack*.55)}}else B.H.ice.crack(s.x,s.z,s.r,e.crack)}
     if(e.punch)B.H.ice.punch(e.shape.x,e.shape.z,e.punch,10);
    }
    if(threatened(e,g.p.p)){const res=g.p.hurt(e.damage,c,{knock:e.knock,unblock:!!e.water});if(res!=='dodge'&&e.stamina)g.p.st=Math.max(0,g.p.st-e.stamina);if(res==='parry'&&!e.water){B.stagger?.(2.6);this.cancel();return true}}
    if(g.ally?.on&&threatened(e,g.ally.p))g.ally.hit();
   }
  }
  if(t>=this.plan.end){this.cancel();return true}return false
 }
 // 回傳躍起高度；地面位置用固定落點內插，避免角度漂移及突然轉向。
 pose(t,T,R,B){
  const id=this.plan.id,at=this.events[0].at,k=clamp(t/at),pre=smooth(0,.75,k),rest=1-smooth(at,at+.72,t);
  if(id==='bow-plough'){T.np=.9*pre*rest;T.z=.15*rest;T.y=-.28*rest;R.front='paw';R.paw=t*7;T.pit=.14*rest}
  else if(id==='hind-kick'){T.y=-.25*rest;T.pit=-.43*pre*rest;R.hind=k>.6&&k<1?'tuck':'plant';T.np=-.25}
  else if(id==='side-crush'){T.rol=this.plan.side*.42*pre*rest;T.x=this.plan.side*.26*rest;T.y=-.56*pre*rest;R.front='fold'}
  else if(id==='snow-breath'){T.np=-.30*rest;T.jaw=.72*pre*rest;T.y=-.12*rest}
  else if(id==='triple-stamp'){const next=this.events.find(e=>t<=e.at+.20);const u=next?clamp((t-(next.at-.62))/.62):0;const lift=next?Math.sin(u*Math.PI):0;T.y=-.25*lift;T.rear=.65*lift;R.front=lift>.15?'tuck':'plant'}
  else if(id==='anchor-snap'){T.y=-.32*rest;T.rol=.12*pre*rest;T.ny=-.72*pre*rest;T.yw=.35*rest;if(B.ch){B.ch.a=this.events[0].shape.a;B.ch.r=2.4+14.6*pre*rest;B.ch.y=.42}}
  else if(id==='ice-leap'){
   const f=smooth(.35,at,t),q=this.plan.landing;
   B.p.x=this.plan.p.x+(q.x-this.plan.p.x)*f;B.p.z=this.plan.p.z+(q.z-this.plan.p.z)*f;
   R.front=R.hind=t>.35&&t<at?'tuck':'plant';T.y=-.28*(1-f)*rest;return Math.sin(f*Math.PI)*3.4
  }else if(id==='icicle-rows'){T.np=-.4*rest;T.jaw=.7*pre*rest;T.rear=.18*rest}
  else if(id==='sluice-flood'){T.np=-.62*rest;T.jaw=.8*pre*rest;T.rear=.45*pre*rest}
  R.w=9+12*pre;return 0
 }
}
