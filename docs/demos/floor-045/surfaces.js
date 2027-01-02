// MIT · AI-assisted · Poly Haven CC0 maps. See README.md.
import * as T from '../floor-041/three.module.min.js';

export function townSurfaces(scene,limited,invalidate){
 const files=new Map(),loader=new T.TextureLoader();
 let disposed=false;
 function load(name,color=true,sky=false){
  if(files.has(name))return files.get(name);
  const map=loader.load(new URL('./surfaces/'+name+'.jpg',import.meta.url).href,
   ()=>{if(!disposed)invalidate()});
  if(color)map.colorSpace=T.SRGBColorSpace;
  if(sky)map.mapping=T.EquirectangularReflectionMapping;
  else{
   map.wrapS=map.wrapT=T.RepeatWrapping;
   map.anisotropy=limited?2:8;
  }
  files.set(name,map);
  return map;
 }
 const afterDark={value:0};
 function stars(){
  if(files.has('night'))return files.get('night');
  const canvas=document.createElement('canvas');
  canvas.width=2048;canvas.height=1024;
  const ctx=canvas.getContext('2d'),sky=ctx.createLinearGradient(0,0,0,590);
  for(const [stop,c] of [[0,'#030717'],[.65,'#101e40'],[.84,'#304775'],[1,'#1d2b48']])sky.addColorStop(stop,c);
  ctx.fillStyle=sky;ctx.fillRect(0,0,2048,1024);
  let seed=456;
  const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  for(let i=0;i<6800;i++){
   const u=rnd(),y=i<3300?465*rnd():253+139*Math.sin(2*Math.PI*u)+(rnd()+rnd()-1)*103;
   ctx.fillStyle=i%4?'#d3ecff':'#fff3cd';
   ctx.globalAlpha=(i<3300?.9:.45)*rnd()**2;
   ctx.fillRect(2048*u,y,1+rnd(),.55+rnd());
  }
  ctx.globalAlpha=1;
  const mx=2048*(.5+Math.atan2(-89,44)/(2*Math.PI)),my=512-1024*Math.atan2(51,Math.hypot(44,89))/Math.PI;
  const halo=ctx.createRadialGradient(mx,my,8,mx,my,105);
  halo.addColorStop(0,'#d5ebff');halo.addColorStop(.12,'#afceff77');halo.addColorStop(1,'#7194ff00');
  ctx.fillStyle=halo;ctx.fillRect(mx-110,my-110,220,220);
  ctx.fillStyle='#fff8e1';ctx.beginPath();ctx.ellipse(mx,my,11,10,0,0,Math.PI*2);ctx.fill();
  const texture=new T.CanvasTexture(canvas);
  texture.mapping=T.EquirectangularReflectionMapping;texture.colorSpace=T.SRGBColorSpace;
  files.set('night',texture);
  return texture;
 }
 function sky(dusk,night=false){
  afterDark.value=night?1:dusk?.31:0;
  scene.background=night?stars():load(dusk?'wasteland':'kloofendal',true,true);
  scene.backgroundIntensity=night?.75:dusk?.85:1.05;
 }
 sky(false);

 // Store light lists per eight-metre street cell. Read the original instances
 // once, before visibility selection compacts their draw matrices.
 const lanterns=scene.getObjectByName('town.lamp');
 function lampField(mesh){
  const bins=new Map(),cell=8,radius=6.8;
  let left=Infinity,bottom=Infinity,right=-Infinity,top=-Infinity;
  for(let k=0;k<mesh.instanceMatrix.count;k++){
   const m=new T.Matrix4();
   mesh.getMatrixAt(k,m);
   const {x,y,z}=new T.Vector3(0,4.35,0).applyMatrix4(m);
   for(let i=Math.floor((x-radius)/cell);i<=Math.floor((x+radius)/cell);i++)
    for(let j=Math.floor((z-radius)/cell);j<=Math.floor((z+radius)/cell);j++){
     left=Math.min(left,i);bottom=Math.min(bottom,j);
     right=Math.max(right,i);top=Math.max(top,j);
     const key=i+','+j;
     if(!bins.has(key))bins.set(key,[]);
     bins.get(key).push(x,y,z,radius);
    }
  }
  const width=right-left+1,height=top-bottom+1;
  const records=[...bins.values()].reduce((n,a)=>n+a.length/4,0);
  const data=new Float32Array(4*width*(height+Math.ceil(records/width)));
  let offset=width*height;
  for(const [key,list] of bins){
   const [i,j]=key.split(',').map(Number);
   data.set([offset,list.length/4],4*((j-bottom)*width+i-left));
   data.set(list,4*offset);
   offset+=list.length/4;
  }
  const table=new T.DataTexture(data,width,data.length/(4*width),T.RGBAFormat,T.FloatType);
  table.needsUpdate=true;
  files.set('streetlights',table);
  return {table,grid:new T.Vector4(left,bottom,width,height)};
 }
 const field=lanterns?.count?lampField(lanterns):null;
 function lightStreet(mesh){
  const mat=Array.isArray(mesh.material)?mesh.material[0]:mesh.material;
  const previous=mat.onBeforeCompile,key=mat.customProgramCacheKey();
  mat.customProgramCacheKey=()=>key+'-street';
  mat.onBeforeCompile=shader=>{
   previous.call(mat,shader);
   Object.assign(shader.uniforms,{lamps045:{value:field.table},grid045:{value:field.grid},night045:afterDark});
   shader.fragmentShader=`
    uniform highp sampler2D lamps045;
    uniform vec4 grid045;
    uniform float night045;
   `+shader.fragmentShader.replace('#include <opaque_fragment>',`
    if(night045>0.){
     vec3 station045=cameraPosition-vViewPosition*mat3(viewMatrix);
     vec2 cell045=floor(station045.xz/8.)-grid045.xy;
     if(all(greaterThanEqual(cell045,vec2(0.)))&&all(lessThan(cell045,grid045.zw))){
      ivec2 span045=ivec2(texelFetch(lamps045,ivec2(cell045),0).rg);
      int width045=int(grid045.z);
      float energy045=0.;
      for(int k=0;k<span045.y;k++){
       int slot=span045.x+k;
       vec4 lamp=texelFetch(lamps045,ivec2(slot%width045,slot/width045),0);
       vec3 d=lamp.xyz-station045;
       float fade=(1.-smoothstep(.6,lamp.w,length(d.xz)))*(1.-smoothstep(5.,7.5,abs(d.y)));
       float incidence=max(0.,dot(normal,mat3(viewMatrix)*d));
       energy045+=fade*incidence*6./(5.+dot(d,d));
      }
      outgoingLight+=diffuseColor.rgb*vec3(1.,.53,.18)*night045*energy045*${mesh.userData.townLod==='detail'?'.52':'.78'};
     }
    }
    #include <opaque_fragment>`);
  };
 }

 // Derive UVs in metres after applying each instance's nonuniform scale.
 // Wall faces use their local horizontal axis, so courses meet across bays.
 function stone(mesh,asset,span,strength){
  const grass=asset==='leafy_grass',wall=asset==='old_stone_wall_02',road=asset==='square_cobblestone';
  const rock=asset==='mossy_rock';
  const tiled=Array.isArray(mesh.material),old=tiled?mesh.material[0]:mesh.material;
  const mat=new T.MeshStandardMaterial({
   side:old.side,vertexColors:old.vertexColors,roughness:1,
   map:load(asset+'_Diffuse'),roughnessMap:load(asset+'_Rough',false),
   normalMap:load(asset+'_nor_gl',false),normalScale:new T.Vector2(strength,strength)
  });
  mat.customProgramCacheKey=()=>asset+span;
  mat.onBeforeCompile=shader=>{
   if(grass){
    shader.uniforms.cliff045={value:load('mossy_rock_Diffuse')};
    shader.vertexShader='varying vec3 mountain045;\n'+shader.vertexShader.replace('#include <begin_vertex>',
     '#include <begin_vertex>\nmountain045=position;');
    shader.fragmentShader='uniform sampler2D cliff045; varying vec3 mountain045;\n'+shader.fragmentShader;
   }
   shader.vertexShader=shader.vertexShader.replace('#include <uv_vertex>',`
    #include <uv_vertex>
    vec3 station=position;
    #ifdef USE_INSTANCING
     station=position*vec3(length(instanceMatrix[0].xyz),
       length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz))+instanceMatrix[3].xyz;
    #endif
    vec2 metres=${grass?'true':'abs(normal.y)>.6'}?vec2(station.x,-station.z):
     (abs(normal.x)>.6?vec2(-sign(normal.x)*station.z,station.y):vec2(sign(normal.z)*station.x,station.y));
    vMapUv=metres/${span.toFixed(2)};
    vNormalMapUv=vMapUv;
    vRoughnessMapUv=vMapUv;
   `);
   shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
    vec3 grain=texture2D(map,vMapUv).rgb;
    ${grass?`vec3 p=mountain045;
     vec3 n=normalize(cross(dFdx(p),dFdy(p)));
     vec3 ridge=texture2D(cliff045,vec2(p.x+.41*p.z,p.y+.28*p.z)/39.).rgb;
     vec3 rock=texture2D(cliff045,vec2(p.z+.34*p.x,p.y-.17*p.x)/11.).rgb;
     float exposure=smoothstep(.015,.18,1.-abs(n.y)+ridge.g*.23)*smoothstep(218.,292.,p.y);
     vec3 strata=mix(rock,ridge,.54);
     grain=mix(grain,vec3(.63,.32,.21)*(.67+strata.g),exposure);
     diffuseColor.rgb*=mix(vec3(1.),vec3(1.3,1.04,1.41)*(.48+2.5*strata),exposure);
     diffuseColor.rgb*=mix(vec3(1.),vec3(.65+ridge.r*1.7),smoothstep(214.,277.,p.y));`:''}
    diffuseColor.rgb*=mix(vec3(1.),grain*${rock?'vec3(1.4,1.65,1.9)':grass?'vec3(1.65,3.2,4.8)':wall?'vec3(3.45,4.15,5.15)':road?'vec3(2.05,2.2,2.45)':'vec3(3.1,4.1,5.7)'},${grass?'.65':'.92'});
   `);
  };
  if(old.map?.isDataTexture)old.map.dispose();
  old.dispose();mesh.material=tiled?[mat]:mat;
 }
 // Material Maker atlas. Classify authored colors before instance tinting.
 // The same tile ID is used for all corners of each flat-painted face.
 function canal(mesh,kind){
  const mat=mesh.material,previous=mat.onBeforeCompile,key=mat.customProgramCacheKey();
  const hasUV=!!mesh.geometry.attributes.uv;
  const paint=load('canal_color'),details=load('canal_detail',false);
  mat.customProgramCacheKey=()=>key+'-canal-'+kind+hasUV;
  mat.onBeforeCompile=shader=>{
   previous.call(mat,shader);
   shader.uniforms.paint045={value:paint};
   shader.uniforms.detail045={value:details};
   const house=kind==='house';
   if(house)shader.uniforms.ashlar045={value:load('old_stone_wall_02_Diffuse')};
   const varying='varying vec3 tile045;\n'+(house?'varying vec3 course045;\n':'');
   const choose={
    house:`vec3 pigment=color.rgb;
     float id=0.;
     if(min(distance(pigment,vec3(.16,.56,.62)),distance(pigment,vec3(.07,.32,.39)))<.015)id=5.;
     else if(pigment.r>.39&&pigment.r<.57&&pigment.g<.19)id=4.;
     else if(pigment.r>.68&&pigment.g<.51&&pigment.b<.19)id=2.;
     else if(pigment.r<.11&&pigment.b>.14)id=2.;
     else if(pigment.r<.49&&pigment.b<.14&&pigment.r>pigment.g)id=3.;
     else if(distance(pigment,vec3(.63,.5,.36))<.01||distance(pigment,vec3(.87,.75,.56))<.01||
       distance(pigment,vec3(.72,.69,.59))<.01||distance(pigment,vec3(.86,.82,.69))<.01)id=1.;`,
    lamp:'float id=color.r>.8?5.:2.;',
    quay:'float id=6.;',
    pavement:'float id=7.;'
   }[kind];
   const coords=kind==='pavement'||kind==='quay'?'vMapUv':hasUV?'uv':house?
    '(abs(normal.y)>.6?position.xz:(abs(normal.x)>.6?position.zy:position.xy))/2.5':'vMapUv';
   shader.vertexShader=varying+shader.vertexShader.replace('#include <begin_vertex>',`
    #include <begin_vertex>
    ${choose}
    ${house?`float stone=min(distance(pigment,vec3(.63,.5,.36)),distance(pigment,vec3(.72,.69,.59)));
    course045=vec3(abs(normal.x)>.6?position.z:position.x,position.y,1.-step(.01,stone));`:''}
    vec2 grainUV=${coords};
    if(id==3.&&abs(normal.y)<.6)grainUV=grainUV.yx;
    tile045=vec3(grainUV,id);`);
   shader.fragmentShader=varying+(house?'uniform sampler2D ashlar045;\n':'')+'uniform sampler2D paint045,detail045;\n'+shader.fragmentShader
    .replace('#include <color_fragment>',`
     #include <color_fragment>
     float role=floor(tile045.z+.5);
     vec2 dim=vec2(2176.,1088.);
     // PIL lays the first row at the top. Three uploads JPEG with flipY.
     vec2 tile=(vec2(mod(role,4.),1.-floor(role/4.))*544.+16.+fract(tile045.xy)*512.)/dim;
     vec2 du=dFdx(tile045.xy),dv=dFdy(tile045.xy);
     vec2 dx=du*512./dim,dy=dv*512./dim;
     vec3 grain045=textureGrad(paint045,tile,dx,dy).rgb;
     vec3 pbr045=textureGrad(detail045,tile,dx,dy).rgb;
     float detailWeight=1.-smoothstep(.022,.11,max(length(du),length(dv)));
     vec3 base045=diffuseColor.rgb;
     if(role==2.)diffuseColor.rgb=mix(base045,grain045,.44*detailWeight);
     else{
      float gain=role==0.?2.12:role==1.?2.55:role==3.?6.:role==4.?5.:3.;
      vec3 tint=clamp(grain045*gain,vec3(.45),vec3(1.48));
      diffuseColor.rgb*=mix(vec3(1.),tint,detailWeight*(role>=5.?.18:role==1.?.19:role==3.?.25:.24));
     }
     ${house?`vec3 block=texture2D(ashlar045,course045.xy/4.).rgb;
      float footing=course045.z*(1.-smoothstep(3.9,4.4,course045.y));
      diffuseColor.rgb*=mix(vec3(1.),block*vec3(3.45,4.15,5.15),footing*.64);
      diffuseColor.rgb*=1.-.22*footing*(1.-smoothstep(.08,.95,course045.y));`:''}`)
    .replace('#include <roughnessmap_fragment>',`
     #include <roughnessmap_fragment>
     roughnessFactor=mix(roughnessFactor,max(.13,pbr045.b),detailWeight*(role>=6.?.38:.9));`)
    .replace('#include <metalnessmap_fragment>',`
     #include <metalnessmap_fragment>
     if(role==2.)metalnessFactor=mix(.18,.52,pbr045.b);`)
    .replace('#include <normal_fragment_maps>',`
     #include <normal_fragment_maps>
     vec3 ex=dFdx(-vViewPosition),ey=dFdy(-vViewPosition);
     vec3 tx=cross(ey,normal),ty=cross(normal,ex);
     vec3 T045=tx*du.x+ty*dv.x,B045=tx*du.y+ty*dv.y;
     float inv=inversesqrt(max(1.e-15,max(dot(T045,T045),dot(B045,B045))));
     vec2 slope=(pbr045.rg*2.-1.)*detailWeight*(role==5.?.025:role>=6.?.11:.16);
     normal=normalize(normal+inv*(T045*slope.x+B045*slope.y));`);
  };
 }
 // Warm light is attached to authored glass, independent of instance tint.
 // The far facade keeps a filtered fenestration pattern at the same storey height.
 function illuminate(mesh,kind){
  const mat=mesh.material,previous=mat.onBeforeCompile,key=mat.customProgramCacheKey();
  mat.customProgramCacheKey=()=>key+'-town-'+kind;
  mat.onBeforeCompile=shader=>{
   previous.call(mat,shader);
   shader.uniforms.afterDark=afterDark;
   const varying='varying vec3 lights045;\n';
   const body={
    house:`float pane=1.-step(.015,min(distance(color.rgb,vec3(.16,.56,.62)),distance(color.rgb,vec3(.07,.32,.39))));
     float bay045=abs(normal.x)>.5?position.z:position.x;
     lights045=vec3(pane,instanceMatrix[3].x*.71+instanceMatrix[3].z*.13+floor((bay045+1.5)/3.)*3.41,position.y/4.5);`,
    shell:`float u=abs(normal.x)>.5?position.z:position.x;
     lights045=vec3((u+.5)*3.,(position.y+.5)*length(instanceMatrix[1].xyz)/4.5,
       abs(normal.y)>.5?-9999.:instanceMatrix[3].x*.71+instanceMatrix[3].z*.13);`,
    lamp:'lights045=vec3(step(.8,color.r)*step(.73,color.g),0.,0.);',
    bridge:`float glass045=min(distance(instanceColor,vec3(1.,.896,.468)),distance(instanceColor,vec3(.584,1.,.956)));
     lights045=vec3(1.-step(.012,glass045),0.,0.);`,
    clock:'lights045=vec3(1.-step(.01,distance(color.rgb,vec3(.88,.78,.60))),0.,0.);'
   }[kind];
   shader.vertexShader=varying+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n'+body);
   const glow=kind==='shell'?`
    vec2 box045=abs(fract(lights045.xy)-.5);
    vec2 aa045=min(vec2(.5),max(vec2(.025),fwidth(lights045.xy)*.55));
    vec2 sill045=1.-smoothstep(vec2(.19,.24)-aa045,vec2(.19,.24)+aa045,box045);
    float pane045=lights045.z< -9900.?0.:sill045.x*sill045.y;
    outgoingLight*=1.-.62*pane045;
    float seed045=lights045.z+floor(lights045.y)*2.17;
   `:`float pane045=lights045.x;
    float seed045=lights045.y+floor(lights045.z)*2.17;`;
   shader.fragmentShader=varying+'uniform float afterDark;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',glow+`
    ${mesh.userData.anchors?`
     vec3 ray045=reflect(-normalize(vViewPosition),normal);
     float sky045=smoothstep(-.14,.38,inverseTransformDirection(ray045,viewMatrix).y);
     vec3 glass045=mix(vec3(.019,.072,.086),vec3(.29,.56,.65),sky045);
     outgoingLight=mix(outgoingLight,glass045*(1.-.92*afterDark),pane045*.91);`:''}
    float warmth045=fract(sin(floor(seed045*4.+.5))*4375.);
    float level045=${kind==='lamp'||kind==='bridge'?'2.5':kind==='clock'?'1.35':'(warmth045<.24?.025:.54+warmth045*.54)'};
    ${kind==='house'?`level045*=.48+.52*smoothstep(.08,.66,fract(lights045.z));`:''}
    outgoingLight+=vec3(1.,.41+.14*warmth045,.12)*pane045*level045*afterDark;
    #include <opaque_fragment>`);
  };
 }
 scene.traverse(mesh=>{
  if(!mesh.isMesh||!mesh.userData.owners)return;
  const source=mesh.userData.owners.source;
  if(mesh.name==='town.paving'||source==='terraces.js'&&mesh.name==='deck')stone(mesh,'rectangular_paving',2,.72);
  if(source==='terraces.js'&&mesh.name.startsWith('crag'))stone(mesh,'mossy_rock',3,.84);
  if(mesh.name==='路面與橋面')stone(mesh,'square_cobblestone',3.6,.86);
  if(mesh.name==='地形與河床')stone(mesh,'leafy_grass',3.5,.45);
  if(['琉璃水橋拱券','橋下石券','石岸與壓頂'].includes(mesh.name)||
     ['stone','bearing'].includes(mesh.name)&&source==='terraces.js'||mesh.userData.townFoundation)
   stone(mesh,'old_stone_wall_02',3.1,.85);
  if(mesh.material.transparent)return;
  if(source==='town-buildings.js'&&mesh.userData.townLod==='detail'){
   canal(mesh,'house');illuminate(mesh,'house');
   if(field)lightStreet(mesh);
  }
  if(mesh.name==='town.paving')canal(mesh,'pavement');
  if(mesh.name==='石岸與壓頂')canal(mesh,'quay');
  if(field&&['town.paving','路面與橋面','地形與河床','石岸與壓頂'].includes(mesh.name))lightStreet(mesh);
  if(mesh.userData.townLod==='shell'&&mesh.geometry.type==='BoxGeometry')illuminate(mesh,'shell');
  if(mesh.name==='town.lamp'){canal(mesh,'lamp');illuminate(mesh,'lamp')}
  if(mesh.instanceColor&&['city.js','relief.js'].includes(source)&&
     ['SphereGeometry','CylinderGeometry'].includes(mesh.geometry.type))illuminate(mesh,'bridge');
  if(mesh.name==='琉璃水橋拱券')illuminate(mesh,'clock');
  mesh.receiveShadow=true;
  mesh.castShadow=mesh.name==='琉璃水橋拱券'||mesh.name==='橋下石券'||
   mesh.userData.townLod==='detail'||mesh.userData.townLod==='forest'||
   source==='town-dressing.js'&&!mesh.userData.townLod&&mesh.name!=='town.paving'||
   source==='town-portal.js'||source==='terraces.js'&&!['pool','veil','lily'].includes(mesh.name);
 });
 return {sky,dispose(){disposed=true;for(const map of files.values())map.dispose()}};
}
