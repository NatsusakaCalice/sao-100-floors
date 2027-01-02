/**
 * Floor 10 lore navigation landmarks (standalone module).
 *
 * 1. 町北門「入林三則」木牌 — 竹取町北門出口（安全圈邊界）旁的木製立牌，
 *    程序化木紋貼圖＋繁體中文「入林三則：辨風向、記竹節、莫追聲」。
 * 2. 竹海迷宮「竹節刻痕」 — 迷宮竹柵牆轉角與主幹道兩側的竹幹上，刻痕（箭形缺口）
 *    一律指向竹取町方向（+Z），呼應「記竹節：刻痕朝向町方向」。
 *
 * 全部貼地 Y=0；幾何合併為少量 draw call；貼圖以 canvas 程序生成（遠小於 500 KB）。
 * 掛載：js/core/main.js 於 buildWorld 之後呼叫 mountLoreLandmarks({ THREE, scene }).
 */
import * as THREE_NS from 'three';
import { mergeGeometries } from '../../vendor/utils/BufferGeometryUtils.js';

export const NORTH_GATE_SIGN = Object.freeze({ x: 5.1, z: 25.6, yaw: 0 });

/** 迷宮刻痕竹：x,z 位置；face = 刻痕所在面朝向（'px' | 'nx' | 'pz'）。 */
export const LABYRINTH_MARKS = Object.freeze([
  { x: 6.75, z: -15.6, face: 'nx', h: 4.6 },   // 第一道竹柵牆右端轉角（缺口東側）
  { x: -6.75, z: -20.4, face: 'px', h: 4.2 },  // 第一道竹柵牆左端轉角
  { x: 6.9, z: -31.6, face: 'nx', h: 4.8 },    // 第二道竹柵牆右端轉角
  { x: -6.9, z: -36.4, face: 'px', h: 4.4 },   // 第二道竹柵牆左側缺口
  { x: 6.8, z: -47.6, face: 'nx', h: 4.5 },    // 第三道竹柵牆前
  { x: -7.0, z: -44.0, face: 'px', h: 4.3 },
]);

function makeCanvas(w, h) {
  const cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  return cv;
}

function rng(seed) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

/** 木紋底：暖褐色橫向木板拼接＋木紋線＋邊緣磨損。 */
function paintWood(g, w, h, seed = 7) {
  const r = rng(seed);
  const grd = g.createLinearGradient(0, 0, 0, h);
  grd.addColorStop(0, '#b9854f');
  grd.addColorStop(0.5, '#a8743f');
  grd.addColorStop(1, '#8f5f31');
  g.fillStyle = grd;
  g.fillRect(0, 0, w, h);
  for (let i = 0; i < 260; i++) {
    const y = r() * h;
    const amp = 1 + r() * 3;
    g.strokeStyle = r() < 0.5 ? 'rgba(70,40,16,' + (0.08 + r() * 0.18).toFixed(3) + ')' : 'rgba(235,190,130,' + (0.06 + r() * 0.14).toFixed(3) + ')';
    g.lineWidth = 0.6 + r() * 2.2;
    g.beginPath();
    g.moveTo(0, y);
    for (let x = 0; x <= w; x += 24) g.lineTo(x, y + Math.sin(x * 0.013 + i) * amp);
    g.stroke();
  }
  // 木節
  for (let k = 0; k < 4; k++) {
    const cx = r() * w, cy = r() * h;
    for (let j = 4; j > 0; j--) {
      g.strokeStyle = 'rgba(60,32,12,' + (0.12 + j * 0.05).toFixed(2) + ')';
      g.lineWidth = 1.4;
      g.beginPath();
      g.ellipse(cx, cy, j * 7, j * 3.2, 0.2, 0, Math.PI * 2);
      g.stroke();
    }
  }
}

const CJK_FONT = '"Noto Serif CJK TC","Noto Sans CJK TC","PingFang TC","Microsoft JhengHei",serif';

/** 「入林三則」木牌正面貼圖（1024×640）。 */
export function createNorthGateSignTexture(THREE) {
  const W = 1024, H = 640;
  const cv = makeCanvas(W, H);
  const g = cv.getContext('2d');
  paintWood(g, W, H, 1010);
  // 板縫（三片橫板）
  g.strokeStyle = 'rgba(45,24,8,0.55)';
  g.lineWidth = 4;
  for (const y of [H / 3, (2 * H) / 3]) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
  // 內框
  g.strokeStyle = '#3a2210';
  g.lineWidth = 14;
  g.strokeRect(26, 26, W - 52, H - 52);
  g.strokeStyle = 'rgba(240,205,150,0.55)';
  g.lineWidth = 3;
  g.strokeRect(40, 40, W - 80, H - 80);

  g.textAlign = 'center';
  g.textBaseline = 'middle';
  // 標題
  g.font = 'bold 150px ' + CJK_FONT;
  g.lineWidth = 10;
  g.strokeStyle = 'rgba(245,222,180,0.85)';
  g.strokeText('入林三則', W / 2, 150);
  g.fillStyle = '#241206';
  g.fillText('入林三則', W / 2, 150);
  // 分隔線
  g.strokeStyle = '#3a2210';
  g.lineWidth = 5;
  g.beginPath(); g.moveTo(150, 250); g.lineTo(W - 150, 250); g.stroke();

  // 三則：直書三欄（由右至左：辨風向、記竹節、莫追聲）
  const cols = ['辨風向', '記竹節', '莫追聲'];
  const xs = [W * 0.72, W * 0.5, W * 0.28];
  g.font = 'bold 104px ' + CJK_FONT;
  cols.forEach((txt, i) => {
    const chars = [...txt];
    chars.forEach((ch, k) => {
      const y = 330 + k * 108;
      g.lineWidth = 8;
      g.strokeStyle = 'rgba(245,222,180,0.8)';
      g.strokeText(ch, xs[i], y);
      g.fillStyle = '#2a1608';
      g.fillText(ch, xs[i], y);
    });
  });
  // 欄間直線
  g.strokeStyle = 'rgba(58,34,16,0.55)';
  g.lineWidth = 3;
  for (const x of [W * 0.61, W * 0.39]) { g.beginPath(); g.moveTo(x, 280); g.lineTo(x, H - 60); g.stroke(); }

  // 縮小至 768×480，維持文字清晰並確保編碼後貼圖小於 500 KB。
  const compact = makeCanvas(768, 480);
  compact.getContext('2d').drawImage(cv, 0, 0, compact.width, compact.height);
  const tex = new THREE.CanvasTexture(compact);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  // BoxGeometry 正反面預設 UV 皆為正向，保留原始文字方向。
  tex.name = 'f010-northgate-sign-texture';
  return tex;
}

/** 竹幹貼圖：青綠竹身＋竹節環（箭形刻痕為立體幾何，指向 +Z 町方向）。貼圖 V 軸沿竹幹高度。 */
export function createCarvedCulmTexture(THREE) {
  const W = 256, H = 1024;
  const cv = makeCanvas(W, H);
  const g = cv.getContext('2d');
  const grd = g.createLinearGradient(0, 0, W, 0);
  grd.addColorStop(0, '#5f8f36');
  grd.addColorStop(0.45, '#9ccc5e');
  grd.addColorStop(1, '#6a9a3c');
  g.fillStyle = grd;
  g.fillRect(0, 0, W, H);
  const r = rng(55);
  for (let i = 0; i < 60; i++) {
    const x = r() * W;
    g.strokeStyle = 'rgba(40,70,20,' + (0.05 + r() * 0.1).toFixed(3) + ')';
    g.lineWidth = 1 + r() * 2;
    g.beginPath(); g.moveTo(x, 0); g.lineTo(x + (r() - 0.5) * 6, H); g.stroke();
  }
  // 竹節由立體環呈現，刻痕位於兩節之間。
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.wrapS = THREE.RepeatWrapping;
  tex.name = 'f010-carved-culm-texture';
  return tex;
}


/** 依材質合併靜態網格，把刻痕竹的上百個小網格收成少量 draw call。多材質牌面保留不合併。 */
function mergeStaticMeshes(THREE, root, isPhone) {
  root.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const meshes = [];
  root.traverse((o) => { if (o.isMesh) meshes.push(o); });
  const buckets = new Map();
  const keep = [];
  for (const mesh of meshes) {
    if (Array.isArray(mesh.material)) { keep.push(mesh); continue; }
    let geo = mesh.geometry.clone();
    if (geo.index) geo = geo.toNonIndexed();
    const rel = new THREE.Matrix4().multiplyMatrices(inv, mesh.matrixWorld);
    geo.applyMatrix4(rel);
    const key = mesh.material.uuid;
    if (!buckets.has(key)) buckets.set(key, { material: mesh.material, geos: [], castShadow: mesh.castShadow, receiveShadow: mesh.receiveShadow });
    buckets.get(key).geos.push(geo);
  }
  for (const mesh of meshes) {
    if (mesh.parent) mesh.parent.remove(mesh);
  }
  for (const mesh of keep) root.add(mesh);
  let i = 0;
  for (const bucket of buckets.values()) {
    const merged = bucket.geos.length === 1 ? bucket.geos[0] : mergeGeometries(bucket.geos, false);
    if (!merged) throw new Error('[floor10 lore] failed to merge landmark geometry');
    const mesh = new THREE.Mesh(merged, bucket.material);
    mesh.name = 'lore-merged-' + (i++);
    mesh.castShadow = !isPhone && bucket.castShadow;
    mesh.receiveShadow = bucket.receiveShadow;
    root.add(mesh);
  }
}

function buildNorthGateSign(THREE, isPhone) {
  const group = new THREE.Group();
  group.name = 'lore-northgate-sign';
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x6b4526, roughness: 0.82 });
  const darkWood = new THREE.MeshStandardMaterial({ color: 0x4a2e18, roughness: 0.86 });
  const signTex = createNorthGateSignTexture(THREE);
  const faceMat = new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.78 });
  const sideMat = new THREE.MeshStandardMaterial({ color: 0x8a5a30, roughness: 0.84 });

  const postH = 2.75;
  for (const sx of [-1, 1]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.16, postH, 0.16), woodMat);
    post.position.set(sx * 0.98, postH / 2, 0);
    post.name = 'lore-sign-post';
    group.add(post);
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.22, 0.3), darkWood);
    foot.position.set(sx * 0.98, 0.11, 0);
    group.add(foot);
  }
  // 牌面：Box 六面材質順序 +x,-x,+y,-y,+z(正面朝町,+Z),-z
  const boardW = 2.25, boardH = 1.4, boardD = 0.09;
  const board = new THREE.Mesh(
    new THREE.BoxGeometry(boardW, boardH, boardD),
    [sideMat, sideMat, sideMat, sideMat, faceMat, faceMat],
  );
  board.position.set(0, 1.82, 0.0);
  board.name = 'lore-sign-board';
  group.add(board);
  // 小屋頂（防雨）
  const roof = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.1, 0.62), darkWood);
  roof.position.set(0, postH - 0.02, 0);
  roof.rotation.x = 0;
  group.add(roof);
  const ridge = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 2.74, isPhone ? 5 : 8), woodMat);
  ridge.rotation.z = Math.PI / 2;
  ridge.position.set(0, postH + 0.06, 0);
  group.add(ridge);
  // 橫樑
  const beam = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.1, 0.12), woodMat);
  beam.position.set(0, 1.0, 0);
  group.add(beam);

  group.traverse((o) => { if (o.isMesh) { o.castShadow = !isPhone; o.receiveShadow = true; } });
  group.position.set(NORTH_GATE_SIGN.x, 0, NORTH_GATE_SIGN.z);
  group.rotation.y = NORTH_GATE_SIGN.yaw;
  return group;
}

function buildCarvedCulms(THREE, isPhone) {
  const group = new THREE.Group();
  group.name = 'lore-labyrinth-node-carvings';
  const tex = createCarvedCulmTexture(THREE);
  const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.6 });
  const plainMat = new THREE.MeshStandardMaterial({ color: 0x7fae4a, roughness: 0.64 });
  const ringMat = new THREE.MeshStandardMaterial({ color: 0xd9dfa0, roughness: 0.7 });
  const carveMat = new THREE.MeshStandardMaterial({ color: 0x33200c, roughness: 0.92, side: THREE.DoubleSide });
  const lipMat = new THREE.MeshStandardMaterial({ color: 0xe3dc9c, roughness: 0.8, side: THREE.DoubleSide });
  const sides = isPhone ? 8 : 12;
  for (const m of LABYRINTH_MARKS) {
    const culm = new THREE.Group();
    culm.name = 'lore-carved-culm';
    const radius = 0.19;
    // CylinderGeometry UV：u 繞圓周，貼圖中央（箭形刻痕）位於 u=0.5 → 預設朝 +Z。旋轉使刻痕面朝主幹道。
    const geo = new THREE.CylinderGeometry(radius * 0.92, radius, m.h, sides, 1, false);
    geo.translate(0, m.h / 2, 0);
    const body = new THREE.Mesh(geo, mat);
    // 貼圖中央（箭形刻痕）預設朝 -Z；繞 Y 旋轉 θ 後朝向 (-sinθ, -cosθ)
    const faceYaw = { pz: Math.PI, px: -Math.PI / 2, nx: Math.PI / 2 }[m.face] ?? Math.PI;
    culm.userData.faceYaw = faceYaw;
    body.rotation.y = faceYaw;
    culm.add(body);
    // 立體竹節環，讓「竹節」清楚可辨
    const ringCount = Math.max(2, Math.floor(m.h / 0.78));
    for (let k = 1; k <= ringCount; k++) {
      const y = (k * m.h) / (ringCount + 0.6);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(radius * 0.97, 0.028, isPhone ? 3 : 5, isPhone ? 6 : sides), ringMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = y;
      culm.add(ring);
    }
    // 根部竹籜
    const base = new THREE.Mesh(new THREE.CylinderGeometry(radius * 1.12, radius * 1.25, 0.18, sides), plainMat);
    base.position.y = 0.09;
    culm.add(base);
    // 立體刻痕：每個竹節之間刻一個箭形缺口，箭頭一律指向 +Z（竹取町方向）。
    // 刻痕位於朝向主幹道的側面，玩家沿路即可看見箭頭指向町的方向。
    const nrm = new THREE.Vector3(-Math.sin(faceYaw), 0, -Math.cos(faceYaw)); // 刻痕面外法線
    const zAxis = new THREE.Vector3(0, 0, 1);
    const yAxis = new THREE.Vector3(0, 1, 0);
    const addStroke = (y, dz, tilt, mat, lift, thick) => {
      // 長軸沿「朝 +Z 並向上／向下張開」的方向：在側面平面（Z-Y）內
      const stroke = new THREE.Mesh(new THREE.PlaneGeometry(0.2, thick), mat);
      stroke.position.copy(nrm).multiplyScalar(radius * 0.97 + lift);
      stroke.position.y = y;
      stroke.position.z += dz;
      // 先讓 box 長軸 (local z) 對齊 +Z，再繞外法線旋轉 tilt
      stroke.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), nrm);
      const lengthAxis = new THREE.Vector3(1, 0, 0).applyQuaternion(stroke.quaternion);
      const align = new THREE.Quaternion().setFromUnitVectors(lengthAxis, zAxis);
      stroke.quaternion.premultiply(align);
      stroke.rotateOnWorldAxis(nrm, tilt);
      stroke.name = 'lore-node-carving';
      culm.add(stroke);
    };
    for (let k = 0; k < ringCount; k++) {
      const y = ((k + 0.5) * m.h) / (ringCount + 0.6);
      if (y > m.h - 0.35 || y < 0.35) continue;
      for (const side of [-1, 1]) {
        // 兩筆由箭尖（+Z 端）往 -Z 上下張開
        addStroke(y + side * 0.055, -0.07, side * 0.7, lipMat, 0.004, 0.075);
        addStroke(y + side * 0.055, -0.07, side * 0.7, carveMat, 0.012, 0.045);
      }
    }
    culm.position.set(m.x, 0, m.z);
    culm.userData.carvingFacesTown = true;
    group.add(culm);
  }
  group.traverse((o) => { if (o.isMesh) { o.castShadow = !isPhone; o.receiveShadow = true; } });
  return group;
}

/**
 * mountLoreLandmarks({ THREE, scene, isPhone }) → { group, sign, carvings, stats() }
 */
export function mountLoreLandmarks(ctx = {}) {
  const THREE = ctx.THREE || THREE_NS;
  const scene = ctx.scene;
  if (!scene || typeof scene.add !== 'function') throw new Error('[floor10 lore] mountLoreLandmarks requires ctx.scene');
  const isPhone = !!ctx.isPhone;
  const group = new THREE.Group();
  group.name = 'floor10-lore-landmarks';
  const sign = buildNorthGateSign(THREE, isPhone);
  const carvings = buildCarvedCulms(THREE, isPhone);
  mergeStaticMeshes(THREE, sign, isPhone);
  mergeStaticMeshes(THREE, carvings, isPhone);
  group.add(sign, carvings);
  scene.add(group);
  return {
    group, sign, carvings,
    stats() {
      let tris = 0, meshes = 0;
      group.traverse((o) => {
        if (!o.isMesh) return;
        meshes++;
        const g = o.geometry;
        tris += (g.index ? g.index.count : g.attributes.position.count) / 3;
      });
      const box = new THREE.Box3().setFromObject(group);
      return { meshes, triangles: Math.round(tris), minY: +box.min.y.toFixed(3) };
    },
  };
}
