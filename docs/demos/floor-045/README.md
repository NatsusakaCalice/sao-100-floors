---
ai_assisted: true
human_reviewed: false
ai_role: "協助建模、程式、翻譯、測試及文件，待層主審查"
---

# 第 045 層 · 琉璃水都與千瀑花園 v0.25.0

獨立探索預覽，未含人物、戰鬥及主線結算。從本專案根目錄執行 `python -m http.server 3000 --directory docs --bind 127.0.0.1`，使用支援 WebGL2 和 DecompressionStream 的瀏覽器。

- [門前巷道](./?view=r1&linkstart=0#courtyard) 從東坊步行。WASD 或搖桿移動，拖曳轉向。飛行時 Q/E 控制高度。
- [千花瀑布](./?view=r1&linkstart=0#mist) 可由湖畔飛覽。原場景和七環分開記錄落腳點。
- [英文入口](./?lang=en&view=r1&linkstart=0#pottery) 可按 Esc 切換語言、減少動態。存檔只在玩家操作後開啟。匯入將取代全塔存檔，請先匯出備份，測試使用隔離瀏覽器。dev=1 隱藏存檔操作。
- 從樓層目錄執行 `node --test routes.test.mjs` 驗證通路。模型資料為 gzip 壓縮的 JSON，副檔名 .bin，需透過 HTTP 提供原始位元組。

## 來源

程式碼沿用 MIT。Three.js 引用第 041 層，共用登入、選單、存檔與手機操作引用 docs/shared。cinema.js 沿用第一層光影模組署名。Blender 建築、花瀑與 Material Maker 運河材質由本層製作。以下環境與貼圖源自 [Poly Haven CC0](https://polyhaven.com/license)，投稿版另經 JPEG 編碼。

- [Square Cobblestone](https://polyhaven.com/a/square_cobblestone) · Sơn Nguyễn · 主街、小路、橋面
- [Rectangular Paving](https://polyhaven.com/a/rectangular_paving) · Dimitrios Savva · 廣場、人行石板
- [Old Stone Wall 02](https://polyhaven.com/a/old_stone_wall_02) · Charlotte Baglioni · 千瀑花園砌體與街屋基礎
- [Leafy Grass](https://polyhaven.com/a/leafy_grass) · Charlotte Baglioni · 地表細節
- [Mossy Rock](https://polyhaven.com/a/mossy_rock) · Rob Tuytel · 瀑崖。由 Blender MCP 匯入 1K 漫反射、OpenGL 法線及粗糙度，使用 3 m 尺度
- [Kloofendal 48d Partly Cloudy](https://polyhaven.com/a/kloofendal_48d_partly_cloudy_puresky) · Greg Zaal、Jarod Guest · 日景。2K HDR 經 Blender Standard 曝光 −0.65 轉 JPEG 93
- [Wasteland Clouds](https://polyhaven.com/a/wasteland_clouds_puresky) · Jarod Guest、Sergej Majboroda · 黃昏。2K HDR 經 Blender Standard 曝光 −1.15 轉 JPEG 93
