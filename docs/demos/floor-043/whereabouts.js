import { corner, gate, half, step, R, tower, center } from './layout.js';
import { fields } from './field-plan.js';
import { worlds } from './realm-plan.js';
import { inward } from './spire-plan.js';
import { nearest, porch } from './pass-plan.js';

// 由鏡頭的位置判斷身在何處。光、霧、店面、花海和收音都照這裡回報的地方準備，
// 選單裡的機位只是一個進場的起點，走開以後就不再作準。
// 各機位有自己的布景和光線，在這個半徑（公尺）內沿用。
const HOME = { C01: 126, C02: 48, S02: 40, S03: 150, S04: 260, S05: 150, S06: 60, T01: 110, T02: 40, T03: 40, E01: 90, F02: 260, F03: 120, F04: 260, F05: 260 };
const turnOf = (p) => (Math.atan2(p.x, -p.z) / step + 5) % 5;
export const outward = (p, i) => p.x * Math.sin(i * step) - p.z * Math.cos(i * step);

// 鏡頭在哪條大街上。不在街上時為 -1。
function streetAt(p) {
  const d = Math.hypot(p.x, p.z);
  if (d < 130 || d > gate || p.y > 60) return -1;
  const i = ((Math.round(Math.atan2(p.x, -p.z) / step) % 5) + 5) % 5,
    a = i * step;
  return Math.abs(p.x * Math.cos(a) + p.z * Math.sin(a)) < 46 ? i : -1;
}

function region(p) {
  // 孤塔裡面分兩處：樓梯和過橋，還有塔頂的天坑。
  const deep = Math.hypot(...inward(p));
  if (deep < 60 && p.y > -3 && p.y < 380) return deep < 47 && p.y > 282.6 ? 'T02' : 'T04';
  const d = Math.hypot(p.x, p.z);
  const turn = turnOf(p),
    i = Math.round(turn) % 5;
  if (d > R + 4) return 'E01';
  // 城牆是正五邊形，哪一面都沒越過就還在城裡。
  if (outward(p, i) < gate) {
    if (d < 126 && p.y < 70) return 'C01';
    const s = streetAt(p);
    // 望塔街靠廣場的一段沿用望塔街的店面和行道樹。
    if (s === 1 && outward(p, 1) < 340) return 'S01';
    return 'A0' + ((s < 0 ? i : s) + 1);
  }
  const out = porch(p);
  if (out >= 0) return fields[out];
  // 五個星角是五行世界，星角之間是花海。
  const across = Math.abs(p.x * Math.cos(i * step) + p.z * Math.sin(i * step)),
    span = gate * Math.tan(step / 2);
  if (across < (span * (R - outward(p, i))) / (R - gate)) {
    if (i !== 1) return worlds[i];
    return Math.hypot(p.x - center[0], p.z - center[2]) < 216 ? 'S03' : worlds[1];
  }
  return fields[Math.floor(turn) % 5];
}

// 看得到、還沒走到的隔壁。花在看得見以前就要先種好，跨過交界時才不會一下子冒出來。
// 一次最多一片花海和一處境域，傳回各自的順序，沒有就是 -1。here 是現在在哪裡。
const SIGHT = 118;
export function beyond(p, here) {
  const near = { field: -1, realm: -1 },
    [k, x, r] = nearest(p);
  // 離牆角往外那條交界線多遠，正的在花海裡。
  const past = (r - corner - Math.abs(x) * Math.tan(half)) * Math.cos(half);
  if (here[0] === 'F') {
    // 花海的兩邊各接一處境域，看靠近的那一邊。
    if (past < SIGHT) near.realm = (k + (x > 0 ? 1 : 0)) % 5;
  } else if (here[0] === 'W') {
    if (past > -SIGHT) near.field = k;
  } else if (here === 'S03') near.realm = 1;
  else if (here[0] === 'A' && p.y < 40) {
    // 城牆擋著，只有從門裡看得出去。
    if (Math.abs(x) < 70 && r > corner - SIGHT) near.field = k;
    const i = Math.round(turnOf(p)) % 5;
    if (i !== 1 && near.field < 0 && outward(p, i) > gate - SIGHT && Math.abs(p.x * Math.cos(i * step) + p.z * Math.sin(i * step)) < 70) near.realm = i;
  }
  return near;
}

export function whereabouts() {
  let start = null,
    here = '',
    mark = null;
  return {
    // 從選單進場。
    enter(id, eye) {
      start = { id, eye: [...eye] };
      here = id;
      mark = null;
    },
    // fixed 為真時不看位置，俯瞰和指定的門牌用。
    at(p, fixed) {
      if (fixed) return (here = start.id);
      const away = Math.hypot(p.x - start.eye[0], p.y - start.eye[1], p.z - start.eye[2]);
      let next = region(p);
      // 花海、五境和大街的機位，還在同一區就算沒離開。
      // 從塔外走進塔裡，不管離起點多近都算換了地方。
      const indoor = next[0] === 'T' && start.id[0] !== 'T';
      if ((away < (HOME[start.id] ?? 0) && !indoor) || (start.id === 'S01' && next === 'S01') || away < 0.5) next = start.id;
      // 站在分界上不來回切換，走出幾公尺才算數。
      if (next !== here && (!mark || Math.hypot(p.x - mark.x, p.y - mark.y, p.z - mark.z) > 5)) {
        here = next;
        mark = { x: p.x, y: p.y, z: p.z };
      }
      return here;
    },
    get id() {
      return here;
    },
    get roamed() {
      return !!mark;
    },
  };
}
