import {sightShader} from './sight.js';
// 森林：近處是真模型，遠處是同一棵樹拍成的看板；每隔幾步依距離重新分配，面數固定
import * as THREE from 'three';
import { TAU } from './util.js';
const TINT = [[1, 1, 1], [1, 1, 1], [1.26, 1.07, .90], [1.26, 1.05, .92]];
export function flatGeo(o) { // 還原壓縮座標，才能拿去做實例
  o.updateWorldMatrix(true, false); const g = new THREE.BufferGeometry(), s = o.geometry; for (const k of ['position', 'normal', 'uv']) { const a = s.attributes[k], f = new Float32Array(a.count * a.itemSize); for (let i = 0; i < a.count; i++) for (let j = 0; j < a.itemSize; j++) f[i * a.itemSize + j] = a.getComponent(i, j); g.setAttribute(k, new THREE.BufferAttribute(f, a.itemSize)); } g.setIndex(s.index.clone()); g.applyMatrix4(o.matrixWorld); return g;
}
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), P = new THREE.Vector3(), S = new THREE.Vector3();
const FM = new THREE.Matrix4(), V4 = new THREE.Matrix4(), FR = new THREE.Frustum(), SP = new THREE.Sphere();
export class Forest {
  // list: [x, y, z, 高度, 轉角, 種類 0–3]
  constructor(scene, list, winter, tex, uT, { near = 90, full = 18 } = {}) {
    const sight=this.sight={value:new THREE.Vector4(0,0,0,0)};
    this.list = list; this.N = near; this.F = full; this.pick = []; this.last = new THREE.Vector3(1e9, 0, 0); this.shown = new Uint8Array(list.length).fill(1);
    const mats = []; this.near = ['pine_old', 'pine_young', 'pine_wide', 'pine_bushy', 'pine_old_l', 'pine_young_l', 'pine_wide_l', 'pine_bushy_l'].map((n, K) => { const k = K % 4; const o = winter.getObjectByName(n), g = flatGeo(o), m = K > 3 ? mats[k] : mats[k] = o.material.clone(); if (K < 4) { m.color.setRGB(...TINT[k]); m.side = THREE.DoubleSide; m.onBeforeCompile = s => { s.uniforms.uT = uT; s.vertexShader = 'uniform float uT;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nfloat ph=instanceMatrix[3].x*.13+instanceMatrix[3].z*.17,k=position.y*position.y*.012; transformed.x+=(sin(uT*1.3+ph)+sin(uT*3.1+ph*2.)*.3)*k; transformed.z+=cos(uT*1.1+ph)*k*.7;'); sightShader(s,sight); }; } const me = new THREE.InstancedMesh(g, m, near); me.count = 0; me.frustumCulled = false; me.castShadow = false; me.receiveShadow = true; scene.add(me); return me; });
    // 影子另外用低面數的同一棵樹投，只投影子範圍內的。畫面那一趟數量歸零，不會畫出來
    this.cast = this.near.slice(4).map((m, k) => { const me = new THREE.InstancedMesh(m.geometry, mats[k], near); me.count = 0; me.frustumCulled = false; me.castShadow = true; me.name = 'treeShadow'; let n = 0; me.onBeforeRender = () => { n = me.count; me.count = 0; }; me.onAfterRender = () => { me.count = n; }; me.userData.stillCaster = true; scene.add(me); return me; }); this.ver = 0;
    const q = new THREE.InstancedBufferGeometry(), b = new THREE.PlaneGeometry(.82, 1.02).translate(0, .51, 0); q.index = b.index; q.setAttribute('position', b.attributes.position); q.setAttribute('normal', b.attributes.normal); q.setAttribute('uv', b.attributes.uv); const n = list.length, ip = new Float32Array(n * 4), ik = this.ik = new Float32Array(n * 3); list.forEach(([x, y, z, h, a, k], i) => { ip.set([x, y, z, h], i * 4); ik.set([k, (a * 7 | 0) % 2, 1], i * 3); }); q.setAttribute('ip', new THREE.InstancedBufferAttribute(ip, 4)); q.setAttribute('ik', this.ikA = new THREE.InstancedBufferAttribute(ik, 3)); q.instanceCount = n;
    const m = new THREE.MeshStandardMaterial({ map: tex.pines, roughness: .9, alphaTest: .42 }); m.onBeforeCompile = s => { s.uniforms.tN = { value: tex.pines_n }; s.uniforms.uT = uT;
      s.vertexShader = 'attribute vec4 ip; attribute vec3 ik; uniform float uT; varying vec3 vR,vF,vTi; varying vec2 vA;\n' + s.vertexShader.replace('#include <beginnormal_vertex>', 'vec3 f_=cameraPosition-(modelMatrix*vec4(ip.xyz,1.)).xyz; f_.y=0.; vF=normalize(f_); vR=vec3(vF.z,0.,-vF.x); vec3 objectNormal=vF;').replace('#include <begin_vertex>', 'float mir=mod(floor(ip.x*3.7),2.)*2.-1.; vec3 transformed=ip.xyz+(vR*position.x+vec3(0.,position.y,0.))*ip.w*ik.z; transformed.x+=sin(uT*1.3+ip.x*.13+ip.z*.17)*position.y*position.y*.012*ip.w; vA=vec2((ik.x+(position.x*mir/.82+.5))*.25,(ik.y+position.y/1.02)*.5); vR*=mir; vTi=ik.x>1.5?vec3(1.26,1.06,.91):vec3(1.);');
      s.fragmentShader = 'varying vec3 vR,vF,vTi; varying vec2 vA; uniform sampler2D tN;\n' + s.fragmentShader.replace('#include <map_fragment>', 'vec4 pt=texture2D(map,vA); vec2 fw=fwidth(vA)*1024.; pt.a*=1.+max(0.,log2(max(fw.x,fw.y)))*.30; diffuseColor*=vec4(pt.rgb*vTi,pt.a);').replace('#include <normal_fragment_maps>', 'vec3 nb=texture2D(tN,vA).xyz*2.-1.; normal=normalize((viewMatrix*vec4(vR*nb.x+vec3(0.,nb.y,0.)+vF*nb.z,0.)).xyz);'); sightShader(s,sight); };
    this.far = new THREE.Mesh(q, m); this.far.frustumCulled = false; this.far.receiveShadow = false; scene.add(this.far);
  }
  clearView(target,dt){
    const v=this.sight.value;
    if(target){v.x=target.x;v.y=target.y;v.z=target.z}
    v.w=THREE.MathUtils.damp(v.w,target?1:0,target?18:7,dt);
    if(!target&&v.w<.001)v.w=0
  }
  update(c, force, cam = null, reach = 74) {
    const L = this.list; if (force || this.last.distanceToSquared(c) >= 9) { this.last.copy(c); const d = []; for (let i = 0; i < L.length; i++) { const q = (L[i][0] - c.x) ** 2 + (L[i][2] - c.z) ** 2; if (q < 8100) d.push([q, i]); } d.sort((a, b) => a[0] - b[0]); d.length = Math.min(d.length, this.N);
      for (const i of this.pick) this.ik[i * 3 + 2] = 1; this.pick = d.map(e => e[1]); this.mt = this.pick.map(i => { const [x, y, z, h, a] = L[i]; return new THREE.Matrix4().compose(P.set(x, y, z), Q.setFromAxisAngle(UP, a * TAU), S.setScalar(h)); }); const n = [0, 0, 0, 0]; this.pick.forEach((i, q) => { this.ik[i * 3 + 2] = 0; if (d[q][0] < reach * reach) { const k = L[i][5]; this.cast[k].setMatrixAt(n[k]++, this.mt[q]); } }); this.cast.forEach((m, k) => { m.count = n[k]; m.instanceMatrix.needsUpdate = true; }); this.ikA.needsUpdate = true; this.key = ''; this.ver++; }
    // 只畫鏡頭前面的樹：背後的不送進去
    if (cam) { FM.multiplyMatrices(cam.projectionMatrix, V4.copy(cam.matrixWorld).invert()); FR.setFromProjectionMatrix(FM); } let key = ''; const on = this.pick.map(i => { const [x, y, z, h] = L[i]; SP.center.set(x, y + h * .5, z); SP.radius = h * .62 + 1; const o = !cam || FR.planes.slice(0, 2).every(p => p.distanceToPoint(SP.center) >= -SP.radius); key += o ? 1 : 0; return o; }); if (key === this.key) return; this.key = key;
    const n = new Array(8).fill(0); this.pick.forEach((i, q) => { if (!on[q]) return; const t = L[i][5], k = q < this.F ? t : t + 4; this.near[k].setMatrixAt(n[k]++, this.mt[q]); }); this.near.forEach((m, k) => { m.count = n[k]; m.instanceMatrix.needsUpdate = true; });
  }
}
