import { random } from './chance.js';
import { R, gate, corner, half, span, tower } from './layout.js';

// 地形的純計算部分。不碰畫布與場景，主執行緒和背景執行緒共用同一份，結果逐位相同。
// 也不載入三維引擎，背景執行緒一啟動就能開工。以下幾個小函式的算式與引擎相同。
const { sin, cos } = Math;
const smooth = (x, min, max) => (x <= min ? 0 : x >= max ? 1 : (x = (x - min) / (max - min)) * x * (3 - 2 * x));
const lerp = (a, b, t) => (1 - t) * a + t * b;
const linear = (c) => (c < 0.04045 ? c * 0.0773993808 : Math.pow(c * 0.9478672986 + 0.0521327014, 2.4));
const tint = (hex) => [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255].map((c) => linear(c / 255));
// 與瀏覽器內建的 Math.hypot 逐位相同，但快上許多。
function hypot(a, b) {
  a = Math.abs(a);
  b = Math.abs(b);
  const max = a > b ? a : b;
  if (max === 0) return 0;
  a /= max;
  b /= max;
  return Math.sqrt(a * a + b * b) * max;
}
export const basins = [57, -2, 14, 3, 39];
const colors = [0xffb534, 0x1d85ae, 0x56612a, 0xef4514, 0xc47142];
export function fb(x, z) {
  return (
    0.5 +
    0.205 * sin(x * 0.021 + cos(z * 0.019) * 2) +
    0.155 * cos(z * 0.041 + x * 0.023) +
    0.09 * sin(x * 0.077 - z * 0.05) +
    0.039 * sin(z * 0.214 + x * 0.247) +
    0.019 * sin(x * 0.28 + z * 0.12 + cos(x * 0.04) * 3)
  );
}
export function height(i, field, x, r) {
  if (field) {
    const edge = Math.min(r - corner - Math.abs(x) * Math.tan(half), R - hypot(r, x));
    const roll =
      4.1 * sin(r * 0.033 + x * 0.021 + i) +
      2.6 * sin(0.053 * x - 0.032 * r) +
      2.7 * cos(0.027 * r + 0.034 * x);
    const bank = Math.abs(x - 85 * sin(0.009 * r));
    const mask = Math.min(1, Math.max(0, edge / 40));
    const lip = Math.min(
      1,
      Math.max(0, edge) / (30 + 9 * sin(0.031 * r + 0.037 * x) + 4 * cos(0.064 * r)),
    );
    // 花門外是一條緩坡，兩旁才陡。近中線的地方照走道升高，越往兩邊越像原本的山坡。
    const valley = 1 - smooth(Math.abs(x), 10, 34),
      rise = smooth(r - corner, 10, 104);
    const hill =
      (14 +
        roll * 0.63 +
        6.4 * cos(0.035 * (r - 1137) + x * 0.006) +
        1.8 * sin(x * 0.024) +
        0.62 * sin(x * 0.06 + 0.12 * r)) *
      lerp(
        i === 0 || i === 1 || i === 3
          ? smooth(edge, 0, 26 + 2 * sin(x * 0.14 + r * 0.2))
          : lip * lip * (3 - 2 * lip),
        Math.min(1, edge > 0 ? rise : 0),
        valley,
      );
    return i === 2
      ? mask *
          (1.6 +
            Math.min(1, Math.max(0, bank - 2.7) / 2) * 1.1 +
            Math.min(1, Math.max(0, bank - 7) / 90) * (12 + roll))
      : hill *
          (i === 0 || i === 1
            ? 1 - 0.67 * smooth((i ? -x : x) + 0.42 * (r - 1146), -6, 49)
            : 1);
  }
  const edge = Math.min(r - gate, ((R - r) * span) / (R - gate) - Math.abs(x));
  // 五個牆角外是花門的門廊。隔壁境域的地面在那裡壓平、低一點，不從石板底下冒出來。
  const nook = hypot(span - Math.abs(x), r - gate),
    dip = 0.4 * (1 - smooth(nook, 22, 34));
  const mask = Math.max(0, Math.min(1, edge / 100)) * smooth(nook, 26, 92);
  const n = fb(x, r);
  const run = x + 44 * sin(r * 0.009) + 11 * sin(r * 0.029);
  const crest = Math.abs(sin(0.022 * run + 0.39 * sin(r * 0.037) + 0.12 * sin(0.137 * x + 0.19 * r)));
  const ridge = 1 - Math.pow(crest, 0.61);
  const basin = Math.max(
    0,
    Math.min(
      1,
      (Math.max(Math.abs(x + 9 * sin((r - tower) * 0.039)) * 0.91, Math.abs(r - tower) * 0.75) -
        34 -
        7 * sin(x * 0.052 + r * 0.11)) /
        74,
    ),
  );
  const terrain = (base) => lerp(basins[i], base, basin * basin * (3 - 2 * basin)) - dip;
  if (i === 0)
    return terrain(
      mask *
        (19 + 177 * Math.pow(Math.max(n, 0), 1.56) + 68 * ridge + 17 * sin(0.025 * r + 0.016 * run)) *
        (0.245 + 0.755 * smooth(Math.abs(run), 21, 199)),
    );
  if (i === 4)
    return terrain(
      mask *
        (15 +
          Math.floor(
            (fb(x * 0.24, r * 0.16) + 0.13 * sin(0.044 * r + 0.012 * x + 0.73 * sin(0.04 * x))) * 8,
          ) *
            7.7 +
          5 * n +
          3 * ridge +
          2 * sin(r * 0.064 + x * 0.034)),
    );
  if (i === 2) return terrain(mask * (10 + 8 * fb(x * 0.41, r * 0.37)));
  return terrain(mask * (4 * n + 8 * Math.min(1, Math.max(0, (x - 28 + sin(0.074 * r) * 8) * 0.24))));
}
// 由高到低排序，同高的維持原來先後。合併排序，不必每次比較都呼叫函式。
function descend(order, key) {
  let from = order,
    to = new Int32Array(order.length);
  const n = order.length;
  for (let run = 1; run < n; run *= 2) {
    for (let lo = 0; lo < n; lo += 2 * run) {
      const mid = Math.min(lo + run, n),
        hi = Math.min(lo + 2 * run, n);
      let a = lo,
        b = mid;
      for (let k = lo; k < hi; k++)
        to[k] = a < mid && (b >= hi || key[from[a]] >= key[from[b]]) ? from[a++] : from[b++];
    }
    [from, to] = [to, from];
  }
  return from;
}
// 在原地形網格按匯流量切出沖溝，限制坡面碎屑高度。保留分區接縫及中心平地。
function erode(pos, nx, ny, rock) {
  const stride = nx + 1,
    count = pos.length / 3,
    list = [],
    flow = new Float32Array(count),
    y = new Float64Array(count);
  for (let v = 0; v < count; v++) y[v] = pos[3 * v + 1];
  for (let j = 2; j < ny - 3; j++)
    for (let k = 2; k < nx - 1; k++) {
      const v = j * stride + k;
      if (hypot(pos[3 * v], pos[3 * v + 2] + tower) > 60) list.push(v);
    }
  let order = Int32Array.from(list);
  const offsets = Int32Array.of(-1, 1, stride, -stride, stride + 1, stride - 1, 1 - stride, -stride - 1);
  for (let t = 0; t < 3; t++) {
    const delta = new Float32Array(count);
    flow.fill(1);
    order = descend(order, y);
    for (let n = 0; n < order.length; n++) {
      const v = order[n],
        here = y[v];
      let slope = 0,
        best = v;
      // 前四個是正鄰格，後四個是斜鄰格。
      for (let o = 0; o < 8; o++) {
        const w = v + offsets[o],
          drop = (here - y[w]) / (o < 4 ? 1 : 1.41);
        if (drop > slope) {
          slope = drop;
          best = w;
        }
      }
      if (best === v) continue;
      flow[best] += flow[v] * 0.91;
      const cut = Math.min(slope * 0.28, Math.log(1 + flow[v]) * (rock ? 1.26 : 1.04));
      const talus = Math.max(0, slope - (rock ? 7 : 3)) * 0.19;
      delta[v] -= cut + talus;
      delta[best] += 0.19 * cut + 0.77 * talus;
    }
    for (let n = 0; n < order.length; n++) {
      const v = order[n];
      y[v] = Math.max(0.12, y[v] + delta[v]);
    }
  }
  for (let v = 0; v < count; v++) pos[3 * v + 1] = y[v];
}
// 水滴在三角區的參數網格內追蹤。下坡攜砂，坡度減緩後把沉積分給四個鄰點。
export function runoff(pos, rgb, nx, ny, gold) {
  const row = nx + 1,
    n = row * (ny + 1),
    rng = random(gold ? 427 : 621);
  const h = new Float32Array(n),
    mask = new Float32Array(n),
    water = new Float32Array(n);
  for (let k = 0; k < n; k++) {
    h[k] = pos[3 * k + 1];
    const x = pos[3 * k],
      z = pos[3 * k + 2];
    mask[k] =
      smooth(Math.min(k % row, nx - (k % row), k / row, ny - k / row), 2, 10) *
      smooth(hypot(x, z + tower), 56, 112);
  }
  // 每走一步都要取樣，所以直接寫在迴圈裡，不為每一步建立物件。
  for (let j = 0; j < n * 0.46; j++) {
    let x = 3 + rng() * (nx - 6),
      z = 3 + rng() * (ny - 6),
      dx = 0,
      dz = 0,
      v = 1,
      w = 1,
      silt = 0;
    let i = Math.floor(x),
      a = x - i,
      b = z - Math.floor(z),
      k = i + row * Math.floor(z);
    let p = h[k],
      q = h[k + 1],
      s = h[k + row],
      o = h[k + row + 1];
    let level = (p * (1 - a) + q * a) * (1 - b) + (s * (1 - a) + o * a) * b,
      gx = (q - p) * (1 - b) + (o - s) * b,
      gy = (s - p) * (1 - a) + (o - q) * a;
    for (let t = 0; t < 34; t++) {
      if (mask[k] === 0) break;
      const scale = Math.max(0.32, 1 - z / ny);
      dx = 0.4 * dx - (0.6 * gx) / scale;
      dz = 0.4 * dz - 0.6 * gy;
      const l = hypot(dx, dz);
      if (l < 0.0001) break;
      dx /= l;
      dz /= l;
      x += dx;
      z += dz;
      if (x < 2 || x >= nx - 2 || z < 2 || z >= ny - 2) break;
      i = Math.floor(x);
      const j2 = Math.floor(z),
        a2 = x - i,
        b2 = z - j2,
        k2 = i + row * j2;
      p = h[k2];
      q = h[k2 + 1];
      s = h[k2 + row];
      o = h[k2 + row + 1];
      const level2 = (p * (1 - a2) + q * a2) * (1 - b2) + (s * (1 - a2) + o * a2) * b2;
      gx = (q - p) * (1 - b2) + (o - s) * b2;
      gy = (s - p) * (1 - a2) + (o - q) * a2;
      const drop = level - level2,
        cap = Math.min(9, Math.max(0.02, drop) * v * w * 0.38);
      if (drop < 0 || silt > cap) {
        const amount = (drop < 0 ? Math.min(-drop, silt) : 0.39 * (silt - cap)) * mask[k];
        h[k] += amount * (1 - a) * (1 - b);
        h[k + 1] += amount * a * (1 - b);
        h[k + row] += amount * (1 - a) * b;
        h[k + row + 1] += amount * a * b;
        silt -= amount;
      } else {
        const amount = Math.min(drop, (cap - silt) * (gold ? 0.19 : 0.28), 0.85) * mask[k];
        h[k] -= amount * 0.52;
        h[k - 1] -= amount * 0.12;
        h[k + 1] -= amount * 0.12;
        h[k - row] -= amount * 0.12;
        h[k + row] -= amount * 0.12;
        silt += amount;
      }
      water[k] += w;
      v = Math.sqrt(Math.max(0.02, Math.min(36, v * v + drop * 0.63)));
      w *= 0.958;
      k = k2;
      a = a2;
      b = b2;
      level = level2;
    }
  }
  for (let k = 0; k < n; k++) {
    if (!mask[k]) continue;
    const delta = h[k] - pos[k * 3 + 1],
      f = mask[k];
    const stain = f * (Math.min(0.33, Math.log1p(water[k]) * 0.083) + 0.09 * Math.tanh(-delta));
    pos[k * 3 + 1] += f * delta;
    rgb[k * 3] *= 1 - stain;
    rgb[k * 3 + 1] *= 1 - stain * 1.14;
    rgb[k * 3 + 2] *= 1 - stain * 0.53;
  }
}
export const rockX = 324,
  rockY = 398;
// 每個頂點的法線，由相鄰三角形按面積加總。
function normals(position, index) {
  const out = new Float32Array(position.length);
  for (let u = 0; u < index.length; u += 3) {
    const a = 3 * index[u],
      b = 3 * index[u + 1],
      c = 3 * index[u + 2];
    const cx = position[c] - position[b],
      cy = position[c + 1] - position[b + 1],
      cz = position[c + 2] - position[b + 2];
    const ax = position[a] - position[b],
      ay = position[a + 1] - position[b + 1],
      az = position[a + 2] - position[b + 2];
    const x = cy * az - cz * ay,
      y = cz * ax - cx * az,
      z = cx * ay - cy * ax;
    out[a] += x;
    out[a + 1] += y;
    out[a + 2] += z;
    out[b] += x;
    out[b + 1] += y;
    out[b + 2] += z;
    out[c] += x;
    out[c + 1] += y;
    out[c + 2] += z;
  }
  for (let k = 0; k < out.length; k += 3) {
    const x = out[k],
      y = out[k + 1],
      z = out[k + 2],
      s = 1 / (Math.sqrt(x * x + y * y + z * z) || 1);
    out[k] = x * s;
    out[k + 1] = y * s;
    out[k + 2] = z * s;
  }
  return out;
}
// 傳回各頂點屬性的陣列，由主執行緒組成幾何。
// 相鄰的 8×8 格連續排列，保留邊角小塊與遠景接縫額外的三角形。
export function terrainBlocks(nx, ny, stride, emit) {
  const width = 8 * stride;
  const ends = new Uint32Array(Math.ceil(nx / width) * Math.ceil(ny / width));
  let size = 0, block = 0;
  for (let j = 0; j < ny; j += width)
    for (let k = 0; k < nx; k += width) {
      const bottom = Math.min(j + width, ny), right = Math.min(k + width, nx);
      for (let y = j; y < bottom; y += stride)
        for (let x = k; x < right; x += stride) size += emit(x, y);
      ends[block++] = size;
    }
  return ends;
}
export function relief(i, field) {
  const nx = field ? 228 : rockX,
    ny = field ? 228 : rockY,
    count = (nx + 1) * (ny + 1);
  const pos = new Float64Array(count * 3),
    rgb = new Float64Array(count * 3),
    uv = new Float32Array(count * 2),
    index = new (count > 65535 ? Uint32Array : Uint16Array)(nx * ny * 6);
  const base = tint(field ? 0xffffff : colors[i]),
    path = tint(field ? 0x808275 : 0x806034);
  let v = 0,
    e = 0;
  for (let j = 0; j <= ny; j++)
    for (let k = 0; k <= nx; k++, v++) {
      const u = (2 * k) / nx - 1,
        t = j / ny;
      const r = field ? corner + (R * cos(u * half) - corner) * t : gate + (R - gate) * t;
      let x = field ? R * sin(u * half) * t : span * u * (1 - t);
      if (!field && (i === 0 || i === 4) && k > 0 && k < nx && j > 0 && j < ny) {
        x +=
          ((0.241 * sin(k * 182.23 + j * 79.8) + 0.108 * sin(k * 0.49 + j * 0.97)) *
            span *
            2 *
            (1 - t)) /
          nx;
      }
      pos[3 * v] = x;
      pos[3 * v + 1] = height(i, field, x, r);
      pos[3 * v + 2] = -r;
      uv[2 * v] = x / 32;
      uv[2 * v + 1] = r / 32;
      const f = 0.53 + 0.64 * fb(x * 0.38, r * 0.42) + 0.11 * sin(x * 0.029 + r * 0.067);
      const paved =
        i === 2 &&
        (field ? Math.abs(x - 85 * sin(r * 0.009)) < 4 : Math.abs(x - 32 * sin((r - gate) * 0.012)) < 10);
      for (let c = 0; c < 3; c++) rgb[3 * v + c] = paved ? path[c] : base[c] * f;
    }
  const ends = terrainBlocks(nx, ny, 1, (k, j) => {
    const a = j * (nx + 1) + k, b = a + nx + 1;
    index[e++] = a;
    index[e++] = a + 1;
    index[e++] = b;
    index[e++] = b;
    index[e++] = a + 1;
    index[e++] = b + 1;
    return 6;
  });
  if (!field && (i === 0 || i === 4)) {
    erode(pos, nx, ny, i === 0);
    runoff(pos, rgb, nx, ny, i === 0);
  }
  const position = new Float32Array(pos);
  return { index, ends, position, uv, color: new Float32Array(rgb), normal: normals(position, index) };
}
