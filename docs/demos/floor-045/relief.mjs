// MIT · AI-assisted · Terrain-led network in metres. Route anchors replace R1 straight chords.
import {works,arrivals} from './objects.mjs';
import {structure} from './structure.mjs';
import {leaves,gardenLevel,promenade,lakeLines,wingRoutes,lakeHeight} from './terraces.js';
import {ground as base,basins,R,clamp,places} from './map.mjs';
// Cubic alignment in metres. Preserve the survey stops without turning tessellation
// points into hundreds of extra teleport stops.
export const ridgeStops=[0];
const ridgePath=[[-100,-1250]];
function bend(cx,cz,dx,dz,x,z,stop=true){
 const [a,b]=ridgePath.at(-1);
 const n=Math.ceil((Math.hypot(a-cx,b-cz)+Math.hypot(cx-dx,cz-dz)+Math.hypot(dx-x,dz-z))/24);
 for(let i=1;i<=n;i++){
  const t=i/n,u=1-t;
  ridgePath.push([a*u**3+3*cx*u*u*t+3*dx*u*t*t+x*t**3,b*u**3+3*cz*u*u*t+3*dz*u*t*t+z*t**3]);
 }
 if(stop)ridgeStops.push(ridgePath.length-1);
}

bend(-340,-1350,-514,-1497,-770,-1460);
bend(-1130,-1408,-1160,-1182,-1390,-1105,false);
bend(-1490,-1072,-1590,-1040,-1650,-1100);
bend(-1790,-1240,-1630,-1335,-1540,-1420,false);
bend(-1400,-1552,-1440,-1740,-1240,-1820);
bend(-1030,-1904,-882,-1748,-630,-1764);
bend(-405,-1778,-306,-1790,-150,-1790,false);
bend(-50,-1790,56,-1790,160,-1790);
// Descend along the north contour, return above the canal, then cross squarely.
bend(285,-1790,370,-1820,490,-1740,false);
bend(591,-1673,745,-1810,780,-1730,false);
bend(815,-1650,550,-1698,550,-1630);
bend(550,-1560,550,-1480,550,-1360);
// The loops describe journeys, never straight road segments. Junctions are
// named destinations or the two physical forks at the rim and the east bank.
export const loops=[],stops=[];
const tours=[
 [26,1,27,2,3,21,34,6,23,26],
 [18,24,19,22,5,17,16,20,4,23,26,18],
 [26,1,27,2,3,21,34,6,30,8,7,29,25,28,12,11,4,23,26],
 [12,11,29,25,28,12],
 [6,30,8,36,34,6],
 [18,10,9,2,27,1,26,18],
 [12,35,14,13,7,29,25,28,12]
];
const forks={35:[-220,2060],36:[813,-486]};
// Approach the waterworks from dry land. Keep the historic scene and the
// surveyed water control sections fixed. Only move R1 street entrances.
const entrances={
 4:[-414,-569],6:[510,-557],8:[206,-100],20:[-814,-838],21:[795,-1097],
 22:[-1045,-1030],26:[415,-1326],28:[-938,1530],
 29:[-725,1033],30:[166,-255],34:[632,-665]
};
const anchors=places.map(([name,x,z,...rest],i)=>[name,...(entrances[i+1]||[x,z]),...rest]);
// Keep through routes on the surveyed banks. Town arrivals can move independently.
const point=id=>forks[id]||anchors[id-1].slice(1,3);
const districts={
 1:['轉移門大廣場',420,-1430,0,'北岸琉璃門'],
 2:['澄階主城・穹頂市場',320,-960,0,'主城商街'],
 4:['千花瀑布',-280,-1432,0,'踏過浮花，走進花冠下的水簾'],
 13:['南湖北岸',450,875,Math.PI,'從北岸沿棧道走向琉璃亭'],
 29:['舊石堤',-763,1116,1.57,'枯水期可過河，漲水改走北側高橋'],
 35:['南坡小鎮',-608,-448,0,'舊花園坡地的小鎮']
};
export const surveyPlaces=[...anchors,districts[35]].map((p,i)=>{
 const site=works[arrivals[i+1]],row=districts[i+1]||p;
 return site?[row[0],...site.approach,...row.slice(3)]:row;
});
// Control corridors follow the bank, ridge toe or existing terrace. The
// optimiser may shift within the corridor but cannot invent a new junction.
const guides={
 '26/1':[[449,-1253],[492,-1243]],'1/27':[],'27/2':[],
 '2/3':[[660,-1360],[767,-1330],[847,-1240]],
 '3/21':[[868,-1098]],'21/34':[[818,-1017],[829,-890],[792,-740],[700,-668]],
 '34/6':[[544,-659],[511,-618]],'6/23':[[451,-554],[414,-623]],
 '23/26':[[294,-733],[196,-769],[122,-879],[100,-1035],[159,-1152],[285,-1177],[314,-1260],[364,-1292]],
 '18/24':[[-136,-1194]],'24/19':[[-275,-1070],[-387,-1052]],
 '19/22':[[-638,-1120],[-827,-1110],[-930,-1080]],'22/5':[[-1100,-983]],
 '5/17':[[-1042,-909]],'17/16':[],'16/20':[[-928,-843],[-846,-864]],
 '20/4':[[-752,-744],[-640,-658],[-532,-611],[-477,-576]],
 '4/23':[[-324,-567],[-105,-687],[43,-701],[172,-668]],
 '26/18':[[356,-1392],[113,-1350],[18,-1304],[-47,-1269]],
 '6/30':[[499,-467],[394,-438],[336,-414],[261,-393],[224,-325]],
 '30/8':[[156,-185],[144,-129]],
 '8/7':[[205,-33],[195,91],[137,167],[66,195]],
 '7/29':[[-159,241],[-339,290],[-452,381],[-517,539],[-521,721],[-551,885],[-688,944]],
 '29/25':[[-687,1121],[-715,1224],[-765,1260]],
 '25/28':[[-872,1260],[-928,1322],[-925,1466]],
 '28/12':[[-997,1578],[-1036,1582]],
 '12/11':[[-1184,1412],[-1190,1210],[-1137,1045],[-1058,917]],
 '11/4':[[-899,671],[-799,496],[-743,322],[-638,125],[-569,-93],[-514,-310],[-441,-446]],
 '11/29':[[-942,953],[-926,1028],[-845,1033]],
 '8/36':[[306,-119],[488,-115],[591,-142],[715,-223],[810,-345]],
 '36/34':[[742,-565],[639,-579]],
 '12/35':[[-1145,1695],[-958,1846],[-770,1967],[-513,2038]],
 '35/14':[[-44,2004],[165,2042],[410,2092],[662,2061],[883,1935],[1090,1768],[1174,1524],[1166,1314],[1271,1085],[1434,889]],
 '14/13':[[1425,658],[1190,637],[1017,748],[873,824],[676,860],[544,838]],
 '13/7':[[318,796],[234,650],[220,552],[127,394],[6,288]],
 '35/15':[[-104,2188],[-56,2350],[-81,2504],[-27,2684]],
 '36/14':[[995,-413],[1092,-262],[1166,-72],[1322,74],[1409,290],[1457,517]]
};
function smoothPath(line){
 const out=[line[0]];
 for(let i=1;i<line.length;i++){
  const a=line[i-1],b=line[i];
  for(const t of [.25,.75])out.push(a.map((x,k)=>x+(b[k]-x)*t));
 }
 out.push(line.at(-1));return out;
}
function align(path,y,wet,stage){
 // Dynamic programming over normal sections. Charge climbs, side cuts, new
 // entries into water and length in water using the unmodified elevation grid.
 const length=(a,b)=>near(a[0]-b[0],a[1]-b[1]);
 const samples=[path[0]];
 for(let i=1;i<path.length;i++){
  const a=path[i-1],b=path[i],n=Math.ceil(length(a,b)/38);
  for(let j=1;j<=n;j++)samples.push(j===n?b:a.map((v,k)=>v+(b[k]-v)*j/n));
 }
 function probe(x,z){
  const k=at(Math.round((x+R)/step),Math.round((z+R)/step));
  return [wet[k]>=0?stage[k]+3:y[k],wet[k]];
 }
 let prev=[];
 for(let i=0;i<samples.length;i++){
  const [x,z]=samples[i],a=samples[Math.max(0,i-1)],b=samples[Math.min(samples.length-1,i+1)];
  const l=length(a,b),nx=(b[1]-a[1])/l,nz=(a[0]-b[0])/l;
  const span=Math.max(0,Math.min(6,i-1,samples.length-2-i,Math.floor(l/10)));
  const row=[];
  for(let j=-span;j<=span;j++){
   const u=x+j*nx*8,v=z+j*nz*8,p=[u,v];
   if(near(u,v)<175||near(u,v)>R-8)continue;
   const [h,w]=probe(u,v);
   const cross=Math.abs(probe(u+nx*10,v+nz*10)[0]-probe(u-nx*10,v-nz*10)[0]);
   const cell={p,h,w,j,cost:i?Infinity:0};
   for(const q of prev){
    const d=length(q.p,p),rise=Math.abs(h-q.h),grade=rise/Math.max(1,d);
    const cost=q.cost+d+rise*1.45+Math.max(0,grade-.18)**2*95+cross*.32
     +(w>=0?d*6:w>-13?12:0)+((w>=0)!==(q.w>=0)?72:0)+j*j*.8+4*(q.j-j)**2;
    if(cost<cell.cost){cell.cost=cost;cell.parent=q}
   }
   row.push(cell);
  }
  prev=row;
 }
 const result=[];
 for(let cell=prev[0];cell;cell=cell.parent)result.push(cell.p);
 if(result.length!==samples.length)throw Error('Incomplete corridor');
 return smoothPath(smoothPath(result.reverse()));
}
function routeNetwork(y,wet,stage){
 const edges=new Map();
 function edge(i,j,line){
  edges.set(i+'/'+j,line);edges.set(j+'/'+i,line.slice().reverse());
 }
 for(const [id,g] of Object.entries(guides)){
  const [i,j]=id.split('/').map(Number);
  const path=[point(i),...g,point(j)];
  edge(i,j,g.length?align(path,y,wet,stage):path);
 }
 edge(18,10,ridgePath.slice(0,ridgeStops[2]+1));
 edge(10,9,ridgePath.slice(ridgeStops[2],ridgeStops[5]+1));
 edge(9,2,ridgePath.slice(ridgeStops[5],ridgeStops[7]+1));
 for(const [index,tour] of tours.entries()){
  const path=[],list=[];
  for(let j=1;j<tour.length;j++){
   const seg=edges.get(tour[j-1]+'/'+tour[j]);
   list.push(path.length);
   path.push(...seg.slice(0,-1));
  }
  path.push(path[0]);loops[index]=path;stops[index]=list;
 }
 return [edges.get('35/15'),edges.get('36/14')];
}
export const names=['澄階市街','南坡花街','上下游調查','濕地古道','瀑幕外環','北嶺源湖','南湖塔基'];
// Water control sections (x,z,design stage). A narrow drop between two sections forms a sill.
export const channels=[
 [52,[[0,-2100,399.04],[0,-1840,399.04],[7,-1810,395],[13,-1777,395],[20,-1751,325],[25,-1728,325],[28,-1690,316],[36,-1640,224],[38,-1618,224],[40,-1580,215],[40,-1540,215],[20,-1240,213],[-62,-1100,161],[-144,-992,122],[-160,-970,122],[-163,-930,122],[-180,-720,91],[-292,-416,48],[-320,-340,48],[-420,80,33],[-603,363,29],[-750,560,24],[-810,825,19.04],[-810,1030,10],[-810,1260,9.4],[-750,1390,9.04],[-690,1520,9.04],[-277,1520,9.04],[450,1510,9.04]]],
 [40,[[40,-1580,215],[72,-1580,215],[400,-1580,214],[700,-1580,213],[700,-1200,206],[698,-1165,205],[697,-1130,205],[690,-1000,180],[681,-585,121],[680,-555,121],[655,-524,121],[480,-310,48],[350,-5,33],[340,20,33],[405,172,31],[650,530,22],[614,688,17],[700,1100,9.04],[450,1510,9.04]]],
 [24,[[40,-1580,215],[67,-1552,215],[400,-1200,214.04],[550,-1278,213],[698,-1165,205],[730,-1156,205],[750,-1150,204],[690,-1000,180]]],
 [24,[[400,-1200,214.04],[594,-570,123],[600,-550,123],[580,-534,123],[201,-234,42],[250,-200,34],[340,20,33]]],
 [22,[[600,-550,123],[651,-553,121],[680,-555,121]]],
 [24,[[-160,-970,122],[-204,-972,122],[-900,-1000,113],[-1000,-1000,113],[-943,-928,108],[-650,-820,85],[-610,-800,84],[-594,-783,80],[-528,-743,80],[-508,-728,77],[-443,-685,77],[-421,-670,73],[-350,-630,73],[-328,-416,48],[-320,-340,48]]],
 [22,[[-810,825,19.04],[-408,1080,10],[-120,1310,9.04],[450,1510,9.04]]]
];
// Dry central arches and the buried return are deliberately not surface rivers.
const step=8,N=2*R/step+1,size=N*N,at=(i,j)=>j*N+i,met=i=>i*step-R;
const near=Math.hypot;
const ease=v=>{v=clamp(v,0,1);return v*v*(3-2*v)};
export function createRelief(options={}){
 const courses=options.channels??channels,pans=options.basins??basins;
 const y=new Float32Array(size),wet=new Float32Array(size).fill(-200),
 road=new Float32Array(size).fill(200),stage=new Float32Array(size);
 for(let j=0;j<N;j++)for(let i=0;i<N;i++){
  const x=met(i),z=met(j),k=at(i,j);
  if(near(x,z)>R+16)continue;
  // Extend the western foothills and east ravine without raising the two valley floors.
  const ridge=(u,v,a,b)=>Math.exp(-(((x-u)/a)**2+((z-v)/b)**2));
  const weight=ease((-x-90)/460)*ease((x+2320)/540)*ease((-z-900)/380)*ease((z+2360)/430);
  const hill=196+192*ease((-z-1110)/830)+67*ridge(-1740,-1320,450,510)
    +44*ridge(-1050,-2120,410,385)+11*Math.sin(x/153)*Math.cos(z/115)+5*Math.sin((x+z)/75);
  const crest=ease((-z-1460)/300)*ease((z+2020)/220)*ease((x+790)/420)*ease((1100-x)/440);
  const divide=214+188*ease((-z-1480+17*Math.sin(x/104))/315);
  const regional=base(x,z)*(1-weight)+hill*weight;
  y[k]=regional*(1-crest)+divide*crest+ (58*ridge(-1690,230,400,610)+81*ridge(1660,-140,460,490)
    +28*ridge(1550,1410,340,360))*(.87+.08*Math.sin(x/66)+.05*Math.cos(z/53));
 }
 function scan(x,z,u,v,r,fn){
  const i0=Math.max(0,Math.floor((Math.min(x,u)+R-r)/step)),i1=Math.min(N-1,(Math.max(x,u)+R+r)/step);
  const j0=Math.max(0,Math.floor((Math.min(z,v)+R-r)/step)),j1=Math.min(N-1,(Math.max(z,v)+R+r)/step);
  const a=u-x,b=v-z,d=a*a+b*b||1;
  for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){
   const dx=met(i)-x,dz=met(j)-z,t=clamp((dx*a+dz*b)/d,0,1);
   fn(at(i,j),near(dx-t*a,dz-t*b),t,dx,dz);
  }
 }
 function mark(k,s,h){if(s>wet[k]){wet[k]=s;stage[k]=h}}
 for(const {x,z,w,d,y:h} of pans){
  scan(x,z,x,z,Math.max(w,d)+130,(k,_,t,a,b)=>{
   const phi=Math.atan2(b/d,a/w);
   const rim=1+(w>100?.048*Math.sin(5*phi)+.032*Math.cos(8*phi)+.019*Math.sin(13*phi):0);
   mark(k,(rim-near(a/w,b/d))*Math.min(w,d),h);
  });
 }
 const trunks=[],branches=[],roads=[];
 for(const [w,path] of courses)for(let n=1;n<path.length;n++){
  const [x,z,h]=path[n-1],[u,v,g]=path[n];
  (w>30?trunks:branches).push([x,z,u,v,w]);
  scan(x,z,u,v,100,(k,d,t)=>{
   const a=x+t*(u-x),b=z+t*(v-z);
   const river=w>30&&(b>40||b< -1640);
   const bend=river?Math.sin(a/39+b/51)*.14+Math.cos(b/22)*.09:0;
   mark(k,w*(.5+bend)-d,h+t*(g-h));
  });
 }
 // Flatten the impact aprons at the two northern ledges.
 const pools=[[20,-1749,38,325],[36,-1638,40,224]];
 for(const [x,z,r,h] of pools)scan(x,z,x,z,r+35,(k,d,t,a,b)=>{
  if(wet[k]<3)mark(k,r-d,h-clamp(b,0,34)*.12);
 });
 const links=routeNetwork(y,wet,stage);
 const seen=new Set();
 for(const path of [...loops,...links])for(let n=1;n<path.length;n++){
  const [x,z]=path[n-1],[u,v]=path[n],id=[x+','+z,u+','+v].sort().join('/');
  if(seen.has(id))continue;
  seen.add(id);
  const w=path===loops[5]&&n<=stops[5][3]?8:z< -500&&v< -500?12:9;
  roads.push([x,z,u,v,w]);
  scan(x,z,u,v,58,(k,d)=>road[k]=Math.min(road[k],d-w/2));
 }
 // Common height field at junctions. Smooth switchbacks, then propagate minimum bridge clearance.
 const deck=y.slice();
 for(let pass=0;pass<15;pass++){
  const prev=deck.slice();
  for(let k=N+1;k<size-N-1;k++)if(road[k]<45)
   deck[k]=(prev[k]*2+prev[k-1]+prev[k+1]+prev[k-N]+prev[k+N])/6;
 }
 for(let k=0;k<size;k++){
  const f=clamp(1+wet[k]/48,0,1);
  if(f>0)y[k]+=(stage[k]+Math.min(5,Math.max(0,-wet[k]*.22))-y[k])*f*f*(3-2*f);
  if(wet[k]>-12)deck[k]=stage[k]+3.8;
 }
 // Limit local grade along both axes. Avoid dragging the higher valley walls across the streets.
 const corridor=[],grade=new Float32Array(size);
 // Blend the tighter slope limits into the existing approaches. The two
 // grid axes may contribute simultaneously along a diagonal.
 for(let k=N+1;k<size-N-1;k++)if(road[k]<=22){
  const x=met(k%N),z=met(Math.floor(k/N));
  const weight=Math.max(
   ease((Math.min(-x-940,x+1890,z+2040,-880-z))/100),
   ease((Math.min(x-80,-z-1580,920-x))/80),
   ease((Math.min(x+260,210-x,z+820,-510-z))/80),
   ease((Math.min(x-670,980-x,z+630,-190-z))/80)
  );
  const landing=ease((45-near(x-780,z+1730))/26);
  grade[k]=step*(.255-.087*weight-.14*landing);
  corridor.push(k);
 }
 // Two directional sweeps per pass propagate across both sides of a crest.
 for(const sign of [-1,1]){
  for(let pass=0;pass<32;pass++){
   let changed=false;
   for(const dir of [-1,1])for(let i=0;i<corridor.length;i++){
    const k=corridor[dir===1?i:corridor.length-1-i];
    let h=deck[k]*sign;
    for(const d of [-1,1,N,-N])if(road[k+d]<=22)h=Math.max(h,deck[k+d]*sign-Math.min(grade[k],grade[k+d]));
    if(h>deck[k]*sign+.0001){deck[k]=sign*h;changed=true}
   }
   if(!changed)break;
  }
  if(sign===-1)for(const k of corridor)if(wet[k]>-12)deck[k]=Math.max(deck[k],stage[k]+3);
 }
 for(let k=0;k<size;k++){
  if(road[k]>42)continue;
  const a=ease((42-road[k])/30);
  if(wet[k]<0){
   const factor=y[k]>deck[k]?a:a*ease((-wet[k]-8)/26);
   y[k]+=(deck[k]-y[k])*factor;
  }
 }
 // Diffuse the cut into the hillside instead of leaving a vertical seam at the road mask.
 // Keep every vertex of a triangle touched by the road out of hillside smoothing.
 const slopes=[];
 for(let j=1;j<N-1;j++)for(let i=1;i<N-1;i++){
  const k=at(i,j);
  if(near(met(i),met(j))<R-25&&road[k]>step*Math.SQRT2&&wet[k]<-9&&
    ((met(j)<-1030&&met(i)<940)||road[k]<50||wet[k]>-55))slopes.push(k);
 }
 for(let pass=0;pass<78;pass++)for(const k of slopes){
  const mid=(y[k-1]+y[k+1]+y[k-N]+y[k+N])*.25;
  y[k]+=(mid-y[k])*.86;
 }
 // Neighbouring hillside streets share this surveyed grade.
 scan(-280,-1620,-280,-1426,246,(k,d,t,dx,dz)=>{
  const a=ease((230-Math.abs(dx))/110)*ease((dz+125)/115)*ease((279-dz)/72)
   *ease((road[k]-11)/22)*ease((-wet[k]-14)/32);
  y[k]+=(276-.34*Math.min(190,dz)-y[k])*a;
 });
 // A drowned caldera. The shelf at both landings is flush with the bridges.
 scan(-280,-1520,-280,-1520,134,(k,d,t,dx,dz)=>{
  const a=ease((134-d)/17);
  const depth=12*ease((101-d+Math.sin(dx*.14)*Math.cos(dz*.16)*3)/23);
  y[k]+=(lakeHeight+2-depth-y[k])*a;
 });
 // Grade the southern approach from the last dry street to the lake rim.
 scan(-280,-1408,-280,-1360,21,(k,d,t,dx,dz)=>{
  if(dz<0||dz>48)return;
  const grade=lakeHeight+2+(212.04-lakeHeight-2)*t;
  y[k]+=(grade-y[k])*ease((21-d)/13);
 });
 for(const [x,z,radius,h] of [[420,-1450,73,215.55],[320,-960,33,178.5]]){
  scan(x,z,x,z,radius+60,(k,d)=>{
   const a=ease((radius+56-d)/56)*ease((road[k]-9)/16)*ease((-wet[k]-10)/18);
   y[k]+=(h-y[k])*a;
  });
 }
 // Cut a dry landing into the steep bank at the quay approach.
 scan(68,-706,68,-706,24,(k,d,t,dx,dz)=>{
  if(road[k]>step*Math.SQRT2&&wet[k]<-9)
   y[k]+=(134.36+.12*dx-.24*dz-y[k])*ease((24-d)/12);
 });
 function value(arr,x,z){
  const a=clamp((x+R)/step,0,N-1.001),b=clamp((z+R)/step,0,N-1.001);
  const i=Math.floor(a),j=Math.floor(b),k=at(i,j),s=a-i,t=b-j;
  return s+t<=1?arr[k]*(1-s-t)+arr[k+1]*s+arr[k+N]*t:
   arr[k+1+N]*(s+t-1)+arr[k+N]*(1-s)+arr[k+1]*(1-t);
 }
 const ground=(x,z)=>value(y,x,z),level=(x,z)=>value(deck,x,z)+.32;
 const wetAt=(x,z)=>value(wet,x,z)>=0;
 // Spatial bins keep walking and landing probes local.
 const bins=new Map(),bin=(x,z)=>Math.floor(x/64)*128+Math.floor(z/64);
 for(const e of roads){
  const [x,z,u,v]=e;
  for(let i=Math.floor((Math.min(x,u)-10)/64);i<=Math.floor((Math.max(x,u)+10)/64);i++)
   for(let j=Math.floor((Math.min(z,v)-10)/64);j<=Math.floor((Math.max(z,v)+10)/64);j++){
    const key=i*128+j;if(!bins.has(key))bins.set(key,[]);bins.get(key).push(e);
   }
 }
 function onRoad(x,z,inset=0){
  for(const [a,b,u,v,w] of bins.get(bin(x,z))||[]){
   const l=u-a,m=v-b,t=clamp(((x-a)*l+(z-b)*m)/(l*l+m*m),0,1);
   if(near(x-a-t*l,z-b-t*m)<=w/2-inset)return true;
  }
  return false;
 }
 // Two survey stages share the same banks. Taper the rise at the shore
 // and upstream. The water mesh and sampling use the identical triangle field.
 const rise=new Float32Array(size);
 for(let k=0;k<size;k++)if(wet[k]>0&&y[k]<24)
  rise[k]=.65*ease((24-y[k])/8)*ease(wet[k]/5);
 const result={high:false,rise};
 const height=(x,z)=>onRoad(x,z)?level(x,z):result.walkway?.(x,z)??promenade(x,z,ground(x,z));
 const canWalk=(x,z)=>!result.blocked?.(x,z)&&near(x,z)<R-2&&near(x,z)>151&&(onRoad(x,z)||!wetAt(x,z)||result.walkway?.(x,z)!=null);
 function landingNear(x,z){
  if(canWalk(x,z))return [x,z];
  for(let r=2;r<=550;r+=3)for(let i=0;i<64;i++){
   const u=x+r*Math.cos(i*Math.PI/32),v=z+r*Math.sin(i*Math.PI/32);
   if(canWalk(u,v))return [u,v];
  }
  return null;
 }
 function walk(p,dx,dz){
  const move=(x,z)=>{if(canWalk(x,z)&&Math.abs(height(x,z)-height(p.x,p.z))<.72){
   p.x=x;p.z=z;return true;
  }};
  if(!move(p.x+dx,p.z+dz)){move(p.x+dx,p.z);move(p.x,p.z+dz)}
 }
 Object.assign(result,{channels:courses,basins:pans,leaves,places:surveyPlaces,pools,ground,height,level,wetAt,onRoad,canWalk,walk,landingNear,roads,branches,trunks,
  waterLevelAt:(x,z)=>wetAt(x,z)?ground(x,z)+(result.high?value(rise,x,z):0):gardenLevel(x,z,ground(x,z)),N,step,wet,y,road,met});
 result.graph=structure(result,options.edits);
 result.gardenWater={mapRows:lakeLines};result.wings=wingRoutes(result);
 return result;
}
