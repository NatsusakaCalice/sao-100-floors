import {ravenSite,dockBoard} from './raven.js';
import {avalanche} from './avalanche.js';
import {transit} from './transit.js';
import {stations,refuge} from './stations.js';
import {quays} from './quays.js';
import {outlands} from './outlands.js';
import {IceField,iceMaterial} from './ice.js';
import {terrain} from './swell.js';
import * as T from 'three';
import {Colliders,rng} from './util.js';
import {seas,charts,radius,distance} from './routes.js';
import {regions,gates,groundY,slopeAt,WALK_R} from './land.js';
export {terrain};
// 一次做完；走路靠近時改用 reachSteps，一格做一段
export function buildReach(g,i){const s=reachSteps(g,i);let r;while(!(r=s.next()).done);return r.value}
export function* reachSteps(g,i){
 const home=regions[i]||null; // 纜站在塔頂，四周沒有雪原
 const rand=rng(484+i),root=new T.Group(),floorY=(x,z)=>terrain(i,x,z),col=new Colliders(9);
 const env={floorY,col,onIce:()=>false,ice:null,surf:()=>i===6||i===7?'stone':i===2?'ice':'snow',bound(p,ox,oz){
  const r=Math.hypot(p.x,p.z);if(r<=radius-3)return;
  if(!home||ox==null){if(r>radius){p.x*=radius/r;p.z*=radius/r}return}
  if(slopeAt(p.x+home.x,p.z+home.z)>1.15&&groundY(p.x+home.x,p.z+home.z)>groundY(ox+home.x,oz+home.z)+.002){p.x=ox;p.z=oz}
 }};
 // 圈外的高度跟雪原同一份，人才走得出去
 if(home)env.floorY=(x,z)=>Math.hypot(x,z)<radius-1?floorY(x,z):groundY(x+home.x,z+home.z)-home.y;
 const marks=charts[i],accent=seas[i][11],wood=0x583f33,iron=0x324655,snow=0xe3f3ff,lamp=0xffba51;
 const stone=[0x8297a6,0x567486,0x6693ba,0x4d677f,0x76bad2,0x6470a1,0x483f66,0x8792a0][i];
 const batches=new Map(),geo={b:new T.BoxGeometry(),p:new T.ConeGeometry(.5,1,7),c:new T.CylinderGeometry(.5,.5,1,10),r:new T.DodecahedronGeometry(.5),j:new T.OctahedronGeometry(.5)};
 const mat=[new T.MeshStandardMaterial({roughness:.82}),new T.MeshBasicMaterial(),new T.MeshStandardMaterial({roughness:.21,metalness:.25})];
 const tmp=new T.Object3D(),color=new T.Color(),near=[];
 function put(k,c,x,y,z,w,h,d,ry=0,rz=0,m=0,rx=0){
  const key=k+m;
  if(!batches.has(key))batches.set(key,{k,m,L:[]});
  batches.get(key).L.push([x,y,z,w,h,d,ry,rz,rx,c]);
 }
 const box=(...a)=>put('b',...a);
 const clear=(x,z,r)=>!marks.some(p=>distance({x,z},p)<r+3)&&Math.abs(x)>r+5&&Math.abs(z)>r+4;
 const land=new T.PlaneGeometry(550,550,154,154).rotateX(-Math.PI/2),p=land.attributes.position,cs=[],edgeC=new T.Color();
 for(let n=0;n<p.count;n++){
  const x=p.getX(n),z=p.getZ(n),y=floorY(x,z),rim=Math.hypot(x,z),out=home?Math.min(1,Math.max(0,(rim-214)/32)):0;if(n%4000===3999)yield;
  p.setY(n,home&&rim>249?y-Math.min(9,(rim-249)*.8):y);
  let path=Math.min(Math.abs(x),Math.abs(z),Math.abs(Math.hypot(x,z)-133));
  color.set([0xd6e5e7,0xc1d5d7,0x75b4d0,0xa1bdc6,0xb2def3,0x909cc8,0x596280,0xbabac4][i])
   .lerp(new T.Color(stone),.12+.12*Math.sin(x*.28+z*.13)+rand()*.12)
   .lerp(new T.Color(i===2?0xdafcff:0x88796b),Math.max(0,1-path/5)*.72);
  if(out)color.lerp(edgeC.setRGB(.66,.73,.85),out).lerp(edgeC.setRGB(.60,.65,.73),out*Math.max(0,1-path/5)*.8);
  cs.push(color.r,color.g,color.b)
 }
 land.setAttribute('color',new T.Float32BufferAttribute(cs,3));land.computeVertexNormals();
 if(i===2){
  env.onIce=()=>true;
  const thick=(x,z)=>[
   Math.abs(x)<6||z>94||marks.some(m=>Math.hypot(x-m.x,z-m.z)<6)?.94:
   .53+.31*Math.sin(x*.085+Math.sin(z*.12))+.15*Math.cos(z*.15),0],rows=[];
  for(let j=0;j<256;j++){if(j%32===31)yield;for(let k=0;k<256;k++)rows.push(thick(-275+(k+.5)/256*550,-275+(j+.5)/256*550)[0])}
  let at=0;env.ice=new IceField({ox:-275,oz:-275,size:550,res:256,fn:()=>[rows[at++],0]});
  // 沉殿的斷柱露出冰層
  for(let side of [-1,1])for(let n=0;n<10;n++){
   const x=side*27,z=48-n*14,h=4+3*Math.cos(n);
   if(!clear(x,z,4))continue;
   put('c',stone,x,h/2-1,z,3,h+2,3,0,.18*side);col.circle(x,z,2);
   put('c',iron,x-.18*side*h,h,z,3.8,.44,3.8,0,.18*side)
  }
 }
 const ground=new T.Mesh(land,i===2?iceMaterial(env.ice,g.W?.noise):new T.MeshStandardMaterial({vertexColors:true,roughness:.83}));ground.receiveShadow=true;root.add(ground);
 const trees=[],ships=[],villages=[];
 function fir(x,z,h){
  trees.push([x,floorY(x,z)-.15,z,h,rand(),Math.floor(rand()*4)]);col.circle(x,z,.43)
 }
 function house(x,z,s=1){
  villages.push([x,floorY(x,z)-.25,z,s]);col.box(x,z,7.4*s,5.5*s,0,12)
 }
 function spire(x,z,h,w){
  if(i===4&&x>=-4-w&&x<=60+w&&Math.abs(z+112)<5+w){rand();rand();return}
  const y=floorY(x,z);put('j',accent,x,y+.26*h,z,w,h,w,rand()*6,(rand()-.5)*.39,2);
  put('j',0xc1efff,x+w*.18,y+.23*h,z,w*.47,h*.85,w*.58,1,.14,2);col.circle(x,z,w*.42)
 }
 // 不規則山脊，岩坡與積雪共用頂點
 for(let layer=0;layer<2;layer++){
  const v=[],c=[],idx=[];
  for(let n=0;n<240;n++){
   const a=n*Math.PI/120,h=36+layer*45+17*Math.sin(a*9)+12*Math.sin(a*21)+rand()*22;
   for(let j=0;j<4;j++){
    const r=253+layer*38+j*11+rand()*9,b=a+.014*j;
    v.push(Math.sin(b)*r,j===0?-6:h*[0,.41,.69+rand()*.18,1][j],Math.cos(b)*r);
    color.set(j===3?snow:j===2?0xadc6d4:stone).multiplyScalar(.54+rand()*.42);
    c.push(color.r,color.g,color.b);
    if(j){let k=n*4+j,l=(k+4)%960;idx.push(k-1,k,l,l,l-1,k-1)}
   }
  }
  if(home)continue; // 外面已經是真的山，這一圈布景只剩塔頂用得到
  const ridge=new T.BufferGeometry();ridge.setAttribute('position',new T.Float32BufferAttribute(v,3));ridge.setAttribute('color',new T.Float32BufferAttribute(c,3));ridge.setIndex(idx);ridge.computeVertexNormals();
  root.add(new T.Mesh(ridge,new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,flatShading:true})))
 }
 yield;
 for(let n=0;n<1080;n++){
  const x=rand()*500-250,z=rand()*500-250,r=Math.hypot(x,z);
  if(Math.abs(x)<25&&z>88&&z<160||r>245||!clear(x,z,2)||Math.abs(r-133)<5)continue;
  const y=floorY(x,z);
  if(i===1||i===5&&n%2===0||i===0&&n%4===0)fir(x,z,4+rand()*10);
  else if((i===4||i===6)&&n%3===0)spire(x,z,4+rand()*18,1+rand()*4);
  else {
   const s=.35+rand()*1.65;if(i===4&&x>0&&x<63&&Math.abs(z+112)<7)continue;put('r',stone,x,y-.14,z,s,.69*s,s*1.34,n);
   put('r',snow,x,y+.17*s,z,s*.83,.36*s,s*1.22,n)
  }
 }
 for(let n=0;n<(i===0||i===5?55:8);n++){
  let x=(n%2?1:-1)*(43+(n%6)*13),z=169-Math.floor(n/6)*17;
  if(clear(x,z,6))house(x,z,.86+rand()*.41)
 }
 yield;
 // 分區地標
 if(i===0||i===3){
  for(let n=0;n<5;n++){
   let x=(n%2?1:-1)*(65+n*20),z=-82+n*38;
   if(marks.some(m=>Math.abs(x-m.x)<10&&Math.abs(z-m.z)<18))x+=Math.sign(x)*23;
   if(marks.some(m=>Math.abs(x-m.x)<10&&Math.abs(z-m.z)<18))continue;
   const y=floorY(x,z);
   ships.push([x,y,z,n]);col.box(x,z,11,26)
  }
 }
 if(i===2||i===4){
  for(let n=0;n<42;n++){
   let x=(n%2?1:-1)*(68+rand()*32),z=76-n*5;
   if(clear(x,z,9))spire(x,z,14+rand()*45,6+rand()*10)
  }
  for(let n=0;n<20;n++){const x=rand()*290-145,z=rand()*320-160;for(let k=0;k<7;k++)box(0x326381,x+k*2,floorY(x+k*2,z+k)+.055,z+k,3,.1,.19,-.45+rand()*.25)}
 }
 if(i===6){
  // 多層礦廊，東西側留出繞行通道
  for(let n=-3;n<=3;n++)for(let m=-4;m<=4;m++){
   const x=n*42,z=m*42,y=floorY(x,z);
   if(clear(x,z,14)){box(stone,x,y+4,z,4,17,25);col.box(x,z,4,25)}
   put('p',stone,x,y+28,z,88,23,88,0,Math.PI);
   put('p',accent,x,y+18,z,5,15,5,0,Math.PI,2)
  }
 }
 if(i===7||i===0){
  for(let n=0;n<12;n++){
   const a=n*Math.PI/6,x=42*Math.sin(a),z=-109+42*Math.cos(a),y=floorY(x,z),h=i===7?72:23;
   if(clear(x,z,6)){put('c',stone,x,y+h/2-1,z,8,h+2,8);col.circle(x,z,4);put('p',iron,x,y+h+6,z,12,15,12)}
   box(iron,x,y+h*.7,z,1,18,.45,a);box(accent,x,y+h*.7,z,5,16,.4,a)
  }
  for(let r of [24,32,40]){const ring=new T.Mesh(new T.TorusGeometry(r,.69,6,72),new T.MeshStandardMaterial({color:accent,metalness:.62}));ring.position.set(0,i===7?55:24,-109);ring.rotation.x=1.5;root.add(ring)}
 }
 if(i===1||i===5)for(let n=0;n<9;n++){const x=(n%2?1:-1)*(57+n*9),z=-76-n*8;if(clear(x,z,6))house(x,z,.84)}
 if(i===4)for(let a=-1;a<=1;a+=2)for(let n=0;n<8;n++)spire(23*a+n*a*2,-75+n,47+n*3,9);
 // 極光幕
 let glow;
 if(i===5){
  const v=[],c=[],ix=[];
  for(let j=0;j<=120;j++){
   const x=(j-60)*5,y=56+16*Math.sin(j*.12)+7*Math.sin(j*.34),z=-168+45*Math.cos(j*.14);
   v.push(x,y,z,x,y+64,z);c.push(.22,1,.78,.37,.16,.7);
   const k=j*2;if(j)ix.push(k-2,k-1,k,k-1,k+1,k)
  }
  const b=new T.BufferGeometry();b.setAttribute('position',new T.Float32BufferAttribute(v,3));b.setAttribute('color',new T.Float32BufferAttribute(c,3));b.setIndex(ix);
  glow=new T.Mesh(b,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,transparent:true,opacity:.44,blending:T.AdditiveBlending,fog:false,depthWrite:false}));root.add(glow)
 }
 for(const m of marks){
  const {x,z,kind}=m,y=floorY(x,z);
  if(kind==='foe')continue;
  if(kind==='box'||kind==='ore'){
   const group=new T.Group();group.position.set(x,y,z);
   const part=(shape,tint,a,b,c,h,rz=0)=>{
    const o=new T.Mesh(geo[shape],new T.MeshStandardMaterial({color:tint,metalness:.33,roughness:.44}));
    o.scale.set(a,b,c);o.position.y=h;o.rotation.z=rz;group.add(o);return o
   };
   if(kind==='box'){part('b',wood,1.35,.81,.84,.42);part('b',0xe5ae50,1.43,.17,.95,.74);part('b',iron,.23,1,.92,.51)}
   else for(let n=-1;n<=1;n++)part('j',n?accent:0xe0faff,.58,n?1.5:2,.65,.69,n*.68).position.x=-n*.28;
   root.add(group);near.push([m,group]);continue
  }
  const c=kind==='chief'?0xff7149:kind==='story'?0xffd265:kind==='port'?0x45f1ff:accent;
  if(kind==='chief'||kind==='story')continue;
  if(kind==='port'){put('c',iron,x,y+.02,z,3,.05,3);put('c',0x344956,x,y+.055,z,2.8,.03,2.8);
    for(let n=0;n<24;n++){const a=n*Math.PI/12;box(n%3?0xc6a167:c,x+1.25*Math.sin(a),y+.078,z+1.25*Math.cos(a),.24,.02,n%3?.05:.26,a,0,1)};continue}
  if(kind!=='npc'&&!g.W?.mats){
   put('c',iron,x,y+.24,z,2,.48,2);
   for(let sign of [-1,1]){box(wood,x+sign*1.16,y+1.8,z,.22,4,.26);box(c,x+sign*1.16,y+3.82,z,.35,.54,.38,0,0,1)}
   box(iron,x,y+3.46,z,2.7,.25,.42)
  }
  put('j',c,x,y+(kind==='npc'?2.42:2.9),z,...(kind==='npc'?[.26,.44,.26]:[.4,.68,.4]),0,0,1)
 }
 yield;
 for(const {k,m,L} of batches.values()){
  const o=new T.InstancedMesh(geo[k],mat[m],L.length);
  L.forEach(([x,y,z,w,h,d,a,b,f,c],n)=>{tmp.position.set(x,y,z);tmp.scale.set(w,h,d);tmp.rotation.set(f,a,b);tmp.updateMatrix();o.setMatrixAt(n,tmp.matrix);o.setColorAt(n,color.set(c))});
  o.receiveShadow=true;o.castShadow=!g.q.low&&m!==1;o.computeBoundingSphere();root.add(o)
 }
 if(g.W?.mats&&i!==2){
  const snow=g.W.mats.snow;
  ground.material.onBeforeCompile=s=>{snow.onBeforeCompile(s);s.vertexShader=s.vertexShader.replace('sAt=(modelMatrix*vec4(position,1.)).xyz;','sAt=position;')}; // 座標原點換了，雪面的花紋也不跳
  ground.material.userData.noGI=true; // 本鎮雪材質已包含間接光，首領生成時不可重複注入。
  ground.material.customProgramCacheKey=()=>'reachSnow55'
 }
 yield;
 const {shared,forest,showVillage,ambient}=yield* quays(g,i,root,env,marks,trees,ships,villages);
 yield;
 const sites=stations(g,i,root,env,marks,shared);
 yield;
 outlands(g,i,root,env,shared);yield;
 const lane=i===4?refuge(root,env):null;
 const ride=transit(g,i,root,env,shared);yield;
 g.scene.add(root);
 return {home,board:i===0||i===3?dockBoard(root,env,i):null,trail:i===3?ravenSite(root,env):null,snowfall:i===4?avalanche(root,env,g.q.low):null,lane,ride,root,sites,env,near,glow,forest,showVillage,ambient,get clock(){return ground.material.userData.t},dispose(){
  env.ice?.tex.dispose();
  root.removeFromParent();const resources=new Set([...Object.values(geo),...mat]);
  root.traverse(o=>{if(o.geometry)resources.add(o.geometry);if(o.material&&!shared.has(o.material))resources.add(o.material);if(o.isInstancedMesh)o.dispose()});
  for(const o of resources)o.dispose()
 }}
}
