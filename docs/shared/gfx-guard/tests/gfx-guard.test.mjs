import assert from 'node:assert/strict';
import test from 'node:test';
import { createGfxGuard, detectHardwareTier, disposeObjectSubtree, FLOOR_GFX_DISPOSE_EVENT } from '../gfx-guard.js';

function resource(tags = {}) {
  return { disposals: 0, dispose() { this.disposals++; }, ...tags };
}

function group(...children) {
  const root = { children, remove(child) { children.splice(children.indexOf(child), 1); child.parent = null; } };
  for (const child of children) Object.assign(child, { parent: root, isObject3D: true });
  return root;
}

test('換區時清理材質陣列、循環 uniforms，保留下一區和明確保護的資源', () => {
  const shared = resource({ isTexture: true });
  const persistent = resource({ isTexture: true, userData: { persistent: true } });
  const unique = resource({ isTexture: true });
  const geometry = resource({ isBufferGeometry: true });
  const uniforms = { surfaces: { value: [shared, { albedo: unique }] } };
  uniforms.loop = uniforms;
  const material = resource({ isMaterial: true, map: persistent, uniforms });
  const second = resource({ isMaterial: true, map: unique });
  const old = group({ geometry, material: [material, second] }, { geometry, material });
  const next = group({ material: resource({ isMaterial: true, map: shared }) });
  const scene = group(old, next);
  const gfx = createGfxGuard({ scene });
  assert.deepEqual(gfx.disposeSubtree(old), { geometries: 1, materials: 2, textures: 1, targets: 0, other: 0, bitmaps: 0 });
  assert.deepEqual(scene.children, [next]);
  assert.equal(old.parent, null);
  assert.equal(unique.disposals, 1);
  assert.equal(shared.disposals, 0);
  assert.equal(persistent.disposals, 0);
  gfx.destroy();
  assert.equal(shared.disposals, 1);
});

test('RenderTarget 與骨架由資源所有者釋放，共用 attachments 不會隨舊區被銷毀', () => {
  const color = resource({ isTexture: true, isRenderTargetTexture: true });
  const depth = resource({ isTexture: true });
  const bone = resource({ isTexture: true });
  const material = resource({ isMaterial: true, map: depth, uniforms: { bone: { value: bone } } });
  const target = resource({ isWebGLRenderTarget: true, texture: color, depthTexture: depth });
  const skeleton = resource({ boneTexture: bone, dispose() { this.disposals++; bone.dispose(); } });
  const old = group({ material, skeleton, shadow: { map: target } });
  const next = group({ material: resource({ isMaterial: true, map: color }) });
  const stats = disposeObjectSubtree(old, { liveRoots: [next] });
  assert.equal(stats.targets, 0);
  assert.equal(stats.textures, 0);
  assert.equal(stats.other, 1);
  assert.equal(bone.disposals, 1);
  assert.equal(depth.disposals, 0);
  assert.equal(target.disposals, 0);
  assert.equal(disposeObjectSubtree(null, { resources: [target] }).targets, 1);
  assert.equal(target.disposals, 1);
});

test('共用 ImageBitmap 在最後一個持有者離開時關閉一次', (t) => {
  class Bitmap { closures = 0; close() { this.closures++; } }
  const original = globalThis.ImageBitmap;
  globalThis.ImageBitmap = Bitmap;
  t.after(() => { globalThis.ImageBitmap = original; });
  const bitmap = new Bitmap();
  const one = resource({ isTexture: true, source: { data: bitmap } });
  const two = resource({ isTexture: true, image: bitmap });
  const old = group({ material: resource({ map: one }) });
  const next = group({ material: resource({ map: two }) });
  const gfx = createGfxGuard({ scene: group(old, next) });
  assert.equal(gfx.disposeSubtree(old).bitmaps, 0);
  assert.equal(one.disposals, 1);
  assert.equal(bitmap.closures, 0);
  const stats = gfx.destroy();
  assert.equal(stats.bitmaps, 1);
  assert.equal(gfx.destroy(), stats);
  assert.equal(bitmap.closures, 1);
});

function mockCanvas(search = '') {
  const win = new EventTarget();
  win.location = { search, href: `https://tower.test/floor.html${search}` };
  const doc = new EventTarget();
  doc.defaultView = win;
  const canvas = new EventTarget();
  canvas.ownerDocument = doc;
  return { win, doc, canvas };
}

const gpu = (name) => ({ getExtension: () => null, getParameter: () => name });

test('安全檔限制 DPR、停用陰影並旁路 composer，網址參數優先於設定', () => {
  const { canvas } = mockCanvas('?gfx=safe');
  const calls = [];
  const renderer = resource({
    shadowMap: { enabled: true }, setRenderTarget(target) { calls.push(target); },
    render() { calls.push('renderer'); }, forceContextLoss() { calls.push('release'); },
  });
  const composer = resource({ render() { calls.push('composer'); } });
  const gfx = createGfxGuard({ canvas, renderer, composer, tier: 'high', gl: gpu('NVIDIA') });
  gfx.setPreference('medium');
  gfx.render();
  assert.equal(gfx.tier, 'safe');
  assert.equal(gfx.pixelRatio(2), 0.75);
  assert.equal(renderer.shadowMap.enabled, false);
  assert.deepEqual(calls, [null, 'renderer']);
  assert.equal(detectHardwareTier(gpu('SwiftShader'), {}), 'safe');
  assert.equal(detectHardwareTier(gpu('NVIDIA'), { navigator: { deviceMemory: 2 } }), 'low');
  assert.equal(detectHardwareTier(gpu('NVIDIA'), { navigator: { userAgent: 'Android' } }), 'medium');
  gfx.destroy();
  gfx.destroy();
  assert.equal(composer.disposals, 1);
  assert.equal(renderer.disposals, 1);
  assert.deepEqual(calls, [null, 'renderer', 'release']);
});

test('軟體渲染擋下玩家設定，只有網址參數能強制指定', () => {
  const plain = createGfxGuard({ canvas: mockCanvas().canvas, gl: gpu('SwiftShader'), tier: 'high' });
  assert.equal(plain.tier, 'safe');
  plain.setPreference('medium');
  assert.equal(plain.tier, 'safe');
  const forced = createGfxGuard({ canvas: mockCanvas('?gfx=high').canvas, gl: gpu('SwiftShader'), tier: 'low' });
  assert.equal(forced.tier, 'high');
  plain.destroy();
  forced.destroy();
});

test('帶有 dispose 的場景節點會自行釋放，燈光不會連帶銷毀仍在使用的陰影貼圖', () => {
  const buffer = resource({ isWebGLRenderTarget: true });
  const water = resource({ dispose() { this.disposals++; buffer.dispose(); } });
  const map = resource({ isWebGLRenderTarget: true });
  const shadow = { map };
  const sun = resource({ isLight: true, shadow, dispose() { this.disposals++; shadow.map.dispose(); } });
  const old = group(water, sun);
  const gfx = createGfxGuard({ scene: group(old) });
  gfx.protect(map);
  assert.equal(gfx.disposeSubtree(old).other, 1);
  assert.equal(water.disposals, 1);
  assert.equal(buffer.disposals, 1);
  assert.equal(sun.disposals, 0);
  assert.equal(map.disposals, 0);
  gfx.destroy();
});

test('BatchedMesh 只釋放一次，樓層先釋放過也不報錯', () => {
  const batched = () => resource({
    isBatchedMesh: true, _matricesTexture: resource({ isTexture: true }), _indirectTexture: resource({ isTexture: true }), _colorsTexture: null,
    dispose() {
      this.disposals++;
      this._matricesTexture.dispose();
      this._matricesTexture = null;
    },
  });
  const fresh = batched();
  const gone = batched();
  const matrices = fresh._matricesTexture;
  gone.dispose();
  const errors = [];
  const stats = disposeObjectSubtree(group(fresh, gone), { onError: (error) => errors.push(error) });
  assert.deepEqual(errors, []);
  assert.equal(stats.other, 1);
  assert.equal(matrices.disposals, 1);
  assert.equal(gone.disposals, 1);
});

test('材質 userData 裡的 uniforms 一併清理，略過 Three.js 填入的環境與陰影貼圖', () => {
  const noise = resource({ isTexture: true });
  const moss = resource({ isTexture: true });
  const environment = resource({ isTexture: true });
  const shade = resource({ isTexture: true });
  const material = resource({ isMaterial: true, userData: {
    uniforms: { noise: { value: noise } },
    shader: { uniforms: { moss: { value: moss }, envMap: { value: environment }, directionalShadowMap: { value: [shade] } } },
  } });
  assert.equal(disposeObjectSubtree(group({ material })).textures, 2);
  assert.deepEqual([noise, moss, environment, shade].map((value) => value.disposals), [1, 1, 0, 0]);
});

test('切換陰影時放掉陰影貼圖並重編受光材質，恢復時重畫靜態陰影', () => {
  const make = (tags) => Object.defineProperty(resource({ isMaterial: true, version: 0, ...tags }), 'needsUpdate', {
    set(value) { if (value) this.version++; },
  });
  const stone = make({ isMeshStandardMaterial: true });
  const spare = make({ isMeshLambertMaterial: true });
  const sky = make({ isMeshBasicMaterial: true });
  const map = resource({ isWebGLRenderTarget: true });
  const mapPass = resource({ isWebGLRenderTarget: true });
  const baked = resource({ isWebGLRenderTarget: true });
  const sun = { isLight: true, shadow: { map, mapPass, autoUpdate: false, needsUpdate: false } };
  const lamp = { isLight: true, shadow: { map: baked, mapPass: null } };
  const renderer = resource({ shadowMap: { enabled: true, autoUpdate: false, needsUpdate: false } });
  const scene = group({ material: [stone, sky] }, sun, lamp);
  const gfx = createGfxGuard({ canvas: mockCanvas().canvas, renderer, scene, gl: gpu('NVIDIA'), tier: 'high', resources: [spare], keep: [baked] });
  gfx.setPreference('medium');
  assert.deepEqual([stone.version, spare.version, sky.version], [0, 0, 0]);
  gfx.setPreference('low');
  assert.equal(renderer.shadowMap.enabled, false);
  assert.deepEqual([map.disposals, mapPass.disposals, baked.disposals], [1, 1, 0]);
  assert.deepEqual([sun.shadow.map, sun.shadow.mapPass, lamp.shadow.map], [null, null, baked]);
  assert.deepEqual([stone.version, spare.version, sky.version], [1, 1, 0]);
  gfx.setPreference('safe');
  assert.equal(stone.version, 1);
  gfx.setPreference('high');
  assert.deepEqual([stone.version, spare.version, sky.version], [2, 2, 0]);
  assert.equal(renderer.shadowMap.needsUpdate, true);
  assert.equal(sun.shadow.needsUpdate, true);
  gfx.destroy();
});

function slowDown(gfx, seconds, step = 100) {
  slowDown.now = (slowDown.now ?? 0) + 60_000;
  gfx.beginFrame(slowDown.now);
  for (let spent = 0; spent < seconds * 1000; spent += step) gfx.beginFrame(slowDown.now += step);
}

const litMaterial = () => Object.defineProperty(resource({ isMaterial: true, isMeshStandardMaterial: true, version: 0 }), 'needsUpdate', {
  set(value) { if (value) this.version++; },
});

test('自動降檔關陰影不重新編譯，恢復後強度照舊，換區帶來的燈光也一起關', () => {
  const stone = litMaterial();
  const map = resource({ isWebGLRenderTarget: true });
  const sun = { isLight: true, shadow: { map, mapPass: null, intensity: 0.8 } };
  const old = group();
  const scene = group({ material: stone }, sun, old);
  const renderer = resource({ shadowMap: { enabled: true } });
  const gfx = createGfxGuard({ canvas: mockCanvas().canvas, renderer, scene, gl: { getExtension: () => null, getParameter: () => 'NVIDIA' } });
  slowDown(gfx, 5);
  slowDown(gfx, 5);
  assert.equal(gfx.tier, 'low');
  assert.equal(renderer.shadowMap.enabled, false);
  assert.deepEqual([map.disposals, sun.shadow.map, sun.shadow.intensity, stone.version], [1, null, 0, 0]);
  const lamp = { isLight: true, isObject3D: true, shadow: { map: null, mapPass: null, intensity: 1 } };
  scene.children.push(lamp);
  gfx.disposeSubtree(old);
  assert.equal(lamp.shadow.intensity, 0);
  gfx.setPreference('high');
  assert.deepEqual([sun.shadow.intensity, lamp.shadow.intensity, stone.version], [0.8, 1, 1]);
  gfx.destroy();
});

test('單幀超過半秒也會降檔，只卡一次不會，動態解析度停住時不用等', () => {
  const make = (dynres) => createGfxGuard({ canvas: mockCanvas().canvas, gl: gpu('NVIDIA'), dynres });
  const stuck = make();
  slowDown(stuck, 5, 800);
  assert.equal(stuck.tier, 'medium');
  const blind = make({ on: true, scale: 1, config: { floor: 0.6 } });
  slowDown(blind, 5, 800);
  assert.equal(blind.tier, 'medium');
  const once = make();
  slowDown(once, 1, 16);
  once.beginFrame(slowDown.now += 9000);
  for (let i = 0; i < 300; i++) once.beginFrame(slowDown.now += 16);
  assert.equal(once.tier, 'high');
});

test('iPad 自稱 Macintosh 時仍算手機，像素比照技術手冊的上限', () => {
  const ipad = { userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', maxTouchPoints: 5, hardwareConcurrency: 8 };
  const mac = { ...ipad, maxTouchPoints: 0 };
  assert.equal(detectHardwareTier(gpu('Apple GPU'), { navigator: ipad }), 'medium');
  assert.equal(detectHardwareTier(gpu('Apple GPU'), { navigator: mac }), 'high');
  const ratio = (navigator, options) => {
    const { canvas, win } = mockCanvas();
    win.navigator = navigator;
    return createGfxGuard({ canvas, gl: gpu('Apple GPU'), tier: 'high', ...options }).pixelRatio(3);
  };
  assert.equal(ratio(mac), 1.55);
  assert.equal(ratio(mac, { highPixelRatioCap: 2 }), 2);
  assert.equal(ratio(ipad, { highPixelRatioCap: 2 }), 1.25);
});

test('直接塞進 shader.uniforms 的貼圖也會清理，不關它的底圖，也不動共用查表', (t) => {
  class Bitmap { closures = 0; close() { this.closures++; } }
  const original = globalThis.ImageBitmap;
  globalThis.ImageBitmap = Bitmap;
  t.after(() => { globalThis.ImageBitmap = original; });
  const noise = resource({ isTexture: true, image: new Bitmap() });
  const shared = resource({ isTexture: true });
  const table = resource({ isTexture: true });
  const old = resource({ isMaterial: true });
  const live = resource({ isMaterial: true });
  const compiled = new Map([
    [old, { uniforms: { noise: { value: noise }, shared: { value: shared }, dfgLUT: { value: table } } }],
    [live, { uniforms: { shared: { value: shared } } }],
  ]);
  const stats = disposeObjectSubtree(group({ material: old }), { liveRoots: [group({ material: live })], renderer: { properties: compiled } });
  assert.deepEqual([stats.textures, stats.bitmaps], [1, 0]);
  assert.deepEqual([noise.disposals, noise.image.closures, shared.disposals, table.disposals], [1, 0, 0, 0]);
});

test('換區預設保留底圖給場景外的快取，離開整層才關閉', (t) => {
  class Bitmap { closures = 0; close() { this.closures++; } }
  const original = globalThis.ImageBitmap;
  globalThis.ImageBitmap = Bitmap;
  t.after(() => { globalThis.ImageBitmap = original; });
  const zone = () => group({ material: resource({ isMaterial: true, map: resource({ isTexture: true, image: new Bitmap() }) }) });
  const image = (root) => root.children[0].material.map.image;
  const [old, last, strict] = [zone(), zone(), zone()];
  const gfx = createGfxGuard({ canvas: mockCanvas().canvas, scene: group(old, last) });
  gfx.disposeSubtree(old);
  assert.equal(image(old).closures, 0);
  gfx.destroy();
  assert.equal(image(last).closures, 1);
  createGfxGuard({ canvas: mockCanvas().canvas, scene: group(strict), closeImageBitmaps: true }).disposeSubtree(strict);
  assert.equal(image(strict).closures, 1);
});

test('中斷恢復時先重烤登記的貼圖，再重畫靜態陰影', async () => {
  const { canvas } = mockCanvas();
  const order = [];
  const sun = { isLight: true, shadow: { map: null, autoUpdate: false, needsUpdate: false, intensity: 1 } };
  const renderer = resource({ shadowMap: { enabled: true, needsUpdate: false } });
  const gfx = createGfxGuard({ canvas, renderer, scene: group(sun), gl: gpu('NVIDIA'), restore: () => order.push('restore') });
  gfx.onRestore(async () => { order.push('sky'); });
  gfx.onRestore(() => order.push('gone'))();
  canvas.dispatchEvent(new Event('webglcontextlost', { cancelable: true }));
  canvas.dispatchEvent(new Event('webglcontextrestored'));
  await new Promise((resolve) => setTimeout(resolve));
  assert.equal(gfx.state, 'ready');
  assert.deepEqual(order, ['sky', 'restore']);
  assert.deepEqual([sun.shadow.needsUpdate, renderer.shadowMap.needsUpdate], [true, true]);
  gfx.destroy();
});

test('中斷後的安全畫質只撐到玩家自己改畫質', () => {
  const { canvas, win } = mockCanvas('?floor=80&gfx-fallback=safe');
  const urls = [];
  win.history = { state: null, replaceState(state, title, url) { urls.push(url); } };
  const gfx = createGfxGuard({ canvas, gl: gpu('NVIDIA'), tier: 'high' });
  assert.equal(gfx.tier, 'safe');
  gfx.setPreference('medium');
  assert.equal(gfx.tier, 'medium');
  assert.deepEqual(urls, ['https://tower.test/floor.html?floor=80']);
});

test('共用的渲染器不銷毀，陰影開關還原', () => {
  const calls = [];
  const renderer = resource({ shadowMap: { enabled: true }, forceContextLoss() { calls.push('lost'); } });
  const gfx = createGfxGuard({ canvas: mockCanvas().canvas, renderer, scene: group(), gl: gpu('NVIDIA'), tier: 'low', ownRenderer: false });
  assert.equal(renderer.shadowMap.enabled, false);
  gfx.destroy();
  assert.deepEqual([renderer.disposals, calls.length, renderer.shadowMap.enabled], [0, 0, true]);
});

test('低檔期間腳本改寫陰影強度不影響畫面，恢復時用最後寫入的值，新燈光當幀靜音', () => {
  const sun = { isLight: true, castShadow: true, shadow: { map: null, mapPass: null, intensity: 0.8 } };
  const scene = group(sun);
  const renderer = resource({ shadowMap: { enabled: true }, render() {} });
  const gfx = createGfxGuard({ canvas: mockCanvas().canvas, renderer, scene, gl: gpu('NVIDIA') });
  slowDown(gfx, 5);
  slowDown(gfx, 5);
  assert.equal(gfx.tier, 'low');
  sun.shadow.intensity = 0.3;
  assert.equal(sun.shadow.intensity, 0);
  const lamp = { isLight: true, isObject3D: true, castShadow: true, shadow: { map: null, mapPass: null, intensity: 1 } };
  scene.children.push(lamp);
  gfx.render(scene, {});
  assert.equal(lamp.shadow.intensity, 0);
  gfx.setPreference('high');
  assert.deepEqual([sun.shadow.intensity, lamp.shadow.intensity], [0.3, 1]);
  sun.shadow.intensity = 0.5;
  assert.equal(sun.shadow.intensity, 0.5);
  gfx.destroy();
});

test('自寫陰影取樣的樓層可以要求自動降檔也重新編譯', () => {
  const stone = litMaterial();
  const renderer = resource({ shadowMap: { enabled: true } });
  const gfx = createGfxGuard({ canvas: mockCanvas().canvas, renderer, scene: group({ material: stone }), gl: gpu('NVIDIA'), recompileShadows: true });
  slowDown(gfx, 5);
  slowDown(gfx, 5);
  assert.deepEqual([gfx.tier, stone.version], ['low', 1]);
  gfx.destroy();
});

test('列出 heavyPasses 時低檔只關那幾個 pass，原本就關著的不會被打開', () => {
  const calls = [];
  const composer = resource({ render() { calls.push('composer'); } });
  const [bloom, outline, output] = [{ enabled: true }, { enabled: false }, { enabled: true }];
  const gfx = createGfxGuard({ canvas: mockCanvas().canvas, gl: gpu('NVIDIA'), composer, heavyPasses: [bloom, outline], tier: 'low' });
  gfx.render();
  assert.deepEqual([bloom.enabled, outline.enabled, output.enabled], [false, false, true]);
  gfx.setPreference('high');
  gfx.render();
  assert.deepEqual([bloom.enabled, outline.enabled], [true, false]);
  assert.deepEqual(calls, ['composer', 'composer']);
  gfx.destroy();
});

test('烤好的 RenderTarget 隨登記重烤，沒有登記的會提醒', async (t) => {
  const warnings = [];
  const original = console.warn;
  console.warn = (...values) => warnings.push(values[0]);
  t.after(() => { console.warn = original; });
  const cycle = async (canvas) => {
    canvas.dispatchEvent(new Event('webglcontextlost', { cancelable: true }));
    canvas.dispatchEvent(new Event('webglcontextrestored'));
    await new Promise((resolve) => setTimeout(resolve));
  };
  const baked = () => resource({ isWebGLRenderTarget: true, texture: resource({ isTexture: true, isRenderTargetTexture: true }) });
  const one = mockCanvas();
  const shade = baked();
  let times = 0;
  const gfx = createGfxGuard({ canvas: one.canvas, renderer: resource(), scene: group(), gl: gpu('NVIDIA') });
  assert.equal(gfx.track(shade, { rebake: () => { times++; } }), shade);
  await cycle(one.canvas);
  gfx.untrack(shade);
  await cycle(one.canvas);
  assert.deepEqual([times, warnings.length], [1, 0]);
  const two = mockCanvas();
  const material = resource({ isMaterial: true, aoMap: baked().texture });
  const sun = { isLight: true, shadow: { map: baked(), mapPass: null, intensity: 1 } };
  const three = mockCanvas();
  const plain = createGfxGuard({ canvas: three.canvas, renderer: resource(), scene: group(sun), gl: gpu('NVIDIA') });
  await cycle(three.canvas);
  assert.equal(warnings.length, 0);
  plain.destroy();
  const other = createGfxGuard({ canvas: two.canvas, renderer: resource(), scene: group({ material }), gl: gpu('NVIDIA') });
  await cycle(two.canvas);
  assert.equal(other.state, 'ready');
  assert.equal(warnings.length, 1);
  gfx.destroy();
  other.destroy();
});

test('新區還沒畫過就卸載舊區，不誤殺共用的注入貼圖，離場時照樣釋放', () => {
  const noise = resource({ isTexture: true });
  const only = resource({ isTexture: true });
  const compiled = new Map();
  const wear = (...list) => {
    const material = resource({ isMaterial: true });
    return [material, () => compiled.set(material, { uniforms: Object.fromEntries(list.map((value, i) => [`u${i}`, { value }])) })];
  };
  const [[one, drawOne], [two, drawTwo], [three, drawThree]] = [wear(noise, only), wear(noise), wear(noise)];
  const renderer = resource({ properties: compiled });
  const zones = [one, two, three].map((material) => group({ material }));
  const scene = group(zones[0]);
  const gfx = createGfxGuard({ canvas: mockCanvas().canvas, renderer, scene, gl: gpu('NVIDIA') });
  drawOne();
  const swap = (from, to) => { Object.assign(to, { parent: scene, isObject3D: true }); scene.children.push(to); gfx.disposeSubtree(from); };
  swap(zones[0], zones[1]);
  assert.deepEqual([noise.disposals, only.disposals], [0, 0]);
  drawTwo();
  swap(zones[1], zones[2]);
  assert.equal(only.disposals, 1);
  drawThree();
  gfx.destroy();
  assert.ok(noise.disposals >= 1);
  assert.equal(only.disposals, 1);
});

test('換區時放掉又被重新使用的貼圖，離場時會再放一次', () => {
  const map = resource({ isTexture: true });
  const old = group({ material: resource({ isMaterial: true, map }) });
  const scene = group(old);
  const gfx = createGfxGuard({ canvas: mockCanvas().canvas, scene, gl: gpu('NVIDIA') });
  gfx.disposeSubtree(old);
  scene.children.push(group({ material: resource({ isMaterial: true, map }) }));
  gfx.destroy();
  assert.equal(map.disposals, 2);
});

test('自動降檔後玩家再選低檔，才重新編譯拿掉陰影取樣', () => {
  for (const choice of ['low', 'safe']) {
    const stone = litMaterial();
    const changes = [];
    const gfx = createGfxGuard({
      canvas: mockCanvas().canvas, renderer: resource({ shadowMap: { enabled: true } }), scene: group({ material: stone }),
      gl: gpu('NVIDIA'), onTierChange: (e) => changes.push(e.tier),
    });
    slowDown(gfx, 5);
    slowDown(gfx, 5);
    assert.deepEqual([gfx.tier, stone.version], ['low', 0]);
    gfx.setPreference(choice);
    assert.equal(stone.version, 1);
    gfx.setPreference(choice);
    assert.equal(stone.version, 1);
    assert.deepEqual(changes, choice === 'low' ? ['medium', 'low'] : ['medium', 'low', 'safe']);
    gfx.destroy();
  }
});

test('換區與編譯 shader 造成的長幀不算慢，之後持續卡仍會降檔', () => {
  const make = (renderer) => createGfxGuard({ canvas: mockCanvas().canvas, scene: group(), renderer, gl: gpu('NVIDIA') });
  const feed = (gfx, count, ms, each) => { for (let i = 0; i < count; i++) { each?.(); gfx.beginFrame(slowDown.now += ms); } };
  const moving = make();
  feed(moving, 8, 300);
  moving.disposeSubtree(group());
  feed(moving, 6, 300);
  feed(moving, 200, 16);
  assert.equal(moving.tier, 'high');
  const info = { programs: [] };
  const building = make(resource({ info }));
  feed(building, 20, 400, () => info.programs.push({}));
  assert.equal(building.tier, 'high');
  feed(building, 20, 400);
  assert.equal(building.tier, 'medium');
});

test('登記了一張重烤，其他漏掉的仍會提醒；標明每幀重畫的不提醒', async (t) => {
  const warnings = [];
  const original = console.warn;
  console.warn = (...values) => warnings.push(values);
  t.after(() => { console.warn = original; });
  const { canvas } = mockCanvas();
  const targets = ['baked', 'forgotten', 'live'].map((name) => resource({
    isWebGLRenderTarget: true, texture: resource({ name, isTexture: true, isRenderTargetTexture: true }),
  }));
  const scene = group(...targets.map(({ texture }) => ({ material: resource({ isMaterial: true, map: texture }) })));
  const gfx = createGfxGuard({ canvas, renderer: resource(), scene, gl: gpu('NVIDIA') });
  gfx.track(targets[0], { rebake() {} });
  gfx.track(targets[2], { rebake: false });
  canvas.dispatchEvent(new Event('webglcontextlost', { cancelable: true }));
  canvas.dispatchEvent(new Event('webglcontextrestored'));
  await new Promise((resolve) => setTimeout(resolve));
  assert.equal(gfx.state, 'ready');
  assert.deepEqual(warnings.map(([, names]) => names), [['forgotten']]);
  gfx.destroy();
});

test('只掛在 scene.environment 的環境貼圖：找得到目標就釋放，找不到就提醒', (t) => {
  const warnings = [];
  const original = console.warn;
  console.warn = (...values) => warnings.push(values);
  t.after(() => { console.warn = original; });
  const make = (linked) => {
    const target = resource({ isWebGLRenderTarget: true });
    target.texture = resource({ isTexture: true, isRenderTargetTexture: true, renderTarget: linked ? target : undefined });
    const scene = Object.assign(group(), { environment: target.texture });
    createGfxGuard({ canvas: mockCanvas().canvas, renderer: resource(), scene, gl: gpu('NVIDIA'), ownRenderer: false }).destroy();
    return target.disposals;
  };
  assert.deepEqual([make(true), warnings.length], [1, 0]);
  assert.deepEqual([make(false), warnings.length], [0, 1]);
});

test('區域專用資源可以隨換區回收，untrack 只取消登記', () => {
  const map = resource({ isTexture: true });
  const spare = resource({ isMaterial: true, map });
  const target = resource({ isWebGLRenderTarget: true });
  const handed = resource({ isMaterial: true });
  const old = group({ material: resource({ isMaterial: true, map }) });
  const gfx = createGfxGuard({ scene: group(old) });
  [spare, target, handed].forEach((value) => gfx.track(value));
  gfx.untrack(handed);
  const stats = gfx.disposeSubtree(old, { resources: [spare, target] });
  assert.deepEqual([stats.materials, stats.textures, stats.targets], [2, 1, 1]);
  assert.deepEqual([map.disposals, spare.disposals, target.disposals], [1, 1, 1]);
  gfx.destroy();
  assert.deepEqual([map.disposals, spare.disposals, target.disposals, handed.disposals], [1, 1, 1, 0]);
});

test('動態解析度到底後才降檔，限幀不採樣且降檔有冷卻時間', () => {
  const dynres = { on: true, scale: 1, config: { floor: 0.6 } };
  const changes = [];
  const { canvas } = mockCanvas();
  const gfx = createGfxGuard({ canvas, gl: gpu('NVIDIA'), dynres, onTierChange: (e) => changes.push(e.tier) });
  let time = 0;
  function frames(count, monitor = true) {
    for (let i = 0; i < count; i++) {
      time += i % 2 === 0 ? 35 : 70;
      assert.equal(gfx.beginFrame(time, monitor), true);
    }
  }
  frames(200);
  dynres.scale = 0.6;
  frames(200, false);
  assert.deepEqual(changes, []);
  frames(200);
  assert.deepEqual(changes, ['medium']);
  frames(200);
  assert.deepEqual(changes, ['medium']);
  frames(450);
  assert.deepEqual(changes, ['medium', 'low']);
  gfx.destroy();
});

test('中斷暫停，過期的復原工作不能再啟動畫面', async () => {
  const { canvas } = mockCanvas();
  const rebuilds = [];
  const events = [];
  const gfx = createGfxGuard({ canvas,
    pauseLoop: () => events.push('pause'), resumeLoop: () => events.push('resume'),
    restore: ({ signal }) => new Promise((finish) => rebuilds.push({ signal, finish })),
  });
  function lose() {
    const lost = new Event('webglcontextlost', { cancelable: true });
    assert.equal(canvas.dispatchEvent(lost), false);
    assert.equal(gfx.beginFrame(0), false);
  }
  lose();
  canvas.dispatchEvent(new Event('webglcontextrestored'));
  assert.equal(gfx.state, 'restoring');
  lose();
  assert.equal(rebuilds[0].signal.aborted, true);
  rebuilds[0].finish();
  await Promise.resolve();
  assert.deepEqual(events, ['pause']);
  canvas.dispatchEvent(new Event('webglcontextrestored'));
  rebuilds[1].finish();
  await Promise.resolve();
  assert.equal(gfx.state, 'ready');
  assert.deepEqual(events, ['pause', 'resume']);
  gfx.destroy();
});

test('保留 bfcache 的頁面，移除頁框前清理一次', () => {
  const { canvas, win, doc } = mockCanvas();
  const tracked = resource();
  const gfx = createGfxGuard({ canvas, resources: [tracked] });
  win.dispatchEvent(Object.assign(new Event('pagehide'), { persisted: true }));
  assert.equal(tracked.disposals, 0);
  doc.dispatchEvent(new Event(FLOOR_GFX_DISPOSE_EVENT));
  win.dispatchEvent(new Event('pagehide'));
  assert.equal(tracked.disposals, 1);
  assert.equal(gfx.signal.aborted, true);
});
