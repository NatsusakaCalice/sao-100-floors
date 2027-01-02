// 純數學：不碰 three.js，地形和測試也能直接用
export const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
export const wrapA = a => { a = (a + Math.PI) % (Math.PI * 2); if (a < 0) a += Math.PI * 2; return a - Math.PI; };
export const dampA = (a, b, k, dt) => a + wrapA(b - a) * (1 - Math.exp(-k * dt));
export const TAU = Math.PI * 2;
export const rng = (s = 1) => () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const H = (x, y) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
export const hash2 = H;
export const noise = (x, y, per = 0) => {
  const i = Math.floor(x), j = Math.floor(y); let a = x - i, b = y - j; a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b);
  const w = v => per ? ((v % per) + per) % per : v;
  return lerp(lerp(H(w(i), w(j)), H(w(i + 1), w(j)), a), lerp(H(w(i), w(j + 1)), H(w(i + 1), w(j + 1)), a), b);
};
export const fbm = (x, y, o = 4, per = 0) => { let s = 0, a = .5, n = 0; for (let i = 0; i < o; i++) { s += a * noise(x, y, per); n += a; x *= 2; y *= 2; per *= 2; a *= .5; } return s / n; };
// 可拼接的雜訊貼圖：R 大塊、G 裂紋、B 細粒、A 中頻
