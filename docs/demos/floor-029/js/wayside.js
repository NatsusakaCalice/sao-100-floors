// 進港視線沿負 Z 軸。保留中間通行帶與原有任務座標。
import * as T from 'three';
import {mat4,icicles} from './build.js';
const brass='#d39e55',oak='#835e46',dark='#374456',white='#c9e6f4';
const noise=['chain','timber','icegrain','rigging','gust','timber','hammer','winch'];
export function wayside(i,k,env,trees,free,lines,halo,paint){
 const Y=env.floorY,posts=[],pi=Math.PI;
 const beam=(a,b,w,c=oak,m='wood')=>k.beam(m,a,b,w,w,c);
 const disc=(x,y,z,r,c)=>k.add('iron',new T.TorusGeometry(r,.085,6,32),mat4(x,y,z),c);
 const lamp=(x,y,z)=>{k.lantern(x,y,z,1.8);halo.push([x,y,z,1])};
 const peak=(x,y,z,w,h)=>{k.add('ice',new T.OctahedronGeometry(1),mat4(x,y+h*.32,z,0,z,-.13*Math.sign(x),w,h*.68,w*.8),white)};
 for(const s of [-1,1]){
  for(let n=0;n<6;n++){
   const z=141-n*9+(s===1?1:0),x=s*([5.7,7.5,8,8.5,9,8,6,6.5][i]+Math.sin(n*2+i)*1.1);
   if(!free(x,z,1.6))continue;
   const y=Y(x,z),h=5+(n*3+i)%5;
   const anchor=[x,y,z];posts.push({x,z});
   if(i===0){
    beam(anchor,[x,y+6,z],.28);beam([x,y+5,z],[x-s*2,y+5,z],.2);
    for(let j=0;j<3;j++)lamp(x-s*(.52+j*.65),y+4.54-j*.12,z);
    k.box('cloth',1.55,2.4,.05,mat4(x+s*.84,y+3.65,z),n%2?paint:'#c88632');
    beam([x,y+5,z],[x+s*1.8,y+5,z],.13);
   }else if(i===1){
    trees.push([x,y-.18,z,9+h*.8,n*.142,n%4]);
    for(let j=0;j<4;j++)trees.push([x+s*(2+j*1.7),Y(x+s*(2+j*1.7),z-2)-.2,z-2,6+h+j*.8,j*.22,(n+j)%4]);
    for(let j=0;j<3;j++)k.cyl('wood',.3,.3,3,mat4(x-s*.62,y+.28+j*.46,z,pi/2),oak);
   }else if(i===2||i===4){
    peak(x,y,z,1.7,h*(i===4?2.1:.8));
    for(let j=1;j<5;j++)peak(x+s*j*1.42,y,z-j*.76,1.22,h*(.36+j*.26));
    if(i===4){k.box('stone',3,1.2,3,mat4(x,y+.22,z),white);icicles(k,x-1,x+1,y+h*.78,z+.7,12,n,2)}
   }else if(i===3){
    const top=[x+s*2,y+h+5,z];
    beam(anchor,top,.36);beam([x-3,y+h,z],[x+4,y+h,z],.23);
    for(let j=0;j<7;j++)k.box('cloth',.8,3.5+.45*Math.cos(j*2),.08,mat4(x+(j-2)*.8,y+h-1.83,z+.4*Math.sin(j*.52),-.08,0,-s*.09),j%3?paint:'#dab892');
    beam([x,y+.6,z], [x-s*2.7,y+h,z],.05);beam(top,[x+s*3,y+1,z-4],.06);
   }else if(i===5){
    trees.push([x,y-.12,z,6+h*.6,n*.17,n%4]);
    k.cyl('stone',.92,.65,1.7,mat4(x-s*.8,y+.8,z),'#596381');
    lamp(x-s*.8,y+2.12,z);disc(x-s*.8,y+2.12,z,.56,brass);
   }else{
    const top=y+8+n%2;
    beam([x,y-1,z],[x,top,z],.54,dark,'iron');
    beam([x,y+4,z],[x-s*2,top,z],.36);
    k.box('iron',3,.36,.82,mat4(x,top,z),dark);
    disc(x,y+5.4,z+.5,1.36,brass);disc(x,y+5.4,z+.5,.44,dark);
    for(let j=0;j<6;j++)k.box('iron',.12,2.7,.12,mat4(x,y+5.4,z+.5,0,0,j*pi/6),brass);
    if(i===6)peak(x+s*1.4,y,z,1.25,h);
    else beam([x,y+6.75,z],[x,y+6.75,z-9],.1,dark,'iron');
    lamp(x-s*.56,y+3,z)
   }
   env.col.circle(x,z,i===2||i===4?1.55:.74)
  }
 }
 if(i===6||i===7||i===1){
  for(const z of [138,120,102]){
   const h=Math.max(Y(-5,z),Y(5,z))+7.8;
   for(const s of [-1,1]){
    beam([s*5,Y(s*5,z)-1,z],[s*5,h,z],.44);
    beam([s*5,h-3,z],[s*2,h,z],.28);
    env.col.circle(s*5,z,.28)
   }
   beam([-5.5,h,z],[5.5,h,z],.52);lamp(0,h-.51,z);
   if(i===6){
    for(let j=0;j<18;j++)k.add('stone',new T.DodecahedronGeometry(1),mat4((j%3-1)*7,h+4+Math.sin(j),z-Math.floor(j/3)*3,0,j,0,6,3.7,5),'#4a455e');
    icicles(k,-4,4,h-.18,z,18,z,1.4)
   }
  }
 }
 return {posts,sound:noise[i]}
}
export function ambience(g,a,dt){
 if(g.mode!=='play'||g.p.dead||!a||!a.posts.length)return;
 a.wait=(a.wait??1.5)-dt;if(a.wait>0)return;
 const p=g.p.p;let best=24,near;
 for(const q of a.posts){
  const d=Math.hypot(q.x-p.x,q.z-p.z);
  if(d<best&&q!==a.last){near=q;best=d}
 }
 a.wait=near?4.5+Math.random()*4:1;
 if(!near){a.last=null;return}
 a.last=near;g.snd.play(a.sound,near,.32)
}
