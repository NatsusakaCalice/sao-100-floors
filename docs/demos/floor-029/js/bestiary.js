import * as T from 'three';
import {clone} from 'three/addons/utils/SkeletonUtils.js';
import {BOSS} from './data.js';
import {chiefHP,charts,chiefs,beasts,seas,hidden} from './routes.js';
import {crown} from './crests.js';


const stories=[
 '渡隊的廢船仍壓在牠背上。第三聲蹄響，是撞破冰面的前兆。',
 '每艘船都得過秤。渡隊撤走以後，牠仍守著最後一把秤鉤。',
 '牠把獵人的銅哨藏進頸毛。風從林間穿過時，整座山谷都在回應。',
 '冰面下傳來兩聲輕敲。那是巨鉗在試探腳下的冰層。',
 '斷桅上纏著五面假旗，第六面被牠縫在甲胄裡。',
 '雪崩過後，岩壁上留下兩道平行的長痕。',
 '每逢夜鐘響起，牠都會挨家巡視沒有炊煙的窗子。',
 '晶井深處長出的紫晶，沿著鉗節一層層覆上甲殼。',
 '沒有名字的船員，各在牠的沉錨上刻了一筆。',
 '極光落在銀白的獸牙上，遠看像兩盞並行的引航燈。',
 '礦工敲完八聲就停了手。第九聲從井底傳回來。'
];
export function entries(g){
 const w=g.crossing;
 return [{name:BOSS.name,type:'boss',group:'守層首領',area:'升船塔・滿閘廳',hp:BOSS.per*BOSS.bars,done:g.Q.i>=10,condition:'循主線進入滿閘廳，四件裝備平均 +10 可破霜甲。'},...chiefs.map((name,n)=>{
  const isHidden=n>=7,i=isHidden?hidden[n-7]:n,done=!!w.s.fallen[n],count=isHidden?Math.min(4,w.boxes(i)):4;
  const mark=charts[i].find(m=>m.kind==='chief'&&m.n===n);
  return {name,type:beasts[n],group:isHidden?'隱藏首領':'野外首領',area:seas[i][1],hp:chiefHP(n),done,
   condition:isHidden?'當地封蠟貨箱 '+count+' / 4　'+(count<4?'集滿後前往西北方。':'西北方已開放。'):'從渡口往北，沿中央道路穿過拱門。',
   target:!done&&count===4&&w.i===i?mark:null}
 })]
}

// 圖鑑只渲染模型副本，不建立戰鬥實體，也不寫入討伐進度。
function model(ui,c,id,type){
 if(!c.isConnected)return;
 const r=ui.dollRenderer??=new T.WebGLRenderer({alpha:true,antialias:true});
 r.setSize(c.width,c.height,false);
 const scene=new T.Scene(),body=clone(ui.G.A.glb[type].scene),pivot=new T.Group();
 // 船錨在 GLB 裡位於原點，依王房的脊骨掛點安裝。
 if(!id){
  const spine=body.getObjectByName('Spine'),anchor=body.getObjectByName('Anchor');
  if(spine&&anchor){spine.attach(anchor);anchor.position.set(1.96,.95,-1.15);anchor.rotation.set(.10,Math.PI/2,.12,'YXZ')}
 }
 const armor=id?crown({m:body,base:type},id-1):null;
 ui.releasePortrait=()=>{armor?.dispose();body.traverse(o=>o.skeleton?.dispose());r.renderLists.dispose()};
 body.updateMatrixWorld(true);
 body.traverse(o=>{if(o.isMesh)o.frustumCulled=false;if(o.isSkinnedMesh)o.skeleton.update()});
 const bounds=new T.Box3().setFromObject(body,true),size=bounds.getSize(new T.Vector3());
 body.position.sub(bounds.getCenter(new T.Vector3()));pivot.add(body);scene.add(pivot);
 const half=Math.max(size.y*.63,Math.hypot(size.x,size.z)*.33),w=half*c.width/c.height;
 const camera=new T.OrthographicCamera(-w,w,half,-half,.01,half*30);
 camera.position.set(0,half*.86,half*9);camera.lookAt(0,0,0);
 const key=new T.DirectionalLight(0xffdfb2,2.45),rim=new T.DirectionalLight(0xa8edff,3);
 key.position.set(3,5,4);rim.position.set(-3,2,-4);scene.add(key,rim,new T.HemisphereLight(0xfffaff,0xacc9ef,1.97));
 const ctx=c.getContext('2d');
 function draw(){r.render(scene,camera);ctx.clearRect(0,0,c.width,c.height);ctx.drawImage(r.domElement,0,0)}
 pivot.rotation.y=type==='boss'?.72:type==='wolf'?-.87:-.42;draw();
 let last=null;
 c.onpointerdown=e=>{last=e.clientX;c.setPointerCapture(e.pointerId)};
 c.onpointermove=e=>{if(last!==null){pivot.rotation.y+=(e.clientX-last)*.026;last=e.clientX;draw()}};
 c.onlostpointercapture=()=>last=null;
 c.onkeydown=e=>{if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();pivot.rotation.y+=e.key==='ArrowLeft'?-.35:.35;draw()}}
}
export function bestiary(ui,h,pick){
 const data=entries(ui.G),view=h('section',{cls:'codex40'}),info=h('div'),total=data.filter(q=>q.done).length;
 function step(d){pick.selectedIndex=((pick.selectedIndex<data.length?pick.selectedIndex:0)+d+data.length)%data.length;pick.onchange()}
 const head=h('div',{cls:'line38'},h('strong',{},'首領圖鑑　'+total+' / '+data.length+' 已討伐'),h('div',{},
  ...[-1,1].map(d=>h('button',{cls:'chip','aria-label':d<0?'上一位首領':'下一位首領',on:()=>step(d)},d<0?'‹':'›'))));
 function update(id){
  ui.releasePortrait?.();ui.releasePortrait=null;
  const q=data[id];view.hidden=!q;view.replaceChildren();info.replaceChildren();
  if(!q){info.append(h('button',{cls:'chip',on:()=>step(0)},'返回首領圖鑑'));return}
  const c=h('canvas',{width:640,height:320,tabindex:0,'aria-label':q.name+'，拖曳或用方向鍵旋轉'});
  const hint=h('small',{},'↔ 拖曳旋轉');
  view.append(c,h('b',{},String(id+1).padStart(2,'0')+'　'+q.group),h('i',{},q.done?'已討伐':'未討伐'),hint);
  info.append(h('div',{cls:'line38'},h('strong',{},q.area),h('b',{},'HP '+q.hp.toLocaleString('en-US'))),h('small',{},q.condition),
   h('details',{},h('summary',{},'渡隊手記'),h('p',{},stories[id])));
  if(q.target)info.append(h('button',{cls:'chip',on:()=>ui.G.crossing.track(q.target)},'追蹤這位首領'));
  requestAnimationFrame(()=>{try{model(ui,c,id,q.type)}catch(e){hint.textContent='模型暫時無法顯示';console.warn(e)}})
 }
 return {head,view,info,update}
}
