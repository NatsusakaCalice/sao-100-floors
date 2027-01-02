// MIT · AI-assisted · Local water-plane ray tracer. No native RT extension required.
import * as T from '../floor-041/three.module.min.js';

const span=64;
const kernel=size=>`
struct Node { low:vec4f, high:vec4f }
struct Face { a:vec4f, b:vec4f, c:vec4f, tint:vec4f }
struct Frame { origin:vec4f, eye:vec4f, sun:vec4f }
@group(0) @binding(0) var<storage,read> nodes:array<Node>;
@group(0) @binding(1) var<storage,read> faces:array<Face>;
@group(0) @binding(2) var<uniform> frame:Frame;
@group(0) @binding(3) var<storage,read_write> pixels:array<u32>;

// Depth-first linear BVH. A missed box skips its entire subtree.
fn trace(p:vec3f, d:vec3f, shadow:bool)->vec4f {
 var i=0u;
 var nearest=65.;
 var result=vec4f(0.);
 let inv=1./select(d,vec3f(.000001),abs(d)<vec3f(.000001));
 while(i<arrayLength(&nodes)){
  let n=nodes[i];
  let a=(n.low.xyz-p)*inv;
  let b=(n.high.xyz-p)*inv;
  let lo=min(a,b);
  let hi=max(a,b);
  if(max(max(lo.x,lo.y),max(lo.z,0.))>min(min(hi.x,hi.y),min(hi.z,nearest))){
   i=u32(n.low.w);
   continue;
  }
  i++;
  if(n.high.w<0.){continue;}
  let tri=faces[u32(n.high.w)];
  let h=cross(d,tri.c.xyz);
  let det=dot(tri.b.xyz,h);
  if(abs(det)<.000001){continue;}
  let s=p-tri.a.xyz;
  let u=dot(s,h)/det;
  if(u<0.||u>1.){continue;}
  let q=cross(s,tri.b.xyz);
  let v=dot(d,q)/det;
  let t=dot(tri.c.xyz,q)/det;
  if(v<0.||u+v>1.||t<.025||t>=nearest){continue;}
  if(shadow){return vec4f(1.);}
  nearest=t;
  let normal=normalize(cross(tri.b.xyz,tri.c.xyz));
  let light=.48+.82*max(0.,dot(normal,frame.sun.xyz));
  let tone=mix(vec3f(1.),vec3f(1.,.65,.37),frame.sun.w);
  result=vec4f(tri.tint.rgb*light*tone,1.);
 }
 return result;
}
@compute @workgroup_size(8,8)
fn main(@builtin(global_invocation_id) id:vec3u){
 let uv=(vec2f(id.xy)+.5)/${size}.;
 let p=frame.origin.xyz+vec3f(uv.x-.5,0.,uv.y-.5)*frame.origin.w;
 let ray=reflect(normalize(p-frame.eye.xyz),vec3f(0.,1.,0.));
 let hit=trace(p,ray,false);
 let shade=trace(p,frame.sun.xyz,true);
 // Two bits of independent coverage in alpha. Decode before filtering.
 pixels[id.x+id.y*${size}u]=pack4x8unorm(vec4f(hit.rgb,(hit.a+2.*shade.a)/3.));
}`;

// Use the unculled instance arrays so objects outside the screen still reflect.
function localMesh(scene,center){
 const items=[],vertices=[],matrix=new T.Matrix4(),local=new T.Matrix4();
 const sphere=new T.Sphere(),color=new T.Color();
 scene.updateMatrixWorld();
 scene.traverse(m=>{
  if(!m.isInstancedMesh||!m.instanceColor||m.material.transparent||m.userData.fine)return;
  const g=m.geometry,src=m.userData.traceSource;
  const matrices=src?.matrices||m.instanceMatrix.array,colors=src?.colors||m.instanceColor.array;
  const count=src?matrices.length/16:m.count;
  if(!g.boundingSphere)g.computeBoundingSphere();
  const total=(g.index||g.attributes.position).count;
  if(total>2400)return;
  for(let i=0;i<count;i++){
   local.fromArray(matrices,i*16);
   matrix.multiplyMatrices(m.matrixWorld,local);
   sphere.copy(g.boundingSphere).applyMatrix4(matrix);
   const r=sphere.radius,p=sphere.center;
   if(r<.13||p.y+r<center.y||p.y-r>center.y+55)continue;
   const distance=Math.hypot(p.x-center.x,p.z-center.z);
   if(distance>54+r)continue;
   items.push({g,total,distance,transform:matrix.clone(),tint:color.fromArray(colors,3*i).toArray()});
  }
 });
 items.sort((a,b)=>a.distance-b.distance);
 const points=[new T.Vector3(),new T.Vector3(),new T.Vector3()];
 for(const {g,total,transform,tint} of items){
  if(vertices.length+total/3>12000)break;
  for(let i=0;i<total;i+=3){
   points.forEach((v,k)=>v.fromBufferAttribute(g.attributes.position,g.index?g.index.getX(i+k):i+k).applyMatrix4(transform));
   const bounds=new T.Box3().setFromPoints(points);
   if(bounds.max.y<center.y)continue;
   const [a,b,c]=points;
   vertices.push({bounds,mid:bounds.getCenter(new T.Vector3()),data:[...a,0,...b.sub(a),0,...c.sub(a),0,...tint,1]});
  }
 }
 const nodes=[],faces=[];
 function split(list){
  const index=nodes.length,box=new T.Box3();
  for(const v of list)box.union(v.bounds);
  const leaf=list.length===1;
  nodes.push(...box.min,0,...box.max,leaf?faces.length/16:-1);
  if(leaf)faces.push(...list[0].data);
  else{
   const d=box.getSize(new T.Vector3());
   const axis=d.x>d.y&&d.x>d.z?'x':d.y>d.z?'y':'z';
   list.sort((a,b)=>a.mid[axis]-b.mid[axis]);
   const half=list.length>>1;
   split(list.slice(0,half));split(list.slice(half));
  }
  nodes[index+3]=nodes.length/8;
 }
 if(vertices.length)split(vertices);
 return [new Float32Array(nodes),new Float32Array(faces)];
}

export async function createRays(status,tier=1){
 const size=[128,256,384,512][tier],bytes=size*size*4;
 const interval=[150,100,100,125][tier];
 const adapter=await navigator.gpu?.requestAdapter({powerPreference:'high-performance'});
 if(!adapter)throw Error('WebGPU unavailable');
 const gpu=await adapter.requestDevice();
 let closed=false,busy=false,last=-Infinity,mood,bindings,empty=false;
 const buffers=[],eye=new T.Vector3(),center=new T.Vector3(),direction=new T.Vector3();
 const texture=new T.DataTexture(new Uint8Array(bytes),size,size);
 texture.needsUpdate=true;
 const region=new T.Vector4(0,0,0,0);
 function release(){
  closed=true;
  for(const b of buffers)b.destroy();
  texture.dispose();gpu.destroy();
 }
 function fail(){
  if(closed)return;
  region.w=0;release();status('裝置不可用，已回到 WebGL2',true);
 }
 gpu.lost.then(fail);
 gpu.onuncapturederror=fail;
 try{
  const module=gpu.createShaderModule({code:kernel(size)});
  const pipeline=await gpu.createComputePipelineAsync({layout:'auto',compute:{module,entryPoint:'main'}});
  const U=GPUBufferUsage;
  function alloc(i,length,usage){
   buffers[i]?.destroy();
   return buffers[i]=gpu.createBuffer({size:length,usage});
  }
  const params=alloc(2,48,U.UNIFORM|U.COPY_DST);
  const output=alloc(3,bytes,U.STORAGE|U.COPY_SRC);
  const read=alloc(4,bytes,U.MAP_READ|U.COPY_DST);
  async function update(scene,camera,levelAt,sun,dusk,now){
   if(closed||busy||now-last<interval)return;
   last=now;
   const p=camera.position;
   camera.getWorldDirection(direction);
   let y;
   for(const d of [6,12,20,28,0]){
    y=levelAt(p.x+direction.x*d,p.z+direction.z*d);
    if(y!==undefined&&p.y>y&&p.y-y<45)break;
   }
   if(y===undefined||p.y<=y||p.y-y>=45){
    region.w=0;status('已啟用 · 請靠近水平水面');return;
   }
   const rebuild=(!bindings&&!empty)||center.y!==y||Math.hypot(p.x-center.x,p.z-center.z)>13;
   if(!rebuild&&region.w&&eye.distanceToSquared(p)<.01&&mood===dusk)return;
   busy=true;
   try{
    if(rebuild){
     region.w=0;
     // Keep texel locations fixed across BVH refreshes.
     center.set(Math.round(p.x/4)*4,y,Math.round(p.z/4)*4);
     const arrays=localMesh(scene,center);
     empty=!arrays[0].length;
     bindings=null;
     if(!empty){
      arrays.forEach((a,i)=>gpu.queue.writeBuffer(alloc(i,a.byteLength,U.STORAGE|U.COPY_DST),0,a));
      bindings=gpu.createBindGroup({layout:pipeline.getBindGroupLayout(0),
       entries:buffers.slice(0,4).map((buffer,binding)=>({binding,resource:{buffer}}))});
     }
    }
    if(empty){status('此處無近岸模型');return;}
    eye.copy(p);mood=dusk;
    const light=sun.position.clone().sub(sun.target.position).normalize();
    gpu.queue.writeBuffer(params,0,new Float32Array([...center,span,...eye,0,...light,Number(dusk)]));
    const commands=gpu.createCommandEncoder(),pass=commands.beginComputePass();
    pass.setPipeline(pipeline);pass.setBindGroup(0,bindings);pass.dispatchWorkgroups(size/8,size/8);pass.end();
    commands.copyBufferToBuffer(output,0,read,0,bytes);
    gpu.queue.submit([commands.finish()]);
    await read.mapAsync(GPUMapMode.READ);
    if(closed)return;
    texture.image.data.set(new Uint8Array(read.getMappedRange()));
    read.unmap();texture.needsUpdate=true;
    region.set(...center,span);
    status('追蹤中 · '+size+' × '+size+' · 反射與遮光');
   }catch{fail()}finally{busy=false}
  }
  return {texture,region,update,dispose:release};
 }catch(error){release();throw error}
}
