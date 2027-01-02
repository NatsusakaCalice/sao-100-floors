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
  for (let i = 0; i < 78; i++) {
    const x = 10 + (i * 29) % 236;
    const y = 8 + (i * 47) % 236;
    g.save();
    g.translate(x, y);
    g.rotate((i * 0.53) % Math.PI);
    g.fillStyle = colors[i % colors.length];
    g.beginPath();
    g.moveTo(0, -16 - (i % 6));
    g.quadraticCurveTo(5 + (i % 3), 0, 0, 18 + (i % 5));
    g.quadraticCurveTo(-5 - (i % 3), 0, 0, -16 - (i % 6));
    g.fill();
    g.restore();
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
  // 京都嵐山式竹林：以 3–7 株為一叢的不規則群聚，取代原本平均撒點；
  // 株高、粗細、朝向、傾斜（約 2°–8°）與色調逐株變化。手機用三稜柱竹幹並減少叢數以守住面數預算。
  const rand = seededRandom(10010);
  const culmSides = isPhone ? 3 : 5;
  const culmGeo = new THREE.CylinderGeometry(0.11, 0.14, 11.5, culmSides, 1, true);
  culmGeo.translate(0, 5.75, 0);
  const culmMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: bambooCulmTexture(), roughness: 0.62 });

  const leafPlaneA = new THREE.PlaneGeometry(3.4, 2.0);
  const leafPlaneB = new THREE.PlaneGeometry(3.4, 2.0);
  leafPlaneB.rotateY(Math.PI * 0.5);
  const leafGeo = mergeGeometries([leafPlaneA, leafPlaneB], false);
  leafPlaneA.dispose();
  leafPlaneB.dispose();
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
    if (Math.abs(x) < 6.2 && z > -52) return false;            // 中央主幹道、鳥居參道與城鎮廣場
    if (Math.hypot(x, z + 72) < 22.2) return false;             // 演武場圓庭（可走半徑 21 m，外緣留一圈）
    if (z > -57 && z < -50 && Math.abs(x) < 9) return false;    // 演武場入口
    for (const [nx, nz] of NPC_SPOTS) if (Math.hypot(x - nx, z - nz) < 2.0) return false;
    return collide(x, z);
  };

  const stalks = [];
  const leaves = [];
  const leafEvery = isPhone ? 2 : 1;
  let stalkIndex = 0;
  const addClump = (cx, cz, n, spread) => {
    const baseAng = rand() * Math.PI * 2;
    for (let k = 0; k < n; k++) {
      const ang = baseAng + (k / n) * Math.PI * 2 + (rand() - 0.5) * 1.1;
      const rad = k === 0 ? rand() * 0.25 : spread * (0.35 + rand() * 0.85);
      const x = cx + Math.cos(ang) * rad;
      const z = cz + Math.sin(ang) * rad;
      if (!stalkOk(x, z)) continue;
      // 高度：成熟高竹為主，混入中等與較矮的幼竹
      const roll = rand();
      const hScale = roll < 0.18 ? 0.42 + rand() * 0.2 : roll < 0.5 ? 0.68 + rand() * 0.22 : 0.95 + rand() * 0.42;
      const thick = 0.7 + rand() * 0.65;
      // 傾斜 2°–8°，方向隨機；叢內大致朝外傾
      const lean = (2 + rand() * 6) * Math.PI / 180;
      const leanDir = rand() < 0.6 ? ang + (rand() - 0.5) * 0.8 : rand() * Math.PI * 2;
      stalks.push({
        x, z, hScale, thick,
        yaw: rand() * Math.PI * 2,
        tiltX: Math.sin(leanDir) * lean,
        tiltZ: -Math.cos(leanDir) * lean,
        tone: rand(),
      });
      if (hScale > 0.6 && stalkIndex % leafEvery === 0) {
        leaves.push({ x, z, y: 11.5 * hScale * (0.7 + rand() * 0.12), yaw: rand() * Math.PI, s: (0.7 + rand() * 0.55) * (0.8 + hScale * 0.25) });
      }
      stalkIndex++;
    }
  };

  // 群聚中心的分布範圍：[x0, z0, x1, z1, 桌機叢數, 手機叢數]
  const CLUMP_ZONES = [
    [-44, 27, -8, 56, 16, 9],    // 城鎮左側屋後與外緣
    [8, 27, 44, 56, 16, 9],     // 城鎮右側屋後與外緣
    [-24, 4, -6.8, 27, 10, 6],  // 鳥居參道左側
    [6.8, 4, 24, 27, 10, 6],    // 鳥居參道右側
    [-45, -17, -8, 4, 14, 8],   // 竹林迷宮左外側
    [8, -17, 45, 4, 14, 8],     // 竹林迷宮右外側
    [-45, -50, -9, -18, 12, 7], // 迷宮南段外側
    [9, -50, 45, -18, 12, 7],
    [-45, -95, -22, -50, 14, 8],// 演武場左側竹林
    [22, -95, 45, -50, 14, 8],  // 演武場右側竹林
    [-30, -96, 30, -88, 12, 7], // 演武場與道場後方背景
  ];
  for (const [x0, z0, x1, z1, nDesk, nPhone] of CLUMP_ZONES) {
    const clumps = isPhone ? nPhone : nDesk;
    for (let c = 0; c < clumps; c++) {
      const cx = x0 + rand() * (x1 - x0);
      const cz = z0 + rand() * (z1 - z0);
      addClump(cx, cz, 3 + Math.floor(rand() * 5), 0.55 + rand() * 0.9);
    }
  }

  // 演武場外圈背景：沿圓庭外緣成弧狀群聚，讓道場兩側與後方的天際線被竹林包圍。
  // 正後方可用深度很淺（圓庭外緣到地圖邊界 z=-96），所以該處半徑貼近外緣。
  const ARENA_RING = isPhone
    ? [[-168, 8, 25], [-157, 8, 25], [-146, 8, 25], [-135, 8, 24.5], [-124, 8, 24], [-116, 8, 23.4], [-112, 7, 23], [-108, 8, 22.8], [-104, 7, 22.6], [-101, 8, 22.6], [-97, 7, 22.5], [-94, 8, 22.5], [-90, 7, 22.5], [-87, 8, 22.5], [-83, 7, 22.5], [-80, 8, 22.6], [-76, 7, 22.8], [-73, 8, 23], [-69, 7, 23.1], [-66, 8, 23.2], [-62, 7, 23.5], [-58, 8, 23.8], [-48, 8, 24.5], [-36, 8, 25], [180, 7, 26], [164, 7, 26], [148, 7, 26], [30, 7, 26], [14, 7, 26], [0, 7, 26]]
    : [[-170, 8, 25], [-154, 9, 25], [-138, 9, 25], [-122, 10, 24], [-114, 8, 23], [-108, 9, 22.7], [-102, 8, 22.5], [-96, 10, 22.5], [-90, 8, 22.5], [-84, 9, 22.6], [-78, 8, 22.8], [-72, 10, 23.2], [-64, 8, 23.6], [-56, 9, 24], [-40, 9, 25], [-24, 8, 26], [180, 8, 26], [162, 8, 26], [144, 8, 26], [36, 8, 26], [18, 8, 26], [0, 7, 26]];
  for (const [deg, n, rr0] of ARENA_RING) {
    const a0 = deg * Math.PI / 180 + (rand() - 0.5) * 0.1;
    const rr = rr0 + rand() * 1.6;
    addClump(Math.cos(a0) * rr, -72 + Math.sin(a0) * rr, n, 0.6 + rand() * 0.8);
    // 外層再補一叢，形成前後層次
    if (!isPhone || rand() < 0.85) {
      const rr2 = rr + 2.2 + rand() * 2.4;
      const a1 = a0 + (rand() - 0.5) * 0.16;
      addClump(Math.cos(a1) * rr2, -72 + Math.sin(a1) * rr2, 3 + Math.floor(rand() * 4), 0.6 + rand() * 0.7);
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
    dummy.scale.set(lf.s, lf.s, lf.s);
    dummy.updateMatrix();
    leafInst.setMatrixAt(i, dummy.matrix);
  });
  culmInst.count = stalks.length;
  leafInst.count = leaves.length;
  culmInst.instanceMatrix.needsUpdate = true;
  if (culmInst.instanceColor) culmInst.instanceColor.needsUpdate = true;
  leafInst.instanceMatrix.needsUpdate = true;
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
