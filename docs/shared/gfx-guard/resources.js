const object = (value) => value !== null && typeof value === 'object';
const list = (value) => Array.isArray(value) ? value : [value];
// onBeforeCompile 拿到的 uniforms 混有 Three.js 每幀填入的環境、燈光與陰影貼圖，這些不屬於材質。
const RENDERER_UNIFORM = /^(?:envMap|ltc_[12]|spotLightMap|transmissionSamplerMap|\w+ShadowMap)$/;

// 收集所有權；材質參照貼圖，RenderTarget、骨架與實例網格則可能自行釋放附屬資源。
function collect(roots, omit = null) {
  const resources = new Map();
  const owned = new Map();
  const persistent = new Set();
  const visited = new Set();
  const uniforms = new Set();

  function remember(value, kind) {
    if (!object(value) || resources.has(value) || typeof value.dispose !== 'function') return false;
    resources.set(value, kind);
    if (value.userData?.persistent === true) persistent.add(value);
    return true;
  }

  function texture(value) {
    if (value?.isTexture) remember(value, 'textures');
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
    for (const [name, entry] of Object.entries(value.userData?.shader?.uniforms ?? {})) {
      if (!RENDERER_UNIFORM.test(name)) uniform(entry);
    }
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
  return { resources, owned, persistent, visited };
}

// 和 Three.js 判斷材質是否受光的條件相同，其餘材質的 shader 沒有陰影取樣。
const lit = (value) => value.isMeshStandardMaterial || value.isMeshPhongMaterial || value.isMeshLambertMaterial ||
  value.isMeshToonMaterial || value.isShadowMaterial || (value.isShaderMaterial && value.lights === true);

// 執行中開關陰影時，已編譯的 shader 仍會取樣舊的陰影貼圖，要重新編譯並放掉貼圖。
export function resetShadows(roots, { enabled = false, keep = new Set() } = {}) {
  const { resources, persistent, visited } = collect(roots);
  for (const { isLight, shadow } of visited) {
    if (!isLight || !shadow) continue;
    if (enabled) { shadow.needsUpdate = true; continue; }
    for (const slot of ['map', 'mapPass']) {
      const target = shadow[slot];
      if (!target || keep.has(target) || persistent.has(target)) continue;
      target.dispose();
      shadow[slot] = null;
    }
  }
  for (const [value, kind] of resources) if (kind === 'materials' && lit(value)) value.needsUpdate = true;
}

function images(tex) {
  const source = tex.source?.data ?? tex.image;
  return list(source).filter((image) => typeof ImageBitmap !== 'undefined' && image instanceof ImageBitmap);
}

const counts = () => ({ geometries: 0, materials: 0, textures: 0, targets: 0, other: 0, bitmaps: 0 });

export function disposeObjectSubtree(root, {
  keep = [], liveRoots = [], resources = [], detach = true, closeImageBitmaps = true,
  onError = (error) => console.warn('[gfx-guard] 清理資源失敗', error),
  released = new WeakSet(),
} = {}) {
  const stats = counts();
  const retiring = collect([root, ...resources]);
  const protectedObjects = new Set([...keep, ...retiring.persistent]);
  const retained = collect(protectedObjects);
  const remaining = collect(liveRoots, root);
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
    if (kind === 'textures' && value.isRenderTargetTexture) continue;
    const wasReleased = released.has(value);
    attempt(value, kind, () => value.dispose());
    if (wasReleased || !closeImageBitmaps || kind !== 'textures') continue;
    for (const image of images(value)) {
      if (!protectedImages.has(image)) attempt(image, 'bitmaps', () => image.close());
    }
  }
  return stats;
}
