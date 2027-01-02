import {trail,trailKey,found,ending,board} from './raven.js';
import { pen } from './lang.js';
import {second} from './rift.js';
import {bestiary} from './bestiary.js';
import * as T from 'three';
import {stories,gazette} from './almanac.js';
import {clone} from 'three/addons/utils/SkeletonUtils.js';
import {seas,chiefs,techniques,charts,routes,enemyNames,jobs,distance} from './routes.js';
import {terrain} from './reaches.js';
import {mean} from './temper.js';
import {floorMap} from './floormap.js';
import {stops,roads} from './land.js';
const pages=[['bag','角色','Character','M12 3a4 4 0 1 0 .01 8A4 4 0 0 0 12 3M4 21v-2q0-5 8-5t8 5v2z'],['log','任務','Quests','M5 3h14v18H5zM9 3v18M12 8h4M12 12h4M12 16h2'],['map','地圖','Atlas','M2 5l7-2 6 2 7-2v16l-7 2-6-2-7 2zM9 3v16M15 5v16'],['moves','招式','Moves','M14 2L4 14h7l-1 8 10-13h-7z'],['set','設定','Settings','M10 2h4l1 3 3 1 3-1 2 4-3 2v3l2 2-2 4-3-1-3 1-1 3H9l-1-3-3-2-2 1-2-4 2-2v-3L1 8l2-4 3 1 3-1zM12 8a4 4 0 1 0 .01 8A4 4 0 0 0 12 8']];
function symbol(d){
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg'),p=document.createElementNS(svg.namespaceURI,'path');
 svg.setAttribute('viewBox','0 0 24 24');p.setAttribute('d',d);svg.append(p);return svg
}
const marks={port:['渡口','#027daf'],story:['章節','#ffa616'],npc:['居民','#35746d'],box:['貨箱','#bd7200'],ore:['採集','#3685c5'],chief:['首領','#bd2e50'],foe:['野獸','#875194'],rune:['拓印','#6856a5'],letter:['信筒','#815c4e']};
const circle=(c,x,y,r,col)=>{c.fillStyle=col;c.beginPath();c.arc(x,y,r,0,7);c.fill()};
export function radar(g,c){
 const w=g.crossing,p=g.p.p;c.fillStyle='#173343';c.fillRect(0,0,240,240);
 if(w.below){
  c.fillStyle="#493839";c.fillRect(62,14,116,212);
  const q=w.guide();
  for(const m of w.room.points)circle(c,120+m.x*7,120+m.z*7,m===q?10:6,m===q?"#ffcc44":"#84cedf");
  g.ui.arrow(c,120+p.x*7,120+p.z*7,g.cam.yaw,10);return
 }
 c.strokeStyle='#385767';for(let i of [40,80,118]){c.beginPath();c.arc(120,120,i,0,7);c.stroke()}
 for(const m of w.local)if(w.available(m)&&distance(p,m)<92)circle(c,120+(m.x-p.x)*1.28,120+(m.z-p.z)*1.28,5,marks[m.kind][1]);
 const q=w.guide();if(q){let s=Math.min(1.28,106/(distance(p,q)||1));circle(c,120+(q.x-p.x)*s,120+(q.z-p.z)*s,8,'#ffcc44')}
 g.ui.arrow(c,120,120,g.cam.yaw,10)
}
function portrait(ui,h){
 const c=h('canvas',{width:292,height:370,'aria-label':'左右拖曳旋轉角色'}),g=ui.G;
 requestAnimationFrame(()=>{
  if(!c.isConnected)return;
  try{
   const r=ui.dollRenderer??=new T.WebGLRenderer({alpha:true,antialias:true});
   r.setSize(c.width,c.height,false);r.outputColorSpace=T.SRGBColorSpace;
   const scene=new T.Scene(),actor=clone(g.p.h.root),camera=new T.PerspectiveCamera(32,c.width/c.height,.03,40);
   actor.visible=true;actor.position.set(0,0,0);actor.rotation.set(0,0,0);actor.traverse(o=>{if(o.isMesh)o.frustumCulled=false});
   scene.add(actor,new T.HemisphereLight(0xfffaff,0xaac5ed,1.9));
   const sun=new T.DirectionalLight(0xffebdd,2.1);sun.position.set(3,5,4);scene.add(sun);
   camera.position.set(0,1.16,3.95);camera.lookAt(0,.93,0);
   function draw(){actor.rotation.y=ui.turn??-.35;r.render(scene,camera);const ctx=pen(c.getContext('2d'));ctx.clearRect(0,0,c.width,c.height);ctx.drawImage(r.domElement,0,0)}
   draw();let last=null;
   c.onpointerdown=e=>{last=e.clientX;c.setPointerCapture(e.pointerId)};
   c.onpointermove=e=>{if(last!=null){ui.turn=actor.rotation.y+(e.clientX-last)*.027;last=e.clientX;draw()}};
   c.onlostpointercapture=()=>last=null;
   ui.releasePortrait=()=>{actor.traverse(o=>o.skeleton?.dispose());r.renderLists.dispose()}
  }catch{c.hidden=true}
 });
 return h('section',{cls:'doll'},c,h('div',{},h('small',{},'FLOOR   029     /     Lv. '+g.p.lv),h('strong',{},document.getElementById('who').textContent||'巡線者'),h('p',{},'裝備均值  +'+mean(g.p)),h('small',{},'↔  拖曳旋轉')))
}
function moves(ui,h){
 const pick=h('select',{'aria-label':'選擇招式對象'}),panel=h('div',{cls:'skills'});
 const lists=[['守層首領',['負舟霜犎・洛德倫']],['野外首領',chiefs.slice(0,7)],['隱藏首領',chiefs.slice(7)],...seas.map((a,i)=>[a[1],enemyNames[i]])];
 let n=0;
 lists.forEach(([label,names])=>pick.append(h('optgroup',{label},names.map(name=>h('option',{value:String(n++)},name)))));
 const scenes=[['踏碎薄冰','圓形','前蹄離地就向圈外翻滾。',1.15,6.4],['甩鏈橫掃','扇形','躲到肩膀後方，注意第二次回掃。',.82,7.6],['斷纜奔襲','直線','聽見第三聲落蹄就側閃，引牠撞向廢船。',1.75,28]];
 const screen=h('canvas',{width:620,height:240,'aria-label':'俯視攻擊預警與閃避示意'}),note=h('p'),stamp=h('strong'),c=pen(screen.getContext('2d'));
 const book=bestiary(ui,h,pick);let start=0,selected,stopped=false,elapsed=0;
 function render(t){
  const [name,shape,hint,d,r]=selected;
  const a=Math.min(1,t/d),line=shape==='直線',sweep=shape==='扇形';
  c.fillStyle='#17344a';c.fillRect(0,0,620,240);c.strokeStyle='#294860';c.lineWidth=1;
  for(let i=0;i<620;i+=30){c.beginPath();c.moveTo(i,0);c.lineTo(i,240);c.stroke();if(i<=240){c.beginPath();c.moveTo(0,i);c.lineTo(620,i);c.stroke()}}
  const x=line?142:sweep?238:310;
  c.fillStyle=t>=d&&t<d+.18?'#ffdc8a':'rgba(255,103,52,'+(.2+.39*a)+')';c.strokeStyle='#ff946c';c.lineWidth=3;c.beginPath();
  if(line)c.rect(x,86,350,68);else if(sweep){c.moveTo(x,120);c.arc(x,120,120,-1.24,1.24);c.closePath()}else c.arc(x,120,90,0,7);
  c.fill();c.stroke();circle(c,x,120,19,'#ffb161');
  const shift=Math.max(0,Math.min(1,(a-.6)*3.1));
  circle(c,line?367:x+60+shift*(sweep?-96:87),120-(line?78:sweep?82:0)*shift,13,'#95eeff');
  c.fillStyle='#deefff';c.font='bold 18px sans-serif';c.fillText((t>=d?'出手':'預警')+'   '+Math.min(t,d).toFixed(2)+' s',18,30);c.fillText(r+' m',535,218);
  c.fillStyle='#ffd15e';c.fillRect(0,234,620*a,6)
 }
 function play(q){selected=q;stamp.textContent=q[0]+'　·　'+q[1];note.textContent=q[2];start=performance.now();elapsed=0;render(0)}
 function change(){const id=ui.moveId=pick.selectedIndex,items=id?[techniques[id<=10?id-1:(id-11)%10]]:scenes;
  if(id>=1&&id<=10)items.push(second[id-1]);
  book.update(id);panel.replaceChildren(...items.map(q=>h('button',{on:()=>play(q)},(id&&second.includes(q)?'半血 · ':'')+q[0],h('small',{},q[3]+' 秒　▶'))));play(items[0])
 }
 const pause=h('button',{cls:'chip',on:()=>{stopped=!stopped;if(!stopped)start=performance.now()-elapsed;pause.textContent=stopped?'繼續':'暫停'}},'暫停');
 pick.selectedIndex=ui.moveId||0;pick.onchange=change;change();
 function loop(now){if(!screen.isConnected||screen.closest("[hidden]"))return;if(!stopped){elapsed=now-start;render(elapsed*.001%(selected[3]+1.25))}requestAnimationFrame(loop)}
 requestAnimationFrame(loop);
 return [book.head,pick,book.view,book.info,h('small',{},'招式預演　橙色為攻擊範圍，藍點為閃避路線。'),panel,screen,h('div',{cls:'line38'},stamp,pause),note]
}
// 整層地圖：看路、選目的地，走路去或搭船去
function floorPage(ui,h,btn){
 const g=ui.G,w=g.crossing,W=g.wild,info=h('div',{cls:'line38'}),note=h('p',{cls:'tip38'}),next=w.chapter<8?w.chapter:0;
 const km=m=>m>950?(m/1000).toFixed(1)+' 公里':Math.round(m/10)*10+' 公尺';
 const pick=id=>{
  const s=stops.find(s=>s.id===id),j=id[0]==='r'?+id.slice(1):-1;note.textContent=s?(W.seen[id]?s.text[0]:'還沒去過。烤火能回滿體力，倒下也會從這裡醒來。'):j>=0?seas[j][4]:'湖區最大的鎮，轉移門在廣場中央。';
  const go=j===7?null:btn('走路去',()=>{W.head(id);ui.close();g.ui.toast('沿著光柱走',3)}),sail=j>=0?btn('搭船去',()=>w.go(routes[j])):id==='town'?btn('回鎮上',()=>{if(g.fight())return ui.toast('戰鬥中不能用轉移水晶');ui.close();g.travel(g.points()[0])}):null;
  info.replaceChildren(h('strong',{},s?s.zh:j>=0?seas[j][1]:'繫舟鎮'),...[go,sail].filter(Boolean))};
 const map=floorMap(ui,h,{pick}),total=Math.round(roads().reduce((a,{line})=>a+line.slice(1).reduce((n,p,i)=>n+Math.hypot(p[0]-line[i][0],p[2]-line[i][2]),0),0)/1000);
 const begin=W.goal?.id||'r'+next;map.select(begin);pick(begin);
 return [h('div',{cls:'line38'},h('strong',{},'整層地圖'),btn('地誌',()=>ui.open('gazette')),btn('薄冰湖原圖',()=>ui.open('oldmap')),...(w.i>=0?[btn('本區航圖',()=>ui.open('map'))]:[])),
  info,note,map.board,h('div',{cls:'line38'},btn('−',()=>map.zoom(.66)),btn('＋',()=>map.zoom(1.5)),btn('定位',()=>map.home()),...(W.goal?[btn('不用指路了',()=>{W.head('');ui.open(w.i>=0?'floor':'map')})]:[])),
  h('p',{},'十三條路，全長 '+total+' 公里。路站走過 '+Object.keys(W.seen).length+' / '+stops.length+(W.goal?'　·　正在往'+W.goal.zh:''))]
}
function mapPage(ui,h,btn){
 if(ui.G.crossing.i<0&&ui.G.wild)return floorPage(ui,h,btn);
 const g=ui.G,w=g.crossing,i=w.i,world=g.points().concat(routes),body=[];
 const next=w.chapter<8?w.chapter:0;
 body.push(h('div',{cls:'line38'},h('strong',{},'八區外航'),btn('地誌',()=>ui.open('gazette')),btn('整層地圖',()=>ui.open('floor'))));
 const jump=h('select',{'aria-label':'選擇傳送據點'},world.map((q,j)=>h('option',{value:String(j),disabled:!q.ok},q.n+(!q.ok?' · 主線解鎖':''))));
 jump.selectedIndex=i<0?next+3:i+3;
 const tip=h('p',{cls:'tip38'});function change(){const j=jump.selectedIndex-3;tip.textContent=j<0?'返回薄冰湖原野':seas[j===8?6:j][4]}
 jump.onchange=change;change();
 body.push(h('div',{cls:'line38'},jump,btn('出發',()=>w.go(world[jump.selectedIndex]))),tip);
 const board=h('canvas',{width:680,height:510,'aria-label':'拖曳航圖，點標記追蹤'}),c=pen(board.getContext('2d')),info=h('div',{cls:'line38'}),tools=h('div',{cls:'line38'});
 let zoom=1,dx=0,dz=0,filter='all',pins=[];
 const palette=['#b7d8da','#a9cdbf','#a2d8ea','#bad0e0','#c7e1f5','#bcc6e4','#b0b1ca','#e6d7bc'];
 const paper=document.createElement('canvas');paper.width=680;paper.height=510;
 const k=pen(paper.getContext('2d'));k.fillStyle='#27465a';k.fillRect(0,0,680,510);
 if(i>=0)for(let x=-250;x<=250;x+=4)for(let z=-250;z<=250;z+=4){
  const r=Math.hypot(x,z);if(r>250)continue;
  const y=terrain(i,x,z);k.fillStyle=palette[i];k.fillRect(340+x,255+z,4,4);
  k.fillStyle='rgba(37,75,105,'+(Math.abs(r-133)<3||Math.min(Math.abs(x),Math.abs(z))<3?.32:(y%2)*.11)+')';k.fillRect(340+x,255+z,4,4)
 }
 function draw(){
  c.setTransform(1,0,0,1,0,0);c.fillStyle='#27465a';c.fillRect(0,0,680,510);pins=[];
  if(i<0){
   c.strokeStyle='#54798d';for(let r=60;r<350;r+=60){c.beginPath();c.arc(340,255,r,0,7);c.stroke()}
   c.beginPath();c.strokeStyle='#edc581';c.setLineDash([7,8]);
   seas.forEach((a,j)=>{const x=340+211*Math.sin(j*Math.PI/4),z=245-196*Math.cos(j*Math.PI/4);pins.push({x,z,j});c.lineTo(x,z)});c.stroke();c.setLineDash([]);
   c.textAlign='center';c.font='bold 26px sans-serif';c.fillStyle='#ffe5a6';c.fillText('第三渡隊',340,244);c.font='18px sans-serif';c.fillText('WINTER PASSAGE',340,275);
   for(const {x,z,j} of pins){circle(c,x,z,14,j===next?'#ffb33c':w.s.seen[j]?'#9aebee':'#7794a7');c.font='bold 23px sans-serif';c.fillStyle='#fff';c.fillText(seas[j][1],x,z+40)}
   return
  }
  c.save();c.translate(340+dx,255+dz);c.scale(zoom,zoom);c.drawImage(paper,-340,-255);c.restore();
  const pos=p=>({x:340+dx+p.x*zoom,z:255+dz+p.z*zoom});
  for(const m of w.local){
   if(!w.available(m)||filter!=='all'&&filter!==m.kind)continue;
   const {x,z}=pos(m);pins.push({x,z,m});circle(c,x,z,11,'#fff');circle(c,x,z,8,marks[m.kind][1])
  }
  const q=pos(g.p.p);circle(c,q.x,q.z,13,'#153947');circle(c,q.x,q.z,7,'#66fff6')
 }
 let drag;
 board.onpointerdown=e=>{board.setPointerCapture(e.pointerId);drag=[e.clientX,e.clientY,dx,dz]};
 board.onpointermove=e=>{if(!drag||i<0)return;const s=680/board.clientWidth;dx=Math.max(-240*zoom,Math.min(240*zoom,drag[2]+(e.clientX-drag[0])*s));dz=Math.max(-240*zoom,Math.min(240*zoom,drag[3]+(e.clientY-drag[1])*s));draw()};
 board.onpointercancel=()=>drag=null;
 board.onpointerup=e=>{
  if(!drag)return;const d=Math.hypot(e.clientX-drag[0],e.clientY-drag[1]);drag=null;if(d>7)return;
  const r=board.getBoundingClientRect(),x=(e.clientX-r.left)*680/r.width,z=(e.clientY-r.top)*510/r.height;
  const near=pins.sort((a,b)=>distance(a,{x,z})-distance(b,{x,z}))[0];if(!near||distance(near,{x,z})>(i<0?58:32))return;
  if(i<0){jump.selectedIndex=near.j+3;change();return}
  const m=near.m;info.replaceChildren(h('span',{},m.name+' · '+Math.round(distance(g.p.p,m))+' m'),btn('追蹤',()=>w.track(m)))
 };
 if(i>=0){
  const picker=h('select',{'aria-label':'標記篩選'},h('option',{value:'all'},'所有地標'),Object.entries(marks).map(([value,[label]])=>h('option',{value},label)));
  picker.onchange=()=>{filter=picker.value;draw()};
  tools.append(picker,btn('−',()=>{zoom=Math.max(1,zoom-1);dx=dz=0;draw()}),btn('＋',()=>{zoom=Math.min(5,zoom+1);draw()}),btn('定位',()=>{dx=-zoom*g.p.p.x;dz=-zoom*g.p.p.z;draw()}));
  info.append('點選標記可追蹤',btn('回章節',()=>w.track(null)))
 }
 draw();body.push(tools,board,info);
 if(i>=0)body.push(h('p',{},seas[i][1]+'　貨箱 '+w.boxes(i)+'/13　·　採集點 10 處'));
 return body
}
export function menu(ui,h,t){
 const g=ui.G,w=g.crossing,s=w.s,btn=(name,on)=>h('button',{cls:'chip',on},name),link=(k,n)=>btn(n,()=>ui.open(k));
 const sel=({gear:'bag',album:'bag',oldmap:'map',floor:'map',help:'set',ver:'set',journal:'log',gazette:'map',tales:'log'})[t]||t;
 const tabs=h('nav',{cls:'compass'},pages.map(([k,n,,d])=>h('button',{cls:k===sel?'current':'',on:()=>ui.open(k)},symbol(d),n)));
 let body=[],title=pages.find(a=>a[0]===sel)||pages[0];
 if(t==='bag')body=[portrait(ui,h),h('div',{cls:'line38'},link('gear','裝備強化'),link('album','收藏圖鑑'),link('map','八區外航')),...ui.p_bag()];
 else if(t==='log'){
  const i=w.i>=0?w.i:Math.min(7,w.chapter);
  body=[h('div',{cls:'line38'},link('journal','渡線日誌'),link('tales','居民的故事'),link('map','航線地圖')),h('h3',{},'外航　'+Math.min(w.chapter,8)+' / 8　·　委託 '+Object.values(s.tasks).filter(x=>x===9).length+' / 40')];
  seas.forEach((a,j)=>{
   const d=h('details',{open:i===j},h('summary',{},(j<w.chapter?'✓ ':j===w.chapter?'◆ ':'◇ ')+(j+1)+'　'+a[3]+' · '+a[1]),h('p',{},a[4]));
   if(j===w.chapter)d.append(h('p',{},s.step%3===2?(j===7?'到渡口決定首批物資':'擊敗當地首領並返回渡口'):a[s.step%3?7:5]),btn(j===w.i?'繼續章節':'搭船前往',()=>j===w.i?w.track(null):w.go(routes[j])));
   if(j<w.chapter)d.append(h('p',{},a[8]));
   if(j===3&&s.step>=11){
    const n=found(s),log=h('details',{},h('summary',{},'七雙鞋 · '+n+' / 7'));
    for(const m of trail.slice(0,n))log.append(h('p',{},m.title+'　'+m.line));
    if(n===7){
     log.append(h('p',{},ending(s)));
     for(const port of [3,0]){
      const m=board(port,s);
      if(m)log.append(btn((w.i===port?'追蹤':'搭船前往')+seas[port][1]+' · '+m.name,()=>w.i===port?w.track(m):w.go({...routes[port],plaque:m.id})))
     }
    }
    else log.append(h('p',{},'下一處 · '+trail[n].title),btn(w.i===3?'追蹤腳印':'前往暮鴉礁',()=>w.i===3?w.track({id:trailKey}):w.go(routes[3])));
    d.append(log)
   }
   if(j===0&&s.marks.returnOre===3)d.append(h('p',{},s.marks.litQuay?'深井的光 · 航燈已點亮':'深井的光 · 到渡口東側裝入晶簇升燈'));
   if(j===1&&s.step>=5)d.append(h('p',{},'索道東側 · 木堆 '+(s.marks.logs||0)+'/3，可收取霜松脂'));
   if(j===6&&s.marks.freight===3)d.append(h('p',{},'修燈晶簇 · '+['去深井月台東側承接回程貨單','搭礦車押運晶簇至渡口','前往渡口月台東側交貨','已交付 · 船銅絲 × 4'][s.marks.returnOre||0]));
   for(const m of charts[j].filter(m=>m.job)){
    const v=s.tasks[m.id];d.append(h('div',{cls:'line38'},h('span',{},m.job,h('small',{},m.name+' · '+jobs[m.n])),v===9?'已完成':btn(w.i!==j?'前往':v?'追蹤':'找人',()=>w.i===j?w.track(m):w.go(routes[j]))))
   }
   body.push(d)
  })
 }else if(t==='map')body=mapPage(ui,h,btn);
 else if(t==='floor')body=floorPage(ui,h,btn);
 else if(t==='gazette')body=gazette(ui,h);
 else if(t==='tales')body=[h('div',{cls:'line38'},h('strong',{},'居民的故事　'+g.tales.titles.length+' / 13'),link('journal','渡線日誌')),h('h3',{},'湖區聚落'),stories(ui,h,-1),h('h3',{},'八區外航'),h('div',{},seas.map((a,j)=>stories(ui,h,j)))];
 else if(t==='moves')body=moves(ui,h);
 else if(t==='set'){
  const size=h('input',{type:'range',min:'75',max:'115',value:String(g.ui.set.padSize||100)});size.oninput=()=>{ui.set.padSize=+size.value;ui.apply()};
  body=[h('div',{cls:'line38'},link('help','操作說明'),link('ver','版本與授權')),h('label',{cls:'line38'},'觸控按鍵大小',size),...ui.p_set()]
 }else if(t==='oldmap')body=ui.p_map();
 else if(t==='journal')body=ui.p_log();
 else body=ui['p_'+t]();
 ui.panel(h('span',{},title[1],h('small',{},title[2].toUpperCase())),body,{tabs});
 const pane=document.querySelector('#panel .pn');pane.classList.add('silver');pane.prepend(tabs);
 pane.querySelector('header').prepend(symbol(title[3]));
}
