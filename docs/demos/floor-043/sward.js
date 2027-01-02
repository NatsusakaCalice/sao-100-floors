// 把地面切成小塊，算出每一塊長了哪些花，記下來重複使用。近的整塊算，遠的只算抽到籤的那幾株。
// 算的次序由近到遠，每一幀只花幾毫秒。花在看得見以前就已經排好。不碰畫面，Node 可以直接測。
import { keepAt, limitOf } from './reach-plan.js';

const STAGES = [0.14, 0.4, 1];
// size 是一塊幾格，pitch 是一格多寬。rank(i, u, v) 給每一格的籤，零到二百五十五。make(i, u, v) 傳回那一株，沒有花就是 null。
export function createSward({ size, pitch, rank, make }) {
  const wide = size * pitch,
    tiles = new Map();
  let zone = -1,
    queue = [],
    planned = null,
    swept = null;
  const keyOf = (u, v) => (u + 4096) * 16384 + v;
  const away = (u, v, x, r) => {
    const dx = Math.max(0, Math.abs((u + 0.5) * wide - x) - wide / 2),
      dr = Math.max(0, Math.abs((v + 0.5) * wide - r) - wide / 2);
    return Math.hypot(dx, dr);
  };
  const stageFor = (d, o) => STAGES.findIndex((s) => s >= keepAt(Math.max(0, d), o) - 1e-9);
  function grow(t, to) {
    while (t.stage < to) {
      t.stage++;
      const lo = t.stage ? STAGES[t.stage - 1] * 256 : 0,
        hi = STAGES[t.stage] * 256,
        list = [];
      for (let a = t.u * size; a < (t.u + 1) * size; a++)
        for (let b = t.v * size; b < (t.v + 1) * size; b++) {
          const n = rank(zone, a, b);
          if (n < lo || n >= hi) continue;
          const p = make(zone, a, b);
          if (!p) continue;
          p.luck = (n + 0.5) / 256;
          list.push(p);
        }
      list.sort((p, q) => p.luck - q.luck);
      t.lists.push(list);
    }
  }
  return {
    get count() {
      return tiles.size;
    },
    get waiting() {
      return queue.length;
    },
    clear() {
      tiles.clear();
      queue = [];
      planned = null;
    },
    // 排好接下來要算的塊，再花 ms 毫秒去算。傳回這次有沒有算出新的。ms 給 Infinity 就一次算完。
    tend(i, x, r, o, ms) {
      if (i !== zone) this.clear();
      zone = i;
      if (!planned || Math.hypot(planned.x - x, planned.r - r) > 3 || planned.far !== o.far) {
        planned = { x, r, far: o.far };
        queue = [];
        const n = Math.ceil((o.far + 12) / wide),
          a = Math.floor(x / wide),
          b = Math.floor(r / wide);
        for (let u = a - n; u <= a + n; u++)
          for (let v = b - n; v <= b + n; v++) {
            const d = away(u, v, x, r);
            if (d > o.far + 8) continue;
            // 提早十二公尺備好。
            const to = stageFor(d - 12, o),
              t = tiles.get(keyOf(u, v));
            if (!t || t.stage < to) queue.push({ u, v, d, to });
          }
        queue.sort((p, q) => q.d - p.d);
        if (!swept || Math.hypot(swept.x - x, swept.r - r) > 24) {
          swept = { x, r };
          for (const [k, t] of tiles) if (away(t.u, t.v, x, r) > o.far + 40) tiles.delete(k);
        }
      }
      if (!queue.length) return false;
      const end = performance.now() + ms;
      let near = Infinity;
      do {
        const q = queue.pop(),
          k = keyOf(q.u, q.v);
        let t = tiles.get(k);
        if (!t) tiles.set(k, (t = { u: q.u, v: q.v, stage: -1, lists: [] }));
        grow(t, q.to);
        near = Math.min(near, q.d);
        // 腳邊這一圈不能等。電腦再慢、被傳送到別處，也不會看到花後來才長。
      } while (queue.length && (queue[queue.length - 1].d < o.full + 6 || performance.now() < end));
      return near <= o.far;
    },
    // 逐株看一遍。hide(dx, dr, ds, pad) 說那一塊在不在鏡頭外。visit 收到那一株和距離的平方。
    each(x, r, o, hide, visit) {
      const n = Math.ceil(o.far / wide),
        a = Math.floor(x / wide),
        b = Math.floor(r / wide),
        half = wide * 0.71;
      for (let u = a - n; u <= a + n; u++)
        for (let v = b - n; v <= b + n; v++) {
          const t = tiles.get(keyOf(u, v));
          if (!t) continue;
          const d = away(u, v, x, r);
          if (d > o.far) continue;
          const dx = (u + 0.5) * wide - x,
            dr = (v + 0.5) * wide - r;
          if (d > 6 && hide(dx, dr, dx * dx + dr * dr, half + 3.4)) continue;
          const most = keepAt(d, o) + 1e-9;
          out: for (const list of t.lists)
            for (const p of list) {
              if (p.luck > most) break out;
              const ds = (p.x - x) ** 2 + (p.r - r) ** 2;
              if (ds > limitOf(p.luck, o) ** 2) continue;
              visit(p, ds);
            }
        }
    },
  };
}
