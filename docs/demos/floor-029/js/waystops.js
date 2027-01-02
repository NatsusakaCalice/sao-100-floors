// 雪原路站的樣子：共用一座避風亭、一盆火、一支指路牌，再放一件只有這裡有的東西。零件和材質用本鎮原有的
import {lantern} from './house.js';
import * as T from 'three';
import {mat4,snowSlab,hullGeo,icicles} from './build.js';
import {TAU} from './util.js';
const oak='#4f3a30',pale='#8d6a4b',stone='#7e8b96',iron='#4c5866',brass='#dba650',red='#a2362c',cream='#e6d9bd',teal='#3f6f73';
const cap=(k,x,y,z,w,d,s=1,h=.24)=>k.add('snow',snowSlab(w,d,h,s,5,5),mat4(x,y,z));
const spin=(n,f)=>{for(let i=0;i<n;i++)f(i/n*TAU,i)};
// solid：[x, z, 半徑]，以路站為中心
export const SOLID=[[-3.3,-3.2,.35],[3.3,-3.2,.35],[-3.3,-5.8,.35],[3.3,-5.8,.35],[0,-5.9,1.2],[-2,-5.9,1.2],[2,-5.9,1.2],[2.6,-.6,.6],[-4.6,1.4,.3]];
function shelter(k,seed){
 for(const s of [-1,1]){k.box('wood',.26,3.3,.26,mat4(s*3.3,1.5,-3.2),oak);k.box('wood',.26,2.6,.26,mat4(s*3.3,1.15,-5.8),oak)}
 k.box('wood',7.2,.24,.26,mat4(0,3.1,-3.2),pale);k.box('wood',7.2,.22,.24,mat4(0,2.45,-5.8),pale);
 k.box('boards',7.6,.12,4,mat4(0,2.95,-4.5,.24),'#5d4a3f');k.add('snow',snowSlab(7.8,4.1,.34,seed,9,6),mat4(0,3.03,-4.5,.24));
 for(let i=0;i<7;i++)k.box('boards',1,2.1,.08,mat4(-3+i,1.05,-5.92),i%2?'#6a5446':'#5c483c');
 k.box('wood',5.6,.1,.62,mat4(0,.5,-5.35),pale);for(const x of [-2.4,0,2.4])k.box('wood',.14,.48,.5,mat4(x,.24,-5.35),oak);
 icicles(k,-3.5,3.5,2.9,-2.6,17,seed,.5);
 // 火盆
 k.cyl('iron',.3,.56,.44,mat4(2.6,.62,-.6),iron,12);spin(3,a=>k.beam('iron',[2.6+Math.sin(a)*.46,0,-.6+Math.cos(a)*.46],[2.6,.66,-.6],.05,.05,iron,6));k.cyl('glow',.48,.4,.1,mat4(2.6,.86,-.6),'#ff9a4a',12);
 spin(5,a=>k.cyl('wood',.05,.05,.62,mat4(2.6+Math.sin(a)*.14,.92,-.6+Math.cos(a)*.14,1.1,a),'#2c211b',6));
 // 指路牌
 k.cyl('wood',.13,.1,3.2,mat4(-4.6,1.5,1.4),oak,8);cap(k,-4.6,3.1,1.4,.44,.44,seed,.16)
}
const sign=(k,a,i)=>{k.at(mat4(-4.6,2.7-i*.42,1.4,0,a),q=>{q.box('boards',.07,.3,1.25,mat4(0,0,.62),i%2?'#8a6e55':'#9a7f63');q.add('wood',new T.ConeGeometry(.21,.3,4).rotateX(Math.PI/2),mat4(0,0,1.36,0,0,Math.PI/4,.25,1,1),'#9a7f63');q.box('wood',.075,.05,.8,mat4(0,.02,.6),cream)})};
const EXTRA={
 notch:k=>{for(let i=0;i<12;i++)k.box('glow',.02,.03,i===11?.1:.2,mat4(3.15,.7+i*.15,-3.2),'#caa46a');k.cyl('wood',.2,.2,1.1,mat4(-1.9,.2,-2,Math.PI/2,.4),pale,9);k.cyl('wood',.2,.2,1.1,mat4(-1.5,.2,-1.9,Math.PI/2,.4),oak,9)},
 skiff:k=>{k.add('hull',hullGeo(7.4,1.5,1.1,18,8,0,5),mat4(-4.8,1.75,-2.6,Math.PI,.5),'#8a705c');cap(k,-4.8,1.7,-2.6,2.1,3.2,8,.4);for(const s of [-1,1])k.beam('wood',[-4.8+s*1.3,0,-4.4],[-4.8+s*.9,1.6,-4.4],.14,.14,oak)},
 balance:k=>{k.add('block',new T.DodecahedronGeometry(1.1,1),mat4(-4.4,.5,-3,0,.3,0,1.3,.8,1.1),stone);k.add('block',new T.DodecahedronGeometry(.9,1),mat4(-4.4,1.72,-3,.2,1.1,.12,1.7,.55,1),'#95a1ab');cap(k,-4.4,2.16,-3,2.3,1.4,3,.26)},
 fork:k=>{k.cyl('iron',.16,.1,5.4,mat4(-4.5,2.6,-2.6),iron,9);k.box('iron',.62,.86,.62,mat4(-4.5,5.4,-2.6),'#3a4450');k.box('glow',.4,.6,.06,mat4(-4.5,5.4,-2.27),'#ffc468');k.add('iron',new T.ConeGeometry(.56,.42,4),mat4(-4.5,6,-2.6,0,Math.PI/4),iron);cap(k,-4.5,6.1,-2.6,.7,.7,4,.14)},
 well:k=>{k.cyl('block',1.15,1.05,1,mat4(-4.6,.42,-2.9),stone,14,true);k.add('stone',new T.TorusGeometry(1.1,.14,6,18),mat4(-4.6,.94,-2.9,Math.PI/2),'#a3adb6');for(let i=0;i<7;i++)k.box('glow',.24,.02,.03,mat4(-4.6,.88-i*.12,-1.84),'#e8c98a');for(const s of [-1,1])k.box('wood',.14,2.4,.14,mat4(-4.6+s*1.2,1.2,-2.9),oak);k.cyl('wood',.12,.12,2.5,mat4(-4.6,2.2,-2.9,0,0,Math.PI/2),pale,8)},
 chime:k=>{for(const s of [-1,1])k.beam('wood',[-4.6+s*1.1,0,-2.8],[-4.6+s*.9,3.6,-2.8],.14,.14,oak);k.beam('wood',[-5.9,3.6,-2.8],[-3.3,3.6,-2.8],.13,.13,pale);for(let i=0;i<9;i++){const h=.5+i*.17;k.cyl('iron',.045,.045,h,mat4(-5.6+i*.25,3.4-h/2,-2.8),i%2?brass:'#8f9ca8',7)}},
 rope:k=>{for(let i=0;i<13;i++){const x=-3+i*.5;k.cyl('iron',.02,.02,.14,mat4(x,1.75,-5.82,Math.PI/2),i===9?'#f0f4f7':iron,5);if(i!==9)k.add('cloth',new T.TorusGeometry(.17,.055,6,14),mat4(x,1.5,-5.78),i%3?'#b89f74':'#a58a5e')}},
 sled:k=>{for(const s of [-1,1]){k.box('wood',.1,.1,2.9,mat4(-4.8+s*.46,.16,-2.6,0,.2),pale);k.beam('wood',[-4.8+s*.46,.2,-1.2],[-4.8+s*.46,.7,-.7],.08,.08,pale)}k.box('boards',1.1,.08,2.3,mat4(-4.8,.44,-2.7,0,.2),'#7d6350');for(let i=0;i<3;i++)k.box('cloth',1.16,.05,.06,mat4(-4.8,.5,-3.4+i*.7,0,.2),red)},
 anchor:k=>{k.beam('iron',[-4.6,.2,-3.4],[-5.5,3.2,-2.4],.26,.26,'#3c4651',8);k.add('iron',new T.TorusGeometry(1.5,.17,7,20,Math.PI),mat4(-4.5,1.5,-3.5,0,.7,Math.PI-.3),'#3c4651');k.add('iron',new T.TorusGeometry(.34,.08,6,16),mat4(-5.6,3.5,-2.3,0,.7),iron);for(let i=0;i<8;i++)k.add('iron',new T.TorusGeometry(.2,.055,5,10),mat4(-5.9-i*.3,2.5-i*.34,-1.9+i*.24,i%2*1.57,.7),iron);cap(k,-4.6,1.35,-3.5,1.3,.6,7,.2)},
 mast:k=>{k.cyl('wood',.26,.13,9,mat4(-4.7,4.2,-3,.03,0,.05),pale,10);k.beam('wood',[-6.3,6.2,-3],[-3.1,6.5,-3],.12,.12,oak);k.cyl('wood',.14,.42,.3,mat4(-4.9,8.5,-3),'#6d5a3c',9);k.beam('cloth',[-4.7,8.2,-3],[-2.2,0,-1.2],.02,.02,'#c8b78f');k.beam('cloth',[-4.7,8.2,-3],[-7.2,0,-1.6],.02,.02,'#c8b78f');k.box('cloth',1.5,.5,.05,mat4(-3.9,7.4,-3),teal)},
 hearth:k=>{k.box('block',1.5,1.3,1.2,mat4(-4.7,.55,-3),stone);k.box('glow',.66,.5,.06,mat4(-4.7,.5,-2.38),'#ff8a3c');k.box('block',.62,1.6,.62,mat4(-4.7,1.9,-3.2),'#6b7680');cap(k,-4.7,1.2,-3,1.6,1.2,6,.2);for(let j=0;j<4;j++)for(let i=0;i<5-j;i++)k.cyl('wood',.13,.13,.9,mat4(-6.9+i*.28+j*.14,.14+j*.23,-2.8,Math.PI/2),i%2?pale:oak,7)},
 echo:k=>{spin(5,(a,i)=>{const x=-5+Math.sin(a*.5-1)*3,z=-3-Math.cos(a*.5-1)*2.2;k.add('ice',new T.OctahedronGeometry(1,1),mat4(x,1.1+i%2*.5,z,.1,a,.1,.6,1.9+i%3*.4,.5),'#bfe0ee')})},
 spike:k=>{k.cyl('iron',.24,.07,2.6,mat4(-4.5,1.2,-2.7),'#59636e',6);k.cyl('iron',.4,.4,.2,mat4(-4.5,2.5,-2.7),brass,8);k.box('glow',.05,.5,.3,mat4(-4.28,1.5,-2.5),'#e8c98a');k.box('cloth',.9,.4,.03,mat4(-4,2.2,-2.7),red)},
 bridge:k=>{for(const s of [-1,1]){k.box('block',1.2,2.4,1.2,mat4(-7.4+s*2.6,.6,-2.8),stone);for(let i=0;i<9;i++)k.box('glow',.03,.03,.9,mat4(-7.4+s*2.6+.62,.1+i*.19,-2.8),i?'#8fa9b5':'#ffe0a0')}k.add('stone',new T.TorusGeometry(2.3,.34,6,16,Math.PI),mat4(-7.4,1,-2.8),'#8b97a1');cap(k,-7.4,3.3,-2.8,3.2,1.2,9,.3)},
 stairs:k=>{for(let i=0;i<16;i++)k.box('block',6.4-i*.1,.34,.8,mat4(-.2,-.1-i*.3,-8.2-i*.78),i%2?'#8793a0':stone);for(const s of [-1,1]){k.box('block',.9,5.2,1.1,mat4(-.2+s*3.8,2.2,-8),'#727e8a');k.box('block',.7,2.4,12,mat4(-.2+s*3.7,-.5,-13.4),'#6a7682');cap(k,-.2+s*3.8,4.8,-8,1.1,1.3,s+5,.3);k.box('glow',.3,.42,.3,mat4(-.2+s*3.8,3.4,-7.3),'#ffcf85')}k.box('block',9,.8,1.2,mat4(-.2,5,-8),'#7b8793');cap(k,-.2,5.4,-8,9.2,1.4,12,.36);spin(6,(a,i)=>k.add('ice',new T.OctahedronGeometry(1,1),mat4(-2.8+i*1.05,-.6+i%2*.7,-12-i%3,a,a*2,.2,.7,1.6,.6),'#b9dcec'))}
};
export function buildStop(Kit,s,arrows,far=false){const k=new Kit(),seed=s.id.length*7+Math.abs(s.x|0)%23;if(s.kind!=='stairs')shelter(k,seed);else{k.cyl('wood',.13,.1,3.2,mat4(-4.6,1.5,1.4),oak,8);k.cyl('iron',.3,.56,.44,mat4(2.6,.62,-.6),iron,12);k.cyl('glow',.48,.4,.1,mat4(2.6,.86,-.6),'#ff9a4a',12)}EXTRA[s.kind]?.(k);village(k,s.kind,far);arrows.forEach((a,i)=>sign(k,a,i));return k}

// 住宅與工坊沿避風亭兩側排開，正面朝道路。用站亭原本的材質合批。
// 嵌在牆裡的門板、玻璃、門楣只留露出的面。保留正面 UV 和外緣深度。
function inset(k,key,w,h,d,m,color,frontOnly=false){
 const geo=new T.BoxGeometry(w,h,d);
 const indices=geo.index.array;
 geo.setIndex(Array.from(indices.slice(frontOnly?24:0,30)));
 k.add(key,geo,m,color)
}
function village(k,kind,far){
 const roof={balance:'#984830',fork:'#326887',chime:'#3c675f'}[kind];
 if(!roof)return;
 for(const x of [-9,9])for(const z of [-4,-10]){
  const h=(z===-10?4.4:3.15)+(x>0?.35:0),front=z+2.34;
  k.box('block',5.5,1.1,4.7,mat4(x,.16,z),stone);
  k.box('boards',5.4,h-.5,4.6,mat4(x,h/2+.25,z),x<0?'#956546':'#735449');
  if(far){
   for(const side of [-1,1]){
    k.box('glow',1.1,1.17,.1,mat4(x+side*1.65,1.75,front),'#ffc378');
    k.box('snow',3.68,.42,5.75,mat4(x+1.51*side,h+.94,z,0,0,-side*.53),'#dae8ee');
   }
   k.box('boards',3.7,1,.22,mat4(x,h+.38,front),roof);
   if(z===-4)k.box('cloth',4.88,.12,1.3,mat4(x,2.9,front+.62,.18),roof);
   continue;
  }
  inset(k,'wood',1.16,2.35,.14,mat4(x,1.16,front),oak);
  for(const side of [-1,1]){
   const u=x+side*1.65;
   k.box('wood',.25,h,.25,mat4(x+side*2.58,h/2,front),oak);
   inset(k,'glow',1.1,1.17,.1,mat4(u,1.75,front),'#ffc378',true);
   for(const w of [-.59,0,.59])k.box('wood',.09,1.4,.14,mat4(u+w,1.75,front+.05),oak);
   for(const y of [1.1,1.75,2.4])k.box('wood',1.36,.09,.21,mat4(u,y,front+.06),oak);
   cap(k,u,1.15,front+.2,1.4,.28,13,.12);
   for(const snow of [0,1])k.box(snow?'snow':'boards',3.68,snow?.21:.32,5.75,mat4(x+1.51*side,h+.75+snow*.25,z,0,0,-side*.53),snow?'#dae8ee':roof);
   k.beam('wood',[x,h+1.55,front],[x+side*2.75,h-.07,front],.14,.14,pale);
  }
  // 斜樑內側的山牆用整塊三角板封合，避免八塊方木互相穿插。
  const gable=new T.Shape();
  gable.moveTo(-2.68,0);gable.lineTo(2.68,0);gable.lineTo(0,1.55);gable.closePath();
  k.add('boards',new T.ExtrudeGeometry(gable,{depth:.22,bevelEnabled:false}),mat4(x,h-.08,front-.11),roof);
  k.box('block',.68,2.64,.65,mat4(x-1.6,h+1,z-.6),stone);
  cap(k,x-1.6,h+2.34,z-.6,.88,.88,6);
  lantern(k,x+.78,2.24,front+.28,.86);
  if(z===-10)continue;
  k.box('cloth',4.88,.12,1.3,mat4(x,2.9,front+.62,.18),roof);
  for(let j=0;j<6;j++){
   const u=x-2+j*.8;
   if(kind==='chime')k.cyl('iron',.08,.08,.3+j*.09,mat4(u,2.52-j*.045,front+1.18),brass,8);
   if(kind==='fork')lantern(k,u,2.4,front+1.2,.55);
   if(kind==='balance')k.box('cloth',.66,.42+j%2*.2,.06,mat4(u,2.54,front+1.2),j%2?cream:red);
  }
 }
}
