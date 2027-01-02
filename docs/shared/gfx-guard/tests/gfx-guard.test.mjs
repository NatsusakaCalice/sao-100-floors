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
  win.location = { search };
  const doc = new EventTarget();
  doc.defaultView = win;
  const canvas = new EventTarget();
  canvas.ownerDocument = doc;
  return { win, doc, canvas };
}

const gpu = (name) => ({ getExtension: () => null, getParameter: () => name });

test('安全檔限制 DPR、停用陰影並旁路 composer，軟體渲染一律用安全檔', () => {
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
