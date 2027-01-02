// MIT · AI-assisted · R1 scene authoring. Compile once per build, never transform a shared mesh.
import {Matrix4,Vector3,Group} from '../floor-041/three.module.min.js';
import {works,arrivals} from './objects.mjs';
import {parcels} from './parcels.mjs';

// Translation is in parent metres, yaw in radians, scale in local XYZ.
// Both the game and private tool rebuild from this same set of overrides.
export const placements={};

// Named hydraulic frames. Reference endpoints are the original authoring datum.
// Live endpoints come from the very same channel grid used by the renderer.
const reaches={
 'river.source':[0,5,25,-1728,28,-1690],
 'river.return':[5,9,-508,-728,-443,-685],
 'river.west':[0,10,40,-1540,20,-1240],
 'river.marsh':[0,23,-810,1030,-810,1260],
 'river.east':[1,16,614,688,700,1100],
 'river.mill':[2,6,750,-1150,690,-1000],
 'river.glass':[2,2,400,-1200,550,-1278],
 'river.split':[3,0,400,-1200,594,-570],
 'river.flower':[5,2,-900,-1000,-1000,-1000]
};
const lakes={'pool.south':[1,450,1510],'pool.ferry':[2,-690,1520],'pool.reeds':[3,-810,825]};
const waterParents={
 intake:'river.flower',reservoir:'river.split',ruin:'river.east',mill:'river.mill',
 split:'river.split',gauge:'river.marsh',ford:'river.marsh',harbour:'river.west',
 ferry:'pool.ferry',reeds:'pool.reeds',lake:'pool.south',glass:'river.glass'
};
// Boat ID, basin, X, Z, heading, hull size and sail colour.
export const moorings=[
 ['boat.1','pool.ferry',-838,1539,-.7,.92,'brick'],['boat.2','pool.ferry',-799,1500,.9,.7,'brass'],
 ['boat.3','pool.ferry',-690,1552,1.1,.9,'brick'],['boat.4','pool.south',451,1136,-.2,1.02,'brick'],
 ['boat.5','pool.south',478,1118,.8,1.24,'jade'],['boat.6','pool.south',403,1164,-.63,1.38,'brass'],
 ['boat.7','pool.south',522,1223,-.6,1.65,'brick'],['boat.8','pool.south',396,1357,.6,2,'brass'],
 ['boat.9','pool.south',677,1450,1.13,2,'brick'],['boat.10','pool.south',147,1575,.9,1.4,'jade'],
 ['boat.11','pool.south',439,1780,-.25,1.75,'brick']
];
const districts={
 'town.gate':[420,-1450],'town.capital':[320,-960],'town.falls':[-280,-1500],
 'town.village':[-608,-448],'town.quay':[0,-1360],'land.west':[-1650,-1100],'land.south':[0,2775]
};
const fixed=['terrain','water','banks','roads','bridges','tower','trees','grove','rush','headland','lotus','dry','bypass','promenade','spring'];
const vec=(v,label)=>{
 if(!Array.isArray(v)||v.length!==3||!v.every(Number.isFinite))throw Error('Invalid XYZ '+label);
 return v;
};
const matrix=([x,y,z],yaw,scale)=>new Matrix4().makeRotationY(yaw).scale(new Vector3(...scale)).setPosition(x,y,z);
const point=(m,x,y,z)=>new Vector3(x,y,z).applyMatrix4(m).toArray();
const unit=[1,1,1];
export function structure(r,edits=placements){
 const nodes=new Map(),aliases=new Map(),sites={},pending=new Set(Object.keys(edits));
 function get(id){
  const node=nodes.get(aliases.get(id)||id);
  if(!node)throw Error('Unknown R1 object '+id);
  return node;
 }
 function add(id,parent,origin,yaw=0,locked=false,override=null){
  if(nodes.has(id)||aliases.has(id))throw Error('Duplicate R1 ID '+id);
  const p=parent?get(parent):null;
  const base=matrix(origin,yaw,unit);
  const local=p?p.base.clone().invert().multiply(base):base.clone();
  const e=edits[id]??{};
  if(Object.hasOwn(edits,id)){
   if(locked||!edits[id]||Object.keys(e).some(k=>!['offset','yaw','scale'].includes(k)))throw Error('Invalid or locked placement '+id);
   pending.delete(id);
  }
  const offset=vec(e.offset??[0,0,0],id),scale=vec(e.scale??unit,id),angle=e.yaw??0;
  if(!Number.isFinite(angle)||scale.some(n=>n<=0||n>10))throw Error('Invalid rotation/scale '+id);
  const [x,y,z]=local.elements.slice(12,15);
  local.multiply(matrix([0,0,0],angle,scale)).setPosition(x+offset[0],y+offset[1],z+offset[2]);
  const world=override??(p?p.world.clone().multiply(local):local.clone());
  const changed=!!p?.changed||!!edits[id]||!!override;
  const delta=changed?world.clone().multiply(base.clone().invert()):new Matrix4();
  const node={id,parent,children:[],locked,base,world,local:override?world.clone():local,
   yaw:yaw-(p?.restYaw??0)+angle,restYaw:yaw,scale,changed,delta,inverse:delta.clone().invert()};
  nodes.set(id,node);p?.children.push(id);
  return node;
 }
 add('floor.045',null,[0,0,0],0,true);
 const root=(id,x=0,z=0)=>add(id,'floor.045',[x,0,z],0,true);
 for(const [id,pos] of Object.entries(districts))root(id,...pos);
 root('layers');
 for(const id of fixed)add(id,'layers',[0,0,0],0,true);
 for(const {id,x,y,z} of r.leaves)add(id,'spring',[x,y,z],0,true);
 const frames={};
 for(const [id,[channel,segment,x,z,u,v]] of Object.entries(reaches)){
  const path=r.channels[channel][1],[a,b]=path[segment],[c,d]=path[segment+1];
  const len=Math.hypot(u-x,v-z),now=Math.hypot(c-a,d-b);
  if(!Number.isFinite(now)||now<1)throw Error('Missing reach '+id);
  const yaw=Math.atan2(u-x,v-z),turn=Math.atan2(c-a,d-b);
  const moved=x!==a||z!==b||u!==c||v!==d;
  const n=add(id,'floor.045',[x,0,z],yaw,true,moved?matrix([a,0,b],turn,unit):null);
  n.yaw=turn;
  frames[id]={len,now,channel,segment,width:r.channels[channel][0]};
 }
 for(const [id,[index,x,z]] of Object.entries(lakes)){
  const {x:a,z:b,w,d}=r.basins[index];
  add(id,'floor.045',[x,0,z],0,true,x===a&&z===b?null:matrix([a,0,b],0,unit));
  frames[id]={index,w,d};
 }
 function bind(id,parent,x,z,yaw=0){
  const frame=get(parent),info=frames[parent];
  const [side,,along]=point(frame.base.clone().invert(),x,0,z);
  const offset=edits[id]?.offset??[0,0,0];
  vec(offset,id);
  if(offset[1]!==0)throw Error('Water datum is fixed for '+id);
  const station=info.len?along/info.len:null;
  const t=info.len?station*info.now:along;
  const [a,,b]=point(frame.world,side+offset[0],0,t+offset[2]);
  const inReach=info.len?
   Math.abs(side+offset[0])<=info.width*.65&&t+offset[2]>=-1&&t+offset[2]<=info.now+1:
   Math.hypot((side+offset[0])/info.w,(t+offset[2])/info.d)<1.1;
  if(!inReach||!r.wetAt(a,b))throw Error('Detached from '+parent+': '+id);
  const level=r.ground(a,b);
  const node=add(id,parent,[x,level,z],yaw);
  if(info.len&&info.now!==info.len){
   node.local.elements[14]+=t-along;
   node.world.multiplyMatrices(frame.world,node.local);
   node.delta.multiplyMatrices(node.world,node.base.clone().invert());
   node.inverse.copy(node.delta).invert();
  }
  node.binding={source:parent,station:info.len?(t+offset[2])/info.now:null,side:side+offset[0],level};
  return node;
 }
 function map(id,x,y,z){const n=get(id);return n.changed?point(n.delta,x,y,z):[x,y,z]}
 function planar(id,x,z){
  const [u,,v]=map(id,x,0,z);return [u,v];
 }
 for(const [id,site] of Object.entries(works)){
  const node=bind(id,waterParents[id],...site.contact);
  const contact=node.changed?planar(id,...site.contact):site.contact.slice();
  sites[id]={...site,contact,approach:planar(id,...site.approach),lift:site.lift*node.scale[1]};
 }
 function grounded(id,parent,x,z,yaw=0){
  const n=add(id,parent,[x,r.ground(x,z),z],yaw);
  // A free lot sits on the edited terrain. Attached parts inherit the
  // parent's full vertical displacement instead of choosing a second datum.
  if(n.changed&&parent.startsWith('town.')){
   const [a,,b]=n.world.elements.slice(12,15);
   if(!Number.isFinite(r.ground(a,b))||Math.hypot(a,b)>2798)throw Error('Outside floor '+id);
   const dy=r.ground(a,b)-r.ground(x,z);
   n.local.elements[13]+=dy;n.world.elements[13]+=dy;
   n.delta.elements[13]+=dy;n.inverse.copy(n.delta).invert();
  }
  return n;
 }
 for(const [id,parent,x,z] of [
  ['plaza','town.gate',420,-1450],['portal','plaza',451,-1480],
  ['market','town.capital',320,-960],['belfry','town.capital',583,-1000],
  ['well','town.village',-622,-439],['lodge','land.west',-1622,-1119],
  ['rim','land.south',0,2778],['ferry.sheds','ferry',-897,1513],
  ['marks','ford',-810,1116],['ferry.mark','ferry',-866,1524],
  ['mill.house','mill',768,-1130],['mill.rotor','mill',742,-1130],
  ['gauge.float','gauge',-796,1224],['lake.lights','lake',450,1090]
 ]){
  const n=id==='mill.rotor'?add(id,parent,[x,get(parent).binding.level+works.mill.lift,z]):grounded(id,parent,x,z);
  if(['mill.rotor','gauge.float'].includes(id)){
   n.locked=true;if(edits[id])throw Error('Driven attachment '+id);
  }
 }
 for(const [id,zone,x,z,yaw,,,alias] of parcels){
  const parent=id==='house.0001'||id==='house.0002'?'harbour':'town.'+zone;
  const n=grounded(id,parent,x,z,yaw);
  if(aliases.has(alias)||nodes.has(alias))throw Error('Duplicate alias '+alias);
  aliases.set(alias,id);n.alias=alias;
 }
 for(const [id,pool,x,z,yaw] of moorings)bind(id,pool,x,z,yaw);
 if(pending.size)throw Error('Unmatched placements '+[...pending]);
 // Convert authored rectangles/circles and walk surfaces through the same
 // inverse matrix used to convert mesh vertices back into local coordinates.
 function footprint(id,x,z,radius,fn){
  const n=get(id);
  if(!n.changed)return [x,z,radius,fn];
  const [a,b]=planar(id,x,z),m=n.delta.elements,i=n.inverse.elements;
  const reach=radius*Math.max(Math.abs(m[0])+Math.abs(m[8]),Math.abs(m[2])+Math.abs(m[10]));
  return [a,b,reach,(u,v)=>{
   const value=fn(i[0]*u+i[8]*v+i[12],i[2]*u+i[10]*v+i[14]);
   return typeof value==='number'?m[5]*value+m[13]:value;
  }];
 }
 function place(id,m){const n=get(id);return n.changed?m.premultiply(n.delta):m}
 function attach(id,group){
  const n=get(id);if(!n.changed)return;
  const wrapper=new Group();wrapper.matrixAutoUpdate=false;wrapper.matrix.copy(n.delta);
  group.parent.add(wrapper);wrapper.add(group);
 }
 // Multi-ended waterworks follow each intake/outfall independently.
 function port(id,parent,x,z){
  const p=get(parent),info=frames[parent];
  const [side,,along]=point(p.base.clone().invert(),x,0,z);
  const u=info.now/info.len*along;
  const [a,,b]=p.changed?point(p.world,side,0,u):[x,0,z];
  if(!r.wetAt(a,b))throw Error('Detached port '+id);
  const node=get(id);
  (node.ports??=[]).push({source:parent,station:along/info.len,side});
  return [a,b,r.ground(a,b)];
 }
 function finish(){
  for(const [id,site] of Object.entries(sites)){
   const [x,z]=site.approach;
   if(r.canWalk(x,z))continue;
   const landing=r.landingNear(x,z);
   if(!landing||Math.hypot(landing[0]-x,landing[1]-z)>16)throw Error('Blocked approach '+id);
   site.approach=landing;
   for(const [index,key] of Object.entries(arrivals))if(key===id)r.places[index-1].splice(1,2,...landing);
   for(const view of r.fieldViews)if(view[1]===x&&view[2]===z)view.splice(1,2,...landing);
  }
 }
 r.works=sites;
 r.places=r.places.map((row,i)=>{
  const key={0:'plaza',1:'market',9:'lodge',14:'rim'}[i];
  if(key)return [row[0],...planar(key,row[1],row[2]),...row.slice(3)];
  const site=sites[arrivals[i+1]];
  return site?[row[0],...site.approach,...row.slice(3)]:row;
 });
 return {nodes,get,map,planar,footprint,place,attach,port,finish};
}
