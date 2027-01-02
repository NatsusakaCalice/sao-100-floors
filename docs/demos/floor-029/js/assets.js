// 載入貼圖與模型，回報真實位元組進度
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { Motion, lib } from './motion.js';
import { setHewn } from './fabric.js';
import { loadSkyData } from './world.js';
import { adaptHero } from './hero.js';
import { HERO } from './edition.js';
const TEX = { cobble_d: 133, cobble_n: 141, iron_d: 79, iron_n: 157, wood_d: 112, wood_n: 26, hewn: 373, pines: 151, pines_n: 65, gi_field: 200, gi_weight: 17, gi_lock: 24 }, FILE = { iron_d: 'dark_iron_d', iron_n: 'dark_iron_n', wood_d: 'oak_wood_d', wood_n: 'oak_wood_n' };
const GLB = { rowan: 1005, beran: 780, hedda: 1028, tavi: 882, wolf: 323, crab: 349, guard: 484, boss: 1360, winter: 2740 };
const MOTION = 209; // 動作庫 KB
export async function loadAssets(base, onP, low = false) {
  const [heroUrl, heroKB] = low ? HERO.low : HERO.high, total = heroKB + [...Object.values(GLB), ...Object.values(TEX)].reduce((a, b) => a + b) + MOTION; let got = 0; const tex = {}, glb = {};
  const grab = async (url, kb) => { let err; for (let t = 0; t < 3; t++) { let n = 0; try { const r = await fetch(url); if (!r.ok) throw new Error(url + ' ' + r.status); if (!r.body || !r.body.getReader) { const b = await r.arrayBuffer(); got += kb; onP(got / total); return b; } const rd = r.body.getReader(), parts = []; let len = 0; for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); len += value.length; const k = value.length / 1024; n += k; got += k; onP(Math.min(1, got / total)); } const o = new Uint8Array(len); let p = 0; for (const c of parts) { o.set(c, p); p += c.length; } return o.buffer; } catch (e) { got -= n; err = e; await new Promise(q => setTimeout(q, 600 * (t + 1))); } } throw err; };
  const L = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder); // 內嵌貼圖改用 <img> 解碼，避開部分環境不允許 fetch(blob:) 的限制
  if (typeof Image !== 'undefined') L.register(p => { p.textureLoader = new THREE.TextureLoader(p.options.manager); return { name: 'img' }; });
  const sky = loadSkyData().catch(() => { }); await Promise.all([sky, grab(base + 'motion.glb', MOTION).then(b => { lib.m = new Motion(b); }), ...Object.keys(TEX).map(async n => {
    const b = await grab(base + 'tex/' + (FILE[n] || n) + '.webp', TEX[n]); let im; const blob = new Blob([b], { type: 'image/webp' }); if (typeof createImageBitmap === 'function') im = await createImageBitmap(blob, { imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); else im = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = URL.createObjectURL(blob); });
    const t = new THREE.Texture(im); t.flipY = !(typeof ImageBitmap !== 'undefined' && im instanceof ImageBitmap); t.premultiplyAlpha = false; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.colorSpace = n.endsWith('_d') || n === 'hewn' || n === 'pines' ? THREE.SRGBColorSpace : THREE.NoColorSpace; if (n.startsWith('iron')) t.repeat.set(1.9, 1.9); t.needsUpdate = true; tex[n] = t;
  }), ...Object.keys(GLB).map(async n => { const b = await grab(base + n + '.glb', GLB[n]); glb[n] = await L.parseAsync(b, ''); }), grab(heroUrl, heroKB).then(async b => { const g = await L.parseAsync(b, ''); glb.hero = adaptHero(g); })]);
  setHewn(tex.hewn); return { tex, glb };
}
