// MIT · AI-assisted · Blender house family, instanced by palette and true floor count.
import * as T from '../floor-041/three.module.min.js';
import {owners} from './objects.mjs';
import {townBuildings} from './town-buildings-data.mjs';
import {merchants} from './merchants-data.mjs';
import {marketFrontageParcels} from './parcels.mjs';

const shops=new Set(marketFrontageParcels.map(row=>row[0]));
const hillShops=new Map([43,44,45,46].map(n=>['house.00'+n,n]));
const unpack=(s,Type)=>new Type(Uint8Array.from(atob(s),c=>c.charCodeAt(0)).buffer);
const attributes=[['position',Float32Array,3],['normal',Int16Array,3],['uv',Float32Array,2],['color',Uint8Array,3]];
const pool={};
export function packedGeometry(data){
 const g=new T.BufferGeometry(),refs=unpack(data.refs,Uint16Array);
 for(const [key,Type,size] of attributes){
  const src=pool[key]??=unpack(merchants.pool[key],Type);
  const local=new Type(refs.length*size);
  for(let i=0;i<refs.length;i++)
   for(let j=0;j<size;j++)local[i*size+j]=src[refs[i]*size+j];
  g.setAttribute(key,new T.BufferAttribute(local,size,Type!==Float32Array));
 }
 g.setIndex(new T.BufferAttribute(unpack(data.index,Uint16Array),1));
 g.computeBoundingBox();g.computeBoundingSphere();
 return g;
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

function tint(key){
 let hash=2166136261;
 for(let i=0;i<key.length;i++)hash=Math.imul(hash^key.charCodeAt(i),16777619);
 const shift=(hash>>>8)%11/100-.05;
 return new T.Color().setRGB(1+shift,1+shift*.8,1+shift*.6);
}

// Exposed foundations follow the sampled terrain at each parcel edge. The
// doorway stays at its surveyed frontage elevation; steep rear edges can
// extend downward without a fixed-depth block protruding through the street.
function buildFoundations(scene,r,parcels){
 const positions=[],colors=[],ids=[];
 const stone=[.53,.51,.45],shade=[.43,.44,.40];
 function vertex(x,y,z,color){positions.push(x,y,z);colors.push(...color)}
 function triangle(a,b,c,top){
  for(const p of [a,b,c])vertex(p[0],p[1],p[2],p[1]>=top-.01?stone:shade);
 }
 for(const lot of parcels){
  const {key,x,z,yaw,width,depth,base}=lot,c=Math.cos(yaw),s=Math.sin(yaw);
  const halfW=width*.4875+.08,halfD=depth*.4875+.08;
  const corners=[[-halfW,-halfD],[halfW,-halfD],[halfW,halfD],[-halfW,halfD]];
  const world=([u,v])=>[x+u*c+v*s,z-u*s+v*c];
  const hill=hillShops.has(key);
  for(let side=0;side<4;side++){
   const a=corners[side],b=corners[(side+1)%4];
   const steps=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/(hill?.85:2));
   for(let i=0;i<steps;i++){
    const point=t=>world([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]);
    const [x0,z0]=point(i/steps),[x1,z1]=point((i+1)/steps);
    // Climb the lane in masonry courses, leaving the doorway at grade.
    const rise=Math.max(r.ground(x0,z0),r.ground(x1,z1))-base;
    const top=base+.10+(hill?.22*Math.max(0,Math.ceil(rise/.22)):0);
    const y0=Math.min(top,r.ground(x0,z0)-.18),y1=Math.min(top,r.ground(x1,z1)-.18);
    if(y0===top&&y1===top)continue;
    triangle([x0,top,z0],[x0,y0,z0],[x1,top,z1],top);
    triangle([x1,top,z1],[x0,y0,z0],[x1,y1,z1],top);
    ids.push(key,key);
   }
  }
 }
 if(!ids.length)return 0;
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.BufferAttribute(new Float32Array(positions),3));
 g.setAttribute('color',new T.BufferAttribute(new Float32Array(colors),3));
 g.computeVertexNormals();g.computeBoundingSphere();
 const mesh=new T.Mesh(g,new T.MeshStandardMaterial({vertexColors:true,roughness:.94,side:T.DoubleSide}));
 mesh.name='town.parcel-foundations';
 mesh.userData.townFoundation=true;
 owners(mesh,'town-buildings.js',ids);
 scene.add(mesh);
 return ids.length;
}

// Position and ownership come from the permanent parcel register; the model
// file contains only reusable local geometry. This is the editable scene layer.
export function buildTownBuildings(scene,r,parcels){
 buildFoundations(scene,r,parcels);
 const batches=new Map();
 for(const lot of parcels){
  const style=((lot.style%4)+4)%4;
  const floors=Math.max(1,Math.min(6,lot.floors));
  const c=Math.cos(lot.yaw),s=Math.sin(lot.yaw);
  const front=lot.depth*.52,shop=-lot.width*.265,half=lot.width*.14;
  const rise=Math.max(...[-1,0,1].map(t=>{
   const u=shop+t*half;
   return r.ground(lot.x+u*c+front*s,lot.z-u*s+front*c)-lot.base;
  }));
  const frontage=rise>3.05?2:rise>1.08?1:0;
  const model=hillShops.get(lot.key)??(shops.has(lot.key)&&frontage===0?floors:null);
  const merchant=merchants[model];
  const key=merchant?'merchant'+model:style*18+floors*3+frontage;
  if(!batches.has(key))batches.set(key,{style,floors,frontage,merchant,rows:[]});
  batches.get(key).rows.push(lot);
 }
 let count=0;
 for(const {style,floors,frontage,merchant,rows} of batches.values()){
  const asset=townBuildings[style][floors-1][frontage];
  const mesh=new T.InstancedMesh(merchant?packedGeometry(merchant):geometry(asset),
   new T.MeshStandardMaterial({vertexColors:true,roughness:.78,side:T.DoubleSide}),rows.length);
  const axis=new T.Vector3(0,1,0);
  rows.forEach(({key,x,z,yaw,width,depth,base},i)=>{
   const pose=new T.Matrix4().compose(new T.Vector3(x,base,z),
    new T.Quaternion().setFromAxisAngle(axis,yaw),
    new T.Vector3(width/asset.width,1,depth/asset.depth));
   mesh.setMatrixAt(i,r.graph.place(key,pose));
   mesh.setColorAt(i,tint(key));
  });
  owners(mesh,'town-buildings.js',rows.map(row=>row.key));
  mesh.userData.townLod='detail';
  mesh.userData.frontage=frontage;
  if(merchant){
   mesh.name='market.merchant.'+floors;
   mesh.userData.anchors=merchant.anchors;
  }
  scene.add(mesh);
  count+=rows.length;
 }
 return count;
}
