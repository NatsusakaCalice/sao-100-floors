// MIT · AI-assisted · Western wetlands, uplands and the receiving lake.
import {owners,works,marks,contactLevel,reference} from './objects.mjs';
import {moorings} from './structure.mjs';
import * as T from '../floor-041/three.module.min.js';

export const fieldViews=[
 ['南湖望塔亭',450,1095,0,340,0],
 ['舊石堤東岸',-763,1116,-820,10,1116],
 ['水位橋刻線',-810,1260,-798,11.37,1224],
 ['蘆灣船階',-903,1530,-842,13,1538],
 ['溪谷葦廊',-949,863,-888,21,838],
 ['西崖高徑',-1170.125,1148.125,-812,10,1116],
 ['水力遺跡',...works.ruin.approach,works.ruin.contact[0],24,works.ruin.contact[1]],
 ['高地森林',-1650,-1100,-1622,239,-1119],
 ['南端觀雲臺',0,2775,0,8,2798]
];

export function buildWilds(scene,r){
 const {ground,wetAt,onRoad}=r,{sin,cos,PI,hypot}=Math;
 const jade=0x147e7d,ink=0x214755,glass=0x62dbd8,brass=0xdca950,cream=0xffedc0,
  brick=0xbe5434,oak=0x885133,cedar=0xb57d52,stone=0xd2c3a5,iron=0x475961;
 let seed=4527;
 const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
 const stats={decks:0,sails:0,groves:0,lotus:0};
 const shore=new T.Group();shore.name='南湖與西谷';scene.add(shore);
 const shapes={
  timber:new T.BoxGeometry(),post:new T.CylinderGeometry(.5,.5,1,10),
  facet:new T.IcosahedronGeometry(.5),peak:new T.ConeGeometry(.5,1,8),
  canopy:new T.SphereGeometry(.5,16,6,0,2*PI,0,PI/2),
  disc:new T.CylinderGeometry(.5,.5,1,32),leaf:new T.OctahedronGeometry(.5)
 };
 const graph=r.graph;
 let id,worldSpace=false;
 const batches=new Map(),m=new T.Matrix4(),v=new T.Vector3(),s=new T.Vector3(),q=new T.Quaternion();
 function put(kind,c,x,y,z,w,h,d,angle=0,tilt=0){
  if(!batches.has(kind))batches.set(kind,[]);
  if(typeof angle==='number')q.setFromEuler(new T.Euler(tilt,angle,0,'YXZ'));
  else q.copy(angle);
  m.compose(v.set(x,y,z),q,s.set(w,h,d));
  batches.get(kind).push([worldSpace?m.clone():graph.place(id,m.clone()),c,id]);
 }
 const box=(...args)=>put('timber',...args);
 const up=new T.Vector3(0,1,0);
 function beam(c,a,b,w){
  const delta=new T.Vector3(...b).sub(new T.Vector3(...a));
  const p=new T.Vector3(...a).addScaledVector(delta,.5);
  box(c,p.x,p.y,p.z,w,delta.length()+.03,w,new T.Quaternion().setFromUnitVectors(up,delta.normalize()));
 }
 function arc(c,f,n,w){
  for(let i=0;i<n;i++)beam(c,f(i/n),f((i+1)/n),w);
 }
 // Keep collision and walking surfaces local, independent of the seven loops.
 const bins=new Map(),prev=r.blocked;
 const key=(x,z)=>Math.floor(x/32)*256+Math.floor(z/32);
 function footprint(x,z,radius,fn){
  if(!worldSpace)[x,z,radius,fn]=graph.footprint(id,x,z,radius,fn);
  for(let i=Math.floor((x-radius)/32);i<=Math.floor((x+radius)/32);i++)
   for(let j=Math.floor((z-radius)/32);j<=Math.floor((z+radius)/32);j++){
    const k=256*i+j;
    if(!bins.has(k))bins.set(k,[]);
    bins.get(k).push(fn);
   }
 }
 function solid(x,z,radius){
  footprint(x,z,radius,(u,v)=>hypot(u-x,v-z)<radius?false:undefined);
 }
 function post(x,z,y,w=1){
  const foot=ground(x,z)-(wetAt(x,z)?7:1.2);
  put('post',ink,x,(foot+y)/2,z,w,y-foot,w);
  put('post',brass,x,y-.28,z,w*1.17,.2,w*1.17);
  put('facet',cream,x,y+.08,z,w*.9,w*1.4,w*.9);
 }
 r.blocked=(x,z)=>prev(x,z)||!!bins.get(key(x,z))?.some(f=>f(x,z)===false);
 r.walkway=(x,z)=>{
  let top;
  for(const f of bins.get(key(x,z))||[]){
   const y=f(x,z);
   if(typeof y==='number'&&(top==null||y>top))top=y;
  }
  return top;
 };
 function pad(x,y,z,radius){
  put('disc',ink,x,y-.58,z,2*radius,1,2*radius);
  put('disc',brass,x,y-.21,z,2*radius+.1,.18,2*radius+.1);
  put('disc',stone,x,y-.08,z,2*radius-.25,.16,2*radius-.25);
  footprint(x,z,radius,(u,v)=>hypot(x-u,z-v)<radius-.18?y:undefined);
 }
 // Curved strips follow the dry approaches. Each strip has the same height
 // interpolation for its planks and for the walk controller.
 const paths=[];
 function onFord(x,z){
  const p=new T.Vector3(x,0,z).applyMatrix4(graph.get('ford').inverse);
  return p.x> -856&&p.x< -763;
 }
 function path(name,points,width,profile,ford=false){
  // Reconnect to the unmoved road entrance instead of dragging the road with a dock.
  worldSpace=true;
  if(graph.get(id).changed)points=points.map(([x,z],i)=>{
   if(!i||id==='ford'&&i===points.length-1)return [x,z];
   const [a,b]=graph.planar(id,x,z);
   const t=id==='ford'?Math.min(1,i/4):Math.min(1,i/2);
   return [x+t*(a-x),z+t*(b-z)];
  });
  const curve=new T.CatmullRomCurve3(points.map(([x,z])=>new T.Vector3(x,0,z)));
  const line=curve.getSpacedPoints(Math.ceil(curve.getLength()/(ford?1.6:1.18)));
  line[line.length-1].copy(curve.points.at(-1));
  const nodes=line.map(({x,z})=>[x,z,profile(x,z)]);
  paths.push({id,name,nodes,width,ford});
  for(let i=1;i<nodes.length;i++){
   const [x,z,h]=nodes[i-1],[u,b,k]=nodes[i],dx=u-x,dz=b-z,len=hypot(dx,dz);
   const a=Math.atan2(dx,dz),slope=Math.atan2(h-k,len),mx=(x+u)/2,mz=(z+b)/2,mid=(h+k)/2;
   const low=ford&&onFord(mx,mz);
   const tint=ford?(i%3?0xa39072:0xd0bb8b):i%4?cedar:oak;
   box(tint,mx,mid-(ford?.48:.16),mz,width,ford?.96:.32,hypot(len,h-k)+.04,a,slope);
   if(low){
    // Short, staggered courses read as fallen masonry from walking height.
    for(let n=-2;n<=2;n++){
     const off=n*.94;
     box([0xa9a48a,0x838574,0xa69272,0xb4a88a,0x938972][(i*7+n+2)%5],
      mx+off*cos(a),mid+.025,mz-off*sin(a),.905,.062,hypot(len,h-k)-.05,a,slope);
    }
    if(i%9===1){
     const side=i%2?1:-1;
     const tx=mx+side*2.87*cos(a),tz=mz-side*2.87*sin(a);
     box(iron,tx,mid-.5,tz,1.05,3,1.05,a);
     box(brass,tx,mid+.79,tz,1.16,.21,1.16,a);
     put('facet',jade,tx,mid+1.23,tz,1,.88,1);
    }
    for(const side of [-1,1])box(0x617650,mx+side*cos(a)*2.2,mid+.01,mz-side*sin(a)*2.2,.36,.08,len*.8,a,slope);
   }
   if(!ford&&i%6===2)for(const side of [-1,1]){
    const px=mx+side*cos(a)*(width/2-.13),pz=mz-side*sin(a)*(width/2-.13);
    if(!onRoad(px,pz,-1))post(px,pz,mid+.89,.34);
   }
   footprint(mx,mz,width,(p,t)=>{
    if(low&&r.high&&wetAt(p,t))return;
    const along=((p-x)*dx+(t-z)*dz)/len;
    if(along<-.15||along>len+.15||Math.abs((p-x)*dz-(t-z)*dx)>len*(width/2-.18))return;
    return h+(k-h)*Math.max(0,Math.min(1,along/len));
   });
   stats.decks++;
  }
  worldSpace=false;
 }
 const nearest=(x,z)=>r.roads.reduce((p,q)=>hypot(q[0]-x,q[1]-z)<hypot(p[0]-x,p[1]-z)?q:p).slice(0,2);
 id='ford';
 path('舊石堤',[nearest(-1170,1148),[-1123,1165],[-1049,1162],[-982,1128],[-916,1109],[-865,1116],[-763,1116],nearest(-696,1118)],5,
  (x,z)=>ground(x,z)+(onFord(x,z) ? .23 : .08),true);
 id='ferry';
 path('蘆灣船階',[[-938,1530],[-912,1530],[-883,1530],works.ferry.contact],5,
  (x,z)=>Math.max(graph.map('ferry',x,10.38,z)[1],ground(x,z)+.09));
 id='reeds';
 path('溪谷葦廊',[nearest(-972,880),[-955,870],[-938,853],[-915,841],works.reeds.contact],4,
  (x,z)=>Math.max(graph.map('reeds',x,20.32,z)[1],ground(x,z)+.09));
 id='lake';
 path('南湖棧道',[[450,875],[427,918],[415,968],[431,1019],[450,1060],works.lake.contact],6,
  (x,z)=>Math.max(graph.map('lake',x,10.62,z)[1],ground(x,z)+.09));
 r.fieldPaths=paths;
 // South lake: an octagonal glass lantern, open to the north and south.
 function lantern(x,y,z,radius){
  pad(x,y,z,radius+1.3);
  const spring=y+radius*.64,roof=spring+radius*.34;
  const at=(t,h,d=radius)=>[x+d*sin(t),h,z+d*cos(t)];
  for(let i=0;i<8;i++){
   const t=(i+.26)*PI/4,[u,,b]=at(t,y);
   post(u,b,roof,radius*.073);solid(u,b,radius*.04+.36);
   beam(jade,at(t,roof),at(t+PI/4,roof),radius*.09);
   arc(brass,f=>at(t+f*PI/4,spring+radius*.34*sin(f*PI)),10,.23);
   const [p,,k]=at(t+PI/8,roof);
   beam(ink,[p,roof,k],[p,roof-1.35,k],.09);
   put('facet',0xffbd4e,p,roof-1.6,k,.65,.94,.65);
   arc(jade,f=>at(t,roof+radius*.57*sin(f*PI/2),radius*cos(f*PI/2)),12,.29);
  }
  put('canopy',glass,x,roof,z,2*radius,radius*1.14,2*radius);
  put('peak',brass,x,roof+radius*.68,z,radius*.34,radius*.36,radius*.34);
  put('facet',glass,x,roof+radius*.91,z,1.35,2.4,1.35);
  for(let i=0;i<12;i++){
   const t=i*PI/6;
   beam(i%2?jade:brass,at(t,y+.02,1.3),at(t,y+.02,radius*(i%2?.68:.43)),.11);
  }
 }
 const [lx,lz]=works.lake.contact,[rx,rz]=works.reeds.contact,[fx,fz]=works.ferry.contact;
 lantern(lx,10.62,lz,12);
 id='reeds';
 lantern(rx,20.32,rz,6);
 id='ferry';
 pad(fx,10.38,fz,7);
 for(const side of [-1,1]){
  id='lake';
  for(let i=0;i<8;i++){
   const t=side*(.3+i*.35);
   post(lx+13*sin(t),lz+13*cos(t),11.7,.48);
  }
  id='ferry';
  for(let i=0;i<6;i++)post(fx-9+i*3,fz+side*6,11.4,.46);
 }
 id='lake.lights';
 // Paired navigation lights bracket the landing; their reflections
 // and the tower remain visible through the open centre of the pavilion.
 for(const side of [-1,1]){
  const x=lx+side*19,z=lz-5;
  put('post',ink,x,8,z,3.6,12,3.6);
  for(const y of [12.4,14,19.8])put('post',brass,x,y,z,4.4,.5,4.4);
  put('post',0xffc86c,x,17,z,2.7,5.5,2.7);
  put('peak',jade,x,22.8,z,6,6,6);
  for(let i=0;i<6;i++){
   const a=PI*i/3;
   box(ink,x+1.48*sin(a),17,z+1.48*cos(a),.25,5.75,.25);
  }
  for(let i=0;i<20;i++){
   const u=450+side*(26+rand()*57),v=1062+rand()*16;
   if(!wetAt(u,v))continue;
   put('facet',i%3?0x748a75:0xa89c83,u,8.6,v,6+rand()*5,3+rand()*4,5+rand()*7,rand()*PI);
  }
 }
 // Give the old moorings a working edge: baskets, bundled reeds and a shed.
 id='ferry.sheds';
 for(const [x,z] of [[-897,1513],[-907,1548],[-884,1552],[-882,1570]]){
  const base=ground(x,z);
  for(const dx of [-7,7])for(const dz of [-4,4]){
   post(x+dx,z+dz,base+5,.65);solid(x+dx,z+dz,.7);
  }
  for(const side of [-1,1])
   box(jade,x,base+6,z+side*2.8,18,.4,6.5,0,side*.42);
  box(brass,x,base+7.4,z,18,.3,.34);
  for(let i=-2;i<=2;i++){
   put('post',i%2?oak:cedar,x+2*i,base+.63,z-2,1.7,1.6,1.7);
   put('post',ink,x+2*i,base+1,z-2,1.75,.13,1.75);
   if(i%2)for(let j=0;j<6;j++)put('peak',0xc59e57,x+2*i+rand()-.5,base+2,z-2+rand()-.5,.36,2.6,.36);
   solid(x+2*i,z-2,1.14);
  }
 }
 // Seven witness marks on the upstream bridge pier. The copper float is
 // attached to the same water level as the ford and the moored boats.
 id='gauge';
 const [gx,gz]=works.gauge.contact,gy=contactLevel(r,r.works.gauge.contact);
 for(const x of [gx+2,gx-2]){
  post(x,gz,gy+6.2,.7);
  for(let i=0;i<7;i++)box(i===6?brick:cream,x,gy-.04+i*.64,gz+.39,i%2?.45:.78,.12,.16);
 }
 box(brass,gx,gy+6.1,gz,5,.26,.36);
 box(jade,gx,gy+6.8,gz,6,.3,2);
 for(const [i,[x,z]] of marks.entries()){
  id=i===2?'ferry.mark':'marks';
  contactLevel(r,graph.planar(id,x,z));
  post(x,z,ground(x,z)+3,.58);
  for(let j=0;j<7;j++)box(j===6?brick:cream,x,ground(x,z)+.15+.32*j,z,.68,.08,.68);
 }
 id='ford';
 // The low trail turns at a pair of bronze-tipped bollards. At high
 // water they mark the last safe dry standing space on each bank.
 for(const [x,z] of [[-855,1116],[-766,1116]]){
  for(const side of [-1,1])post(x,z+side*3,ground(x,z)+1.55,.58);
 }
 // Remnants of the east race. The undershot rim sits in the river below
 // the ruined arcade and upstream of the lake bridge.
 id='ruin';
 const [wx,axle,wz]=reference(r,id);
 for(let i=0;i<7;i++){
  const z=wz+(i-3)*16,top=axle+14-Math.max(0,i-4)*4;
  for(const offset of [17,36]){
   const x=wx+offset+(i-3)*3,h=ground(x,z);
   box(stone,x,(h+top)/2-2,z,4,top-h+4,5);
   solid(x,z,3.8);
   for(const y of [top-6,top])box(iron,x,y,z,5,.9,6);
   if(i<4||i===5){
    arc(stone,f=>[x+1.5+1.5*cos(f*PI),top-8+7.7*sin(f*PI),z+8*cos(f*PI)+8],14,2.5);
    beam(iron,[x,top+1,z],[x+3,top+1,z+16],3.3);
    beam(0x719569,[x,top+2.6,z],[x+3,top+2.6,z+16],1.1);
   }
  }
  if(i<4)box(ink,wx+26.5+(i-3)*3,top+1,z,19,1.4,2);
 }
 for(const x of [wx-2,wx+2]){
  arc(oak,f=>[x,axle+10*sin(2*PI*f),wz+10*cos(2*PI*f)],32,.96);
  for(let i=0;i<18;i++){
   const t=i*PI/9;
   beam(iron,[x,axle,wz],[x,axle+10*sin(t),wz+10*cos(t)],.44);
   if(x<wx&&i!==3&&i!==4)
    box(i%3?cedar:jade,wx,axle+10*sin(t),wz+10*cos(t),5,1.45,.48,0,-t);
  }
 }
 for(const x of [wx-6,wx+6]){
  post(x,wz,axle,2.5);
  box(iron,x,axle,wz,3,2.5,3);
 }
 box(brass,wx+5,axle,wz,26,1.6,1.6);
 id='lodge';
 // Forest signal lodge on piles above the switchback.
 for(const x of [-1628,-1616])for(const z of [-1125,-1113]){
  post(x,z,238,1.2);solid(x,z,1);
  beam(oak,[x,229,z],[-1622,235,z],.58);
 }
 box(oak,-1622,233,-1119,16,.7,16);
 box(ink,-1622,238,-1119,17,.5,17);
 put('peak',jade,-1622,242,-1119,25,8,25,PI/8);
 put('facet',brass,-1622,247,-1119,1.7,3,1.7);
 for(let j=0;j<4;j++){
  const t=PI*.5*j;
  box(cream,-1622+5*sin(t),235.6,-1119+5*cos(t),7,3,.24,t);
  box(brick,-1622+5.2*sin(t),235.6,-1119+5.2*cos(t),2,3,.25,t);
 }
 id='rim';
 // The outer lookout follows the circular floor edge.
 for(let i=-12;i<=12;i++){
  const a=i*.0025,x=2791*sin(a),z=2791*cos(a),y=ground(x,z);
  post(x,z,y+2.4,1);
  if(i<12)for(const h of [.65,1.68])beam(brass,[x,y+h,z],[2791*sin(a+.0025),y+h,2791*cos(a+.0025)],.24);
 }
 for(const x of [-15,15])post(x,2778,16,2.3);
 arc(ink,f=>[15*cos(PI*f),14+14*sin(PI*f),2778],32,1.35);
 arc(brass,f=>[13*cos(PI*f),14+13*sin(PI*f),2778],32,.38);
 // Faceted sails bow along the wind. Keep mobile draw calls independent of
 // the number of vessels by batching them under a single floating group.
 const floating=new T.Group();shore.add(floating);
 const fabric=[],faces=[],colors=[],color=new T.Color();
 function triangle(a,b,c,tint){
  faces.push(id);
  for(const p of [a,b,c])fabric.push(...graph.map(id,...p));
  color.set(tint);
  for(let j=0;j<3;j++)colors.push(color.r,color.g,color.b);
 }
 function skiff(key,x,z,a,size,cloth){
  id=key;
  const y=graph.get(id).binding.level,p=(u,h,b)=>[x+size*(u*cos(a)+b*sin(a)),y+h*size,z+size*(b*cos(a)-u*sin(a))];
  const line=(c,u,v,w)=>beam(c,p(...u),p(...v),w*size);
  for(const side of [-1,1])for(let i=0;i<12;i++){
   const hull=(j,h)=>{
    const t=j*PI/12;
    return p(side*(.25+1.65*h)*sin(t),-.36+h+.8*cos(t)**4,6*cos(t));
   };
   const [u,,v]=graph.map(id,...hull(i,1));
   if(!wetAt(u,v))throw Error('Hull outside water '+id);
   triangle(hull(i,0),hull(i,1),hull(i+1,1),oak);
   triangle(hull(i,0),hull(i+1,1),hull(i+1,0),jade);
   triangle(hull(i,1),hull(i+1,1),p(0,.53,0),cedar);
   beam(brass,hull(i,1),hull(i+1,1),.15*size);
  }
  line(ink,[0,.4,0],[0,12,0],.21);
  line(oak,[-3,10,0],[3,11.5,0],.22);
  for(let j=0;j<12;j++){
   const sail=(s,i)=>p(s*(3+i*.099),10.75-i*.72+s*.75,-1.45*sin(i*PI/12));
   const tint=j===0||j===11?cloth:cream;
   triangle(sail(-1,j),sail(1,j),sail(-1,j+1),tint);
   triangle(sail(1,j),sail(1,j+1),sail(-1,j+1),tint);
  }
  triangle(p(0,12,0),p(0,10.8,0),p(3.7,11,0),cloth);
  stats.sails++;
 }
 // Flush fixed geometry separately from parts that move with the water.
 function flush(parent){
  for(const [kind,rows] of batches){
   const mat=kind==='canopy'?new T.MeshPhongMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,opacity:.54}):new T.MeshLambertMaterial();
   const inst=new T.InstancedMesh(shapes[kind],mat,rows.length);
   rows.forEach(([matrix,c],i)=>{inst.setMatrixAt(i,matrix);inst.setColorAt(i,new T.Color(c))});
   owners(inst,'wilds.js',rows.map(row=>row[2]));
   parent.add(inst);
  }
  batches.clear();
 }
 id='grove';
 // Replace uniform scattering with wind-shaped copses, limestone outcrops
 // and open views down to the shore. Keep all walking corridors clear.
 const nearPath=(x,z)=>bins.has(key(x,z));
 for(let i=0;i<525;i++){
  const north=i<120;
  const x=north?-1650+(rand()-.5)*720:(rand()-.5)*5200;
  const z=north?-1100+(rand()-.5)*680:700+rand()*2070;
  if(hypot(x,z)>2720||wetAt(x,z))continue;
  for(let j=0;j<14;j++){
   const a=x+(rand()-.5)*125,b=z+(rand()-.5)*88;
   if(nearPath(a,b)||onRoad(a,b,-4)||wetAt(a,b)||hypot(a,b)>2770||
      hypot(a-wx,b-wz)<110||hypot(a+1650,b+1100)<37||
      b<1090&&Math.abs(a-450*b/1095)<32)continue;
   const y=ground(a,b),height=(north?15:6)*(1+rand());
   if(y<9.85||y>490)continue;
   if(j<2){
    put('facet',j?0x7a9086:0xadb5a2,a,y,b,height*.8,height*.77,height*.61,rand()*PI,.21);
    continue;
   }
   put('peak',oak,a,y+height*.19,b,1.14,height*.64,1.14);
   if(north||i%3===0){
    for(let n=0;n<2;n++)put('peak',n?0x407760:0x265d54,a,y+height*(.44+n*.25),b,height*(.48-n*.16),height*.64,height*(.48-n*.16));
   }else{
    put('facet',[0x76944b,0x64906a,0xd7a754,0x437e63][i%4],a,y+height*.63,b,height*.72,height*.8,height*.76,rand()*PI);
   }
   stats.groves++;
  }
 }
 id='rush';
 // Drifts of flowering rush along the mouths of the lake. Protect deck edges.
 for(let i=0;i<380;i++){
  const x=-1180+rand()*2320,z=760+rand()*1350;
  if(nearPath(x,z)||onRoad(x,z,-4)||wetAt(x,z)||ground(x,z)>24)continue;
  const j=Math.round((x+2800)/8)+r.N*Math.round((z+2800)/8);
  if(r.wet[j]<-100)continue;
  for(let n=0;n<13;n++){
   const a=x+rand()*10-5,b=z+rand()*10-5;
   if(wetAt(a,b)||onRoad(a,b,-1))continue;
   const h=ground(a,b);
   put('leaf',0x58844f,a,h+.38,b,.64,1,.52,rand()*6,.4);
   put('facet',i%2?0xf8cb77:0xf3a486,a,h+.88,b,.63,.57,.66);
  }
 }
 id='headland';
 // Tall headland stones, a sheltered landing and a line of beacons on the far shore.
 for(let i=0;i<48;i++){
  const t=i*.12,a=926+100*cos(t),b=1640+171*sin(t);
  if(!wetAt(a,b)||onRoad(a,b,-4))continue;
  const h=6+21*rand();
  put('facet',0x879896,a,8,b,h*1.5,h*2,h*1.2,t);
  put('facet',0x699258,a,8+h*.76,b,h*.65,h*.48,h*.67,t);
 }
 for(let j=0;j<5;j++){
  const x=220+115*j,z=2010+22*cos(j),y=ground(x,z);
  if(onRoad(x,z,-4)||wetAt(x,z))continue;
  post(x,z,y+14,3.3);put('peak',jade,x,y+19,z,6,7,6);
 }
 flush(shore);
 id='gauge.float';
 const gauge=new T.Group();floating.add(gauge);
 box(brick,gx,gy+.22,gz,3.5,.43,.85);
 box(brass,gx,gy+.55,gz,.6,.35,.62);
 flush(gauge);
 for(const [key,,x,z,a,k,c] of moorings)skiff(key,x,z,a,k,{brick,brass,jade}[c]);
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(fabric,3));
 g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.computeVertexNormals();
 const sails=new T.Mesh(g,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}));
 floating.add(owners(sails,'wilds.js',faces));
 id='lotus';
 // Keep floating leaves in the full-rise part of shallow water.
 for(let j=0;j<1400;j++){
  const west=j<600;
  const x=west?-824+rand()*280:260+rand()*365,z=west?1460+rand()*112:1060+rand()*78;
  if(!wetAt(x,z)||r.walkway(x,z)!=null||sin(x/9)+cos(z/8)<.62)continue;
  const i=Math.round((x+2800)/8)+r.N*Math.round((z+2800)/8);
  if(r.wet[i]<14||r.wet[i]>45)continue;
  const y=ground(x,z)+.08;
  put('post',0x669447,x,y,z,1.33,.08,1.33);
  if(j%3)continue;
  for(let k=0;k<6;k++){
   const a=k*PI/3;
   put('leaf',k%2?0xffc0ab:0xffe5c5,x+.24*sin(a),y+.18,z+.24*cos(a),.37,.29,.67,a,-.55);
  }
  stats.lotus++;
 }
 flush(floating);
 // If a water change catches the walker on the ford, use the nearer
 // dry landing. Leave anyone already on the high route in place.
 r.bankFor=(x,z)=>{
  if(r.canWalk(x,z))return;
  const p=new T.Vector3(x,0,z).applyMatrix4(graph.get('ford').inverse);
  if(p.x>=-856&&p.x<=-763&&Math.abs(p.z-1116)<6)return graph.planar('ford',p.x< -810?-856:-763,1116);
 };
 function update(time){
  floating.position.y=(r.high ? .65 : 0)+.038*sin(time*1.2);
  gauge.position.y=contactLevel(r,r.works.gauge.contact)-gy-floating.position.y;
 }
 const links=['lake','ford','gauge','ferry','reeds',null,'ruin','lodge','rim'];
 r.fieldViews=fieldViews.map((row,i)=>{
  const key=links[i];
  if(!key||!graph.get(key).changed)return row.slice();
  const [name,x,z,u,h,v]=row;
  return [name,...graph.planar(key,x,z),...graph.map(key,u,h,v)];
 });
 return {stats,update};
}
