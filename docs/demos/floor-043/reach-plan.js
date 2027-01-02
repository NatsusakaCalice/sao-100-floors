// 花和草畫到多遠，怎麼進場。每一株有自己的距離，走近時從根部長高，走遠時縮回去，不會忽然冒出來。
// 只有數字，Node 可以直接測。著色器裡是同一套算法。
const { max, min, sqrt } = Math;
const clamp = (v) => min(1, max(0, v));
const ease = (a, b, x) => ((x = clamp((x - a) / (b - a))), x * x * (3 - 2 * x));

// 單株的花。far 是最遠，floor 以內一株不少，step 是走多遠才重新排一次。
export const bloomReach = {
  field: (budget) => ({ far: budget < 0.75 ? 23 : 30, floor: 11, step: 1.12 }),
  realm: (budget) => ({ far: budget < 0.75 ? 16 : 24, floor: 9.5, step: 1.33 }),
};
// u 是這一株的籤，零到一。越大越早退場，遠處自然變疏。
export function reachOf(kind, u, budget) {
  const { far, floor } = bloomReach[kind](budget),
    v = u / budget;
  return kind === 'realm' ? max(floor, far * sqrt(clamp((1 - v) / 0.8))) : max(floor, v < 0.15 ? far : min(far, 21.1 * sqrt(clamp(1 - (v - 0.15) / 0.79))));
}
// 長到幾成高。換批之間人會走一小段，所以在距離還沒到以前就已經縮成零。
export const GROW = 4.6;
export const grown = (d, reach, step) => 1 - ease(reach - step - GROW, reach - step, d);
export const reachGLSL = (kind) => `uniform vec2 reachOf_;uniform float thrift;
float grown(float u,float d){float v=u/thrift,r=max(reachOf_.y,${kind === 'realm' ? 'reachOf_.x*sqrt(clamp((1.-v)/.8,0.,1.))' : 'v<.15?reachOf_.x:min(reachOf_.x,21.1*sqrt(clamp(1.-(v-.15)/.79,0.,1.)))'})-${bloomReach[kind](1).step.toFixed(2)};return 1.-smoothstep(r-${GROW.toFixed(2)},r,d);}
`;

// 中景的花叢。near 以內是單株的花，far 以外只剩地面的顏色。走 step 公尺才重新排，兩頭都先縮完。
export const swathe = {
  field: (budget) => ({ near: budget < 0.75 ? 6.5 : 10, blend: 8, far: budget < 0.75 ? 66 : 84, fall: budget < 0.75 ? 28 : 39, step: 6 }),
  realm: (budget) => ({ near: budget < 0.75 ? 6 : 8, blend: 8, far: budget < 0.75 ? 64 : 90, fall: budget < 0.75 ? 26 : 36, step: 5 }),
};
export const cover = (d, { near, blend, far, fall, step }) => ease(near, near + blend, d) * (1 - ease(far - step - fall, far - step, d));

// 山谷裡的石堆、礦柱和灌叢。
export const clutter = { far: 56, full: 42, step: 1.4 };
export const swell = (d) => 1 - ease(clutter.full, clutter.far - clutter.step, d);
