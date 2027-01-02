import { createRecoveryUi } from './recovery-ui.js';
import { disposeObjectSubtree, gpuOnlyTextures, hasUnmutedLight, resetShadows } from './resources.js';

export { disposeObjectSubtree } from './resources.js';

export const FLOOR_GFX_DISPOSE_EVENT = 'aincrad:dispose-floor-gfx';
const FALLBACK_PARAM = 'gfx-fallback';
export const GFX_TIERS = Object.freeze(['high', 'medium', 'low', 'safe']);

export const TIER_PRESETS = Object.freeze({
  high: Object.freeze({
    pixelRatioCap: 1.55, enableShadows: true, shadowMapScale: 1, useComposer: true,
    particleScale: 1, crowdScale: 1, foliageScale: 1, outlineLevel: 'desktop',
  }),
  medium: Object.freeze({
    pixelRatioCap: 1.25, enableShadows: true, shadowMapScale: 0.5, useComposer: true,
    particleScale: 0.6, crowdScale: 0.6, foliageScale: 0.6, outlineLevel: 'phone',
  }),
  low: Object.freeze({
    pixelRatioCap: 1, enableShadows: false, shadowMapScale: 0, useComposer: false,
    particleScale: 0.25, crowdScale: 0.25, foliageScale: 0.25, outlineLevel: 'off',
  }),
  safe: Object.freeze({
    pixelRatioCap: 0.75, enableShadows: false, shadowMapScale: 0, useComposer: false,
    particleScale: 0, crowdScale: 0.25, foliageScale: 0.1, outlineLevel: 'off',
  }),
});

// 技術手冊 §0 的行動端像素比上限。
const MOBILE_PIXEL_RATIO_CAP = 1.25;
// 低於 SLOW_FPS 算慢。低於 STUCK_FPS 時動態解析度會把長幀當成載入而略過，不能等它先降到底。
const SLOW_FPS = 22;
const STUCK_FPS = 4;
// 換區後先讓首幀編譯與上傳做完，再開始測速。
const SETTLE_MS = 2000;

// iPadOS 預設自稱 Macintosh，只能靠觸控點數分辨。
const isMobile = (nav) => !!nav?.userAgentData?.mobile || /Android|iPhone|iPad|iPod/i.test(nav?.userAgent ?? '') ||
  (nav?.maxTouchPoints > 1 && /Macintosh/i.test(nav?.userAgent ?? ''));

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
  if (nav?.deviceMemory <= 4 || nav?.hardwareConcurrency <= 4 || isMobile(nav)) return 'medium';
  return 'high';
}

export function createGfxGuard({
  renderer, canvas = renderer?.domElement, scene, gl = renderer?.getContext?.(), composer,
  dynres, keep = [], resources = [], tier: preferredTier = null, highPixelRatioCap = TIER_PRESETS.high.pixelRatioCap,
  standalone = true, ownRenderer = true, closeImageBitmaps, restoreTimeoutMs = 5000,
  heavyPasses = [], recompileShadows = false, pauseLoop, resumeLoop, restore, onTierChange,
  onError = (error) => console.warn('[gfx-guard]', error),
} = {}) {
  const doc = canvas?.ownerDocument ?? globalThis.document;
  const win = doc?.defaultView ?? globalThis.window;
  const page = win?.location;
  const params = new URLSearchParams(page?.search);
  const urlTier = params.get('gfx');
  const forced = GFX_TIERS.includes(urlTier) ? urlTier : null;
  // 中斷後重載留下的標記，玩家改過畫質就作廢。
  let fallback = params.get(FALLBACK_PARAM) === 'safe';
  const hardwareTier = detectHardwareTier(gl, win);
  const protectedResources = new Set(keep);
  const extra = new Set(resources);
  let pending = new Set();
  const rebuilders = new Set();
  const rebakes = new Map();
  const pausedPasses = new Set();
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
  let softShadows = false;
  let renders = false;
  let settling = false;
  let settleUntil = -Infinity;
  let programs = 0;

  const ui = createRecoveryUi(doc, () => {
    const url = new URL(page.href);
    url.searchParams.delete('gfx');
    url.searchParams.set(FALLBACK_PARAM, 'safe');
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
    return hardwareTier === 'safe' || fallback ? 'safe' : preference ?? hardwareTier;
  }

  function syncShadows(recompile = false) {
    if (!originalShadows || !renderer?.shadowMap) return;
    const { enabled } = renderer.shadowMap;
    // 關閉 autoUpdate 的靜態陰影也要重畫一次。
    if (enabled) renderer.shadowMap.needsUpdate = true;
    resetShadows([scene, ...extra, ...protectedResources], { enabled, recompile, keep: protectedResources });
  }

  // 自動降檔多半發生在戰鬥中，不重新編譯。玩家在選單改畫質時才重編，省下之後每幀的陰影取樣。
  function applyShadows(reason) {
    const shadows = renderer?.shadowMap;
    const enabled = !!originalShadows && TIER_PRESETS[tier].enableShadows;
    const soft = !enabled && reason === 'slow-frames' && !recompileShadows;
    // 自動降檔留下的陰影取樣，等玩家自己選了低檔再重編拿掉。
    const stripping = softShadows && !enabled && !soft;
    if (!shadows || (shadows.enabled === enabled && !stripping)) return;
    shadows.enabled = enabled;
    softShadows = soft;
    // 恢復時也要標記全部材質：低檔期間才編譯的沒有陰影取樣。編過的會沿用舊 program，不會重新編譯。
    syncShadows(!soft);
  }

  // 舊 shader 還在取樣陰影，新加的燈光沒有靜音會讓畫面變暗。
  function muteNewLights() {
    if (softShadows && hasUnmutedLight(scene)) syncShadows();
  }

  // 只關較貴的 pass，場景仍畫進同一個 composer，輸出色彩空間不變，不會重新編譯。
  function applyPasses() {
    const { useComposer } = TIER_PRESETS[tier];
    for (const pass of heavyPasses) {
      if (!useComposer && pass.enabled) { pass.enabled = false; pausedPasses.add(pass); }
      if (useComposer && pausedPasses.delete(pass)) pass.enabled = true;
    }
  }

  function setTier(next, reason) {
    const changed = tier !== next;
    tier = next;
    applyShadows(reason);
    if (!changed) return;
    applyPasses();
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

  function warnTextures(list, text) {
    if (list.length) console.warn(`[gfx-guard] 有 ${list.length} 張 RenderTarget 貼圖${text}`, list.map((value) => value.name || value.uuid));
  }

  const warnOrphans = (list) => warnTextures(list, '找不到所屬的 RenderTarget，無法釋放。請用 gfx.track(target) 登記目標本身。');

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
      if (!renderer && !restore && !rebuilders.size && !rebakes.size) throw new Error('原生 WebGL 需要 restore 回呼重建繪圖資源');
      for (const rebuildOne of [...rebakes.values(), ...rebuilders]) {
        if (!rebuildOne) continue;
        await rebuildOne({ signal });
        if (signal.aborted) return;
      }
      // 有通用的重建函式時，無從得知它處理了哪些。
      if (!restore && !rebuilders.size) {
        const known = new Set([...rebakes.keys()].flatMap((value) => value.textures ?? value.texture ?? value));
        const lost = gpuOnlyTextures([scene, ...extra], renderer).filter((value) => !known.has(value));
        warnTextures(lost, '沒有登記重烤。只畫一次的會變黑，請用 gfx.track(target, { rebake })，每幀重畫的傳 rebake: false。');
      }
      await restore?.({ signal });
      if (signal.aborted) return;
      // 陰影貼圖的像素隨 context 消失，不自動更新的燈光要再畫一次。
      if (renderer?.shadowMap?.enabled) syncShadows();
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
    if (!renders) muteNewLights();
    if (!monitor || preference || forced || tier === 'safe' || !Number.isFinite(now)) {
      resetTiming();
      return true;
    }
    if (settling) {
      settling = false;
      settleUntil = now + SETTLE_MS;
    }
    // 剛編譯過 shader 的那一幀不代表平常的速度。
    const compiled = renderer?.info?.programs?.length ?? 0;
    const compiling = compiled > programs;
    programs = compiled;
    if (now < settleUntil || compiling) {
      if (now < settleUntil) resetTiming();
      previousTime = now;
      return true;
    }
    const elapsed = now - previousTime;
    previousTime = now;
    if (!(elapsed > 0)) {
      resetTiming();
      previousTime = now;
      return true;
    }
    // 切到背景由 visibilitychange 處理，這裡的長幀都是真的卡。夾住上限，單次停頓就不足以降檔。
    sampleTime += Math.min(elapsed, 1000);
    samples++;
    if (sampleTime < 1000) return true;
    const atResolutionFloor = !dynres?.on || dynres.scale <= dynres.config.floor + 1e-6;
    slowFor = samples * 1000 / sampleTime < (atResolutionFloor ? SLOW_FPS : STUCK_FPS) ? slowFor + sampleTime : 0;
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
    for (const value of values) {
      extra.delete(value);
      rebakes.delete(value);
    }
  }

  function disposeSubtree(root, { keep: localKeep = [], liveRoots = [], resources: retired = [] } = {}) {
    untrack(...retired);
    const injected = pending;
    pending = new Set();
    const stats = disposeObjectSubtree(root, {
      resources: retired, renderer, injected, deferred: pending, onOrphans: warnOrphans,
      keep: [...protectedResources, ...localKeep], liveRoots: [scene, ...extra, ...liveRoots],
      // 場景外的快取可能還要用同一張底圖，關掉就救不回來，所以換區時預設不關。
      closeImageBitmaps: closeImageBitmaps === true, onError,
    });
    resetTiming();
    settling = true;
    dynres?.reset?.(win?.performance?.now?.() ?? performance.now());
    // 低檔時新區帶來的燈光也要一起靜音。
    if (!renderer?.shadowMap?.enabled) syncShadows();
    return stats;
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
      keep: protectedResources, resources: extra, detach: false, closeImageBitmaps: closeImageBitmaps !== false, renderer, onError,
      // 自己的 renderer 隨後連同 context 一起銷毀，不必提醒。
      injected: pending, onOrphans: ownRenderer ? undefined : warnOrphans,
    });
    pending.clear();
    if (!protectedResources.has(composer) && !extra.has(composer)) report(() => composer?.dispose?.());
    if (ownRenderer) {
      report(() => renderer?.dispose?.());
      report(() => renderer?.forceContextLoss?.());
    } else if (renderer?.shadowMap) {
      renderer.shadowMap.enabled = originalShadows;
      resetShadows(protectedResources, { enabled: originalShadows, keep: protectedResources });
    }
    rebuilders.clear();
    rebakes.clear();
    extra.clear();
    protectedResources.clear();
    return result;
  }

  function pageHide(event) {
    if (!event.persisted) destroy();
  }

  applyShadows();
  applyPasses();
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
      if (fallback) {
        fallback = false;
        report(() => {
          const url = new URL(page.href);
          url.searchParams.delete(FALLBACK_PARAM);
          win.history.replaceState(win.history.state, '', url.href);
        });
      }
      resetTiming();
      setTier(selectTier(), 'preference');
    },
    pixelRatio(base = win?.devicePixelRatio ?? 1) {
      const cap = tier === 'high' && Number.isFinite(highPixelRatioCap) && highPixelRatioCap > 0
        ? highPixelRatioCap : TIER_PRESETS[tier].pixelRatioCap;
      return Math.min(Number.isFinite(base) && base > 0 ? base : 1, cap, isMobile(win?.navigator) ? MOBILE_PIXEL_RATIO_CAP : Infinity);
    },
    beginFrame,
    render(root, camera, delta) {
      if (state !== 'ready' || doc?.hidden) return;
      renders = true;
      muteNewLights();
      if (composer && (heavyPasses.length || TIER_PRESETS[tier].useComposer)) composer.render(delta);
      else if (renderer) {
        if (composer) renderer.setRenderTarget(null);
        renderer.render(root, camera);
      }
    },
    protect(...values) { if (state !== 'disposed') for (const value of values) protectedResources.add(value); },
    track(value, { rebake } = {}) {
      if (state === 'disposed') return value;
      extra.add(value);
      if (rebake !== undefined) rebakes.set(value, rebake);
      return value;
    },
    untrack,
    onRestore(rebuildOne) {
      if (state !== 'disposed') rebuilders.add(rebuildOne);
      return () => rebuilders.delete(rebuildOne);
    },
    disposeSubtree,
    destroy,
  };
}
