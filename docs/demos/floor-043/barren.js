// 五境裡哪些地方不長花：石板路、採石場的石台、礦軌和碼頭、窯口的峽道、熔岩邊、林道和城門口被踩實的地面。
// 傳回零到一，一是照常長，零是完全沒有。邊上參差不齊，不會像用尺切的。不碰畫面。
import { gate } from './layout.js';
import { drift } from './field-plan.js';
import { clearway as railway } from './rail-plan.js';
import { clearway as vale } from './kiln-plan.js';
import { HALF, RIM, SPAN, court, decks, roads, roadMid } from './quarry-plan.js';
import { shore } from './lava-plan.js';
import { altar, bend } from './root-plan.js';
import { local } from './realm-plan.js';

const { abs, hypot, max, min } = Math;
const ease = (a, b, x) => ((x = min(1, max(0, (x - a) / (b - a)))), x * x * (3 - 2 * x));
const shrine = local(2, altar);
export function room(i, x, r) {
  // 邊緣前後錯開幾十公分。
  const ragged = 0.7 * drift(x / 2.3, r / 2.9, 4021 + i);
  // 水門外是海，其他四門外都有人車進出。
  let free = i === 1 ? 1 : ease(0.75, 1.3, hypot(x / 15, (r - gate) / 24) + ragged * 0.12);
  if (!free) return 0;
  if (i === 0) {
    if (railway(x, r, 0.9 + ragged)) return 0;
    if (railway(x, r, 3)) free *= 0.4;
  } else if (i === 2) {
    if (r < shrine[1]) free *= ease(1.7, 4.4, abs(x - bend(r)) + ragged);
  } else if (i === 3) {
    if (vale(x, r, 0.8 + ragged)) return 0;
    free *= ease(1.1, 2.7, shore(x, r) + ragged * 0.5);
  } else if (i === 4) {
    const [from, to] = [decks[0].from, decks.at(-1).to];
    if (abs(x) < HALF + RIM.x && r > from - RIM.r && r < to + RIM.r) return 0;
    const o = r > SPAN[0] && r < SPAN[1] ? roads.find((q) => r >= q.from - 1 && r < q.to + 1) : null;
    if (o) free *= ease(0.75, 3.4, abs(x - roadMid(r)) - o.half + ragged);
    free *= ease(court.radius - 3, court.radius + 7, hypot(x - court.lx, r - court.lr) + ragged * 3);
  }
  return free;
}
