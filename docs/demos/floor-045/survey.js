// MIT · F045. Partition each terrain triangle once. Every polygon is
// [east,elevation,south]; clipping interpolates the survey plane in 3D.
import {bankProfile,jetRun,footprints,isRidge,cell,roads,trunks,branches,gorgeEdges,waterColors,channels,profiles,basins} from './map.mjs';
import {paving} from './districts.js';
const {sin,cos,PI,floor,abs,hypot}=Math;
const eps=1e-7;

function split(poly,f){
 const inside=[],outside=[];
 let a=poly.at(-1),u=f(a);
 for(const b of poly){
  const v=f(b);
  if(u*v<0){
   const p=a.map((k,i)=>k+(b[i]-k)*u/(u-v));
   inside.push(p);outside.push(p);
  }
  if(v>=0)inside.push(b);
  if(v<=0)outside.push(b);
  a=b;u=v;
 }
 return [inside,outside];
}
function cut(poly,mask){
 const planes=[];
 for(const f of mask.planes){
  let lo=Infinity,hi=-Infinity;
  for(const p of poly){
   const v=f(p);lo=Math.min(lo,v);hi=Math.max(hi,v);
  }
  if(hi<=eps)return [null,[poly]];
  if(lo< -eps)planes.push(f);
 }
 const rest=[];
 for(const f of planes){
  const [a,b]=split(poly,f);
  if(a.length<3)return [null,[...rest,poly]];
  if(b.length>=3)rest.push(b);
  poly=a;
 }
 return [poly,rest];
}
function cover(poly,masks,paint,dry){
 let todo=[poly];
 for(const mask of masks){
  const next=[];
  for(const part of todo){
   const [hit,miss]=cut(part,mask);
   if(hit)paint(hit,mask);
   next.push(...miss);
  }
  todo=next;
  if(!todo.length)break;
 }
 for(const part of todo)dry(part);
}
function add(index,points,color,axis,y){
 const xs=points.map(p=>p[0]),zs=points.map(p=>p[1]);
 const planes=points.map(([x,z],i)=>{
  const [a,b]=points[(i+1)%points.length],L=hypot(a-x,b-z);
  return p=>((a-x)*(p[2]-z)-(b-z)*(p[0]-x))/L;
 });
 const item={planes,color,axis,y};
 for(let i=floor(Math.min(...xs)/cell);i<=floor(Math.max(...xs)/cell);i++)
 for(let j=floor(Math.min(...zs)/cell);j<=floor(Math.max(...zs)/cell);j++){
  const k=i*1000+j;
  if(!index.has(k))index.set(k,[]);
  index.get(k).push(item);
 }
}
function path(index,e,color){
 const [x,z,u,v,w]=e;
 const t=Math.atan2(v-z,u-x),pts=[];
 for(const [a,b,h] of [[x,z,PI/2],[u,v,-PI/2]]){
  for(let i=0;i<=10;i++){
   const r=t+h+i*PI/10;
   pts.push([a+cos(r)*w/2,b+sin(r)*w/2]);
  }
 }
 add(index,pts,color,channels.get(e)||profiles.get(e));
}
export function survey(tri,quad){
 const rivers=new Map(),streets=new Map(),reserve=new Map();
 // Dedicated structures own their walkable surfaces, including the sluice
 // stairs, maintenance apron, ferry stair and central market promenade.
 for(const [x,z,u,v] of footprints){
  add(reserve,[[x,z],[u,z],[u,v],[x,v]],null);
 }
 for(const {x,z,w,d,y} of basins)add(rivers,Array.from({length:192},(_,i)=>[x+w*cos(i*PI/96),z+d*sin(i*PI/96)]),waterColors.main,null,y);
 for(const e of trunks)if(!gorgeEdges.has(e))path(rivers,e,waterColors.main);
 for(const e of branches)path(rivers,e,waterColors.branch);
 for(const e of [...roads].sort((a,b)=>b[4]-a[4]))if(!isRidge(e))path(streets,e,paving(e));
 function face(p,c){
  for(let j=2;j<p.length;j++)tri(p[0],p[j-1],p[j],c);
 }
 // Build a capped return on intact banks only. The survey already
 // removed road openings, tributaries and overlapping reservoirs.
 const coping=new Map();
 for(const a of channels.values())if(!a.valley&&!gorgeEdges.has(a.e)&&a.z<=2600)
  coping.set(a,bankProfile(a));
 function curb(a,p,q){
  const rows=coping.get(a);
  if(!rows)return;
  const cross=v=>(v[2]-a.z)*a.dx-(v[0]-a.x)*a.dz;
  const t=cross(p);
  if(abs(abs(t)-a.width/2)>eps||abs(t-cross(q))>eps)return;
  const A=a.at(p[0],p[2]),B=a.at(q[0],q[2]);
  if(abs(B-A)<eps)return;
  const side=Math.sign(t);
  for(const {l,r,y} of rows){
   const lo=Math.max(l,Math.min(A,B)),hi=Math.min(r,Math.max(A,B));
   if(hi-lo<eps)continue;
   const soil=s=>p[1]+(q[1]-p[1])*(s-A)/(B-A);
   const base=Math.min(soil(lo),soil(hi),a.level((lo+hi)/2))-.28;
   if(Math.min(soil(lo),soil(hi))>y+.1)continue;
   const v=(s,d,h)=>{
    const [x,z]=a.point(s,t+side*d);
    return [x,h,z];
   };
   const section=s=>[v(s,-.24,base),v(s,-.24,y-.2),v(s,-.29,y-.2),v(s,-.29,y),
    v(s,.47,y),v(s,.47,y-.2),v(s,.42,y-.2),v(s,.42,base)];
   const L=section(lo),R=section(hi);
   for(let i=0;i<7;i++)quad(L[i],R[i],R[i+1],L[i+1],i===0||i===6?0x887962:0xd6bf99);
   // Close only the exposed end of the higher reach at a change of level.
   for(const [s,end] of [[lo,L],[hi,R]]){
    const adjacent=rows.find(row=>end===L?abs(row.r-s)<eps:abs(row.l-s)<eps);
    if(adjacent&&adjacent.y>=y-eps)continue;
    const low=adjacent?Math.max(base,adjacent.y):base;
    quad(v(s,-.24,low),v(s,.42,low),end[6],end[1],0x887962);
    quad(end[2],end[3],end[4],end[5],0xd6bf99);
   }
  }
 }
 function walls(poly,planes,bottom,top,c,all,stream){
  let a=poly.at(-1);
  for(const b of poly){
   if(hypot(a[0]-b[0],a[2]-b[2])>eps&&planes.some(f=>abs(f(a))<eps&&abs(f(b))<eps)){
    // Subtract only covered intervals. At a tributary mouth, testing a
    // whole bank by its midpoint can remove a wall or leave a spur in water.
    let spans=[[0,1]];
    for(const m of all){
     if(m.planes===planes)continue;
     let l=0,r=1;
     for(const f of m.planes){
      const u=f(a),v=f(b);
      if(u<=eps&&v<=eps){r=0;break}
      if(u<=eps)l=Math.max(l,u/(u-v));
      if(v<=eps)r=Math.min(r,u/(u-v));
      if(r<=l)break;
     }
     // Earlier masks own the shared surface. Close any exposed seam
     // against a lower tributary, splitting exactly at its weirs.
     if(r>l&&c===0x887962&&all.indexOf(m)>all.findIndex(q=>q.planes===planes)){
      const at=t=>a.map((n,k)=>n+t*(b[k]-n)),axis=m.axis;
      const s=t=>axis?.at(at(t)[0],at(t)[2]);
      const ends=[l,r];
      if(axis)for(const row of axis.cuts){
       const t=(row.s-s(0))/(s(1)-s(0));
       if(t>l&&t<r)ends.push(t);
      }
      ends.sort((a,b)=>a-b);
      for(let i=1;i<ends.length;i++){
       const p=at(ends[i-1]),q=at(ends[i]);
       const h=axis?axis.level(s((ends[i-1]+ends[i])/2)):m.y,y=bottom(p)+.18;
       if(abs(y-h)>.001)quad(level(p,h),level(q,h),level(q,y),level(p,y),0x5fc7dc);
      }
     }
     if(r>l)spans=spans.flatMap(([s,t])=>[[s,Math.min(l,t)],[Math.max(r,s),t]].filter(([i,j])=>j-i>eps));
    }
    const at=t=>a.map((n,k)=>n+t*(b[k]-n));
    for(const [l,r] of spans){
     const p=at(l),q=at(r);
     if(stream&&!stream.valley)curb(stream,p,q);
     if(stream?.valley){
      // A variable-width bar occupies the inside of the reserved channel.
      // Fade it at junctions, lips and bridge abutments.
      const n=Math.max(1,Math.ceil(hypot(q[0]-p[0],q[2]-p[2])/3));
      const cross=v=>{
       const [x,,z]=v,s=stream.at(x,z),w=stream.width;
       const k=Math.sign((z-stream.z)*stream.dx-(x-stream.x)*stream.dz);
       const bend=sin(s*5/w+stream.x)+.36*sin(s*.53+stream.z);
       const depth=top(v)-bottom(v);
       let space=Math.min(s,stream.L-s);
       for(const cut of stream.cuts)space=Math.min(space,abs(cut.s-s));
       const shelf=Math.max(0,Math.min(space*.65,depth*1.9,w*(.17+.085*k*bend)));
       const at=(r,y)=>[x+k*stream.dz*r*shelf,y,z-k*stream.dx*r*shelf];
       return [level(v,top(v)),at(.38,top(v)-depth*(.46+.09*sin(s*1.4))),at(1,bottom(v))];
      };
      let left=cross(p);
      for(let j=1;j<=n;j++){
       const right=cross(at(l+(r-l)*j/n));
       for(let h=0;h<2;h++)quad(left[h],right[h],right[h+1],left[h+1],0x625f51,-7);
       left=right;
      }
     }else quad(level(p,bottom(p)),level(q,bottom(q)),level(q,top(q)),level(p,top(p)),c);
    }
   }
   a=b;
  }
 }
 // Slice along a route's own axis. Clipping retains XZ and the original soil
 // elevation for foundations; only the profile supplies finished elevations.
 const level=(p,y)=>[p[0],y,p[2]];
 // Each clipped crest edge emits exactly one curtain. Its side returns
 // meet the retaining wall, while the downstream toe ends on still water.
 function spill(a,p,q,high,next){
  const run=next.run||0,h=high-next.y;
  if(!run){quad(level(p,high),level(q,high),level(q,next.y),level(p,next.y),0x5fc7dc);return}
  const steps=h>28?12:4;
  const offset=v=>(v[2]-a.z)*a.dx-(v[0]-a.x)*a.dz;
  function point(v,t){
   const u=offset(v)/a.width;
   const r=jetRun(run,u)*t;
   return [v[0]+a.dx*r,high-h*t*t,v[2]+a.dz*r];
  }
  for(let i=0;i<steps;i++){
   const l=i/steps,r=(i+1)/steps;
   quad(point(p,l),point(q,l),point(q,r),point(p,r),0x5fc7dc);
   if(a.valley)for(const v of [p,q])if(abs(abs(offset(v))-a.width/2)<eps){
    const u=point(v,l),w=point(v,r);
    quad(u,w,level(v,w[1]),level(v,u[1]),0x887962,-7);
   }
  }
 }
 function slices(poly,a,water,visit){
  if(!a){visit(poly);return}
  const station=p=>a.at(p[0],p[2]);
  const lo=Math.min(...poly.map(station)),hi=Math.max(...poly.map(station));
  const rows=water?a.cuts:a.sections;
  let i=water?Math.max(0,rows.findLastIndex(p=>p.s<=lo+eps)):rows.indexOf(a.section(lo+eps));
  while(poly.length>=3){
   const row=rows[i],next=rows[++i],end=next&&(water?next.s:next.l);
   const cut=next&&end<=hi+eps;
   let part=poly;
   if(cut&&end<hi-eps)[part,poly]=split(poly,p=>end-station(p));
   if(row.kind==='step'&&a.width>8){
    // The extra boulevard width becomes a solid sloping stone shoulder.
    for(const sign of [-1,1]){
     const [lane,side]=split(part,p=>4-sign*((p[2]-a.z)*a.dx-(p[0]-a.x)*a.dz));
     if(side.length>=3)visit(side,{...row,kind:'cheek',end:row.y+row.rise});
     part=lane;
     if(!part.length)break;
    }
   }
   if(part.length>=3){
    visit(part,row);
    if(cut&&abs(row.y-next.y)>eps&&(water||row.kind==='step')){
     const edge=part.filter(v=>abs(station(v)-end)<eps);
     if(edge.length>=2){
      const p=edge[0],q=edge.at(-1);
      if(water)spill(a,p,q,row.y,next);
      else quad(level(p,row.y),level(q,row.y),level(q,next.y),level(p,next.y),0xa88f73);
     }
    }
   }
   if(!cut||end>=hi-eps)break;
  }
 }
 return (x,z,a,b,c,d,soil)=>{
  const id=x/cell*1000+z/cell,water=rivers.get(id)||[],routes=streets.get(id)||[];
  const owned=reserve.get(id)||[];
  if(!water.length&&!routes.length&&!owned.length){quad(a,b,c,d,soil);return}
  for(const poly of [[a,b,c],[a,c,d]]){
   function groundPart(p,span){
    const bare=q=>{if(!span)face(q,soil)};
    if(!routes.length&&!owned.length){bare(p);return}
    cover(p,owned,()=>{},unclaimed=>cover(unclaimed,routes,(part,m)=>{
     const axis=m.axis;
     slices(part,axis,false,(patch,row)=>{
      const deck=v=>row.y+(row.end-row.y)*Math.max(0,Math.min(1,(axis.at(v[0],v[2])-row.l)/(row.r-row.l)));
      const top=v=>level(v,deck(v));
      const bridge=row.kind==='bridge'||span;
      const step=row.kind==='step';
      face(patch.map(top),bridge?0xb59770:row.kind==='landing'?0xd6bf99:step?0xbba285:row.kind==='cheek'?0x92806c:m.color);
      walls(patch,m.planes,v=>span?deck(v)-.5:v[1]-.04,deck,bridge?0x866e57:0x95836b,routes);
      if(span)face(patch.map(v=>level(v,deck(v)-.5)),0x756455);
     });
    },bare));
   }
   cover(poly,water,(p,m)=>{
    slices(p,m.axis,true,(patch,row)=>{
     const y=row?.y??m.y;
     face(patch.map(v=>level(v,y)),m.color);
     // End the quay at a bridge opening, not at the old terrain above
     // the abutment. Never draw a transverse soil wall through a deck.
     const bank=q=>walls(q,m.planes,()=>y-.18,v=>v[1],0x887962,water,m.axis);
     if(!routes.length)bank(patch);
     else cover(patch,routes,(q,r)=>walls(q,m.planes,()=>y-.18,
      v=>r.axis.level(r.axis.at(v[0],v[2]))-.5,0x887962,water),bank);
    });
    groundPart(p,true);
   },p=>groundPart(p,false));
  }
 };
}
