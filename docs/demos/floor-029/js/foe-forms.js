// 六種原創幾何造型：沿用已授權骨架與動作、重建整個外殼（不是改顏色）。
// 各造型為單一 SkinnedMesh，沿原有骨骼權重做剛性分段，不增加每根骨頭 draw call。
import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
export const forms=[
 {id:'lean-hound',base:'wolf',variant:0},{id:'ridge-wolf',base:'wolf',variant:1},
 {id:'flat-armor-crab',base:'crab',variant:0},{id:'spined-crab',base:'crab',variant:1},
 {id:'forge-warden',base:'guard',variant:0},{id:'anchor-warden',base:'guard',variant:1}
];
export function variantFor(base,i,j){
 const n=(i+j)%3;if(!n)return null;
 return forms.find(v=>v.base===base&&v.variant===n-1)||null
}
const sphere=(a,b,c)=>new T.SphereGeometry(1,10,7).scale(a,b,c);
const box=(a,b,c)=>new T.BoxGeometry(a,b,c);
const cone=(r,h)=>new T.ConeGeometry(r,h,7);
const rock=(a,b,c)=>new T.IcosahedronGeometry(1,0).scale(a,b,c);
export function formGeometry(old,form){
 const bones=old.skeleton.bones,map=new Map(bones.map((b,i)=>[b.name,i])),parts=[];
 function put(bone,geo,c,x=0,y=0,z=0,rx=0,ry=0,rz=0){
  const i=map.get(bone);if(i==null){geo.dispose();return}
  geo.rotateX(rx).rotateY(ry).rotateZ(rz).translate(x,y,z);
  geo.applyMatrix4(old.bindMatrixInverse.clone().multiply(old.skeleton.boneInverses[i].clone().invert()));
  const g=geo.index?geo.toNonIndexed():geo;for(const k of Object.keys(g.attributes))if(k!=='position'&&k!=='normal')g.deleteAttribute(k);
  const n=g.attributes.position.count,rgb=new Float32Array(n*3),idx=new Uint16Array(n*4),w=new Float32Array(n*4),color=new T.Color(c);
  for(let j=0;j<n;j++){color.toArray(rgb,j*3);idx[j*4]=i;w[j*4]=1}
  g.setAttribute('color',new T.BufferAttribute(rgb,3));g.setAttribute('skinIndex',new T.BufferAttribute(idx,4));g.setAttribute('skinWeight',new T.BufferAttribute(w,4));parts.push(g);if(g!==geo)geo.dispose()
 }
 function leg(bone,child,r,col,cap=.75){
  const ix=map.get(child);if(ix==null)return;const v=bones[ix].position.clone();if(v.length()<.02)return;
  const g=new T.CylinderGeometry(r*cap,r,v.length(),7);g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),v.clone().normalize()));g.translate(v.x/2,v.y/2,v.z/2);put(bone,g,col)
 }
 const a=form.variant;
 if(form.base==='wolf'){
  const body=a?'#746c73':'#9b9490',light=a?'#c4d2da':'#d4c6ab',dark=a?'#393845':'#665c50';
  put('hips',sphere(a?.25:.16,.21,.26),body,0,-.02,-.08);
  put('spine',sphere(a?.26:.17,a?.27:.17,.27),body);
  put('chest',sphere(a?.30:.18,a?.31:.23,.24),light,0,-.05,.02);
  put('neckA',sphere(a?.23:.125,a?.23:.17,.22),body,0,.035,.045);
  put('neckB',sphere(a?.21:.12,a?.2:.15,.17),body);
  put('head',sphere(a?.19:.13,.15,.17),light,0,.036,.038);
  put('head',sphere(a?.12:.086,.080,a?.17:.23),dark,0,-.03,.18);
  put('head',sphere(.067,.044,.065),'#292a2e',0,-.027,a?.31:.37);
  put('jaw',sphere(a?.105:.08,.04,.16),light,0,-.012,.09);
  for(const s of ['L','R']){
   const k=s==='L'?1:-1;put('head',sphere(.018,.014,.014),'#e6ac63',k*(a?.151:.105),.055,.12);
   put('ear'+s,cone(a?.072:.048,a?.13:.21),dark,0,.06,0,0,0,-k*.16);
   for(const l of ['fore','hind']){const r=a?.068:.044;leg(l+'A'+s,l+'B'+s,r,body);leg(l+'B'+s,l+'C'+s,r*.9,body);leg(l+'C'+s,l+'D'+s,r*.69,dark);put(l+'D'+s,sphere(r*1.42,.045,r*1.68),dark,0,-.02,.035)}
   if(a)for(let j=0;j<3;j++)put('chest',rock(.08,.16,.12),dark,k*(.19-.027*j),.22-.06*j,.07-j*.07,0,k*.35);
  }
  for(let j=1;j<=4;j++)leg('tail'+j,'tail'+(j+1),a?.083-j*.01:.04-j*.005,body);
  if(a)put('tail5',sphere(.045,.09,.056),light,0,-.04,0);
 }else if(form.base==='crab'){
  const col=a?'#63809b':'#8a7763',shell=a?'#9cc4d5':'#b59e7e',dark=a?'#3c536b':'#564b45';
  put('body',a?rock(.43,.25,.43):sphere(.50,.17,.48),shell,0,.075,-.02);
  put('body',sphere(.31,.18,.39),dark,0,-.05,.02);
  if(a){for(let i=0;i<6;i++){const x=(i%2?1:-1)*(.14+.03*(i%3)),z=-.28+.2*Math.floor(i/2);put('body',cone(.085,.25+(i%3)*.07),col,x,.25,z,0,0,(i%2?1:-1)*.3)}}
  else{for(let j=0;j<4;j++)put('body',box(.74-.11*j,.065,.12),col,0,.18,-.30+j*.17,0,.03*j)}
  for(const s of ['L','R']){
   const k=s==='L'?1:-1;
   put('eye'+s,sphere(.047,.047,.051),'#ddb36e');put('eye'+s,sphere(.025,.026,.028),'#252625',0,0,.035);
   for(let j=1;j<=4;j++){leg('leg'+j+'A'+s,'leg'+j+'B'+s,a?.043:.063,col);leg('leg'+j+'B'+s,'leg'+j+'C'+s,a?.038:.052,col);put('leg'+j+'C'+s,cone(a?.043:.06,.16),dark,0,-.07,0,Math.PI)}
   leg('armA'+s,'armB'+s,.08,col);leg('armB'+s,'hand'+s,.075,col);
   put('hand'+s,a?rock(.12,.10,.19):sphere(.17,.10,.17),shell,0,.01,.055);
   put('finger'+s,cone(a?.075:.1,a?.24:.18),dark,0,.02,.07,Math.PI*.5,k*.22)
  }
 }else{
  const metal=a?'#3c5968':'#60594f',light=a?'#7994a0':'#947c57',dark='#252d32';
  put('hips',box(a?.73:.94,.32,a?.65:.48),dark,0,.03,0);
  put('body',a?rock(.55,.54,.38):box(.91,.87,.65),metal,0,.45,0);
  if(a){put('body',new T.TorusGeometry(.25,.065,7,18),light,0,.46,.34);put('body',box(.15,.51,.09),dark,0,.46,.36)}
  else for(const s of [-1,1])put('body',box(.22,.69,.16),light,s*.33,.45,.32);
  put('head',a?box(.29,.31,.35):rock(.25,.25,.24),light,0,.09,.02);
  put('head',box(.20,.06,.04),'#f4ba6c',0,.12,a?.216:.245);
  for(const s of ['L','R']){
   const k=s==='L'?1:-1;
   put('arm'+s,a?rock(.23,.18,.22):box(.37,.31,.36),light,0,-.02,0);
   if(s==='L'){leg('armL','foreL',.12,metal);put('foreL',box(.22,.22,.27),dark,0,-.09,0);put('shield',a?rock(.25,.30,.12):box(.36,.51,.11),light,0,0,.08)}
   else{leg('armR','pistonA',.11,metal);leg('pistonA','pistonB',.10,light);leg('pistonB','pistonC',.09,metal);put('hammer',a?new T.TorusGeometry(.22,.075,7,14):box(.36,.26,.31),light)}
   leg('thigh'+s,'shin'+s,.13,metal);leg('shin'+s,'foot'+s,.12,light);put('foot'+s,box(.23,.14,.35),dark,0,-.045,.055);
  }
  if(a)put('boiler',sphere(.16,.27,.16),metal,0,.18,0);
  else for(const bone of ['skirtF','skirtFL','skirtFR','skirtL','skirtR','skirtB'])put(bone,box(.19,.35,.08),light,0,-.14,0)
 }
 if(!parts.length)return null;
 const out=mergeGeometries(parts);parts.forEach(g=>g.dispose());out.computeBoundingBox();out.computeBoundingSphere();return out
}
export function installForm(f,form){
 if(!form)return false;let old=null;f.m.traverse(o=>{if(!old&&o.isSkinnedMesh)old=o});
 if(!old||!old.skeleton)return false;
 const geo=formGeometry(old,form);if(!geo)return false;
 const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.78,metalness:form.base==='guard'?.45:.08});
 const o=new T.SkinnedMesh(geo,mat);o.name='form-'+form.id;o.position.copy(old.position);o.quaternion.copy(old.quaternion);o.scale.copy(old.scale);o.bindMode=old.bindMode;old.parent.add(o);o.bind(old.skeleton,old.bindMatrix);o.castShadow=true;o.receiveShadow=true;o.frustumCulled=false;
 old.visible=false;f.mats.push(mat);f.form={id:form.id,mesh:o,dispose(){o.removeFromParent();geo.dispose()}};return true
}
