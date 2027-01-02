import {places} from './gazetteer.js';
import {rng} from './math.js';
export const SPOTS=[
 {id:'town',n:145,x:0,z:138,r:48},
 ...Array.from({length:8},(_,i)=>({id:'r'+i,n:40,x:0,z:121,r:30})),
 ...places.filter(p=>p.kind==='聚落').map(p=>({id:p.id,n:21,x:p.x,z:p.z,r:26}))
];
export const extraHeadcount=SPOTS.reduce((a,p)=>a+p.n,0);
const dyes=['#a47160','#76939d','#9b9980','#7b819c','#be9d73','#6d897f','#b68e9a','#84949d'];
const skins=['#e6ba98','#c89774','#d5a47f','#efc8a2'];
const hat=['#73645e','#495d71','#8d7764','#736e86'];
export const spotRoster=id=>{const def=SPOTS.find(s=>s.id===id);if(!def)return [];const r=rng(id.split('').reduce((a,c)=>Math.imul(a,31)+c.charCodeAt(0),19));
 return Array.from({length:def.n},(_,i)=>({id:id+'-visitor-'+i,spot:id,i,body:r()<.53?0:1,dye:dyes[Math.floor(r()*dyes.length)],skin:skins[Math.floor(r()*skins.length)],hat:hat[Math.floor(r()*hat.length)],s:.91+r()*.17,speed:.72+r()*.46,out:r(),still:i%4===0,phase:r(),say:Math.floor(r()*31)}))
};
