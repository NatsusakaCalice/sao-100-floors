/**
 * Floor 10 visuals — PBR materials, warm emissives, bamboo dappled light, hero light rig.
 *
 * 和風石板街濕潤反光 / 暖光燈籠與室內窗光 emissive / 竹林樹冠斑駁光影 / 主角補光・輪廓光
 *
 * THREE is injected (ctx.THREE || ctx.T), never imported, so the module shares the floor's
 * single three instance (importmap 'three' -> ../floor-041/three.module.min.js, r170).
 * All textures are generated procedurally on <canvas> (no external files, 0 KB on disk).
 */

export const VISUALS_PBR_VERSION = '1.0.0';

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (e0, e1, x) => { const t = clamp((x - e0) / (e1 - e0 || 1e-6), 0, 1); return t * t * (3 - 2 * t); };

export function resolveTHREE(ctx) {
  return ctx?.THREE || ctx?.T || ctx?.three || globalThis.THREE || null;
}

function hasCanvas() {
  return typeof document !== 'undefined' && typeof document.createElement === 'function';
}

function makeCanvas(w, h = w) {
  if (!hasCanvas()) return null;
  const cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  return cv;
}

/** Deterministic PRNG (mulberry32) so textures are stable across reloads. */
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Tileable value noise (periodic lattice). */
function tileNoise(size, cells, seed) {
  const r = rng(seed);
  const g = new Float32Array(cells * cells);
  for (let i = 0; i < g.length; i++) g[i] = r();
  const out = new Float32Array(size * size);
  const k = cells / size;
  for (let y = 0; y < size; y++) {
    const fy = y * k, y0 = Math.floor(fy), ty = smooth(0, 1, fy - y0);
    const ya = y0 % cells, yb = (y0 + 1) % cells;
    for (let x = 0; x < size; x++) {
      const fx = x * k, x0 = Math.floor(fx), tx = smooth(0, 1, fx - x0);
      const xa = x0 % cells, xb = (x0 + 1) % cells;
      const a = g[ya * cells + xa], b = g[ya * cells + xb], c = g[yb * cells + xa], d = g[yb * cells + xb];
      out[y * size + x] = lerp(lerp(a, b, tx), lerp(c, d, tx), ty);
    }
  }
  return out;
}

function fbm(size, baseCells, octaves, seed) {
  const out = new Float32Array(size * size);
  let amp = 1, sum = 0, cells = baseCells;
  for (let o = 0; o < octaves; o++) {
    const n = tileNoise(size, Math.max(1, Math.round(cells)), seed + o * 101);
    for (let i = 0; i < out.length; i++) out[i] += n[i] * amp;
    sum += amp; amp *= 0.5; cells *= 2;
  }
  for (let i = 0; i < out.length; i++) out[i] /= sum;
  return out;
}

function canvasTexture(THREE, cv, { srgb = false, repeat = [1, 1], anisotropy = 8 } = {}) {
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat[0], repeat[1]);
  if (srgb && THREE.SRGBColorSpace) t.colorSpace = THREE.SRGBColorSpace;
  else if (!srgb && THREE.NoColorSpace !== undefined) t.colorSpace = THREE.NoColorSpace;
  t.anisotropy = anisotropy;
  t.needsUpdate = true;
  return t;
}

// ---------------------------------------------------------------- wet cobblestone
/**
 * Procedural Japanese stone-paved street (石畳): irregular flagstones in staggered rows,
 * dark mossy joints, fine grain, and low-lying puddles that turn mirror-glossy when wet.
 */
export function generateWetCobblestoneCanvases({ size = 1024, seed = 1010, rows = 7 } = {}) {
  if (!hasCanvas()) return null;
  const N = size * size;
  const height = new Float32Array(N);
  const stoneId = new Int32Array(N);
  const edge = new Float32Array(N);
  const r = rng(seed);

  const rowH = size / rows;
  const stones = [];
  for (let row = 0; row < rows; row++) {
    const y0 = row * rowH;
    let x = -r() * rowH * 0.8;
    while (x < size) {
      const w = rowH * (0.9 + r() * 1.1);
      stones.push({ row, x0: x, x1: x + w, y0, y1: y0 + rowH, tone: r(), tilt: (r() - 0.5) * 0.12, dome: 0.6 + r() * 0.4 });
      x += w;
    }
  }
  const byRow = Array.from({ length: rows }, () => []);
  stones.forEach((s, i) => byRow[s.row].push(i));

  const joint = size * 0.0065;
  const grain = fbm(size, 48, 3, seed + 7);
  const chip = fbm(size, 12, 3, seed + 19);
  const warp = fbm(size, 6, 2, seed + 31);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = y * size + x;
      const wx = x + (warp[i] - 0.5) * joint * 2.2;
      const wy = y + (warp[(i + size * 13) % N] - 0.5) * joint * 2.2;
      const row = clamp(Math.floor((((wy % size) + size) % size) / rowH), 0, rows - 1);
      let best = -1, bestD = -1e9;
      for (const rr of [(row + rows - 1) % rows, row, (row + 1) % rows]) {
        for (const s of byRow[rr]) {
          const st = stones[s];
          let dx0 = wx - st.x0, dx1 = st.x1 - wx;
          // periodic in x
          while (dx0 > size / 2) dx0 -= size; while (dx0 < -size / 2) dx0 += size;
          while (dx1 > size / 2) dx1 -= size; while (dx1 < -size / 2) dx1 += size;
          let dy0 = wy - st.y0, dy1 = st.y1 - wy;
          if (st.row === 0 && row === rows - 1) { dy0 += size; dy1 += size; }
          if (st.row === rows - 1 && row === 0) { dy0 -= size; dy1 -= size; }
          const d = Math.min(dx0, dx1, dy0, dy1);
          if (d > bestD) { bestD = d; best = s; }
        }
      }
      const st = stones[best] || stones[0];
      const e = smooth(joint * 0.35, joint * 1.6, bestD);
      const cx = (st.x0 + st.x1) * 0.5, cy = (st.y0 + st.y1) * 0.5;
      let lx = wx - cx; while (lx > size / 2) lx -= size; while (lx < -size / 2) lx += size;
      const nx = lx / Math.max(1, (st.x1 - st.x0) * 0.5), ny = (wy - cy) / (rowH * 0.5);
      const dome = st.dome * (1 - clamp(nx * nx * 0.55 + ny * ny * 0.55, 0, 1)) + st.tilt * nx;
      const worn = (chip[i] - 0.5) * 0.18;
      height[i] = e * (0.62 + dome * 0.28 + worn) + (1 - e) * 0.08 + (grain[i] - 0.5) * 0.05;
      stoneId[i] = Math.max(0, best);
      edge[i] = e;
    }
  }

  const low = fbm(size, 3, 3, seed + 53);
  const puddle = new Float32Array(N);
  for (let i = 0; i < N; i++) puddle[i] = smooth(0.52, 0.61, low[i] + (1 - edge[i]) * 0.05);

  const alb = makeCanvas(size), ag = alb.getContext('2d');
  const aimg = ag.createImageData(size, size);
  const rgh = makeCanvas(size), rg = rgh.getContext('2d');
  const rimg = rg.createImageData(size, size);
  for (let i = 0; i < N; i++) {
    const st = stones[stoneId[i]] || stones[0];
    const e = edge[i];
    const tone = st.tone;
    let cr = lerp(96, 142, tone), cg = lerp(100, 142, tone), cb = lerp(104, 138, tone);
    const moss = (1 - e) * smooth(0.35, 0.7, chip[i]);
    cr = lerp(cr, 62, moss * 0.8); cg = lerp(cg, 84, moss * 0.8); cb = lerp(cb, 52, moss * 0.8);
    cr = lerp(cr, 48, (1 - e) * 0.55); cg = lerp(cg, 50, (1 - e) * 0.55); cb = lerp(cb, 50, (1 - e) * 0.55);
    const gr = (grain[i] - 0.5) * 26;
    cr += gr; cg += gr; cb += gr;
    const p = puddle[i];
    const wetDark = 0.80 - p * 0.18;
    cr *= wetDark; cg *= wetDark; cb *= wetDark * 1.02;
    const o = i * 4;
    aimg.data[o] = clamp(cr, 0, 255); aimg.data[o + 1] = clamp(cg, 0, 255); aimg.data[o + 2] = clamp(cb, 0, 255); aimg.data[o + 3] = 255;
    let rough = lerp(0.94, 0.88, e) + (grain[i] - 0.5) * 0.04;
    rough = clamp(rough, 0.88, 0.96);                       // dry joints / moss stay matte ≥ 0.88
    rough = lerp(rough, lerp(0.28, 0.18, e), 0.55);         // damp stone tops
    rough = lerp(rough, lerp(0.26, 0.15, e), p);            // puddle glaze 0.15-0.28
    if (e < 0.42) rough = Math.max(rough, 0.88);            // snow / moss joints
    const rv = clamp(rough, 0, 1) * 255;
    rimg.data[o] = rv; rimg.data[o + 1] = rv; rimg.data[o + 2] = rv; rimg.data[o + 3] = 255;
  }
  ag.putImageData(aimg, 0, 0);
  rg.putImageData(rimg, 0, 0);

  const nrm = makeCanvas(size), ng = nrm.getContext('2d');
  const nimg = ng.createImageData(size, size);
  const H = (x, y) => height[((y + size) % size) * size + ((x + size) % size)];
  const strength = (size / 1024) * 3.2;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = y * size + x;
      const dx = (H(x + 1, y - 1) + 2 * H(x + 1, y) + H(x + 1, y + 1)) - (H(x - 1, y - 1) + 2 * H(x - 1, y) + H(x - 1, y + 1));
      const dy = (H(x - 1, y + 1) + 2 * H(x, y + 1) + H(x + 1, y + 1)) - (H(x - 1, y - 1) + 2 * H(x, y - 1) + H(x + 1, y - 1));
      const flat = 1 - puddle[i] * 0.94;
      let vx = -dx * strength * flat, vy = dy * strength * flat, vz = 1;
      const len = Math.hypot(vx, vy, vz); vx /= len; vy /= len; vz /= len;
      const o = i * 4;
      nimg.data[o] = (vx * 0.5 + 0.5) * 255;
      nimg.data[o + 1] = (vy * 0.5 + 0.5) * 255;
      nimg.data[o + 2] = (vz * 0.5 + 0.5) * 255;
      nimg.data[o + 3] = 255;
    }
  }
  ng.putImageData(nimg, 0, 0);
  return { albedo: alb, normal: nrm, roughness: rgh };
}

/** Wet Japanese cobblestone PBR material (clearcoat water film when MeshPhysicalMaterial exists). */
export function createWetCobblestoneMaterial(THREE, opts = {}) {
  const {
    size = 1024, seed = 1010, repeat = [6, 6], wetness = 1, normalScale = 1.0,
    envMapIntensity = 1.25, color = 0xffffff,
  } = opts;
  const maps = generateWetCobblestoneCanvases({ size, seed });
  const Physical = THREE.MeshPhysicalMaterial;
  const M = Physical || THREE.MeshStandardMaterial || THREE.MeshPhongMaterial || THREE.MeshLambertMaterial;
  const mat = new M({ color, roughness: 0.85, metalness: 0.0 });
  mat.name = 'f10-wet-cobblestone';
  if (maps) {
    mat.map = canvasTexture(THREE, maps.albedo, { srgb: true, repeat });
    if ('normalMap' in mat) mat.normalMap = canvasTexture(THREE, maps.normal, { repeat });
    if ('roughnessMap' in mat) mat.roughnessMap = canvasTexture(THREE, maps.roughness, { repeat });
    mat.normalScale?.set?.(normalScale, normalScale);
  }
  if ('envMapIntensity' in mat) mat.envMapIntensity = envMapIntensity;
  mat.userData.f10 = { kind: 'wet-cobblestone', wetness, time: 0 };
  if (opts.sheen !== false) injectWetSheen(THREE, mat, { lamps: opts.sheenLamps || WET_MAX_LAMPS });
  setWetness(mat, wetness);
  if (opts.lampAnchors) setWetSheenLamps(mat, opts.lampAnchors);
  return mat;
}

/** 0 = dry, 1 = freshly rained. */
export function setWetness(mat, wetness) {
  if (!mat) return;
  const w = clamp(Number(wetness) || 0, 0, 1);
  if (mat.userData?.f10) mat.userData.f10.wetness = w;
  if ('clearcoat' in mat) {
    mat.clearcoat = 0.1 + 0.9 * w;
    mat.clearcoatRoughness = lerp(0.4, 0.04, w);
  }
  // wet>0.5 -> glaze; dry stone keeps 0.46-0.68 (spec 8.1)
  if ('roughness' in mat) mat.roughness = lerp(1.25, 1.0, smooth(0.0, 0.5, w)) * lerp(1.0, 0.92, w);
  mat.color?.setScalar?.(lerp(1.0, 0.9, w));
  const u = mat.userData?.f10?.wetUniforms;
  if (u) u.uF10Wet.value = w;
  if ('envMapIntensity' in mat) mat.envMapIntensity = lerp(0.6, 1.35, w);
}

// ---------------------------------------------------------------- warm emissives
function lanternPaperCanvas(size = 256) {
  const cv = makeCanvas(size, size);
  if (!cv) return null;
  const g = cv.getContext('2d');
  const grd = g.createLinearGradient(0, 0, 0, size);
  grd.addColorStop(0, '#ffaa55'); grd.addColorStop(0.45, '#ffcf88'); grd.addColorStop(0.6, '#ffc070'); grd.addColorStop(1, '#ffaa55');
  g.fillStyle = grd; g.fillRect(0, 0, size, size);
  const r = rng(77);
  g.globalAlpha = 0.10; g.strokeStyle = '#fff6dc';
  for (let i = 0; i < 140; i++) {
    g.beginPath(); const x = r() * size, y = r() * size; g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 30, y + (r() - 0.5) * 8); g.stroke();
  }
  g.globalAlpha = 0.28; g.strokeStyle = '#7a2a12'; g.lineWidth = Math.max(1, size / 128);
  for (let y = size / 10; y < size; y += size / 10) { g.beginPath(); g.moveTo(0, y); g.lineTo(size, y); g.stroke(); }
  g.globalAlpha = 1;
  return cv;
}

/** Warm paper lantern (提灯) emissive material with breathing/flicker. */
export function createLanternMaterial(THREE, opts = {}) {
  const { color = 0xffc070, emissive = 0xffaa55, intensity = 1.22, flicker = true, phase = Math.random() * 6.28 } = opts;
  const M = THREE.MeshStandardMaterial || THREE.MeshLambertMaterial;
  const mat = new M({ color, roughness: 0.7, metalness: 0 });
  mat.name = 'f10-lantern-paper';
  const cv = lanternPaperCanvas(256);
  if (cv) mat.map = canvasTexture(THREE, cv, { srgb: true });
  if (mat.emissive) {
    mat.emissive.setHex(emissive);
    mat.emissiveIntensity = intensity;
    if (cv && 'emissiveMap' in mat) mat.emissiveMap = mat.map;
  }
  mat.userData.f10 = { kind: 'lantern', base: intensity, flicker, phase, time: phase };
  return mat;
}

function shojiCanvas(size = 256) {
  const cv = makeCanvas(size, size);
  if (!cv) return null;
  const g = cv.getContext('2d');
  g.fillStyle = '#ffe6b4'; g.fillRect(0, 0, size, size);
  const glow = g.createRadialGradient(size / 2, size * 0.55, size * 0.05, size / 2, size * 0.55, size * 0.7);
  glow.addColorStop(0, 'rgba(255,214,140,0.9)'); glow.addColorStop(1, 'rgba(255,170,80,0.0)');
  g.fillStyle = glow; g.fillRect(0, 0, size, size);
  g.strokeStyle = 'rgba(60,36,18,0.92)'; g.lineWidth = Math.max(2, size / 64);
  const cells = 4, rows = 6;
  for (let i = 0; i <= cells; i++) { const x = (i / cells) * size; g.beginPath(); g.moveTo(x, 0); g.lineTo(x, size); g.stroke(); }
  for (let j = 0; j <= rows; j++) { const y = (j / rows) * size; g.beginPath(); g.moveTo(0, y); g.lineTo(size, y); g.stroke(); }
  g.lineWidth = Math.max(4, size / 28); g.strokeStyle = 'rgba(40,24,12,1)'; g.strokeRect(0, 0, size, size);
  return cv;
}

/** Shoji (障子) interior window glow with kumiko lattice. */
export function createShojiWindowMaterial(THREE, opts = {}) {
  const { intensity = 1.12, color = 0xffcf88, emissive = 0xffaa55, flicker = false } = opts;
  const M = THREE.MeshStandardMaterial || THREE.MeshLambertMaterial;
  const mat = new M({ color, roughness: 0.9, metalness: 0 });
  mat.name = 'f10-shoji-window';
  const cv = shojiCanvas(256);
  if (cv) { mat.map = canvasTexture(THREE, cv, { srgb: true }); if ('emissiveMap' in mat) mat.emissiveMap = mat.map; }
  if (mat.emissive) { mat.emissive.setHex(emissive); mat.emissiveIntensity = intensity; }
  mat.userData.f10 = { kind: 'shoji', base: intensity, flicker, phase: Math.random() * 6.28, time: 0 };
  return mat;
}

/** Dark wood surround with subtle warm interior spill. */
export function createWoodInteriorGlowMaterial(THREE, opts = {}) {
  const { color = 0x4a2f1d, emissive = 0xdc7e2c, intensity = 0.3 } = opts;
  const M = THREE.MeshStandardMaterial || THREE.MeshLambertMaterial;
  const mat = new M({ color, roughness: 0.65, metalness: 0 });
  mat.name = 'f10-wood-interior-glow';
  if (mat.emissive) { mat.emissive.setHex(emissive); mat.emissiveIntensity = intensity; }
  mat.userData.f10 = { kind: 'wood', base: intensity, flicker: false, phase: 0, time: 0 };
  return mat;
}

function updateEmissive(mat, dt) {
  const u = mat?.userData?.f10;
  if (!u || !mat.emissive || !u.flicker) return;
  u.time += dt;
  const t = u.time;
  const f = 1 + 0.06 * Math.sin(t * 2.1 + u.phase) + 0.035 * Math.sin(t * 7.3 + u.phase * 1.7) + 0.02 * Math.sin(t * 13.1);
  mat.emissiveIntensity = u.base * f;
}

// ---------------------------------------------------------------- bamboo dappled light
/** Gobo texture: bamboo stalks + leaves (white = light passes). Tileable. */
export function generateBambooGoboCanvas(size = 512, seed = 4242) {
  const cv = makeCanvas(size, size);
  if (!cv) return null;
  const g = cv.getContext('2d');
  // canopy shade base; sunlight only passes through gaps between leaves
  g.fillStyle = '#4a4a4a'; g.fillRect(0, 0, size, size);
  const r = rng(seed);
  const wrap = (fn) => { for (const ox of [-size, 0, size]) for (const oy of [-size, 0, size]) fn(ox, oy); };
  for (let i = 0; i < 9; i++) {
    const x = r() * size, lean = (r() - 0.5) * size * 0.25, w = size * (0.012 + r() * 0.02), alpha = 0.35 + r() * 0.3;
    wrap((ox, oy) => {
      g.strokeStyle = 'rgba(0,0,0,' + alpha + ')'; g.lineWidth = w;
      g.beginPath(); g.moveTo(x + ox, oy - 4); g.lineTo(x + lean + ox, oy + size + 4); g.stroke();
    });
  }
  for (let i = 0; i < 150; i++) {
    const x = r() * size, y = r() * size, a = r() * Math.PI * 2, len = size * (0.05 + r() * 0.07), wid = len * 0.16, alpha = 0.45 + r() * 0.45;
    wrap((ox, oy) => {
      g.save(); g.translate(x + ox, y + oy); g.rotate(a);
      g.fillStyle = 'rgba(0,0,0,' + alpha + ')';
      g.beginPath(); g.moveTo(0, 0);
      g.quadraticCurveTo(len * 0.5, -wid, len, 0);
      g.quadraticCurveTo(len * 0.5, wid, 0, 0);
      g.fill(); g.restore();
    });
  }
  for (let i = 0; i < 46; i++) {
    const x = r() * size, y = r() * size, rr = size * (0.025 + r() * 0.06);
    wrap((ox, oy) => {
      const grd = g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, rr);
      grd.addColorStop(0, 'rgba(255,255,255,0.95)'); grd.addColorStop(0.6, 'rgba(255,255,255,0.55)'); grd.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = grd; g.beginPath(); g.arc(x + ox, y + oy, rr, 0, Math.PI * 2); g.fill();
    });
  }
  try {
    const soft = makeCanvas(size);
    const sg = soft.getContext('2d');
    sg.filter = 'blur(' + Math.max(1, size / 200) + 'px)';
    sg.drawImage(cv, 0, 0);
    g.clearRect(0, 0, size, size);
    g.drawImage(soft, 0, 0);
  } catch (err) { console.error('[floor10 pbr] gobo blur failed', err); }
  return cv;
}

const DAPPLE_VERT = [
  'varying vec2 vUvD;',
  'varying vec3 vWorldD;',
  'void main() {',
  '  vUvD = uv;',
  '  vec4 wp = modelMatrix * vec4(position, 1.0);',
  '  vWorldD = wp.xyz;',
  '  gl_Position = projectionMatrix * viewMatrix * wp;',
  '}',
].join('\n');

const DAPPLE_FRAG = [
  'uniform sampler2D uGobo;',
  'uniform float uTime;',
  'uniform float uScale;',
  'uniform float uIntensity;',
  'uniform float uWind;',
  'uniform vec3 uColor;',
  'uniform float uEdgeFade;',
  'varying vec2 vUvD;',
  'varying vec3 vWorldD;',
  'void main() {',
  '  vec2 p = vWorldD.xz * uScale;',
  '  vec2 sway = vec2(sin(uTime * 0.7 + p.y * 1.3), cos(uTime * 0.53 + p.x * 1.1)) * 0.018 * uWind;',
  '  float a = texture2D(uGobo, p + sway + vec2(uTime * 0.004, 0.0) * uWind).r;',
  '  float b = texture2D(uGobo, p * 1.37 + vec2(0.31, 0.17) - sway * 1.4).r;',
  '  float light = smoothstep(0.25, 0.95, a * 0.6 + b * 0.4);',
  '  vec2 d = abs(vUvD - 0.5) * 2.0;',
  '  float edge = uEdgeFade > 0.0 ? 1.0 - smoothstep(1.0 - uEdgeFade, 1.0, max(d.x, d.y)) : 1.0;',
  '  float flick = 0.92 + 0.08 * sin(uTime * 1.7);',
  '  gl_FragColor = vec4(uColor * light * flick, light * uIntensity * edge);',
  '  #include <tonemapping_fragment>',
  '  #include <colorspace_fragment>',
  '}',
].join('\n');

/**
 * Bamboo canopy dappled sunlight: additive ground overlay animated by wind.
 * `gobo` texture can also be assigned to a SpotLight.map for projected shadows.
 */
export function createBambooDapple(THREE, opts = {}) {
  const {
    width = 40, depth = 40, y = 0.03, scale = 0.09, intensity = 0.42, wind = 1,
    color = 0xfff1c4, edgeFade = 0.35, goboSize = 512, renderOrder = 2,
  } = opts;
  const cv = generateBambooGoboCanvas(goboSize);
  const gobo = cv ? canvasTexture(THREE, cv, { srgb: false }) : null;
  const group = new THREE.Group();
  group.name = 'f10-bamboo-dapple';
  let mat;
  if (THREE.ShaderMaterial && gobo) {
    mat = new THREE.ShaderMaterial({
      uniforms: {
        uGobo: { value: gobo }, uTime: { value: 0 }, uScale: { value: scale },
        uIntensity: { value: intensity }, uWind: { value: wind },
        uColor: { value: new THREE.Color(color) }, uEdgeFade: { value: edgeFade },
      },
      vertexShader: DAPPLE_VERT, fragmentShader: DAPPLE_FRAG,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    });
  } else {
    mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: intensity * 0.4, depthWrite: false, blending: THREE.AdditiveBlending, map: gobo });
  }
  const geo = new THREE.PlaneGeometry(width, depth);
  geo.rotateX(-Math.PI / 2);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = y;
  mesh.renderOrder = renderOrder;
  mesh.raycast = () => {};
  mesh.name = 'f10-bamboo-dapple-plane';
  group.add(mesh);
  let t = 0;
  return {
    group, mesh, material: mat, gobo,
    update(dt, state) {
      t += Math.max(0, dt || 0);
      if (mat.uniforms?.uTime) mat.uniforms.uTime.value = t;
      const w = state?.wind;
      if (Number.isFinite(w) && mat.uniforms?.uWind) mat.uniforms.uWind.value = clamp(w / 2.5, 0.2, 2.5);
      if (Number.isFinite(state?.dappleIntensity) && mat.uniforms?.uIntensity) mat.uniforms.uIntensity.value = state.dappleIntensity;
    },
    setIntensity(v) { if (mat.uniforms?.uIntensity) mat.uniforms.uIntensity.value = v; else mat.opacity = v; },
    dispose() {
      group.parent?.remove(group);
      geo.dispose(); mat.dispose(); gobo?.dispose();
    },
  };
}

/** Optional projected gobo spotlight using the bamboo shadow pattern. */
export function createBambooGoboSpot(THREE, opts = {}) {
  const { position = [6, 18, -20], target = [0, 0, -24], intensity = 2.2, angle = 0.55, color = 0xfff0cc, gobo = null } = opts;
  if (!THREE.SpotLight) return null;
  const spot = new THREE.SpotLight(color, intensity, 60, angle, 0.6, 1.2);
  spot.name = 'f10-bamboo-gobo-spot';
  spot.position.set(...position);
  spot.target.position.set(...target);
  const cv = gobo ? null : generateBambooGoboCanvas(512);
  spot.map = gobo || (cv ? canvasTexture(THREE, cv) : null);
  spot.castShadow = false;
  return spot;
}

// ---------------------------------------------------------------- hero fill / rim rig
const RIM_KEY = 'f10Rim';

/** Inject a view-space Fresnel rim into a lit material. */
export function applyRimLight(THREE, material, { color = 0xbfe4ff, strength = 0.55, power = 2.6 } = {}) {
  if (!material || typeof material.onBeforeCompile !== 'function') return false;
  const existing = material.userData?.[RIM_KEY];
  if (existing) {
    existing.uRimStrength.value = strength;
    existing.uRimColor.value.set?.(color);
    return true;
  }
  const uniforms = {
    uRimColor: { value: new THREE.Color(color) },
    uRimStrength: { value: strength },
    uRimPower: { value: power },
  };
  const prev = material.onBeforeCompile;
  material.onBeforeCompile = function (shader, renderer) {
    try { prev?.call(this, shader, renderer); } catch (err) { console.error('[floor10 pbr] rim compile hook failed', err); }
    shader.uniforms.uRimColor = uniforms.uRimColor;
    shader.uniforms.uRimStrength = uniforms.uRimStrength;
    shader.uniforms.uRimPower = uniforms.uRimPower;
    if (!shader.fragmentShader.includes('uRimStrength')) {
      shader.fragmentShader = 'uniform vec3 uRimColor;\nuniform float uRimStrength;\nuniform float uRimPower;\n' + shader.fragmentShader;
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        'float f10RimF = pow(1.0 - clamp(dot(normalize(normal), normalize(vViewPosition)), 0.0, 1.0), uRimPower);\n' +
        'outgoingLight += uRimColor * f10RimF * uRimStrength;\n' +
        '#include <opaque_fragment>');
    }
  };
  const prevKey = material.customProgramCacheKey;
  material.customProgramCacheKey = function () { return (prevKey ? prevKey.call(this) : '') + '|f10rim'; };
  material.userData = material.userData || {};
  material.userData[RIM_KEY] = uniforms;
  material.needsUpdate = true;
  return true;
}

/**
 * Hero lighting rig: warm fill from the camera side, cool rim from behind, soft hemisphere,
 * warm bounce point light. Follows the hero each frame; optional Fresnel rim on hero materials.
 */
export function createHeroLightRig(THREE, opts = {}) {
  const {
    hero = null, scene = null, fillIntensity = 0.72, rimIntensity = 0.95, hemiIntensity = 0.22,
    fillColor = 0xffe2b8, rimColor = 0xbfe4ff, fresnel = true, rimStrength = 0.16,
    liftMaterials = true,
  } = opts;
  const group = new THREE.Group();
  group.name = 'f10-hero-light-rig';
  const lights = {};
  if (THREE.HemisphereLight) {
    lights.hemi = new THREE.HemisphereLight(0xe8f2ff, 0x6a6248, hemiIntensity);
    lights.hemi.name = 'f10-hero-hemi';
    group.add(lights.hemi);
  }
  if (THREE.DirectionalLight) {
    lights.fill = new THREE.DirectionalLight(fillColor, fillIntensity);
    lights.fill.name = 'f10-hero-fill';
    lights.fill.position.set(1.8, 3.2, 2.6);
    lights.fill.target.position.set(0, 1.0, 0);
    group.add(lights.fill, lights.fill.target);
    lights.rim = new THREE.DirectionalLight(rimColor, rimIntensity);
    lights.rim.name = 'f10-hero-rim';
    lights.rim.position.set(-1.6, 3.4, -3.0);
    lights.rim.target.position.set(0, 1.1, 0);
    group.add(lights.rim, lights.rim.target);
  }
  if (THREE.PointLight) {
    lights.bounce = new THREE.PointLight(0xffd9a8, 0.9, 5.5, 1.6);
    lights.bounce.name = 'f10-hero-bounce';
    lights.bounce.position.set(0.6, 1.6, 1.4);
    group.add(lights.bounce);
  }
  const rimmed = [];
  let heroRef = hero;
  const tmp = THREE.Vector3 ? new THREE.Vector3() : null;

  function bindHero(obj) {
    heroRef = obj || null;
    if (!heroRef) return 0;
    let n = 0;
    heroRef.traverse?.((o) => {
      if (!o.isMesh || !o.material) return;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of mats) {
        if (fresnel && applyRimLight(THREE, m, { color: rimColor, strength: rimStrength })) n++;
        if (liftMaterials) {
          // 修正桐人整身偏藍發亮：原本 emissiveIntensity 取 max(原值 1, 0.16) = 1，整片 0x243e5c 自發光把黑藍風衣洗成藍白。
          // 改為只保留極淡的冷色底光，並壓低環境反射，讓風衣回到自然的深黑藍賽璐璐層次（對齊第 27 層）。
          if ('envMapIntensity' in m) m.envMapIntensity = Math.min(m.envMapIntensity ?? 1, 0.85);
          if (m.emissive) {
            const hex = m.emissive.getHex?.();
            if (hex === 0 || hex === 0x243e5c || hex === 0x2b5588) { m.emissive.setHex(0x14243a); m.emissiveIntensity = 0.06; }
          }
        }
      }
    });
    if (!rimmed.includes(heroRef)) rimmed.push(heroRef);
    return n;
  }
  if (hero) bindHero(hero);
  if (scene?.add) scene.add(group);

  function heroWorldPos(state) {
    if (heroRef?.getWorldPosition && tmp) { heroRef.getWorldPosition(tmp); return tmp; }
    const p = state?.heroPosition || state?.player?.position || state?.player || state;
    const x = p?.x ?? p?.px, z = p?.z ?? p?.pz;
    if (Number.isFinite(x) && Number.isFinite(z) && tmp) { tmp.set(x, Number.isFinite(p?.y) ? p.y : 0, z); return tmp; }
    return null;
  }

  return {
    group, lights,
    bindHero,
    get hero() { return heroRef; },
    setEnabled(on) { group.visible = !!on; },
    setRimStrength(v) {
      for (const h of rimmed) h.traverse?.((o) => {
        const mats = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : [];
        for (const m of mats) { const u = m.userData?.[RIM_KEY]; if (u) u.uRimStrength.value = v; }
      });
    },
    update(dt, state) {
      const p = heroWorldPos(state);
      if (p) group.position.set(p.x, p.y, p.z);
      const cam = state?.camera || opts.camera;
      if (cam?.position && p && lights.rim) {
        const dx = cam.position.x - p.x, dz = cam.position.z - p.z;
        const len = Math.hypot(dx, dz) || 1;
        lights.rim.position.set(-dx / len * 3.2, 3.4, -dz / len * 3.2);
        lights.fill?.position.set(dx / len * 2.4 + dz / len * 1.2, 3.0, dz / len * 2.4 - dx / len * 1.2);
        lights.bounce?.position.set(dx / len * 1.2, 1.7, dz / len * 1.2);
      }
      const dark = state?.darkness;
      if (Number.isFinite(dark)) {
        const k = clamp(dark, 0, 1);
        if (lights.fill) lights.fill.intensity = fillIntensity * (1 + 0.6 * k);
        if (lights.rim) lights.rim.intensity = rimIntensity * (1 + 0.5 * k);
      }
    },
    dispose() {
      group.parent?.remove(group);
      for (const l of Object.values(lights)) l.dispose?.();
    },
  };
}

// ---------------------------------------------------------------- wet sheen + directional lantern streaks
const WET_MAX_LAMPS = 4;

/**
 * Inject Floor 90 style wet-glaze shading into the cobblestone material:
 *  - glaze roughness mix(0.27, 0.15, clamp(lamp*1.45, 0, 1)) on wet stone tops ("燈下更滑")
 *  - warm amber lamp pools  mix(vec3(1.0,0.54,0.16), vec3(1.0,0.78,0.38), ...)
 *  - directional streaks toward the nearest lantern: anisotropic GGX (aT 0.44, aB 0.24)
 *    x Fresnel 0.08 + 0.92*pow(1 - NdotV, 3.4), faded 40-92 m.
 * Lamp list is a fixed-size uniform array (no shader recompiles when lamps change).
 */
export function injectWetSheen(THREE, mat, { lamps = WET_MAX_LAMPS } = {}) {
  if (!mat || typeof mat.onBeforeCompile !== 'function') return null;
  if (mat.userData?.f10?.wetUniforms) return mat.userData.f10.wetUniforms;
  const n = Math.max(1, Math.min(8, lamps | 0));
  const uniforms = {
    uF10Wet: { value: mat.userData?.f10?.wetness ?? 1 },
    uF10LampPos: { value: Array.from({ length: n }, () => new THREE.Vector3(0, -999, 0)) },
    uF10LampPow: { value: new Float32Array(n) },
    uF10SheenGain: { value: 1.0 },
  };
  const prev = mat.onBeforeCompile;
  mat.onBeforeCompile = function (shader, renderer) {
    try { prev?.call(this, shader, renderer); } catch (err) { console.error('[floor10 pbr] wet sheen compile hook failed', err); }
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = 'varying vec3 vF10World;\n' + shader.vertexShader.replace(
      '#include <project_vertex>',
      '#include <project_vertex>\n  vF10World = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    const head = [
      'varying vec3 vF10World;',
      'uniform float uF10Wet;',
      'uniform float uF10SheenGain;',
      'uniform vec3 uF10LampPos[' + n + '];',
      'uniform float uF10LampPow[' + n + '];',
      'float f10LampMask = 0.0;',
      'vec3 f10LampDir = vec3(0.0, 0.0, 1.0);',
      'float f10GradConf = 0.0;',
      'vec3 f10LampCol = vec3(0.0);',
    ].join('\n');
    shader.fragmentShader = head + '\n' + shader.fragmentShader;
    const lampLoop = [
      '{',
      '  float best = 0.0; vec3 bestDir = vec3(0.0, 0.0, 1.0); float conf = 0.0; vec3 col = vec3(0.0);',
      '  for (int i = 0; i < ' + n + '; i++) {',
      '    vec3 lp = uF10LampPos[i];',
      '    vec3 dv = lp - vF10World;',
      '    float d = length(dv);',
      '    float reach = 1.0 - smoothstep(6.0, 14.0, length(dv.xz));',
      '    float k = clamp(uF10LampPow[i], 0.0, 2.0) * reach * reach;',
      '    float pool = k / (0.68 + k * 0.58);',
      '    col += mix(vec3(1.0, 0.54, 0.16), vec3(1.0, 0.78, 0.38), pow(pool, 1.48) * 0.68) * pow(pool, 1.48) * 0.22;',
      '    if (k > best) { best = k; bestDir = dv / max(d, 1e-3); conf = 1.0; }',
      '  }',
      '  f10LampMask = clamp(best, 0.0, 1.15);',
      '  f10LampDir = bestDir; f10GradConf = conf; f10LampCol = col;',
      '}',
    ].join('\n');
    shader.fragmentShader = shader.fragmentShader.replace('#include <roughnessmap_fragment>', [
      '#include <roughnessmap_fragment>',
      lampLoop,
      'float f10Glaze = uF10Wet * smoothstep(0.30, 0.62, 1.0 - roughnessFactor) ;',
      'float f10GlazeRough = mix(0.27, 0.15, clamp(f10LampMask * 1.45, 0.0, 1.0));',
      'roughnessFactor = mix(roughnessFactor, min(roughnessFactor, f10GlazeRough), f10Glaze);',
    ].join('\n'));
    shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>', [
      '#include <emissivemap_fragment>',
      '{',
      '  vec3 Vw = normalize(cameraPosition - vF10World);',
      '  vec3 Nw = vec3(0.0, 1.0, 0.0);',
      '  float NdotV = clamp(dot(Nw, Vw), 0.0, 1.0);',
      '  float iceFresnel = 0.08 + 0.92 * pow(1.0 - NdotV, 3.4);',
      '  vec3 Hw = normalize(Vw + f10LampDir);',
      '  vec3 Tv = normalize(vec3(Vw.x, 0.0, Vw.z) + vec3(1e-4, 0.0, 0.0));',
      '  vec3 Bv = vec3(-Tv.z, 0.0, Tv.x);',
      '  float aT = 0.44, aB = 0.24;',
      '  float ht = dot(Hw, Tv) / aT, hb = dot(Hw, Bv) / aB, hn = max(Hw.y, 0.0);',
      '  float anisoGGX = 1.0 / (3.14159 * aT * aB * pow(ht * ht + hb * hb + hn * hn, 2.0) + 1e-4);',
      '  anisoGGX = clamp(anisoGGX * 0.35, 0.0, 1.0);',
      '  vec2 reflXZ = -normalize(Vw.xz + vec2(1e-4));',
      '  float reflAlign = smoothstep(0.22, 0.92, dot(reflXZ, normalize(f10LampDir.xz + vec2(1e-4))));',
      '  float camDistW = length(cameraPosition - vF10World);',
      '  float glazeDistFade = 1.0 - smoothstep(40.0, 92.0, camDistW);',
      '  float streak = anisoGGX * reflAlign * f10GradConf * iceFresnel * f10Glaze * glazeDistFade * clamp(f10LampMask * 2.1, 0.0, 1.15);',
      '  vec3 streakCol = mix(vec3(1.0, 0.50, 0.14), vec3(1.0, 0.80, 0.42), 0.5);',
      '  float crownSpec = pow(clamp(Hw.y, 0.0, 1.0), 16.0);',
      '  float sheen = f10Glaze * pow(clamp(f10LampMask, 0.0, 1.0), 1.12) * (0.28 * clamp(f10LampDir.y, 0.0, 1.0) + 0.64 * crownSpec);',
      '  totalEmissiveRadiance += (f10LampCol * f10Glaze + streakCol * (streak * 0.66 + sheen * 0.5)) * uF10SheenGain;',
      '  totalEmissiveRadiance += vec3(0.55, 0.62, 0.75) * iceFresnel * f10Glaze * 0.035;',
      '}',
    ].join('\n'));
  };
  const prevKey = mat.customProgramCacheKey;
  mat.customProgramCacheKey = function () { return (prevKey ? prevKey.call(this) : '') + '|f10wet' + n; };
  mat.userData = mat.userData || {};
  mat.userData.f10 = mat.userData.f10 || { kind: 'wet-cobblestone' };
  mat.userData.f10.wetUniforms = uniforms;
  mat.needsUpdate = true;
  return uniforms;
}

/** Set lantern positions that drive ground pools and directional streaks. Extra lamps beyond the fixed count are ignored. */
export function setWetSheenLamps(mat, list = []) {
  const u = mat?.userData?.f10?.wetUniforms;
  if (!u) return 0;
  const n = u.uF10LampPos.value.length;
  for (let i = 0; i < n; i++) {
    const L = list?.[i];
    if (!L) { u.uF10LampPos.value[i].set(0, -999, 0); u.uF10LampPow.value[i] = 0; continue; }
    const x = L.x ?? L.position?.x ?? (Array.isArray(L) ? L[0] : 0);
    const y = L.y ?? L.position?.y ?? (Array.isArray(L) ? L[1] : 2);
    const z = L.z ?? L.position?.z ?? (Array.isArray(L) ? L[2] : 0);
    u.uF10LampPos.value[i].set(Number(x) || 0, Number.isFinite(y) ? y : 2, Number(z) || 0);
    const inten = L.intensity ?? (Array.isArray(L) ? L[3] : undefined);
    u.uF10LampPow.value[i] = Number.isFinite(inten) ? clamp(inten / 12, 0, 2) : 1;
  }
  return Math.min(n, list?.length || 0);
}

// ---------------------------------------------------------------- fixed PointLight pool (no shader recompiles)
/**
 * Fixed-size warm PointLight pool, following Floor 90 (town-and-corridors.js):
 *  size 4, PointLight(0xff8424, 0, 24, 1.58), always visible (intensity 0 when idle),
 *  anchors within 30 m, +140 stickiness for bound anchors, re-sort only when camera moved >= 3 m
 *  or intensity changed >= 0.04, fade out (dt*3.6) -> move -> fade in (dt*3.0).
 */
export function createPointLightPool(THREE, scene, opts = {}) {
  const {
    size = 4, color = 0xffb060, distance = 24, decay = 1.58, range = 30,
    lanternStrength = 1.0,
  } = opts;
  const lights = [];
  const slots = [];
  for (let i = 0; i < size; i++) {
    const l = new THREE.PointLight(color, 0, distance, decay);
    l.name = 'f10-lantern-pool-' + i;
    l.visible = true;
    l.castShadow = false;
    scene?.add?.(l);
    lights.push(l);
    slots.push({ anchor: null, level: 0, target: 0, phase: 'idle', flickerPhase: i * 1.7 });
  }
  let anchors = [];
  let lastCam = null;
  let lastStrength = lanternStrength;
  let strength = lanternStrength;
  let time = 0;
  let dirty = true;

  const ax = (a) => a?.x ?? a?.position?.x ?? 0;
  const ay = (a) => a?.y ?? a?.position?.y ?? 2;
  const az = (a) => a?.z ?? a?.position?.z ?? 0;

  function setAnchors(list) {
    anchors = Array.isArray(list) ? list.filter(Boolean) : [];
    dirty = true;
  }

  function assign(camPos) {
    const cx = camPos?.x ?? 0, cy = camPos?.y ?? 2, cz = camPos?.z ?? 0;
    const scored = [];
    for (const a of anchors) {
      if (a.enabled === false) continue;
      const d = Math.hypot(ax(a) - cx, ay(a) - cy, az(a) - cz);
      if (d > range) continue;
      const bound = slots.some((s) => s.anchor === a) ? 140 : 0;
      scored.push({ a, score: bound + (a.priorityBoost || 0) + (range - d) * 2 + (a.intensity || 12) });
    }
    scored.sort((p, q) => q.score - p.score);
    const chosen = scored.slice(0, size).map((s) => s.a);
    // keep slots whose anchor is still chosen
    for (const s of slots) {
      if (s.anchor && !chosen.includes(s.anchor)) { s.phase = 'fadeout'; s.next = null; }
    }
    const kept = slots.filter((s) => s.anchor && chosen.includes(s.anchor)).map((s) => s.anchor);
    const pending = chosen.filter((a) => !kept.includes(a));
    for (const s of slots) {
      if (s.anchor && chosen.includes(s.anchor)) continue;
      const nxt = pending.shift() || null;
      if (s.phase === 'fadeout') s.next = nxt;
      else if (nxt) { bind(s, nxt); }
      else { s.anchor = null; s.target = 0; }
    }
  }

  function bind(s, a) {
    s.anchor = a;
    s.phase = 'fadein';
    const i = slots.indexOf(s);
    lights[i].distance = Math.min(26, a.distance || 22);
    lights[i].decay = a.decay || 1.55;
    if (a.color !== undefined) lights[i].color.set(a.color);
    else lights[i].color.set(color);
    lights[i].position.set(ax(a), ay(a), az(a));
  }

  function targetIntensity(a, camPos) {
    if (!a) return 0;
    const d = camPos ? Math.hypot(ax(a) - camPos.x, ay(a) - camPos.y, az(a) - camPos.z) : 0;
    const distEnv = 1 - smooth(15, 25, d);
    return (a.intensity || 12) * (0.32 + strength * 1.05) * 0.62 * (a.weight ?? 1) * distEnv;
  }

  return {
    lights,
    size,
    setAnchors,
    setLanternStrength(v) { if (Number.isFinite(v)) { strength = v; } },
    getAnchors: () => anchors.slice(),
    /** Anchors currently bound, for the wet-sheen lamp uniforms. */
    boundLamps() {
      return slots.filter((s) => s.anchor).map((s) => ({ x: ax(s.anchor), y: ay(s.anchor), z: az(s.anchor), intensity: s.anchor.intensity || 12 }));
    },
    update(dt = 0, cameraOrPos = null) {
      dt = clamp(Number(dt) || 0, 0, 0.1);
      time += dt;
      const camPos = cameraOrPos?.position || cameraOrPos || null;
      const moved = !lastCam || !camPos || Math.hypot(camPos.x - lastCam.x, camPos.y - lastCam.y, camPos.z - lastCam.z) >= 3;
      const changed = Math.abs(strength - lastStrength) >= 0.04;
      if (dirty || moved || changed) {
        assign(camPos);
        dirty = false;
        lastStrength = strength;
        if (camPos) lastCam = { x: camPos.x, y: camPos.y, z: camPos.z };
      }
      for (let i = 0; i < size; i++) {
        const s = slots[i], l = lights[i];
        if (s.anchor?.object?.getWorldPosition && THREE.Vector3) {
          s.anchor.object.getWorldPosition(l.position);
        }
        if (s.phase === 'fadeout') {
          s.level = Math.max(0, s.level - dt * 3.6);
          if (s.level <= 0.001) {
            s.level = 0;
            if (s.next) bind(s, s.next);
            else { s.anchor = null; s.phase = 'idle'; }
            s.next = null;
          }
        } else if (s.anchor) {
          const flickAmp = s.anchor.flicker ?? 0.05;
          const fl = 1 + flickAmp * Math.sin(time * 6.1 + s.flickerPhase) * Math.sin(time * 2.3 + s.flickerPhase * 0.7);
          const tgt = targetIntensity(s.anchor, camPos) * fl;
          s.level += (tgt - s.level) * Math.min(1, dt * 3.0);
          s.phase = 'on';
        } else {
          s.level = Math.max(0, s.level - dt * 3.6);
        }
        l.intensity = Math.max(0, s.level);
        l.visible = true; // never toggle visibility: keeps NUM_POINT_LIGHTS constant
      }
    },
    dispose() {
      for (const l of lights) { l.parent?.remove(l); l.dispose?.(); }
      lights.length = 0; slots.length = 0; anchors = [];
    },
  };
}

// ---------------------------------------------------------------- authored seamless ground PBR sets (textures/*.webp, 512x512)
/**
 * Blender-authored seamless ground sets in ../../textures/:
 *  - f010_wet_cobble_*   : wet stone streets / town plaza / shrine stone path (main-stone-path)
 *  - f010_bamboo_path_*  : mossy bamboo forest floor / stepping-stone dirt paths (ground-base)
 * BaseColor is sRGB; normal + roughness stay linear. RepeatWrapping on every map.
 */
const GROUND_TEXTURE_DIR = new URL('../../textures/', import.meta.url);

export const GROUND_PBR_SETS = {
  wetCobble: { prefix: 'f010_wet_cobble', tileMeters: 3.2, normalScale: 1.0 },
  bambooPath: { prefix: 'f010_bamboo_path', tileMeters: 3.6, normalScale: 0.85 },
};

function loadGroundTexture(THREE, url, { srgb = false, repeat = [1, 1] } = {}) {
  return new Promise((resolve, reject) => {
    new THREE.TextureLoader().load(url, (tex) => {
      tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(repeat[0], repeat[1]);
      if (srgb && THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
      else if (!srgb && THREE.NoColorSpace !== undefined) tex.colorSpace = THREE.NoColorSpace;
      tex.anisotropy = 8;
      tex.needsUpdate = true;
      resolve(tex);
    }, undefined, (err) => reject(err instanceof Error ? err : new Error('texture load failed: ' + url)));
  });
}

/** Loads one seamless set; resolves { map, normalMap, roughnessMap } or rejects (caller logs). */
export function loadGroundPbrSet(THREE, setName, repeat = [1, 1]) {
  const set = GROUND_PBR_SETS[setName];
  if (!THREE?.TextureLoader || !set) return Promise.reject(new Error('ground PBR set unavailable: ' + setName));
  const base = new URL(set.prefix, GROUND_TEXTURE_DIR).href;
  return Promise.all([
    loadGroundTexture(THREE, base + '_basecolor.webp', { srgb: true, repeat }),
    loadGroundTexture(THREE, base + '_normal.webp', { repeat }),
    loadGroundTexture(THREE, base + '_roughness.webp', { repeat }),
  ]).then(([map, normalMap, roughnessMap]) => ({ map, normalMap, roughnessMap, normalScale: set.normalScale }));
}

/** Swap authored maps onto a material, disposing the procedural canvases they replace. */
export function applyGroundPbrSet(mat, maps) {
  if (!mat || !maps) return false;
  const old = new Set([mat.map, mat.normalMap, mat.roughnessMap].filter(Boolean));
  mat.map = maps.map;
  if ('normalMap' in mat) mat.normalMap = maps.normalMap;
  if ('roughnessMap' in mat) mat.roughnessMap = maps.roughnessMap;
  mat.normalScale?.set?.(maps.normalScale ?? 1, maps.normalScale ?? 1);
  for (const t of old) {
    if (t !== mat.map && t !== mat.normalMap && t !== mat.roughnessMap) t.dispose?.();
  }
  mat.needsUpdate = true;
  return true;
}

/**
 * Matte mossy bamboo-forest floor material. Starts as a flat moss colour and receives the
 * authored f010_bamboo_path set once loaded. roughness stays 1 so the map's own values apply
 * (wet stepping stones ~0.17-0.26 glossy, moss / seams >= 0.90 matte).
 */
export function createBambooPathMaterial(THREE, opts = {}) {
  const M = THREE.MeshStandardMaterial || THREE.MeshPhongMaterial || THREE.MeshLambertMaterial;
  const mat = new M({ color: opts.color ?? 0xffffff, roughness: 1.0, metalness: 0.0 });
  mat.name = 'f10-bamboo-path';
  mat.userData.f10 = { kind: 'bamboo-path' };
  return mat;
}

// ---------------------------------------------------------------- module controller
export function createFloor10Materials(ctx = {}, opts = {}) {
  const THREE = resolveTHREE(ctx);
  const scene = ctx?.scene || ctx?.world?.scene || null;
  if (!THREE) {
    return { ok: false, reason: 'THREE missing', materials: {}, update() {}, dispose() {} };
  }
  const o = { ...(ctx?.visualsOptions?.materials || {}), ...opts };
  const quality = o.quality || ctx?.quality || 'desktop';
  const texSize = o.textureSize || (quality === 'phone' ? 512 : 1024);

  const materials = {
    wetCobblestone: createWetCobblestoneMaterial(THREE, { size: texSize, wetness: o.wetness ?? 1, repeat: o.cobbleRepeat || [6, 6] }),
    bambooPath: createBambooPathMaterial(THREE, { color: o.snow ? 0xe4eef2 : 0xffffff }),
    lantern: createLanternMaterial(THREE, o.lantern || {}),
    shojiWindow: createShojiWindowMaterial(THREE, o.shoji || {}),
    woodInteriorGlow: createWoodInteriorGlowMaterial(THREE, o.wood || {}),
  };
  // Authored seamless ground sets. main-stone-path is 7.6 x 114 m, ground-base is 180 x 220 m;
  // repeats keep one tile at its authored world size so stones stay square.
  const groundReady = [];
  if (o.authoredGround !== false) {
    const cobbleTile = GROUND_PBR_SETS.wetCobble.tileMeters;
    const bambooTile = GROUND_PBR_SETS.bambooPath.tileMeters;
    groundReady.push(loadGroundPbrSet(THREE, 'wetCobble', o.cobbleRepeat || [7.6 / cobbleTile, 114 / cobbleTile])
      .then((maps) => { applyGroundPbrSet(materials.wetCobblestone, maps); return 'wetCobble'; })
      .catch((err) => { console.error('[floor10 pbr] wet cobble ground set failed to load', err); return null; }));
    const snowGround = o.snow ?? (typeof location !== 'undefined' && new URLSearchParams(location.search).get('snow') === '1');
    if (!snowGround) {
      groundReady.push(loadGroundPbrSet(THREE, 'bambooPath', o.bambooRepeat || [180 / bambooTile, 220 / bambooTile])
        .then((maps) => { applyGroundPbrSet(materials.bambooPath, maps); return 'bambooPath'; })
        .catch((err) => { console.error('[floor10 pbr] bamboo path ground set failed to load', err); return null; }));
    }
  }
  Promise.all(groundReady).then((done) => {
    if (typeof document !== 'undefined') document.documentElement.dataset.groundPbr010 = done.filter(Boolean).join(',') || 'none';
  });

  const lanterns = new Set([materials.lantern]);
  const windows = new Set([materials.shojiWindow]);

  let dapple = null;
  if (o.addDapple && scene) {
    dapple = createBambooDapple(THREE, { goboSize: quality === 'phone' ? 256 : 512, ...(o.dapple || {}) });
    const c = o.dapple?.center;
    if (Array.isArray(c)) dapple.group.position.set(c[0] || 0, 0, c[1] || 0);
    scene.add(dapple.group);
  }
  let pool = null;
  if (o.addLightPool !== false && scene && THREE.PointLight) {
    pool = createPointLightPool(THREE, scene, { size: o.lightPoolSize || 4, ...(o.lightPool || {}) });
    if (Array.isArray(o.lanternAnchors)) pool.setAnchors(o.lanternAnchors);
  }
  let heroRig = null;
  if (o.addHeroRig !== false && scene) {
    heroRig = createHeroLightRig(THREE, { scene, hero: ctx?.hero || ctx?.avatar || ctx?.playerObject || null, camera: ctx?.camera, ...(o.heroRig || {}) });
  }

  return {
    ok: true,
    THREE,
    materials,
    get dapple() { return dapple; },
    get heroRig() { return heroRig; },
    get lightPool() { return pool; },
    setLanternAnchors(list) {
      pool?.setAnchors(list);
      if (!pool) setWetSheenLamps(materials.wetCobblestone, list);
    },
    setSheenLamps(list) { return setWetSheenLamps(materials.wetCobblestone, list); },
    registerEmissive(mat, kind = 'lantern') {
      if (!mat) return;
      mat.userData = mat.userData || {};
      if (!mat.userData.f10) mat.userData.f10 = { kind, base: mat.emissiveIntensity ?? 1, flicker: kind === 'lantern', phase: Math.random() * 6.28, time: 0 };
      (kind === 'lantern' ? lanterns : windows).add(mat);
    },
    applyCobblestoneTo(meshOrList) {
      const list = Array.isArray(meshOrList) ? meshOrList : [meshOrList];
      let n = 0;
      for (const m of list) { if (m?.isMesh) { m.material = materials.wetCobblestone; m.receiveShadow = true; n++; } }
      return n;
    },
    setWetness(w) { setWetness(materials.wetCobblestone, w); },
    enableDapple(dappleOpts = {}) {
      if (dapple || !scene) return dapple;
      dapple = createBambooDapple(THREE, { goboSize: quality === 'phone' ? 256 : 512, ...dappleOpts });
      const c = dappleOpts.center;
      if (Array.isArray(c)) dapple.group.position.set(c[0] || 0, 0, c[1] || 0);
      scene.add(dapple.group);
      return dapple;
    },
    bindHero(obj) { return heroRig?.bindHero(obj) ?? 0; },
    update(dt = 0, state = {}) {
      dt = clamp(Number(dt) || 0, 0, 0.1);
      for (const m of lanterns) updateEmissive(m, dt);
      for (const m of windows) updateEmissive(m, dt);
      const wet = state?.wetness ?? state?.weather?.wet;
      if (Number.isFinite(wet)) setWetness(materials.wetCobblestone, wet);
      dapple?.update(dt, state || {});
      heroRig?.update(dt, { ...(state || {}), camera: state?.camera || ctx?.camera });
      if (pool) {
        if (Array.isArray(state?.lanternAnchors)) pool.setAnchors(state.lanternAnchors);
        if (Number.isFinite(state?.lanternGlow)) pool.setLanternStrength(state.lanternGlow);
        pool.update(dt, state?.camera || ctx?.camera || null);
        setWetSheenLamps(materials.wetCobblestone, pool.boundLamps());
      } else if (Array.isArray(state?.lanternAnchors)) {
        setWetSheenLamps(materials.wetCobblestone, state.lanternAnchors);
      }
    },
    dispose() {
      dapple?.dispose();
      heroRig?.dispose();
      pool?.dispose();
      for (const m of Object.values(materials)) {
        const seen = new Set();
        for (const t of [m.map, m.normalMap, m.roughnessMap, m.emissiveMap]) { if (t && !seen.has(t)) { seen.add(t); t.dispose?.(); } }
        m.dispose?.();
      }
      lanterns.clear(); windows.clear();
    },
  };
}

export default createFloor10Materials;
