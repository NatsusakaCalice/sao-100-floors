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
  scene.add(group);

  const path = world.root.getObjectByName('main-stone-path');
  if (!path || !path.material) throw new Error('[floor-010] main-stone-path material not found');
  enhancePaving(path.material, snow);

  const skyHorizon = new THREE.Color();
  function update(dt = 0, paused = false) {
    if (!paused) uniforms.uTime.value += Math.max(0, dt);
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
