// 整層的地：湖區外圍的雪山、八區之間的雪原、連接它們的路。高度、路和路站只算在這裡，畫面、碰撞、地圖和文件都讀同一份。
// 座標用湖區的遊戲座標（x 東、z 南，公尺），原點是樓層中心。沒有用到 three.js，可以直接在 Node 測。
import {clamp,lerp,smooth,noise,fbm,hash2} from './math.js';
import {realms} from './gazetteer.js';
import {terrain} from './swell.js';
export const FLOOR_R=3600,WALK_R=3550,LAKE={x:0,z:-60,r:392},REACH_R=250;
// 纜站在塔頂，不在地面上
export const regions=realms.filter(r=>r.i<7).map(r=>({i:r.i,x:r.center[0]*1000,z:-r.center[1]*1000,y:r.alt}));
const byI=i=>regions.find(r=>r.i===i),edgeOf=(x,z)=>Math.hypot(x-LAKE.x,z-LAKE.z);
const ridge=(x,z)=>{let s=0,a=.58,f=1;for(let i=0;i<6;i++){s+=a*Math.pow(1-Math.abs(2*noise(x*f+11.3*i,z*f-7.1*i)-1),1.35);f*=2.05;a*=.43}return s};
// 盆地外圈的雪山。700 公尺以內是原本的高度，再往外慢慢接到雪原
export function mountH(x,z,r=edgeOf(x,z)){
 const wx=(noise(x*.009+7,z*.009)-.5)*46,wz=(noise(x*.009,z*.009+31)-.5)*46,n=ridge((x+wx)*.0046+3,(z+wz)*.0046+7),low=smooth(396,470,r),high=smooth(430,575,r),back=1-.35*smooth(640,760,r),cut=1-Math.abs(2*noise(x*.038+40,z*.038)-1),peak=.75+.75*noise(x*.0042+50,z*.0042+20);
 return -4+low*(10+34*n)+high*(150*Math.pow(n,1.25)*peak*back-10-9*cut*n)
}
// 雪原：大起伏、小起伏，靠近哪一區就接到那一區的標高
export function plain(x,z){
 const small=8*(fbm(x*.011+2,z*.011+5,3)-.5);
 let h=13+34*(fbm(x*.0019+3,z*.0019+8,4)-.5);
 for(const q of regions){const d=Math.hypot(x-q.x,z-q.z),R=q.i===6?1300:q.i===4?1150:q.y>30?950:720;if(d<R)h=lerp(h,q.y+6,1-smooth(260,R,d))}
 return h+small
}
// ── 路 ──  兩端寫 rN 的接到該區的那個出口
export const ways=[
 {id:'south',zh:'南道',en:'South Road',from:'湖區',to:'燈市外港',p:[[10,182],[2,230],[8,290],[-6,340],[-34,420],[-10,520],[52,620],[70,740],[20,880],[-60,1040],[-40,1220],[30,1400],[10,1540],[0,1650]]},
 {id:'west',zh:'西道',en:'West Road',from:'湖區',to:'獵人谷',p:[[-262,-40],[-300,-22],[-345,0],[-400,40],[-470,60],[-540,20],[-630,-10],[-740,40],[-860,160],[-1010,260],[-1180,300],[-1340,380],[-1500,470],[-1650,500]]},
 {id:'east',zh:'東道',en:'East Road',from:'湖區',to:'暮鴉礁',p:[[222,36],[262,48],[320,66],[384,60],[450,10],[530,-30],[620,-10],[720,70],[840,150],[980,160],[1140,100],[1300,20],[1460,-20],[1620,-60],[1760,-100],[1850,-100]]},
 {id:'north',zh:'北道',en:'North Road',from:'湖區',to:'崩雪天門',p:[[-14,-335],[-20,-372],[-20,-420],[10,-490],[60,-560],[60,-640],[-10,-730],[-60,-850],[0,-990],[120,-1130],[200,-1300],[180,-1480],[230,-1680],[290,-1900],[300,-2060],[300,-2150]]},
 {id:'rift',zh:'裂隙岔路',en:'Glass Fork',from:'東道',to:'湛藍裂隙',p:[[980,160],[1060,320],[1180,480],[1260,660],[1340,840],[1440,1000],[1500,1130],[1500,1250]]},
 {id:'ring02',zh:'南環道',en:'South Ring',from:'燈市外港',to:'湛藍裂隙',p:[[250,1900],[400,1880],[600,1800],[800,1720],[960,1600],[1110,1520],[1250,1500]]},
 {id:'ring01',zh:'西南環道',en:'Southwest Ring',from:'燈市外港',to:'獵人谷',p:[[-250,1900],[-420,1860],[-640,1760],[-860,1600],[-1060,1400],[-1300,1240],[-1560,1120],[-1760,1000],[-1890,880],[-1900,750]]},
 {id:'ring23',zh:'東環道',en:'East Ring',from:'湛藍裂隙',to:'暮鴉礁',p:[[1750,1500],[1900,1420],[2060,1240],[2180,1000],[2200,760],[2130,500],[2100,300],[2100,150]]},
 {id:'ring35',zh:'東北環道',en:'Northeast Ring',from:'暮鴉礁',to:'極光廢村',p:[[2100,-350],[2120,-520],[2220,-740],[2260,-960],[2160,-1180],[2000,-1350],[1900,-1460],[1900,-1550]]},
 {id:'ring54',zh:'北環道',en:'North Ring',from:'極光廢村',to:'崩雪天門',p:[[1650,-1800],[1500,-1830],[1320,-1960],[1120,-2080],[900,-2200],[720,-2360],[550,-2400]]},
 {id:'ring46',zh:'西北環道',en:'Northwest Ring',from:'崩雪天門',to:'迴聲礦脈',p:[[50,-2400],[-140,-2360],[-360,-2240],[-620,-2160],[-880,-2140],[-1120,-2060],[-1340,-1940],[-1550,-1900]]},
 {id:'ring61',zh:'西環道',en:'West Ring',from:'迴聲礦脈',to:'獵人谷',p:[[-1800,-1650],[-1820,-1480],[-1940,-1260],[-2060,-1000],[-2060,-740],[-1980,-460],[-1920,-180],[-1890,60],[-1900,250]]},
 {id:'west-cut',zh:'西北郵道',en:'Northwest Relay Cut',from:'西道',to:'北道',p:[[-1010,260],[-1040,70],[-1020,-140],[-980,-380],[-820,-580],[-610,-760],[-330,-940],[0,-990]]},
 {id:'east-cut',zh:'東北燈道',en:'Northeast Lamp Cut',from:'東道',to:'北道',p:[[980,160],[1050,-80],[1020,-340],[920,-580],[720,-790],[480,-980],[280,-1110],[120,-1130]]},
 {id:'south-cut',zh:'南東渡道',en:'Southeast Ferry Cut',from:'南道',to:'裂隙岔路',p:[[-60,1040],[180,1030],[420,950],[610,820],[760,650],[940,490],[1060,320]]},
 {id:'stairs',zh:'石階小徑',en:'Stair Path',from:'崩雪天門',to:'第 28 層石階',p:[[300,-2650],[300,-2740],[320,-2830],[300,-2900]]}
];
// 每一區開了哪幾個口（區內座標的方位）
export const gates=i=>{const q=byI(i);if(!q)return [];const L=[];for(const w of ways)for(const e of [w.p[0],w.p[w.p.length-1]]){const x=e[0]-q.x,z=e[1]-q.z;if(Math.abs(Math.hypot(x,z)-REACH_R)<1)L.push({x,z,a:Math.atan2(x,z),way:w})}return L};
// ── 路站 ──  十八處歇腳的地方，加上通往第 28 層的石階
export const stops=[
 {id:'w1',x:70,z:740,zh:'半坡亭',en:'Halfway Lean-to',kind:'notch',gift:['resin',2],text:['亭柱上刻了一排痕，每走一趟刻一道。','最後一道只刻了一半。']},
 {id:'w2',x:-40,z:1220,zh:'倒扣的小艇',en:'The Upturned Skiff',kind:'skiff',gift:['wire',2],text:['有人把船翻過來當屋頂。','吃水線還在，就在你頭頂上。']},
 {id:'w3',x:-860,z:160,zh:'秤石街',en:'Scalestone Row',kind:'balance',gift:['salt',2],text:['兩塊石頭疊著，推得動，推不倒。','旁邊的木牌寫：兩個人坐，要坐兩邊。']},
 {id:'w4',x:840,z:150,zh:'分燈浦',en:'Splitlight Landing',kind:'fork',gift:['resin',2],text:['往東是暮鴉礁，往南是湛藍裂隙。','燈罩只開一面，照著你來的那條路。']},
 {id:'w5',x:1180,z:480,zh:'量雪井',en:'The Snow Well',kind:'well',gift:['salt',2],text:['井壁上有量雪的刻度，只刻到七。','第八格刻過，又被人磨掉了。']},
 {id:'w6',x:-60,z:-850,zh:'風鈴坳',en:'Chime Hollow',kind:'chime',gift:['wire',2],text:['山到這裡斷了一截，風從缺口灌過來。','聲音跟湖上的冰一樣，高音先到，低音晚一點。']},
 {id:'w7',x:180,z:-1480,zh:'繩站',en:'The Rope Station',kind:'rope',gift:['wire',3],text:['牆上掛著備用繩，每一捲都先打好活結。','空著的那根釘子還是亮的，不久前才有人拿走。']},
 {id:'w8',x:-860,z:1600,zh:'空橇',en:'The Empty Sled',kind:'sled',gift:['resin',2],text:['橇上沒有貨，繩子卻綁得很緊。','繩尾有兩排結。平的一排八個，帶尾巴的一排二十二個。旁邊留了一段空的，還沒打。','雪上只有來的腳印，沒有走的。']},
 {id:'w9',x:2200,z:760,zh:'沉錨坡',en:'Anchor Slope',kind:'anchor',gift:['wire',2],text:['一只錨躺在離水兩公里的坡上。','鏈子往雪裡走，沒有人挖到底過。']},
 {id:'w10',x:2220,z:-740,zh:'斷桅',en:'The Broken Mast',kind:'mast',gift:['resin',2],text:['桅杆立在這裡當路標，帆繩收得整整齊齊。','頂上有個鳥巢，是空的，鋪了新的草。']},
 {id:'w11',x:1120,z:-2080,zh:'借火站',en:'Borrowed Fire',kind:'hearth',gift:['resin',3],text:['爐子是熱的，旁邊沒有人。','牌子寫：用了火，留一根柴。柴堆很整齊。']},
 {id:'w12',x:-620,z:-2160,zh:'回音坳',en:'Echo Hollow',kind:'echo',gift:['salt',2],text:['你咳了一聲，對面回了兩聲。','第二聲比較像別人。']},
 {id:'w13',x:-2060,z:-1000,zh:'里程釘',en:'The Mile Spike',kind:'spike',gift:['wire',2],text:['第三渡隊打的里程釘，上面刻著「還有」兩個字。','後面的數字空著，像是要等走到的人來填。']},
 {id:'w14',x:600,z:1800,zh:'退潮橋',en:'Ebb Bridge',kind:'bridge',gift:['salt',2],text:['橋底下沒有水，只有一層很平的冰。','橋墩上的潮線有九條，最低那條是新的。']},
 {id:'w15',x:-10,z:520,zh:'雙繩棚',en:'Twinrope Shelter',kind:'rope',gift:['wire',2],text:['棚前兩捲繩分別綁了南港和西坡的木牌。','最細的一根只用來掛燈，承重的粗繩從不混放。']},
 {id:'w16',x:1300,z:20,zh:'銅片坡亭',en:'Copperplate Lookout',kind:'chime',gift:['wire',2],text:['風從沉舟灣一側吹來，三片銅箔先後輕響。','亭底刻了修船人的姓名，朝港的那一面磨得最亮。']},
 {id:'w17',x:120,z:-1130,zh:'背風暖棚',en:'Lee Hearth',kind:'hearth',gift:['resin',3],text:['暖棚留下一排向山內的腳印，枯枝分成乾濕兩堆。','把暖水壺放回木架，下一個過路人就有熱水。']},
 {id:'w18',x:-1940,z:-1260,zh:'三敲石哨',en:'Three-Knock Post',kind:'echo',gift:['salt',2],text:['石哨中有三片長度不同的薄石，敲第三片時回音最久。','礦車換班的方向，就照這三聲傳給回程的人。']},
 {id:'stair28',x:300,z:-2900,zh:'來時石階',en:'The Stairs From Below',kind:'stairs',gift:['salt',3],text:['石階往下通到第 28 層，被冰封住了一半。','第一批人從這裡走上來，抬頭看見的是冰，不是天。','扶手上有人用刀尖劃了一道一道，每走上來一個人就多一道。最後一道很新。']}
];
const cell=96,near=180,grid=new Map();let segs=[],lines=[],ready=false;
const smoothLine=P=>{const out=[];for(let i=0;i<P.length-1;i++){const a=P[i-1]||P[i],b=P[i],c=P[i+1],d=P[i+2]||c,n=Math.max(1,Math.round(Math.hypot(c[0]-b[0],c[1]-b[1])/24));for(let k=0;k<n;k++){const t=k/n,t2=t*t,t3=t2*t,f=j=>.5*(2*b[j]+(c[j]-a[j])*t+(2*a[j]-5*b[j]+4*c[j]-d[j])*t2+(3*b[j]-a[j]-3*c[j]+d[j])*t3);out.push([f(0),f(1)])}}out.push(P[P.length-1]);return out};
const gateY=(x,z)=>{for(const q of regions){const d=Math.hypot(x-q.x,z-q.z);if(Math.abs(d-REACH_R)<2)return q.y+terrain(q.i,x-q.x,z-q.z)}return null};
// 路面高度：兩端接好，中間把坡度磨到走得動
export function prepare(natural=()=>18){
 if(ready)return;ready=true;const known=new Map();
 for(const w of ways){
  const L=smoothLine(w.p),want=L.map(([x,z])=>{const r=edgeOf(x,z);return r<345?natural(x,z):r<900?lerp(natural(x*345/r,(z-LAKE.z)*345/r+LAKE.z),plain(x,z),smooth(345,900,r)):plain(x,z)});
  const fix=L.map(([x,z],i)=>{const k=Math.round(x)+','+Math.round(z);return gateY(x,z)??(edgeOf(x,z)<345?want[i]:(i===0||i===L.length-1)?known.get(k)??null:null)});
  let y=want.slice();for(let n=0;n<160;n++){const q=y.slice();for(let i=0;i<y.length;i++)y[i]=fix[i]??(i===0||i===y.length-1?want[i]:(q[i-1]+q[i+1])*.49+want[i]*.02)}
  L.forEach(([x,z],i)=>known.set(Math.round(x)+','+Math.round(z),y[i]));
  const line=L.map(([x,z],i)=>[x,y[i],z]);lines.push({way:w,line});
  for(let i=0;i<line.length-1;i++){const s=[...line[i],...line[i+1],w];segs.push(s);const a=Math.floor((Math.min(s[0],s[3])-near)/cell),b=Math.floor((Math.max(s[0],s[3])+near)/cell),c=Math.floor((Math.min(s[2],s[5])-near)/cell),d=Math.floor((Math.max(s[2],s[5])+near)/cell);for(let u=a;u<=b;u++)for(let v=c;v<=d;v++){const k=u*4096+v;grid.has(k)?grid.get(k).push(s):grid.set(k,[s])}}
 }
 // 路站蓋在路邊，地先整平；門口永遠朝著路
 for(const s of stops){const q=road(s.x,s.z);s.y=q.y;const end=s.kind==='stairs';const nx=end?-q.ax:q.az,nz=end?-q.az:-q.ax;s.a=end?Math.atan2(-q.ax,-q.az):Math.atan2(-nx,-nz);s.bx=end?s.x+q.ax*2:s.x+nx*11;s.bz=end?s.z+q.az*2:s.z+nz*11}
}
// 路站的區內座標轉成整層座標（z 正的那邊是門口）
export const fromStop=(s,x,z)=>{const c=Math.cos(s.a),n=Math.sin(s.a);return [s.bx+x*c+z*n,s.bz-x*n+z*c]};
export const roads=()=>{prepare();return lines};
// 離最近的路多遠、那裡的路面多高
const hit={d:1e9,y:0,way:null,x:0,z:0,ax:0,az:1};
export function road(x,z){
 prepare();hit.d=1e9;hit.way=null;const L=grid.get(Math.floor(x/cell)*4096+Math.floor(z/cell));if(!L)return hit;
 let b=1e18;for(const s of L){const dx=s[3]-s[0],dz=s[5]-s[2],q=dx*dx+dz*dz||1,t=clamp(((x-s[0])*dx+(z-s[2])*dz)/q),a=s[0]+dx*t-x,c=s[2]+dz*t-z,d=a*a+c*c;if(d<b){b=d;hit.y=s[1]+(s[4]-s[1])*t;hit.way=s[6];hit.x=x+a;hit.z=z+c;const l=Math.sqrt(q);hit.ax=dx/l;hit.az=dz/l}}
 hit.d=Math.sqrt(b);return hit
}
// 兩側讓出來的寬度跟山的高度一起變，山谷才不會像用刀切的
export function carve(h,x,z,soft=1){const q=road(x,z);if(q.d>near)return h;const w=15+Math.min(150,Math.abs(h-q.y)*.95),k=(1-smooth(5,5+w,q.d))*soft;return k>0?lerp(h,q.y,k):h}
export const regionAt=(x,z,r=REACH_R)=>regions.find(q=>Math.hypot(x-q.x,z-q.z)<r)||null;
// 自然的高度：還沒開路之前
function wild(x,z){
 const e=edgeOf(x,z),f=Math.hypot(x,z);let h=plain(x,z),far=1,ring=0,own=null;
 for(const q of regions){const d=Math.hypot(x-q.x,z-q.z);if(d>720)continue;far=Math.min(far,smooth(300,720,d));if(d<620){ring=smooth(REACH_R,292,d)*(1-smooth(330,620,d));own=[q,d]}}
 const m=smooth(.47,.66,fbm(x*.00105+21,z*.00105+4,3))*far*smooth(980,1400,e);
 if(m>.001||ring>.001){const n=ridge(x*.0041+13,z*.0041+2);h+=m*140*Math.pow(n,1.3)+ring*(34+46*n)}
 if(e<1000)h=lerp(mountH(x,z,e),h,smooth(700,1000,e));
 if(own&&own[1]<300){const [q,d]=own,k=Math.max(1,d/REACH_R);h=lerp(q.y+terrain(q.i,(x-q.x)/k,(z-q.z)/k),h,smooth(REACH_R,300,d))}
 return h+smooth(3330,3520,f)*(24+30*noise(x*.006,z*.006))
}
// 走得到的地面高度（湖區以外）
export function landH(x,z){
 const q=regionAt(x,z);if(q)return q.y+terrain(q.i,x-q.x,z-q.z);const own=nearest(x,z);let h=carve(wild(x,z),x,z,own.d<262?smooth(REACH_R,262,own.d):1); // 貼著圈子的那幾公尺照區內的地走
 for(const s of stops){const dx=x-s.bx,dz=z-s.bz,d=Math.hypot(dx,dz);if(d>40)continue;h=lerp(h,s.y,1-smooth(17,38,d));
  if(s.kind==='stairs'){const c=Math.cos(s.a),n=Math.sin(s.a),u=dx*c-dz*n,v=dx*n+dz*c;if(Math.abs(u+.2)<4.4&&v<-7&&v>-21)h=s.y-clamp((-8-v)*.385,0,4.8)}}
 return h
}
// 碰撞用跟近處地形同一張網格，腳才會踩在畫面上
export const STEP=3.75;
const C=new Map(),key=(i,j)=>(i+2048)*8192+j+2048;
const lattice=(i,j)=>{const k=key(i,j);let h=C.get(k);if(h===undefined){if(C.size>60000)C.clear();C.set(k,h=landH(i*STEP,j*STEP))}return h};
export function groundY(x,z){const u=x/STEP,v=z/STEP,i=Math.floor(u),j=Math.floor(v),a=u-i,b=v-j,p=lattice(i,j),q=lattice(i+1,j),r=lattice(i,j+1),s=lattice(i+1,j+1);return a+b<=1?p+(q-p)*a+(r-p)*b:s+(r-s)*(1-a)+(q-s)*(1-b)}
export const slopeAt=(x,z)=>Math.hypot(groundY(x+1.2,z)-groundY(x-1.2,z),groundY(x,z+1.2)-groundY(x,z-1.2))/2.4;
export const outside=(x,z)=>edgeOf(x,z)>LAKE.r;
// 這裡歸哪一區管：野獸的等級和種類、天光都看最近的那一區
export const nearest=(x,z)=>{let b=null,d=1e9;for(const q of regions){const e=Math.hypot(x-q.x,z-q.z);if(e<d){d=e;b=q}}return {q:b,d}};
// ── 散佈 ──  一格 24 公尺，樹、石頭、採集點和狼群都由座標決定，走回來還在原地
export const CELL=24;
export function dress(i,j,out){
 const h=hash2(i*3+7,j*5+1),n=h<.5?1:2,cx=(i+.5)*CELL,cz=(j+.5)*CELL;if(Math.hypot(cx,cz)>3500)return out;
 const wood=fbm(cx*.0042+31,cz*.0042+12,3);
 for(let k=0;k<n+(wood>.55?2:0);k++){
  const x=cx+(hash2(i+k*17,j+3)-.5)*CELL,z=cz+(hash2(i+5,j+k*13)-.5)*CELL,r=road(x,z).d;
  if(edgeOf(x,z)<436||r<8||regions.some(q=>Math.hypot(x-q.x,z-q.z)<262)||stops.some(s=>Math.hypot(x-s.x,z-s.z)<17))continue;
  const s=slopeAt(x,z),t=hash2(i+k*3+91,j*7+k);if(s>1.15)continue;
  const tree=smooth(.40,.60,wood)*.95+.06;if(t<tree&&s<.85)out.trees.push([x,groundY(x,z)-.25,z,5+9*hash2(i+k,j+77),hash2(j+k,i),Math.floor(hash2(i+2,j+k)*4)]);
  else if(t>.72)out.rocks.push([x,groundY(x,z),z,.5+2.3*Math.pow(hash2(i+k+4,j+9),2.2),hash2(j,i+k)*6.28])
 }
 return out
}
// 狼群和採集點：大格子各抽一次，路邊和路站旁邊不放
export const PACK=170;
export function packAt(i,j){
 const h=hash2(i*11+3,j*7+5);if(h>.44)return null;const x=(i+.2+.6*hash2(i,j+31))*PACK,z=(j+.2+.6*hash2(i+31,j))*PACK;
 if(Math.hypot(x,z)>3300||edgeOf(x,z)<1020||road(x,z).d<22||regions.some(q=>Math.hypot(x-q.x,z-q.z)<430)||stops.some(s=>Math.hypot(x-s.x,z-s.z)<60)||slopeAt(x,z)>.6)return null;
 return {id:'p'+i+'_'+j,x,z,n:h<.16?3:h<.32?2:1,t:h<.30?'wolf':h<.40?'crab':'guard',q:nearest(x,z).q.i}
}
export function oreAt(i,j){
 const h=hash2(i*5+41,j*3+17);if(h>.30)return null;const x=(i+.2+.6*hash2(i+9,j))*PACK,z=(j+.2+.6*hash2(i,j+9))*PACK;
 if(Math.hypot(x,z)>3400||edgeOf(x,z)<1020||road(x,z).d<10||regions.some(q=>Math.hypot(x-q.x,z-q.z)<430)||slopeAt(x,z)>.7)return null;
 return {id:'o'+i+'_'+j,x,z,m:['resin','wire','salt'][Math.floor(h*10)%3]}
}
// 兔子洞：靠路的地方多，旁邊有樹或石頭才挖。算過的留著，每一格都會來問
export const WARREN=130;const dens=new Map();
export function warrenAt(i,j){
 const k=i+'_'+j;if(dens.has(k))return dens.get(k);if(dens.size>900)dens.clear();
 const h=hash2(i*13+7,j*17+23),x=(i+.2+.6*hash2(i+3,j+61))*WARREN,z=(j+.2+.6*hash2(i+61,j+3))*WARREN,r=road(x,z).d;
 const ok=h<(r<80?.86:.3)&&r>11&&Math.hypot(x,z)<3380&&edgeOf(x,z)>470&&slopeAt(x,z)<.55&&!regions.some(q=>Math.hypot(x-q.x,z-q.z)<280)&&!stops.some(s=>Math.hypot(x-s.x,z-s.z)<26);
 const q=ok?{id:'h'+k,x,z,n:2+Math.floor(hash2(i+5,j+5)*3),a:hash2(j,i)*6.28}:null;dens.set(k,q);return q
}
