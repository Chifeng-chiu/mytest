/* =========================================================================
   智慧魔鏡 · 互動模式擴充 (party-modes.js)
   -------------------------------------------------------------------------
   🪞 日常管家 ｜ 📸 韓系人生四格拍貼機 ｜ 🎰 選擇障礙美食拉霸機
   🚨 AI 測謊讀心 ｜ 🪪 簽到小魔鏡（人臉門禁／會議提醒／今日任務）
   - 由 index.html 以 <script src="party-modes.js"></script> 引入（置於 ai-brain.js 之後）
   - 所有 UI 皆由本檔動態注入，完全不改動原本的魔鏡版面
   - 鏡頭一律讀取既有 <video id="camera">，天氣讀取右上角既有面板
   - 簽到模式複用 face-id.js 的 window.magicMirrorFace
   ========================================================================= */
(() => {
  "use strict";

  if (window.__PARTY_MODES__) return;
  window.__PARTY_MODES__ = true;

  /* ===================== 模式定義 ===================== */
  const MODE_ORDER = ["home", "photo", "food", "lie", "signin"];

  const MODE_META = {
    home: {
      icon: "🪞",
      short: "日常",
      full: "日常管家",
      key: "1",
      intro: "回到日常管家模式，魔鏡繼續幫你盯著人生進度。"
    },
    photo: {
      icon: "📸",
      short: "拍貼",
      full: "韓系拍貼機",
      key: "2",
      intro: "韓系拍貼機啟動，笑一個，你的顏值即將被公開審判。"
    },
    food: {
      icon: "🎰",
      short: "吃什麼",
      full: "今天吃什麼",
      key: "3",
      intro: "選擇障礙終結者上線，讓我幫你決定這一餐的命運。"
    },
    lie: {
      icon: "🚨",
      short: "測謊",
      full: "AI 測謊讀心",
      key: "4",
      intro: "測謊模式啟動，眼神、嘴角、心跳，全部都出賣你。"
    },
    signin: {
      icon: "🪪",
      short: "簽到",
      full: "簽到小魔鏡",
      key: "5",
      intro: "簽到小魔鏡啟動，請正對鏡頭，我會幫你開門、記下時間，順便提醒會議。"
    }
  };

  /* ===================== 小工具 ===================== */
  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));

  function node(tag, className, text) {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (text !== undefined && text !== null) el.textContent = text;
    return el;
  }

  function readText(selector) {
    const el = $(selector);
    return el ? String(el.textContent || "").replace(/\s+/g, " ").trim() : "";
  }

  const rand = (min, max) => min + Math.random() * (max - min);
  const randInt = (min, max) => Math.floor(rand(min, max + 1));
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
  const pad2 = (n) => String(n).padStart(2, "0");

  function shuffle(arr) {
    const out = arr.slice();
    for (let i = out.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  }

  function dateStamp() {
    const d = new Date();
    return `${d.getFullYear()}.${pad2(d.getMonth() + 1)}.${pad2(d.getDate())}`;
  }

  function weekdayZh() {
    return "日一二三四五六"[new Date().getDay()];
  }

  function clockStamp() {
    const d = new Date();
    return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
  }

  /* 語音朗讀前先洗掉表情符號與 Markdown，唸起來才不會像機器故障 */
  function speakable(text) {
    return String(text || "")
      .replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{FE00}-\u{FE0F}\u{1F1E6}-\u{1F1FF}]/gu, "")
      .replace(/[*#`_>~|]/g, "")
      .replace(/\s{2,}/g, " ")
      .trim();
  }

  /* ===================== 共用狀態 ===================== */
  const state = {
    mode: "home",
    weather: { temp: null, cond: "", text: "" },
    photo: { filter: "none", shots: [], running: false, verdict: null, timers: [] },
    food: { meal: "main", rolling: false, combo: null, judged: null, timers: [] },
    lie: {
      running: false,
      question: "",
      verdict: null,
      samples: [],
      tension: 0.18,
      bpm: 74,
      flicker: 0.2,
      tight: 0.15,
      prev: null,
      traceA: [],
      traceB: []
    },
    signin: {
      running: false,
      busy: false,      // 上一輪辨識還在跑，跳過這一輪避免重疊
      log: [],          // [{ name, at, date, time }]
      meetings: [],     // [{ time, title, place }]
      seenName: null,   // 上一輪看到的人（避免站著不動重複開門）
      seenAt: 0,
      denyAt: 0,        // 上次拒絕訪客時間（語音冷卻）
      doorAt: 0,        // 上次開門時間
      doorTimer: 0,
      scanTimer: 0,
      remindTimer: 0,
      reminded: {},     // 今日已提醒的會議
      faceWasRunning: false
    },
    raf: 0
  };

  /* ===================== 注入樣式 ===================== */
  const PM_CSS = `
    #pm-nav {
      position: fixed;
      top: 14px;
      left: 50%;
      z-index: 62;
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 7px 9px 7px 14px;
      border: 1px solid rgba(143, 227, 255, 0.2);
      border-radius: 999px;
      background: linear-gradient(120deg, rgba(6, 16, 26, 0.82), rgba(2, 8, 14, 0.78));
      box-shadow: 0 16px 44px rgba(0, 0, 0, 0.55), inset 0 0 30px rgba(56, 189, 248, 0.05);
      backdrop-filter: blur(18px) saturate(1.2);
      -webkit-backdrop-filter: blur(18px) saturate(1.2);
      transform: translateX(-50%);
      font-family: "Noto Sans TC", "Microsoft JhengHei", sans-serif;
      animation: pm-nav-in 0.7s cubic-bezier(0.22, 1, 0.36, 1) both;
      white-space: nowrap;
    }
    @keyframes pm-nav-in {
      from { opacity: 0; transform: translate(-50%, -12px); }
      to   { opacity: 1; transform: translate(-50%, 0); }
    }
    #pm-nav::before {
      content: "";
      position: absolute;
      inset: -1px;
      border-radius: 999px;
      padding: 1px;
      background: linear-gradient(110deg, rgba(56, 189, 248, 0.55), rgba(167, 139, 250, 0.28), rgba(56, 189, 248, 0));
      -webkit-mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0);
      -webkit-mask-composite: xor;
      mask-composite: exclude;
      pointer-events: none;
      opacity: 0.7;
    }
    .pm-nav-brand {
      font-family: "Orbitron", "Segoe UI", sans-serif;
      font-size: 8.5px;
      letter-spacing: 0.34em;
      color: rgba(143, 227, 255, 0.45);
      padding-right: 4px;
      border-right: 1px solid rgba(143, 227, 255, 0.16);
      line-height: 1;
      margin-right: 2px;
      user-select: none;
    }
    .pm-nav-items { display: flex; align-items: center; gap: 4px; }

    .pm-nav-btn {
      position: relative;
      display: inline-flex;
      align-items: center;
      gap: 7px;
      padding: 8px 13px;
      border: 1px solid transparent;
      border-radius: 999px;
      background: transparent;
      color: rgba(226, 244, 255, 0.58);
      font-family: inherit;
      font-size: 12px;
      letter-spacing: 0.05em;
      line-height: 1;
      cursor: pointer;
      transition: color 0.22s ease, background 0.22s ease, border-color 0.22s ease, box-shadow 0.22s ease;
    }
    .pm-nav-btn:hover,
    .pm-nav-btn:focus-visible {
      color: #eaf6ff;
      background: rgba(56, 189, 248, 0.12);
      border-color: rgba(143, 227, 255, 0.34);
      outline: none;
    }
    .pm-nav-btn.is-active {
      color: #ffffff;
      background: linear-gradient(120deg, rgba(56, 189, 248, 0.3), rgba(167, 139, 250, 0.2));
      border-color: rgba(143, 227, 255, 0.68);
      box-shadow: 0 0 20px rgba(56, 189, 248, 0.32), inset 0 0 14px rgba(143, 227, 255, 0.14);
    }
    .pm-nav-btn.is-active::after {
      content: "";
      position: absolute;
      left: 50%;
      bottom: -7px;
      width: 4px;
      height: 4px;
      border-radius: 50%;
      background: #7dd3fc;
      box-shadow: 0 0 10px #38bdf8;
      transform: translateX(-50%);
    }
    .pm-nav-ico { font-size: 14px; line-height: 1; }
    .pm-nav-btn kbd {
      min-width: 15px;
      padding: 1px 3px;
      border: 1px solid rgba(143, 227, 255, 0.26);
      border-radius: 4px;
      font-family: "Orbitron", monospace;
      font-size: 8px;
      line-height: 1.5;
      color: rgba(143, 227, 255, 0.55);
      text-align: center;
    }
    .pm-nav-btn.is-active kbd { color: #ffffff; border-color: rgba(143, 227, 255, 0.6); }

    /* ---------- 面板 ---------- */
    .pm-panel {
      position: fixed;
      left: 50%;
      top: 50%;
      z-index: 56;
      display: none;
      flex-direction: column;
      width: min(1140px, 94vw);
      max-height: min(84vh, 880px);
      transform: translate(-50%, -50%);
      border: 1px solid rgba(143, 227, 255, 0.2);
      border-radius: 22px;
      background: linear-gradient(160deg, rgba(7, 17, 28, 0.96), rgba(2, 7, 12, 0.95));
      box-shadow: 0 40px 120px rgba(0, 0, 0, 0.72), inset 0 0 90px rgba(56, 189, 248, 0.035);
      backdrop-filter: blur(22px);
      -webkit-backdrop-filter: blur(22px);
      color: #eaf6ff;
      font-family: "Noto Sans TC", "Microsoft JhengHei", sans-serif;
      overflow: hidden;
    }
    .pm-panel.is-active {
      display: flex;
      animation: pm-panel-in 0.36s cubic-bezier(0.22, 1, 0.36, 1);
    }
    @keyframes pm-panel-in {
      from { opacity: 0; transform: translate(-50%, -47%) scale(0.985); }
      to   { opacity: 1; transform: translate(-50%, -50%) scale(1); }
    }

    .pm-head {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: 14px;
      padding: 16px 20px 13px;
      border-bottom: 1px solid rgba(143, 227, 255, 0.1);
      background: linear-gradient(180deg, rgba(56, 189, 248, 0.08), transparent);
      flex: 0 0 auto;
    }
    .pm-title {
      margin: 0;
      font-size: 15px;
      font-weight: 500;
      letter-spacing: 0.12em;
      color: #ffffff;
    }
    .pm-sub {
      margin: 5px 0 0;
      font-size: 10.5px;
      letter-spacing: 0.05em;
      line-height: 1.6;
      color: rgba(226, 244, 255, 0.42);
    }
    .pm-close {
      flex: 0 0 auto;
      width: 30px;
      height: 30px;
      padding: 0;
      border: 1px solid rgba(143, 227, 255, 0.2);
      border-radius: 9px;
      background: rgba(0, 0, 0, 0.3);
      color: rgba(226, 244, 255, 0.6);
      font-size: 14px;
      line-height: 1;
      cursor: pointer;
      transition: color 0.2s ease, border-color 0.2s ease, background 0.2s ease;
    }
    .pm-close:hover, .pm-close:focus-visible {
      color: #ffffff;
      border-color: rgba(143, 227, 255, 0.6);
      background: rgba(56, 189, 248, 0.16);
      outline: none;
    }

    .pm-body {
      flex: 1 1 auto;
      min-height: 0;
      overflow-y: auto;
      overscroll-behavior: contain;
      padding: 16px 20px 18px;
      display: grid;
      gap: 14px;
      scrollbar-width: thin;
      scrollbar-color: rgba(143, 227, 255, 0.25) transparent;
    }
    .pm-body::-webkit-scrollbar { width: 5px; }
    .pm-body::-webkit-scrollbar-thumb { background: rgba(143, 227, 255, 0.25); border-radius: 99px; }

    /* ---------- 卡片 ---------- */
    .pm-card {
      padding: 14px;
      border: 1px solid rgba(143, 227, 255, 0.12);
      border-radius: 15px;
      background: rgba(255, 255, 255, 0.028);
    }
    .pm-card--flat { background: none; border-style: dashed; }
    .pm-label {
      display: block;
      margin: 0 0 9px;
      font-family: "Orbitron", "Segoe UI", sans-serif;
      font-size: 8.5px;
      letter-spacing: 0.22em;
      color: rgba(143, 227, 255, 0.5);
    }

    /* ---------- 按鈕 ---------- */
    .pm-btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 7px;
      padding: 10px 16px;
      border: 1px solid rgba(143, 227, 255, 0.28);
      border-radius: 11px;
      background: rgba(56, 189, 248, 0.1);
      color: #eaf6ff;
      font-family: inherit;
      font-size: 12.5px;
      letter-spacing: 0.04em;
      line-height: 1.2;
      cursor: pointer;
      transition: background 0.2s ease, border-color 0.2s ease, box-shadow 0.2s ease, transform 0.12s ease;
    }
    .pm-btn:hover, .pm-btn:focus-visible {
      background: rgba(56, 189, 248, 0.22);
      border-color: rgba(143, 227, 255, 0.7);
      box-shadow: 0 0 22px rgba(56, 189, 248, 0.22);
      outline: none;
    }
    .pm-btn:active { transform: translateY(1px) scale(0.995); }
    .pm-btn:disabled { opacity: 0.4; cursor: wait; box-shadow: none; }
    .pm-btn--primary {
      background: linear-gradient(120deg, rgba(56, 189, 248, 0.34), rgba(167, 139, 250, 0.28));
      border-color: rgba(143, 227, 255, 0.6);
      color: #ffffff;
    }
    .pm-btn--primary:hover { background: linear-gradient(120deg, rgba(56, 189, 248, 0.5), rgba(167, 139, 250, 0.42)); }
    .pm-btn--danger {
      background: rgba(248, 113, 113, 0.14);
      border-color: rgba(248, 113, 113, 0.55);
      color: #fecaca;
    }
    .pm-btn--danger:hover { background: rgba(248, 113, 113, 0.24); border-color: rgba(248, 113, 113, 0.9); box-shadow: 0 0 22px rgba(248, 113, 113, 0.24); }
    .pm-btn--block { width: 100%; }
    .pm-btn--sm { padding: 7px 11px; font-size: 11.5px; border-radius: 9px; }

    .pm-chip-row { display: flex; flex-wrap: wrap; gap: 6px; }
    .pm-chip {
      padding: 7px 11px;
      border: 1px solid rgba(143, 227, 255, 0.18);
      border-radius: 999px;
      background: rgba(0, 0, 0, 0.28);
      color: rgba(226, 244, 255, 0.62);
      font-family: inherit;
      font-size: 11.5px;
      letter-spacing: 0.03em;
      cursor: pointer;
      transition: all 0.2s ease;
      white-space: nowrap;
    }
    .pm-chip:hover { color: #ffffff; border-color: rgba(143, 227, 255, 0.5); }
    .pm-chip.is-on {
      color: #ffffff;
      border-color: rgba(143, 227, 255, 0.75);
      background: rgba(56, 189, 248, 0.2);
      box-shadow: 0 0 16px rgba(56, 189, 248, 0.22);
    }

    /* ---------- 鏡頭視窗 ---------- */
    .pm-cam-wrap {
      position: relative;
      width: 100%;
      aspect-ratio: 4 / 3;
      border-radius: 14px;
      overflow: hidden;
      background:
        radial-gradient(circle at 50% 45%, rgba(56, 189, 248, 0.1), transparent 60%),
        rgba(0, 0, 0, 0.55);
      box-shadow: inset 0 0 60px rgba(0, 0, 0, 0.7);
    }
    .pm-cam-wrap[data-ratio="portrait"] { aspect-ratio: 3 / 4; }
    .pm-cam {
      display: block;
      width: 100%;
      height: 100%;
      object-fit: cover;
    }
    .pm-cam-wrap::after {
      content: "";
      position: absolute;
      inset: 0;
      background: linear-gradient(180deg, rgba(2, 8, 14, 0.34), transparent 26%, transparent 72%, rgba(2, 8, 14, 0.42));
      pointer-events: none;
    }
    .pm-cam-empty {
      position: absolute;
      inset: 0;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 18px;
      text-align: center;
      font-size: 11.5px;
      line-height: 1.8;
      letter-spacing: 0.03em;
      color: rgba(226, 244, 255, 0.42);
    }
    .pm-cam-empty[hidden] { display: none; }
    .pm-corner {
      position: absolute;
      width: 20px;
      height: 20px;
      border: 2px solid rgba(143, 227, 255, 0.6);
      pointer-events: none;
      z-index: 2;
    }
    .pm-corner:nth-child(1) { top: 10px; left: 10px; border-right: 0; border-bottom: 0; border-radius: 5px 0 0 0; }
    .pm-corner:nth-child(2) { top: 10px; right: 10px; border-left: 0; border-bottom: 0; border-radius: 0 5px 0 0; }
    .pm-corner:nth-child(3) { bottom: 10px; left: 10px; border-right: 0; border-top: 0; border-radius: 0 0 0 5px; }
    .pm-corner:nth-child(4) { bottom: 10px; right: 10px; border-left: 0; border-top: 0; border-radius: 0 0 5px 0; }

    .pm-count {
      position: absolute;
      inset: 0;
      z-index: 3;
      display: flex;
      align-items: center;
      justify-content: center;
      font-family: "Orbitron", "Segoe UI", sans-serif;
      font-size: clamp(64px, 12vw, 130px);
      font-weight: 700;
      color: rgba(255, 255, 255, 0.94);
      text-shadow: 0 0 42px rgba(56, 189, 248, 0.9), 0 0 12px rgba(255, 255, 255, 0.6);
      pointer-events: none;
      opacity: 0;
    }
    .pm-count.is-on { animation: pm-count-pop 0.9s ease-out; }
    @keyframes pm-count-pop {
      0%   { opacity: 0; transform: scale(1.7); }
      22%  { opacity: 1; transform: scale(1); }
      75%  { opacity: 1; transform: scale(1); }
      100% { opacity: 0; transform: scale(0.86); }
    }

    .pm-flash {
      position: fixed;
      inset: 0;
      z-index: 90;
      background: #ffffff;
      opacity: 0;
      pointer-events: none;
    }
    .pm-flash.is-on { animation: pm-flash-fire 0.42s ease-out; }
    @keyframes pm-flash-fire {
      0% { opacity: 0; }
      8% { opacity: 0.88; }
      100% { opacity: 0; }
    }

    /* ---------- 拍貼成品 ---------- */
    .pm-shots {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 7px;
    }
    .pm-shot {
      position: relative;
      aspect-ratio: 3 / 4;
      border: 1px solid rgba(143, 227, 255, 0.2);
      border-radius: 9px;
      overflow: hidden;
      background: rgba(0, 0, 0, 0.42);
    }
    .pm-shot img { width: 100%; height: 100%; object-fit: cover; display: block; }
    .pm-shot::after {
      content: attr(data-idx);
      position: absolute;
      left: 5px;
      top: 4px;
      font-family: "Orbitron", monospace;
      font-size: 8px;
      letter-spacing: 0.1em;
      color: rgba(255, 255, 255, 0.75);
      text-shadow: 0 0 6px rgba(0, 0, 0, 0.9);
    }
    .pm-shot.is-empty { display: flex; align-items: center; justify-content: center; }
    .pm-shot.is-empty span {
      font-family: "Orbitron", monospace;
      font-size: 9px;
      letter-spacing: 0.16em;
      color: rgba(143, 227, 255, 0.25);
    }
    .pm-shot.is-pop { animation: pm-shot-pop 0.4s cubic-bezier(0.22, 1, 0.36, 1); }
    @keyframes pm-shot-pop {
      from { transform: scale(0.9); opacity: 0.2; }
      to   { transform: scale(1); opacity: 1; }
    }

    /* ---------- 分數 ---------- */
    .pm-scores { display: grid; gap: 10px; }
    .pm-score { display: grid; gap: 5px; }
    .pm-score-top {
      display: flex;
      align-items: baseline;
      justify-content: space-between;
      gap: 8px;
      font-size: 11.5px;
      color: rgba(226, 244, 255, 0.62);
    }
    .pm-score-val {
      font-family: "Orbitron", "Segoe UI", sans-serif;
      font-size: 15px;
      font-weight: 600;
      color: #7dd3fc;
      text-shadow: 0 0 14px rgba(56, 189, 248, 0.5);
    }
    .pm-bar {
      height: 5px;
      border-radius: 99px;
      background: rgba(255, 255, 255, 0.08);
      overflow: hidden;
    }
    .pm-bar-fill {
      height: 100%;
      width: 0;
      border-radius: 99px;
      background: linear-gradient(90deg, #38bdf8, #a78bfa);
      box-shadow: 0 0 12px rgba(56, 189, 248, 0.6);
      transition: width 0.9s cubic-bezier(0.22, 1, 0.36, 1);
    }
    .pm-bar-fill--warm { background: linear-gradient(90deg, #fbbf24, #f87171); box-shadow: 0 0 12px rgba(248, 113, 113, 0.55); }
    .pm-bar-fill--mint { background: linear-gradient(90deg, #34d399, #38bdf8); box-shadow: 0 0 12px rgba(52, 211, 153, 0.5); }

    .pm-verdict {
      margin: 0;
      padding: 12px 13px;
      border-left: 2px solid rgba(143, 227, 255, 0.55);
      border-radius: 0 10px 10px 0;
      background: rgba(56, 189, 248, 0.06);
      font-size: 12.5px;
      font-weight: 300;
      line-height: 1.85;
      color: rgba(234, 246, 255, 0.9);
      min-height: 1em;
    }
    .pm-verdict:empty { display: none; }
    .pm-note { margin: 8px 0 0; font-size: 10px; line-height: 1.7; color: rgba(226, 244, 255, 0.32); }

    /* ---------- 拉霸機 ---------- */
    .pm-reels {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 10px;
      padding: 6px;
    }
    .pm-reel {
      position: relative;
      min-width: 0;
      height: clamp(96px, 15vh, 132px);
      border: 1px solid rgba(143, 227, 255, 0.22);
      border-radius: 14px;
      background: linear-gradient(180deg, rgba(4, 12, 20, 0.95), rgba(10, 24, 38, 0.92));
      box-shadow: inset 0 14px 26px rgba(0, 0, 0, 0.66), inset 0 -14px 26px rgba(0, 0, 0, 0.66);
      overflow: hidden;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 8px;
    }
    .pm-reel::before {
      content: "";
      position: absolute;
      left: 0;
      right: 0;
      top: 50%;
      height: 1px;
      background: linear-gradient(90deg, transparent, rgba(143, 227, 255, 0.28), transparent);
    }
    .pm-reel-text {
      position: relative;
      z-index: 1;
      text-align: center;
      font-size: clamp(13px, 1.5vw, 17px);
      font-weight: 500;
      line-height: 1.45;
      letter-spacing: 0.02em;
      color: #eaf6ff;
      word-break: break-word;
      transition: filter 0.12s ease;
    }
    .pm-reel.is-rolling .pm-reel-text {
      filter: blur(1.4px);
      color: rgba(226, 244, 255, 0.7);
    }
    .pm-reel.is-win {
      border-color: rgba(143, 227, 255, 0.8);
      box-shadow: 0 0 26px rgba(56, 189, 248, 0.35), inset 0 0 30px rgba(56, 189, 248, 0.12);
      animation: pm-reel-win 0.5s ease-out;
    }
    @keyframes pm-reel-win {
      0%   { transform: scale(1.05); }
      45%  { transform: scale(0.985); }
      100% { transform: scale(1); }
    }
    .pm-reel-tag {
      position: absolute;
      bottom: 4px;
      left: 50%;
      transform: translateX(-50%);
      font-family: "Orbitron", monospace;
      font-size: 7px;
      letter-spacing: 0.22em;
      color: rgba(143, 227, 255, 0.34);
      z-index: 1;
    }
    .pm-combo {
      margin: 12px 0 0;
      text-align: center;
      font-size: 13px;
      letter-spacing: 0.04em;
      color: #cfe9ff;
      min-height: 1.4em;
    }

    /* ---------- 測謊 ---------- */
    .pm-poly {
      display: block;
      width: 100%;
      height: clamp(140px, 21vh, 196px);
      border: 1px solid rgba(143, 227, 255, 0.16);
      border-radius: 14px;
      background:
        radial-gradient(circle at 50% 50%, rgba(56, 189, 248, 0.06), transparent 70%),
        rgba(0, 0, 0, 0.55);
      box-shadow: inset 0 0 50px rgba(0, 0, 0, 0.7);
    }
    .pm-metrics {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 8px;
    }
    .pm-metric {
      padding: 9px 10px;
      border: 1px solid rgba(143, 227, 255, 0.12);
      border-radius: 11px;
      background: rgba(255, 255, 255, 0.025);
      text-align: center;
    }
    .pm-metric-k {
      display: block;
      font-family: "Orbitron", "Segoe UI", sans-serif;
      font-size: 7.5px;
      letter-spacing: 0.16em;
      color: rgba(143, 227, 255, 0.46);
      margin-bottom: 5px;
    }
    .pm-metric-v {
      font-family: "Orbitron", "Segoe UI", sans-serif;
      font-size: 17px;
      font-weight: 600;
      color: #7dd3fc;
      text-shadow: 0 0 16px rgba(56, 189, 248, 0.45);
    }
    .pm-metric.is-hot .pm-metric-v { color: #fca5a5; text-shadow: 0 0 16px rgba(248, 113, 113, 0.55); }

    .pm-rec {
      display: flex;
      align-items: center;
      gap: 8px;
      margin-top: 10px;
      font-size: 11px;
      letter-spacing: 0.06em;
      color: rgba(226, 244, 255, 0.5);
    }
    .pm-rec-dot {
      width: 8px;
      height: 8px;
      border-radius: 50%;
      background: rgba(143, 227, 255, 0.3);
    }
    .pm-rec.is-on .pm-rec-dot { background: #f87171; box-shadow: 0 0 10px #f87171; animation: pm-rec-blink 1s steps(2, end) infinite; }
    @keyframes pm-rec-blink { 0% { opacity: 1; } 50% { opacity: 0.15; } 100% { opacity: 1; } }
    .pm-rec.is-on { color: #fca5a5; }

    .pm-banner {
      margin-top: 12px;
      padding: 16px 14px;
      border-radius: 14px;
      text-align: center;
      font-size: clamp(15px, 1.9vw, 20px);
      font-weight: 600;
      letter-spacing: 0.06em;
      line-height: 1.5;
      border: 1px solid rgba(143, 227, 255, 0.2);
      background: rgba(255, 255, 255, 0.03);
      color: rgba(234, 246, 255, 0.45);
    }
    .pm-banner.is-ok {
      border-color: rgba(52, 211, 153, 0.6);
      background: rgba(52, 211, 153, 0.12);
      color: #a7f3d0;
      box-shadow: 0 0 34px rgba(52, 211, 153, 0.2), inset 0 0 30px rgba(52, 211, 153, 0.07);
      animation: pm-banner-in 0.5s ease-out;
    }
    .pm-banner.is-bad {
      border-color: rgba(248, 113, 113, 0.65);
      background: rgba(248, 113, 113, 0.13);
      color: #fecaca;
      box-shadow: 0 0 34px rgba(248, 113, 113, 0.24), inset 0 0 30px rgba(248, 113, 113, 0.08);
      animation: pm-banner-in 0.5s ease-out, pm-banner-shake 0.5s ease-in-out 0.12s;
    }
    @keyframes pm-banner-in {
      from { opacity: 0; transform: translateY(8px) scale(0.97); }
      to   { opacity: 1; transform: translateY(0) scale(1); }
    }
    @keyframes pm-banner-shake {
      0%, 100% { transform: translateX(0); }
      20% { transform: translateX(-7px); }
      40% { transform: translateX(6px); }
      60% { transform: translateX(-4px); }
      80% { transform: translateX(3px); }
    }

    .pm-tags { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 10px; }
    .pm-tag {
      padding: 5px 10px;
      border: 1px solid rgba(167, 139, 250, 0.4);
      border-radius: 999px;
      background: rgba(167, 139, 250, 0.12);
      font-size: 10.5px;
      letter-spacing: 0.04em;
      color: #ddd6fe;
    }

    .pm-persona {
      margin: 10px 0 0;
      font-size: 14px;
      font-weight: 500;
      letter-spacing: 0.05em;
      color: #ffffff;
      text-shadow: 0 0 20px rgba(167, 139, 250, 0.5);
    }

    /* ---------- 拍貼成品彈窗 ---------- */
    .pm-preview {
      position: fixed;
      inset: 0;
      z-index: 88;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 22px;
      background: rgba(0, 4, 8, 0.74);
      backdrop-filter: blur(8px);
      -webkit-backdrop-filter: blur(8px);
    }
    .pm-preview[hidden] { display: none !important; }
    .pm-preview-card {
      display: flex;
      flex-direction: column;
      gap: 12px;
      max-height: 94vh;
      padding: 16px;
      border: 1px solid rgba(143, 227, 255, 0.26);
      border-radius: 18px;
      background: linear-gradient(160deg, rgba(9, 20, 32, 0.98), rgba(2, 8, 14, 0.98));
      box-shadow: 0 40px 110px rgba(0, 0, 0, 0.75);
      animation: pm-panel-in 0.3s ease-out;
    }
    .pm-preview-img {
      display: block;
      max-height: min(68vh, 700px);
      max-width: min(88vw, 520px);
      width: auto;
      height: auto;
      border-radius: 10px;
      box-shadow: 0 16px 44px rgba(0, 0, 0, 0.6);
    }
    .pm-preview-actions { display: flex; justify-content: center; gap: 8px; flex-wrap: wrap; }

    /* ---------- 版面 ---------- */
    .pm-grid-3 {
      display: grid;
      grid-template-columns: minmax(250px, 0.86fr) minmax(280px, 1.15fr) minmax(250px, 0.9fr);
      gap: 14px;
      align-items: start;
    }
    .pm-grid-2 {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 14px;
      align-items: start;
    }
    .pm-grid-3 > *,
    .pm-grid-2 > *,
    .pm-stack > * { min-width: 0; }
    .pm-card { min-width: 0; }

    /* 各模式的鏡頭視窗尺寸，避免面板被撐高到需要捲動 */
    #pm-photo-cam { width: 100%; max-width: 360px; margin: 0 auto; }
    #pm-photo-shots { width: 100%; max-width: 360px; margin: 0 auto; }
    #pm-lie-cam { width: 100%; max-width: 380px; margin: 0 auto; }
    #pm-food-cam { width: 100%; max-width: 320px; }
    #pm-photo-thumb { max-height: 200px; object-fit: contain; }
    .pm-stack { display: grid; gap: 11px; }
    .pm-stack--tight { display: grid; gap: 7px; }

    .pm-temp {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 4px 10px;
      border: 1px solid rgba(143, 227, 255, 0.18);
      border-radius: 999px;
      background: rgba(0, 0, 0, 0.25);
      font-size: 10px;
      letter-spacing: 0.05em;
      color: rgba(226, 244, 255, 0.52);
    }

    .pm-cal {
      display: grid;
      gap: 8px;
      margin-top: 4px;
    }
    .pm-cal-row { display: flex; align-items: baseline; justify-content: space-between; font-size: 11px; color: rgba(226, 244, 255, 0.6); }
    .pm-cal-row b { font-family: "Orbitron", sans-serif; font-size: 13px; color: #fca5a5; }

    .pm-squat {
      margin: 10px 0 0;
      text-align: center;
      font-family: "Orbitron", "Segoe UI", sans-serif;
      font-size: 12px;
      letter-spacing: 0.08em;
      color: #fbbf24;
      text-shadow: 0 0 18px rgba(251, 191, 36, 0.4);
    }

    .pm-input {
      width: 100%;
      padding: 9px 11px;
      border: 1px solid rgba(143, 227, 255, 0.2);
      border-radius: 10px;
      background: rgba(0, 0, 0, 0.4);
      color: #f2f8ff;
      font-family: inherit;
      font-size: 12px;
    }
    .pm-input::placeholder { color: rgba(226, 244, 255, 0.26); }
    .pm-input:focus { outline: 1px solid rgba(143, 227, 255, 0.55); }

    /* ---------- 簽到小魔鏡 ---------- */
    .pm-door {
      display: flex;
      align-items: center;
      gap: 9px;
      padding: 9px 12px;
      margin-bottom: 10px;
      border: 1px solid rgba(143, 227, 255, 0.22);
      border-radius: 11px;
      background: rgba(0, 0, 0, 0.3);
      font-size: 12.5px;
      letter-spacing: 0.04em;
      color: rgba(226, 244, 255, 0.72);
      transition: border-color 0.25s, background 0.25s, color 0.25s, box-shadow 0.25s;
    }
    .pm-door-ico { font-size: 16px; line-height: 1; }
    .pm-door.is-ok {
      border-color: rgba(109, 255, 184, 0.7);
      background: rgba(109, 255, 184, 0.12);
      color: #c8ffe6;
      box-shadow: 0 0 26px rgba(109, 255, 184, 0.18);
      animation: pm-door-pop 0.4s cubic-bezier(0.22, 1, 0.36, 1) both;
    }
    .pm-door.is-deny {
      border-color: rgba(255, 143, 157, 0.75);
      background: rgba(255, 143, 157, 0.12);
      color: #ffd4da;
      animation: pm-door-shake 0.4s ease both;
    }
    @keyframes pm-door-pop { from { transform: scale(0.97); } to { transform: none; } }
    @keyframes pm-door-shake {
      0%, 100% { transform: translateX(0); }
      25% { transform: translateX(-4px); }
      60% { transform: translateX(4px); }
    }

    .pm-signin-cam { position: relative; margin-bottom: 10px; }
    .pm-signin-cam .pm-cam-wrap { transition: box-shadow 0.3s; }
    .pm-signin-cam.is-unlock .pm-cam-wrap {
      box-shadow: inset 0 0 60px rgba(0, 0, 0, 0.7), 0 0 30px rgba(109, 255, 184, 0.45);
    }
    .pm-signin-cam.is-deny .pm-cam-wrap {
      box-shadow: inset 0 0 60px rgba(0, 0, 0, 0.7), 0 0 30px rgba(255, 143, 157, 0.4);
    }

    .pm-list { display: grid; gap: 6px; }
    .pm-list-row {
      display: flex;
      align-items: baseline;
      gap: 9px;
      padding: 7px 9px;
      border-radius: 9px;
      background: rgba(255, 255, 255, 0.03);
      border-left: 2px solid rgba(143, 227, 255, 0.3);
      font-size: 11.5px;
      line-height: 1.45;
      color: rgba(226, 244, 255, 0.72);
    }
    .pm-list-row.is-ok { border-left-color: #6dffb8; }
    .pm-list-row.is-soon { border-left-color: #ffd479; background: rgba(255, 212, 121, 0.07); }
    .pm-list-row.is-done { border-left-color: rgba(143, 227, 255, 0.15); opacity: 0.5; }
    .pm-list-row.is-deny { border-left-color: #ff8f9d; }
    .pm-list-t {
      flex: 0 0 auto;
      font-family: "Orbitron", "Segoe UI", sans-serif;
      font-size: 10.5px;
      letter-spacing: 0.06em;
      color: #8fe3ff;
    }
    .pm-list-x { flex: 1; min-width: 0; }
    .pm-list-tag {
      flex: 0 0 auto;
      font-size: 10px;
      padding: 1px 7px;
      border-radius: 999px;
      background: rgba(143, 227, 255, 0.12);
      color: rgba(226, 244, 255, 0.66);
    }
    .pm-list-empty { font-size: 11.5px; color: rgba(226, 244, 255, 0.35); padding: 4px 0; }
    .pm-count-badge {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      min-width: 20px;
      height: 18px;
      padding: 0 6px;
      margin-left: 6px;
      border-radius: 999px;
      background: rgba(109, 255, 184, 0.16);
      border: 1px solid rgba(109, 255, 184, 0.4);
      color: #b9ffe2;
      font-size: 10.5px;
      font-family: "Orbitron", "Segoe UI", sans-serif;
    }

    .pm-signin-status { min-height: 30px; margin: 8px 0 10px; }
    .pm-signin-status.is-ok { color: #b9ffe2; }
    .pm-signin-status.is-warn { color: #ffe9bd; }
    .pm-signin-status.is-err { color: #ffd4da; }

    @media (max-width: 1080px) {
      .pm-nav-btn { padding: 8px 10px; }
      .pm-nav-txt { display: none; }
      .pm-nav-brand { display: none; }
      .pm-grid-3 { grid-template-columns: 1fr 1fr; }
      .pm-grid-3 > .pm-col-wide { grid-column: 1 / -1; }
    }
    @media (max-width: 760px) {
      #pm-nav { top: 6px; gap: 5px; padding: 5px 6px; max-width: calc(100vw - 12px); }
      .pm-nav-btn { padding: 6px 9px; gap: 4px; }
      .pm-nav-btn kbd { display: none; }
      .pm-panel { width: 96vw; max-height: 88vh; border-radius: 18px; }
      .pm-body { padding: 12px; }
      .pm-grid-3, .pm-grid-2 { grid-template-columns: 1fr; }
      .pm-shots { grid-template-columns: repeat(4, 1fr); }
      .pm-metrics { grid-template-columns: repeat(3, 1fr); }
      .pm-head { padding: 13px 14px 11px; }
      .pm-title { font-size: 13.5px; }
    }
    @media (prefers-reduced-motion: reduce) {
      #pm-nav, .pm-panel.is-active, .pm-banner, .pm-shot.is-pop, .pm-reel.is-win, .pm-count.is-on { animation: none !important; }
    }
  `;

  const styleEl = document.createElement("style");
  styleEl.id = "party-modes-style";
  styleEl.textContent = PM_CSS;
  document.head.appendChild(styleEl);

  /* ===================== 導覽列 ===================== */
  const nav = document.createElement("nav");
  nav.id = "pm-nav";
  nav.setAttribute("aria-label", "魔鏡模式切換");

  const brand = node("span", "pm-nav-brand", "MODE");
  const navItems = node("div", "pm-nav-items");
  navItems.setAttribute("role", "tablist");

  const navBtns = {};

  MODE_ORDER.forEach((id) => {
    const meta = MODE_META[id];
    const btn = node("button", "pm-nav-btn");
    btn.type = "button";
    btn.dataset.mode = id;
    btn.setAttribute("role", "tab");
    btn.setAttribute("aria-selected", id === "home" ? "true" : "false");
    btn.setAttribute("aria-controls", "pm-panel-" + id);
    btn.title = `${meta.full}（快捷鍵 ${meta.key}）`;

    if (id === "home") btn.classList.add("is-active");

    btn.append(
      node("span", "pm-nav-ico", meta.icon),
      node("span", "pm-nav-txt", meta.full),
      node("kbd", "", meta.key)
    );

    btn.addEventListener("click", () => setMode(id));
    navItems.appendChild(btn);
    navBtns[id] = btn;
  });

  nav.append(brand, navItems);

  const stage = node("div", "pm-stage");
  stage.id = "pm-stage";

  document.body.append(nav, stage);

  const els = {
    nav,
    navBtns,
    stage,
    panels: {},
    flash: null
  };

  /* ===================== 語音朗讀 ===================== */
  let voiceCache = null;
  let voiceBound = false;

  if ("speechSynthesis" in window) {
    const resetVoices = () => {
      voiceCache = null;
    };
    if (typeof window.speechSynthesis.addEventListener === "function") {
      window.speechSynthesis.addEventListener("voiceschanged", resetVoices);
    } else {
      window.speechSynthesis.onvoiceschanged = resetVoices;
    }
    voiceBound = true;
  }

  function zhVoice() {
    if (!voiceBound) return null;
    if (voiceCache) return voiceCache;
    const voices = window.speechSynthesis.getVoices() || [];
    voiceCache =
      voices.find((v) => /^zh[-_]TW/i.test(v.lang)) ||
      voices.find((v) => /^zh[-_]Hant/i.test(v.lang)) ||
      voices.find((v) => /^zh/i.test(v.lang)) ||
      null;
    return voiceCache;
  }

  function speak(text, options) {
    const opts = options || {};
    const clean = speakable(text);
    if (!clean || !("speechSynthesis" in window)) return;

    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(clean);
      utter.lang = "zh-TW";
      utter.rate = typeof opts.rate === "number" ? opts.rate : 1.02;
      utter.pitch = typeof opts.pitch === "number" ? opts.pitch : 0.96;
      utter.volume = 1;
      const voice = zhVoice();
      if (voice) utter.voice = voice;
      window.speechSynthesis.speak(utter);
    } catch (err) {
      console.warn("[Party] 語音朗讀失敗：", err);
    }
  }

  /* ===================== Web Audio 音效 ===================== */
  const Sound = {
    ctx: null,

    ensure() {
      try {
        const Ctx = window.AudioContext || window.webkitAudioContext;
        if (!Ctx) return null;
        if (!this.ctx) this.ctx = new Ctx();
        if (this.ctx.state === "suspended") this.ctx.resume();
        return this.ctx;
      } catch (err) {
        return null;
      }
    },

    tone(opts) {
      const ctx = this.ensure();
      if (!ctx) return;
      const o = opts || {};
      const now = ctx.currentTime;
      const dur = o.dur || 0.14;

      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = o.type || "sine";
      osc.frequency.setValueAtTime(o.freq || 440, now);

      if (o.to) osc.frequency.exponentialRampToValueAtTime(Math.max(30, o.to), now + dur);

      const peak = typeof o.gain === "number" ? o.gain : 0.16;
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(peak, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

      osc.connect(gain).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + dur + 0.03);
    },

    noise(opts) {
      const ctx = this.ensure();
      if (!ctx) return;
      const o = opts || {};
      const dur = o.dur || 0.1;
      const now = ctx.currentTime;
      const frames = Math.max(1, Math.floor(ctx.sampleRate * dur));
      const buffer = ctx.createBuffer(1, frames, ctx.sampleRate);
      const data = buffer.getChannelData(0);

      for (let i = 0; i < frames; i += 1) {
        const decay = 1 - i / frames;
        data[i] = (Math.random() * 2 - 1) * decay * decay;
      }

      const src = ctx.createBufferSource();
      src.buffer = buffer;

      const filter = ctx.createBiquadFilter();
      filter.type = o.filterType || "highpass";
      filter.frequency.value = o.filterFreq || 1400;

      const gain = ctx.createGain();
      gain.gain.value = typeof o.gain === "number" ? o.gain : 0.28;

      src.connect(filter).connect(gain).connect(ctx.destination);
      src.start(now);
    },

    shutter() {
      this.noise({ dur: 0.075, gain: 0.34, filterType: "highpass", filterFreq: 1800 });
      this.tone({ freq: 1650, to: 620, dur: 0.055, type: "square", gain: 0.1 });
    },

    tick() {
      this.tone({ freq: 980, dur: 0.035, type: "square", gain: 0.055 });
    },

    reelStop() {
      this.tone({ freq: 520, dur: 0.08, type: "triangle", gain: 0.12 });
      window.setTimeout(() => this.tone({ freq: 780, dur: 0.1, type: "triangle", gain: 0.12 }), 70);
    },

    win() {
      const notes = [523, 659, 784, 1047];
      notes.forEach((freq, i) => {
        window.setTimeout(() => this.tone({ freq, dur: 0.2, type: "sine", gain: 0.14 }), i * 95);
      });
    },

    alarm() {
      for (let i = 0; i < 3; i += 1) {
        window.setTimeout(() => {
          this.tone({ freq: 880, to: 300, dur: 0.28, type: "sawtooth", gain: 0.12 });
          this.tone({ freq: 640, to: 220, dur: 0.28, type: "square", gain: 0.07 });
        }, i * 300);
      }
    },

    chime() {
      [660, 880, 1320].forEach((freq, i) => {
        window.setTimeout(() => this.tone({ freq, dur: 0.22, type: "sine", gain: 0.1 }), i * 90);
      });
    },

    tickCount() {
      this.tone({ freq: 760, dur: 0.09, type: "triangle", gain: 0.11 });
    }
  };

  /* ===================== 天氣 ===================== */
  function readWeather() {
    const tempText = readText("#weather-temp");
    const condText = readText("#weather-cond-text");
    const temp = /^-?\d+(\.\d+)?$/.test(tempText) ? Number(tempText) : null;

    state.weather = {
      temp,
      cond: condText && !/正在取得|--/.test(condText) ? condText : "",
      text: temp === null ? "金門氣溫讀取中" : `金門 ${Math.round(temp)}°C${condText ? " " + condText : ""}`
    };

    return state.weather;
  }

  function tempTag() {
    if (state.weather.temp === null) return "🌡️ 氣溫未知";
    return `🌡️ ${Math.round(state.weather.temp)}°C${state.weather.cond ? " " + state.weather.cond : ""}`;
  }

  /* ===================== 鏡頭 ===================== */
  function videoEl() {
    const video = document.getElementById("camera");
    return video && video.videoWidth > 0 && video.readyState >= 2 ? video : null;
  }

  function cameraOk() {
    return Boolean(videoEl());
  }

  /* 依 cover 邏輯把鏡頭畫面畫進 canvas（左右鏡射，才有照鏡子的感覺） */
  function drawVideoTo(ctx, canvas, mirror, filter) {
    const video = videoEl();
    if (!video || !canvas.width || !canvas.height) return false;

    const cw = canvas.width;
    const ch = canvas.height;
    const vw = video.videoWidth;
    const vh = video.videoHeight;

    const scale = Math.max(cw / vw, ch / vh);
    const dw = vw * scale;
    const dh = vh * scale;
    const dx = (cw - dw) / 2;
    const dy = (ch - dh) / 2;

    ctx.save();
    if (filter) ctx.filter = filter;
    if (mirror) {
      ctx.translate(cw, 0);
      ctx.scale(-1, 1);
    }
    try {
      ctx.drawImage(video, dx, dy, dw, dh);
    } catch (err) {
      ctx.restore();
      return false;
    }
    ctx.restore();
    return true;
  }

  /* 從鏡頭擷取一張指定尺寸的照片（可套濾鏡） */
  function grabPhoto(width, height, filter, extra) {
    const video = videoEl();
    if (!video) return null;

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;

    if (!drawVideoTo(ctx, canvas, true, filter)) return null;
    if (typeof extra === "function") {
      try {
        extra(ctx, width, height);
      } catch (err) {
        // 特效失敗不影響拍照
      }
    }

    try {
      return canvas.toDataURL("image/jpeg", 0.9);
    } catch (err) {
      return null;
    }
  }

  /* 影片像素統計（測謊、顏值分析共用） */
  let statsCanvas = null;
  let statsCtx = null;

  function sampleVideo() {
    const video = videoEl();
    if (!video) return null;

    if (!statsCanvas) {
      statsCanvas = document.createElement("canvas");
      statsCanvas.width = 72;
      statsCanvas.height = 54;
      statsCtx = statsCanvas.getContext("2d", { willReadFrequently: true });
    }
    if (!statsCtx) return null;

    try {
      statsCtx.drawImage(video, 0, 0, statsCanvas.width, statsCanvas.height);
      const data = statsCtx.getImageData(0, 0, statsCanvas.width, statsCanvas.height).data;

      let sum = 0;
      let sumSq = 0;
      let count = 0;
      let centerSum = 0;
      let centerCount = 0;
      let diff = 0;
      let diffCount = 0;
      const w = statsCanvas.width;
      const h = statsCanvas.height;
      const prev = state.lie.prev;

      for (let y = 0; y < h; y += 1) {
        for (let x = 0; x < w; x += 1) {
          const i = (y * w + x) * 4;
          const lum = 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
          sum += lum;
          sumSq += lum * lum;
          count += 1;

          if (x > w * 0.28 && x < w * 0.72 && y > h * 0.16 && y < h * 0.7) {
            centerSum += lum;
            centerCount += 1;
          }

          if (prev && prev.length === data.length) {
            diff += Math.abs(lum - prev[i]);
            diffCount += 1;
          }
        }
      }

      state.lie.prev = data;

      const avg = count ? sum / count : 0;
      const variance = count ? Math.max(0, sumSq / count - avg * avg) : 0;

      return {
        avg,
        contrast: Math.sqrt(variance),
        center: centerCount ? centerSum / centerCount : avg,
        motion: diffCount ? diff / diffCount : 0
      };
    } catch (err) {
      return null;
    }
  }

  /* ===================== 面板工廠 ===================== */
  function createPanel(id, titleText, subText) {
    const panel = node("section", "pm-panel");
    panel.id = "pm-panel-" + id;
    panel.dataset.mode = id;
    panel.setAttribute("role", "tabpanel");
    panel.setAttribute("aria-label", titleText.replace(/[^\u4e00-\u9fffA-Za-z0-9 ]/g, "").trim() || id);
    panel.innerHTML = `
      <header class="pm-head">
        <div>
          <p class="pm-title">${titleText}</p>
          <p class="pm-sub">${subText}</p>
        </div>
        <button class="pm-close" type="button" aria-label="回到日常管家">✕</button>
      </header>
      <div class="pm-body"></div>
    `;
    panel.querySelector(".pm-close").addEventListener("click", () => setMode("home"));
    stage.appendChild(panel);
    els.panels[id] = panel;
    return panel;
  }

  function makeCamBox(portrait, emptyText) {
    const wrap = node("div", "pm-cam-wrap");
    if (portrait) wrap.dataset.ratio = "portrait";

    const canvas = node("canvas", "pm-cam");
    canvas.width = portrait ? 480 : 640;
    canvas.height = portrait ? 640 : 480;

    const empty = node("div", "pm-cam-empty", emptyText || "鏡頭尚未啟動，先按「點擊啟動魔鏡」。");
    const count = node("div", "pm-count");

    wrap.append(canvas, empty, node("span", "pm-corner"), node("span", "pm-corner"), node("span", "pm-corner"), node("span", "pm-corner"), count);
    wrap._canvas = canvas;
    wrap._empty = empty;
    wrap._count = count;
    return wrap;
  }

  /* 閃光層只建立一次 */
  function fireFlash() {
    if (!els.flash) {
      els.flash = node("div", "pm-flash");
      document.body.appendChild(els.flash);
    }
    els.flash.classList.remove("is-on");
    void els.flash.offsetWidth;
    els.flash.classList.add("is-on");
  }

  /* ===================== 鏡頭預覽迴圈 ===================== */
  function activePanel() {
    return els.panels[state.mode] || null;
  }

  function paintCameras() {
    const panel = activePanel();
    if (!panel) return;

    const video = videoEl();
    $$("canvas.pm-cam", panel).forEach((canvas) => {
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      if (canvas.dataset.blank === "1") return;

      if (video) {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        drawVideoTo(ctx, canvas, true, null);
      }

      const wrap = canvas.parentElement;
      if (wrap && wrap._empty) wrap._empty.hidden = Boolean(video);
    });
  }

  function loop() {
    state.raf = window.requestAnimationFrame(loop);

    const mode = state.mode;
    if (mode === "home") return;

    if (mode === "photo") {
      paintCameras();
      return;
    }

    if (mode === "lie") {
      paintCameras();
      drawPolygraph();
      return;
    }

    if (mode === "food" || mode === "signin") {
      paintCameras();
    }
  }

  function startLoop() {
    if (state.raf) return;
    state.raf = window.requestAnimationFrame(loop);
  }

  /* 測謊取樣用固定頻率，避免背景分頁或無畫面時 rAF 被節流 */
  let samplerId = 0;

  function startSampler() {
    if (samplerId) return;
    samplerId = window.setInterval(() => {
      if (state.mode === "lie") updatePolygraphSample();
    }, 50);
  }

  function stopSampler() {
    if (!samplerId) return;
    window.clearInterval(samplerId);
    samplerId = 0;
  }

  /* ===================== 模式切換 ===================== */
  function clearTimers(bucket) {
    (bucket || []).forEach((id) => window.clearTimeout(id));
    if (bucket) bucket.length = 0;
  }

  function abortSequences() {
    state.photo.running = false;
    state.food.rolling = false;
    state.lie.running = false;
    clearTimers(state.photo.timers);
    clearTimers(state.food.timers);
    const rec = $("#pm-lie-rec");
    if (rec) rec.classList.remove("is-on");
  }

  function setMode(id, options) {
    const opts = options || {};
    if (!MODE_META[id]) return;
    if (state.mode === id && !opts.force) return;

    const previous = state.mode;
    state.mode = id;

    if (previous !== id) abortSequences();
    if (previous === "signin" && id !== "signin") leaveSignin();

    MODE_ORDER.forEach((modeId) => {
      const btn = els.navBtns[modeId];
      if (btn) {
        const on = modeId === id;
        btn.classList.toggle("is-active", on);
        btn.setAttribute("aria-selected", on ? "true" : "false");
      }
      const panel = els.panels[modeId];
      if (panel) panel.classList.toggle("is-active", modeId === id);
    });

    if (id !== "home") {
      readWeather();
      startLoop();
      if (id === "photo") onPhotoEnter();
      if (id === "food") onFoodEnter();
      if (id === "lie") onLieEnter();
      if (id === "signin") onSigninEnter();
    }

    if (id === "lie") startSampler();
    else stopSampler();

    if (!opts.silent) {
      speak(MODE_META[id].intro);
    }
  }

  /* ===================== 拍貼成品彈窗 ===================== */
  let previewEl = null;

  function openPreview(dataUrl) {
    if (!previewEl) {
      previewEl = node("div", "pm-preview");
      previewEl.hidden = true;
      previewEl.innerHTML = `
        <div class="pm-preview-card" role="dialog" aria-modal="true" aria-label="人生四格成品">
          <img class="pm-preview-img" alt="人生四格拍貼成品">
          <div class="pm-preview-actions">
            <button class="pm-btn pm-btn--primary" type="button" data-act="save">💾 下載人生四格 PNG</button>
            <button class="pm-btn" type="button" data-act="close">關閉</button>
          </div>
        </div>
      `;
      previewEl.addEventListener("click", (event) => {
        if (event.target === previewEl) previewEl.hidden = true;
      });
      previewEl.querySelector('[data-act="close"]').addEventListener("click", () => {
        previewEl.hidden = true;
      });
      previewEl.querySelector('[data-act="save"]').addEventListener("click", () => {
        downloadPreview();
      });
      document.body.appendChild(previewEl);
    }

    previewEl.querySelector(".pm-preview-img").src = dataUrl;
    previewEl.hidden = false;
  }

  function downloadPreview() {
    const img = previewEl && previewEl.querySelector(".pm-preview-img");
    if (!img || !img.src) return;
    const link = document.createElement("a");
    link.href = img.src;
    const now = new Date();
    link.download = `magic-mirror-life4cuts-${now.getFullYear()}${pad2(now.getMonth() + 1)}${pad2(now.getDate())}-${pad2(now.getHours())}${pad2(now.getMinutes())}.png`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    Sound.chime();
    setStatusLine("已存檔，記得帶走你的顏值證據。");
  }

  function setStatusLine(text) {
    const line = $(".pm-status");
    if (line) line.textContent = text;
  }

  /* ===================== 全域快捷鍵 ===================== */
  function isTypingTarget(el) {
    if (!el) return false;
    const tag = el.tagName;
    return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || el.isContentEditable;
  }

  document.addEventListener("keydown", (event) => {
    if (event.defaultPrevented) return;
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (isTypingTarget(event.target)) return;

    const index = "12345".indexOf(event.key);
    if (index >= 0) {
      event.preventDefault();
      setMode(MODE_ORDER[index]);
      return;
    }

    if (event.key === "Escape" && state.mode !== "home") {
      const keyModal = document.getElementById("ai-key-modal");
      if (keyModal && !keyModal.hidden) return;
      if (previewEl && !previewEl.hidden) {
        previewEl.hidden = true;
        return;
      }
      setMode("home");
    }
  });

  /* ======================================================================
     模式 2：📸 韓系人生四格拍貼機
     ====================================================================== */

  const PHOTO_FILTERS = [
    { id: "none", label: "✨ 原圖", css: null, fx: null },
    {
      id: "ccd",
      label: "🎞️ 復古 CCD",
      css: "sepia(0.42) contrast(1.12) saturate(1.16) brightness(1.03)",
      fx: "grain"
    },
    {
      id: "bw",
      label: "🖤 質感黑白",
      css: "grayscale(1) contrast(1.22) brightness(1.03)",
      fx: "vignette"
    },
    {
      id: "y2k",
      label: "💖 Y2K 霓虹",
      css: "saturate(1.75) hue-rotate(-12deg) contrast(1.08) brightness(1.05)",
      fx: "neon"
    }
  ];

  const PHOTO_COMMENTS = {
    high: [
      "這顏值放韓系拍貼機有點浪費，你應該直接去當店門口的樣品照。",
      "今天的光線、角度、臉，三個條件同時成立，機率大概跟準時交作業一樣低。",
      "這張可以直接設成手機桌布，畢竟本人比螢幕常亮的時候好看。",
      "狀態好到不像剛熬完夜，還是你只是把疲憊藏得比較有技巧？",
      "五官很爭氣，但請記得幫它們配一副有睡飽的眼睛。",
      "這組拍完可以直接印出來貼在系辦，招生率應該會上升。"
    ],
    mid: [
      "整體不錯，就是那個表情像在等教授點名回答問題。",
      "穿搭有在努力，臉也有到場，就是眼神寫著「我想回宿舍」。",
      "差一點就有星味了，差的這一點大概是睡眠。",
      "五官端正、氣質在線，可惜鏡頭比你的鬧鐘還早起。",
      "這張適合放限動，不適合放相親履歷，懂我意思嗎？",
      "看得出來有梳頭，但看得出來沒吃早餐，兩件事要一起做。"
    ],
    low: [
      "鏡頭沒有欺負你，是你今天真的把自己交給棉被了。",
      "這張的重點不是顏值，是你證明了人類可以站著睡覺。",
      "你的臉很努力撐住，但黑眼圈已經先幫你發言了。",
      "先喝一杯水、洗個臉，再拍一次，我保證評分會回升。",
      "看得出來你很累，但拍貼機的鏡頭不會因為這樣給你同情分。",
      "這張的氛圍很真誠，真誠到把疲勞全部交代清楚了。"
    ]
  };

  const PHOTO_WEATHER_LINES = [
    "這種天氣拍照，至少要記得防曬，不然你會變成兩色版本。",
    "溫差這麼大，外套拿著不然晚上拍出來只剩一團陰影。",
    "天氣普通，但你的人生可以不只是普通。",
    "金門的風很有個性，你的頭髮等等可能會自己換造型。"
  ];

  function addGrain(ctx, w, h) {
    const img = ctx.getImageData(0, 0, w, h);
    const d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      const n = (Math.random() - 0.5) * 30;
      d[i] += n;
      d[i + 1] += n;
      d[i + 2] += n;
    }
    ctx.putImageData(img, 0, 0);

    ctx.save();
    ctx.globalCompositeOperation = "overlay";
    const grad = ctx.createRadialGradient(w * 0.5, h * 0.42, 0, w * 0.5, h * 0.5, w * 0.86);
    grad.addColorStop(0, "rgba(255, 214, 150, 0.22)");
    grad.addColorStop(1, "rgba(0, 0, 0, 0.22)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }

  function addVignette(ctx, w, h) {
    ctx.save();
    const grad = ctx.createRadialGradient(w * 0.5, h * 0.45, w * 0.22, w * 0.5, h * 0.5, w * 0.82);
    grad.addColorStop(0, "rgba(0, 0, 0, 0)");
    grad.addColorStop(1, "rgba(0, 0, 0, 0.42)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }

  function addNeon(ctx, w, h) {
    ctx.save();
    ctx.globalCompositeOperation = "screen";
    const pink = ctx.createRadialGradient(w * 0.18, h * 0.12, 0, w * 0.18, h * 0.12, w * 0.9);
    pink.addColorStop(0, "rgba(255, 90, 190, 0.35)");
    pink.addColorStop(1, "rgba(255, 90, 190, 0)");
    ctx.fillStyle = pink;
    ctx.fillRect(0, 0, w, h);

    const cyan = ctx.createRadialGradient(w * 0.86, h * 0.9, 0, w * 0.86, h * 0.9, w * 0.9);
    cyan.addColorStop(0, "rgba(56, 220, 255, 0.34)");
    cyan.addColorStop(1, "rgba(56, 220, 255, 0)");
    ctx.fillStyle = cyan;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();

    ctx.save();
    ctx.strokeStyle = "rgba(255, 255, 255, 0.3)";
    ctx.lineWidth = Math.max(2, w * 0.008);
    ctx.strokeRect(ctx.lineWidth, ctx.lineWidth, w - ctx.lineWidth * 2, h - ctx.lineWidth * 2);
    ctx.restore();
  }

  function currentFilter() {
    return PHOTO_FILTERS.find((f) => f.id === state.photo.filter) || PHOTO_FILTERS[0];
  }

  function photoFx(kind) {
    if (kind === "grain") return addGrain;
    if (kind === "vignette") return addVignette;
    if (kind === "neon") return addNeon;
    return null;
  }

  function wait(ms) {
    return new Promise((resolve) => {
      const id = window.setTimeout(() => {
        const at = state.photo.timers.indexOf(id);
        if (at >= 0) state.photo.timers.splice(at, 1);
        resolve();
      }, ms);
      state.photo.timers.push(id);
    });
  }

  function showCamCount(text, small) {
    const wrap = $("#pm-photo-cam");
    if (!wrap || !wrap._count) return;
    const el = wrap._count;
    el.textContent = text;
    el.style.fontSize = small ? "clamp(34px, 6vw, 64px)" : "";
    el.classList.remove("is-on");
    void el.offsetWidth;
    el.classList.add("is-on");
  }

  function renderShots() {
    const box = $("#pm-photo-shots");
    if (!box) return;
    box.innerHTML = "";

    for (let i = 0; i < 4; i += 1) {
      const cell = node("div", "pm-shot");
      cell.dataset.idx = pad2(i + 1);
      const shot = state.photo.shots[i];

      if (shot) {
        const img = node("img");
        img.src = shot;
        img.alt = `第 ${i + 1} 張連拍`;
        cell.appendChild(img);
        cell.classList.add("is-pop");
      } else {
        cell.classList.add("is-empty");
        cell.appendChild(node("span", "", "EMPTY"));
      }

      box.appendChild(cell);
    }
  }

  function setPhotoBusy(busy) {
    const btn = $("#pm-photo-start");
    if (btn) {
      btn.disabled = busy;
      btn.textContent = busy ? "📸 拍攝中…" : "📸 開始四連拍";
    }
  }

  function setBar(id, ratio, toneClass) {
    const bar = document.getElementById(id);
    if (!bar) return;
    bar.style.width = `${clamp(ratio, 0, 1) * 100}%`;
    bar.className = "pm-bar-fill" + (toneClass ? " " + toneClass : "");
  }

  function judgePhoto(stats) {
    const lumis = stats.map((s) => s.avg).filter((n) => typeof n === "number");
    const avgLumi = lumis.length ? lumis.reduce((a, b) => a + b, 0) / lumis.length : 128;
    const avgContrast = stats.length
      ? stats.reduce((a, s) => a + (s.contrast || 0), 0) / stats.length
      : 24;
    const avgMotion = stats.length
      ? stats.reduce((a, s) => a + (s.motion || 0), 0) / stats.length
      : 1;

    const lightFit = 1 - Math.min(1, Math.abs(avgLumi - 132) / 132); // 0~1，中間最亮眼
    const sharpFit = clamp(avgContrast / 42, 0, 1);

    const beauty = clamp(Math.round(85 + lightFit * 9 + sharpFit * 4 + rand(-1, 1)), 85, 99);
    const trendIndex = beauty >= 96 ? 2 : beauty >= 91 ? 1 : 0;
    const trend = ["S", "SS", "SSS"][trendIndex];
    const jaded = clamp(Math.round(38 + (1 - lightFit) * 34 + clamp(avgMotion * 6, 0, 22) + rand(-7, 9)), 0, 100);

    const bucket = beauty >= 95 ? "high" : beauty >= 90 ? "mid" : "low";
    const lines = PHOTO_COMMENTS[bucket];
    const comment = pick(lines);

    const weather = readWeather();
    const extra = Math.random() < 0.55 ? " " + pick(PHOTO_WEATHER_LINES) : "";

    return {
      beauty,
      trend,
      jaded,
      comment: comment + extra,
      bucket,
      weatherText: weather.text
    };
  }

  function announceVerdict(verdict) {
    const text = `今日顏值戰力 ${verdict.beauty} 分，穿搭潮流度 ${verdict.trend} 級，早八厭世指數百分之 ${verdict.jaded}。${verdict.comment}`;
    speak(text, { rate: 1.04 });
  }

  function renderVerdict(verdict) {
    const box = $("#pm-photo-verdict");
    if (!box) return;
    box.hidden = false;

    $("#pm-photo-beauty").textContent = `${verdict.beauty}`;
    $("#pm-photo-trend").textContent = verdict.trend;
    $("#pm-photo-jaded").textContent = `${verdict.jaded}%`;
    $("#pm-photo-comment").textContent = verdict.comment;

    setBar("pm-bar-beauty", (verdict.beauty - 80) / 19, "");
    setBar("pm-bar-trend", (verdict.beauty - 84) / 15, "pm-bar-fill--mint");
    setBar("pm-bar-jaded", verdict.jaded / 100, "pm-bar-fill--warm");

    const save = $("#pm-photo-save");
    if (save) save.disabled = false;
    const view = $("#pm-photo-view");
    if (view) view.disabled = false;
    const idle = $("#pm-photo-idle");
    if (idle) idle.hidden = true;
  }

  async function startPhotobooth() {
    if (state.photo.running) return;

    if (!cameraOk()) {
      setStatusLine("鏡頭還沒開，先按「點擊啟動魔鏡」。");
      speak("鏡頭還沒開，先按點擊啟動魔鏡，不然我只能拍空氣。");
      return;
    }

    Sound.ensure();
    state.photo.running = true;
    state.photo.shots = [];
    state.photo.stats = [];
    state.photo.card = null;
    state.photo.verdict = null;

    renderShots();
    setPhotoBusy(true);
    const verdictBox = $("#pm-photo-verdict");
    if (verdictBox) verdictBox.hidden = true;

    const filter = currentFilter();
    const fx = photoFx(filter.fx);

    setStatusLine("倒數 3、2、1，笑一個。");
    speak("倒數三、二、一，記得笑，不然拍出來像證件照。");

    for (let n = 3; n >= 1; n -= 1) {
      showCamCount(String(n));
      Sound.tickCount();
      await wait(1000);
      if (!state.photo.running) return;
    }

    for (let shot = 0; shot < 4; shot += 1) {
      if (!state.photo.running) return;

      fireFlash();
      Sound.shutter();
      showCamCount("📸", true);

      const photo = grabPhoto(560, 747, filter.css, fx);
      const stats = sampleVideo();

      if (photo) {
        state.photo.shots.push(photo);
        if (stats) state.photo.stats.push(stats);
      }

      renderShots();
      setStatusLine(`第 ${shot + 1} / 4 張完成${shot < 3 ? "，換個姿勢" : ""}`);

      if (shot < 3) {
        for (let n = 2; n >= 1; n -= 1) {
          await wait(900);
          if (!state.photo.running) return;
          showCamCount(String(n), true);
          Sound.tick();
        }
        await wait(700);
        if (!state.photo.running) return;
      }
    }

    state.photo.running = false;
    setPhotoBusy(false);
    setStatusLine("拍完了，AI 正在審判你的顏值…");

    if (!state.photo.shots.length) {
      setStatusLine("四張都沒拍到，鏡頭可能睡著了，再試一次。");
      return;
    }

    const verdict = judgePhoto(state.photo.stats);
    state.photo.verdict = verdict;

    window.setTimeout(() => {
      if (state.mode !== "photo") return;
      renderVerdict(verdict);
      Sound.win();
      announceVerdict(verdict);
      setStatusLine("往下看，右邊是你的戰力報告。");

      composeCard(state.photo.shots, verdict)
        .then((dataUrl) => {
          if (!dataUrl) return;
          state.photo.card = dataUrl;
          const thumb = $("#pm-photo-thumb");
          if (thumb) {
            thumb.src = dataUrl;
            thumb.hidden = false;
          }
          setStatusLine("人生四格已合成，可以預覽或直接下載。");
        })
        .catch(() => setStatusLine("合成失敗，但你的顏值還是真的。"));
    }, 420);
  }

  /* ---------- 合成人生四格 ---------- */
  function loadImage(src) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = reject;
      img.src = src;
    });
  }

  function rrect(ctx, x, y, w, h, r) {
    const radius = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    if (typeof ctx.roundRect === "function") {
      ctx.roundRect(x, y, w, h, radius);
      return;
    }
    ctx.moveTo(x + radius, y);
    ctx.arcTo(x + w, y, x + w, y + h, radius);
    ctx.arcTo(x + w, y + h, x, y + h, radius);
    ctx.arcTo(x, y + h, x, y, radius);
    ctx.arcTo(x, y, x + w, y, radius);
    ctx.closePath();
  }

  function wrapText(ctx, text, x, y, maxWidth, lineHeight, maxLines) {
    const chars = Array.from(String(text || ""));
    let line = "";
    let lines = 0;

    for (let i = 0; i < chars.length; i += 1) {
      const test = line + chars[i];
      if (ctx.measureText(test).width > maxWidth && line) {
        ctx.fillText(line, x, y);
        line = chars[i];
        y += lineHeight;
        lines += 1;
        if (maxLines && lines >= maxLines - 1) {
          let rest = chars.slice(i + 1).join("");
          while (rest && ctx.measureText(line + "…").width > maxWidth) {
            line = line.slice(0, -1);
          }
          ctx.fillText(line + (rest ? "…" : ""), x, y);
          return y + lineHeight;
        }
      } else {
        line = test;
      }
    }

    if (line) {
      ctx.fillText(line, x, y);
      y += lineHeight;
    }
    return y;
  }

  function composeCard(shots, verdict) {
    return new Promise((resolve) => {
      const W = 780;
      const PAD = 36;
      const GAP = 18;
      const PHOTO_W = Math.round((W - PAD * 2 - GAP) / 2); // 345
      const PHOTO_H = Math.round(PHOTO_W * 4 / 3); // 460
      const HEADER_H = 132;
      const FOOTER_H = 286;
      const H = HEADER_H + PHOTO_H * 2 + GAP + FOOTER_H;

      const canvas = document.createElement("canvas");
      canvas.width = W;
      canvas.height = H;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        resolve(null);
        return;
      }

      const weather = readWeather();

      /* 背景 */
      const bg = ctx.createLinearGradient(0, 0, W, H);
      bg.addColorStop(0, "#081420");
      bg.addColorStop(0.52, "#050d16");
      bg.addColorStop(1, "#0a0f1c");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      /* 霓虹光暈 */
      ctx.save();
      ctx.globalCompositeOperation = "screen";
      const glow1 = ctx.createRadialGradient(W * 0.82, HEADER_H * 0.5, 0, W * 0.82, HEADER_H * 0.5, W * 0.7);
      glow1.addColorStop(0, "rgba(56, 189, 248, 0.20)");
      glow1.addColorStop(1, "rgba(56, 189, 248, 0)");
      ctx.fillStyle = glow1;
      ctx.fillRect(0, 0, W, H);

      const glow2 = ctx.createRadialGradient(W * 0.12, H * 0.9, 0, W * 0.12, H * 0.9, W * 0.6);
      glow2.addColorStop(0, "rgba(167, 139, 250, 0.20)");
      glow2.addColorStop(1, "rgba(167, 139, 250, 0)");
      ctx.fillStyle = glow2;
      ctx.fillRect(0, 0, W, H);
      ctx.restore();

      /* 細格線 */
      ctx.save();
      ctx.strokeStyle = "rgba(143, 227, 255, 0.045)";
      ctx.lineWidth = 1;
      for (let x = 0; x <= W; x += 26) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, H);
        ctx.stroke();
      }
      for (let y = 0; y <= H; y += 26) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(W, y);
        ctx.stroke();
      }
      ctx.restore();

      /* 外框 */
      ctx.save();
      ctx.strokeStyle = "rgba(143, 227, 255, 0.55)";
      ctx.lineWidth = 2;
      rrect(ctx, 9, 9, W - 18, H - 18, 18);
      ctx.stroke();

      const edge = ctx.createLinearGradient(0, 0, W, 0);
      edge.addColorStop(0, "rgba(56, 189, 248, 0.75)");
      edge.addColorStop(0.5, "rgba(255, 255, 255, 0.18)");
      edge.addColorStop(1, "rgba(167, 139, 250, 0.75)");
      ctx.strokeStyle = edge;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(26, 12);
      ctx.lineTo(W - 26, 12);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(26, H - 12);
      ctx.lineTo(W - 26, H - 12);
      ctx.stroke();
      ctx.restore();

      /* 標題 */
      ctx.save();
      ctx.fillStyle = "rgba(143, 227, 255, 0.72)";
      ctx.font = '600 15px "Orbitron", "Segoe UI", sans-serif';
      ctx.textBaseline = "alphabetic";
      ctx.fillText("MAGIC MIRROR · KINMEN", PAD, 56);

      ctx.fillStyle = "#ffffff";
      ctx.font = '700 40px "Noto Sans TC", "Microsoft JhengHei", sans-serif';
      ctx.fillText("人生四格", PAD, 104);

      ctx.fillStyle = "rgba(226, 244, 255, 0.5)";
      ctx.font = '400 17px "Orbitron", "Segoe UI", sans-serif';
      ctx.fillText("LIFE FOUR CUTS", PAD + 178, 102);

      ctx.textAlign = "right";
      ctx.fillStyle = "#dff3ff";
      ctx.font = '600 22px "Orbitron", "Segoe UI", sans-serif';
      ctx.fillText(`${dateStamp()} (${weekdayZh()})`, W - PAD, 62);

      ctx.fillStyle = "rgba(143, 227, 255, 0.66)";
      ctx.font = '400 16px "Noto Sans TC", sans-serif';
      ctx.fillText(`${weather.text} · ${clockStamp()}`, W - PAD, 94);
      ctx.restore();

      /* 照片 */
      let loaded = 0;
      const images = new Array(shots.length).fill(null);

      const finish = () => {
        const photoY = HEADER_H;
        const positions = [
          { x: PAD, y: photoY },
          { x: PAD + PHOTO_W + GAP, y: photoY },
          { x: PAD, y: photoY + PHOTO_H + GAP },
          { x: PAD + PHOTO_W + GAP, y: photoY + PHOTO_H + GAP }
        ];

        for (let i = 0; i < 4; i += 1) {
          const pos = positions[i];
          const img = images[i];

          ctx.save();
          ctx.shadowColor = "rgba(56, 189, 248, 0.28)";
          ctx.shadowBlur = 22;
          ctx.fillStyle = "rgba(255, 255, 255, 0.04)";
          rrect(ctx, pos.x, pos.y, PHOTO_W, PHOTO_H, 12);
          ctx.fill();
          ctx.restore();

          ctx.save();
          rrect(ctx, pos.x, pos.y, PHOTO_W, PHOTO_H, 12);
          ctx.clip();

          if (img) {
            const scale = Math.max(PHOTO_W / img.width, PHOTO_H / img.height);
            const dw = img.width * scale;
            const dh = img.height * scale;
            ctx.drawImage(img, pos.x + (PHOTO_W - dw) / 2, pos.y + (PHOTO_H - dh) / 2, dw, dh);
          } else {
            ctx.fillStyle = "rgba(0, 0, 0, 0.45)";
            ctx.fillRect(pos.x, pos.y, PHOTO_W, PHOTO_H);
          }

          const shade = ctx.createLinearGradient(0, pos.y + PHOTO_H * 0.62, 0, pos.y + PHOTO_H);
          shade.addColorStop(0, "rgba(0, 0, 0, 0)");
          shade.addColorStop(1, "rgba(0, 0, 0, 0.42)");
          ctx.fillStyle = shade;
          ctx.fillRect(pos.x, pos.y, PHOTO_W, PHOTO_H);
          ctx.restore();

          ctx.save();
          ctx.strokeStyle = "rgba(143, 227, 255, 0.34)";
          ctx.lineWidth = 1.4;
          rrect(ctx, pos.x + 0.7, pos.y + 0.7, PHOTO_W - 1.4, PHOTO_H - 1.4, 12);
          ctx.stroke();

          ctx.fillStyle = "rgba(255, 255, 255, 0.72)";
          ctx.font = '600 13px "Orbitron", monospace';
          ctx.fillText(`#${pad2(i + 1)}`, pos.x + 12, pos.y + 24);
          ctx.restore();
        }

        /* 頁尾戰力 */
        const footY = photoY + PHOTO_H * 2 + GAP + 4;
        ctx.save();
        ctx.strokeStyle = "rgba(143, 227, 255, 0.16)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(PAD, footY);
        ctx.lineTo(W - PAD, footY);
        ctx.stroke();
        ctx.restore();

        const statsY = footY + 34;
        const cols = [
          { k: "顏值戰力", v: `${verdict.beauty}`, unit: "分", x: PAD },
          { k: "潮流度", v: verdict.trend, unit: "級", x: PAD + 172 },
          { k: "早八厭世", v: `${verdict.jaded}`, unit: "%", x: PAD + 344 }
        ];

        cols.forEach((col) => {
          ctx.save();
          ctx.fillStyle = "rgba(143, 227, 255, 0.55)";
          ctx.font = '400 12px "Noto Sans TC", sans-serif';
          ctx.fillText(col.k, col.x, statsY);
          ctx.fillStyle = "#ffffff";
          ctx.font = '700 30px "Orbitron", "Segoe UI", sans-serif';
          ctx.fillText(col.v, col.x, statsY + 34);
          const vw = ctx.measureText(col.v).width;
          ctx.fillStyle = "rgba(143, 227, 255, 0.7)";
          ctx.font = '500 13px "Noto Sans TC", sans-serif';
          ctx.fillText(col.unit, col.x + vw + 5, statsY + 34);
          ctx.restore();
        });

        ctx.save();
        ctx.fillStyle = "rgba(143, 227, 255, 0.72)";
        ctx.font = '600 13px "Noto Sans TC", sans-serif';
        ctx.fillText("AI 毒舌點評", PAD, statsY + 78);

        ctx.fillStyle = "rgba(234, 246, 255, 0.9)";
        ctx.font = '400 18px "Noto Sans TC", "Microsoft JhengHei", sans-serif';
        const endY = wrapText(ctx, verdict.comment, PAD, statsY + 108, W - PAD * 2, 30, 3);

        ctx.fillStyle = "rgba(143, 227, 255, 0.28)";
        ctx.font = '400 12px "Orbitron", "Segoe UI", sans-serif';
        ctx.fillText("MAGIC MIRROR · 金門大學資工系 · 期末作業", PAD, Math.min(H - 26, endY + 26));

        ctx.textAlign = "right";
        ctx.fillStyle = "rgba(167, 139, 250, 0.62)";
        ctx.fillText("SHOT ON MIRROR", W - PAD, Math.min(H - 26, endY + 26));
        ctx.restore();

        try {
          resolve(canvas.toDataURL("image/png"));
        } catch (err) {
          resolve(null);
        }
      };

      if (!shots.length) {
        finish();
        return;
      }

      shots.forEach((src, i) => {
        loadImage(src)
          .then((img) => {
            images[i] = img;
          })
          .catch(() => {
            images[i] = null;
          })
          .then(() => {
            loaded += 1;
            if (loaded === shots.length) finish();
          });
      });
    });
  }

  function openPhotoCard() {
    if (!state.photo.card) {
      setStatusLine("還沒有成品，先按「開始四連拍」。");
      return;
    }
    openPreview(state.photo.card);
  }

  /* ---------- 拍貼面板 ---------- */
  function buildPhotoPanel() {
    const panel = createPanel(
      "photo",
      "📸 韓系人生四格拍貼機",
      "選濾鏡 → 四連拍 → AI 顏值戰力審判 → 下載帶走。人生四格，一組四張，回憶無價。"
    );

    const body = $(".pm-body", panel);
    body.innerHTML = `
      <div class="pm-grid-3">
        <div class="pm-stack">
          <div class="pm-card">
            <p class="pm-label">FILTER · 濾鏡</p>
            <div class="pm-chip-row" id="pm-photo-filters"></div>
          </div>

          <div class="pm-card">
            <p class="pm-label">SHOOT · 拍攝</p>
            <button class="pm-btn pm-btn--primary pm-btn--block" id="pm-photo-start" type="button">📸 開始四連拍</button>
            <p class="pm-status pm-note">倒數 3、2、1 後每 2.5 秒自動拍一張。</p>
          </div>

          <div class="pm-card">
            <p class="pm-label">TIP · 小提醒</p>
            <p class="pm-note" style="margin:0">站進畫面中央，光線從前面來最好。四張可以換四個表情，越浮誇越好看。</p>
            <div class="pm-tags" style="margin-top:9px">
              <span class="pm-tag">四格合成</span>
              <span class="pm-tag">PNG 下載</span>
              <span class="pm-tag">毒舌評分</span>
            </div>
          </div>

          <div class="pm-card pm-card--flat">
            <p class="pm-label">POSE · 四連拍腳本</p>
            <div class="pm-stack--tight">
              <p class="pm-note" style="margin:0">① 正常微笑，先騙過評審。</p>
              <p class="pm-note" style="margin:0">② 手比愛心，韓系基本禮儀。</p>
              <p class="pm-note" style="margin:0">③ 側臉微低頭，假裝在沉思。</p>
              <p class="pm-note" style="margin:0">④ 放飛自我，反正最後一張最紅。</p>
            </div>
          </div>
        </div>

        <div class="pm-stack pm-col-wide">
          <div id="pm-photo-cam"></div>
          <div class="pm-shots" id="pm-photo-shots"></div>
        </div>

        <div class="pm-stack">
          <div class="pm-card" id="pm-photo-verdict" hidden>
            <p class="pm-label">JUDGE · 戰力審判</p>

            <div class="pm-scores">
              <div class="pm-score">
                <div class="pm-score-top"><span>今日顏值戰力</span><span class="pm-score-val" id="pm-photo-beauty">--</span></div>
                <div class="pm-bar"><div class="pm-bar-fill" id="pm-bar-beauty"></div></div>
              </div>
              <div class="pm-score">
                <div class="pm-score-top"><span>穿搭潮流度</span><span class="pm-score-val" id="pm-photo-trend">--</span></div>
                <div class="pm-bar"><div class="pm-bar-fill" id="pm-bar-trend"></div></div>
              </div>
              <div class="pm-score">
                <div class="pm-score-top"><span>早八厭世指數</span><span class="pm-score-val" id="pm-photo-jaded">--</span></div>
                <div class="pm-bar"><div class="pm-bar-fill" id="pm-bar-jaded"></div></div>
              </div>
            </div>

            <p class="pm-verdict" id="pm-photo-comment"></p>

            <img id="pm-photo-thumb" alt="人生四格縮圖" hidden style="width:100%;margin-top:12px;border-radius:10px;border:1px solid rgba(143,227,255,0.2)">

            <div class="pm-stack--tight" style="margin-top:12px">
              <button class="pm-btn pm-btn--primary pm-btn--block" id="pm-photo-save" type="button" disabled>💾 下載人生四格 PNG</button>
              <button class="pm-btn pm-btn--sm pm-btn--block" id="pm-photo-view" type="button" disabled>🖼️ 預覽大圖</button>
            </div>
            <p class="pm-note">成品會存在你的裝置，直接存檔就能帶走。</p>
          </div>

          <div class="pm-card pm-card--flat" id="pm-photo-idle">
            <p class="pm-label">STANDBY</p>
            <p class="pm-note" style="margin:0">拍完四張後，這裡會出現顏值戰力、潮流等級與一句毒舌點評。</p>
          </div>
        </div>
      </div>
    `;

    const camHolder = $("#pm-photo-cam", body);
    const cam = makeCamBox(true, "鏡頭尚未啟動，先按「點擊啟動魔鏡」。");
    cam.id = "pm-photo-cam";
    camHolder.replaceWith(cam);

    const filterRow = $("#pm-photo-filters", body);
    PHOTO_FILTERS.forEach((filter) => {
      const chip = node("button", "pm-chip" + (filter.id === state.photo.filter ? " is-on" : ""), filter.label);
      chip.type = "button";
      chip.dataset.filter = filter.id;
      chip.addEventListener("click", () => {
        state.photo.filter = filter.id;
        $$(".pm-chip", filterRow).forEach((c) => c.classList.toggle("is-on", c.dataset.filter === filter.id));
        Sound.tick();
        setStatusLine(`已切換濾鏡：${filter.label.replace(/^[^\s]+\s/, "")}`);
      });
      filterRow.appendChild(chip);
    });

    $("#pm-photo-start", body).addEventListener("click", startPhotobooth);

    $("#pm-photo-save", body).addEventListener("click", () => {
      if (!state.photo.card) return;
      openPreview(state.photo.card);
      window.setTimeout(downloadPreview, 260);
    });

    $("#pm-photo-view", body).addEventListener("click", openPhotoCard);

    renderShots();
    return panel;
  }

  function onPhotoEnter() {
    readWeather();
    const idle = $("#pm-photo-idle");
    if (idle && state.photo.verdict) idle.hidden = true;
    paintCameras();
  }

  /* ======================================================================
     模式 3：🎰 選擇障礙終結者 · AI 美食拉霸機
     ====================================================================== */

  const MEALS = [
    { id: "brunch", icon: "☀️", label: "早午餐" },
    { id: "main", icon: "🍜", label: "正餐吃飽" },
    { id: "tea", icon: "🧋", label: "下午茶手搖" },
    { id: "night", icon: "🍗", label: "罪惡宵夜" }
  ];

  const FOOD_POOLS = {
    brunch: {
      mains: [
        { name: "燒餅油條加豆漿", tag: "hot" },
        { name: "起司蛋餅", tag: "hot" },
        { name: "卡拉雞腿堡", tag: "any" },
        { name: "鐵板麵加蛋", tag: "hot" },
        { name: "虱目魚粥", tag: "hot" },
        { name: "蘿蔔糕加蛋", tag: "hot" },
        { name: "法式吐司套餐", tag: "any" },
        { name: "地瓜粥配醬菜", tag: "hot" }
      ],
      sides: [
        { name: "薯餅兩片", tag: "any" },
        { name: "小熱狗", tag: "hot" },
        { name: "玉米濃湯", tag: "hot" },
        { name: "生菜沙拉", tag: "cold" },
        { name: "涼拌小黃瓜", tag: "cold" },
        { name: "蔥花蛋", tag: "hot" }
      ],
      drinks: [
        { name: "冰紅茶", tag: "cold" },
        { name: "熱豆漿", tag: "hot" },
        { name: "冰拿鐵", tag: "cold" },
        { name: "現打果汁", tag: "cold" },
        { name: "米漿", tag: "hot" },
        { name: "無糖綠茶", tag: "cold" }
      ]
    },
    main: {
      mains: [
        { name: "金門牛肉麵", tag: "hot" },
        { name: "廣東粥", tag: "hot" },
        { name: "排骨便當", tag: "any" },
        { name: "鍋貼配酸辣湯", tag: "hot" },
        { name: "麻醬涼麵", tag: "cold" },
        { name: "石頭小火鍋", tag: "hot" },
        { name: "韓式拌飯", tag: "any" },
        { name: "咖哩豬排飯", tag: "any" },
        { name: "鹽水意麵", tag: "hot" },
        { name: "生魚片丼飯", tag: "cold" },
        { name: "泰式打拋豬飯", tag: "any" },
        { name: "三寶飯", tag: "any" }
      ],
      sides: [
        { name: "燙青菜", tag: "hot" },
        { name: "滷蛋兩顆", tag: "any" },
        { name: "韓式泡菜", tag: "cold" },
        { name: "味噌湯", tag: "hot" },
        { name: "炸豆腐", tag: "hot" },
        { name: "海帶芽", tag: "cold" }
      ],
      drinks: [
        { name: "冰麥茶", tag: "cold" },
        { name: "檸檬水", tag: "cold" },
        { name: "熱麥香紅茶", tag: "hot" },
        { name: "可樂", tag: "cold" },
        { name: "無糖綠", tag: "cold" },
        { name: "熱烏龍", tag: "hot" }
      ]
    },
    tea: {
      mains: [
        { name: "雞蛋糕六顆", tag: "hot" },
        { name: "車輪餅三個", tag: "hot" },
        { name: "地瓜球", tag: "hot" },
        { name: "蔥油餅加蛋", tag: "hot" },
        { name: "大腸包小腸", tag: "hot" },
        { name: "冰豆花", tag: "cold" },
        { name: "芋圓仙草凍", tag: "cold" },
        { name: "烤布蕾", tag: "cold" }
      ],
      sides: [
        { name: "香酥雞一份", tag: "hot" },
        { name: "雞排", tag: "hot" },
        { name: "布丁", tag: "cold" },
        { name: "鯛魚燒", tag: "hot" },
        { name: "小泡芙", tag: "cold" }
      ],
      drinks: [
        { name: "珍珠奶茶", tag: "cold" },
        { name: "冬瓜檸檬", tag: "cold" },
        { name: "熱拿鐵", tag: "hot" },
        { name: "蜂蜜檸檬", tag: "cold" },
        { name: "抹茶拿鐵", tag: "any" },
        { name: "黑糖鮮奶", tag: "any" }
      ]
    },
    night: {
      mains: [
        { name: "鹽酥雞", tag: "hot" },
        { name: "麻辣燙", tag: "hot" },
        { name: "關東煮", tag: "hot" },
        { name: "泡麵加蛋", tag: "hot" },
        { name: "滷味拼盤", tag: "hot" },
        { name: "雞排加珍奶", tag: "any" },
        { name: "燒肉飯", tag: "hot" },
        { name: "大腸麵線", tag: "hot" },
        { name: "臭豆腐", tag: "hot" }
      ],
      sides: [
        { name: "炸魷魚", tag: "hot" },
        { name: "甜不辣", tag: "hot" },
        { name: "米血糕", tag: "hot" },
        { name: "玉米筍", tag: "any" },
        { name: "溫泉蛋", tag: "any" }
      ],
      drinks: [
        { name: "無糖綠", tag: "cold" },
        { name: "冰可樂", tag: "cold" },
        { name: "熱麥茶", tag: "hot" },
        { name: "沙士", tag: "cold" },
        { name: "熱無糖豆漿", tag: "hot" }
      ]
    }
  };

  const FOOD_ROAST = [
    "這組合是碳水包著碳水，再配一杯碳水，工程師的浪漫我不懂。",
    "吃完這套，你的血糖會先幫你寫好下一步的辭職信。",
    "我幫你選好了，至少比你上次在超商前面站十分鐘有生產力。",
    "這個選擇不會讓你變健康，但會讓你今晚很好睡，因為直接昏迷。",
    "命運幫你決定完了，錢包的部分就交給你自己的勇氣。",
    "這餐的營養結構大概是三成蛋白質、七成後悔。",
    "別再滑外送了，我都幫你拉到這了，直接去吃。"
  ];

  const FOOD_REPEAT = [
    "你今天已經問過一次了，這麼猶豫，難怪便當店阿姨都記得你。",
    "再一次？好，這次我當作你在確認自己有多沒主見。",
    "問第三次就代表你不是選擇障礙，是選擇恐懼症。"
  ];

  const CALORIE_HEADLINES = [
    "高熱量警報：這一餐直接吃掉你今天的運動額度。",
    "熱量核彈等級，今天的你只能前進，不能坐下。",
    "這一手的熱量，大概等於你三天沒去健身房的總和。",
    "中等火力，還來得及補救，前提是你真的會去補救。"
  ];

  const CALORIE_EXCUSES = [
    "不過沒關係，快樂也是一種營養素，只是不會寫在標示上。",
    "說真的，偶爾放縱可以，但別把放縱變成日常菜單。",
    "記得喝水，糖分會讓你的皮膚跟心情一起坐雲霄飛車。",
    "吃完這餐，明天記得對自己好一點，例如去走個路。"
  ];

  let foodAskCount = 0;

  function weatherBias() {
    const temp = state.weather.temp;
    if (typeof temp !== "number") return "any";
    if (temp <= 20) return "hot";
    if (temp >= 27) return "cold";
    return "any";
  }

  function pickFromPool(list, bias) {
    const biased = list.filter((item) => item.tag === bias);
    const source = biased.length ? biased : list;
    return pick(source);
  }

  function reelNodes() {
    const panel = els.panels.food;
    return panel ? $$(".pm-reel", panel) : [];
  }

  function spinReel(reel, items, duration, soundGate) {
    return new Promise((resolve) => {
      const text = reel.querySelector(".pm-reel-text");
      if (!text) {
        resolve();
        return;
      }

      reel.classList.add("is-rolling");
      const start = Date.now();
      let timer = 0;
      let done = false;

      const finish = () => {
        if (done) return;
        done = true;
        window.clearTimeout(timer);
        reel.classList.remove("is-rolling");
        resolve();
      };

      const step = () => {
        if (!state.food.rolling) {
          finish();
          return;
        }

        const elapsed = Date.now() - start;
        const progress = Math.min(1, elapsed / duration);

        text.textContent = pick(items).name;
        if (soundGate.last < Date.now() - 95) {
          Sound.tick();
          soundGate.last = Date.now();
        }

        if (progress >= 1) {
          finish();
          return;
        }

        const interval = 46 + 250 * Math.pow(progress, 3.4);
        timer = window.setTimeout(step, interval);
      };

      timer = window.setTimeout(step, 40);
    });
  }

  function rollFood() {
    if (state.food.rolling) return;

    Sound.ensure();
    readWeather();

    const meal = MEALS.find((m) => m.id === state.food.meal) || MEALS[1];
    const pool = FOOD_POOLS[meal.id];
    const bias = weatherBias();

    const chosen = {
      main: pickFromPool(pool.mains, bias),
      side: pickFromPool(pool.sides, bias),
      drink: pickFromPool(pool.drinks, bias)
    };

    state.food.rolling = true;
    state.food.combo = null;

    const reels = reelNodes();
    reels.forEach((reel) => {
      reel.classList.remove("is-win");
    });

    const gate = { last: 0 };
    const button = $("#pm-food-roll");
    if (button) {
      button.disabled = true;
      button.textContent = "🎰 滾動中…";
    }

    const zones = [
      { key: "main", list: pool.mains, duration: 1350 },
      { key: "side", list: pool.sides, duration: 1850 },
      { key: "drink", list: pool.drinks, duration: 2380 }
    ];

    Promise.all(
      zones.map((zone, index) => {
        const reel = reels[index];
        if (!reel) return Promise.resolve();
        return spinReel(reel, zone.list, zone.duration, gate).then(() => {
          if (!state.food.rolling) return;
          const text = reel.querySelector(".pm-reel-text");
          if (text) text.textContent = chosen[zone.key].name;
          reel.classList.remove("is-rolling");
          reel.classList.add("is-win");
          Sound.reelStop();
        });
      })
    ).then(() => {
      if (!state.food.rolling) return;

      state.food.rolling = false;
      state.food.combo = chosen;

      if (button) {
        button.disabled = false;
        button.textContent = "🎰 再拉一次";
      }

      const comboLine = $("#pm-food-combo");
      if (comboLine) {
        comboLine.textContent = `${chosen.main.name} ＋ ${chosen.side.name} ＋ ${chosen.drink.name}`;
      }

      foodAskCount += 1;
      const roast = foodAskCount > 1 && Math.random() < 0.5 ? pick(FOOD_REPEAT) : pick(FOOD_ROAST);
      const weatherLine = bias === "hot"
        ? "天氣這麼冷，熱的就是正解。"
        : bias === "cold"
          ? "這種溫度，吃冰才活得下去。"
          : "";

      const line = `${meal.label}就決定是 ${chosen.main.name}，配 ${chosen.side.name}，飲料 ${chosen.drink.name}。${weatherLine}${roast}`;
      setFoodStatus(line);
      Sound.win();
      speak(line);
    });
  }

  function setFoodStatus(text) {
    const el = $("#pm-food-status");
    if (el) el.textContent = text;
  }

  const FOOD_VISION_PROMPT =
    "你是金門大學資工系學生的毒舌美食教練。這是魔鏡鏡頭的即時畫面，請辨識畫面中的食物或飲料，" +
    "用繁體中文 2 到 3 句、約 60 字內點評它的熱量與罪惡感，語氣幽默毒舌但貼心，不要用 Markdown。" +
    "如果畫面裡沒有食物，就吐槽他手上空空的還想吃。最後一定要提到大概要做幾下深蹲才還得完。";

  async function tryFoodVision(imageBase64) {
    const key = (() => {
      try {
        return String(window.localStorage.getItem("magicMirrorGeminiKey") || "").trim();
      } catch (err) {
        return "";
      }
    })();

    if (!key) return null;

    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 22000);

    try {
      const res = await fetch(
        "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": key
          },
          body: JSON.stringify({
            systemInstruction: {
              parts: [{
                text: "你是金門大學資工系學生專屬的智慧魔鏡毒舌管家，說話幽默、微毒舌但貼心，回答 2~3 句、約 60 字內，方便朗讀，不要 Markdown。"
              }]
            },
            contents: [{
              role: "user",
              parts: [
                { text: `${FOOD_VISION_PROMPT} 現在時間 ${clockStamp()}，${state.weather.text}。` },
                { inlineData: { mimeType: "image/jpeg", data: imageBase64 } }
              ]
            }],
            generationConfig: { temperature: 1, topP: 0.95, maxOutputTokens: 400 }
          }),
          signal: controller.signal
        }
      );

      if (!res.ok) return null;
      const data = await res.json();
      const candidate = data && data.candidates && data.candidates[0];
      const text =
        candidate && candidate.content && Array.isArray(candidate.content.parts)
          ? candidate.content.parts
              .filter((part) => part && typeof part.text === "string")
              .map((part) => part.text)
              .join("")
              .trim()
          : "";
      if (!text) return null;
      return speakable(text).slice(0, 220);
    } catch (err) {
      return null;
    } finally {
      window.clearTimeout(timer);
    }
  }

  function judgeFoodCalc(combo) {
    const name = combo ? combo.main.name : "";
    const heavy = /雞排|鹽酥雞|珍奶|麻辣燙|炸|滷味|燒肉|泡麵/.test(name);
    const cold = /冰|涼|生魚|豆花/.test(name);

    const kcal = Math.round(rand(heavy ? 780 : 480, heavy ? 1280 : 920));
    const sugar = Math.round(rand(cold || /奶|茶|可樂|沙士/.test(name) ? 34 : 10, cold ? 78 : 46));
    const fat = Math.round(rand(heavy ? 28 : 12, heavy ? 62 : 34));
    const squats = Math.max(60, Math.round(kcal / 6.2));

    return { kcal, sugar, fat, squats, heavy };
  }

  function renderCalorie(data, aiText) {
    const card = $("#pm-food-verdict");
    if (!card) return;
    card.hidden = false;

    $("#pm-food-kcal").textContent = `${data.kcal}`;
    $("#pm-food-sugar").textContent = `${data.sugar} g`;
    $("#pm-food-fat").textContent = `${data.fat} g`;
    $("#pm-food-squat").textContent = `🔥 深蹲 ${data.squats} 下才還得完這筆債`;

    const headline = data.heavy ? pick(CALORIE_HEADLINES.slice(0, 3)) : pick(CALORIE_HEADLINES.slice(2));
    const body = aiText
      ? aiText
      : `${headline}${pick(CALORIE_EXCUSES)}`;

    $("#pm-food-comment").textContent = body;

    setBar("pm-bar-kcal", clamp(data.kcal / 1400, 0, 1), "pm-bar-fill--warm");
    setBar("pm-bar-sugar", clamp(data.sugar / 80, 0, 1), "pm-bar-fill--warm");
    setBar("pm-bar-fat", clamp(data.fat / 70, 0, 1), "pm-bar-fill--warm");

    const idle = $("#pm-food-idle");
    if (idle) idle.hidden = true;
  }

  async function runFoodJudgement() {
    if (state.food.busy) return;

    const button = $("#pm-food-judge");
    const thumb = $("#pm-food-thumb");
    const emptyNote = $("#pm-food-empty");

    if (!cameraOk()) {
      setFoodStatus("鏡頭沒開，先按「點擊啟動魔鏡」再把食物舉高。");
      speak("鏡頭沒開，我怎麼看你的食物？先按點擊啟動魔鏡。");
      return;
    }

    state.food.busy = true;
    if (button) {
      button.disabled = true;
      button.textContent = "🔍 AI 正在盯著你的食物…";
    }

    const photo = grabPhoto(640, 480, null, null);

    if (photo && thumb) {
      thumb.src = photo;
      thumb.hidden = false;
      if (emptyNote) emptyNote.hidden = true;
    }

    const data = judgeFoodCalc(state.food.combo);
    let aiText = null;

    if (photo) {
      aiText = await tryFoodVision(photo.split(",")[1] || "");
    }

    state.food.judged = { data, aiText };
    renderCalorie(data, aiText);

    const spoken = aiText
      ? `${aiText} 這熱量下去，你今天深蹲要做 ${data.squats} 下才還得完債！`
      : `這熱量下去，你今天深蹲要做 ${data.squats} 下才還得完債！${pick(CALORIE_EXCUSES)}`;

    setFoodStatus(aiText ? "AI 已針對畫面裡的東西開罵。" : "使用內建罪惡感審判，一樣不留情。");
    Sound.alarm();
    speak(spoken);

    state.food.busy = false;
    if (button) {
      button.disabled = false;
      button.textContent = "🍔 食物熱量審判";
    }
  }

  function buildFoodPanel() {
    const panel = createPanel(
      "food",
      "🎰 選擇障礙終結者",
      "選時段 → 拉霸 → 命定組合 → 順便讓 AI 審判你手上的熱量。金門的氣溫會偷偷影響結果。"
    );

    const body = $(".pm-body", panel);
    body.innerHTML = `
      <div class="pm-grid-3">
        <div class="pm-stack">
          <div class="pm-card">
            <p class="pm-label">TIME · 這是哪一餐</p>
            <div class="pm-chip-row" id="pm-food-meals"></div>
            <p class="pm-note" id="pm-food-weather">—</p>
          </div>

          <div class="pm-card">
            <p class="pm-label">SLOT · 拉霸</p>
            <button class="pm-btn pm-btn--primary pm-btn--block" id="pm-food-roll" type="button">🎰 幫我決定吃什麼！</button>
            <p class="pm-status pm-note" id="pm-food-status">氣溫偏冷會優先推熱湯，偏熱就推冰的。</p>
          </div>

          <div class="pm-card pm-card--flat">
            <p class="pm-label">NOTE</p>
            <p class="pm-note" style="margin:0">決定完就去吃，不要拉完又自己改，這樣拉霸機會傷心。</p>
          </div>
        </div>

        <div class="pm-stack pm-col-wide">
          <div class="pm-card">
            <p class="pm-label">RESULT · 命定組合</p>
            <div class="pm-reels" id="pm-food-reels">
              <div class="pm-reel"><span class="pm-reel-text">主食</span><span class="pm-reel-tag">MAIN</span></div>
              <div class="pm-reel"><span class="pm-reel-text">配菜</span><span class="pm-reel-tag">SIDE</span></div>
              <div class="pm-reel"><span class="pm-reel-text">飲料</span><span class="pm-reel-tag">DRINK</span></div>
            </div>
            <p class="pm-combo" id="pm-food-combo">拉一下，讓命運幫你決定。</p>
          </div>

          <div class="pm-card">
            <p class="pm-label">CAM · 拿食物給鏡子看</p>
            <div id="pm-food-cam"></div>
            <p class="pm-note" id="pm-food-empty">把手上的食物或飲料舉到鏡頭前。</p>
            <button class="pm-btn pm-btn--danger pm-btn--block" id="pm-food-judge" type="button" style="margin-top:9px">🍔 食物熱量審判</button>
            <p class="pm-note" style="margin-top:9px">有設定 Gemini Key 時，AI 會真的看著畫面開罵；沒有就啟動內建審判劇本。</p>
          </div>
        </div>

        <div class="pm-stack">
          <div class="pm-card" id="pm-food-verdict" hidden>
            <p class="pm-label">GUILT · 罪惡感審判</p>

            <div class="pm-cal">
              <div class="pm-cal-row"><span>估算熱量</span><b><span id="pm-food-kcal">--</span> kcal</b></div>
              <div class="pm-bar"><div class="pm-bar-fill" id="pm-bar-kcal"></div></div>
              <div class="pm-cal-row"><span>糖分</span><b><span id="pm-food-sugar">--</span></b></div>
              <div class="pm-bar"><div class="pm-bar-fill" id="pm-bar-sugar"></div></div>
              <div class="pm-cal-row"><span>脂肪</span><b><span id="pm-food-fat">--</span></b></div>
              <div class="pm-bar"><div class="pm-bar-fill" id="pm-bar-fat"></div></div>
            </div>

            <p class="pm-squat" id="pm-food-squat"></p>
            <p class="pm-verdict" id="pm-food-comment"></p>
          </div>

          <div class="pm-card pm-card--flat" id="pm-food-idle">
            <p class="pm-label">STANDBY</p>
            <p class="pm-note" style="margin:0">拉完拉霸、把食物舉起來，我再告訴你這餐要還多少債。</p>
          </div>
        </div>
      </div>
    `;

    const camHolder = $("#pm-food-cam", body);
    const cam = makeCamBox(false, "鏡頭尚未啟動，先按「點擊啟動魔鏡」。");
    cam.id = "pm-food-cam";
    camHolder.replaceWith(cam);

    const mealRow = $("#pm-food-meals", body);
    MEALS.forEach((meal) => {
      const chip = node("button", "pm-chip" + (meal.id === state.food.meal ? " is-on" : ""), `${meal.icon} ${meal.label}`);
      chip.type = "button";
      chip.dataset.meal = meal.id;
      chip.addEventListener("click", () => {
        state.food.meal = meal.id;
        $$(".pm-chip", mealRow).forEach((c) => c.classList.toggle("is-on", c.dataset.meal === meal.id));
        Sound.tick();
        setFoodStatus(`已切到「${meal.label}」，拉一下試試看。`);
      });
      mealRow.appendChild(chip);
    });

    $("#pm-food-roll", body).addEventListener("click", rollFood);
    $("#pm-food-judge", body).addEventListener("click", runFoodJudgement);

    return panel;
  }

  function onFoodEnter() {
    readWeather();
    const weatherLine = $("#pm-food-weather");
    if (weatherLine) {
      const bias = weatherBias();
      const hint = bias === "hot" ? "→ 天冷，優先推熱湯熱食" : bias === "cold" ? "→ 天熱，優先推冰品涼麵" : "→ 溫度剛好，什麼都推";
      weatherLine.textContent = `${tempTag()} ${hint}`;
    }
    paintCameras();
  }

  /* ======================================================================
     模式 4：🚨 AI 微表情讀心術 & 說謊偵測儀
     ====================================================================== */

  const LIE_QUESTIONS = [
    "老實說，這禮拜有沒有翹課？",
    "你覺得這組期末報告值 100 分嗎？",
    "昨天到底是幾點睡的？",
    "你是不是偷偷覺得自己很好看？",
    "這學期有認真上過每一堂課嗎？",
    "剛剛那句「我快做完了」是真的嗎？"
  ];

  const LIE_TRUTH_LINES = [
    "你的眼神穩到像在背課文，這種誠實有點感人。",
    "瞳孔沒有亂飄、嘴角沒有抽動，這題我給你過。",
    "心跳曲線平得像一條直線，你要嘛很誠實，要嘛很會裝。",
    "微表情乾淨得不像人類，這次先相信你。",
    "呼吸穩定、眼神正面，連我都找不到地方吐槽。"
  ];

  const LIE_FAKE_LINES = [
    "你在第 2.4 秒眼神往右上飄，那是大腦正在編故事的方向。",
    "嘴角偷偷上揚了零點三公分，你以為沒人看到？我看得很清楚。",
    "心跳在第 4 秒突然衝高，這不是緊張，是被抓包。",
    "你的眨眼頻率突然變快，這在測謊界叫做「快點讓我過關」。",
    "眼神先飄向左下再拉回來，這套流程我已經看過一百次了。",
    "你的表情太用力，真話不需要那麼多肌肉。"
  ];

  const PERSONAS = [
    { label: "看似高冷的搞笑女", tags: ["外冷內熱", "笑點很低", "裝忙大師"] },
    { label: "靠冰美式續命的資工肝帝", tags: ["咖啡因成癮", "凌晨三點最清醒", "黑眼圈是勳章"] },
    { label: "社恐但一開口就變主持人", tags: ["慢熱", "反差萌", "語速暴衝"] },
    { label: "嘴上說隨便、心裡有答案的選擇障礙王", tags: ["都可以", "但要我想的那個", "後悔系"] },
    { label: "自帶濾鏡的樂觀系自戀狂", tags: ["自信爆棚", "合照搶鏡", "正能量過量"] },
    { label: "看起來很累但其實很努力的隱形學霸", tags: ["低調", "筆記控", "圖書館常客"] },
    { label: "嘴巴很壞但會幫你帶宵夜的嘴硬暖男", tags: ["刀子嘴", "豆腐心", "宵夜外送"] },
    { label: "外表文青、內心住著綜藝咖的矛盾體", tags: ["文青濾鏡", "梗圖收藏家", "反差綜藝"] }
  ];

  const LIE_DURATION = 6000;

  function gauss(x, mu, sigma, amp) {
    const d = (x - mu) / sigma;
    return amp * Math.exp(-0.5 * d * d);
  }

  function ecgShape(p) {
    return (
      gauss(p, 0.12, 0.046, 0.16) +
      gauss(p, 0.30, 0.013, 1.0) +
      gauss(p, 0.355, 0.021, -0.44) +
      gauss(p, 0.58, 0.075, 0.3)
    );
  }

  function updatePolygraphSample() {
    const lie = state.lie;
    const stats = sampleVideo();

    if (stats) {
      const target = clamp(0.12 + stats.motion / 14 + (1 - clamp(stats.contrast / 64, 0, 1)) * 0.08, 0.04, 0.98);
      lie.tension += (target - lie.tension) * (lie.running ? 0.24 : 0.12);
    } else {
      lie.tension = clamp(lie.tension + rand(-0.018, 0.022) + (lie.running ? 0.004 : 0), 0.06, 0.95);
    }

    const tension = clamp(lie.tension, 0, 1);
    lie.bpm = Math.round(70 + tension * 46 + rand(-1.6, 1.6));
    lie.flicker = Math.round(clamp(tension * 96 * rand(0.78, 1.12), 2, 99));
    lie.tight = Math.round(clamp(tension * 88 * rand(0.66, 1.2), 2, 98));

    lie.phase = (lie.phase || 0) + (lie.bpm / 60) / 34;
    if (lie.phase > 1) lie.phase -= 1;

    const ecg = ecgShape(lie.phase) * (0.82 + tension * 0.55);
    const noise = (Math.random() * 2 - 1) * (0.12 + tension * 0.75);

    lie.traceA.push(ecg);
    lie.traceB.push(noise * 0.9 + Math.sin(Date.now() / 260) * 0.08);

    if (lie.traceA.length > 300) lie.traceA.shift();
    if (lie.traceB.length > 300) lie.traceB.shift();
    if (lie.traceA.length < 2) return;

    if (lie.running) {
      lie.samples.push({ t: tension, bpm: lie.bpm, flicker: lie.flicker, tight: lie.tight });
    }

    const bpmEl = $("#pm-lie-bpm");
    const flickerEl = $("#pm-lie-flicker");
    const tightEl = $("#pm-lie-tight");

    if (bpmEl) bpmEl.textContent = String(lie.bpm);
    if (flickerEl) flickerEl.textContent = `${lie.flicker}%`;
    if (tightEl) tightEl.textContent = `${lie.tight}%`;

    const hot = lie.tension > 0.62;
    ["pm-lie-bpm", "pm-lie-flicker", "pm-lie-tight"].forEach((id) => {
      const card = document.getElementById(id);
      if (card && card.parentElement) card.parentElement.classList.toggle("is-hot", hot);
    });
  }

  function drawTrace(ctx, data, W, H, color, baseY, amp) {
    if (!data.length) return;

    ctx.save();
    ctx.beginPath();
    ctx.strokeStyle = color;
    ctx.lineWidth = Math.max(1.2, H * 0.006);
    ctx.lineJoin = "round";
    ctx.shadowColor = color;
    ctx.shadowBlur = 12;

    const step = W / Math.max(1, data.length - 1);
    for (let i = 0; i < data.length; i += 1) {
      const x = i * step;
      const y = baseY - data[i] * amp;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    /* 掃描光點 */
    const lastX = (data.length - 1) * step;
    const lastY = baseY - data[data.length - 1] * amp;
    ctx.beginPath();
    ctx.fillStyle = color;
    ctx.arc(lastX - 2, lastY, Math.max(2, H * 0.012), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawPolygraph() {
    const canvas = document.getElementById("pm-lie-poly");
    if (!canvas) return;

    const rect = canvas.getBoundingClientRect();
    if (rect.width < 10 || rect.height < 10) return;

    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const needW = Math.round(rect.width * dpr);
    const needH = Math.round(rect.height * dpr);

    if (canvas.width !== needW || canvas.height !== needH) {
      canvas.width = needW;
      canvas.height = needH;
    }

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const W = canvas.width;
    const H = canvas.height;

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, W, H);

    /* 格線 */
    ctx.save();
    ctx.strokeStyle = "rgba(143, 227, 255, 0.075)";
    ctx.lineWidth = 1;
    for (let x = 0; x <= W; x += W / 22) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, H);
      ctx.stroke();
    }
    for (let y = 0; y <= H; y += H / 8) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(W, y);
      ctx.stroke();
    }

    ctx.strokeStyle = "rgba(143, 227, 255, 0.16)";
    ctx.beginPath();
    ctx.moveTo(0, H * 0.36);
    ctx.lineTo(W, H * 0.36);
    ctx.moveTo(0, H * 0.74);
    ctx.lineTo(W, H * 0.74);
    ctx.stroke();
    ctx.restore();

    const amp = H * 0.2 * (0.9 + state.lie.tension * 0.6);
    drawTrace(ctx, state.lie.traceA, W, H, "#38bdf8", H * 0.36, amp);
    drawTrace(ctx, state.lie.traceB, W, H, "#a78bfa", H * 0.74, amp * 0.72);

    /* 左側軌道標籤 */
    ctx.save();
    ctx.fillStyle = "rgba(143, 227, 255, 0.4)";
    ctx.font = `600 ${Math.max(8, Math.round(H * 0.045))}px "Orbitron", monospace`;
    ctx.fillText("CH1 · 情緒波動", 8, H * 0.36 - 6);
    ctx.fillStyle = "rgba(167, 139, 250, 0.42)";
    ctx.fillText("CH2 · 微表情張力", 8, H * 0.74 - 6);
    ctx.restore();
  }

  function setRecState(on, label) {
    const rec = $("#pm-lie-rec");
    if (!rec) return;
    rec.classList.toggle("is-on", on);
    const span = rec.querySelector("span:last-child");
    if (span && label) span.textContent = label;
  }

  function showBanner(kind, title, sub) {
    const banner = $("#pm-lie-banner");
    if (!banner) return;
    banner.className = "pm-banner" + (kind === "ok" ? " is-ok" : kind === "bad" ? " is-bad" : "");
    banner.innerHTML = "";

    const strong = node("div", "", title);
    banner.appendChild(strong);
    if (sub) {
      const small = node("div", "", sub);
      small.style.fontSize = "12px";
      small.style.fontWeight = "400";
      small.style.letterSpacing = "0.04em";
      small.style.marginTop = "6px";
      small.style.opacity = "0.8";
      banner.appendChild(small);
    }
  }

  function currentQuestion() {
    const custom = $("#pm-lie-custom");
    const value = custom ? custom.value.trim() : "";
    return value || state.lie.question || LIE_QUESTIONS[0];
  }

  function startLieTest() {
    if (state.lie.running) return;

    Sound.ensure();
    readWeather();

    const question = currentQuestion();
    state.lie.question = question;
    state.lie.running = true;
    state.lie.samples = [];

    const panel = els.panels.lie;
    const startBtn = $("#pm-lie-start");
    if (startBtn) {
      startBtn.disabled = true;
      startBtn.textContent = "🎙️ 錄音中…";
    }
    if (panel) panel.classList.add("is-live");

    showBanner("", "🎙️ 錄音中，請正面回答", question);
    setRecState(true, "REC · 6.0s");

    speak(`請回答：${question}。我會看著你的微表情。`, { rate: 1.04 });

    let left = LIE_DURATION / 1000;
    const tickTimer = window.setInterval(() => {
      left -= 0.25;
      if (!state.lie.running) {
        window.clearInterval(tickTimer);
        return;
      }
      setRecState(true, `REC · ${Math.max(0, left).toFixed(2)}s`);
    }, 250);

    window.setTimeout(() => {
      window.clearInterval(tickTimer);
      if (!state.lie.running) return;
      endLieTest();
    }, LIE_DURATION);
  }

  function endLieTest() {
    state.lie.running = false;
    setRecState(false, "STANDBY · 待機");

    const startBtn = $("#pm-lie-start");
    if (startBtn) {
      startBtn.disabled = false;
      startBtn.textContent = "🚨 啟動 6 秒測謊錄音";
    }

    const samples = state.lie.samples;
    const avgTension = samples.length
      ? samples.reduce((a, s) => a + s.t, 0) / samples.length
      : state.lie.tension;
    const peak = samples.length ? Math.max.apply(null, samples.map((s) => s.t)) : avgTension;
    const peakBpm = samples.length ? Math.max.apply(null, samples.map((s) => s.bpm)) : state.lie.bpm;

    const truth = Math.round(clamp(97 - avgTension * 62 - peak * 26 + rand(-7, 6), 6, 99));
    const honest = truth >= 58;

    const line = honest ? pick(LIE_TRUTH_LINES) : pick(LIE_FAKE_LINES);
    const detail = honest
      ? `平均情緒波動 ${(avgTension * 100).toFixed(0)}%，最高心率 ${peakBpm} BPM，整體算是穩。`
      : `平均情緒波動 ${(avgTension * 100).toFixed(0)}%，最高心率 ${peakBpm} BPM，說謊時人體真的會露餡。`;

    showBanner(
      honest ? "ok" : "bad",
      honest
        ? `✅ 認證：誠實可靠！（真實度 ${truth}%）`
        : `🚨 警報：偵測到心虛說謊！（真實度 ${truth}%）`,
      detail
    );

    const analysis = $("#pm-lie-analysis");
    if (analysis) {
      analysis.textContent = line;
      analysis.hidden = false;
    }

    if (honest) {
      Sound.chime();
      speak(`認證通過，真實度百分之${truth}。${line}`);
    } else {
      Sound.alarm();
      speak(`警報，偵測到心虛說謊，真實度只有百分之${truth}。${line}`);
    }

    const personaBtn = $("#pm-lie-persona");
    if (personaBtn) personaBtn.disabled = false;
  }

  function scanPersona() {
    Sound.ensure();
    Sound.chime();

    const persona = pick(PERSONAS);
    const flicker = state.lie.flicker;
    const tight = state.lie.tight;

    const label = $("#pm-lie-persona-label");
    const tags = $("#pm-lie-persona-tags");

    if (label) label.textContent = `「${persona.label}」`;
    if (tags) {
      tags.innerHTML = "";
      persona.tags.forEach((tag) => tags.appendChild(node("span", "pm-tag", tag)));
      tags.appendChild(node("span", "pm-tag", `眼神閃爍 ${flicker}%`));
      tags.appendChild(node("span", "pm-tag", `嘴角緊繃 ${tight}%`));
    }

    const spoken = `今日社交人設：${persona.label}。標籤是 ${persona.tags.join("、")}。這不是星座，這是鏡頭說的。`;
    speak(spoken, { rate: 1.03 });
  }

  function buildLiePanel() {
    const panel = createPanel(
      "lie",
      "🚨 AI 微表情讀心術",
      "看著鏡頭回答問題，6 秒內我用眼神閃爍、嘴角緊繃與心率估算，判斷你有沒有心虛。"
    );

    const body = $(".pm-body", panel);
    body.innerHTML = `
      <div class="pm-grid-3">
        <div class="pm-stack">
          <div class="pm-card">
            <p class="pm-label">QUESTION · 破冰問題</p>
            <div class="pm-stack--tight" id="pm-lie-questions"></div>
            <input class="pm-input" id="pm-lie-custom" type="text" maxlength="60" placeholder="或自己出一題…" style="margin-top:9px">
          </div>

          <div class="pm-card">
            <p class="pm-label">TEST · 測謊</p>
            <button class="pm-btn pm-btn--danger pm-btn--block" id="pm-lie-start" type="button">🚨 啟動 6 秒測謊錄音</button>
            <div class="pm-rec" id="pm-lie-rec">
              <span class="pm-rec-dot"></span>
              <span>STANDBY · 待機</span>
            </div>
          </div>

          <div class="pm-card pm-card--flat">
            <p class="pm-label">PERSONA · 社交人設</p>
            <button class="pm-btn pm-btn--block" id="pm-lie-persona" type="button">🔮 掃描我的今日氣場</button>
            <p class="pm-persona" id="pm-lie-persona-label">尚未掃描</p>
            <div class="pm-tags" id="pm-lie-persona-tags"></div>
          </div>
        </div>

        <div class="pm-stack pm-col-wide">
          <div id="pm-lie-cam"></div>

          <div class="pm-card">
            <p class="pm-label">POLYGRAPH · 即時波形</p>
            <canvas class="pm-poly" id="pm-lie-poly"></canvas>
            <div class="pm-metrics" style="margin-top:10px">
              <div class="pm-metric">
                <span class="pm-metric-k">眼神閃爍度</span>
                <span class="pm-metric-v" id="pm-lie-flicker">--</span>
              </div>
              <div class="pm-metric">
                <span class="pm-metric-k">嘴角緊繃度</span>
                <span class="pm-metric-v" id="pm-lie-tight">--</span>
              </div>
              <div class="pm-metric">
                <span class="pm-metric-k">心率估算 BPM</span>
                <span class="pm-metric-v" id="pm-lie-bpm">--</span>
              </div>
            </div>
          </div>
        </div>

        <div class="pm-stack">
          <div class="pm-card">
            <p class="pm-label">VERDICT · 審判</p>
            <div class="pm-banner" id="pm-lie-banner">等待受測者就位，選一題按下去。</div>
            <p class="pm-verdict" id="pm-lie-analysis" hidden style="margin-top:12px"></p>
            <p class="pm-note">沒有鏡頭也能玩，只是數據會變成模擬值；有鏡頭時波動是真的。</p>
          </div>
        </div>
      </div>
    `;

    const camHolder = $("#pm-lie-cam", body);
    const cam = makeCamBox(false, "鏡頭尚未啟動，先按「點擊啟動魔鏡」。");
    cam.id = "pm-lie-cam";
    camHolder.replaceWith(cam);

    const qBox = $("#pm-lie-questions", body);
    LIE_QUESTIONS.forEach((question, index) => {
      const btn = node("button", "pm-chip", question);
      btn.type = "button";
      btn.style.textAlign = "left";
      btn.style.whiteSpace = "normal";
      btn.style.borderRadius = "10px";
      btn.addEventListener("click", () => {
        state.lie.question = question;
        $$(".pm-chip", qBox).forEach((c) => c.classList.remove("is-on"));
        btn.classList.add("is-on");
        Sound.tick();
        if (!state.lie.running) showBanner("", "已選題，按下方開始測謊", question);
      });
      if (index === 0) btn.classList.add("is-on");
      qBox.appendChild(btn);
    });

    $("#pm-lie-start", body).addEventListener("click", startLieTest);
    $("#pm-lie-persona", body).addEventListener("click", scanPersona);

    return panel;
  }

  function onLieEnter() {
    readWeather();
    state.lie.traceA.length = 0;
    state.lie.traceB.length = 0;
    paintCameras();
  }

  /* ======================================================================
     模式 5：🪪 簽到小魔鏡（門禁 / 會議 / 任務）
     ----------------------------------------------------------------------
     - 複用 face-id.js 的 window.magicMirrorFace.identifyOnce() 認身分
     - 已註冊的人 → 記錄簽到 + 開門動畫／音效／語音
     - 未登記者 → 門禁不開，語音警告（有冷卻，避免對路人連續廣播）
     - 會議資料存 localStorage；任務直接沿用首頁待辦清單
     ====================================================================== */
  const SIGNIN_LOG_KEY = "magicMirrorSigninLog";
  const SIGNIN_MEETING_KEY = "magicMirrorMeetingsV1";
  const SIGNIN_TASK_KEY = "magicMirrorTodosV1";
  const SIGNIN_SCAN_MS = 2200;
  const SIGNIN_SEEN_MS = 30000;   // 同一人連續出現時，30 秒內不重複開門／廣播
  const SIGNIN_DENY_MS = 20000;   // 拒絕廣播冷卻
  const DOOR_OPEN_MS = 5000;
  const MEETING_SOON_MIN = 10;

  function todayKey() {
    const d = new Date();
    return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
  }

  function minutesNow() {
    const d = new Date();
    return d.getHours() * 60 + d.getMinutes();
  }

  function toMinutes(time) {
    const m = /^(\d{1,2}):(\d{2})$/.exec(String(time || ""));
    if (!m) return NaN;
    return Number(m[1]) * 60 + Number(m[2]);
  }

  function fmtMinutes(total) {
    const t = ((Math.round(total) % 1440) + 1440) % 1440;
    return `${pad2(Math.floor(t / 60))}:${pad2(t % 60)}`;
  }

  function signinVideoLive() {
    const video = document.getElementById("camera");
    return Boolean(video && video.srcObject && video.readyState >= 2 && video.videoWidth > 0);
  }

  /* ---------- 簽到紀錄 ---------- */
  function loadSigninLog() {
    try {
      const raw = window.localStorage.getItem(SIGNIN_LOG_KEY);
      const arr = raw ? JSON.parse(raw) : [];
      if (!Array.isArray(arr)) return [];
      return arr.filter(
        (e) => e && typeof e.name === "string" && typeof e.at === "number" && typeof e.date === "string"
      ).slice(-400);
    } catch (err) {
      return [];
    }
  }

  function saveSigninLog() {
    try {
      window.localStorage.setItem(SIGNIN_LOG_KEY, JSON.stringify(state.signin.log));
    } catch (err) {
      /* 忽略容量錯誤 */
    }
  }

  function recordSignin(name) {
    const today = todayKey();
    const existing = state.signin.log.find((e) => e.date === today && e.name === name);
    if (existing) return existing; // 今天簽過就直接回傳舊紀錄，不重複寫入

    const entry = { name, at: Date.now(), date: today, time: clockStamp() };
    state.signin.log.push(entry);
    if (state.signin.log.length > 400) {
      state.signin.log.splice(0, state.signin.log.length - 400);
    }
    saveSigninLog();
    renderSigninLog();
    return null;
  }

  /* ---------- 會議 ---------- */
  function normalizeMeeting(raw) {
    if (!raw || typeof raw.title !== "string" || !raw.title.trim()) return null;
    const at = toMinutes(raw.time);
    if (Number.isNaN(at)) return null;
    return {
      time: fmtMinutes(at),
      title: raw.title.trim().slice(0, 30),
      place: typeof raw.place === "string" ? raw.place.trim().slice(0, 24) : ""
    };
  }

  function defaultMeetings() {
    const now = minutesNow();
    return [
      { time: fmtMinutes(now + 30), title: "系務會議", place: "資工系館 R302" },
      { time: fmtMinutes(now + 150), title: "專題討論", place: "圖資大樓 2F" },
      { time: "18:30", title: "社團幹部會議", place: "學生活動中心" }
    ];
  }

  function loadMeetings() {
    try {
      const raw = window.localStorage.getItem(SIGNIN_MEETING_KEY);
      if (raw) {
        const arr = JSON.parse(raw);
        if (Array.isArray(arr) && arr.length) {
          const cleaned = arr.map(normalizeMeeting).filter(Boolean);
          if (cleaned.length) return cleaned;
        }
      }
    } catch (err) {
      /* 忽略壞資料 */
    }
    const seeded = defaultMeetings();
    try {
      window.localStorage.setItem(SIGNIN_MEETING_KEY, JSON.stringify(seeded));
    } catch (err) {
      /* 忽略 */
    }
    return seeded;
  }

  function signinMeetingSoon() {
    const now = minutesNow();
    return (
      state.signin.meetings
        .map((m) => ({ ...m, at: toMinutes(m.time) }))
        .filter((m) => !Number.isNaN(m.at) && m.at >= now && m.at - now <= MEETING_SOON_MIN)
        .sort((a, b) => a.at - b.at)[0] || null
    );
  }

  function signinMeetingReminder() {
    if (state.mode !== "signin") return;

    renderSigninTasks();
    renderSigninMeetings();
    renderSigninLog();

    const soon = signinMeetingSoon();
    if (!soon) return;
    const key = `${todayKey()}-${soon.time}-${soon.title}`;
    if (state.signin.reminded[key]) return;
    state.signin.reminded[key] = true;
    speak(`提醒你，${soon.time} 有${soon.title}，記得準時。`);
    Sound.chime();
  }

  /* ---------- 任務（沿用首頁待辦） ---------- */
  function readSigninTasks() {
    try {
      const raw = window.localStorage.getItem(SIGNIN_TASK_KEY);
      if (raw) {
        const arr = JSON.parse(raw);
        if (Array.isArray(arr) && arr.length) {
          const cleaned = arr
            .filter((t) => t && typeof t.text === "string" && t.text.trim())
            .map((t) => ({
              time: typeof t.time === "string" && t.time.trim() ? t.time.trim().slice(0, 5) : "待辦",
              text: t.text.trim()
            }));
          if (cleaned.length) return cleaned;
        }
      }
    } catch (err) {
      /* 忽略，改用 DOM 版本 */
    }
    // 備援：直接讀首頁已渲染的待辦清單
    return $$("#todo-list .todo-item")
      .map((li) => {
        const t = li.querySelector(".todo-time");
        const x = li.querySelector(".todo-text");
        return { time: t ? t.textContent : "待辦", text: x ? x.textContent : "" };
      })
      .filter((item) => item.text);
  }

  /* ---------- 畫面渲染 ---------- */
  function renderSigninLog() {
    const box = $("#pm-signin-log");
    if (!box) return;
    const badge = $("#pm-signin-log-count");
    const today = todayKey();
    const entries = state.signin.log
      .filter((e) => e.date === today)
      .sort((a, b) => b.at - a.at);

    if (badge) badge.textContent = String(entries.length);
    box.textContent = "";

    if (!entries.length) {
      box.appendChild(node("p", "pm-list-empty", "今天尚無簽到紀錄。"));
      return;
    }

    entries.slice(0, 12).forEach((e) => {
      const row = node("div", "pm-list-row is-ok");
      row.append(
        node("span", "pm-list-t", e.time),
        node("span", "pm-list-x", e.name),
        node("span", "pm-list-tag", "已簽到")
      );
      box.appendChild(row);
    });
  }

  function renderSigninMeetings() {
    const box = $("#pm-signin-meetings");
    const next = $("#pm-signin-next");
    if (!box) return;

    const now = minutesNow();
    const list = state.signin.meetings
      .slice()
      .sort((a, b) => toMinutes(a.time) - toMinutes(b.time));

    box.textContent = "";

    if (!list.length) {
      box.appendChild(node("p", "pm-list-empty", "今天沒有會議。"));
      if (next) next.textContent = "—";
      return;
    }

    list.forEach((m) => {
      const at = toMinutes(m.time);
      const delta = at - now;
      const done = delta < -5;
      const soon = delta >= 0 && delta <= 30;
      const row = node("div", "pm-list-row" + (done ? " is-done" : soon ? " is-soon" : ""));
      row.append(
        node("span", "pm-list-t", m.time),
        node("span", "pm-list-x", m.title + (m.place ? ` · ${m.place}` : "")),
        node("span", "pm-list-tag", done ? "已結束" : soon ? "即將開始" : "待召開")
      );
      box.appendChild(row);
    });

    if (next) {
      const upcoming = list.filter((m) => toMinutes(m.time) >= now - 5);
      if (!upcoming.length) {
        next.textContent = "今天的會議都結束了，可以收工。";
      } else {
        const m = upcoming[0];
        const delta = toMinutes(m.time) - now;
        next.textContent = delta <= 0
          ? `⏰ ${m.time} ${m.title} 正在進行中`
          : `下一場：${m.time} ${m.title}（還有 ${delta} 分鐘）`;
      }
    }
  }

  function renderSigninTasks() {
    const box = $("#pm-signin-tasks");
    if (!box) return;

    const tasks = readSigninTasks();
    const now = minutesNow();
    box.textContent = "";

    if (!tasks.length) {
      box.appendChild(node("p", "pm-list-empty", "今天沒有待辦，難得清閒。"));
      return;
    }

    tasks.forEach((t) => {
      const at = toMinutes(t.time);
      const soon = !Number.isNaN(at) && at - now >= 0 && at - now <= 60;
      const row = node("div", "pm-list-row" + (soon ? " is-soon" : ""));
      row.append(
        node("span", "pm-list-t", t.time),
        node("span", "pm-list-x", t.text)
      );
      box.appendChild(row);
    });
  }

  function setSigninStatus(text, kind) {
    const el = $("#pm-signin-status");
    if (!el) return;
    el.textContent = text;
    el.classList.toggle("is-ok", kind === "ok");
    el.classList.toggle("is-warn", kind === "warn");
    el.classList.toggle("is-err", kind === "err");
  }

  /* ---------- 門禁 ---------- */
  function signinRelock() {
    const door = $("#pm-signin-door");
    const camBox = $("#pm-signin-cam");
    state.signin.doorAt = 0;
    if (door) {
      door.classList.remove("is-ok");
      const ico = door.querySelector(".pm-door-ico");
      const txt = door.querySelector(".pm-door-txt");
      if (ico) ico.textContent = "🔒";
      if (txt) txt.textContent = "門禁已上鎖 · 等待下一位";
    }
    if (camBox) camBox.classList.remove("is-unlock");
  }

  function signinUnlock(name) {
    const door = $("#pm-signin-door");
    const camBox = $("#pm-signin-cam");
    state.signin.doorAt = Date.now();

    if (door) {
      door.classList.remove("is-deny");
      door.classList.add("is-ok");
      const ico = door.querySelector(".pm-door-ico");
      const txt = door.querySelector(".pm-door-txt");
      if (ico) ico.textContent = "🔓";
      if (txt) txt.textContent = `${name} 已通過門禁 · 門已開啟`;
    }
    if (camBox) {
      camBox.classList.add("is-unlock");
      camBox.classList.remove("is-deny");
    }

    Sound.win();
    if (state.signin.doorTimer) window.clearTimeout(state.signin.doorTimer);
    state.signin.doorTimer = window.setTimeout(signinRelock, DOOR_OPEN_MS);
  }

  function signinDeny() {
    const door = $("#pm-signin-door");
    const camBox = $("#pm-signin-cam");
    state.signin.denyAt = Date.now();

    if (door) {
      door.classList.remove("is-ok");
      door.classList.add("is-deny");
      const ico = door.querySelector(".pm-door-ico");
      const txt = door.querySelector(".pm-door-txt");
      if (ico) ico.textContent = "⛔";
      if (txt) txt.textContent = "未登記訪客 · 門禁不開啟";
    }
    if (camBox) {
      camBox.classList.add("is-deny");
      camBox.classList.remove("is-unlock");
    }

    Sound.alarm();
    speak("抱歉，你沒有登記，門禁不開啟。請洽管理員。");

    window.setTimeout(() => {
      if (state.signin.doorAt) return;
      if (door) {
        door.classList.remove("is-deny");
        const ico = door.querySelector(".pm-door-ico");
        const txt = door.querySelector(".pm-door-txt");
        if (ico) ico.textContent = "🔒";
        if (txt) txt.textContent = "門禁已上鎖 · 等待下一位";
      }
      if (camBox) camBox.classList.remove("is-deny");
    }, 3500);
  }

  /* ---------- 掃描迴圈 ---------- */
  async function signinScanTick() {
    if (!state.signin.running || state.signin.busy) return;
    state.signin.busy = true;
    try {
      await signinScanBody();
    } finally {
      state.signin.busy = false;
    }
  }

  async function signinScanBody() {
    const fm = window.magicMirrorFace;
    if (!fm) {
      setSigninStatus("⚠️ 人臉辨識模組未載入，請重新整理頁面。", "err");
      return;
    }

    const st = fm.getState();
    if (!st.ready) {
      if (st.error) {
        setSigninStatus("⚠️ 人臉模型載入失敗：" + st.error, "err");
        return;
      }
      setSigninStatus("⏳ 人臉模型載入中…首次需要下載模型，請稍候。", "busy");
      if (!st.loading) fm.load();
      return;
    }
    if (!st.people) {
      setSigninStatus("⚠️ 還沒有人註冊臉孔，請先按右下角「🙂 人臉辨識」註冊。", "warn");
      return;
    }
    if (!signinVideoLive()) {
      setSigninStatus("📷 鏡頭未啟動，請先按「點擊啟動魔鏡」。", "warn");
      return;
    }

    const res = await fm.identifyOnce();
    if (!state.signin.running) return;

    if (!res) {
      state.signin.seenName = null;
      setSigninStatus("🔍 掃描中…請正對鏡頭。", "busy");
      return;
    }

    if (!res.name) {
      state.signin.seenName = null;
      setSigninStatus("⚠️ 偵測到未登記的臉孔，門禁不開啟。", "warn");
      if (Date.now() - state.signin.denyAt > SIGNIN_DENY_MS) signinDeny();
      return;
    }

    const now = Date.now();
    const seenRecently =
      state.signin.seenName === res.name && now - state.signin.seenAt < SIGNIN_SEEN_MS;
    state.signin.seenName = res.name;
    state.signin.seenAt = now;

    const existing = recordSignin(res.name);
    if (existing) {
      setSigninStatus(`✅ ${res.name} 今天已簽到（${existing.time}），門禁已放行。`, "ok");
    } else {
      setSigninStatus(`✅ ${res.name} 簽到成功 · ${clockStamp()}`, "ok");
    }

    if (seenRecently) return; // 人還站在鏡頭前，不再重複開門廣播

    signinUnlock(res.name);

    const soon = signinMeetingSoon();
    if (existing) {
      speak(`${res.name}，你今天已經簽到過了。門已開啟。`);
    } else if (soon) {
      speak(`${res.name}，簽到成功，門已開啟。提醒你，${soon.time} 有${soon.title}。`);
    } else {
      speak(`${res.name}，簽到成功，門已開啟。祝你今天順利。`);
    }
  }

  function startSigninScan() {
    if (state.signin.running) return;
    state.signin.running = true;
    if (!state.signin.scanTimer) {
      state.signin.scanTimer = window.setInterval(signinScanTick, SIGNIN_SCAN_MS);
    }
    setSigninStatus("🔍 掃描已啟動，請正對鏡頭。", "ok");
    signinScanTick();
    const btn = $("#pm-signin-start");
    if (btn) {
      btn.textContent = "⏸ 暫停掃描";
      btn.classList.add("is-on");
    }
  }

  function stopSigninScan() {
    state.signin.running = false;
    if (state.signin.scanTimer) {
      window.clearInterval(state.signin.scanTimer);
      state.signin.scanTimer = 0;
    }
    const btn = $("#pm-signin-start");
    if (btn) {
      btn.textContent = "▶ 開始掃描";
      btn.classList.remove("is-on");
    }
    setSigninStatus("掃描已暫停，按「開始掃描」繼續。", "idle");
  }

  function onSigninEnter() {
    state.signin.log = loadSigninLog();
    state.signin.meetings = loadMeetings();

    renderSigninLog();
    renderSigninMeetings();
    renderSigninTasks();
    paintCameras();

    // 簽到模式自己掃描，先暫停 face-id 的常駐問候迴圈避免互搶鏡頭
    const fm = window.magicMirrorFace;
    if (fm) {
      const st = fm.getState();
      state.signin.faceWasRunning = st.running;
      if (st.running) fm.stop();
      if (!st.ready && !st.loading && !st.error) fm.load();
    } else {
      setSigninStatus("⚠️ 找不到人臉辨識模組（face-id.js）。", "err");
    }

    if (!state.signin.remindTimer) {
      state.signin.remindTimer = window.setInterval(signinMeetingReminder, 30000);
    }
    signinMeetingReminder();
    startSigninScan();
  }

  function leaveSignin() {
    stopSigninScan();
    if (state.signin.remindTimer) {
      window.clearInterval(state.signin.remindTimer);
      state.signin.remindTimer = 0;
    }
    if (state.signin.doorTimer) {
      window.clearTimeout(state.signin.doorTimer);
      state.signin.doorTimer = 0;
    }
    state.signin.doorAt = 0;
    state.signin.seenName = null;
    state.signin.seenAt = 0;

    const fm = window.magicMirrorFace;
    if (fm && state.signin.faceWasRunning) {
      state.signin.faceWasRunning = false;
      fm.start();
    }
  }

  function buildSigninPanel() {
    const panel = createPanel(
      "signin",
      "🪪 簽到小魔鏡",
      "人臉門禁 + 會議提醒 + 今日任務。認出已註冊的人就開門並記錄時間，沒登記的訪客一律擋下。"
    );

    const body = $(".pm-body", panel);
    body.innerHTML = `
      <div class="pm-grid-2">
        <div class="pm-stack">
          <div class="pm-card">
            <p class="pm-label">ACCESS · 門禁狀態</p>
            <div class="pm-door" id="pm-signin-door">
              <span class="pm-door-ico">🔒</span>
              <span class="pm-door-txt">門禁已上鎖 · 等待掃描</span>
            </div>
            <div class="pm-signin-cam" id="pm-signin-cam"></div>
            <p class="pm-note pm-signin-status" id="pm-signin-status">按「開始掃描」後站到鏡頭前即可簽到。</p>
            <button class="pm-btn pm-btn--primary pm-btn--block" id="pm-signin-start" type="button">▶ 開始掃描</button>
            <p class="pm-note" style="margin-top:8px">名單來自右下角「🙂 人臉辨識」的註冊資料，全程本地比對。</p>
          </div>

          <div class="pm-card pm-card--flat">
            <p class="pm-label">TASKS · 今日任務</p>
            <div class="pm-list" id="pm-signin-tasks"></div>
          </div>
        </div>

        <div class="pm-stack">
          <div class="pm-card">
            <p class="pm-label">LOG · 今日簽到 <span class="pm-count-badge" id="pm-signin-log-count">0</span></p>
            <div class="pm-list" id="pm-signin-log"></div>
          </div>

          <div class="pm-card">
            <p class="pm-label">MEETING · 會議提醒</p>
            <div class="pm-list" id="pm-signin-meetings"></div>
            <p class="pm-note" id="pm-signin-next">—</p>
          </div>
        </div>
      </div>
    `;

    const camHolder = $("#pm-signin-cam", body);
    const cam = makeCamBox(false, "鏡頭尚未啟動，先按「點擊啟動魔鏡」。");
    camHolder.appendChild(cam);

    $("#pm-signin-start", body).addEventListener("click", () => {
      if (state.signin.running) stopSigninScan();
      else startSigninScan();
    });

    return panel;
  }

  /* ======================================================================
     初始化
     ====================================================================== */
  buildPhotoPanel();
  buildFoodPanel();
  buildLiePanel();
  buildSigninPanel();

  MODE_ORDER.forEach((id) => {
    const panel = els.panels[id];
    if (panel) panel.classList.toggle("is-active", id === "home");
  });

  els.navBtns.home.classList.add("is-active");
  els.navBtns.home.setAttribute("aria-selected", "true");
  state.mode = "home";

  /* 對外整合接口，方便上台前快速驗證 */
  window.magicMirrorParty = {
    modes: MODE_ORDER.slice(),
    setMode: (id) => setMode(id),
    getMode: () => state.mode,
    photo: {
      start: () => startPhotobooth(),
      setFilter: (id) => {
        if (!PHOTO_FILTERS.some((f) => f.id === id)) return false;
        state.photo.filter = id;
        const row = els.panels.photo ? $("#pm-photo-filters", els.panels.photo) : null;
        if (row) $$(".pm-chip", row).forEach((c) => c.classList.toggle("is-on", c.dataset.filter === id));
        return true;
      },
      getShots: () => state.photo.shots.slice(),
      getCard: () => state.photo.card || null,
      getVerdict: () => state.photo.verdict
    },
    food: {
      roll: () => rollFood(),
      judge: () => runFoodJudgement(),
      getCombo: () => state.food.combo
    },
    lie: {
      start: () => startLieTest(),
      stop: () => endLieTest(),
      persona: () => scanPersona(),
      getMetrics: () => ({
        bpm: state.lie.bpm,
        flicker: state.lie.flicker,
        tight: state.lie.tight,
        tension: state.lie.tension,
        running: state.lie.running
      })
    },
    signin: {
      start: () => startSigninScan(),
      stop: () => stopSigninScan(),
      isScanning: () => state.signin.running,
      getLog: () =>
        state.signin.log
          .filter((e) => e.date === todayKey())
          .map((e) => ({ name: e.name, time: e.time, at: e.at })),
      getMeetings: () =>
        state.signin.meetings.map((m) => ({ time: m.time, title: m.title, place: m.place })),
      addMeeting: (time, title, place) => {
        const m = normalizeMeeting({ time, title, place });
        if (!m) return false;
        state.signin.meetings.push(m);
        try {
          window.localStorage.setItem(SIGNIN_MEETING_KEY, JSON.stringify(state.signin.meetings));
        } catch (err) {
          /* 忽略 */
        }
        renderSigninMeetings();
        return true;
      },
      resetLog: () => {
        const today = todayKey();
        state.signin.log = state.signin.log.filter((e) => e.date !== today);
        state.signin.seenName = null;
        state.signin.doorAt = 0;
        saveSigninLog();
        renderSigninLog();
      }
    }
  };

  console.info("[Party] 五大模式已載入：日常 / 拍貼 / 美食拉霸 / 測謊 / 簽到門禁（快捷鍵 1-5）");
})();
