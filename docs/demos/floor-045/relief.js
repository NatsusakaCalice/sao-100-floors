// MIT · AI assisted · One continuous triangulation for the survey surface.
import {currents,riverMaterial} from './waterscape.js';
import {owners} from './objects.mjs';
import {buildWilds} from './wilds.js';
import {buildTerraces} from './terraces.js';
import {sculpture} from './cascade.js';
import {access} from './access.mjs';
import {marketFrontageParcels} from './parcels.mjs';
import {buildCity,townStreets} from './city.js';
import {buildTownDressing} from './town-dressing.js';
import {townSpaces} from './town-layout.mjs';
import * as T from '../floor-041/three.module.min.js';
import {R} from './map.mjs';
import {loops,surveyPlaces as places} from './relief.mjs';
export function buildRelief(scene,r){
 const {N,wet,y,met,step,ground,level,roads}=r;
 const count=N*N,positions=new Float32Array(count*3),colors=new Float32Array(count*3);
 const idx=[],c=new T.Color(),d=new T.Color(),dist=Math.hypot;
 let seed=45;
 const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 for(let j=0;j<N;j++)for(let i=0;i<N;i++){
  const k=j*N+i,x=met(i),z=met(j),h=y[k],radius=dist(x,z);
  if(radius>R+step*2)continue;
  const s=Math.min(1,R/radius);
  positions.set([x*s,h,z*s],k*3);
  const slope=Math.max(Math.abs(h-y[k+1]),Math.abs(h-y[k+N]))/step;
  c.set(h>365?0x739485:h>205?0x93ae80:h>80?0xadc58b:0x84b48c);
  if(slope>.45)c.lerp(d.set(0x82796a),Math.min(1,slope-.3));
  const gardenRadius=dist(x-420,z+1450);
  if(gardenRadius<54&&!r.wetAt(x,z)&&!r.onRoad(x,z,-1))
   c.lerp(d.set(0x78aa64),.58*Math.min(1,(54-gardenRadius)/9));
  if(z>620&&wet[k]<0){
   const cover=Math.sin(x/62+z/113)+Math.sin(z/54)+Math.sin(x/19-z/41)*.4;
   c.lerp(d.set(cover>.35?0x759a63:0xcbb777),.32+.16*Math.sin(x/29));
   if(wet[k]>-45)c.lerp(d.set(z>1030&&x> -320?0xf5d999:0x76956c),(45+wet[k])/48);
  }
  if(wet[k]>-14)c.lerp(d.set(0xd8c899),Math.min(1,(wet[k]+14)/12));
  // Dark wet mineral band on rock and sand, thinning into the dry bank.
  if(wet[k]<0&&wet[k]>-10)c.lerp(d.set(h>150?0x617a76:0x937f5a),.77*(1+wet[k]/10));
  if(wet[k]>=0)c.set(0x5fc9cb).lerp(d.set(0x136591),Math.min(1,wet[k]/36));
  c.multiplyScalar(.92+.11*random()+.06*Math.sin(x/51)*Math.sin(z/31)).toArray(colors,k*3);
  if(i<N-1&&j<N-1&&dist(x+step/2,z+step/2)<R+step*.74)idx.push(k,k+N,k+1,k+1,k+N,k+N+1);
 }
 function mesh(id,pos,col,index,material){
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.BufferAttribute(pos,3));
  geo.setAttribute('color',new T.BufferAttribute(col,3));
  if(id==='roads'||id==='terrain'){
   const uv=new Float32Array(pos.length/3*2);
   const scale=id==='roads'?8:64;
   for(let i=0;i<pos.length/3;i++){
    uv[i*2]=pos[i*3]/scale;
    uv[i*2+1]=pos[i*3+2]/scale;
   }
   geo.setAttribute('uv',new T.BufferAttribute(uv,2));
  }
  if(index)geo.setIndex(index);
  geo.computeVertexNormals();
  const m=new T.Mesh(geo,material||new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}));
  m.userData.owners={source:'relief.js',spans:[{id,start:0,end:(index?.length??pos.length/3)/3}]};
  scene.add(m);return m;
 }
 // Split only wet triangles into bed and surface. Dry vertices pin both layers
 // to the same shoreline. Avoid a full second copy of the terrain grid.
 const sample=currents(r),field=[],lifts=[],sheet=[],depth=[],margin=[],waterFaces=[],remap=new Map(),banks=[];
 for(let i=0;i<idx.length;i+=3){
  const ids=idx.slice(i,i+3);
  if(!ids.some(k=>wet[k]>0))continue;
  const line=[];
  for(let j=0;j<3;j++){
   const k=ids[j],n=ids[(j+1)%3];
   if(!remap.has(k)){
    const x=positions[k*3],z=positions[k*3+2],h=y[k];
    const below=Math.min(8,Math.max(0,wet[k])*.18);
    field.push(...sample(x,z));
    lifts.push(r.rise[k]);sheet.push(x,h,z);depth.push(1,1,1);margin.push(wet[k]);
    remap.set(k,remap.size);
    positions[k*3+1]-=below;
    if(below>0)c.set(0x817958).multiplyScalar(.85+.15*Math.cos(x*.5)).toArray(colors,k*3);
   }
   waterFaces.push(remap.get(k));
   if((wet[k]>0)!==(wet[n]>0)){
    const t=wet[k]/(wet[k]-wet[n]);
    const x=met(k%N)*(1-t)+met(n%N)*t,z=met(Math.floor(k/N))*(1-t)+met(Math.floor(n/N))*t;
    line.push([x,y[k]*(1-t)+y[n]*t,z]);
   }
  }
  if(line.length===2)banks.push(line);
 }
 mesh('terrain',positions,colors,idx,new T.MeshStandardMaterial({
  vertexColors:true,roughness:.97,metalness:0,side:T.DoubleSide})).name='地形與河床';
 const land=mesh('water',new Float32Array(sheet),new Float32Array(depth),waterFaces,
   new T.MeshLambertMaterial({transparent:true,side:T.DoubleSide,depthWrite:false}));
 land.name='雙谷水面';land.material.forceSinglePass=true;
 land.userData.shores=banks.length;

 land.geometry.setAttribute('shore',new T.Float32BufferAttribute(margin,1));
 const flow={value:0};
 const tide=land.geometry.getAttribute('position');
 r.setHigh=flag=>{
  r.high=!!flag;
  for(let i=0;i<lifts.length;i++)tide.setY(i,sheet[i*3+1]+(r.high?lifts[i]:0));
  tide.needsUpdate=true;
  land.geometry.computeVertexNormals();
  land.geometry.computeBoundingSphere();
 };
 const detail={value:0};
 land.geometry.setAttribute('current',new T.Float32BufferAttribute(field,4));
 riverMaterial(land.material,flow,detail);
 let owner='banks';
 const batches=new Map(),p=new T.Object3D();
 function add(kind,color,x,h,z,w,b,l,rotation=0){
  if(!batches.has(kind))batches.set(kind,[]);
  p.position.set(x,h,z);p.scale.set(w,b,l);p.rotation.y=rotation;p.updateMatrix();
  batches.get(kind).push([p.matrix.clone(),color,owner]);
 }
 // Use the exact zero crossing of every wet triangle for masonry. Keep
 // bridge openings, then graduate from rock shelves to reed beds downstream.
 const wall=[],stone=[];
 function face(a,b,c1,color){
  wall.push(...a,...b,...c1);
  c.set(color);for(let n=0;n<3;n++)stone.push(c.r,c.g,c.b);
 }
 function strip(a,b,lo,hi,tint){
  const lift=([x,y,z],h)=>[x,y+h,z];
  const A=lift(a,lo),B=lift(b,lo),C=lift(b,hi),D=lift(a,hi);
  face(A,B,C,tint);face(C,D,A,tint);
 }
 let blocks=0,reeds=0,rocks=0;
 for(const [a,b] of banks){
  const x=(a[0]+b[0])*.5,z=(a[2]+b[2])*.5,h=(a[1]+b[1])*.5;
  const k=Math.round((x+R)/step)+N*Math.round((z+R)/step);
  const len=dist(a[0]-b[0],a[2]-b[2]);
  if(len<.02||r.road[k]<10||r.onRoad(x,z))continue;
  if(z>0&&Math.abs(x+810)<50&&Math.abs(z-1116)<12||
   Math.abs(z-1530)<12&&x< -820||Math.abs(z-850)<14&&x< -900||
   Math.abs(x-450)<18&&Math.abs(z-1060)<30)continue;
  if(z< -540&&z> -1590&&x> -1060&&x<980){
   strip(a,b,-1.8,.28,0x486b68);
   strip(a,b,.28,.36,0x93ad96);
   strip(a,b,.36,1.08,blocks++%3?0x908775:0x9e9986);
   strip(a,b,1.08,1.35,0xe0cfaa);
   const rot=Math.atan2(a[2]-b[2],b[0]-a[0]);
   if(Math.abs(a[1]-b[1])<.4)add('box',0xe0cfaa,x,h+1.3,z,len+.15,.21,.75,rot);
  }else if(len>2){
   const marsh=z>690&&h<23;
   if(marsh&&random()<.6){
    for(let i=0;i<4;i++){
     const t=random(),height=1.2+random()*1.7;
     add('box',i%2?0x8a9f53:0xafad63,x+t*1.4,h+height*.4,z+random(),.14,height,.14);
     reeds++;
    }
   }else if(random()<(z< -1600?.72:.34)){
    const w=1.2+random()*(marsh?2:5);
    add('rock',random()<.5?0x777e72:0x95917d,x,h-.25,z,w,w*(.35+random()*.46),w*.85,random()*6);
    rocks++;
   }
  }
 }
 mesh('banks',new Float32Array(wall),new Float32Array(stone)).name='石岸與壓頂';
 // Clip each road to the underlying triangles so the visible deck matches walking height.
 const verts=[],rgb=[],top=0xbcb9af,edge=0x716d65,bridge=0xb2aaa0;
 function tri(a,b,g,tint){
  verts.push(...a,...b,...g);c.set(tint);for(let i=0;i<3;i++)rgb.push(c.r,c.g,c.b);
 }
 function cut(poly,f){
  const out=[];let a=poly.at(-1),v=f(...a);
  for(const b of poly){
   const w=f(...b);
   if((v<0)!==(w<0)){const t=v/(v-w);out.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t])}
   if(w>=0)out.push(b);a=b;v=w;
  }
  return out;
 }
 // Each grid triangle owns one pavement surface. Subtract already paved
 // convex footprints, keeping only the exterior fragments at every cut.
 const paved=new Map();
 function subtract(poly,mask){
  const outside=[];
  let rest=poly;
  for(let j=0;j<mask.length;j++){
   const [x,z]=mask[j],[u,v]=mask[(j+1)%mask.length];
   const inside=(a,b)=>(a-x)*(v-z)-(b-z)*(u-x); // clockwise in XZ
   if(rest.every(p=>inside(...p)>=-1e-9))continue;
   if(rest.every(p=>inside(...p)<=1e-9))return [poly];
   const slice=cut(rest,(a,b)=>-inside(a,b));
   if(slice.length>=3)outside.push(slice);
   rest=cut(rest,inside);
   if(rest.length<3)break;
  }
  return outside;
 }
 const walkVertices=[],walkColors=[],walkIds=[],walkCells=new Map();
 function surface(key,poly,tint,street=false,walkId=null){
  const masks=paved.get(key)||[];
  let pieces=[poly];
  for(const mask of masks){
   pieces=pieces.flatMap(piece=>subtract(piece,mask));
   if(!pieces.length)return;
  }
  masks.push(poly);paved.set(key,masks);
  for(const piece of pieces){
   const row=piece.map(([x,z])=>[x,street?ground(x,z)+.08:level(x,z),z]);
   const [x,,z]=row[0];
   for(let n=2;n<row.length;n++){
    const [a,,b]=row[n-1],[u,,v]=row[n];
    if((b-z)*(u-x)-(a-x)*(v-z)<=1e-8)continue;
    const deck=[row[0],row[n-1],row[n]];
    if(walkId){
     if(deck.some(([x,,z])=>r.wetAt(x,z)))continue;
     if(!walkCells.has(key))walkCells.set(key,[]);
     walkCells.get(key).push(deck);
     for(const p of deck){
      walkVertices.push(...p);
      c.set(tint);walkColors.push(c.r,c.g,c.b);
     }
     walkIds.push(walkId);
     continue;
    }
    tri(...deck,tint);
    if(!street&&deck.every(([x,y,z])=>y-ground(x,z)>.65))
     tri(...deck.reverse().map(([x,y,z])=>[x,y-.62,z]),0x826952);
   }
  }
 }
 // Rails belong to the road batch. The bank buffers are already sealed.
 let rails=0,piers=0;
 const directions=new Map();
 for(const [x,z,u,v,w] of roads)for(const [a,b,c,d] of [[x,z,u,v],[u,v,x,z]]){
  const key=a+','+b,len=dist(c-a,d-b);
  if(!directions.has(key))directions.set(key,[]);
  directions.get(key).push([(c-a)/len,(d-b)/len,w]);
 }
 function fascia(p,q,lo,hi,color){
  const lift=([x,y,z],offset)=>[x,y+offset,z];
  const a=lift(p,lo),b=lift(q,lo),c=lift(q,hi),d=lift(p,hi);
  tri(a,b,c,color);tri(a,c,d,color);
 }
 const posts=new Set(),abutments=[[],[]];
 function pave(x,z,u,v,w,zone,walkId=null){
  const lower=x===550&&u===550&&Math.min(z,v)>=-1360&&Math.max(z,v)<=-1250;
  const len=dist(u-x,v-z),a=(u-x)/len,b=(v-z)/len;
  const pt=(t,h)=>[x+a*t-b*h,z+b*t+a*h];
  // Meet the next span on the angle bisector. Leave real forks open.
  function joint(s,t,sign){
   const list=directions.get(s+','+t);
   if(list.length!==2||list.some(e=>e[2]!==w))return 0;
   const [dx,dz]=list.find(([m,n])=>sign*(a*m+b*n)<.999999)||[0,0];
   return sign*(a*dz-b*dx)/Math.max(.5,1-sign*(a*dx+b*dz));
  }
  const start=zone?0:joint(x,z,1),end=zone?0:joint(u,v,-1);
  const elevated=(s,t)=>r.wetAt(s,t)||level(s,t)-ground(s,t)>1.1;
  const span=!zone&&[0,.5,1].some(t=>elevated(...pt(t*len,0)));
  const cells=new Set();
  for(let t=0;t<len+step;t+=step){
   const [i,j]=pt(t,0).map(s=>Math.floor((s+R)/step));
   for(let l=-2;l<=2;l++)for(let m=-2;m<=2;m++)cells.add((i+l)+(j+m)*N);
  }
  for(const key of cells){
   const i=met(key%N),j=met(Math.floor(key/N)),A=[i,j],B=[i+step,j],C=[i,j+step],D=[i+step,j+step];
   const longitudinal=(s,t)=>(s-x)*a+(t-z)*b,across=(s,t)=>(t-z)*a-(s-x)*b;
   for(let [half,poly] of [[A,C,B],[B,C,D]].entries()){
    for(const f of [(s,t)=>longitudinal(s,t)+.2,(s,t)=>len+.2-longitudinal(s,t),
      (s,t)=>w/2-across(s,t),(s,t)=>w/2+across(s,t)]){
     poly=cut(poly,f);if(poly.length<3)break;
    }
    if(poly.length<3)continue;
    surface(key*2+half,poly,zone==='kerb'?0x857e73:walkId?0xdad3c6:lower?0xe5ceaa:span?bridge:top,!!zone,walkId);
   }
  }
  if(zone)return;
  const count=Math.ceil(len/2);
  for(const side of [-1,1]){
   let last;
   const offset=side*w/2;
   for(let i=0;i<=count;i++){
    const f=i/count,t=len*f+offset*((1-f)*start+f*end);
    const [s,h]=pt(t,offset),y=level(s,h),point=[s,y,h];
    if(last){
     const mx=(last[0]+s)/2,mz=(last[2]+h)/2;
     const exposed=!r.onRoad(mx,mz,.3);
     if(exposed){
      fascia(last,point,-.65,0,edge);
      // Solid abutment at dry transitions instead of a floating slab.
      if((last[1]-ground(last[0],last[2])>.63||y-ground(s,h)>.63)&&
         !r.wetAt(mx,mz)&&!r.wetAt(...pt(len*(i-.5)/count,0))){
       const foot=([x,y,z])=>[x,Math.min(y-.65,ground(x,z)-.24),z];
       const a=[last[0],last[1]-.65,last[2]],b=[s,y-.65,h];
       tri(a,foot(last),b,0xac9070);tri(b,foot(last),foot(point),0xac9070);
      }
      if((span||elevated(mx,mz))&&!(lower&&mz>=-1298&&mz<=-1258)){
       fascia(last,point,.04,.21,0xd7b779);
       fascia(last,point,.45,.56,0x326263);
       // Preserve the sightline from the gauge approach to its graduated staff.
       const sight=Math.abs(mx+809)<5&&Math.abs(mz-1255.5)<2;
       const crown=sight ? .86 : 1.15;
       fascia(last,point,crown-.19,crown-.07,0x326263);
       fascia(last,point,crown-.07,crown,0xeba94f);
       for(const [px,py,pz] of [last,point]){
        const key=px.toFixed(3)+','+pz.toFixed(3);
        if(posts.has(key))continue;
        posts.add(key);
        add('box',0x326263,px,py+(crown-.07)/2,pz,.18,crown+.11,.18);
        add('box',0xefbc61,px,py+crown+.04,pz,.24,.1,.24);
       }
       rails++;
      }
     }
    }
    last=point;
   }
  }
  // One transverse bearing line per short span, with the shafts inside the deck.
  const bays=Math.ceil(len/13),yaw=Math.atan2(-b,a);
  for(let i=0;i<bays;i++){
   const t=len*(i+.5)/bays,[cx,cz]=pt(t,0);
   if(!r.wetAt(cx,cz)&&![-1,1].some(side=>r.wetAt(...pt(t,side*w*.44))))continue;
   for(const side of [-1,1]){
    const [s,h]=pt(t,side*(w/2-1.24)),y=level(s,h);
    if(y-ground(s,h)<1.45)continue;
    const k=Math.round((s+R)/step)+N*Math.round((h+R)/step);
    const base=ground(s,h)-1.4-Math.min(8,Math.max(0,wet[k])*.18);
    const head=y-.84;
    if(lower){
     abutments[side<0?0:1].push([s,y,h,base]);
     piers++;
     continue;
    }
    add('box',0x927962,s,(base+head)/2,h,1.28,head-base,1.34,yaw);
    add('box',0x475e59,s,y-.88,h,1.74,.42,1.82,yaw);
    add('box',0xd6b888,s,y-.62,h,2,.31,2.25,yaw);
    piers++;
   }
  }
 }
 owner='bridges';
 const streets=townStreets(r);
 const nodes=new Map();
 for(const [x,z,u,v,w] of roads){
  pave(x,z,u,v,w);
  for(const [i,j] of [[x,z],[u,v]]){
   const key=i+','+j;if(!nodes.has(key)||nodes.get(key)[2]<w)nodes.set(key,[i,j,w]);
  }
 }
 // Fit a continuous pair of stone arcades beneath the pedestrian bridge.
 // Collect across road boundaries so there is no missing arch at the join.
 const vault=sculpture('arcade'),shaft=sculpture('bearing'),archPos=[],archColor=[];
 const {position:local,color:tone}=vault.attributes;
 for(const line of abutments){
  line.sort((a,b)=>a[2]-b[2]);
  for(const [x,y,z,base] of line){
   const {position:q,color:c}=shaft.attributes;
   for(let i=0;i<q.count;i++){
    archPos.push(x+q.getX(i)*.68,base+(y-.52-base)*q.getY(i),z+q.getZ(i)*.69);
    archColor.push(c.getX(i),c.getY(i),c.getZ(i));
   }
  }
  for(let j=1;j<line.length;j++){
   const [x,y,z]=line[j-1],[u,v,h]=line[j],span=h-z;
   if(span>13.1||span<3)continue;
   for(let i=0;i<local.count;i++){
    const t=local.getX(i)/12.64+.5;
    const a=x+(u-x)*t+local.getZ(i)*.53,b=z+t*span;
    const soffit=Math.min(y+(v-y)*t,level(a,b))-.54;
    archPos.push(a,soffit+local.getY(i)*.44,b);
    archColor.push(tone.getX(i),tone.getY(i),tone.getZ(i));
   }
  }
 }
 vault.dispose();shaft.dispose();
 if(archPos.length)mesh('bridges',new Float32Array(archPos),new Float32Array(archColor)).name='橋下石券';
 // Clip junction caps to the same grid diagonals as level(). A single fan
 // across a ridge can put the visible surface above the walker's feet.
 for(const [x,z,w] of nodes.values()){
  if(x===550&&z===-1278)continue;
  const radius=w/2;
  const ring=Array.from({length:20},(_,j)=>[
   x+radius*Math.sin(j*Math.PI/10),z+radius*Math.cos(j*Math.PI/10)
  ]);
  for(let i=Math.floor((x-radius+R)/step);i<=Math.floor((x+radius+R)/step);i++)
   for(let j=Math.floor((z-radius+R)/step);j<=Math.floor((z+radius+R)/step);j++){
    const a=met(i),b=met(j);
    let cell=cut(ring,s=>s-a);
    for(const f of [s=>a+step-s,(_,t)=>t-b,(_,t)=>b+step-t]){
     if(cell.length<3)break;
     cell=cut(cell,f);
    }
    if(cell.length<3)continue;
    for(const side of [-1,1]){
     const part=cut(cell,(s,t)=>side*(s-a+t-b-step));
     if(part.length>=3)surface(2*(i+j*N)+(side>0?1:0),part,top);
    }
   }
 }
 // Main decks take precedence over lower street surfaces.
 for(const row of streets)pave(...row);
 // Subtract all previous deck footprints at junctions. Each remaining
 // pavement triangle lies on one terrain face, even through a tight bend.
 for(const [x,z,u,v,width,zone] of streets){
  if(zone!=='lane')pave(x,z,u,v,width+4.5,zone,zone==='capital'?'market':'plaza');
 }
 // Each surveyed door has a continuous chain to a street or a main road.
 // Extend the apron inward to the sill. The walked route starts outside
 // the collision hull and is kept separately for navigation tests.
 for(const [id,district,width,parent,path] of access){
  for(let i=1;i<path.length;i++){
   const [x,z]=path[i-1],[u,v]=path[i],len=dist(u-x,v-z);
   const lip=i===1?.56:0;
   const a=x+(x-u)*lip/len,b=z+(z-v)*lip/len;
   pave(a,b,u,v,width-.32,'entry',district);
   pave(a,b,u,v,width,'kerb',district);
   streets.push([x,z,u,v,width,'entry',id]);
  }
 }
 // Flush shop aprons. Existing kerbs and door runners own the intersections.
 for(const [, ,x,z,yaw,,,,width,depth] of marketFrontageParcels){
  const s=Math.sin(yaw),c=Math.cos(yaw);
  const apron=(start,end,span,kind)=>pave(x+s*start,z+c*start,x+s*end,z+c*end,span,kind,'market');
  apron(depth/2-.12,15,width,'square');
  apron(depth/2-.12,15,width+.42,'kerb');
 }
 for(const {x,z,paving:p,id} of townSpaces){
  if(!p)continue;
  const n=Math.ceil(p.outer/p.step);
  for(let i=-n;i<=n;i++)for(let j=-n;j<=n;j++){
   const dx=i*p.step,dz=j*p.step,radius=dist(dx,dz);
   if(radius>p.outer-p.step*.7||p.inner&&radius<p.inner+p.step*.6)continue;
   if(p.pattern==='garden'&&radius>10&&radius<53&&
      !(radius>43&&radius<52)&&Math.min(Math.abs(dx),Math.abs(dz))>4.5)continue;
   const a=x+dx,b=z+dz;
   pave(a-p.step/2,b,a+p.step/2,b,p.step,'square',id);
  }
 }
 const walkMesh=mesh('roads',new Float32Array(walkVertices),new Float32Array(walkColors));
 walkMesh.name='town.paving';
 owners(walkMesh,'relief.js',walkIds);
 // Resolve the surface under each prop once, from the same clipped faces.
 const pavingAt=(x,z)=>{
  const i=Math.floor((x+R)/step),j=Math.floor((z+R)/step);
  const key=2*(i+j*N)+Number(x-met(i)+z-met(j)>step);
  const covered=walkCells.get(key)?.some(deck=>deck.every(([a,,b],index)=>{
   const [u,,v]=deck[(index+1)%3];
   return (x-a)*(v-b)-(z-b)*(u-a)>=-1e-7;
  }));
  return ground(x,z)+(covered?.08:0);
 };
 paved.clear();
 // The pedestrian deck belongs to the existing road, independent of the upper race.
 // Inlaid kerbs and handrails share its clipped profile. Stop short of both landings.
 for(const side of [-1,1]){
  const rail=z=>6+.29*Math.min(1,(z+1298)/2,(-1258-z)/2);
  const at=(t,z,lift)=>[550+t*side,level(550+t*side,z)+lift,z];
  function band(z,h,u,v,lift,tint){
   const a=at(u,z,lift),b=at(v,z,lift),c=at(v,h,lift),d=at(u,h,lift);
   tri(a,b,c,tint);tri(a,c,d,tint);
  }
  for(let i=0;i<40;i++){
   const z=-1298+i,x=550+side*rail(z);
   band(z,z+1,4.74,4.88,.042,0x226869);
   band(z,z+1,5.04,5.55,.042,0x226869);
   band(z,z+1,4.88,5.04,.069,0xf0b559);
   band(z,z+1,5.55,6.48,.083,0xf7e5bc);
   if(i%3===0)band(z,z+.055,0,4.74,.055,0xb39b7c);
   for(const [lo,hi,tint] of [[.43,.53,0x125162],[.83,1,0x125162],[1,1.1,0xd6a149]]){
    const a=at(rail(z),z,lo),b=at(rail(z+1),z+1,lo),c=at(rail(z+1),z+1,hi),d=at(rail(z),z,hi);
    tri(a,b,c,tint);tri(a,c,d,tint);
   }
   if(i%2===0&&i>0){
    const h=level(x,z),pier=i%10===0;
    add('box',0x235362,x,h+.59,z,pier ? .44 : .17,1.34,pier ? .44 : .17);
    if(pier){
     add('box',0xefbc61,x,h+1.26,z,.54,.15,.54);
     add('round',0xfff3b6,x,h+1.57,z,.37,.55,.37);
     add('round',0x166977,x,h+1.89,z,.56,.14,.56);
    }
   }
  }
 }
 mesh('roads',new Float32Array(verts),new Float32Array(rgb),null,
  new T.MeshStandardMaterial({vertexColors:true,roughness:.91,
   metalness:0,side:T.DoubleSide})).name='路面與橋面';
 owner='tower';
 // Tower, steel rings, gate and the glazed canopy establish scale without final assets.
 add('round',0xd3ccb7,0,450,0,296,900,296);
 for(let h=45;h<=900;h+=45)add('round',0x40606a,0,h,0,300,5,300);
 for(let i=0;i<32;i++){
  const t=i*Math.PI/16;
  add('box',0x577178,148*Math.sin(t),450,148*Math.cos(t),5,900,4,t);
 }
 const city=buildCity(scene,r,streets,flow);
 const {mist,...garden}=buildTerraces(scene,r,flow);
 const wilds=buildWilds(scene,r);
 const townDressing=buildTownDressing(scene,r,streets,flow,pavingAt);
 townDressing.paving=walkIds.length;
 r.graph.finish();
 owner='trees';
 const [ruinX,ruinZ]=r.works.ruin.contact;
 for(let i=0;i<6300;i++){
  const x=random()*5600-R,z=random()*5600-R,k=Math.round((x+R)/step)+N*Math.round((z+R)/step);
  if(x> -745&&x< -415&&z> -660&&z< -275||x> -555&&x< -65&&z> -1720&&z< -1280)continue;
  if(dist(x,z)>2780||dist(x,z)<400||r.road[k]<18||wet[k]>-24||z< -540&&z> -1550&&Math.abs(x)<1150)continue;
  const h=ground(x,z),size=5+random()*12;
  if(h>520||z>680||Math.hypot(x-ruinX,z-ruinZ)<140||Math.hypot(x+1650,z+1100)<390||
     Math.hypot(x+280,z+1690)<315)continue;
  add('tree',i%2?0x9db78d:0xb3b88a,x,h,z,size*.94,size*1.28,size*.94,6*x);
  // Irregular fir stands follow the northern slopes. Resample each root
  // individually and keep the entire crown out of the roads and town lots.
  if(z< -1600&&x> -30&&x<1250&&h>215){
   for(let j=1;j<=14;j++){
    const angle=j*2.4+x,d=10*Math.sqrt(j);
    const u=x+d*Math.cos(angle),v=z+d*Math.sin(angle);
    if(v> -1580||dist(u,v)>2770||r.wetAt(u,v)||r.blocked(u,v)||r.onRoad(u,v,9))continue;
    const y=ground(u,v),s=10+7*Math.cos(u+v)+j*.36;
    if(Math.abs(y-h)>d*.8||y<213||y>520)continue;
    add('tree',j%3?0x789a79:0x94ab83,u,y,v,s,s*1.48,s,angle);
   }
  }
 }
 for(const [kind,rows] of batches){
  const g=kind==='tree'?sculpture('ridgefir'):kind==='rock'?new T.DodecahedronGeometry(.5,0):kind==='box'?new T.BoxGeometry():kind==='round'?new T.CylinderGeometry(.5,.5,1,80):new T.ConeGeometry(.5,1,4);
  const m=new T.InstancedMesh(g,new T.MeshLambertMaterial({vertexColors:kind==='tree',side:kind==='tree'?T.DoubleSide:T.FrontSide}),rows.length);
  rows.forEach(([matrix,color],i)=>{m.setMatrixAt(i,matrix);m.setColorAt(i,c.set(color))});
  owners(m,'relief.js',rows.map(row=>row[2]));
  scene.add(m);
 }
 const focus=new T.Group();scene.add(focus);
 for(const path of loops){
  const points=[];
  for(let i=1;i<path.length;i++){
   const [x,z]=path[i-1],[u,v]=path[i],n=Math.ceil(dist(u-x,v-z)/5);
   for(let j=0;j<n;j++){
    const a=x+(u-x)*j/n,b=z+(v-z)*j/n;
    points.push(new T.Vector3(a,level(a,b)+.16,b));
   }
  }
  const line=new T.LineLoop(new T.BufferGeometry().setFromPoints(points),new T.LineBasicMaterial({color:0xff5f21,depthTest:false}));
  line.visible=false;line.renderOrder=10;focus.add(line);
 }
 const shell=new T.Group();
 shell.userData={stats:{...wilds.stats,blocks,rocks,reeds,rails,piers,houses:city.houses,detailedHouses:city.detailed,...townDressing,...garden,capitalLots:city.counts.capital,villageLots:city.counts.village,fallsLots:city.counts.falls},streets,flow,frontages(eye){detail.value=eye?1:0;mist(eye);city.update(flow.value);wilds.update(flow.value)},focus};
 scene.add(shell);return shell;
}
