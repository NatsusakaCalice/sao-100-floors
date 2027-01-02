// MIT · AI-assisted · The upper glass race crosses a separate pedestrian bridge.
import * as T from '../floor-041/three.module.min.js';
import {owners,works,contactLevel} from './objects.mjs';
import {sculpture,cascadeLight} from './cascade.js';

export function aqueduct(scene,r,flow,{part,box,beam,arc,solid}){
 const [cx,cz]=works.glass.contact,graph=r.graph;
 const {PI,sin,cos}=Math;
 const ivory=0xffefcd,sand=0xeacd9e,ink=0x355557,jade=0x29797a,
  brass=0xb08850,glint=0xffdd87,sea=0x4fc5be,pearl=0xc9fffa;
 const base=graph.get('glass').binding.level;
 const p=(x,y,z)=>[cx+x,base+y,cz+z];
 const block=(c,x,y,z,...args)=>box(c,...p(x,y,z),...args);
 const post=(c,x,y,z,w,h)=>part('post',c,...p(x,y,z),w,h,w);
 const jewel=(c,x,y,z,w,h=w)=>part('orb',c,...p(x,y,z),w,h,w);
 const waterAt=(x,z)=>contactLevel(r,graph.planar('glass',cx+x,cz+z))-base;
 const wall=[],colors=[],sheet=[],uv=[],color=new T.Color();
 function quad(a,b,c,d,tint){
  color.set(tint);
  for(const v of [a,b,c,a,c,d]){
   wall.push(...v);colors.push(color.r,color.g,color.b);
  }
 }
 // Carved limestone voussoirs, deep soffits and recessed jade spandrels.
 function span(mid,radius,rise){
  const count=mid===0?23:17;
  const at=(a,dr,z)=>p(mid+(radius+dr)*cos(a),6.7+(rise+dr)*sin(a),z);
  for(let i=0;i<count;i++){
   const a=PI*i/count,b=PI*(i+1)/count;
   const key=i===(count-1)/2;
   const ring=key?1.45:1.04,front=key?4.77:4.55;
   quad(at(a,0,-front),at(a,0,front),at(b,0,front),at(b,0,-front),i%2?0xcab68f:0xe4cda2);
   for(const s of [-1,1]){
    const z=s*front,u=at(a,.92,s*4.22),v=at(b,.92,s*4.22);
    quad(u,v,[v[0],base+14.6,v[2]],[u[0],base+14.6,u[2]],0xe0d1b6);
    quad(at(a,ring,z),at(b,ring,z),at(b,ring,s*4.2),at(a,ring,s*4.2),sand);
    quad(at(a,0,z),at(b,0,z),at(b,ring,z),at(a,ring,z),key?brass:i%2?ivory:sand);
    beam(ink,at(a,.06,z),at(b,.06,z),.19);
    beam(brass,at(a,1.02,z),at(b,1.02,z),.16);
    beam(0x977b56,at(a,.16,z),at(a,.98,z),.046);
   }
  }
  for(const z of [-3.85,0,3.85])
   arc(z===0?brass:ink,t=>at(t*PI,-.06,z),.24,count);
 }
 span(0,9.65,6.2);
 for(const s of [-1,1])span(21*s,8.75,5.1);
 for(const x of [-31,-11,11,31]){
  const outer=Math.abs(x)>20;
  const bottom=r.ground(cx+x,cz)-base-6;
  solid(cx+x,cz,outer?6.9:3.7,outer?11.8:11.1);
  // Continuous cutwaters. The plinth descends through the bed even at low tide.
  const w=outer?2.91:1.52;
  let last;
  for(const [y,f,c] of [[bottom,1,0x877d70],[.45,1,0x93897b],[.72,.93,sand],
    [1.08,.93,ivory],[1.22,.81,sand],[5.92,.81,0xe7d7be],[6.31,.95,sand],
    [6.7,1,ivory],[7,1,0xaa9a85],[7.22,.91,sand],[14.45,.91,ivory]]){
   const ring=[[-1,-4.1],[-.55,-5.5],[.55,-5.5],[1,-4.1],[1,4.1],[.55,5.5],[-.55,5.5],[-1,4.1]]
    .map(([dx,z])=>p(x+dx*f*w,y,z*f));
   if(last)for(let i=0;i<8;i++)quad(last[i],last[(i+1)%8],ring[(i+1)%8],ring[i],c);
   last=ring;
  }
  for(const s of [-1,1]){
   const z=s*4.7;
   block(ink,x,10.55,z+s*.39,2.37,7.38,.46);
   for(const dx of [-1.09,1.09])block(brass,x+dx,10.5,z+s*.65,.12,7.35,.16);
   // A stationary eight-petal rosette set in the pier, visible from either bank.
   const face=z+s*.83;
   for(let i=0;i<8;i++){
    const a=i*PI/4;
    beam(glint,p(x+.35*cos(a),11+.35*sin(a),face),p(x+1.22*cos(a),11+1.22*sin(a),face),.29);
   }
   jewel(sea,x,11,face,.93,1.21);
   for(const y of [7.4,14.02])block(sand,x,y,z,3.4,.37,1.76);
  }
 }
 // Glazed parapets and a continuous, gently descending channel. The west
 // tower raises water from the river. The east scupper returns it downstream.
 const level=x=>17.4-(x+31)*.014;
 block(ink,0,14.59,0,64,.57,9.7);
 block(ivory,0,15.03,0,64,.46,9.2);
 for(const s of [-1,1]){
  const z=4.23*s;
  for(const [y,w,c] of [[14.36,.18,brass],[15.25,.24,jade],[18.1,.21,ink],[18.35,.16,brass]])
   block(c,0,y,z,62,w,1.14);
  for(let i=0;i<16;i++){
   const x=-31+i*3.875;
   if(s>0&&i===14)continue;
   if(s<0||i!==13)block(sea,x+1.9375,16.7,z,3.875,2.68,.14,0,.32);
   block(ink,x,16.68,z,.18,2.81,.29);
   if(i%2===0){
    block(brass,x,18.42,z,.72,.34,.8);
    jewel(pearl,x,18.78,z,.43,.62);
   }
  }
 }
 // Fixed water-lily crest, with two scrolls and a faceted pendant over the key.
 for(const s of [-1,1]){
  const face=s*5.07;
  for(const side of [-1,1]){
   arc(brass,t=>p(side*(1.25+6*t),14.9+.7*sin(2*PI*t)*(1-t),face),.14,16);
   for(let k=0;k<3;k++){
    const x=side*(3.1+1.46*k);
    jewel(k%2?brass:sea,x,15.01,face,.36,.66);
   }
  }
  for(let i=-3;i<=3;i++){
   const a=i*.41,radius=2.32-.17*Math.abs(i);
   const end=p(radius*sin(a),15.1+radius*cos(a),face);
   for(const side of [-1,1]){
    const mid=p(.54*radius*sin(a)+side*.39*cos(a),15.1+.54*radius*cos(a)-side*.39*sin(a),face);
    beam(glint,p(0,15.1,face),mid,.15);
    beam(glint,mid,end,.15);
   }
   part('orb',i%2?sea:pearl,...p(.56*radius*sin(a),15.1+.56*radius*cos(a),face),.56,radius*.81,.35,
    new T.Quaternion().setFromAxisAngle(new T.Vector3(0,0,1),-a));
  }
  jewel(brass,0,14.79,face,.99,.88);
  jewel(sea,0,14.13,face,.78,1.35);
  for(const x of [-11,11]){
   post(ink,x,19.05,s*4.21,.96,1.48);
   post(glint,x,19.78,s*4.21,1.32,.24);
   jewel(pearl,x,20.7,s*4.21,1.11,1.73);
   post(jade,x,21.57,s*4.21,1.29,.23);
   jewel(brass,x,21.99,s*4.21,.42,.8);
  }
 }
 // Independent Blender structures, anchored at the springing of each roof.
 for(const x of [-31,31]){
  const tower=sculpture(x<0?'tideclock':'belvedere');
  const {position,color}=tower.attributes;
  const foot=15.68;
  post(sand,x,15.43,0,11.78,.52);
  for(let i=0;i<position.count;i++){
   const h=position.getY(i);
   wall.push(...p(x+position.getX(i),foot+4.79+(x<0&&h>7?7+(h-7)*.61:h),position.getZ(i)));
   colors.push(color.getX(i),color.getY(i),color.getZ(i));
  }
  tower.dispose();
 }
 // Intake screen, twin exposed risers and the delivery header.
 for(const x of [-30,-28]){
  const bottom=waterAt(x,9);
  post(ink,x,bottom+.18,9,2.12,1.97);
  for(let i=0;i<4;i++)post(brass,x,bottom+.16+i*.24,9,2.24,.095);
  post(jade,x,8.8,9,1.31,17.5);
  for(const y of [1.35,5,9,13,16.9])post(brass,x,y,9,1.58,.32);
  jewel(brass,x,17.61,9,1.74);
  block(jade,x,17.62,4.5,1.27,1.27,9);
  post(ink,x,17.51,0,1.6,1.3);
 }
 // Through-race, overflow sill and plunging sheet share one flow coordinate.
 // Negative age denotes the approach. After the lip, distance follows gravity.
 function ribbon(rows,width,age){
  for(let i=1;i<rows.length;i++)for(const [j,k] of [[i-1,0],[i-1,1],[i,1],[i-1,0],[i,1],[i,0]]){
   sheet.push(...rows[j][k]);uv.push(k*width,age(j));
  }
 }
 const cross=x=>[p(x,level(x),-4.2),p(x,level(x),4.2)];
 ribbon([cross(-30),cross(26.4)],8.4,i=>-7.46+7.05*i);
 block(jade,26.59,16.43,0,.49,2.54,8.6);
 block(brass,26.59,17.77,0,.64,.18,8.79);
 for(const x of [19.96,26.04])block(sea,x,16.7,4.23,1.18,2.68,.14,0,.32);
 const bottom=waterAt(23,9.6);
 const lip=(z,y,spread=0)=>[p(20.55-spread,y,z),p(25.45+spread,y,z)];
 ribbon([[p(20.55,level(20.55),4.2),p(25.45,level(25.45),4.2)],lip(7.6,16.4)],4.9,i=>(i-1)*.41);
 block(ink,23,15.89,5.7,5.62,.65,4.1);
 for(const x of [20.37,25.63])block(brass,x,16.41,5.81,.36,.78,4.09);
 ribbon(Array.from({length:25},(_,i)=>{
  const t=i/24;
  return lip(7.6+2*t,16.4+(bottom-16.96)*t*t,.39*t*t);
 }),4.9,i=>i/24);
 const surface=new T.MeshStandardMaterial({side:T.DoubleSide,roughness:.25,metalness:0});
 surface.onBeforeCompile=shader=>{
  shader.uniforms.bridgeTime=flow;
  shader.vertexShader='varying vec2 raceUV;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nraceUV=uv;');
  shader.fragmentShader=cascadeLight+'uniform float bridgeTime; varying vec2 raceUV;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
   float age=raceUV.y;
   vec3 whitewater=cascade045(raceUV.x,age,bridgeTime);
   float edge=smoothstep(.56,1.,abs(raceUV.x/2.45-1.));
   float froth=spray045(vec2(raceUV.x*3.,age*16.-bridgeTime*6.));
   if(age>.02 && (edge*edge+.32*age)*froth>.70)discard;
   diffuseColor.rgb=mix(vec3(.035,.27,.28),whitewater,smoothstep(-.28,.16,age)*.77+.23);
  `);
 };
 // A low rippled fan disperses the jet into the tailwater.
 for(let i=0;i<44;i++){
  const u=(i*17%44)/43,x=20.34+5.32*u,z=9.48+.83*sin(i*1.3);
  part('orb',i%3?0xe3f7ef:0xb1e2de,...p(x,waterAt(x,z)+.025,z),.46+.59*u,.16+.22*(1+sin(i*7)),.91+.49*sin(i*5));
 }
 function mesh(name,coords,attribute,material){
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(coords,3));
  if(attribute==='uv')g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  else g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  g.computeVertexNormals();
  const m=new T.Mesh(g,material);m.name=name;
  m.matrixAutoUpdate=false;m.matrix.copy(graph.get('glass').delta);
  owners(m,'aqueduct.js',Array(coords.length/9).fill('glass'));scene.add(m);
 }
 mesh('琉璃水橋拱券',wall,'color',new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}));
 mesh('琉璃水橋水面',sheet,'uv',surface);
}
