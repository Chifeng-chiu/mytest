<div align="center">

# 🪞 智慧魔鏡 · Magic Mirror

**免建置、零後端的瀏覽器全場景 AI 互動魔鏡 — 結合毒舌管家、128 維本地人臉辨識、AR 配件試穿、7 大互動模式與免動手語音喚醒。**

[![HTML5](https://img.shields.io/badge/HTML5-E34F26?style=for-the-badge&logo=html5&logoColor=white)](https://developer.mozilla.org/docs/Web/HTML)
[![CSS3](https://img.shields.io/badge/CSS3-1572B6?style=for-the-badge&logo=css3&logoColor=white)](https://developer.mozilla.org/docs/Web/CSS)
[![Vanilla JS](https://img.shields.io/badge/Vanilla_JS-ES6+-F7DF1E?style=for-the-badge&logo=javascript&logoColor=111827)](https://developer.mozilla.org/docs/Web/JavaScript)
[![MediaPipe](https://img.shields.io/badge/MediaPipe-Face_Mesh-0097A7?style=for-the-badge&logo=google&logoColor=white)](https://developers.google.com/mediapipe)
[![face-api.js](https://img.shields.io/badge/face--api.js-128D_Local_ID-6366F1?style=for-the-badge)](https://github.com/vladmandic/face-api)
[![Google Gemini](https://img.shields.io/badge/Google_Gemini-2.5_Flash-4285F4?style=for-the-badge&logo=googlegemini&logoColor=white)](https://ai.google.dev/)
[![Ollama](https://img.shields.io/badge/Ollama-Local_LLM-0F172A?style=for-the-badge&logo=ollama&logoColor=white)](https://ollama.com/)
[![Zero Backend](https://img.shields.io/badge/Zero_Backend-Static_SPA-10B981?style=for-the-badge)](./index.html)

</div>

---

## 📸 畫面預覽（Screenshots）

> 以下畫面皆於 `1440×900` 瀏覽器模擬視訊鏡頭環境實測擷取。

<table>
  <tr>
    <td width="50%" align="center">
      <img src="docs/screenshots/01-home-mirror.png" alt="主畫面：日常管家" /><br/>
      <sub><b>01 · 日常管家主畫面</b>：即時鏡像結合時間、金門天氣／PM2.5／UV、毒舌穿搭建議、待辦行程、運勢、ESPN 球賽與新聞跑馬燈。</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/screenshots/02-ai-brain.png" alt="AI 智慧大腦對話面板" /><br/>
      <sub><b>02 · AI 智慧大腦管家</b>：支援 Gemini → 本地 Ollama → 離線規則庫三引擎自動降級，以及鏡頭視覺穿搭／氣色鑑定與語音提問。</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center">
      <img src="docs/screenshots/03-photobooth.png" alt="韓系人生四格拍貼機" /><br/>
      <sub><b>03 · 韓系人生四格拍貼機（模式 2）</b>：四款濾鏡（原圖／復古 CCD／質感黑白／Y2K 霓虹）、四連拍合成 PNG 下載與毒舌顏值評分。</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/screenshots/04-food-slot.png" alt="今天吃什麼美食拉霸機" /><br/>
      <sub><b>04 · 選擇障礙美食拉霸機（模式 3）</b>：依時段與天氣加權抽出主餐＋配餐＋飲料，並提供熱量／糖分／深蹲還債審判。</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center">
      <img src="docs/screenshots/05-lie-detector.png" alt="AI 測謊讀心模式" /><br/>
      <sub><b>05 · AI 微表情讀心測謊（模式 4）</b>：6 秒鏡頭即時波動分析、雙軌測謊波形圖、真實度判定與今日社交人設掃描。</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/screenshots/06-signin-faceid.png" alt="簽到小魔鏡與人臉辨識" /><br/>
      <sub><b>06 · 簽到小魔鏡門禁（模式 5）</b>：串接本地 128 維人臉辨識，自動記錄當日簽到、播放開門動畫並整合會議提醒與今日任務。</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center">
      <img src="docs/screenshots/07-community-mirror.png" alt="社區小魔鏡" /><br/>
      <sub><b>07 · 社區小魔鏡（模式 6）</b>：刷臉住戶認證、包裹與掛號管理、Canvas 一維取件條碼憑證與社區即時公告語音播報。</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/screenshots/08-service-mirror.png" alt="客服小魔鏡" /><br/>
      <sub><b>08 · 客服小魔鏡（模式 7）</b>：在地優惠活動輪播領碼、一鍵業務申辦與流水號追蹤、AI／離線客服 Q&amp;A 與招財事業運勢抽籤。</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center">
      <img src="docs/screenshots/09-media-player.png" alt="Lo-fi 與本機影音播放器" /><br/>
      <sub><b>09 · Lo-fi 合成與本機影音播放器</b>：內建 Web Audio 72 BPM Lo-fi 離線合成器、42 條即時頻譜視覺化，並支援拖放本機 MP3／MP4。</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/screenshots/10-ai-ootd-gen.png" alt="AI 今日穿搭生圖與離線 OOTD 圖卡" /><br/>
      <sub><b>10 · AI 今日穿搭生圖</b>：依金門氣溫與風格呼叫 Pollinations.ai 生成 OOTD；外部忙碌或逾時自動降級為 Canvas 雜誌風圖卡。</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center">
      <img src="docs/screenshots/11-line-digest.png" alt="傳送至 LINE 隨身日報" /><br/>
      <sub><b>11 · 傳送至 LINE 隨身日報</b>：彙整日期、金門天氣、穿搭建議與待辦清單，支援 QR Code 掃碼帶走、LINE 分享連結與 Webhook 測試。</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/screenshots/12-world-news.png" alt="全球重要新聞播報" /><br/>
      <sub><b>12 · 全球重要新聞與語音喚醒</b>：抓取 Google News 全球繁中即時頭條（失敗自動退回離線精選），支援一鍵播報與單則朗讀。</sub>
    </td>
  </tr>
</table>

---

## 🎬 實機功能展示影片（Demo Videos）

> 以下 5 支 `1280×720 (30fps H.264)` 影片皆透過 [`scripts/record_demo.js`](./scripts/record_demo.js) 搭配虛擬人像鏡頭自動錄製。

| 影片 | 涵蓋功能 | 時長 |
|---|---|---:|
| [`01_home_ar_skin_iot.mp4`](./docs/demo_videos/01_home_ar_skin_iot.mp4) | 日常管家、天氣與穿搭建議、MediaPipe AR 帽子／墨鏡追蹤、膚質氣色掃描、IoT 補光燈 | 31.9s |
| [`02_ai_chat_voice.mp4`](./docs/demo_videos/02_ai_chat_voice.mp4) | AI 智慧大腦對話面板、模擬打字問答與中央台詞同步、視覺穿搭與氣色鑑定 | 23.3s |
| [`03_entertainment_modes.mp4`](./docs/demo_videos/03_entertainment_modes.mp4) | 韓系 Y2K 人生四格拍貼機、選擇障礙美食拉霸＋熱量審判、6 秒 AI 微表情測謊讀心 | 47.3s |
| [`04_signin_extra_modes.mp4`](./docs/demo_videos/04_signin_extra_modes.mp4) | 簽到小魔鏡刷臉開門解鎖與會議任務、社區魔鏡包裹條碼憑證、客服魔鏡優惠／申辦單號／Q&A | 64.4s |
| [`05_media_line_global.mp4`](./docs/demo_videos/05_media_line_global.mp4) | Lo-fi 合成音樂與即時頻譜、AI 今日穿搭生圖、LINE 隨身日報 QR Code、全球重要新聞 | 39.0s |

---

## ✨ 核心特色與功能模組

本專案以 **核心單頁 `index.html` ＋ 6 個獨立 IIFE 外掛模組** 建構，不依賴前端框架、打包器或後端伺服器，透過全域事件與對外 API 協作，並在外部資源失效時全面支援優雅降級。

| 模組檔案 | 定位 | 核心功能亮點 |
|---|---|---|
| [`index.html`](./index.html) | 核心頁面與日常管家 | 全螢幕鏡像鏡頭、整秒校準時鐘、Open-Meteo 天氣／PM2.5／UV、毒舌穿搭建議（打字機＋TTS）、MediaPipe 468 點 AR 配件試穿（帽子／墨鏡／圍巾）、膚質氣色分析、待辦行程、每日固定種子運勢、ESPN NBA／MLB 球賽、Google News 台灣跑馬燈、模擬 e-family IoT、Web Speech 聲控 |
| [`ai-brain.js`](./ai-brain.js) | 三引擎 AI 智慧大腦 | **自動降級鏈**（`Gemini 2.5 Flash` → 本地 `Ollama` → 內建離線規則庫）、鏡頭截圖視覺穿搭／氣色鑑定、語音提問、本機 `localStorage` API Key 管理（對外暴露 `window.magicMirrorAI`） |
| [`party-modes.js`](./party-modes.js) | 五大互動模式（1–5） | 頂部模式導覽列與鍵盤 `1`–`5` 切換：日常管家、韓系人生四格拍貼機、選擇障礙美食拉霸機（含熱量／Gemini 食物審判）、AI 微表情測謊讀心、簽到小魔鏡門禁（含會議提醒與任務共用） |
| [`face-id.js`](./face-id.js) | 本地 128 維人臉辨識 | 動態載入 `face-api.js`（TinyFaceDetector + 68 Landmarks + 128D RecognitionNet），多幀平均註冊、歐氏距離 `< 0.6` 比對、時段語音問候，影像全程不上傳伺服器（對外暴露 `window.magicMirrorFace`） |
| [`media-line-gen.js`](./media-line-gen.js) | 多媒體／AI 生圖／LINE 日報 | 左下角工具列：72 BPM Web Audio Lo-fi 合成器與本機 MP3／MP4 頻譜播放器、Pollinations.ai 穿搭生圖（HTTP 異常／逾時自動降級為 Canvas 1024×1280 OOTD 圖卡）、LINE 隨身日報 QR Code／分享／Webhook |
| [`extra-modes.js`](./extra-modes.js) | 社區（6）與客服（7）擴充 | **社區小魔鏡**：刷臉認證、包裹收發與 FNV-1a Canvas 一維取件條碼、社區公告播報；**客服小魔鏡**：優惠輪播複製、一鍵業務申辦 `#SRV-YYYY-NNN` 四階段進度追蹤、AI／離線 Q&A 與商業運勢 |
| [`voice-wake.js`](./voice-wake.js) | 免動手喚醒與全球頭條 | 背景監聽「魔鏡／嘿魔鏡／小魔鏡」喚醒詞（含防自聽回音冷卻、叮咚音效與頂部字幕）、跨模組語音路由，以及 Google News 全球重要新聞抓取與語音播報 |

---

## 🏗️ 系統架構圖

```mermaid
flowchart TB
  subgraph Browser["瀏覽器執行環境（Zero Backend · Vanilla JS SPA）"]
    subgraph Core["核心層：index.html"]
      UI["HTML 版面 + CSS 霓虹毛玻璃視覺"]
      CORE["核心 JS<br/>時鐘 / 天氣 / 鏡頭 / AR Face Mesh / 膚質<br/>待辦 / 新聞 / 運勢 / 球賽 / IoT / 聲控"]
    end

    subgraph Ext["擴充模組層（6 個獨立 IIFE 外掛）"]
      AI["ai-brain.js<br/>三引擎 AI 對話與視覺鑑定"]
      PARTY["party-modes.js<br/>五大互動模式（1–5）"]
      FACE["face-id.js<br/>本地 128 維人臉辨識"]
      MLG["media-line-gen.js<br/>Lo-fi 影音 / AI 穿搭生圖 / LINE 日報"]
      EXTRA["extra-modes.js<br/>社區（6）/ 客服（7）小魔鏡"]
      WAKE["voice-wake.js<br/>免動手喚醒與全球新聞"]
    end

    subgraph WebAPI["瀏覽器原生 Web API"]
      CAM["getUserMedia 視訊鏡頭"]
      SPEECH["SpeechRecognition / speechSynthesis"]
      AUDIO["Web Audio API（合成器 / FFT / 音效）"]
      CANVAS["Canvas 2D（AR / 拍貼 / 條碼 / OOTD）"]
      STORE["localStorage（12 組本機儲存鍵）"]
    end

    UI --> CORE
    CORE --> WebAPI
    AI --> WebAPI
    PARTY --> WebAPI
    FACE --> WebAPI
    MLG --> WebAPI
    EXTRA --> WebAPI
    WAKE --> WebAPI

    PARTY --> FACE
    EXTRA --> FACE
    EXTRA --> AI
    WAKE --> PARTY
    WAKE --> EXTRA
    WAKE --> AI
  end

  subgraph External["外部服務與公開資料（全數具備離線降級）"]
    GEMINI["Google Gemini 2.5 Flash API"]
    OLLAMA["本地 Ollama（localhost:11434）"]
    METEO["Open-Meteo 天氣 / 空氣品質"]
    NEWS["Google News RSS（台灣 & 全球）"]
    ESPN["ESPN NBA / MLB Scoreboard"]
    CDN["jsDelivr CDN（MediaPipe / face-api.js）"]
    POLLIN["Pollinations.ai（AI 穿搭生圖）"]
    QR["QRServer & LINE Share / Webhook"]
  end

  AI --> GEMINI
  AI --> OLLAMA
  PARTY --> GEMINI
  CORE --> METEO
  CORE --> NEWS
  WAKE --> NEWS
  CORE --> ESPN
  CORE --> CDN
  FACE --> CDN
  MLG --> POLLIN
  MLG --> QR
```

> 更深入的分層設計、資料模型與狀態機說明，請參閱 [`專案架構報告.md`](./專案架構報告.md)。

---

## 🚀 快速開始（Quick Start）

> **重要提醒**：請勿直接雙擊 `index.html` 以 `file://` 開啟，瀏覽器僅在 `http://127.0.0.1`、`http://localhost` 或 `https://` 安全來源下才會授權視訊鏡頭與麥克風。

### 1. 啟動本機靜態伺服器

- **Windows 一鍵啟動（最簡單）**：雙擊專案根目錄的 [`start-mirror.bat`](./start-mirror.bat)，腳本會自動在 `127.0.0.1:8000` 啟動 Python 靜態伺服器並開啟瀏覽器。
- **跨平台指令啟動（Windows / macOS / Linux）**：

```bash
python -m http.server 8000 --bind 127.0.0.1
```

啟動後以 **Chrome 或 Edge** 開啟：

```text
http://127.0.0.1:8000/index.html
```

點擊畫面中央的 **「點擊啟動魔鏡」** 並允許鏡頭與麥克風權限即可開始體驗。

### 2. 設定 Google Gemini API Key（選配）

1. 點擊右下角 **「🧠 AI 管家」** 開啟對話面板。
2. 點擊面板右上角的 **🔑 鑰匙圖示**。
3. 前往 [Google AI Studio](https://aistudio.google.com/apikey) 取得免費 API Key 並貼上儲存。
4. 即可解鎖即時文字對話、**鏡頭視覺穿搭／氣色鑑定** 與 **美食熱量視覺審判**。

### 3. 開啟本地 Ollama CORS 支援（選配，完全離線 LLM）

若想使用本機端 [Ollama](https://ollama.com/) 模型（例如 `qwen2.5`、`llama3.2`、`gemma3` 或視覺模型 `llava`），啟動服務前請先允許瀏覽器跨域存取：

- **Windows PowerShell**：
  ```powershell
  $env:OLLAMA_ORIGINS="*"; ollama serve
  ```
- **macOS / Linux**：
  ```bash
  OLLAMA_ORIGINS="*" ollama serve
  ```

接著在「🧠 AI 管家」將引擎設為 **自動** 或 **本地 Ollama**，系統將自動偵測 `localhost:11434` 已下載模型。

---

## ⌨️ 快捷鍵與語音指令速查表

### 鍵盤快捷鍵

| 快捷鍵 | 功能 | 對應模組 |
|---|---|---|
| `1` | 切換至 **🪞 日常管家**（主畫面） | `party-modes.js` |
| `2` | 切換至 **📸 韓系人生四格拍貼機** | `party-modes.js` |
| `3` | 切換至 **🎰 今天吃什麼美食拉霸機** | `party-modes.js` |
| `4` | 切換至 **🚨 AI 測謊讀心** | `party-modes.js` |
| `5` | 切換至 **🪪 簽到小魔鏡門禁** | `party-modes.js` |
| `6` | 開啟 **📦 社區小魔鏡**（包裹／條碼／公告） | `extra-modes.js` |
| `7` | 開啟 **🤖 客服小魔鏡**（優惠／申辦／Q&A） | `extra-modes.js` |
| `Esc` | 關閉目前開啟的彈窗或子視窗 | 全模組 |

### 語音指令速查

| 觸發方式 | 支援關鍵字範例 | 執行動作 |
|---|---|---|
| 底部 **「🎙️ 語音聲控」**（點擊或長按） | `掃描膚質` / `皮膚` / `氣色` | 啟動臉部膚質氣色分析 |
| 底部 **「🎙️ 語音聲控」** | `帽子` / `墨鏡` / `圍巾` / `清除配件` | 開關或清除 MediaPipe AR 配件 |
| 底部 **「🎙️ 語音聲控」** | `開燈` / `關燈` / `冷氣` / `掃地機器人` | 切換模擬 IoT 智慧家庭與補光燈 |
| 底部 **「🎙️ 語音聲控」** | `報新聞` / `今日運勢` | 語音朗讀台灣頭條、待辦或今日運勢 |
| 底部 **「👂 語音喚醒」**（免動手常駐） | `魔鏡，全球新聞` / `嘿魔鏡，國際頭條` | 開啟全球重要新聞並自動播報前 3 則 |
| 底部 **「👂 語音喚醒」** | `魔鏡，我要拍貼` / `今天吃什麼` / `測謊` / `簽到` | 自動切換至對應互動模式（2–5） |
| 底部 **「👂 語音喚醒」** | `魔鏡，查包裹` / `魔鏡，客服報修` | 開啟社區小魔鏡（6）或客服小魔鏡（7） |
| 底部 **「👂 語音喚醒」** | `魔鏡，[任意問題]` | 自動轉交 AI 智慧大腦回答並朗讀 |

---

## ✅ 測試結果與目錄結構

### 自動化驗收摘要（2026-12-13）

| 檢查項目 | 執行方式 | 結果 |
|---|---|---|
| 全部 JS 語法檢查（7 檔） | `node --check *.js` | ✅ **7 / 7 通過**（0 語法錯誤） |
| 人臉模組離線煙霧測試 | `node smoke-face-id.js` | ✅ **PASS**（降級路徑 ＋ `Float32Array` 轉換 ＋ `FaceMatcher` 驗證通過） |
| 瀏覽器 E2E 全流程驗收 | Playwright Chromium（`1440×900` 模擬鏡頭） | ✅ **12 個核心場景全數通過**，Uncaught `pageerror`: **0**，主畫面版面重疊：**0** |
| 離線降級驗證 | AI 管家離線提問、客服離線 FAQ、Pollinations HTTP 503 備援 | ✅ 皆正常降級為離線回覆與 Canvas OOTD 圖卡 |

### 專案目錄結構

```text
magic-mirror/
├─ index.html              # 主頁面（4,405 行）：核心版面、樣式、鏡頭、AR、天氣、運勢、球賽、聲控
├─ ai-brain.js             # AI 大腦（1,801 行）：Gemini / Ollama / 離線三引擎與視覺鑑定
├─ party-modes.js          # 五大互動模式（4,138 行）：日常、拍貼、美食拉霸、測謊、簽到
├─ face-id.js              # 人臉辨識（951 行）：face-api.js 128 維註冊、比對與問候
├─ media-line-gen.js       # 多媒體與日報（2,462 行）：Lo-fi 合成／本機播放、AI 生圖、LINE 日報
├─ extra-modes.js          # 社區與客服擴充（2,160 行）：社區小魔鏡（6）、客服小魔鏡（7）
├─ voice-wake.js           # 語音喚醒與新聞（1,235 行）：免動手喚醒路由、全球頭條播報
├─ smoke-face-id.js        # 開發輔助（192 行）：face-id.js 離線煙霧測試
├─ start-mirror.bat        # Windows 本機伺服器一鍵啟動器
├─ docs/
│  └─ screenshots/         # 12 張 1440×900 實機驗收截圖（01–12）
├─ 專案架構報告.md           # 完整系統架構與模組互動技術報告
├─ 專案報告.md               # 課程專題報告文件
├─ .gitignore              # Git 忽略規則
└─ README.md               # 專案說明文件
```

---

## 🔒 隱私與免責聲明

- **本機隱私優先**：所有人臉辨識推論皆透過 `face-api.js` 於瀏覽器端完成，影像**不會上傳至外部伺服器**；已註冊的人臉特徵（僅保存 128 維數值向量，非原始照片）、Gemini API Key、待辦與簽到紀錄皆僅存於使用者裝置的 `localStorage`（清除瀏覽器網站資料即可完整刪除）。
- **API Key 安全提醒**：前端直接儲存 API Key 僅適用於本機端展示與個人專題；若未來需公開部署至網際網路，請務必改以無狀態後端代理呼叫外部 AI API。
- **互動娛樂性質說明**：本專案中的 **膚質氣色分析、拍貼顏值評分、AI 測謊心率／真實度、食物熱量與深蹲估算、每日運勢與 e-family 智慧家庭面板** 皆屬互動展示與娛樂模擬用途，並非醫療診斷、科學量測、營養計算或真實高安全門禁系統。
