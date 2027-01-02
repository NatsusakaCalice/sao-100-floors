// 花門：五個牆角各開一道口，門外就是花海。位置、哪裡站得住、哪裡擋路都在這裡，不碰畫面。
// 局部座標和花海相同：沿牆角的方向往外是 r，橫著是 x。i 是花海的順序，在第 i 條街和下一條街之間。
import { corner, gate, half, span, step } from './layout.js';

const { abs, atan2, cos, floor, hypot, sin, tan, PI } = Math;
// 每道牆在角上讓出多長、門柱離中線多遠、門廊兩側的矮牆到哪裡為止。
export const cut = 18;
export const posts = { x: 10.6, r: corner - 9.5, size: 1.5 };
export const wing = { x: 13.4, from: corner - 11, to: corner + 17, high: 1.9 };
// 石板鋪到這裡，再過去是花海的舊路。
export const apron = { from: corner - 16, to: corner + 24, half: 13 };
export const spot = (i, r, x = 0) => {
  const a = (i + 0.5) * step;
  return { x: r * sin(a) + x * cos(a), z: -r * cos(a) + x * sin(a) };
};
export const placed = (i, p) => {
  const a = (i + 0.5) * step;
  return [p.x * cos(a) + p.z * sin(a), p.x * sin(a) - p.z * cos(a)];
};
// 離哪一道花門最近，以及在那裡的局部座標。
export function nearest(p) {
  const i = floor((atan2(p.x, -p.z) / step + 5) % 5) % 5;
  return [i, ...placed(i, p)];
}
// 門廊：已經出了牆、還沒踏上花海的那兩小塊三角地。算那一片花海的，不算隔壁的境域。傳回花海的順序，不在就是 -1。
export function porch(p) {
  if (hypot(p.x, p.z) < gate) return -1;
  const [i, x, r] = nearest(p),
    t = abs(x) * tan(half);
  return abs(x) < wing.x + 0.6 && r >= corner - t && r <= corner + t ? i : -1;
}
// 石板地高五公分。花海的坡從這裡慢慢升起來，高過石板就踩在坡上。
export const paved = (x, r) => abs(x) < apron.half && r < apron.to;
// 城牆到牆角前就停下。給步行和畫面共用。
export const wallEnd = span - cut;
const slab = (c, a, hw, hd, top) => ({ x: c.x, z: c.z, c: cos(a), s: sin(a), hw, hd, top, base: 0, reach: hypot(hw, hd) });
export function passSolids() {
  const list = [];
  for (let i = 0; i < 5; i++)
    for (const s of [-1, 1]) {
      list.push({ ...spot(i, posts.r, s * posts.x), r: posts.size, top: 16, base: 0, reach: posts.size });
      // 門廊的矮牆只到腰，可是外面是隔壁境域的懸空處，當成過不去。
      list.push(slab(spot(i, (wing.from + wing.to) / 2, s * (wing.x + 0.5)), -(i + 0.5) * step, 0.5, (wing.to - wing.from) / 2, 4));
    }
  return list;
}
// 從廣場邊一路通到花門的小路，繞開樹幹。每一條略微彎曲。trunks 是要繞開的 { x, z, r }。
export function paths(trunks) {
  return [0, 1, 2, 3, 4].map((i) => {
    let best = null;
    for (let k = 0; k < 72; k++) {
      const at = (r) => spot(i, r, (26 + 4 * (k % 3)) * sin((r - apron.from) / 120 + (k * PI) / 18) * Math.min(1, (apron.from - r) / 160)),
        pts = Array.from({ length: 49 }, (_, j) => at(150 + ((apron.from - 150) * j) / 48)),
        room = Math.min(...pts.flatMap((p) => trunks.map((o) => hypot(o.x - p.x, o.z - p.z) - o.r)));
      if (!best || room > best.room) best = { room, pts };
    }
    return best;
  });
}
// 名字照花海的花色。
export const gates = [
  ['藍花門', 'Blue Flower Gate', '淺藍花海', 'the pale blue meadow'],
  ['紫花門', 'Violet Flower Gate', '淺紫花海', 'the lilac meadow'],
  ['白花門', 'White Flower Gate', '淺白花谷', 'the white flower valley'],
  ['橙花門', 'Amber Flower Gate', '淺橙花海', 'the amber meadow'],
  ['粉花門', 'Rose Flower Gate', '粉色花海', 'the rose meadow'],
];
