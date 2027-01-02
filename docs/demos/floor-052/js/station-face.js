// 第 52 層八驛角色限定：從眼睛實際 UV 錨點雕刻，不碰眼球、骨架、權重及原始 GLB。
// 以原始平滑法線加上變形前後的法線差，保留原有接縫與皮膚明暗。
import * as T from 'three';
const cache = new WeakMap();
export const faceProfile=(station,slot)=>{
 const n=station*3+slot, f=k=>Math.sin((n+1)*k);
 return {jaw:.025+.071*f(2.19),cheek:.046+.041*f(3.13),nose:.036+.048*f(5.31),
 lip:.015+.017*f(4.71),brow:.012+.022*f(1.79),chin:.018+.032*f(2.73),bridge:.020+.034*f(6.31)};
};
const bell=(x,c,w)=>Math.exp(-(((x-c)/w)**2));
export function faceAnchors(d={}){
 const half=d.half||10, eye=(d.cy!=null&&d.y!=null)?(d.cy+half-d.y)/(2*half):.41;
 return {eye,eyeX:(d.dx||3.95)/(2*half),eyeW:(d.w||1.74)/(2*half),mid:.5+(d.x0||0)/(2*half)};
}
const normalDelta=(g,source,base)=>{
 const orig=source.attributes.normal;if(!orig)return;
 base.computeVertexNormals();g.computeVertexNormals();
 const a=base.attributes.normal,b=g.attributes.normal,out=new Float32Array(a.count*3),v=new T.Vector3();
 for(let i=0;i<a.count;i++){
  v.set(orig.getX(i)+b.getX(i)-a.getX(i),orig.getY(i)+b.getY(i)-a.getY(i),orig.getZ(i)+b.getZ(i)-a.getZ(i));
  if(v.lengthSq()<1e-8)v.set(orig.getX(i),orig.getY(i),orig.getZ(i));v.normalize().toArray(out,i*3);
 }
 g.setAttribute('normal',new T.BufferAttribute(out,3));
};
export function sculptFace(source,profile,meta={}){
 const g=source.clone(),p=source.attributes.position,u=source.attributes.uv;
 if(!u||!p)return g;
 const a=new Float32Array(p.count*3),before=new Float32Array(p.count*3),f=faceAnchors(meta);
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),y=p.getY(i),z=p.getZ(i),s=u.getX(i)-f.mid,v=u.getY(i)-f.eye;
  before.set([x,y,z],i*3);
  // 以眼睛位置辨識相對五官：下眼瞼與 iris 保持原樣，鼻梁前後、下顎與下巴有個別差異。
  const eye=bell(Math.abs(s),f.eyeX,f.eyeW*.86)*bell(v,0,.061);
  const mask=bell(s,0,.34)*bell(v,.12,.37)*(1-eye),side=Math.min(1,Math.abs(s)*4.5);
  const jaw=bell(v,.31,.15)*side,cheek=bell(v,.13,.09)*bell(Math.abs(s),.22,.09);
  const nose=bell(v,.12,.075)*bell(s,0,.06),bridge=bell(v,.045,.10)*bell(s,0,.037);
  const lip=bell(v,.235,.039)*bell(s,0,.12),chin=bell(v,.34,.08)*bell(s,0,.13),brow=bell(v,-.11,.055)*bell(Math.abs(s),f.eyeX,.11);
  a[3*i]=x*(1+mask*(profile.jaw*jaw+profile.cheek*cheek));
  a[3*i+1]=y+mask*(profile.brow*brow-profile.chin*chin)*.34;
  a[3*i+2]=z+mask*(profile.nose*nose+profile.lip*lip+profile.bridge*bridge+profile.cheek*cheek*.5+profile.chin*chin*.35)*.38;
 }
 const base=source.clone();base.setAttribute('position',new T.BufferAttribute(before,3));g.setAttribute('position',new T.BufferAttribute(a,3));
 normalDelta(g,source,base);base.dispose();g.computeBoundingBox();g.computeBoundingSphere();return g;
}
export function stationFace(h,station,slot){
 const mesh=h.y.faceMesh;
 if(!mesh||h.y.avatar?.shared)return;
 const key=station*3+slot, profile=faceProfile(station,slot), anchor=faceAnchors(mesh.userData);
 const lod=h.y.G.find(x=>x[0]===mesh);if(!lod)return;
 const originals=h.stationOriginal??=lod.slice(1);
 const shapes=originals.map(g=>{
  let variants=cache.get(g);if(!variants)cache.set(g,variants=new Map());
  if(!variants.has(key))variants.set(key,sculptFace(g,profile,mesh.userData));
  return variants.get(key);
 });
 lod[1]=shapes[0];lod[2]=shapes[1];mesh.geometry=shapes[h.y.isLow?1:0];
 h.stationProfile=key;mesh.userData.stationProfile=key;
 if(!h.stationShade){
  const material=mesh.material, base=material.onBeforeCompile, cacheKey=material.customProgramCacheKey();
  const uniforms=h.stationShade={value:new T.Vector4()};const loc=h.stationAnchor={value:new T.Vector2()};
  material.onBeforeCompile=shader=>{
   base(shader);shader.uniforms.stationDetail=uniforms;shader.uniforms.stationAnchor=loc;
   shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\\nuniform vec4 stationDetail; uniform vec2 stationAnchor;')
    .replace('#include <roughnessmap_fragment>', `if(stationDetail.w>.01){
    vec2 fuv=vMapUv-stationAnchor;
    float cheek=exp(-pow(abs((abs(fuv.x)-.22)/.085),2.)-pow(abs((fuv.y-.13)/.075),2.));
    float ridge=exp(-pow(abs(fuv.x/.034),2.)-pow(abs((fuv.y-.09)/.13),2.));
    float lip=exp(-pow(abs(fuv.x/.105),2.)-pow(abs((fuv.y-.235)/.020),2.));
    float brow=exp(-pow(abs((abs(fuv.x)-.20)/.095),2.)-pow(abs((fuv.y+.10)/.034),2.));
    float npcSkin=1.-clamp(fEye,0.,1.),detail=stationDetail.w*npcSkin;
    diffuseColor.rgb*=mix(vec3(1.),vec3(1.07,.93,.91),cheek*stationDetail.x*detail);
    diffuseColor.rgb*=1.+ridge*stationDetail.y*detail;
    diffuseColor.rgb*=mix(vec3(1.),vec3(.91,.77,.75),lip*stationDetail.z*detail);
    diffuseColor.rgb*=1.-.045*brow*detail;
    }
    #include <roughnessmap_fragment>`);
   // setupFace replaces the roughness chunk: inject before opaque if the marker was consumed.
   if(!shader.fragmentShader.includes('float npcSkin')){
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>', `if(stationDetail.w>.01){vec2 fuv=vMapUv-stationAnchor;
    float cheek=exp(-pow(abs((abs(fuv.x)-.22)/.085),2.)-pow(abs((fuv.y-.13)/.075),2.));
    float ridge=exp(-pow(abs(fuv.x/.034),2.)-pow(abs((fuv.y-.09)/.13),2.));
    float lip=exp(-pow(abs(fuv.x/.105),2.)-pow(abs((fuv.y-.235)/.020),2.));
    float npcSkin=(1.-clamp(fEye,0.,1.))*stationDetail.w;
    outgoingLight*=mix(vec3(1.),vec3(1.07,.93,.91),cheek*stationDetail.x*npcSkin);
    outgoingLight*=1.+ridge*stationDetail.y*npcSkin;
    outgoingLight*=mix(vec3(1.),vec3(.91,.77,.75),lip*stationDetail.z*npcSkin);}
    #include <opaque_fragment>`);
   }
  };
  material.customProgramCacheKey=()=>cacheKey+'stationDetail45';material.needsUpdate=true;
 }
 h.stationAnchor.value.set(anchor.mid,anchor.eye);h.stationShade.value.set(.55+profile.cheek*3,.04+profile.nose,.42+profile.lip*4,1);
}
export function stationDetail(h,d,low,talking=false){
 if(h.stationProfile==null)return;
 const near=talking?1:Math.max(0,Math.min(1,((low?8:13)-d)/3));
 const last=h.stationShade?.value;
 if(last)last.w=near;
 const threshold=low?5.5:13,was=h.y.isLow;
 h.y.lod(!talking&&(was?d>threshold-1:d>threshold+1));
}
