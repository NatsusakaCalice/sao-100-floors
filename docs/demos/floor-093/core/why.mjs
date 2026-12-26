// 掉格的原因：網址加 ?why=1 才開，平常不建立、一點負擔都沒有。從別的機器打開試玩連結時一律開（game.mjs）。
//   sent(段落, 晚了幾毫秒)：一格的指令送出去之後叫。放一個記號，隔幾毫秒問一次顯示卡畫完了沒，一直問到畫完
//   slow(第幾秒)：這一格來晚了。看最近三格的紀錄（掉格常常晚一兩格才出現），分成三種：
//     顯示卡來不及：過了 13 毫秒去問，還沒畫完。每秒 60 次，一次只有 16.7 毫秒
//     瀏覽器在忙：該響的計時器、該開始畫的那一格晚了 6 毫秒以上，有別的事佔住（清記憶體、排版、網頁元素）
//     都不是：兩邊都準時，格子還是來晚了。多半是手機合成畫面，或系統搶走時間
//   text()：結果頁的那幾行
// 2026-12-26：電腦上重現不出 iPhone 的掉格，猜了三輪原因都不準，所以改成讓手機自己分辨。
// 這一份是從哪裡開的，寫在結果頁上。Node 測試沒有網址
const { hostname = '', pathname = '' } = globalThis.location ?? {};
export const HERE = /github\.io$/.test(hostname) ? '官網' : /\/proto\//.test(pathname) ? '試玩連結' : hostname || '沒有網址';
const { floor, max, min } = Math,
  FIRST = [4, 5, 6], // 第一次隔幾毫秒問：輪流換，三次加起來每一毫秒都量得到
  AGAIN = 3,
  LATE = 13,
  BUSY = 6,
  MOST = 60, // 問到這麼久還沒畫完就不問了
  BIN = 5; // 每幾秒一格

export function createWhy(gl, { now = () => performance.now(), later = (f, ms) => setTimeout(f, ms) } = {}) {
  let stages = new Map(),
    times = [],
    count = [0, 0, 0],
    turn = 0,
    recent = [];
  const at = (a, k) => {
    let left = a.reduce((x, y) => x + y, 0) * k;
    for (const [ms, n] of a.entries()) if ((left -= n) <= 0) return ms;
    return a.length;
  };
  return {
    reset() {
      stages = new Map();
      times = [];
      count = [0, 0, 0];
      recent = [];
    },
    sent(stage, lag = 0) {
      const from = now(),
        flag = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0),
        first = FIRST[turn++ % FIRST.length],
        // due：下一次該在第幾毫秒問；late：最多晚了幾毫秒；done：問到畫完了沒；gpu：過了 LATE 去問還沒畫完
        o = { from, due: first, late: lag, done: false, gpu: false };
      recent = [...recent.slice(-2), o];
      if (!flag) return;
      gl.flush();
      const ask = wait => {
        const t = now() - from,
          late = t - o.due;
        o.late = max(o.late, late);
        if (gl.getSyncParameter(flag, gl.SYNC_STATUS) !== gl.SIGNALED && t < MOST) {
          o.gpu ||= t >= LATE;
          o.due = t + AGAIN;
          return later(() => ask(AGAIN), AGAIN);
        }
        gl.deleteSync(flag);
        o.done = true;
        // 計時器自己晚到的那幾次，不知道是什麼時候畫完的，不算
        if (late > 2) return;
        const a = stages.get(stage) ?? stages.set(stage, new Array(MOST + 1).fill(0)).get(stage);
        a[min(MOST, floor(t - wait / 2))]++;
      };
      later(() => ask(first), first);
    },
    // 回傳 0 顯示卡來不及、1 瀏覽器在忙、2 都不是
    slow(sec) {
      const t = now();
      // 計時器到現在還沒響：從該響的時候算起
      for (const o of recent) if (!o.done) o.late = max(o.late, t - o.from - o.due);
      const k = recent.some(o => o.gpu) ? 0 : recent.some(o => o.late > BUSY) ? 1 : 2;
      count[k]++;
      const i = floor(sec / BIN);
      times[i] = (times[i] ?? 0) + 1;
      return k;
    },
    text() {
      const rows = [...stages].filter(([, a]) => a.reduce((x, y) => x + y, 0) >= 40);
      return (
        `掉格的原因：顯示卡來不及 ${count[0]}、瀏覽器在忙 ${count[1]}、都不是 ${count[2]}\n` +
        `一格多久畫完（毫秒，一般／最慢一成）：${rows.map(([k, a]) => `${k} ${at(a, 0.5)}／${at(a, 0.9)}`).join('、')}\n` +
        `每 ${BIN} 秒掉幾格：${Array.from(times, n => n ?? 0).join(' ')}\n`
      );
    },
  };
}
