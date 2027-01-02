// 外航每區的兩處外圍地點：拓印舊址和哨站。每一處有自己的場景、能細看的東西和住在旁邊的人。
// 場景放在站點後方，面向區中央；站點本身（拓印、投信）仍在原來的位置。
import * as T from 'three';
import {Kit,mat4,snowSlab,icicles} from './build.js';
import {lantern} from './house.js';
import {TAU,rng} from './util.js';
const oak='#8d6244',pale='#c69c6c',brass='#dba650',iron='#4a5866',red='#b23c2c',teal='#2c6f7c',stone='#98a2aa',snowc='#e6eef4',cream='#ece0c4';
const spin=(n,f)=>{for(let j=0;j<n;j++)f(j*TAU/n,j)};
const cap=(k,x,y,z,w,d,s=1,t=.18)=>k.add('snow',snowSlab(w,d,t,s,4,4),mat4(x,y,z));
const post=(k,x,z,h,r=.13,c=oak)=>{k.cyl('wood',r,r*.85,h,mat4(x,h/2-.3,z),c,8);k.add('snow',new T.SphereGeometry(r*1.15,8,4,0,TAU,0,Math.PI/2),mat4(x,h-.32,z))};
const bell=(k,x,y,z,s=1)=>{k.cyl('stone',.28*s,.13*s,.4*s,mat4(x,y,z),brass,12);k.add('stone',new T.SphereGeometry(.13*s,9,5,0,TAU,0,Math.PI/2),mat4(x,y+.2*s,z),brass);k.add('iron',new T.SphereGeometry(.07*s,7,5),mat4(x,y-.22*s,z),iron)};
// 每一處：擋人的圓 [x, z, 半徑]，看的位置 [x, z]，名稱，說明。區域座標的 +z 朝向區中央
const builds={
 r0d:{solid:[[-2.6,-3.6,.3],[2.6,-3.6,.3]],look:[0,-2.6],what:'潮鈴架',text:['五口鈴掛成一排，繩子一長一短，最長的那條垂到冰面下。','潮水退一格，就有一口鈴先響。碼頭夫不看海，只聽鈴。','第三口鈴的內側刻了船印，刻的人刻反了。'],make(k){
  for(let i=0;i<9;i++)k.box('wood',9,.12,.5,mat4(0,.06,-1.6-i*.54),i%3?'#7c5b41':'#94704f');for(const x of [-4.2,4.2])for(const z of [-1.6,-4,-6.2])post(k,x,z,1.7,.16);
  for(const s of [-1,1]){k.box('wood',.28,3.9,.28,mat4(s*2.6,1.9,-3.6),oak);k.beam('wood',[s*2.6,2.7,-3.6],[s*1.7,3.7,-3.6],.14,.14,oak)}k.box('wood',6,.26,.34,mat4(0,3.8,-3.6),oak);cap(k,0,3.94,-3.6,6.1,.6,5);
  [1,.8,1.15,.9,.7].forEach((s,i)=>{const x=-2+i,L=.5+(i*7%5)*.16;k.beam('cloth',[x,3.7,-3.6],[x,3.7-L,-3.6],.02,.02,'#b8a680');bell(k,x,3.45-L,-3.6,s);k.beam('cloth',[x,3.2-L,-3.6],[x+.1,.2,-3.5],.014,.014,'#b8a680')});
  k.box('wood',1.5,.1,.5,mat4(3.3,.55,-1.9),pale);for(const x of [2.7,3.9])k.box('wood',.1,.5,.42,mat4(x,.26,-1.9),oak);for(let i=0;i<7;i++)k.add('stone',new T.SphereGeometry(.07,7,5),mat4(2.75+i*.17,.64,-1.9,0,0,0,1.2,.8,1),i%2?'#8b97a0':'#b6bcc0')}},
 r0e:{solid:[[0,-4.4,1.6]],look:[2.4,-2.2],what:'飯盒信哨',text:['欄杆上掛著六個飯盒，左邊四個，右邊兩個。','掛右邊的是滿的。掛左邊的，是有人吃完了，洗乾淨送回來。','最舊的那個，蓋子裡刻著「巡夜」。'],make(k,L){
  k.box('boards',2.3,2.9,2.1,mat4(0,1.3,-4.4),red);for(const s of [-1,1]){k.box('wood',.2,3,.2,mat4(s*1.15,1.35,-3.32),oak);k.box('wood',.2,3,.2,mat4(s*1.15,1.35,-5.48),oak)}k.cyl('tile',2.05,.1,1.9,mat4(0,3.7,-4.4,0,Math.PI/4),'#33475a',4);k.cyl('snow',1.72,.12,1.5,mat4(0,3.98,-4.4,0,Math.PI/4),snowc,4);
  k.box('wood',1,2,.1,mat4(0,1,-3.31),teal);k.box('glass',.56,.5,.08,mat4(0,1.66,-3.27),'#ffd79a');L(.95,2.5,-3.1,1.2);
  k.beam('wood',[1.5,1.15,-2.4],[4.4,1.15,-2.4],.08,.08,pale,8);for(const x of [1.5,2.95,4.4])post(k,x,-2.4,1.6,.1);[1.75,2.05,2.35,2.65,3.55,3.9].forEach((x,i)=>{k.beam('iron',[x,1.15,-2.4],[x,.98,-2.4],.014,.014,iron);k.box('iron',.24,.2,.16,mat4(x,.87,-2.4),i>3?brass:'#aab2b8')})}},
 r1d:{solid:[[-3.9,-4.4,.35],[3.9,-4.4,.35],[0,-8.4,.35],[-2.8,-7.2,.35],[2.8,-7.2,.35]],look:[0,-2.4],what:'十二根年樁',text:['十二根木樁，鋸面都塗過松脂，年輪數得清清楚楚。','每根樁缺的那一圈都一樣寬。那一年沒有長，是因為雪埋到了樹頂。','林場的人路過會摸一下第七根，樁頂摸出了一個淺淺的凹。'],make(k){
  spin(12,(a,i)=>{const x=Math.sin(a)*4.4,z=-4.4+Math.cos(a)*4.1,h=1+((i*5)%7)*.16;if(Math.abs(x)<1.4&&z>-1)return;k.cyl('wood',.36,.33,h,mat4(x,h/2-.1,z),'#6f4c36',12);k.cyl('wood',.33,.33,.03,mat4(x,h-.09,z),'#dcb47c',14);for(const r of [.1,.19,.27])k.add('wood',new T.TorusGeometry(r,.012,4,18),mat4(x,h-.07,z,Math.PI/2),'#a8743f')});
  k.cyl('wood',1.15,1.05,.5,mat4(0,.2,-4.6),'#6f4c36',16);k.cyl('wood',1.03,1.03,.04,mat4(0,.46,-4.6),'#dcb47c',18);for(let r=.2;r<1;r+=.13)k.add('wood',new T.TorusGeometry(r,.016,4,24),mat4(0,.485,-4.6,Math.PI/2),'#a8743f');k.box('iron',.5,.05,.2,mat4(.3,.56,-4.5,0,.6),iron);k.cyl('wood',.04,.04,.8,mat4(-.1,.6,-4.8,Math.PI/2,.6),pale,7)}},
 r1e:{solid:[[0,-4.2,.55]],look:[1.5,-2.5],what:'樹上郵箱',text:['梯子只有十二格，第十三格是自己踩樹枝。','信箱掛在樹梢，雪再深也埋不到。門上畫了一隻鳥，鳥嘴叼著空信封。','最底下釘了一個矮的，給爬不上去的人。'],make(k,L){
  k.cyl('wood',.5,.24,9,mat4(0,4.2,-4.2),'#6a4a36',9);for(let j=0;j<4;j++)k.add('cloth',new T.ConeGeometry(2.1-j*.42,1.9,9),mat4(0,7.1+j*1.15,-4.2),['#37584b','#3f6553','#37584b','#4b7460'][j]);for(let j=0;j<4;j++)k.add('snow',new T.ConeGeometry(1.7-j*.36,.7,9),mat4(0,7.9+j*1.15,-4.2),snowc);
  for(const s of [-.26,.26])k.beam('wood',[s,0,-3.4],[s,5.6,-3.7],.07,.07,pale);for(let j=0;j<12;j++)k.box('wood',.6,.06,.07,mat4(0,.4+j*.44,-3.42-j*.021),pale);
  for(const [x,y,z,c] of [[.62,6.1,-3.75,red],[0,1.5,-3.2+.0,teal]]){if(y<2)x;k.box('boards',.56,.42,.42,mat4(y<2?1:x,y,y<2?-3.9:z),c);k.add('tile',new T.CylinderGeometry(.33,.33,.6,10,1,false,0,Math.PI).rotateZ(Math.PI/2),mat4(y<2?1:x,y+.2,y<2?-3.9:z,0,0,0,1,.7,.72),'#33475a');k.box('stone',.3,.05,.03,mat4(y<2?1:x,y+.04,(y<2?-3.9:z)+.22),brass)}k.cyl('wood',.08,.08,1.4,mat4(1,.6,-3.9),oak,8);L(-.6,2.4,-3.5,1.1)}},
 r2d:{solid:[[0,-3.6,1.25]],look:[0,-1.85],what:'水盤石座',text:['石盤裡的水凍成一面鏡子，你的臉在裡面，後面是天穹。','彎腰看盤緣，水面跟石頭一樣高，差不到一根頭髮。','村子沉下去的那天，盤子也跟著沉，水沒有灑出來。'],make(k){
  k.cyl('stone',.8,.6,1,mat4(0,.4,-3.6),stone,12);k.cyl('stone',1.15,1.3,.3,mat4(0,1,-3.6),'#a9b4bc',20);k.cyl('ice',1.08,1.08,.04,mat4(0,1.16,-3.6),'#bfe3f2',24);k.add('stone',new T.TorusGeometry(1.18,.1,6,28),mat4(0,1.16,-3.6,Math.PI/2),'#b9c3ca');
  spin(4,(a)=>{const x=Math.sin(a)*3.1,z=-3.6+Math.cos(a)*2.9;if(z>-1.4)return;k.box('stone',.7,1.5,.5,mat4(x,.55,z,0,a),stone);k.box('stone',.06,.9,.03,mat4(x*.9,.7,-3.6+(z+3.6)*.9,0,a),brass);cap(k,x,1.3,z,.8,.6,a+2)});
  for(const a of [.5,2.6,4.7])k.beam('wood',[Math.sin(a)*1.7,0,-3.6+Math.cos(a)*1.7],[0,3.4,-3.6],.09,.09,pale,7);k.beam('iron',[0,3.35,-3.6],[0,1.7,-3.6],.012,.012,iron);k.add('stone',new T.ConeGeometry(.1,.3,8),mat4(0,1.55,-3.6,Math.PI),brass)}},
 r2e:{solid:[[0,-4.8,.3],[-2.5,-3.4,.8]],look:[1.7,-2.3],what:'藥葉帆',text:['帆上縫了一片綠葉，遠遠看到就知道這裡有藥。','瓶子倒著插在雪裡，這樣瓶口不會凍住。反過來插的是空瓶。','冰上的人不寫病名，只寫「幾點、吃幾口」。'],make(k,L){
  k.cyl('wood',.17,.1,6.4,mat4(0,3,-4.8),oak,9);k.beam('wood',[-1.7,5.3,-4.8],[1.7,5.3,-4.8],.07,.07,pale,7);k.add('cloth',new T.CylinderGeometry(2.6,2.6,3.2,14,1,true,-.66,1.32),mat4(0,3.6,-7.15),cream);
  k.add('cloth',new T.SphereGeometry(.5,12,8),mat4(0,3.75,-4.53,0,0,.5,.55,1.25,.1),'#3f8a5c');k.beam('cloth',[-.28,3.1,-4.5],[.24,4.3,-4.5],.03,.03,'#2c6142');
  for(let j=0;j<3;j++)for(let i=0;i<7;i++){k.cyl('glass',.075,.075,.26,mat4(1+i*.28,.16,-3-j*.36),['#9fd2c4','#d9b06f','#a9c7e6'][(i+j)%3],9);k.cyl('iron',.03,.03,.08,mat4(1+i*.28,.32,-3-j*.36),i===5&&j===1?red:'#cfd6da',7)}
  k.box('wood',1.5,.7,.9,mat4(-2.5,.35,-3.4),teal);k.box('wood',1.6,.1,1,mat4(-2.5,.74,-3.4),pale);cap(k,-2.5,.8,-3.4,1.5,.9,6);k.box('cloth',.3,.3,.03,mat4(-2.5,.38,-2.94),cream);L(-1.2,2.2,-4.4,1)}},
 r3d:{solid:[[-2.4,-4.6,1],[.3,-5.2,1.2],[2.9,-4.4,.95]],look:[.2,-3.2],what:'刻契礁石',text:['買賣不寫紙，寫在漲潮淹不到的石頭上。','最上面一行字還新，底下的磨得只剩凹痕。欠的人還清了，就自己來把那一行敲掉。','有一張契只寫了船名，最後一行是「還沒想好」。'],make(k){
  const r=rng(33);[[-2.4,-4.6,2.6,.2],[.3,-5.2,3.7,-.08],[2.9,-4.4,2.2,-.3]].forEach(([x,z,h,a],q)=>{k.add('stone',new T.DodecahedronGeometry(1,1),mat4(x,h*.42,z,0,a+q,0,1.15,h*.62,.75),'#56666f');k.box('stone',1.34,h*.8,.34,mat4(x,h*.48,z+.82,-.06,a),'#9fb0b8');for(let j=0;j<Math.floor(h*3);j++){let p=-.5;while(p<.42){const w=.06+r()*.2;k.box('iron',w,.045,.02,mat4(x+Math.cos(a)*(p+w/2),.36+j*.26,z+1.02-Math.sin(a)*(p+w/2)-.014*j,-.06,a),j===Math.floor(h*3)-1?brass:'#27323a');p+=w+.05}}cap(k,x,h*.98,z,1.2,.9,q+3)});
  for(let j=0;j<9;j++)k.add('stone',new T.DodecahedronGeometry(.22+r()*.24),mat4(-4+j,.1,-2.9-r()*.8,j,j*2),'#4b5a63');k.cyl('iron',.05,.05,.5,mat4(1.5,.3,-3.2,0,0,1.2),iron,7);k.box('iron',.24,.16,.16,mat4(1.78,.4,-3.2),iron)}},
 r3e:{solid:[[0,-4.6,.3],[1.9,-3.2,.35]],look:[1.9,-2],what:'蒙布號角',text:['號角口塞了布，塞得很緊，要兩個人才拔得出來。','這裡說話用旗子。紅的是「有人」，白的是「沒人」，兩面一起升是「裝作沒看見」。','布上有縫線，是一件小孩的圍兜。'],make(k){
  k.cyl('wood',.2,.1,8,mat4(0,3.8,-4.6),oak,9);k.beam('wood',[-1.8,6.4,-4.6],[1.8,6.4,-4.6],.07,.07,pale,7);[[-1.3,red],[-.45,cream],[.45,teal],[1.3,brass]].forEach(([x,c],i)=>{k.box('cloth',.7,.52,.03,mat4(x,5.9-i%2*.62,-4.58,0,.2*(i-1.5),0),c);if(i!==1)k.box('cloth',.22,.52,.034,mat4(x,5.9-i%2*.62,-4.575,0,.2*(i-1.5),0),cream);k.beam('cloth',[x,6.4,-4.6],[x,6.1-i%2*.62,-4.6],.012,.012,'#b8a680')});
  spin(4,a=>k.beam('cloth',[0,6.2,-4.6],[Math.sin(a+.8)*2.4,0,-4.6+Math.cos(a+.8)*2],.014,.014,'#b8a680'));
  for(const s of [-1,1])k.beam('wood',[1.9+s*.4,0,-3.4],[1.9,1.3,-3.2],.09,.09,oak);k.add('stone',new T.CylinderGeometry(.48,.06,1.7,16,1,true).rotateX(Math.PI/2),mat4(1.9,1.5,-2.9,-.16),brass);k.add('cloth',new T.SphereGeometry(.43,12,8),mat4(1.9,1.63,-2.1,0,0,0,1,1,.5),'#8a6f8f');k.add('cloth',new T.TorusGeometry(.46,.05,6,18),mat4(1.9,1.64,-2.1),'#d9c9a4')}},
 r4d:{solid:[[-2.2,-5,1.3],[1.8,-5.4,1.5],[0,-4.2,.3]],look:[0,-2.8],what:'半面旗',text:['旗從中間裂開，只剩靠桿子的半邊。另外半邊掛在對面冰壁上，看得到，拿不到。','裂口很直，不是風撕的。有人把它分成兩半，一半留下，一半帶走。'],make(k){
  const r=rng(44);for(const [x,z,s,h] of [[-2.2,-5,1.5,3.4],[1.8,-5.4,1.7,4.4],[-.4,-6.6,1.9,5.6],[3.4,-6,1.1,2.4]]){k.add('stone',new T.OctahedronGeometry(1,1),mat4(x,h*.36,z,r()*.2,r()*6,(r()-.5)*.3,s,h*.66,s*.8),'#7b8fa0');cap(k,x,h*.93,z,s*1.1,s*.9,x+5,.26);k.add('ice',new T.OctahedronGeometry(.5),mat4(x+s*.7,h*.2,z+.7,0,0,.3,.5,h*.5,.5),'#a9d8ee')}
  k.cyl('wood',.12,.08,6.6,mat4(0,3.1,-4.2,0,0,-.1),oak,8);const g=new T.PlaneGeometry(1.15,1.5,6,6),p=g.attributes.position;for(let i=0;i<p.count;i++){const x=p.getX(i);if(x>.5)p.setX(i,x-.28*((i>>1)%2)-.05);p.setZ(i,Math.sin(x*4)*.1)}g.computeVertexNormals();for(const a of [0,Math.PI])k.add('cloth',g.clone().rotateY(a),mat4(a?1.06:1.06,5.1,-4.2,0,0,-.1),red);k.box('cloth',1,.16,.04,mat4(.98,5.1,-4.17,0,0,-.1),cream)}},
 r4e:{solid:[[-1.9,-4.4,.7],[1.9,-4.4,.7],[0,-5.6,1.6],[0,-3.6,.75]],look:[0,-2.2],what:'湯鍋石屋',text:['鍋子從來不洗到底，底下那層湯已經煮了三年。','每個人經過都往裡面加一樣東西。鹽、魚骨、松針，有一次是一封信。','碗底畫著半面旗，喝完的人才看得到。'],make(k,L){
  for(const s of [-1,1])k.box('block',1.1,2.5,3,mat4(s*1.95,1.05,-5),stone);k.box('block',4.9,2.5,.7,mat4(0,1.05,-6.3),stone);for(const s of [-1,1])k.box('tile',3.1,.2,4,mat4(s*1.3,2.95,-5,0,0,-s*.42),'#3a4c5e');for(const s of [-1,1])k.add('snow',snowSlab(3,4,.3,s+4,5,5),mat4(s*1.3,3.08,-5,0,0,-s*.42));
  k.cyl('iron',.5,.7,.62,mat4(0,.86,-3.6),'#2d3740',14);k.add('iron',new T.TorusGeometry(.69,.05,6,20),mat4(0,1.16,-3.6,Math.PI/2),'#56646f');k.cyl('glow',.62,.62,.03,mat4(0,1.1,-3.6),'#b9733a',16);spin(5,a=>k.cyl('wood',.08,.08,.8,mat4(Math.sin(a)*.42,.16,-3.6+Math.cos(a)*.42,Math.PI/2-.3,a),'#3b2a22',6));k.cyl('glow',.3,.16,.14,mat4(0,.2,-3.6),'#ff8b36',8);
  for(const a of [.9,3,5.1])k.beam('iron',[Math.sin(a)*.95,0,-3.6+Math.cos(a)*.95],[0,2.3,-3.6],.03,.03,iron,6);k.beam('wood',[.25,1.1,-3.5],[.75,2,-3.1],.04,.04,pale,6);
  k.box('wood',1.5,.1,.46,mat4(2.5,.5,-2.6),pale);for(const x of [2,3])k.box('wood',.1,.5,.4,mat4(x,.24,-2.6),oak);for(let i=0;i<5;i++)k.cyl('cloth',.11,.17,.1,mat4(2.1,.6+i*.075,-2.6),i%2?'#cfd6da':cream,12);for(const x of [2.5,2.85])k.cyl('cloth',.11,.17,.1,mat4(x,.6,-2.6),cream,12);L(-1.3,2.2,-3.5,1.2)}},
 r5d:{solid:[[-1,-4.4,.3],[1,-4.4,.3],[2.9,-6.2,.8]],look:[0,-2.8],what:'第七家的門',text:['房子燒掉了，門還立著。門牌「七號」擦得很亮。','門框上的雪，有人今天早上掃過。','敲三下，等一會兒，地底下會有東西回你兩下。'],make(k,L){
  for(let j=0;j<3;j++)k.box('stone',2.7-j*.3,.18,1.3-j*.28,mat4(0,.08+j*.17,-3.9-j*.16),'#8a8f9c');for(const s of [-1,1])k.box('wood',.26,3,.36,mat4(s*.95,1.9,-4.4),'#4a3b38');k.box('wood',2.5,.3,.46,mat4(0,3.45,-4.4),'#4a3b38');cap(k,0,3.6,-4.4,1,.5,8);k.box('boards',1.6,2.7,.12,mat4(0,1.8,-4.42),'#4f5d8e');for(let j=0;j<4;j++)k.box('wood',.3,2.6,.04,mat4(-.6+j*.4,1.8,-4.34),j%2?'#58679c':'#465284');k.add('stone',new T.TorusGeometry(.13,.03,6,14),mat4(.5,1.75,-4.3),brass);k.box('iron',.46,.28,.03,mat4(0,2.72,-4.32),'#f0c66c');k.box('iron',.2,.035,.02,mat4(0,2.8,-4.3),'#37415e');k.beam('iron',[.09,2.79,-4.3],[-.02,2.62,-4.3],.03,.02,'#37415e');
  const r=rng(57);for(let j=0;j<7;j++)k.beam('wood',[-2.9+j*.95,.1,-6-r()*1.4],[-2.4+j*.95+r(),.6+r()*1.7,-6.4-r()],.17,.17,'#2c2729');k.box('block',1.2,3.1,1.1,mat4(2.9,1.3,-6.2),'#7c6d78');k.box('block',1.4,.3,1.3,mat4(2.9,2.9,-6.2),'#6b5e69');cap(k,2.9,3.05,-6.2,1.3,1.2,2);L(-1.35,2.7,-4.15,1)}},
 r5e:{solid:[[0,-3.9,1.1],[1.4,-3.9,.6],[-1.4,-3.9,.6]],look:[0,-2.3],what:'退信架',text:['收信人不在的信，一封一封按日期排好。','最舊的一封在左上角，最新的一封是昨天。還有人在寫。','有一格空著，寫著「給回來的人」。'],make(k,L){
  for(const s of [-1,1])k.box('wood',.18,2.9,.6,mat4(s*2,1.35,-3.9),oak);k.box('boards',3.9,2.3,.08,mat4(0,1.5,-4.14),'#4f5d8e');for(let j=0;j<6;j++)k.box('wood',3.9,.06,.5,mat4(0,.42+j*.44,-3.9),pale);for(let i=0;i<9;i++)k.box('wood',.05,2.2,.5,mat4(-1.92+i*.48,1.5,-3.9),pale);
  const r=rng(75);for(let j=0;j<5;j++)for(let i=0;i<8;i++){if(j===2&&i===5)continue;const n=1+((r()*4)|0);for(let q=0;q<n;q++)k.box('cloth',.34,.24,.03,mat4(-1.68+i*.48,.58+j*.44,-3.94+q*.05,-.1,0,(r()-.5)*.1),['#e9dfcb','#cfd0dc','#d9c5a6','#c7b0c4'][(r()*4)|0]);k.cyl('glow',.03,.03,.012,mat4(-1.68+i*.48,.58+j*.44,-3.72,Math.PI/2),'#b9433a',8)}
  for(const s of [-1,1])k.box('tile',2.4,.14,1.6,mat4(s*1.08,3,-3.8,0,0,-s*.3),'#323c5c');for(const s of [-1,1])k.add('snow',snowSlab(2.3,1.6,.24,s+9,5,4),mat4(s*1.08,3.08,-3.8,0,0,-s*.3));L(0,2.5,-3.4,1.1)}},
 r6d:{solid:[[-4.6,-4.2,1],[-2.5,-5.8,1],[0,-6.4,1.1],[2.5,-5.8,1],[4.6,-4.2,1]],look:[0,-3.4],what:'聽音銅片',text:['整面礦壁磨成一個弧，站在中間小聲說話，聲音會自己走完一圈。','銅片釘在第九塊石頭上。第九聲會從井底回來，比你說的低一點。','銅片背面有人用釘子寫，「我還在」。'],make(k,L){
  for(let j=-4;j<=4;j++){const a=j*.24,x=Math.sin(a)*6.4,z=-.1-Math.cos(a)*6.4;k.box('block',1.56,4.2-Math.abs(j)*.22,.8,mat4(x,1.9-Math.abs(j)*.1,z,0,-a),j%2?'#5a4a72':'#675682');k.box('stone',1.6,.26,.95,mat4(x,4.05-Math.abs(j)*.21,z,0,-a),'#7b6c93');if(j%2)k.add('ice',new T.OctahedronGeometry(.3),mat4(x*.94,.5+Math.abs(j)*.3,z*.94,.4,a,.3,.6,1.6,.6),'#f07aac')}
  k.cyl('stone',.95,.95,.06,mat4(0,1.9,-5.94,Math.PI/2),'#d58a4e',28);for(const r of [.3,.56,.8])k.add('stone',new T.TorusGeometry(r,.025,5,30),mat4(0,1.9,-5.9),'#e8a569');k.add('stone',new T.SphereGeometry(.11,9,6),mat4(0,1.9,-5.9),brass);k.box('wood',1.1,.12,.5,mat4(0,.5,-3.9),pale);for(const x of [-.4,.4])k.box('wood',.1,.5,.4,mat4(x,.24,-3.9),oak);L(-2.6,2.6,-4.9,1.1);L(2.6,2.6,-4.9,1.1)}},
 r6e:{solid:[[-2,-4,.3],[2,-4,.3],[0,-4,1.2]],look:[0,-2.4],what:'繩結看板',text:['井下不寫字，寫了也看不見，消息都打成繩結。','一個結是「有人」，兩個是「有水」，中間空一段是「等我」。','最底下那條打了九個結，還沒有人讀得懂。'],make(k,L){
  for(const s of [-1,1])k.box('wood',.24,3.2,.26,mat4(s*2,1.4,-4),oak);k.box('wood',4.5,.24,.3,mat4(0,2.95,-4),oak);k.box('wood',4.1,.14,.2,mat4(0,.5,-4),oak);k.box('boards',3.8,2.2,.06,mat4(0,1.72,-4.1),'#4d4560');
  const r=rng(66);for(let i=0;i<11;i++){const x=-1.7+i*.34,c=[cream,red,'#c59a5b',teal,'#8a6f8f'][i%5],L=1.2+r()*.9;k.beam('cloth',[x,2.84,-3.96],[x,2.84-L,-3.94],.02,.02,c,6);const n=i===9?9:1+((r()*4)|0);for(let q=0;q<n;q++)k.add('cloth',new T.TorusGeometry(.045,.026,5,9),mat4(x,2.7-(q+.4)*L/(n+.4),-3.94,r()*2,r()*2),c)}
  k.cyl('wood',.5,.55,.7,mat4(2.9,.3,-3.1),'#6a4a36',12);for(let j=0;j<4;j++)k.add('cloth',new T.TorusGeometry(.3,.05,6,18),mat4(2.9,.72+j*.07,-3.1,Math.PI/2),['#c59a5b',cream,red,'#c59a5b'][j]);L(0,2.5,-3.6,1)}},
 r7d:{solid:[[0,-4.4,.5]],look:[0,-2.8],what:'銅魚風標',text:['風標是一條銅魚，魚頭朝著要變天的方向。','風還沒來的時候，魚尾會先抖兩下。','魚肚底下刻了船印，刻的人一定是躺著刻的。'],make(k){
  k.cyl('stone',2.6,2.3,.5,mat4(0,.12,-4.4),stone,18);k.cyl('stone',.55,.4,1.7,mat4(0,1,-4.4),'#aab4bb',10);k.cyl('iron',.07,.05,2.6,mat4(0,3,-4.4),iron,8);for(const a of [0,Math.PI/2])k.beam('iron',[-Math.cos(a)*.9,2.5,-4.4-Math.sin(a)*.9],[Math.cos(a)*.9,2.5,-4.4+Math.sin(a)*.9],.035,.035,iron,6);
  k.add('stone',new T.SphereGeometry(.5,16,10),mat4(0,4.3,-4.4,0,.5,0,2.3,.72,.36),brass);for(const s of [-1,1])k.add('stone',new T.ConeGeometry(.3,.75,4),mat4(-Math.cos(.5)*1.35,4.3+s*.22,-4.4+Math.sin(.5)*1.35,0,.5,s*.8+Math.PI/2,1,1,.25),'#c98f3f');k.add('stone',new T.ConeGeometry(.24,.5,4),mat4(.1,4.75,-4.45,0,.5,.3,1,1,.25),'#c98f3f');k.add('iron',new T.SphereGeometry(.06,8,6),mat4(Math.cos(.5)*.86+.08,4.4,-4.4-Math.sin(.5)*.86+.17),'#26323b');for(let j=0;j<5;j++)k.add('iron',new T.TorusGeometry(.27-.02*Math.abs(j-2),.014,4,14,Math.PI),mat4((.5-j*.25)*Math.cos(.5)+.08,4.3,-4.4-(.5-j*.25)*Math.sin(.5)+.15,0,.5,Math.PI/2),'#f1c987');
  spin(10,a=>{const x=Math.sin(a)*2.45,z=-4.4+Math.cos(a)*2.45;if(z>-2.6)return;k.cyl('iron',.05,.05,1.1,mat4(x,.85,z),iron,7);k.add('stone',new T.SphereGeometry(.08,7,5),mat4(x,1.42,z),brass)})}},
 r7e:{solid:[[-1.9,-4.4,.35],[1.9,-4.4,.35],[-3.2,-3,.7]],look:[.2,-2.8],what:'最後的郵袋',text:['全層送不出去的信，最後都吊到這裡等班車。','八只箱子的封蠟是八種顏色。有人把它們排成一圈，圈裡沒有放東西。','郵袋上寫著「不急」，可是繩子打的是快解的結。'],make(k,L){
  for(const s of [-1,1]){k.box('wood',.3,4,.3,mat4(s*1.9,1.8,-4.4),oak);k.beam('wood',[s*1.9,2.8,-4.4],[s*1,3.7,-4.4],.15,.15,oak)}k.box('wood',4.6,.3,.38,mat4(0,3.8,-4.4),oak);cap(k,0,3.96,-4.4,4.7,.6,4);k.cyl('stone',.3,.3,.14,mat4(.2,3.5,-4.4,Math.PI/2),brass,14);
  k.beam('cloth',[.2,3.4,-4.1],[.2,2.5,-4.1],.03,.03,'#b8a680');[[.2,1.9,-4.1,1],[-.7,1.3,-4.3,.8],[1,1.2,-4.4,.75]].forEach(([x,y,z,s],i)=>{k.add('cloth',new T.SphereGeometry(.46,12,9),mat4(x,y,z,0,i,0,s*.9,s*1.15,s*.8),['#8d6a48','#a07d55','#7c5f45'][i]);k.cyl('cloth',.18*s,.09*s,.24*s,mat4(x,y+.58*s,z),'#6d5038',9);if(i)k.beam('cloth',[x,y+.6*s,z],[x,3.7,-4.4],.02,.02,'#b8a680')});
  ['#d9762f','#4c8a66','#4f9ec0','#b4472f','#a9c4e2','#7a62b8','#c9527f','#e0b352'].forEach((c,i)=>{const a=i*TAU/8,x=-3.2+Math.sin(a)*.95,z=-3+Math.cos(a)*.95;k.box('wood',.5,.38,.4,mat4(x,.2,z,0,a),pale);k.cyl('glow',.08,.08,.03,mat4(x,.41,z),c,10)});L(1.4,2.7,-4.1,1.1)}}
};
// 湖區的五處聚落也有能細看的東西
const lake=[
 {x:-103.4,z:137.2,what:'秤桿',text:['秤桿上刻了九格，前八格深，第九格淺。','手指摸過去，第九格的邊還會刮手。'],after:f=>f.notch===true?['第九格磨平了，剩一段發亮的銅。','旁邊多了一行小字，「八格，歐黛」。']:null},
 {x:124.3,z:124.6,what:'砂斗',text:['黑砂從漏口落下來，一次一把，落得很準。','沒磨碎的石頭卡在邊上，上面有半個船名。'],after:f=>f.grit?['砂斗空了一半，旁邊的袋子都綁好了口。','最上面那袋寫著「灣口」，是提摩的字。']:null},
 {x:-262.4,z:-9.6,what:'掛名樁架',text:['每一根要打進湖裡的樁，先在這裡掛一塊牌子，寫上砍它的人和送它的人。','空勾比牌子多。'],after:f=>f.pile?['最上面多了一塊新牌子，紅繩打的結。','牌子背面也寫了字，要翻過來才看得到。']:null},
 {x:236.6,z:24.4,what:'翻船坊',text:['整艘船倒扣過來當屋頂。抬頭看，龍骨是一條直線。','風大的時候船板會響，多特說它在夢裡划船。'],after:f=>f.line!=null?['工作檯上的白漆罐蓋緊了。','刷子洗過，掛在船肋上，刷毛朝下。']:null},
 {x:-10.9,z:-325.4,what:'七燈架',text:['七盞燈掛在一根橫木上，六盞亮著，一盞沒有燒過。','橫木底下有七道磨痕，第七道最淺。'],after:f=>f.seventh!=null?['七盞都亮了。第七盞的火苗比較矮，可是沒有抖。']:null}
];
const at=(zone,id)=>({d:[136,48],e:[-133,-16]})[id];
// 區域座標轉成航區座標
const world=([X,Z],x,z)=>{const a=Math.atan2(-X,-Z),c=Math.cos(a),s=Math.sin(a);return [X+x*c+z*s,Z-x*s+z*c]};
export function outlands(g,i,root,env,shared){
 if(!g.W?.mats)return;
 const k=new Kit(),L=(x,y,z,s)=>lantern(k,x,y,z,s);
 for(const q of ['d','e']){
  const b=builds['r'+i+q],P=at(i,q),yaw=Math.atan2(-P[0],-P[1]),y=env.floorY(...world(P,0,-4))-.06;
  k.at(mat4(P[0],y,P[1],0,yaw),()=>b.make(k,L));
  for(const [x,z,r] of b.solid){const [u,v]=world(P,x,z);env.col.circle(u,v,r,4)}
 }
 const o=k.build(g.W.mats,{cast:!g.q.low});o.name='outlands';o.traverse(m=>{if(m.material)shared.add(m.material)});root.add(o)
}
export const sights=zone=>zone<0?lake:['d','e'].map(q=>{const b=builds['r'+zone+q],[x,z]=world(at(zone,q),...b.look);return {x,z,what:b.what,text:b.text}});
export function *looks(g,zone){
 for(const s of sights(zone))yield {x:s.x,z:s.z,r:2.1,l:'細看'+s.what,f:()=>g.say([null,zone<0&&s.after?.(g.tales.facts())||s.text])}
}
export {builds};
