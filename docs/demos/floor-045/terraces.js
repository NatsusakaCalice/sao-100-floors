// MIT · AI-assisted · 千花瀑布 — a flowering spring and its own lake.
import {spray,sheetGeometry} from './waterscape.js';
import {owners} from './objects.mjs';
import {sculpture,cascadeLight} from './cascade.js';
import * as T from '../floor-041/three.module.min.js';

export const lakeHeight=223;
const X=-280,Z=-1520,W=lakeHeight,H=W+2,TAU=2*Math.PI;
const point=(angle,radius)=>[X+radius*Math.sin(angle),Z+radius*Math.cos(angle)];
const rings=[22,72];
export const leaves=Array.from({length:10},(_,i)=>{
 const angle=(i+.5)*TAU/10,reach=[44,51,39,48,40,50,41,48,38,52][i];
 const y=W+[28,44,35,49,29,42,34,47,30,40][i];
 const [x,z]=point(angle,reach);
 const width=12+Math.sin(i*7)*3,throwM=Math.sqrt(2*(y-W)/9.81)*1.46;
 return {id:'rain.'+(i+1),x,z,y,angle,width,reach,throwM,
  impact:[...point(angle,reach+throwM),W]};
});
export const lakeLines=leaves.map(({x,z})=>[X,Z,x,z,4]);
export const views=[['映花棧橋',X,Z+72,leaves[0].x,W+17,leaves[0].z],
 ['花心迴廊',X,Z+22,leaves[9].x,W+11,leaves[9].z],
 ['月影水亭',X+72,Z,leaves[2].x,W+16,leaves[2].z]];
export function gardenLevel(x,z,ground){
 if(Math.hypot(x-X,z-Z)<102&&ground<W)return W;
}
function path(x,z,margin=0){
 const d=Math.hypot(x-X,z-Z);
 return rings.some(r=>Math.abs(d-r)<=3-margin)||
  Math.abs(x-X)<=2.85-margin&&Math.abs(z-Z)>=22&&Math.abs(z-Z)<=109;
}
export function promenade(x,z,h){
 return path(x,z)?H:h;
}

// Dry Street has its own supply, independent of the mountain garden.
// Only four open bays share this header. The central three stay isolated.
export function wingRoutes(r){
 const intake=r.graph.port('bypass','river.flower',-1000,-1000);
 const outlet=r.graph.port('bypass','river.return',-508,-728);
 return [-1023,-1013,-973,-963].map(x=>[
  intake,[-1000,-931,111.8],[x,-931,111.2],[x,-922,110.8],
  [x,-922,r.ground(x,-921)+1.28],[x,-922,87],
  [-940,-892,85],outlet
 ]);
}
export function buildTerraces(scene,r,flow){
 const garden=new T.Group();
 garden.name='千花瀑布';
 scene.add(garden);
 let seed=6081;
 const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
 const pieces={stone:new T.BoxGeometry(),veil:sheetGeometry(),pool:new T.CircleGeometry(104,144).rotateX(-Math.PI/2)};
 const kit=['crown045','rainLeaf','lily','bearing','crag0','crag1','crag2','blossom','wisteria','belvedere'];
 for(const key of kit)pieces[key]=sculpture(key);
 const rows=new Map(),q=new T.Quaternion(),up=new T.Vector3(0,1,0);
 let id='spring';
 function add(kind,x,y,z,yaw=0,sx=1,sy=1,sz=1,tint=0xffffff){
  const m=new T.Matrix4().compose(new T.Vector3(x,y,z),q.setFromAxisAngle(up,yaw),new T.Vector3(sx,sy,sz));
  if(!rows.has(kind))rows.set(kind,[]);
  rows.get(kind).push([m,tint,id]);
 }
 add('crown045',X,W,Z);
 add('pool',X,W,Z);
 for(const leaf of leaves){
  const {x,y,z,width,angle,reach,throwM}=leaf;
  id=leaf.id;
  add('rainLeaf',X,y,Z,angle,width/14,1,reach/43);
  add('veil',x,(y+W-.09)/2,z,angle,width,y-W+.09,throwM/2.18);
  for(const side of [-1,1]){
   const dx=side*width*.44;
   add('wisteria',x+dx*Math.cos(angle),y,z-dx*Math.sin(angle),angle,1.45,2.2,1.2,0xffc1da);
  }
 }
 id='spring';
 // The granite wall rises on the north shore and opens towards the town.
 // Reserve the two landings, including their approaches and rails.
 const palette=[0xffabc8,0xffddbc,0xc9b5ff,0xfff4ed];
 for(let i=0;i<130;i++){
  const a=TAU*(i+random()*.5)/130,rad=91+random()*10;
  const [x,z]=point(a,rad);
  if(Math.abs(x-X)<14)continue;
  const north=(1-Math.cos(a))*.5;
  const w=4+random()*5,h=6+random()*6+north*north*(13+random()*24);
  const floor=Math.min(W-5,r.ground(x,z)-2);
  add('crag'+(i%3),x,floor,z,a,w,h,w*.91);
  if(i%2===0)add('blossom',x,floor+h-.09*h,z,a,2,2,2,palette[i%3]);
  if(h>18)add('wisteria',x-.51*w*Math.sin(a),floor+h*.85,z-.51*w*Math.cos(a),a+Math.PI,2.7,3,1.65,palette[i%4]);
 }
 // The second ridge is set back from the shoreline. Keep a clear entrance
 // and a gap above the northern lookout. These have their own collision.
 const ridge=[];
 for(let i=0;i<87;i++){
  const a=1.46+i*.039,rad=110+random()*11;
  const [x,z]=point(a,rad);
  if(Math.abs(x-X)<19)continue;
  const w=7+random()*6;
  const base=Math.min(W-6,r.ground(x,z)-8);
  const taper=Math.min(1,Math.max(0,(-Math.cos(a)+.09)*2.1));
  const h=8+(16+random()*19+26*Math.sin(a*5)**4+10*Math.cos(a*13))*taper;
  add('crag'+(i%3),x,base,z,a,w,h,w*.93);
  ridge.push([x,z,w]);
  if(i%3===0&&h>12)add('blossom',x,base+.93*h,z,a,2.8,2.8,2.8,0xc1ffba);
 }
 // Floating lilies form patches in quiet water. Reject occupied footprints.
 const patches=Array.from({length:38},(_,i)=>point(i*2.4,random()>.54?82:29+random()*34));
 const blooms=[];
 for(let n=0;blooms.length<1000&&n<60000;n++){
  const [cx,cz]=patches[n%patches.length];
  const a=random()*TAU,d=Math.sqrt(random())*11;
  const x=cx+d*Math.sin(a),z=cz+d*Math.cos(a),radius=Math.hypot(x-X,z-Z);
  const s=.5+.67*random();
  if(radius<16||radius>81||path(x,z,-s-.6))continue;
  if(leaves.some(({impact:[u,v],width})=>Math.hypot(x-u,z-v)<width*.63+2))continue;
  if(blooms.some(([u,v,t])=>Math.hypot(x-u,z-v)<(s+t)*.92))continue;
  blooms.push([x,z,s]);
  add('lily',x,W,z,a,s,s,s,palette[n%4]);
 }

 id='promenade';
 // Continuous annular decks. Inlaid stone bands, bronze rails and columns
 // use the very same angular stations as the collision and route tests.
 const verts=[],rgb=[];
 function quad(a,b,c,d,col){
  const tint=new T.Color(col);
  for(const v of [a,b,c,a,c,d]){verts.push(...v);rgb.push(tint.r,tint.g,tint.b)}
 }
 function bearing(x,z){
  const base=r.ground(x,z)-.38;
  if(H-base>1.23)add('bearing',x,base,z,0,.74,H-base-.56,.74);
 }
 const jade=0x276466,gold=0xc2924e,cream=0xffe4bf;
 for(const radius of rings){
  const n=radius===22?64:192;
  for(let i=0;i<n;i++){
   const a=i*TAU/n,b=(i+1)*TAU/n,t=(a+b)/2;
   const p=(angle,dr,dh=0)=>{const [x,z]=point(angle,radius+dr);return [x,H+dh,z]};
   for(const [inner,outer,c] of [[-3,-2.65,jade],[-2.65,-2.55,gold],[-2.55,2.55,i%2?cream:0xf1dabe],[2.55,2.65,gold],[2.65,3,jade]]){
    quad(p(a,inner),p(a,outer),p(b,outer),p(b,inner),c);
   }
   quad(p(a,-3,-.69),p(b,-3,-.69),p(b,3,-.69),p(a,3,-.69),jade);
   for(const dr of [-3,3]){
    quad(p(a,dr),p(b,dr),p(b,dr,-.69),p(a,dr,-.69),jade);
    if((radius!==22||dr>0)&&Math.abs(p(t,dr)[0]-X)<3.45)continue;
    const [x,,z]=p(t,dr);
    add('stone',x,H+.98,z,t,2*(radius+dr)*Math.tan(Math.PI/n)+.025,.12,.13,gold);
    const [u,,v]=p(a,dr);
    add('stone',u,H+.49,v,a,.14,1.09,.14,jade);
   }
   if(i%5===0)bearing(...point(a,radius));
  }
 }
 for(const sign of [-1,1]){
  for(const [start,end] of [[25,69],[75,109]]){
   const z=Z+sign*(start+end)/2;
   // Sample the actual polygon, including the corners where the bridge
   // meets the inner and outer circumference. No coplanar overlapping slabs.
   const junction=(d,x)=>{
    if(d===109)return d;
    const da=TAU/(d<30?64:192);
    const a=(Math.floor(Math.asin(x/d)/da)+.5)*da;
    return (d*Math.cos(da/2)-x*Math.sin(a))/Math.cos(a);
   };
   const cut=new Set([-2.86,0,2.86]);
   for(const d of [start,end])if(d!==109)for(const side of [-1,1]){
    const x=side*d*Math.sin(TAU/(d<30?64:192));
    if(Math.abs(x)<2.86)cut.add(x);
   }
   const xs=[...cut].sort((a,b)=>a-b);
   const p=(d,x,dy=0)=>[X+x,H+dy,Z+sign*junction(d,x)];
   for(let i=1;i<xs.length;i++){
    const a=xs[i-1],b=xs[i];
    quad(p(start,a),p(start,b),p(end,b),p(end,a),cream);
    quad(p(start,a,-.69),p(start,b,-.69),p(end,b,-.69),p(end,a,-.69),jade);
   }
   for(const x of [-2.86,2.86])quad(p(start,x),p(start,x,-.69),p(end,x,-.69),p(end,x),jade);
   for(const side of [-1,1]){
    const x=X+side*2.81;
    add('stone',x,H+.97,z,0,.12,.13,end-start,gold);
    for(let k=start;k<=end;k+=2)add('stone',x,H+.49,Z+sign*k,0,.15,1.06,.15,jade);
   }
   for(let d=start+3;d<end;d+=7)bearing(X,Z+sign*d);
  }
  add('belvedere',X+sign*72,H+4.8,Z,Math.PI/8,.64,1,.64);
 }
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(verts,3));
 g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
 g.computeVertexNormals();
 const deck=new T.Mesh(g,new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true}));
 deck.name='deck';
 garden.add(owners(deck,'terraces.js',Array(verts.length/9).fill(id)));
 const prev=r.blocked;
 r.blocked=(x,z)=>{
  const d=Math.hypot(x-X,z-Z);
  if(d>137)return prev(x,z);
  if(d>98&&ridge.some(([u,v,w])=>Math.hypot(x-u,z-v)<w*1.13))return true;
  if(d>114)return prev(x,z);
  if(path(x,z,.43)){
   // Each roof rests on an octagon. Keep the openings between the columns.
   const dx=Math.abs(x-X)-72,dz=z-Z;
   if(Math.hypot(dx,dz)<3.2)for(let i=0;i<8;i++){
    const a=TAU*(i+.5)/8;
    if(Math.hypot(dx-2.63*Math.cos(a),dz-2.63*Math.sin(a))<.5)return true;
   }
   return false;
  }
  return d<99||path(x,z)||prev(x,z);
 };
 for(const [type,batch] of rows){
  const water=type==='veil'||type==='pool';
  const material=water?new T.MeshStandardMaterial({side:T.DoubleSide,roughness:.31}):
   new T.MeshStandardMaterial({vertexColors:kit.includes(type),side:T.DoubleSide,roughness:.72});
  if(type==='rainLeaf'||type==='crown045'){
   material.customProgramCacheKey=()=>type;
   material.onBeforeCompile=shader=>{
    shader.uniforms.sap=flow;
    shader.vertexShader='varying vec3 local045;\n'+shader.vertexShader.replace('#include <begin_vertex>',
     '#include <begin_vertex>\nlocal045=position;');
    const living=type==='rainLeaf'?`
     if(vColor.b>.46&&!gl_FrontFacing){
      float gleam=sin(local045.z*2.8-sap*7.+sin(local045.x*2.7+sap));
      float pattern=spray045(vec2(local045.x*1.5,local045.z-sap*2.8));
      diffuseColor.rgb=mix(vec3(.016,.25,.29),vec3(.62,.98,.86),.15+.32*pattern+.21*max(0.,gleam));
     }`:`
     if(local045.y>54.&&vColor.r>.68&&vColor.b>.12){
      float u=clamp((length(local045.xz)-4.)/35.+(local045.y-57.)*.014,0.,1.);
      float grain=spray045(vec2(atan(local045.z,local045.x)*105.,local045.y*.25));
      vec3 blush=mix(vec3(1.,.81,.54),vec3(.86,.06,.23),u);
      diffuseColor.rgb=mix(diffuseColor.rgb,blush,.6)*(.88+.23*grain);
      totalEmissiveRadiance+=.145*blush;
     }else if(local045.y<54.&&vColor.b>.19){
      float light=pow(.5+.5*sin(.5*local045.y-sap*2.6),8.);
      totalEmissiveRadiance+=vec3(.02,.27,.23)*light;
     }`;
    shader.fragmentShader='varying vec3 local045; uniform float sap;\n'+cascadeLight+
      shader.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\n'+living);
   };
  }
  if(water){
   material.customProgramCacheKey=()=>type;
   material.onBeforeCompile=shader=>{
    shader.uniforms.gardenTime=flow;
    shader.uniforms.landings={value:leaves.map(({impact:[x,z],width,angle})=>new T.Vector4(x-X,z-Z,width,angle))};
    shader.vertexShader='varying vec3 sheet;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
     #include <begin_vertex>
     sheet=vec3(position.x*length(instanceMatrix[0].xyz),1.-uv.y,${type==='veil'?'uv.x':'position.z'});`);
    const fall=`
     float edge=min(sheet.z,1.-sheet.z);
     float drift=spray045(vec2(sheet.x*4.,sheet.y*12.-gardenTime*5.));
     if(edge<.027*drift*smoothstep(0.,.36,sheet.y))discard;
     diffuseColor.rgb=cascade045(sheet.x,sheet.y,gardenTime);
     totalEmissiveRadiance+=vec3(.03,.075,.08)*drift;`;
    const pond=`
     vec2 p=sheet.xz;
     float d=length(p);
     float wave=spray045(p*vec2(.44,1.1)+vec2(0.,gardenTime*.52));
     float ripple=spray045(p*vec2(1.2,3.6)+wave*1.7-vec2(gardenTime*.37,0.));
     float apron=0.;
     for(int i=0;i<10;i++){
      vec4 hit=landings[i];
      vec2 tangent=vec2(cos(hit.w),-sin(hit.w)),to=p-hit.xy;
      float dist=length(to-tangent*clamp(dot(tangent,to),-.5*hit.z,.5*hit.z));
      apron=max(apron,1.-smoothstep(.12,4.6,dist+wave*1.8-ripple));
     }
     vec3 tint=mix(vec3(.008,.076,.105),vec3(.044,.362,.31),smoothstep(8.,90.,d));
     float sparkle=.3*smoothstep(.82,1.,ripple)*wave;
     float foam=apron*(.44+.48*ripple);
     diffuseColor.rgb=mix(tint*(.72+wave*.68),vec3(.8,.99,1.),clamp(sparkle+foam,0.,1.));`;
    shader.fragmentShader='varying vec3 sheet; uniform float gardenTime; uniform vec4 landings[10];\n'+cascadeLight+
     shader.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\n'+(type==='veil'?fall:pond));
   };
  }
  const mesh=new T.InstancedMesh(pieces[type],material,batch.length);
  mesh.name=type;
  batch.forEach(([matrix,c],i)=>{mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,new T.Color(c))});
  garden.add(owners(mesh,'terraces.js',batch.map(row=>row[2])));
 }
 return {mist:spray(garden,leaves,flow),falls:leaves.length,flowers:blooms.length};
}
