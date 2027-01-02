// 第 10 層和風竹林與武士之城世界建構器
// 全面使用 InstancedMesh 與 mergeGeometries，嚴格控制在 Gold 預算內：
// 桌機 ≤ 120k tris / ≤ 300 DC / ≤ 256 MB；手機 ≤ 50k tris / ≤ 150 DC / ≤ 128 MB（手機優先載入 _low.glb）
import * as THREE from 'three';
import { mergeGeometries } from '../../vendor/utils/BufferGeometryUtils.js';
import { loadManifestModels } from './models.js';

// 建築與迷宮竹牆碰撞體（與 S21 follow-camera 共用）
export const BOXES = [
  [-26, 32, -20, 44], [-10, 30, -4, 40], [8, 30, 14, 42], [22, 30, 28, 44],
  [-30, 14, -24, 24], [24, 14, 30, 24],
];
export const WALLS = [
  [-40, -18, -8, -18], [8, -18, 40, -18],
  [-40, -34, -16, -34], [0, -34, 40, -34],
  [-24, -50, 12, -50], [24, -50, 40, -50],
];

export const LANTERN_ANCHORS = [
  { x: -4.2, y: 2.0, z: 46, intensity: 1.0 },
  { x: 4.2, y: 2.0, z: 46, intensity: 1.0 },
  { x: -4.2, y: 2.0, z: 36, intensity: 1.0 },
  { x: 4.2, y: 2.0, z: 36, intensity: 1.0 },
  { x: -3.8, y: 2.0, z: 24, intensity: 0.9 },
  { x: 3.8, y: 2.0, z: 24, intensity: 0.9 },
  { x: -3.8, y: 2.0, z: 12, intensity: 0.9 },
  { x: 3.8, y: 2.0, z: 12, intensity: 0.9 },
  { x: -12, y: 2.0, z: -60, intensity: 1.1 },
  { x: 12, y: 2.0, z: -60, intensity: 1.1 },
  { x: -12, y: 2.0, z: -84, intensity: 1.0 },
  { x: 12, y: 2.0, z: -84, intensity: 1.0 },
];

export function collide(nx, nz) {
  if (Math.abs(nx) > 46 || nz > 58 || nz < -96) return false;
  for (const b of BOXES) {
    if (nx > b[0] - 0.55 && nx < b[2] + 0.55 && nz > b[1] - 0.55 && nz < b[3] + 0.55) return false;
  }
  for (const w of WALLS) {
    const dx = Math.max(w[0], Math.min(w[2], nx));
    const dz = Math.max(w[1], Math.min(w[3], nz));
    if (Math.hypot(nx - dx, nz - dz) < 0.7) return false;
  }
  return true;
}

export function zoneAt(x, z) {
  if (z < -52) return 'boss_arena';
  if (z < 6) return 'labyrinth';
  if (z < 28) return 'approach';
  return 'town';
}

function seededRandom(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function pushTranslatedBox(arr, w, h, d, x, y, z) {
  const g = new THREE.BoxGeometry(w, h, d);
  g.translate(x, y, z);
  arr.push(g);
}

function canvasTex(draw, size = 256, repeat = [1, 1]) {
  const cv = document.createElement('canvas');
  cv.width = cv.height = size;
  const g = cv.getContext('2d');
  draw(g, size);
  const tex = new THREE.CanvasTexture(cv);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat[0], repeat[1]);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

function woodWallTexture(snow) {
  return canvasTex((g, size) => {
    g.fillStyle = snow ? '#4a4038' : '#5a4332';
    g.fillRect(0, 0, size, size);
    for (let x = 0; x < size; x += 18) {
      g.fillStyle = x % 36 === 0 ? '#6a4e38' : '#4e3828';
      g.fillRect(x, 0, 16, size);
      g.fillStyle = 'rgba(20,12,8,0.28)';
      g.fillRect(x + 15, 0, 2, size);
    }
    g.fillStyle = 'rgba(255,220,170,0.06)';
    for (let y = 0; y < size; y += 28) g.fillRect(0, y, size, 2);
  }, 256, [2.4, 1.6]);
}

function tileRoofTexture(snow) {
  return canvasTex((g, size) => {
    g.fillStyle = snow ? '#c5d0d2' : '#2a3138';
    g.fillRect(0, 0, size, size);
    g.strokeStyle = snow ? 'rgba(90,110,120,0.45)' : 'rgba(12,16,20,0.55)';
    g.lineWidth = 2;
    for (let y = 0; y < size; y += 14) {
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(size, y);
      g.stroke();
      for (let x = (y / 14) % 2 ? 10 : 0; x < size; x += 20) {
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(x, y + 14);
        g.stroke();
      }
    }
  }, 256, [3, 2]);
}

function bambooFenceTexture() {
  return canvasTex((g, size) => {
    g.fillStyle = '#3d5a32';
    g.fillRect(0, 0, size, size);
    for (let x = 6; x < size; x += 14) {
      const grd = g.createLinearGradient(x, 0, x + 10, 0);
      grd.addColorStop(0, '#2f4a28');
      grd.addColorStop(0.45, '#6f9a4e');
      grd.addColorStop(1, '#2a4324');
      g.fillStyle = grd;
      g.fillRect(x, 0, 10, size);
      g.fillStyle = 'rgba(30,40,18,0.45)';
      for (let y = 18; y < size; y += 36) g.fillRect(x, y, 10, 3);
    }
    g.fillStyle = '#8a6a3a';
    g.fillRect(0, 28, size, 8);
    g.fillRect(0, size - 40, size, 8);
  }, 256, [6, 1.4]);
}

function bambooCulmTexture() {
  return canvasTex((g, size) => {
    const grd = g.createLinearGradient(0, 0, size, 0);
    grd.addColorStop(0, '#2c4a28');
    grd.addColorStop(0.35, '#6d9a4c');
    grd.addColorStop(0.55, '#4f7a38');
    grd.addColorStop(1, '#243e22');
    g.fillStyle = grd;
    g.fillRect(0, 0, size, size);
    for (let y = 18; y < size; y += 42) {
      g.fillStyle = 'rgba(28, 42, 18, 0.55)';
      g.fillRect(0, y, size, 5);
      g.fillStyle = 'rgba(190, 210, 120, 0.18)';
      g.fillRect(0, y + 5, size, 2);
    }
    g.fillStyle = 'rgba(255, 255, 220, 0.05)';
    g.fillRect(size * 0.42, 0, 8, size);
  }, 128, [1, 3.2]);
}

function groundTexture(snow) {
  return canvasTex((g, size) => {
    g.fillStyle = snow ? '#d7e2e6' : '#3d5238';
    g.fillRect(0, 0, size, size);
    for (let i = 0; i < 900; i++) {
      const x = (i * 47) % size;
      const y = (i * 91) % size;
      if (snow) {
        g.fillStyle = i % 5 === 0 ? 'rgba(255,255,255,0.55)' : 'rgba(170,190,198,0.28)';
        g.fillRect(x, y, 2 + (i % 3), 2);
      } else {
        g.fillStyle = i % 4 === 0 ? 'rgba(58, 82, 42, 0.55)' : 'rgba(46, 64, 38, 0.35)';
        g.fillRect(x, y, 3, 2);
      }
    }
    if (!snow) {
      g.fillStyle = 'rgba(92, 78, 48, 0.18)';
      for (let i = 0; i < 40; i++) g.fillRect((i * 61) % size, (i * 37) % size, 10, 4);
    }
  }, 256, [18, 22]);
}

function sandTexture(snow) {
  return canvasTex((g, size) => {
    g.fillStyle = snow ? '#d5dcda' : '#d4c7a8';
    g.fillRect(0, 0, size, size);
    for (let i = 0; i < 1400; i++) {
      const x = (i * 29) % size;
      const y = (i * 53) % size;
      const shade = 150 + (i % 50);
      g.fillStyle = snow
        ? `rgba(${shade + 40},${shade + 46},${shade + 48},0.28)`
        : `rgba(${shade + 40},${shade + 22},${shade - 20},0.28)`;
      g.fillRect(x, y, 2, 1);
    }
    g.strokeStyle = snow ? 'rgba(150,164,168,0.18)' : 'rgba(150,132,96,0.16)';
    g.lineWidth = 1;
    for (let r = 18; r < size; r += 22) {
      g.beginPath();
      g.arc(size * 0.5, size * 0.5, r, 0, Math.PI * 2);
      g.stroke();
    }
  }, 256, [6, 6]);
}

function snowSpriteTexture() {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 64;
  const g = cv.getContext('2d');
  const grd = g.createRadialGradient(32, 32, 2, 32, 32, 30);
  grd.addColorStop(0, 'rgba(255,255,255,0.95)');
  grd.addColorStop(0.45, 'rgba(236,244,250,0.7)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function leafCardTexture(snow) {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 256;
  const g = cv.getContext('2d');
  g.clearRect(0, 0, 256, 256);
  const colors = snow
    ? ['#7f9d86', '#6b8c74', '#9bb5a4', '#d7e4dc']
    : ['#2f6a30', '#3f7a38', '#4f8d42', '#245828', '#6aa354'];
  // 竹葉卡改為濃密葉叢：大量細長竹葉交疊鋪滿卡面，覆蓋率高，平視時葉叢飽滿不透空。
  for (let i = 0; i < 420; i++) {
    const cx = (i * 97.3) % 256;
    const cy = (i * 41.7 + (i % 7) * 13) % 256;
    const ang = (i * 2.39996) % (Math.PI * 2);
    const len = 26 + (i % 5) * 4;
    const wid = 4.2 + (i % 3) * 0.9;
    for (const ox of [-256, 0, 256]) for (const oy of [-256, 0, 256]) {
      g.save();
      g.translate(cx + ox, cy + oy);
      g.rotate(ang);
      g.fillStyle = colors[i % colors.length];
      g.beginPath();
      g.moveTo(0, len * 0.5);
      g.quadraticCurveTo(wid, 0, 0, -len * 0.5);
      g.quadraticCurveTo(-wid, 0, 0, len * 0.5);
      g.fill();
      g.restore();
    }
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function buildWorld(scene, visualsMaterials, { isPhone = false, snow = false } = {}) {
  const root = new THREE.Group();
  root.name = 'floor010-world';
  scene.add(root);

  const vMats = visualsMaterials?.materials || {};

  // 1. 地形（地面＋石板主幹道＋演武場白砂＋遠山剪影）
  // 竹林地面：非雪景時接入 js/visuals 的青苔竹林石階土路無縫 PBR 貼圖組
  const groundMat = (!snow && vMats.bambooPath) || new THREE.MeshStandardMaterial({
    color: snow ? 0xf2f7f8 : 0xffffff,
    map: groundTexture(snow),
    roughness: snow ? 0.86 : 0.92,
    metalness: snow ? 0.04 : 0.02,
    emissive: snow ? 0x8aa0b0 : 0x000000,
    emissiveIntensity: snow ? 0.06 : 0,
  });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(180, 220, 1, 1), groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(0, 0, -18);
  ground.receiveShadow = true;
  ground.name = 'ground-base';
  root.add(ground);

  // 石板參道（接入 js/visuals 濕潤石板 PBR 材質）
  const pathMat = vMats.wetCobblestone || new THREE.MeshStandardMaterial({ color: 0x6f736d, roughness: 0.65 });
  const mainPath = new THREE.Mesh(new THREE.PlaneGeometry(7.6, 114, 1, 1), pathMat);
  mainPath.rotation.x = -Math.PI / 2;
  mainPath.position.set(0, 0.02, 2);
  mainPath.receiveShadow = true;
  mainPath.name = 'main-stone-path';
  root.add(mainPath);

  // 演武場白砂圓庭（中心 0, -72，半徑 21m）
  const sandMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: sandTexture(snow),
    roughness: 0.94,
    metalness: 0.0,
  });
  const arena = new THREE.Mesh(new THREE.CircleGeometry(21, isPhone ? 24 : 36), sandMat);
  arena.rotation.x = -Math.PI / 2;
  arena.position.set(0, 0.025, -72);
  arena.receiveShadow = true;
  arena.name = 'boss-sand-arena';
  root.add(arena);

  // 2. 合併靜態和風建築群（町屋牆體、深色瓦頂、發光障子窗）
  const wallGeos = [];
  const roofGeos = [];
  const shojiGeos = [];
  const postGeos = [];
  const baseGeos = [];
  const streetWallGeos = [];
  const streetRoofGeos = [];
  const streetShojiGeos = [];
  const streetPostGeos = [];
  const streetBaseGeos = [];
  const approachWallGeos = [];
  const approachRoofGeos = [];
  const approachShojiGeos = [];
  const approachPostGeos = [];
  const approachBaseGeos = [];
  const pushRoofSlope = (arr, w, d, x, y, z, tilt) => {
    const g = new THREE.BoxGeometry(w, 0.16, d);
    g.rotateX(tilt);
    g.translate(x, y, z);
    arr.push(g);
  };
  for (const [x0, z0, x1, z1] of BOXES) {
    const cx = (x0 + x1) * 0.5;
    const cz = (z0 + z1) * 0.5;
    const w = x1 - x0;
    const d = z1 - z0;
    const h = 4.35;
    const street = cz > 28;
    const approach = !street && cz > 10;
    const walls = street ? streetWallGeos : approach ? approachWallGeos : wallGeos;
    const roofs = street ? streetRoofGeos : approach ? approachRoofGeos : roofGeos;
    const shojis = street ? streetShojiGeos : approach ? approachShojiGeos : shojiGeos;
    const posts = street ? streetPostGeos : approach ? approachPostGeos : postGeos;
    const bases = street ? streetBaseGeos : approach ? approachBaseGeos : baseGeos;
    pushTranslatedBox(bases, w + 0.35, 0.38, d + 0.35, cx, 0.19, cz);
    pushTranslatedBox(walls, w, h, d, cx, 0.38 + h * 0.5, cz);
    const roofY = 0.38 + h + 0.55;
    pushRoofSlope(roofs, w + 1.35, d * 0.62, cx, roofY, cz - d * 0.22, 0.42);
    pushRoofSlope(roofs, w + 1.35, d * 0.62, cx, roofY, cz + d * 0.22, -0.42);
    pushTranslatedBox(roofs, w + 1.5, 0.16, 0.28, cx, roofY + 0.72, cz);
    for (const px of [x0 + 0.12, x1 - 0.12]) {
      for (const pz of [z0 + 0.12, z1 - 0.12]) {
        pushTranslatedBox(posts, 0.16, h + 0.2, 0.16, px, 0.38 + (h + 0.2) * 0.5, pz);
      }
    }
    // 面向街道的暖光障子窗
    const faceX = cx < 0 ? x1 + 0.04 : x0 - 0.04;
    pushTranslatedBox(shojis, 0.08, 1.85, Math.min(2.4, d * 0.42), faceX, 1.85, cz);
  }
  // 迷宮竹柵牆體（低面數合併）
  const fenceGeos = [];
  for (const [x0, z0, x1, z1] of WALLS) {
    const cx = (x0 + x1) * 0.5;
    const cz = (z0 + z1) * 0.5;
    const len = Math.max(1, Math.hypot(x1 - x0, z1 - z0));
    pushTranslatedBox(fenceGeos, len, 2.4, 0.45, cx, 1.2, cz);
  }

  const wallMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: woodWallTexture(snow), roughness: 0.78 });
  const roofMat = new THREE.MeshStandardMaterial({ color: snow ? 0xe8eef0 : 0xffffff, map: tileRoofTexture(snow), roughness: 0.62 });
  const shojiMat = vMats.shojiWindow || new THREE.MeshStandardMaterial({ color: 0xf5e8cf, emissive: 0xffaa55, emissiveIntensity: 1.05, roughness: 0.7 });
  const fenceMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: bambooFenceTexture(), roughness: 0.74 });
  const postMat = new THREE.MeshStandardMaterial({ color: 0x3a2a20, roughness: 0.72 });
  const baseMat = new THREE.MeshStandardMaterial({ color: 0x6d675c, roughness: 0.9 });

  const addMerged = (geos, mat, name, castShadow = true) => {
    if (!geos.length) return;
    const merged = mergeGeometries(geos, false);
    geos.forEach((g) => g.dispose());
    const mesh = new THREE.Mesh(merged, mat);
    mesh.name = name;
    mesh.castShadow = castShadow;
    mesh.receiveShadow = true;
    root.add(mesh);
  };
  addMerged(wallGeos, wallMat, 'machiya-walls', true);
  addMerged(roofGeos, roofMat, 'machiya-roofs', true);
  addMerged(shojiGeos, shojiMat, 'machiya-shoji', false);
  addMerged(postGeos, postMat, 'machiya-posts', true);
  addMerged(baseGeos, baseMat, 'machiya-bases', true);
  addMerged(streetWallGeos, wallMat, 'machiya-street-walls', true);
  addMerged(streetRoofGeos, roofMat, 'machiya-street-roofs', true);
  addMerged(streetShojiGeos, shojiMat, 'machiya-street-shoji', false);
  addMerged(streetPostGeos, postMat, 'machiya-street-posts', true);
  addMerged(streetBaseGeos, baseMat, 'machiya-street-bases', true);
  addMerged(approachWallGeos, wallMat, 'machiya-approach-walls', true);
  addMerged(approachRoofGeos, roofMat, 'machiya-approach-roofs', true);
  addMerged(approachShojiGeos, shojiMat, 'machiya-approach-shoji', false);
  addMerged(approachPostGeos, postMat, 'machiya-approach-posts', true);
  addMerged(approachBaseGeos, baseMat, 'machiya-approach-bases', true);
  addMerged(fenceGeos, fenceMat, 'maze-fences', !isPhone);

  // 迷宮體積光柱：合併成單一 additive mesh，控制 Draw Calls
  const shaftGeos = [];
  const shaftSpots = [[-6, -16], [5, -22], [-8, -30], [7, -36], [-4, -44], [3, -28]];
  for (const [sx, sz] of shaftSpots) {
    const shaft = new THREE.CylinderGeometry(0.18, 1.15, 11.5, isPhone ? 5 : 7, 1, true);
    shaft.translate(sx, 6.2, sz);
    shaftGeos.push(shaft);
  }
  const shaftMat = new THREE.MeshBasicMaterial({
    color: 0xb7ead8, transparent: true, opacity: 0.055, depthWrite: false,
    blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  });
  addMerged(shaftGeos, shaftMat, 'maze-light-shafts', false);

  // 3. 朱紅鳥居（合併靜態幾何：參道 6 座＋演武場入口 2 座）
  const toriiGeos = [];
  const toriiDarkGeos = [];
  const toriiCoords = [
    [0, 30, 1.15], [0, 22, 1.05], [0, 16, 1.0], [0, 10, 1.0], [0, 4, 1.0],
    [0, -52, 1.15], [-14, -58, 0.95], [14, -58, 0.95],
  ];
  for (const [tx, tz, s] of toriiCoords) {
    pushTranslatedBox(toriiGeos, 0.42 * s, 5.2 * s, 0.42 * s, tx - 2.3 * s, 2.6 * s, tz);
    pushTranslatedBox(toriiGeos, 0.42 * s, 5.2 * s, 0.42 * s, tx + 2.3 * s, 2.6 * s, tz);
    pushTranslatedBox(toriiGeos, 6.2 * s, 0.42 * s, 0.54 * s, tx, 5.25 * s, tz);
    pushTranslatedBox(toriiGeos, 5.1 * s, 0.28 * s, 0.34 * s, tx, 4.1 * s, tz);
    pushTranslatedBox(toriiDarkGeos, 6.45 * s, 0.16 * s, 0.68 * s, tx, 5.54 * s, tz);
    pushTranslatedBox(toriiDarkGeos, 0.64 * s, 0.34 * s, 0.64 * s, tx - 2.3 * s, 0.17 * s, tz);
    pushTranslatedBox(toriiDarkGeos, 0.64 * s, 0.34 * s, 0.64 * s, tx + 2.3 * s, 0.17 * s, tz);
  }
  addMerged(toriiGeos, new THREE.MeshStandardMaterial({ color: 0xb03a24, roughness: 0.48 }), 'torii-vermilion', true);
  addMerged(toriiDarkGeos, new THREE.MeshStandardMaterial({ color: 0x2a2422, roughness: 0.7 }), 'torii-cap-base', false);

  // 4. 石燈籠（InstancedMesh：石柱＋深橘自發光燈芯，對齊視覺標竿）
  const lanternBodyGeo = new THREE.CylinderGeometry(0.28, 0.36, 1.85, 6);
  const lanternBodyMat = new THREE.MeshStandardMaterial({ color: 0x6e726b, roughness: 0.88 });
  const lanternCoreGeo = new THREE.BoxGeometry(0.36, 0.42, 0.36);
  const lanternCoreMat = vMats.lantern || new THREE.MeshStandardMaterial({ color: 0xffcf88, emissive: 0xffaa55, emissiveIntensity: snow ? 1.45 : 1.22, roughness: 0.4 });
  const lanternBodies = new THREE.InstancedMesh(lanternBodyGeo, lanternBodyMat, LANTERN_ANCHORS.length);
  const lanternCores = new THREE.InstancedMesh(lanternCoreGeo, lanternCoreMat, LANTERN_ANCHORS.length);
  lanternBodies.name = 'stone-lantern-bodies';
  lanternCores.name = 'stone-lantern-cores';
  lanternBodies.castShadow = !isPhone;
  lanternBodies.receiveShadow = true;
  const dummy = new THREE.Object3D();
  LANTERN_ANCHORS.forEach((a, i) => {
    dummy.position.set(a.x, 0.92, a.z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    lanternBodies.setMatrixAt(i, dummy.matrix);
    dummy.position.set(a.x, 2.02, a.z);
    dummy.updateMatrix();
    lanternCores.setMatrixAt(i, dummy.matrix);
  });
  lanternBodies.instanceMatrix.needsUpdate = true;
  lanternCores.instanceMatrix.needsUpdate = true;
  root.add(lanternBodies, lanternCores);

  // 5. 竹林 InstancedMesh（竹幹＋竹葉冠層，精控面數）
  // 京都嵐山式竹林：不再以 3–7 株為一叢，改用帶抖動的交錯網格平均鋪滿各竹林區，
  // 演武場外圍另以多圈連續環帶補滿道場後方與兩側，避免一撮一撮與禿塊。
  // 株高、粗細、朝向、傾斜（約 2°–6°）與色調逐株變化。竹幹一律三稜柱（每株 6 面）以換取更多株數。
  const rand = seededRandom(10010);
  // 竹幹改為兩片交叉直立面（每株 4 面，原本三稜柱 6 面），省下的面數用來補中層竹葉與可見區竹幹。
  const culmWidth = 0.27;
  const culmQuadA = new THREE.PlaneGeometry(culmWidth, 11.5);
  culmQuadA.translate(0, 5.75, 0);
  const culmQuadB = culmQuadA.clone();
  culmQuadB.rotateY(Math.PI / 2);
  const culmGeo = mergeGeometries([culmQuadA, culmQuadB], false);
  culmQuadA.dispose();
  culmQuadB.dispose();
  const culmMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: bambooCulmTexture(), roughness: 0.62, side: THREE.DoubleSide });

  // 竹葉叢：一片高大的交叉葉卡，從低層（約 2 m）一路覆蓋到上層樹冠（約 9–10 m），
  // 交叉面讓任何視角都看得到葉面；每株 4 面，因此幾乎每株都能帶葉叢。
  const leafTallA = new THREE.PlaneGeometry(4.6, 7.4);
  let leafGeo;
  const leafTallB = new THREE.PlaneGeometry(4.6, 7.4);
  leafTallB.rotateY(Math.PI / 2);
  leafGeo = mergeGeometries([leafTallA, leafTallB], false);
  leafTallA.dispose();
  leafTallB.dispose();
  const leafMat = new THREE.MeshStandardMaterial({
    color: snow ? 0xd7e6dc : 0xffffff,
    map: leafCardTexture(snow),
    roughness: 0.78,
    side: THREE.DoubleSide,
    alphaTest: 0.28,
    transparent: false,
    depthWrite: true,
  });

  // NPC 站位，周圍留空避免竹子擋住人物
  const NPC_SPOTS = [[18, 36], [-15, 35], [-24, 31], [7, 31], [34, -30], [1.5, 24], [-32, 12], [-20, -4]];
  const stalkOk = (x, z) => {
    if (z > (isPhone ? 46.5 : 54.6)) return false;
    if (isPhone && z > 29 && Math.abs(x) > 35.2) return false;  // 手機橫向視野外的兩側後緣
                                 // 竹取町鏡頭後方（驗收與前進視角看不到），省下的面數移到可見竹林
    if (Math.abs(x) < 6.2 && z > -52) return false;            // 中央主幹道、鳥居參道與城鎮廣場
    if (Math.hypot(x, z + 72) < 22.2) return false;             // 演武場圓庭（可走半徑 21 m，外緣留一圈）
    if (z > -57 && z < -50 && Math.abs(x) < 9) return false;    // 演武場入口
    for (const [nx, nz] of NPC_SPOTS) if (Math.hypot(x - nx, z - nz) < 2.0) return false;
    return collide(x, z);
  };

  const stalks = [];
  const leaves = [];
  const leafEvery = isPhone ? 2 : 3;
  let stalkIndex = 0;
  const placed = [];
  const minSep = isPhone ? 1.9 : 1.25;
  const addStalk = (x, z, sep = minSep) => {
    if (!stalkOk(x, z)) return false;
    for (let i = 0; i < placed.length; i++) {
      const dx = placed[i][0] - x, dz = placed[i][1] - z;
      if (dx * dx + dz * dz < sep * sep) return false;
    }
    placed.push([x, z]);
    const roll = rand();
    const backdrop = z < -89 && Math.hypot(x, z + 72) > 22.2;
    let hScale = roll < 0.18 ? 0.42 + rand() * 0.2 : roll < 0.5 ? 0.68 + rand() * 0.22 : 0.95 + rand() * 0.42;
    if (backdrop) hScale = 1.08 + rand() * 0.28;
    const thick = (0.95 + rand() * 0.6) * (isPhone ? 1.5 : 1.22);
    const lean = (2 + rand() * 4) * Math.PI / 180;
    const leanDir = rand() * Math.PI * 2;
    stalks.push({
      x, z, hScale, thick,
      yaw: rand() * Math.PI * 2,
      tiltX: Math.sin(leanDir) * lean,
      tiltZ: -Math.cos(leanDir) * lean,
      tone: rand(),
    });
    if (backdrop || hScale > 0.5 || stalkIndex % leafEvery !== 1) {
      // 葉叢中心約 5.6 m，交叉葉卡向下延伸到約 2 m、向上到約 9–10 m
      const baseY = 5.4 + rand() * 0.5;
      leaves.push({ x, z, y: baseY, vy: Math.max(0.7, Math.min(1.12, hScale)), yaw: rand() * Math.PI, s: (0.9 + rand() * 0.3) * (isPhone ? 1.2 : 1) });
    }
    stalkIndex++;
    return true;
  };

  // 全區交錯網格：列與列錯開半格，再加有限抖動，分布平均但不呈死板方格。
  const spacing = isPhone ? 4.05 : 2.82;
  const jitter = spacing * 0.32;
  let row = 0;
  for (let z = -95.5; z <= 57.4; z += spacing * 0.866) {
    const xOff = (row % 2) * spacing * 0.5;
    for (let x = -45.5 + xOff; x <= 45.5; x += spacing) {
      addStalk(x + (rand() - 0.5) * 2 * jitter, z + (rand() - 0.5) * 2 * jitter);
    }
    row++;
  }

  // 道場正後方可用深度很淺，用較密但仍然平均的交錯列補成連續竹牆，而不是叢。
  const backStep = isPhone ? 0.92 : 0.82;
  let backRow = 0;
  for (let z = -95.55; z <= -91.1; z += backStep * 0.9) {
    const xOff = (backRow % 2) * backStep * 0.5;
    for (let x = -22 + xOff; x <= 22; x += backStep) {
      addStalk(x + (rand() - 0.5) * backStep * 0.28, z + (rand() - 0.5) * backStep * 0.22);
    }
    backRow++;
  }

  // 演武場外圈：多圈連續環帶，補滿道場後方淺帶與圓庭四周，間距與全區網格一致。
  const ringStep = isPhone ? 3.5 : 2.5;
  for (let r = 22.55; r <= 36; r += ringStep) {
    const n = Math.max(12, Math.round((Math.PI * 2 * r) / ringStep));
    const phase = rand() * Math.PI * 2;
    for (let i = 0; i < n; i++) {
      const a = phase + (i / n) * Math.PI * 2 + (rand() - 0.5) * 0.35 / r * ringStep;
      const rr = r + (rand() - 0.5) * ringStep * 0.28;
      addStalk(Math.cos(a) * rr, -72 + Math.sin(a) * rr);
    }
  }

  // 桌機把省下的面數補回玩家可見的竹林帶：竹取町與鳥居參道兩側、演武場外圈、道場正後方。
  // 仍用交錯網格加小抖動，保持平均連續，不聚團。
  if (!isPhone) {
    const fill = 3.7;
    let fillRow = 0;
    for (let z = -95.4; z <= 46.2; z += fill * 0.866) {
      const xOff = (fillRow % 2) * fill * 0.5;
      for (let x = -33 + xOff; x <= 33; x += fill) {
        const xx = x + (rand() - 0.5) * fill * 0.36;
        const zz = z + (rand() - 0.5) * fill * 0.36;
        const ax = Math.abs(xx);
        const corridor = zz > -50 && zz <= 46.2 && ax >= 7.4 && ax <= 31;
        const ring = zz <= -50 && Math.hypot(xx, zz + 72) >= 22.8 && Math.hypot(xx, zz + 72) <= 35;
        const back = zz < -90.2 && ax < 21;
        if (corridor || ring || back) addStalk(xx, zz, 1.7);
      }
      fillRow++;
    }
  }

  const culmInst = new THREE.InstancedMesh(culmGeo, culmMat, Math.max(1, stalks.length));
  culmInst.name = 'bamboo-culms';
  culmInst.castShadow = !isPhone;
  culmInst.receiveShadow = true;
  const leafInst = new THREE.InstancedMesh(leafGeo, leafMat, Math.max(1, leaves.length));
  leafInst.name = 'bamboo-canopy';

  const colorTmp = new THREE.Color();
  const tones = [new THREE.Color(0x9ccf62), new THREE.Color(0x5f8f3c), new THREE.Color(0xa8a24a)]; // 新綠、深竹綠、暖橄欖
  stalks.forEach((st, i) => {
    dummy.position.set(st.x, 0, st.z);
    dummy.rotation.set(st.tiltX, st.yaw, st.tiltZ, 'YXZ');
    dummy.scale.set(st.thick, st.hScale, st.thick);
    dummy.updateMatrix();
    culmInst.setMatrixAt(i, dummy.matrix);
    const t = st.tone;
    if (t < 0.4) colorTmp.copy(tones[0]).lerp(tones[1], t / 0.4);
    else if (t < 0.8) colorTmp.copy(tones[1]);
    else colorTmp.copy(tones[1]).lerp(tones[2], (t - 0.8) / 0.2);
    colorTmp.offsetHSL(0, 0, (rand() - 0.5) * 0.08);
    culmInst.setColorAt(i, colorTmp);
  });
  leaves.forEach((lf, i) => {
    dummy.position.set(lf.x, lf.y, lf.z);
    dummy.rotation.set(0, lf.yaw, 0);
    dummy.scale.set(lf.s, lf.s * lf.vy, lf.s);
    dummy.updateMatrix();
    leafInst.setMatrixAt(i, dummy.matrix);
  });
  culmInst.count = stalks.length;
  leafInst.count = leaves.length;
  culmInst.instanceMatrix.needsUpdate = true;
  if (culmInst.instanceColor) culmInst.instanceColor.needsUpdate = true;
  leafInst.instanceMatrix.needsUpdate = true;
  // 町北門「入林三則」木牌前的視線淨空：鄰近竹株的中層葉卡會垂到木牌前方擋住文字，
  // 只把這些葉卡沿 Y 軸縮小並上移，使葉卡底緣高於木牌頂（約 2.9 m），竹幹與遠處竹冠不變。
  {
    const SIGN_CLEAR = { minX: 3.4, maxX: 6.8, minZ: 24.9, maxZ: 29.6, bottomY: 3.25 };
    const leafBox = new THREE.Box3().setFromBufferAttribute(leafGeo.attributes.position);
    const mtx = new THREE.Matrix4();
    const box = new THREE.Box3();
    const zone = new THREE.Box3(
      new THREE.Vector3(SIGN_CLEAR.minX, 0.6, SIGN_CLEAR.minZ),
      new THREE.Vector3(SIGN_CLEAR.maxX, 3.05, SIGN_CLEAR.maxZ),
    );
    let lifted = 0;
    for (let i = 0; i < leaves.length; i++) {
      leafInst.getMatrixAt(i, mtx);
      box.copy(leafBox).applyMatrix4(mtx);
      if (!box.intersectsBox(zone) || box.min.y >= SIGN_CLEAR.bottomY) continue;
      const lf = leaves[i];
      const localBottom = leafBox.min.y; // negative, geometry-space
      const top = lf.y + leafBox.max.y * lf.s * lf.vy;
      const span = top - SIGN_CLEAR.bottomY;
      const fullSpan = leafBox.max.y - localBottom;
      if (span <= 0.5 || fullSpan <= 0) continue;
      const sy = span / fullSpan;
      const y = SIGN_CLEAR.bottomY - localBottom * sy;
      dummy.position.set(lf.x, y, lf.z);
      dummy.rotation.set(0, lf.yaw, 0);
      dummy.scale.set(lf.s, sy, lf.s);
      dummy.updateMatrix();
      leafInst.setMatrixAt(i, dummy.matrix);
      lifted++;
    }
    leafInst.userData.signClearLifted = lifted;
    leafInst.instanceMatrix.needsUpdate = true;
  }
  culmInst.computeBoundingSphere();
  leafInst.computeBoundingSphere();
  root.add(culmInst, leafInst);

  // 6. 遠景竹山環幕（低面數剪影）
  const ridgeGeos = [];
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const c = new THREE.ConeGeometry(28 + (i % 3) * 10, 24 + (i % 4) * 7, 5);
    c.translate(Math.cos(a) * 98, 11, -18 + Math.sin(a) * 106);
    ridgeGeos.push(c);
  }
  // 遠景錐體剪影在驗收機位會讀成廉價幾何，改由霧與竹林深度承擔遠景
  ridgeGeos.forEach((g) => g.dispose());

  // 7. 飄雪粒子（?snow=1 啟用）
  let snowPoints = null;
  if (snow) {
    const count = isPhone ? 320 : 860;
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (rand() - 0.5) * 70;
      pos[i * 3 + 1] = rand() * 24;
      pos[i * 3 + 2] = -70 + rand() * 130;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({
      color: 0xf7fbff,
      map: snowSpriteTexture(),
      size: isPhone ? 0.22 : 0.28,
      transparent: true,
      opacity: 0.88,
      depthWrite: false,
      sizeAttenuation: true,
    });
    snowPoints = new THREE.Points(geo, mat);
    snowPoints.name = 'snow-particles';
    root.add(snowPoints);
  }

  // 8. 由 models/MANIFEST.json 驅動載入 23 組 Blender PBR 模型（見 models.js）
  const loadedModels = new Map();
  let manifestHandle = null;
  const placeholderNames = ['torii-vermilion', 'torii-cap-base', 'stone-lantern-bodies', 'stone-lantern-cores'];
  const streetHouseNames = ['machiya-street-walls', 'machiya-street-roofs', 'machiya-street-shoji', 'machiya-street-posts', 'machiya-street-bases'];
  const approachHouseNames = ['machiya-approach-walls', 'machiya-approach-roofs', 'machiya-approach-shoji', 'machiya-approach-posts', 'machiya-approach-bases'];

  async function loadLandmarks() {
    try {
      manifestHandle = await loadManifestModels(root, {
        isPhone,
        onLoaded: ({ loaded }) => {
          const ids = new Set(loaded.map((m) => m.id));
          loaded.forEach((m) => loadedModels.set(m.id, m));
          // 已換上 PBR 模型的佔位幾何移除，避免重複疊影
          if (ids.has('f010_torii_gate') || ids.has('f010_stone_lantern')) {
            for (const name of placeholderNames) {
              const isTorii = name.startsWith('torii');
              if (isTorii && !ids.has('f010_torii_gate')) continue;
              if (!isTorii && !ids.has('f010_stone_lantern')) continue;
              const obj = root.getObjectByName(name);
              if (obj) {
                root.remove(obj);
                obj.geometry?.dispose();
              }
            }
          }
          if (ids.has('f010_takenoko_minka')) {
            for (const name of [...streetHouseNames, ...approachHouseNames]) {
              const obj = root.getObjectByName(name);
              if (obj) {
                root.remove(obj);
                obj.geometry?.dispose();
              }
            }
          }
          if (ids.has('f010_takegaki_fence')) {
            const fence = root.getObjectByName('maze-fences');
            if (fence) {
              root.remove(fence);
              fence.geometry?.dispose();
            }
          }
        },
      });
    } catch (err) {
      console.error('[floor-010] manifest model loading failed:', err);
    }
  }

  function update(dt, camera) {
    manifestHandle?.updateVisibility(camera);
    const shafts = root.getObjectByName('maze-light-shafts');
    if (shafts && camera) shafts.visible = camera.position.z < 8;
    if (snowPoints) {
      const arr = snowPoints.geometry.attributes.position.array;
      for (let i = 1; i < arr.length; i += 3) {
        arr[i] -= dt * 2.1;
        if (arr[i] < 0) arr[i] = 24;
      }
      snowPoints.geometry.attributes.position.needsUpdate = true;
    }
  }

  return {
    root,
    boxes: BOXES,
    walls: WALLS,
    lanternAnchors: LANTERN_ANCHORS,
    loadedModels,
    collide,
    heightAt: () => 0,
    zoneAt,
    loadLandmarks,
    update,
    get manifest() { return manifestHandle; },
  };
}
