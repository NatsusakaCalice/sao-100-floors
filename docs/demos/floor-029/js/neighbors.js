// 湖區二十位居民：白天上工、傍晚換地方、夜裡回家。走近了才把人叫出來，走遠就收起來，手機上同時最多六個人。
import {price,STALLS} from './market.js';
import {residents,byName,gossip} from './residents.js';
import {Human} from './rig.js';
import {dress} from './garb.js';
import {wrapA,damp,dampA} from './util.js';
import {groundY} from './land.js';
const height=(g,q,x,z)=>q.r.slot!=null?groundY(x,z):g.W.floorY(x,z);
const gap=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
export const shiftAt=h=>{h%=24;return h<6||h>=20?'night':h>=16.4?'dusk':'day'};
const KNOCK=['（門裡有人走動，燈晃了一下）','這麼晚了。有事明天再說，路上看冰。'];
export class Folk{
 constructor(g){
  this.g=g;this.facts=g.tales.facts();this.T=0;
  this.L=residents.map(r=>({r,h:null,x:0,z:0,yaw:0,act:'yes',inside:true,walk:null,v:0,wait:3+Math.random()*6,pads:{}}));
  for(const q of this.L)for(const [k,home] of [['a',q.r],['b',q.r.moved]])if(home)for(const s of ['day','dusk','night']){const p=home.at[s];if(!p)continue;const key=p[0]+','+p[1];if(!q.pads[key]){const c=g.W.col.circle(p[0],p[1],.38,2);c.thin=true;c.on=false;q.pads[key]=c}}
  this.settle()
 }
 home(q){return q.r.moved?.when(this.facts)?q.r.moved:q.r}
 goal(q){const H=this.home(q),p=H.at[shiftAt(this.g.W.hour())];return p?{x:p[0],z:p[1],yaw:p[2],act:p[3],inside:false}:{x:H.door[0],z:H.door[1],yaw:0,act:'yes',inside:true}}
 // 直接就定位：讀檔、過夜、走遠的時候用
 settle(){this.facts=this.g.tales.facts();for(const q of this.L)this.put(q,this.goal(q))}
 put(q,a){Object.assign(q,a);q.walk=null;q.v=0;this.pad(q);if(q.h){q.h.root.position.set(q.x,height(this.g,q,q.x,q.z),q.z);q.h.root.rotation.y=q.yaw;q.h.resetMotion();if(q.inside)q.h.root.visible=false}}
 pad(q){const key=q.x+','+q.z;for(const k in q.pads)q.pads[k].on=!q.walk&&!q.inside&&k===key}
 find(id){return this.L.find(q=>q.r.id===id)}
 at(id){const q=this.find(id);if(!q)return null;return q.h&&q.walk?{x:q.h.root.position.x,z:q.h.root.position.z}:{x:q.x,z:q.z}}
 human(id){const q=this.find(id);return q?.h?.root.visible?q.h:null}
 // 說話：沒說過的新話先說，都說過就照順序輪
 line(q){
  const f=this.facts=this.g.tales.facts(),H=this.g.tales.heard,key=q.r.id,S=q.r.say;let m=H[key]|0,c=-1;
  for(let i=S.length-1;i>=0;i--)if(!(m>>i&1)&&S[i][0]&&S[i][0](f)){c=i;break}
  if(c<0)for(let i=0;i<S.length;i++)if(!(m>>i&1)&&!S[i][0]){c=i;break}
  if(c<0){const open=S.map((s,i)=>i).filter(i=>!S[i][0]||S[i][0](f));q.turn=((q.turn??-1)+1)%open.length;c=open[q.turn]}
  H[key]=m|1<<c;return S[c][1]
 }
 talk(q){
  const g=this.g,r=q.r,t=g.tales.turn(r.id,-1);
  if(t&&!t.fresh)return g.tales.run(t.t);
  if(t)return g.tales.ask(t.t,r.zh);
  g.say([null,this.line(q),r.zh],r.inn?()=>this.inn():r.food?()=>this.food():STALLS[r.id]?()=>g.ui.stall(g,r.id):null,this.human(r.id)||undefined)
 }
 knock(q){
  const g=this.g,t=g.tales.turn(q.r.id,-1);g.snd.play('stake',g.p.p);
  if(t&&!t.fresh)return g.say([null,['你敲了三下。門開了一條縫，'+q.r.zh+'提著燈站在裡面。']],()=>g.tales.run(t.t));
  g.say([null,q.r.knock||KNOCK,q.r.zh])
 }
 inn(){
  const g=this.g,P=g.p,c=price(g,'inn');
  g.ui.choice('暖繩旅舍　／　梅格',[['住一晚，'+c.col+' 珂爾',(c.why?c.why+'。':'')+'體力全滿，睡到天亮，附一份熱早餐',()=>{
    if(P.col<c.col)return g.say([null,['先欠著也行，可是你要在門口的本子上自己寫名字。','算了，睡爐子旁邊，不收錢。早餐沒有。'],'梅格'],()=>this.sleep(0));
    P.col-=c.col;this.sleep(1)}],['聽樓下的人聊天','今晚說故事的人那碗湯不用錢',()=>{const [who,L]=gossip[this.g.tales.heard.gossip=((this.g.tales.heard.gossip??-1)+1)%gossip.length];g.say([null,L,who])}],['坐一下就走','',()=>{}]])
 }
 sleep(meal){const g=this.g,P=g.p;g.fade(()=>{g.W.tod=.235;g.W.setTime();P.hp=P.max;P.st=100;if(meal)this.eat('熱早餐');this.settle();g.ui.toast(meal?'天亮了。早餐吃得很飽，體力回復得比較快':'天亮了',4);g.save()})}
 food(){const g=this.g,P=g.p,c=price(g,'trout');g.ui.choice('班諾的松枝燻鱒',[['帶一條，'+c.col+' 珂爾',(c.why?c.why+'。':'')+'十五分鐘內，體力條回復快兩成',()=>{if(P.col<c.col)return g.ui.toast('珂爾不夠',2.4);P.col-=c.col;this.eat('燻鱒');g.snd.play('get');g.save()}],['今天不餓','',()=>{}]])}
 eat(n){const P=this.g.p;P.meal=this.g.playT+900;this.g.ui.toast('吃了'+n+'　十五分鐘內體力條回復快兩成',3.4)}
 *inters(){
  for(const q of this.L){
   const p=this.at(q.r.id);if(Math.abs(p.x-this.g.p.p.x)>4||Math.abs(p.z-this.g.p.p.z)>4)continue;
   if(q.inside&&!q.walk){yield {x:q.x,z:q.z,r:2.6,l:'敲'+q.r.zh+'的門',f:()=>this.knock(q)};continue}
   const t=this.g.tales.turn(q.r.id,-1);yield {x:p.x,z:p.z,r:2.8,l:t?q.r.zh+' · '+t.l:'和'+q.r.zh+'說話',f:()=>this.talk(q)}
  }
 }
 summon(q){
  const g=this.g,r=q.r,k=r.base==='rowan'?'tavi':r.base,h=q.h=new Human(g.A.glb[r.base]||g.A.glb[k],{style:k,scale:r.scale});h.base=r.base;
  dress(h,r,g.W.mats);h.root.name='folk-'+r.id;g.scene.add(h.root);g.gi?.attach(h.root);h.root.position.set(q.x,height(g,q,q.x,q.z),q.z);h.root.rotation.y=q.yaw;h.resetMotion();return h
 }
 hide(){for(const q of this.L)if(q.h)q.h.root.visible=false}
 update(dt,P){
  const g=this.g,low=g.q.low,R=low?44:68;let made=false;
  if((this.T-=dt)<=0){this.T=.6;this.facts=g.tales.facts();for(const q of this.L){const a=this.goal(q),b=q.walk||q;if(b.x===a.x&&b.z===a.z&&b.inside===a.inside)continue;
    const d=gap(q.h&&q.walk?q.h.root.position:q,P),far=gap(q,a)>34;if(d>R-6||far||!q.h){this.put(q,a);continue}q.h.root.position.y=height(g,q,q.x,q.z);q.walk={...a,t:0,a:0,s:0};q.inside=false;this.pad(q)}}
  const near=this.L.filter(q=>!q.inside||q.walk).map(q=>[gap(q.h&&q.walk?q.h.root.position:q,P),q]).filter(([d])=>d<R).sort((a,b)=>a[0]-b[0]).slice(0,low?6:12).map(a=>a[1]);
  for(const q of this.L){
   const on=near.includes(q);if(!on){if(q.h)q.h.root.visible=false;if(q.walk)this.put(q,q.walk);continue}
   if(!q.h){if(made)continue;made=true;this.summon(q)}
   const h=q.h,p=h.root.position,d=gap(p,P);h.root.visible=true;let v=0,face=q.yaw;
   if(q.walk){
    const w=q.walk,dx=w.x-p.x,dz=w.z-p.z,e=Math.hypot(dx,dz);w.t+=dt;
    if(e<.3||w.t>32){this.put(q,{x:w.x,z:w.z,yaw:w.yaw,act:w.act,inside:w.inside});continue}
    if(d>1.5&&!h.talk){if(w.s>0)w.s-=dt;else w.a=0;face=Math.atan2(dx,dz)+w.a;v=Math.min(1.15,e*2+.3);const a=h.root.rotation.y,sp=v*Math.max(0,Math.cos(wrapA(face-a)));const o={x:p.x+Math.sin(a)*sp*dt,z:p.z+Math.cos(a)*sp*dt};(q.r.slot!=null?g.wild.col:g.W.col).resolve(o,.34,height(g,q,p.x,p.z));const moved=Math.hypot(o.x-p.x,o.z-p.z);if(moved<sp*dt*.35&&w.s<=0){w.side=-(w.side||-1);w.a=w.side*1.15;w.s=1.1}p.x=o.x;p.z=o.z}
   }else{
    if((q.wait-=dt)<0&&!h.talk&&!h.act){q.wait=5+Math.random()*7;h.play(d<9&&q.act==='plant'?'plant':q.act)}
    if(d<6.5&&!h.seen&&!h.talk){h.seen=true;if(!h.act)h.play('wave')}if(d>26)h.seen=false
   }
   p.y=height(g,q,p.x,p.z);
   const a=wrapA(Math.atan2(P.x-p.x,P.z-p.z)-h.root.rotation.y);h.look=damp(h.look,d<7?Math.max(-1,Math.min(1,a)):0,4,dt);
   h.root.rotation.y=dampA(h.root.rotation.y,h.talk?h.face:face,4,dt);h.update(dt,v);
   if(h.talk){if(!h.ges&&h.act)h.stop();h.ges=true;h.gt=(h.gt??.8)-dt;if(h.gt<0){h.gt=3.4+Math.random()*2.4;h.play(Math.random()<.6?'give':'yes')}}else if(h.ges){h.ges=false;h.gt=.8;h.stop()}
  }
 }
}
export {residents,byName};
