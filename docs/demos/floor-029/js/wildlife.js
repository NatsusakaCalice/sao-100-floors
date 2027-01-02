// 第 29 層和平生態：原創幾何，不改主角、怪物、任務或存檔。
// 遠處/手機上仍有獨立剪影；四種模型共用一份頂點色材質。
import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {groundY,road,slopeAt,regions,stops,dress,CELL,LAKE} from './land.js';
import {hash2,clamp,TAU} from './math.js';
export const WILD_CELL=104;
export const species=[
 {id:'reindeer',zh:'雪原馴鹿',speed:2.9,scare:14,night:false,scale:1},
 {id:'arctic-fox',zh:'白狐',speed:3.4,scare:11,night:true,scale:1},
 {id:'ptarmigan',zh:'岩雷鳥',speed:2.6,scare:8,night:false,scale:1},
 {id:'rock-vole',zh:'霜岩鼠',speed:2.3,scare:6,night:true,scale:1}
];
const cache=new Map(), obstacles=new Map();
function terrain(x,z){
 if(Math.hypot(x,z)>3370||Math.hypot(x-LAKE.x,z-LAKE.z)<480||road(x,z).d<11||
 regions.some(q=>Math.hypot(x-q.x,z-q.z)<285)||stops.some(s=>Math.hypot(x-s.x,z-s.z)<28)||slopeAt(x,z)>.48)return false;
 const i=Math.floor(x/CELL),j=Math.floor(z/CELL);
 for(let a=i-1;a<=i+1;a++)for(let b=j-1;b<=j+1;b++){
  const k=a+','+b;let q=obstacles.get(k);if(!q){if(obstacles.size>512)obstacles.clear();q=dress(a,b,{trees:[],rocks:[]});obstacles.set(k,q)}
  if(q.trees.some(t=>Math.hypot(t[0]-x,t[2]-z)<1.6)||q.rocks.some(t=>Math.hypot(t[0]-x,t[2]-z)<t[3]+.6))return false
 }
 return true
}
function route(a,b){
 const d=Math.hypot(a.x-b.x,a.z-b.z),n=Math.max(1,Math.ceil(d/1.4));
 for(let i=0;i<=n;i++){const t=i/n;if(!terrain(a.x+(b.x-a.x)*t,a.z+(b.z-a.z)*t))return false}
 return true
}
export function wildlifeAt(i,j){
 const key=i+','+j;if(cache.has(key))return cache.get(key);
 if(cache.size>=384)cache.clear();
 const h=hash2(i*19+3,j*23+9),x=(i+.22+.56*hash2(i+17,j-9))*WILD_CELL,z=(j+.22+.56*hash2(i-7,j+29))*WILD_CELL;
 // 多在路外可目視之處；不塞滿整張雪原。
 let result=null;
 if(h<(road(x,z).d<85?.78:.30)&&terrain(x,z)){
  const k=Math.floor(hash2(j*5-11,i*7+25)*species.length),a=hash2(i+51,j+21)*TAU,home={x,z},paths=[];
  for(let n=0;n<8;n++){const b=a+n*TAU/8,dist=k===0?8:k===1?7:k===2?4:3,q={x:x+Math.sin(b)*dist,z:z+Math.cos(b)*dist};
   if(route(home,q))paths.push(q)
  }
  if(paths.length>=2)result={id:'wild-'+key,k,x,z,a,paths};
 }
 cache.set(key,result);return result
}
export function retreat(site,threat){
 return site.paths.reduce((best,p)=>Math.hypot(p.x-threat.x,p.z-threat.z)>Math.hypot(best.x-threat.x,best.z-threat.z)?p:best,{x:site.x,z:site.z})
}
function colored(g,color){const q=g.index?g.toNonIndexed():g;q.deleteAttribute('uv');const c=new T.Color(color),rgb=new Float32Array(q.attributes.position.count*3);for(let i=0;i<rgb.length;i+=3)c.toArray(rgb,i);q.setAttribute('color',new T.BufferAttribute(rgb,3));if(q!==g)g.dispose();return q}
const ell=(x,y,z,a,b,c,col,n=8)=>colored(new T.SphereGeometry(1,n,Math.max(5,n-2)).scale(a,b,c).translate(x,y,z),col);
const limb=(x,y,z,X,Y,Z,r,R,col)=>{const a=new T.Vector3(x,y,z),b=new T.Vector3(X,Y,Z),d=b.clone().sub(a),g=new T.CylinderGeometry(R,r,d.length(),6);g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),d.normalize()));g.translate((x+X)/2,(y+Y)/2,(z+Z)/2);return colored(g,col)};
const cone=(a,b,r,col)=>limb(...a,...b,r,0,col);
function model(k){
 let L=[],eye='#20252e';
 if(k===0){ // tall caribou, branched antlers, four long legs
  L=[ell(0,.91,0,.28,.32,.57,'#8b7362'),ell(0,1.15,.38,.18,.37,.22,'#b7ab9b'),ell(0,1.43,.62,.16,.18,.25,'#b8ac9c'),ell(0,1.36,.81,.115,.085,.14,'#625447'),ell(0,.98,-.54,.12,.11,.16,'#e0d9c8')];
  for(const s of [-1,1]){for(const z of [-.39,.35]){L.push(limb(s*.17,.72,z,s*.18,.29,z-.055,.075,.045,'#827368'),limb(s*.18,.29,z-.055,s*.18,.05,z+.03,.045,.038,'#524c4b'),ell(s*.18,.055,z+.055,.061,.055,.1,'#343941',6))}
   L.push(cone([s*.13,1.52,.6],[s*.31,1.65,.52],.065,'#aaa094'),ell(s*.13,1.46,.75,.022,.028,.023,eye,6),limb(s*.09,1.57,.55,s*.27,1.92,.34,.035,.024,'#8a7160'),limb(s*.27,1.92,.34,s*.38,2.13,.48,.024,.012,'#8a7160'),cone([s*.27,1.91,.34],[s*.43,2.02,.2],.024,'#8a7160'),cone([s*.15,1.72,.45],[s*.32,1.82,.65],.022,'#8a7160'))
  }
 }else if(k===1){ // fox: low pointed muzzle, dark paws and full brush
  L=[ell(0,.28,0,.15,.17,.37,'#e1e6e8'),ell(0,.36,.31,.13,.14,.165,'#f3f5f2'),ell(0,.32,.45,.075,.07,.13,'#e7e9e7'),ell(0,.31,.57,.032,.026,.025,'#292e32',6),ell(0,.27,-.38,.13,.13,.26,'#d0d7dc'),ell(0,.24,-.60,.085,.085,.13,'#edf0f0')];
  for(const s of [-1,1]){for(const z of [-.24,.21])L.push(limb(s*.09,.23,z,s*.10,.045,z+.02,.043,.029,'#8b9399'),ell(s*.1,.044,z+.045,.043,.038,.07,'#56585a',6));L.push(cone([s*.075,.42,.29],[s*.1,.61,.25],.065,'#b9c2cb'),ell(s*.102,.39,.407,.018,.023,.018,eye,6))}
 }else if(k===2){ // ptarmigan: short neck, stout bird, black tail and beak
  L=[ell(0,.15,0,.115,.125,.18,'#ecece6'),ell(0,.25,.125,.078,.078,.08,'#f5f4eb'),cone([0,.24,.19],[0,.228,.25],.029,'#706a60'),ell(0,.15,-.16,.083,.035,.1,'#43494d')];
  for(const s of [-1,1])L.push(ell(s*.102,.16,-.017,.045,.072,.133,'#cfd5d6',6),ell(s*.055,.27,.177,.015,.017,.015,eye,6),limb(s*.035,.077,.03,s*.035,.012,.03,.012,.01,'#6b655c'))
 }else{ // stocky vole with small round ears and short tail
  L=[ell(0,.085,-.03,.071,.085,.13,'#95806b'),ell(0,.09,.077,.06,.065,.074,'#ae9b84'),ell(0,.067,.142,.036,.029,.052,'#c9b39c'),limb(0,.052,-.126,0,.012,-.245,.016,.005,'#756c66')];
  for(const s of [-1,1])L.push(ell(s*.055,.143,.054,.025,.035,.018,'#ccb9a3',6),ell(s*.049,.109,.123,.012,.014,.012,eye,6),ell(s*.047,.024,.072,.025,.024,.035,'#74685d',6))
 }
 const g=mergeGeometries(L);L.forEach(q=>q.dispose());g.computeBoundingBox();return g
}
export class Wildlife{
 constructor(parent,low){
  this.cap=low?6:12;this.R=low?74:100;this.state=new Map();
  this.mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.96});
  this.meshes=species.map((s,k)=>{const m=new T.InstancedMesh(model(k),this.mat,this.cap);m.name='peaceful-'+s.id;m.count=0;m.visible=false;m.frustumCulled=false;m.castShadow=false;m.receiveShadow=true;parent.add(m);return m});
  this.M=new T.Matrix4();this.P=new T.Vector3();this.S=new T.Vector3();this.Q=new T.Quaternion();this.E=new T.Euler();
 }
 clear(){for(const m of this.meshes){m.count=0;m.visible=false}this.state.clear()}
 update(g,dt,x,z){
  const now=g.time,dark=g.W.tod<.235||g.W.tod>.79,a=Math.floor(x/WILD_CELL),b=Math.floor(z/WILD_CELL),near=[];
  if(!Number.isFinite(now)||!Number.isFinite(dt)||!Number.isFinite(x)||!Number.isFinite(z))return this.clear();
  dt=clamp(dt,0,.1);
  for(let i=a-1;i<=a+1;i++)for(let j=b-1;j<=b+1;j++){const q=wildlifeAt(i,j);if(!q)continue;const d=Math.hypot(q.x-x,q.z-z);if(d<=this.R&&(!dark||species[q.k].night||hash2(i,j)>.8))near.push({q,d})}
  near.sort((a,b)=>a.d-b.d||a.q.id.localeCompare(b.q.id));const active=new Set(),counts=[0,0,0,0];
  for(const {q} of near.slice(0,this.cap)){
   const spec=species[q.k];let s=this.state.get(q.id);if(!s){s={x:q.x,z:q.z,a:q.a,goal:{x:q.x,z:q.z},hold:now+1};this.state.set(q.id,s)}active.add(q.id);
   let threat={x,z},d=Math.hypot(s.x-x,s.z-z);
   for(const f of g.foes||[]){if(!f.alive)continue;const D=Math.hypot(s.x-f.p.x,s.z-f.p.z);if(D<d){d=D;threat=f.p}}
   const fear=d<spec.scare;
   if(fear&&now>=s.hold){const dest=retreat(q,threat); // do not cut across an untested path
    const atHome=Math.hypot(s.x-q.x,s.z-q.z)<.25;
    const dist=p=>Math.hypot(p.x-threat.x,p.z-threat.z);
    if(atHome)s.goal=dest;else if(dist(s.goal)<dist(s)+.15)s.goal=dist(q)>dist(s)+.15?{x:q.x,z:q.z}:{x:s.x,z:s.z};s.hold=now+1.2
   }else if(!fear&&now>=s.hold){s.goal=Math.hypot(s.x-q.x,s.z-q.z)>.3?{x:q.x,z:q.z}:q.paths[Math.floor((now/5+q.a)%q.paths.length)];s.hold=now+5}
   const dx=s.goal.x-s.x,dz=s.goal.z-s.z,l=Math.hypot(dx,dz);
   let hop=0;if(l>.15){const v=Math.min(l,(fear?spec.speed:spec.speed*.32)*dt);s.x+=dx/l*v;s.z+=dz/l*v;s.a=Math.atan2(dx,dz);hop=(q.k===2||q.k===3? .028:.013)*Math.abs(Math.sin(now*(fear?15:5)))}
   const size=spec.scale;
   const m=this.meshes[q.k],i=counts[q.k]++;
   m.setMatrixAt(i,this.M.compose(this.P.set(s.x,groundY(s.x,s.z)+hop,s.z),this.Q.setFromEuler(this.E.set(0,s.a,0)),this.S.setScalar(size)))
  }
  for(const id of this.state.keys())if(!active.has(id))this.state.delete(id);
  this.meshes.forEach((m,i)=>{m.count=counts[i];m.visible=counts[i]>0;if(m.visible)m.instanceMatrix.needsUpdate=true});
 }
}
