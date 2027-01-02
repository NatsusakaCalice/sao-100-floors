import { clusterStream } from './realm-clusters.js';
import { T, group } from './kit.js';
import { step, tower } from './layout.js';
import { worlds, region, local, worldPoint, spacing, profiles, plant, planting, starts } from './realm-plan.js';
import {
  patches,
  slots,
  revision,
  condition,
  clearField,
  weather,
  strikeWorld,
  durations,
} from './field-events.js';
import { windowOf, culled, realmEye, layer, material, setMark, setReach, footing, understudy } from './bloom.js';
import { createSward } from './sward.js';
import { reach } from './reach-plan.js';
import { room } from './barren.js';
import { hash } from './field-plan.js';
import { breeze } from './field-wind.js';
import { climateBand } from './realm-air.js';
import { bridgeAt } from './quarry-plan.js';
import { realmFloor } from './wild.js';
export function floorAt(id, p) {
  const i = worlds.indexOf(id);
  if (i < 0) return footing(id, p);
  const [x, r] = local(i, p);
  if (!region(i, x, r)) return null;
  return (i === 4 ? bridgeAt(x, r) : null) ?? realmFloor(i, x, r);
}
export function arrive(i, camera, pivot, spot = starts[i]) {
  const [x, z] = spot,
    r = tower - z;
  if (!region(i, x, r, 1)) return false;
  const p = worldPoint(i, x, r),
    q = worldPoint(i, x + (i === 4 ? 1 : 0), r + 12);
  const y = realmFloor(i, x, r);
  camera.position.set(p.x, y + (i === 1 ? 1.94 : 1.73), p.z);
  const ahead = region(i, x, r + 12, 1) ? realmFloor(i, x, r + 12) : y;
  pivot.set(q.x, y + T.MathUtils.clamp(ahead - y, -6, 8) - (i === 2 ? 0.36 : 1.42), q.z);
  camera.lookAt(pivot);
  camera.zoom = 1;
  camera.updateProjectionMatrix();
  return true;
}
export function realmScenes(scene, landforms) {
  const root = group(scene),
    // 風沙和落葉只在跨出城門以後才有。
    air = group(root),
    fx = climateBand(air),
    clusters = clusterStream(root);
  const batches = [layer(0, 38000), layer(1, 5600), layer(2, 1100), layer(3, 340)];
  const mats = new Map(),
    visible = new Map();
  const latest = worlds.map(() => null);
  let cone,
    peeked = false,
    ripe = false;
  let index = -1,
    stamp = -1,
    ox,
    or,
    quality,
    builds = 0;
  const stats = {};
  const q = {};
  const sward = createSward({
    size: 16,
    pitch: spacing,
    rank: (i, u, v) => (hash(v, u, planting[i].seed + 29) >>> 16) & 255,
    make(i, u, v) {
      if (!plant(i, u, v, q)) return null;
      // 路面、石台、軌道和熔岩邊不長花，越靠近越疏。
      if (((q.gene >>> 18) & 63) / 64 >= room(i, q.x, q.r)) return null;
      const h = realmFloor(i, q.x, q.r),
        a = i === 1 ? 0 : (realmFloor(i, q.x + 0.45, q.r) - h) / 0.45,
        b = i === 1 ? 0 : (realmFloor(i, q.x, q.r - 0.45) - h) / 0.45;
      // 坡越陡越疏，岩壁上站不住。
      if (((q.gene >>> 12) & 15) / 16 < (Math.hypot(a, b) - 0.5) / 0.45) return null;
      const axis = (n) => T.MathUtils.clamp(Math.round(n * 96 + 128), 0, 255);
      return { id: q.id, x: q.x, r: q.r, gene: q.gene, size: q.size, tone: q.tone, h, gradient: axis(a) + 256 * axis(b) };
    },
  });
  function rebuild(i, x, r, budget) {
    visible.clear();
    ox = x;
    or = r;
    builds++;
    for (const b of batches) b.n = 0;
    const o = setReach('realm', budget);
    sward.each(x, r, o, (dx, dr, ds, pad) => culled(cone, dx, dr, ds, pad), (p, ds) => {
      const g = p.gene,
        coin = ((g >>> 8) & 255) / 256,
        l =
          ds < (2.1 + 2.76 * coin) * budget
            ? 3
            : ds < (8 + 9 * coin) * budget
              ? 2
              : ds < (90 + 90 * coin) * budget
                ? 1
                : 0;
      // 近景投影花株完整保留，只裁掉鏡頭外且不投影的中遠景。
      if (l < 2 && culled(cone, p.x - x, p.r - r, ds, 3.6)) return;
      const b = batches[l];
      if (b.n >= b.plot.count) return;
      const j = b.n++;
      b.plot.setXYZW(j, p.x, p.h, -p.r, p.gradient);
      const arr = b.gene.array;
      arr[j * 4] = (g >>> 16) & 255;
      arr[j * 4 + 1] = T.MathUtils.clamp(Math.round((p.size - 0.37) * 236), 0, 255);
      arr[j * 4 + 2] = g >>> 24;
      arr[j * 4 + 3] = p.tone;
      // 只有近處看得出倒下的花。
      if (ds < 3600) {
        visible.set(p.id, 4 * j + l);
        setMark(b, j, patches[5 + i].get(p.id));
      } else b.hurt.setXYZ(j, 0, 0, 0);
    });
    for (const b of batches) b.commit(budget);
    Object.assign(stats, {
      builds,
      plants: batches.reduce((n, b) => n + b.n, 0),
      macro: batches[3].n,
      bytes: 32 * batches.reduce((n, b) => n + b.n, 0),
    });
  }
  function wardrobe(i) {
    const shape = profiles[i][6];
    if (!mats.has(i)) mats.set(i, [material(shape, false, i), material(shape, true, i)]);
    return mats.get(i);
  }
  // peek：人還在城門裡，只先把花和石頭擺好。
  function update(i, p, budget, camera, peek = false) {
    air.visible = !peek;
    root.visible = i >= 0;
    if (i < 0) return;
    const [x, r] = local(i, p),
      dirty = slots[5 + i];
    const reset = index !== i || stamp !== revision;
    if (index !== i) {
      root.rotation.y = -i * step;
      const shape = profiles[i][6];
      for (const b of batches) b.mount(root, shape, ...wardrobe(i), i === 1);
    }
    realmEye.value.set(x, p.y, -r);
    breeze.value = weather() * (i === 2 ? 0.63 : 1);
    const moved = index !== i;
    if (moved) sward.clear();
    // 換了地方一次備齊。走近交界時早就開始備，平常每一幀只花幾毫秒。
    if (sward.tend(i, x, r, reach.realm(budget), moved && !peek ? Infinity : 4)) ripe = true;
    const view = windowOf(camera, i, 0);
    const turned = !cone || Math.abs(view.a - cone.a) > 0.28 || view.angle < cone.angle - 0.04;
    if (reset || turned || quality !== budget) cone = view;
    if (reset || turned || quality !== budget || Math.hypot(ox - x, or - r) > 1.33 || (ripe && !sward.waiting))
      (rebuild(i, x, r, budget), (ripe = false));
    else if (dirty.size) {
      for (const b of batches) {
        b.lo = Infinity;
        b.hi = -1;
      }
      for (const key of dirty) {
        const ref = visible.get(key);
        if (ref === undefined) continue;
        const j = ref >> 2,
          b = batches[ref % 4];
        setMark(b, j, patches[5 + i].get(key));
        b.lo = Math.min(j, b.lo);
        b.hi = Math.max(j, b.hi);
      }
      for (const b of batches)
        if (b.hi >= 0) {
          b.hurt.addUpdateRange(b.lo * 3, 3 * (b.hi - b.lo + 1));
          b.hurt.needsUpdate = true;
        }
    }
    dirty.clear();
    index = i;
    stamp = revision;
    Object.assign(
      stats,
      {
        groups: clusters.draw(i, x, r, reset || turned, cone),
        destroyed: clusters.broken(i),
        id: worlds[i],
        tiles: sward.count,
        budget,
      },
      peek ? null : fx(i, x, p.y, r, budget, reset || peeked),
    );
    quality = budget;
    peeked = peek;
  }
  function hit(i, h, animate, landmarks = true) {
    if (
      !Number.isInteger(i) ||
      !worlds[i] ||
      !h ||
      typeof h.kind !== 'string' ||
      h.toX === null ||
      h.toZ === null ||
      !Object.hasOwn(durations, h.kind) ||
      ![h.x, h.z, h.toX ?? h.x, h.toZ ?? h.z, h.radius].every(Number.isFinite) ||
      h.radius <= 0 ||
      h.radius > 12
    )
      return 0;
    const dx = (h.toX ?? h.x) - h.x,
      dz = (h.toZ ?? h.z) - h.z;
    const len = Math.hypot(dx, dz);
    if (len > 40) return 0;
    const flowers = strikeWorld(i, h);
    let count = 0;
    if (h.kind === 'step' && i === 1) clusters.shove(i, h);
    if (h.kind !== 'step') {
      count += clusters.hit(i, h);
      // 步行時大樹和礦柱仍有碰撞，只折斷路旁的花草和小灌叢。
      const n = landmarks ? Math.max(1, Math.ceil(len / 1.6)) : 0;
      for (let k = 0; landmarks && k <= (len ? n : 0); k++)
        count += landforms.at(
          worlds[i],
          {
            x: h.x + (k * dx) / n,
            z: h.z + (k * dz) / n,
            radius: h.radius + [1.55, 2, 1, 1.83, 1.92][i],
          },
          animate,
        );
    }
    if (h.kind !== 'step')
      latest[i] = { source: h.actor || 'player', kind: h.kind, flowers, parts: count };
    return flowers + count;
  }
  return {
    update,
    understudies: () => worlds.map((_, i) => understudy(profiles[i][6], wardrobe(i), i * step, i === 1)),
    hit,
    piles: clusters.piles,
    stats,
    reset(i) {
      clearField(5 + i);
      clusters.reset(i);
      latest[i] = null;
    },
    report(i) {
      return { ...stats, lastHit: latest[i], ...condition(5 + i) };
    },
  };
}
