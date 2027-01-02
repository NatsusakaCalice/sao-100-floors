// MIT · AI-assisted · 澄階水都. Local +Z faces the street.
import {owners,works,reference,contactLevel} from './objects.mjs';
import * as T from '../floor-041/three.module.min.js';
import {aqueduct} from './aqueduct.js';
import {parcels} from './parcels.mjs';
import {buildTownBuildings} from './town-buildings.js';
import {buildTownPortal} from './town-portal.js';
// Dry, contour-following neighbourhood streets. Only the first/last points
// marked by a tie meet a through route. Short spurs end at a square or quay.
export function townStreets(r){
 const streets=[];
 function street(zone,width,points,ties=[0]){
  for(const end of ties){
   const i=end?points.length-1:0,[x,z]=points[i];
   const distance=([a,b])=>Math.hypot(x-a,z-b);
   points[i]=r.roads.reduce((p,q)=>distance(p)<distance(q)?p:q).slice(0,2);
  }
  const path=new T.CatmullRomCurve3(points.map(([x,z])=>new T.Vector3(x,0,z)));
  const line=path.getSpacedPoints(Math.ceil(path.getLength()/5));
  line[line.length-1]=path.points.at(-1);
  for(let i=1;i<line.length;i++)streets.push([line[i-1].x,line[i-1].z,line[i].x,line[i].z,width,zone]);
 }
 street('gate',11,[[383,-1362],[408,-1380],[420,-1400]]);
 street('falls',7,[[-166,-1279],[-157,-1320],[-141,-1360],[-126,-1420],[-122,-1480],[-143,-1530],[-132,-1570]]);
 street('falls',7,[[-509,-1436],[-510,-1453],[-556,-1487],[-504,-1520],[-462,-1540]]);
 street('falls',4,[[-290,-1340],[-282,-1350],[-280,-1360],[-280,-1384],[-280,-1411]]);
 street('capital',10,[[295,-716],[323,-725],[325,-789],[338,-858],[320,-914],[320,-938],[320,-960],[320,-986],[320,-1006],[307,-1050],[320,-1112],[306,-1166],[285,-1182]],[0,1]);
 street('capital',8,[[122,-984],[193,-996],[240,-976],[256,-922],[230,-870],[172,-842]],[0,1]);
 street('capital',8,[[621,-665],[617,-709],[591,-755],[587,-848],[554,-964],[524,-1035],[540,-1110],[607,-1112],[627,-1040],[639,-900],[647,-810]]);
 street('capital',7,[[159,-1152],[196,-1117],[202,-1080],[244,-1062],[270,-1088]]);
 street('village',6,[[-596,-639],[-611,-566],[-632,-515],[-608,-448],[-575,-414],[-520,-425],[-470,-437],[-450,-429]],[0,1]);
 // Small pedestrian links cross the market and join both sides of the village common.
 street('lane',3.2,[[275,-962],[320,-962],[365,-962]],[]);
 street('lane',3.2,[[-660,-448],[-628,-448],[-608,-448],[-580,-457],[-550,-470]],[]);
 street('lane',3.2,[[429,-1459],[439,-1469],[451,-1474],[451,-1480]],[]);
 return streets;
}
export function buildCity(scene,r,streets,flow){
 const graph=r.graph;
 const stone=0xffebc3,slate=0x315761,gold=0xe3ad51,teal=0x138581,
  glass=0x57e2ea,red=0xce593d,wood=0x874934,light=0xffdf87;
 const pi=Math.PI,{sin,cos,hypot}=Math,batches=new Map(),bins=new Map();
 const shape={box:new T.BoxGeometry(),post:new T.CylinderGeometry(.5,.5,1,12),
  roof:new T.ConeGeometry(.71,1,4).rotateY(pi/4),orb:new T.SphereGeometry(.5,12,8),
  dome:new T.SphereGeometry(.5,32,12,0,2*pi,0,pi/2)};
 const V=T.Vector3,up=new V(0,1,0),matrix=new T.Matrix4();
 let group=scene,id='plaza';
 function part(kind,color,x,y,z,w,h,d,angle=0,alpha=1){
  const townShell=group===scene&&id.startsWith('house.');
  const key=group.id+kind+alpha+(townShell?'shell':'');
  if(!batches.has(key))batches.set(key,{group,kind,alpha,townShell,rows:[]});
  const q=typeof angle==='number'?new T.Quaternion().setFromAxisAngle(up,angle):angle;
  const transform=matrix.compose(new V(x,y,z),q,new V(w,h,d)).clone();
  if(group===scene)graph.place(id,transform);
  batches.get(key).rows.push([transform,color,id]);
 }
 const box=(...args)=>part('box',...args);
 function beam(c,a,b,w){
  const v=new V(...b).sub(new V(...a)),m=new V(...a).addScaledVector(v,.5);
  part('box',c,m.x,m.y,m.z,w,v.length()+.08,w,new T.Quaternion().setFromUnitVectors(up,v.normalize()));
 }
 function arc(c,point,w,n=12){
  for(let i=0;i<n;i++)beam(c,point(i/n),point((i+1)/n),w);
 }
 function solid(x,z,w,d,a=0){
  const c=cos(a),s=sin(a),u=x,v=z;
  const [cx,cz,radius,hit]=graph.footprint(id,x,z,hypot(w,d)/2+1,(p,q)=>
   Math.abs((p-u)*c-(q-v)*s)<w/2+.4&&Math.abs((p-u)*s+(q-v)*c)<d/2+.4);
  x=cx;z=cz;
  for(let i=Math.floor((x-radius)/32);i<=Math.floor((x+radius)/32);i++)
   for(let j=Math.floor((z-radius)/32);j<=Math.floor((z+radius)/32);j++){
    const k=i*256+j;
    if(!bins.has(k))bins.set(k,[]);
    bins.get(k).push(hit);
   }
 }
 r.blocked=(x,z)=>bins.get(Math.floor(x/32)*256+Math.floor(z/32))?.some(hit=>hit(x,z))??false;
 function column(x,z,top,w){
  const base=r.ground(x,z)-3;
  solid(x,z,w*1.4,w*1.4);
  part('post',stone,x,(base+top)/2,z,w,top-base,w);
  for(const y of [top-1.1,top-.3,base+3.6])part('post',y===top-.3?gold:slate,x,y,z,w*1.4,.48,w*1.4);
 }
 id='portal';
 // The authored arch sits beside the central view, with a clear pedestrian
 // opening and two parcel-aware pier collisions.
 for(const x of [445,457])solid(x,-1480,2.95,2.65);
 buildTownPortal(scene,r,451,-1480);
 id='glass';
 aqueduct(scene,r,flow,{part,box,beam,arc,solid});
 id='market';
 // The former half-sphere, ribs and central mast blocked both commercial
 // streets at eye level. The town-dressing layer now owns this open square.
 // Waterwheel and mill. The axle crosses the east bank, outside the road.
 id='mill';
 const [wx,wy,wz]=reference(r,id);
 const wheel=new T.Group();wheel.name='水輪街磨坊';scene.add(wheel);wheel.position.set(wx,wy,wz);
 id='mill.rotor';graph.attach(id,wheel);group=wheel;
 for(const x of [-2,2])arc(wood,t=>[x,10*sin(2*pi*t),10*cos(2*pi*t)],.94,32);
 for(let i=0;i<20;i++){
  const t=i*pi/10;
  beam(gold,[0,0,0],[0,10*sin(t),10*cos(t)],.55);
  box(teal,0,10*sin(t),10*cos(t),5,1.6,.62,new T.Quaternion().setFromAxisAngle(new V(1,0,0),-t));
 }
 group=scene;id='mill';
 box(wood,wx+7,wy,wz,30,1.8,1.8);
 for(const x of [wx-6,wx+6]){
  column(x,wz,wy-.8,1.6);
  part('orb',gold,x,wy,wz,2.2,2.2,2.2);
 }
 // Splitter with two lifted gates, a roofed gallery and brass gauge marks.
 id='split';
 const [sx,sy,sz]=reference(r,id);
 for(const x of [sx-13,sx,sx+13]){
  column(x,sz,sy+8,2.6);
  for(let j=0;j<9;j++)box(gold,x,sy-6+j,sz+1.4,j%2?.8:1.7,.16,.28);
 }
 for(const x of [sx-6.5,sx+6.5]){
  box(teal,x,sy-1,sz,10.5,7,.9);
  for(const s of [-1,1])box(gold,x+s*4,sy+2,sz,.35,12,1.1);
  part('orb',gold,x,sy+1,sz+1,1.8,1.8,.6);
 }
 box(stone,sx,sy+8,sz,31,1.2,6);
 part('roof',teal,sx,sy+11,sz,35,6,10);
 // Sluice racks on the two existing branches. Leave the centre open so
 // the water sheet remains continuous from the reach above to the tail.
 for(const key of ['intake','reservoir']){
  id=key;
  const [x,y,z]=reference(r,id),across=key==='intake';
  const fit=(color,u,h,v,w,b,d)=>across?box(color,x+v,y+h,z+u,d,b,w):box(color,x+u,y+h,z+v,w,b,d);
  for(const side of [-1,1]){
   const u=side*9;
   column(x+(across?0:u),z+(across?u:0),y+4,2);
   fit(teal,u,4.4,0,3.1,.8,3.1);
   fit(gold,u,5,0,1.7,.45,1.7);
   fit(slate,u*.73,-2,0,4,4,.9);
   for(let i=0;i<4;i++)fit(gold,side*(5+i),-.9,0,.24,6,.98);
  }
  fit(stone,0,3,0,19,.65,1.7);
  fit(gold,0,3.45,0,19,.23,1.85);
  fit(wood,0,1.45,0,15,.6,.65);
  fit(teal,0,1,0,8,2,.65);
  fit(gold,0,1.1,0,1.9,1.9,.84);
 }
 id='dry';
 // Dry Street: mineral stains and empty troughs distinguish the three closed bays.
 for(let i=-3;i<=3;i++){
  const x=-993+i*10,z=-926,dry=Math.abs(i)<=1;
  solid(x,z+1.75,10,9.5);
  box(stone,x,102,z,10,36,6);
  box(slate,x,98,z+3.1,8,18,.4);
  part("orb",slate,x,107,z+3.1,8,8,.4);
  arc(gold,t=>[x+4*cos(pi*t),107+4*sin(pi*t),z+3.55],.68);
  for(const s of [-1,1])column(x+s*4.7,z+3.5,113,1);
  for(const y of [114,118]){
   box(teal,x,y,z+3.4,10,.9,2.8);
   for(let k=-4;k<=4;k++)part('orb',k%2?0xf49888:light,x+k,y+.8,z+4,1.1,1.18,1.15);
  }
  const foot=r.ground(x,z+5);
  box(stone,x,foot+.4,z+5,9,1.7,3);
  box(dry?0xbda47e:glass,x,foot+1.28,z+5,8,.1,2);
  if(dry)for(let j=-2;j<=2;j++)box(0xbfb498,x+j,109,z+3.34,.2,2+cos(j*4),.12);
 }
 // Covered feeder through the retaining wall and a buried, shared return.
 id='bypass';
 const drawn=new Set();
 for(const path of r.wings){
  for(let i=1;i<path.length;i++){
   if(i===4)continue; // open curtain
   const a=path[i-1],b=path[i],key=[a,b].join();
   if(drawn.has(key))continue;
   drawn.add(key);
   const p=new V(a[0],a[2],a[1]),q=new V(b[0],b[2],b[1]),axis=q.clone().sub(p);
   const mid=p.lerp(q,.5);
   part('post',i<4?teal:slate,mid.x,mid.y,mid.z,1.3,axis.length()+.2,1.3,
    new T.Quaternion().setFromUnitVectors(up,axis.normalize()));
   part('orb',gold,b[0],b[2],b[1],1.58,1.58,1.58);
  }
  const [x,z,h]=path[3],bottom=path[4][2];
  box(gold,x,h,z-.3,6.6,.48,1.35);
  box(glass,x,(h+bottom)/2,z,6,h-bottom+.12,.62,0,.72);
  for(let k=-2;k<=2;k++)box(0xbdffff,x+k,bottom+.06,z+.6,.7,.12,.67);
 }
 // West harbour. Berths follow the straight reach above the crossing.
 id='harbour';
 const [hx,hz]=works.harbour.contact;
 for(const z of [hz-40,hz]){
  const y=contactLevel(r,graph.planar(id,hx,z));
  box(wood,hx-11,y+.8,z,9,1.2,34);
  solid(hx-11,z,9,34);
  for(const s of [-1,1]){
   box(wood,hx-8,y,z+s*14,1.2,6,1.2);
   box(teal,hx+s*3,y+1,z,.55,1.6,22);
  }
  box(wood,hx,y+.55,z,6,1.1,23);
  part('roof',red,hx,y+4,z-4,8,3,11);
  box(stone,hx,y+2,z-4,5,2,8);
  for(let i=0;i<3;i++)box(gold,hx,y+2,z+3+i*2,4,2,1.85);
 }
 // The guild belfry marks the east bank. A much smaller well and lantern
 // mark the village common without repeating the capital skyline.
 id='belfry';
 const bellY=r.ground(583,-1000);
 solid(583,-1000,18,18);
 box(stone,583,bellY+14,-1000,18,38,18);
 for(const dy of [4,21,32,42])box(dy===32?gold:slate,583,bellY+dy,-1000,20,1,20);
 for(const dx of [-8,8])for(const dz of [-8,8]){
  part('post',stone,583+dx,bellY+37,-1000+dz,2,10,2);
  part('orb',gold,583+dx,bellY+43,-1000+dz,2.4,4,2.4);
 }
 for(const side of [-1,1])for(const u of [-5,0,5]){
  box(teal,583+u,bellY+14,-1000+9*side,2.8,12,.5);
  box(teal,583+9*side,bellY+14,-1000+u,.5,12,2.8);
 }
 part('dome',gold,583,bellY+35,-1000,8,13,8);
 part('orb',wood,583,bellY+34,-1000,2,3,2);
 part('roof',teal,583,bellY+51,-1000,23,18,23);
 part('orb',gold,583,bellY+61,-1000,3,5,3);
 id='well';
 const well=r.ground(-622,-439);
 solid(-622,-439,7,7);
 part('post',stone,-622,well-.6,-439,7,3.2,7);
 part('post',glass,-622,well+1,-439,5.8,.13,5.8);
 for(const s of [-1,1])box(wood,-622+3*s,well+2,-439,.46,6,.46);
 part('roof',red,-622,well+6,-439,9,4,9);
 part('orb',light,-622,well+3,-439,1.4,1.9,1.4);
 const lots=[],modelled=[];
 function house(x,z,a,floors,style,key,width=16,depth=14){
  id=key;
  const c=cos(a),s=sin(a),front=depth*.52,u=width*.265;
  const doorX=x+u*c+front*s,doorZ=z-u*s+front*c;
  // Frontage follows the actual approach rather than the sloping lot centre.
  const h=key==='mill.house'?r.ground(x,z):r.ground(doorX,doorZ),top=h+floors*4.5;
  const facade=(color,u,y,v,w,b,d)=>box(color,x+u*c+v*s,y,z-u*s+v*c,w,b,d,a);
  solid(x,z,width,depth,a);lots.push([x,z]);
  if(key!=='mill.house'){
   modelled.push({key,x,z,yaw:a,floors,style,width,depth,base:h});
   facade([stone,0xf1bb89,0xebe0cb,0xefab89][style],0,h+floors*2.25,0,width-.2,floors*4.5,depth-.2);
   part('roof',style%2?red:teal,x,top+1.65,z,width*1.036,3.3,depth*1.048,a);
   return;
  }
  if(width<16){
   // Close-set shop houses use the same transform and collision registry as old lots.
   const front=depth/2,base=[stone,0xf1bb89,0xebe0cb,0xefab89][style];
   facade(base,0,(h-1.7+top)/2,0,width-.2,top-h+1.7,depth-.2);
   part('roof',style%2?red:teal,x,top+1.65,z,width+.8,3.3,depth+.8,a);
   facade(wood,0,h+1.45,front+.13,1.5,2.8,.15);
   facade(teal,0,h+3.2,front+.27,width*.58,.58,.2);
   for(const side of [-1,1])for(let j=1;j<floors;j++){
    const y=h+2.1+j*4.5;
    facade(glass,side*width*.24,y,front+.28,1.36,1.58,.13);
   }
   return;
  }
  facade([stone,0xf1bb89,0xebe0cb,0xefab89][style],0,(h-7+top)/2,0,16,top-h+7,14);
  facade(slate,0,h-1.6,0,16.5,5,14.5);
  facade(gold,0,top,0,17,.48,15);
  part('roof',style%2?red:teal,x,top+2.8,z,19,5.6,17,a);
  for(const side of [-1,1]){
   for(let j=0;j<floors;j++)for(let k=-1;k<=1;k++){
    const y=h+2.4+j*4.5;
    facade(slate,k*5,y,side*7.08,2.9,3.5,.22);
    facade(j===0&&!k?wood:0x61b9bb,k*5,y,side*7.24,2.35,3,.14);
    facade(stone,k*5,y-1.6,side*7.38,3.3,.28,.68);
   }
   facade(stone,side*7.55,(h+top)/2,7.1,.74,top-h,.52);
  }
  for(let j=-6;j<=6;j++)facade(j%2?stone:[teal,red,slate,gold][style],j,h+4.25,8.35,1,.42,3);
  if(style===3)for(let j=-2;j<=2;j++)facade([red,gold,teal][(j+2)%3],j*2.8,h+6.9,8,2.2,3.8,.15);
 }
 house(wx+26,wz,-pi/2,3,1,'mill.house');
 const counts={capital:0,village:0,falls:0};
 for(const [key,zone,x,z,yaw,floors,style,,width,depth] of parcels){
  if(Object.hasOwn(counts,zone))counts[zone]++;
  house(x,z,yaw,floors,style,key,width,depth);
 }
 for(const {group:parent,kind,alpha,townShell,rows} of batches.values()){
  const material=alpha===1?new T.MeshLambertMaterial():new T.MeshPhongMaterial({
   transparent:true,opacity:alpha,side:T.DoubleSide,depthWrite:false,specular:0x99eeee,shininess:55});
  const mesh=new T.InstancedMesh(shape[kind],material,rows.length);
  rows.forEach(([m,c],i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,new T.Color(c))});
  owners(mesh,'city.js',rows.map(row=>row[2]));
  if(townShell)mesh.userData.townLod='shell';
  parent.add(mesh);
 }
 const detailed=buildTownBuildings(scene,r,modelled);
 function update(time){
  wheel.rotation.x=time*.32;
 }
 update(0);
 return {update,houses:lots.length,counts,detailed};
}
