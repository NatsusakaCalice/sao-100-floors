// 盆地外圈的雪山：一圈真正的地形，稜線、岩層、積雪都在著色器裡算
// 岩層著色改自 SAO 100 Floors 第 1 層 land.js 的 buildHills（MIT，SAO 100 Floors Contributors），高度場為本層重寫
import * as THREE from 'three';
import { TAU } from './util.js';
import { mountH, carve } from './land.js';
export const MC = { x: 0, z: -60 };
// 岩雪的著色。雪原（expanse.js）也用這一份
export function crag(s, noiseTex) {
  s.uniforms.uN = { value: noiseTex }; s.vertexShader = 'varying vec3 hAt,hUp;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nhAt=position; hUp=normal;');
    s.fragmentShader = `varying vec3 hAt,hUp; uniform sampler2D uN;
      float nz(vec2 p){ return texture2D(uN,p*.0625).r; } float nf(vec2 p){ return texture2D(uN,p*.0625).a; }
      float crag(vec3 p){ float bend=nz(p.xz*.05)*11.; float bed=nz(vec2(p.y*.30+bend,dot(p.xz,vec2(.026,.021)))); float split=abs(nz(p.xz*.13+p.y*.03)*2.-1.); return bed*1.7+split*2.4+nf(p.xz*.05+p.y*.03)*1.1; }\n` + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
        vec3 lie=normalize(hUp); float broad=nz(hAt.xz*.035),mott=nf(hAt.xz*.030),rough=crag(hAt); float bare=smoothstep(.15,.33,1.-lie.y+.085*(rough-2.4)+.16*(broad-.5)+.0011*(hAt.y-60.));
        vec3 stone=mix(vec3(.055,.062,.080),vec3(.27,.28,.31),smoothstep(1.2,3.8,rough))*(.8+.4*mott); vec3 snow=mix(vec3(.50,.60,.74),vec3(.76,.82,.90),smoothstep(.3,.7,mott));
        float woods=smoothstep(.50,.62,broad*.65+mott*.35)*(1.-smoothstep(38.,95.,hAt.y))*smoothstep(.62,.80,lie.y); float cr=nf(hAt.xz*.22); vec3 canopy=mix(vec3(.030,.050,.055),vec3(.50,.58,.66),smoothstep(.46,.66,cr));
        vec3 c=mix(mix(snow,canopy,woods*.9),stone,bare); float ledge=smoothstep(.62,.80,lie.y+.15*(rough-2.4)+.12*(mott-.5)); c=mix(c,snow,ledge*bare*.85); diffuseColor.rgb=c;`)
      .replace('#include <normal_fragment_maps>', `{ vec2 e=vec2(1.3,0.); float h=crag(hAt)*bare+cr*2.2*woods; 
        #define KN(q) (crag(q)*bare+nf((q).xz*.22)*2.2*woods)
        vec3 tilt=vec3(h-KN(hAt+e.xyy),(h-KN(hAt+e.yxy))*bare,h-KN(hAt+e.yyx))/e.x; normal=normalize(normal+.62*(viewMatrix*vec4(tilt,0.)).xyz); }`);
}
export function buildMountains(noiseTex, low) {
  const sides = low ? 300 : 560, rings = low ? 34 : 62, pos = [], idx = []; for (let j = 0; j <= rings; j++) { const r = 398 + 380 * Math.pow(j / rings, 1.15); for (let i = 0; i <= sides; i++) { const a = (i % sides) / sides * TAU, x = MC.x + r * Math.sin(a), z = MC.z + r * Math.cos(a); pos.push(x, carve(mountH(x, z, r), x, z), z); if (i && j) { const k = j * (sides + 1) + i, d = k - sides - 1; idx.push(d - 1, k - 1, d, d, k - 1, k); } } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); const N = g.attributes.normal; for (let j = 0; j <= rings; j++) { const a = j * (sides + 1), b = a + sides; for (const k of ['X', 'Y', 'Z']) { const v = (N['get' + k](a) + N['get' + k](b)) / 2; N['set' + k](a, v); N['set' + k](b, v); } }
  const m = new THREE.MeshStandardMaterial({ roughness: .95 }); m.onBeforeCompile = s => crag(s, noiseTex);
  const me = new THREE.Mesh(g, m); me.name = 'mount'; me.frustumCulled = false; return me;
}
