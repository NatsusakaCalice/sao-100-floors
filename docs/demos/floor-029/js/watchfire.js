import * as T from 'three';
import {Kit,mat4} from './build.js';
import {smooth} from './util.js';

export function watchfire(root,env,g,marks){
 const mast=new T.Group(),cage=new T.Group(),k=new Kit();
 mast.position.set(3,env.floorY(3,148),148);root.add(mast);mast.add(cage);
 const brass=0xf3b355,iron=0x26364a;
 const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.55});
 const box=(x,y,z,w,h,d,c)=>k.box('metal',w,h,d,mat4(x,y,z),c);
 for(const side of [-1,1]){
  box(side*.66,1.95,0,.14,4,.18,iron);
  for(const y of [.23,1,3.7])box(side*.66,y,0,.23,.15,.24,brass);
  for(const z of [-.3,.3])box(side*.38,2,z,.032,3.6,.032,iron)
 }
 box(0,3.92,0,1.7,.15,.55,brass);
 k.cyl('metal',.08,1, .54,mat4(0,4.25,0),0x872e21,8);
 mast.add(k.build({metal:mat}));
 for(const y of [-.58,.58]){
  k.cyl('metal',.59,.59,.12,mat4(0,y,0),brass,8);
  k.cyl('metal',.5,.5,.08,mat4(0,y*.82,0),iron,8)
 }
 for(let i=0;i<8;i++)box(.48*Math.cos(i*Math.PI/4),0,.48*Math.sin(i*Math.PI/4),.04,1.12,.04,iron);
 cage.add(k.build({metal:mat}));
 const crystal=new T.Mesh(new T.OctahedronGeometry(.39),new T.MeshBasicMaterial({color:0x728796}));
 const light=new T.PointLight(0x64eeff,0,7);
 cage.add(crystal,light);env.col.box(3,148,1.5,.85);
 let time=marks.litQuay?4:0;
 const point={id:'watchfire',x:3,z:148,r:2.65,kind:'story',
  get l(){return marks.litQuay?'讀取燈架上的信':marks.returnOre===3?'裝入晶簇 · 升燈':'檢查熄滅的航燈'},
  f(){
   if(marks.litQuay)return g.crossing.talk('燈匠的信',['風雪大時，船頭只能看見這一點藍。今夜最後一艘船也回來了。']);
   if(marks.returnOre!==3)return g.ui.toast('迴聲礦脈 · 先完成齒輪和晶簇兩趟押運');
   marks.litQuay=true;g.crossing.save();g.snd.play('winch',mast.position);
   g.ui.toast('深井的光 · 航燈重新升起',3)
  }};
 function tick(dt,t){
  const before=time;
  if(marks.litQuay)time=Math.min(4,time+dt);
  const a=smooth(0,.75,time),b=smooth(.65,3.3,time);
  cage.position.y=.84+2.17*b;
  crystal.rotation.y=t*.8;crystal.scale.y=1+.23*a;
  crystal.material.color.setRGB(.19+.13*a,.25+.74*a,.31+.69*a);
  light.intensity=a*(4+5*b+Math.sin(3*t)*.7);
  if(before<3.3&&time>=3.3){
   g.snd.play('get',mast.position);
   g.fx.ring(mast.position.clone().add(new T.Vector3(0,.1,0)),5,'#82edff',1.2)
  }
 }
 tick(0,0);return {point,tick,cage}
}

export function timberYard(root,env,g,s){
 const rack=new T.Group(),k=new Kit(),mat=new T.MeshStandardMaterial({vertexColors:true});
 rack.position.set(63,env.floorY(63,-112),-112);root.add(rack);
 const stacks=[];
 for(let i=0;i<3;i++){
  for(let j=0;j<3-i;j++){
   const z=(j-1+i*.5)*.44;
   k.cyl('wood',.21,.22,2.5,mat4(0,0,z,0,0,Math.PI/2),0x753e22,9);
   for(const side of [-1,1])k.cyl('wood',.175,.17,.026,mat4(side*1.25,0,z,0,0,Math.PI/2),0xefbd79,9)
  }
  const row=k.build({wood:mat});row.position.y=.23+i*.37;row.visible=false;
  rack.add(row);stacks.push(row)
 }
 const block=env.col.box(63,-112,2.5,1.25);
 const count=()=>Math.max(0,Math.min(3,s.marks.logs|0));
 function refresh(){
  stacks.forEach((o,i)=>o.visible=i<count());block.on=count()>0
 }
 refresh();
 const point={id:'timber-stack',kind:'story',x:63,z:-111,r:2.6,
  get l(){return '收取霜松脂 · 木堆 '+count()+'/3'},
  f(){
   const n=count();if(!n||s.step<5)return;
   s.marks.logs=0;refresh();g.p.mat.resin+=n;g.ui.gain2('霜松脂',n);g.snd.play('get');g.crossing.save()
  }};
 return {point,loaded:()=>count()>0,drop(){
  if(s.step<5||count()===3)return;
  s.marks.logs=count()+1;refresh()
 }}
}
