// 雪兔和霜鴞沿用原行為；新增四種雪原和平動物在 wildlife.js。
// 位置由座標算出來，每次來都在同一個地方；人走近就躲，走遠了再回來。
import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {groundY,road,slopeAt,outside,stops,warrenAt,WARREN} from './land.js';
import {clamp,smooth} from './util.js';
import {Wildlife} from './wildlife.js';
const paint=(g,f)=>{const q=g.index?g.toNonIndexed():g,p=q.attributes.position,c=new Float32Array(p.count*3),k=new T.Color();q.deleteAttribute('uv');for(let i=0;i<p.count;i++)k.set(f(p.getX(i),p.getY(i),p.getZ(i))).toArray(c,i*3);q.setAttribute('color',new T.BufferAttribute(c,3));return q};
const ball=(x,y,z,a,b,c,f,n=8)=>paint(new T.SphereGeometry(1,n,Math.max(5,n-2)).scale(a,b,c).translate(x,y,z),f);
// 雪兔朝 +z 坐著。耳尖是灰的，離遠了也認得出來
function hareGeo(){const w=()=>'#eef2f5',b=(x,y,z)=>y<.1?'#c9cfd6':y>.2&&z<.08?'#cbc3b6':'#eef1f4',ear=(x,y)=>y>.56?'#4a4f58':'#dfe5ea',L=[ball(0,.19,-.04,.14,.16,.21,b),ball(0,.15,-.17,.15,.14,.13,b),ball(0,.34,.15,.085,.09,.115,w),ball(0,.19,-.31,.05,.05,.05,w,6),ball(-.075,.05,.1,.035,.05,.09,w,6),ball(.075,.05,.1,.035,.05,.09,w,6),ball(-.075,.36,.19,.016,.02,.02,()=>'#16181c',5),ball(.075,.36,.19,.016,.02,.02,()=>'#16181c',5)];for(const s of [-1,1])L.push(ball(s*.045,.52,.1,.022,.13,.035,ear,6));return mergeGeometries(L)}
// 霜鴞：停著的收翅，飛起來的換成張翅那一個
const back=(x,y,z)=>{const s=Math.sin(x*61+y*47)*Math.sin(z*53+y*29);return z>.03&&y<.34?'#dfe6ec':s>.25?'#7c8895':'#bcc7d1'};
function owlGeo(fly){const L=fly?[ball(0,0,0,.11,.10,.24,back),ball(0,.03,.22,.1,.1,.09,()=>'#dfe6ec'),ball(0,-.01,-.27,.1,.02,.12,back)]:[ball(0,.2,0,.12,.2,.115,back),ball(0,.43,.02,.105,.1,.1,()=>'#dfe6ec'),ball(-.13,.2,-.02,.035,.17,.1,back,6),ball(.13,.2,-.02,.035,.17,.1,back,6)];
 const e=fly?[.05,.305]:[.46,.112];for(const s of [-1,1])L.push(ball(s*.04,e[0],e[1],.021,.021,.014,()=>'#e8a93c',6));
 if(fly)for(const s of [-1,1])L.push(paint(new T.BoxGeometry(.62,.018,.2,6,1,1).translate(s*.37,.02,.02),(x)=>Math.abs(x)>.56?'#6f7b88':'#b4c0cb'));return mergeGeometries(L)}
const night=t=>t<.235||t>.79;
export class Critters{
 constructor(parent,low){
  const m=new T.MeshStandardMaterial({vertexColors:true,roughness:.95}),f=new T.MeshStandardMaterial({vertexColors:true,roughness:.95});this.flap={value:0};
  f.onBeforeCompile=s=>{s.uniforms.uF=this.flap;s.vertexShader='uniform float uF;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n transformed.y+=abs(position.x)*sin(uF)*.55;')};f.customProgramCacheKey=()=>'owl55';
  const one=(g,mat,n,name)=>{const o=new T.InstancedMesh(g,mat,n);o.name=name;o.count=0;o.frustumCulled=false;o.castShadow=false;o.receiveShadow=true;parent.add(o);return o};
  this.hare=one(hareGeo(),m,low?10:18,'hares');this.perch=one(owlGeo(false),m,3,'owls');this.wing=one(owlGeo(true),f,2,'owlsfly');this.R=low?70:100;this.wildlife=new Wildlife(parent,low);this.sets=new Map();this.owls=new Map();
  this.M=new T.Matrix4();this.Q=new T.Quaternion();this.E=new T.Euler();this.P=new T.Vector3();this.S=new T.Vector3()
 }
 clear(){this.wildlife.clear();for(const m of [this.hare,this.perch,this.wing])m.count=0;this.list=[]}
 set(m,i,x,y,z,a,s=1,pitch=0){m.setMatrixAt(i,this.M.compose(this.P.set(x,y,z),this.Q.setFromEuler(this.E.set(pitch,a,0,'YXZ')),this.S.setScalar(s)))}
 // 附近最近的一隻活狼，兔子和鴞都看著牠
 danger(g,x,z){let b=null,d=75;for(const f of g.foes){if(!f.alive)continue;const e=Math.hypot(f.p.x-x,f.p.z-z);if(e<d){d=e;b=f.p}}return b}
 update(g,dt,x,z,poles){
  const t=g.time,R=this.R,a=Math.floor(x/WARREN),b=Math.floor(z/WARREN);let n=0;this.list=[];
  // 用跑的，遠遠就把牠們嚇走；用走的可以靠近一點
  const v=this.was&&dt>0?Math.hypot(x-this.was[0],z-this.was[1])/dt:0;this.was=[x,z];this.fast=(this.fast||0)+(Math.min(v,12)-(this.fast||0))*Math.min(1,dt*6);
  for(let i=a-1;i<=a+1;i++)for(let j=b-1;j<=b+1;j++){
   const q=warrenAt(i,j);if(!q)continue;const D=Math.hypot(q.x-x,q.z-z);if(D>R)continue;this.list.push(q);
   let s=this.sets.get(q.id);if(!s){s={run:0,gone:0,h:Array.from({length:q.n},(_,k)=>{const r=q.a+k*2.3,d=3.5+(k*37%5)*1.1;return {x:q.x+Math.cos(r)*d,z:q.z+Math.sin(r)*d,hx:q.x+Math.cos(r)*d,hz:q.z+Math.sin(r)*d,a:r*1.7,k}})};this.sets.set(q.id,s)}
   const w=this.danger(g,q.x,q.z),scare=this.fast>4?17:9;
   if(s.gone&&t>s.gone&&D>42){s.gone=0;for(const h of s.h){h.x=h.hx;h.z=h.hz;h.in=false}}
   for(const h of s.h){
    if(h.in||s.gone&&t>s.gone)continue;const dx=h.x-x,dz=h.z-z,d=Math.hypot(dx,dz);if(!s.run&&d<scare){s.run=t;s.gone=t+40}
    let hop=0,size=1,pitch=0;
    if(s.run){// 往洞口跑，左右拐，到了就鑽進去
     const ux=q.x-h.x,uz=q.z-h.z,u=Math.hypot(ux,uz);if(u<.5){h.in=true;continue}const side=Math.sin(t*5+h.k*2)*.7*smooth(1,4,u),vx=ux/u-uz/u*side,vz=uz/u+ux/u*side,sp=Math.min(u/dt,8.5)*dt/Math.hypot(vx,vz);h.x+=vx*sp;h.z+=vz*sp;h.a=Math.atan2(vx,vz);hop=Math.abs(Math.sin(t*13+h.k))*.22;pitch=Math.cos(t*13+h.k)*.25;size=clamp(u/.9,.35,1)
    }else if(w){const r=Math.atan2(w.x-h.x,w.z-h.z);h.a+=Math.atan2(Math.sin(r-h.a),Math.cos(r-h.a))*Math.min(1,dt*5);pitch=-.34;hop=.03}
    else{const c=(t*.21+h.k*.37+q.a)%1;if(c<.05){h.a+=dt*1.2;hop=Math.sin(c/.05*Math.PI)*.09}else pitch=c>.55?.16:0}
    if(n<this.hare.instanceMatrix.count)this.set(this.hare,n++,h.x,groundY(h.x,h.z)+hop-.01,h.z,h.a,size*(.92+h.k*.05),pitch)
   }
   if(s.run&&s.h.every(h=>h.in))s.run=0
  }
  this.hare.count=n;this.hare.instanceMatrix.needsUpdate=n>0;
  // 鴞停在路邊的燈桿上，十一根裡有一根；夜裡人一近就飛走，沒有聲音
  let p=0,w=0;const dark=night(g.W.tod);
  for(let i=0;i<poles.length;i+=11){const [u,v]=poles[i],d=Math.hypot(u-x,v-z);if(d>R)continue;let s=this.owls.get(i);if(!s)this.owls.set(i,s={off:0});
   if(s.off&&t-s.off>30&&d>45)s.off=0;if(!s.off&&d<(dark?13:5)){s.off=t;s.a=Math.atan2(u-x,v-z)+.5}
   const y=groundY(u,v)+3.26;if(!s.off){if(p<3){const k=this.danger(g,u,v),f=k?Math.atan2(k.x-u,k.z-v):Math.atan2(x-u,z-v);this.set(this.perch,p++,u,y,v,f)}continue}
   const e=t-s.off;if(e>7||w>1)continue;const l=e*7.5,A=s.a+Math.sin(e*.5)*.5,U=u+Math.sin(A)*l,V=v+Math.cos(A)*l;this.set(this.wing,w++,U,Math.max(y+1.2*Math.min(e,3)-.35*Math.sin(Math.min(1,e)*Math.PI),groundY(U,V)+2.4),V,A,clamp((7-e)*1.4,.01,1),0)
  }
  this.flap.value=t*9;this.perch.count=p;this.wing.count=w;this.perch.instanceMatrix.needsUpdate=p>0;this.wing.instanceMatrix.needsUpdate=w>0;
  this.wildlife.update(g,dt,x,z);
  if(this.sets.size>60)this.sets.clear()
 }
 // 走到洞口可以細看：腳印告訴你今天有沒有狼
 *inters(g,x,z){for(const q of this.list||[])if(Math.hypot(q.x-x,q.z-z)<5)yield {x:q.x,z:q.z,r:2.4,l:'細看兔子洞',f:()=>g.say([null,this.danger(g,q.x,q.z)?'洞口的腳印全是往裡的，沒有一條出來。兔子躲起來，附近就有獸群。':'洞口朝南，雪踩得很實。腳印出去十幾條，三十步內都折回來了。再遠，就是狼的地方。','兔子洞'])}}
}
