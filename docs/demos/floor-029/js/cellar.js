import * as T from 'three';
import {Kit,mat4} from './build.js';
import {lantern} from './house.js';
import {Colliders} from './util.js';

const stations=[
 ['井梯',0,11,'沿梯返回極光廢村'],
 ['炭房',-5,4,'先把爐炭送進來。別讓孩子在黑暗裡等。'],
 ['絞盤',5,-3,'等炭火亮了才拉鋼索。敲七下，讓井口的人聽見。'],
 ['風箱',0,-11,'最後才送風。煙從隔壁的空屋出去，這裡就能熬過冬天。']
];
export function cellar(w){
 const g=w.g,room=new T.Group(),k=new Kit(),col=new Colliders(),lamps=[];
 const env={col,floorY:()=>-12,onIce:()=>false,surf:()=>'stone',ice:null,
  bound(p){p.x=T.MathUtils.clamp(p.x,-6.8,6.8);p.z=T.MathUtils.clamp(p.z,-12.8,12.8)}};
 room.position.y=-12;
 const box=(x,y,z,a,b,c,color='#65432f',mat='wood',angle=0)=>k.box(mat,a,b,c,mat4(x,y,z,0,0,angle),color);
 const floor=new T.Mesh(new T.BoxGeometry(16,.44,28.5),new T.MeshStandardMaterial({color:0x824e34,roughness:.93}));floor.position.y=-.22;room.add(floor);
 box(0,8,0,17,.6,30,'#31394a','stone');
 for(const side of [-1,1]){
  col.box(side*7.9,0,.8,30);col.box(0,side*14,16,.8);
  for(let n=0;n<10;n++){
   box(8*side,.4+n*.8,0,.9, .81,29,'#454b58','stone');
   box(0,.4+n*.8,14*side,16, .81,.85,'#4e5260','stone')
  }
  for(let z=-12;z<=12;z+=4){
   box(side*7,3.8,z,.53,7.6,.6);
   box(side*5.97,6.08,z,.38,3.14,.46,'#906849','wood',side*.8);
   if(side===1)box(0,7.2,z,14.8,.6,.6);
   lantern(k,side*6.51,3.36,z,2.25)
  }
  box(.65*side,3.7,13,.16,7.4,.22,'#b88f61');
  box(0,.02,side*6.5,3,.03,13,'#82402b','cloth')
 }
 for(let n=0;n<16;n++)box(0,.3+n*.45,13,1.36,.09,.12,'#ecc47f');
 for(const side of [-1,1]){
  box(side*1.37,.044,0,.073,.012,26,"#deaa54");
  for(let j=-5;j<=5;j++)box(side*1.13,.047,j*2.3,.23,.016,.23,"#deaa54");
  for(let j=-2;j<=2;j++){
   const z=j*4+1.5;if(Math.abs(z-(side===1?-3:4))<2.5)continue;
   const x=side*6.13;box(x,.51,z,1.15,1.03,1.2,"#895034");col.box(x,z,1.15,1.2);
   for(const a of [-1,1])box(x+a*.41,.52,z,.1,1.08,1.24,"#4c3940","iron")
  }
 }
 const hearth=new T.PointLight(0xff8a39,26,11,1.7);hearth.position.set(-3.7,2.6,3.8);room.add(hearth);
 const lights=new T.HemisphereLight(0xf5d1a8,0x8d9fbe,1.46);room.add(lights);
 for(let n=1;n<=3;n++){
  const [,x,z]=stations[n],a=n===1?-6:n===2?6:0,b=n===3?-12.4:z;
  col.box(a,b,2.1,1.7);
  box(a,.58,b,2.1,1.16,1.7,'#433845','stone');
  for(const s of [-1,1])box(a+s*.84,1.5,b,.15,2.96,.17);
  box(a,2.99,b,2.1,.21,.3,'#e3ae5c');
  if(n===1)for(let j=0;j<7;j++)k.add('stone',new T.DodecahedronGeometry(.31),mat4(a+Math.sin(j)*.55,1.31,b+Math.cos(j)*.48),'#262432');
  if(n===2)k.add('iron',new T.TorusGeometry(.67,.11,7,22),mat4(a,1.96,b),'#ba8756');
  if(n===3)for(let j=0;j<5;j++)box(a,1.3+j*.15,b,1.49-j*.16,.11,.94,'#955333');
  const lamp=new T.Mesh(new T.OctahedronGeometry(.33),new T.MeshBasicMaterial());
  lamp.position.set(a,2.29,b+.47);room.add(lamp);lamps.push(lamp)
 }
 if(g.W?.mats)room.add(k.build(g.W.mats,{cast:false}));
 const state=w.s.marks;
 function refresh(){
  lamps.forEach((l,j)=>l.material.color.setHex(state.wick>=j+1?0xffbc44:0x80bce4));
  hearth.intensity=26+12*(state.wick||0);lights.intensity=1.46+(state.wick||0)*.32
 }
 refresh();
 function use(n){
  if(!n)return change(false);
  const [name,,,line]=stations[n],progress=state.wick||0;
  if(n>progress+1)return w.talk(name,[line,'燈芯還是冷的。先找'+stations[progress+1][0]+'。']);
  if(n===progress+1){
   state.wick=n;refresh();g.snd.play('get');
   if(n===3){g.p.mat.wire+=3;g.ui.gain2('船銅絲',3)}
   w.save()
  }
  w.talk(name,[line,n===3?'三盞燈全亮了。聽，井梯上有人下來了。沿紅毯往南就能回去。':'下一站 · '+stations[n+1][0]])
 }
 const points=stations.map(([name,x,z],n)=>({id:'wick'+n,x,z,name,l:n?'查看'+name:'返回井口',r:3.2,f:()=>use(n)}));
 // 三盞礦燈亮起後從井梯進來，沿紅毯分流，不另建骨架。
 let elapsed=0;
 function tick(dt){
  if(state.wick!==3)return;
  elapsed+=dt;
  for(const [j,o] of (w.walkers.pool||[]).slice(0,2).entries()){
   const local=elapsed-j*2.7;if(local<0)continue;
   const night=(g.W?.hour?.()??21)>=18||(g.W?.hour?.()??21)<6;
   const stay=night?36:21,t=local%(stay+13);
   if(t>stay+6){o.h.root.visible=false;continue}
   const h=o.h,root=h.root,side=j?1:-1;
   const k=T.MathUtils.smoothstep(t,0,6)-T.MathUtils.smoothstep(t,stay,stay+6);
   const chore=T.MathUtils.smoothstep(t,11,15)-T.MathUtils.smoothstep(t,stay-5,stay-1);
   const x=side*(.65+2.24*k+.84*chore),z=12.2-8.6*k-(j?6.3:1.5)*chore;
   if(!root.visible){
    root.visible=true;root.position.set(x,-12,z);h.floorAt=env.floorY;h.stop();h.resetMotion()
   }
   const speed=Math.hypot(x-root.position.x,z-root.position.z)/Math.max(dt,.001);
   root.position.set(x,-12,z);
   root.rotation.y=Math.PI-side*.25+side*T.MathUtils.smoothstep(t,5,6.5)*1.8;
   if(t>stay)root.rotation.y=side*.25;
   else if(t>11&&t<stay-1)root.rotation.y=t<15?Math.PI-side*.2:t>stay-5?-side*.2:side*Math.PI/2;
   if(t>=15&&t-dt<15)h.play(j?'give':'yes');
   if(t>=6&&t-dt<6)h.play(j?'wave':'yes');
   h.update(dt,speed)
  }
 }
 function change(inside){
  if(g.mode!=='play'||g.p.dead||g.p.state!=='free'||g.fight())return g.ui.toast('脫離戰鬥並站穩後再使用井梯');
  g.fade(()=>{
   g.clearFoes();g.fx.clear();g.p.lock=null;
   w.below=inside;w.scene.root.visible=!inside;
   if(inside){
    elapsed=0;w.people.forEach(h=>h.root.visible=false);w.walkers.moveTo(g.envs.field,[]);
    g.scene.add(room);g.env=env;g.p.place(0,10,Math.PI)
   }else{
    room.removeFromParent();g.env=w.scene.env;w.restorePaths();g.p.place(56,-110,0)
   }
   g.p.inv=2;g.cam.yaw=inside?Math.PI:0;g.camSnap=true;
   g.ui.quest(g);
   if(g.ally.on)g.ally.warp();
   g.ui.toast(inside?(state.wick===3?'井下暖房 · 居民已來避寒':'井下暖房 · 找出三盞礦燈的順序'):'極光廢村 · 通風井',4)
  })
 }
 return {points,tick,enter:()=>change(true),guide:()=>points[((state.wick||0)+1)%4],dispose(){
  room.removeFromParent();room.traverse(m=>{m.geometry?.dispose();if(m===floor||lamps.includes(m))m.material.dispose()})
 }}
}
