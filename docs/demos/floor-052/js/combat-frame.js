// 手機鎖定大王安全構圖：以玩家頭腳、王的頭冠、頷、左右足為畫面錨點。
// 不介入碰撞、傷害或方向；手動轉鏡時交回控制。
import * as T from 'three';
const point=new T.Vector3(),look=new T.Vector3();
const rad=180/Math.PI;
export function fitFov(camera,anchors,{xMargin=.88,yMargin=.78,min=56,max=90}={}){
 camera.updateMatrixWorld(true);
 let tangent=Math.tan(min/2/rad);
 for(const p of anchors){
  point.copy(p).applyMatrix4(camera.matrixWorldInverse);
  if(point.z>-.45)continue;
  const z=-point.z;
  tangent=Math.max(tangent,Math.abs(point.y)/z/yMargin,Math.abs(point.x)/z/(camera.aspect*xMargin));
 }
 return Math.min(max,2*Math.atan(tangent)*rad);
}
export function combatFrame(camera,player,boss,baseFov,prior,dt,auto=true){
 if(!boss||!auto)return baseFov;
 const por=camera.aspect<1,size=boss.size||1,p=player.p,b=boss.p,dist=Math.hypot(p.x-b.x,p.z-b.z);
 const s=Math.sin(boss.yaw),c=Math.cos(boss.yaw),at=(z,x,y)=>new T.Vector3(b.x+(s*z+c*x)*size,b.y+y*size,b.z+(c*z-s*x)*size);
 const anchors=[new T.Vector3(p.x,p.y+.12,p.z),new T.Vector3(p.x,p.y+1.85,p.z),at(4,0,4.9),at(5.5,0,1.0),at(2,1.8,.12),at(2,-1.8,.12),at(-3.4,0,3.3)];
 // 用實際骨骼位置校正抬頭和吼叫；模型矩陣先在原場景更新，不碰原始骨架。
 if(boss.b?.Head&&boss.b?.Jaw){boss.root.updateMatrixWorld(true);anchors.push(new T.Vector3(0,1.0,.15).applyMatrix4(boss.b.Head.matrixWorld));anchors.push(new T.Vector3(1.4,-.32,1.43).applyMatrix4(boss.b.Jaw.matrixWorld));anchors.push(new T.Vector3(-1.4,-.32,1.43).applyMatrix4(boss.b.Jaw.matrixWorld));}
 // 起手自動轉向玩家與巨獸的中間，讓近身紅圈仍有下方空間。
 camera.getWorldDirection(look);
 const d=Math.max(6,dist*.6);
 look.multiplyScalar(d).add(camera.position);
 const weight=(por?.36:.24)*Math.max(0,Math.min(1,(24-dist)/13));
 look.lerp(new T.Vector3((p.x+b.x)*.5,(p.y+b.y)*.5+2.25*size,(p.z+b.z)*.5),weight);
 camera.lookAt(look);
 const target=fitFov(camera,anchors,{xMargin:por?.82:.88,yMargin:por?.81:.78,min:baseFov,max:por?92:84});
 // 加寬立即生效；收回以時間衰減，避免不同刷新率產生跳鏡。
 return target>=prior?target:Math.max(target,prior+(target-prior)*(1-Math.exp(-3.8*dt)));
}
