import {scar} from './rift.js';
import {fracture,force} from "./impact.js";
// 船匠的王印。每個骨節合併一次，與洛德倫共用琺瑯金工著色器。
import * as T from 'three';
import {Kit,mat4} from './build.js';
import {chased} from './chased.js';

const enamel=[0x154563,0x447788,0x126679,0x7e221b,0x274660,0x432163,0x60277b,0x172d3b,0x256586,0x6d2521];
const gold=0xd3a15f,edge=0xffdc99,steel=0x293341;
export function crown(f,id){
 const uniform={lit:{value:0},gone:{value:0},beat:{value:0}};
 const material=chased(new T.MeshStandardMaterial({vertexColors:true,metalness:.48,roughness:.29,side:T.DoubleSide}),uniform);
 const tint=enamel[id],trim=[1,4,8,9].includes(id)?0xabcdda:gold;
 const parts=[],fans=[];
 function bone(name,fn){
  const joint=f.m.getObjectByName(name);
  if(!joint)throw new Error('Missing chief joint '+name);
  const k=new Kit();
  function gem(x,y,z,w,h,d,c,rz=0,rx=0){
   k.add('coat',new T.OctahedronGeometry(1),mat4(x,y,z,rx,0,rz,w,h,d),c)
  }
  function plate(x,y,z,w,h,d,c,rz=0){
   k.add('coat',new T.DodecahedronGeometry(1),mat4(x,y,z,0,0,rz,w,h,d),c)
  }
  function crest(x,y,z,s,teeth){
   k.at(mat4(x,y,z,0,0,0,s),q=>{
    for(let n=0;n<2;n++)q.add('coat',new T.TorusGeometry(.18+n*.065,.019,5,20),null,n?trim:edge);
    for(let n=0;n<teeth;n++){
     const a=n*Math.PI*2/teeth;
     gem(.218*Math.sin(a),.218*Math.cos(a),0,.037,.072,.026,edge,-a)
    }
    gem(0,0,0,.135,.215,.09,tint);gem(0,0,.06,.075,.124,.071,edge)
   })
  }
  function tusk(x,y,z,dx,dy,dz,r){
   for(let j=0;j<6;j++){
    const u=j/6,v=(j+1)/6,at=t=>[x+dx*(t+.24*Math.sin(Math.PI*t)),y+dy*t,z+dz*t*t];
    k.beam('coat',at(u),at(v),r*(1-u),r*(1-u),j===0||j===3?trim:j<3?steel:edge,7)
   }
  }
  fn({gem,plate,crest,tusk,k});
  const mesh=k.build({coat:material}).children[0],geo=mesh.geometry;
  const bars=new Float32Array(geo.attributes.position.count*3);
  for(let j=0;j<bars.length/3;j++)bars[j*3+j%3]=1;
  geo.setAttribute('bar',new T.BufferAttribute(bars,3));
  mesh.name='王印-'+id+'-'+name;joint.add(mesh);parts.push(mesh);
  return mesh
 }
 const guard=f.base==='guard',crab=f.base==='crab';
 const sides=[-1,1],size=guard?1:crab?1.08:.64;
 bone(crab?'body':'head',({plate,gem,tusk,crest,k})=>{
  const y=crab?.29:.095,z=crab?.26:.095;
  k.at(mat4(0,y,z,0,0,0,size),()=>{
   plate(0,.05,0,.278,.165,.263,tint);
   for(const s of sides){
    gem(.158*s,.022,.19,.085,.26,.07,trim,s*-.36);
    gem(.102*s,.015,.232,.079,.024,.032,edge,s*.27);
    tusk(s*.165,.105,0,s*(id===4?.52:.30),id===3?.22:.4+id%3*.09,id===1?-.42:.08,.13);
    if(id===1||id===8)for(let n=0;n<3;n++)tusk(s*(.26+.05*n),.2+n*.09,-.03,s*.15,.18,-.16,.055)
   }
   crest(0,.169,.215,.51,6+id);
   if(id===5||id===7)k.add('coat',new T.TorusGeometry(.48,.022,6,32),mat4(0,.16,-.19),trim);
   if(id===4)for(let s of sides)tusk(.145*s,-.035,.21,.08*s,-.38,.15,.078)
  })
 });
 if(!crab)bone(guard?'body':'chest',({crest,gem,plate})=>{
  const y=guard?.6:.01,z=guard?.39:.22,s=guard?1:.55;
  for(let n=0;n<3;n++){
   plate(0,y-.13*s*n,z-.11*s,.52*s-n*.04*s,.18*s,.13*s,n===1?trim:tint);
   for(let a of sides)gem(a*.28*s,y-.14*s*n,z,.19*s,.055*s,.046*s,trim,a*.35)
  }
  crest(0,y-.075*s,z+.07*s,s,8+id)
 });
 for(const s of sides){
  const suffix=s>0?'L':'R';
  const wing=bone((guard?'arm':crab?'hand':'foreA')+suffix,({gem,plate,crest,tusk,k})=>{
   const size=guard?1:crab?.65:.41;
   k.at(mat4(guard?0:crab?0:s*.145,guard?0:crab?.04:.12,0,0,0,0,size),()=>{
    for(let n=0;n<3;n++){
     plate(s*.07,-.13*n,0,.39-.027*n,.24,.42-.017*n,tint);
     plate(s*.07,-.13*n-.036,0,.396-.027*n,.196,.425-.017*n,trim)
    }
    const count=[3,5,4,2,4,3,7,5,6,3][id];
    for(let n=0;n<count;n++){
     const a=n/(count-1),h=.32+Math.sin(a*3.14)*.31;
     gem(s*(.19+.27*a),.13+h*.28,.25-a*.56,.125,h,.115,n%2?trim:tint,-s*(.27+.59*a),-.24);
    }
    if(crab)tusk(s*.11,.12,.2,s*.24,.18,.64,.17);
    crest(s*.084,0,.406,.66,5+id)
   })
  });fans.push([s,wing])
 }
 let secondPose=false,pulse=0,phase=false,recover=2,mark=null,spread=0;
 const pivot=f.root?new T.Group():null;
 if(pivot){f.root.add(pivot);pivot.add(f.m)}
 return {parts,uniform,
  update(t,dt){
   if(mark&&!mark.tick(dt)){mark.dispose();mark=null}
   const cast=f.special?.cast,charge=cast?1-cast.left/cast.d:0;
   if(pivot){
    recover+=dt;
    const u=cast?charge:1+recover;
    if(cast)secondPose=cast.second;
    const pose=secondPose?alternate(id,u):stance(id,u);
    pivot.position.y=T.MathUtils.damp(pivot.position.y,settle(id,u),24,dt);
    for(const [j,key] of ['x','y','z'].entries()){
     pivot.rotation[key]=T.MathUtils.damp(pivot.rotation[key],pose[j],30,dt)
    }
   }
   if(!phase&&f.hp<=f.max/2){phase=true;pulse=1}
   pulse=Math.max(0,pulse-dt*1.8);
   spread=T.MathUtils.damp(spread,phase?1:0,6,dt);
   const glow=.09+spread*.25;
   material.emissive.setHex(phase?0xff9838:0x93dfff);
   material.emissiveIntensity=.035+.055*spread+.07*charge;
   uniform.beat.value=t;
   uniform.lit.value=T.MathUtils.damp(uniform.lit.value,Math.min(1.18,glow+.03*Math.sin(t*3)+charge*.82+pulse*.64),14,dt);
   uniform.gone.value=f.alive?0:Math.min(1,f.t*1.35);
   for(const [s,m] of fans){
    m.rotation.z=s*(.025*Math.sin(t*2.7+id)+.22*charge-.17*pulse+.27*spread);
    m.scale.y=1+.22*spread
   }
  },
  strike(at,dir,heavy,crit){
   const g=f.G,p=at||f.p;
   const y=at?p.y:p.y+f.D.h*.56;
   pulse=Math.max(pulse,crit?1:heavy?.76:.39);
   const n=(g.q.low?5:9)+(crit?5:heavy?3:0);
   const a=Math.atan2(dir.x,dir.z);
   for(let j=0;j<n;j++){
    const b=a+Math.PI*2*j/n,speed=(heavy?6:4)+j%3;
    g.fx.add(1,p.x,y,p.z,Math.sin(b)*speed,1.8+Math.sin(3*b)*speed,Math.cos(b)*speed,.24+.04*(j%3),crit?.19:.14,j%2?trim:0xcaf4ff,.94,-7,2,.08)
   }
  },
  impact(c){pulse=1;recover=0;if(c){mark?.dispose();mark=scar(f.G,c)}},
  dispose(){mark?.dispose();for(const m of parts){m.removeFromParent();m.geometry.dispose()}material.dispose()}
 }
}

// 直接沿用骨架的出力幀，讓武器落地時刻對齊原有判定。
export function windup(f,d){
 const [clip,t]=f.special.cast?.second?motion[f.special.k]:f.base==='wolf'?['bite',.65]:f.base==='crab'?['pinch',.84]:
  f.special.k===0||f.special.k===3?['punch',1.28]:['slam',1.17];
 f.an(clip,.12,t/d)
}
export function shock(g,c,id){
 const tint=['#ffd27f','#96f1ff','#8edfff','#ff8855','#c3e9ff','#ceacff','#ffa9ef','#ffe0a0','#90ffe2','#ffb57f'][id];
 const {x,y,z,r,a,w,ang}=c;
 if(!w&&!ang)g.fx.ring(c,r,tint,.48);
 const count=g.q.low?22:44;
 for(let j=0;j<count;j++){
  const u=(j+.5)/count,b=a+(u-.5)*(ang?ang*2:Math.PI*2),l=w?u*r:r*(.87+.13*Math.sin(7*b));
  const X=x+(w?Math.sin(a)*l+Math.cos(a)*w*(j%2?1:-1):Math.sin(b)*l);
  const Z=z+(w?Math.cos(a)*l-Math.sin(a)*w*(j%2?1:-1):Math.cos(b)*l);
  const Y=g.env.floorY(X,Z)+.14;
  g.fx.add(1,X,Y,Z,(X-x)*.18,2+j%5,(Z-z)*.18,.32+.04*(j%4),.22,tint,.96,-8,1,.18);
  if(j%3===0)g.fx.snow(new T.Vector3(X,Y,Z),3,1.8,.6,.4)
 }
 fracture(g,c,tint);
 const kick=force(Math.hypot(g.p.p.x-x,g.p.p.z-z),r);
 if(kick>0)g.shake(kick)
}

// 在骨架動畫外側疊加預備、出力和回正。碰撞與預警固定在 root。
// 只移動模型。壓肩、觸地和回彈依體型錯開，判定圈與特效時間不動。
export function settle(id,u){
 const smooth=T.MathUtils.smoothstep;
 const wolf=id===1||id===4||id===8,crab=id===2||id===6||id===9;
 const crouch=smooth(u,0,.62)*(1-smooth(u,.62,.91));
 const plant=smooth(u,.91,1.045)*(1-smooth(u,1.045,1.26));
 const rebound=smooth(u,1.16,1.29)*(1-smooth(u,1.29,1.48));
 return -(wolf?.24:crab?.10:.14)*crouch-(crab?.17:.12)*plant+.045*rebound
}
export function stance(id,u){
 const bend=T.MathUtils.smoothstep(u,0,.68),release=T.MathUtils.smoothstep(u,.68,1);
 const wind=bend-release,hit=release*(1-T.MathUtils.smoothstep(u,1,1.48));
 switch(id){
  case 0:return [.06*wind,-.67*wind+.39*hit,-.13*wind] // 壓肩橫掃
  case 1:return [.17*wind-.11*hit,0,.045*wind] // 伏身撲咬
  case 2:return [-.14*wind+.13*hit,0,0] // 鉗背拱起
  case 3:return [-.12*wind+.18*hit,.39*wind-.17*hit,.17*wind-.08*hit] // 拉鉤
  case 4:return [.08*wind,.55*wind-.33*hit,-.14*wind]
  case 5:return [-.22*wind+.27*hit,0,.06*wind]
  case 6:return [.12*wind-.09*hit,-.16*wind,.14*wind]
  case 7:return [-.18*wind+.22*hit,-.31*wind+.21*hit,.09*wind]
  case 8:return [.21*wind-.16*hit,.09*wind,-.07*wind]
  case 9:return [-.09*wind+.12*hit,.29*wind-.24*hit,-.12*wind]
  default:return [0,0,0]
 }
}

// 動作、命中時間與骨架共用。每招獨立設定蓄力與收勢的俯仰、轉腰、側傾。
const motion=[
 ['slam',1.17],['bite',.65],['charge',.78],['slam',1.17],['leap',.68],
 ['punch',1.28],['threat',.84],['punch',1.28],['growl',.92],['threat',.96]
];
const sweep=[
 [-.14,.18,-.08,.21,-.06,.02],[.12,-.54,.12,.04,.31,-.07],
 [.13,.06,-.08,-.06,0,0],[.07,-.62,-.12,-.04,.38,.12],
 [.18,0,.03,.05,0,-.04],[-.03,.34,.06,.09,-.2,-.06],
 [-.16,.05,.12,.13,0,-.09],[-.11,-.42,.1,.14,.21,-.07],
 [.1,.18,-.09,.06,-.09,.06],[-.15,.14,-.14,.12,-.1,.07]
];
export function alternate(id,u){
 const curve=T.MathUtils.smoothstep,turn=.61+.035*(id%4);
 const wind=curve(u,0,turn)*(1-curve(u,turn,1));
 const release=curve(u,turn,1)*(1-curve(u,1,1.48));
 const p=sweep[id];
 return [0,1,2].map(j=>p[j]*wind+p[j+3]*release)
}
