// 人走過城裡留下的動靜：花往兩旁倒再彈回來、水面盪開的圈、螢火蟲往旁邊閃。
// 只有數字，不碰畫面，Node 可以直接測。畫法在 wisteria.js。
import { step } from './layout.js';
import { RING, STREAM, span, streamAt, streamWide } from './wisteria-plan.js';

const { abs, cos, exp, floor, hypot, max, min, sin } = Math;
const fract = (x) => x - floor(x);
const mod = (x, m) => x - m * floor(x / m);

// ---- 哪裡是水 ----
// 和 wisteria.js 的 stream() 同一條河，少了岸邊零碎的起伏。回傳離岸多遠，負的在水裡。
export function brook(x, z) {
  const u = x * sin(step) - z * cos(step),
    a = x * cos(step) + z * sin(step);
  if (u < 66 || u > 896 || a < -56 || a > -10) return 99;
  const c = streamAt(u),
    s = (streamAt(u + 0.5) - c) * 2,
    d = u < STREAM.from ? 99 : max(abs(a - c) / Math.sqrt(1 + s * s) - streamWide(u), u - STREAM.to);
  return min(d, hypot(u - STREAM.from + 2, a - streamAt(STREAM.from)) - STREAM.pool);
}
// 年輪穿過河的地方是一排踏腳石。
export function stepping(x, z) {
  const fr = fract(span(x, z) / RING),
    u = x * sin(step) - z * cos(step),
    across = x * cos(step) + z * sin(step) - streamAt(u);
  return hypot((0.5 - abs(fr - 0.5)) * RING * 0.85, mod(across, 1.3) - 0.65) < 0.56;
}
const wh = (x, y) => ((v) => fract(v * (v + 7.31) * 13.7))(fract(x * 0.7548777 + y * 0.5698403 + 0.137));
function wn(x, y) {
  const i = floor(x),
    j = floor(y),
    a = (x - i) ** 2 * (3 - 2 * (x - i)),
    b = (y - j) ** 2 * (3 - 2 * (y - j)),
    mix = (p, q, t) => p + (q - p) * t;
  return mix(mix(wh(i, j), wh(i + 1, j), a), mix(wh(i, j + 1), wh(i + 1, j + 1), a), b);
}
// 草地裡的池子。e 是 meadow()：離草地邊緣多遠，負的在草裡。
export const pool = (x, z, e) => min(wn(x / 29 + 77, z / 29 + 77) + 0.025 - 0.74, (-e - 2.2) * 0.05);
// 腳會陷進水裡幾公尺。站在踏腳石上是零。
export function wadeAt(x, z, e) {
  const d = brook(x, z);
  if (d < 0) return stepping(x, z) ? 0 : min(0.34, -d * 0.55);
  return min(0.24, max(0, pool(x, z, e)) * 2.6);
}

// ---- 腳步 ----
export const TRAIL = 14;
export const RINGS = 8;
// 被撥開的花多久彈回來：先停一下，再晃過頭一點點，慢慢站直。
export const spring = (age) => (age < 0.22 ? 1 : exp(-(age - 0.22) * 1.9) * cos((age - 0.22) * 4.6));

export function createStir() {
  // 每一格是 x、z、現在推多用力、留下多久了。第零格是人現在站的地方。
  const steps = Array.from({ length: TRAIL }, () => ({ x: 0, z: 0, push: 0, age: 99, born: 0 })),
    rings = Array.from({ length: RINGS }, () => ({ x: 0, z: 0, age: 99, size: 0 }));
  let last = null,
    lay = 1,
    ring = 0,
    stride = 0,
    speed = 0;
  const api = {
    steps,
    rings,
    get speed() {
      return speed;
    },
    // 還有東西沒有靜下來。
    get busy() {
      return steps.some((s, i) => i && s.age < 3) || rings.some((r) => r.age < 2.6);
    },
    clear() {
      last = null;
      speed = stride = 0;
      for (const s of steps) Object.assign(s, { push: 0, age: 99 });
      for (const r of rings) r.age = 99;
    },
    // hero 是人的位置，沒有人時為 null。wade 是腳下水深。回傳這一幀踩到什麼，給聲音用。
    update(dt, hero, wade = 0) {
      for (const s of steps) s.age += dt;
      for (const r of rings) r.age += dt;
      if (!hero) {
        if (last) api.clear();
        return null;
      }
      const moved = last ? hypot(hero.x - last.x, hero.z - last.z) : 0;
      // 傳送走了，舊的腳印不留。
      if (last && moved > 6) api.clear();
      const gone = last ? moved : 0;
      speed += ((dt > 0 ? gone / dt : 0) - speed) * (1 - exp(-dt * 9));
      const fresh = !last;
      last = { x: hero.x, z: hero.z };
      Object.assign(steps[0], { x: hero.x, z: hero.z, push: fresh ? 1 : min(1, steps[0].push + dt * 6), age: 99 });
      let trod = null;
      stride += gone;
      if (stride > 0.55) {
        stride = 0;
        Object.assign(steps[lay], { x: hero.x, z: hero.z, age: 0, born: min(1, speed / 6) });
        lay = (lay % (TRAIL - 1)) + 1;
        if (wade > 0.03) {
          Object.assign(rings[ring], { x: hero.x, z: hero.z, age: 0, size: 0.45 + 0.55 * min(1, speed / 6) });
          ring = (ring + 1) % RINGS;
        }
        trod = { wade, speed };
      }
      // 越舊的越鬆，輪到它被換掉時已經站直了。
      for (let i = 1; i < TRAIL; i++) {
        const s = steps[i],
          order = mod(lay - 1 - i, TRAIL - 1) / (TRAIL - 1);
        s.push = s.age > 3.2 ? 0 : spring(s.age) * (1 - order * order);
      }
      return trod;
    },
  };
  return api;
}

// ---- 螢火蟲 ----
// 平常的飛法在著色器裡照時間算，這裡算同一套位置，再替人身邊的那幾隻加上閃避。
export const FLIES = 900;
export const BOX = 66;
const some = (k, a) => (k * a + 0.137) % 1;
export const seedOf = (k) => [some(k, 0.754877), some(k, 0.56984), some(k, 0.438579), some(k, 0.3819)];
// 第 k 隻現在想待的地方。eye 是鏡頭，T 是時間。算法和 wisteria.js 的 fireflies 相同。
export function perch([x, y, z, w], T, eye, out = {}) {
  const ox = eye.x - BOX / 2,
    oz = eye.z - BOX / 2,
    hx = ox + mod(x * BOX - ox, BOX),
    hz = oz + mod(z * BOX - oz, BOX),
    a = w * 40,
    b = y * 40,
    rest = fract(y * 7.7) >= 0.72,
    far = rest ? 0.1 : 1.9;
  out.x = hx + (sin(T * 0.37 + a) + 0.55 * sin(T * 0.83 + b)) * far;
  out.z = hz + (cos(T * 0.31 + b) + 0.55 * cos(T * 0.91 + a)) * far;
  out.y = rest ? 1.45 + 0.35 * w : 1.6 + 1.9 * y * y + 0.34 * sin(T * 0.77 + a) + 0.16 * sin(T * 1.9 + b);
  return out;
}
// 身體多粗，一定不會飛進來。走得越快，越遠就開始閃。
export const BODY = 0.72;
export function createShy() {
  const seeds = Array.from({ length: FLIES }, (_, k) => seedOf(k)),
    // 每隻七個數：偏開多少、往哪裡飛多快、受驚幾成。
    off = new Float32Array(FLIES * 4),
    dash = new Float32Array(FLIES * 3),
    p = {};
  let awake = 0;
  return {
    off,
    dash,
    seeds,
    get awake() {
      return awake;
    },
    // bodies 是 { x, y, z, speed }。有東西在動就回傳 true，畫面才需要換資料。
    update(dt, T, eye, bodies) {
      const before = awake;
      awake = 0;
      const n = max(1, Math.ceil(dt / 0.034)),
        h = min(dt, 0.12) / n;
      for (let k = 0; k < FLIES; k++) {
        const i = k * 4,
          j = k * 3,
          loose = off[i + 3] !== 0;
        perch(seeds[k], T, eye, p);
        let near = false;
        for (const b of bodies) if (abs(p.x + off[i] - b.x) < 4 && abs(p.z + off[i + 2] - b.z) < 4) near = true;
        if (!near && !loose) continue;
        for (let q = 0; q < n; q++) {
          let ax = -off[i] * 1.5 - dash[j] * 2.3,
            ay = -off[i + 1] * 1.5 - dash[j + 1] * 2.3,
            az = -off[i + 2] * 1.5 - dash[j + 2] * 2.3;
          for (const b of bodies) {
            const dx = p.x + off[i] - b.x,
              dz = p.z + off[i + 2] - b.z,
              up = p.y + off[i + 1] - b.y,
              r = hypot(dx, dz) || 1e-3,
              reach = 1.35 + 0.22 * min(6, b.speed ?? 0);
            if (r > reach || up > 2.7 || up < -0.5) continue;
            const push = (1 - r / reach) * (up > 2 ? (2.7 - up) / 0.7 : 1),
              // 每一隻閃的方向偏一點，不會像被同一陣風吹走。
              turn = (seeds[k][3] - 0.5) * 1.3,
              ux = (dx * cos(turn) - dz * sin(turn)) / r,
              uz = (dx * sin(turn) + dz * cos(turn)) / r,
              force = push * (22 + 7 * min(6, b.speed ?? 0));
            ax += ux * force;
            az += uz * force;
            ay += force * (0.25 + 0.5 * seeds[k][1]);
            off[i + 3] = max(off[i + 3], min(1, push * 1.8));
          }
          dash[j] += ax * h;
          dash[j + 1] += ay * h;
          dash[j + 2] += az * h;
          off[i] += dash[j] * h;
          off[i + 1] += dash[j + 1] * h;
          off[i + 2] += dash[j + 2] * h;
        }
        // 無論如何不穿過身體。
        for (const b of bodies) {
          const dx = p.x + off[i] - b.x,
            dz = p.z + off[i + 2] - b.z,
            up = p.y + off[i + 1] - b.y,
            r = hypot(dx, dz);
          if (r >= BODY || up > 2.15 || up < -0.3) continue;
          const c = r > 1e-3 ? dx / r : 1,
            s = r > 1e-3 ? dz / r : 0;
          off[i] += c * (BODY - r);
          off[i + 2] += s * (BODY - r);
          const inward = min(0, dash[j] * c + dash[j + 2] * s);
          dash[j] -= inward * c;
          dash[j + 2] -= inward * s;
          off[i + 3] = max(off[i + 3], 0.6);
        }
        off[i + 3] *= exp(-dt * 0.9);
        const still = abs(off[i]) + abs(off[i + 1]) + abs(off[i + 2]) < 0.02 && abs(dash[j]) + abs(dash[j + 2]) < 0.02;
        if (still && off[i + 3] < 0.02 && !near) off[i] = off[i + 1] = off[i + 2] = off[i + 3] = dash[j] = dash[j + 1] = dash[j + 2] = 0;
        else {
          off[i + 3] = max(off[i + 3], 1e-4);
          awake++;
        }
      }
      return awake > 0 || before > 0;
    },
  };
}
