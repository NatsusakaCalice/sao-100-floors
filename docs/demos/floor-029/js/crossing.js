import {watchfire,timberYard} from './watchfire.js';
import {snowBanks} from './avalanche.js';
import {pier,engrave,carvingTick} from './harbors.js';
import {trail,trailKey,found,dockEcho,board,examine} from './raven.js';
import {voices} from './voices.js';
import {dress,look} from './garb.js';
import {second,useSecond} from './rift.js';
import {shift,lookout} from "./docknews.js";
import {silhouette} from './giants.js';
import {news} from './docknews.js';
import {warning} from './warning.js';
import {cellar} from './cellar.js';
import {signal,sheltered} from './stations.js';
import {portPaths,walkers} from './passage.js';
import {ambience} from './wayside.js';
import {crown,shock,windup} from './crests.js';
import * as T from 'three';
import {lerp,smooth} from './util.js';
import {Human} from './rig.js';
import {buildReach,reachSteps} from './reaches.js';
import {regions,nearest} from './land.js';
import {chiefHP,charts,seas,routes,chiefs,beasts,techniques,distance,fresh,jobs,goods,goodsName} from './routes.js';
import {variantFor,installForm} from "./foe-forms.js";
const types=['wolf','crab','guard'];
// 每一區固定的時刻；走路靠近時天光慢慢換過去
export const TOD=[.69,.39,.32,.71,.46,.93,.84,.29];
const IN=244,OUT=252;
const exit={x:0,z:149};
const nav=(m,name)=>({...m,name:name||m.name});
const prize=[2,1,1,2,2];
export class Crossing{
 constructor(g){this.g=g;this.i=-1;this.s=fresh();this.people=[];this.delay={}}
 get local(){return charts[this.i]||[]}
 get chapter(){return Math.floor(this.s.step/3)}
 boxes(i){return charts[i].filter(m=>m.kind==='box'&&this.s.boxes[m.id]).length}
 available(m){
  if(m.kind==='ore')return !(this.s.stock[m.id]>this.g.playT);
  if(m.kind==='box')return !this.s.boxes[m.id];
  if(m.kind==='chief')return !this.s.fallen[m.n]&&(m.n<7||this.boxes(this.i)>=4);
  return true
 }
 leave(){
  if(this.i<0)return;
  if(this.artist)this.people[7].stop();
  this.artist=null;this.pier=null;this.watch=null;this.yard=null;this.room?.dispose();this.room=null;this.below=false;
  const g=this.g;this.walkers?.moveTo(g.envs.field,[]);this.scene.dispose();this.scene=null;this.i=-1;
  this.people.forEach(h=>h.root.visible=false);
  g.wild?.frame();if(g.wild)g.wild.warped=true;
  g.W.tod=this.tod;g.W.lean=null;g.W.g.visible=true;g.W.outdoor();g.W.setTime();
  g.env=g.envs.field;g.place='field';g.shade.dirty=true;g.zone=null;
  for(const h of Object.values(g.npc))h.root.visible=true;
  g.ui.quest(g)
 }
 // 搭船：一次做完、從港口上岸
 enter(q){
  const g=this.g,i=q.sea;
  g.clearFoes();g.p.lock=null;g.fx.clear();this.leave();
  const ready=this.ghost?.i===i?this.finish():null;if(!ready)this.drop();this.ghost=null;
  this.open(i,ready||buildReach(g,i));
  g.p.place(q.x,q.z,q.a);g.p.iceK=null;g.p.load=0;g.cam.yaw=q.a;g.camSnap=true;g.p.inv=2;
  if(g.ally.on)g.ally.warp();
  if(g.wild)g.wild.warped=true;
  this.settle(i,q.resume)
 }
 // 場景接上、座標原點放到這一區中央
 open(i,scene){
  const g=this.g,h=scene.home;
  this.tod=g.W.tod;this.scene=scene;this.i=i;this.delay={};
  scene.root.position.set(0,0,0);scene.root.visible=true;for(const o of scene.root.children)if(o.userData.held){o.visible=o.userData.was;o.userData.held=false}if(scene.env.ice)scene.env.ice.u.uIceO.value.set(0,0);
  g.place='reach';g.W.g.visible=false;g.env=scene.env;g.shade.dirty=true;
  for(const h of Object.values(g.npc))h.root.visible=false;
  g.wild?.frame(h?.x,h?.y,h?.z);g.gi?.attach(scene.root);
  g.W.lean=null;g.W.tod=TOD[i];g.W.setTime();if(g.W.cine)g.W.cine.lamps.forEach(v=>v.set(0,-999,0,0))
 }
 face(n){
  const g=this.g;let h=this.people[n];if(h)return h;
  const k=['tavi','beran','hedda','rowan'][n%4];
  h=this.people[n]=new Human(g.A.glb[k],{style:k});h.base=k;h.root.visible=false;g.scene.add(h.root);
  h.floorAt=(x,z)=>g.env.floorY(x,z);return h
 }
 settle(i,resume){
  const g=this.g;
  for(const m of this.local.filter(m=>m.kind==='npc')){
   const h=this.face(m.n);
   dress(h,look(i,m.n),g.W?.mats);h.hailed=false;h.greeted=false;h.nextWork=g.time+3+2*(m.n%3);h.root.position.set(m.x,g.env.floorY(m.x,m.z),m.z);h.root.rotation.y=m.n===2||m.n>4?Math.atan2(-m.x,122-m.z):Math.atan2(-m.x,-m.z);h.resetMotion();h.root.visible=true;if(!this.scene.met&&(i!==3||m.n!==7))g.env.col.circle(m.x,m.z,.38)
  }
  this.scene.met=true;
  this.walkers??=walkers(g,{g:g.scene},[]);
  this.walkers.moveTo(g.env,portPaths(g.env,i));
  this.pier=i===0?(this.scene.pier??=pier(this.scene.root,g.env,g)):null;
  this.watch=i===0?(this.scene.watch??=watchfire(this.scene.root,g.env,g,this.s.marks)):null;
  this.yard=i===1?(this.scene.yard??=timberYard(this.scene.root,g.env,g,this.s)):null;
  this.banks=i===4?(this.scene.banks??=snowBanks(this.scene.root,g.env,this.s.marks)):null;
  if(!this.s.seen[i]){this.s.seen[i]=1;g.ui.toast(seas[i][4],5)}
  if(!resume)this.s.track='';this.slide=null;this.nextSlide=9;g.ui.area([seas[i][1],seas[i][2]],'r'+i);g.ui.quest(g);this.tick(0)
 }
 // ── 走路往來 ──  靠近一區先在遠處一段一段搭好；跨過圈子時只換座標原點，畫面不黑、腳步不停
 get roam(){const g=this.g;return !!g.wild&&g.place==='field'&&g.wild.on}
 finish(){const q=this.ghost;if(!q)return null;if(q.steps){let r;while(!(r=q.steps.next()).done);this.raise(r.value)}return q.scene}
 raise(scene){
  const q=this.ghost,g=this.g,h=regions[q.i];q.steps=null;q.scene=scene;q.show=0;scene.root.position.set(h.x,h.y,h.z);scene.root.updateMatrixWorld(true);
  for(const [,b] of scene.near)b.visible=false;
  for(const o of scene.root.children){o.userData.was=o.visible;o.userData.held=true;o.visible=false}
  if(scene.env.ice)scene.env.ice.u.uIceO.value.set(h.x,h.z);g.gi?.attach(scene.root)
 }
 drop(){const q=this.ghost;if(!q)return;if(q.steps)this.finish();q.scene?.dispose();this.ghost=null;this.g.shade.dirty=true}
 approach(dt){
  const g=this.g,P=g.p.p;if(!this.roam){if(g.W.lean)g.W.lean=null;return}
  const {q,d}=nearest(P.x,P.z),R=g.q.low?480:600;let o=this.ghost;
  g.W.lean=d<R?{tod:TOD[q.i],k:1-smooth(IN+4,g.q.low?460:540,d)}:null;
  if(o&&(o.i!==q.i||d>R+170)){if(o.i!==q.i||d>R+170)this.drop();o=null}
  if(!o&&d<R){o=this.ghost={i:q.i,steps:reachSteps(g,q.i),scene:null,ready:false,show:0};return}
  if(!o)return;
  if(o.steps){if(d<IN+14)this.finish();else for(const t=performance.now();o.steps&&performance.now()-t<(g.q.low?3:4);){const r=o.steps.next();if(r.done)this.raise(r.value)}if(d>=IN)return}
  const S=o.scene,L=S.root.children;
  if(!o.ready){for(let n=0;n<2&&o.show<L.length;n++){const c=L[o.show++];c.visible=c.userData.was;c.userData.held=false}if(o.show>=L.length){o.ready=true;o.face=0}}
  else if(o.face<12){const n=o.face++;if(charts[o.i].some(m=>m.kind==='npc'&&m.n===n))this.face(n);else if(n===11)this.walkers??=walkers(g,{g:g.scene},[])}
  if(o.ready){
   const lp=this.lp??=new T.Vector3(),lc=this.lc??=new T.Vector3(),h=regions[o.i];lp.set(P.x-h.x,P.y-h.y,P.z-h.z);lc.copy(g.camera.position).sub(S.root.position);
   S.showVillage?.(lp);S.forest?.update(lc,false,null);if(S.clock)S.clock.value=g.time;for(const [m,b] of S.near)b.visible=this.available(m)&&distance(lp,m)<(g.q.low?62:94)
  }
  if(d<IN&&g.mode==='play')this.walkIn(q.i)
 }
 // 人、隊友、鏡頭一起移到新的原點
 rebase(x,y,z){
  const g=this.g,p=g.p,a=g.ally;
  p.p.x+=x;p.p.y+=y;p.p.z+=z;p.y+=y;p.safe.x+=x;p.safe.y+=y;p.safe.z+=z;p.h.shift(x,y,z);p.h.root.updateMatrixWorld(true);
  a.p.x+=x;a.p.y+=y;a.p.z+=z;a.h.shift(x,y,z);for(const t of a.trail){t.x+=x;t.z+=z}
  if(g.cam.f){g.cam.f.x+=x;g.cam.f.y+=y;g.cam.f.z+=z}g.camera.position.x+=x;g.camera.position.y+=y;g.camera.position.z+=z;g.camera.updateMatrixWorld();
  if(g.hazeY!=null)g.hazeY+=y;g.touch?.sword?.clear?.();g.fx.clear();g.shade.dirty=true
 }
 walkIn(i){
  const g=this.g,h=regions[i],scene=this.finish();this.ghost=null;g.clearFoes();g.p.lock=null;
  this.open(i,scene);this.rebase(-h.x,-h.y,-h.z);this.settle(i,true);g.save()
 }
 walkOut(){
  if(this.artist)this.people[7].stop();
  this.artist=this.pier=this.watch=this.yard=this.banks=null;this.room?.dispose();this.room=null;
  const g=this.g,i=this.i,h=regions[i],S=this.scene;g.clearFoes();g.p.lock=null;g.p.iceK=null;g.p.load=0;
  this.walkers?.moveTo(g.envs.field,[]);this.people.forEach(h=>h.root.visible=false);
  if(this.slide){this.slide=null}this.scene=null;this.i=-1;
  g.place='field';g.env=g.envs.field;g.W.tod=this.tod;g.W.lean={tod:TOD[i],k:1};g.zone=null;
  S.root.position.set(h.x,h.y,h.z);if(S.env.ice)S.env.ice.u.uIceO.value.set(h.x,h.z);S.root.updateMatrixWorld(true);
  this.ghost={i,steps:null,scene:S,ready:true,show:1e9,face:12};
  for(const h of Object.values(g.npc))h.root.visible=true;
  g.wild.frame();this.rebase(h.x,h.y,h.z);g.W.setTime();g.ui.quest(g);g.save()
 }
 restorePaths(){this.walkers.moveTo(this.scene.env,portPaths(this.scene.env,this.i))}
 go(q){
  const g=this.g;
  if(g.fight()||!['field','reach'].includes(g.place)||g.p.dead||g.p.state!=='free')return g.ui.toast('請在野外脫離戰鬥並站穩後再出發');
  if(g.ui.pan)g.ui.close();
  if(q.sea==null)return g.travel(q);
  g.fade(()=>{this.enter(q);if(q.plaque&&board(q.sea,this.s)?.id===q.plaque)this.s.track=q.plaque;g.save()})
 }
 guide(){
  if(this.below)return this.room.guide();
  const s=this.s,i=this.i;if(i<0)return null;
  const way=this.g.wild?.target();if(way)return way;
  const tale=this.g.tales?.guide(i);if(tale)return tale;
  const list=this.local,find=k=>list.find(m=>m.kind===k);
  const plaque=board(i,s);if(plaque&&s.track===plaque.id)return plaque;
  if(i===3&&s.step>=11&&s.track===trailKey&&found(s)<7)return trail[found(s)];
  const m=list.find(a=>a.id===s.track);
  if(m){
   if(!m.job)return m;
   const n=m.n,t=s.tasks[m.id];
   if(!t||t>=prize[n]+1)return nav(m,m.name+' · '+m.job);
   const next=list.filter(a=>a.kind===['ore','rune','letter','foe','box'][n]&&this.available(a)&&!(this.delay[a.id]>this.g.playT))
    .sort((a,b)=>distance(a,this.g.p.p)-distance(b,this.g.p.p))[0];
   return next?nav(next,m.job+' · '+jobs[n]):m
  }
  if(this.chapter!==i)return nav(find('port'),this.chapter>=8?'外航完結 · 回到渡口':'下一站 · '+seas[this.chapter][1]);
  const n=s.step%3;
  if(n===2)return i===7||s.fallen[i]?nav(find('port'),i===7?'選擇首批貨物':'點亮航燈'):find('chief');
  return list.find(a=>a.kind==='story'&&a.n===n)
 }
 save(){this.g.ui.quest(this.g);this.g.save()}
 track(m){this.g.wild?.head('');if(this.g.tales)this.g.tales.track='';this.s.track=m?.id||'';if(this.g.ui.pan)this.g.ui.close();this.save()}
 progress(n){
  const m=this.local.find(m=>m.job&&m.n===n);if(!m)return;
  const tasks=this.s.tasks,t=tasks[m.id];
  if(t>=1&&t<=prize[n]){tasks[m.id]++;this.g.ui.toast(m.job+'　'+t+' / '+prize[n]+(t===prize[n]?'　回報 '+m.name:''),3)}
 }
 talk(name,lines,cb){
  const g=this.g;g.mode='talk';g.p.v.set(0,0,0);g.ui.talk(name,lines,()=>{g.mode='play';cb?.()})
 }
 person(m){
  const g=this.g,n=m.n,t=this.s.tasks[m.id]||0,V=voices[this.i][n],told=g.tales?.turn(this.i+'-'+n,this.i);
  if(told)return told.fresh?g.tales.ask(told.t,m.name):g.tales.run(told.t);
  const hour=g.W?.hour?.()??12,word=this.s.step>=24?V[2]:hour%24<6||hour%24>=19?V[1]:V[0],hail=f=>{const h=this.people[n];if(!h||h.hailed)return f();h.hailed=true;this.talk(m.name,[word],f)};
  if(n===5)return hail(()=>g.ui.forge(g));
  if(n===6){
   const h=this.people[n];h?.play('yes');
   return hail(()=>g.ui.stall(g,'r'+this.i))
  }
  if(n===7)return g.ui.choice('守燈人 '+m.name+'\n'+word,[['歇一晚','免費回復體力與生命',()=>{g.p.heal(1);g.p.st=100;g.ui.toast('爐火又暖了起來')}],['問路況','當班守燈人的提醒',()=>{const h=g.W.hour();this.talk(m.name,[shift(h)[0]+' · '+lookout(this.i,h<6||h>=18)])}],['問近況','本地消息',()=>this.talk(m.name,[news(this.i,this.s),...dockEcho(this.i,this.s)])],['聽傳聞','隱藏首領',()=>this.talk(m.name,['暮鴉礁、極光廢村、迴聲礦脈各有一頭藏起來的怪物。','在當地打開四只封蠟貨箱，牠就會在西北方現身。'])]]);
  if(t===9)return this.talk(m.name,[V[3]]);
  if(t>prize[n]){
   this.s.tasks[m.id]=9;this.s.track='';g.p.gain(5600,680+this.i*60);g.p.pot++;this.save();
   return this.talk(m.name,[V[2],'收到 '+(680+this.i*60).toLocaleString()+' 珂爾與回復藥水 ×1。'])
  }
  const take=()=>{if(!t)this.s.tasks[m.id]=n===4?1+Math.min(2,this.boxes(this.i)):1;this.track(m)};
  g.ui.choice(m.name+'　／　'+m.job+'\n'+V[0]+V[1],[[t?'繼續追蹤':'接受委託',jobs[n],take],['稍後再談','',()=>{}]])
 }
 use(m){
  const g=this.g,s=this.s,n=m.n,i=this.i,row=seas[i];
  if(!this.available(m))return;
  if(m.kind==='npc')return this.person(m);
  if(m.kind==='port'){
   if(this.chapter===i&&s.step%3===2&&(i===7||s.fallen[i])){
    const finish=choice=>{s.step++;s.end=choice;s.track='';g.p.gain(16000,1800);this.save();
     this.talk(row[3],[row[8],choice?(choice==='coal'?'爐炭先到了村子。夜裡，煙囪一根一根地冒起了白煙。':'備纜送到了塔下。天還沒亮，渡隊就把剩下的人接了回來。'):'獲得 1,800 珂爾。下一站 · '+seas[i+1][1]],()=>g.ui.open('map'))};
    if(i===7)return g.ui.choice(row[6],[['先送爐炭','讓村民過冬',()=>finish('coal')],['先送備纜','讓渡隊多跑一趟',()=>finish('line')]]);
    return finish('')
   }
   return g.ui.open('map')
  }
  if(m.kind==='story'){
   if(i===5&&n===1&&s.step>=17){this.room??=cellar(this);return this.room.enter()}
   if(i===0&&n===0&&s.step>0)return g.ui.choice("燈市售票窗",[["購買補給","渡隊留下的藥品與物資",()=>g.ui.stall(g,"r0")],["查看票根",row[6],()=>this.talk(row[3],[row[6]])]]);
   if(s.step!==i*3+n)return this.talk(row[1],[s.step>i*3+n?row[n===0?6:8]:'先循著前一站留下的線索走。']);
   signal(g,m,i);s.step++;if(i===3&&n===1){s.track='';this.save();return this.talk(row[3],[row[8],'沿腳印向西調查紅旗。可在任務頁追蹤「七雙鞋」，或先討伐斷桅劫掠者。'])}if(i===4&&n===1)g.ui.toast('避雪閘開啟 · 沿青燈往西可避開落冰',6);s.track='';this.save();return this.talk(row[3],n===0?[row[4],row[6]]:[row[7],i===5?"再碰一次井蓋可下井。討伐夜幕巡檢後回港。":i===7?row[6]:s.fallen[i]?'守衛已倒下，回渡口點亮航燈。':'前方傳來沉重的腳步聲。擊敗'+chiefs[i]+'，回渡口點亮航燈。'])
  }
  if(m.kind==='rune'||m.kind==='letter'){
   this.progress(m.kind==='rune'?1:2);g.ui.toast(m.kind==='rune'?'拓下第三渡隊的船印':'信筒的銅片落了下去')
  }else{
   const box=m.kind==='box',k=(i+n)%6,qty=box?3:i===6&&k===3?6:2;
   if(box){s.boxes[m.id]=1;g.p.gain(700,240);this.progress(4)}
   else{s.stock[m.id]=Math.ceil(g.playT)+90;this.progress(0)}
   g.p.mat[goods[k]]+=qty;g.ui.gain2(goodsName[k],qty);g.snd.play('get');
   if(box&&this.boxes(i)===4&&[3,5,6].includes(i))g.ui.toast('西北方傳來異響，隱藏首領現身！',4)
  }
  if(m.id===s.track)s.track='';this.save()
 }
 *inters(){
  if(this.below){yield* this.room.points;return}
  if(this.watch)yield this.watch.point;
  if(this.yard?.loaded())yield this.yard.point;
  const plaque=board(this.i,this.s);
  if(plaque)yield {...plaque,l:'閱讀 · '+plaque.name,f:()=>{if(this.s.track===plaque.id){this.s.track='';this.save()}if(this.i===3)engrave(this);this.talk(plaque.name,plaque.lines)}};
  if(this.i===3&&this.s.step>=11){
   const n=found(this.s);
   if(n<7)yield {...trail[n],l:'調查 · '+trail[n].title,f:()=>examine(this,n)}
  }
  if(this.scene?.ride){yield* this.scene.ride.stops;yield* this.scene.ride.desks}
  for(const m of this.local)if(!['chief','foe'].includes(m.kind)&&this.available(m)){
   const label=this.i===5&&m.kind==="story"&&m.n===1&&this.s.step>=17?"進入井下暖房":this.i===0&&m.kind==='story'&&m.n===0&&this.s.step>0?'售票窗 · 補給':m.kind==='npc'?m.name+' · '+(this.g.tales?.turn(this.i+'-'+m.n,this.i)?.l||m.job||['鍛造','補給','旅店'][m.n-5]):m.kind==='port'&&this.guide()?.kind==='port'?this.guide().name:m.name;
   yield {...m,...(this.artist&&m.kind==='npc'&&m.n===7?{x:this.people[7].root.position.x,z:this.people[7].root.position.z}:{}),r:3.6,l:label,f:()=>this.use(m)}
  }
 }
 kill(f){
  const m=f.route;if(!m)return;
  this.delay[m.id]=this.g.playT+70;
  if(m.kind==='chief'){this.s.fallen[m.n]=1;this.g.ui.toast('討伐完成　'+m.name,4)}
  else this.progress(3);
  if(this.s.track===m.id)this.s.track='';this.save()
 }
 spawn(m){
  const g=this.g,b=m.kind==='chief',j=m.n%4,type=b?beasts[m.n]:types[(j===3?this.i: j)%3],k=b?m.n:(this.i*4+j)%10;
  const f=g.spawn(type,m.x,m.z),giant=b?silhouette(m.n,type):null,scale=b?giant.size:.9+j*.09;
  f.route=m;f.name=m.name;f.D={...f.D,lv:43+this.i+(b?4:0),col:b?2500:180+this.i*33,exp:b?43000:6700,h:b?giant.height:f.D.h*scale,dmg:b?.155+m.n*.006:.06+.007*this.i+.006*j};
  f.max=f.hp=b?chiefHP(m.n):Math.round(f.max*(1+this.i*.12+j*.07));f.r=b?giant.radius:f.r*scale;f.hy=b?giant.height*.48:f.hy*scale;f.m.scale.multiplyScalar(scale);
  f.big=b||f.big;f.mats.forEach(mat=>mat.color?.lerp(new T.Color(b?0xe28a40:seas[this.i][11]),b?.38:.12+j*.07));
  if(!b)installForm(f,variantFor(type,this.i,j));if(b)f.crown=crown(f,m.n);f.special={k,wait:b?.35:1.1+j*.35};return f
 }
 skill(f,dt){
  const g=this.g,S=f.special;if(!f.alive&&S?.cast){S.cast.edge?.dispose();S.cast.warn.end();S.cast=null}if(!S||!f.alive||g.mode!=='play')return;
  if(S.cast){
   if(f.st==='stag'||f.down){S.cast.warn.end();S.cast.edge?.dispose();S.cast=null;return}
   const c=S.cast;if((c.left-=dt)>0){c.edge?.update();return}c.edge?.dispose();
   const {x,z,a,r,w,ang}=c,dx=g.p.p.x-x,dz=g.p.p.z-z,d=Math.hypot(dx,dz),front=dx*Math.sin(a)+dz*Math.cos(a);
   if(w?front>0&&front<r&&Math.abs(dx*Math.cos(a)-dz*Math.sin(a))<w:d<r&&(!ang||front>d*Math.cos(ang)))g.p.hurt(f.D.dmg*1.2,c,{knock:6});
   if(f.crown){S.repeatBase=c.second;f.crown.impact(c);shock(g,c,S.k)}g.fx.chunk(new T.Vector3(x,c.y,z),14,4,.6,4);g.snd.play('slam',f.p);S.cast=null;return
  }
  if(!f.aware||f.st!=='chase'||(S.wait-=dt)>0)return;
  const alt=useSecond(f),[name,shape,,d,r]=(alt?second:techniques)[S.k],a=Math.atan2(g.p.p.x-f.p.x,g.p.p.z-f.p.z);
  const c={second:alt,x:f.p.x,z:f.p.z,y:f.p.y,a,r,w:shape==='直線'?3:0,ang:shape==='扇形'?1.25:0,d,left:d};
  if(f.crown)c.edge=warning(g,c,S.k);c.warn=g.fx.telegraph(c);S.cast=c;S.wait=f.route.kind==='chief'?(f.hp<f.max/2?2:3.8):6;
  f.yaw=a;f.cd=d+.35;f.v.set(0,0,0);if(f.crown)windup(f,d);else f.an({wolf:'growl',crab:'threat',guard:'alert'}[f.base]);g.ui.toast(f.name+(alt?' · 二階 · ':' · ')+name,d)
 }
 tick(dt){
  const g=this.g,P=g.p.p,W=g.W,i=this.i;
  if(i<0)return this.approach(dt);
  if(this.below){this.room.tick(dt);return}
  this.scene.trail?.update(this.s,g.time);
  this.scene.board?.update(this.s,g.time);
  this.watch?.tick(dt,g.time);
  const home=this.scene.home,far=Math.hypot(P.x,P.z);
  if(home&&far>OUT&&g.mode==='play'&&!g.p.dead)return this.walkOut();
  if(home){W.weather(dt);W.setTime(dt)}
  this.scene.ride?.tick(dt);
  if(this.scene.ride&&g.mode==="play")this.scene.ride.stops.forEach((s,n)=>{if(distance(P,s)<9)this.scene.ride.move(n)});
  for(const site of this.scene.sites)site.update(this.s.step,dt,g.time,P);
  this.scene.lane?.update(this.s.step,dt,g.time,P);
  this.scene.env.ice?.update(dt);
  this.walkers.update(dt,P);this.pier?.tick(this.walkers.pool,dt);carvingTick(this,dt);ambience(g,this.scene.ambient,dt);
  this.scene.showVillage?.(P);
  this.scene.forest?.update(P,false,g.camera);
  W.mats.glass.emissiveIntensity=.36+2.1*W.night;
  if(this.scene.clock)this.scene.clock.value=g.time;
  if(i===4&&g.mode==='play'&&!g.p.dead){
   const s=this.slide;
   this.scene.snowfall.tick(dt);this.banks.walk(g.p);
   if(s){
    if((s.d-=dt)<=0){
     const point=new T.Vector3(s.x,s.y,s.z);
     g.fx.snow(point,34,6);g.fx.chunk(point,36,7,.9,9);g.snd.play('slam',point);
     if(!sheltered(this.s.step,P)&&distance(P,s)<s.r)g.p.hurt(.14,s,{knock:9});
     this.banks.land(s);this.slide=null
    }
   }else if(!sheltered(this.s.step,P)&&P.z<60&&(this.nextSlide-=dt)<=0){
    this.slide={x:P.x,y:P.y,z:P.z,d:2.4,r:5.6};this.nextSlide=13;
    this.scene.snowfall.start(this.slide);
    g.fx.telegraph(this.slide);g.ui.toast('冰壁崩落 · 離開紅圈',2)
   }
  }
  W.sun.target.position.copy(P);W.sun.position.copy(P).addScaledVector(W.su.uSun.value,145);W.sun.position.y=Math.max(P.y+44,W.sun.position.y);
  for(const light of W.pool)light.intensity=0;
  if(i===5||i===6){const k=1-smooth(190,IN,far);W.hemi.intensity=lerp(W.hemi.intensity,1.45,k);W.sun.intensity=lerp(W.sun.intensity,1.2,k);W.sun.color.lerp(this.moon??=new T.Color(0xbddafe),k)} // 廢村和礦脈裡面另有補光，靠近圈外慢慢收掉
  if(this.scene.glow)this.scene.glow.position.y=Math.sin(g.time*.53)*6;
  for(const [m,o] of this.scene.near)o.visible=this.available(m)&&distance(P,m)<(g.q.low?62:94);
  for(const [index,h] of this.people.entries()){
   if(this.artist&&index===7)continue;
   const d=distance(h.root.position,P);h.root.visible=d<(g.q.low?42:66);
   if(d<6)h.root.rotation.y=Math.atan2(P.x-h.root.position.x,P.z-h.root.position.z);
   if(h.root.visible&&index>=5&&index<=7){
    const near=d<4;
    if(near&&!h.greeted){h.play(index===6?'wave':'yes');h.greeted=true}
    if(d>7)h.greeted=false;
    if(!near&&g.mode==='play'&&g.time>=(h.nextWork||0)){
     h.play(shift(g.W.hour())[index-4]);h.nextWork=g.time+11+i+2*(index-5);
    }
   }
   if(h.root.visible){
    const act=h.act,before=act?.t;
    h.update(dt);
    if(index===5&&d<17&&act?.n==='plant'&&h.mal&&
       ([.61,1.31,2.01].some(t=>before<t&&act.t>=t))){
     const head=h.mal.localToWorld(new T.Vector3(0,.52,0));
     g.fx.burst(1,head,g.q.low?5:10,1.8,.28,.073,['#ffb34e','#ffeab3'],{up:1.45,grav:-10,drag:2});
     g.snd.play('hammer',head,.24*(1-d/17))
    }
   }
  }
  for(const f of g.foes)if(f.route&&!f.gone){
   if(f.alive&&distance(f.p,P)>72)f.dispose();else {this.skill(f,dt);f.crown?.update(g.time,dt)}
  }
  g.foes=g.foes.filter(f=>!f.gone);
  if(g.mode==='play'&&!g.p.dead)for(const m of this.local){
   if((m.kind==='foe'||m.kind==='chief')&&distance(P,m)<44&&this.available(m)&&!(this.delay[m.id]>g.playT)&&!g.foes.some(f=>f.route===m))this.spawn(m)
  }
 }
}
