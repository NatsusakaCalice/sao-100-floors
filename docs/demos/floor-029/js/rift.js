import * as T from 'three';
// 半血後交替使用副招和原招。命中時才切換，受擊中斷保留下一招。
export const second=[
 ['秤砣墜港','圓形','秤砣垂下時撤出七公尺。',1.7,7],
 ['白鬃回咬','扇形','別沿雪痕橫移，這次要繞到背後。',1.35,8],
 ['冰脊穿刺','直線','雙鉗併攏時往兩側翻滾。',1.55,13],
 ['斷纜迴旋','扇形','鉤索張開時貼身繞背。',1.45,9],
 ['崩脊直襲','直線','離開牙王正前方的雪道。',1.35,15],
 ['巡夜光束','直線','鐘錘平舉時側移，別沿街直退。',1.6,16],
 ['晶簇碎裂','圓形','晶光收攏時退到八公尺外。',1.7,8],
 ['船葬拖錨','直線','沉錨拖出一道長溝，橫向離開。',1.8,18],
 ['極光霜環','圓形','銀牙低伏時快離開光圈。',1.6,8],
 ['井底共鳴','圓形','第九聲響起前退到九公尺外。',1.9,9]
];
export function useSecond(f){
 return !!f.crown&&f.hp<=f.max*.5&&!f.special.repeatBase
}
// 沿地形鋪設一批分叉裂紋。使用冷色、短暫殘留，不作第二次判定。
export function scar(g,c){
 const verts=[],colors=[],n=g.q.low?7:12;
 const sin=Math.sin(c.a),cos=Math.cos(c.a);
 function point(u,v){
  const x=c.x+cos*u+sin*v,z=c.z+cos*v-sin*u;
  return [x,g.env.floorY(x,z)+.075,z]
 }
 function strip(a,b,w){
  const dx=b[0]-a[0],dz=b[1]-a[1],k=w/(Math.hypot(dx,dz)||1);
  const p=point(a[0]-dz*k,a[1]+dx*k),q=point(a[0]+dz*k,a[1]-dx*k),r=point(...b);
  verts.push(...p,...q,...r);colors.push(.02,.1,.19, .32,.88,1, .8,1,1)
 }
 for(let i=0;i<n;i++){
  const angle=((i+.5)/n-.5)*2*(c.ang||Math.PI);
  let a=c.w?[0,c.r*(i+.5)/n]:[0,0];
  for(let j=1;j<=6;j++){
   const t=j/6,bend=Math.sin(i*31+j*7)*.23;
   const b=c.w?[(i%2?1:-1)*t*c.w*.95,c.r*(i+.5)/n+bend]:
    [Math.sin(angle+bend*.35)*t*c.r*.96,Math.cos(angle+bend*.35)*t*c.r*.96];
   strip(a,b,.14-.012*j);
   if(j===3||j===5)strip(a,[b[0]+bend*2,b[1]-.42],.052);
   a=b
  }
 }
 const geo=new T.BufferGeometry();
 geo.setAttribute('position',new T.Float32BufferAttribute(verts,3));
 geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
 const mat=new T.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,side:T.DoubleSide});
 const mesh=new T.Mesh(geo,mat);mesh.name='霜裂';g.scene.add(mesh);
 let t=0;
 return {tick(dt){t+=dt;mat.opacity=1-T.MathUtils.smoothstep(t,.44,1.85);return t<1.85},
 dispose(){mesh.removeFromParent();geo.dispose();mat.dispose()}}
}
