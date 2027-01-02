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

樓層若借用別人的 renderer，傳 `ownRenderer: false`，離場時只清場景，並還原陰影開關。

受 S40 管理的原生樓層改用 `standalone: false`，把 `gfx.destroy()` 交給 `scope.defer()`，並沿用 `services.frame.onFrame((dt, now) => …)`。`destroy()` 可重複呼叫，會停止監測、取消復原工作、清理場景，再釋放樓層獨占的 renderer。外層照常負責移除畫布、釋放輸入和存檔。

## 換區與所有權

- 先掛上仍會使用的下一區，再呼叫 `gfx.disposeSubtree(oldZone)`。舊區從父節點移除。工具掃描目前場景剩餘的節點，保留它們還在使用的幾何、材質、貼圖與其依賴。場景外保留的下一區可透過 `{ liveRoots: [nextZone] }` 傳入。
- 共用快取、角色資源及跨場景材質用 `gfx.protect(...values)`、建立時的 `keep`，或 `userData.persistent = true` 標示。快取擁有者負責最後一次釋放。常駐節點要換區時由樓層先移到持續存在的父節點。
- 未掛在場景樹的專用材質、RenderTarget 和其他可釋放物件用 `gfx.track(value)` 登記，離開整層時釋放。登記期間，它引用的貼圖也受保護。只屬於某一區的資源在換區時傳 `gfx.disposeSubtree(oldZone, { resources: [value] })`，一併取消登記並釋放。所有權交給別處時用 `gfx.untrack(value)`，只取消登記。
- 材質陣列、shader uniforms、場景背景及環境貼圖會一併查找。用 `onBeforeCompile` 直接塞進 `shader.uniforms` 的貼圖也找得到，前提是材質畫過一次。這類貼圖多半是模組共用的雜訊圖，換區時新區還沒畫過，看不出有沒有在用，所以先留著，下一次換區或離場再核對釋放。還沒畫過就要清掉的，放進 `material.userData.uniforms` 或用 `gfx.track()` 登記。單獨呼叫 `disposeObjectSubtree()` 時要傳 `renderer`。RenderTarget 要登記目標物件本身，`PMREMGenerator` 烤的環境貼圖也是，只掛 `scene.environment = target.texture` 找不到目標，主控台會提醒。`composer` 應擁有自己的內部 buffers，個別 pass 依其所有權登記，避免兩邊都清理同一個 pass。
- 場景節點自帶 `dispose()` 時會一併呼叫，例如 `BatchedMesh`、水面與反射面。自訂的 `dispose()` 只應釋放節點自己的資源，工具無法得知它內部動了哪些共用貼圖。燈光例外，陰影貼圖由工具逐一核對持有者。
- `ImageBitmap` 關掉就救不回來。換區時預設不關，所以和 S52 的休眠貼圖、S03 `shareSources` 可以直接並用，沒人引用的由瀏覽器回收。離開整層時才關閉。底圖要留給下一層用時傳 `closeImageBitmaps: false`，確定換區後不再用時傳 `true`。
- `gfx.signal` 在離場時中止。載入器不支援 `AbortSignal` 時，回呼要先判斷 `gfx.signal.aborted`，並用 `disposeObjectSubtree(result.scene, { keep })` 處理此時才抵達的模型，避免重新掛到舊場景。

## 畫質與復原

| 檔位 | DPR 上限 | 陰影與後處理 | `shadowMapScale` | `crowdScale`、`foliageScale` | `outlineLevel`（S34） |
| --- | --- | --- | --- | --- | --- |
| `high` | 1.55，可由樓層覆寫 | 沿用樓層設定 | 1 | 1、1 | `desktop` |
| `medium` | 1.25 | 沿用樓層設定 | 0.5 | 0.6、0.6 | `phone` |
| `low` | 1 | 關閉陰影，旁路可選的 composer | 0 | 0.25、0.25 | `off` |
| `safe` | 0.75 | 關閉陰影，旁路可選的 composer | 0 | 0.25、0.1 | `off` |

DPR 上限依技術手冊 §0，手機與平板一律不超過 1.25。工具只執行 DPR、陰影開關與 composer 旁路。其餘係數放在 `gfx.config`，由樓層在 `onTierChange` 套用，例如改 `light.shadow.mapSize` 後把舊的 `shadow.map` 釋放並設成 `null`。

網址的 `?gfx=high|medium|low|safe` 優先於一切，供無顯示卡的自動化測試強制開啟陰影與後處理。沒有網址參數時，偵測到軟體渲染一律採 `safe`，其餘用 `setPreference(tier)` 指定，`setPreference(null)` 恢復自動。需要控制粒子時可讀取 `gfx.config.particleScale`。

跨過陰影開關的換檔會釋放燈光的陰影貼圖。自動降檔把 `light.shadow.intensity` 歸零，不重新編譯 shader，所以戰鬥中不會多頓一下。玩家自己改畫質時才重新編譯，省下之後每幀的陰影取樣。使用時留意：

- 演出腳本可以照常每幀寫入 `light.shadow.intensity`。低檔期間寫入的值先記著，恢復陰影時套用最後一次的。期間讀到的是 0，累加或漸變的腳本請自己存目前值。
- 新加進場景的投影燈光會自動靜音。用 `gfx.render()` 時當幀生效，自行繪圖時下一次 `beginFrame()` 生效。
- 自寫的 `getShadow` 要乘上 `shadowIntensity`。做不到，或直接取樣 `directionalShadowMap` 時，傳 `recompileShadows: true`，自動降檔也會重新編譯。Three.js r166 以前沒有這個值，工具一律重新編譯。
- 樓層自行讀取 `light.shadow.map.texture` 時，低檔會是 `null`，工具擋不住，先看 `gfx.config.enableShadows`。
- 有後處理時，連同 `composer` 傳 `heavyPasses: [bloom, ssao]`。低檔只關這幾個 pass，場景仍畫進 composer，不會重新編譯。只傳 `composer` 會整個旁路，輸出色彩空間改變，Three.js 要重新編譯全部材質一次。輸出用的 pass 不要列進去。

自動檔位在平均低於 22 FPS 持續約 4 秒後降一檔，兩次降檔至少間隔 30 秒。已使用 S25 動態解析度時傳 `dynres`，並在既有解析度函式把基準 DPR 先經 `gfx.pixelRatio()` 再乘上 `dynres.scale`。動態解析度到下限後才算慢。平均低於 4 FPS 時不等它，因為它會把長幀當成載入而略過。單次停頓不會觸發。剛編譯 shader 的那一幀不計入，`disposeSubtree()` 之後重新計時並先等 2 秒。建場景超過 3 秒、刻意限幀或處於載入畫面時，仍要呼叫 `beginFrame(now, false)` 暫停測速。

WebGL 中斷時停止繪圖、顯示提示，復原後接回原場景。等待逾時時可重載或回到觀測塔。重載帶 `?gfx-fallback=safe`，先用安全檔，玩家在設定裡改過畫質就失效。

Three.js 只會重傳還留在記憶體的圖片和數字表。烤進 RenderTarget 的環境貼圖、只畫一次的離屏貼圖會變黑，用 `gfx.track(target, { rebake: () => … })` 一次登記清理和重烤，換區或 `untrack()` 時一起取消。和特定目標無關的用 `gfx.onRestore(({ signal }) => …)`，它回傳取消登記的函式。漏掉登記的 RenderTarget 貼圖會在主控台列出名稱。每幀重畫的傳 `rebake: false` 就不再提醒。用了 `onRestore` 或 `restore` 時工具無從核對，不會提醒。CPU 畫布做的 `CanvasTexture` 會自動重傳。靜態陰影由工具重畫。在原生 WebGL 呼叫 `createGfxGuard({ canvas, gl, restore, pauseLoop, resumeLoop })`，由 `restore({ signal })` 重建 program、buffer、texture 及繪圖狀態。自己的更新迴圈等 `beginFrame(now)` 回傳 `true` 再執行繪圖指令。可釋放的原生資源可包成 `{ dispose() { … } }` 登記。WebGPU 裝置中斷使用自己的 `device.lost` 入口。

## 驗收

`device-check.html` 是真機檢查頁：一萬兩千株實例植被、骨架角色、四十種 PBR 材質、烘焙接觸陰影和後處理。按一次就會量幀率、自動降檔、中斷恢復三次、往返換區十次，結果可以複製。目前只在無顯示卡的桌機瀏覽器跑過，還沒有真機結果。樓層接入前，至少在 iOS Safari 和一台中低階 Android 各跑一次。

執行 `node --test docs/shared/gfx-guard/tests/*.test.mjs` 與 `python scripts/validate_integration.py`。瀏覽器開 `docs/shared/shell/index.html?floor=80&scene=arena&linkstart=0&gfx=safe`，用 `__shell.debug()` 核對畫質及 `__shell.travel(80, 'yard')` 測離場。用 WebGL 的 `WEBGL_lose_context` 擴充功能分別測立即復原及逾時重載，並核對 `__shell.lastUnmount` 的渲染器資源計數。
