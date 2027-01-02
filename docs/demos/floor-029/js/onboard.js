import {smooth,dampA} from './util.js';

// 借用月台旅人，不複製角色骨架。兩端各留兩秒開門、通行與關門。
export function boardingTime(t,d,pair=false){
 const edge=Math.max(0,Math.min(t,d-t));
 const dwell=pair?3:2;
 return {travel:smooth(dwell,d-dwell,t),door:smooth(0,.32,edge),inside:smooth(.32,pair?2.87:1.75,edge)}
}
export function passenger(pool,stop,env,dir){
 const dist=o=>Math.hypot(o.h.root.position.x-stop.x,o.h.root.position.z-stop.z);
 const slot=pool.filter(o=>!o.riding&&o.path?.waiter&&!o.path.haul&&o.h.root.visible&&dist(o)<6).sort((a,b)=>dist(a)-dist(b))[0]
  ||pool.find(o=>!o.riding&&!o.h.root.visible);
 if(!slot)return null;
 const h=slot.h,root=h.root,p=root.position,old=h.floorAt;
 if(!root.visible){p.set(1.46,env.floorY(1.46,stop.z),stop.z);root.visible=true}
 const start=p.clone();
 if(slot.path)slot.path.busy=false;
 slot.riding=true;slot.path=null;h.stop();h.resetMotion();
 h.floorAt=()=>p.y;
 let previous=0;
 return {
  step(t,d,car,inside){
   const dt=Math.max(0,t-previous);previous=t;
   const board=t<d/2,going=board?-1:1;
   const x0=board?start.x:1.47,z0=board?start.z:car.z-.49;
   const x=x0+(car.x+.42-x0)*inside,z=z0+(car.z-.49-z0)*smooth(0,.63,inside);
   const ground=env.floorY(x,z),rise=smooth(.36,.82,inside);
   const speed=inside<1&&dt>0?Math.min(3.4,Math.hypot(x-p.x,z-p.z)/dt):0;
   p.set(x,ground+(car.y-ground)*rise,z);
   root.rotation.y=dampA(root.rotation.y,inside<1?going*Math.PI/2:dir>0?Math.PI:0,10,dt);
   if(dt>0)h.update(dt,speed)
  },
  release(){
   h.floorAt=old;slot.riding=false;slot.arrived=true;
   slot.pause=2.8;slot.first=false;h.play('wave')
  }
 }
}

// 主角先登車、後下車，與同伴分站兩側。車廂離站後腳底跟著底板。
export function heroRide(P,env,dir){
 const origin=P.p.clone(),floor=P.h.floorAt;
 origin.x=Math.max(-.36,Math.min(1.32,origin.x));
 let prev=0;
 P.h.floorAt=()=>P.p.y;
 return {
  step(t,d,car,phase){
   const enter=t<d/2,dock=enter?origin.x:-.15;
   const k=enter?smooth(.3,1.37,t):smooth(.3,1.37,d-t);
   const z=enter?origin.z:car.z;
   const x=dock+(car.x-.42-dock)*k;
   const nextZ=z+(car.z+.12-z)*smooth(0,.7,k);
   const dt=Math.max(0,t-prev);prev=t;
   P.boardSpeed=dt>0?Math.min(4,Math.hypot(P.p.x-x,P.p.z-nextZ)/dt):0;
   const y=env.floorY(x,nextZ),lift=smooth(.21,.69,k);
   P.y=y+(car.y-y)*lift;P.p.set(x,P.y,nextZ);
   const yaw=k<1?(enter?-1:1)*Math.PI/2:dir>0?Math.PI:0;
   P.yaw=dampA(P.yaw,yaw,12,dt);P.h.root.rotation.y=P.yaw
  },
  release(){P.boardSpeed=0;P.h.floorAt=floor}
 }
}

// 吊架先提箱，再橫移至另一端。中途離場仍以貨單為準。
export function transferPoint(u,unload){
 const t=unload?1-u:u;
 const across=smooth(.22,.78,t);
 return {x:4.75*(1-across),y:.36*(1-across)+2.32*(smooth(0,.25,t)-smooth(.75,1,t))}
}

// 兩位旅客各自走向門的一側。停靠時預留對岸兩條候車道，避免抵達瞬間換人。
export function cabinPair(walkers,stop,env,dir){
 if(!walkers)return null;
 const riders=walkers.pool.filter(o=>!o.riding&&o.path?.dock===stop.z&&Math.abs(o.h.root.position.z-stop.z)<6&&!o.path.haul&&o.h.root.visible);
 const exits=walkers.paths.filter(p=>p.dock===stop.z-dir*126&&!p.busy&&!p.haul);
 if(riders.length!==2||exits.length!==2)return null;
 const mid=p=>p.z+p.length*.5;
 riders.sort((a,b)=>dir*(mid(a.path)-mid(b.path)));
 exits.sort((a,b)=>mid(a)-mid(b));
 const crew=riders.map((slot,j)=>{
  const h=slot.h,root=h.root,p=root.position,start=p.clone(),floor=h.floorAt;
  const side=j?dir:-dir;
  // 靠車頭的旅人先上車，靠車尾的先下車。
  const exit=exits[side>0?1:0],u=side>0?0:exit.length;
  const origin=slot.path;exit.busy=true;slot.path=null;slot.riding=true;
  h.stop();h.resetMotion();h.floorAt=()=>p.y;
  return {step(t,d,car,dt){
   const enter=t<d*.5,edge=enter?t:d-t;
   const a=j?1.26:.59,b=j?2.76:2.07;
   const k=smooth(a,b,edge);
   const x0=enter?start.x:exit.x,z0=enter?start.z:exit.z+u;
   const x=x0+(car.x+.38-x0)*k;
   const z=z0+(car.z+side*.57-z0)*smooth(.28*j,b-.24,edge);
   const ground=env.floorY(x,z),dx=x-p.x,dz=z-p.z;
   const speed=dt>0&&k<1?Math.min(3.6,Math.hypot(dx,dz)/dt):0;
   p.set(x,ground+(car.y-ground)*smooth(.39,.88,k),z);
   const yaw=k===1?(dir>0?Math.PI:0):speed>.03?Math.atan2(dx,dz):root.rotation.y;
   root.rotation.y=dampA(root.rotation.y,yaw,11,dt);
   if(dt>0)h.update(dt,speed)
  },release(){
   origin.busy=false;h.floorAt=floor;slot.path=exit;slot.u=u;slot.dir=side;
   slot.riding=false;slot.arrived=false;slot.first=false;slot.exitTime=14;
   slot.pause=1.35+j*.55;h.play(j?'wave':'yes')
  }}
 });
 let last=0;
 return {step(t,d,car){
  for(const o of crew)o.step(t,d,car,Math.max(0,t-last));
  last=t
 },release(){for(const o of crew)o.release()}}
}
