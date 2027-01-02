import {response} from './living.js';
// 以原有章節步數還原現場，所有可動部件使用各自的局部支點。
import * as T from 'three';
import {Kit,mat4,icicles} from './build.js';
import {lantern} from './house.js';
import {smooth} from './util.js';
const oak='#966348',pale='#d8b584',iron='#354655',gold='#e4b260',red='#b73a25',snow='#dfeaf4';
const sounds=['wood','creak','snow','chain','winch','icegrain','hammer','winch','wood','chain','iron','wood','iron','winch','wood','rigging'];
export function stations(g,i,root,env,marks,shared){
 const sites=[];
 for(const m of marks.filter(m=>m.kind==='story')){
  const id=2*i+m.n,stage=i*3+m.n,base=new T.Group(),fixed=new Kit(),moving=new Kit();
  const x=m.x,z=m.z-1.85,y=env.floorY(x,z);
  base.name='station-'+id;base.position.set(x,y,z);root.add(base);
  const pivot=new T.Group();base.add(pivot);
  const box=(k,a,b,c,w,h,d,col=oak,mat='wood',rz=0)=>k.box(mat,w,h,d,mat4(a,b,c,0,0,rz),col);
  const rod=(k,a,b,r=.08,col=gold,mat='iron')=>k.beam(mat,a,b,r,r,col,8);
  const hoop=(k,a,b,c,r,t=.05,col=gold)=>k.add('iron',new T.TorusGeometry(r,t,6,28),mat4(a,b,c),col);
  const wheel=(k,r)=>{
   hoop(k,0,0,0,r,.085);hoop(k,0,0,0,r*.33,.09,iron);
   for(let j=0;j<6;j++)box(k,0,0,0,2*r,.09,.1,j%2?gold:pale,'wood',j*Math.PI/6);
   k.cyl('iron',.18,.18,.35,mat4(0,0,0,Math.PI/2),iron);
   box(k,0,r,.12,.16,.32,.14,red,'iron')
  };
  const boards=(k,w,h,b,c,col=oak)=>{
   for(let j=0;j<7;j++)box(k,0,b+h*(j+.5)/7,c,w,h/7-.012,.18,j%2?col:pale)
  };
  const frame=(w,h)=>{
   for(const s of [-1,1]){
    box(fixed,s*w,h*.5-.5,0,.34,h+1,.42);
    rod(fixed,[s*w,h-1,0],[s*(w-1),h,0],.2,pale,'wood');
    for(const b of [.44,h-.21])box(fixed,s*w,b,0,.4,.18,.48,iron,'iron')
   }
   box(fixed,0,h,0,2*w+.8,.38,.53);
   box(fixed,0,h+.25,0,2*w+.84,.15,.56,snow,'snow');
   icicles(fixed,-w,w,h-.12,.21,11,42+id,.72)
  };
  const crate=(a,b,c)=>{
   box(fixed,a,b,c,1.16,.95,1.03,pale);
   for(let s of [-1,1])box(fixed,a+s*.44,b,c,.12,1,1.07,iron,'iron');
   box(fixed,a,b,c+.535,1.19,.13,.06,oak,'wood',.6)
  };
  let animate;
  const lift=(a,b,c,h)=>t=>pivot.position.set(a,b+h*t,c);
  const turn=(a,b,c,r)=>t=>{pivot.position.set(a,b,c);pivot.rotation.z=r*t};
  const wide=[2.3,1.1,1.6,2.3,1.8,1.4,2,2.1,2,2.4,1.8,1.4,2,2.2,2,1.1][id];
  env.col.box(x,z,wide*2,2,0,6,y-1);
  box(fixed,0,-.48,0,wide*2+.18,1.06,1.95,i===2?'#6195b8':'#6c7985','stone');
  switch(id){
   case 0: // 售票窗
    frame(2.2,3.9);boards(fixed,4.3,2.8,.15,-.55);
    box(fixed,0,1.1,.48,4.6,.23,1.03);boards(moving,3.85,1.45,0,.1,red);
    for(let j=-2;j<=2;j++)box(fixed,j*.58,1.72,-.39,.44,.83,.04,'#ffe6ac','cloth');
    box(moving,0,.75,.24,.21,1.52,.05,red,'cloth');liftLamp();
    animate=lift(0,1.23,0,1.16);break;
   case 1: // 火捻
    fixed.cyl('stone',1.04,.61,2.38,mat4(0,1.15,0),iron,12);
    for(let n=0;n<8;n++){
     const a=n*Math.PI/4;
     fixed.cyl('iron',.048,.048,1.88,mat4(Math.cos(a)*.78,3.24,Math.sin(a)*.78),gold);
    }
    fixed.cyl('iron',1.12,.08,1.17,mat4(0,4.7,0),iron,8);
    fixed.cyl('iron',1.04,1.04,.18,mat4(0,2.37,0),gold);
    lantern(moving,0,0,0,4.7);animate=t=>{pivot.position.y=3.24;pivot.scale.setScalar(.01+.99*t)};break;
   case 2: // 年輪
    fixed.cyl('wood',1.27,.98,2.8,mat4(0,1.19,-.4),oak,11);
    for(let j=0;j<6;j++)hoop(fixed,0,1.38,.73,.13+j*.125,.035,j%2?pale:gold);
    for(let s of [-1,1])rod(fixed,[s*.43,1,0],[s*1.6,.15,.75],.4,oak,'wood');
    moving.add('snow',new T.SphereGeometry(1,16,10),mat4(0,0,0,0,0,0,1.15,1.1,.52),snow);
    animate=t=>{pivot.position.set(-t*1.32,1.15-t*.94,.97);pivot.scale.y=1-t*.8};break;
   case 3: // 索道
    frame(2.25,4.7);wheel(moving,.91);animate=turn(0,3,.43,-Math.PI*2.5);
    for(let s of [-1,1]){rod(fixed,[s*.85,3.46,.4],[s*11,7,-6],.06);rod(fixed,[s*.85,3,.4],[s*.85,.65,.4],.05)}
    crate(0,.6,0);break;
   case 4: // 測深錘
    frame(1.8,4);rod(fixed,[0,3.9,.2],[0,.2,.2],.045);
    for(let j=0;j<12;j++)box(fixed,.12,.48+j*.26,.22,j%3?.16:.3,.05,.06,red,'iron');
    moving.cyl('iron',.4,.18,.73,mat4(),gold);animate=lift(0,3.12,.36,-2.47);break;
   case 5:
    box(fixed,0,1,0,2.3,1.9,1.38,'#59788e','stone');
    boards(moving,2.36,.89,0,0);hoop(moving,0,.46,.16,.31,.064,red);
    for(let s of [-1,1])box(fixed,s*.73,1,.72,.1,2,.1,iron,'iron');
    animate=lift(0,.3,.82,1.86);break;
   case 6:
    boards(fixed,4,2.42,.05,0);for(let j=-3;j<=3;j++)for(let b of [.38,1.98])
     fixed.cyl('iron',.106,.09,.13,mat4(j*.54,b,.15,Math.PI/2),j===-2?gold:iron);
    hoop(moving,0,0,0,.29,.065);animate=t=>pivot.position.set(1.62-2.7*t,1.98,.31);break;
   case 7:
    frame(2,4.9);boards(moving,3.42,1.6,0,0);
    for(let s of [-1,1]){rod(fixed,[s*1.3,.3,.41],[s*1.3,4.8,.41],.045);box(moving,s*1.3,.82,.18,.17,1.67,.16,iron,'iron')}
    for(let j=-2;j<=2;j++)box(fixed,j*.53,1.3+j*.22,-.19,.64,.14,.2,red,'wood',j%2?.65:-.16);
    animate=lift(0,.2,.31,2.43);break;
   case 8:
    for(let s of [-1,1])box(fixed,0,.32,s*.62,4.5,.22,.2);
    box(fixed,0,.61,0,3.9,.39,1.58);box(moving,0,0,.81,3.94,1.1,.13,pale);
    for(let j=-3;j<=3;j++)lantern(fixed,j*.52,1.24,.36,1.86);
    animate=t=>{pivot.position.set(0,1.32,.01);pivot.rotation.x=-t*1.4};break;
   case 9:
    frame(2.4,4.4);boards(fixed,4.42,3.97,.1,-.37);wheel(moving,1.47);animate=turn(0,2.1,.2,-Math.PI*1.44);break;
   case 10:
    for(let j=0;j<9;j++)box(fixed,0,j*.39+.22,-.33,3.48-j*.17,.37,1.1,'#63566a','stone');
    box(fixed,0,1.05,.27,1.67,1.44,.13,iron,'iron');
    for(let j=-2;j<=2;j++)rod(fixed,[j*.25,.4,.39],[j*.25,1.71,.39],.07);
    box(moving,0,.76,0,.16,1.61,.16,gold,'iron');box(moving,0,1.6,0,.55,.25,.24,red);
    animate=turn(1.04,1.32,.54,.97);break;
   case 11:
    fixed.cyl('stone',1.4,1.38,1,mat4(0,.5,0),iron,16);
    moving.cyl('iron',1.39,1.39,.16,mat4(),gold,16);
    for(let j=0;j<4;j++)lantern(fixed,0,1.28+j*.55,-.39,1.36);
    animate=lift(0,1.08,0,2.6);break;
   case 12:
    boards(fixed,3.65,1.38,.82,0);
    for(let s of [-1,1])hoop(fixed,s*1.18,.62,.21,.5,.12,iron);
    wheel(moving,.64);animate=turn(0,1.71,.37,Math.PI*1.45);break;
   case 13:
    frame(2.18,4.2);wheel(moving,1.19);wheel(fixed,.54);
    for(let j=0;j<14;j++){const a=j*Math.PI/7;box(moving,1.3*Math.sin(a),1.3*Math.cos(a),0,.27,.31,.22,iron,'iron',-a)}
    animate=(t,time)=>{pivot.position.set(0,2.14,.32);pivot.rotation.z=t*1.5+time*.78};break;
   case 14:
    for(let j=-1;j<=1;j++)crate(j*1.23,.61,0);
    for(let s of [-1,1])crate(s*.61,1.6,0);
    for(let j=-1;j<=1;j++)hoop(moving,j*.39,0,0,.18,.048,red);
    animate=lift(0,.25,.68,1.12);break;
   case 15:
    fixed.cyl('wood',.16,.11,7,mat4(0,3.5,0),oak);
    rod(fixed,[0,6.9,0],[2.57,6.9,0],.1);
    for(let j=0;j<10;j++)box(moving,.22+j*.24,0,.09*Math.sin(j*.64),.25,1.63,.08,j===2||j===7?gold:red,'cloth');
    animate=t=>pivot.position.y=1.21+t*4.56;break
  }
  function liftLamp(){for(const s of [-1,1])lantern(fixed,s*1.67,2.54,.54,1.68)}
  if(g.W?.mats)for(const [kit,parent] of [[fixed,base],[moving,pivot]]){
   const group=kit.build(g.W.mats,{cast:!g.q.low});group.children.forEach(o=>shared.add(o.material));parent.add(group)
  }
  const sign=new T.Mesh(new T.OctahedronGeometry(.23),new T.MeshBasicMaterial({color:0xffc254}));
  sign.position.set(0,2.63,1.31);base.add(sign);
  const react=response(id,base,g,shared,env);
  let progress=null,run=0;
  sites.push({base,pivot,stage,id,update(step,dt,time,P){
   const done=step>stage;
   if(progress===null||!done)progress=+done;
   else if(progress<1)progress=Math.min(1,progress+dt*.94);
   base.visible=Math.hypot(P.x-x,P.z-z)<(g.q.low?72:120);
   if(!base.visible)return;
   if(done)run+=dt;
   animate(smooth(0,1,progress),run);
   react?.(smooth(0,1,progress),run,dt,P);
   sign.visible=step===stage;sign.rotation.y=time*1.35;sign.position.y=2.72+Math.sin(time*2)*.13
  }})
 }
 return sites
}
export function signal(g,m,i){
 g.snd.play(sounds[2*i+m.n],m,.65)
}

// 雪閘與西側回程路共用進度，避開王庭。
export function sheltered(step,p){
 return step>=14&&p.x>=-4&&p.x<=60&&Math.abs(p.z+112)<=5
}
export function refuge(root,env){
 const lamps=new T.Group(),pole=new T.CylinderGeometry(.06,.095,1.8,6),
  crystal=new T.OctahedronGeometry(.26),iron=new T.MeshStandardMaterial({color:0x354655}),
  light=new T.MeshBasicMaterial({color:0x69ffdc});
 for(let x=-4;x<=60;x+=8)for(const z of [-117,-107]){
  const y=env.floorY(x,z);
  for(const [geo,mat,h] of [[pole,iron,.82],[crystal,light,1.9]]){
   const o=new T.Mesh(geo,mat);o.position.set(x,y+h,z);lamps.add(o)
  }
 }
 root.add(lamps);lamps.visible=false;
 return {update(step,dt,time,p){
  lamps.visible=step>=14&&Math.abs(p.z+112)<78;
  if(lamps.visible)light.color.setRGB(.22,.9+.1*Math.sin(time*3),.76)
 }}
}
