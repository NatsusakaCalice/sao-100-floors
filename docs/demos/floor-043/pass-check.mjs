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
import { bloomReach, clutter, cover, grown, reachOf, swathe, swell } from './reach-plan.js';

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
  assert.equal(beyond(spot(i, corner - 30)), fields[i]);
  // 任務在這片花海時，從廣場指向最近的花門。
  const goal = spot(i, corner + 41, -2),
    to = lead({ x: 3, z: 14 }, goal);
  assert(hypot(to.x - spot(i, corner).x, to.z - spot(i, corner).z) < 10, gates[i][0]);
}
assert.equal(beyond({ x: 0, y: 2, z: -300 }), null);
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

// ---- 花不會忽然冒出來 ----
// 一株花只有在已經縮成零的時候才會加進來或拿掉。走一步，長高的幅度也不大。
for (const kind of ['field', 'realm'])
  for (const budget of [0.67, 1]) {
    const { far, floor, step: pace } = bloomReach[kind](budget);
    let before = Infinity;
    for (let u = 0; u < 1; u += 1 / 256) {
      const r = reachOf(kind, u, budget);
      assert(r <= far + 1e-6 && r >= floor - 1e-6 && r <= before + 1e-6);
      before = r;
      assert(grown(r - pace, r, pace) < 1e-6 && grown(r, r, pace) === 0, `${kind} ${u}`);
      assert(grown(3, r, pace) === 1);
      for (let d = 0; d < far; d += 0.1) assert(abs(grown(d, r, pace) - grown(d + 0.15, r, pace)) < 0.06);
    }
    const o = swathe[kind](budget);
    assert(cover(o.near, o) === 0 && cover(o.far - o.step, o) < 1e-6 && o.near - o.step < o.near);
    // 單株的花退場以前，成叢的已經接上，中間沒有一圈空地。
    for (let d = 2; d < o.far - o.step - o.fall; d += 0.5) {
      let alone = 0;
      for (let u = 0; u < 1; u += 1 / 64) alone += grown(d, reachOf(kind, u, budget), pace) / 64;
      assert(alone + cover(d, o) > 0.5, `${kind} ${budget} 在 ${d} 公尺處空了一圈 ${(alone + cover(d, o)).toFixed(2)}`);
    }
  }
assert(swell(clutter.far - clutter.step) === 0 && swell(clutter.full) === 1);
console.log('pass ok：五座花門走得通，花草由遠而近慢慢長出來');
