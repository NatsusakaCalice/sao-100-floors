// 花和草畫到多遠。每一株的位置從頭到尾不變，遠處看到的和走到腳邊的是同一株。
// 近處一株不少。再遠的花只剩兩三個像素，就按籤抽掉一部分，留下的畫大一點補回來，遠看一樣密。
// 只有數字，Node 可以直接測。著色器裡是同一套算法。
const { max, min } = Math;
const clamp = (v) => min(1, max(0, v));
const ease = (a, b, x) => ((x = clamp((x - a) / (b - a))), x * x * (3 - 2 * x));

// full 以內全畫。pow 是往外抽掉得多快。far 是最遠。step 是走多遠才重新排一次。big 是最多畫大幾倍。
export const reach = {
  field: (budget) => (budget < 0.75 ? { full: 10, pow: 1.8, far: 62, step: 1.2, big: 2.9 } : { full: 13, pow: 1.6, far: 84, step: 1.2, big: 2.7 }),
  realm: (budget) => (budget < 0.75 ? { full: 15, pow: 1.9, far: 72, step: 1.33, big: 2.9 } : { full: 23, pow: 1.75, far: 112, step: 1.33, big: 2.5 }),
};
// 離這麼遠時還留幾成。
export const keepAt = (d, { full, pow }) => (d <= full ? 1 : (full / d) ** pow);
// u 是這一株的籤，零到一。籤越小看得越遠。
export const limitOf = (u, { full, pow, far }) => min(far, full * u ** (-1 / pow));
// 抽掉的那幾株在退場前慢慢縮小。換批之間人會走一小段，所以提早縮完。
export const shown = (d, u, o) => {
  const l = limitOf(u, o) - o.step;
  return 1 - ease(l * 0.76, l, d);
};
export const swellAt = (d, o) => min(o.big, keepAt(d, o) ** -0.6);
export const reachGLSL = `uniform vec4 reach_;uniform float big_;
float shown(float u,float d){float l=min(reach_.z,reach_.x*pow(max(u,1e-4),-1./reach_.y))-reach_.w;return 1.-smoothstep(l*.76,l,d);}
float swellAt(float d){return min(big_,pow(d<=reach_.x?1.:pow(reach_.x/d,reach_.y),-.6));}
`;

// 山谷裡的石堆、礦柱和灌叢。遠到這裡只剩一小點，才讓它們縮小退場。
export const clutter = { far: 104, full: 80, step: 2.6, plain: 34 };
export const swell = (d) => 1 - ease(clutter.full, clutter.far - clutter.step, d);
