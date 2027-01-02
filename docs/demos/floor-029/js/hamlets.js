// 五處聚落：每處一組自己的工作場景，加上會改變的現場（橇上的貨、砂袋、紅繩樹、船板、第七盞燈）。
// 不會動的部分跟著小鎮一起合併；會變的部分由 Hamlets 管，跟著故事進度顯示或收掉。
import * as T from 'three';
import {Kit,mat4,snowSlab,hullGeo} from './build.js';
import {spots} from './stories.js';
import {TAU,rng} from './util.js';
const oak='#8a6044',pale='#c29a6c',trim='#e6dac4',brass='#d09c4c',iron='#59626e',red='#a5382c',teal='#2b6672';
const cap=(k,x,y,z,w,d,i=1)=>k.add('snow',snowSlab(w,d,.16,i,4,4),mat4(x,y,z));
// 每組：[x, z, 面向, 擋人的盒子（寬、深，省略就不擋）, 做法]
export const yards=[
 // 西坡郵驛：秤橇台。橇停在台上，梁的一頭是配重，另一頭指著刻痕
 [-106.4,135.2,2.9,null,k=>{
  k.box('wood',3.5,.16,5.2,mat4(0,.04,0),pale);for(let i=0;i<9;i++)k.box('wood',3.42,.05,.5,mat4(0,.14,-2.3+i*.575),i%2?'#8c6646':'#a67d58');
  for(const s of [-1,1]){k.box('wood',.3,4.3,.3,mat4(s*2.15,2.1,0),oak);k.beam('wood',[s*2.15,2.9,0],[s*1.1,4.1,0],.16,.16,oak);k.box('stone',.72,.5,.72,mat4(s*2.15,.1,0),'#92887b');for(const e of [-1,1])k.beam('iron',[s*1.55,4,0],[s*1.55,.16,e*2.3],.03,.03,iron)}
  k.box('wood',5.3,.34,.36,mat4(0,4.3,0),oak);cap(k,0,4.48,0,5.4,.6,3);
  // 秤桿：九格，第九格淺
  k.box('wood',2.9,.16,.2,mat4(3.55,2.24,.02,0,0,.05),pale);k.beam('iron',[2.15,3.9,0],[2.15,2.3,0],.04,.04,iron);
  for(let i=0;i<9;i++)k.box('iron',.035,i===8?.1:.2,.24,mat4(2.5+i*.27,2.24+i*.0135,.02),i===8?'#c9b98f':brass);
  k.cyl('iron',.24,.2,.42,mat4(4.7,1.72,.02),brass,12);k.beam('iron',[4.7,2.32,.02],[4.7,1.9,.02],.025,.025,iron);
  k.lantern(-2.15,3.4,.34,1.1);k.lampAt(-2.15,3.2,.5)
 }],
 // 信件格架：六欄四列，每格一疊
 [-96.5,126.2,1.94,[3.1,.9],k=>{
  for(const s of [-1,1])k.box('wood',.14,2.5,.5,mat4(s*1.5,1.2,0),oak);k.box('wood',3.1,.1,.56,mat4(0,.5,0),oak);k.box('boards',3,1.9,.05,mat4(0,1.46,-.24),teal);
  for(let j=0;j<5;j++)k.box('wood',2.96,.05,.48,mat4(0,.56+j*.45,0),pale);for(let i=0;i<7;i++)k.box('wood',.05,1.82,.48,mat4(-1.47+i*.49,1.46,0),pale);
  const r=rng(54);for(let j=0;j<4;j++)for(let i=0;i<6;i++){const n=(r()*5)|0;for(let q=0;q<n;q++)k.box('cloth',.3,.2+r()*.1,.03,mat4(-1.22+i*.49+(r()-.5)*.05,.72+j*.45,.02+q*.045,-.12),['#efe4cd','#d9c9a4','#c9d4d8','#dcae9c'][(r()*4)|0])}
  k.box('tile',3.5,.1,.95,mat4(0,2.56,.06,.16),'#344357');cap(k,0,2.64,.06,3.6,1,5);k.lantern(1.2,2.2,.42,.9)
 }],
 // 繫鹿欄與飼料槽
 [-115.9,130.4,2.3,[4.4,1.2],k=>{
  for(const x of [-2,0,2]){k.cyl('wood',.12,.1,1.3,mat4(x,.6,0),oak,8);k.add('snow',new T.SphereGeometry(.13,8,4,0,TAU,0,Math.PI/2),mat4(x,1.24,0))}k.beam('wood',[-2.1,1.02,0],[2.1,1.02,0],.07,.07,pale,8);
  k.box('wood',3.4,.34,.56,mat4(0,.34,.62),oak);k.box('cloth',3.2,.12,.42,mat4(0,.48,.62),'#b9a25c');for(const x of [-1.4,1.4])k.box('wood',.12,.3,.6,mat4(x,.1,.62),oak);
  for(let i=0;i<3;i++)k.add('iron',new T.TorusGeometry(.09,.018,5,12),mat4(-1.2+i*1.2,.92,.08),brass)
 }],
 // 東岸：砂斗。磨好的黑砂從漏口落到堆上
 [124.3,127.4,3.1,[2.5,2.5],k=>{
  for(const a of [-1,1])for(const b of [-1,1])k.beam('wood',[a*1.05,0,b*1.05],[a*.82,2.1,b*.82],.18,.18,oak);
  k.cyl('boards',.5,1.45,1.5,mat4(0,2.7,0,0,Math.PI/4),red,4);k.cyl('iron',1.47,1.47,.1,mat4(0,3.46,0,0,Math.PI/4),brass,4);cap(k,0,3.5,0,1.9,1.9,7);
  k.cyl('iron',.22,.34,.5,mat4(0,1.78,0),iron,8);k.add('block',new T.ConeGeometry(.95,.8,14),mat4(0,.34,0),'#22262b');
  k.beam('wood',[-.8,3.35,-.45],[-4.3,5.9,-2.3],.5,.34,pale);k.beam('wood',[-2.5,0,-1.35],[-2.5,4.5,-1.35],.16,.16,oak)
 }],
 // 晾帆架：兩張補成方塊的風車帆
 [112.3,116.3,3.64,[4.6,.6],k=>{
  for(const x of [-2.2,0,2.2])k.box('wood',.14,3.3,.14,mat4(x,1.6,0),oak);k.box('wood',4.8,.14,.16,mat4(0,3.2,0),oak);cap(k,0,3.3,0,4.9,.34,9);
  for(const s of [-1,1]){k.box('cloth',1.86,2.5,.03,mat4(s*1.1,1.86,.04,0,0,s*.015),'#eadcb9');for(const [a,b,c] of [[-.3,2.3,red],[.42,1.4,teal],[-.1,1.1,'#c49a4f']])k.box('cloth',.42,.42,.036,mat4(s*1.1+a*s,b,.045),c);for(let i=0;i<6;i++)k.box('iron',.05,.05,.05,mat4(s*1.1-.8+i*.32,3.1,.05),brass)}
  k.box('wood',1.1,.5,.6,mat4(-1.6,.22,.8),pale);for(let i=0;i<4;i++)k.cyl('cloth',.1,.1,.3,mat4(-2+i*.26,.56,.8,Math.PI/2),['#eadcb9',red,teal,'#c49a4f'][i],8)
 }],
 // 看風的旗桿
 [121.6,110.9,.4,[.5,.5],k=>{k.cyl('wood',.13,.08,6.4,mat4(0,3.1,0),oak,8);k.cyl('iron',.2,.2,.14,mat4(0,6.3,0),brass,10);k.beam('iron',[-.9,6.5,0],[1,6.5,0],.035,.035,iron);k.box('cloth',.9,.34,.03,mat4(-.5,6.28,0),red);k.add('iron',new T.ConeGeometry(.12,.34,6),mat4(1.1,6.5,0,0,0,-Math.PI/2),brass);for(let i=0;i<4;i++)k.box('wood',.5,.05,.09,mat4(0,.9+i*.6,.08),pale)}],
 // 霜針林外圍：掛名樁架。每根待用的樁掛著一塊名牌
 [-264.9,-12.4,1.9,[5.4,1.6],k=>{
  for(const x of [-2.4,2.4])for(const z of [-.6,.6]){k.box('wood',.18,1.9,.18,mat4(x,.9,z),oak)}
  for(let j=0;j<3;j++)for(let i=0;i<(j===2?2:3);i++){const y=.34+j*.5,z=-.5+i*.5+(j===2?.24:0);k.cyl('wood',.2,.2,5.6,mat4(0,y,z,0,0,Math.PI/2),j%2?'#9a7048':'#83593a',9);k.cyl('iron',.21,.05,.4,mat4(2.95,y,z,0,0,-Math.PI/2),iron,9);if((i+j)%2===0)k.box('boards',.34,.22,.03,mat4(-1.4+i*1.1,y+.02,.78),'#e7d6ae')}
  cap(k,0,1.66,0,5.3,1.5,11);
  k.box('wood',.9,.5,.7,mat4(-3.5,.2,.4),oak);k.cyl('iron',.07,.07,1,mat4(-3.5,.9,.4,0,0,.5),iron,8)
 }],
 // 採脂架
 [-261.5,2.8,1.3,[2.6,.9],k=>{
  k.box('wood',2.5,.1,.7,mat4(0,.86,0),pale);for(const x of [-1.1,1.1])for(const z of [-.26,.26])k.box('wood',.1,.86,.1,mat4(x,.42,z),oak);
  for(let i=0;i<5;i++){k.cyl('iron',.14,.17,.3,mat4(-.95+i*.47,1.06,0),i%2?iron:'#7a5a42',10);k.cyl('glow',.13,.13,.02,mat4(-.95+i*.47,1.2,0),'#d98a2e',10)}
  k.box('wood',.1,1.7,.1,mat4(1.3,1.6,-.3),oak);k.beam('wood',[1.3,2.4,-.3],[-1.2,2.4,-.3],.08,.08,oak);for(let i=0;i<4;i++)k.add('cloth',new T.ConeGeometry(.1,.5,5),mat4(-.9+i*.5,2.1,-.3,Math.PI),'#5d6f4f')
 }],
 // 沉舟灣高地：翻船坊。整艘船倒扣在柱子上當屋頂
 [240.2,26.1,-.6,null,k=>{
  for(const x of [-1.6,1.6])for(const z of [-3,0,3]){k.box('wood',.22,2.5,.22,mat4(x,1.2,z),oak);k.beam('wood',[x,1.7,z],[x*.5,2.5,z],.12,.12,oak)}
  k.add('hull',hullGeo(9.4,2.5,2.1,20,9,0,29,.35,.5),mat4(0,2.5,0,0,0,Math.PI),'#8c5c44');k.beam('wood',[0,4.56,-2.1],[0,4.56,2.1],.2,.22,oak);
  k.add('snow',snowSlab(1.5,5.2,.3,17,5,9),mat4(0,4.5,0));for(const s of [-1,1])k.add('snow',snowSlab(1.3,4.4,.16,18+s,4,8),mat4(s*1.05,4.16,0,0,0,-s*.62));
  k.box('wood',1.1,.12,4.2,mat4(.5,.84,-.4),pale);for(const z of [-2.2,1.4])k.box('wood',.9,.8,.14,mat4(.5,.4,z),oak);for(let i=0;i<5;i++)k.box('boards',.24,.05,3.2,mat4(.1+i*.2,.93,-.4,0,(i-2)*.02),[red,'#c3b28c',teal,'#8d8479','#b0743c'][i]);
  k.lantern(0,2.9,3.9,1.2);k.lampAt(0,2.7,3.9)
 }],
 // 敲三下的撈貨架
 [231.6,35.1,-1.9,[3.2,1],k=>{
  for(const s of [-1,1]){k.beam('wood',[s*1.3,0,-.4],[s*1.3,2.7,0],.14,.14,oak);k.beam('wood',[s*1.3,0,.4],[s*1.3,2.7,0],.14,.14,oak)}k.beam('wood',[-1.6,2.66,0],[1.6,2.66,0],.1,.1,oak,8);
  k.beam('iron',[0,2.6,0],[0,1.5,0],.03,.03,iron);k.add('iron',new T.TorusGeometry(.2,.04,6,12,Math.PI*1.4),mat4(0,1.34,0),brass);k.box('wood',1,.7,.8,mat4(-.5,.34,0),'#7a5d47');k.box('wood',.7,.5,.7,mat4(.6,.24,.1,0,.4),'#906744');for(let i=0;i<4;i++)k.cyl('glass',.06,.05,.14,mat4(-.8+i*.2,.77,.1),'#cfe6ea',8);cap(k,.6,.5,.1,.7,.7,4)
 }],
 // 北岸：七燈架。六盞常亮，第七盞等人
 [-13.4,-327.0,0,[4.9,.5],k=>{
  for(const s of [-1,1]){k.box('stone',.6,.8,.6,mat4(s*2.3,.3,0),'#9a9086');k.box('wood',.2,3.2,.2,mat4(s*2.3,1.9,0),oak)}k.box('wood',5,.2,.26,mat4(0,3.4,0),oak);k.box('wood',5,.12,.18,mat4(0,2,0),oak);cap(k,0,3.52,0,5.2,.5,19);
  for(let i=0;i<7;i++){const x=-2.0+i*.667;k.beam('iron',[x,3.3,0],[x,2.96,0],.02,.02,iron);if(i<6)k.lantern(x,2.74,0,.92);else{for(const a of [-1,1])for(const b of [-1,1])k.box('iron',.022,.34,.022,mat4(x+a*.1,2.72,b*.1),iron);k.box('iron',.27,.05,.27,mat4(x,2.91,0),iron);k.box('iron',.25,.04,.25,mat4(x,2.53,0),iron)}}
  k.lampAt(-.6,2.5,.6)
 }],
 // 燈誌抄寫台
 [1.4,-328.6,-.5,[1.7,.8],k=>{k.box('wood',1.6,.08,.7,mat4(0,1,0,.22),pale);for(const x of [-.65,.65])k.box('wood',.1,1,.5,mat4(x,.48,0),oak);k.box('cloth',.52,.05,.4,mat4(-.18,1.07,.02,.22),'#efe6d2');k.box('cloth',.5,.04,.38,mat4(.36,1.06,.02,.22),'#dccfae');k.cyl('iron',.05,.06,.1,mat4(.7,1.1,-.1),iron,8)}],
 // 石匠的拱石架
 [-31.9,-319.6,.1,[2.6,1.4],k=>{for(let i=0;i<5;i++)k.box('stone',.7,.5,.9,mat4(-1+(i%3)*.8+(i>2?.4:0),.24+(i>2?.52:0),0,0,i*.07),i%2?'#a89c8c':'#93887c');k.beam('wood',[1.3,0,-.5],[.2,3,0],.1,.1,oak);k.beam('wood',[1.3,0,.5],[.2,3,0],.1,.1,oak);k.beam('wood',[-.9,0,0],[.2,3,0],.1,.1,oak);k.beam('iron',[.2,2.9,0],[.2,1.4,0],.02,.02,iron)}]
];
export function buildHamlets(W,k,flush){
 yards.forEach(([x,z,yaw,box,make],i)=>{
  k.at(mat4(x,W.ground(x,z),z,0,yaw),()=>make(k));
  if(box)W.col.box(x,z,box[0],box[1],yaw,3);
  if(i===0)for(const s of [-1,1])W.col.circle(x+Math.cos(yaw)*s*2.15,z-Math.sin(yaw)*s*2.15,.3,4);
  if(i===8)for(const a of [-1.6,1.6])for(const b of [-3,0,3])W.col.circle(x+Math.cos(yaw)*a+Math.sin(yaw)*b,z-Math.sin(yaw)*a+Math.cos(yaw)*b,.2,2.4);
  if(i%5===4)flush()
 });
 flush()
}
// ── 會變的現場 ──
export class Hamlets{
 constructor(g){
  this.g=g;const W=g.W,G=this.group=new T.Group();G.name='hamlets';W.g.add(G);this.o={};
  const put=(id,x,z,yaw,f,y=W.floorY(x,z))=>{const k=new Kit();f(k);const o=k.build(W.mats,{cast:!g.q.low});o.position.set(x,y,z);o.rotation.y=yaw;G.add(o);return this.o[id]=o};
  const S=spots,sack=k=>{k.add('cloth',new T.SphereGeometry(.42,10,8),mat4(0,.3,0,0,.3,0,1,.86,.8),'#a8875e');k.cyl('cloth',.1,.17,.16,mat4(0,.68,0),'#8d6d48',8);k.add('block',new T.CylinderGeometry(.5,.9,.03,12),mat4(.5,.02,.3),'#2a2d31')};
  const L=S.sledload,on=(id,f)=>put(id,L.x,L.z,2.9,f,W.floorY(L.x,L.z)+.17);
  on('sled',k=>{for(const s of [-1,1]){k.box('iron',.08,.08,3.9,mat4(s*.72,.04,0),iron);k.beam('wood',[s*.72,.06,1.9],[s*.72,.6,2.45],.09,.09,oak);for(const z of [-1.4,0,1.4])k.box('wood',.09,.34,.09,mat4(s*.72,.22,z),oak)}for(let i=0;i<5;i++)k.box('wood',.3,.07,3.7,mat4(-.66+i*.33,.42,0),i%2?pale:'#8c6646');k.box('cloth',.9,.06,.7,mat4(0,.49,1.3),'#e2d8c4')});
  on('logs',k=>{for(let i=0;i<4;i++)k.cyl('wood',.17,.17,2.6,mat4(-.48+(i%3)*.36+(i>2?.18:0),.62+(i>2?.3:0),-.5,Math.PI/2),i%2?'#9a7048':'#83593a',9)});
  on('coal',k=>{for(const [x,z] of [[-.4,.7],[.4,.7],[0,.3]])k.add('cloth',new T.SphereGeometry(.34,9,7),mat4(x,.74,z,0,x,0,1,.8,.9),'#35322f')});
  on('med',k=>{k.box('wood',.7,.42,.5,mat4(-.3,.68,1.35),'#e4ddcf');k.box('cloth',.16,.3,.52,mat4(-.3,.68,1.35,0,0,.5),'#3f8a5c')});
  on('mail',k=>{k.add('cloth',new T.SphereGeometry(.3,9,7),mat4(.42,.72,1.3,0,0,0,1,.8,1),'#7a5536');k.box('iron',.12,.08,.02,mat4(.42,.76,1.6),brass)});
  for(const i of [1,2,3]){const p=S['grit'+i];put('grit'+i,p.x,p.z,i,sack);const m=new T.Mesh(new T.PlaneGeometry(4.6,18,4,12).rotateX(-Math.PI/2),this.sand());m.position.set(p.x,.025,p.z);m.rotation.y=Math.atan2(-24,-34);m.receiveShadow=true;G.add(m);this.o['sand'+i]=m}
  for(const [n,to] of [['shoal',[74,20]],['bay',[146,4]]]){const p=S.grit3,d=Math.hypot(to[0]-p.x,to[1]-p.z),m=new T.Mesh(new T.PlaneGeometry(4.2,d,4,16).rotateX(-Math.PI/2),this.sand());m.position.set((p.x+to[0])/2,.024,(p.z+to[1])/2);m.rotation.y=Math.atan2(to[0]-p.x,to[1]-p.z);G.add(m);this.o['way_'+n]=m}
  // 紅繩、木牌和刻痕貼著樹幹表面，r 是那棵樹在胸口高度的半徑
  const rope=(k,r)=>{for(const y of [1.02,1.1,1.18])k.add('cloth',new T.TorusGeometry(r,.036,6,20),mat4(0,y,0,Math.PI/2),red);k.box('cloth',.06,.62,.03,mat4(.14,.78,r+.04,.06,0,.1),red);k.box('cloth',.06,.44,.03,mat4(-.02,.86,r+.05,.06,0,-.14),red)};
  const face=(id,r,f)=>{const p=S[id];put(id,p.x,p.z,Math.atan2(-276-p.x,-14-p.z),k=>{rope(k,r);f(k,r)},W.floorY(p.x,p.z))};
  face('tree1',.76,(k,r)=>{k.box('boards',.56,.38,.04,mat4(0,1.44,r+.02,-.08),'#e7d6ae');k.box('iron',.05,.05,.06,mat4(0,1.58,r+.03),iron);for(let i=0;i<3;i++)k.box('wood',.4-.08*i,.03,.01,mat4(0,1.53-i*.09,r+.046,-.08),'#5a4130')});
  face('tree2',.96,(k,r)=>{k.cyl('block',.2,.2,.1,mat4(0,1.5,r-.02,Math.PI/2),'#1d1a19',12);k.add('wood',new T.TorusGeometry(.21,.055,6,14),mat4(0,1.5,r+.03),oak);k.add('cloth',new T.SphereGeometry(.15,9,7),mat4(0,1.46,r+.01,0,0,0,1,1.1,.7),'#d9dde0');for(const q of [-1,1])k.cyl('glow',.03,.03,.02,mat4(q*.058,1.53,r+.115,Math.PI/2),'#f0c05a',8)});
  face('tree3',.92,(k,r)=>{for(let i=0;i<7;i++)k.box('wood',.3,.03,.03,mat4(.02,1.28+i*.055,r+.01),i===6?'#e2b783':'#4f3626');k.beam('cloth',[.3,1.9,r-.08],[.5,1.2,r-.1],.028,.028,'#b6a88d')});
  for(const i of [1,2,3]){const p=S['plank'+i];put('plank'+i,p.x,p.z,i*1.3,k=>{k.box('boards',.5,.07,2.5,mat4(0,.07,0,.03,0,.05),['#9a4438','#51707a','#c9ac72'][i-1]);k.box('wood',.34,.05,1.5,mat4(.55,.05,.2,0,.5),pale);k.box('cloth',.44,.01,.05,mat4(0,.115,-.3,.03,0,.05),i===2?'#f2efe8':red)})}
  put('cloth5',S.pier5.x,S.pier5.z,0,k=>{k.add('cloth',new T.SphereGeometry(.24,8,6),mat4(0,.14,0,0,0,0,1.3,.5,1),'#cabfa9');k.box('boards',.26,.16,.03,mat4(.1,.3,.1,-.6,.3),'#4c5a68')});
  const sx=-13.4+2.0,sz=-327;put('seventh',sx,sz,0,k=>{k.box('glow',.15,.24,.15,mat4(0,2.71,0),'#ffd08a')},W.ground(-13.4,-327));
  put('pile6',-62,-26,0,k=>{k.cyl('iron',.12,.12,2.5,mat4(0,.85,0),'#8d929d',10);for(let j=0;j<4;j++)k.cyl('iron',.2,.2,.05,mat4(0,1.05+j*.16,0),'#c3c8d2',10);k.cyl('ice',.34,.22,.3,mat4(0,.12,0),'#d7ecf6',9);k.add('cloth',new T.TorusGeometry(.14,.03,6,12),mat4(0,1.84,0,Math.PI/2),red);k.box('boards',.34,.22,.03,mat4(0,1.9,.16),'#e7d6ae')});
  this.refresh(g.tales.facts(),g.tales.s)
 }
 sand(){return this._sand??=(()=>{const n=64,c=document.createElement('canvas');c.width=c.height=n;const x=c.getContext('2d'),r=rng(8);x.clearRect(0,0,n,n);for(let i=0;i<900;i++){const u=r(),v=r(),e=1-Math.abs(u-.5)*2;if(r()>e*1.3)continue;x.fillStyle='rgba(24,26,30,'+(.35+r()*.6).toFixed(2)+')';x.fillRect((u*n)|0,(v*n)|0,1+(r()>.7),1)}const t=new T.CanvasTexture(c);t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(1,4);return new T.MeshStandardMaterial({map:t,transparent:true,depthWrite:false,roughness:1,polygonOffset:true,polygonOffsetFactor:-2})})()}
 refresh(f,s){
  const o=this.o,v=s.sled.v.load,n=s.sled.n,show=(k,b)=>{if(o[k])o[k].visible=!!b};
  const here=n<5,home=this.g.tales.done('sled');// 出發以後橇不在台上，事情辦完它又停回來
  show('sled',here||home);show('logs',here&&!v);show('coal',here&&(!v||v==='coal')||false);show('med',here);show('mail',here&&v!=='horst');
  if(home)for(const k of ['logs','coal','med','mail'])show(k,false);
  const g=s.grit.n,way=s.grit.v.way;for(const i of [1,2,3]){show('grit'+i,g>=4&&g<=3+i);if(i<3)show('sand'+i,g>3+i)}show('sand3',false);show('way_shoal',way==='shoal');show('way_bay',way==='bay');
  const cut=s.pile.v.tree;for(const i of [1,2,3])show('tree'+i,s.pile.n>0&&!this.g.tales.done('pile'));show('pile6',this.g.tales.done('pile'));
  for(const i of [1,2,3])show('plank'+i,s.line.n>0&&s.line.n<5);
  show('cloth5',s.seventh.n>0&&s.seventh.n<3);show('seventh',s.seventh.n>4);
  if(s.seventh.n>4&&!this.lit){this.lit=true;this.g.W.lamps.push({late:true,x:-11.4,y:3.2,z:-326.2,i:12,r:14})}
 }
}
