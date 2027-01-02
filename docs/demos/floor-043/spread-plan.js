// 五片花海的野怪散在哪裡。只有數字，不碰畫面，Node 可以直接測。
// 每一群有固定的位置和習性，由種子算出來，每次進來都一樣。有的地方密、有的地方疏，出門就遇得到，精英只在深處。
// 任務用的那幾隻仍由各境的 *-plan.js 安排，這裡避開牠們。
import { corner, half, R, step } from './layout.js';

const { sin, cos, abs, hypot, PI, sqrt, tan, round, floor, max, min } = Math;
const dice = (s) => () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
// 各花海：小怪、精英、等級、一群幾隻，以及習性。
// scatter：同伴隔多遠。reach：各自走動的範圍。pace：走多快。round：整群繞圈的半徑，0 表示守在原地。
const habits = {
  // 雛怪兩三隻窩在一起，走不遠。
  F01: { small: 'chick', big: 'gallows', level: 59, size: [2, 3], scatter: 4, reach: 3, pace: 0.7, round: 0, mates: 2 },
  // 木傀一隻一隻散在花叢裡，偶爾兩隻。
  F06: { small: 'puppet', big: 'shears', level: 56, size: [1, 1, 1, 2], scatter: 9, reach: 7, pace: 0.75, round: 0, mates: 1 },
  // 幼鹿成群，邊吃草邊慢慢移動。
  F07: { small: 'fawn', big: 'stag', level: 57, size: [3, 4, 5], scatter: 7, reach: 4, pace: 0.9, round: 22, mates: 2 },
  // 獵犬三隻一隊，繞著大圈巡邏。
  F08: { small: 'hound', big: 'lancer', level: 58, size: [3], scatter: 3.4, reach: 1.2, pace: 1.7, round: 30, mates: 2 },
  // 藥罐蟲圍著花叢打轉。
  F09: { small: 'vialbug', big: 'hornet', level: 58, size: [2, 3, 4], scatter: 4.5, reach: 5, pace: 1.1, round: 7, mates: 2 },
};
export const order = ['F01', 'F06', 'F07', 'F08', 'F09'];
// 離任務營地、山坡外緣和層緣多遠。
// 會繞圈的還要再讓出圈子的大小。
export const clearOf = { camp: [0, 1222, 78], edge: 26, rim: 70, gate: 45 };
export const place = (i, x, r) => {
  const a = (i + 0.5) * step;
  return { x: r * sin(a) + x * cos(a), z: x * sin(a) - r * cos(a) };
};
// 相鄰兩群至少隔多遠。疏密像雲一樣慢慢變化：密的地方五十幾公尺一群，疏的地方一百多。
export const gapAt = (i, x, r) => {
  const k = 0.5 + 0.25 * (sin(x * 0.0113 + i * 2.1 + 1.3 * sin(r * 0.0049 + i)) + sin(r * 0.0127 - i * 1.7 + 1.1 * sin(x * 0.0061)));
  return max(54 + 62 * k * k, habits[order[i]].round * 2.5);
};
// 比最大的間隔寬一點。
const CELL = 120;
const deep = (r) => (r - corner) / (R - corner);

function sow(i) {
  const id = order[i],
    h = habits[id],
    roll = dice(4300 + i * 97),
    groups = [],
    // 只和附近幾格比距離，不必每次看過所有群。
    cells = new Map(),
    cell = (x, r) => floor(x / CELL) * 4096 + floor(r / CELL),
    around = (x, r) => [-1, 0, 1].flatMap((a) => [-1, 0, 1].flatMap((b) => cells.get(cell(x + a * CELL, r + b * CELL)) ?? []));
  for (let miss = 0; miss < 900; ) {
    // 面積平均的亂點，落在這一片扇形裡才算。
    const r = corner + clearOf.gate + roll() * (R - corner),
      x = (roll() * 2 - 1) * (R - corner) * tan(half),
      // 這一片花海在這個距離有多寬。
      side = (r - corner) / tan(half),
      gap = gapAt(i, x, r);
    const ok = hypot(x, r) < R - clearOf.rim - h.round && abs(x) < side - clearOf.edge - 1.3 * h.round && hypot(x - clearOf.camp[0], r - clearOf.camp[1]) > clearOf.camp[2] && around(x, r).every((g) => hypot(g.u - x, g.r - r) > (g.gap + gap) / 2);
    if (!ok) {
      miss++;
      continue;
    }
    miss = 0;
    const g = { u: x, r, gap },
      k = cell(x, r);
    groups.push(g);
    cells.set(k, [...(cells.get(k) ?? []), g]);
  }
  // 由近到遠編號，深處每隔十幾群有一隻精英。
  groups.sort((a, b) => a.r - b.r);
  let since = 0;
  return groups.map(({ u, r }, n) => {
    const big = deep(r) > 0.22 && ++since >= 16 && !(since = 0),
      many = big ? h.mates : h.size[floor(roll() * h.size.length)],
      level = h.level + round(3 * deep(r)),
      key = `${id}-${n}`,
      members = Array.from({ length: many + big }, (_, k) => {
        const boss = big && !k,
          // 精英站在中間，其他的圍在四周，角度不整齊。
          a = ((k + roll() * 0.7) / (many + big)) * 2 * PI,
          d = boss || many + big === 1 ? 0 : h.scatter * sqrt(0.35 + 0.65 * roll());
        return { id: `${key}-${k}`, kind: boss ? h.big : h.small, level: level + (boss ? 2 : 0), dx: d * sin(a), dz: d * cos(a) };
      });
    return { id: key, zone: id, ...place(i, u, r), big, reach: h.reach, pace: h.pace, round: big ? 0 : h.round, turn: roll() < 0.5 ? -1 : 1, phase: roll() * 2 * PI, members };
  });
}
export const herds = order.flatMap((_, i) => sow(i));
// 走到多近才把一群叫出來，走多遠收起來，同時最多幾隻。名額滿了，身後 yield 公尺外的先讓位給更近的。
// 一公尺多高的怪物在九十幾公尺外只剩十來個像素，從那裡進場看不出來。
export const call = { near: 95, far: 125, most: 8, yield: 60 };
// 精英倒下後五分鐘才回來，小怪照一般的九十秒。
export const again = 300;
// 背後五公尺內才聽得見腳步。
export const behind = { near: 5, half: 1.75 };
// 一群的中心在 t 秒時走到哪裡。
export function centreOf(g, t) {
  if (!g.round) return { x: g.x, z: g.z };
  const a = g.phase + (g.turn * t * g.pace * 0.7) / g.round;
  return { x: g.x + g.round * sin(a), z: g.z + g.round * cos(a) };
}

// 花被踩過還剩幾成。窩著的一圈踩得稀，繞圈的踩出一條環形的獸徑，邊緣參差。花海照這個疏花，遠遠就看得出附近有東西。
const TREAD = 64,
  prints = order.map(() => new Map()),
  spot = (x, r) => floor(x / TREAD) * 4096 + floor(r / TREAD);
for (const g of herds) {
  const i = order.indexOf(g.zone),
    a = (i + 0.5) * step,
    h = habits[g.zone],
    wide = g.round ? min(4.5, 1.2 + h.scatter * 0.45) : min(6, 2 + h.scatter * 0.55),
    o = { x: g.x * cos(a) + g.z * sin(a), r: g.x * sin(a) - g.z * cos(a), round: g.round, wide, left: g.round ? 0.3 : 0.15 },
    far = g.round + wide + 2;
  for (let u = floor((o.x - far) / TREAD); u <= floor((o.x + far) / TREAD); u++)
    for (let v = floor((o.r - far) / TREAD); v <= floor((o.r + far) / TREAD); v++) {
      const k = u * 4096 + v;
      prints[i].set(k, [...(prints[i].get(k) ?? []), o]);
    }
}
export function trodden(i, x, r) {
  let keep = 1;
  for (const o of prints[i].get(spot(x, r)) ?? []) {
    const d = abs(hypot(x - o.x, r - o.r) - o.round) + 0.7 * sin(x * 1.3 + r * 0.7) + 0.6 * sin(r * 1.9 - x * 0.8),
      k = min(1, max(0, (d - o.wide * 0.45) / (o.wide * 0.75)));
    keep = min(keep, o.left + (1 - o.left) * k * k * (3 - 2 * k));
  }
  return keep;
}
