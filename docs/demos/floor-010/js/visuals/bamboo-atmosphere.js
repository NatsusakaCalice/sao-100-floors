// 第 10 層自然環境：三層遠山、山谷薄霧、路緣落葉與隨風飄落的竹葉。
// 全部使用程序化幾何與著色，不新增貼圖，也不投射陰影。
import * as THREE from 'three';

const TAU = Math.PI * 2;

function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const NOISE = /* glsl */ `
float baHash(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
float baNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(baHash(i), baHash(i + vec2(1.0, 0.0)), f.x),
    mix(baHash(i + vec2(0.0, 1.0)), baHash(i + vec2(1.0, 1.0)), f.x),
    f.y);
}
`;

const OUTPUT = /* glsl */ `
#include <tonemapping_fragment>
#include <colorspace_fragment>
`;

function enhancePaving(material, snow) {
  const previous = material.onBeforeCompile;
  const previousKey = material.customProgramCacheKey;
  const hadOwnKey = Object.prototype.hasOwnProperty.call(material, 'customProgramCacheKey');
  const originalKey = hadOwnKey ? null : previousKey.call(material);

  material.onBeforeCompile = function (shader, renderer) {
    previous.call(this, shader, renderer);
    shader.vertexShader = 'varying vec3 vBaPave;\n' + shader.vertexShader.replace(
      '#include <project_vertex>',
      '#include <project_vertex>\n vBaPave = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    shader.fragmentShader = 'varying vec3 vBaPave;\n' + NOISE + shader.fragmentShader;
    shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>', /* glsl */ `
#include <color_fragment>
{
  vec2 bp = vBaPave.xz;
  float baMask = step(abs(bp.x), 3.81) * step(-55.01, bp.y) * step(bp.y, 59.01)
    * (1.0 - step(0.03, abs(vBaPave.y - 0.02)));
  if (baMask > 0.5) {
    float broad = baNoise(bp * vec2(0.30, 0.115) + 3.7);
    float mid = baNoise(bp * vec2(0.85, 0.48) + 11.2);
    float fine = baNoise(bp * 3.1);
    float edge = smoothstep(1.7, 3.8, abs(bp.x));
    vec3 base = diffuseColor.rgb;
    vec3 c = base;

    // 不規則的磨白區、潮濕深色區與暖灰石面
    c *= 0.84 + 0.28 * broad + 0.16 * (mid - 0.5);
    float worn = smoothstep(0.48, 0.78, broad * 0.55 + mid * 0.45);
    c = mix(c, c * vec3(1.16, 1.09, 0.96), worn * 0.75);
    float damp = smoothstep(0.56, 0.80, baNoise(bp * vec2(0.48, 0.23) + 27.4));
    c *= 1.0 - damp * 0.22;

    // 道路中央長期行走，青苔集中在兩側並沿縫隙蔓延
    float mossField = mid * 0.45 + fine * 0.28 + broad * 0.13 + edge * 0.34;
    float lum = dot(base, vec3(0.2126, 0.7152, 0.0722));
    float crack = 1.0 - smoothstep(0.05, 0.32, lum);
    float moss = smoothstep(0.57, 0.79, mossField + crack * 0.10);
    vec3 mossCol = mix(vec3(0.055, 0.105, 0.035), vec3(0.13, 0.20, 0.065), fine);
    c = mix(c, mossCol + base * 0.20, moss * ${snow ? '0.12' : '0.58'});

    // 細長的竹蔭斑影，沿地面斜向延伸
    vec2 sp = vec2(bp.x * 0.88 + bp.y * 0.48, bp.y * 0.88 - bp.x * 0.48);
    float shade = smoothstep(0.43, 0.76, baNoise(sp * vec2(1.05, 0.16) + 5.3));
    c *= 1.0 - shade * 0.20 * (0.45 + 0.55 * broad);

    diffuseColor.rgb = mix(base, c, ${snow ? '0.45' : '1.0'});
  }
}
`);
  };
  material.customProgramCacheKey = function () {
    const key = hadOwnKey ? previousKey.call(this) : originalKey;
    return key + '|floor010-paving-breakup-v1-' + (snow ? 'snow' : 'clear');
  };
  material.needsUpdate = true;
}

function makeLeafGeometry() {
  const g = new THREE.BufferGeometry();
  // 細長菱形竹葉，每片僅 2 個三角面
  g.setAttribute('position', new THREE.Float32BufferAttribute([
    0, 0, -0.50,
    0.105, 0, -0.10,
    0, 0, 0.50,
    -0.105, 0, -0.10,
  ], 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute([
    0, 1, 0,
    0, 1, 0,
    0, 1, 0,
    0, 1, 0,
  ], 3));
  g.setIndex([0, 2, 1, 0, 3, 2]);
  return g;
}

function finish(mesh, name) {
  mesh.name = name;
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  mesh.frustumCulled = false;
  mesh.matrixAutoUpdate = false;
  mesh.updateMatrix();
  return mesh;
}

function buildMountains({ isPhone, snow, uniforms }) {
  const rand = rng(10101);
  const segments = isPhone ? 60 : 112;
  const rows = isPhone ? [0, 1] : [0, 0.48, 1];
  const layers = [
    { radius: 300, low: 0.105, high: 0.290, color: snow ? 0x9aafb8 : 0x789b9b },
    { radius: 255, low: 0.060, high: 0.205, color: snow ? 0x879fa8 : 0x587f7c },
    { radius: 215, low: 0.025, high: 0.125, color: snow ? 0x788f96 : 0x426b60 },
  ];
  const pos = [];
  const cols = [];
  const data = [];
  const index = [];

  layers.forEach((layer, li) => {
    // 以平滑高斯山峰組成環形山脊，山峰數量與寬度都不規則
    const peaks = [];
    const n = [13, 16, 19][li];
    for (let i = 0; i < n; i++) {
      peaks.push({
        a: ((i + 0.15 + rand() * 0.7) / n) * TAU,
        w: 0.13 + rand() * 0.17,
        h: 0.45 + rand() * 0.55,
      });
    }
    const height = (a) => {
      let v = 0;
      for (const p of peaks) {
        let d = Math.abs(((a - p.a + Math.PI) % TAU + TAU) % TAU - Math.PI);
        v = Math.max(v, p.h * Math.exp(-(d * d) / (2 * p.w * p.w)));
      }
      v += 0.07 * Math.sin(a * 7 + li * 2.1) + 0.045 * Math.sin(a * 17 + li) + 0.025 * Math.sin(a * 29 + li * 3.0);
      return layer.radius * (layer.low + (layer.high - layer.low) * THREE.MathUtils.clamp(v, 0, 1.15));
    };

    const start = pos.length / 3;
    const color = new THREE.Color(layer.color);
    for (let i = 0; i <= segments; i++) {
      const a = ((i % segments) / segments) * TAU;
      const h = height(a);
      const slope = (height(a + 0.025) - height(a - 0.025)) / (0.05 * layer.radius);
      for (const t of rows) {
        const y = -6 + (h + 6) * t;
        const r = layer.radius + (1 - t) * -8;
        pos.push(Math.cos(a) * r, y, Math.sin(a) * r);
        cols.push(color.r, color.g, color.b);
        data.push(t, li / 2, slope);
      }
    }
    const stride = rows.length;
    for (let i = 0; i < segments; i++) {
      for (let j = 0; j < stride - 1; j++) {
        const a = start + i * stride + j;
        const b = a + stride;
        index.push(a, b, a + 1, a + 1, b, b + 1);
      }
    }
  });

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  g.setAttribute('aRidge', new THREE.Float32BufferAttribute(data, 3));
  g.setIndex(index);

  const m = new THREE.ShaderMaterial({
    uniforms,
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      uniform vec3 uBackdrop;
      attribute vec3 color;
      attribute vec3 aRidge;
      varying vec3 vColor;
      varying vec3 vRidge;
      varying vec3 vLocal;
      void main() {
        vColor = color;
        vRidge = aRidge;
        vLocal = position;
        gl_Position = projectionMatrix * viewMatrix * vec4(position + uBackdrop, 1.0);
      }
    `,
    fragmentShader: NOISE + /* glsl */ `
      uniform vec3 uFog;
      uniform float uLight;
      uniform float uTime;
      varying vec3 vColor;
      varying vec3 vRidge;
      varying vec3 vLocal;
      void main() {
        float t = vRidge.x;
        // 以環形座標繪製水墨山勢，避免接縫
        vec2 ring = normalize(vLocal.xz) * (9.0 + vRidge.y * 4.0);
        float ink = baNoise(ring * 1.7 + vec2(t * 3.0, vRidge.y * 13.0));
        float streak = baNoise(ring * 5.5 + vec2(t * 8.0, -t * 5.0));
        float lit = 0.91 + clamp(vRidge.z * 0.65, -0.17, 0.17);
        vec3 c = vColor * lit * uLight;
        c *= 0.86 + 0.20 * ink + 0.12 * streak;
        float valley = 1.0 - smoothstep(0.02, 0.78, t + (ink - 0.5) * 0.20);
        float haze = 0.16 + (1.0 - vRidge.y) * 0.20;
        c = mix(c, uFog, clamp(haze + valley * 0.73, 0.0, 0.94));
        gl_FragColor = vec4(c, 1.0);
      ${OUTPUT}
      }
    `,
  });
  return finish(new THREE.Mesh(g, m), 'floor010-distant-mountains');
}

function buildMist({ isPhone, uniforms }) {
  const rand = rng(10102);
  const distant = isPhone ? 18 : 30;
  const near = isPhone ? 10 : 18;
  const count = distant + near;
  const g = new THREE.PlaneGeometry(2, 2);
  const centers = [];
  const sizes = [];

  for (let i = 0; i < distant; i++) {
    const a = ((i + rand() * 0.65) / distant) * TAU;
    const layer = i % 2;
    const r = layer ? 207 + rand() * 5 : 246 + rand() * 5;
    centers.push(Math.cos(a) * r, 4 + rand() * 8, Math.sin(a) * r, 1);
    sizes.push(62 + rand() * 38, 6 + rand() * 6, rand() * 10, 0.22 + rand() * 0.12);
  }
  for (let i = 0; i < near; i++) {
    let x, z;
    if (i < Math.ceil(near * 0.55)) {
      const side = i % 2 ? 1 : -1;
      x = side * (9 + rand() * 5);
      z = 50 - (i / Math.max(1, Math.ceil(near * 0.55) - 1)) * 92 + (rand() - .5) * 5;
    } else {
      const a = ((i - Math.ceil(near * 0.55) + 0.5) / Math.floor(near * 0.45)) * TAU;
      // 避開正後方道場，讓薄霧停在演武場外圍竹林
      x = Math.cos(a) * 25;
      z = -72 + Math.sin(a) * 25;
      if (z < -86 && Math.abs(x) < 14) x = x < 0 ? -17 : 17;
    }
    centers.push(x, 1.0 + rand() * 0.9, z, 0);
    sizes.push(5 + rand() * 3, 1.2 + rand() * 0.8, rand() * 10, 0.12 + rand() * 0.08);
  }
  g.setAttribute('aCenter', new THREE.InstancedBufferAttribute(new Float32Array(centers), 4));
  g.setAttribute('aSize', new THREE.InstancedBufferAttribute(new Float32Array(sizes), 4));

  const m = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      uniform vec3 uBackdrop;
      uniform float uTime;
      attribute vec4 aCenter;
      attribute vec4 aSize;
      varying vec2 vUv;
      varying vec4 vMist;
      void main() {
        vec2 q = position.xy;
        vec3 right = normalize(vec3(viewMatrix[0][0], 0.0, viewMatrix[2][0]) + vec3(0.00001, 0.0, 0.0));
        vec3 c = aCenter.xyz + uBackdrop * aCenter.w;
        float drift = sin(uTime * 0.055 + aSize.z);
        c += vec3(drift * 3.0, sin(uTime * 0.08 + aSize.z) * 0.15, cos(uTime * 0.045 + aSize.z) * 2.0)
          * mix(0.45, 1.8, aCenter.w);
        vec3 p = c + right * q.x * aSize.x + vec3(0.0, q.y * aSize.y, 0.0);
        float d = length(p - cameraPosition);
        float fade = smoothstep(5.0, 16.0, d);
        vUv = q;
        vMist = vec4(aSize.z, aSize.w * fade, aCenter.w, d);
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: NOISE + /* glsl */ `
      uniform vec3 uFog;
      uniform float uTime;
      uniform float uLight;
      varying vec2 vUv;
      varying vec4 vMist;
      void main() {
        vec2 q = vUv;
        float n = baNoise(vec2(q.x * 2.6 + vMist.x - uTime * 0.035, q.y * 1.6 + vMist.x * 0.7));
        float n2 = baNoise(vec2(q.x * 6.0 - vMist.x - uTime * 0.055, q.y * 3.0 + 4.0));
        float body = 1.0 - dot(q, q);
        float a = smoothstep(0.0, 0.85, body) * smoothstep(0.18, 0.85, n * 0.7 + n2 * 0.3) * vMist.y;
        if (a < 0.003) discard;
        vec3 c = mix(uFog, vec3(0.65, 0.73, 0.68) * uLight, 0.35);
        gl_FragColor = vec4(c, a);
        ${OUTPUT}
      }
    `,
  });
  const mesh = new THREE.InstancedMesh(g, m, count);
  mesh.renderOrder = 3;
  return finish(mesh, 'floor010-valley-mist');
}

function buildFallenLeaves({ isPhone, snow, world }) {
  const rand = rng(10103);
  const road = isPhone ? 112 : 224;
  const arena = isPhone ? 28 : 56;
  const count = road + arena;
  const g = makeLeafGeometry();
  const m = new THREE.MeshLambertMaterial({
    color: 0xffffff,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -2,
  });
  const mesh = new THREE.InstancedMesh(g, m, count);
  const palette = (snow
    ? [0x81785c, 0x6e7254, 0x9a8b68, 0x596b4d]
    : [0x8b8146, 0x6f7d38, 0xa18b4e, 0x526f32, 0x78623b, 0x829047]
  ).map((c) => new THREE.Color(c));
  const dummy = new THREE.Object3D();

  let clusterX = 0;
  let clusterZ = 0;
  let clusterSide = 1;
  for (let i = 0; i < count; i++) {
    let x, z;
    if (i < road) {
      const per = 4;
      if (i % per === 0) {
        clusterSide = rand() < 0.5 ? -1 : 1;
        clusterZ = 57.5 - ((Math.floor(i / per) + rand()) / (road / per)) * 111;
        clusterX = 2.55 + rand() * 2.35;
      }
      z = clusterZ + (rand() - 0.5) * 1.25;
      x = clusterSide * THREE.MathUtils.clamp(clusterX + (rand() - 0.5) * 1.0, 2.15, 5.4);
    } else {
      // 演武場外圍，避開中央戰鬥區與後方道場
      const j = i - arena;
      // 使用完整圓周，但將道場前方的葉片移到兩側
      const full = (j + rand()) / arena * TAU;
      const r = 18.6 + rand() * 3.2;
      x = Math.cos(full) * r;
      z = -72 + Math.sin(full) * r;
      if (z < -84 && Math.abs(x) < 13) {
        x = (x < 0 ? -1 : 1) * (15 + rand() * 3);
        z = -72 - Math.sqrt(Math.max(0, 20.5 * 20.5 - x * x));
      }
    }
    const y = (world.heightAt ? world.heightAt(x, z) : 0) + 0.042 + (i % 3) * 0.001;
    const len = 0.30 + rand() * 0.25;
    dummy.position.set(x, y, z);
    dummy.rotation.set(0, rand() * TAU, 0);
    dummy.scale.set(len * (0.9 + rand() * 0.3), 1, len);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
    mesh.setColorAt(i, palette[Math.floor(rand() * palette.length)]);
  }
  mesh.instanceMatrix.needsUpdate = true;
  mesh.instanceColor.needsUpdate = true;
  mesh.receiveShadow = true;
  finish(mesh, 'floor010-fallen-bamboo-leaves');
  // finish() 會關閉陰影接收，落葉需要保留地面陰影
  mesh.receiveShadow = true;
  // 靜態落葉可使用實際包圍球做視錐剔除
  mesh.computeBoundingSphere();
  mesh.frustumCulled = true;
  return mesh;
}

function buildFallingLeaves({ isPhone, snow, uniforms }) {
  const rand = rng(10104);
  const count = isPhone ? 64 : 120;
  const g = makeLeafGeometry();
  const seeds = [];
  const colors = [];
  const palette = (snow
    ? [0x77765a, 0x647b5d, 0x918363, 0x566d48]
    : [0x668c38, 0x7d9841, 0xa09249, 0x4d7834, 0x8e7a3e, 0x96a34e]
  ).map((c) => new THREE.Color(c));
  for (let i = 0; i < count; i++) {
    seeds.push(rand(), rand(), rand(), rand());
    const c = palette[Math.floor(rand() * palette.length)];
    colors.push(c.r, c.g, c.b);
  }
  g.setAttribute('aSeed', new THREE.InstancedBufferAttribute(new Float32Array(seeds), 4));
  g.setAttribute('aLeafColor', new THREE.InstancedBufferAttribute(new Float32Array(colors), 3));

  const m = new THREE.ShaderMaterial({
    uniforms,
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      uniform float uTime;
      attribute vec4 aSeed;
      attribute vec3 aLeafColor;
      varying vec3 vLeafColor;
      varying float vFog;
      uniform vec4 uFogParams;

      float wrap(float v, float center, float size) {
        return center + mod(v - center + size * 0.5, size) - size * 0.5;
      }
      void main() {
        float phase = aSeed.w * 6.2831853;
        float speed = 0.35 + aSeed.x * 0.25;
        const float S = 30.0;
        const float H = 8.5;
        vec3 forward = -vec3(viewMatrix[0][2], 0.0, viewMatrix[2][2]);
        forward /= max(length(forward), 0.0001);
        vec3 center = cameraPosition + forward * 8.5;

        vec3 raw;
        raw.x = aSeed.x * S + uTime * 0.42 + sin(uTime * 0.85 + phase) * 0.65;
        raw.z = aSeed.z * S + uTime * 0.18 + cos(uTime * 0.67 + phase * 1.7) * 0.50;
        float cycle = fract(aSeed.y - uTime * speed / H);
        vec3 p = vec3(wrap(raw.x, center.x, S), 0.10 + cycle * H, wrap(raw.z, center.z, S));

        float yaw = phase + uTime * (0.45 + aSeed.z * 0.5);
        float tilt = 0.55 + sin(uTime * 1.45 + phase) * 0.85;
        float roll = sin(uTime * 1.1 + phase * 0.8) * 0.65;
        vec3 q = position * (0.28 + aSeed.w * 0.16);

        // 葉片先繞長軸翻轉，再俯仰、偏航
        q = vec3(q.x * cos(roll), q.x * sin(roll), q.z);
        q = vec3(q.x, q.y * cos(tilt) - q.z * sin(tilt), q.y * sin(tilt) + q.z * cos(tilt));
        q = vec3(q.x * cos(yaw) + q.z * sin(yaw), q.y, -q.x * sin(yaw) + q.z * cos(yaw));

        float d = length(p - cameraPosition);
        vec2 edge = abs(p.xz - center.xz);
        float fade = smoothstep(2.4, 4.2, d)
          * smoothstep(0.0, 0.06, cycle)
          * (1.0 - smoothstep(0.92, 1.0, cycle))
          * (1.0 - smoothstep(S * 0.42, S * 0.5, max(edge.x, edge.y)));
        p += q * fade;
        vLeafColor = aLeafColor * (0.78 + 0.22 * abs(cos(tilt)));
        vec4 mv = viewMatrix * vec4(p, 1.0);
        float fd = -mv.z * uFogParams.x;
        vFog = 1.0 - exp(-fd * fd);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uFog;
      uniform float uLight;
      varying vec3 vLeafColor;
      varying float vFog;
      void main() {
        vec3 c = vLeafColor * uLight;
        gl_FragColor = vec4(mix(c, uFog, vFog), 1.0);
        ${OUTPUT}
      }
    `,
  });
  const mesh = new THREE.InstancedMesh(g, m, count);
  return finish(mesh, 'floor010-falling-bamboo-leaves');
}

// 演武場依 floors/floor-010/boss.md 第 26、30 行：
// 直徑 42 m 的露天白砂圓場，場邊以竹繩圍界，繩外即竹林；
// 四角立四根朱紅鳥居柱，基座為鋼鐵鉚接。南北通道保留開口。
function enhanceArenaSand(world, snow) {
  const arena = world.root.getObjectByName('boss-sand-arena');
  if (!arena || !arena.material) throw new Error('[floor-010] boss-sand-arena material not found');
  const mat = arena.material;
  const previous = mat.onBeforeCompile;
  const previousKey = mat.customProgramCacheKey;
  const hadOwnKey = Object.prototype.hasOwnProperty.call(mat, 'customProgramCacheKey');
  const originalKey = hadOwnKey ? null : previousKey.call(mat);

  mat.onBeforeCompile = function (shader, renderer) {
    previous.call(this, shader, renderer);
    shader.vertexShader = 'varying vec3 vBaSand;\n' + shader.vertexShader.replace(
      '#include <project_vertex>',
      '#include <project_vertex>\nvBaSand = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    shader.fragmentShader = 'varying vec3 vBaSand;\n' + NOISE + shader.fragmentShader;
    shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>', /* glsl */ `
#include <color_fragment>
{
  vec2 sp = vec2(vBaSand.x, vBaSand.z + 72.0);
  float sr = length(sp);
  float broad = baNoise(sp * 0.16 + 7.1);
  float mid = baNoise(sp * 0.72 + 2.4);
  vec2 grainCell = floor(sp * 13.0);
  float grain = baNoise(sp * 9.0);
  // 遠距離降低細砂顆粒，避免閃爍
  float nearDetail = 1.0 - smoothstep(8.0, 32.0, distance(cameraPosition, vBaSand));
  vec3 c = diffuseColor.rgb;
  c *= 0.86 + broad * 0.19 + (mid - 0.5) * 0.13;
  c *= 1.0 + (grain - 0.5) * 0.16 * nearDetail;

  // 夯實白砂上的風吹紋，中央保持平緩以看清戰鬥提示
  float wind = sin(sp.y * 5.2 + sp.x * 1.3 + baNoise(sp * 0.35) * 5.0);
  float windMask = smoothstep(0.35, 0.75, baNoise(sp * vec2(0.22, 0.38) + 19.0));
  c *= 1.0 - (wind * 0.5 + 0.5) * 0.10 * windMask * (0.45 + 0.55 * nearDetail);

  // 風把竹葉吹成順風的堆積帶：外圈較密，場內留下較淡的斜向葉痕
  vec2 windUv = vec2(sp.x * 0.82 + sp.y * 0.34, sp.y * 0.82 - sp.x * 0.34);
  float driftBand = baNoise(windUv * vec2(0.42, 0.11) + 8.4);
  float driftFine = baNoise(windUv * vec2(1.6, 0.38) + 2.2);
  float edgeDrift = smoothstep(8.0, 19.5, sr);
  float drift = smoothstep(0.52, 0.78, driftBand * 0.72 + driftFine * 0.28);
  vec3 leafDrift = ${snow ? 'vec3(0.46, 0.48, 0.36)' : 'vec3(0.40, 0.44, 0.18)'};
  c = mix(c, leafDrift, drift * (0.38 + 0.50 * edgeDrift));

  // 足跡：外圈較清楚，往場內逐漸變淡，保留白砂讀砂的線索
  {
    float ang = atan(sp.y, sp.x);
    float track = ang * 7.4;
    float id = floor(track);
    float side = mod(id, 2.0) < 0.5 ? -1.0 : 1.0;
    float pathR = 12.5 + 5.2 * baNoise(vec2(ang * 1.7, 3.1));
    vec2 fp = vec2((fract(track) - 0.5) * max(sr, 1.0) / 7.4, sr - pathR + side * 0.22);
    float printMask = 1.0 - smoothstep(0.42, 1.0, length(fp / vec2(0.22, 0.11)));
    float fadeIn = smoothstep(6.5, 11.0, sr) * (1.0 - smoothstep(20.2, 21.0, sr));
    float broken = smoothstep(0.28, 0.62, baNoise(sp * 0.22 + 17.0));
    c *= 1.0 - printMask * fadeIn * broken * 0.42;
  }

  // 讀砂追斬留下的淡刀痕：外圈與中圈的弧線與短直線
  {
    float ang = atan(sp.y, sp.x);
    float arcA = abs(sr - (15.4 + 1.1 * sin(ang * 2.0 + 0.6)));
    float arcB = abs(sr - (11.2 + 0.8 * sin(ang * 3.0 - 1.2)));
    float slashArc = (1.0 - smoothstep(0.035, 0.11, arcA)) * smoothstep(-0.2, 0.55, sin(ang * 1.5 + 0.4));
    slashArc += (1.0 - smoothstep(0.03, 0.09, arcB)) * smoothstep(0.1, 0.7, cos(ang * 2.0 - 0.8)) * 0.75;
    vec2 q = vec2(sp.x * 0.92 - sp.y * 0.38, sp.x * 0.38 + sp.y * 0.92);
    float line = abs(q.y - 2.4 * sin(q.x * 0.18) - 1.6);
    float slashLine = (1.0 - smoothstep(0.025, 0.08, line)) * smoothstep(4.0, 8.0, sr) * (1.0 - smoothstep(18.5, 20.5, sr));
    c *= 1.0 - (slashArc * 0.28 + slashLine * 0.22);
  }

  // 外圈殘留的練習足跡與拖痕；中央戰鬥區不加入固定足跡
  if (sr > 17.0 && sr < 20.8) {
    float ang = atan(sp.y, sp.x);
    float track = ang * 9.0;
    float id = floor(track);
    float side = mod(id, 2.0) < 0.5 ? -1.0 : 1.0;
    float tr = 18.3 + 0.65 * sin(ang * 3.0 + 1.0) + side * 0.19;
    vec2 fp = vec2((fract(track) - 0.5) * sr / 9.0, sr - tr);
    float printMask = 1.0 - smoothstep(0.55, 1.0, length(fp / vec2(0.20, 0.10)));
    float broken = smoothstep(0.36, 0.62, baNoise(sp * 0.28 + 31.0));
    float drag = 1.0 - smoothstep(0.025, 0.10, abs(sr - 19.5 - 0.35 * sin(ang * 5.0)));
    c *= 1.0 - (printMask * 0.20 + drag * 0.08) * broken;
  }

  // 繩界內側被風帶入的少量竹林腐殖土
  float rim = smoothstep(19.0, 21.0, sr + (mid - 0.5) * 1.5);
  vec3 earth = ${snow ? 'vec3(0.62, 0.67, 0.66)' : 'vec3(0.20, 0.22, 0.12)'};
  c = mix(c, earth, rim * (0.28 + 0.30 * broad));
  diffuseColor.rgb = mix(diffuseColor.rgb, c, ${snow ? '0.55' : '1.0'});
}
`);
  };
  mat.customProgramCacheKey = function () {
    const key = hadOwnKey ? previousKey.call(this) : originalKey;
    return key + '|floor010-arena-sand-v2-' + (snow ? 'snow' : 'clear');
  };
  mat.needsUpdate = true;
}

function buildArenaBoundary({ isPhone, snow }) {
  const rand = rng(10105);
  const positions = [];
  const colors = [];
  const colorCache = new Map();
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const polar = (r, a, y = 0) => V(Math.cos(a) * r, y, -72 + Math.sin(a) * r);
  const col = (hex) => {
    if (!colorCache.has(hex)) colorCache.set(hex, new THREE.Color(hex));
    return colorCache.get(hex);
  };
  const tri = (a, b, c, hex) => {
    const k = col(hex);
    positions.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
    for (let i = 0; i < 3; i++) colors.push(k.r, k.g, k.b);
  };
  const quad = (a, b, c, d, hex) => {
    tri(a, b, c, hex);
    tri(a, c, d, hex);
  };

  // 上視地面三角形，確保法線朝上
  const groundTri = (a, b, c, hex) => {
    const n = new THREE.Vector3().subVectors(b, a).cross(new THREE.Vector3().subVectors(c, a));
    if (n.y >= 0) tri(a, b, c, hex);
    else tri(a, c, b, hex);
  };

  function basis(axis) {
    const ref = Math.abs(axis.y) < 0.95 ? V(0, 1, 0) : V(1, 0, 0);
    const u = new THREE.Vector3().crossVectors(axis, ref).normalize();
    const v = new THREE.Vector3().crossVectors(axis, u).normalize();
    return [u, v];
  }

  function tube(a, b, r0, r1, sides, hex, cap = false) {
    const axis = new THREE.Vector3().subVectors(b, a).normalize();
    const [u, v] = basis(axis);
    const ring = (center, r, i) => {
      const t = (i / sides) * TAU;
      return center.clone().addScaledVector(u, Math.cos(t) * r).addScaledVector(v, Math.sin(t) * r);
    };
    for (let i = 0; i < sides; i++) {
      const p0 = ring(a, r0, i), p1 = ring(a, r0, i + 1);
      const p2 = ring(b, r1, i + 1), p3 = ring(b, r1, i);
      // u × v = axis，因此 p0 -> p1 為繞 axis 正轉
      quad(p0, p1, p2, p3, hex);
      if (cap) tri(b, p3, p2, hex);
    }
  }

  // 有固定朝向的方柱／鋼板，省略貼地或被遮住的底面
  function block(center, sx, sy, sz, yaw, hex, bottom = false) {
    const c = Math.cos(yaw), s = Math.sin(yaw);
    const p = (x, y, z) => V(
      center.x + x * c + z * s,
      center.y + y,
      center.z - x * s + z * c,
    );
    const x0 = -sx / 2, x1 = sx / 2, y0 = -sy / 2, y1 = sy / 2, z0 = -sz / 2, z1 = sz / 2;
    quad(p(x0,y0,z1), p(x1,y0,z1), p(x1,y1,z1), p(x0,y1,z1), hex);
    quad(p(x1,y0,z0), p(x0,y0,z0), p(x0,y1,z0), p(x1,y1,z0), hex);
    quad(p(x1,y0,z1), p(x1,y0,z0), p(x1,y1,z0), p(x1,y1,z1), hex);
    quad(p(x0,y0,z0), p(x0,y0,z1), p(x0,y1,z1), p(x0,y1,z0), hex);
    quad(p(x0,y1,z1), p(x1,y1,z1), p(x1,y1,z0), p(x0,y1,z0), hex);
    if (bottom) quad(p(x0,y0,z0), p(x1,y0,z0), p(x1,y0,z1), p(x0,y0,z1), hex);
  }

  function leaf(center, angle, length, width, rise, hex) {
    const dx = Math.cos(angle), dz = Math.sin(angle);
    const a = V(center.x - dx * length * 0.5, center.y, center.z - dz * length * 0.5);
    const b = V(center.x + dx * length * 0.5, center.y + rise, center.z + dz * length * 0.5);
    const l = V(center.x - dz * width * 0.5, center.y + rise * 0.4, center.z + dx * width * 0.5);
    const r = V(center.x + dz * width * 0.5, center.y + rise * 0.4, center.z - dx * width * 0.5);
    groundTri(a, l, b, hex);
    groundTri(a, b, r, hex);
  }

  const R = 21.0;

  // 四根朱紅鳥居柱：置於圓場四個對角，柱後保留空間
  for (const deg of [-135, -45, 45, 135]) {
    const a = THREE.MathUtils.degToRad(deg);
    const p = polar(14.8, a);
    // 讓鋼座的一面朝向場地中央
    const inward = V(-Math.cos(a), 0, -Math.sin(a));
    const yaw = Math.atan2(inward.x, inward.z);
    const at = (x, y, z) => V(
      p.x + x * Math.cos(yaw) + z * Math.sin(yaw),
      y,
      p.z - x * Math.sin(yaw) + z * Math.cos(yaw),
    );
    const sides = 8;
    block(at(0, 0.10, 0), 1.85, 0.20, 1.85, yaw, 0x2e3436);
    block(at(0, 0.62, 0), 1.48, 0.86, 1.48, yaw, 0x454c4e);
    block(at(0, 1.12, 0), 1.66, 0.16, 1.66, yaw, 0x2a3032);
    tube(at(0, 1.18, 0), at(0, 5.85, 0), 0.52, 0.44, sides, 0xc23b24, false);
    tube(at(0, 5.15, 0), at(0, 5.38, 0), 0.50, 0.50, sides, 0x2d302e, false);
    block(at(0, 5.98, 0), 1.42, 0.22, 1.22, yaw, 0x302e2b, true);
    block(at(0, 6.18, 0), 1.78, 0.18, 1.28, yaw, snow ? 0xcdd6d4 : 0x262827, true);
    block(at(0, 6.34, 0), 1.28, 0.12, 0.96, yaw, 0x3a2a24, true);

    // 鋼座四面的外露鉚釘
    for (let face = 0; face < 4; face++) {
      const fa = yaw + face * Math.PI / 2;
      const normal = V(Math.sin(fa), 0, Math.cos(fa));
      const tangent = V(Math.cos(fa), 0, -Math.sin(fa));
      const rivets = isPhone
        ? [[-0.42, 0.62], [0.42, 0.62]]
        : [[-0.46, 0.40], [0.46, 0.40], [-0.46, 0.86], [0.46, 0.86]];
      for (const [tx, y] of rivets) {
        const c = V(p.x, y, p.z).addScaledVector(normal, 0.75).addScaledVector(tangent, tx);
        const tip = c.clone().addScaledVector(normal, 0.065);
        const q0 = c.clone().addScaledVector(tangent, -0.055);
        const q1 = c.clone().add(V(0, 0.055, 0));
        const q2 = c.clone().addScaledVector(tangent, 0.055);
        const q3 = c.clone().add(V(0, -0.055, 0));
        const pts = [q0, q1, q2, q3];
        for (let k = 0; k < 4; k++) {
          let u = pts[k], v = pts[(k + 1) % 4];
          const n = new THREE.Vector3().subVectors(v, u).cross(new THREE.Vector3().subVectors(tip, u));
          if (n.dot(normal) < 0) [u, v] = [v, u];
          tri(u, v, tip, 0x92999a);
        }
      }
    }
  }

  // 竹樁與雙股下垂竹繩；東、西兩段在南北入口斷開
  const segments = isPhone ? 12 : 15;
  const arcs = [
    [-72, 76],
    [104, 252],
  ];
  for (const [startDeg, endDeg] of arcs) {
    let prev = null;
    for (let i = 0; i <= segments; i++) {
      const t = i / segments;
      const a = THREE.MathUtils.degToRad(startDeg + (endDeg - startDeg) * t);
      const p = polar(R, a);
      const entrancePost = i === 0 || i === segments;
      const h = entrancePost ? 1.35 : 1.12 + rand() * 0.13;
      tube(p, V(p.x, h, p.z), 0.075, 0.065, isPhone ? 3 : 4,
        rand() < 0.5 ? 0x8b7845 : 0x756c3c, true);
      if (prev) {
        const ropes = isPhone ? [0.91] : [0.91, 0.48];
        for (const y of ropes) {
          const steps = isPhone ? 2 : 2;
          let last = V(prev.x, y, prev.z);
          for (let k = 1; k <= steps; k++) {
            const f = k / steps;
            const next = prev.clone().lerp(p, f);
            next.y = y - Math.sin(f * Math.PI) * 0.15;
            // 雙面材質下以交叉窄帶構成繩索，保留上下視角的厚度
            const w = y > 0.7 ? 0.050 : 0.036;
            const horizontal = V(-(next.z - last.z), 0, next.x - last.x).normalize().multiplyScalar(w);
            const vertical = V(0, w, 0);
            const ropeColor = k % 2 ? 0xc2a66d : 0xb39962;
            quad(last.clone().sub(vertical), next.clone().sub(vertical),
                 next.clone().add(vertical), last.clone().add(vertical), ropeColor);
            if (y > 0.7) {
              quad(last.clone().sub(horizontal), next.clone().sub(horizontal),
                   next.clone().add(horizontal), last.clone().add(horizontal), ropeColor);
            }
            last = next;
          }
        }
      }
      prev = p;
    }
  }

  // 繩外的竹林腐殖土，南北石板參道保持原樣
  const groundSegments = isPhone ? 32 : 48;
  const soil = snow
    ? [0xc5d0cd, 0xd0dad6, 0xbcc9c3]
    : [0x4b4b2d, 0x46552c, 0x50502f, 0x3d4d29, 0x565033];
  for (let i = 0; i < groundSegments; i++) {
    const a0 = i / groundSegments * TAU;
    const a1 = (i + 1) / groundSegments * TAU;
    const mid = (a0 + a1) / 2;
    const m = polar(R, mid);
    if (Math.abs(m.x) < 4.5) continue;
    // 避開北側既有道場
    if (m.z < -82 && Math.abs(m.x) < 10) continue;
    const inner0 = 20.82 + 0.10 * Math.sin(a0 * 7);
    const inner1 = 20.82 + 0.10 * Math.sin(a1 * 7);
    const outer0 = 23.1 + 0.45 * Math.sin(a0 * 5 + 1);
    const outer1 = 23.1 + 0.45 * Math.sin(a1 * 5 + 1);
    const p0 = polar(inner0, a0, 0.031);
    const p1 = polar(inner1, a1, 0.031);
    const p2 = polar(outer1, a1, 0.012);
    const p3 = polar(outer0, a0, 0.012);
    const c = soil[Math.floor(rand() * soil.length)];
    groundTri(p0, p1, p2, c);
    groundTri(p0, p2, p3, c);
  }

  // 繩外近緣竹林：以單株等距排列取代雙株竹叢，竹冠不伸入場地上空
  const edgeBambooN = isPhone ? 21 : 31;
  const greens = snow
    ? [0x829c87, 0x718d7b, 0x9baf9e]
    : [0x376c30, 0x477d35, 0x588b3c, 0x2d5c2d, 0x6b9543];
  const culms = [0x527d36, 0x648c3d, 0x466f31, 0x759448];
  const bambooRand = rng(10106);
  // 保留後續地面落葉堆與落葉使用的原始亂數序列。
  {
    const oldGroups = isPhone ? 16 : 24;
    for (let i = 0; i < oldGroups; i++) {
      const ca = (i + 0.2 + rand() * 0.6) / oldGroups * TAU;
      const check = polar(21.9, ca);
      if (Math.abs(check.x) < 5.2) continue;
      if (check.z < -80 && Math.abs(check.x) < 10.5) continue;
      for (let k = 0; k < 2 * 27; k++) rand();
    }
  }
  for (let i = 0; i < edgeBambooN; i++) {
    const ca = (i + 0.5) / edgeBambooN * TAU;
    const check = polar(21.9, ca);
    if (Math.abs(check.x) < 5.2) continue;
    if (check.z < -80 && Math.abs(check.x) < 10.5) continue;

    {
      const j = i % 2;
      const a = ca + (bambooRand() - 0.5) * 0.16 / edgeBambooN * TAU;
      const r = 22.1 + (i % 2) * 0.65 + bambooRand() * 0.15;
      const p = polar(r, a);
      // 鳥居柱已移入場內，繩外竹林不再為舊柱位留空

      const h = j === 0 ? 3.0 + bambooRand() * 2.6 : 1.6 + bambooRand() * 2.2;
      const radial = V(Math.cos(a), 0, Math.sin(a));
      const top = p.clone().addScaledVector(radial, 0.20 + bambooRand() * 0.35);
      top.y = h;
      const thick = 0.055 + bambooRand() * 0.045;
      tube(p, top, thick, thick * 0.62, 3, culms[Math.floor(bambooRand() * culms.length)], false);

      const sprays = 3;
      for (let k = 0; k < sprays; k++) {
        const f = 0.30 + 0.70 * ((k + bambooRand() * 0.5) / sprays);
        const origin = p.clone().lerp(top, f);
        const side = (k + j) % 2 ? 1 : -1;
        const tangent = V(-Math.sin(a) * side, 0, Math.cos(a) * side);
        for (let q = 0; q < 3; q++) {
          const len = 0.55 + bambooRand() * 0.40;
          const dir = tangent.clone().multiplyScalar(0.85)
            .addScaledVector(radial, 0.25 + q * 0.12)
            .add(V(0, 0.35 - q * 0.48, 0)).normalize();
          const end = origin.clone().addScaledVector(dir, len);
          const mid = origin.clone().lerp(end, 0.48);
          const width = V(-Math.sin(a) * 0.025, 0.105, Math.cos(a) * 0.025)
            .addScaledVector(radial, 0.045);
          const sideA = mid.clone().add(width);
          const sideB = mid.clone().sub(width);
          const green = greens[Math.floor(bambooRand() * greens.length)];
          tri(origin, sideA, end, green);
          tri(origin, end, sideB, green);
        }
      }
    }
  }

  // 繩外竹林下層：竹筍與腐殖落葉堆
  const underN = isPhone ? 18 : 28;
  for (let i = 0; i < underN; i++) {
    const a = (i + rand() * 0.7) / underN * TAU;
    const r = 22.0 + rand() * 5.2;
    const p = polar(r, a);
    if (Math.abs(p.x) < 4.6) continue;
    if (p.z < -76 && Math.abs(p.x) < 9.6) continue;
    const radial = V(Math.cos(a), 0, Math.sin(a));

    const moundR = 0.7 + rand() * 0.8;
    const moundH = 0.10 + rand() * 0.10;
    const segs = isPhone ? 5 : 6;
    const top = V(p.x, moundH, p.z);
    for (let k = 0; k < segs; k++) {
      const t0 = k / segs * TAU, t1 = (k + 1) / segs * TAU;
      const q0 = V(p.x + Math.cos(t0) * moundR, 0.02, p.z + Math.sin(t0) * moundR * 0.75);
      const q1 = V(p.x + Math.cos(t1) * moundR, 0.02, p.z + Math.sin(t1) * moundR * 0.75);
      groundTri(top, q0, q1, snow ? 0xb7c2b4 : (k % 2 ? 0x3e3a24 : 0x4a4328));
    }

    for (let k = 0; k < (isPhone ? 2 : 3) * 12; k++) rand();

    if (i % 2 === 0) {
      const sp = p.clone().addScaledVector(radial, 0.55);
      const h = 0.38 + rand() * 0.42;
      tube(V(sp.x, 0.01, sp.z), V(sp.x, h, sp.z), 0.11, 0.035, isPhone ? 4 : 5, snow ? 0xc5c2a4 : 0xb7a56a, true);
      tube(V(sp.x, h * 0.45, sp.z), V(sp.x, h * 0.62, sp.z), 0.12, 0.10, 4, 0x6e6238, false);
    }
  }

  // 低矮竹幹沿場外平均排列，分散原本集中在每個落葉堆上的竹叢。
  const lowN = isPhone ? 23 : 54;
  for (let i = 0; i < lowN; i++) {
    const a = (i + 0.5) / lowN * TAU;
    const r = 22.2 + ((i * 2) % 3) * 1.85 + bambooRand() * 0.35;
    const p = polar(r, a);
    if (Math.abs(p.x) < 4.6) continue;
    if (p.z < -76 && Math.abs(p.x) < 9.6) continue;
    const radial = V(Math.cos(a), 0, Math.sin(a));
    {
      const j = i;
      const base = p.clone().add(V((bambooRand() - 0.5) * 0.3, 0, (bambooRand() - 0.5) * 0.3));
      const h = 0.7 + bambooRand() * 1.1;
      const tip = base.clone().addScaledVector(radial, 0.15).add(V(0, h, 0));
      tube(base, tip, 0.035, 0.02, 3, 0x4d7432, false);
      for (let q = 0; q < 3; q++) {
        const origin = base.clone().lerp(tip, 0.35 + q * 0.22);
        const side = q % 2 ? 1 : -1;
        const dir = V(-Math.sin(a) * side, 0.15 - q * 0.12, Math.cos(a) * side).normalize();
        const end = origin.clone().addScaledVector(dir, 0.45 + bambooRand() * 0.35);
        const mid = origin.clone().lerp(end, 0.5);
        const w = V(0.04, 0.07, 0.02);
        tri(origin, mid.clone().add(w), end, greens[Math.floor(bambooRand() * greens.length)]);
        tri(origin, end, mid.clone().sub(w), greens[Math.floor(bambooRand() * greens.length)]);
      }
    }
  }

  // 場緣與繩外的順風竹葉落葉，不進入半徑 17 m 的中央戰鬥區
  const litter = isPhone ? 150 : 260;
  const litterColors = snow
    ? [0x81785c, 0x6e7254, 0x9a8b68]
    : [0x827b3e, 0x657535, 0xa18b4e, 0x526b30, 0x78623b, 0x8d8b49];
  for (let i = 0; i < litter; i++) {
    const a = rand() * TAU;
    const r = i % 4 === 0 ? 9.5 + rand() * 6.5 : i % 3 === 0 ? 16.0 + rand() * 3.2 : 19.2 + rand() * 3.4;
    const p = polar(r, a, 0.047 + (i % 3) * 0.001);
    if (Math.abs(p.x) < 4.0) continue;
    if (p.z < -80 && Math.abs(p.x) < 10.5) continue;
    const angle = -Math.PI / 2 + (rand() - 0.5) * 1.5;
    leaf(p, angle, 0.55 + rand() * 0.45, 0.13 + rand() * 0.08, 0,
      litterColors[Math.floor(rand() * litterColors.length)]);
  }

  // 鏡頭前方的近景白砂也補上順風落葉，避免前景仍是一片空白
  const nearN = isPhone ? 28 : 48;
  for (let i = 0; i < nearN; i++) {
    const x = (rand() - 0.5) * 28;
    const z = -54.5 - rand() * 8.5;
    if (Math.hypot(x, z + 72) > 20.2) continue;
    const angle = -0.4 + (rand() - 0.5) * 1.1;
    leaf(V(x, 0.048, z), angle, 0.48 + rand() * 0.42, 0.11 + rand() * 0.07, 0,
      litterColors[Math.floor(rand() * litterColors.length)]);
  }

  // 白砂上的順風落葉堆積：沿斜向風帶成簇，外圈較密，中央只留稀疏葉痕
  const drifts = isPhone ? 16 : 26;
  for (let d = 0; d < drifts; d++) {
    const band = (d / drifts) * 2 - 1;
    const cx = band * 16 + (rand() - 0.5) * 2.2;
    const cz = -72 + band * 5.5 + (rand() - 0.5) * 3.5;
    const dist = Math.hypot(cx, cz + 72);
    if (dist > 20.2) continue;
    const n = dist < 8 ? (isPhone ? 3 : 5) : dist < 15 ? (isPhone ? 6 : 9) : (isPhone ? 8 : 13);
    for (let k = 0; k < n; k++) {
      const x = cx + (rand() - 0.5) * 3.4;
      const z = cz + (rand() - 0.5) * 1.3;
      if (Math.hypot(x, z + 72) > 20.4) continue;
      if (z < -80 && Math.abs(x) < 9) continue;
      const angle = -0.35 + (rand() - 0.5) * 0.9;
      leaf(V(x, 0.046, z), angle, 0.42 + rand() * 0.38, 0.10 + rand() * 0.06, 0,
        litterColors[Math.floor(rand() * litterColors.length)]);
    }
  }

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  g.computeVertexNormals();
  g.computeBoundingSphere();
  // 合併為單一網格；雙面材質讓薄竹葉從各方向都可見
  const m = new THREE.MeshLambertMaterial({ color: 0xffffff, vertexColors: true, side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(g, m);
  mesh.receiveShadow = true;
  finish(mesh, 'floor010-arena-lore-boundary');
  mesh.receiveShadow = true;
  mesh.frustumCulled = true;
  return mesh;
}


function buildArenaWindLeaves({ isPhone, snow, uniforms }) {
  const rand = rng(10106);
  const count = isPhone ? 46 : 78;
  const g = makeLeafGeometry();
  const seeds = [];
  const colors = [];
  const palette = (snow
    ? [0x77765a, 0x647b5d, 0x918363]
    : [0x6d8f38, 0x8a9a42, 0xa08c48, 0x547832, 0x917c40]
  ).map((c) => new THREE.Color(c));
  for (let i = 0; i < count; i++) {
    seeds.push(rand(), rand(), rand(), rand());
    const c = palette[Math.floor(rand() * palette.length)];
    colors.push(c.r, c.g, c.b);
  }
  g.setAttribute('aSeed', new THREE.InstancedBufferAttribute(new Float32Array(seeds), 4));
  g.setAttribute('aLeafColor', new THREE.InstancedBufferAttribute(new Float32Array(colors), 3));
  const m = new THREE.ShaderMaterial({
    uniforms,
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      uniform float uTime;
      attribute vec4 aSeed;
      attribute vec3 aLeafColor;
      varying vec3 vLeafColor;
      varying float vFog;
      uniform vec4 uFogParams;
      void main() {
        float phase = aSeed.w * 6.2831853;
        float ang = aSeed.x * 6.2831853;
        float rad = 4.0 + aSeed.z * 16.5;
        float travel = uTime * (0.55 + aSeed.y * 0.45);
        vec3 p;
        p.x = cos(ang) * rad + sin(travel * 0.35 + phase) * 1.4 + mod(travel * 1.6 + aSeed.y * 18.0, 28.0) - 14.0;
        p.z = -72.0 + sin(ang) * rad * 0.92 + cos(travel * 0.28 + phase) * 1.1;
        float cycle = fract(aSeed.y + travel * 0.08);
        p.y = 0.35 + (1.0 - cycle) * (1.6 + aSeed.x * 3.4);
        float yaw = phase + uTime * 0.8;
        float tilt = 0.7 + sin(uTime * 1.6 + phase) * 0.7;
        vec3 q = position * (0.34 + aSeed.w * 0.18);
        q = vec3(q.x, q.y * cos(tilt) - q.z * sin(tilt), q.y * sin(tilt) + q.z * cos(tilt));
        q = vec3(q.x * cos(yaw) + q.z * sin(yaw), q.y, -q.x * sin(yaw) + q.z * cos(yaw));
        p += q;
        vLeafColor = aLeafColor;
        vec4 mv = viewMatrix * vec4(p, 1.0);
        float fd = -mv.z * uFogParams.x;
        vFog = 1.0 - exp(-fd * fd);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uFog;
      uniform float uLight;
      varying vec3 vLeafColor;
      varying float vFog;
      void main() {
        gl_FragColor = vec4(mix(vLeafColor * uLight, uFog, vFog), 1.0);
        ${OUTPUT}
      }
    `,
  });
  const mesh = new THREE.InstancedMesh(g, m, count);
  return finish(mesh, 'floor010-arena-wind-leaves');
}

function buildArenaGroundMist({ isPhone, uniforms }) {
  const rand = rng(10107);
  const count = isPhone ? 8 : 14;
  const g = new THREE.PlaneGeometry(2, 2);
  const centers = [];
  const sizes = [];
  for (let i = 0; i < count; i++) {
    const a = (i + 0.35) / count * TAU;
    const r = 18.5 + rand() * 6.5;
    let x = Math.cos(a) * r;
    let z = -72 + Math.sin(a) * r;
    if (z < -84 && Math.abs(x) < 10) x = x < 0 ? -14 : 14;
    centers.push(x, 0.55 + rand() * 0.45, z, 0);
    sizes.push(4.2 + rand() * 2.4, 0.55 + rand() * 0.35, rand() * 8, 0.16 + rand() * 0.08);
  }
  g.setAttribute('aCenter', new THREE.InstancedBufferAttribute(new Float32Array(centers), 4));
  g.setAttribute('aSize', new THREE.InstancedBufferAttribute(new Float32Array(sizes), 4));
  const m = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      uniform float uTime;
      attribute vec4 aCenter;
      attribute vec4 aSize;
      varying vec2 vUv;
      varying vec4 vMist;
      void main() {
        vec2 q = position.xy;
        vec3 right = normalize(vec3(viewMatrix[0][0], 0.0, viewMatrix[2][0]) + vec3(0.00001, 0.0, 0.0));
        vec3 c = aCenter.xyz;
        c.x += sin(uTime * 0.07 + aSize.z) * 0.8;
        c.z += cos(uTime * 0.05 + aSize.z) * 0.6;
        vec3 p = c + right * q.x * aSize.x + vec3(0.0, q.y * aSize.y, 0.0);
        vUv = q;
        vMist = vec4(aSize.z, aSize.w, 0.0, 0.0);
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: NOISE + /* glsl */ `
      uniform vec3 uFog;
      uniform float uTime;
      uniform float uLight;
      varying vec2 vUv;
      varying vec4 vMist;
      void main() {
        vec2 q = vUv;
        float n = baNoise(vec2(q.x * 2.2 + vMist.x - uTime * 0.03, q.y * 1.4 + vMist.x));
        float body = 1.0 - dot(q * vec2(0.85, 1.15), q * vec2(0.85, 1.15));
        float a = smoothstep(0.0, 0.9, body) * smoothstep(0.2, 0.8, n) * vMist.y;
        if (a < 0.004) discard;
        vec3 c = mix(uFog, vec3(0.70, 0.76, 0.70) * uLight, 0.28);
        gl_FragColor = vec4(c, a);
        ${OUTPUT}
      }
    `,
  });
  const mesh = new THREE.InstancedMesh(g, m, count);
  mesh.renderOrder = 2;
  return finish(mesh, 'floor010-arena-ground-mist');
}

export function createBambooAtmosphere({ scene, camera, world, isPhone = false, snow = false }) {
  const group = new THREE.Group();
  group.name = 'floor010-bamboo-atmosphere';
  const uniforms = {
    uTime: { value: 0 },
    uBackdrop: { value: new THREE.Vector3() },
    uFog: { value: new THREE.Color(0x6e8f80) },
    uFogParams: { value: new THREE.Vector4(0.0068, 0, 0, 0) },
    uLight: { value: 1 },
  };

  group.add(
    buildMountains({ isPhone, snow, uniforms }),
    buildMist({ isPhone, uniforms }),
    buildFallenLeaves({ isPhone, snow, world }),
    buildFallingLeaves({ isPhone, snow, uniforms }),
  );
  const arenaBoundary = buildArenaBoundary({ isPhone, snow });
  const arenaWindLeaves = buildArenaWindLeaves({ isPhone, snow, uniforms });
  const arenaGroundMist = buildArenaGroundMist({ isPhone, uniforms });
  group.add(arenaBoundary, arenaWindLeaves, arenaGroundMist);
  enhanceArenaSand(world, snow);
  scene.add(group);

  const path = world.root.getObjectByName('main-stone-path');
  if (!path || !path.material) throw new Error('[floor-010] main-stone-path material not found');
  enhancePaving(path.material, snow);

  const skyHorizon = new THREE.Color();
  function update(dt = 0, paused = false) {
    if (!paused) uniforms.uTime.value += Math.max(0, dt);
    // 城鎮與參道前段距離演武場較遠，隱藏此區域的細節以節省繪製
    const arenaNear = Math.hypot(camera.position.x, camera.position.z + 72) < 75;
    arenaBoundary.visible = arenaNear;
    arenaWindLeaves.visible = arenaNear;
    arenaGroundMist.visible = arenaNear;
    // 遠山隨視點移動，保留少量視差，確保各區都能看到完整山稜
    uniforms.uBackdrop.value.set(
      camera.position.x * 0.92,
      0,
      -18 + (camera.position.z + 18) * 0.92,
    );
    if (scene.fog) {
      const f = scene.fog.color;
      const lum = f.r * 0.2126 + f.g * 0.7152 + f.b * 0.0722;
      const light = THREE.MathUtils.clamp(0.30 + lum * 2.6, 0.30, 1.0);
      uniforms.uLight.value = light;
      skyHorizon.setRGB(snow ? 0.48 : 0.43, snow ? 0.56 : 0.53, snow ? 0.61 : 0.47);
      skyHorizon.multiplyScalar(light);
      uniforms.uFog.value.copy(f).lerp(skyHorizon, 0.48);
      uniforms.uFogParams.value.x = scene.fog.density ?? 0.0068;
    }
  }

  update(0);

  return {
    group,
    update,
    dispose() {
      scene.remove(group);
      group.traverse((o) => {
        if (o.isMesh) {
          o.geometry.dispose();
          o.material.dispose();
          if (o.isInstancedMesh) o.dispose();
        }
      });
    },
  };
}
