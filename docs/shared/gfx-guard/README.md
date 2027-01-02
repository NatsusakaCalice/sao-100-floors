# 3D 資源清理與安全降級

<!-- ai_assisted: true · human_reviewed: false -->

`gfx-guard.js` 是無套件依賴的 ES Module。第 80 層戰鬥試驗場 (`docs/shared/shell/index.html?floor=80&scene=arena`) 透過 S40 的 `scope` 掛載。直接開啟的樓層可沿用同一個模組，在 `pagehide` 或 S40 移除同源頁框前清理。

## Three.js 接入

在樓層自己的入口程式（例如 `docs/demos/floor-085/world.js`）載入模組，等 renderer、scene 和場景預設陰影設定完成後建立。下例使用既有 camera、尺寸更新函式及畫面更新函式。

```js
import { createGfxGuard } from '../../shared/gfx-guard/gfx-guard.js';

let raf;
const gfx = createGfxGuard({
  renderer, scene,
  onTierChange: resize,
  pauseLoop: () => cancelAnimationFrame(raf),
  resumeLoop() {
    resize();
    raf = requestAnimationFrame(frame);
  },
});

function resize() {
  if (gfx.state !== 'ready') return;
  renderer.setPixelRatio(gfx.pixelRatio());
  resizeViewport();
}

function frame(now) {
  raf = requestAnimationFrame(frame);
  if (!gfx.beginFrame(now)) return;
  update(now);
  gfx.render(scene, camera);
}

resize();
raf = requestAnimationFrame(frame);
```

受 S40 管理的原生樓層改用 `standalone: false`，把 `gfx.destroy()` 交給 `scope.defer()`，並沿用 `services.frame.onFrame((dt, now) => …)`。`destroy()` 可重複呼叫，會停止監測、取消復原工作、清理場景，再釋放樓層獨占的 renderer。外層照常負責移除畫布、釋放輸入和存檔。

## 換區與所有權

- 先掛上仍會使用的下一區，再呼叫 `gfx.disposeSubtree(oldZone)`。舊區從父節點移除。工具掃描目前場景剩餘的節點，保留它們還在使用的幾何、材質、貼圖與其依賴。場景外保留的下一區可透過 `{ liveRoots: [nextZone] }` 傳入。
- 共用快取、角色資源及跨場景材質用 `gfx.protect(...values)`、建立時的 `keep`，或 `userData.persistent = true` 標示。快取擁有者負責最後一次釋放。常駐節點要換區時由樓層先移到持續存在的父節點。
- 未掛在場景樹的專用材質、RenderTarget 和其他可釋放物件用 `gfx.track(value)` 登記，離開整層時釋放。登記期間，它引用的貼圖也受保護。只屬於某一區的資源在換區時傳 `gfx.disposeSubtree(oldZone, { resources: [value] })`，一併取消登記並釋放。所有權交給別處時用 `gfx.untrack(value)`，只取消登記。
- 材質陣列、shader uniforms、場景背景及環境貼圖會一併查找。用 `onBeforeCompile` 注入的貼圖，把 uniforms 放在 `material.userData.uniforms` 或 `material.userData.shader` 才找得到。RenderTarget 要登記目標物件本身。`composer` 應擁有自己的內部 buffers，個別 pass 依其所有權登記，避免兩邊都清理同一個 pass。
- 場景節點自帶 `dispose()` 時會一併呼叫，例如 `BatchedMesh`、水面與反射面。自訂的 `dispose()` 只應釋放節點自己的資源，工具無法得知它內部動了哪些共用貼圖。燈光例外，陰影貼圖由工具逐一核對持有者。
- 預設關閉所擁有貼圖的 `ImageBitmap`。若其他頁內快取仍會使用底圖，先保護它，或在建立時傳 `closeImageBitmaps: false`，由快取負責關閉。
- `gfx.signal` 在離場時中止。載入器不支援 `AbortSignal` 時，回呼要先判斷 `gfx.signal.aborted`，並用 `disposeObjectSubtree(result.scene, { keep })` 處理此時才抵達的模型，避免重新掛到舊場景。

## 畫質與復原

| 檔位 | DPR 上限 | 陰影與後處理 |
| --- | --- | --- |
| `high` | 2，可由樓層覆寫 | 沿用樓層設定 |
| `medium` | 1.5 | 沿用樓層設定 |
| `low` | 1 | 關閉陰影，旁路可選的 composer |
| `safe` | 0.75 | 關閉陰影，旁路可選的 composer |

以現有 WebGL context 和可用裝置資訊選檔。網址的 `?gfx=high|medium|low|safe` 優先於一切，供無顯示卡的自動化測試強制開啟陰影與後處理。沒有網址參數時，偵測到軟體渲染一律採 `safe`，其餘用 `setPreference(tier)` 指定，`setPreference(null)` 恢復自動。需要控制粒子時可讀取 `gfx.config.particleScale`。

跨過陰影開關的換檔會釋放燈光的陰影貼圖，並讓場景內與已登記的受光材質重新編譯，當下可能頓一下。沒掛在場景上又編譯過的區域要先用 `gfx.track(zone)` 登記，才會一起更新。樓層若自行讀取 `light.shadow.map.texture`，低檔時它是 `null`，先看 `gfx.config.enableShadows`。

自動檔位在平均低於 22 FPS 持續約 4 秒後降一檔，兩次降檔至少間隔 30 秒。已使用 S25 動態解析度時傳 `dynres`，並在既有解析度函式把基準 DPR 先經 `gfx.pixelRatio()` 再乘上 `dynres.scale`。動態解析度到下限後才開始監測。刻意限幀或處於載入畫面時呼叫 `beginFrame(now, false)` 暫停測速。

WebGL 中斷時停止繪圖、顯示提示，復原後接回原場景。等待逾時時可重載 `?gfx=safe` 或回到觀測塔。在原生 WebGL 呼叫 `createGfxGuard({ canvas, gl, restore, pauseLoop, resumeLoop })`，由 `restore({ signal })` 重建 program、buffer、texture 及繪圖狀態。自己的更新迴圈等 `beginFrame(now)` 回傳 `true` 再執行繪圖指令。可釋放的原生資源可包成 `{ dispose() { … } }` 登記。WebGPU 裝置中斷使用自己的 `device.lost` 入口。

## 驗收

執行 `node --test docs/shared/gfx-guard/tests/*.test.mjs` 與 `python scripts/validate_integration.py`。瀏覽器開 `docs/shared/shell/index.html?floor=80&scene=arena&linkstart=0&gfx=safe`，用 `__shell.debug()` 核對畫質及 `__shell.travel(80, 'yard')` 測離場。用 WebGL 的 `WEBGL_lose_context` 擴充功能分別測立即復原及逾時重載，並核對 `__shell.lastUnmount` 的渲染器資源計數。
