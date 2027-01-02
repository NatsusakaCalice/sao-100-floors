import * as T from 'three';
import {Kit,mat4} from './build.js';

const clues=[
 [44,-110,'缺角的鞋跟','鞋跟少了一角。斷口裡塞著補船用的麻線。修船人先走，替後面的人試冰。'],
 [37,-106,'雙道拖痕','兩道細溝一路向西。拖橇旁的腳印很深，掌舵的人下船拉起了繩。'],
 [30,-102,'七道刻痕','量冰的銅尺上刻了七道短線。第三道旁貼著一小片乾透的藥布。'],
 [23,-104,'染紅的布條','布條浸過船漆，結還在。縫帆的人把紅布綁高，讓最後一個人看見。'],
 [16,-100,'並行的小腳印','一雙小靴踩著大人的步子。到了這裡，孩子跳下拖橇，自己走過了冰縫。'],
 [9,-96,'熄滅的提燈','燈芯被剪成了兩半。守燈人把另一半留在風口，替後來的船指路。'],
 [2,-98,'倒走的第七人','最後一雙鞋尖朝東，腳跟卻一路向西。那人倒著走，替大家抹去了退路。燈座裡壓著七個名字。']
];
export const trail=clues.map(([x,z,title,line],i)=>({x,z,title,line,id:'raven-'+i,kind:'story',r:2.8,name:'七雙鞋 · '+title+' '+(i+1)+'/7'}));
export const trailKey='raven-trail';
export function found(s){
 const n=s.marks.raven;
 return Number.isInteger(n)&&n>=0&&n<=7?n:0
}
export function ending(s){
 return s.marks.memorial==='names'?'碼頭的銅牌上刻著七個名字。每逢點燈，我都會念一遍。':'我把那張避雪圖縫進了每條船的帆袋。昨晚又有一艘船循著它回港。'
}
export function examine(w,i){
 const {s,g}=w,m=trail[i];
 if(!m||w.i!==3||s.step<11||found(s)!==i)return;
 if(i<6){
  s.marks.raven=i+1;s.track=trailKey;w.save();
  g.snd.play('get');return w.talk(m.title,[m.line])
 }
 const finish=choice=>{
  if(w.s!==s||w.i!==3||found(s)!==6)return;
  s.marks.raven=7;s.marks.memorial=choice;s.track='';
  const k=choice==='names'?'iron':'wire';
  g.p.mat[k]+=3;g.p.gain(7200,900);g.snd.play('get');w.save();
  w.talk('七雙鞋',[choice==='names'?'你把名冊交給守燈人。他取出刻刀，讓你刻下第一個名字。':'你把腳印一雙雙標在圖上。守燈人點起燈，開始抄第二份。','獲得 900 珂爾與'+(k==='iron'?'閘門黑岩鐵':'船銅絲')+' ×3。'])
 };
 g.ui.choice(m.line,[['留下七人的名字','黑岩鐵 ×3',()=>finish('names')],['把避雪路線傳給渡隊','船銅絲 ×3',()=>finish('chart')]])
}
export function ravenSite(root,env){
 const group=new T.Group(),k=new Kit(),floor=env.floorY;
 root.add(group);group.visible=false;
 let x=44.1,z=-110;
 for(const q of trail){
  const dx=q.x-x,dz=q.z-z,len=Math.hypot(dx,dz),a=Math.atan2(dx,dz);
  for(let j=0;j<Math.floor(len/.67);j++){
   const side=j%2?.14:-.14,u=j*.67/len,X=x+dx*u+Math.cos(a)*side,Z=z+dz*u-Math.sin(a)*side;
   k.box('ink',.2,.04,.36,mat4(X,floor(X,Z)+.04,Z,0,a),0x314555)
  }
  x=q.x;z=q.z;
  k.box('ink',.1,1.15,.1,mat4(x,floor(x,z)+.55,z),0x67462f);
  k.box('ink',.56,.19,.06,mat4(x+.25,floor(x,z)+1,z,0,.16,-.12),0xce4523)
 }
 group.add(k.build({ink:new T.MeshStandardMaterial({vertexColors:true})},{cast:false}));
 const geo=new T.OctahedronGeometry(.23),pins=trail.map(q=>{
  const o=new T.Mesh(geo,new T.MeshBasicMaterial());group.add(o);
  o.position.set(q.x,floor(q.x,q.z)+1.45,q.z);return o
 });
 return {group,update(s,t){
  group.visible=s.step>=11;if(!group.visible)return;
  const n=found(s);
  pins.forEach((o,i)=>{
   o.visible=i<=n;o.material.color.setHex(i<n?0x55e9cb:0xffc244);
   o.rotation.y=t*1.4;o.scale.setScalar(i<n?.5:1+.17*Math.sin(t*3))
  })
 }}
}

// Both docks read the same choice, including saves made before the boards existed.
const ports=['燈市外港','暮鴉礁'];
const records={
 names:['七人銅牌','修船的洛恩、掌舵的妮亞、帶藥的席姆、縫帆的蘿、自己走過冰縫的米可、提燈的安、倒著走的賽爾。',
 '銅牌下別著七張船票。售票員說，每天第一班船離港前，孩子們會輪流來念一個名字。',
 '最後一列刻得特別深。守燈人把刻刀交給你時，手還在抖。'],
 chart:['避雪航圖','從斷桅往西，過兩道拖痕後繞開冰縫。紅布結向北偏，見到低處的燈就轉回西南。',
 '帆袋裡多了一封短信。「昨夜下雪，連岸都看不見。孩子數到第七盞燈時，我們到家了。」',
 '銅釘間的線已換過兩回。每有船員來學這條路，守燈人就讓他閉上眼，沿線摸回來。']
};
export function board(i,s){
 const key=s.marks.memorial;
 if((i!==0&&i!==3)||s.step<11||found(s)!==7||(key!=='names'&&key!=='chart'))return null;
 const [name,first,harbor,reef]=records[key];
 return {x:6,z:147,r:3,id:'seven-board-'+i,kind:'story',name,key,lines:[first,i===0?harbor:reef]}
}
export function dockEcho(i,s){
 const m=board(i,s);
 return m?[i===3?ending(s):m.lines[1],ports[+(i===3)]+'渡口東側 · '+m.name]:[]
}
function carving(key){
 const kit=new Kit(),brass=0xd89847,wood=0x563426;
 const part=(x,y,z,w,h,d,c,a=0,b='base')=>kit.box(b,w,h,d,mat4(x,y,z,0,0,a),c);
 for(const side of [-1,1]){
  const x=side*1.31;
  part(x,1,0,.19,2.65,.23,wood);
  part(x,.18,0,.4,.48,.46,0x343b40);
  for(const y of [.42,1.95,2.3])part(x,y,0,.25,.09,.28,brass);
  part(x,2.22,0,1.1,.14,.65,wood,side*-.27)
 }
 part(0,1.38,0,2.56,1.4,.16,brass);
 part(0,1.38,.09,2.43,1.27,.052,0x133442);
 for(const side of [-1,1]){
  part(.81*side,2.38,0,1.78,.16,.82,wood,-side*.26);
  part(.81*side,2.48,0,1.81,.085,.84,0xdfeffc,-side*.26)
 }
 const names=key==='names';
 let last;
 for(let j=0;j<7;j++){
  const x=(j-3)*.34,y=names?1.76:1.38-(trail[6-j].z+103)*.055;
  if(names){
   part(x,1.34,.13,.23,.95,.04,brass);
   for(let n=0;n<5;n++)part(x,1.5-n*.12,.158,.115,.031,.02,wood,Math.sin(j*5+n)*.72)
  }else if(last){
   const dy=y-last;
   part(x-.17,(y+last)/2,.135,Math.hypot(.34,dy),.046,.032,brass,Math.atan2(dy,.34))
  }
  part(x,y,.19,.12,.12,.08,names?0xffc655:0x56ffe2,Math.PI/4,'lamp');
  last=y
 }
 return kit.build({base:new T.MeshStandardMaterial({vertexColors:true}),lamp:new T.MeshBasicMaterial({vertexColors:true})})
}
export function dockBoard(root,env,i){
 let shown=null,wall,lights;
 return {update(s,t){
  const m=board(i,s);
  if(!m){if(shown)shown.visible=wall.on=false;return}
  if(!shown){
   shown=carving(m.key);root.add(shown);
   wall=env.col.box(m.x,m.z,2.85,.32,0,2.7);
   lights=shown.getObjectByName('lamp').material;
   shown.position.set(m.x,env.floorY(m.x,m.z),m.z)
  }
  shown.visible=wall.on=true;
  lights.color.setScalar(.85+.25*Math.sin(t*2))
 }}
}
