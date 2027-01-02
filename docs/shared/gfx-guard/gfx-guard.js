import { createRecoveryUi } from './recovery-ui.js';
import { disposeObjectSubtree, resetShadows } from './resources.js';

export { disposeObjectSubtree } from './resources.js';

export const FLOOR_GFX_DISPOSE_EVENT = 'aincrad:dispose-floor-gfx';
export const GFX_TIERS = Object.freeze(['high', 'medium', 'low', 'safe']);

export const TIER_PRESETS = Object.freeze({
  high: Object.freeze({ pixelRatioCap: 2, enableShadows: true, useComposer: true, particleScale: 1 }),
  medium: Object.freeze({ pixelRatioCap: 1.5, enableShadows: true, useComposer: true, particleScale: 0.6 }),
  low: Object.freeze({ pixelRatioCap: 1, enableShadows: false, useComposer: false, particleScale: 0.25 }),
  safe: Object.freeze({ pixelRatioCap: 0.75, enableShadows: false, useComposer: false, particleScale: 0 }),
});

export function detectHardwareTier(gl, host = globalThis) {
  let gpu = '';
  try {
    const debug = gl?.getExtension('WEBGL_debug_renderer_info');
    if (gl) gpu = gl.getParameter(debug?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER) ?? '';
  } catch { /* 來源可能禁止讀取顯示卡資訊。 */ }
  if (/swiftshader|llvmpipe|softpipe|software|basic render driver/i.test(gpu)) return 'safe';
  const nav = host.navigator;
  if (nav?.deviceMemory <= 2 || nav?.hardwareConcurrency <= 2 ||
      /intel.*(?:hd graphics (?:[2-5]\d{3})|uhd graphics 6\d\d)/i.test(gpu)) return 'low';
  if (nav?.deviceMemory <= 4 || nav?.hardwareConcurrency <= 4 ||
      nav?.userAgentData?.mobile || /Android|iPhone|iPad/i.test(nav?.userAgent ?? '')) return 'medium';
  return 'high';
}

export function createGfxGuard({
  renderer, canvas = renderer?.domElement, scene, gl = renderer?.getContext?.(), composer,
  dynres, keep = [], resources = [], tier: preferredTier = null, highPixelRatioCap = TIER_PRESETS.high.pixelRatioCap,
  standalone = true, closeImageBitmaps = true, restoreTimeoutMs = 5000,
  pauseLoop, resumeLoop, restore, onTierChange,
  onError = (error) => console.warn('[gfx-guard]', error),
} = {}) {
  const doc = canvas?.ownerDocument ?? globalThis.document;
  const win = doc?.defaultView ?? globalThis.window;
  const page = win?.location;
  const urlTier = new URLSearchParams(page?.search).get('gfx');
  const forced = GFX_TIERS.includes(urlTier) ? urlTier : null;
  const hardwareTier = detectHardwareTier(gl, win);
  const protectedResources = new Set(keep);
  const extra = new Set(resources);
  const released = new WeakSet();
  const lifetime = new AbortController();
  const originalShadows = renderer?.shadowMap?.enabled;
  let preference = GFX_TIERS.includes(preferredTier) ? preferredTier : null;
  let tier = selectTier();
  let state = 'ready';
  let result;
  let timer;
  let rebuild;
  let previousTime;
  let sampleTime = 0;
  let samples = 0;
  let slowFor = 0;
  let lastDrop = -Infinity;

  const ui = createRecoveryUi(doc, () => {
    const url = new URL(page.href);
    url.searchParams.set('gfx', 'safe');
    page.replace(url.href);
  }, () => {
    const url = new URL('../../index.html', import.meta.url).href;
    let target = page;
    try { if (win.top.location.origin === page.origin) target = win.top.location; } catch { /* 跨來源嵌入使用本頁。 */ }
    target.assign(url);
  });

  function selectTier() {
    // 網址參數供測試強制指定；玩家的畫質設定不能越過軟體渲染的保護。
    if (forced) return forced;
    return hardwareTier === 'safe' ? 'safe' : preference ?? hardwareTier;
  }

  function applyShadows() {
    const shadows = renderer?.shadowMap;
    const enabled = !!originalShadows && TIER_PRESETS[tier].enableShadows;
    if (!shadows || shadows.enabled === enabled) return;
    shadows.enabled = enabled;
    // 關閉 autoUpdate 的靜態陰影也要重畫一次。
    if (enabled) shadows.needsUpdate = true;
    resetShadows([scene, ...extra, ...protectedResources], { enabled, keep: protectedResources });
  }

  function setTier(next, reason) {
    if (tier === next) return;
    tier = next;
    applyShadows();
    onTierChange?.({ tier, config: TIER_PRESETS[tier], reason });
  }

  function resetTiming() {
    previousTime = undefined;
    sampleTime = 0;
    samples = 0;
    slowFor = 0;
  }

  function report(action) {
    try { action?.(); } catch (error) { onError(error); }
  }

  function contextLost(event) {
    if (state === 'disposed') return;
    event.preventDefault();
    if (state === 'lost') return;
    rebuild?.abort();
    const wasReady = state === 'ready';
    state = 'lost';
    resetTiming();
    if (wasReady) report(pauseLoop);
    ui.show(false);
    clearTimeout(timer);
    timer = setTimeout(() => {
      if (state !== 'ready' && state !== 'disposed') ui.show(true);
    }, restoreTimeoutMs);
  }

  async function contextRestored() {
    if (state !== 'lost' && state !== 'failed') return;
    rebuild = new AbortController();
    const { signal } = rebuild;
    state = 'restoring';
    try {
      // Three.js 先恢復自己的 renderer；裸 WebGL 由呼叫端重建 GPU 物件。
      if (!renderer && !restore) throw new Error('原生 WebGL 需要 restore 回呼重建繪圖資源');
      await restore?.({ signal });
      if (signal.aborted) return;
      applyShadows();
      resetTiming();
      dynres?.reset?.(win?.performance?.now() ?? performance.now());
      state = 'ready';
      report(resumeLoop);
      clearTimeout(timer);
      ui.hide(true);
    } catch (error) {
      if (signal.aborted) return;
      state = 'failed';
      clearTimeout(timer);
      ui.show(true);
      onError(error);
    }
  }

  function beginFrame(now, monitor = true) {
    if (state !== 'ready' || doc?.hidden) return false;
    if (!monitor || preference || forced || tier === 'safe' || !Number.isFinite(now)) {
      resetTiming();
      return true;
    }
    const elapsed = now - previousTime;
    previousTime = now;
    const atResolutionFloor = !dynres?.on || dynres.scale <= dynres.config.floor + 1e-6;
    if (!atResolutionFloor || !(elapsed > 0 && elapsed <= 500)) {
      resetTiming();
      previousTime = now;
      return true;
    }
    sampleTime += elapsed;
    samples++;
    if (sampleTime < 1000) return true;
    slowFor = samples * 1000 / sampleTime < 22 ? slowFor + sampleTime : 0;
    sampleTime = 0;
    samples = 0;
    if (slowFor >= 3200 && now - lastDrop >= 30_000) {
      lastDrop = now;
      slowFor = 0;
      setTier(GFX_TIERS[GFX_TIERS.indexOf(tier) + 1], 'slow-frames');
    }
    return true;
  }

  function untrack(...values) {
    for (const value of values) extra.delete(value);
  }

  function disposeSubtree(root, { keep: localKeep = [], liveRoots = [], resources: retired = [] } = {}) {
    untrack(...retired);
    return disposeObjectSubtree(root, {
      resources: retired,
      keep: [...protectedResources, ...localKeep], liveRoots: [scene, ...extra, ...liveRoots],
      closeImageBitmaps, onError, released,
    });
  }

  function destroy() {
    if (state === 'disposed') return result;
    const wasReady = state === 'ready';
    state = 'disposed';
    clearTimeout(timer);
    rebuild?.abort();
    canvas?.removeEventListener('webglcontextlost', contextLost);
    canvas?.removeEventListener('webglcontextrestored', contextRestored);
    win?.removeEventListener('pagehide', pageHide);
    doc?.removeEventListener(FLOOR_GFX_DISPOSE_EVENT, destroy);
    doc?.removeEventListener('visibilitychange', resetTiming);
    lifetime.abort();
    if (wasReady) report(pauseLoop);
    ui.hide();
    result = disposeObjectSubtree(scene, {
      keep: protectedResources, resources: extra, detach: false, closeImageBitmaps, onError, released,
    });
    if (!protectedResources.has(composer) && !extra.has(composer)) report(() => composer?.dispose?.());
    report(() => renderer?.dispose?.());
    report(() => renderer?.forceContextLoss?.());
    extra.clear();
    protectedResources.clear();
    return result;
  }

  function pageHide(event) {
    if (!event.persisted) destroy();
  }

  applyShadows();
  canvas?.addEventListener('webglcontextlost', contextLost);
  canvas?.addEventListener('webglcontextrestored', contextRestored);
  doc?.addEventListener('visibilitychange', resetTiming);
  if (standalone) {
    win?.addEventListener('pagehide', pageHide);
    doc?.addEventListener(FLOOR_GFX_DISPOSE_EVENT, destroy);
  }

  return {
    get state() { return state; },
    get tier() { return tier; },
    get config() { return TIER_PRESETS[tier]; },
    signal: lifetime.signal,
    setPreference(next) {
      if (state === 'disposed' || (next !== null && !GFX_TIERS.includes(next))) return;
      preference = next;
      resetTiming();
      setTier(selectTier(), 'preference');
    },
    pixelRatio(base = win?.devicePixelRatio ?? 1) {
      const cap = tier === 'high' && Number.isFinite(highPixelRatioCap) && highPixelRatioCap > 0
        ? highPixelRatioCap : TIER_PRESETS[tier].pixelRatioCap;
      return Math.min(Number.isFinite(base) && base > 0 ? base : 1, cap);
    },
    beginFrame,
    render(root, camera, delta) {
      if (state !== 'ready' || doc?.hidden) return;
      if (composer && TIER_PRESETS[tier].useComposer) composer.render(delta);
      else if (renderer) {
        if (composer) renderer.setRenderTarget(null);
        renderer.render(root, camera);
      }
    },
    protect(...values) { if (state !== 'disposed') for (const value of values) protectedResources.add(value); },
    track(value) { if (state !== 'disposed') extra.add(value); return value; },
    untrack,
    disposeSubtree,
    destroy,
  };
}
