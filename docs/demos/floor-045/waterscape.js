// MIT · AI-assisted · R1. Read-only appearance layer. All lengths in metres.
import * as T from '../floor-041/three.module.min.js';
import {owners} from './objects.mjs';

export const watersideViews=[
 ['千花瀑霧',-280,235,-1450,-266.4,241,-1478.15],
 ['北峽疊潭',67,351,-1651,24,323,-1732],
 ['西谷河灣',-254,68,-359,-312,48,-343]
];

// Blend downstream tangents around bends. Pools damp the current towards
// their centres. Use the edited channel sections, never a baked compass bearing.
export function currents({channels,basins}){
 const segments=[];
 for(const [width,path] of channels)for(let j=1;j<path.length;j++){
  const [x,z,h]=path[j-1],[a,b,k]=path[j],len=Math.hypot(a-x,b-z);
  if(!len)continue;
  const grade=Math.max(0,(h-k)/len),reach=width*.82+6;
  segments.push({x,z,len,dx:(a-x)/len,dz:(b-z)/len,reach,
   speed:.74+Math.min(3.6,grade*6),rapid:Math.min(1,grade*1.8),
   left:Math.min(x,a)-reach,right:Math.max(x,a)+reach,
   top:Math.min(z,b)-reach,bottom:Math.max(z,b)+reach});
 }
 return (x,z)=>{
  let u=0,v=0,total=0,fast=0,calm=0;
  for(const s of segments){
   if(x<s.left||x>s.right||z<s.top||z>s.bottom)continue;
   const a=x-s.x,b=z-s.z,t=Math.min(s.len,Math.max(0,a*s.dx+b*s.dz));
   const weight=Math.max(0,1-((a-t*s.dx)**2+(b-t*s.dz)**2)/s.reach**2)**2;
   total+=weight;
   u+=s.dx*s.speed*weight;v+=s.dz*s.speed*weight;
   fast=Math.max(fast,s.rapid*weight);
  }
  for(const lake of basins){
   const d=((x-lake.x)/lake.w)**2+((z-lake.z)/lake.d)**2;
   calm=Math.max(calm,Math.min(1,(1-d)*3));
  }
  const gain=(1-calm)/Math.max(.18,total);
  // The open lakes only carry wind ripples, towards the south.
  return [u*gain,v*gain+.17*calm,fast*(1-calm),calm];
 };
}

// Two overlapping short advections prevent texture stretching at confluences.
// Filter high frequencies before reaching the overhead map.
export function riverMaterial(material,clock,detail){
 material.customProgramCacheKey=()=>'r1-current';
 material.onBeforeCompile=s=>{
  s.uniforms.uTime=clock;s.uniforms.uSurface=detail;
  s.vertexShader='attribute float shore; attribute vec4 current; varying vec4 vRun; varying vec3 vSurvey;\n'+s.vertexShader.replace('#include <begin_vertex>',
   '#include <begin_vertex>\nvRun=current; vSurvey=vec3(position.xz,shore);');
  s.fragmentShader=`
   uniform float uTime,uSurface;
   varying vec4 vRun;
   varying vec3 vSurvey;
   float wave045(vec2 p){
    float a=sin(dot(p,vec2(.73,1.56))+.84*sin(p.x*1.45-p.y*.32));
    return .5*a+.32*sin(p.y*3.1-p.x*1.6+a)+.18*sin(p.x*4.2+p.y*5.5+a*2.);
   }
  `+s.fragmentShader.replace('#include <color_fragment>',`
   #include <color_fragment>
   {
    vec2 p=vSurvey.xy;
    float bank=vSurvey.z, lake=vRun.w, white=vRun.z;
    float zoom=uSurface*(1.-smoothstep(.28,2.7,length(fwidth(p))));
    vec3 deep=mix(vec3(.009,.157,.227),vec3(.012,.088,.196),lake);
    vec3 clear=mix(vec3(.085,.315,.330),vec3(.075,.275,.355),lake);
    vec3 tint=mix(clear,deep,smoothstep(0.,mix(25.,80.,lake),bank));
    float crest=0.,edge=0.;
    if(zoom>0.){
     float t=fract(uTime*.4),b=fract(t+.5);
     vec2 vel=2.5*vRun.xy;
     vec2 scale=mix(vec2(1.),vec2(.44,.82),lake);
     float w=mix(wave045((p-t*vel)*scale),wave045((p-b*vel)*scale),abs(t*2.-1.));
     float roll=sin(bank*2.55+1.75*uTime+w*1.9);
     edge=(1.-smoothstep(.08,1.38,bank+.38*w))*.5
         +.29*smoothstep(.72,1.,roll)*(1.-smoothstep(1.,5.,bank));
     crest=smoothstep(.57,.96,w)*.48+white*(.41+.48*w);
     tint+=vec3(.027,.072,.068)*zoom*w;
    }
    diffuseColor.rgb=mix(tint,vec3(.72,.90,.92),clamp(zoom*(crest+edge),0.,.88));
    diffuseColor.a=smoothstep(-.2,.4,bank)*mix(.61,.97,smoothstep(.0,15.,bank));
   }`);
 };
}

// A falling sheet is sampled at equal time intervals. Gravity gives a
// horizontal tangent at the lip and an almost vertical tangent on entry.
export function sheetGeometry(){
 const g=new T.PlaneGeometry(1,1,1,12),p=g.attributes.position,uv=g.attributes.uv;
 for(let i=0;i<p.count;i++){
  const t=1-uv.getY(i);
  p.setY(i,.5-t*t);
  p.setZ(i,2.18*t);
 }
 g.computeVertexNormals();
 return g;
}

// Spray travels outwards from each leaf's actual impact line.
export function spray(garden,leaves,clock){
 const ids=[],samples=[],origins=[];
 let seed=4519;
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 for(const {id,impact:[x,z,h],angle,width} of leaves)for(let n=0;n<98;n++){
  const mist=n<17,t=width*(mist?(n-8)/17:rand()-.5);
  ids.push(id);
  origins.push([x+t*Math.cos(angle),h+.07,z-t*Math.sin(angle),angle]);
  samples.push(rand(),rand(),rand(),mist?1:0);
 }
 const g=new T.PlaneGeometry();
 g.setAttribute('seed045',new T.InstancedBufferAttribute(new Float32Array(samples),4));
 const mat=new T.MeshBasicMaterial({transparent:true,depthWrite:false,color:0xe1fcff});
 mat.customProgramCacheKey=()=>'r1-spindrift';
 mat.onBeforeCompile=s=>{
  s.uniforms.uFallsTime=clock;
  s.vertexShader='attribute vec4 seed045; varying vec2 vDisc; varying float vDensity; uniform float uFallsTime;\n'+
   s.vertexShader.replace('#include <project_vertex>',`
    vDisc=position.xy*2.;
    float mist=seed045.w;
    float speed=2.2+3.6*seed045.y;
    float duration=mix(2.*speed/9.81,2.9+seed045.y,mist);
    float phase=fract(seed045.x+uFallsTime/duration),age=phase*duration;
    float rise=mix(age*(speed-4.905*age),.6+age*.73,mist);
    vec3 offset=vec3((seed045.z-.5)*age,rise,age*(.49+seed045.z));
    vec4 mvPosition=modelViewMatrix*instanceMatrix*vec4(offset,1.);
    float size=mix(.085+.14*seed045.z,3.1+2.5*phase,mist);
    mvPosition.xy+=position.xy*size*vec2(1.,mix(1.45,.65,mist));
    vDensity=sin(phase*3.14159265)*mix(.87,.34,mist);
    gl_Position=projectionMatrix*mvPosition;`);
  s.fragmentShader='varying vec2 vDisc; varying float vDensity;\n'+s.fragmentShader.replace('#include <color_fragment>',`
   #include <color_fragment>
   diffuseColor.a*=vDensity*(1.-smoothstep(.02,1.,dot(vDisc,vDisc)));`);
 };
 const cloud=new T.InstancedMesh(g,mat,ids.length),m=new T.Matrix4();
 origins.forEach(([x,y,z,a],i)=>cloud.setMatrixAt(i,m.makeRotationY(a).setPosition(x,y,z)));
 cloud.name='千花瀑霧';cloud.renderOrder=2;cloud.visible=false;
 cloud.computeBoundingSphere();cloud.boundingSphere.radius+=10;
 cloud.raycast=()=>{}; // leave editing and picking on the actual channel
 garden.add(owners(cloud,'waterscape.js',ids));
 const center=cloud.boundingSphere.center;
 return eye=>{cloud.visible=!!eye&&center.distanceToSquared(eye)<440**2};
}
