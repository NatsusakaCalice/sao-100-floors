import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {loadFace} from './mesh-reader.mjs';
import {faceProfile,faceAnchors,sculptFace,stationDetail,stationFace} from '../js/station-face.js';
import {fitFov,combatFrame} from '../js/combat-frame.js';
import {joystickVector} from '../js/input.js';
test('4 real NPC GLBs, each high and low LOD, 24 station roles: finite deformation, valid normals and unchanged indices/skin weights',()=>{
 const types=['marta','sig','osla','nilo'];
 const roleTypes=[[0,1,3],[2,0,0],[1,3,1],[3,2,2],[1,2,1],[0,3,3],[3,1,2],[2,1,0]];
 for(let station=0;station<8;station++)for(let slot=0;slot<3;slot++)for(const low of [false,true]){
  const {g,meta}=loadFace(types[roleTypes[station][slot]],low),copy=g.attributes.position.array.slice(),d=sculptFace(g,faceProfile(station,slot),meta);
  assert.deepEqual(g.attributes.position.array,copy);assert.deepEqual(d.index.array,g.index.array);assert.deepEqual(d.attributes.skinWeight.array,g.attributes.skinWeight.array);assert.deepEqual(d.attributes.uv.array,g.attributes.uv.array);
  let max=0;for(let i=0;i<g.attributes.position.count;i++){
   let q=new T.Vector3().fromBufferAttribute(d.attributes.position,i),p=new T.Vector3().fromBufferAttribute(g.attributes.position,i),n=new T.Vector3().fromBufferAttribute(d.attributes.normal,i);max=Math.max(max,p.distanceTo(q));assert.ok(Number.isFinite(n.length())&&Math.abs(n.length()-1)<1e-3);
  }assert.ok(max>.0005&&max<.12);
 }
});
test('anchors are derived from actual eye metadata',()=>{const {meta}=loadFace('sig');const f=faceAnchors(meta);assert.ok(Math.abs(f.eye-.41)<.001);assert.ok(f.eyeX>.19&&f.eyeX<.21)});
test('NPC dialogue retains high detail even on mobile and LOD uses hysteresis',()=>{let low=true,c=[];const h={stationProfile:1,stationShade:{value:new T.Vector4()},y:{get isLow(){return low},lod(n){low=n;c.push(n)}}};stationDetail(h,7,true,true);assert.equal(low,false);assert.equal(h.stationShade.value.w,1);stationDetail(h,5.8,true);assert.equal(low,false);stationDetail(h,7,true);assert.equal(low,true);stationDetail(h,5.1,true);assert.equal(low,true);stationDetail(h,4,true);assert.equal(low,false)});
test('stick has dead zone, bounded diagonal and sprint hysteresis',()=>{assert.equal(joystickVector(3,3).x,0);const x=joystickVector(80,-80);assert.ok(Math.abs(Math.hypot(x.x,x.y)-1)<1e-9&&x.run);assert.equal(joystickVector(68,0,false).run,false);assert.equal(joystickVector(68,0,true).run,true)});
test('camera projection fit puts visible anchors inside portrait safe frame',()=>{for(const aspect of [390/844,844/390,16/9]){const c=new T.PerspectiveCamera(55,aspect,.1,150);c.position.set(0,3,16);c.lookAt(0,3,0);const a=[new T.Vector3(5,6,0),new T.Vector3(-5,0,0)];c.fov=fitFov(c,a,{xMargin:.9,yMargin:.8,min:45,max:100});c.updateProjectionMatrix();for(const p of a){let v=p.clone().project(c);assert.ok(Math.abs(v.x)<=.9+1e-8&&Math.abs(v.y)<=.8+1e-8)}}});
test('boss camera returns finite bounded FOV across 3 phases, orientations and distances',()=>{for(let phase=1;phase<=3;phase++)for(const aspect of [390/844,844/390])for(const dist of [6,9,12,18,24]){const c=new T.PerspectiveCamera(55,aspect,.1,100);c.position.set(0,4,dist+9);c.lookAt(0,2,dist-3);const p={p:new T.Vector3(0,0,dist)},b={p:new T.Vector3(),size:1.5,phase,yaw:.3};let f=combatFrame(c,p,b,aspect<1?66:56,66,1/60);assert.ok(Number.isFinite(f)&&f>=56&&f<=(aspect<1?92:84));assert.equal(combatFrame(c,p,b,56,f,1/60,false),56)}});
