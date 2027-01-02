/**
 * Floor 10 side-quest NPC looks: 破門弟子青葉 (aoba) 與 採筍童小滿 (xiaoman).
 *
 * 以共用綁骨 NPC（npc_swordsman_corin / npc_blacksmith_marla，Idle/Talk/Walk/Wave）為骨架，
 * 複製材質後重新上色（不影響共用同一模板的宗一郎、慎、源三、阿千代），
 * 並把符合人物設定的配件掛到骨骼上，使其跟隨 Idle / Talk / Wave 動作。
 *  - 青葉：竹青色短髮、褪色靛藍道場袴與上衣、額前布帶、左手腕褪色道場布條、腰間入鞘長刀。
 *  - 小滿：孩童比例（頭大、四肢短）、深褐髮辮＋筍衣結、土黄採集衣、比自己高的背簍竹簍。
 * 模型由 npcs.js 以 groundSkinned 貼地（Y=0）。
 */
import * as THREE_NS from 'three';

function rgb2hsl(r, g, b) {
  r /= 255; g /= 255; b /= 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
  let h = 0, s = 0;
  const l = (mx + mn) / 2;
  if (mx !== mn) {
    const d = mx - mn;
    s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
    if (mx === r) h = (g - b) / d + (g < b ? 6 : 0);
    else if (mx === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h *= 60;
  }
  return [h, s, l];
}
function hue2rgb(p, q, t) {
  if (t < 0) t += 1;
  if (t > 1) t -= 1;
  if (t < 1 / 6) return p + (q - p) * 6 * t;
  if (t < 1 / 2) return q;
  if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
  return p;
}
function hsl2rgb(h, s, l) {
  h = ((h % 360) + 360) % 360 / 360;
  if (s === 0) { const v = Math.round(l * 255); return [v, v, v]; }
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  return [hue2rgb(p, q, h + 1 / 3), hue2rgb(p, q, h), hue2rgb(p, q, h - 1 / 3)].map((v) => Math.round(v * 255));
}
const hueIn = (h, a, b) => (a <= b ? h >= a && h <= b : h >= a || h <= b);

/**
 * Clone a texture and remap pixels whose hue falls in [hueMin, hueMax] (and saturation >= satMin).
 * remap(h, s, l) → [h, s, l]
 */
function recolorTexture(tex, { hueMin, hueMax, satMin = 0.18, remap }) {
  if (!tex || !tex.image || typeof document === 'undefined') return tex;
  const img = tex.image;
  const w = img.width || 0, h = img.height || 0;
  if (!w || !h) return tex;
  const cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  const g = cv.getContext('2d', { willReadFrequently: true });
  g.drawImage(img, 0, 0, w, h);
  const data = g.getImageData(0, 0, w, h);
  const px = data.data;
  for (let i = 0; i < px.length; i += 4) {
    if (px[i + 3] < 8) continue;
    const [hh, ss, ll] = rgb2hsl(px[i], px[i + 1], px[i + 2]);
    if (ss < satMin || !hueIn(hh, hueMin, hueMax)) continue;
    const [nh, ns, nl] = remap(hh, ss, ll);
    const [r, gg, b] = hsl2rgb(nh, ns, nl);
    px[i] = r; px[i + 1] = gg; px[i + 2] = b;
  }
  g.putImageData(data, 0, 0);
  const out = tex.clone();
  out.image = cv;
  out.needsUpdate = true;
  out.name = (tex.name || 'map') + '-recolor';
  return out;
}

function cloneMaterials(model) {
  model.traverse((o) => {
    if (!o.isMesh || !o.material) return;
    o.material = Array.isArray(o.material) ? o.material.map((m) => m.clone()) : o.material.clone();
  });
}

function eachMaterial(model, meshName, fn) {
  model.traverse((o) => {
    if (!o.isMesh || !o.material) return;
    if (meshName && o.name !== meshName) return;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    for (const m of mats) if (m) fn(m, o);
  });
}

// GLTFLoader 會移除骨骼名稱中的 '.'（LowerArm.L → LowerArmL），兩種名稱都要支援。
function findBone(model, name) {
  return model.getObjectByName(name) || model.getObjectByName(name.replace(/[.\:\/]/g, '')) || null;
}

const std = (THREE, color, roughness = 0.8) => new THREE.MeshStandardMaterial({ color, roughness, metalness: 0.02 });

/** Bone-local units: compute scale factor from bone world scale so accessories keep metre sizes. */
function boneUnit(THREE, bone) {
  bone.updateWorldMatrix(true, false);
  const s = new THREE.Vector3();
  bone.getWorldScale(s);
  return 1 / (Math.abs(s.x) || 1);
}

function attachToBone(THREE, model, boneName, build) {
  const bone = findBone(model, boneName);
  if (!bone) { console.warn('[floor10 sidequest] bone not found', boneName, 'on', model.name); return null; }
  const holder = new THREE.Group();
  holder.name = 'sidequest-acc-' + boneName;
  const u = boneUnit(THREE, bone);
  holder.scale.setScalar(u);
  // 配件座標軸對齊角色本身（角色面向 +Z），不受 NPC 在世界中的朝向影響。
  const q = new THREE.Quaternion();
  const rootQ = new THREE.Quaternion();
  bone.getWorldQuaternion(q);
  model.getWorldQuaternion(rootQ);
  holder.quaternion.copy(q).invert().multiply(rootQ);
  build(holder, u);
  bone.add(holder);
  return holder;
}

function buildAobaAccessories(THREE, model) {
  const cloth = std(THREE, 0x3b4a6b, 0.85);       // 褪色靛藍布
  const clothLight = std(THREE, 0x8d8878, 0.9);   // 褪色布條
  const saya = std(THREE, 0x1d1a1c, 0.45);
  const brass = std(THREE, 0x9a7b3c, 0.4);

  // 額前布帶
  attachToBone(THREE, model, 'Head', (h) => {
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.112, 0.038, 16, 1, true), cloth);
    band.position.set(0, 0.125, 0.0);
    band.material.side = THREE.DoubleSide;
    h.add(band);
    const knot = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.04, 0.03), cloth);
    knot.position.set(0, 0.125, -0.12);
    h.add(knot);
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.16, 0.012), cloth);
    tail.position.set(0.025, 0.045, -0.128);
    tail.rotation.z = 0.25;
    h.add(tail);
    // 竹青色短髮後的小辮
    const braidMat = std(THREE, 0x3f8f7a, 0.85);
    for (let i = 0; i < 4; i++) {
      const braid = new THREE.Mesh(new THREE.SphereGeometry(0.032 - i * 0.004, 8, 6), braidMat);
      braid.scale.set(0.85, 1.25, 0.85);
      braid.position.set(-0.035 + (i % 2 ? 0.008 : -0.008), 0.02 - i * 0.043, -0.115 - i * 0.004);
      h.add(braid);
    }
  });

  // 左手腕褪色道場布條
  attachToBone(THREE, model, 'LowerArm.L', (h) => {
    const lower = findBone(model, 'LowerArm.L');
    const hand = findBone(model, 'Hand.L');
    const len = hand ? lower.getWorldPosition(new THREE.Vector3()).distanceTo(hand.getWorldPosition(new THREE.Vector3())) : 0.25;
    const dir = new THREE.Vector3();
    if (hand) {
      dir.copy(hand.getWorldPosition(new THREE.Vector3())).sub(lower.getWorldPosition(new THREE.Vector3())).normalize();
      dir.applyQuaternion(model.getWorldQuaternion(new THREE.Quaternion()).invert());
    } else dir.set(0, -1, 0);
    for (let i = 0; i < 3; i++) {
      const wrap = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.028, 12), clothLight);
      wrap.position.copy(dir).multiplyScalar(len * (0.62 + i * 0.13));
      wrap.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
      h.add(wrap);
    }
  });

  // 腰間入鞘長刀（左腰，刀柄朝前上）
  attachToBone(THREE, model, 'Hips', (h) => {
    const sword = new THREE.Group();
    const scabbard = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.016, 0.78, 8), saya);
    sword.add(scabbard);
    const tsuba = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.012, 12), brass);
    tsuba.position.y = 0.4;
    sword.add(tsuba);
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.017, 0.24, 8), std(THREE, 0x2c3a5a, 0.7));
    grip.position.y = 0.525;
    sword.add(grip);
    const pommel = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.02, 8), brass);
    pommel.position.y = 0.65;
    sword.add(pommel);
    sword.rotation.set(-0.35, 0, Math.PI / 2 - 0.42); // 橫掛左腰，柄朝前
    sword.position.set(0.2, 0.02, -0.02);
    h.add(sword);
  });
}

function buildXiaomanAccessories(THREE, model) {
  const bamboo = std(THREE, 0xc9a85a, 0.78);
  const bambooDark = std(THREE, 0x8a6a32, 0.82);
  const husk = std(THREE, 0xd8c27a, 0.9);

  // 背上竹簍：比小滿身高更高（簍頂超過頭頂）
  attachToBone(THREE, model, 'Chest', (h) => {
    const basket = new THREE.Group();
    basket.name = 'xiaoman-basket';
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.15, 0.62, 12, 1, true), bamboo);
    body.material.side = THREE.DoubleSide;
    body.position.y = 0.05;
    basket.add(body);
    const bottom = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.02, 12), bambooDark);
    bottom.position.y = -0.26;
    basket.add(bottom);
    for (let i = 0; i < 4; i++) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.155 + i * 0.012, 0.012, 5, 14), bambooDark);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = -0.2 + i * 0.17;
      basket.add(ring);
    }
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.205, 0.018, 6, 16), bambooDark);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.36;
    basket.add(rim);
    // 簍中竹筍
    for (const [sx, sz, tilt] of [[-0.06, 0.02, -0.15], [0.05, -0.03, 0.12], [0.0, 0.06, 0.02]]) {
      const shoot = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.3, 7), husk);
      shoot.position.set(sx, 0.46, sz);
      shoot.rotation.z = tilt;
      basket.add(shoot);
    }
    // 揹帶：由簍身越過肩膀，沿胸前回到簍底，不遮住臉。
    for (const sx of [-1, 1]) {
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(sx * 0.11, 0.06, 0.12),
        new THREE.Vector3(sx * 0.13, 0.08, 0.23),
        new THREE.Vector3(sx * 0.14, -0.08, 0.34),
        new THREE.Vector3(sx * 0.16, -0.24, 0.30),
        new THREE.Vector3(sx * 0.12, -0.26, 0.10),
      ]);
      const strap = new THREE.Mesh(new THREE.TubeGeometry(curve, 12, 0.012, 5, false), bambooDark);
      basket.add(strap);
    }
    basket.position.set(0, 0.12, -0.26);
    h.add(basket);
  });

  // 髮辮上的筍衣結
  attachToBone(THREE, model, 'Head', (h) => {
    const tie = new THREE.Mesh(new THREE.TorusGeometry(0.035, 0.014, 5, 10), husk);
    tie.position.set(0, 0.02, -0.12);
    h.add(tie);
    const tail = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 6), std(THREE, 0x3a2818, 0.8));
    tail.scale.set(0.8, 1.6, 0.8);
    tail.position.set(0, -0.05, -0.14);
    h.add(tail);
  });
}

/** 孩童比例：頭放大、四肢縮短（沿骨骼方向）。 */
function applyChildProportions(THREE, model) {
  const head = model.getObjectByName('Head');
  if (head) head.scale.multiplyScalar(1.26);
  for (const n of ['UpperArm.L', 'UpperArm.R', 'LowerArm.L', 'LowerArm.R', 'UpperLeg.L', 'UpperLeg.R', 'LowerLeg.L', 'LowerLeg.R']) {
    const b = findBone(model, n);
    if (!b) continue;
    // 子骨骼位於父骨骼的局部軸上；找出主要軸並沿該軸縮短
    const child = b.children.find((c) => c.isBone);
    if (!child) continue;
    const p = child.position;
    const ax = Math.abs(p.x) >= Math.abs(p.y) && Math.abs(p.x) >= Math.abs(p.z) ? 'x' : Math.abs(p.y) >= Math.abs(p.z) ? 'y' : 'z';
    b.scale[ax] *= 0.8;
  }
}

/**
 * applySideQuestLook(THREE, model, id) — 在 normalizeModel / 動畫綁定後呼叫。
 */
export function applySideQuestLook(THREEref, model, id) {
  const THREE = THREEref || THREE_NS;
  if (!model) return model;
  cloneMaterials(model);
  if (id === 'aoba') {
    eachMaterial(model, 'Body', (m) => {
      if (!m.map) return;
      // 青綠上衣 → 褪色靛藍；保留膚色、白袖、棕靴
      m.map = recolorTexture(m.map, {
        hueMin: 140, hueMax: 205, satMin: 0.15,
        remap: (h, s, l) => [226, Math.min(0.42, s * 0.75), l * 0.72],
      });
      // 深藍披肩 → 更舊的灰藍
      m.map = recolorTexture(m.map, {
        hueMin: 206, hueMax: 250, satMin: 0.2,
        remap: (h, s, l) => [228, s * 0.55, l * 0.85],
      });
    });
    model.updateMatrixWorld(true);
    buildAobaAccessories(THREE, model);
    model.userData.sidequestLook = 'aoba';
  } else if (id === 'xiaoman') {
    eachMaterial(model, 'Hair', (m) => {
      if (!m.map) return;
      m.map = recolorTexture(m.map, {
        hueMin: 300, hueMax: 20, satMin: 0.15,
        remap: (h, s, l) => [26, Math.min(0.55, s * 0.7), l * 0.42],
      });
    });
    eachMaterial(model, 'Body', (m) => {
      if (!m.map) return;
      // 紅裙 → 土黄採集衣；保留白袖與膚色
      m.map = recolorTexture(m.map, {
        hueMin: 330, hueMax: 18, satMin: 0.3,
        remap: (h, s, l) => [43, Math.min(0.62, s * 0.8), Math.min(0.62, l * 1.05 + 0.08)],
      });
    });
    applyChildProportions(THREE, model);
    model.updateMatrixWorld(true);
    buildXiaomanAccessories(THREE, model);
    model.userData.sidequestLook = 'xiaoman';
  }
  model.traverse((o) => { if (o.isMesh && o.name.startsWith('sidequest')) o.frustumCulled = false; });
  return model;
}
