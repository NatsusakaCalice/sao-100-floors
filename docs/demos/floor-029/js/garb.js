// 居民的穿戴：沿用四個底模，靠染色、身高、帽子、圍巾和背袋分出不同的人。配件掛在骨頭上，跟著動作走。
import * as T from 'three';
import {Kit,mat4} from './build.js';
const dark=c=>'#'+new T.Color(c).multiplyScalar(.58).getHexString(),pale=c=>'#'+new T.Color(c).lerp(new T.Color('#fff'),.35).getHexString();
// 頭骨座標：y 往上、z 往前，單位公尺
const hats={
 cap(k,c){k.add('cloth',new T.SphereGeometry(.118,14,7,0,Math.PI*2,0,Math.PI*.5),mat4(0,.118,.004,-.06,0,0,1.06,.78,1.16),c);k.add('cloth',new T.CylinderGeometry(.124,.128,.034,16,1,false),mat4(0,.118,.004,-.06,0,0,1,1,1.1),dark(c));k.add('cloth',new T.CylinderGeometry(.092,.1,.012,12,1,false,-1.15,2.3),mat4(0,.112,.07,.16),dark(c))},
 fur(k,c){k.add('cloth',new T.SphereGeometry(.122,14,7,0,Math.PI*2,0,Math.PI*.5),mat4(0,.13,0,0,0,0,1.05,1.05,1.12),c);for(let i=0;i<14;i++){const a=i*Math.PI/7;k.add('cloth',new T.IcosahedronGeometry(.04,0),mat4(Math.sin(a)*.118,.122,Math.cos(a)*.126,a,a*2),i%2?'#d8cbb6':'#c2b299')}for(const s of [-1,1])k.box('cloth',.03,.13,.09,mat4(s*.126,.04,-.012,0,0,s*.08),c)},
 felt(k,c){k.add('cloth',new T.CylinderGeometry(.215,.225,.014,20),mat4(0,.128,0,-.05),c);k.add('cloth',new T.CylinderGeometry(.094,.122,.12,16),mat4(0,.184,-.004,-.05),c);k.add('cloth',new T.CylinderGeometry(.124,.126,.026,16),mat4(0,.142,0,-.05),pale(c))},
 kerchief(k,c){k.add('cloth',new T.SphereGeometry(.126,14,8,0,Math.PI*2,0,Math.PI*.56),mat4(0,.088,-.012,-.34,0,0,1.02,1.02,1.1),c);k.add('cloth',new T.ConeGeometry(.07,.16,5),mat4(0,-.006,-.128,2.72),c);k.add('cloth',new T.SphereGeometry(.026,7,5),mat4(0,.032,-.136),dark(c))},
 hood(k,c){k.add('cloth',new T.SphereGeometry(.15,16,12,Math.PI*.5+.86,Math.PI*2-1.72,0,Math.PI*.72),mat4(0,.07,-.012,-.06,0,0,1,1.1,1.1),c);k.add('cloth',new T.TorusGeometry(.128,.017,6,16,Math.PI*1.3),mat4(0,.078,.098,-.14,0,-Math.PI*.15,1,1.16,1),pale(c));k.add('cloth',new T.CylinderGeometry(.12,.2,.11,14,1,true),mat4(0,-.085,-.02),c)},
 goggles(k,c){for(const s of [-1,1]){k.cyl('iron',.034,.034,.03,mat4(s*.042,.128,.108,Math.PI/2-.3),'#b98f4a',10);k.cyl('glass',.026,.026,.034,mat4(s*.042,.129,.11,Math.PI/2-.3),'#9fd2e0',10)}k.add('cloth',new T.TorusGeometry(.116,.013,5,20),mat4(0,.126,-.004,Math.PI/2-.2,0,0,1,1.1,1),dark(c))}
};
function scarf(k,c){k.add('cloth',new T.TorusGeometry(.082,.034,7,16),mat4(0,.022,.008,Math.PI/2+.16,0,0,1.06,1.16,1),c);k.box('cloth',.075,.26,.026,mat4(.06,-.11,.112,-.12,0,.06),c);k.box('cloth',.077,.03,.028,mat4(.053,-.225,.127,-.12,0,.06),pale(c))}
function bag(k,c){k.box('cloth',.20,.17,.08,mat4(.20,-.03,.02,0,1.25),c);k.box('cloth',.205,.08,.088,mat4(.205,.035,.02,0,1.25),dark(c));k.beam('cloth',[.19,.06,.06],[-.13,.40,.13],.032,.012,dark(c));k.beam('cloth',[.19,.06,-.04],[-.13,.40,-.11],.032,.012,dark(c))}
export function undress(h){for(const o of h.garb||[]){o.traverse(m=>m.geometry?.dispose());o.removeFromParent()}h.garb=null}
// 四個底模的布料深淺不同，染色前先補到差不多的亮度
export function dress(h,s,mats){
 undress(h);h.garb=[];
 h.model.traverse(o=>{
  if(!o.isMesh||o.name!=='Body'&&o.name!=='Hair')return;
  if(!o.userData.own){o.material=o.material.clone();o.userData.own=o.material.color.clone()}
  o.material.color.copy(o.userData.own).multiply(new T.Color(s.dye[o.name==='Hair'?1:0]).multiplyScalar((o.name==='Hair'?{beran:2.6,hedda:1.7,tavi:1.7,rowan:1.5}:{beran:4.2,hedda:2.1,tavi:2.1,rowan:2.3})[h.base]||1.9));
 });
 if(!mats)return;
 const wear=(bone,f)=>{const k=new Kit();f(k);const g=k.build({cloth:mats.cloth,iron:mats.ironin||mats.iron,glass:mats.cloth},{cast:false});g.traverse(o=>{o.frustumCulled=false;o.userData.noGI=true});bone.add(g);h.garb.push(g)};
 if(s.hat)wear(h.b.Head,k=>hats[s.hat](k,s.hue));
 if(s.scarf)wear(h.b.Neck,k=>scarf(k,s.scarf));
 if(s.bag)wear(h.b.Hips,k=>bag(k,s.bag));
}
// 外航居民沒有逐一寫造型，照編號配一套，同一個人每次都一樣
const tones=[0x9fb6c4,0xc99a70,0x86a07c,0xb58a9a,0x7d89b0,0xcdb98a,0x8f7a68,0xa4b9a8],hairs=[0x4a3526,0xd8d4cc,0x7b3f28,0x2f2c30,0xb08a52,0x6b6a72],hues=['#2f5d63','#8c3b2c','#4d6a4c','#6b4a6b','#8a6a34','#35506e','#5d4736','#7a4b55'];
export function look(i,n){
 const a=i*8+n,names=['cap','fur','kerchief','felt','hood','goggles'];
 return {dye:[tones[(a*5+i)%8],hairs[(a*7+2*i)%6]],hat:n===5?'goggles':n===6?'kerchief':n===7?'hood':names[(a*3+i)%6],hue:hues[(a*3+i*2)%8],scarf:a%3?null:'#'+new T.Color(tones[(a+3)%8]).getHexString(),bag:n===2||n===6?'#6b4b34':null}
}
