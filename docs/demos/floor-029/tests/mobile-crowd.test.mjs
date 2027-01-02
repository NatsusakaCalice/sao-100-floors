import {registerHooks} from 'node:module';
import {pathToFileURL} from 'node:url';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
// For CPU-only tests use the same Three r180 package as the import map. SAO_THREE_VENDOR points to an existing offline vendor/ copy; never checked into the public demo.
const vendor=process.env.SAO_THREE_VENDOR?pathToFileURL(process.env.SAO_THREE_VENDOR.replace(/\/$/,'')+'/'):null;
registerHooks({resolve(s,c,next){if(vendor&&s==='three')return {url:new URL('three.module.min.js',vendor).href,shortCircuit:true};if(vendor&&s.startsWith('three/addons/'))return {url:new URL(s.slice(6),vendor).href,shortCircuit:true};return next(s,c)}});
const T=await import('three');
const {Game}=await import('../js/game.js');
const {Input}=await import('../js/input.js');
const {Colliders}=await import('../js/util.js');
const {growth}=await import('../js/giants.js');
const {WinterCrowd}=await import('../js/throng.js');
const js=readFileSync(new URL('../js/game.js',import.meta.url),'utf8');
const noop=()=>{};
const empty=function*(){};
const p=(x,z)=>({root:{position:{x,z},visible:false}});
function game(){const g=new Game({renderer:{},ui:{},snd:{},input:{},low:true,tier:'off',portrait:true});
 Object.assign(g,{W:{npcSpots:{hedda:[1,2]},gate:{x:3,z:139},wall:{x:0,z:0},towerGate:{x:0,z:-100},night:0,wx:{}},p:{p:{x:3.2,z:143.6}},npc:{beran:p(1,1),hedda:p(1,2),tavi:p(2,2)},ally:{h:p(1,1)},crossing:{i:0,below:false,inters:empty},folk:{inters:empty},wild:{inters:empty},voyage:{inters:empty},tales:{inters:empty,turn:()=>null},env:{floorY:()=>0,onIce:()=>false,col:new Colliders()},mode:'cut'});
 return g;
}
test('build initializes optional crowd after world and folk before completion',()=>{assert.match(js,/this\.wild = new Expanse\(this\); this\.folk=new Folk\(this\); this\.initCrowd\(\);[^\n]*yield '完成'/);const g=game();g.initCrowd();assert.ok(g.throng instanceof WinterCrowd);assert.equal(g.throng.cap,40)});
test('actual crowd constructs, fills instances, keeps finite matrices, and hides in title',()=>{const g=game();g.initCrowd();g.updateCrowd(.016);assert.ok(g.throng);assert.ok(g.throng.sets.reduce((a,m)=>a+m.count,0)>0);for(const m of g.throng.sets){assert.ok(m.count<=40);assert.ok(m.instanceMatrix.array.every(Number.isFinite))}g.mode='title';g.updateCrowd(.016);assert.equal(g.throng.group.visible,false)});
test('original interaction generator runs without any crowd in town, outer field and harbor',()=>{const g=game();g.throng=null;assert.ok([...g.inters()].some(x=>x.l==='和貝蘭說話'));g.p.p.x=1000;assert.doesNotThrow(()=>[...g.inters()]);g.place='reach';assert.doesNotThrow(()=>[...g.inters()]);g.crossing.below=true;assert.doesNotThrow(()=>[...g.inters()])});
test('crowd interaction is reachable and fallback retains quest if runtime fails',()=>{const g=game();g.initCrowd();g.throng.near={d:1,x:3,z:144};assert.ok([...g.inters()].some(x=>x.l==='跟路過的居民說話'));const c=g.throng;c.update=()=>{throw Error('simulated unsupported device')};const w=console.warn;console.warn=noop;try{g.updateCrowd(.016)}finally{console.warn=w}assert.equal(g.throng,null);assert.equal(c.group.visible,false);assert.ok([...g.inters()].some(x=>x.l==='和貝蘭說話'))});
test('real touch event handlers poll moving input and release',()=>{const cv=new EventTarget(), el=()=>({style:{},classList:{add:noop,remove:noop,toggle:noop}});globalThis.window=new EventTarget();globalThis.matchMedia=()=>({matches:true});globalThis.innerWidth=390;globalThis.innerHeight=844;const I=new Input(cv,{el,pads:()=>[],wake:noop,device:noop,playing:()=>true});const touch=(type,x,y)=>{const e=new Event(type,{cancelable:true});Object.defineProperty(e,'changedTouches',{value:[{identifier:1,clientX:x,clientY:y}]});cv.dispatchEvent(e)};touch('touchstart',85,600);touch('touchmove',85,545);I.poll(.016);assert.equal(I.my,1);assert.equal(I.mx,0);touch('touchend',85,545);I.poll(.016);assert.equal(I.my,0)});
test('boss enlargement retained: model 1.75 vs old 1.25 and collision circles scale by 1.4',()=>{assert.equal(growth,1.4);assert.equal(1.25*growth,1.75);const b=readFileSync(new URL('../js/boss.js',import.meta.url),'utf8');assert.match(b,/SC = 1\.25\*K/);assert.match(b,/r:r\*K/);assert.match(b,/y1: this\.p\.y \+ K\*/)});
// CPU-only real GLB geometry and motion; the mock decoder supplies placeholder textures, not a GPU test.
const {GLTFLoader}=await import('three/addons/loaders/GLTFLoader.js');
const {MeshoptDecoder}=await import('three/addons/libs/meshopt_decoder.module.js');
const {Motion,lib}=await import('../js/motion.js');
globalThis.self=globalThis;
globalThis.createImageBitmap=async()=>({width:1,height:1,close:noop});
globalThis.ProgressEvent ||= class ProgressEvent extends Event{constructor(n,o){super(n);Object.assign(this,o)}};
const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const buffer=name=>{const b=readFileSync(new URL('../assets/'+name+'.glb',import.meta.url));return b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength)};
test('real resident models go through play-mode loan and animation without disabling the crowd',async()=>{
 const g=game();g.mode='play';lib.m=new Motion(buffer('motion'));g.A={glb:{beran:await loader.parseAsync(buffer('beran'),''),hedda:await loader.parseAsync(buffer('hedda'),'')}};
 g.W.mats={cloth:new T.MeshStandardMaterial(),iron:new T.MeshStandardMaterial()};g.initCrowd();
 for(let n=0;n<30;n++){g.time+=.016;g.updateCrowd(.016);assert.ok(g.throng,'crowd failed at frame '+n)}
 assert.ok(g.throng.pool.some(a=>a.person),'nearby model borrowed');g.place='weight';g.updateCrowd(.016);assert.equal(g.throng.group.visible,false);assert.ok(g.throng.pool.every(a=>!a.h.root.visible));
});
test('real boss GLB model is 40% larger in all dimensions than before enlargement',async()=>{
 const b=await loader.parseAsync(buffer('boss'),'');b.scene.scale.setScalar(1.25);b.scene.updateMatrixWorld(true);const a=new T.Box3().setFromObject(b.scene,true).getSize(new T.Vector3());
 b.scene.scale.setScalar(1.25*growth);b.scene.updateMatrixWorld(true);const v=new T.Box3().setFromObject(b.scene,true).getSize(new T.Vector3());
 assert.ok(a.y>0);for(let i=0;i<3;i++)assert.ok(Math.abs(v.getComponent(i)/a.getComponent(i)-1.4)<1e-6);
 console.log('scaled boss rest dimensions',v.toArray().map(x=>x.toFixed(2)));
});
