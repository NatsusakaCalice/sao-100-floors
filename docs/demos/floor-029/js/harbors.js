import * as T from 'three';
import {Kit,mat4} from './build.js';
import {smooth,dampA} from './util.js';

// 貨台接手背包離開肩膀時的座標，三個存放位置輪替。
export function pier(root,env,g){
 const k=new Kit(),x=-3.12,z=145,y=env.floorY(x,z);
 const box=(X,Y,Z,w,h,d,c)=>k.box('wood',w,h,d,mat4(X,Y,Z),c);
 for(const a of [-1,1])for(const b of [-1,1])box(a*.38,.24,b*.78,.13,.86,.13,0x533a26);
 for(let i=-4;i<=4;i++)box(0,.69,i*.23,1,.13,.22,i%2?0xb37949:0x855335);
 const mat=new T.MeshStandardMaterial({vertexColors:true}),rack=k.build({wood:mat});
 rack.position.set(x,y,z);root.add(rack);env.col.box(x,z,1,2.1);
 const crates=Array.from({length:3},()=>{
  for(let n=0;n<4;n++)box(0,n*.095-.142,0,.49,.09,.31,n%2?0xb16b38:0xde9e55);
  for(const s of [-1,1])box(.17*s,0,0,.04,.43,.35,0x45332d);
  box(0,0,.16,.49,.06,.02,0xb23823);
  const o=k.build({wood:mat});o.visible=false;root.add(o);return o
 });
 const start=new T.Vector3();const grip=new T.Vector3(),left=new T.Vector3();let next=0,t=1,active=null,previous=null,carrier=null;
 return {crates,tick(pool,dt){
  const worker=pool.find(o=>o.path?.haul==='parcel'&&o.dir<0&&o.pause>0);
  if(worker&&worker.pause<1.38&&previous!==worker){
   carrier=worker.h;previous=worker;t=0;active=crates[next++%3];active.visible=true;
   worker.h.bundle.getWorldPosition(start);worker.h.play('give');
   active.userData.z=z+((next-1)%3-1)*.62
  }
  if(!worker)previous=null;
  if(t>=1)return;
  t=Math.min(1,t+dt/1.05);
  const u=smooth(.53,1,t);
  grip.copy(start);
  if(carrier.b?.HandR&&carrier.b.HandL){
   carrier.b.HandR.getWorldPosition(grip);carrier.b.HandL.getWorldPosition(left);
   grip.lerp(left,.5);grip.y+=.08;grip.lerp(start,1-smooth(0,.36,t))
  }
  active.position.set(grip.x+(x-grip.x)*u,grip.y+(y+.97-grip.y)*u+.13*Math.sin(u*Math.PI),grip.z+(active.userData.z-grip.z)*u);
  active.rotation.z=.18*Math.sin(2*Math.PI*u);
  if(t===1)g.snd.play('wood',active.position,.35)
 }}
}

// 守燈人來到牌前時，對話點一併移動，不複製角色。
export function engrave(w){
 const h=w.people[7];if(!h)return;
 if(w.artist)return;
 const home=h.root.position.clone(),x=w.g.p.p.x>=6?5.18:6.82;
 // 繞過西邊攤位和東側紀念牌，去回程走同一條路。
 const path=[[home.x,home.z],[-16,147.9],[-6,147.9],[-2,148.6],[x,147.95]];
 w.artist={home,yaw:h.root.rotation.y,path,index:1,dir:1,wait:0};
 h.stop();h.root.visible=true;h.resetMotion()
}
export function carvingTick(w,dt){
 const a=w.artist;if(!a)return;
 const h=w.people[7],g=w.g,old=h.act?.t,p=h.root.position;
 if(a.dir){
  const [x,z]=a.path[a.index],dx=x-p.x,dz=z-p.z,d=Math.hypot(dx,dz);
  const step=Math.min(d,dt*2.95);
  if(d>0){
   p.x+=dx*step/d;p.z+=dz*step/d;p.y=g.env.floorY(p.x,p.z);
   h.root.rotation.y=dampA(h.root.rotation.y,Math.atan2(dx,dz),10,dt)
  }
  h.update(dt,step/Math.max(.001,dt));
  if(step<d)return;
  if(a.index===0){
   h.root.position.copy(a.home);h.root.rotation.y=a.yaw;h.resetMotion();w.artist=null;return
  }
  if(a.index===a.path.length-1){
   a.dir=0;h.play(w.s.marks.memorial==='names'?'plant':'give')
  }else a.index+=a.dir;
  return
 }
 h.root.rotation.y=dampA(h.root.rotation.y,Math.PI,12,dt);
 a.wait+=dt;
 if(a.wait>3.3){a.dir=-1;a.index--;return}
 h.update(dt);
 if(h.act?.n==='plant'&&[.61,1.31,2.01].some(t=>old<t&&h.act.t>=t)){
  const at=h.root.position.clone();at.z=147.2;at.y+=1.35;
  g.snd.play('hammer',at,.28);
  g.fx.burst(1,at,5,1.3,.23,.05,['#ffd474','#fff2b3'],{up:1.2,grav:-8,drag:2})
 }
}
