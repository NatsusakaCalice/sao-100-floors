// MIT · AI-assisted · Floor 045 scale study
import {mount,quiet} from './interface.js';
import * as T from '../floor-041/three.module.min.js';
import {meadow} from './understory.js';
import {buildGardens} from './gardens.js';
import {buildMarket} from './market.js';
import * as original from './map.mjs';
import {createRelief,loops,names,stops} from './relief.mjs';
import {arrivals,target,flyToWork} from './objects.mjs';
import {fieldViews as defaultViews} from './wilds.js';
import {watersideViews} from './waterscape.js';
import {views} from './terraces.js';
import {surveyVisibility} from './visibility.js';
import {townSurfaces} from './surfaces.js';
import {buildRelief} from './relief.js';
const {arrivalTilt,plateau,R,eye,roofY,lakes,waterColors,clearBlocks,clamp}=original;
const survey=new URLSearchParams(location.search).get('view')==='r1';
const model=survey?createRelief():original;
const places=survey?model.places:original.places;
const {waterLevelAt,roads,branches,trunks,landingNear,canWalk,height,ground,walk}=model;
document.body.toggleAttribute('data-survey',survey);
import {createRays} from './rays.js';
import {createAincradCinemaPipeline} from './cinema.js';
import {buildWorks} from './waterworks.js';
import {build} from './landscape.js';

const $=id=>document.getElementById(id);
const scene=new T.Scene();
const renderer=new T.WebGLRenderer({antialias:true,alpha:false});
const canvas=renderer.domElement;
document.body.append(canvas);
canvas.tabIndex=0;
let photo=false,tap=null,nextFrame=0;
// Presets are session-local. Clamp allocation sizes independently of the requested tier.
const coarse=matchMedia('(pointer:coarse)').matches;
const limited=coarse||navigator.deviceMemory<=4;
const caps=renderer.capabilities;
const side=Math.min(caps.maxTextureSize,renderer.getContext().getParameter(renderer.getContext().MAX_RENDERBUFFER_SIZE));
const tiers={
 density:['解析度上限',[.8,1,1.5,2,3],'×'],
 range:['遠景細節',[.55,.8,1,1.8,3],'×'],
 trees:['植被距離',[.55,.8,1,1.8,3],'×'],
 shadow:['陰影',[512,1024,2048,4096,8192],' px'],
 aa:['抗鋸齒',['關閉','FXAA','MSAA 2×','MSAA 4×','MSAA 最大']],
 water:['水面',['基礎','折射','折射＋SSR','加平面反射','高精度反射']],
 ao:['接觸陰影',['關閉','低','中','高','極高']],
 shafts:['體積光',['關閉','簡易','高','極高']]
};
const quality={density:2,range:2,trees:2,shadow:2,aa:2,water:2,ao:2,shafts:1};
const setting=k=>tiers[k][1][quality[k]];
function pixelRatio(){
 const pixels=limited?4194304:9437184;
 return Math.min(devicePixelRatio,setting('density'),side/Math.max(innerWidth,innerHeight),
  Math.sqrt(pixels/(innerWidth*innerHeight)));
}
renderer.setPixelRatio(pixelRatio());
const sun=new T.DirectionalLight(0xffedd0,2.15);
scene.background=new T.Color(0xc9e3eb);
const skyLight=new T.HemisphereLight(0xe4f3ff,0xc3ada0,1.55);
scene.add(skyLight,sun);
const ceiling=survey?buildRelief(scene,model):build(scene);
if(survey)surveyVisibility(scene,()=>({height:canvas.height,range:setting('range'),trees:setting('trees')}));
const fieldViews=survey?model.fieldViews:defaultViews;
const atlas=new T.OrthographicCamera(-1,1,1,-1,1,20000);
const pov=new T.PerspectiveCamera(63,1,.095,8000);
const fog=new T.FogExp2(0xd1e4e7,.00042);
const cursor=new T.Vector3(),center=new T.Vector3(0,55,0);
const keys=new Set(),stick=new T.Vector2(),fingers=new Map();
let mode='map',yaw=0,tilt=0,zoom=1,span=1,place=0,fast=false,rise=0;
let refreshHud=true,named=true,gridOn=false,spacing=100,frames=0,elapsed=0,last=performance.now();
const market=survey?{base:{},detail:{}}:buildMarket(scene);
const gardens=survey?{update(){}}:buildGardens(scene);
// Underground, walls and vault fully occlude distant districts. Keep
// the exterior active whenever the opening can enter the field of view.
const undergrowth=survey?()=>{}:meadow(scene);
const outside=scene.children.filter(o=>o.isMesh||o.isGroup);
const works=survey?{update(){},dispose(){}}:buildWorks(scene);
let enclosed=false;
const hidden=[];
function enclosure(active){
 if(active===enclosed)return;
 enclosed=active;
 if(!active){
  for(const o of hidden)o.visible=true;
  hidden.length=0;
 }else for(const o of outside)if(o!==ceiling&&o.visible){hidden.push(o);o.visible=false}
}
// Build instance selection before attaching local shadow casters.
const surfaces=survey?townSurfaces(scene,limited,()=>invalidate()):null;
let casters=false;
scene.traverse(o=>{if(o.isMesh&&o.castShadow)casters=true});
renderer.shadowMap.enabled=!survey||casters;
renderer.shadowMap.type=T.PCFSoftShadowMap;
renderer.toneMapping=T.ACESFilmicToneMapping;
const cinema=createAincradCinemaPipeline(renderer,pov);
if(!cinema)throw new Error('WebGL2 required for F045');
renderer.info.autoReset=false;
// Linear HDR sky and workshop window cards. Use one prefiltered probe for
// specular response, varying the intensity between outside and underground.
function skyProbe(){
 const w=256,h=128,data=new Float32Array(w*h*4);
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){
  const u=i/w,v=j/h,Y=Math.sin((v-.5)*Math.PI);
  const sky=Math.max(0,Y),horizon=Math.exp(-Math.abs(Y)*5);
  const sun=14*Math.exp(-((u-.57)**2+(v-.75)**2)*940);
  const panel=v>.52&&v<.73&&i%32<5?1.9:0;
  data.set([.15+.25*sky+.52*horizon+sun+panel,.13+.48*sky+.58*horizon+.85*sun+panel,.1+.76*sky+.6*horizon+.65*sun+.88*panel,1],4*(j*w+i));
 }
 const source=new T.DataTexture(data,w,h,T.RGBAFormat,T.FloatType);
 source.mapping=T.EquirectangularReflectionMapping;source.needsUpdate=true;
 const pmrem=new T.PMREMGenerator(renderer),target=pmrem.fromEquirectangular(source);
 source.dispose();pmrem.dispose();return target;
}
const probe=skyProbe();
scene.environment=probe.texture;scene.environmentIntensity=.36;
renderer.shadowMap.autoUpdate=false;
sun.position.set(616,339,-1292);
sun.target.position.set(550,215,-1335);
scene.add(sun.target);
sun.castShadow=renderer.shadowMap.enabled;
sun.shadow.mapSize.set(2048,2048);
Object.assign(sun.shadow.camera,{left:-113,right:113,bottom:-113,top:113,near:1,far:315});
sun.shadow.normalBias=.045;
sun.shadow.bias=-.0002;
$('district').onclick=()=>land(0);
$('variant').textContent=plateau?'花槽村 105 m':'花槽村 85 m';
$('variant').onclick=()=>{
 const url=new URL(location.href);
 url.searchParams.set('village',plateau?'low':'high');url.hash='map';location.assign(url);
};
const grid=new T.Group();
scene.add(grid);
function updateGrid(step){
 if(spacing===step&&grid.children.length)return;
 spacing=step;
 for(const m of [...grid.children]){m.geometry.dispose();m.material.dispose();grid.remove(m)}
 const pts=[];
 for(let a=-Math.floor((R-1)/step)*step;a<R;a+=step){
  const b=Math.sqrt(R*R-a*a);
  pts.push(a,275,-b,a,275,b,-b,275,a,b,275,a);
 }
 const geo=new T.BufferGeometry();
 geo.setAttribute('position',new T.Float32BufferAttribute(pts,3));
 grid.add(new T.LineSegments(geo,new T.LineBasicMaterial({color:0x112f3f,transparent:true,opacity:.42,depthTest:false})));
}
let cachedMap, dusk=false, night=false, shadowsDirty=true, alternate=null;
export function invalidate(){shadowsDirty=true;cachedMap=null}
export function setView(view){
 stop();alternate=view;cachedMap=null;
 scene.fog=view||mode==='map'?null:fog;
 grid.visible=!view&&gridOn&&mode==='map';
 if(!view&&mode==='walk'&&!canWalk(cursor.x,cursor.z))spawn(place);
 return mode==='map'?null:pov;
}
export function walkFrom(x,z,angle){
 land(0);
 if(canWalk(x,z)){
  cursor.set(x,height(x,z)+eye,z);
  yaw=angle;tilt=0;
 }
}
export {scene,canvas,market,model};
$('dusk').onclick=()=>{
 [dusk,night]=[!dusk&&!night,survey&&dusk];
 if(survey){
  $('dusk').textContent=night?'白天':dusk?'夜景':'黃昏';
  $('dusk').dataset.period=night?'night':dusk?'dusk':'day';
  $('dusk').title='切換至'+$('dusk').textContent;
 }
 $('dusk').ariaPressed=String(dusk);
 if(surfaces)surfaces.sky(dusk,night);
 else scene.background.setHex(dusk?0xe7b296:0xc9e3eb);
 skyLight.color.setHex(night?0x87acff:dusk?0x9cb5f0:0xe4f3ff);
 skyLight.groundColor.setHex(night?0x586590:0xc3ada0);
 sun.color.setHex(night?0x94bbff:dusk?0xffb278:0xffedd0);
 sun.position.copy(sun.target.position).add(night?new T.Vector3(44,51,-89):new T.Vector3(66,dusk?50:124,43));
 fog.color.setHex(night?0x263659:dusk?0xd5a99c:0xd1e4e7);
 shadowsDirty=true;
 cachedMap=null;
};
function resize(){
 cachedMap=null;
 const w=innerWidth,h=innerHeight;
 if(renderer.getPixelRatio()!==pixelRatio())renderer.setPixelRatio(pixelRatio());
 renderer.setSize(w,h);report();alternate?.resize();pov.aspect=w/h;pov.fov=w<h?75:63;pov.updateProjectionMatrix();
 span=R*2/Math.min(w*.91,h*.79)/zoom;
 Object.assign(atlas,{left:-w*span/2,right:w*span/2,top:h*span/2,bottom:-h*span/2});
 atlas.updateProjectionMatrix();
 const step=span>3.4?500:span>.57?100:10;
 if(gridOn)updateGrid(step);
 const length=[10,20,50,100,200,500,1000,2000].find(n=>n/span>=58)||2000;
 $('scale').style.width=length/span+'px';$('scale').textContent=length>=1000?length/1000+' km':length+' m';
 $('grid').textContent=gridOn?'格線 '+step+' m':'格線';
}
function setZoom(v){zoom=clamp(v,1,105);resize()}
let town=false;
const routes=document.createElementNS('http://www.w3.org/2000/svg','svg');
routes.id='townRoutes';
routes.setAttribute('aria-hidden','true');
$('labels').before(routes);
function trace(rows,color,alpha){
 return rows.map(([a,b,c,d,w])=>`<path d="M${a} ${b}L${c} ${d}" stroke="${color}" stroke-opacity="${alpha}" stroke-width="${Math.max(w,10)}"/>`).join('');
}
function flowMarks(rows){
 return rows.map(([x,z,u,v,w])=>{
  const length=Math.hypot(u-x,v-z);
  if(length<85)return '';
  const a=(x+u)/2,b=(z+v)/2;
  if(lakes.some(([cx,cz,rx,rz])=>((a-cx)/rx)**2+((b-cz)/rz)**2<1))return '';
  const angle=Math.atan2(v-z,u-x)*180/Math.PI;
  return `<path transform="translate(${a} ${b}) rotate(${angle})" d="M-6 -5L4 0 -6 5" stroke="#103d65" stroke-width="3.5" stroke-linejoin="round"/><path transform="translate(${a} ${b}) rotate(${angle})" d="M-6 -5L4 0 -6 5" stroke="white" stroke-width="1.8"/>`;
 }).join('');
}
routes.innerHTML=`<defs><clipPath id="floorRim"><circle r="${R}"/></clipPath></defs><g clip-path="url(#floorRim)">`
 +trace(branches,waterColors.branch,.93)+trace(trunks,waterColors.main,.9)
 +lakes.map(([x,z,w,d])=>`<ellipse cx="${x}" cy="${z}" rx="${w}" ry="${d}" fill="${waterColors.main}"/>`).join('')
 +(survey?trace(model.gardenWater.mapRows,'#036f91',1)+flowMarks(model.gardenWater.mapRows):'')
 +flowMarks([...branches,...trunks])+trace(survey?[...roads,...ceiling.userData.streets]:roads,'#ffdd8c',.74)+'</g>';
function cityView(active){
 town=active;
 $('town').ariaPressed=String(active);
 routes.style.display=active?'block':'none';
 $('hint').textContent=active?'深藍主河與湖 · 淺藍支渠 · 白箭頭順流 · 金色道路':'拖曳平移 · 滾輪縮放 · 點地名落地';
}
$('town').onclick=()=>{
 if(town){resetMap();return}
 cityView(true);
 if(survey){
  center.set(innerWidth<600?180:0,110,-1010);
  setZoom(R*2/Math.min(innerWidth*.91,innerHeight*.79)*Math.min(innerWidth/2180,innerHeight/2140));
  return;
 }
 center.set(-70,70,-1040);
 setZoom(R*2/Math.min(innerWidth*.91,innerHeight*.79)*Math.min(innerWidth/2800,innerHeight/1720));
};
function resetMap(){cityView(false);center.set(0,55,0);setZoom(1)}
let travelled=0;
function spawn(index){
 travelled=0;
 place=index;
 refreshHud=true;
 const [,x,z,angle]=places[index];
 cursor.set(x,height(x,z)+eye,z);
 yaw=angle;tilt=arrivalTilt(index);
 if(survey){
  const look=arrivals[index+1]?target(model,arrivals[index+1]):{9:[-1622,239,-1119],12:[450,16,1095],14:[0,9,2798],27:[-843,13,1538],0:[420,226,-1473],1:[320,183,-1005],3:[-280,249,-1520],34:[-622,63,-439],15:[-993,103,-926],16:[-993,100,-926],17:[-15,225,-1350]}[index];
  const owner={0:'plaza',1:'market',9:'lodge',12:'lake',14:'rim',17:'harbour',27:'ferry',34:'well'}[index];
  if(look){const [u,h,v]=owner?model.graph.map(owner,...look):look;yaw=Math.atan2(x-u,z-v);tilt=Math.atan2(h-cursor.y,Math.hypot(x-u,z-v))}
 }
}
function stop(){
 keys.clear();fingers.clear();stick.set(0,0);rise=0;
 $('pad').firstElementChild.style.transform='';
}
function switchMode(next,teleport=false){

 stop();
 cachedMap=null;
 if(next==='walk'){
  if(!teleport&&mode==='fly'){
   const spot=landingNear(cursor.x,cursor.z);
   if(!spot)return;
   const [x,z]=spot;
   cursor.set(x,height(x,z)+eye,z);
   tilt=clamp(tilt,-.35,.35);travelled=0;refreshHud=true;
  }else if(teleport||mode!=='walk')spawn(place);
 }
 if(next==='fly'){
  if(mode==='map')cursor.set(center.x,Math.max(215,ground(center.x,center.z)+42),center.z);
  else if(mode==='walk')cursor.y=Math.max(cursor.y+65,ground(cursor.x,cursor.z)+8);
  yaw=0;tilt=-.55;
  if(survey&&mode==='map'){cursor.set(1020,825,1690);yaw=.38;tilt=-.44}
  if(mode==="walk"&&Math.hypot(cursor.x-160,cursor.z+1790)<25){
   cursor.y+=100; yaw=Math.atan2(cursor.x-10,cursor.z+1710);tilt=-.94;
  }
  if(Math.hypot(cursor.x,cursor.z)<165){
   cursor.set(0,(roofY+ground(0,0))/2,1080);tilt=0;
  }
 }
 if(next==='map')resetMap();
 document.body.classList.remove(mode);mode=next;document.body.classList.add(mode);
 grid.visible=gridOn&&mode==='map';ceiling.visible=mode!=='map';
 // Preserve near-field walking detail and give distant R1 surfaces more depth precision.
 if(survey)pov.near=mode==='walk' ? .16 : .5;
 pov.far=mode==='walk'?2700:8000;
 pov.updateProjectionMatrix();
 fog.density=mode==='walk'?.00083:.00042;
 scene.fog=mode==='map'?null:fog;
 for(const b of document.querySelectorAll('[data-mode]'))b.ariaPressed=String(b.dataset.mode===mode);
 $('hint').textContent=mode==='map'?'拖曳平移 · 滾輪縮放 · 點地名落地':mode==='fly'?'WASD 移動 · Q / E 升降 · 拖曳轉向':'WASD 移動 · Shift 慢跑 · 拖曳轉向';
 $('speed').textContent=mode==='fly'?'高速':'慢跑';
 $('speed').ariaPressed='false';fast=false;
 $('town').hidden=$('grid').hidden=mode!=='map';
 if(mode!=='map')routes.style.display='none';
 $('reset').textContent=mode==='map'?'歸位':'返回';
}
function land(i){
 place=i;
 if($('dest').open)$('dest').close();
 switchMode('walk',true);
}
let selected=-1,station=0;
$('surveyMode').onclick=()=>{
 const url=new URL(location.href);
 if(survey)url.searchParams.delete('view');else url.searchParams.set('view','r1');
 url.hash='map';location.assign(url);
};
// Elevated inspection points take in both the waterfall and its river junctions.
const lakeFly=survey?['南湖回望',...model.graph.map('lake',479,30,1162),...model.graph.map('lake',450,19,1095)]:null;
const waterTour=[
 ['北源取水口',-20,383,-1760,-32,314,-1655],
 ['花冠俯瞰',-299,377,-1452,-280,261,-1520],
 ['千花瀑布全景',-280,276,-1376,-280,260,-1520],
 ['湖上花雨',-213,236,-1479,-280,247,-1520],
 ['西谷排水口',82,263,-1368,11,220,-1408],
 ...watersideViews
];
export function waterView([name,x,y,z,u,h,v]){
 stop();
 if($('dest').open)$('dest').close();
 switchMode('fly');cursor.set(x,y,z);
 yaw=Math.atan2(x-u,z-v);tilt=Math.atan2(h-y,Math.hypot(x-u,z-v));
}
const merchantStops=survey?new Map([
 ['#courtyard',['東坊內街',421,-734,418,model.height(421,-734)+4,-721]],
 ['#pottery',['陶器鋪',325,-951,333,model.height(325,-951)+2.36,-953]],
 ['#bookshop',['書鋪',315,-951,307,model.height(315,-951)+2.36,-949]],
 ['#backlane',['商街後巷',353,-957,347,model.height(353,-957)+3.2,-951]]
]):new Map();
function gardenStop([name,x,z,u,h,v]){
 stop();
 if($('dest').open)$('dest').close();
 switchMode('walk',true);
 cursor.set(x,height(x,z)+eye,z);
 yaw=Math.atan2(x-u,z-v);tilt=Math.atan2(h-cursor.y,Math.hypot(x-u,z-v));
}
if(survey){
 const stage=document.createElement('button');
 stage.id='stage';stage.textContent='水位・低';stage.ariaPressed='false';
 stage.title='切換西谷與南湖水位';
 $('dusk').before(stage);
 stage.onclick=()=>{
  stop();
  model.setHigh(!model.high);
  stage.ariaPressed=String(model.high);
  stage.textContent=model.high?'水位・高':'水位・低';
  const bank=mode==='walk'&&model.bankFor(cursor.x,cursor.z);
  if(bank){
   const [x,z]=bank;
   cursor.set(x,height(x,z)+eye,z);
   yaw=x< -810?-Math.PI/2:Math.PI/2;tilt=-.1;
  }
  cachedMap=null;refreshHud=true;stillKey='';
 };
 const field=document.createElement('details');
 field.id='field';
 const heading=document.createElement('summary');heading.textContent='野外與南湖';field.append(heading);
 const note=document.createElement('p');
 note.textContent='低水可走舊石堤。高水請走北側高橋或西崖高徑。在堤上切換至高水會回到近岸。';
 const menu=document.createElement('div');
 field.append(note,menu);
 for(const view of [lakeFly,...fieldViews]){
  const button=document.createElement('button');button.textContent=view[0];
  button.onclick=()=>view===lakeFly?waterView(view):gardenStop(view);
  menu.append(button);
 }
 field.open=location.hash==='#lake';
 $('list').before(field);
}
if(survey){
 for(const view of [...views,...merchantStops.values()]){
  const row=document.createElement('button');
  row.textContent=view[0];row.onclick=()=>gardenStop(view);$('list').append(row);
 }
 $('surveyMode').textContent='原場景';
 $('variant').hidden=true;
 $('district').textContent='七環選線';
 $('district').onclick=()=>{stop();$('dest').showModal()};
 $('dest').querySelector('h2').textContent='選線後按「沿線」逐站試走';
 const choices=document.createElement('div');choices.id='loops';
 $('field').after(choices);
 const next=document.createElement('button');
 next.id='station';next.hidden=true;$('jump').before(next);
 next.onclick=()=>{
  const path=loops[selected],count=stops[selected].length;
  const stopIndex=station++%count,i=stops[selected][stopIndex];
  const [x,z]=path[i],[u,v]=path[i+1];
  switchMode('walk',true);cursor.set(x,height(x,z)+eye,z);
  yaw=Math.atan2(x-u,z-v);tilt=-.15;
  next.textContent='沿線 '+(stopIndex+1)+' / '+count;
 };
 names.forEach((name,i)=>{
  const b=document.createElement('button');b.textContent=(i+1)+' '+name;choices.append(b);
  b.onclick=()=>{
   selected=i;station=0;next.hidden=false;next.textContent='沿線 · '+name;
   for(const [j,o] of ceiling.userData.focus.children.entries())o.visible=j===i;
   for(const button of choices.children)button.ariaPressed=String(button===b);
   $('dest').close();switchMode('map');cachedMap=null;
  };
 });
}
const districtPins=new Map([[3,['千花瀑布','#ff776f']],[0,['轉移門','#658aff']],[1,['主城','#ffdb52']],[34,['南坡小鎮','#60e2ff']]]);
const landings=new Map();
const labels=places.map(([name,x,z,,desc],i)=>{
 if(survey&&i>=30&&i<=32)return document.createElement('button');
 const row=document.createElement('button');
 row.innerHTML=name+'<span>X '+x+'　Z '+z+'</span>';
 landings.set(i,row);row.title=desc;row.onclick=()=>land(i);$('list').append(row);
 const tag=document.createElement('button');tag.textContent=name;tag.onclick=()=>land(i);
 $('labels').append(tag);return tag;
});
if(survey){
 $('list').prepend(...Array.from(districtPins.keys(),i=>landings.get(i)));
 const panorama=['水橋取排水',...model.graph.map('glass',556,244,-1181),...model.graph.map('glass',550,226,-1278)];
 const tour=[flyToWork(model,'glass'),panorama,...['ruin','mill','split','harbour'].map(id=>flyToWork(model,id)),...waterTour].map(view=>{
  const row=document.createElement('button');
  row.textContent='飛覽・'+view[0];row.onclick=()=>waterView(view);return row;
 });
 landings.get(34).after(...tour);
}
let nextLabels=0;
const point=new T.Vector3();
function annotate(camera){
 const taken=[];
 // Order landmarks before adjacent shops. Hide overlapping tags on narrow screens.
 for(const i of new Set([...(survey?districtPins.keys():[]),...(town?[25,15,23,1,24,17,18,20,5,3,22,19,21,16,0,2,4,6,7,8,9,10,11,12,13,14]:[6,0,4,5,24,25,23,7,3,11,13,9,12,8,10,14,1,2,15,16,17,18,19,20,21,22]),26,27,28,29,30,31,32,33])){
  if(survey&&i>=30&&i<=32)continue;
  const tag=labels[i],[full,x,z]=places[i];
  const pin=survey&&town&&mode==='map'&&districtPins.get(i);
  const name=pin?pin[0]:full;
  if(survey)tag.style.borderColor=pin?pin[1]:'';
  if(survey&&town&&mode==='map'&&!pin&&zoom<4){tag.hidden=true;continue}
  // Subterranean labels must not appear on the outside of the cliff.
  if(i>=30&&i<=32&&mode!=='map'&&!(cursor.x<184&&cursor.x>36&&Math.abs(cursor.z+234)<33&&cursor.y<55)){
   tag.hidden=true;continue;
  }
  const dist=Math.hypot(cursor.x-x,cursor.z-z);
  if(!named||(mode!=='map'&&(dist<(mode==="walk"&&i>=15?40:18)||dist>(mode==='walk'?450:1750)))){tag.hidden=true;continue}
  point.set(x,height(x,z)+(mode==='map'?3:Math.min(68,dist*.17)),z).project(camera);
  const a=(1+point.x)*innerWidth/2,b=(1-point.y)*innerHeight/2;
  const range=mode==='map'?'':' · '+Math.round(dist)+' m';
  if(tag.dataset.source!==name+range){tag.dataset.source=name+range;tag.textContent=name+range}
  const w=(document.documentElement.lang==='en'?tag.textContent.length*4.5:name.length*7+range.length*3.7)+13;
  const covered=taken.some(([x,y,r])=>Math.abs(a-x)<r+w&&Math.abs(b-y)<35);
  tag.hidden=covered||point.z>1||point.z< -1||a<w||a>innerWidth-w||
    b<84||b>innerHeight-55||(a>innerWidth-w-86&&b<380);
  if(!tag.hidden){
   tag.style.left=a+'px';tag.style.top=b+'px';taken.push([a,b,w]);
  }
 }
}
for(const b of document.querySelectorAll('[data-mode]'))b.onclick=()=>switchMode(b.dataset.mode);
$('tags').onclick=()=>{$('tags').ariaPressed=String(named=!named)};
$('grid').onclick=()=>{
 gridOn=!gridOn;grid.visible=gridOn;$('grid').ariaPressed=String(gridOn);resize();
};
$('speed').onclick=()=>{$('speed').ariaPressed=String(fast=!fast)};
$('jump').onclick=()=>{stop();$('dest').showModal()};
$('close').onclick=()=>$('dest').close();
$('reset').onclick=()=>switchMode('map');
$('plus').onclick=()=>setZoom(zoom*1.6);
$('minus').onclick=()=>setZoom(zoom/1.6);
function returnFocus(e){
 if(!alternate&&e.target.closest?.('button')&&!document.querySelector('dialog[open]'))canvas.focus({preventScroll:true});
}
document.addEventListener('click',returnFocus);
window.onresize=resize;window.onblur=stop;
let stillKey='',stillSince=0,photoFrames=0;
function setPhoto(active){
 stillKey='';photoFrames=0;
 if(!active)cinema.endPhoto();
 stop();tap=null;photo=active;
 canvas.focus({preventScroll:true});
 document.body.toggleAttribute('data-photo',active);
 grid.visible=!photo&&gridOn&&mode==='map';
 cachedMap=null;refreshHud=true;
}
$('settings').onclick=()=>{stop();$('options').showModal()};
const unmount=mount({places,survey,land,current:()=>place,refresh:()=>{cachedMap=null;refreshHud=true;stillKey=''}});
$('photo').onclick=()=>{$('options').close();setPhoto(true)};
$('rayView').onclick=()=>{
 $('options').close();
 switchMode('fly');
 cursor.set(-839,13.6,1543);
 yaw=1.84;tilt=-.27;refreshHud=true;
};
let tracer=null,requestId=0;
function clearTrace(message){
 requestId++;
 cinema.setRays(null);
 tracer?.dispose();tracer=null;
 $('trace').ariaPressed='false';
 $('rayStatus').textContent=message;
}
$('trace').onclick=async()=>{
 if($('trace').ariaPressed==='true'){clearTrace('關閉 · WebGL2');return}
 const id=++requestId;
 $('trace').ariaPressed='true';
 $('rayStatus').textContent='正在建立 WebGPU 裝置…';
 try{
  const next=await createRays((message,failed)=>{
   if(id!==requestId)return;
   if(failed)clearTrace(message);
   else if($('rayStatus').textContent!==message)$('rayStatus').textContent=message;
  },$('rayQuality').selectedIndex);
  if(id!==requestId){next.dispose();return}
  tracer=next;
  $('rayStatus').textContent='已啟用 · 步行或飛行接近水岸';
 }catch{
  if(id===requestId)clearTrace('WebGPU 無法啟動 · 沿用 WebGL2');
 }
};
$('rayQuality').onchange=()=>{
 if($('trace').ariaPressed==='true'){
  clearTrace('更新光追品質');
  $('trace').click();
 }
};
function choices(el,values){
 for(const value of values)el.add(new Option(value));
}
const limits=[30,60,90,120,0];
choices($('limit'),limits.map(v=>v?v+' FPS':'不限制'));
$('limit').onchange=()=>{nextFrame=0};
function applyQuality(){
 const maxShadow=Math.min(side,limited?4096:8192);
 const size=Math.min(setting('shadow'),2**Math.floor(Math.log2(maxShadow)));
 if(sun.shadow.mapSize.x!==size){
  sun.shadow.map?.dispose();sun.shadow.map=null;
  sun.shadow.mapSize.set(size,size);
 }
 const samples=Math.min([0,0,2,4,8][quality.aa],caps.maxSamples,limited?4:8);
 cinema.configure(quality,samples);
 resize();invalidate();refreshHud=true;
}
function report(){
 const aa=cinema.samples?'MSAA '+cinema.samples+'×':quality.aa===1?'FXAA':'無 AA';
 $('actual').textContent=canvas.width+' × '+canvas.height+' · DPR '+renderer.getPixelRatio().toFixed(2)+' · '+aa+(sun.castShadow?' · 陰影 '+sun.shadow.mapSize.x+' px':'');
}
for(const [key,[name,items,unit]] of Object.entries(tiers)){
 const label=document.createElement('label'),select=document.createElement('select');
 select.id='gfx-'+key;choices(select,items.map(x=>x+(unit||'')));
 if(key==='shadow'&&!sun.castShadow)label.style.display='none';
 label.append(name,select);$('fine').append(label);
 select.onchange=()=>{quality[key]=select.selectedIndex;applyQuality()};
}
function preset(){
 const i=$('preset').selectedIndex;
 for(const key of Object.keys(tiers)){
  quality[key]=key==='shafts'?Math.max(0,i-1):i;
  $('gfx-'+key).selectedIndex=quality[key];
 }
 $('limit').selectedIndex=[0,1,1,3,4][i];nextFrame=0;
 applyQuality();
}
$('preset').onchange=$('restore').onclick=preset;
const editable=el=>el?.isContentEditable||el?.matches?.('input,textarea,select');
function lostFocus(){
 if(document.hidden||editable(document.activeElement))stop();
}
document.addEventListener('visibilitychange',lostFocus);
document.addEventListener('focusin',lostFocus);
window.onkeydown=e=>{
 if(alternate||e.isComposing||e.keyCode===229||!document.hasFocus()||document.hidden||
    document.querySelector('dialog[open]')||editable(document.activeElement)||e.composedPath().some(editable))return;
 if(e.code==="Escape"&&!photo&&!e.repeat){e.preventDefault();$("settings").click();return}
 if(![canvas,document.body].includes(document.activeElement))return;
 if(e.code==='KeyP'||photo&&e.code==='Escape'){
  if(!e.repeat)setPhoto(!photo);
  e.preventDefault();return;
 }
 keys.add(e.code);
};
window.onkeyup=e=>keys.delete(e.code);
canvas.onwheel=e=>{if(!alternate&&mode==='map')setZoom(zoom*Math.exp(-e.deltaY*.0015))};
canvas.onpointerdown=e=>{
 if(alternate)return;
 canvas.focus({preventScroll:true});
 tap=photo&&!fingers.size?{id:e.pointerId,x:e.clientX,y:e.clientY}:null;
 canvas.setPointerCapture(e.pointerId);fingers.set(e.pointerId,new T.Vector2(e.clientX,e.clientY));
};
canvas.onlostpointercapture=e=>fingers.delete(e.pointerId);
canvas.onpointerup=e=>{
 if(tap?.id===e.pointerId&&Math.hypot(e.clientX-tap.x,e.clientY-tap.y)<7)setPhoto(false);
 tap=null;
};
canvas.onpointermove=e=>{
 if(tap&&Math.hypot(e.clientX-tap.x,e.clientY-tap.y)>=7)tap=null;
 const p=fingers.get(e.pointerId);if(!p)return;
 const dx=e.clientX-p.x,dy=e.clientY-p.y;
 if(mode==='map'){
  if(fingers.size===2){
   const other=[...fingers.values()].find(q=>q!==p);
   const before=p.distanceTo(other);
   if(before>1)setZoom(zoom*Math.hypot(e.clientX-other.x,e.clientY-other.y)/before);
  }else{
   center.x=clamp(center.x-dx*span,-R,R);
   center.z=clamp(center.z-dy*span,-R,R);
  }
 }else{
  yaw-=dx*.005;tilt=clamp(tilt-dy*.005,-1.5,1.5);
 }
 p.set(e.clientX,e.clientY);
};
const pad=$('pad');
function steer(e){
 const b=pad.getBoundingClientRect();
 stick.set((e.clientX-b.left-55)/35,(e.clientY-b.top-55)/35).clampLength(0,1);
 pad.firstElementChild.style.transform='translate('+stick.x*35+'px,'+stick.y*35+'px)';
}
pad.onpointerdown=e=>{pad.setPointerCapture(e.pointerId);steer(e)};
pad.onpointermove=e=>{if(pad.hasPointerCapture(e.pointerId))steer(e)};
pad.onlostpointercapture=()=>{stick.set(0,0);pad.firstElementChild.style.transform=''};
for(const id of ['up','down']){
 $(id).onpointerdown=e=>{$(id).setPointerCapture(e.pointerId);rise=id==='up'?1:-1};
 $(id).onlostpointercapture=()=>rise=0;
}
const dir=new T.Vector2(),zero=new T.Vector2(),key=s=>+keys.has(s);
function travel(dt){
 const quick=fast||key('ShiftLeft')||key('ShiftRight');
 const speed=mode==='fly'?(quick?320:88):(quick?3.9:1.65);
 yaw+=(key('ArrowLeft')-key('ArrowRight'))*dt*1.65;
 dir.set(key('KeyD')-key('KeyA'),key('KeyS')-key('KeyW')+key('ArrowDown')-key('ArrowUp'))
    .add(stick).clampLength(0,1).rotateAround(zero,-yaw).multiplyScalar(dt*speed);
 if(mode==='walk'){
  const x0=cursor.x,z0=cursor.z;
  walk(cursor,dir.x,dir.y);
  travelled+=Math.hypot(cursor.x-x0,cursor.z-z0);
  cursor.y=T.MathUtils.damp(cursor.y,height(cursor.x,cursor.z)+eye,24,dt);
 }else{
  cursor.x+=dir.x;cursor.z+=dir.y;
  const ratio=Math.max(1,Math.hypot(cursor.x,cursor.z)/(R+230));
  cursor.x/=ratio;cursor.z/=ratio;
  cursor.y=clamp(cursor.y+(key('KeyE')-key('KeyQ')+rise)*dt*speed,(survey?height:ground)(cursor.x,cursor.z)+4,roofY);
 }
 pov.position.copy(cursor);pov.rotation.set(tilt,yaw,0,'YXZ');
}
// r170 has no Timer. Both paths use the animation timestamp, capped at 50 ms.
const timer=T.Timer?new T.Timer():null;
let district='city';
const lightTargets={city:[550,215,-1335],west:[-1000,100,-910],court:[590,131,-565],
 docks:[-860,11,1550],marsh:[-820,16,1020],gauge:[-820,11,1220],entry:[186,48,-234]};
function lightDistrict(next,target=lightTargets[next]){
 if(district===next)return;
 district=next;
 shadowsDirty=true;
 sun.target.position.set(...target);
 sun.position.copy(sun.target.position).add(night?new T.Vector3(44,51,-89):new T.Vector3(66,dusk?50:124,43));
}
function frame(now){
 const limit=limits[$('limit').selectedIndex];
 if(!alternate&&mode!=='map'&&limit){
  if(now+.5<nextFrame)return;
  const interval=1000/limit;
  nextFrame=(nextFrame&&now-nextFrame<interval?nextFrame:now)+interval;
 }else nextFrame=0;
 timer?.update(now);
 const dt=Math.min(.05,timer?.getDelta()??(now-last)/1000);elapsed+=(now-last)/1000;last=now;frames++;

 if(alternate){
  if(!alternate.needsFrame())return;
  enclosure(false);ceiling.userData.frontages(alternate.camera?.position||cursor);undergrowth(null);works.update(null,false,dusk);
  lightDistrict('city');
  gardens.update(false,false,quiet()?1000:now);
  market.base.visible=true;market.detail.visible=true;
  if(shadowsDirty){renderer.shadowMap.needsUpdate=true;shadowsDirty=false}
  renderer.info.reset();renderer.render(scene,alternate.camera);
  return;
 }
 const map=mode==='map',camera=map?atlas:pov;
 if(survey)ceiling.userData.focus.visible=map||mode==='fly';
 if(map){
  const signature=[center.x,center.z,named].join(',');
  if(cachedMap===signature){elapsed=0;frames=0;return}
  cachedMap=signature;
  if(town){
   const w=innerWidth*span,h=innerHeight*span;
   routes.setAttribute('viewBox',[center.x-w/2,center.z-h/2,w,h].join(' '));
  }
  atlas.position.set(center.x,8000,center.z+.001);atlas.lookAt(center);
 }else if(!$('dest').open&&!$('options').open){
  const steps=Math.max(1,Math.ceil(dt*60));
  for(let i=0;i<steps;i++)travel(dt/steps);
 }
 // Freeze scene time during subpixel sampling. A new trace result, resize,
 // light change or camera motion starts a fresh exposure.
 let still=false;
 if(photo&&!map){
  const key=[cursor.x,cursor.y,cursor.z,yaw,tilt,dusk,night,canvas.width,canvas.height,
   requestId,tracer?.texture.version,tracer?.region.w].join('/');
  if(key!==stillKey){stillKey=key;stillSince=now;photoFrames=0}
  still=now-stillSince>=350;
  if(still&&photoFrames===8)return;
 }
 const time=quiet()?1000:still?stillSince+350:now;
 enclosure(false);
 const close=!map&&Math.hypot(cursor.x-550,cursor.z+1340)<520;
 market.base.visible=map||Math.hypot(cursor.x-550,cursor.z+1340)<1050;
 market.detail.visible=close;
 const village=!map&&Math.hypot(cursor.x+1000,cursor.z+900)<400;
 gardens.update(village,close,time,map?null:cursor);
 ceiling.userData.flow.value=time*.001;
 ceiling.userData.frontages(map?null:cursor,map?null:camera,setting("range"),setting("trees"));
 const occluded=!survey&&mode==='walk'&&cursor.x<170&&cursor.x>36&&Math.abs(cursor.z+234)<33&&cursor.y<54&&Math.sin(yaw)>.23;
 undergrowth(mode==='walk'&&!occluded?cursor:null);
 works.update(map?null:cursor,mode==='walk',dusk,time,occluded);
 if(!map){
  const local=Object.keys(lightTargets).find(k=>{
   const [x,,z]=lightTargets[k];
   return Math.hypot(cursor.x-x,cursor.z-z)<70;
  });
  if(local)lightDistrict(local);
  else{
   const x=Math.round(cursor.x/64)*64,z=Math.round(cursor.z/64)*64;
   lightDistrict(x+','+z,[x,ground(x,z),z]);
  }
 }
 if(!map&&shadowsDirty){renderer.shadowMap.needsUpdate=true;shadowsDirty=false}
 const underground=!survey&&mode==='walk'&&cursor.x<179&&cursor.x>36&&Math.abs(cursor.z+234)<33&&cursor.y<54;
 enclosure(occluded);
 skyLight.intensity=survey?(night?.49:dusk?.62:.91):underground?(dusk?.22:.35):(dusk?1.04:1.47);
 sun.intensity=survey?(night?.65:dusk?1.65:2.68):underground?.28:(dusk?1.55:2.15);
 scene.environmentIntensity=survey?(night?.026:dusk?.16:.23):underground?.15:(dusk?.24:.38);
 renderer.info.reset();
 if(map)renderer.render(scene,camera);
 else{
  if(tracer&&!underground&&!night)tracer.update(scene,camera,waterLevelAt,sun,dusk,time);
  cinema.setRays(underground||night?null:tracer);
  cinema.setMood(night?'night':dusk?'dusk':'day');
  cinema.render(scene,time,sun,underground,waterLevelAt,still?++photoFrames:0);
  canvas.dataset.photoFrames=String(still?photoFrames:0);
 }
 if(refreshHud||now>=nextLabels||map){annotate(camera);nextLabels=now+100}
 if(refreshHud||map||elapsed>.45||!$('fps').textContent){
  refreshHud=false;
  $('budget').textContent=map?'全層圖 · 靜態快取':Math.round(frames/Math.max(.01,elapsed))+' FPS · '+renderer.info.render.calls+' calls · '+(renderer.info.render.triangles/10000).toFixed(1)+' 萬三角形';
  canvas.dataset.calls=renderer.info.render.calls;
  canvas.dataset.triangles=renderer.info.render.triangles;
  const p=map?center:cursor;
  const closest=(survey?[...fieldViews,...places,...views]:places).reduce((a,b)=>Math.hypot(a[1]-p.x,a[2]-p.z)<Math.hypot(b[1]-p.x,b[2]-p.z)?a:b);
  $('name').textContent=map?(survey&&selected>=0?'R1 · '+names[selected]:town?'澄階 · 城區水路':'直徑 5.6 km · 24.63 km²'):closest[0];
  $('coords').textContent='X '+Math.round(p.x)+'　Y '+(map?ground(p.x,p.z):p.y).toFixed(1)+'　Z '+Math.round(p.z);
  $('fps').textContent=map?'北 ↑　中心地面':(mode==='fly'?'自由飛行':'已走 '+Math.round(travelled)+' m')+' · '+Math.round(frames/Math.max(.01,elapsed))+' FPS · '+renderer.info.render.calls+' calls';
  elapsed=0;frames=0;
 }
}
preset();spawn(0);
if(survey&&location.hash==='#mist')waterView(watersideViews[0]);
else if(survey&&location.hash==='#bridge')waterView(flyToWork(model,'glass'));
else if(survey&&location.hash==='#quay')waterView(['水橋東岸',593,217,-1253,547,221,-1278]);
else if(survey&&location.hash==='#arches')waterView(['運河石拱',574,214.7,-1261,550,215.8,-1274]);
else if(survey&&location.hash==='#panorama')waterView(['城區全景',642,452,-740,356,218,-1290]);
else if(survey&&location.hash==='#blocks')waterView(['澄階街廓',438,model.height(438,-755)+126,-755,435,model.height(435,-755),-756]);
else if(merchantStops.has(location.hash))gardenStop(merchantStops.get(location.hash));
else if(survey&&location.hash==='#facade')waterView(['市街立面',320,model.height(320,-948)+1.68,-948,341,model.height(320,-948)+5,-956]);
else if(survey&&location.hash==='#uphill')waterView(['上坡商街',319,model.height(319,-990)+1.68,-990,339,model.height(319,-990)+5,-1005]);
else if(survey&&location.hash==='#downhill')waterView(['五層街屋',324,model.height(324,-925)+1.68,-925,300,model.height(324,-925)+7,-908]);
else if(survey&&location.hash==='#highsill')waterView(['坡地高窗',320,model.height(320,-926)+1.68,-926,341,model.height(320,-926)+5,-908]);
else if(survey&&location.hash==='#northshop')waterView(['北街店舖',318,model.height(318,-989)+1.68,-989,302,model.height(318,-989)+5,-1003]);
else if(survey&&location.hash==='#works')waterView(flyToWork(model,'ruin'));
else if(survey&&location.hash==='#lake')waterView(lakeFly);
else if(survey&&location.hash==='#flow')waterView(waterTour[2]);
else if(survey&&location.hash==='#garden'){
 waterView(waterTour[2]);
}else switchMode(survey&&location.hash==='#city'?'walk':'map');
if(survey&&location.hash==='#towns')$('town').click();
renderer.setAnimationLoop(frame);

let disposed=false;
function leave(event){if(!event.persisted)dispose()}
window.addEventListener('pagehide',leave);
export function dispose(){
 if(disposed)return;
 disposed=true;
 alternate=null;
 renderer.setAnimationLoop(null);
 document.removeEventListener('visibilitychange',lostFocus);
 document.removeEventListener('focusin',lostFocus);
 document.removeEventListener('click',returnFocus);
 window.removeEventListener('pagehide',leave);
 for(const el of document.querySelectorAll("#options select"))el.onchange=null;
 window.onkeydown=window.onkeyup=window.onresize=window.onblur=null;
 stop();
 for(const el of document.querySelectorAll('button,#pad,canvas')){
  el.onclick=el.onpointerdown=el.onpointerup=el.onpointermove=el.onlostpointercapture=el.onwheel=null;
 }
 $('labels').replaceChildren();
 $('list').replaceChildren();
 if($('options').open)$('options').close();
 document.body.removeAttribute('data-photo');
 if($('dest').open)$('dest').close();
 const resources=new Set();
 scene.traverse(o=>{
  if(o.isInstancedMesh)o.dispose();
  if(o.geometry)resources.add(o.geometry);
  if(Array.isArray(o.material))o.material.forEach(m=>resources.add(m));
  else if(o.material)resources.add(o.material);
  if(o.material?.map?.isCanvasTexture||o.material?.map?.isDataTexture)resources.add(o.material.map);
 });
 for(const resource of resources)resource.dispose();
 clearTrace("已關閉");
 surfaces?.dispose();
 unmount();
 cinema.dispose();probe.dispose();works.dispose();
 sun.shadow.dispose();
 scene.onBeforeRender=T.Scene.prototype.onBeforeRender;
 scene.clear();
 clearBlocks();
 timer?.dispose();
 renderer.dispose();
 canvas.remove();
 routes.remove();
 return {...renderer.info.memory};
}
