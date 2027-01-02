import * as T from 'three';
const hues=[0xffcc63,0x91edff,0x56caff,0xff895c,0xd0efff,0xd0a1ff,0xff93d4,0xffdb87,0x78ffe6,0xffaa68];

// 方向與 crossing.skill 共用。扇形需包含兩側，直線需包含起點與終點。
export function outline(c,count){
 const points=[],sin=Math.sin(c.a),cos=Math.cos(c.a);
 function put(x,z,angle){
  points.push({x:c.x+x*cos+z*sin,z:c.z+z*cos-x*sin,a:c.a+angle})
 }
 for(let j=0;j<count;j++){
  const u=j/count;
  if(c.w){
   const side=Math.floor(u*8),t=u*8-side;
   if(side<3)put(-c.w,(side+t)*c.r/3,0);
   else if(side===3)put(c.w*(2*t-1),c.r,0);
   else if(side<7)put(c.w,(7-side-t)*c.r/3,0);
   else put(c.w*(1-2*t),0,0)
  }else{
   let b=(u*2-1)*Math.PI,l=c.r;
   if(c.ang){
    b=c.ang*T.MathUtils.clamp((u-.5)*4,-1,1);
    l*=Math.min(1,u*4,(1-u)*4)
   }
   put(Math.sin(b)*l,Math.cos(b)*l,b)
  }
 }
 return points
}
export function warning(g,c,id){
 const pts=outline(c,g.q.low?40:72);
 for(const p of pts)p.y=g.env.floorY(p.x,p.z)+.14;
 const mat=new T.MeshBasicMaterial({color:hues[id],transparent:true,depthWrite:false});
 const shape=new T.ConeGeometry(1,1,4);shape.rotateX(Math.PI/2);
 const mesh=new T.InstancedMesh(shape,mat,pts.length),o=new T.Object3D();
 mesh.frustumCulled=false;mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
 g.scene.add(mesh);
 function update(){
  const t=1-c.left/c.d,accent=t>.76;
  mat.opacity=.64+.35*t;mat.color.setHex(accent?0xff5938:hues[id]);
  pts.forEach((p,j)=>{
   const wave=.5+.5*Math.cos(j*Math.PI/2-t*Math.PI*6);
   o.position.set(p.x,p.y+.09*t,p.z);
   o.rotation.y=p.a;
   o.scale.set(.13+.08*t,.09+wave*.18+t*.19,.38+.3*wave);
   o.updateMatrix();mesh.setMatrixAt(j,o.matrix)
  });
  mesh.instanceMatrix.needsUpdate=true
 }
 update();
 return {update,dispose(){mesh.removeFromParent();mesh.dispose();shape.dispose();mat.dispose()}}
}
