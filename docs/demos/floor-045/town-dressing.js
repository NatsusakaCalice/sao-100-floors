// MIT · AI-assisted · Blender-authored public-space props with terrain-aware placement.
import * as T from '../floor-041/three.module.min.js';
import {owners} from './objects.mjs';
import {dressingMeshes} from './dressing-data.mjs';
import {townSpaces} from './town-layout.mjs';
import {packedGeometry} from './town-buildings.js';
import {merchants} from './merchants-data.mjs';
import {parcels} from './parcels.mjs';

// Opaque cutout clusters. The centre texel also serves bark and edging.
function lindenMaterial(){
 const size=128,pixels=new Uint8Array(size*size*4);
 function leaf(x,y,a,w,h){
  const c=Math.cos(a),s=Math.sin(a),r=Math.ceil(Math.max(w,h));
  for(let i=Math.max(0,Math.floor(x-r));i<=Math.min(size-1,x+r);i++)
   for(let j=Math.max(0,Math.floor(y-r));j<=Math.min(size-1,y+r);j++){
    const u=((i-x)*c+(j-y)*s)/w,v=((j-y)*c-(i-x)*s)/h;
    if(Math.abs(u)+v*v<1){
     const offset=4*(j*size+i);
     const tone=186+Math.round(35*Math.sin(x+y)+30*v);
     pixels.set([tone,tone,tone,255],offset);
    }
   }
 }
 for(let i=0;i<9;i++){
  const t=i*2*Math.PI/9,c=Math.cos(t),s=Math.sin(t);
  for(let j=0;j<6;j++){
   const r=7+j*(8+Math.cos(i)),d=j%2?5:-5;
   leaf(64+r*c-d*s,64+r*s+d*c,t+(j%2?.58:-.58),12,6);
  }
 }
 for(let i=62;i<66;i++)pixels.fill(255,4*(i*size+62),4*(i*size+66));
 const map=new T.DataTexture(pixels,size,size);
 map.generateMipmaps=true;map.minFilter=T.LinearMipmapLinearFilter;map.magFilter=T.LinearFilter;
 map.needsUpdate=true;
 return new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,map,alphaTest:.42,roughness:.9});
}

function geometry(data){
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.BufferAttribute(new Float32Array(data.positions),3));
 g.setAttribute('color',new T.BufferAttribute(new Float32Array(data.colors),3));
 g.computeVertexNormals();
 g.computeBoundingBox();
 g.computeBoundingSphere();
 return g;
}
const material=kind=>new T.MeshStandardMaterial({vertexColors:true,
 roughness:kind==='water_marker'?.31:.82,metalness:kind==='lamp'?.10:0,
 side:T.DoubleSide});

function fountainWater(material,flow){
 material.onBeforeCompile=shader=>{
  shader.uniforms.flowTime=flow;
  shader.vertexShader='varying vec3 basin;\n'+shader.vertexShader.replace('#include <begin_vertex>',
   '#include <begin_vertex>\n basin=position;');
  shader.fragmentShader='varying vec3 basin; uniform float flowTime;\n'+shader.fragmentShader.replace(
   '#include <color_fragment>',`
    #include <color_fragment>
    if(vColor.b>vColor.r*1.7 && vColor.g>.55){
     float r=length(basin.xz);
     float ripple=sin(21.*r+8.*basin.y-6.*flowTime+sin(11.*basin.z+flowTime));
     float glint=smoothstep(.48,1.,ripple);
     diffuseColor.rgb=mix(vec3(.045,.34,.42),vec3(.73,.98,1.),.28+.52*glint);
    }`);
 };
}

export function buildTownDressing(scene,r,streets=[],flow={value:0},pavingAt=r.ground){
 const placed={tree:[],stall:[],water_marker:[],lamp:[],bench:[],planter:[],flowerbed:[]};
 const baseSafe=(x,z)=>!r.wetAt(x,z)&&!r.blocked(x,z);
 const bins=new Map(),cell=48,key=(i,j)=>`${i}:${j}`;
 streets.forEach(row=>{
  const [x,z,u,v,w]=row,reach=w/2+6;
  for(let i=Math.floor((Math.min(x,u)-reach)/cell);i<=Math.floor((Math.max(x,u)+reach)/cell);i++)
   for(let j=Math.floor((Math.min(z,v)-reach)/cell);j<=Math.floor((Math.max(z,v)+reach)/cell);j++){
    const k=key(i,j);if(!bins.has(k))bins.set(k,[]);bins.get(k).push(row);
   }
 });
 const onStreet=(x,z,margin=0)=>{
  for(const [a,b,u,v,w] of bins.get(key(Math.floor(x/cell),Math.floor(z/cell)))??[]){
   const dx=u-a,dz=v-b,t=Math.max(0,Math.min(1,((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz)));
   if(Math.hypot(x-a-t*dx,z-b-t*dz)<w/2+margin)return true;
  }
  return false;
 };
 // Width, depth and tolerated terrain variation of each contact footprint.
 const footprints={tree:[.8,.8,1.5],stall:[2.8,2.05,.7],water_marker:[5.3,5.3,.45],
  lamp:[.65,.65,.7],bench:[1.65,.6,.45],planter:[1.05,1.05,.55],flowerbed:[3.9,2.05,.55]};
 // Reserve the full footprint before laying out the next street. Nearby
 // rings, corner lots and independent roads all use the same occupancy list.
 const reserved=[];
 // Project the shop entrance and hanging sign onto the pavement. Keep
 // the sightline clear from the opposite edge of the pedestrian route.
 const fronts=parcels.filter(([id])=>/^house\.(004[3-6]|087[2-7])$/.test(id));
 const clearForLamp=(x,z)=>!lights.some(l=>Math.hypot(l.x-x,l.z-z)<6)&&
  !fronts.some(([, ,px,pz,a,,,,w=16,d=14])=>{
   const u=(x-px)*Math.cos(a)-(z-pz)*Math.sin(a);
   const v=(x-px)*Math.sin(a)+(z-pz)*Math.cos(a);
   return v>d*.48&&v<d*.5+6&&u>-.32*w&&u<w*.265+1.8;
  });
 const reserve=(kind,row)=>{
  const [w,d]=footprints[kind],bound=Math.hypot(w,d)*(row.scale??1.15);
  if(reserved.some(p=>Math.hypot(row.x-p.x,row.z-p.z)<bound+p.bound+.15))return;
  reserved.push({x:row.x,z:row.z,bound});
  placed[kind].push(row);
 };
 const placeable=(kind,x,z,yaw,scale=1)=>{
  const [w,d,limit]=footprints[kind],c=Math.cos(yaw)*scale,s=Math.sin(yaw)*scale;
  let low=Infinity,high=-Infinity;
  for(const u of [-w,0,w])for(const v of [-d,0,d]){
   const px=x+u*c+v*s,pz=z-u*s+v*c;
   if(!baseSafe(px,pz)||r.onRoad(px,pz,kind==='tree'?-2:-.2)||
      onStreet(px,pz,kind==='tree'?2:.2))return false;
   const h=r.ground(px,pz);low=Math.min(low,h);high=Math.max(high,h);
  }
  return high-low<=limit*scale;
 };
 const ring=(kind,space,radius,n,offset=0)=>{
  for(let i=0;i<n;i++){
   const a=2*Math.PI*(i+offset)/n,x=space.x+radius*Math.cos(a),
    z=space.z+radius*Math.sin(a);
   if(!placeable(kind,x,z,a))continue;
   reserve(kind,{x,z,yaw:a,id:kind==='tree'?'trees':space.id,
    surface:pavingAt(x,z)});
  }
 };
 if(baseSafe(420,-1450))reserve('water_marker',{x:420,z:-1450,yaw:0,id:'plaza',surface:pavingAt(420,-1450)});
 for(const space of townSpaces)
  for(const kind of ['tree','stall','lamp','bench','planter','flowerbed'])
   for(const args of space[kind]??[])ring(kind,space,...args);
 // Keep the flower displays on their designated rings when a new door
 // lane takes a previous planting socket. Try the gaps between stations.
 for(const space of townSpaces){
  for(const [radius,n,offset] of space.planter??[]){
   for(let i=0;i<n&&placed.planter.length<46;i++){
    const yaw=2*Math.PI*(i+offset+.5)/n;
    const x=space.x+radius*Math.cos(yaw),z=space.z+radius*Math.sin(yaw);
    if(placeable('planter',x,z,yaw))reserve('planter',{x,z,yaw,id:space.id,surface:pavingAt(x,z)});
   }
  }
 }
 const stations=new Map();
 streets.forEach(([x,z,u,v,width,zone])=>{
  if(zone==='entry')return;
  const index=stations.get(zone)??0;
  stations.set(zone,index+1);
  if(index%4)return;
  const dx=u-x,dz=v-z,length=Math.hypot(dx,dz);
  if(length<.1)return;
  const leftX=dz/length,leftZ=-dx/length;
  for(const side of [-1,1]){
   const off=width/2+5.1;
   const ax=(x+u)/2+side*off*leftX,az=(z+v)/2+side*off*leftZ;
   const kind=(index/4+side)%2?'tree':'lamp';
   const yaw=Math.atan2(dx,dz);
   if(!placeable(kind,ax,az,yaw))continue;
   reserve(kind,{x:ax,z:az,yaw,streetLamp:kind==='lamp',surface:pavingAt(ax,az),
    id:kind==='tree'?'trees':zone==='capital'?'market':'plaza'});
  }
 });
 // Forest the upper slopes behind the town. Cluster centres follow the land
 // rather than a grid, while every trunk still passes the shared footprint
 // and street checks used by the furniture below.
 let forestSeed=45193;
 const forestRandom=()=>((forestSeed=Math.imul(forestSeed,1664525)+1013904223>>>0)/4294967296);
 const groves=[
  [-650,-1680,12,95,80],[-470,-1760,13,105,80],[-275,-1800,15,115,85],
  [-70,-1770,14,110,80],[130,-1740,13,105,75],[360,-1745,12,100,75],
  [620,-1720,13,105,75],[-770,-1480,12,100,85],[-920,-1320,12,105,85],
  [-900,-1080,11,100,85],[780,-1510,11,95,80],
  [-590,-1560,12,85,65],[-410,-1580,14,90,65],[-220,-1585,13,90,65],
  [-30,-1580,12,90,65],[170,-1590,11,85,65],[630,-1550,11,90,70],
  [-378,-1705,38,99,65],[-188,-1715,34,101,66],[-291,-1750,26,75,84]
 ];
 const occupied=Object.values(placed).flat();
 for(const [cx,cz,count,rx,rz] of groves){
  let planted=0;
  for(let i=0;i<count*8&&planted<count;i++){
   const x=cx+(forestRandom()+forestRandom()-1)*rx;
   const z=cz+(forestRandom()+forestRandom()-1)*rz;
   const yaw=forestRandom()*Math.PI*2,scale=1.03+forestRandom()*.56;
   const elevation=r.ground(x,z);
   if(elevation<175||elevation>510||!placeable('tree',x,z,yaw,scale))continue;
   if(r.waterLevelAt(x,z)!=null||Math.abs(x+280)<8&&z>=-1700)continue;
   if(occupied.some(row=>Math.hypot(row.x-x,row.z-z)<8.5))continue;
   const row={x,z,yaw,id:'trees',scale};
   placed.tree.push(row);occupied.push(row);
   planted++;
  }
 }
 // Relocate only after all original placements, so moving one lamp cannot
 // reseed the forest or change a neighbour's scale or rotation.
 const lights=placed.lamp.filter(row=>!row.streetLamp);
 for(const row of placed.lamp){
  if(!row.streetLamp)continue;
  if(clearForLamp(row.x,row.z)){lights.push(row);continue}
  for(const t of [-3,3,-5,5,-6.5,6.5]){
   const x=row.x+t*Math.sin(row.yaw),z=row.z+t*Math.cos(row.yaw);
   if(!clearForLamp(x,z)||!placeable('lamp',x,z,row.yaw))continue;
   if(reserved.some(p=>Math.hypot(x-p.x,z-p.z)<p.bound+1.22))continue;
   lights.push({...row,x,z,surface:pavingAt(x,z)});
   break;
  }
 }
 placed.lamp=lights;
 for(const [kind,allRows] of Object.entries(placed)){
  const groups=kind==='tree'?[['tree','detail',allRows.filter(row=>!row.scale)],
   ['tree_shell','shell',allRows.filter(row=>!row.scale)],
   ['tree_shell','forest',allRows.filter(row=>row.scale)]]:[[kind,null,allRows]];
  for(const [asset,lod,rows] of groups){
   if(!rows.length)continue;
   const linden=kind==='tree';
   const packed=linden?merchants[{detail:'Linden',shell:'LindenFar',forest:'Grove'}[lod]]:asset==='planter'?merchants.Planter:asset==='lamp'?merchants.Lantern:null;
   const mesh=new T.InstancedMesh(packed?packedGeometry(packed):geometry(dressingMeshes[asset]),
    linden?lindenMaterial():material(kind),rows.length);
   if(kind==='water_marker')fountainWater(mesh.material,flow);
   mesh.name=lod==='forest'?'town.tree':`town.${asset.replace('_','-')}`;
   rows.forEach(({x,z,yaw,surface,scale:authoredScale},i)=>{
    const scale=authoredScale??(kind==='tree'?.78+(i%4)*.12:kind==='stall'?.9:
     kind==='planter'?.88+(i%3)*.12:1);
    const floor=surface??r.ground(x,z);
    let base=floor-mesh.geometry.boundingBox.min.y*scale-(kind==='tree'?.25:.012);
    if(kind==='planter'||kind==='lamp')base=floor;
    if(lod==='forest')base=floor;
    else if(linden){
     base=floor;
     for(let k=0;k<12;k++){
      const a=k*Math.PI/6;
      base=Math.max(base,pavingAt(x+.71*scale*Math.cos(a),z+.71*scale*Math.sin(a))-.16*scale);
     }
    }
    mesh.setMatrixAt(i,new T.Matrix4().compose(new T.Vector3(x,base,z),
     new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),linden?yaw+i*2.4:yaw),
     new T.Vector3(scale,scale,scale)));
    mesh.setColorAt(i,linden?new T.Color().setRGB(.82+.14*(i%4),.86+.08*(i%3),.83+.1*(i%5)):new T.Color(1,1,1));
   });
   owners(mesh,'town-dressing.js',rows.map(row=>row.id));
   if(lod){mesh.userData.townLod=lod;mesh.userData.townVegetation=true}
   scene.add(mesh);
  }
 }
 // Furniture and trunks must also stop the player, while keeping roads open.
 const previousBlocked=r.blocked,collisionBins=new Map(),collisionCell=16;
 const addCollider=(row,kind)=>{
  const [w,d]=footprints[kind].map(n=>n*(row.scale??1));
  const radius=Math.hypot(w+.18,d+.18),c=Math.cos(row.yaw),s=Math.sin(row.yaw);
  const hit=(x,z)=>{
   const dx=x-row.x,dz=z-row.z,u=dx*c-dz*s,v=dx*s+dz*c;
   return Math.abs(u)<w+.18&&Math.abs(v)<d+.18;
  };
  for(let i=Math.floor((row.x-radius)/collisionCell);i<=Math.floor((row.x+radius)/collisionCell);i++)
   for(let j=Math.floor((row.z-radius)/collisionCell);j<=Math.floor((row.z+radius)/collisionCell);j++){
    const k=key(i,j);if(!collisionBins.has(k))collisionBins.set(k,[]);collisionBins.get(k).push(hit);
   }
 };
 for(const [kind,rows] of Object.entries(placed))for(const row of rows)addCollider(row,kind);
 r.blocked=(x,z)=>previousBlocked(x,z)||
  (collisionBins.get(key(Math.floor(x/collisionCell),Math.floor(z/collisionCell)))??[]).some(hit=>hit(x,z));
 return Object.fromEntries(Object.entries(placed).map(([key,rows])=>[key,rows.length]));
}
