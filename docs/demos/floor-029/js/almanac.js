// 選單裡的兩頁：聚落與外航的故事、走過才亮的地誌。
import {lang} from './lang.js';
import {tales} from './tales.js';
import {places,byId,inZone,zoneName,realms} from './gazetteer.js';
import {residents,byName} from './residents.js';
import {nameOf} from './tales.js';
import {MAT} from './data.js';
const pay=t=>t.pay.col.toLocaleString()+' 珂爾　'+Object.entries(t.pay.items).map(([k,n])=>MAT[k]+' ×'+n).join('　');
export function stories(ui,h,zone){
 const G=ui.G,S=G.tales,text=t=>h('p',{},t),btn=(l,on)=>h('button',{cls:'go',on},l);
 const here=G.place==='reach'?G.crossing.i:-1,list=tales.filter(t=>zone==null||(zone<0?t.zone<0:t.zone===zone));
 return h('div',{cls:'cards'},list.map(t=>{
  const q=S.s[t.id],on=S.active(t),done=S.done(t.id),where=t.zone<0?byId[byName[t.giver].place].zh:zoneName(t.zone),who=nameOf(t.giver);
  const end=S.end(t.id);
  return h('div',{cls:'entry'+(done?' complete':'')},h('div',{cls:'line'},h('small',{},where+(lang()==='en'?'':'　'+t.en)),h('b',{},done?'已完成':on?q.n+' / '+t.steps.length:'未接')),
   h('strong',{},t.zh),text(done?end[3]:on?S.step(t).todo:t.blurb),
   done?h('small',{},'稱號「'+t.title+'」　選擇：'+end[0]):h('small',{},(on?'':'找'+who+'　')+pay(t)),
   !done&&byName[t.giver]?.slot!=null?btn('走路去',()=>{G.wild.head(byName[t.giver].place);ui.close()}):null,
   on?btn(S.track===t.id?'已追蹤 · 返回主線':t.zone===here?'追蹤':'到'+zoneName(t.zone)+'後可追蹤',()=>{S.follow(S.track===t.id?'':t.id);ui.close()}):null)
 }))
}
export function gazette(ui,h){
 const G=ui.G,S=G.tales,got=places.filter(p=>S.seen[p.id]).length,text=t=>h('p',{},t),out=[];
 out.push(h('div',{cls:'line38'},h('strong',{},'全層地誌　'+got+' / '+places.length),h('small',{},'走到過的地方才會寫上去')));
 for(let z=-1;z<8;z++){
  const L=inZone(z),n=L.filter(p=>S.seen[p.id]).length,here=z===(G.place==='reach'?G.crossing.i:-1);
  const head=(z<0?'薄冰湖':zoneName(z))+'　'+n+' / '+L.length;
  out.push(h('details',{open:here},h('summary',{},(n===L.length?'✓ ':'◇ ')+head),z>=0?h('p',{},realms[z].side+'，'+realms[z].note+'。'):null,
   L.map(p=>S.seen[p.id]?h('div',{cls:'entry ink'},h('div',{cls:'line'},h('strong',{},p.zh),h('small',{},p.kind+(p.safe?'　安全區':''))),lang()==='en'?null:h('small',{},p.en),text(p.note+'。'),
     z<0&&residents.some(r=>r.place===p.id)?h('small',{},'住在這裡：'+residents.filter(r=>r.place===p.id).map(r=>r.zh).join('、')):null)
    :h('div',{cls:'line38'},h('span',{},'？？？',h('small',{},p.kind))))))
 }
 return out
}
