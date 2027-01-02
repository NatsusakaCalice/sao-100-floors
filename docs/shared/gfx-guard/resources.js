const object = (value) => value !== null && typeof value === 'object';
const list = (value) => Array.isArray(value) ? value : [value];
// 編譯後的 uniforms 混有 Three.js 每幀填入的環境、燈光、陰影與共用查表貼圖，這些不屬於材質。
const RENDERER_UNIFORM = /^(?:envMap|ltc_[12]|dfgLUT|spotLightMap|transmissionSamplerMap|\w+ShadowMap)$/;

// 收集所有權；材質參照貼圖，RenderTarget、骨架與實例網格則可能自行釋放附屬資源。
function collect(roots, { omit = null, renderer = null } = {}) {
  const resources = new Map();
  const owned = new Map();
  const persistent = new Set();
  const visited = new Set();
  const uniforms = new Set();
  const slotted = new Set();

  function remember(value, kind) {
    if (!object(value) || resources.has(value) || typeof value.dispose !== 'function') return false;
    resources.set(value, kind);
    if (value.userData?.persistent === true) persistent.add(value);
    return true;
  }

  // slotted 是材質或場景自己掛著的貼圖。只在編譯後的 uniforms 找到的多半是模組共用的雜訊圖。
  function texture(value) {
    if (!value?.isTexture) return;
    remember(value, 'textures');
    slotted.add(value);
    // 較新的 Three.js 從平面貼圖就找得到 RenderTarget。立方體的沒有連結，由 onOrphans 提醒。
    if (value.isRenderTargetTexture && value.renderTarget) target(value.renderTarget);
  }

  function compiled(table) {
    for (const [name, entry] of Object.entries(table ?? {})) {
      if (RENDERER_UNIFORM.test(name)) continue;
      for (const value of list(entry?.value)) if (value?.isTexture) remember(value, 'textures');
    }
  }

  function attachments(owner, values) {
    const textures = values.filter((value) => value?.isTexture);
    if (!textures.length) return;
    textures.forEach(texture);
    owned.set(owner, textures);
  }

  function uniform(value) {
    if (!object(value) || uniforms.has(value)) return;
    if (value.isTexture) { texture(value); return; }
    const proto = Object.getPrototypeOf(value);
    if (!Array.isArray(value) && proto !== Object.prototype && proto !== null) return;
    uniforms.add(value);
    for (const entry of Object.values(value)) uniform(entry);
  }

  function material(value) {
    if (!remember(value, 'materials')) return;
    for (const slot of Object.values(value)) {
      if (Array.isArray(slot)) slot.forEach(texture);
      else texture(slot);
    }
    uniform(value.uniforms);
    uniform(value.userData?.uniforms);
    // onBeforeCompile 直接塞進 shader.uniforms 的貼圖，只有渲染器留著完整的一份。
    compiled(renderer?.properties?.get?.(value)?.uniforms ?? value.userData?.shader?.uniforms);
  }

  // 水面、反射面等擴充節點用自己的 dispose() 釋放內部緩衝。
  function node(value) {
    // 燈光的 dispose() 會直接銷毀陰影貼圖，改由下方逐一核對持有者。
    if (value.isLight) return;
    // BatchedMesh 釋放後內部貼圖是 null，再呼叫一次會丟錯。
    if (value.isBatchedMesh && value._matricesTexture === null) return;
    if (!remember(value, 'other')) return;
    if (value.isInstancedMesh) attachments(value, [value.morphTexture]);
    if (value.isBatchedMesh) attachments(value, [value._matricesTexture, value._indirectTexture, value._colorsTexture]);
  }

  function target(value) {
    if (!remember(value, 'targets')) return;
    attachments(value, [...list(value.texture), ...list(value.textures), value.depthTexture]);
  }

  const todo = [...roots];
  while (todo.length) {
    const item = todo.pop();
    if (!object(item) || item === omit || visited.has(item)) continue;
    visited.add(item);
    if (item.userData?.persistent === true) persistent.add(item);
    if (item.isTexture) { texture(item); continue; }
    if (item.isMaterial) { material(item); continue; }
    if (item.isBufferGeometry || item.isGeometry) { remember(item, 'geometries'); continue; }
    if (item.isRenderTarget || item.isWebGLRenderTarget) { target(item); continue; }
    if (item.isObject3D || Array.isArray(item.children)) {
      remember(item.geometry, 'geometries');
      list(item.material).forEach(material);
      material(item.customDepthMaterial);
      material(item.customDistanceMaterial);
      material(item.overrideMaterial);
      texture(item.background);
      texture(item.environment);
      if (remember(item.skeleton, 'other')) attachments(item.skeleton, [item.skeleton.boneTexture]);
      node(item);
      target(item.shadow?.map);
      target(item.shadow?.mapPass);
      for (const child of item.children ?? []) todo.push(child);
    } else {
      remember(item, 'other');
    }
  }
  return { resources, owned, persistent, visited, slotted };
}

// 和 Three.js 判斷材質是否受光的條件相同，其餘材質的 shader 沒有陰影取樣。
const lit = (value) => value.isMeshStandardMaterial || value.isMeshPhongMaterial || value.isMeshLambertMaterial ||
  value.isMeshToonMaterial || value.isShadowMaterial || (value.isShaderMaterial && value.lights === true);

const muted = new WeakMap();

// 演出腳本可能每幀改強度。靜音期間 Three.js 一律讀到零，腳本寫入的值先記著，恢復時用最後一次的。
function mute(shadow) {
  const held = { intensity: shadow.intensity };
  muted.set(shadow, held);
  Object.defineProperty(shadow, 'intensity', {
    configurable: true, enumerable: true, get: () => 0, set(value) { held.intensity = value; },
  });
}

function unmute(shadow) {
  const held = muted.get(shadow);
  if (!held) return;
  muted.delete(shadow);
  Object.defineProperty(shadow, 'intensity', { configurable: true, enumerable: true, writable: true, value: held.intensity });
}

// 靜音之後才加進場景的投影燈光。
export function hasUnmutedLight(root) {
  const todo = [root];
  while (todo.length) {
    const item = todo.pop();
    if (!item) continue;
    if (item.isLight && item.castShadow && item.shadow && !muted.has(item.shadow)) return true;
    if (item.children) for (const child of item.children) todo.push(child);
  }
  return false;
}

// 畫面內容只存在顯示卡上的貼圖，context 中斷後會變黑。陰影貼圖除外。
export function gpuOnlyTextures(roots, renderer) {
  const { resources, visited } = collect(roots, { renderer });
  const shadows = new Set();
  for (const { shadow } of visited) for (const target of [shadow?.map, shadow?.mapPass]) if (target) shadows.add(target.texture);
  return [...resources.keys()].filter((value) => value.isRenderTargetTexture && !shadows.has(value));
}

// 關閉陰影後，已編譯的 shader 仍會取樣舊的陰影貼圖。把強度歸零就看不到，也不必當場重新編譯。
// 太舊的 Three.js 沒有強度可調，只能重新編譯。
export function resetShadows(roots, { enabled = false, recompile = false, keep = new Set() } = {}) {
  const { resources, persistent, visited } = collect(roots);
  for (const { isLight, shadow } of visited) {
    if (!isLight || !shadow) continue;
    if (enabled) {
      unmute(shadow);
      shadow.needsUpdate = true;
      continue;
    }
    if (typeof shadow.intensity !== 'number') recompile = true;
    else if (!muted.has(shadow)) mute(shadow);
    for (const slot of ['map', 'mapPass']) {
      const target = shadow[slot];
      if (!target || keep.has(target) || persistent.has(target)) continue;
      target.dispose();
      shadow[slot] = null;
    }
  }
  if (recompile) for (const [value, kind] of resources) if (kind === 'materials' && lit(value)) value.needsUpdate = true;
}

function images(tex) {
  const source = tex.source?.data ?? tex.image;
  return list(source).filter((image) => typeof ImageBitmap !== 'undefined' && image instanceof ImageBitmap);
}

const counts = () => ({ geometries: 0, materials: 0, textures: 0, targets: 0, other: 0, bitmaps: 0 });

export function disposeObjectSubtree(root, {
  keep = [], liveRoots = [], resources = [], detach = true, closeImageBitmaps = true, renderer = null,
  // deferred 收下只在編譯後 uniforms 找到的貼圖，injected 是上次收下、這次要再核對的。
  deferred = null, injected = [], onOrphans,
  onError = (error) => console.warn('[gfx-guard] 清理資源失敗', error),
} = {}) {
  const stats = counts();
  const released = new Set();
  const orphans = [];
  const retiring = collect([root, ...resources], { renderer });
  const due = new Set(injected);
  for (const value of due) if (!retiring.resources.has(value)) retiring.resources.set(value, 'textures');
  const protectedObjects = new Set([...keep, ...retiring.persistent]);
  const retained = collect(protectedObjects, { renderer });
  const remaining = collect(liveRoots, { omit: root, renderer });
  const protectedResources = new Map([...remaining.resources, ...retained.resources]);
  const delegated = new Set();
  const ownersByPart = new Map();
  for (const [owner, parts] of retiring.owned) {
    for (const part of parts) {
      delegated.add(part);
      if (!ownersByPart.has(part)) ownersByPart.set(part, []);
      ownersByPart.get(part).push(owner);
    }
  }
  // 仍在使用的附屬貼圖會保留其所有者及其他附屬貼圖。
  for (const value of protectedResources.keys()) {
    for (const owner of ownersByPart.get(value) ?? []) protectedResources.set(owner, retiring.resources.get(owner));
    for (const part of retiring.owned.get(value) ?? []) protectedResources.set(part, 'textures');
  }

  const protectedImages = new Set(protectedObjects);
  if (closeImageBitmaps) {
    for (const [value, kind] of protectedResources) {
      if (kind === 'textures') for (const image of images(value)) protectedImages.add(image);
    }
  }

  function attempt(value, kind, release) {
    if (released.has(value)) return;
    released.add(value);
    try { release(); stats[kind]++; } catch (error) { onError(error); }
  }

  if (detach && root?.parent && !retained.visited.has(root)) {
    if (root.removeFromParent) root.removeFromParent();
    else root.parent.remove(root);
  }
  for (const [value, kind] of retiring.resources) {
    if (protectedResources.has(value) || delegated.has(value)) continue;
    if (kind === 'textures' && value.isRenderTargetTexture) {
      if (retiring.slotted.has(value)) orphans.push(value);
      continue;
    }
    // 新區還沒畫過，看不出它是否共用這張雜訊圖。先留著，下次換區或離場再核對。
    if (kind === 'textures' && deferred && !retiring.slotted.has(value) && !due.has(value)) {
      deferred.add(value);
      continue;
    }
    const wasReleased = released.has(value);
    attempt(value, kind, () => value.dispose());
    if (wasReleased || !closeImageBitmaps || !retiring.slotted.has(value)) continue;
    for (const image of images(value)) {
      if (!protectedImages.has(image)) attempt(image, 'bitmaps', () => image.close());
    }
  }
  if (orphans.length) onOrphans?.(orphans);
  return stats;
}
