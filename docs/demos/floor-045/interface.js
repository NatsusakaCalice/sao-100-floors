// Floor 045 · upstream modules pinned in docs/shared at 42f6727b.
import {createMenu} from '../../shared/aincrad-ui/menu.js';
import {openSave} from '../../shared/aincrad-save/save.js';
import {stopZoom} from '../../shared/phone/zoom.js';
import {watchOrientation} from '../../shared/phone/orient.js';
import {localize} from './locale.js';

const $=id=>document.getElementById(id);
const query=new URLSearchParams(location.search);
const system=matchMedia('(prefers-reduced-motion: reduce)');
const cleanup=[stopZoom(),watchOrientation()];
function read(key){try{return localStorage.getItem(key)}catch{return null}}
function remember(key,value){try{localStorage.setItem(key,value)}catch{/* session only */}}
const requested=query.get('lang')||read('floor045.lang')||navigator.language;
let english=/^en(?:-|$)/i.test(requested);
let motion=read('floor045.motion')||'auto';
if(!['auto','on','off'].includes(motion))motion='auto';
export const quiet=()=>motion==='on'||motion==='auto'&&system.matches;
let handle=read('sao_player_id')||'VISITOR';
const hosted=!!query.get('shell')&&(window.parent!==window||!!read('sao_player_id'));
export async function enter(login){
 const start=query.get('linkstart');
 if(location.hash==='#map'||start==='0'||hosted||(quiet()&&start!=='1'))return;
 const result=await login({floorNumber:45,allowCustomId:true,muted:true,
  floorTitle:english?'Glasswater and the Thousand Falls':'琉璃水都與千瀑花園'});
 handle=result?.playerId||handle;
}

export function mount({places,survey,land,current,refresh}){
 const sheet=$('options'), content=[...sheet.childNodes];
 const menu=createMenu(sheet,{settings:['探索設定','SYSTEM']},'045');
 menu.render({nav:false,id:'settings',html:'',info:handle,animate:false});
 $('body-panel').append(...content);
 sheet.querySelector('[data-action=close]').id='dismiss';
 sheet.querySelector('#heading span').id='optionsTitle';
 $('dismiss').onclick=()=>sheet.close();

 const locale=localize(english);
 $('language').value=english?'en':'zh-Hant';
 $('language').onchange=e=>{
  const lang=e.target.value;
  english=lang==='en';
  remember('floor045.lang',lang);
  const url=new URL(location.href);
  url.searchParams.set('lang',lang);
  try{history.replaceState(history.state,'',url)}catch{/* file preview */}
  locale.update(english);refresh();
 };
 function applyMotion(){document.body.classList.toggle('still',quiet());refresh()}
 $('motion').value=motion;
 $('motion').onchange=e=>{motion=e.target.value;remember('floor045.motion',motion);applyMotion()};
 system.addEventListener('change',applyMotion);
 document.body.classList.toggle('still',quiet());

 // Only explicit player actions open the shared slot. No mission or unlock flags.
 const flag='flag_f045_landing_'+(survey?'survey':'original');
 const actions=[...sheet.querySelectorAll('.save-actions button')];
 const status=text=>{$('result').textContent=text};
 const preview=!!$('edit')||query.get('dev')==='1'||hosted;
 $('saves').hidden=preview;
 let save,stale=false,busy=false;
 function replaced(){
  stale=true;actions.forEach(b=>b.disabled=true);
  status('其他分頁已換檔，請重新載入');
 }
 async function run(action){
  if(busy||stale||preview)return;
  busy=true;actions.forEach(b=>b.disabled=true);
  try{
   if(!save){
    save=openSave({floor:45,handle,fallback:'readonly',onReplaced:replaced});
    await save.load();
   }
   if(!stale)await action(save);
  }catch{status('無法存取存檔')}
  finally{busy=false;if(stale)replaced();else actions.forEach(b=>b.disabled=false)}
 }
 $('record').onclick=()=>run(async s=>{
  const key=places[current()][0];
  const result=await s.patch(w=>w.setFlag(flag,key));
  status(result.ok?'已記錄 · '+key:'無法存取存檔');
 });
 $('resume').onclick=()=>run(async s=>{
  const result=await s.load();
  const i=places.findIndex(p=>p[0]===result.doc?.world_flags?.[flag]);
  if(i<0)return status(['ok','empty'].includes(result.status)?'此場景尚無落腳點':'無法存取存檔');
  sheet.close();land(i);
 });
 $('download').onclick=()=>run(async s=>status((await s.exportFile()).ok?'已匯出':'沒有可匯出的存檔'));
 $('upload').onclick=()=>$('slot').click();
 $('slot').onchange=e=>{
  const file=e.target.files[0];e.target.value='';
  if(file&&confirm(english?'Replace the shared save for all floors?':'確定取代全塔共用存檔？'))
   run(async s=>status((await s.importFile(file,{confirmed:true})).ok?'已匯入':'匯入失敗'));
 };
 return ()=>{save?.close();locale.close();system.removeEventListener('change',applyMotion);cleanup.forEach(fn=>fn())};
}
