// 手寫故事的流程：接下、走到下一步、選擇、結局、旗標、存檔。文字都在 stories.js。
// 狀態只有數字：n 是 0 沒接、1 起是進行到第幾步、steps.length+1 是做完；e 是選了哪個結局；v 是中途選的東西。
import * as T from 'three';
import {tales,taleById,spots} from './stories.js';
import {byId,places} from './gazetteer.js';
import {byName,echoes} from './residents.js';
import {seas,charts} from './routes.js';
import {MAT} from './data.js';
const has=(P,need)=>Object.entries(need||{}).every(([k,n])=>(k==='pot'?P.pot:P.mat[k])>=n);
const listing=o=>Object.entries(o||{}).map(([k,n])=>(MAT[k]||(k==='pot'?'回復藥水':k))+' ×'+n).join('、');
const isNight=h=>h<6||h>=20;
// 地點型的現場避開原有的站點，站在旁邊
export const aside=id=>{const p=byId[id],s=id.slice(-1);if(s==='a')return {x:0,z:136};if(s==='b'||s==='c')return {x:p.x+5.2,z:p.z+(id==='r4c'?9.4:3.4)};
 const r=Math.hypot(p.x,p.z),u=-p.x/r,v=-p.z/r;return {x:p.x+u*1.2-v*-4.2,z:p.z+v*1.2+u*-4.2}}; // 舊址和哨站：站在場景前面偏一側
export const nameOf=id=>{if(byName[id])return byName[id].zh;const m=/^(\d)-(\d)$/.exec(id);return m?charts[+m[1]].find(q=>q.kind==='npc'&&q.n===+m[2]).name:({beran:'貝蘭',hedda:'荷妲',tavi:'塔維',rowan:'洛棠'})[id]||id};
export class Tales{
 constructor(g){this.g=g;this.restore()}
 restore(d={}){
  this.s={};this.track=typeof d.track==='string'&&taleById[d.track]?d.track:'';this.heard=d.heard&&typeof d.heard==='object'?{...d.heard}:{};
  this.seen=Object.fromEntries((Array.isArray(d.seen)?d.seen:[]).filter(k=>byId[k]).map(k=>[k,1]));
  for(const t of tales){const a=d.s?.[t.id]||{},n=Number.isInteger(a.n)?Math.max(0,Math.min(t.steps.length+1,a.n)):0,v={};
   if(a.v&&typeof a.v==='object')for(const st of t.steps)if(st.pick&&st.pick.of.some(o=>o[2]===a.v[st.pick.key]))v[st.pick.key]=a.v[st.pick.key];
   const last=t.steps[t.steps.length-1].ends.length;this.s[t.id]={n,e:Number.isInteger(a.e)?Math.max(0,Math.min(last-1,a.e)):0,v}}
  this.hunt=null;this.apply()
 }
 dump(){const s={};for(const t of tales){const q=this.s[t.id];if(q.n)s[t.id]={n:q.n,e:q.e,v:{...q.v}}}return {s,track:this.track,heard:{...this.heard},seen:Object.keys(this.seen)}}
 visit(id){if(this.seen[id])return;this.seen[id]=1;const n=Object.keys(this.seen).length;if(n===places.length)this.g.ui.toast('五十六處都走過了。地誌最後一頁，你可以簽名',5)}
 done(id){return this.s[id].n>taleById[id].steps.length}
 active(t){const q=this.s[t.id];return q.n>0&&q.n<=t.steps.length}
 step(t){return t.steps[this.s[t.id].n-1]}
 end(id){return this.done(id)?taleById[id].steps.at(-1).ends[this.s[id].e]:null}
 get titles(){return tales.filter(t=>this.done(t.id)).map(t=>t.title)}
 // 居民說話和世界變化都看這一張表
 facts(){
  const g=this.g,V=g.voyage,f={q:g.Q.i,up:g.flag==='up'&&g.Q.i>=11,stay:g.flag==='stay'&&g.Q.i>=11,crab:!!g.crabX,plates:g.hungN||0,stamps:V?.book?.length||0,mail:!!V&&V.done('mail'),column:g.lampL?.includes(3),sea:g.crossing?.s?.step>=24,mailEnd:V?.done('mail')?V.end.mail:null,tea:V?.done('tea')?V.end.tea:null,rope:!!V&&V.done('rope'),song:!!V&&V.done('song'),roads:Object.keys(g.wild?.seen||{}).length,cart:!!g.wild?.seen.w8,stair:!!g.wild?.seen.stair28};
  for(const t of tales)if(this.done(t.id)){Object.assign(f,this.end(t.id)[2],t.flag?.(this.s[t.id].v)||{})}
  const sled=this.s.sled;if(sled.n>5){if(sled.v.load==='horst')f.sledLeft=true;else if(sled.v.load)f.sled=true}
  return f
 }
 flags(){
  const o={},f=this.facts(),put=(k,v)=>{o['flag_f029_'+k]=!!v};
  for(const t of tales)put(t.id+'_tale_settled',this.done(t.id));
  for(const id of ['tare','sole','blue','receipt','pipe'])put(id+'_second_choice',f[id]===2);
  put('horst_reached_pinehold',f.sled);put('ninth_notch_filed',f.notch===true);put('grit_on_shoal',f.gritShoal);put('grit_on_bay',f.gritBay);
  put('sixth_pile_set',f.pile);put('owl_nest_spared',f.pile&&f.owl);put('bell_tree_spared',f.pile&&f.bell);
  put('second_line_told',f.line===true);put('seventh_light_reported',f.seventh===true);
  put('eighth_ticket_clipped',f.ticket===true);put('trap_bells_restored',f.bells===true);put('sunken_village_raised',f.village===true);put('raven_name_shared',f.ravens===true);
  put('seventh_pair_returned',f.shoes===true);put('flues_opened',f.flues===true);put('missing_beat_kept',f.beat===true);put('parcel_sent_down',f.parcel==='down');
  return o
 }
 // 讀檔和每走一步之後，把留在湖上的改變補回去
 apply(){
  const ice=this.g.W?.ice,G=this.s.grit,t=taleById.grit;if(!ice)return;
  t.steps.forEach((st,i)=>{if(st.thick&&G.n>i+1){const p=spots[st.at.slice(1)];ice.thicken(p.x,p.z,...st.thick)}});
  if(this.done('grit')||G.v.way){if(G.v.way==='shoal')ice.thicken(74,20,22,.9);else if(G.v.way==='bay')ice.thicken(146,4,24,.9)}
  if(this.done('pile'))taleById.pile.done(this.g);
  this.g.hamlets?.refresh(this.facts(),this.s)
 }
 // ── 位置 ──
 where(at,zone){
  const k=at[0],id=at.slice(1);
  if(k==='#')return spots[id];
  if(k==='%')return aside(id);
  if(k==='!'){const h=this.g.npc?.[id];return h?{x:h.root.position.x,z:h.root.position.z}:null}
  if(zone>=0)return charts[zone].find(m=>m.kind==='npc'&&m.id===id.replace(/^(\d)-(\d)$/,'$1-npc$2'));
  return this.g.folk?.at(id)||null
 }
 guide(zone){
  const t=taleById[this.track];if(!t||!this.active(t))return null;
  const st=this.step(t);if(t.zone!==zone)return null;
  const p=this.where(st.at,zone);return p&&{x:p.x,z:p.z,name:st.todo,kind:'tale'}
 }
 title(){const t=taleById[this.track];return t&&this.active(t)?this.step(t).todo:null}
 nameOf(id){return nameOf(taleById[id].giver)}
 follow(id){this.track=id;if(id){if(this.g.voyage)this.g.voyage.track='';if(this.g.crossing)this.g.crossing.s.track=''}this.g.ui.quest(this.g)}
 // ── 找居民說話時，先看有沒有故事輪到這個人 ──
 turn(who,zone){
  for(const t of tales){if(t.zone!==zone)continue;
   if(this.active(t)){const a=this.step(t).at;if(a==='@'+who||a==='!'+who)return {t,l:this.step(t).l}}}
  for(const t of tales)if(t.zone===zone&&t.giver===who&&!this.s[t.id].n)return {t,l:'有事相求',fresh:true};
  return null
 }
 ask(t,name){
  const g=this.g;this.say([t.giver,...t.open],()=>g.ui.choice(t.zh+'　／　'+name+'\n'+t.blurb,[[t.accept,t.steps[0].todo,()=>{this.s[t.id].n=1;this.follow(t.id);g.snd.play('quest');g.ui.toast('故事　'+t.zh,3.4);g.save()}],['晚點再說','',()=>{}]]))
 }
 say([who,...lines],cb){
  const g=this.g,h=who&&(g.folk?.human(who)||g.npc?.[who]),name=who?nameOf(who):null;
  if(g.place==='reach')return g.crossing.talk(name,lines,cb);
  g.say([null,lines,name],cb,h||undefined)
 }
 *inters(zone){
  for(const t of tales){
   if(t.zone!==zone||!this.active(t))continue;
   const st=this.step(t);if(st.at[0]==='@'||st.at[0]==='!')continue;
   if(this.hunt?.t===t)continue;
   const p=this.where(st.at,zone);if(p)yield {x:p.x,z:p.z,r:3.2,l:st.l,f:()=>this.run(t)}
  }
 }
 run(t){
  const g=this.g,q=this.s[t.id],st=this.step(t),P=g.p;
  const stop=(...x)=>this.say(x);
  if(st.need&&!has(P,st.need)){this.follow(t.id);return stop(st.at[0]==='@'?st.at.slice(1):null,st.wait||'還差'+listing(st.need)+'。')}
  if(st.dark&&!isNight(g.W.hour()%24))return g.ui.choice('天還亮著，點了也看不見。',[['坐下來等天黑','時間過到夜裡',()=>g.fade(()=>{g.W.tod=.91;g.W.setTime();g.folk?.settle();g.after(.3,()=>this.run(t))})],['晚點再來','',()=>{}]]);
  if(st.fight&&!this.hunt?.won){const f=st.fight(q.v);if(f){
   const p=this.where(st.at,t.zone),L=[];for(let i=0;i<f[1];i++){const a=i/f[1]*6.28+.6,m=g.spawn(f[0],p.x+Math.cos(a)*9,p.z+Math.sin(a)*9,{quest:'tale'});m.wake();L.push(m)}
   this.hunt={t,L,n:q.n};g.ui.toast('狼衝出來了',2);return}}
  this.hunt=null;
  const say=typeof st.say==='function'?st.say(q.v):st.say;
  const next=()=>{
   if(st.puzzle)return this.puzzle(st.puzzle,()=>this.finish(t));
   if(st.pick)return g.ui.choice(st.pick.q,[...st.pick.of.map(([a,b,v,cost,pot])=>[a,b,()=>{
    if(cost&&!has(P,cost)||pot&&P.pot<pot)return g.ui.toast('身上沒有'+(pot?'回復藥水':listing(cost)),3);
    for(const [k,n] of Object.entries(cost||{}))P.mat[k]-=n;if(pot)P.pot-=pot;q.v[st.pick.key]=v;this.finish(t)}]),['再想想','',()=>{}]]);
   if(st.ends)return g.ui.choice(t.zh,[...st.ends.map(([a,b],k)=>[a,b,()=>this.finish(t,k)]),...(st.ends.length>1?[['再想想','先不決定',()=>{}]]:[])]);
   this.finish(t)
  };
  const talk=()=>this.say(say,next);
  st.rhythm?g.voyage.rhythm(st.rhythm,talk):talk()
 }
 puzzle(z,cb){const g=this.g;g.ui.choice(z.q,z.a.map((a,i)=>[a,'',()=>i===z.ok?this.say([null,z.yes],cb):this.say([null,z.hint],()=>this.puzzle(z,cb))]))}
 finish(t,e=0){
  const g=this.g,q=this.s[t.id],st=this.step(t),P=g.p;if(!st)return;
  for(const [k,n] of Object.entries(st.bring||{}))P.mat[k]-=n;
  q.n++;
  if(this.done(t.id)){
   q.e=e;const pay=t.pay;P.gain(pay.exp,pay.col);for(const [k,n] of Object.entries(pay.items))P.mat[k]+=n;
   if(this.track===t.id)this.track='';this.apply();g.snd.play('quest');g.ui.toast('故事完成　'+t.zh+'　稱號「'+t.title+'」',4.5);
   this.say([null,st.ends[e][3],'收到 '+pay.col.toLocaleString()+' 珂爾、'+listing(pay.items)+'。']);if(g.Q.i>=11||g.flag)g.tell?.()
  }else{this.track=t.id;this.apply();g.snd.play('ui');g.ui.toast(this.step(t).todo,3.6)}
  g.ui.quest(g);g.save()
 }
 // 背著砂走冰面：負擔加重
 get burden(){let k=1;for(const t of tales)if(this.active(t)&&this.step(t).heavy)k=Math.max(k,this.step(t).heavy);return k}
 tick(){
  const H=this.hunt;if(!H)return;
  if(this.s[H.t.id].n!==H.n||this.g.place!=='field'){this.hunt=null;return}
  if(!H.won&&H.L.every(f=>!f.alive)){H.won=true;this.g.after(1.1,()=>{if(this.hunt===H)this.run(H.t)})}
  else if(!H.won&&H.L.every(f=>!f.alive||f.gone)){this.hunt=null}
 }
 echo(k){const L=echoes[k];if(!L)return null;const f=this.facts(),hit=L.filter(([c])=>c(f));if(!hit.length)return null;const fresh=hit.filter(([,t])=>!this.heard['e:'+t.slice(0,8)]),p=(fresh.length?fresh:hit).at(-1);if(!fresh.length)return null;this.heard['e:'+p[1].slice(0,8)]=1;return p[1]}
}
export {tales,taleById,spots};
