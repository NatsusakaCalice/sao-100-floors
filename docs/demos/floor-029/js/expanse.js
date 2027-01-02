// 八區之間的雪原：一張直徑 7.2 公里、走得到任何一區的地。
// 做法學自 SAO 100 Floors 第 15 層的圓盤地形（MIT，SAO 100 Floors Contributors）：近處格子細、遠處格子粗，只畫鏡頭看得到的那幾塊。
// 第 15 層把高度放在貼圖裡一次畫完；這裡的地形全由公式算，不必下載資料，所以改成一塊一塊現算、算好留著。岩雪著色沿用本層遠山的那一份。
import * as T from 'three';
import {FLOOR_R,WALK_R,LAKE,REACH_R,STEP,CELL,PACK,regions,stops,roads,road,landH,groundY,slopeAt,outside,nearest,dress,packAt,oreAt,fromStop,prepare} from './land.js';
import {Forest} from './flora.js';
import {Kit,mat4} from './build.js';
import {bench,jobs,progress,mechanism,workPoints} from './workshops.js';
import {buildStop,SOLID} from './waystops.js';
import {Critters} from './critters.js';
import {Colliders,clamp,lerp,smooth} from './util.js';
import {crag} from './mount.js';
import {seas} from './routes.js';
import {MAT} from './data.js';
import {goals,plan} from './wayfind.js';
const SIZE=7680,DEEP=7,N=16,TAU=Math.PI*2;
const edge=(x,z)=>Math.hypot(x-LAKE.x,z-LAKE.z);
// 看得到的高度。八區和湖區裡面有自己的地，壓低一點讓位
export function faceH(x,z){const h=landH(x,z),e=edge(x,z);if(e<402)return h-2.2*(1-smooth(386,402,e));if(e<1000)return h;for(const q of regions){const d=Math.hypot(x-q.x,z-q.z);if(d<250)return h-1.8*(1-smooth(241,250,d))}return h}
export class Expanse{
 constructor(g){
  prepare((x,z)=>g.W.bare(x,z));
  this.g=g;this.low=g.q.low;this.FAR=this.low?2000:g.q.high?3200:2700;this.K=this.low?1.3:g.q.high?2.3:1.8;
  this.group=new T.Group();this.group.name='expanse';this.group.visible=false;g.scene.add(this.group);
  this.props=new T.Group();this.props.name='wilds';this.props.visible=false;g.scene.add(this.props);
  this.work=progress();this.devices=new Map();this.nodes=new Map();this.queue=[];this.c=new T.Vector3();this.o={x:0,y:0,z:0};this.at=null;this.on=false;this.col=new Colliders(8);this.col.ground=groundY;this.seen={};this.took={};this.ores=[];this.packs=new Map();this.stopM=new Map();this.stat={nodes:0,built:0};
  this.mat=this.material();
  this.arrows=new Map(stops.map(s=>[s.id,roads().filter(({way})=>way.p.some(p=>Math.hypot(p[0]-s.x,p[1]-s.z)<3)).flatMap(({line})=>{let b=0,d=1e9;line.forEach((p,i)=>{const e=Math.hypot(p[0]-s.x,p[2]-s.z);if(e<d){d=e;b=i}});return [-3,3].map(k=>line[clamp(b+k,0,line.length-1)]).filter(p=>Math.hypot(p[0]-s.x,p[2]-s.z)>9).map(p=>Math.atan2(p[0]-s.x,p[2]-s.z))})]));
  // 燈桿：每 46 公尺一支，左右輪流
  this.kit();this.poles=[];for(const {line} of roads()){let left=20,side=1;for(let i=1;i<line.length;i++){const a=line[i-1],b=line[i],l=Math.hypot(b[0]-a[0],b[2]-a[2]);if(l<.01)continue;for(;left<l;left+=46){const t=left/l,x=a[0]+(b[0]-a[0])*t,z=a[2]+(b[2]-a[2])*t,nx=(b[2]-a[2])/l,nz=-(b[0]-a[0])/l;side=-side;if(edge(x,z)>404&&!stops.some(s=>Math.hypot(s.x-x,s.z-z)<15))this.poles.push([x+nx*side*4.6,z+nz*side*4.6,Math.atan2(-nx*side,-nz*side)])}left-=l}}
 }
 material(){
  const W=this.g.W,m=new T.MeshStandardMaterial({roughness:.95});m.userData.noGI=true;
  m.onBeforeCompile=s=>{crag(s,W.noise);
   s.vertexShader='attribute float trail;varying float vT;\n'+s.vertexShader.replace('hAt=position;','hAt=position;vT=trail;');
   s.fragmentShader='varying float vT;\n'+s.fragmentShader.replace('diffuseColor.rgb=c;',`float eye=length(vViewPosition),near_=1.-smoothstep(16.,70.,eye);
        float drift_=texture2D(uN,hAt.xz*vec2(.021,.034)).r*2.1+texture2D(uN,hAt.xz*vec2(.085,.16)+.2).a*.42; c=mix(c,c*mix(.90,1.07,smoothstep(.75,1.75,drift_)),near_*(1.-bare));
        vec4 foot_=texture2D(uN,hAt.xz*vec2(.72,.9)+.15); float pack=smoothstep(.16,.62,vT+.34*(texture2D(uN,hAt.xz*.13).r-.5)); c=mix(c,mix(vec3(.47,.51,.57),vec3(.69,.75,.83),smoothstep(.35,.7,foot_.a)),pack*.86);
        float gl=texture2D(uN,hAt.xz*.9).b,g2=texture2D(uN,hAt.xz*2.3).b; c+=step(.985,gl)*step(.6,g2)*(1.-bare)*.9*(1.-smoothstep(3.,24.,eye)); diffuseColor.rgb=c;`)
    .replace('normal=normalize(normal+.62*(viewMatrix*vec4(tilt,0.)).xyz); }',`normal=normalize(normal+.62*(viewMatrix*vec4(tilt,0.)).xyz); float ey=1.-smoothstep(8.,46.,length(vViewPosition)); vec2 q_=hAt.xz; vec2 dn=vec2(texture2D(uN,q_*vec2(.085,.16)+.2).a-texture2D(uN,(q_+vec2(.5,0.))*vec2(.085,.16)+.2).a,texture2D(uN,q_*vec2(.085,.16)+.2).a-texture2D(uN,(q_+vec2(0.,.5))*vec2(.085,.16)+.2).a)*1.6+(vec2(texture2D(uN,q_*.9).a,texture2D(uN,q_*.9+.31).a)-.5)*(.16+.5*vT); normal=normalize(normal+(viewMatrix*vec4(dn.x,0.,dn.y,0.)).xyz*ey); }`)
  };m.customProgramCacheKey=()=>'expanse55';return m
 }
 // ── 地形 ──
 build(id,l,i,j){
  const size=SIZE/2**l,s=size/N,x0=-SIZE/2+i*size,z0=-SIZE/2+j*size,M=N+3,H=new Float32Array(M*M);
  for(let b=0;b<M;b++)for(let a=0;a<M;a++)H[b*M+a]=faceH(x0+(a-1)*s,z0+(b-1)*s);
  const R=N+1,cnt=R*R+4*R,pos=new Float32Array(cnt*3),nor=new Float32Array(cnt*3),tr=new Float32Array(cnt),idx=[];let lo=1e9,hi=-1e9;
  const put=(k,a,b,drop)=>{const x=x0+a*s,z=z0+b*s,c=(b+1)*M+a+1,y=H[c]-drop,nx=(H[c-1]-H[c+1])/(2*s),nz=(H[c-M]-H[c+M])/(2*s),q=1/Math.hypot(nx,1,nz);pos.set([x,y,z],k*3);nor.set([nx*q,q,nz*q],k*3);if(!drop){lo=Math.min(lo,y);hi=Math.max(hi,y)}tr[k]=s>16?0:1-smooth(1.8,5.4+s*.25,road(x,z).d)};
  for(let b=0;b<R;b++)for(let a=0;a<R;a++)put(b*R+a,a,b,0);
  for(let b=0;b<N;b++)for(let a=0;a<N;a++){const k=b*R+a;idx.push(k,k+R,k+1,k+1,k+R,k+R+1)}
  // 邊緣往下折一圈，粗細兩塊相接才不會漏光
  let k=R*R;const drop=2+s*.55,side=(f,flip)=>{const at=k;for(let t=0;t<R;t++)put(k++,...f(t),drop);for(let t=0;t<N;t++){const [a,b]=f(t),[c,d]=f(t+1),p=b*R+a,q=d*R+c,u=at+t,v=u+1;flip?idx.push(p,q,u,u,q,v):idx.push(p,u,q,q,u,v)}};
  side(t=>[t,0],false);side(t=>[t,N],true);side(t=>[0,t],true);side(t=>[N,t],false);
  const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(pos,3));g.setAttribute('normal',new T.BufferAttribute(nor,3));g.setAttribute('trail',new T.BufferAttribute(tr,1));g.setIndex(idx);
  g.boundingBox=new T.Box3(new T.Vector3(x0,lo-drop,z0),new T.Vector3(x0+size,hi,z0+size));g.boundingSphere=g.boundingBox.getBoundingSphere(new T.Sphere());
  const m=new T.Mesh(g,this.mat);m.receiveShadow=true;m.visible=false;m.name='snowfield';this.group.add(m);const n={m,l,x:x0+size/2,z:z0+size/2,size,used:this.tickN||0};this.nodes.set(id,n);this.stat.built++;return n
 }
 skip(x,z,h){const far=h*Math.SQRT2;if(edge(x,z)+far<386||Math.hypot(x,z)-far>FLOOR_R+40)return true;const r=regions[this.inner];return !!r&&Math.hypot(x-r.x,z-r.z)+far<236}
 // 該畫哪幾塊：夠近就往下分，四塊小的都備妥才換掉大的
 choose(l,i,j,show){
  const size=SIZE/2**l,x=-SIZE/2+(i+.5)*size,z=-SIZE/2+(j+.5)*size,h=size/2;if(this.skip(x,z,h))return true;
  const d=Math.hypot(Math.max(0,Math.abs(this.c.x-x)-h),Math.max(0,Math.abs(this.c.z-z)-h));if(d>this.far)return true;
  const id=l*1e6+i*1000+j,wantSplit=l<3||l<DEEP&&d<size*this.k;
  if(wantSplit){let ready=true;const kids=[[0,0],[1,0],[0,1],[1,1]];if(l>=3)for(const [a,b] of kids){const ci=i*2+a,cj=j*2+b,cs=size/2,cx=-SIZE/2+(ci+.5)*cs,cz=-SIZE/2+(cj+.5)*cs;if(this.skip(cx,cz,cs/2))continue;const cd=Math.hypot(Math.max(0,Math.abs(this.c.x-cx)-cs/2),Math.max(0,Math.abs(this.c.z-cz)-cs/2));if(cd>this.far)continue;const cid=(l+1)*1e6+ci*1000+cj;if(!this.nodes.has(cid)){ready=false;this.queue.push([cd,cid,l+1,ci,cj])}}
   if(ready||l<3){for(const [a,b] of kids)this.choose(l+1,i*2+a,j*2+b,show);return true}}
  const n=this.nodes.get(id);if(n){n.used=this.tickN;show.add(n);return true}this.queue.push([d-1e4,id,l,i,j]);return false
 }
 terrain(budget){
  const r=regions[this.g.crossing.i];
  // 山口看得到湖區、區裡面東西多，外面的地就畫粗一點、近一點
  this.k=this.low&&edge(this.c.x,this.c.z)<640?1.05:this.K;this.far=this.FAR;if(r){const u=smooth(150,240,Math.hypot(this.c.x-r.x,this.c.z-r.z));this.k=lerp(this.low?.9:1.2,this.k,u);this.far=lerp(this.low?950:1500,this.FAR,u)}
  this.queue.length=0;const show=new Set();this.choose(0,0,0,show);
  for(const n of this.nodes.values())n.m.visible=show.has(n);this.stat.nodes=show.size;
  this.queue.sort((a,b)=>a[0]-b[0]);const t=performance.now();let made=0;for(const [,id,l,i,j] of this.queue){if(this.nodes.has(id))continue;this.build(id,l,i,j);if(++made>=budget||performance.now()-t>(this.low?5:7)&&budget<99)break}
  this.pending=this.queue.length; // 補完一輪還要再看一次，底下可能還有更細的
  if(this.nodes.size>260){const old=[...this.nodes].filter(([,n])=>n.used<this.tickN-240).sort((a,b)=>a[1].used-b[1].used).slice(0,40);for(const [id,n] of old){n.m.removeFromParent();n.m.geometry.dispose();this.nodes.delete(id)}}
 }
 // ── 物件 ──
 kit(){
  if(this.pole)return;const W=this.g.W,low=this.low,k=new Kit();
  k.cyl('wood',.13,.10,3.5,mat4(0,1.6,0),'#5a4a3e',7);k.beam('wood',[0,3.1,0],[0,3.25,.9],.09,.1,'#5a4a3e');k.box('iron',.3,.05,.3,mat4(0,2.98,.86),'#4c5866');k.box('glow',.2,.3,.2,mat4(0,2.78,.86),'#ffc67a');k.box('cloth',.05,.34,.6,mat4(.09,2.5,0),'#a2362c');
  const one=k.build(W.mats),cap=low?26:60;this.pole=one.children.map(m=>{const o=new T.InstancedMesh(m.geometry,m.material,cap);o.castShadow=false;o.receiveShadow=true;o.frustumCulled=false;o.count=0;this.props.add(o);return o});
  const g=new T.DodecahedronGeometry(1,low?0:1),p=g.attributes.position,c=[];for(let i=0;i<p.count;i++){const y=p.getY(i),s=1+.24*Math.sin(p.getX(i)*5+p.getZ(i)*7);p.setXYZ(i,p.getX(i)*s,y*.72,p.getZ(i)*s)}g.computeVertexNormals();for(let i=0;i<p.count;i++){const n=g.attributes.normal.getY(i)>.35;c.push(...(n?[.80,.86,.93]:[.27,.30,.36]))}g.setAttribute('color',new T.Float32BufferAttribute(c,3));
  const rm=new T.MeshStandardMaterial({vertexColors:true,roughness:.92});this.rock=new T.InstancedMesh(g,rm,low?110:320);this.rock.receiveShadow=true;this.rock.castShadow=false;this.rock.frustumCulled=false;this.rock.count=0;this.props.add(this.rock);
  const og=new T.OctahedronGeometry(.5);this.ore=new T.InstancedMesh(og,new T.MeshStandardMaterial({roughness:.3,metalness:.2,emissive:'#4aa9c9',emissiveIntensity:.35}),48);this.ore.count=0;this.ore.frustumCulled=false;this.props.add(this.ore);this.critters=new Critters(this.props,low);
  // 樹：沿用霜針林的那一套，名單換成眼前這一帶
  this.cap=low?520:1300;this.list=Array.from({length:this.cap},()=>[0,-900,0,.01,0,0]);this.woods=new Forest(this.props,this.list,this.g.A.glb.winter.scene,W.tex,W.su.uT,{near:low?16:48,full:low?3:12});this.g.shade?.collect(this.props);
  // 升船塔和繫船柱：離開湖區之後留一個剪影，在哪裡都認得方向
  const s=this.sky=new T.Group(),sk=new Kit(),ir='#4f5864';sk.at(mat4(0,0,-150),k=>{for(let i=0;i<12;i++){const a=(i+.5)/12*TAU;k.box('iron',2.4,345,2.9,mat4(Math.sin(a)*28.2,174,Math.cos(a)*28.2,0,a),ir)}for(let j=1;j<13;j++)k.add('iron',new T.TorusGeometry(28.2,1.1,4,24),mat4(0,j*27,0,Math.PI/2),'#5d6773');k.cyl('iron',13,13,345,mat4(0,174,0),'#39424d',10,true)});sk.cyl('iron',12,12,380,mat4(70,196,-372),ir,14,true);sk.cyl('iron',150,150,2.5,mat4(0,379,-150),'#353d47',28);
  s.add(sk.build({iron:new T.MeshStandardMaterial({vertexColors:true,roughness:.7,metalness:.25})},{cast:false}));s.visible=false;this.group.add(s);
  // 外緣的鋼肋
  const rib=new T.BoxGeometry(16,210,20),L=72,w=TAU*(FLOOR_R-22)/L;this.ribs=new T.InstancedMesh(rib,new T.MeshStandardMaterial({color:'#4a525e',roughness:.6,metalness:.4}),L*2);const M=new T.Matrix4(),Q=new T.Quaternion(),U=new T.Vector3(0,1,0);for(let i=0;i<L;i++){const a=i/L*TAU,b=a+Math.PI/L,r=FLOOR_R-22;M.compose(new T.Vector3(Math.sin(a)*r,90,Math.cos(a)*r),Q.setFromAxisAngle(U,a),new T.Vector3(1,1,1));this.ribs.setMatrixAt(i,M);M.compose(new T.Vector3(Math.sin(b)*r,128,Math.cos(b)*r),Q.setFromAxisAngle(U,b),new T.Vector3(w/16,.05,.5));this.ribs.setMatrixAt(L+i,M)}this.ribs.computeBoundingSphere();this.ribs.name='ribs';this.group.add(this.ribs)
 }
 refill(x,z){
  this.kit();const o=this.o,R=this.low?210:380,out={trees:[],rocks:[]},a=Math.floor((x-R)/CELL),b=Math.floor((x+R)/CELL),c=Math.floor((z-R)/CELL),d=Math.floor((z+R)/CELL);
  for(let i=a;i<=b;i++)for(let j=c;j<=d;j++){if(((i+.5)*CELL-x)**2+((j+.5)*CELL-z)**2>R*R)continue;dress(i,j,out)}
  const near=(p)=>(p[0]-x)**2+(p[2]-z)**2;if(out.trees.length>this.cap)out.trees.sort((p,q)=>near(p)-near(q));
  const W=this.woods,ip=W.far.geometry.attributes.ip,ik=W.ik,n=Math.min(this.cap,out.trees.length);for(let i=0;i<this.cap;i++){const t=this.list[i],s=out.trees[i];if(i<n){t[0]=s[0]-o.x;t[1]=s[1]-o.y;t[2]=s[2]-o.z;t[3]=s[3];t[4]=s[4];t[5]=s[5]}else{t[0]=0;t[1]=-900;t[2]=0;t[3]=.01}ip.array.set([t[0],t[1],t[2],t[3]],i*4);ik[i*3]=t[5];ik[i*3+1]=(t[4]*7|0)%2;ik[i*3+2]=1}ip.needsUpdate=true;W.far.geometry.instanceCount=n;W.pick=[];W.last.set(1e9,0,0);
  const M=new T.Matrix4(),Q=new T.Quaternion(),E=new T.Euler(),P=new T.Vector3(),S=new T.Vector3();out.rocks.sort((p,q)=>near(p)-near(q));const rn=Math.min(out.rocks.length,this.rock.instanceMatrix.count);for(let i=0;i<rn;i++){const [u,y,v,s,r]=out.rocks[i];this.rock.setMatrixAt(i,M.compose(P.set(u-o.x,y+s*.15-o.y,v-o.z),Q.setFromEuler(E.set(r*.1,r,0)),S.set(s,s*.9,s*1.15)))}this.rock.count=rn;this.rock.instanceMatrix.needsUpdate=true;
  const cap=this.pole[0].instanceMatrix.count,L=this.poles.filter(p=>(p[0]-x)**2+(p[1]-z)**2<(this.low?170:300)**2).sort((p,q)=>(p[0]-x)**2+(p[1]-z)**2-(q[0]-x)**2-(q[1]-z)**2).slice(0,cap);L.forEach(([u,v,r],i)=>{M.compose(P.set(u-o.x,groundY(u,v)-.1-o.y,v-o.z),Q.setFromAxisAngle(new T.Vector3(0,1,0),r),S.set(1,1,1));for(const m of this.pole)m.setMatrixAt(i,M)});for(const m of this.pole){m.count=L.length;m.instanceMatrix.needsUpdate=true}
  // 碰撞只算身邊的
  const col=this.col=new Colliders(8);col.ground=groundY;for(const t of out.trees)if(near(t)<8100)col.circle(t[0],t[2],.42).thin=true;for(const r of out.rocks)if(r[3]>.8&&near(r)<8100)col.circle(r[0],r[2],r[3]*.9,r[3]*.9,r[1]);for(const [u,v] of L)col.circle(u,v,.16).thin=true;for(const s of stops)if(Math.hypot(s.bx-x,s.bz-z)<120){
   if(jobs[s.id])col.box(...fromStop(s,0,3.6),2.8,1,s.a,1.1);
   for(const [u,v,r] of SOLID)col.circle(...fromStop(s,u,v),r);
   if(['w3','w4','w6'].includes(s.id))for(const u of [-9,9])
    for(const z of [-4,-10])col.box(...fromStop(s,u,z),5.4,4.6,s.a,8);
  }
  // 夜裡的燈光池
  const B=this.g.W;this.base??=B.lamps;B.lamps=this.on&&!this.o.x&&!this.o.z?this.base.concat(L.slice(0,14).map(([u,v,r])=>({x:u+Math.sin(r)*.86,y:groundY(u,v)+2.6,z:v+Math.cos(r)*.86,i:11,r:15})),stops.filter(s=>Math.hypot(s.x-x,s.z-z)<90).map(s=>{const [u,v]=fromStop(s,2.6,-.6);return {x:u,y:s.y+1.5,z:v,i:16,r:17,c:'#ff9a4a'}})):this.base;B.nearest=null;
  this.at={x,z};this.fillN=(this.fillN||0)+1
 }
 showStops(x,z){
  const o=this.o,R=this.low?240:420;
  for(const s of stops){
   const d=Math.hypot(s.x-x,s.z-z);
   let m=this.stopM.get(s.id);
   if(!m&&d<R){
    m=new T.Group();m.rotation.y=s.a;this.props.add(m);this.stopM.set(s.id,m);
   }
   if(!m)continue;
   m.visible=d<R+40;
   if(!m.visible)continue;
   m.position.set(s.bx-o.x,s.y-o.y-.06,s.bz-o.z);
   // 只在穿越兩道門檻時換模型，避免沿邊走時閃爍。
   const far=!!jobs[s.id]&&d>(this.low?30:60)+(m.userData.far===false?4:0);
   if(m.userData.far===far)continue;
   const key=far?'distant':'close';
   if(!m.userData[key]){
    const kit=buildStop(Kit,s,(this.arrows.get(s.id)||[]).map(a=>a-s.a),far);
    if(!far)bench(kit,s.id);
    const view=kit.build(this.g.W.mats,{cast:!this.low&&!far});
    if(!far&&jobs[s.id]){
     const device=mechanism(this.g.W.mats,s.id);
     view.add(device.m,device.badge);this.devices.set(s.id,device)
    }
    m.userData[key]=view;m.add(view);this.g.gi?.attach(view)
   }
   for(const child of m.children)child.visible=child===m.userData[key];
   m.userData.far=far;
  }
 }
 // 載入時先畫過一格，走到山口才不用臨時準備
 rehearse(on,x=8,z=300){if(on){this.c.set(x,0,z);for(let n=0;n<14;n++){this.terrain(400);if(this.pending<=0)break}this.refill(8,430);this.showStops(70,740)}this.group.visible=this.props.visible=on;this.sky.visible=on;if(!on){this.at=null;this.on=this.ready=false}}
 // 換了座標原點（走進、走出一區）：東西照原樣移過去，人感覺不到
 frame(x=0,y=0,z=0){if(this.o.x===x&&this.o.z===z&&this.o.y===y)return;this.o={x,y,z};this.group.position.set(-x,-y,-z);this.at=null;this.group.updateMatrixWorld()}
 // 這一格要不要畫雪原：在湖區裡面不畫，走到山口才開始備料
 near(x,z){const e=edge(x,z);return e>LAKE.r-4||e>300&&road(x,z).d<90}
 // 湖區、遠山和天幕跟著換：走遠了湖區整個收起來，只留兩根鋼柱的剪影
 stage(far,out){const W=this.g.W,m=this.mount??=W.g.children.find(o=>o.name==='mount')||{position:{}};m.position.y=out?-2.6:0;if(this.g.place==='field'&&W.g.visible===far){W.g.visible=!far;this.g.shade.dirty=true}if(this.sky)this.sky.visible=far;const C=this.g.camera,f=out?3400:1500;if(C.far!==f){C.far=f;C.updateProjectionMatrix()}W.firm?.mesh.scale.setScalar(out?3.5:1)}
 // 精細以外的畫質：人在山口時，湖邊的小東西已經看不出來，先收起來
 small(out){
  if(this.g.q.high||!!this.away===out)return;
  if(out){const W=this.g.W,P=this.g.p.p,S=new T.Sphere(),B=new T.Box3(),L=[];for(const o of W.g.children)o.name==='batches'?L.push(...o.children):L.push(o);this.away=L.filter(o=>{if(!o.visible||/^(terrain|mount|rock|treeShadow)$|^still/.test(o.name))return false;B.setFromObject(o,false).getBoundingSphere(S);return S.radius>0&&S.radius<300&&S.center.distanceTo(P)-S.radius>110});for(const o of this.away)o.visible=false}
  else{for(const o of this.away)o.visible=true;this.away=null}
  this.g.shade.dirty=true
 }
 hide(){if(!this.on&&!this.group.visible)return;this.on=this.ready=false;this.group.visible=this.props.visible=false;this.stage(false,false);this.small(false);if(this.base){this.g.W.lamps=this.base;this.g.W.nearest=null}this.at=null}
 tick(dt){
  const g=this.g,P=g.p.p,o=this.o,x=P.x+o.x,z=P.z+o.z,reach=g.place==='reach',pit=reach&&g.crossing.i===6&&Math.hypot(P.x,P.z)<190;
  this.tickN=(this.tickN||0)+1;
  if(g.mode==='title'||g.place!=='field'&&!reach||reach&&(g.crossing.below||!g.crossing.scene?.home)||pit||!reach&&!this.near(x,z)){this.hide();return}
  this.inner=reach?g.crossing.i:g.crossing.ghost?.ready?g.crossing.ghost.i:-1;
  this.c.set(x,0,z);const first=this.warped||!this.on&&(reach||edge(x,z)>LAKE.r-4);this.on=true;this.warped=false;if(first)this.ready=true;
  const moved=!this.seenAt||Math.hypot(this.seenAt.x-x,this.seenAt.z-z)>5;if(first||moved||this.pending>0||this.was!==this.inner){this.was=this.inner;this.seenAt={x,z};this.terrain(first?400:this.low?1:2);if(first)for(let n=0;n<14&&this.pending>0;n++)this.terrain(400)}if(this.pending<=0)this.ready=true;
  if(reach||!outside(x,z))this.critters?.clear();
  // 從鎮上走到山口之前先在背後備好，齊了才換上
  if(!this.ready)return;
  this.group.visible=this.props.visible=true;this.stage(reach||edge(x,z)>640,true);{const e=edge(x,z);if(!reach&&(e>408||e<396))this.small(e>408)}
  if(!this.at||Math.hypot(this.at.x-x,this.at.z-z)>(this.low?34:42)){this.refill(x,z);this.showStops(x,z)}
  for(const [id,d] of this.devices)if(this.stopM.get(id).userData.close.visible&&this.stopM.get(id).visible)d.update(this.work[id],dt,this.g.q.high?g.time:0);
  this.woods.update(g.camera.position,false,g.camera,g.W.shR+28);if(this.woods.ver!==this.wv){this.wv=this.woods.ver;g.shade.dirty=true}
 }
 // ── 活物和採集 ──
 life(dt,x,z){
  const g=this.g;if(!outside(x,z))return;if(this.critters&&g.mode!=='menu')this.critters.update(g,dt,x,z,this.poles);const a=Math.floor(x/PACK),b=Math.floor(z/PACK);
  if(g.mode==='play'&&!g.p.dead)for(let i=a-1;i<=a+1;i++)for(let j=b-1;j<=b+1;j++){const q=packAt(i,j);if(!q)continue;const d=Math.hypot(q.x-x,q.z-z),s=this.packs.get(q.id);
   if(!s?.up&&d<78&&d>20&&!(s?.cd>g.playT)){const up={q,up:true,left:q.n,cd:0};this.packs.set(q.id,up);for(let n=0;n<q.n;n++){const r=n/q.n*TAU+i,f=g.spawn(q.t,q.x+Math.cos(r)*3*(q.n>1),q.z+Math.sin(r)*3*(q.n>1));f.wild=up;f.D={...f.D,lv:f.D.lv+Math.min(5,q.q)};f.max=f.hp=Math.round(f.max*(1+q.q*.1));f.mats.forEach(m=>m.color?.lerp(new T.Color(seas[q.q][11]),.12))}}}
  for(const s of this.packs.values())if(s.up){const d=Math.hypot(s.q.x-x,s.q.z-z);const alive=g.foes.filter(f=>f.wild===s&&f.alive);if(!alive.length){s.up=false;s.cd=g.playT+180}else if(d>118){alive.forEach(f=>f.dispose());s.up=false}}
  // 採集點：三種素材都在野外長出來，採完等一陣子
  if(this.oreN!==this.fillN){this.oreN=this.fillN;this.ores=[];for(let i=a-2;i<=a+2;i++)for(let j=b-2;j<=b+2;j++){const q=oreAt(i,j);if(q&&Math.hypot(q.x-x,q.z-z)<330)this.ores.push(q)}}
  const M=new T.Matrix4(),col=new T.Color();let n=0;for(const q of this.ores){if(this.took[q.id]>g.playT||n>=46)continue;M.makeRotationY(q.x);const y=groundY(q.x,q.z);M.setPosition(q.x,y+.5,q.z);this.ore.setMatrixAt(n,M);this.ore.setColorAt(n++,col.set({resin:'#d9a05a',wire:'#d98a5a',salt:'#8fd6f0'}[q.m]))}this.ore.count=n;this.ore.instanceMatrix.needsUpdate=true;if(this.ore.instanceColor)this.ore.instanceColor.needsUpdate=true
 }
 *inters(){
  const g=this.g,P=g.p.p;if(!outside(P.x,P.z))return;
  yield* workPoints(g,stops,P.x,P.z);
  if(this.critters)yield* this.critters.inters(g,P.x,P.z);
  for(const s of stops)if(Math.hypot(s.x-P.x,s.z-P.z)<30){const [a,b]=fromStop(s,2.6,1.1),[c,d]=fromStop(s,-4.6,-.4);yield {x:a,z:b,r:2.6,l:'在'+s.zh+'烤火',f:()=>this.rest(s)};yield {x:c,z:d,r:2.6,l:'細看'+s.zh,f:()=>{this.found(s);g.say([null,s.text,s.zh])}}}
  for(const q of this.ores||[])if(!(this.took[q.id]>g.playT)&&Math.hypot(q.x-P.x,q.z-P.z)<4)yield {x:q.x,z:q.z,r:2.4,l:'採集'+MAT[q.m],f:()=>{this.took[q.id]=g.playT+600;g.p.mat[q.m]+=2;g.ui.gain2(MAT[q.m],2);g.snd.play('get');g.save()}}
 }
 rest(s){const g=this.g;this.found(s);g.p.heal(1);g.p.st=100;g.snd.play('quest');g.ui.toast('手腳暖了，體力全滿。倒下的話會回到這裡',4);g.save()}
 found(s){if(this.seen[s.id])return;const g=this.g,[m,n]=s.gift;this.seen[s.id]=1;g.p.mat[m]+=n;g.p.gain(2200,120);g.ui.gain2(MAT[m],n);const c=Object.keys(this.seen).length;g.ui.toast(c===stops.length?'十九處路站都走到了。整層的路，你比畫圖的人還熟':'路站　'+s.zh+'　'+c+' / '+stops.length,4);if(c===stops.length)g.p.gain(24000,1500);g.save()}
 // 現在在哪：路站、路名，離開路就是雪原
 place(x,z){const s=stops.find(s=>Math.hypot(s.x-x,s.z-z)<26);if(s)return {id:s.id,zh:s.zh,en:s.en,safe:true};const q=road(x,z);if(q.d<26&&q.way)for(const r of regions){const d=Math.hypot(r.x-x,r.z-z);if(d>244&&d<330&&seas[r.i])return {id:'gate'+r.i,zh:seas[r.i][1]+'山口',en:seas[r.i][2]+' Pass'}}
  if(q.d<26&&q.way)return {id:q.way.id,zh:q.way.zh,en:q.way.en};return {id:'wild',zh:'雪原',en:'The Open Snow'}}
 safe(x,z){return stops.some(s=>Math.hypot(s.x-x,s.z-z)<18||Math.hypot(s.bx-x,s.bz-z)<17)}
 // 倒下之後回到哪：最近、去過的路站；都沒去過就回湖區的出口
 back(x,z){const L=stops.filter(s=>this.seen[s.id]).map(s=>[s.x,s.z]);L.push([8,290],[-300,-22],[320,66],[-20,-372]);L.sort((a,b)=>Math.hypot(a[0]-x,a[1]-z)-Math.hypot(b[0]-x,b[1]-z));const [u,v]=L[0];return [u,v,Math.atan2(x-u,z-v)]}
 // ── 指路 ──  選一個地方，光柱就沿著路往前亮一段
 head(id){const g=this.g,q=goals().find(a=>a.id===id);this.route=q?plan(q):null;this.goal=q?{...q,zh:q.zh||seas[q.sea][1]}:null;this.leadT=0;this.step=null;if(q){g.crossing.s.track='';g.voyage.track='';if(g.tales)g.tales.track=''}g.ui.quest(g)}
 target(){
  const g=this.g,q=this.goal;if(!q)return null;const o=this.o,x=g.p.p.x+o.x,z=g.p.p.z+o.z;if(g.place==='reach'&&!g.crossing.scene?.home)return null;
  if(q.kind==='region'?Math.hypot(q.x-x,q.z-z)<238:q.kind==='lake'?Math.hypot(x,z-138)<62:Math.hypot(q.x-x,q.z-z)<24){const n=q.zh;this.head('');g.ui.toast('到了　'+n,3);return null}
  if(!this.step||g.time>this.leadT||Math.hypot(this.step.x-x,this.step.z-z)<14){this.step=this.route.lead(x,z);this.leadT=g.time+.6}
  const s=this.step;return s?{x:s.x-o.x,z:s.z-o.z,name:'往'+q.zh+'　還有 '+(s.left>950?(s.left/1000).toFixed(1)+' 公里':Math.round(s.left/10)*10+' 公尺')}:null
 }
 // 寫進跨層共用存檔：看過雲帆商隊的空橇、找到第 28 層上來的石階、十四處路站都到過
 flags(){const S=this.seen;return {flag_f029_caravan_sled_seen:!!S.w8,flag_f029_stairs_from_below_found:!!S.stair28,flag_f029_waystations_all_visited:stops.every(q=>q.id==='stair28'||Number(q.id.slice(1))>14||S[q.id])}}
 dump(){return {work:{...this.work},seen:Object.keys(this.seen),...(this.goal?{go:this.goal.id}:{})}}
 restore(s){this.work=progress(s?.work);this.seen={};if(Array.isArray(s?.seen))for(const id of s.seen)if(stops.some(q=>q.id===id))this.seen[id]=1;this.took={};this.packs.clear();this.head(typeof s?.go==='string'?s.go:'')}
}
export {outside,groundY,slopeAt,WALK_R,regions,nearest};
