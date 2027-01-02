// MIT · AI-assisted · View selection for the R1 survey. Rendering only.
import * as T from '../floor-041/three.module.min.js';

// Morton order keeps neighbouring patches adjacent. Each face stays intact,
// including roads crossing a tile boundary. Keep a single static GPU index.
function spread(x){
 x=(x|(x<<8))&0x00ff00ff;
 x=(x|(x<<4))&0x0f0f0f0f;
 x=(x|(x<<2))&0x33333333;
 return (x|(x<<1))&0x55555555;
}
function surface(mesh){
 const g=mesh.geometry,xyz=g.attributes.position.array,src=g.index?.array;
 const count=src?.length??xyz.length/3;
 const tiles=new Map(),out=new Uint32Array(count);
 const point=new T.Vector3();
 function key(i){
  const a=3*(src?src[i]:i);
  return spread(Math.floor(xyz[a]/224)+32)|spread(Math.floor(xyz[a+2]/224)+32)<<1;
 }
 for(let i=0;i<count;i+=3){
  const k=key(i);
  let tile=tiles.get(k);
  if(!tile){
   tile={key:k,box:new T.Box3(),size:0};
   tiles.set(k,tile);
  }
  tile.size+=3;
  for(let j=i;j<i+3;j++)tile.box.expandByPoint(point.fromArray(xyz,3*(src?src[j]:j)));
 }
 const rows=[...tiles.values()].sort((a,b)=>a.key-b.key);
 let n=0;
 for(const row of rows){
  row.start=row.cursor=n;n+=row.size;
 }
 for(let i=0;i<count;i+=3){
  const row=tiles.get(key(i));
  for(let j=i;j<i+3;j++)out[row.cursor++]=src?src[j]:j;
 }
 g.setIndex(new T.BufferAttribute(out,1));
 mesh.material=[mesh.material];
 g.addGroup(0,count,0);
 return (frustum,camera,pixels,scale,trees,unchanged)=>{
  if(unchanged)return;
  g.clearGroups();
  let last;
  for(const row of rows){
   if(!frustum.intersectsBox(row.box))continue;
   // Drawing small gaps costs less than issuing separate calls per patch.
   if(last&&row.start-last.start-last.count<=18000)last.count=row.start+row.size-last.start;
   else{
    g.addGroup(row.start,row.size,0);
    last=g.groups.at(-1);
   }
  }
 };
}

// Retain canonical matrices and IDs for picking, the object catalogue and
// reflections. Only rewrite the visible prefix when a cell changes state.
function instances(mesh){
 const {instanceMatrix:pose,instanceColor:tint,geometry:g}=mesh;
 const matrices=pose.array.slice(),colors=tint.array.slice(),ids=new Uint32Array(mesh.count);
 mesh.userData.traceSource={matrices,colors,ids};
 pose.setUsage(T.DynamicDrawUsage);tint.setUsage(T.DynamicDrawUsage);
 mesh.computeBoundingSphere(); // full bounds must survive a turn or teleport
 g.computeBoundingBox();
 const chunks=new Map(),box=new T.Box3(),m=new T.Matrix4();
 const span=mesh.userData.owners.spans[0],flowers=['blossom','wisteria','crown'].includes(mesh.name);
 const townLod=mesh.userData.townLod;
 const foliage=flowers||['trees','grove','rush','lotus'].includes(span.id);
 const size=flowers?16:townLod?32:72;
 for(let i=0;i<mesh.count;i++){
  ids[i]=i;
  mesh.getMatrixAt(i,m);
  box.copy(g.boundingBox).applyMatrix4(m);
  // Keep house shells and small details in separate buckets. Otherwise
  // one tall building would keep every distant window frame in its cell.
  const width=Math.max(box.max.x-box.min.x,box.max.y-box.min.y,box.max.z-box.min.z);
  const bucket=width<1?0:width<2?1:width<4?2:width<7?3:4;
  const key=(Math.floor(m.elements[12]/size)*2048+Math.floor(m.elements[14]/size))*8+bucket;
  let cell=chunks.get(key);
  if(!cell){
   cell={box:new T.Box3(),ids:[],active:true,diameter:0};
   chunks.set(key,cell);
  }
  cell.box.union(box);
  cell.diameter=Math.max(cell.diameter,width);
  cell.ids.push(i);
 }
 const cells=[...chunks.values()];
 const world=new T.Box3(),identity=new T.Matrix4();
 function changed(attr,n){
  attr.clearUpdateRanges();
  attr.addUpdateRange(0,n*attr.itemSize);
  attr.needsUpdate=true;
 }
 const lastWorld=new T.Matrix4();
 return (view,camera,pixels,scale,trees,unchanged)=>{
  if(unchanged&&mesh.matrixWorld.equals(lastWorld))return;
  lastWorld.copy(mesh.matrixWorld);
  const fixed=mesh.matrixWorld.equals(identity);
  if(townLod){
   const chosen=[],limit=(mesh.userData.townVegetation?105:240)*scale;
   for(const cell of cells){
    const bounds=fixed?cell.box:world.copy(cell.box).applyMatrix4(mesh.matrixWorld);
    if(!view.intersectsBox(bounds))continue;
    for(const i of cell.ids){
     const at=16*i;
     const distance=Math.hypot(matrices[at+12]-camera.position.x,
      matrices[at+13]-camera.position.y,matrices[at+14]-camera.position.z);
     const detail=!camera.isPerspectiveCamera||distance<=limit;
     if(mesh.userData.townVegetation&&camera.isPerspectiveCamera&&distance>760*trees)continue;
     if(townLod==='forest'||(townLod==='detail')===detail)chosen.push(i);
    }
   }
   if(mesh.count===chosen.length&&chosen.every((i,j)=>ids[j]===i))return;
   chosen.forEach((i,n)=>{
    ids[n]=i;
    for(let j=0;j<16;j++)pose.array[16*n+j]=matrices[16*i+j];
    for(let j=0;j<3;j++)tint.array[3*n+j]=colors[3*i+j];
   });
   mesh.count=chosen.length;
   if(chosen.length){changed(pose,chosen.length);changed(tint,chosen.length)}
   return;
  }
  let dirty=false;
  for(const cell of cells){
   const bounds=fixed?cell.box:world.copy(cell.box).applyMatrix4(mesh.matrixWorld);
   let show=view.intersectsBox(bounds);
   if(show&&camera.isPerspectiveCamera){
    const reach=Math.max(140,cell.diameter*pixels*(foliage?trees:scale)*1.6);
    const range=mesh.name==='wisteria'?175:mesh.name==='blossom'?435:Infinity;
    show=bounds.distanceToPoint(camera.position)<=Math.min(reach,range);
   }
   if(cell.active!==show){dirty=true;cell.active=show}
  }
  if(!dirty)return;
  let n=0;
  for(const cell of cells)if(cell.active)for(const i of cell.ids){
   ids[n]=i;
   for(let j=0;j<16;j++)pose.array[n*16+j]=matrices[i*16+j];
   for(let j=0;j<3;j++)tint.array[n*3+j]=colors[i*3+j];
   n++;
  }
  mesh.count=n;
  if(n){changed(pose,n);changed(tint,n)}
 };
}

export function surveyVisibility(scene,quality){
 const passes=[],frustum=new T.Frustum(),matrix=new T.Matrix4();
 scene.traverse(mesh=>{
  if(!mesh.isMesh||!mesh.userData.owners||mesh.material.transparent||mesh.castShadow)return;
  if(mesh.isInstancedMesh){
   if(mesh.instanceColor&&(mesh.count>=350||mesh.userData.townLod||mesh.userData.owners.source==='terraces.js'))passes.push(instances(mesh));
  }else if(['地形與河床','路面與橋面'].includes(mesh.name))passes.push(surface(mesh));
 });
 // Three invokes this after updating both matrices and before it builds the
 // render list. A reflected camera or a jittered photo gets its own selection.
 const last=new T.Matrix4();
 let lastHeight,lastRange,lastTrees;
 scene.onBeforeRender=(_renderer,_scene,camera)=>{
  const {height,range,trees}=quality();
  matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
  const unchanged=lastHeight===height&&lastRange===range&&lastTrees===trees&&matrix.equals(last);
  if(!unchanged){
   lastHeight=height;lastRange=range;lastTrees=trees;
   last.copy(matrix);frustum.setFromProjectionMatrix(matrix);
  }
  const pixels=height*Math.abs(camera.projectionMatrix.elements[5])*.5;
  for(const select of passes)select(frustum,camera,pixels,range,trees,unchanged);
 };
}
