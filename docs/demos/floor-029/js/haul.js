import * as T from 'three';
import {Kit,mat4} from './build.js';
import {smooth} from './util.js';

// 每位行人只在首次承接這類貨物時建立模型，切區保留、隱藏。
function pack(kind,mats){
 const k=new Kit();
 const box=(x,y,z,w,h,d,color)=>k.box('wood',w,h,d,mat4(x,y,z),color);
 if(kind==='timber'){
  for(let i=0;i<3;i++){
   const y=i*.145-.14;
   k.cyl('wood',.082,.086,.87,mat4(0,y,0,0,0,Math.PI/2),'#79462b',9);
   for(const s of [-1,1])k.cyl('wood',.066,.066,.01,mat4(.437*s,y,0,0,0,Math.PI/2),'#eac085',9)
  }
 }else{
  for(let j=0;j<4;j++)box(0,j*.093-.14,0,.49,.087,.31,j%2?'#b16b38':'#de9e55');
  if(kind==='ore')for(let i=0;i<7;i++)
   k.add('iron',new T.OctahedronGeometry(1),mat4(.13*Math.sin(i*2.4),.19,.076*Math.cos(i*2.4),0,i,.32,.095,.12+i%3*.035,.08),i%2?'#93e4ff':'#aa85e0');
  else box(0,0,-.16,.48,.052,.018,'#b23823')
 }
 for(const s of [-1,1]){
  k.box('iron',.043,.435,.33,mat4(.173*s,0,0),'#44362b');
  box(.17*s,0,.19,.025,.44,.25,'#543929')
 }
 const o=k.build(mats,{cast:false});o.position.set(0,.03,-.29);o.name=kind;return o
}
export function unload(h){
 if(h.bundle)h.bundle.visible=false;
 h.bundle=null;h.lean=0;h.load=false
}
export function carry(h,kind,slot,mats){
 if(!kind){if(h.bundle)unload(h);return}
 if(h.bundle?.name!==kind){
  unload(h);h.packs??={};
  h.bundle=h.packs[kind]??=pack(kind,mats);h.b.Chest.add(h.bundle)
 }
 // 走向站頭時負重，卸下後空手折返。交接動作在停步期間完成。
 const k=smooth(.5,1.35,slot.pause);
 const amount=slot.dir>0?1-k:slot.path?.handoff?Number(slot.pause>=1.38):k;
 h.load=amount>.05;h.lean=amount*.12;
 const o=h.bundle;o.visible=h.load;o.scale.setScalar(.86+.14*amount);
 o.position.y=.03-.58*(1-amount);o.position.z=-.29-.18*(1-amount)
}
