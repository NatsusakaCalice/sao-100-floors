import {floeField,raft} from './floes.js';
// 附著於站點，共用距離裁切與卸載。t 跟隨原有機關行程，time 是啟動後秒數。
import * as T from 'three';
import {Kit,mat4} from './build.js';
import {lantern} from './house.js';
export function response(id,base,g,shared,env){
 if(![0,3,5,7,9,11,13,15].includes(id))return null;
 const oak='#78402b',red='#af3324',brass='#edb35b',pale='#f7d59e',iron='#33435a';
 const mount=(parent,build)=>{
  const k=new Kit(),o=new T.Group();parent.add(o);build(k);
  if(g.W?.mats){
   const model=k.build(g.W.mats,{cast:!g.q.low});
   model.children.forEach(m=>shared.add(m.material));o.add(model)
  }
  return o
 };
 const box=(k,x,y,z,w,h,d,c,mat='wood',a=0)=>k.box(mat,w,h,d,mat4(x,y,z,0,0,a),c);
 const beam=(k,a,b,r,c)=>k.beam('wood',a,b,r,r,c,10);
 const both=[-1,1];
 if(id===9){
  const walls=both.map(s=>mount(base,k=>{
   for(let j=0;j<6;j++){
    const h=2.9+.81*Math.cos(3*j);
    k.add('ice',new T.OctahedronGeometry(1),mat4(s*(2.3+j*.53),.24,-.9,0,0,-s*.19,.77,h,.88),'#87cce7')
   }
  }));
  return (t,time)=>walls.forEach((wall,j)=>{
   wall.rotation.z=-both[j]*t*.24;wall.position.set(both[j]*t*1.23,-t*.26,0)
  })
 }
 if(id===11){
  const ladder=mount(base,k=>{
   for(const s of both)box(k,s*.54,0,0,.1,2.8,.13,oak);
   for(let j=0;j<6;j++)box(k,0,j*.47-1.22,0,1.12,.08,.13,brass,'iron');
   lantern(k,0,1.88,0,1.67)
  });
  return t=>{ladder.visible=t>.04;ladder.position.set(0,-1.48+2.91*t,1.36)}
 }
 if(id===13){
  mount(base,k=>{
   for(const s of both){
    box(k,0,1.25,-1.75+s*.79,12,.21,.2,iron,'iron');
    for(let j=-2;j<=2;j++)box(k,j*2.77,.18,-1.75+s*.79,.28,2.14,.21,oak)
   }
   for(let j=-12;j<=12;j++)box(k,j*.48,1.4,-1.75,.45,.15,1.69,oak)
  });
  const bins=[0,1,2,3].map(()=>mount(base,k=>{
   box(k,0,.24,0,1.46,.47,1.18,'#834f32');
   for(const s of both){
    box(k,s*.56,.24,0,.12,.51,1.23,brass,'iron');
    k.add('iron',new T.TorusGeometry(.35,.085,6,14),mat4(s*.27,.68,0,0,s*.32,0),brass);
    for(let j=0;j<4;j++)box(k,s*.27,.68,0,.91,.08,.14,iron,'iron',j*Math.PI/4)
   }
  }));
  return (t,time)=>bins.forEach((o,j)=>{
   const x=(j*3+time*1.65)%12-6;
   o.position.set(x,1.48,-1.75);o.scale.setScalar(Math.min(1,(6-Math.abs(x))*2))
  })
 }
 if(id===15){
  mount(base,k=>{
   for(const s of both){
    box(k,s*5,2,-.65,.21,5.8,.23,oak);
    lantern(k,s*5,4.98,-.65,2.1);
    beam(k,[0,5.99,0],[s*5,4.65,-.65],.04,iron)
   }
  });
  const flags=Array.from({length:8},(_,j)=>mount(base,k=>{
   box(k,0,-.67,0,.87,1.34,.066,['#b42e26','#318b8f','#265390','#d9962c'][j%4],'cloth');
   box(k,0,-1.19,0,.89,.094,.09,brass);
   box(k,0,-.57,0,.4,.4,.09,pale,'cloth',Math.PI/4)
  }));
  return (t,time)=>flags.forEach((o,j)=>{
   const x=(j-3.5)*1.18;
   o.position.set(x,5.99-.268*Math.abs(x),-.13*Math.abs(x));
   o.scale.y=.035+.965*Math.min(1,Math.max(0,t*2-j/7));
   o.rotation.x=.25+.21*Math.sin(time*3+j*.77);o.rotation.z=.09*Math.sin(time*2+j)
  })
 }
 if(id===0){
  const awning=mount(base,k=>{
   for(let j=-5;j<=5;j++){
    const col=j%2?red:pale;
    box(k,j*.43,0,.88,.432,.09,1.78,col,'cloth');
    box(k,j*.43,-.15,1.74,.43,.33,.08,col,'cloth');
    box(k,j*.43,-.31,1.74,.43,.045,.09,brass)
   }
   for(const s of both)lantern(k,2.11*s,-.49,1.5,1.75)
  });
  awning.position.set(0,3.49,.31);
  const goods=mount(base,k=>{
   for(let j=-3;j<=3;j++){
    k.cyl('iron',.13,.16,.34,mat4(j*.42,.18,0),j%2?red:'#298a85');
    k.cyl('wood',.074,.074,.12,mat4(j*.42,.4,0),brass)
   }
  });
  goods.position.set(0,1.22,.81);
  return (t,time)=>{awning.rotation.x=.14+.02*Math.sin(time*2);awning.scale.z=.02+.98*t;goods.scale.y=.01+.99*t}
 }
 if(id===3){
  // 滾木架承接鬆鉤後的木料，末端有木堆擋板。
  mount(base,k=>{
   for(const s of both){
    for(const a of both){
     box(k,s*5.24,1.49,-.62+a*.75,5.62,.18,.14,iron,'iron');
     for(let j=0;j<3;j++)box(k,s*(3.63+2*j),.41,-.62+a*.75,.19,2.22,.2,oak)
    }
    for(let j=0;j<10;j++){
     const x=s*(3.36+.47*j);
     beam(k,[x,1.65,-1.51],[x,1.65,.27],.1,j%2?oak:brass)
    }
    for(let j=0;j<4;j++)beam(k,[s*6.4,.36+j*.37,-.83],[s*9.6,.36+j*.37,-.83],.19,oak)
   }
  });
  const loads=both.map(side=>{
   const hook=mount(base,k=>{
    for(const a of both){
     beam(k,[0,0,0],[a*.86,-1.34,0],.04,iron);
     beam(k,[a*.86,-1.34,0],[a*.86,-1.34,-.46],.07,brass)
    }
   });
   const logs=mount(base,k=>{
    for(const [y,z] of [[.2,0],[.2,-.39],[.52,-.2]]){
     beam(k,[-1.67,y,z],[1.67,y,z],.195,oak);
     for(const a of both)beam(k,[a*1.67,y,z],[a*1.7,y,z],.16,pale)
    }
    for(const a of both)box(k,a*.85,.28,-.2,.13,.77,.82,iron,'iron')
   });
   const bed=mount(base,k=>{
    for(const a of both){
     box(k,a*.97,.44,0,.29,2.22,.66,oak);
     box(k,a*.97,1.57,0,.44,.18,1.57,brass)
    }
    for(let j=-2;j<=2;j++)box(k,0,1.72,j*.31,3.51,.12,.3,j%2?oak:pale)
   });
   bed.position.set(side*2.48,0,-.62);bed.rotation.y=side*.55;
   return {hook,logs,side,hit:false}
  });
  return (t,time)=>loads.forEach((o,j)=>{
   const {hook,logs,side}=o,a=(time+5*j)%10;
   const u=1-T.MathUtils.smoothstep(a,0,3.8)+T.MathUtils.smoothstep(a,6.1,10);
   const down=T.MathUtils.smoothstep(a,3.8,4.6)-T.MathUtils.smoothstep(a,5.1,6.1);
   hook.position.set(side*(2.48+7.4*u),4.03+2.65*u-.91*down,-.62-5.2*u);
   hook.rotation.y=logs.rotation.y=side*.55;
   const dropped=a>=4.6&&a<9.65;
   logs.position.copy(hook.position);logs.position.y-=1.34;
   if(dropped)logs.position.set(side*(2.48+4*T.MathUtils.smoothstep(a,5.5,8)),1.78,-.62);
   logs.scale.setScalar(1-T.MathUtils.smoothstep(a,7.5,8)+T.MathUtils.smoothstep(a,9.65,10));
   if(t>.9&&dropped&&!o.hit)g.snd?.play('wood',base.position,.4);
   if(a>=7.8&&a<9.65&&!o.delivered&&t>.99)g.crossing?.yard?.drop();
   o.delivered=a>=7.8&&a<9.65;
   o.hit=dropped
  })
 }
 if(id===5){
  const waves=[0,1,2].map(()=>{
   const ring=new T.Mesh(new T.RingGeometry(.955,1,48),new T.MeshBasicMaterial({color:0x8deaff,transparent:true,depthWrite:false}));
   ring.rotation.x=-Math.PI/2;ring.position.set(0,.075,.9);base.add(ring);return ring
  });
  const drift=floeField(base,g),load=raft(base,env,g);
  return (t,time,dt,P)=>{
   drift(t,time,dt,P);load(t,time,dt,P);
   waves.forEach((o,j)=>{const u=(time*.36+j/3)%1;o.scale.setScalar(.92+u*4);o.material.opacity=t*(1-u)*.86})
  }
 }
 const hull=mount(base,k=>{
  for(const s of both){
   for(let j=0;j<5;j++)box(k,s*(3.35+j*.22),.35+j*.32,-.65,3.55,.31,1.47,j===4?brass:j%2?oak:'#a25d3c','wood',s*.11);
   for(let j=0;j<3;j++)box(k,s*(2.73+j*1.08),1.05,.14,.18,2.1,.23,iron,'iron',-s*.39);
   lantern(k,s*4.86,2.3,-.47,2.3)
  }
 });
 const trail=mount(base,k=>{
  for(let j=0;j<14;j++){
   const x=-2.7-j*.72,z=1.1+j*.19+(j%2)*.34;
   const y=env.floorY(base.position.x+x,base.position.z+z)-base.position.y;
   box(k,x,y+.055,z,.45,.072,.24,iron);
   box(k,x+.34,y+.055,z,.14,.072,.22,iron)
  }
 });
 return (t,time)=>{
  hull.rotation.z=.085*t+.09*Math.sin(time*4)*Math.exp(-time*.7);
  hull.position.y=.3*t;trail.visible=t>.67
 }
}
