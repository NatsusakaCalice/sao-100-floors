// 外航共用本鎮工匠、冬季模型、光照。共用材質的生命週期屬於 World。
import {wayside} from './wayside.js';
import * as T from 'three';
import {Kit,mat4,hullGeo,icicles} from './build.js';
import {house,lantern} from './house.js';
import {arch,turret,column,warden,prow} from './landmark.js';
import {Forest} from './flora.js';
import {Props} from './props.js';
import {pools,festoon} from './lumen.js';
import {rng} from './util.js';

const paints=['#9e4334','#446b58','#397795','#77392e','#507485','#514a85','#714066','#875834'];
export function* quays(g,i,root,env,marks,trees,ships,villages){
 const W=g.W,k=new Kit(),Y=env.floorY,col=env.col,paint=paints[i],rand=rng(910+i);
 k.lantern=(...args)=>lantern(k,...args);
 const halo=[],lines=[],lots=[],shared=new Set(),winter=g.A?.glb?.winter?.scene;
 const pr=winter&&new Props(winter,W.glow);
 const free=(x,z,r)=>marks.every(m=>Math.hypot(x-m.x,z-m.z)>r+3)&&lots.every(([a,b,d])=>Math.hypot(x-a,z-b)>r+d);
 function prop(name,x,z,a=0,s=1,r=0){
  if(!free(x,z,r))return;
  pr?.put(name,x,Y(x,z),z,a,s);
  if(r){col.circle(x,z,r);lots.push([x,z,r])}
 }
 // 曲折市街、林場、燈站與礦井入口
 for(let side of [-1,1]){
  const a=-side*Math.PI/2;
  for(let n=0;n<5;n++){
   yield;
   if([[0,1,2,3,4],[3],[4],[2,4],[],[0,3,4],[4],[1,3]][i].indexOf(n)<0)continue;
   const z=148-12*n+(side===1?2:0),x=side*(11+Math.sin(i+n)*2+(n===2?7:0));
   if(!free(x,z,5))continue;
   const h=Y(x,z),seed=30*i+2*n+side;
   if(W?.mats){
    if((i===6||i===7)&&n%2===0)turret(k,3.2,12,mat4(x,h-1,z),{roof:7,seed,flag:paint,win:[a,0]});
    else k.at(mat4(x,h-.46,z,0,a),q=>house(q,{seed,w:7,d:6.8,floors:1+(n+i)%2,paint:n%2?paint:'#bca584',style:n%2?'boards':'plaster',balcony:n===1,hoist:n===3,awning:n%2?paint:null,back:false}));
    k.box('stone',7,3,6.8,mat4(x,h-1.9,z,0,a),'#878483')
   }
   col.box(x,z,7.4,7.6,a,17);lots.push([x,z,5]);
   halo.push([x-side*4,h+2,z,1])
  }
  for(let n=0;n<7;n++){
   if(i!==0&&i!==5&&n%3!==0)continue;
   const x=side*4.5,z=145-7*n;
   prop(['crates','stall_a','sled','stall_b','bench','planter','shelter'][(n+i)%7],x,z,a,.91,n%2?1.25:.76);
  }
  for(let n=0;n<18;n++){
   const z=151-n*14,x=side*(3.8+(n%3)*.38);
   if(!free(x,z,.35))continue;
   prop('lamp',x,z,a,1.1,.34);halo.push([x,Y(x,z)+2.6,z,1.2])
  }
 }
 for(let z of (i===0?[144,130,116,102]:i===5?[138,112]:[102])){
  const ends=[-1,1].map(s=>{
   const x=s*4.1,h=Y(x,z)+6.3;
   k.cyl('wood',.14,.09,7,mat4(x,h-3.25,z),'#796152');k.cyl('iron',.19,.19,.24,mat4(x,h,z),'#a69372');
   return [x,h,z]
  });lines.push([...ends,1.25])
 }
 // 各區入口輪廓與王庭
 yield;
 for(const m of [...marks.filter(m=>m.kind==='chief'),{x:0,z:90}]){
  const gate=m.z===90,rx=gate?7:17;
  for(const side of [-1,1]){
   const x=m.x+side*rx,z=m.z,y=Y(x,z);
   if(!free(x,z,3))continue;
   col.circle(x,z,2.4);lots.push([x,z,3]);
   if(!W?.mats)continue;
   if(i===0||i===7||i===5)turret(k,2.35,i===7?23:12,mat4(x,y-1,z),{roof:i===5?9:6,seed:i+5,flag:paint,low:g.q.low});
   else if(i===1||i===3){yield;k.at(mat4(x,y,z,0,-side*.5),q=>warden(q,8,new T.Matrix4()))}
   else {column(k,x,y-1,z,1.25,11);icicles(k,x-2,x+2,y+10,z+1.6,17,i+2,2)}
   if(!gate)prop('brazier',x-side*5,z,0,1.4,.7)
  }
  if(gate&&W?.mats)k.at(mat4(0,Math.max(Y(-7,90),Y(7,90))+5,90),q=>arch(q,6.9,5,1.1,1.45))
 }
 yield;
 const ambient=wayside(i,k,env,trees,free,lines,halo,paint);
 if(!W?.mats)return {shared,ambient};
 for(const [x,y,z,n] of ships){yield;k.at(mat4(x,y+3,z,0,0,.1),q=>{
  q.add('hull',hullGeo(30,6,5,30,12,i===3?.1:0,n+1),null,'#a18b75');
  q.box('pier',7,.38,23,mat4(),'#b69a82');
  for(const s of [-1,1]){
   q.beam('wood',[s*5,0,0],[0,22,0],.089,.089,'#614838',6);
   for(let l=-9;l<=9;l+=3)q.beam('wood',[s*3,-3,l],[s*(6-.022*l*l),.9,l],.28,.34,'#916f54');
  }
  prow(q,mat4(0,0,14));q.cyl('wood',.44,.26,27,mat4(0,13,0),'#937052');
  for(let row=0;row<3;row++){
   const w=15-3*row,h=8+row*6;
   q.box('wood',w+.8,.28,.29,mat4(0,h+5.5,0),'#89654b');
   for(let j=-4;j<=4;j++)q.box('cloth',w/9+.02,5.3,.11,mat4(j*w/9,h+2.72,1.4-.08*j*j,0,.13*j),j%2?paint:'#e4cea6')
  }
 })}
 yield;
 for(let n=0;n<390;n++){
  const x=(rand()-.5)*440,z=(rand()-.5)*440;
  if(Math.abs(x)<5||Math.hypot(x,z)>233||!free(x,z,1))continue;
  prop(i===2||i===4||n%3===0?'bank_a':n%2?'holly':'bush',x,z,rand()*6,.6+rand()*.65)
 }
 // 村屋共用同一組模型。依距離挑近屋，省去逐戶重建。
 const cabins=new Kit();cabins.lantern=(...args)=>lantern(cabins,...args);
 house(cabins,{w:7,d:5,floors:1,seed:i+52,paint,chim:true,back:true});
 const model=yield* cabins.steps(W.mats),instances=[],matrix=new T.Matrix4();
 for(const m of model.children){
  const o=new T.InstancedMesh(m.geometry,m.material,villages.length);
  o.name=m.name;o.castShadow=!g.q.low&&m.castShadow;o.receiveShadow=true;
  o.frustumCulled=false;root.add(o);instances.push(o);shared.add(m.material)
 }
 let lastX=Infinity,lastZ=Infinity;
 function showVillage(p){
  if(Math.hypot(lastX-p.x,lastZ-p.z)<5)return;
  lastX=p.x;lastZ=p.z;let n=0;
  for(const [x,y,z,s] of villages){
   if(Math.hypot(x-p.x,z-p.z)>(g.q.low?112:184))continue;
   matrix.makeScale(s,s,s).setPosition(x,y,z);
   for(const o of instances)o.setMatrixAt(n,matrix);
   n++
  }
  for(const o of instances){o.count=n;o.instanceMatrix.needsUpdate=true}
 }
 const street=yield* k.steps(W.mats,{cast:!g.q.low});root.add(street);
 street.traverse(o=>{if(o.material)shared.add(o.material)});
 yield;pr.low=g.q.low;pr.build(root,{cast:!g.q.low});winter.traverse(o=>{if(o.material)shared.add(o.material)});
 yield;
 const local={...W,g:root,halo,floorY:Y};pools(local);
 festoon(local,lines,{size:.12,step:.58,hue:[[3.6,1.6,.46],i===5?[.42,2,3]:[3,2.1,1.2]]});
 yield;
 const forest=trees.length?new Forest(root,trees,winter,W.tex,W.su.uT,{near:g.q.low?22:64,full:g.q.low?5:16}):null;
 return {shared,forest,showVillage,ambient}
}
