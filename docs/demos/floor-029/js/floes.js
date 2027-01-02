import * as T from 'three';
export function collide(a,b){
 const x=b.x-a.x,z=b.z-a.z,d=Math.hypot(x,z),gap=a.r+b.r-d;
 if(gap<=0)return false;
 const nx=d?x/d:1,nz=d?z/d:0;
 const push=Math.max(0,(a.vx-b.vx)*nx+(a.vz-b.vz)*nz)*.72;
 a.x-=nx*gap*.5;a.z-=nz*gap*.5;b.x+=nx*gap*.5;b.z+=nz*gap*.5;
 a.vx-=nx*push;a.vz-=nz*push;b.vx+=nx*push;b.vz+=nz*push;
 return true
}
export function floeField(base,g){
 const geo=new T.CylinderGeometry(.86,1,.43,7);
 const mat=new T.MeshStandardMaterial({roughness:.42,flatShading:true});
 const mesh=new T.InstancedMesh(geo,mat,18),o=new T.Object3D();
 mesh.name='浮冰群';mesh.userData.contacts=0;mesh.frustumCulled=false;
 mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);base.add(mesh);
 const pieces=Array.from({length:18},(_,i)=>{
  const a=i*2.4,r=2.45+(i%4)*.57,X=Math.sin(a)*r,Z=Math.cos(a)*r;
  mesh.setColorAt(i,new T.Color([0xc8edff,0x70c7ef,0xecfcff][i%3]));
  return {x:X,z:Z,X,Z,vx:0,vz:0,r:.38+i%3*.095,a}
 });
 let cooldown=0;
 return (t,time,dt,P)=>{
  const x=P.x-base.position.x,z=P.z-base.position.z;
  const near=x*x+z*z<64;
  const steps=Math.min(6,Math.ceil(dt*60)),h=Math.min(dt,.1)/Math.max(1,steps);
  const k=.52+.48*t;
  cooldown-=dt;
  for(let n=0;n<steps;n++){
   for(const p of pieces){
    const dx=p.x-x,dz=p.z-z,d=Math.hypot(dx,dz);
    p.vx+=h*((p.X-p.x)*1.4+Math.sin(time+p.a)*.55-p.vx*1.22);
    p.vz+=h*((p.Z-p.z)*1.4+Math.cos(time*.86+p.a)*.5-p.vz*1.22);
    if(t>.8&&near&&d<p.r+.46){
     const nx=d?dx/d:1,nz=d?dz/d:0;
     p.x=x+nx*(p.r+.46);p.z=z+nz*(p.r+.46);
     p.vx=nx*1.62;p.vz=nz*1.62;
     if(cooldown<=0){
      cooldown=.38;mesh.userData.contacts++;
      const q=new T.Vector3(P.x,base.position.y+.07,P.z);
      g.fx?.ring(q,1.35,'#9eefff',.55);g.snd?.play('icegrain',q,.34)
     }
    }
    p.x+=h*p.vx;p.z+=h*p.vz
   }
   if(t>.8)for(let i=0;i<18;i++)for(let j=0;j<i;j++)collide(pieces[i],pieces[j])
  }
  pieces.forEach((p,i)=>{
   o.position.set(p.x,.045+.042*Math.sin(time*2+p.a),p.z);
   o.scale.set(p.r*k,.54*k,p.r*.84*k);
   o.rotation.set(.07*Math.cos(time+p.a)+p.vz*.09,p.a+.13*Math.sin(time+p.a),-.12*p.vx);
   o.updateMatrix();mesh.setMatrixAt(i,o.matrix)
  });
  mesh.instanceMatrix.needsUpdate=true
 }
}

// 大浮冰保留在斷索西側。支撐面和可見冰面使用同一高度。
export function raft(base,env,g){
 const root=new T.Group(),x=base.position.x-7,z=base.position.z;
 root.visible=false;root.name='承重冰盤';root.position.set(-7,0,0);base.add(root);
 const layer=(r,h,y,color)=>{
  const ice=new T.Mesh(new T.CylinderGeometry(r,r+.08,h,10),new T.MeshStandardMaterial({color,flatShading:true}));
  ice.position.y=y;root.add(ice)
 };
 layer(2.34,.26,-.21,0x4186ac);layer(2.27,.09,-.045,0xc6f6ff);
 const seam=new T.Mesh(new T.RingGeometry(1.89,1.94,10),new T.MeshBasicMaterial({color:0x68bfda}));
 seam.rotation.x=-Math.PI/2;seam.position.y=.006;root.add(seam);
 const facets=new T.InstancedMesh(new T.OctahedronGeometry(1),new T.MeshStandardMaterial({color:0xe6faff,flatShading:true}),20);
 const facet=new T.Object3D();
 for(let i=0;i<20;i++){
  const a=i*Math.PI/10;
  facet.position.set(Math.sin(a)*2.09,.015,Math.cos(a)*2.09);
  facet.rotation.set(0,a,.12*Math.sin(i));facet.scale.set(.38,.045+i%4*.02,.14);facet.updateMatrix();
  facets.setMatrixAt(i,facet.matrix)
 }
 root.add(facets);
 const floor=env.floorY,onIce=env.onIce;
 let weight=0,on=false,active=false,sx=0,sz=0;
 const supports=(X,Z)=>active&&Math.hypot(X-x,Z-z)<2.18;
 env.floorY=(X,Z)=>supports(X,Z)?root.position.y+sx*(X-x)+sz*(Z-z):floor(X,Z);
 env.onIce=(X,Z)=>!supports(X,Z)&&onIce(X,Z);
 return (t,time,dt,p)=>{
  active=t>.8;root.visible=active;
  const hero=supports(p.x,p.z),q=g.ally?.on&&g.ally.cd<=0?g.ally.p:null;
  const friend=q&&supports(q.x,q.z),next=!!(hero||friend),k=1-Math.exp(-6*dt);
  const n=Number(hero)+Number(!!friend);
  const mx=((hero?p.x-x:0)+(friend?q.x-x:0))/Math.max(1,n);
  const mz=((hero?p.z-z:0)+(friend?q.z-z:0))/Math.max(1,n);
  sx+=(-mx*.022-sx)*k;sz+=(-mz*.022-sz)*k;
  root.rotation.set(-Math.atan(sz),0,Math.atan(sx));
  weight+=((n===2?1.32:n)-weight)*k;
  root.position.y=.31+.031*Math.sin(time*1.7)-.15*weight;
  if(next!==on){
   const pos=new T.Vector3(x,.08,z);
   g.fx?.ring(pos,3.65,'#a6efff',.8);g.snd?.play('creak',pos,.38);on=next
  }
 }
}
