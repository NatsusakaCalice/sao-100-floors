// 城裡的水、花和螢火蟲對人的反應。不需要瀏覽器。
import assert from 'node:assert/strict';
import { BODY, FLIES, RINGS, TRAIL, brook, createShy, createStir, perch, seedOf, spring, stepping, wadeAt } from './stir.js';
import { RING, STREAM, span, streamAt, streamWide } from './wisteria-plan.js';
import { world } from './city2-plan.js';
import { routes } from './passers-plan.js';

const { abs, hypot } = Math;
const river = (u, x = 0) => ((p) => [p.x, p.z])(world(1, u, streamAt(u) + x));

// ---- 水 ----
// 河心在水裡，過了岸就不是；水深不超過膝蓋，站在踏腳石上腳不會濕。
let stones = 0;
for (let u = STREAM.from + 8; u < STREAM.to - 8; u += 0.37) {
  const [x, z] = river(u);
  assert(brook(x, z) < -1.5, `河心 ${u}`);
  const d = wadeAt(x, z, 9);
  assert(d >= 0 && d <= 0.34);
  const side = river(u, 0.65);
  if (stepping(...side)) (stones++, assert.equal(wadeAt(...side, 9), 0));
  for (const s of [-1, 1]) assert(brook(...river(u, s * (streamWide(u) + 1.2))) > 0, `岸上 ${u}`);
}
assert(stones > 20, '沿著河走會踩到踏腳石');
// 每一圈年輪過河的地方，從這岸到那岸每一步都踩得到石頭。
for (const u of [130, 300, 520, 760]) {
  let best = u;
  for (let q = u; q < u + RING * 1.3; q += 0.02) {
    const at = (v) => ((m) => abs(m - Math.round(m)))(span(...river(v)) / RING);
    if (at(q) < at(best)) best = q;
  }
  let dry = 0,
    all = 0;
  for (let x = -streamWide(best) + 0.4; x < streamWide(best) - 0.4; x += 0.05) (all++, (dry += +stepping(...river(best, x))));
  assert(dry / all > 0.6, `踏腳石 ${best.toFixed(0)} 只蓋住 ${(dry / all).toFixed(2)}`);
}
// 廣場和街上是乾的。
assert.equal(wadeAt(0, 0, 9), 0);
assert.equal(wadeAt(...((p) => [p.x, p.z])(world(3, 300, 0)), 2), 0);
// 路人不走進河裡。
for (const r of routes)
  for (let k = 1; k < r.points.length; k++)
    for (let t = 0; t <= 1; t += 0.01) {
      const [a, b] = [r.points[k - 1], r.points[k]];
      assert(brook(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t) > r.wide, `${r.id} 走進水裡`);
    }

// ---- 花 ----
assert.equal(spring(0), 1);
assert(spring(0.9) < 0 && spring(0.9) > -0.3, '彈回來時晃過頭一點點');
assert(abs(spring(3.2)) < 0.01);
{
  const s = createStir();
  let trod = 0;
  for (let i = 0; i < 120; i++) trod += !!s.update(1 / 60, { x: i * 0.06, z: 0 });
  assert(abs(s.speed - 3.6) < 0.1);
  assert(trod >= 11 && trod <= 13, `兩秒走七公尺，踩了 ${trod} 步`);
  // 人在的地方一直撥開，身後的慢慢站回來，最舊的一格已經鬆了才換掉。
  assert.equal(s.steps[0].push, 1);
  const old = s.steps.slice(1).filter((q) => q.age < 90).sort((a, b) => a.age - b.age);
  assert(old[0].push > 0.9 && old[0].x > old.at(-1).x);
  assert(abs(old.at(-1).push) < 0.2);
  for (const q of s.steps) assert(q.push <= 1 && q.push > -0.3);
  // 跑步也一樣，換掉的那一格不會突然彈直。
  for (let i = 0; i < 240; i++) {
    const was = s.steps.map((q) => [q.push, q.age]);
    s.update(1 / 60, { x: 7.2 + i * 0.12, z: 0 });
    s.steps.forEach((q, k) => k && q.age === 0 && assert(abs(was[k][0]) < 0.12, `換掉時還推著 ${was[k][0]}`));
  }
  // 停下來三秒多，全部站直，只剩腳邊。
  for (let i = 0; i < 220; i++) s.update(1 / 60, { x: 36, z: 0 });
  assert(!s.busy && s.steps.slice(1).every((q) => q.push === 0) && s.steps[0].push === 1);
  // 傳送以後舊的腳步不留在新地方。
  s.update(1 / 60, { x: 500, z: 90 });
  assert(s.steps.slice(1).every((q) => q.push === 0));
  s.update(1 / 60, null);
  assert(s.steps.every((q) => q.push === 0));
  // 乾的地方不起水圈，水裡每一步一圈。
  const w = createStir();
  for (let i = 0; i < 60; i++) w.update(1 / 60, { x: i * 0.05, z: 0 });
  assert(w.rings.every((r) => r.age > 90));
  for (let i = 60; i < 120; i++) w.update(1 / 60, { x: i * 0.05, z: 0 }, 0.3);
  assert(w.rings.filter((r) => r.age < 1.1).length >= 4);
  assert(w.rings.length === RINGS && w.steps.length === TRAIL);
}

// ---- 螢火蟲 ----
{
  const p = {},
    seed = Array.from({ length: FLIES }, (_, k) => seedOf(k));
  // 一路直直走過花叢，走、跑、三十格和十五格的畫面都不會有一隻穿過身體，也不會瞬間跳開。
  for (const [speed, dt] of [[3.4, 1 / 32], [6.4, 1 / 32], [3.4, 1 / 16], [6.4, 1 / 16]]) {
    const shy = createShy(),
      last = new Map();
    let close = 99,
      leap = 0,
      met = 0,
      old = 0;
    for (let i = 0, t = 0; t < 30; i++, t += dt) {
      const b = { x: 140, y: 0, z: -60 - speed * t, speed },
        eye = { x: 140, y: 2, z: b.z + 4.4 };
      shy.update(dt, t, eye, [b]);
      for (let k = 0; k < FLIES; k++) {
        perch(seed[k], t, eye, p);
        const o = shy.off.subarray(k * 4, k * 4 + 3),
          q = [p.x + o[0], p.y + o[1], p.z + o[2]],
          up = q[1] - b.y;
        if (hypot(p.x - b.x, p.z - b.z) < BODY && p.y < 2.1) old++;
        if (up < 2.1 && up > -0.3) close = Math.min(close, hypot(q[0] - b.x, q[2] - b.z));
        const was = last.get(k);
        if (was && hypot(o[0], o[2]) > 0.05) {
          const d = hypot(q[0] - was[0], q[1] - was[1], q[2] - was[2]);
          // 換到下一格花田的那一隻本來就會跳，當時離人三十公尺。
          if (d < 20) leap = Math.max(leap, d / dt);
          met++;
        }
        last.set(k, q);
      }
    }
    assert(old > 0, '沒有閃避的話會穿過去，這一段才有意義');
    assert(met > 50);
    assert(close > BODY - 0.01, `最近 ${close.toFixed(2)} 公尺`);
    assert(leap < speed + 9, `最快每秒 ${leap.toFixed(1)} 公尺`);
    // 人走了以後飛回原來的地方，資料不再更新。
    for (let t = 30; t < 42; t += dt) shy.update(dt, t, { x: 140, y: 2, z: 400 }, []);
    assert.equal(shy.awake, 0);
    assert(shy.off.every((v) => v === 0));
  }
}
console.log('stir ok：河水、花和螢火蟲');
