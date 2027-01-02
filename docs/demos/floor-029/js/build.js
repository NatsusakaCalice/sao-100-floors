// 建模工具：把幾何依材質分桶合併，附 UV、頂點色
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { byCell } from '../vendor/smooth/still.js';
import { rng, noise, TAU, clamp } from './util.js';
const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3();
export const mat4 = (x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) => new THREE.Matrix4().compose(P.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz, 'YXZ')), S.set(sx, sy, sz));
export function boxUV(g, k = .5) { // 依面向攤平，單位公尺
  if (g.index) g = g.toNonIndexed(); const p = g.attributes.position, n = g.attributes.normal, u = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) { const a = Math.abs(n.getX(i)), b = Math.abs(n.getY(i)), c = Math.abs(n.getZ(i)); let s, t; if (b > a && b > c) { s = p.getX(i); t = p.getZ(i); } else if (a > c) { s = p.getZ(i); t = p.getY(i); } else { s = p.getX(i); t = p.getY(i); } u[i * 2] = s * k; u[i * 2 + 1] = t * k; }
  g.setAttribute('uv', new THREE.BufferAttribute(u, 2)); return g;
}
export class Kit {
  constructor() { this.b = {}; this.st = [new THREE.Matrix4()]; }
  get m() { return this.st[this.st.length - 1]; }
  push(m) { this.st.push(this.m.clone().multiply(m)); return this; } pop() { this.st.pop(); return this; }
  at(m, f) { this.push(m); f(this); this.pop(); return this; }
  add(bk, g, m, col = '#fff', keepUV = false) {
    if (!keepUV) g = boxUV(g); else if (g.index) g = g.toNonIndexed(); else g = g.clone();
    if (m) g.applyMatrix4(m); g.applyMatrix4(this.m); const c = new THREE.Color(col), n = g.attributes.position.count;
    if (!g.attributes.color) { const a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); }
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(k)) g.deleteAttribute(k); g.morphAttributes = {};
    (this.b[bk] ||= []).push(g); return this;
  }
  box(bk, w, h, d, m, col) { return this.add(bk, new THREE.BoxGeometry(w, h, d), m, col); }
  cyl(bk, r0, r1, h, m, col, seg = 8, open = false) { return this.add(bk, new THREE.CylinderGeometry(r1, r0, h, seg, 1, open), m, col); }
  // 兩點間的梁（方）或管（圓）
  beam(bk, a, b, w, d, col, round = 0) { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), L = A.distanceTo(B), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize()); const m = new THREE.Matrix4().compose(A.add(B).multiplyScalar(.5), q, new THREE.Vector3(1, 1, 1)); return round ? this.add(bk, new THREE.CylinderGeometry(w, w, L, round), m, col) : this.add(bk, new THREE.BoxGeometry(w, L, d), m, col); }
  build(mats, o) { const s = this.steps(mats, o); let r; while (!(r = s.next()).done); return r.value; }
  // 一次併一種材質，走路時背景搭場景用
  *steps(mats, { cast = true, receive = true, still = false } = {}) { const g = new THREE.Group(); g.userData.still = still; for (const [k, l0] of Object.entries(this.b)) { yield; const { list: l, parts } = still ? byCell(l0) : { list: l0 }; const me = new THREE.Mesh(mergeGeometries(l), mats[k]); me.geometry.userData.parts = parts; me.castShadow = cast && k !== 'glass' && k !== 'glow'; me.receiveShadow = receive; me.name = k; g.add(me); l.forEach(q => q.dispose()); } this.b = {}; return g; }
}
// 手機級別：積雪這類細分面數打折
export const detail = { k: 1 };
// 有厚度、邊緣圓潤的積雪
export function snowSlab(w, d, th = .22, seed = 1, nx = 10, nz = 10) {
  nx = Math.max(4, Math.round(nx * detail.k)); nz = Math.max(4, Math.round(nz * detail.k));
  const g = new THREE.PlaneGeometry(w, d, nx, nz).rotateX(-Math.PI / 2), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), u = Math.abs(x / w * 2), v = Math.abs(z / d * 2), e = Math.max(u, v); const k = Math.sqrt(Math.max(0, 1 - Math.pow(u, 7))) * Math.sqrt(Math.max(0, 1 - Math.pow(v, 7))); const n = noise(x * .9 + seed * 7, z * .9 + seed * 3); p.setY(i, e > .999 ? -.10 - .10 * noise(x * 3 + seed, z * 3) : th * k * (.65 + .7 * n)); if (e > .999) { p.setX(i, x * 1.012); p.setZ(i, z * 1.012); } }
  g.computeVertexNormals(); return g;
}
// 瓦楞船殼：u 沿船長、a 沿船側
export function hullGeo(L = 7, B = 1.5, H = 1.1, nu = 22, na = 12, holes = 0, seed = 1, rock = .55, pw = .6) {
  const pos = [], idx = [], r = rng(seed); const pt = (u, a) => { const w = Math.pow(Math.sin(Math.PI * (.03 + u * .94)), pw), th = a * Math.PI / 2; return [Math.sin(th) * B * w, -Math.cos(th) * H * (.7 + .3 * w) + Math.pow(Math.abs(u - .5) * 2, 3) * H * rock, (u - .5) * L]; };
  for (const s of [1, -1]) for (let k = 0; k < na; k++) for (let i = 0; i < nu; i++) { if (holes && r() < holes * (k > na * .45 ? 1.8 : .6)) continue; const lift = 1 + (k % 2) * .012 + k * .001, b = pos.length / 3; for (const [u, a] of [[i / nu, k / na], [(i + 1) / nu, k / na], [(i + 1) / nu, (k + 1.12) / na], [i / nu, (k + 1.12) / na]]) { const p = pt(u, a); const o = a > (k + .5) / na ? 1.028 : 1; pos.push(p[0] * s * lift * o, p[1] * lift * o, p[2]); } s > 0 ? idx.push(b, b + 2, b + 1, b, b + 3, b + 2) : idx.push(b, b + 1, b + 2, b, b + 2, b + 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); const h = g.toNonIndexed(); h.computeVertexNormals(); return h;
}
// 柱頂的小雪帽
export const snowCapGeo = (r, h = r * .7) => new THREE.SphereGeometry(r, 9, 4, 0, TAU, 0, Math.PI / 2).scale(1, h / r, 1);
export const icicles = (kit, x0, x1, y, z, n, seed = 1, H = .55) => { const r = rng(seed); for (let i = 0; i < n; i++) { const h = .12 + r() * r() * H; kit.add('ice', new THREE.ConeGeometry(.022 + h * .055, h, 5, 1, true).rotateX(Math.PI), mat4(x0 + (x1 - x0) * (i + r()) / n, y - h / 2, z + (r() - .5) * .05), '#cfe6f2'); } };
