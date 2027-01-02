// 花門、平車，以及花草進場的距離。不需要瀏覽器。
import assert from 'node:assert/strict';
import { createGround, lead, townSolids, zoneOf } from './walk.js';
import { apron, gates, paths, placed, porch, spot, wing } from './pass-plan.js';
import { corner, gate, step } from './layout.js';
import { height } from './relief.js';
import { fields, inside, locate } from './field-plan.js';
import { arrive, stopScript, stops } from './way-plan.js';
import { blankLife } from './life-plan.js';
import { inSea } from './tide-plan.js';
import { rooted } from './wisteria-plan.js';
import { beyond } from './whereabouts.js';
import { clutter, keepAt, limitOf, reach, shown, swell, swellAt } from './reach-plan.js';
import { createSward } from './sward.js';
import { room } from './barren.js';
import { hash, key, pitch, recipes, sample } from './field-plan.js';
import { patch, plant, planting, region, spacing } from './realm-plan.js';
import { paved as slabs, quarryAt, roadMid, roads } from './quarry-plan.js';
import { clearway as railway } from './rail-plan.js';
import { clearway as vale } from './kiln-plan.js';
import { shore } from './lava-plan.js';

const { abs, cos, hypot, max, sin } = Math;
const ground = createGround({
  footing(zone, p) {
    const i = fields.indexOf(zone);
    if (i < 0) return 0;
    const [x, r] = locate(i, p);
    return inside(x, r) ? height(i, true, x, r) : null;
  },
  solids: townSolids(),
});

// ---- 從城裡走出花門，一路走到花海深處 ----
for (let i = 0; i < 5; i++) {
  const a = (i + 0.5) * step;
  for (const x of [-9, -4, 0, 4, 9]) {
    for (const way of [1, -1]) {
      const from = way > 0 ? corner - 60 : corner + 110;
      let p = { ...spot(i, from, x) },
        held = 0,
        drop = 0;
      p.y = ground.heightAt(p);
      const seen = [zoneOf(p)];
      for (let k = 0; k < 1400; k++) {
        const q = ground.move(p, way * sin(a) * 0.12, -way * cos(a) * 0.12);
        if (hypot(q.x - p.x, q.z - p.z) < 0.02) held++;
        drop = max(drop, abs(q.y - p.y));
        p = q;
        const z = zoneOf(p);
        if (seen.at(-1) !== z) seen.push(z);
      }
      // 只經過城裡和那一片花海，不會踩進隔壁的境域或海裡。
      assert.deepEqual(seen, way > 0 ? ['city', fields[i]] : [fields[i], 'city'], `${gates[i][0]} x=${x}`);
      assert(held < 3, `${gates[i][0]} 卡住 ${held}`);
      assert(drop < 0.13, `${gates[i][0]} 高低差 ${drop.toFixed(2)}`);
    }
  }
  // 門廊兩側走不出去，外面是隔壁境域的懸空處。
  for (const s of [-1, 1]) {
    let p = { ...spot(i, corner + 2, s * 4), y: 0.05 };
    for (let k = 0; k < 300; k++) p = ground.move(p, s * cos(a) * 0.1, s * sin(a) * 0.1);
    assert(abs(placed(i, p)[0]) < wing.x, `${gates[i][0]} 從側面走出去了`);
  }
  const mid = spot(i, corner + 1, 3);
  assert.equal(porch(mid), i);
  assert(!inSea(mid));
  assert.equal(beyond({ ...spot(i, corner - 30), y: 2 }, 'A01').field, i);
  // 任務在這片花海時，從廣場指向最近的花門。
  const goal = spot(i, corner + 41, -2),
    to = lead({ x: 3, z: 14 }, goal);
  assert(hypot(to.x - spot(i, corner).x, to.z - spot(i, corner).z) < 10, gates[i][0]);
}
assert.deepEqual(beyond({ x: 0, y: 2, z: -300 }, 'A01'), { field: -1, realm: -1 });
assert.equal(beyond({ x: 0, y: 2, z: -(gate - 40) }, 'A01').realm, 0);
// 花海和境域交界的兩邊，隔壁的花都先種好。
assert.equal(beyond({ ...spot(3, corner + 60, 60), y: 9 }, 'F08').realm, 4);
assert.equal(beyond({ ...spot(3, corner + 60, -60), y: 9 }, 'F08').realm, 3);
assert.equal(beyond({ ...spot(3, corner + 60, 130), y: 9 }, 'W05').field, 3);
assert(paths(rooted()).every((o) => o.room > 4), '小路撞到樹幹');
assert(apron.from < corner && apron.to > corner + 10);

// ---- 平車：花門不必先走到過 ----
for (const o of stops) {
  const script = stopScript(o, { life: blankLife() });
  const rides = script.bloom.choices.filter((c) => c.do).map((c) => c.do[0]);
  assert.equal(rides.length, o.bloom === undefined ? 5 : 4, o.id);
  assert(script.start.choices.some((c) => c.to === 'bloom'));
}
for (const o of stops.filter((q) => q.bloom !== undefined)) assert(hypot(arrive(o).x, arrive(o).z) > gate && zoneOf(arrive(o)) === 'city');

// ---- 花本來就長在那裡 ----
const q = {};
const kinds = {
  realm: { zones: [0, 1, 2, 3, 4], from: [0, gate + 90], spec: { size: 16, pitch: spacing, rank: (i, u, v) => (hash(v, u, planting[i].seed + 29) >>> 16) & 255, make: (i, u, v) => (plant(i, u, v, q) && ((q.gene >>> 18) & 63) / 64 < room(i, q.x, q.r) ? { id: q.id, x: q.x, r: q.r } : null) } },
  field: { zones: [0, 3], from: [4, corner + 150], spec: { size: 20, pitch, rank: (i, u, v) => (hash(v, u, i + 31 + recipes[i].seed) >>> 16) & 255, make: (i, u, v) => (sample(i, u, v, q) ? { id: q.id, x: q.x, r: q.r } : null) } },
};
for (const kind in kinds)
  for (const budget of [0.67, 1]) {
    const o = reach[kind](budget),
      { zones, from, spec } = kinds[kind];
    // 每一株進場和退場都在已經縮成零的時候，縮放的幅度一步一步很小。
    let least = Infinity;
    for (let u = 0.5 / 256; u < 1; u += 1 / 256) {
      const l = limitOf(u, o);
      assert(l <= o.far && l >= o.full - 1e-9 && l <= least + 1e-9);
      least = l;
      assert(shown(l - o.step, u, o) < 1e-9 && shown((o.full - o.step) * 0.75, u, o) === 1);
      for (let d = 0; d < o.far; d += 0.15) assert(abs(shown(d, u, o) - shown(d + 0.15, u, o)) < 0.12);
    }
    // 抽掉的和畫大的互相抵銷，遠看一樣密。
    for (let d = 1; d < o.far * 0.5; d++) {
      let area = 0;
      for (let u = 0.5 / 256; u < 1; u += 1 / 256) area += (shown(d, u, o) * swellAt(d, o)) ** 2 / 256;
      assert(area > 0.5 && area < 1.3, `${kind} ${d} 公尺 ${area.toFixed(2)}`);
    }
    assert(swellAt(o.full, o) === 1 && keepAt(o.far, o) < 0.13);
    if (budget < 1) continue;
    for (const i of zones) {
      // 一路走六十公尺。附近該有的花一直都在，沒有新長的，也沒有不見的。
      const sward = createSward(spec),
        near = o.full * 0.7;
      let [x, r] = from,
        held = null,
        total = 0;
      sward.tend(i, x, r, o, Infinity);
      for (let k = 0; k < 46; k++) {
        r += o.step;
        // 每一步等於四分之一秒，中間有八幀可以備料。
        for (let n = 0; n < 8; n++) sward.tend(i, x, r, o, 4);
        const now = new Map();
        sward.each(x, r, o, () => false, (p, ds) => now.set(p.id, p));
        if (held) {
          for (const [id, p] of now) if (hypot(p.x - x, p.r - r) < near) assert(held.has(id), `第 ${i} 區有花忽然長出來`);
          for (const [id, p] of held) if (hypot(p.x - x, p.r - r) < near) assert(now.has(id), `第 ${i} 區有花忽然不見`);
        }
        held = now;
        total = max(total, now.size);
      }
      // 逐格重算，和鋪出來的一模一樣，一株不少。
      let want = 0;
      for (let u = Math.floor((x - near) / spec.pitch); u <= (x + near) / spec.pitch; u++)
        for (let v = Math.floor((r - near) / spec.pitch); v <= (r + near) / spec.pitch; v++) {
          const p = spec.make(i, u, v);
          if (p && hypot(p.x - x, p.r - r) < near) (want++, assert(held.has(key(u, v))));
        }
      assert(total > 300, `${kind} ${i} 只有 ${total} 株`);
      assert(want >= 0);
    }
  }

// ---- 不該長花的地方 ----
{
  const counts = [0, 0, 0, 0, 0];
  for (let i = 0; i < 5; i++)
    for (let r = gate + 2; r < gate + 640; r += 0.9)
      for (let x = -46; x <= 46; x += 0.9) {
        if (!region(i, x, r, 0.5)) continue;
        const free = room(i, x, r);
        assert(free >= 0 && free <= 1);
        if (i === 0 && railway(x, r)) assert.equal(free, 0);
        if (i === 2 && r < 1440 && abs(x - (32 * sin(0.012 * (r - gate)))) < 0.9) assert(free < 0.02, '林道中間長了花');
        if (i === 3 && (vale(x, r) || shore(x, r) < 0.4)) assert.equal(free, 0);
        if (i === 4) {
          const o = roads.find((e) => r >= e.from && r < e.to);
          if (slabs(x, r) || (o && abs(x - roadMid(r)) < o.half)) assert.equal(free, 0, `石板上長了花 ${x.toFixed(1)},${r.toFixed(1)}`);
          if (abs(x) < 20 && r > 1200 && r < 1424) assert.equal(free, 0);
        }
        counts[i] += free;
      }
  assert(counts.every((n) => n > 9000), counts.join());
}
// 成叢的地方和空地都有，不是到處一樣薄。
for (let i = 0; i < 5; i++) {
  let full = 0,
    none = 0,
    all = 0;
  for (let r = gate + 160; r < gate + 900; r += 7) for (let x = -160; x <= 160; x += 7) (all++, (full += +(patch(i, x, r) > 0.8)), (none += +(patch(i, x, r) < 0.1)));
  assert(full / all > 0.2 && none / all > 0.12, `第 ${i} 境 成叢 ${(full / all).toFixed(2)} 空地 ${(none / all).toFixed(2)}`);
}
assert(swell(clutter.far - clutter.step) === 0 && swell(clutter.full) === 1);
console.log('pass ok：五座花門走得通，花固定長在原地，路面上沒有花');
