// 第29層雪地路人：具名居民與原行路角色保留；額外 633 位穩定居民 ID。
// 分批繪製，鄰近才租用既有合法角色骨架與冬裝，與第52層的做法對齊但造型/路線/內容另做。
import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {Human} from './rig.js';
import {dress} from './garb.js';
import {rng,TAU,clamp,wrapA,dampA} from './math.js';
import {streetLine} from './street-dialogue.js';
import {SPOTS,extraHeadcount,spotRoster} from './throng-plan.js';
export {SPOTS,extraHeadcount,spotRoster};
function model(kind){
 const L=[],put=(geo,col,sw=0,piv=0,dye=0)=>{
  const g=geo.index?geo.toNonIndexed():geo;for(const k of Object.keys(g.attributes))if(k!=='position'&&k!=='normal')g.deleteAttribute(k);
  const n=g.attributes.position.count,a=new Float32Array(n*3),b=new Float32Array(n*3),c=new T.Color(col);
  for(let i=0;i<n;i++){c.toArray(a,i*3);b[i*3]=sw;b[i*3+1]=piv;b[i*3+2]=dye}g.setAttribute('color',new T.BufferAttribute(a,3));g.setAttribute('swing',new T.BufferAttribute(b,3));L.push(g);if(g!==geo)geo.dispose()
 };
 const sph=(x,y,z,a,b,c)=>new T.SphereGeometry(1,8,6).scale(a,b,c).translate(x,y,z);
 const tube=(x,z,y0,y1,r0,r1)=>new T.CylinderGeometry(r1,r0,y1-y0,7).translate(x,(y0+y1)/2,z);
 for(const s of [-1,1]){
  put(tube(s*.105,0,.09,.91,.064,.095),'#51515a',s,.91);put(new T.BoxGeometry(.13,.13,.26).translate(s*.105,.065,.035),'#272c31',s,.91);
  put(tube(s*.24,0,.88,1.43,.066,.096),'#ffffff',-s*.8,1.43,1);
  put(sph(s*.24,.86,.016,.057,.07,.057),'#62646a',-s*.8,1.43);
 }
 const P=kind?[[.22,.62],[.26,.85],[.21,1.15],[.24,1.36],[.18,1.48],[.07,1.53]]:[[.22,.78],[.19,.94],[.25,1.30],[.21,1.46],[.08,1.52]];
 const coat=new T.LatheGeometry(P.map(p=>new T.Vector2(...p)),10).scale(1,1,.70);
 put(coat,'#ffffff',0,0,1);put(new T.BoxGeometry(.04,.63,.018).translate(0,1.1,.17),'#bfc3be',0,0,.2);
 put(tube(0,0,1.47,1.56,.100,.10),'#e1d6c3',0,0,0);
 put(sph(0,1.64,0,.104,.126,.105),'#d5ae94');put(sph(0,1.74,-.008,.125,.086,.121),'#83776e',0,0,.55);
 put(new T.CylinderGeometry(.13,.133,.04,10).translate(0,1.73,0),'#eee4d2',0,0,.25);
 for(const s of [-1,1])put(sph(s*.041,1.65,.096,.016,.010,.011),'#323037');
 put(sph(0,1.625,.108,.019,.022,.02),'#c7957c');
 put(new T.BoxGeometry(.035,.009,.012).translate(0,1.595,.097),'#93695b');
 put(new T.BoxGeometry(.071,.24,.035).translate(.076,1.37,.16),'#d1c1a7',0,0,.15);
 const out=mergeGeometries(L);L.forEach(g=>g.dispose());return out
}
function material(){
 const m=new T.MeshStandardMaterial({vertexColors:true,roughness:.9});
 m.onBeforeCompile=s=>{s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute vec3 swing,stepPose;').replace('#include <color_vertex>','vColor=color*mix(vec3(1.),instanceColor,swing.z);').replace('#include <begin_vertex>','vec3 transformed=position; {float a=sin(stepPose.x)*stepPose.y*swing.x,c=cos(a),d=sin(a),y=position.y-swing.y;transformed.y=swing.y+y*c-position.z*d+abs(cos(stepPose.x))*stepPose.y*.035;transformed.z=y*d+position.z*c;}')};m.customProgramCacheKey=()=>'f029-winter-crowd';return m
}
function clearAt(g,x,z){
 let y=g.env.floorY(x,z);if(!Number.isFinite(y))return false;
 if(g.env.onIce?.(x,z)&&g.env.ice?.kind(x,z)!=='blue')return false;
 const col=g.env.col;if(!col?.resolve)return false;
 if(col.blocked?.(x,y+.8,z,.35))return false;
 const q={x,z};col.resolve(q,.36,y);return Math.hypot(q.x-x,q.z-z)<.08
}
function pathOK(g,a,b){const l=Math.hypot(a.x-b.x,a.z-b.z),n=Math.max(1,Math.ceil(l/1.1));for(let j=0;j<=n;j++){const p=j/n;if(!clearAt(g,a.x+(b.x-a.x)*p,a.z+(b.z-a.z)*p))return false}return true}
export function arrange(g,def){
 const people=spotRoster(def.id),r=rng(1347+def.id.charCodeAt(0)*83+(parseInt(def.id.slice(1),10)||0)*31),cells=[];
 for(let x=-def.r;x<=def.r;x+=2.7)for(let z=-def.r;z<=def.r;z+=2.7){if(Math.hypot(x,z)>def.r)continue;const a={x:def.x+x+(r()-.5)*.7,z:def.z+z+(r()-.5)*.7,key:r()};cells.push(a)}
 cells.sort((a,b)=>a.key-b.key);const done=[];
 for(const p of cells){if(done.length>=people.length)break;if(!clearAt(g,p.x,p.z))continue;
  const q=people[done.length];Object.assign(q,{x:p.x,z:p.z,yaw:r()*TAU,wait:1+5*r(),v:0,walkPhase:r()*TAU});
  q.home={x:p.x,z:p.z};q.goals=[];for(let k=0;k<5;k++){const a=(q.yaw+k*TAU/5),d=4+r()*3;const v={x:p.x+Math.sin(a)*d,z:p.z+Math.cos(a)*d};if(Math.hypot(v.x-def.x,v.z-def.z)<def.r&&pathOK(g,p,v))q.goals.push(v)}
  if(!q.goals.length)q.still=true;done.push(q)
 }
 return done
}
function nearestSpot(g){
 if(g.place==='reach'&&!g.crossing.below)return SPOTS.find(s=>s.id==='r'+g.crossing.i);
 if(g.place!=='field')return null;const p=g.p.p;let d=Infinity,out=null;for(const q of SPOTS.filter(q=>!q.id.startsWith('r'))){const a=Math.hypot(p.x-q.x,p.z-q.z);if(a<q.r+50&&a<d){d=a;out=q}}return out
}
export class WinterCrowd{
 constructor(g){
  this.g=g;this.cap=g.q.low?40:80;this.R=g.q.low?44:70;this.group=new T.Group();this.group.name='winter-throng';g.scene.add(this.group);this.mat=material();
  this.sets=[0,1].map(k=>{const geo=model(k);geo.setAttribute('stepPose',new T.InstancedBufferAttribute(new Float32Array(this.cap*3),3).setUsage(T.DynamicDrawUsage));const m=new T.InstancedMesh(geo,this.mat,this.cap);m.setColorAt(0,new T.Color('#fff'));m.count=0;m.visible=false;m.frustumCulled=false;m.castShadow=false;m.receiveShadow=true;this.group.add(m);return m});
  this.rosters=new Map();this.pool=[];this.p=new T.Vector3();this.q=new T.Quaternion();this.u=new T.Vector3(0,1,0);this.m=new T.Matrix4();this.s=new T.Vector3();this.col=new T.Color()
 }
 loan(L,dt){
  const g=this.g,cap=g.q.low?2:4;
  for(const a of this.pool)if(a.person&&!L.includes(a.person)&&!a.h.talk){a.person.h=null;a.person=null;a.h.root.visible=false}
  let made=false;
  for(const q of L){if(!q.h&&!made){let a=this.pool.find(a=>!a.person&&a.body===q.body);
    if(!a&&this.pool.length<cap*2&&g.mode==='play'){
     const base=q.body?'hedda':'beran',h=new Human(g.A.glb[base],{style:base,scale:1});h.base=base;h.root.name='winter-resident';h.root.visible=false;g.scene.add(h.root);a={h,person:null,body:q.body};this.pool.push(a);made=true
    }
    if(a){a.person=q;q.h=a.h;a.h.stop();a.h.resetMotion();dress(a.h,{dye:[new T.Color(q.dye).getHex(),0x4a3a32],hat:q.body?'hood':'fur',hue:q.hat,scarf:'#c2b49b'},g.W.mats)}
   }
   if(!q.h)continue;const h=q.h;h.root.visible=true;h.root.position.set(q.x,q.y,q.z);h.root.rotation.y=dampA(h.root.rotation.y,h.talk?h.face:q.yaw,7,dt);h.update(dt,q.v)
  }
 }
 move(q,dt,P,near){
  if(q.still||q.talk||q.wait>0||!q.goals.length){q.wait=Math.max(0,q.wait-dt);return 0}
  let t=q.target;if(!t){q.going=!q.going;t=q.target=q.going?q.goals[(q.say+q.i)%q.goals.length]:q.home}
  const dx=t.x-q.x,dz=t.z-q.z,d=Math.hypot(dx,dz);
  if(d<.22){q.target=null;q.wait=2+q.phase*4;return 0}
  if(Math.hypot(q.x-P.x,q.z-P.z)<1.4||near.some(o=>o!==q&&Math.hypot(o.x-q.x,o.z-q.z)<.85&&o.i<q.i)){return 0}
  const v=Math.min(d,q.speed*dt),x=q.x+dx/d*v,z=q.z+dz/d*v;
  if(!clearAt(this.g,x,z)){q.target=null;q.wait=4;return 0}
  q.yaw=dampA(q.yaw,Math.atan2(dx,dz),7,dt);q.x=x;q.z=z;return q.speed
 }
 update(dt){
  const g=this.g,P=g.p.p,def=['load','title'].includes(g.mode)?null:nearestSpot(g);this.group.visible=!!def;
  if(!def){this.sets.forEach(m=>{m.count=0;m.visible=false});this.near=null;this.loan([],dt);return}
  let L=this.rosters.get(def.id);if(!L||L.length<def.n&&g.time>=(this.retry||0)){L=arrange(g,def);this.rosters.set(def.id,L);this.retry=g.time+4}
  const visible=L.map(q=>{q.d=Math.hypot(q.x-P.x,q.z-P.z);return q}).filter(q=>q.d<this.R&&((g.W.night||0)<.5&&!(g.W.wx?.storm>.55)||q.out<.42||q.d<6)).sort((a,b)=>a.d-b.d).slice(0,this.cap);
  const lent=visible.filter(q=>q.d<8.5).slice(0,g.q.low?2:4);
  for(const q of visible){
   const v=g.mode==='talk'&&q.talk?0:this.move(q,dt,P,visible);q.v+=((v||0)-q.v)*Math.min(1,dt*6);
   if(q.y==null||v||g.time>q.yt){q.y=g.env.floorY(q.x,q.z);q.yt=g.time+1}
   q.walkPhase+=q.v*dt*5
  }
  this.loan(lent,dt);const n=[0,0];
  for(const q of visible){if(q.h&&lent.includes(q))continue;
   const m=this.sets[q.body],i=n[q.body]++;this.q.setFromAxisAngle(this.u,q.yaw);m.setMatrixAt(i,this.m.compose(this.p.set(q.x,q.y,q.z),this.q,this.s.setScalar(q.s)));m.setColorAt(i,this.col.set(q.dye));m.geometry.attributes.stepPose.setXYZ(i,q.walkPhase,Math.min(.43,q.v*.39),0)
  }
  this.sets.forEach((m,i)=>{m.count=n[i];m.visible=n[i]>0;if(n[i]){m.instanceMatrix.needsUpdate=true;m.instanceColor.needsUpdate=true;m.geometry.attributes.stepPose.needsUpdate=true}});
  this.near=visible.find(q=>q.d<=2.4)||null
 }
 hide(){this.group.visible=false;this.near=null;for(const a of this.pool)a.h.root.visible=false}
 *inters(){const q=this.near,g=this.g;if(!q||q.d>2.4||q.talk)return;yield {x:q.x,z:q.z,r:2.3,l:'跟路過的居民說話',f:()=>{q.talk=true;const line=streetLine(q.spot,q.say++,g);g.say([null,line,'路過的居民'],()=>{q.talk=false},q.h)}}}
}
