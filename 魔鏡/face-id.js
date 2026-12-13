/* =========================================================================
   智慧魔鏡 · 人臉辨識模組 (face-id.js)
   -------------------------------------------------------------------------
   😊 註冊家人面孔 → 鏡頭自動辨識 → 用語音跟主人打招呼
   - 由 index.html 以 <script src="face-id.js"></script> 引入（置於最後）
   - 使用 face-api.js（CDN 動態載入）＋ tinyFaceDetector / landmark / recognition
     三組模型，全部瀏覽器端離線推論，影像不外送
   - 辨識結果存 localStorage（magicMirrorFaceDB），只存 128 維臉部特徵向量
   - 對外接口：window.magicMirrorFace（提供事件給之後的簽到模式複用）
   - 需網路載入模型；無網路時自動降級為「人臉偵測不可用」不影響其他功能
   ========================================================================= */
(() => {
  "use strict";

  if (window.__FACE_ID__) return;
  window.__FACE_ID__ = true;

  /* ===================== 設定 ===================== */
  const LIB_URL =
    "https://cdn.jsdelivr.net/gh/justadudewhohacks/face-api.js@master/dist/face-api.min.js";
  const WEIGHTS_URL =
    "https://cdn.jsdelivr.net/gh/justadudewhohacks/face-api.js@master/weights";

  const STORE_KEY = "magicMirrorFaceDB";
  const MATCH_THRESHOLD = 0.6;      // 歐氏距離小於此值才算同一人
  const TICK_MS = 900;              // 辨識間隔
  const DETECT_INPUT = 416;         // 偵測輸入尺寸（速度／準度平衡）
  const ENROLL_MS = 6500;           // 註冊取樣時間
  const ENROLL_MAX = 6;             // 註冊最多取樣數
  const ENROLL_GAP_MS = 380;        // 取樣間隔
  const GREET_COOLDOWN_MS = 120000; // 同一人 2 分鐘內不重複問候
  const BOX_FRESH_MS = 2500;        // 畫面上方框的有效時間

  /* ===================== 小工具 ===================== */
  function node(tag, className, text) {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (text !== undefined && text !== null) el.textContent = text;
    return el;
  }

  const sleep = (ms) => new Promise((resolve) => window.setTimeout(resolve, ms));

  /* 語音播報前先洗掉表情符號與 Markdown（與 party-modes 同一套規則） */
  function speakable(text) {
    return String(text || "")
      .replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{FE00}-\u{FE0F}\u{1F1E6}-\u{1F1FF}]/gu, "")
      .replace(/[*#`_>~|]/g, "")
      .replace(/\s{2,}/g, " ")
      .trim();
  }

  function speak(text) {
    const clean = speakable(text);
    if (!clean || !("speechSynthesis" in window)) return;
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(clean);
      utter.lang = "zh-TW";
      utter.rate = 1.02;
      utter.pitch = 0.96;
      utter.volume = 1;
      const voices = window.speechSynthesis.getVoices() || [];
      const voice =
        voices.find((v) => /^zh[-_]TW/i.test(v.lang)) ||
        voices.find((v) => /^zh[-_]Hant/i.test(v.lang)) ||
        voices.find((v) => /^zh/i.test(v.lang)) ||
        null;
      if (voice) utter.voice = voice;
      window.speechSynthesis.speak(utter);
    } catch (err) {
      console.warn("[FaceID] 語音朗讀失敗：", err);
    }
  }

  /* ===================== 事件總線（給之後的簽到模式接） ===================== */
  const handlers = new Set();

  function emit(payload) {
    const event = Object.assign({ at: Date.now() }, payload);
    handlers.forEach((fn) => {
      try {
        fn(event);
      } catch (err) {
        console.warn("[FaceID] 事件處理器錯誤：", err);
      }
    });
  }

  /* ===================== 狀態 ===================== */
  const state = {
    loading: false,
    ready: false,
    running: false,
    error: "",
    last: null,        // { name, distance, box, at } 最近一次辨識
    lastGreet: null,   // { name, at } 最近一次問候
    people: [],        // [{ name, descriptors: number[][], createdAt }]
    matcher: null,
    enroll: null,      // { name, samples, startedAt, timer } 註冊中
    tickTimer: 0,
    loadPromise: null,
    libPromise: null,
    greetEnabled: true
  };

  /* ===================== 存取 localStorage ===================== */
  function loadDB() {
    try {
      const raw = window.localStorage.getItem(STORE_KEY);
      if (!raw) return [];
      const data = JSON.parse(raw);
      if (!data || !Array.isArray(data.people)) return [];
      return data.people.filter(
        (p) => p && typeof p.name === "string" && Array.isArray(p.descriptors) && p.descriptors.length
      );
    } catch (err) {
      console.warn("[FaceID] 讀取臉部資料失敗：", err);
      return [];
    }
  }

  function saveDB() {
    try {
      window.localStorage.setItem(
        STORE_KEY,
        JSON.stringify({ people: state.people, updatedAt: Date.now() })
      );
      return true;
    } catch (err) {
      console.warn("[FaceID] 儲存臉部資料失敗：", err);
      return false;
    }
  }

  function rebuildMatcher() {
    state.matcher = null;
    if (!window.faceapi || !state.people.length) return;
    try {
      const labeled = state.people.map(
        (p) =>
          new window.faceapi.LabeledFaceDescriptors(
            p.name,
            // localStorage 回來的是普通陣列，FaceMatcher 只收 Float32Array
            p.descriptors.map((d) => (d instanceof Float32Array ? d : Float32Array.from(d)))
          )
      );
      state.matcher = new window.faceapi.FaceMatcher(labeled, MATCH_THRESHOLD);
    } catch (err) {
      console.warn("[FaceID] 建立比對器失敗：", err);
      state.matcher = null;
    }
  }

  /* ===================== 載入 face-api.js 與模型 ===================== */
  function loadLib() {
    if (window.faceapi) return Promise.resolve(window.faceapi);
    if (state.libPromise) return state.libPromise;

    state.libPromise = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = LIB_URL;
      script.async = true;
      script.onload = () => {
        if (window.faceapi) resolve(window.faceapi);
        else reject(new Error("face-api.js 已載入但找不到 faceapi 全域變數"));
      };
      script.onerror = () => {
        state.libPromise = null; // 允許之後重試
        reject(new Error("無法連線載入 face-api.js（需要網路）"));
      };
      document.head.appendChild(script);
    });

    return state.libPromise;
  }

  async function load() {
    if (state.ready) return true;
    if (state.loadPromise) return state.loadPromise;

    state.loading = true;
    state.error = "";
    setStatus("載入人臉模型中…（首次需下載約 7MB）", "busy");

    state.loadPromise = (async () => {
      try {
        const faceapi = await loadLib();
        await Promise.all([
          faceapi.nets.tinyFaceDetector.loadFromUri(WEIGHTS_URL),
          faceapi.nets.faceLandmark68TinyNet.loadFromUri(WEIGHTS_URL),
          faceapi.nets.faceRecognitionNet.loadFromUri(WEIGHTS_URL)
        ]);

        state.ready = true;
        state.people = loadDB();
        rebuildMatcher();
        setStatus(
          state.people.length
            ? `模型就緒 · 已註冊 ${state.people.length} 人`
            : "模型就緒 · 還沒註冊任何人，先註冊你的臉吧",
          "ok"
        );
        renderPeople();
        emit({ type: "ready", people: state.people.length });
        console.info("[FaceID] 人臉模型載入完成，已註冊：", state.people.map((p) => p.name));
        return true;
      } catch (err) {
        state.ready = false;
        state.error = err && err.message ? err.message : String(err);
        setStatus("模型載入失敗：" + state.error, "err");
        emit({ type: "error", message: state.error });
        console.warn("[FaceID] 模型載入失敗：", err);
        return false;
      } finally {
        state.loading = false;
        state.loadPromise = null;
      }
    })();

    return state.loadPromise;
  }

  /* ===================== 鏡頭存取 ===================== */
  function getVideo() {
    return document.getElementById("camera");
  }

  function videoLive() {
    const video = getVideo();
    return Boolean(video && video.srcObject && video.readyState >= 2 && video.videoWidth > 0);
  }

  /* ===================== 偵測 ===================== */
  async function detectOnce() {
    if (!state.ready || !window.faceapi) return null;
    const video = getVideo();
    if (!videoLive()) return null;

    try {
      const det = await window.faceapi
        .detectSingleFace(
          video,
          new window.faceapi.TinyFaceDetectorOptions({
            inputSize: DETECT_INPUT,
            scoreThreshold: 0.5
          })
        )
        .withFaceLandmarks(true)
        .withFaceDescriptor();
      return det || null;
    } catch (err) {
      return null;
    }
  }

  /* 影片座標 → 預覽 canvas 座標（含置中縮放與鏡像） */
  function mapBoxToCanvas(box, canvasW, canvasH) {
    const video = getVideo();
    if (!video || !video.videoWidth || !video.videoHeight) return null;
    const scale = Math.min(canvasW / video.videoWidth, canvasH / video.videoHeight);
    const offX = (canvasW - video.videoWidth * scale) / 2;
    const offY = (canvasH - video.videoHeight * scale) / 2;
    const x = offX + box.x * scale;
    const w = box.w * scale;
    const y = offY + box.y * scale;
    const h = box.h * scale;
    // 鏡像（自拍視角）：x' = canvasW - (x + w)
    return { x: canvasW - (x + w), y, w, h };
  }

  /* ===================== 認人 ===================== */
  function matchDescriptor(desc) {
    if (!state.matcher || !desc) return null;
    try {
      const best = state.matcher.findBestMatch(desc);
      if (!best || best.label === "unknown" || best.distance > MATCH_THRESHOLD) return null;
      return { name: best.label, distance: best.distance };
    } catch (err) {
      return null;
    }
  }

  function greetingFor(name) {
    const h = new Date().getHours();
    const part =
      h < 6 ? "夜深了" : h < 11 ? "早安" : h < 17 ? "午安" : h < 22 ? "晚安" : "夜深了";
    const tails = ["歡迎回來！", "今天也一起加油！", "見到你真好。"];
    return `${part}，${name}！${tails[Math.floor(Math.random() * tails.length)]}`;
  }

  function maybeGreet(name) {
    if (!state.greetEnabled) return;
    const now = Date.now();
    const last = state.lastGreet;
    if (last && last.name === name && now - last.at < GREET_COOLDOWN_MS) return;
    state.lastGreet = { name, at: now };
    const text = greetingFor(name);
    setStatus(`辨識成功：${name}`, "ok");
    speak(text);
    emit({ type: "identified", name, greeting: text });
  }

  /* ===================== 辨識迴圈 ===================== */
  let ticking = false;

  async function tick() {
    if (ticking || !state.running || state.enroll) return;
    ticking = true;
    try {
      if (!state.ready) {
        const ok = await load();
        if (!ok) {
          stop();
          return;
        }
      }
      if (!videoLive()) {
        setStatus("鏡頭還沒開啟，先按「點擊啟動魔鏡」", "warn");
        return;
      }
      if (!state.people.length) {
        setStatus("還沒註冊任何人，先按「註冊新面孔」", "warn");
        return;
      }

      const det = await detectOnce();
      if (!det) {
        state.last = null;
        setStatus("尋找中…把臉對準鏡頭", "busy");
        return;
      }

      const box = {
        x: det.box.x,
        y: det.box.y,
        w: det.box.width,
        h: det.box.height,
        at: Date.now()
      };
      const hit = matchDescriptor(det.descriptor);

      if (hit) {
        state.last = { name: hit.name, distance: hit.distance, box, at: Date.now() };
        maybeGreet(hit.name);
      } else {
        state.last = { name: null, distance: null, box, at: Date.now() };
        setStatus("有人，但不是已註冊的面孔", "warn");
        emit({ type: "unknown", at: Date.now() });
      }
    } finally {
      ticking = false;
    }
  }

  function start() {
    if (state.running) return;
    state.running = true;
    if (!state.tickTimer) {
      state.tickTimer = window.setInterval(tick, TICK_MS);
    }
    tick();
    setStatus("辨識已啟動", "ok");
    emit({ type: "started" });
    syncButtons();
  }

  function stop() {
    state.running = false;
    if (state.tickTimer) {
      window.clearInterval(state.tickTimer);
      state.tickTimer = 0;
    }
    state.last = null;
    setStatus(state.ready ? "辨識已暫停" : "尚未啟動", "idle");
    emit({ type: "stopped" });
    syncButtons();
  }

  function toggle() {
    if (state.running) stop();
    else start();
    return state.running;
  }

  /* ===================== 註冊新面孔 ===================== */
  async function enroll(name) {
    if (state.enroll) throw new Error("正在註冊中，請稍候再試");
    const cleanName = String(name || "").replace(/\s+/g, " ").trim().slice(0, 12);
    if (!cleanName) throw new Error("請先輸入名字");

    // 同步佔位（在第一個 await 之前），杜絕雙重回入
    state.enroll = { name: cleanName, samples: [], startedAt: Date.now() };
    const wasRunning = state.running;

    try {
      const ok = await load();
      if (!ok) throw new Error("人臉模型載入失敗，無法註冊");
      if (!videoLive()) throw new Error("鏡頭還沒開啟，先按「點擊啟動魔鏡」");

      if (wasRunning) stop(); // 註冊期間暫停辨識，避免互相搶鏡頭
      setStatus(`註冊 ${cleanName}：請看著鏡頭，保持不動…`, "busy");
      emit({ type: "enroll-start", name: cleanName });

      const deadline = Date.now() + ENROLL_MS;
      while (Date.now() < deadline && state.enroll.samples.length < ENROLL_MAX) {
        const det = await detectOnce();
        if (det) {
          state.enroll.samples.push(Array.from(det.descriptor));
          setStatus(
            `註冊 ${cleanName}：已取樣 ${state.enroll.samples.length}/${ENROLL_MAX}`,
            "busy"
          );
        }
        await sleep(ENROLL_GAP_MS);
      }

      const samples = state.enroll.samples;
      if (!samples.length) throw new Error("沒有偵測到臉，請靠近鏡頭、光線充足後再試");

      // 多筆取樣取平均，特徵更穩定
      const dim = samples[0].length;
      const avg = new Array(dim).fill(0);
      samples.forEach((s) => s.forEach((v, i) => (avg[i] += v / samples.length)));

      const existing = state.people.find((p) => p.name === cleanName);
      if (existing) {
        existing.descriptors.push(avg);
        if (existing.descriptors.length > 8) existing.descriptors.shift();
      } else {
        state.people.push({ name: cleanName, descriptors: [avg], createdAt: Date.now() });
      }

      saveDB();
      rebuildMatcher();
      renderPeople();
      setStatus(`註冊完成，我記住你了：${cleanName}（取樣 ${samples.length} 筆）`, "ok");
      speak(`註冊完成，我記住你了，${cleanName}。`);
      emit({ type: "enrolled", name: cleanName, samples: samples.length });
      return { name: cleanName, samples: samples.length };
    } catch (err) {
      setStatus(err && err.message ? err.message : String(err), "err");
      throw err;
    } finally {
      state.enroll = null;
      if (wasRunning) start();
    }
  }

  /* ===================== 對外：單次辨識（給簽到模式用） ===================== */
  async function identifyOnce() {
    const ok = (await load()) && videoLive();
    if (!ok) return null;
    const det = await detectOnce();
    if (!det) return null;
    const hit = matchDescriptor(det.descriptor);
    return {
      name: hit ? hit.name : null,
      distance: hit ? hit.distance : null,
      at: Date.now()
    };
  }

  /* ===================== 人臉資料管理 ===================== */
  function list() {
    return state.people.map((p) => ({
      name: p.name,
      samples: p.descriptors.length,
      createdAt: p.createdAt || 0
    }));
  }

  function remove(name) {
    const idx = state.people.findIndex((p) => p.name === name);
    if (idx < 0) return false;
    state.people.splice(idx, 1);
    saveDB();
    rebuildMatcher();
    renderPeople();
    setStatus(`已移除 ${name} 的臉部資料`, "idle");
    emit({ type: "removed", name });
    return true;
  }

  function clear() {
    state.people = [];
    state.last = null;
    state.lastGreet = null;
    saveDB();
    rebuildMatcher();
    renderPeople();
    setStatus("已清空所有臉部資料", "idle");
    emit({ type: "cleared" });
  }

  /* ===================== UI ===================== */
  const ui = {
    fab: null,
    panel: null,
    status: null,
    list: null,
    canvas: null,
    enrollRow: null,
    nameInput: null,
    startBtn: null,
    raf: 0,
    open: false
  };

  const FACE_CSS = `
    #face-fab {
      position: fixed;
      right: var(--panel-gap, 24px);
      bottom: 62px;
      z-index: 64;
      display: inline-flex;
      align-items: center;
      gap: 7px;
      padding: 10px 15px;
      border: 1px solid rgba(143, 227, 255, 0.3);
      border-radius: 999px;
      background: linear-gradient(150deg, rgba(8, 20, 34, 0.9), rgba(3, 10, 18, 0.82));
      color: #d9f4ff;
      font-size: 13px;
      letter-spacing: 0.08em;
      cursor: pointer;
      backdrop-filter: blur(8px);
      transition: border-color .2s, transform .2s, box-shadow .2s;
    }
    #face-fab:hover { border-color: rgba(143, 227, 255, 0.7); transform: translateY(-2px); box-shadow: 0 6px 22px rgba(0,0,0,.35); }
    #face-fab.is-live { border-color: rgba(120, 255, 190, 0.65); color: #b9ffe2; }

    #face-panel {
      position: fixed;
      right: var(--panel-gap, 24px);
      bottom: 118px;
      z-index: 64;
      width: min(310px, 90vw);
      padding: 16px 16px 14px;
      border: 1px solid rgba(143, 227, 255, 0.26);
      border-radius: 18px;
      background: linear-gradient(160deg, rgba(8, 18, 30, 0.95), rgba(2, 8, 14, 0.9));
      color: #d9f4ff;
      font-size: 13px;
      backdrop-filter: blur(10px);
      box-shadow: 0 14px 40px rgba(0, 0, 0, 0.45);
      animation: faceRise .25s ease both;
    }
    #face-panel[hidden] { display: none; }
    @keyframes faceRise { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: none; } }

    .face-head { display: flex; align-items: center; justify-content: space-between; margin-bottom: 10px; }
    .face-title { font-size: 13.5px; letter-spacing: 0.1em; color: #8fe3ff; }
    .face-x { background: none; border: 0; color: #7f9bb3; font-size: 15px; cursor: pointer; padding: 2px 6px; }
    .face-x:hover { color: #fff; }

    #face-preview {
      width: 100%;
      aspect-ratio: 4 / 3;
      border-radius: 12px;
      background: #04090f;
      border: 1px solid rgba(143, 227, 255, 0.16);
      display: block;
    }

    #face-status {
      margin: 9px 0 10px;
      min-height: 34px;
      padding: 7px 10px;
      border-radius: 9px;
      background: rgba(143, 227, 255, 0.08);
      border-left: 2px solid rgba(143, 227, 255, 0.55);
      line-height: 1.5;
      font-size: 12.5px;
      color: #bfe9ff;
    }
    #face-status.is-ok { border-left-color: #6dffb8; background: rgba(109, 255, 184, 0.08); }
    #face-status.is-warn { border-left-color: #ffd479; background: rgba(255, 212, 121, 0.08); }
    #face-status.is-err { border-left-color: #ff8f9d; background: rgba(255, 143, 157, 0.09); }

    .face-row { display: flex; gap: 8px; margin-bottom: 9px; }
    .face-btn {
      flex: 1;
      padding: 9px 8px;
      border-radius: 10px;
      border: 1px solid rgba(143, 227, 255, 0.35);
      background: rgba(143, 227, 255, 0.12);
      color: #d9f4ff;
      font-size: 12.5px;
      letter-spacing: 0.05em;
      cursor: pointer;
      transition: background .18s, border-color .18s;
    }
    .face-btn:hover { background: rgba(143, 227, 255, 0.24); border-color: rgba(143, 227, 255, 0.6); }
    .face-btn.is-primary { background: rgba(109, 255, 184, 0.16); border-color: rgba(109, 255, 184, 0.5); }
    .face-btn.is-primary:hover { background: rgba(109, 255, 184, 0.3); }
    .face-btn.is-on { background: rgba(255, 212, 121, 0.2); border-color: rgba(255, 212, 121, 0.65); color: #ffe9bd; }
    .face-btn:disabled { opacity: .45; cursor: wait; }

    .face-enroll { display: none; gap: 8px; margin-bottom: 9px; }
    .face-enroll.is-open { display: flex; }
    .face-enroll input {
      flex: 1;
      min-width: 0;
      padding: 9px 11px;
      border-radius: 10px;
      border: 1px solid rgba(143, 227, 255, 0.3);
      background: rgba(2, 8, 14, 0.8);
      color: #eaf9ff;
      font-size: 13px;
      outline: none;
    }
    .face-enroll input:focus { border-color: rgba(143, 227, 255, 0.7); }

    #face-people { display: flex; flex-wrap: wrap; gap: 6px; min-height: 26px; margin-bottom: 4px; }
    .face-chip {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 5px 9px;
      border-radius: 999px;
      background: rgba(143, 227, 255, 0.1);
      border: 1px solid rgba(143, 227, 255, 0.22);
      font-size: 12px;
      color: #cdefff;
    }
    .face-chip button { background: none; border: 0; color: #7f9bb3; cursor: pointer; font-size: 12px; padding: 0 2px; }
    .face-chip button:hover { color: #ff8f9d; }
    .face-empty { font-size: 12px; color: #6f8aa3; padding: 4px 0; }
    .face-hint { font-size: 11.5px; color: #6f8aa3; line-height: 1.55; margin-top: 7px; }

    @media (max-width: 760px) {
      #face-fab { bottom: 56px; padding: 9px 12px; font-size: 12px; }
      #face-panel { bottom: 108px; width: min(300px, 94vw); }
    }
    @media (prefers-reduced-motion: reduce) {
      #face-panel { animation: none; }
      #face-fab { transition: none; }
    }
  `;

  function setStatus(text, kind) {
    if (!ui.status) return;
    ui.status.textContent = text;
    ui.status.className = "";
    if (kind === "ok") ui.status.classList.add("is-ok");
    else if (kind === "warn") ui.status.classList.add("is-warn");
    else if (kind === "err") ui.status.classList.add("is-err");
  }

  function syncButtons() {
    if (!ui.startBtn) return;
    ui.startBtn.textContent = state.running ? "⏸ 暫停辨識" : "▶ 啟動辨識";
    ui.startBtn.classList.toggle("is-on", state.running);
    if (ui.fab) ui.fab.classList.toggle("is-live", state.running);
  }

  function renderPeople() {
    if (!ui.list) return;
    ui.list.textContent = "";
    if (!state.people.length) {
      ui.list.appendChild(node("span", "face-empty", "尚無註冊面孔"));
      return;
    }
    state.people.forEach((p) => {
      const chip = node("span", "face-chip");
      chip.append(node("span", "", `🙂 ${p.name}`));
      const del = node("button", "", "✕");
      del.type = "button";
      del.title = `移除 ${p.name}`;
      del.addEventListener("click", () => remove(p.name));
      chip.appendChild(del);
      ui.list.appendChild(chip);
    });
  }

  /* 預覽：鏡頭画面＋辨識方框 */
  function drawPreview() {
    const canvas = ui.canvas;
    if (!canvas) return;
    if (!ui.open) {
      ui.raf = 0;
      return;
    }
    ui.raf = window.requestAnimationFrame(drawPreview);
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const W = canvas.width;
    const H = canvas.height;
    ctx.clearRect(0, 0, W, H);

    const video = getVideo();
    const live = videoLive();

    if (live) {
      const vw = video.videoWidth;
      const vh = video.videoHeight;
      const scale = Math.min(W / vw, H / vh);
      const dw = vw * scale;
      const dh = vh * scale;
      const offX = (W - dw) / 2;
      const offY = (H - dh) / 2;

      ctx.save();
      // 鏡像繪製（自拍視角）
      ctx.translate(W, 0);
      ctx.scale(-1, 1);
      ctx.drawImage(video, W - offX - dw, offY, dw, dh);
      ctx.restore();

      // 辨識方框（原始影片座標 → 預覽座標，含鏡像）
      const last = state.last;
      if (last && last.box && Date.now() - last.box.at < BOX_FRESH_MS) {
        const b = mapBoxToCanvas(last.box, W, H);
        if (b) {
          const hit = Boolean(last.name);
          ctx.strokeStyle = hit ? "#6dffb8" : "#ffd479";
          ctx.lineWidth = 2;
          ctx.strokeRect(b.x, b.y, b.w, b.h);

          const label = hit ? last.name : "陌生人";
          ctx.font = "bold 13px system-ui, sans-serif";
          const tw = ctx.measureText(label).width + 14;
          ctx.fillStyle = hit ? "rgba(109,255,184,.85)" : "rgba(255,212,121,.85)";
          const ly = b.y > 22 ? b.y - 22 : b.y + b.h + 4;
          ctx.fillRect(b.x, ly, tw, 19);
          ctx.fillStyle = "#04121c";
          ctx.fillText(label, b.x + 7, ly + 14);
        }
      }
    } else {
      ctx.fillStyle = "#6f8aa3";
      ctx.font = "12.5px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("鏡頭尚未啟動", W / 2, H / 2);
      ctx.textAlign = "start";
    }
  }

  function openPanel() {
    ui.open = true;
    ui.panel.hidden = false;
    if (!ui.raf) drawPreview();
    // 打開面板時順手預載模型（不阻塞 UI）
    if (!state.ready && !state.loading) load();
  }

  function closePanel() {
    ui.open = false;
    if (ui.panel) ui.panel.hidden = true;
    if (ui.enrollRow) ui.enrollRow.classList.remove("is-open");
  }

  function buildUI() {
    if (ui.panel) return;

    const style = document.createElement("style");
    style.id = "face-id-style";
    style.textContent = FACE_CSS;
    document.head.appendChild(style);

    const fab = node("button", "", "🙂 人臉辨識");
    fab.id = "face-fab";
    fab.type = "button";
    fab.title = "註冊面孔與啟動人臉辨識";

    const panel = node("div", "");
    panel.id = "face-panel";
    panel.hidden = true;
    panel.setAttribute("role", "dialog");
    panel.setAttribute("aria-label", "人臉辨識");

    const head = node("div", "face-head");
    head.append(node("span", "face-title", "😊 人臉辨識 FACE ID"));
    const closeBtn = node("button", "face-x", "✕");
    closeBtn.type = "button";
    closeBtn.setAttribute("aria-label", "關閉人臉辨識面板");
    head.appendChild(closeBtn);

    const canvas = node("canvas", "");
    canvas.id = "face-preview";
    canvas.width = 300;
    canvas.height = 225;

    const status = node("div", "");
    status.id = "face-status";
    status.textContent = "尚未啟動";

    const row = node("div", "face-row");
    const startBtn = node("button", "face-btn is-primary", "▶ 啟動辨識");
    startBtn.type = "button";
    const enrollBtn = node("button", "face-btn", "➕ 註冊新面孔");
    enrollBtn.type = "button";
    row.append(startBtn, enrollBtn);

    const enrollRow = node("div", "face-enroll");
    const nameInput = node("input", "");
    nameInput.type = "text";
    nameInput.placeholder = "輸入名字，例如：媽媽";
    nameInput.maxLength = 12;
    const goBtn = node("button", "face-btn is-primary", "開始");
    goBtn.type = "button";
    enrollRow.append(nameInput, goBtn);

    const list = node("div", "");
    list.id = "face-people";

    const hint = node(
      "p",
      "face-hint",
      "註冊時請正對鏡頭、光線充足，取樣約 6 秒。辨識全程在瀏覽器本地運算，臉部特徵只存在這台裝置。"
    );

    panel.append(head, canvas, status, row, enrollRow, list, hint);
    document.body.append(fab, panel);

    /* 事件 */
    fab.addEventListener("click", () => (ui.open ? closePanel() : openPanel()));
    closeBtn.addEventListener("click", closePanel);

    startBtn.addEventListener("click", async () => {
      if (state.running) {
        stop();
        return;
      }
      startBtn.disabled = true;
      setStatus("準備辨識中…", "busy");
      await load();
      startBtn.disabled = false;
      if (state.ready) start();
    });

    enrollBtn.addEventListener("click", () => {
      const open = enrollRow.classList.toggle("is-open");
      if (open) {
        if (!state.ready && !state.loading) load();
        nameInput.focus();
      }
    });

    const runEnroll = async () => {
      if (goBtn.disabled) return; // Enter 連按防重入
      const name = nameInput.value;
      goBtn.disabled = true;
      try {
        await enroll(name);
        nameInput.value = "";
        enrollRow.classList.remove("is-open");
      } catch (err) {
        setStatus(err && err.message ? err.message : String(err), "err");
        speak("註冊失敗，再試一次吧。");
      } finally {
        goBtn.disabled = false;
      }
    };

    goBtn.addEventListener("click", runEnroll);
    nameInput.addEventListener("keydown", (event) => {
      if (event.key === "Enter") {
        event.preventDefault();
        runEnroll();
      }
      if (event.key === "Escape") {
        // 只收起輸入列，不關整個面板，也不讓 party-modes 的 Escape 亂跳模式
        event.stopPropagation();
        enrollRow.classList.remove("is-open");
        nameInput.blur();
      }
    });

    // Escape 關閉面板。用 capture 先搶在 party-modes 的 Escape 之前，
    // 並 preventDefault 讓 party-modes 的處理器直接略過（它們開頭會檢查 defaultPrevented）
    document.addEventListener(
      "keydown",
      (event) => {
        if (event.key !== "Escape" || !ui.open) return;
        const tag = event.target && event.target.tagName;
        if (tag === "INPUT" || tag === "TEXTAREA") return;
        event.preventDefault();
        closePanel();
      },
      true
    );

    ui.fab = fab;
    ui.panel = panel;
    ui.status = status;
    ui.list = list;
    ui.canvas = canvas;
    ui.enrollRow = enrollRow;
    ui.nameInput = nameInput;
    ui.startBtn = startBtn;

    renderPeople();
    syncButtons();
  }

  /* ===================== 對外接口 ===================== */
  window.magicMirrorFace = {
    /* 動作 */
    load,
    start,
    stop,
    toggle,
    enroll,
    identifyOnce,
    /* 資料 */
    list,
    remove,
    clear,
    /* 設定 */
    setGreetEnabled(on) {
      state.greetEnabled = Boolean(on);
      return state.greetEnabled;
    },
    /* 事件：回傳取消訂閱函式 */
    on(fn) {
      if (typeof fn !== "function") return () => {};
      handlers.add(fn);
      return () => handlers.delete(fn);
    },
    /* 狀態 */
    getState: () => ({
      ready: state.ready,
      loading: state.loading,
      running: state.running,
      error: state.error,
      people: state.people.length,
      enrolling: Boolean(state.enroll),
      last: state.last
        ? { name: state.last.name, distance: state.last.distance, at: state.last.at }
        : null
    }),
    open: () => {
      buildUI();
      openPanel();
    },
    close: closePanel
  };

  /* UI 掛載（DOM 就緒即可，不等鏡頭） */
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", buildUI, { once: true });
  } else {
    buildUI();
  }

  console.info("[FaceID] 人臉辨識模組已載入（視窗右下角「🙂 人臉辨識」）");
})();
