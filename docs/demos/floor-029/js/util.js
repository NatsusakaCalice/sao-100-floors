// 共用小工具：數學、雜訊、可重複亂數
import { clamp, rng, fbm, hash2 as H } from './math.js';
import * as THREE from 'three';
export * from './math.js';
export function makeNoiseTex(S = 256) {
  const d = new Uint8Array(S * S * 4), P = 10, r = rng(5), pt = []; for (let i = 0; i < P * P; i++) pt.push([r(), r()]);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const u = x / S, v = y / S, o = (y * S + x) * 4;
    const wx = u * P + (fbm(u * 8, v * 8, 2, 8) - .5) * .9, wy = v * P + (fbm(u * 8 + 3, v * 8 + 5, 2, 8) - .5) * .9, ci = Math.floor(wx), cj = Math.floor(wy); let d1 = 9, d2 = 9;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const p = pt[(((cj + j) % P + P) % P) * P + (((ci + i) % P + P) % P)], dx = ci + i + p[0] - wx, dy = cj + j + p[1] - wy, q = Math.hypot(dx, dy); if (q < d1) { d2 = d1; d1 = q; } else if (q < d2) d2 = q; }
    d[o] = fbm(u * 4, v * 4, 5, 4) * 255; d[o + 1] = clamp((d2 - d1) * 5) * 255; d[o + 2] = H(x, y) * 255; d[o + 3] = fbm(u * 16 + 7, v * 16 + 2, 4, 16) * 255;
  }
  const t = new THREE.DataTexture(d, S, S, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}
// 空間格：圓柱與有向方塊碰撞
export class Colliders {
  constructor(cell = 8) { this.c = cell; this.m = new Map(); this.all = []; }
  _put(o, r) { const c = this.c; for (let i = Math.floor((o.x - r) / c); i <= Math.floor((o.x + r) / c); i++) for (let j = Math.floor((o.z - r) / c); j <= Math.floor((o.z + r) / c); j++) { const k = i * 73856093 ^ j * 19349663; if (!this.m.has(k)) this.m.set(k, []); this.m.get(k).push(o); } this.all.push(o); return o; }
  circle(x, z, r, h, y) { return this._put({ t: 0, x, z, r, ...this._h(x, z, h, y), on: true }, r); }
  box(x, z, w, d, a = 0, h, y) { return this._put({ t: 1, x, z, w: w / 2, d: d / 2, s: Math.sin(a), c: Math.cos(a), ...this._h(x, z, h, y), on: true }, Math.hypot(w, d) / 2); }
  // 有給高度時，從當地地面算起；沒給就是整根擋住
  _h(x, z, h, y) { return y != null ? { h: h ?? 99, y } : h == null ? { h: 198, y: -99 } : { h: h + 2, y: (this.ground ? this.ground(x, z) : 0) - 2 }; }
  near(x, z) { return this.m.get(Math.floor(x / this.c) * 73856093 ^ Math.floor(z / this.c) * 19349663) || []; }
  // 把半徑 r 的圓推出碰撞體，切線滑移
  resolve(p, r, feet = 0) {
    for (let it = 0; it < 2; it++) for (const o of this.near(p.x, p.z)) {
      if (!o.on || feet > o.y + o.h || feet + 1.6 < o.y) continue;
      const dx = p.x - o.x, dz = p.z - o.z;
      if (o.t === 0) { const R = o.r + r, d = Math.hypot(dx, dz); if (d < R) { const k = d > 1e-4 ? R / d : 0; p.x = o.x + (k ? dx * k : R); p.z = o.z + (k ? dz * k : 0); } }
      else { const lx = dx * o.c - dz * o.s, lz = dx * o.s + dz * o.c, qx = clamp(lx, -o.w, o.w), qz = clamp(lz, -o.d, o.d); let ex = lx - qx, ez = lz - qz; const d = Math.hypot(ex, ez);
        if (d >= r) continue; let nx, nz; if (d > 1e-4) { nx = qx + ex / d * r; nz = qz + ez / d * r; } else { const px = o.w - Math.abs(lx), pz = o.d - Math.abs(lz); if (px < pz) { nx = Math.sign(lx || 1) * (o.w + r); nz = lz; } else { nx = lx; nz = Math.sign(lz || 1) * (o.d + r); } }
        p.x = o.x + nx * o.c + nz * o.s; p.z = o.z - nx * o.s + nz * o.c; }
    }
  }
  // 鏡頭用：線段是否被擋
  blocked(x, y, z, r = .25) { for (const o of this.near(x, z)) { if (!o.on || o.thin || y > o.y + o.h || y < o.y) continue; const dx = x - o.x, dz = z - o.z; if (o.t === 0) { if (o.r > .5 && Math.hypot(dx, dz) < o.r + r) return true; } else if (Math.abs(dx * o.c - dz * o.s) < o.w + r && Math.abs(dx * o.s + dz * o.c) < o.d + r) return true; } return false; }
}

// 相加混色，但不動到底下的 alpha（alpha 存的是冰面的反射量）。數字是 Three.js 的 Custom / SrcAlpha / One / Zero
export const ADD = { blending: 5, blendSrc: 204, blendDst: 201, blendSrcAlpha: 200, blendDstAlpha: 201 };
