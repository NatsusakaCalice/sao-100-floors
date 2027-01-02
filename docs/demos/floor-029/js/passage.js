import {carry,unload} from './haul.js';
// 渡工、買菜的街坊和外倉的守夜人。場景角色不領任務、不占碰撞，也不寫入存檔。
import {Human} from './rig.js';
import {smooth,dampA,damp,wrapA,clamp} from './util.js';
import {districts} from './outposts.js';

export function route(W,x,z,a,length){
  const dx=Math.sin(a),dz=Math.cos(a);
  let start=0,best=0,offset=0,last;
  for(let i=0;i<=length*4;i++){
    const u=i/4,px=x+dx*u,pz=z+dz*u,p={x:px,z:pz},y=W.floorY(px,pz);
    W.col.resolve(p,.54,y);
    if(!Number.isFinite(y)||Math.hypot(p.x-px,p.z-pz)>.005||Math.abs(y-last)>.18||W.onIce(px,pz))start=u+.25;
    if(u-start>best){best=u-start;offset=start;}
    last=y;
  }
  if(best<3)return null;
  return {x:x+offset*dx,z:z+offset*dz,dx,dz,a,length:best};
}
export function passage(g){
  const W=g.W,paths=[];
  function add(...args){const p=route(W,...args);if(p)paths.push(p);}
  for(const s of [-1,1]){
    add(s*6,141,s*Math.PI*.5,17);
    add(s*7.2,109,0,24);
    add(s*16,117.6,s*Math.PI*.5,30);
    add(s*28,144,s*Math.PI*.5,22);
  }
  for(const district of districts){
    for(const [x,z,a] of district.slice(0,3)){
      const u=x+Math.sin(a)*7,v=z+Math.cos(a)*7;
      add(u-5*Math.cos(a),v+5*Math.sin(a),a+Math.PI/2,10);
    }
  }
  return walkers(g,W,paths);
}
// 同站兩段步道各自靠向車門，留出上車通道。抵達旅客先走離門口。
export function queueStep(path,slot,dt,wait){
 const goal=clamp(path.dock-path.z,0,path.length);
 const delta=goal-slot.u;
 const speed=wait?0:Math.min(slot.rate,Math.abs(delta)*3);
 const step=Math.min(Math.abs(delta),speed*dt)*Math.sign(delta);
 slot.u+=step;
 return {speed,yaw:Math.abs(delta)<.16?-Math.PI/2:delta>0?0:Math.PI}
}
export function portPaths(env,i){
 const lanes=[];
 const land=i===2?{...env,onIce:(x,z)=>env.ice.kind(x,z)!=='blue'}:env;
 if(i===6||i===7){
  for(const [x,z,len,dock] of [[1.42,128,4,132],[1.51,133,5,132],[1.36,6,6,6],[1.44,1,3.5,6],[1.52,107,12,null]]){
   const p=route(land,x,z,0,len);if(p)lanes.push({...p,waiter:true,dock,walkout:i===7,haul:dock==null?(i===6?'ore':'parcel'):null})
  }
  return lanes
 }
 for(const x of [-1.9,1.9,-3,3]){
  const p=route(land,x,Math.abs(x)<2?124:104,0,Math.abs(x)<2?21:16);
  if(p)lanes.push({...p,handoff:i===0,haul:x===-1.9&&i<2?(i?'timber':'parcel'):null})
 }
 return lanes
}
export function walkers(g,W,paths){
 const pool=[];
  // 按距離派出有限的骨架，不為每一戶常駐一套角色。
  for(let i=0;i<(g.q.low?3:6);i++){
    const style=['beran','hedda','tavi'][i%3];
    const h=new Human(g.A.glb[style],{style,scale:[.94,1.07,1.04,.98,.96,1.09][i]});
    const dye=[0x8bb9cb,0xe09b76,0xb8c786,0xffbf87,0x85c2b1,0xadb0eb][i];
    h.model.traverse(o=>{
      if(!o.isMesh)return;
      if(o.name==='Body'||o.name==='Hair'){
        o.material=o.material.clone();
        o.material.color.setHex(dye).multiplyScalar(1.28);
      }
      o.castShadow=!g.q.low;
    });
    h.root.visible=false;W.g.add(h.root);
    pool.push({h,path:null,u:0,dir:i%2?1:-1,pause:0,rate:1.1+.079*i,i});
  }
  let check=0;
  function update(dt,P){
    if((check-=dt)<=0){
      check=.42;
      for(const p of paths)p.d=Math.hypot(P.x-p.x-p.dx*p.length*.5,P.z-p.z-p.dz*p.length*.5);
      paths.sort((a,b)=>a.d-b.d);
      for(const slot of pool){
        if(slot.riding)continue;
        if(slot.path&&slot.path.d>54){slot.path.busy=false;unload(slot.h);slot.path=null;slot.h.root.visible=false;}
        if(slot.path)continue;
        const p=slot.arrived?paths.filter(x=>!x.busy&&!x.haul).sort((a,b)=>Math.abs(a.z+a.length*.5-slot.h.root.position.z)-Math.abs(b.z+b.length*.5-slot.h.root.position.z))[0]:paths.find(x=>!x.busy&&x.d<(g.q.low?31:44));
        if(!p)continue;
        slot.path=p;p.busy=true;
        if(slot.arrived){
         slot.arrived=false;slot.u=clamp(slot.h.root.position.z-p.z,0,p.length);
         slot.dir=p.dock!=null&&p.z>=p.dock?1:-1;slot.pause=2.6;slot.exitTime=4.5;continue
        }
        if(p.haul)slot.dir=1;
        slot.u=p.length*(.26+.43*((slot.i*.618)%1));
        slot.h.root.visible=true;slot.pause=0;slot.exitTime=0;slot.first=true;
      }
    }
    for(const o of pool){
      const {h,path:p}=o;if(!p||o.riding)continue;
      const root=h.root,dx=P.x-root.position.x,dz=P.z-root.position.z;
      const queue=p.dock!=null&&!(o.exitTime>0);
      if(o.exitTime>0)o.exitTime-=dt;
      if(o.exitTime>0&&p.walkout&&!p.extended){
       p.extended=true;
       if(o.dir<0){p.z-=7;o.u+=7}
       p.length+=7
      }
      if(queue)o.dir=p.dock>p.z+o.u?1:-1;
      const ahead=(dx*p.dx+dz*p.dz)*o.dir;
      const wait=!o.first&&!(p.walkout&&o.exitTime>0)&&ahead>0&&ahead<1.6&&Math.abs(dx*p.dz-dz*p.dx)<.75;
      const edge=o.dir>0?p.length-o.u:o.u;
      const line=queue?queueStep(p,o,dt,wait):null;
      const speed=line?line.speed:o.pause>0||wait?0:o.rate*(p.haul&&o.dir>0?.79:1)*(.28+.72*smooth(0,.87,edge));
      if(!line)o.u=clamp(o.u+dt*speed*o.dir,0,p.length);
      const z=p.z+p.dz*o.u;
      const dodge=p.walkout&&o.exitTime>0&&Math.abs(P.x-p.x)<.85?
       (P.x>=p.x?-1:1)*.92*(1-smooth(.45,2.45,Math.abs(P.z-z))):0;
      o.avoid=damp(o.avoid||0,dodge,8,dt);
      const x=p.x+p.dx*o.u+o.avoid;
      root.position.set(x,W.floorY(x,z),z);
      if(o.pause>0)o.pause-=dt;
      else if(!line&&(o.u<=0||o.u>=p.length)){o.dir*=-1;o.pause=(p.waiter?6:2.4)+o.i*.42;h.play(p.haul?'give':o.i%2?'yes':'wave');}
      const yaw=p.handoff&&o.pause>.15&&o.dir<0?-Math.PI/2:line?line.yaw:p.waiter&&o.pause>0?-Math.PI/2:p.a+(o.dir>0?0:Math.PI);
      root.rotation.y=o.first?yaw:dampA(root.rotation.y,yaw,4,dt);
      if(o.first){h.resetMotion();o.first=false;}
      h.look=damp(h.look,Math.hypot(dx,dz)<4?clamp(wrapA(Math.atan2(dx,dz)-root.rotation.y),-.84,.84):0,5,dt);
      if(p.haul||h.bundle)carry(h,p.haul,o,g.W.mats);
      const step=h.stepSign;
      h.update(dt,speed);
      if(W.surf&&g.place==='reach'&&speed>.35&&step!==h.stepSign&&Math.hypot(dx,dz)<10)
       g.snd.play(W.surf(x,z),root.position,.19);
    }
  }
  function moveTo(env,next){
    W=env;paths=next;check=0;
    for(const o of pool){
     unload(o.h);o.h.root.visible=false;o.h.stop();o.h.floorAt=(x,z)=>W.floorY(x,z);
     o.avoid=0;o.riding=false;o.arrived=false;o.path=null;o.pause=0;o.h.resetMotion()
    }
  }
  return {update,get paths(){return paths},pool,moveTo};
}
