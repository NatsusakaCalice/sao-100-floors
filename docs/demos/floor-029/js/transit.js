import {boardingTime,cabinPair,passenger,heroRide,transferPoint} from './onboard.js';
import * as T from 'three';
import {Kit,mat4} from './build.js';
import {lantern} from './house.js';
import {smooth} from './util.js';

// 共用中央通道西側，保留東側給行人。纜車出城後再爬升。
export function transit(g,i,root,env,shared){
 if(i!==6&&i!==7)return null;
 const air=i===7,x=-1.9,Y=z=>env.floorY(x,z),name=air?'纜車':'礦車';
 const point=u=>{
  const z=132-126*u,h=air?10*Math.sin(Math.PI*smooth(.38,1,u)):0;
  return new T.Vector3(x,Y(z)+(air?.42:.62)+h,z)
 };
 const gate=new T.Group(),door=new Kit();gate.position.set(.95,0,0);
 const line=new Kit(),body=new Kit(),car=new T.Group(),wheels=[],lights=[];
 const brass='#eeb556',iron='#374453',oak='#804535',paint=air?'#ae3529':'#275071';
 const box=(k,a,b,c,w,h,d,color=oak,mat='wood')=>k.box(mat,w,h,d,mat4(a,b,c),color);
 const beam=(a,b,r,c=iron)=>line.beam('iron',a,b,r,r,c,8);
 for(let j=0;j<=84;j++){
  const p=point(j/84),q=point((j+1)/84);
  for(const s of [-1,1]){
   const at=v=>[x+s*(air?.37:.72),v.y+(air?3.48:-.51),v.z];
   if(j<84)beam(at(p),at(q),air?.055:.083,iron);
  }
  if(!air)box(line,x,p.y-.63,p.z,2.26,.16,.32);
  if(j%14===0){
   const top=p.y+(air?3.65:1.55);
   for(const s of air?[-1,1]:[-1]){
    const a=x+s*1.46;
    box(line,a,(top+Y(p.z)-.6)/2,p.z,.17,top-Y(p.z)+.6,.17);
    box(line,a,top-.36,p.z,.24,.14,.24,brass,'iron');
   }
   if(air)box(line,x,top,p.z,3.25,.18,.19,iron,'iron');
   const bulb=new T.Mesh(new T.OctahedronGeometry(.19),new T.MeshBasicMaterial({color:brass}));
   bulb.position.set(x-1.46,top-.78,p.z+.22);lights.push(bulb);root.add(bulb)
  }
 }
 for(let j=0;j<9;j++)box(body,0,-.095,(j-4)*.29,2.04,.18,.28);
 for(const s of [-1,1]){
  for(const t of [-1,1]){
   box(body,s*.95,air?1.2:.49,t*1.19,.13,air?2.54:1.1,.13,iron,'iron');
   const wheel=new T.Group();
   wheel.position.set(s*(air?.37:.72),air?3.27:-.28,t*(air?.43:.87));
   const rim=new T.Mesh(new T.CylinderGeometry(.21,.21,.15,16),new T.MeshStandardMaterial({color:iron}));
   rim.rotation.z=Math.PI/2;wheel.add(rim);
   const spoke=new T.Mesh(new T.BoxGeometry(.17,.35,.05),new T.MeshStandardMaterial({color:brass}));
   wheel.add(spoke);car.add(wheel);wheels.push(wheel)
  }
  for(let j=0;j<4;j++){
   if(s===1)box(door,0,.115+j*.22,0,.1,.21,2.4,j===3?brass:paint);
   else box(body,s*.95,.115+j*.22,0,.1,.21,2.4,j===3?brass:paint);
   box(body,0,.115+j*.22,s*1.19,1.93,.21,.1,j===3?brass:paint)
  }
  lantern(body,0,.53,s*1.39,1.25);
  if(air)box(body,s*.37,2.87,0,.1,.72,.15,iron,'iron')
 }
 if(air){
  box(body,0,2.44,0,2.3,.15,2.91,brass);
  box(body,0,2.58,0,2.18,.16,2.75,paint)
 }
 // 月台東側讓出中央行走線，貨運進度沿用外航存檔。
 const load=new Kit(),cargo=new T.Group(),marks=g.crossing?.s.marks||{};
 car.add(cargo);
 let transfer=null;
 const cable=new T.Group();
 car.add(cable);cable.visible=false;
 if(!air){
  const wire=new T.Mesh(new T.CylinderGeometry(.035,.035,1,6),new T.MeshStandardMaterial({color:iron}));
  wire.position.y=.5;cable.add(wire)
 }
 function lift(unload){
  transfer={unload,time:0};cargo.visible=true;tick(0)
 }
 function tick(dt){
  if(!transfer)return;
  transfer.time+=dt;
  const u=Math.min(1,transfer.time/1.85),p=transferPoint(u,transfer.unload);
  cargo.position.set(p.x,p.y,0);
  cable.visible=true;cable.position.set(p.x,p.y+1,.83);
  cable.scale.y=3.82-p.y;
  if(u===1){
   transfer=null;cable.visible=false;cargo.position.set(0,0,0);sync();g.snd.play('iron',car.position)
  }
 }
 for(const z of [132,6]){
  const a=2.85,h=env.floorY(a,z);
  if(!air){
   const top=Y(z)+5.44;
   box(line,.45,top,z+.83,5.42,.21,.23,brass,'iron');
   box(line,a,h+2.62,z+.83,.19,5.62,.19,iron,'iron');
   beam([a,top-1.44,z+.83],[a-1.7,top,z+.83],.11,iron)
  }
  for(const s of [-1,1]){
   box(line,a,h+1.58,z+s*1.71,.16,3.6,.16);
   lantern(line,air?a+.46:a-.43,h+2.78,z+s*1.71,1.58);
   box(line,a,h+2.99,z+s*1.71,1.29,.12,.14,brass)
  }
  for(let j=0;j<9;j++)if(air||j<5||j>7)box(line,a,h+3.31,z+(j-4)*.46,2.12,.15,.46,j%2?'#f4ce93':air?'#a33224':'#306475','cloth');
  if(air){
   box(line,a,h+.55,z,.65,.16,2.64);
   for(const s of [-1,1])box(line,a,h+.26,z+s,.41,.63,.17,iron)
  }else{
   box(line,a,h+.48,z,.99,.95,2.6);
   for(const s of [-1,1]){
    box(line,a,h+.48,z+s*1.04,1.04,1,.14,brass,'iron');
    line.add('iron',new T.TorusGeometry(.38,.09,6,20),mat4(a,h+1.24,z+s*.65,0,Math.PI/2),brass)
   }
  }
  env.col.box(a,z,1.02,3.59)
 }
 if(!air){
  box(load,0,.41,.83,1.55,.8,.56,oak);
  for(const s of [-1,1]){
   box(load,s*.6,.42,.83,.12,.85,.62,brass,'iron');
   load.add('iron',new T.TorusGeometry(.32,.085,6,20),mat4(s*.34,.98,.83),brass)
  }
 }
 const quartz=new T.Group();cargo.add(quartz);
 if(!air){
  const glow=new T.PointLight(0x6eeaff,5,3.8);glow.position.set(0,1.75,.83);quartz.add(glow);
  const gem=new T.OctahedronGeometry(1),blue=new T.MeshStandardMaterial({color:0x6eeafa,emissive:0x245d87,flatShading:true});
  for(let i=-2;i<=2;i++){
   const o=new T.Mesh(gem,blue);o.position.set(i*.27,1.12,.84);o.scale.set(.21,.52+.18*Math.cos(i*2),.19);
   o.rotation.z=-i*.22;quartz.add(o)
  }
 }
 function sync(){
  cargo.visible=!air&&(marks.freight===1||marks.returnOre===1);
  quartz.visible=marks.returnOre===1
 }
 sync();
 function dispatch(n){
  if(transfer)tick(2);
  if(g.mode!=='play'||g.p.dead||g.p.state!=='free'||g.fight())return g.ui.toast('請先脫離戰鬥');
  if(air)return g.crossing.talk('候車旅人',[n?'翻過雲脊就能看見八面旗。最後那面是我妹妹縫的。':'往年等上一整夜也沒有車。現在，燈一轉青就能回家。']);
  const state=marks.freight||0;
  if(state===3){
   const back=marks.returnOre||0;
   if(!back&&n){
    marks.returnOre=1;move(1);sync();lift(false);g.snd.play('iron',g.p.p);
    g.ui.toast('回程委託 · 護送晶簇回渡口，供外港修燈',4)
   }else if(back===2&&!n){
    marks.returnOre=3;g.p.mat.wire+=4;g.ui.gain2('船銅絲',4);
    g.snd.play('get');g.ui.toast('晶簇已交給燈匠 · 船銅絲 × 4',4)
   }else return g.ui.toast(['到深井貨台領取回程委託','請從深井搭礦車押運晶簇','回渡口貨台交付晶簇','兩趟貨物均已送達'][back]);
   g.crossing.save();return
  }
  if(!n&&!state){
   marks.freight=1;move(0);lift(false);g.snd.play('iron',g.p.p);
   g.ui.toast('齒輪已裝車 · 搭礦車前往深井',4)
  }else if(n&&state===2){
   marks.freight=3;g.p.mat.iron+=3;g.ui.gain2('閘門黑岩鐵',3);
   g.snd.play('get');g.ui.toast('深井交貨完成 · 閘門黑岩鐵 × 3',4)
  }else return g.ui.toast(state===2?'到深井月台東側領取報酬':state?'從渡口搭礦車押運齒輪':'先回渡口月台東側裝車');
  g.crossing.save()
 }
 const desks=[132,6].map((z,n)=>({id:'desk'+i+n,x:1.98,z,r:2.3,
  get l(){return air?'候車亭 · 聽旅人說話':marks.freight===3?['回程委託 · 深井取晶','押運晶簇回渡口','渡口 · 交付晶簇','雙程交貨紀錄'][marks.returnOre||0]:n?'深井 · 交付齒輪':marks.freight?'查詢貨單':'委託 · 裝載齒輪'},
  f:()=>dispatch(n)}));
 if(g.W?.mats)for(const [kit,parent] of [[line,root],[body,car],[door,gate],...(air?[]:[[load,cargo]])]){
  const group=kit.build(g.W.mats,{cast:!g.q.low});
  group.children.forEach(o=>shared.add(o.material));parent.add(group)
 }
 car.add(gate);root.add(car);
 function move(u){
  car.position.copy(point(u));
  for(const w of wheels)w.rotation.x=-126*u/.21;
  lights.forEach((b,j)=>b.material.color.setHex(Math.abs(j/6-u)<.09?0x62ffde:0xff9232))
 }
 move(0);
 const stops=[0,1].map(n=>({id:'ride'+i+n,x:x+1.75,z:point(n).z,r:3.4,
  l:'搭'+name+' → '+(n?'渡口':air?'雲脊':'深井'),f:()=>start(n)}));
 function start(n){
  const P=g.p,dir=n?-1:1,yaw=n?0:Math.PI;
  if(g.mode!=='play'||P.dead||P.state!=='free'||g.fight())return g.ui.toast('脫離戰鬥後才能搭車');
  const pair=air&&cabinPair(g.crossing?.walkers,stops[n],env,dir);
  const d=pair?14:air?12:10;
  const rider=pair||passenger(g.crossing?.walkers?.pool||[],stops[n],env,dir);
  const hero=P.h?heroRide(P,env,dir):null;
  if(transfer)tick(2);
  g.mode="cut";g.ui.hud(false);P.lock=null;P.place(P.p.x,P.p.z,yaw);P.state='lift';
  P.inv=d+2;if(g.ally.on)g.ally.h.root.visible=false;
  g.snd.play(air?'winch':'iron',P.p);
  let last=-1;
  g.cut={t:0,d,f(t){
   const phase=boardingTime(t,d,pair),u=n+dir*phase.travel;move(u);
   gate.scale.y=1-.98*phase.door*(pair?1-smooth(2.76,3,Math.min(t,d-t)):1-phase.inside**4);
   rider?.step(t,d,car.position,phase.inside);
   if(hero)hero.step(t,d,car.position,phase);else {P.p.copy(car.position);P.y=P.p.y}
   const j=Math.round(u*6);
   if(last!==j){last=j;g.snd.play(air?'rigging':'chain',P.p,.48)}
   const {y,z}=car.position;
   g.camera.position.set(x+2.73+(air?.73:1.5)*(1-phase.inside),y+2.46,z+dir*5.4);
   g.camera.lookAt(x,y+1.05,z-dir*1.6)
  },end(){
   gate.scale.y=1;hero?.release();rider?.release();const stop=stops[1-n];move(1-n);P.place(stop.x,stop.z,yaw);P.inv=2;
   g.cam.yaw=yaw;g.camSnap=true;if(g.ally.on)g.ally.warp();
   g.mode='play';g.ui.hud(true);g.snd.play('iron',P.p);if(!air&&!n&&marks.freight===1){
    marks.freight=2;lift(true);g.crossing.save();g.ui.toast('齒輪已卸下 · 往右側貨台交貨',4)
   }else if(!air&&n&&marks.returnOre===1){
    marks.returnOre=2;lift(true);g.crossing.save();g.ui.toast('晶簇已卸下 · 到渡口貨台領取報酬',4)
   }else g.ui.toast(name+'到站 · 可在此搭回程')
  }};
  g.cut.f(0)
 }
 return {stops,desks,cargo,car,move,point,tick}
}
