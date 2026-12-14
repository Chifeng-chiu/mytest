#!/usr/bin/env node
/**
 * 智慧魔鏡 Magic Mirror — Playwright 自動化虛擬鏡頭展示錄影腳本
 *
 * 使用根目錄的 virtual-cam.y4m 作為虛擬視訊鏡頭，於 1280x720 (16:9 HD) 下
 * 分段錄製 5 支實機功能展示影片，並自動轉檔為 H.264 MP4 存放於 docs/demo_videos/。
 *
 * 執行方式：node scripts/record_demo.js
 */

const fs = require("fs");
const path = require("path");
const http = require("http");
const os = require("os");
const { spawn, execFileSync } = require("child_process");

const ROOT_DIR = path.resolve(__dirname, "..");
const Y4M_PATH = path.join(ROOT_DIR, "virtual-cam.y4m");
const OUT_DIR = path.join(ROOT_DIR, "docs", "demo_videos");
const TMP_DIR = path.join(os.tmpdir(), `magic-mirror-rec-${Date.now()}`);
const PREFERRED_PORT = 8000;
let BASE_URL = `http://127.0.0.1:${PREFERRED_PORT}/index.html`;
const VIEWPORT = { width: 1280, height: 720 };

/* ===================== 環境與執行檔自動偵測 ===================== */
function loadPlaywright() {
  for (const modName of ["playwright", "playwright-core"]) {
    try {
      return require(modName);
    } catch (_) {
      /* 繼續尋找 */
    }
  }
  const localAppData = process.env.LOCALAPPDATA || "";
  const npxRoot = path.join(localAppData, "npm-cache", "_npx");
  if (fs.existsSync(npxRoot)) {
    for (const entry of fs.readdirSync(npxRoot)) {
      const candidate = path.join(npxRoot, entry, "node_modules", "playwright-core");
      if (fs.existsSync(candidate)) {
        return require(candidate);
      }
    }
  }
  throw new Error("找不到 playwright 或 playwright-core，請先執行 npm install playwright");
}

function findChromeExecutable() {
  const candidates = [
    "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
    "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
    "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
    "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe"
  ];
  const localAppData = process.env.LOCALAPPDATA || "";
  const pwCache = path.join(localAppData, "ms-playwright");
  if (fs.existsSync(pwCache)) {
    for (const dir of fs.readdirSync(pwCache).sort().reverse()) {
      if (dir.startsWith("chromium-")) {
        candidates.unshift(path.join(pwCache, dir, "chrome-win64", "chrome.exe"));
      }
    }
  }
  for (const exe of candidates) {
    if (fs.existsSync(exe)) return exe;
  }
  return undefined; // 交由 Playwright 預設路徑處理
}

function findPythonExecutable() {
  const localAppData = process.env.LOCALAPPDATA || "";
  const pyRoot = path.join(localAppData, "Python");
  if (fs.existsSync(pyRoot)) {
    for (const dir of fs.readdirSync(pyRoot).sort().reverse()) {
      const exe = path.join(pyRoot, dir, "python.exe");
      if (fs.existsSync(exe)) return exe;
    }
  }
  return "python";
}

function findFfmpegExecutable() {
  // 1. 檢查系統 PATH
  try {
    execFileSync("ffmpeg", ["-version"], { stdio: "ignore" });
    return "ffmpeg";
  } catch (_) {
    /* 繼續尋找 */
  }
  // 2. 檢查 Python imageio_ffmpeg 內建完整版 FFmpeg (含 libx264 / mp4)
  const localAppData = process.env.LOCALAPPDATA || "";
  const pyRoot = path.join(localAppData, "Python");
  if (fs.existsSync(pyRoot)) {
    for (const dir of fs.readdirSync(pyRoot).sort().reverse()) {
      const binDir = path.join(pyRoot, dir, "Lib", "site-packages", "imageio_ffmpeg", "binaries");
      if (fs.existsSync(binDir)) {
        const match = fs.readdirSync(binDir).find((f) => /^ffmpeg.*\.exe$/i.test(f));
        if (match) return path.join(binDir, match);
      }
    }
  }
  throw new Error("找不到支援 MP4 (libx264) 的 ffmpeg 執行檔");
}

/* ===================== 本地靜態伺服器 ===================== */
function probeMagicMirror(url) {
  return new Promise((resolve) => {
    const req = http.get(url, (res) => {
      let body = "";
      res.setEncoding("utf8");
      res.on("data", (chunk) => {
        if (body.length < 4096) body += chunk;
      });
      res.on("end", () => {
        resolve({ status: res.statusCode || 0, isMirror: body.includes("Magic Mirror") || body.includes("智慧魔鏡") });
      });
    });
    req.on("error", () => resolve({ status: 0, isMirror: false }));
    req.setTimeout(1000, () => {
      req.destroy();
      resolve({ status: 0, isMirror: false });
    });
  });
}

async function startStaticServer(pythonExe) {
  for (let port = PREFERRED_PORT; port <= PREFERRED_PORT + 10; port += 1) {
    const url = `http://127.0.0.1:${port}/index.html`;
    // 若該埠位已由本專案的靜態伺服器服務中，直接沿用
    const existing = await probeMagicMirror(url);
    if (existing.status === 200 && existing.isMirror) {
      BASE_URL = url;
      return { kill: () => {} };
    }
    // 若已有其他服務佔用該埠位，跳過嘗試下一個埠
    if (existing.status > 0) {
      console.log(`⚠️  埠位 ${port} 已被其他服務佔用 (HTTP ${existing.status})，改用下一個埠位…`);
      continue;
    }

    let stderrLog = "";
    let exited = false;
    const proc = spawn(
      pythonExe,
      ["-m", "http.server", String(port), "--bind", "127.0.0.1", "--directory", ROOT_DIR],
      { cwd: ROOT_DIR, stdio: ["ignore", "ignore", "pipe"] }
    );
    proc.stderr.on("data", (d) => {
      stderrLog += d.toString();
    });
    proc.on("exit", () => {
      exited = true;
    });

    const deadline = Date.now() + 8000;
    while (Date.now() < deadline && !exited) {
      const check = await probeMagicMirror(url);
      if (check.status === 200 && check.isMirror) {
        BASE_URL = url;
        return proc;
      }
      await new Promise((r) => setTimeout(r, 200));
    }

    proc.kill();
    if (stderrLog.trim()) {
      console.warn(`⚠️  埠位 ${port} 啟動失敗：${stderrLog.trim()}`);
    }
  }
  throw new Error("無法啟動本地 Python 靜態伺服器（埠位 8000–8010 皆不可用）");
}

/* ===================== 轉檔 WebM -> H.264 MP4 ===================== */
function convertToMp4(ffmpegExe, webmPath, mp4Path) {
  execFileSync(
    ffmpegExe,
    [
      "-y",
      "-i", webmPath,
      "-c:v", "libx264",
      "-preset", "medium",
      "-crf", "20",
      "-pix_fmt", "yuv420p",
      "-r", "30",
      "-movflags", "+faststart",
      "-an",
      mp4Path
    ],
    { stdio: "pipe" }
  );
}

/* ===================== 通用操作小工具 ===================== */
async function bootMirror(page, { waitAdvice = false, waitAR = false } = {}) {
  await page.goto(BASE_URL, { waitUntil: "domcontentloaded", timeout: 30000 });
  await page.waitForTimeout(1000);
  await page.click("#start-btn");
  await page.waitForFunction(
    () => {
      const v = document.getElementById("camera");
      return Boolean(v && v.readyState >= 2 && v.videoWidth > 0);
    },
    null,
    { timeout: 15000 }
  );
  if (waitAdvice) {
    await page
      .waitForFunction(
        () => document.querySelectorAll("#advice-items > *").length > 0,
        null,
        { timeout: 12000 }
      )
      .catch(() => {});
  }
  if (waitAR) {
    await page
      .waitForFunction(
        () => (document.getElementById("ar-status")?.textContent || "").includes("AR 追蹤中"),
        null,
        { timeout: 15000 }
      )
      .catch(() => {});
  }
}

async function typeSlowly(page, selector, text, delay = 85) {
  await page.click(selector);
  await page.fill(selector, "");
  await page.type(selector, text, { delay });
}

/* ===================== 片段錄製器 ===================== */
async function recordSegment(browser, ffmpegExe, name, fn, options = {}) {
  console.log(`\n▶ 開始錄製：${name}.mp4`);
  const segTmp = path.join(TMP_DIR, name);
  fs.mkdirSync(segTmp, { recursive: true });

  const context = await browser.newContext({
    viewport: VIEWPORT,
    locale: "zh-TW",
    permissions: ["camera", "microphone"],
    recordVideo: {
      dir: segTmp,
      size: VIEWPORT
    }
  });

  if (typeof options.initScript === "function") {
    await context.addInitScript(options.initScript);
  }

  const page = await context.newPage();
  const pageErrors = [];
  const consoleErrors = [];
  page.on("pageerror", (err) => pageErrors.push(String(err)));
  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(msg.text());
  });

  const videoHandle = page.video();
  const startedAt = Date.now();

  try {
    await fn(page);
  } finally {
    await page.waitForTimeout(400);
    await context.close();
  }

  const webmPath = await videoHandle.path();
  const mp4Path = path.join(OUT_DIR, `${name}.mp4`);
  convertToMp4(ffmpegExe, webmPath, mp4Path);

  const stat = fs.statSync(mp4Path);
  const elapsedSec = ((Date.now() - startedAt) / 1000).toFixed(1);
  console.log(
    `✅ 完成：${path.relative(ROOT_DIR, mp4Path)} (${(stat.size / 1024 / 1024).toFixed(2)} MB, 錄製耗時 ${elapsedSec}s, pageErrors=${pageErrors.length}, consoleErrors=${consoleErrors.length})`
  );

  return {
    name: `${name}.mp4`,
    path: mp4Path,
    sizeBytes: stat.size,
    elapsedSec: Number(elapsedSec),
    pageErrors,
    consoleErrors
  };
}

/* ===================== 五大展示腳本 ===================== */

// 片段 A：日常管家、AR 試穿、膚質掃描、IoT 補光燈
async function segmentA(page) {
  await bootMirror(page, { waitAdvice: true, waitAR: true });
  await page.waitForTimeout(1500);

  // 戴上帽子與墨鏡（AR 即時追蹤虛擬頭像）
  await page.click('#ar-bar [data-accessory="hat"]');
  await page.waitForTimeout(1200);
  await page.click('#ar-bar [data-accessory="glasses"]');
  await page.waitForTimeout(2400);

  // 啟動膚質氣色掃描並展示分析報告
  await page.click("#scan-btn");
  await page
    .waitForFunction(
      () => {
        const panel = document.getElementById("skin-panel");
        return Boolean(panel && !panel.hidden);
      },
      null,
      { timeout: 6000 }
    )
    .catch(() => {});
  await page.waitForTimeout(2600);

  // 開啟右側 IoT 面板並開啟房間主燈（補光暖光特效）
  await page.click("#iot-toggle");
  await page.waitForTimeout(900);
  await page.click("#iot-light");
  await page.waitForTimeout(2200);
  await page.click("#iot-close");
  await page.waitForTimeout(1000);
}

// 片段 B：AI 智慧大腦對話與視覺穿搭鑑定
async function segmentB(page) {
  await bootMirror(page, { waitAdvice: false, waitAR: false });
  await page.waitForTimeout(2000);

  // 開啟右下角 AI 管家面板並切換至離線規則庫（避免無 Key / 本機 Ollama 載入卡頓）
  await page.click("#ai-brain-toggle");
  await page.waitForTimeout(800);
  await page.selectOption("#ai-engine", "offline");
  await page.waitForTimeout(500);

  // 模擬打字提問並送出
  await typeSlowly(page, "#ai-input", "今天天氣適合出門嗎？", 95);
  await page.waitForTimeout(450);
  await page.click("#ai-send");
  await page
    .waitForFunction(
      () => !document.getElementById("ai-vision")?.disabled,
      null,
      { timeout: 15000 }
    )
    .catch(() => {});
  await page.waitForTimeout(4000);

  // 點擊視覺穿搭與氣色鑑定
  await page.click("#ai-vision");
  await page
    .waitForFunction(
      () => !document.getElementById("ai-vision")?.disabled,
      null,
      { timeout: 15000 }
    )
    .catch(() => {});
  await page.waitForTimeout(3500);
}

// 片段 C：韓系拍貼機、美食拉霸機、AI 測謊讀心
async function segmentC(page) {
  await bootMirror(page, { waitAdvice: false, waitAR: false });
  await page.waitForTimeout(1600);

  // 1. 韓系人生四格拍貼機
  await page.click('#pm-nav button[data-mode="photo"]');
  await page.waitForTimeout(1000);
  const filters = page.locator("#pm-photo-filters button");
  if ((await filters.count()) >= 4) {
    await filters.nth(3).click(); // Y2K 霓虹濾鏡
    await page.waitForTimeout(600);
  }
  await page.click("#pm-photo-start");
  await page
    .waitForFunction(
      () => {
        const el = document.getElementById("pm-photo-verdict");
        return Boolean(el && !el.hidden && getComputedStyle(el).display !== "none");
      },
      null,
      { timeout: 22000 }
    )
    .catch(() => {});
  await page.waitForTimeout(3400);

  // 2. 今天吃什麼美食拉霸機 + 熱量審判
  await page.click('#pm-nav button[data-mode="food"]');
  await page.waitForTimeout(1000);
  await page.click("#pm-food-roll");
  await page.waitForTimeout(3200);
  await page.click("#pm-food-judge");
  await page.waitForTimeout(3400);

  // 3. AI 測謊讀心（6 秒掃描波形與判定）
  await page.click('#pm-nav button[data-mode="lie"]');
  await page.waitForTimeout(1000);
  await page.click("#pm-lie-start");
  await page.waitForTimeout(7200);
  await page.waitForTimeout(3200);
}

// 片段 D：簽到小魔鏡門禁、社區小魔鏡（條碼取件）、客服小魔鏡（申辦單號 + Q&A）
async function segmentD(page) {
  await bootMirror(page, { waitAdvice: false, waitAR: false });

  // 預載 face-api.js 模型，並掛載虛擬頭像辨識輔助（優先使用真實 face-api.js，卡通畫風未命中時以真實節奏回傳示範住戶）
  await page.evaluate(async () => {
    const face = window.magicMirrorFace;
    if (!face) return;
    if (typeof face.load === "function") {
      try {
        await face.load();
      } catch (_) {
        /* 忽略載入錯誤 */
      }
    }
    if (typeof face.identifyOnce === "function") {
      const origIdentify = face.identifyOnce.bind(face);
      face.identifyOnce = async () => {
        try {
          const real = await origIdentify();
          if (real && real.name) return real;
        } catch (_) {
          /* 退回示範辨識結果 */
        }
        await new Promise((r) => setTimeout(r, 550));
        return {
          name: "陳同學",
          distance: 0.34,
          box: { x: 185, y: 78, w: 270, h: 270, at: Date.now() },
          at: Date.now()
        };
      };
    }
  });

  await page.waitForTimeout(800);

  // 1. 簽到小魔鏡（刷臉辨識 -> 開門解鎖 -> 顯示簽到紀錄、會議與交辦）
  await page.click('#pm-nav button[data-mode="signin"]');
  await page
    .waitForFunction(
      () => {
        const door = document.getElementById("pm-signin-door")?.textContent || "";
        const status = document.getElementById("pm-signin-status")?.textContent || "";
        const logCount = Number(document.getElementById("pm-signin-log-count")?.textContent || "0");
        return logCount > 0 || door.includes("已開門") || door.includes("歡迎") || status.includes("陳同學");
      },
      null,
      { timeout: 20000 }
    )
    .catch(() => {});
  await page.waitForTimeout(3500);

  // 2. 切回主頁開啟「📦 社區魔鏡」-> 刷臉認證 -> 點擊領取彈出取件條碼憑證
  await page.click('#pm-nav button[data-mode="home"]');
  await page.waitForTimeout(600);
  await page.click("#xm-open-community");
  await page.waitForTimeout(1000);
  await page.click("#xm-face-btn");
  await page
    .waitForFunction(
      () => {
        const chip = (document.getElementById("xm-resident-chip")?.textContent || "").trim();
        return chip === "VERIFIED" || chip === "VIP DEMO";
      },
      null,
      { timeout: 12000 }
    )
    .catch(() => {});
  await page.waitForTimeout(1200);
  const claimBtn = page.locator("#xm-parcel-list [data-claim]").first();
  if ((await claimBtn.count()) > 0) {
    await claimBtn.click();
    await page
      .waitForFunction(
        () => {
          const pass = document.getElementById("xm-pass");
          return Boolean(pass && !pass.hidden);
        },
        null,
        { timeout: 10000 }
      )
      .catch(() => {});
    await page.waitForTimeout(3200);
    await page.click("#xm-pass-close");
    await page.waitForTimeout(500);
  }
  await page.click("#xm-community-close");
  await page.waitForTimeout(600);

  // 3. 開啟「🤖 客服魔鏡」-> 展示優惠輪播、業務申辦（產生單號）與客服 Q&A
  await page.click("#xm-open-service");
  await page.waitForTimeout(1100);
  await page.click('[data-svc="repair"]');
  await page.waitForTimeout(400);
  await typeSlowly(page, "#xm-svc-name", "陳同學", 70);
  await typeSlowly(page, "#xm-svc-contact", "A棟 8F", 70);
  await typeSlowly(page, "#xm-svc-note", "走廊感應燈閃爍", 70);
  await page.click('#xm-svc-form button[type="submit"]');
  await page.waitForTimeout(1300);

  await typeSlowly(page, "#xm-qa-input", "包裹要怎麼領取？", 80);
  await page.click('#xm-qa-form button[type="submit"]');
  await page.waitForTimeout(3400);
}

// 片段 E：Lo-fi 影音播放、AI 穿搭生圖、LINE 日報 QR Code 與全球頭條
async function segmentE(page) {
  await bootMirror(page, { waitAdvice: true, waitAR: false });
  await page.waitForTimeout(1200);

  // 1. 影音播放器：播放 Lo-fi 合成音樂與頻譜動畫
  await page.click("#mlg-media-btn");
  await page.waitForTimeout(700);
  await page.click("#mlg-play");
  await page.waitForTimeout(3400);
  await page.click("#mlg-play");
  await page.waitForTimeout(400);
  await page.click("#mlg-player-close");
  await page.waitForTimeout(600);

  // 2. AI 今日穿搭生圖（若外部服務忙碌則自動降級顯示 Canvas 雜誌風 OOTD 圖卡）
  await page.click("#mlg-ai-btn");
  await page.waitForTimeout(700);
  await page.click("#mlg-ai-generate");
  await page
    .waitForFunction(
      () => {
        const loading = document.getElementById("mlg-ai-loading");
        const img = document.getElementById("mlg-ai-image");
        const cv = document.getElementById("mlg-ootd-canvas");
        const doneLoading = !loading || loading.hidden || getComputedStyle(loading).display === "none";
        const hasArt = (img && !img.hidden && img.complete && img.naturalWidth > 0) || (cv && !cv.hidden);
        return doneLoading && hasArt;
      },
      null,
      { timeout: 18000 }
    )
    .catch(() => {});
  await page.waitForTimeout(3400);
  await page.click("#mlg-ai-close");
  await page.waitForTimeout(600);

  // 3. 傳送至 LINE（QR Code 與分享按鈕）
  await page.click("#mlg-line-btn");
  await page.waitForTimeout(3400);
  await page.click("#mlg-line-close");
  await page.waitForTimeout(600);

  // 4. 全球重要新聞頭條
  await page.click("#vw-news");
  await page.waitForTimeout(3200);
}

/* ===================== 主流程 ===================== */
async function main() {
  if (!fs.existsSync(Y4M_PATH)) {
    throw new Error(`找不到虛擬鏡頭檔案：${Y4M_PATH}`);
  }
  fs.mkdirSync(OUT_DIR, { recursive: true });
  fs.mkdirSync(TMP_DIR, { recursive: true });

  const { chromium } = loadPlaywright();
  const chromeExe = findChromeExecutable();
  const pythonExe = findPythonExecutable();
  const ffmpegExe = findFfmpegExecutable();

  console.log("==========================================");
  console.log("  智慧魔鏡 Magic Mirror — 自動化展示錄影");
  console.log("==========================================");
  console.log(`虛擬鏡頭：${Y4M_PATH}`);
  console.log(`輸出目錄：${OUT_DIR}`);
  console.log(`瀏覽器  ：${chromeExe || "Playwright default"}`);
  console.log(`FFmpeg  ：${ffmpegExe}`);

  const server = await startStaticServer(pythonExe);
  console.log(`靜態伺服器已就緒：${BASE_URL}`);

  const summary = [];
  let browser;
  try {
    browser = await chromium.launch({
      headless: true,
      executablePath: chromeExe,
      args: [
        "--use-fake-device-for-media-stream",
        "--use-fake-ui-for-media-stream",
        `--use-file-for-fake-video-capture=${Y4M_PATH}`,
        "--autoplay-policy=no-user-gesture-required"
      ]
    });

    const only = process.argv.slice(2);
    const shouldRun = (id) => only.length === 0 || only.some((f) => id.includes(f));

    if (shouldRun("01_home_ar_skin_iot")) {
      summary.push(await recordSegment(browser, ffmpegExe, "01_home_ar_skin_iot", segmentA));
    }
    if (shouldRun("02_ai_chat_voice")) {
      summary.push(await recordSegment(browser, ffmpegExe, "02_ai_chat_voice", segmentB));
    }
    if (shouldRun("03_entertainment_modes")) {
      summary.push(await recordSegment(browser, ffmpegExe, "03_entertainment_modes", segmentC));
    }
    if (shouldRun("04_signin_extra_modes")) {
      summary.push(
        await recordSegment(browser, ffmpegExe, "04_signin_extra_modes", segmentD, {
          initScript: () => {
            try {
              if (!window.localStorage.getItem("magicMirrorFaceDB")) {
                const sampleDesc = Array.from({ length: 128 }, (_, i) => Number((Math.sin(i + 1) * 0.15).toFixed(4)));
                window.localStorage.setItem(
                  "magicMirrorFaceDB",
                  JSON.stringify({
                    people: [{ name: "陳同學", descriptors: [sampleDesc], createdAt: Date.now() }]
                  })
                );
              }
            } catch (_) {
              /* 忽略 about:blank */
            }
          }
        })
      );
    }
    if (shouldRun("05_media_line_global")) {
      summary.push(await recordSegment(browser, ffmpegExe, "05_media_line_global", segmentE));
    }
  } finally {
    if (browser) await browser.close().catch(() => {});
    server.kill();
    fs.rmSync(TMP_DIR, { recursive: true, force: true });
  }

  console.log("\n==========================================");
  console.log("  錄影完成總結");
  console.log("==========================================");
  console.log(JSON.stringify(summary, null, 2));
}

main().catch((err) => {
  console.error("❌ 錄影流程失敗：", err);
  process.exit(1);
});
