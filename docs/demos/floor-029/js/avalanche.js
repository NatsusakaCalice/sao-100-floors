import * as T from 'three';

// 與紅圈共用落點和倒數，碎塊在邊緣堆積，保持中心可見。
export function avalanche(root,env,low){
 const count=low?26:50,o=new T.Object3D();
 const field=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),
  new T.MeshStandardMaterial({roughness:.94,flatShading:true}),count);
 field.frustumCulled=false;field.visible=false;field.name='崩雪殘積';
 field.instanceMatrix.setUsage(T.DynamicDrawUsage);root.add(field);
 const pieces=Array.from({length:count},(_,i)=>{
  field.setColorAt(i,new T.Color([0xc7ddef,0x9ebfda,0xf2faff,0xbed4ea][i%4]));
  const angle=i*2.399963,r=.57+.38*((i*17%31)/31);
  return {x:Math.sin(angle)*r,z:Math.cos(angle)*r,size:.42+.11*(i%6),delay:(i%7)*.038}
 });
 let point=null,time=0;
 return {field,
  start(s){
   point={...s};time=-s.d;
   for(const p of pieces){
    p.X=s.x+p.x*s.r;p.Z=s.z+p.z*s.r;p.Y=env.floorY(p.X,p.Z)
   }
  },
  tick(dt){
   if(!point)return;
   time+=dt;
   if(time>=9){field.visible=false;point=null;return}
   field.visible=time>-.98;
   if(!field.visible)return;
   if(time>1+dt&&time<6)return;
   pieces.forEach((p,i)=>{
    const t=time-p.delay,u=Math.min(1,Math.max(0,1+t/.97));
    const air=1-u*u,spread=T.MathUtils.smoothstep(t,0,.65);
    const bounce=t>0&&t<.55?Math.sin(Math.PI*t/.55)*.57:0;
    const k=p.size*T.MathUtils.smoothstep(u,0,.22)*(1-T.MathUtils.smoothstep(time,6,9));
    o.position.set(p.X+p.x*(spread-1)*1.8+air*4,p.Y+air*(8+i%5)+bounce,p.Z+p.z*(spread-1)*1.8);
    o.rotation.set(i+air*4,2*i+spread,air*3);
    o.scale.set(k*1.32,k*(1-.51*spread),k);o.updateMatrix();field.setMatrixAt(i,o.matrix)
   });
   field.instanceMatrix.needsUpdate=true
  }
 }
}

// 每次落冰留下兩道低矮雪脊，僅保留最近四次，避免長時間戰鬥無限累積。
export function snowBanks(root,env,marks){
 const floor=env.floorY;
 const banks=new T.Group();root.add(banks);banks.name='積雪地形';
 const geo=new T.PlaneGeometry(6,6,24,24).rotateX(-Math.PI/2);
 const mat=new T.MeshStandardMaterial({color:0xcde7f7,roughness:.96,flatShading:true});
 const tiles=Array.from({length:8},()=>{
  const o=new T.Mesh(geo.clone(),mat);o.visible=false;banks.add(o);return o
 });
 geo.dispose();
 const list=Array.isArray(marks.drift)?marks.drift.filter(q=>Array.isArray(q)&&q.length===2&&q.every(n=>Number.isFinite(n)&&Math.abs(n)<260)).slice(-4):[];
 const rise=(x,z,a,b)=>.78*Math.max(0,1-((x-a)**2+(z-b)**2)/8.4)**2;
 env.floorY=(x,z)=>{
  let h=0;
  for(const [a,b] of list){
   if(Math.abs(z-b)>3||Math.abs(x-a)>7)continue;
   h=Math.max(h,rise(x,z,a-4,b),rise(x,z,a+4,b))
  }
  return floor(x,z)+h
 };
 function rebuild(){
  tiles.forEach((o,i)=>{
   const point=list[i>>1];o.visible=!!point;if(!point)return;
   const x=point[0]+(i%2?4:-4),z=point[1],p=o.geometry.attributes.position;
   o.position.set(x,0,z);
   for(let j=0;j<p.count;j++){
    const X=x+p.getX(j),Z=z+p.getZ(j),h=rise(X,Z,x,z);
    p.setY(j,floor(X,Z)+h+(h>0?.016:-.12))
   }
   p.needsUpdate=true;o.geometry.computeVertexNormals();o.geometry.computeBoundingSphere()
  })
 }
 rebuild();
 // 足印採固定容量，抬腳後沿雪坡法線排列。
 const tracks=new T.InstancedMesh(new T.BoxGeometry(.18,.014,.34),new T.MeshStandardMaterial({color:0x829fb8}),32);
 tracks.count=0;tracks.frustumCulled=false;banks.add(tracks);
 const pose=new T.Object3D();let next=0,last=null;
 return {tracks,walk(player){
  const {x,z}=player.p,step=player.h.stepSign;
  if(last===step)return;
  last=step;
  const dx=x+.14*step*Math.cos(player.yaw),dz=z-.14*step*Math.sin(player.yaw);
  const y=env.floorY(dx,dz);
  if(y-floor(dx,dz)<.09||Math.abs(player.p.y-y)>.38)return;
  const a=(env.floorY(dx+.06,dz)-env.floorY(dx-.06,dz))/.12;
  const b=(env.floorY(dx,dz+.06)-env.floorY(dx,dz-.06))/.12;
  pose.position.set(dx,y+.037,dz);
  pose.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),new T.Vector3(-a,1,-b).normalize());
  pose.rotateY(player.yaw);pose.updateMatrix();tracks.setMatrixAt(next,pose.matrix);
  next=(next+1)%32;tracks.count=Math.min(tracks.count+1,32);tracks.instanceMatrix.needsUpdate=true
 },land(p){
  const q=[Math.round(p.x*10)/10,Math.round(p.z*10)/10];
  if(list.some(a=>Math.hypot(a[0]-q[0],a[1]-q[1])<1))return;
  list.push(q);if(list.length>4){list.shift();next=0;tracks.count=0}marks.drift=list;rebuild()
 }}
}
