// 雪原工坊。每次操作只前進一格，最後一格結算，讀檔不再派獎。
import {Kit,mat4} from './build.js';
import {fromStop} from './land.js';
import {MAT} from './data.js';
export const jobs={
 w3:{name:'秤石街的雙盤秤',item:'resin',person:'sava',
  steps:[
   ['空盤偏左，秤桿左側還掛著一層薄冰。','刮掉左盤的冰','先放皮貨',0],
   ['兩邊已平。皮貨重五格，右盤有三格砝碼。','再加三格','再加兩格',1],
   ['左盤滴下水來，指針朝右偏了一格。','卸下一格砝碼','加一格砝碼',0]],
  done:'兩盤齊平。濕皮和乾皮，從今天起分欄記帳。'},
 w4:{name:'分燈浦的雙色航標',item:'salt',person:'tilo',
  steps:[
   ['金光照東，藍光照南。先把東道的燈罩裝上。','藍罩','金罩',1],
   ['兩道光疊在同一面雪牆上。','插入分光隔板','再添燈油',0],
   ['南岸的船夫打了兩次信號，等你試燈。','打開東窗','打開南窗',1]],
  done:'東道金光，南道藍光。船夫在對岸舉起了燈。'},
 w6:{name:'風鈴坳的試音架',item:'wire',person:'silu',
  steps:[
   ['長管低，短管高。值夜人要先聽最低的一聲。','敲短管','敲長管',1],
   ['風聲蓋住了尾音，管口積了一圈霜。','清掉管口的霜','堵住管口',0],
   ['讓最後一聲越過山口，用最高的音收尾。','敲短管','敲長管',0]],
  done:'三聲清亮。風越過北嶺，巡夜人已經回到山口。'}
};
export const progress=s=>Object.fromEntries(Object.keys(jobs).map(id=>{
 const n=s?.[id];return [id,Number.isInteger(n)&&n>=0&&n<=3?n:0]
}));
export function operate(g,id){
 const job=jobs[id],state=g.wild.work,n=state[id],step=job.steps[n];
 if(!step)return g.ui.toast(job.done,4);
 const pick=i=>{
  if(g.wild.work!==state||state[id]!==n)return;
  if(i!==step[3]){g.snd.play('ui');g.ui.toast('還差一點。看清工坊的提示，再試一次。',3);return}
  state[id]++;
  const h=g.folk.human(job.person);
  if(h&&!h.talk)h.play(n===2?'wave':'yes');
  g.snd.play(n===2?'quest':'stake',g.p.p);
  if(n===2){
   g.p.mat[job.item]+=3;g.ui.gain2(MAT[job.item],3);g.ui.toast(job.done,5);
  }else g.ui.toast('機關已就位。再操作一次，接著做下一步。',3);
  g.save()
 };
 g.ui.choice(job.name+'　'+(n+1)+' / 3\n'+step[0],[[step[1],'',()=>pick(0)],[step[2],'',()=>pick(1)],['稍後再做','',()=>{}]])
}
export function* workPoints(g,stops,x,z){
 for(const s of stops){
  const job=jobs[s.id];if(!job||Math.hypot(x-s.bx,z-s.bz)>18)continue;
  const [a,b]=fromStop(s,0,3.6);
  yield {x:a,z:b,r:2.55,l:job.name+(g.wild.work[s.id]===3?' ✓':''),f:()=>operate(g,s.id)}
 }
}
const wood='#78462b',gold='#e3b864',iron='#49566a';
export function bench(k,id){
 if(!jobs[id])return;
 k.at(mat4(0,0,3.6),()=>{
  for(const x of [-1.15,1.15]){
   k.box('wood',.18,1.1,.68,mat4(x,.5,0),wood);
   k.box('iron',.23,.14,.75,mat4(x,.16,0),iron)
  }
  k.box('wood',2.8,.16,.97,mat4(0,1,0),wood);
  k.box('iron',2.83,.065,1,mat4(0,1.06,0),gold);
  k.box('cloth',1.5,.62,.04,mat4(0,.68,.5),{w3:'#913c30',w4:'#315d83',w6:'#38645a'}[id]);
  for(const x of [-.5,0,.5])k.box('iron',.22,.22,.05,mat4(x,.68,.54,0,0,.785),gold);
  if(id==='w3')k.cyl('iron',.075,.16,1.22,mat4(0,1.66,0),iron);
  else{
   for(const x of [-1.13,1.13])k.cyl('wood',.08,.08,1.97,mat4(x,2,0),wood);
   k.box('wood',2.72,.14,.25,mat4(0,2.96,0),wood);
   k.box('snow',2.82,.15,.39,mat4(0,3.08,0),'#e4f4fc')
  }
 })
}
// 只為三個站點各建一組可動零件，遠處停算。
export function mechanism(mats,id){
 const k=new Kit(),scale=id==='w3',light=id==='w4';
 if(scale){
  k.box('iron',2.36,.09,.11,mat4(),gold);
  for(const x of [-1,1]){
   for(const d of [-1,1])k.beam('iron',[x,0,0],[x,-.65,d*.3],.024,.024,iron);
   k.cyl('iron',.42,.24,.15,mat4(x,-.7,0),gold,14)
  }
 }else if(light){
  for(const x of [-.56,.56]){
   k.cyl('iron',.025,.025,.4,mat4(x,-.2,0),gold,8,true);
   k.cyl('iron',.28,.33,.73,mat4(x,-.78,0),x<0?'#64dcff':'#ffaf43',8,true);
   for(const y of [-.39,-1.16])k.cyl('iron',.37,.38,.085,mat4(x,y,0),iron)
  }
 }else for(let i=0;i<5;i++){
  const x=(i-2)*.39,d=1.47-i*.21;
  k.cyl('iron',.018,.018,.25,mat4(x,-.125,0),iron,8,true);
  k.cyl('iron',.093,.093,d,mat4(x,-.25-d/2,0),gold,10,true)
 }
 const m=k.build(mats,{cast:false});m.position.set(0,scale?2.28:2.9,3.6);
 const flag=new Kit();flag.box('cloth',.85,.48,.03,mat4(0,0,0),'#bd3925');
 flag.box('iron',.25,.25,.04,mat4(0,0,0,0,0,.785),gold);
 const badge=flag.build(mats,{cast:false});badge.position.set(0,.69,4.18);badge.visible=false;
 let last=-1,elapsed=0;
 return {m,badge,update(n,dt,t){
  if(last!==n){elapsed=last<0?4:0;last=n}
  elapsed+=dt;badge.visible=n===3;
  const impulse=Math.sin(10*elapsed)*Math.exp(-2.6*elapsed);
  const axis=light?'y':'z',target=scale?[-.21,0,.14,0][n]:light?[1.18,.82,.48,0][n]:.09*Math.sin(t*2.5);
  m.rotation[axis]+=(target+impulse*.22-m.rotation[axis])*(1-Math.exp(-dt*10))
 }}
}
