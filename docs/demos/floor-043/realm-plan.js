// 世界座標與試戰、種植、圖志共用同一套邊界及抽樣規則。
import { gate, span, R, step, tower, point } from './layout.js';
import { drift, hash, key } from './field-plan.js';
export const worlds = ['W01', 'W02', 'W03', 'W04', 'W05'];
export const profiles = [
  ['碎金風口', '礦隙金盞', '晶裂震暈', 0xffca4c, 0xfff2a3, 0xb77712, 2, 0.76, 0xefa626],
  ['鏡潮外海', '漂流藍蓮', '潮汐推離', 0x55cfff, 0xd4ffff, 0x426ae3, 0, 0.43, 0x59ddfa],
  ['古樹雨林', '林下粉英', '根系回血', 0xff87ad, 0xffe2df, 0xc13b75, 4, 1.03, 0x98d658],
  ['赤熔斷層', '餘燼杯花', '熱浪灼傷', 0xff4c19, 0xffd743, 0xb72309, 3, 0.68, 0xff491f],
  ['風蝕峽地', '耐旱紫穗', '流沙緩行', 0xc998ff, 0xefd1ff, 0x9156da, 1, 0.8, 0xf6ad63],
];
export const planting = worlds.map((_, i) => ({ seed: 117 + i * 607, density: 1, weather: 1 }));
export const starts = [
  [0.3, 11],
  [0.3, 132],
  [0.4, 12],
  [0.2, 12],
  [-0.2, 11],
];
export const defaults = planting.map((o) => ({ ...o }));
export const spacing = 0.269;
export const local = (i, p) => {
  const a = step * i;
  return [p.x * Math.cos(a) + p.z * Math.sin(a), p.x * Math.sin(a) - p.z * Math.cos(a)];
};
export function worldPoint(i, x, r) {
  const [east, , south] = point(i * step, r, x);
  return { x: east, z: south };
}
export function region(i, x, r, pad = 0) {
  return (
    r >= gate + pad &&
    Math.abs(x) + pad < ((R - r) * span) / (R - gate) &&
    (i !== 1 || Math.hypot(x, r - tower) > 73 + pad)
  );
}
export function validRecipe(c) {
  return (
    c &&
    Number.isInteger(c.seed) &&
    c.seed >= 0 &&
    c.seed <= 9999 &&
    Number.isFinite(c.density) &&
    c.density >= 0.25 &&
    c.density <= 1.4 &&
    Number.isFinite(c.weather) &&
    c.weather >= 0 &&
    c.weather <= 2
  );
}
export function parseRecipes(rows) {
  if (
    !Array.isArray(rows) ||
    rows.length !== 5 ||
    !rows.every((c, i) => validRecipe(c) && c.id === worlds[i])
  )
    return null;
  return rows.map(({ density, weather, seed }) => ({ density, weather, seed }));
}
const { sin, cos, abs } = Math;
export function bed(i, x, r, config = planting[i]) {
  const z = tower - r,
    p = config.seed * 0.413;
  // 主景附近沿用人工規劃的花帶，外圍按兩層緩變噪聲改變空隙和濃度。
  const edge = Math.min(1, Math.max(0, (Math.hypot(x, z - starts[i][1]) - 52) / 44));
  const spread =
    edge > 0
      ? edge *
        (0.38 * drift(x / 116, r / 94, config.seed + 13) + 0.22 * drift(x / 28, r / 41, config.seed + 7))
      : 0;
  const spot =
    spread + sin(0.47 * x + 0.65 * z + p + cos(0.89 * z)) * 0.21 + 0.17 * cos(1.35 * x - 0.42 * z + p);
  const terrace = cos(spread * 2.3 + x * 0.16 + z * 0.19 + 2 * sin(z * 0.23) + p);
  switch (i) {
    case 0:
      return 0.32 + 0.28 * cos(x * 1.26 - 0.48 * z + 1.36 * sin(z * 0.61)) + 0.13 * terrace + spot;
    case 1:
      return 0.29 + 0.45 * sin(0.77 * z - 0.35 * x + 0.78 * sin(x * 0.67) + p) + spot * 0.62;
    case 2:
      return 0.59 + 0.2 * terrace + spot - 0.33 * Math.exp(-((x - 1.77 * sin(z * 0.35)) ** 2));
    case 3: {
      const ridge = abs(x - 0.28 * z - 3.1 * sin(z * 0.36));
      const branches = abs(
        sin(0.092 * x + 0.036 * z + sin(0.052 * z) + 0.41 * cos(0.18 * x - 0.27 * z)),
      );
      return ridge < 2.5 + 0.52 * cos(z * 0.94) || (Math.hypot(x, z) > 34 && branches < 0.235)
        ? 0.71 + 0.28 * terrace + spot
        : 0;
    }
    default:
      return 0.31 + 0.26 * terrace + spot + 0.13 * sin(x * 1.9 + 0.13 * z);
  }
}
// 軸木林裡花長得少的地方：營火旁有人踩，祭壇邊被樹根搶走養分。由裡往外漸漸變密，不留整齊的邊。
// 每項是局部的 x、r，幾乎不長的半徑，恢復原樣的半徑。
export const worn = [
  [32 * Math.sin(0.012 * (1206 - gate)) - 7, 1206, 2, 5.5],
  [32 * Math.sin(0.012 * (1262 - gate)) - 13, 1262, 1.1, 3.8],
  [32 * Math.sin(0.012 * (1452 - gate)) + 14, 1452, 1.1, 3.8],
  [4, tower - 68, 2.5, 17],
];
export function thin(x, r, luck) {
  for (const [a, b, near, far] of worn) {
    const d = Math.hypot(x - a, r - b);
    if (d < far && luck > ((d - near) / (far - near)) ** 0.8) return true;
  }
  return false;
}
// 花不是哪裡都長。大片的空隙由緩變的雜訊決定，成叢的地方比以前密，叢與叢之間只有零星幾株。
// 主景附近照人工規劃的花帶，不挖空。
const gaps = [-0.08, 0.06, -0.12, -0.2, 0.04];
export function patch(i, x, r, seed = planting[i].seed) {
  const near = Math.min(1, Math.max(0, (Math.hypot(x, tower - r - starts[i][1]) - 52) / 44)),
    n = 0.66 * drift(x / 54, r / 45, seed + 211) + 0.4 * drift(x / 17, r / 21, seed + 223) + 0.12 * drift(x / 5, r / 6, seed + 229),
    k = Math.min(1, Math.max(0, (n - gaps[i] + 0.1) / 0.24));
  return 1 - near * (1 - k * k * (3 - 2 * k));
}
export function plant(i, u, v, q, c = planting[i]) {
  const bits = hash(u, v, c.seed + i * 47),
    x = spacing * (u + 0.05 + (0.9 * (bits & 1023)) / 1024),
    r = spacing * (v + 0.05 + (0.9 * ((bits >>> 10) & 1023)) / 1024);
  if (!region(i, x, r, 0.45)) return false;
  const grouped = patch(i, x, r, c.seed),
    chance = (bits >>> 20) / 4096;
  // 先用最鬆的條件擋掉大部分，省下算花帶的時間。
  if (i !== 2 && chance >= 0.02 + 1.5 * grouped * c.density) return false;
  const cluster = bed(i, x, r, c);
  // 林下開得密的地方採得到花，一直都有。
  const lush = i === 2 && cluster > 0.62 ? 1 : grouped;
  if (chance >= cluster * c.density * (0.02 + 1.2 * lush)) return false;
  const gene = hash(v, u, c.seed + 29);
  if (i === 2 && thin(x, r, ((gene >>> 18) & 255) / 255)) return false;
  q.id = key(u, v);
  q.x = x;
  q.r = r;
  q.gene = gene;
  q.size = profiles[i][7] * (0.62 + (0.39 * (gene & 255)) / 255 + 0.23 * cluster);
  q.tone = Math.max(0, Math.min(255, 67 + cluster * 85 + (((gene >>> 8) & 255) - 105) * 0.86));
  return true;
}

// 城外擋路的樹幹、岩塊和巨石，搭景物時順手登記，步行時繞開。那一區搭好才有內容。
// turn 為第幾條街的方向，花海在兩街之間，填 i + 0.5。x、r 為該方向上的局部位置，top 為頂端高度。
export const standing = [];
export function stand(turn, x, r, size, top) {
  const a = turn * step;
  standing.push({ x: r * Math.sin(a) + x * Math.cos(a), z: -r * Math.cos(a) + x * Math.sin(a), r: size, top, base: 0, reach: size });
}
