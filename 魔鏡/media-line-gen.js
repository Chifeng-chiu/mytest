/* =========================================================================
   智慧魔鏡 · 多媒體 / AI 穿搭生圖 / LINE 隨身日報 外掛 (media-line-gen.js)
   -------------------------------------------------------------------------
   - 獨立 IIFE，不修改 index.html 與 party-modes.js 的既有結構
   - 所有 CSS 與 UI 由本檔動態注入
   - 工具列固定在畫面左下角，避免遮擋右下 AI 管家／人臉辨識與上方導覽列
   - A. Web Audio Lo-fi 合成音樂 + 本機 MP3 / MP4 播放器
   - B. Pollinations.ai 即時穿搭生圖 + Canvas 離線 OOTD 圖卡
   - C. LINE 分享／QR Code + Webhook 測試推播
   ========================================================================= */
(() => {
  "use strict";

  if (window.__MAGIC_MIRROR_MLG__) return;
  window.__MAGIC_MIRROR_MLG__ = true;

  const TODO_KEY = "magicMirrorTodosV1";
  const WEBHOOK_KEY = "magicMirrorLineWebhook";
  const IMAGE_TIMEOUT_MS = 15000;
  const SYNTH_BPM = 72;

  const STYLE_PROMPTS = {
    auto: "modern Korean street style, layered outfit, clean silhouette",
    korean: "Korean street style, oversized blazer, wide-leg trousers, layered neutral tones",
    japanese: "Japanese techwear, functional utility jacket, cargo pants, practical street styling",
    minimal: "minimal American casual, relaxed tailoring, neutral palette, clean lines",
    sporty: "athletic sportswear, performance jacket, track pants, clean sneakers"
  };

  const STYLE_LABELS = {
    auto: "自動偵測",
    korean: "韓系街頭",
    japanese: "日系機能",
    minimal: "極簡美式",
    sporty: "運動健身"
  };

  const SYNTH_CHORDS = [
    { root: 174.61, notes: [174.61, 220.0, 261.63, 329.63] }, // Fmaj7
    { root: 110.0, notes: [110.0, 261.63, 329.63, 392.0] },   // Am7
    { root: 146.83, notes: [146.83, 174.61, 220.0, 261.63] }, // Dm7
    { root: 98.0, notes: [98.0, 246.94, 293.66, 349.23] }     // G7
  ];

  const state = {
    player: { open: false, mode: "synth" },
    audio: {
      ctx: null,
      master: null,
      analyser: null,
      bus: null,
      timer: 0,
      playing: false,
      step: 0,
      nextTime: 0,
      volume: 0.6,
      nodes: new Set()
    },
    media: {
      url: "",
      name: "",
      isVideo: false,
      duration: 0,
      source: null,
      sourceReady: false,
      seeking: false
    },
    visual: { raf: 0 },
    image: {
      loading: false,
      token: 0,
      url: "",
      dataUrl: "",
      mode: ""
    },
    line: { tab: "scan", busy: false }
  };

  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));
  const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
  const pad2 = (n) => String(n).padStart(2, "0");

  function readText(selector) {
    const el = $(selector);
    return el ? String(el.textContent || "").replace(/\s+/g, " ").trim() : "";
  }

  function todaySlash() {
    const d = new Date();
    return `${d.getFullYear()}/${pad2(d.getMonth() + 1)}/${pad2(d.getDate())}`;
  }

  function clockText() {
    const d = new Date();
    return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
  }

  function fileStamp() {
    const d = new Date();
    return `${d.getFullYear()}${pad2(d.getMonth() + 1)}${pad2(d.getDate())}-${pad2(d.getHours())}${pad2(d.getMinutes())}`;
  }

  function fmtTime(seconds) {
    if (!Number.isFinite(seconds) || seconds < 0) return "--:--";
    const total = Math.round(seconds);
    return `${pad2(Math.floor(total / 60))}:${pad2(total % 60)}`;
  }

  function safeGet(key, fallback) {
    try {
      const value = window.localStorage.getItem(key);
      return value === null ? fallback : value;
    } catch (err) {
      return fallback;
    }
  }

  function safeSet(key, value) {
    try {
      if (value === null || value === undefined || value === "") {
        window.localStorage.removeItem(key);
      } else {
        window.localStorage.setItem(key, value);
      }
      return true;
    } catch (err) {
      return false;
    }
  }

  /* ===================== 注入樣式 ===================== */
  const CSS = `
    .mlg-shell {
      --mlg-cyan: #8fe3ff;
      --mlg-blue: #38bdf8;
      --mlg-violet: #a78bfa;
      --mlg-pink: #f472b6;
      --mlg-gold: #fbbf24;
      --mlg-ink: #eef8ff;
      --mlg-dim: rgba(214, 236, 255, 0.62);
      font-family: "Noto Sans TC", "Microsoft JhengHei", "Segoe UI", sans-serif;
      color: var(--mlg-ink);
    }

    .mlg-shell * { box-sizing: border-box; }
    .mlg-shell button,
    .mlg-shell input,
    .mlg-shell select { font: inherit; }
    .mlg-shell [hidden] { display: none !important; }

    .mlg-dock {
      position: fixed;
      left: 16px;
      bottom: 92px;
      z-index: 65;
      display: flex;
      flex-direction: column;
      gap: 4px;
      padding: 6px;
      border-radius: 18px;
      background: linear-gradient(160deg, rgba(8, 16, 28, 0.72), rgba(8, 14, 24, 0.5));
      border: 1px solid rgba(143, 227, 255, 0.18);
      box-shadow: 0 12px 34px rgba(0, 0, 0, 0.38), inset 0 1px 0 rgba(255, 255, 255, 0.06);
      backdrop-filter: blur(14px) saturate(1.3);
      -webkit-backdrop-filter: blur(14px) saturate(1.3);
    }

    .mlg-dock-btn {
      display: flex;
      align-items: center;
      gap: 8px;
      min-height: 36px;
      padding: 7px 12px 7px 10px;
      border: 1px solid transparent;
      border-radius: 13px;
      background: transparent;
      color: var(--mlg-ink);
      cursor: pointer;
      text-align: left;
      transition: background 0.2s ease, border-color 0.2s ease, transform 0.2s ease;
    }

    .mlg-dock-btn:hover,
    .mlg-dock-btn.is-on {
      background: rgba(143, 227, 255, 0.1);
      border-color: rgba(143, 227, 255, 0.22);
      transform: translateX(2px);
    }

    .mlg-dock-emoji { font-size: 15px; line-height: 1; }
    .mlg-dock-label {
      font-size: 11px;
      letter-spacing: 0.08em;
      white-space: nowrap;
      color: rgba(238, 248, 255, 0.86);
    }

    .mlg-player {
      position: fixed;
      left: 16px;
      bottom: 236px;
      z-index: 66;
      width: min(360px, calc(100vw - 32px));
      max-height: min(70vh, 620px);
      overflow: auto;
      padding: 14px;
      border-radius: 20px;
      background:
        radial-gradient(circle at 12% 0%, rgba(56, 189, 248, 0.14), transparent 36%),
        linear-gradient(155deg, rgba(9, 17, 30, 0.96), rgba(8, 13, 24, 0.88));
      border: 1px solid rgba(143, 227, 255, 0.22);
      box-shadow: 0 24px 70px rgba(0, 0, 0, 0.52), inset 0 1px 0 rgba(255, 255, 255, 0.06);
      backdrop-filter: blur(22px) saturate(1.25);
      -webkit-backdrop-filter: blur(22px) saturate(1.25);
      scrollbar-width: thin;
      scrollbar-color: rgba(143, 227, 255, 0.28) transparent;
    }

    .mlg-head {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: 12px;
      margin-bottom: 12px;
    }

    .mlg-kicker {
      margin: 0 0 3px;
      font-size: 9px;
      letter-spacing: 0.22em;
      color: rgba(143, 227, 255, 0.7);
    }

    .mlg-title {
      margin: 0;
      font-size: 18px;
      line-height: 1.2;
      letter-spacing: 0.04em;
    }

    .mlg-icon-btn {
      flex: 0 0 auto;
      width: 30px;
      height: 30px;
      border: 1px solid rgba(143, 227, 255, 0.2);
      border-radius: 10px;
      background: rgba(255, 255, 255, 0.04);
      color: var(--mlg-dim);
      cursor: pointer;
      line-height: 1;
      transition: background 0.2s ease, color 0.2s ease;
    }

    .mlg-icon-btn:hover {
      background: rgba(244, 114, 182, 0.14);
      color: #fff;
    }

    .mlg-player-stage {
      display: grid;
      gap: 8px;
      margin-bottom: 10px;
    }

    .mlg-video {
      width: 100%;
      max-height: 218px;
      border-radius: 14px;
      background: #000;
      object-fit: contain;
      box-shadow: 0 8px 24px rgba(0, 0, 0, 0.35);
    }

    .mlg-audio-art {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 4px;
      min-height: 118px;
      padding: 16px;
      border-radius: 14px;
      background:
        radial-gradient(circle at 50% 36%, rgba(143, 227, 255, 0.18), transparent 42%),
        linear-gradient(150deg, rgba(18, 32, 54, 0.94), rgba(20, 16, 40, 0.9));
      border: 1px solid rgba(143, 227, 255, 0.14);
      text-align: center;
    }

    .mlg-disc {
      font-size: 28px;
      filter: drop-shadow(0 0 12px rgba(143, 227, 255, 0.55));
      animation: mlgFloat 3.4s ease-in-out infinite;
    }

    .mlg-track-title {
      max-width: 100%;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      font-size: 12px;
      font-weight: 600;
      letter-spacing: 0.02em;
    }

    .mlg-track-sub {
      font-size: 9px;
      letter-spacing: 0.14em;
      color: var(--mlg-dim);
    }

    .mlg-visual {
      width: 100%;
      height: 76px;
      border-radius: 10px;
      background: rgba(0, 0, 0, 0.26);
      border: 1px solid rgba(143, 227, 255, 0.1);
    }

    .mlg-mode-row {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 7px;
      margin-bottom: 9px;
    }

    .mlg-mode {
      padding: 8px 10px;
      border: 1px solid rgba(143, 227, 255, 0.16);
      border-radius: 11px;
      background: rgba(255, 255, 255, 0.035);
      color: var(--mlg-dim);
      font-size: 11px;
      cursor: pointer;
      transition: background 0.2s ease, border-color 0.2s ease, color 0.2s ease;
    }

    .mlg-mode:hover,
    .mlg-mode.is-on {
      background: rgba(143, 227, 255, 0.12);
      border-color: rgba(143, 227, 255, 0.4);
      color: var(--mlg-ink);
    }

    .mlg-drop {
      margin-bottom: 10px;
      padding: 10px;
      border: 1px dashed rgba(143, 227, 255, 0.24);
      border-radius: 12px;
      background: rgba(255, 255, 255, 0.025);
      color: var(--mlg-dim);
      font-size: 10.5px;
      line-height: 1.7;
      text-align: center;
      transition: background 0.2s ease, border-color 0.2s ease;
    }

    .mlg-drop.is-over {
      background: rgba(143, 227, 255, 0.12);
      border-color: rgba(143, 227, 255, 0.65);
      color: var(--mlg-ink);
    }

    .mlg-file-label {
      color: var(--mlg-cyan);
      cursor: pointer;
      text-decoration: underline;
      text-underline-offset: 3px;
    }

    .mlg-file-input { display: none; }

    .mlg-controls {
      display: grid;
      grid-template-columns: 38px minmax(0, 1fr) 92px;
      align-items: center;
      gap: 9px;
    }

    .mlg-play {
      width: 38px;
      height: 38px;
      border: 1px solid rgba(143, 227, 255, 0.4);
      border-radius: 50%;
      background: linear-gradient(145deg, rgba(56, 189, 248, 0.32), rgba(167, 139, 250, 0.24));
      color: #fff;
      font-size: 14px;
      cursor: pointer;
      box-shadow: 0 0 18px rgba(56, 189, 248, 0.2);
      transition: transform 0.2s ease, box-shadow 0.2s ease;
    }

    .mlg-play:hover {
      transform: scale(1.05);
      box-shadow: 0 0 26px rgba(56, 189, 248, 0.4);
    }

    .mlg-progress-wrap { min-width: 0; }

    .mlg-range {
      width: 100%;
      height: 4px;
      margin: 0;
      border-radius: 999px;
      background: rgba(255, 255, 255, 0.12);
      accent-color: var(--mlg-blue);
      cursor: pointer;
    }

    .mlg-range:disabled { cursor: default; opacity: 0.45; }

    .mlg-time-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 6px;
      margin-top: 4px;
      font-size: 9px;
      letter-spacing: 0.06em;
      color: var(--mlg-dim);
    }

    .mlg-volume-wrap {
      display: flex;
      align-items: center;
      gap: 5px;
      font-size: 11px;
    }

    .mlg-note {
      margin: 9px 0 0;
      font-size: 10px;
      line-height: 1.65;
      color: var(--mlg-dim);
    }

    .mlg-note--dim { opacity: 0.68; }

    .mlg-modal {
      position: fixed;
      inset: 0;
      z-index: 200;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 20px;
      background: rgba(2, 7, 15, 0.7);
      backdrop-filter: blur(10px) saturate(1.1);
      -webkit-backdrop-filter: blur(10px) saturate(1.1);
    }

    .mlg-modal-backdrop {
      position: absolute;
      inset: 0;
      cursor: default;
    }

    .mlg-modal-card {
      position: relative;
      z-index: 1;
      width: min(920px, 100%);
      max-height: calc(100vh - 40px);
      overflow: auto;
      padding: 18px;
      border-radius: 22px;
      background:
        radial-gradient(circle at 88% 0%, rgba(244, 114, 182, 0.12), transparent 32%),
        radial-gradient(circle at 8% 100%, rgba(56, 189, 248, 0.12), transparent 36%),
        linear-gradient(155deg, rgba(11, 20, 36, 0.97), rgba(8, 13, 24, 0.94));
      border: 1px solid rgba(143, 227, 255, 0.22);
      box-shadow: 0 34px 100px rgba(0, 0, 0, 0.62), inset 0 1px 0 rgba(255, 255, 255, 0.06);
      scrollbar-width: thin;
      scrollbar-color: rgba(143, 227, 255, 0.28) transparent;
    }

    .mlg-modal-card::-webkit-scrollbar,
    .mlg-player::-webkit-scrollbar { width: 7px; }
    .mlg-modal-card::-webkit-scrollbar-thumb,
    .mlg-player::-webkit-scrollbar-thumb {
      background: rgba(143, 227, 255, 0.22);
      border-radius: 999px;
    }

    .mlg-label {
      margin: 0 0 6px;
      font-size: 9px;
      letter-spacing: 0.2em;
      color: rgba(143, 227, 255, 0.66);
    }

    .mlg-btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 6px;
      width: 100%;
      padding: 10px 13px;
      border: 1px solid rgba(143, 227, 255, 0.22);
      border-radius: 12px;
      background: rgba(255, 255, 255, 0.045);
      color: var(--mlg-ink);
      font-size: 12px;
      cursor: pointer;
      transition: background 0.2s ease, border-color 0.2s ease, transform 0.2s ease;
    }

    .mlg-btn:hover {
      background: rgba(143, 227, 255, 0.12);
      border-color: rgba(143, 227, 255, 0.46);
      transform: translateY(-1px);
    }

    .mlg-btn--primary {
      border-color: rgba(56, 189, 248, 0.5);
      background: linear-gradient(145deg, rgba(56, 189, 248, 0.28), rgba(167, 139, 250, 0.22));
      box-shadow: 0 0 22px rgba(56, 189, 248, 0.14);
    }

    .mlg-btn:disabled {
      cursor: wait;
      opacity: 0.55;
      transform: none;
    }

    .mlg-select,
    .mlg-input {
      width: 100%;
      padding: 9px 11px;
      border: 1px solid rgba(143, 227, 255, 0.2);
      border-radius: 11px;
      background: rgba(0, 0, 0, 0.26);
      color: var(--mlg-ink);
      outline: none;
    }

    .mlg-select:focus,
    .mlg-input:focus { border-color: rgba(143, 227, 255, 0.55); }

    .mlg-select option { background: #0b1526; color: #eef8ff; }

    .mlg-ai-grid {
      display: grid;
      grid-template-columns: minmax(0, 1.08fr) minmax(260px, 0.92fr);
      gap: 16px;
      align-items: start;
    }

    .mlg-ai-stage {
      position: relative;
      display: flex;
      align-items: center;
      justify-content: center;
      overflow: hidden;
      width: 100%;
      aspect-ratio: 4 / 5;
      border-radius: 18px;
      background: #050a12;
      border: 1px solid rgba(143, 227, 255, 0.16);
      box-shadow: inset 0 0 60px rgba(56, 189, 248, 0.06);
    }

    .mlg-ai-image,
    .mlg-ootd-canvas {
      width: 100%;
      height: 100%;
      object-fit: contain;
      display: block;
    }

    .mlg-loading {
      position: absolute;
      inset: 0;
      display: grid;
      place-items: center;
      align-content: center;
      gap: 10px;
      padding: 22px;
      background: rgba(4, 10, 18, 0.84);
      text-align: center;
      z-index: 2;
    }

    .mlg-loader {
      width: 48px;
      height: 48px;
      border-radius: 50%;
      border: 2px solid rgba(143, 227, 255, 0.18);
      border-top-color: var(--mlg-cyan);
      border-right-color: var(--mlg-pink);
      animation: mlgSpin 0.9s linear infinite;
      box-shadow: 0 0 24px rgba(143, 227, 255, 0.18);
    }

    .mlg-loading p {
      margin: 0;
      font-size: 12px;
      letter-spacing: 0.04em;
    }

    .mlg-loading span {
      font-size: 9px;
      letter-spacing: 0.1em;
      color: var(--mlg-dim);
    }

    .mlg-ai-empty {
      padding: 26px;
      text-align: center;
      color: var(--mlg-dim);
      font-size: 12px;
      line-height: 1.8;
    }

    .mlg-ai-empty strong {
      display: block;
      margin-bottom: 5px;
      color: var(--mlg-ink);
      font-size: 15px;
    }

    .mlg-ai-side {
      display: flex;
      flex-direction: column;
      gap: 9px;
      padding-top: 2px;
    }

    .mlg-context {
      margin: 0;
      padding: 9px 10px;
      border-left: 2px solid rgba(143, 227, 255, 0.42);
      border-radius: 0 9px 9px 0;
      background: rgba(255, 255, 255, 0.03);
      font-size: 10.5px;
      line-height: 1.65;
      color: rgba(238, 248, 255, 0.82);
    }

    .mlg-tabs {
      display: flex;
      gap: 5px;
      padding: 4px;
      margin-bottom: 14px;
      border-radius: 14px;
      background: rgba(255, 255, 255, 0.035);
      border: 1px solid rgba(143, 227, 255, 0.1);
    }

    .mlg-tab {
      flex: 1;
      min-height: 36px;
      padding: 8px 10px;
      border: 1px solid transparent;
      border-radius: 10px;
      background: transparent;
      color: var(--mlg-dim);
      font-size: 11px;
      cursor: pointer;
      transition: background 0.2s ease, color 0.2s ease, border-color 0.2s ease;
    }

    .mlg-tab:hover { color: var(--mlg-ink); }

    .mlg-tab.is-on {
      background: rgba(143, 227, 255, 0.12);
      border-color: rgba(143, 227, 255, 0.3);
      color: var(--mlg-ink);
    }

    .mlg-line-grid {
      display: grid;
      grid-template-columns: minmax(0, 1.25fr) minmax(200px, 0.75fr);
      gap: 15px;
      align-items: start;
    }

    .mlg-message-box,
    .mlg-webhook-box {
      padding: 13px;
      border: 1px solid rgba(143, 227, 255, 0.12);
      border-radius: 15px;
      background: rgba(255, 255, 255, 0.025);
    }

    .mlg-message-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
    }

    .mlg-message {
      min-height: 230px;
      max-height: 340px;
      margin: 0 0 10px;
      overflow: auto;
      padding: 12px;
      border-radius: 11px;
      background: rgba(0, 0, 0, 0.24);
      border: 1px solid rgba(143, 227, 255, 0.08);
      white-space: pre-wrap;
      word-break: break-word;
      font-family: "Noto Sans TC", "Microsoft JhengHei", monospace;
      font-size: 11px;
      line-height: 1.75;
      color: rgba(238, 248, 255, 0.88);
    }

    .mlg-row {
      display: flex;
      flex-wrap: wrap;
      gap: 7px;
      align-items: center;
    }

    .mlg-row .mlg-btn,
    .mlg-row .mlg-mini {
      width: auto;
      flex: 1 1 auto;
      text-decoration: none;
    }

    .mlg-mini {
      padding: 6px 9px;
      border: 1px solid rgba(143, 227, 255, 0.18);
      border-radius: 9px;
      background: rgba(255, 255, 255, 0.04);
      color: var(--mlg-dim);
      font-size: 10px;
      cursor: pointer;
    }

    .mlg-mini:hover { color: var(--mlg-ink); background: rgba(143, 227, 255, 0.1); }

    .mlg-qr-card {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 9px;
      padding: 13px;
      border-radius: 15px;
      background: linear-gradient(160deg, rgba(143, 227, 255, 0.08), rgba(167, 139, 250, 0.06));
      border: 1px solid rgba(143, 227, 255, 0.14);
      text-align: center;
    }

    .mlg-qr-frame {
      display: grid;
      place-items: center;
      width: 100%;
      max-width: 210px;
      aspect-ratio: 1;
      padding: 9px;
      border-radius: 13px;
      background: #fff;
      box-shadow: 0 8px 24px rgba(0, 0, 0, 0.3);
    }

    .mlg-qr-frame img {
      width: 100%;
      height: 100%;
      image-rendering: pixelated;
      border-radius: 5px;
    }

    .mlg-qr-fallback {
      padding: 8px;
      color: #0b1526;
      font-size: 10px;
      line-height: 1.5;
    }

    .mlg-webhook-box {
      display: flex;
      flex-direction: column;
      gap: 8px;
    }

    .mlg-json {
      max-height: 220px;
      margin: 0;
      overflow: auto;
      padding: 11px;
      border-radius: 11px;
      background: rgba(0, 0, 0, 0.3);
      border: 1px solid rgba(143, 227, 255, 0.1);
      white-space: pre-wrap;
      word-break: break-word;
      font-family: "Cascadia Code", Consolas, monospace;
      font-size: 10px;
      line-height: 1.55;
      color: rgba(196, 231, 255, 0.82);
    }

    .mlg-status {
      min-height: 16px;
      margin: 0;
      font-size: 10.5px;
      line-height: 1.5;
      color: var(--mlg-dim);
    }

    .mlg-status.is-ok { color: #86efac; }
    .mlg-status.is-err { color: #fda4af; }
    .mlg-status.is-busy { color: var(--mlg-cyan); animation: mlgPulse 1.1s ease-in-out infinite; }

    .mlg-toast {
      position: fixed;
      left: 50%;
      bottom: 26px;
      z-index: 320;
      transform: translateX(-50%);
      padding: 10px 15px;
      border-radius: 999px;
      background: rgba(8, 18, 32, 0.92);
      border: 1px solid rgba(143, 227, 255, 0.28);
      box-shadow: 0 16px 44px rgba(0, 0, 0, 0.48);
      color: var(--mlg-ink);
      font-size: 11px;
      letter-spacing: 0.03em;
      white-space: nowrap;
      animation: mlgToastIn 0.28s ease both;
    }

    @keyframes mlgSpin { to { transform: rotate(360deg); } }
    @keyframes mlgFloat {
      0%, 100% { transform: translateY(0); }
      50% { transform: translateY(-5px); }
    }
    @keyframes mlgPulse {
      0%, 100% { opacity: 0.55; }
      50% { opacity: 1; }
    }
    @keyframes mlgToastIn {
      from { opacity: 0; transform: translate(-50%, 8px); }
      to { opacity: 1; transform: translate(-50%, 0); }
    }

    @media (max-width: 760px) {
      .mlg-dock { left: 10px; bottom: 80px; }
      .mlg-dock-label { display: none; }
      .mlg-dock-btn {
        width: 42px;
        height: 42px;
        justify-content: center;
        padding: 0;
      }
      .mlg-dock-btn:hover,
      .mlg-dock-btn.is-on { transform: none; }
      .mlg-player { left: 10px; bottom: 222px; width: calc(100vw - 20px); }
      .mlg-modal { padding: 10px; }
      .mlg-modal-card { padding: 14px; max-height: calc(100vh - 20px); }
      .mlg-ai-grid,
      .mlg-line-grid { grid-template-columns: 1fr; }
      .mlg-ai-stage { max-height: 58vh; }
      .mlg-qr-card { flex-direction: row; text-align: left; }
      .mlg-qr-frame { max-width: 150px; flex: 0 0 150px; }
    }

    @media (max-height: 640px) {
      .mlg-dock { bottom: 68px; }
      .mlg-player { bottom: 210px; max-height: 64vh; }
    }
  `;

  const HTML = `
    <aside id="mlg-dock" class="mlg-dock" role="toolbar" aria-label="多媒體、AI 穿搭與 LINE 工具">
      <button id="mlg-media-btn" class="mlg-dock-btn" type="button" aria-expanded="false" aria-controls="mlg-player">
        <span class="mlg-dock-emoji" aria-hidden="true">🎵</span>
        <span class="mlg-dock-label">影音播放</span>
      </button>
      <button id="mlg-ai-btn" class="mlg-dock-btn" type="button" aria-haspopup="dialog" aria-controls="mlg-ai-modal">
        <span class="mlg-dock-emoji" aria-hidden="true">🎨</span>
        <span class="mlg-dock-label">AI 穿搭生圖</span>
      </button>
      <button id="mlg-line-btn" class="mlg-dock-btn" type="button" aria-haspopup="dialog" aria-controls="mlg-line-modal">
        <span class="mlg-dock-emoji" aria-hidden="true">📲</span>
        <span class="mlg-dock-label">傳送至 LINE</span>
      </button>
    </aside>

    <section id="mlg-player" class="mlg-player" hidden aria-label="影音播放器">
      <header class="mlg-head">
        <div>
          <p class="mlg-kicker">MULTIMEDIA</p>
          <h2 class="mlg-title">🎵 影音播放器</h2>
        </div>
        <button id="mlg-player-close" class="mlg-icon-btn" type="button" aria-label="關閉播放器">✕</button>
      </header>

      <div class="mlg-player-stage">
        <video id="mlg-video" class="mlg-video" playsinline preload="metadata" hidden></video>
        <div id="mlg-audio-art" class="mlg-audio-art">
          <span class="mlg-disc" aria-hidden="true">🎧</span>
          <strong id="mlg-track-title" class="mlg-track-title">Lo-fi 晨間合成音樂</strong>
          <span id="mlg-track-sub" class="mlg-track-sub">WEB AUDIO · OFFLINE READY</span>
        </div>
        <canvas id="mlg-visual" class="mlg-visual" width="640" height="152" aria-hidden="true"></canvas>
      </div>

      <div class="mlg-mode-row">
        <button id="mlg-mode-synth" class="mlg-mode is-on" type="button">🎹 Lo-fi 合成</button>
        <button id="mlg-mode-file" class="mlg-mode" type="button">📁 本機檔案</button>
      </div>

      <div id="mlg-drop" class="mlg-drop">
        拖曳 MP3／MP4 到這裡，或
        <label class="mlg-file-label" for="mlg-file-input">選擇檔案</label>
        <input id="mlg-file-input" class="mlg-file-input" type="file" accept="audio/*,video/*">
      </div>

      <div class="mlg-controls">
        <button id="mlg-play" class="mlg-play" type="button" aria-label="播放">▶</button>
        <div class="mlg-progress-wrap">
          <input id="mlg-seek" class="mlg-range" type="range" min="0" max="1000" step="1" value="0" aria-label="播放進度" disabled>
          <div class="mlg-time-row">
            <span id="mlg-time">LIVE · 72 BPM</span>
            <span id="mlg-mode-text">SYNTH</span>
          </div>
        </div>
        <div class="mlg-volume-wrap">
          <span aria-hidden="true">🔊</span>
          <input id="mlg-volume" class="mlg-range mlg-range--vol" type="range" min="0" max="100" step="1" value="60" aria-label="音量">
        </div>
      </div>

      <p id="mlg-player-status" class="mlg-note">按 ▶ 播放 Lo-fi，或選擇本機影音檔。</p>
    </section>

    <div id="mlg-ai-modal" class="mlg-modal" hidden>
      <div class="mlg-modal-backdrop" aria-hidden="true"></div>
      <div class="mlg-modal-card mlg-ai-card" role="dialog" aria-modal="true" aria-labelledby="mlg-ai-title">
        <header class="mlg-head">
          <div>
            <p class="mlg-kicker">GENERATIVE OOTD</p>
            <h2 id="mlg-ai-title" class="mlg-title">🎨 AI 今日穿搭生圖</h2>
          </div>
          <button id="mlg-ai-close" class="mlg-icon-btn" type="button" aria-label="關閉 AI 穿搭生圖">✕</button>
        </header>

        <div class="mlg-ai-grid">
          <div class="mlg-ai-stage">
            <img id="mlg-ai-image" class="mlg-ai-image" alt="AI 生成的今日穿搭示意圖" referrerpolicy="no-referrer" hidden>
            <canvas id="mlg-ootd-canvas" class="mlg-ootd-canvas" width="1024" height="1280" hidden aria-label="離線 OOTD 圖卡"></canvas>
            <div id="mlg-ai-empty" class="mlg-ai-empty">
              <strong>今天的穿搭，先讓 AI 畫給你看。</strong>
              按下生成後會自動讀取畫面氣溫與穿搭建議，<br>再透過 Pollinations.ai 產生一張穿搭示意圖。
            </div>
            <div id="mlg-ai-loading" class="mlg-loading" hidden>
              <div class="mlg-loader" aria-hidden="true"></div>
              <p>AI 正在為你編織今日穿搭…</p>
              <span>POLLINATIONS.AI · 15 秒逾時自動切換離線圖卡</span>
            </div>
          </div>

          <aside class="mlg-ai-side">
            <div>
              <p class="mlg-label">TODAY'S CONTEXT</p>
              <p id="mlg-ai-weather" class="mlg-context">正在讀取天氣…</p>
              <p id="mlg-ai-advice" class="mlg-context">正在讀取穿搭建議…</p>
            </div>

            <div>
              <label class="mlg-label" for="mlg-ai-style">STYLE · 風格</label>
              <select id="mlg-ai-style" class="mlg-select">
                <option value="auto">自動偵測（依天氣與建議）</option>
                <option value="korean">韓系街頭</option>
                <option value="japanese">日系機能</option>
                <option value="minimal">極簡美式</option>
                <option value="sporty">運動健身</option>
              </select>
            </div>

            <button id="mlg-ai-generate" class="mlg-btn mlg-btn--primary" type="button">✨ 生成今日穿搭</button>
            <button id="mlg-ai-download" class="mlg-btn" type="button" hidden>💾 下載圖片</button>
            <p id="mlg-ai-status" class="mlg-status">外部生圖逾時或失敗時，會自動改用 Canvas 現場繪製的 OOTD 圖卡。</p>
            <p class="mlg-note mlg-note--dim">Prompt 會自動帶入金門氣溫與目前穿搭建議；抓不到資料時，使用上方風格選單。</p>
          </aside>
        </div>
      </div>
    </div>

    <div id="mlg-line-modal" class="mlg-modal" hidden>
      <div class="mlg-modal-backdrop" aria-hidden="true"></div>
      <div class="mlg-modal-card mlg-line-card" role="dialog" aria-modal="true" aria-labelledby="mlg-line-title">
        <header class="mlg-head">
          <div>
            <p class="mlg-kicker">LINE COMPANION</p>
            <h2 id="mlg-line-title" class="mlg-title">📲 傳送至 LINE</h2>
          </div>
          <button id="mlg-line-close" class="mlg-icon-btn" type="button" aria-label="關閉 LINE 傳送視窗">✕</button>
        </header>

        <div class="mlg-tabs" role="tablist" aria-label="LINE 傳送方式">
          <button id="mlg-tab-scan" class="mlg-tab is-on" type="button" role="tab" aria-selected="true" aria-controls="mlg-panel-scan">📷 即時掃碼帶走</button>
          <button id="mlg-tab-bot" class="mlg-tab" type="button" role="tab" aria-selected="false" aria-controls="mlg-panel-bot">🤖 LINE Bot Webhook</button>
        </div>

        <section id="mlg-panel-scan" class="mlg-tabpanel" role="tabpanel" aria-labelledby="mlg-tab-scan">
          <div class="mlg-line-grid">
            <div class="mlg-message-box">
              <div class="mlg-message-head">
                <p class="mlg-label">DAILY DIGEST</p>
                <button id="mlg-refresh-summary" class="mlg-mini" type="button">🔄 更新摘要</button>
              </div>
              <pre id="mlg-line-message" class="mlg-message"></pre>
              <div class="mlg-row">
                <button id="mlg-copy-message" class="mlg-btn" type="button">📋 複製訊息</button>
                <a id="mlg-line-share" class="mlg-btn" href="https://line.me/R/msg/text/?" target="_blank" rel="noopener noreferrer">💬 開啟 LINE 分享</a>
              </div>
            </div>

            <div class="mlg-qr-card">
              <p class="mlg-label">SCAN TO TAKE AWAY</p>
              <div class="mlg-qr-frame">
                <img id="mlg-qr" alt="今日魔鏡日報 QR Code">
                <span id="mlg-qr-fallback" class="mlg-qr-fallback" hidden>QR Code 產生失敗，請使用左側 LINE 分享連結。</span>
              </div>
              <p class="mlg-note">用手機掃描，把今日天氣、穿搭建議與待辦直接帶走。</p>
            </div>
          </div>
        </section>

        <section id="mlg-panel-bot" class="mlg-tabpanel" role="tabpanel" aria-labelledby="mlg-tab-bot" hidden>
          <div class="mlg-webhook-box">
            <div>
              <label class="mlg-label" for="mlg-webhook-input">WEBHOOK URL · 選填</label>
              <input id="mlg-webhook-input" class="mlg-input" type="url" inputmode="url" placeholder="https://your-webhook.example.com/magic-mirror" autocomplete="off">
            </div>
            <div class="mlg-row">
              <button id="mlg-webhook-save" class="mlg-btn" type="button">💾 儲存 URL</button>
              <button id="mlg-webhook-send" class="mlg-btn mlg-btn--primary" type="button">🚀 發送測試推播</button>
            </div>
            <p id="mlg-webhook-status" class="mlg-status">未設定 Webhook 時，會顯示模擬推播成功動畫與教學說明。</p>
            <pre id="mlg-webhook-json" class="mlg-json"></pre>
            <p class="mlg-note mlg-note--dim">正式 LINE Bot 需要伺服器端的 Channel Access Token 與簽章驗證；此欄位適合自架中繼服務或 Webhook 測試服務。瀏覽器直接 POST 可能受 CORS 限制。</p>
          </div>
        </section>
      </div>
    </div>

    <div id="mlg-toast" class="mlg-toast" hidden role="status" aria-live="polite"></div>
  `;

  const styleEl = document.createElement("style");
  styleEl.id = "mlg-style";
  styleEl.textContent = CSS;
  document.head.appendChild(styleEl);

  const shell = document.createElement("div");
  shell.className = "mlg-shell";
  shell.innerHTML = HTML;
  document.body.appendChild(shell);

  const els = {
    dock: $("#mlg-dock"),
    mediaBtn: $("#mlg-media-btn"),
    aiBtn: $("#mlg-ai-btn"),
    lineBtn: $("#mlg-line-btn"),
    player: $("#mlg-player"),
    playerClose: $("#mlg-player-close"),
    video: $("#mlg-video"),
    audioArt: $("#mlg-audio-art"),
    trackTitle: $("#mlg-track-title"),
    trackSub: $("#mlg-track-sub"),
    visual: $("#mlg-visual"),
    modeSynth: $("#mlg-mode-synth"),
    modeFile: $("#mlg-mode-file"),
    drop: $("#mlg-drop"),
    fileInput: $("#mlg-file-input"),
    play: $("#mlg-play"),
    seek: $("#mlg-seek"),
    time: $("#mlg-time"),
    modeText: $("#mlg-mode-text"),
    volume: $("#mlg-volume"),
    playerStatus: $("#mlg-player-status"),
    aiModal: $("#mlg-ai-modal"),
    aiClose: $("#mlg-ai-close"),
    aiImage: $("#mlg-ai-image"),
    ootd: $("#mlg-ootd-canvas"),
    aiEmpty: $("#mlg-ai-empty"),
    aiLoading: $("#mlg-ai-loading"),
    aiWeather: $("#mlg-ai-weather"),
    aiAdvice: $("#mlg-ai-advice"),
    aiStyle: $("#mlg-ai-style"),
    aiGenerate: $("#mlg-ai-generate"),
    aiDownload: $("#mlg-ai-download"),
    aiStatus: $("#mlg-ai-status"),
    lineModal: $("#mlg-line-modal"),
    lineClose: $("#mlg-line-close"),
    tabScan: $("#mlg-tab-scan"),
    tabBot: $("#mlg-tab-bot"),
    panelScan: $("#mlg-panel-scan"),
    panelBot: $("#mlg-panel-bot"),
    lineMessage: $("#mlg-line-message"),
    lineShare: $("#mlg-line-share"),
    qr: $("#mlg-qr"),
    qrFallback: $("#mlg-qr-fallback"),
    refreshSummary: $("#mlg-refresh-summary"),
    copyMessage: $("#mlg-copy-message"),
    webhookInput: $("#mlg-webhook-input"),
    webhookSave: $("#mlg-webhook-save"),
    webhookSend: $("#mlg-webhook-send"),
    webhookStatus: $("#mlg-webhook-status"),
    webhookJson: $("#mlg-webhook-json"),
    toast: $("#mlg-toast")
  };

  let toastTimer = 0;

  function toast(text) {
    if (!els.toast) return;
    window.clearTimeout(toastTimer);
    els.toast.textContent = text;
    els.toast.hidden = false;
    toastTimer = window.setTimeout(() => {
      els.toast.hidden = true;
    }, 2600);
  }

  function openModal(modal) {
    if (!modal) return;
    modal.hidden = false;
  }

  function closeModal(modal) {
    if (!modal) return;
    modal.hidden = true;
    if (modal === els.aiModal) state.image.token += 1;
  }

  function getWeatherContext() {
    const tempText = readText("#weather-temp");
    const temp = /^-?\d+(\.\d+)?$/.test(tempText) ? Number(tempText) : null;
    const cond = readText("#weather-cond-text");
    const meta = readText("#weather-meta");
    return {
      temp,
      tempText: temp === null ? "" : tempText,
      cond: /正在|暫時|無資料|^--$/.test(cond) ? "" : cond,
      meta: /正在|暫時/.test(meta) ? "" : meta
    };
  }

  function getAdviceText() {
    const text = readText("#advice-typed");
    return /正在感應|正在感應天氣/.test(text) ? "" : text;
  }

  function getTodos() {
    try {
      const raw = safeGet(TODO_KEY, "[]");
      const arr = JSON.parse(raw);
      if (Array.isArray(arr) && arr.length) {
        return arr
          .map((item) => {
            if (typeof item === "string") {
              const text = item.trim();
              return text ? { text, done: false, time: "" } : null;
            }
            if (!item || typeof item !== "object") return null;
            const text = String(item.text || item.title || item.task || "").trim();
            if (!text) return null;
            return {
              text,
              done: Boolean(item.done || item.completed),
              time: String(item.time || "").trim()
            };
          })
          .filter(Boolean)
          .slice(0, 50);
      }
    } catch (err) {
      /* 退回讀取畫面待辦清單 */
    }
    const domItems = Array.from(document.querySelectorAll("#todo-list li"));
    return domItems
      .map((li) => {
        const timeEl = li.querySelector(".todo-time, time");
        const textEl = li.querySelector(".todo-text, span:not(.todo-time)");
        const time = timeEl ? String(timeEl.textContent || "").trim() : "";
        const rawText = textEl
          ? String(textEl.textContent || "").trim()
          : String(li.textContent || "").replace(time, "").replace(/[×✕刪除]/g, "").trim();
        if (!rawText) return null;
        return {
          text: rawText,
          done: li.classList.contains("is-done") || Boolean(li.querySelector("input:checked")),
          time
        };
      })
      .filter(Boolean)
      .slice(0, 50);
  }

  function buildDigest() {
    const weather = getWeatherContext();
    const advice = getAdviceText();
    const todos = getTodos();
    const weatherText = weather.temp === null
      ? "金門天氣暫時無法取得"
      : `金門 ${weather.tempText}°C ${weather.cond || "天氣未知"}${weather.meta ? `（${weather.meta}）` : ""}`;

    const lines = [
      "【智慧魔鏡 · 今日日報】",
      `📅 ${todaySlash()} ${clockText()}`,
      `🌤 ${weatherText}`,
      `👗 穿搭建議：${advice || "今天還沒有穿搭建議，先按「點擊啟動魔鏡」讓管家開口。"}`,
      "✅ 今日待辦："
    ];

    if (todos.length) {
      todos.forEach((todo) => {
        lines.push(`${todo.done ? "☑" : "☐"} ${todo.time ? `${todo.time} ` : ""}${todo.text}`);
      });
    } else {
      lines.push("（目前沒有待辦，難得清閒）");
    }

    lines.push("", "— 智慧魔鏡 Magic Mirror");
    return { weather, advice, todos, date: todaySlash(), message: lines.join("\n") };
  }

  /* ===================== 播放器：共用 ===================== */
  function setPlayerStatus(text) {
    if (els.playerStatus) els.playerStatus.textContent = text;
  }

  function ensureAudioGraph() {
    if (!state.audio.ctx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) throw new Error("此瀏覽器不支援 Web Audio API");
      const ctx = new Ctx();
      const master = ctx.createGain();
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      analyser.smoothingTimeConstant = 0.82;
      master.gain.value = state.audio.volume;
      master.connect(analyser);
      analyser.connect(ctx.destination);
      state.audio.ctx = ctx;
      state.audio.master = master;
      state.audio.analyser = analyser;
    }
    if (state.audio.ctx.state === "suspended") {
      state.audio.ctx.resume().catch(() => {});
    }
    return state.audio.ctx;
  }

  function trackNode(node) {
    if (!node) return;
    state.audio.nodes.add(node);
    node.onended = () => state.audio.nodes.delete(node);
  }

  function synthPad(ctx, bus, time, notes, duration) {
    notes.forEach((freq, index) => {
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      osc.type = index === 0 ? "triangle" : "sine";
      osc.frequency.value = freq;
      osc.detune.value = (index - 1.5) * 4;
      filter.type = "lowpass";
      filter.frequency.setValueAtTime(1600, time);
      filter.frequency.exponentialRampToValueAtTime(520, time + duration);
      gain.gain.setValueAtTime(0.0001, time);
      gain.gain.exponentialRampToValueAtTime(0.034 / (index * 0.55 + 1), time + 0.9);
      gain.gain.exponentialRampToValueAtTime(0.0001, time + duration);
      osc.connect(filter).connect(gain).connect(bus);
      osc.start(time);
      osc.stop(time + duration + 0.08);
      trackNode(osc);
    });
  }

  function synthBass(ctx, bus, time, root) {
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.value = root;
    filter.type = "lowpass";
    filter.frequency.value = 420;
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.exponentialRampToValueAtTime(0.06, time + 0.035);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.78);
    osc.connect(filter).connect(gain).connect(bus);
    osc.start(time);
    osc.stop(time + 0.85);
    trackNode(osc);
  }

  function synthKick(ctx, bus, time) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(118, time);
    osc.frequency.exponentialRampToValueAtTime(42, time + 0.17);
    gain.gain.setValueAtTime(0.085, time);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.22);
    osc.connect(gain).connect(bus);
    osc.start(time);
    osc.stop(time + 0.25);
    trackNode(osc);
  }

  let noiseBuffer = null;

  function getNoiseBuffer(ctx) {
    if (noiseBuffer) return noiseBuffer;
    const frames = Math.max(1, Math.floor(ctx.sampleRate * 0.08));
    const buffer = ctx.createBuffer(1, frames, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < frames; i += 1) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / frames);
    }
    noiseBuffer = buffer;
    return buffer;
  }

  function synthHat(ctx, bus, time) {
    const source = ctx.createBufferSource();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    source.buffer = getNoiseBuffer(ctx);
    filter.type = "highpass";
    filter.frequency.value = 6200;
    gain.gain.setValueAtTime(0.014, time);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.055);
    source.connect(filter).connect(gain).connect(bus);
    source.start(time);
    source.stop(time + 0.07);
    trackNode(source);
  }

  function synthBell(ctx, bus, time, freq) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.exponentialRampToValueAtTime(0.022, time + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.65);
    osc.connect(gain).connect(bus);
    osc.start(time);
    osc.stop(time + 0.7);
    trackNode(osc);
  }

  function scheduleStep(ctx, bus, time, step) {
    const beat = step % 4;
    const chord = SYNTH_CHORDS[Math.floor(step / 4) % SYNTH_CHORDS.length];
    if (beat === 0) synthPad(ctx, bus, time, chord.notes, 3.5);
    synthBass(ctx, bus, time, chord.root);
    if (beat === 0 || beat === 2) synthKick(ctx, bus, time);
    if (beat === 1 || beat === 3) synthHat(ctx, bus, time);
    if (beat === 2) synthBell(ctx, bus, time, chord.notes[3] * 2);
  }

  function scheduleSynth() {
    const ctx = state.audio.ctx;
    const bus = state.audio.bus;
    if (!ctx || !bus || !state.audio.playing) return;
    if (state.audio.nextTime < ctx.currentTime - 0.6) {
      state.audio.nextTime = ctx.currentTime + 0.1;
    }
    const stepDuration = 60 / SYNTH_BPM;
    let guard = 0;
    while (state.audio.nextTime < ctx.currentTime + 0.42 && guard < 12) {
      scheduleStep(ctx, bus, state.audio.nextTime, state.audio.step);
      state.audio.nextTime += stepDuration;
      state.audio.step += 1;
      guard += 1;
    }
  }

  function startSynth() {
    const ctx = ensureAudioGraph();
    pauseMedia();
    state.audio.playing = true;
    state.audio.step = 0;
    state.audio.nextTime = ctx.currentTime + 0.08;
    state.audio.bus = ctx.createGain();
    state.audio.bus.gain.value = 1;
    state.audio.bus.connect(state.audio.master);
    window.clearInterval(state.audio.timer);
    state.audio.timer = window.setInterval(scheduleSynth, 120);
    scheduleSynth();
    state.player.mode = "synth";
    els.trackTitle.textContent = "Lo-fi 晨間合成音樂";
    els.trackSub.textContent = "WEB AUDIO · 72 BPM · OFFLINE READY";
    els.audioArt.hidden = false;
    els.video.hidden = true;
    setPlayerStatus("Lo-fi 晨間合成音樂播放中，適合配咖啡與寫扣。");
    updatePlayerUI();
    startVisualizer();
  }

  function stopSynth() {
    if (state.audio.timer) {
      window.clearInterval(state.audio.timer);
      state.audio.timer = 0;
    }
    state.audio.playing = false;
    state.audio.nodes.forEach((node) => {
      try { node.stop(); } catch (err) { /* 已停止 */ }
    });
    state.audio.nodes.clear();
    if (state.audio.bus && state.audio.ctx) {
      try {
        const now = state.audio.ctx.currentTime;
        state.audio.bus.gain.cancelScheduledValues(now);
        state.audio.bus.gain.setTargetAtTime(0.0001, now, 0.04);
      } catch (err) { /* 忽略 */ }
    }
    state.audio.bus = null;
    updatePlayerUI();
  }

  /* ===================== 播放器：本機檔案 ===================== */
  function isMediaFile(file) {
    if (!file) return false;
    if (/^(audio|video)\//i.test(file.type || "")) return true;
    return /\.(mp3|mp4|m4a|aac|wav|ogg|oga|webm|mov|m4v)$/i.test(file.name || "");
  }

  function ensureMediaSource() {
    const ctx = ensureAudioGraph();
    if (state.media.source) return;
    try {
      state.media.source = ctx.createMediaElementSource(els.video);
      state.media.source.connect(state.audio.master);
      state.media.sourceReady = true;
    } catch (err) {
      state.media.sourceReady = false;
      console.warn("[MLG] 無法建立媒體音訊節點，將使用元素原生音量：", err);
    }
  }

  function pauseMedia() {
    if (!els.video) return;
    try { els.video.pause(); } catch (err) { /* 忽略 */ }
    updatePlayerUI();
  }

  function setPlayerMode(mode) {
    if (mode === "file") {
      state.player.mode = "file";
      updatePlayerUI();
      if (!state.media.url) {
        setPlayerStatus("選擇或拖曳一個 MP3／MP4 檔案。");
        els.fileInput.click();
      } else {
        setPlayerStatus(`已載入 ${state.media.name}，按 ▶ 播放。`);
      }
      return;
    }
    state.player.mode = "synth";
    updatePlayerUI();
    if (!state.audio.playing) {
      setPlayerStatus("按 ▶ 播放 Lo-fi，或選擇本機影音檔。");
    }
  }

  function handleFile(file) {
    if (!isMediaFile(file)) {
      setPlayerStatus("這不是支援的音訊或影片檔，請選擇 MP3、MP4、WAV 或 WebM。");
      toast("檔案格式不支援");
      return;
    }

    stopSynth();
    try {
      ensureAudioGraph();
      ensureMediaSource();
    } catch (err) {
      state.media.sourceReady = false;
      console.warn("[MLG] Web Audio 不可用，改用原生播放音量：", err);
    }

    if (state.media.url) {
      URL.revokeObjectURL(state.media.url);
      state.media.url = "";
    }

    const url = URL.createObjectURL(file);
    state.media.url = url;
    state.media.name = file.name;
    state.media.isVideo = /^video\//i.test(file.type || "") || /\.(mp4|webm|mov|m4v)$/i.test(file.name);
    state.media.duration = 0;
    state.player.mode = "file";

    els.video.src = url;
    els.video.hidden = !state.media.isVideo;
    els.audioArt.hidden = state.media.isVideo;
    els.trackTitle.textContent = file.name;
    els.trackSub.textContent = state.media.isVideo ? "VIDEO · 本機檔案" : "AUDIO · 本機檔案";
    els.video.load();
    updatePlayerUI();
    setPlayerStatus(`已載入 ${file.name}，按 ▶ 播放。`);

    els.video.play().then(() => {
      setPlayerStatus(`播放中：${file.name}`);
      startVisualizer();
    }).catch(() => {
      setPlayerStatus("檔案已載入，瀏覽器暫緩自動播放，請按 ▶。");
    });
  }

  function togglePlay() {
    if (state.player.mode === "synth") {
      try {
        if (state.audio.playing) stopSynth();
        else startSynth();
      } catch (err) {
        setPlayerStatus("此瀏覽器無法啟動 Web Audio，請改用本機影音檔。");
        toast("Web Audio 無法啟動");
      }
      return;
    }

    if (!state.media.url) {
      els.fileInput.click();
      return;
    }

    if (els.video.paused) {
      ensureAudioGraph();
      ensureMediaSource();
      els.video.play().then(() => {
        setPlayerStatus(`播放中：${state.media.name}`);
        startVisualizer();
      }).catch(() => setPlayerStatus("播放失敗，請確認檔案格式或瀏覽器支援度。"));
    } else {
      els.video.pause();
      setPlayerStatus(`已暫停：${state.media.name}`);
    }
  }

  function updatePlayerUI() {
    if (!els.play) return;
    const isSynth = state.player.mode === "synth";
    const playing = isSynth ? state.audio.playing : Boolean(els.video && !els.video.paused && state.media.url);

    els.play.textContent = playing ? "⏸" : "▶";
    els.play.setAttribute("aria-label", playing ? "暫停" : "播放");
    els.modeSynth.classList.toggle("is-on", isSynth);
    els.modeFile.classList.toggle("is-on", !isSynth);
    els.modeText.textContent = isSynth ? "SYNTH" : (state.media.isVideo ? "VIDEO" : "AUDIO");

    if (isSynth) {
      els.seek.disabled = true;
      els.seek.value = "0";
      els.time.textContent = "LIVE · 72 BPM";
    } else {
      els.seek.disabled = !state.media.duration;
      els.time.textContent = `${fmtTime(els.video.currentTime || 0)} / ${fmtTime(state.media.duration)}`;
    }
  }

  function updateSeek() {
    if (state.player.mode !== "file" || !state.media.duration) return;
    if (state.media.seeking) return;
    const ratio = (els.video.currentTime || 0) / state.media.duration;
    els.seek.value = String(Math.round(clamp(ratio, 0, 1) * 1000));
    els.time.textContent = `${fmtTime(els.video.currentTime || 0)} / ${fmtTime(state.media.duration)}`;
  }

  function setVolume(value) {
    state.audio.volume = clamp(value, 0, 1);
    if (state.audio.master && state.audio.ctx) {
      state.audio.master.gain.setTargetAtTime(state.audio.volume, state.audio.ctx.currentTime, 0.02);
    }
    if (!state.media.sourceReady && els.video) {
      els.video.volume = state.audio.volume;
    }
    els.volume.value = String(Math.round(state.audio.volume * 100));
  }

  /* ===================== 視覺化 ===================== */
  function startVisualizer() {
    if (state.visual.raf) return;
    const canvas = els.visual;
    if (!canvas) return;
    const ctx2d = canvas.getContext("2d");
    if (!ctx2d) return;
    const bins = state.audio.analyser
      ? new Uint8Array(state.audio.analyser.frequencyBinCount)
      : null;

    const draw = () => {
      state.visual.raf = window.requestAnimationFrame(draw);
      const w = canvas.width;
      const h = canvas.height;
      ctx2d.clearRect(0, 0, w, h);

      if (state.audio.analyser && bins) {
        state.audio.analyser.getByteFrequencyData(bins);
      }

      const count = 42;
      const gap = 3;
      const barW = (w - gap * (count - 1)) / count;
      const gradient = ctx2d.createLinearGradient(0, h, 0, 0);
      gradient.addColorStop(0, "rgba(56, 189, 248, 0.62)");
      gradient.addColorStop(0.55, "rgba(143, 227, 255, 0.92)");
      gradient.addColorStop(1, "rgba(244, 114, 182, 0.85)");

      for (let i = 0; i < count; i += 1) {
        const binIndex = Math.floor((i / count) * (bins ? bins.length * 0.62 : 1));
        const raw = bins ? bins[binIndex] : 0;
        const idle = state.audio.playing || (state.media.url && !els.video.paused)
          ? 4 + Math.random() * 5
          : 2;
        const barH = Math.max(idle, (raw / 255) * h * 0.88);
        const x = i * (barW + gap);
        const y = h - barH;
        ctx2d.fillStyle = gradient;
        ctx2d.beginPath();
        const r = Math.min(barW / 2, 3);
        if (typeof ctx2d.roundRect === "function") {
          ctx2d.roundRect(x, y, barW, barH, r);
        } else {
          ctx2d.rect(x, y, barW, barH);
        }
        ctx2d.fill();
      }

      ctx2d.fillStyle = "rgba(143, 227, 255, 0.18)";
      ctx2d.fillRect(0, h - 1, w, 1);
    };

    draw();
  }

  function stopVisualizer() {
    if (state.visual.raf) {
      window.cancelAnimationFrame(state.visual.raf);
      state.visual.raf = 0;
    }
  }

  function openPlayer() {
    state.player.open = true;
    els.player.hidden = false;
    els.mediaBtn.classList.add("is-on");
    els.mediaBtn.setAttribute("aria-expanded", "true");
    updatePlayerUI();
    startVisualizer();
  }

  function closePlayer() {
    state.player.open = false;
    els.player.hidden = true;
    els.mediaBtn.classList.remove("is-on");
    els.mediaBtn.setAttribute("aria-expanded", "false");
    stopSynth();
    pauseMedia();
    stopVisualizer();
  }

  /* ===================== AI 穿搭生圖 ===================== */
  function setAiStatus(text, tone) {
    els.aiStatus.textContent = text;
    els.aiStatus.className = "mlg-status" + (tone ? ` is-${tone}` : "");
  }

  function refreshAiContext() {
    const weather = getWeatherContext();
    const advice = getAdviceText();
    els.aiWeather.textContent = weather.temp === null
      ? "🌤 尚未取得金門氣溫，將以風格選單與穿搭建議為主。"
      : `🌤 金門 ${weather.tempText}°C ${weather.cond || "天氣未知"}${weather.meta ? ` · ${weather.meta}` : ""}`;
    els.aiAdvice.textContent = advice
      ? `👗 目前建議：${advice.slice(0, 110)}${advice.length > 110 ? "…" : ""}`
      : "👗 尚未取得穿搭建議，將使用風格選單生成。";
  }

  function adviceToEnglish(advice) {
    const hints = [];
    if (/雨|傘/.test(advice)) hints.push("water-resistant layers and a compact umbrella");
    if (/外套|防風|圍巾|冷|保暖/.test(advice)) hints.push("warm outerwear and a scarf");
    if (/短袖|防曬|熱|太陽|墨鏡/.test(advice)) hints.push("breathable summer fabric, sunscreen and sunglasses");
    if (/口罩/.test(advice)) hints.push("a stylish face mask");
    if (/長褲/.test(advice)) hints.push("tailored trousers");
    if (/休閒鞋|鞋/.test(advice)) hints.push("clean sneakers");
    if (/帽/.test(advice)) hints.push("a fashion hat");
    return hints.join(", ");
  }

  function buildImagePrompt() {
    const styleKey = els.aiStyle.value;
    const style = STYLE_PROMPTS[styleKey] || STYLE_PROMPTS.auto;
    const weather = getWeatherContext();
    const advice = getAdviceText();
    const adviceHints = adviceToEnglish(advice);

    let weatherHint = "mild weather, light layering";
    if (weather.temp !== null) {
      if (weather.temp <= 18) weatherHint = "cold weather, warm layered winter outfit";
      else if (weather.temp >= 30) weatherHint = "hot weather, breathable summer outfit";
      else if (weather.temp < 24) weatherHint = "cool weather, light jacket and trousers";
      else weatherHint = "mild weather, light smart-casual layering";
    }

    const cues = adviceHints || "modern layered outfit with clean proportions";
    return [
      "full body fashion editorial photograph of a stylish university student",
      style,
      weatherHint,
      `styling cues: ${cues}`,
      weather.temp !== null ? `weather ${weather.tempText} degrees Celsius in Kinmen Taiwan` : "",
      "soft morning daylight, clean minimal street background, natural confident pose",
      "35mm lens, high detail, realistic fabric texture, no text, no logo, no watermark"
    ].filter(Boolean).join(", ");
  }

  function showAiGenerated() {
    els.aiLoading.hidden = true;
    els.aiEmpty.hidden = true;
    els.aiDownload.hidden = false;
  }

  function generateAiImage() {
    const token = ++state.image.token;
    state.image.loading = true;
    state.image.url = "";
    state.image.dataUrl = "";
    state.image.mode = "";

    els.aiImage.hidden = true;
    els.ootd.hidden = true;
    els.aiEmpty.hidden = true;
    els.aiLoading.hidden = false;
    els.aiDownload.hidden = true;
    setAiStatus("📡 正在連線 Pollinations.ai，為你生成今日穿搭…", "busy");

    const prompt = buildImagePrompt();
    const seed = Math.floor(Math.random() * 999999999);
    const url = `https://image.pollinations.ai/prompt/${encodeURIComponent(prompt)}?width=512&height=640&nologo=true&seed=${seed}`;
    state.image.url = url;

    const image = els.aiImage;
    let settled = false;
    const controller = typeof AbortController === "function" ? new AbortController() : null;
    const timer = window.setTimeout(() => {
      if (token !== state.image.token || settled) return;
      settled = true;
      if (controller) controller.abort();
      fallbackOotd("外部生圖逾時");
    }, IMAGE_TIMEOUT_MS);

    fetch(url, {
      mode: "cors",
      cache: "no-store",
      signal: controller ? controller.signal : undefined
    })
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const ctype = (res.headers.get("content-type") || "").toLowerCase();
        if (!ctype.startsWith("image/")) throw new Error("非圖片回應");
        return res.blob();
      })
      .then((blob) => {
        if (token !== state.image.token || settled) return;
        const objUrl = URL.createObjectURL(blob);
        image.onload = () => {
          URL.revokeObjectURL(objUrl);
          if (token !== state.image.token || settled) return;
          if (!image.naturalWidth) {
            settled = true;
            window.clearTimeout(timer);
            fallbackOotd("圖片載入失敗");
            return;
          }
          settled = true;
          window.clearTimeout(timer);
          state.image.loading = false;
          state.image.mode = "ai";
          state.image.dataUrl = "";
          image.hidden = false;
          els.ootd.hidden = true;
          showAiGenerated();
          setAiStatus("✅ AI 穿搭生圖完成，可下載或重新生成。", "ok");
        };
        image.onerror = () => {
          URL.revokeObjectURL(objUrl);
          if (token !== state.image.token || settled) return;
          settled = true;
          window.clearTimeout(timer);
          fallbackOotd("外部生圖失敗");
        };
        image.src = objUrl;
      })
      .catch((err) => {
        if (token !== state.image.token || settled) return;
        settled = true;
        window.clearTimeout(timer);
        const msg = err && err.message && /HTTP (429|5\d\d)/.test(err.message)
          ? `Pollinations 服務忙碌（${err.message}）`
          : "外部生圖暫時無法連線";
        fallbackOotd(msg);
      });
  }

  function roundRect(ctx, x, y, w, h, r) {
    const radius = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.lineTo(x + w - radius, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
    ctx.lineTo(x + w, y + h - radius);
    ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
    ctx.lineTo(x + radius, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
    ctx.lineTo(x, y + radius);
    ctx.quadraticCurveTo(x, y, x + radius, y);
    ctx.closePath();
  }

  function wrapCanvasText(ctx, text, x, y, maxWidth, lineHeight, maxLines) {
    const chars = Array.from(String(text || ""));
    let line = "";
    let lines = 0;
    for (let i = 0; i < chars.length; i += 1) {
      const test = line + chars[i];
      if (ctx.measureText(test).width > maxWidth && line) {
        ctx.fillText(line, x, y);
        y += lineHeight;
        lines += 1;
        line = chars[i];
        if (lines >= maxLines) {
          ctx.fillText("…", x, y);
          return y;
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

  function drawFigure(ctx, cx, top, width, height) {
    const left = cx - width / 2;
    const right = cx + width / 2;
    const shoulderY = top + height * 0.16;
    const hipY = top + height * 0.53;
    const bottomY = top + height;

    ctx.save();
    ctx.shadowColor = "rgba(0, 0, 0, 0.45)";
    ctx.shadowBlur = 34;
    ctx.fillStyle = "rgba(0, 0, 0, 0.32)";
    ctx.beginPath();
    ctx.ellipse(cx, bottomY + 22, width * 0.46, 18, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    const skin = ctx.createLinearGradient(cx, top, cx, top + 90);
    skin.addColorStop(0, "#dbeafe");
    skin.addColorStop(1, "#93c5fd");
    const coat = ctx.createLinearGradient(left, shoulderY, right, hipY);
    coat.addColorStop(0, "rgba(56, 189, 248, 0.78)");
    coat.addColorStop(0.55, "rgba(129, 140, 248, 0.62)");
    coat.addColorStop(1, "rgba(244, 114, 182, 0.5)");
    const pants = ctx.createLinearGradient(left, hipY, right, bottomY);
    pants.addColorStop(0, "rgba(30, 41, 59, 0.95)");
    pants.addColorStop(1, "rgba(51, 65, 85, 0.9)");

    /* 頭 */
    ctx.fillStyle = skin;
    ctx.beginPath();
    ctx.arc(cx, top + 34, width * 0.16, 0, Math.PI * 2);
    ctx.fill();

    /* 脖子 */
    ctx.fillStyle = "rgba(219, 234, 254, 0.85)";
    roundRect(ctx, cx - 11, top + 53, 22, 26, 8);
    ctx.fill();

    /* 外套 */
    ctx.fillStyle = coat;
    ctx.strokeStyle = "rgba(143, 227, 255, 0.8)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx - width * 0.34, shoulderY);
    ctx.quadraticCurveTo(cx - width * 0.46, shoulderY + 10, cx - width * 0.43, shoulderY + 62);
    ctx.lineTo(cx - width * 0.34, hipY + 12);
    ctx.lineTo(cx + width * 0.34, hipY + 12);
    ctx.lineTo(cx + width * 0.43, shoulderY + 62);
    ctx.quadraticCurveTo(cx + width * 0.46, shoulderY + 10, cx + width * 0.34, shoulderY);
    ctx.quadraticCurveTo(cx, shoulderY - 22, cx - width * 0.34, shoulderY);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    /* 翻領 */
    ctx.fillStyle = "rgba(238, 248, 255, 0.22)";
    ctx.beginPath();
    ctx.moveTo(cx - 6, shoulderY - 2);
    ctx.lineTo(cx - width * 0.2, shoulderY + 42);
    ctx.lineTo(cx - 2, hipY - 8);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(cx + 6, shoulderY - 2);
    ctx.lineTo(cx + width * 0.2, shoulderY + 42);
    ctx.lineTo(cx + 2, hipY - 8);
    ctx.closePath();
    ctx.fill();

    /* 腰帶 */
    ctx.fillStyle = "rgba(8, 15, 30, 0.6)";
    roundRect(ctx, cx - width * 0.3, hipY - 8, width * 0.6, 16, 7);
    ctx.fill();

    /* 褲子 */
    ctx.fillStyle = pants;
    ctx.strokeStyle = "rgba(143, 227, 255, 0.34)";
    ctx.lineWidth = 2;
    const legW = width * 0.22;
    roundRect(ctx, cx - width * 0.29, hipY + 6, legW, bottomY - hipY - 28, 14);
    ctx.fill();
    ctx.stroke();
    roundRect(ctx, cx + width * 0.07, hipY + 6, legW, bottomY - hipY - 28, 14);
    ctx.fill();
    ctx.stroke();

    /* 鞋 */
    ctx.fillStyle = "rgba(238, 248, 255, 0.9)";
    roundRect(ctx, cx - width * 0.32, bottomY - 22, width * 0.3, 18, 9);
    ctx.fill();
    roundRect(ctx, cx + width * 0.02, bottomY - 22, width * 0.3, 18, 9);
    ctx.fill();

    /* 袖子 */
    ctx.strokeStyle = "rgba(238, 248, 255, 0.4)";
    ctx.lineWidth = 8;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(cx - width * 0.34, shoulderY + 18);
    ctx.lineTo(cx - width * 0.39, hipY - 18);
    ctx.moveTo(cx + width * 0.34, shoulderY + 18);
    ctx.lineTo(cx + width * 0.39, hipY - 18);
    ctx.stroke();

    /* 裝飾線 */
    ctx.strokeStyle = "rgba(143, 227, 255, 0.3)";
    ctx.lineWidth = 1.5;
    ctx.setLineDash([7, 7]);
    ctx.beginPath();
    ctx.moveTo(left - 24, top - 26);
    ctx.lineTo(left - 24, bottomY + 14);
    ctx.lineTo(right + 24, bottomY + 14);
    ctx.lineTo(right + 24, top - 26);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  function drawOotdCard(reason) {
    const canvas = els.ootd;
    const ctx = canvas.getContext("2d");
    if (!ctx) return false;

    const W = canvas.width;
    const H = canvas.height;
    const weather = getWeatherContext();
    const advice = getAdviceText();
    const styleLabel = STYLE_LABELS[els.aiStyle.value] || STYLE_LABELS.auto;

    ctx.clearRect(0, 0, W, H);

    const bg = ctx.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, "#06101f");
    bg.addColorStop(0.48, "#101a38");
    bg.addColorStop(1, "#2a1332");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    const glowA = ctx.createRadialGradient(W * 0.18, H * 0.12, 0, W * 0.18, H * 0.12, W * 0.7);
    glowA.addColorStop(0, "rgba(56, 189, 248, 0.28)");
    glowA.addColorStop(1, "rgba(56, 189, 248, 0)");
    ctx.fillStyle = glowA;
    ctx.fillRect(0, 0, W, H);

    const glowB = ctx.createRadialGradient(W * 0.86, H * 0.86, 0, W * 0.86, H * 0.86, W * 0.62);
    glowB.addColorStop(0, "rgba(244, 114, 182, 0.24)");
    glowB.addColorStop(1, "rgba(244, 114, 182, 0)");
    ctx.fillStyle = glowB;
    ctx.fillRect(0, 0, W, H);

    ctx.strokeStyle = "rgba(143, 227, 255, 0.055)";
    ctx.lineWidth = 1;
    for (let x = 0; x < W; x += 64) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, H);
      ctx.stroke();
    }
    for (let y = 0; y < H; y += 64) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(W, y);
      ctx.stroke();
    }

    for (let i = 0; i < 1300; i += 1) {
      ctx.fillStyle = `rgba(255, 255, 255, ${Math.random() * 0.055})`;
      ctx.fillRect(Math.random() * W, Math.random() * H, 1.2, 1.2);
    }

    ctx.strokeStyle = "rgba(143, 227, 255, 0.3)";
    ctx.lineWidth = 2;
    roundRect(ctx, 28, 28, W - 56, H - 56, 28);
    ctx.stroke();

    /* 標題 */
    ctx.fillStyle = "rgba(143, 227, 255, 0.92)";
    ctx.font = '600 24px "Orbitron", "Segoe UI", sans-serif';
    ctx.textAlign = "left";
    ctx.fillText("MAGIC MIRROR / OOTD", 64, 92);

    ctx.textAlign = "right";
    ctx.fillStyle = "rgba(238, 248, 255, 0.72)";
    ctx.font = '500 22px "Noto Sans TC", "Microsoft JhengHei", sans-serif';
    ctx.fillText(todaySlash(), W - 64, 92);

    ctx.textAlign = "left";
    ctx.fillStyle = "#eef8ff";
    ctx.font = '900 82px "Arial Black", "Noto Sans TC", sans-serif';
    ctx.fillText("TODAY'S", 62, 196);
    ctx.fillText("LOOK", 62, 282);

    ctx.fillStyle = "rgba(244, 114, 182, 0.9)";
    ctx.fillRect(64, 310, 96, 4);

    /* 風格膠囊 */
    ctx.fillStyle = "rgba(143, 227, 255, 0.12)";
    roundRect(ctx, 64, 330, 250, 48, 24);
    ctx.fill();
    ctx.strokeStyle = "rgba(143, 227, 255, 0.34)";
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = "rgba(238, 248, 255, 0.86)";
    ctx.font = '500 22px "Noto Sans TC", "Microsoft JhengHei", sans-serif';
    ctx.fillText(`STYLE · ${styleLabel}`, 88, 362);

    /* 氣溫 */
    ctx.textAlign = "right";
    ctx.fillStyle = "#8fe3ff";
    ctx.font = '900 76px "Orbitron", "Segoe UI", sans-serif';
    ctx.fillText(weather.temp === null ? "--°" : `${weather.tempText}°`, W - 64, 220);
    ctx.fillStyle = "rgba(238, 248, 255, 0.6)";
    ctx.font = '500 20px "Noto Sans TC", "Microsoft JhengHei", sans-serif';
    ctx.fillText(weather.cond || "KINMEN · WEATHER N/A", W - 64, 256);
    ctx.textAlign = "left";

    drawFigure(ctx, W / 2, 412, 300, 450);

    /* 下方資訊 */
    ctx.fillStyle = "rgba(143, 227, 255, 0.64)";
    ctx.font = '600 18px "Orbitron", "Segoe UI", sans-serif';
    ctx.fillText("STYLE NOTE", 64, 952);

    ctx.fillStyle = "rgba(238, 248, 255, 0.9)";
    ctx.font = '400 25px "Noto Sans TC", "Microsoft JhengHei", sans-serif';
    const note = advice || "今天還沒有穿搭建議，先回到魔鏡讓毒舌管家開口。";
    const endY = wrapCanvasText(ctx, note, 64, 996, W - 128, 38, 3);

    ctx.strokeStyle = "rgba(143, 227, 255, 0.18)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(64, 1120);
    ctx.lineTo(W - 64, 1120);
    ctx.stroke();

    ctx.fillStyle = "rgba(238, 248, 255, 0.55)";
    ctx.font = '500 17px "Noto Sans TC", "Microsoft JhengHei", sans-serif';
    ctx.fillText("金門 · KINMEN", 64, 1160);
    ctx.textAlign = "right";
    ctx.fillText("OFFLINE FALLBACK EDITION", W - 64, 1160);

    ctx.textAlign = "left";
    ctx.fillStyle = "rgba(251, 191, 36, 0.82)";
    ctx.font = '500 16px "Noto Sans TC", "Microsoft JhengHei", sans-serif';
    ctx.fillText(`備援原因：${reason || "外部生圖不可用"} · 本地 Canvas 生成`, 64, 1202);
    ctx.fillText("— 智慧魔鏡 Magic Mirror", 64, 1232);

    return true;
  }

  function fallbackOotd(reason) {
    state.image.loading = false;
    state.image.url = "";
    state.image.mode = "fallback";
    try {
      const ok = drawOotdCard(reason);
      if (!ok) throw new Error("canvas unavailable");
      state.image.dataUrl = els.ootd.toDataURL("image/png");
      els.aiLoading.hidden = true;
      els.aiImage.hidden = true;
      els.ootd.hidden = false;
      els.aiDownload.hidden = false;
      setAiStatus(`🛡️ ${reason}，已改用 Canvas 現場繪製的離線 OOTD 圖卡。`, "ok");
      toast("已切換離線 OOTD 圖卡");
    } catch (err) {
      els.aiLoading.hidden = true;
      els.aiEmpty.hidden = false;
      setAiStatus("❌ 圖片生成與離線備援都失敗，請稍後再試。", "err");
    }
  }

  function triggerDownload(href, name) {
    const link = document.createElement("a");
    link.href = href;
    link.download = name;
    link.rel = "noopener";
    document.body.appendChild(link);
    link.click();
    link.remove();
  }

  async function downloadAiImage() {
    const name = `magic-mirror-ootd-${fileStamp()}.png`;
    if (state.image.dataUrl) {
      triggerDownload(state.image.dataUrl, name);
      toast("OOTD 圖卡已下載");
      return;
    }
    if (!state.image.url) {
      toast("目前沒有可下載的圖片");
      return;
    }
    try {
      const res = await fetch(state.image.url, { mode: "cors", cache: "no-store" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      triggerDownload(url, name);
      window.setTimeout(() => URL.revokeObjectURL(url), 4000);
      toast("AI 穿搭圖已下載");
    } catch (err) {
      window.open(state.image.url, "_blank", "noopener");
      toast("已開啟原圖，請右鍵／長按另存");
    }
  }

  /* ===================== LINE 隨身日報 ===================== */
  function setLineStatus(text, tone) {
    els.webhookStatus.textContent = text;
    els.webhookStatus.className = "mlg-status" + (tone ? ` is-${tone}` : "");
  }

  function setLineTab(tab) {
    const scan = tab === "scan";
    state.line.tab = scan ? "scan" : "bot";
    els.tabScan.classList.toggle("is-on", scan);
    els.tabBot.classList.toggle("is-on", !scan);
    els.tabScan.setAttribute("aria-selected", scan ? "true" : "false");
    els.tabBot.setAttribute("aria-selected", scan ? "false" : "true");
    els.panelScan.hidden = !scan;
    els.panelBot.hidden = scan;
    if (scan) refreshLineSummary();
  }

  function refreshLineSummary() {
    const digest = buildDigest();
    els.lineMessage.textContent = digest.message;
    els.lineShare.href = `https://line.me/R/msg/text/?${encodeURIComponent(digest.message)}`;
    const qrData = digest.message.slice(0, 600);
    els.qrFallback.hidden = true;
    els.qr.hidden = false;
    els.qr.onerror = () => {
      els.qr.hidden = true;
      els.qrFallback.hidden = false;
    };
    els.qr.src = `https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(qrData)}`;
    return digest;
  }

  async function copyDigest() {
    const text = els.lineMessage.textContent || "";
    if (!text) {
      toast("目前沒有可複製的內容");
      return;
    }
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
        const ta = document.createElement("textarea");
        ta.value = text;
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.select();
        document.execCommand("copy");
        ta.remove();
      }
      toast("日報已複製");
    } catch (err) {
      toast("複製失敗，請手動選取訊息");
    }
  }

  function buildWebhookPayload(digest) {
    return {
      event: "magic_mirror.daily_digest",
      sentAt: new Date().toISOString(),
      date: digest.date,
      location: "金門",
      weather: {
        temp: digest.weather.temp,
        condition: digest.weather.cond,
        meta: digest.weather.meta
      },
      advice: digest.advice,
      todos: digest.todos,
      message: digest.message
    };
  }

  function showWebhookJson(payload) {
    try {
      els.webhookJson.textContent = JSON.stringify(payload, null, 2);
    } catch (err) {
      els.webhookJson.textContent = String(payload);
    }
  }

  function saveWebhook() {
    const url = els.webhookInput.value.trim();
    if (url && !/^https?:\/\//i.test(url)) {
      setLineStatus("❌ Webhook 需以 http:// 或 https:// 開頭。", "err");
      return;
    }
    const ok = safeSet(WEBHOOK_KEY, url);
    setLineStatus(ok ? (url ? "✅ Webhook URL 已儲存。" : "已清除 Webhook URL。") : "❌ 無法寫入 localStorage。", ok ? "ok" : "err");
    toast(ok ? "Webhook 設定已更新" : "儲存失敗");
  }

  async function sendWebhook() {
    if (state.line.busy) return;
    const digest = refreshLineSummary();
    const payload = buildWebhookPayload(digest);
    const url = (els.webhookInput.value.trim() || safeGet(WEBHOOK_KEY, "")).trim();

    showWebhookJson(payload);
    state.line.busy = true;
    els.webhookSend.disabled = true;
    setLineStatus("🚀 推播中…", "busy");

    if (!url) {
      window.setTimeout(() => {
        els.webhookJson.textContent = JSON.stringify({
          ok: true,
          simulated: true,
          note: "未設定 Webhook URL，以下為模擬推播結果。",
          delivered: payload
        }, null, 2);
        setLineStatus("✅ 模擬推播成功！填入 Webhook URL 即可送到真實服務。", "ok");
        state.line.busy = false;
        els.webhookSend.disabled = false;
        toast("模擬推播成功");
      }, 900);
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 9000);
    try {
      const res = await fetch(url, {
        method: "POST",
        mode: "cors",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
        signal: controller.signal
      });
      window.clearTimeout(timer);
      const text = await res.text();
      let preview = text;
      try { preview = JSON.parse(text); } catch (err) { /* 非 JSON 回應 */ }
      showWebhookJson({
        ok: res.ok,
        status: res.status,
        response: preview,
        delivered: payload
      });
      if (res.ok) {
        setLineStatus(`✅ 推播成功（HTTP ${res.status}）。`, "ok");
        toast("推播成功");
      } else {
        setLineStatus(`⚠️ 推播失敗（HTTP ${res.status}），請確認 Webhook 設定。`, "err");
      }
    } catch (err) {
      window.clearTimeout(timer);
      const aborted = err && err.name === "AbortError";
      showWebhookJson({
        ok: false,
        error: aborted ? "請求逾時（9 秒）" : (err && err.message) || "網路錯誤",
        note: "可能是 CORS 限制或服務未允許瀏覽器直接呼叫。",
        delivered: payload
      });
      setLineStatus(aborted ? "❌ 推播逾時，請確認服務狀態。" : "❌ 推播失敗，可能是 CORS 或網路問題。", "err");
    } finally {
      state.line.busy = false;
      els.webhookSend.disabled = false;
    }
  }

  function openAi() {
    openModal(els.aiModal);
    refreshAiContext();
  }

  function openLine() {
    openModal(els.lineModal);
    setLineTab("scan");
    els.webhookInput.value = safeGet(WEBHOOK_KEY, "");
  }

  /* ===================== 事件綁定 ===================== */
  function bindPlayerEvents() {
    els.mediaBtn.addEventListener("click", () => {
      if (state.player.open) closePlayer();
      else openPlayer();
    });
    els.playerClose.addEventListener("click", closePlayer);
    els.play.addEventListener("click", togglePlay);
    els.modeSynth.addEventListener("click", () => {
      setPlayerMode("synth");
      if (!state.audio.playing) {
        try { startSynth(); } catch (err) { setPlayerStatus("此瀏覽器無法啟動 Web Audio。"); }
      }
    });
    els.modeFile.addEventListener("click", () => setPlayerMode("file"));

    els.fileInput.addEventListener("change", () => {
      const file = els.fileInput.files && els.fileInput.files[0];
      if (file) handleFile(file);
      els.fileInput.value = "";
    });

    ["dragenter", "dragover"].forEach((type) => {
      els.drop.addEventListener(type, (event) => {
        event.preventDefault();
        els.drop.classList.add("is-over");
      });
    });
    ["dragleave", "drop"].forEach((type) => {
      els.drop.addEventListener(type, (event) => {
        event.preventDefault();
        els.drop.classList.remove("is-over");
      });
    });
    els.drop.addEventListener("drop", (event) => {
      const file = event.dataTransfer && event.dataTransfer.files && event.dataTransfer.files[0];
      if (file) handleFile(file);
    });

    els.volume.addEventListener("input", () => setVolume(Number(els.volume.value) / 100));

    els.seek.addEventListener("input", () => {
      if (state.player.mode !== "file" || !state.media.duration) return;
      state.media.seeking = true;
      const target = (Number(els.seek.value) / 1000) * state.media.duration;
      els.time.textContent = `${fmtTime(target)} / ${fmtTime(state.media.duration)}`;
    });
    els.seek.addEventListener("change", () => {
      if (state.player.mode !== "file" || !state.media.duration) return;
      const target = (Number(els.seek.value) / 1000) * state.media.duration;
      try { els.video.currentTime = target; } catch (err) { /* 忽略 */ }
      state.media.seeking = false;
      updateSeek();
    });

    els.video.addEventListener("loadedmetadata", () => {
      state.media.duration = Number.isFinite(els.video.duration) ? els.video.duration : 0;
      updatePlayerUI();
    });
    els.video.addEventListener("timeupdate", updateSeek);
    els.video.addEventListener("play", () => {
      updatePlayerUI();
      startVisualizer();
    });
    els.video.addEventListener("pause", updatePlayerUI);
    els.video.addEventListener("ended", () => {
      updatePlayerUI();
      setPlayerStatus(`播放結束：${state.media.name}`);
    });
  }

  function bindAiEvents() {
    els.aiBtn.addEventListener("click", openAi);
    els.aiClose.addEventListener("click", () => closeModal(els.aiModal));
    els.aiGenerate.addEventListener("click", generateAiImage);
    els.aiDownload.addEventListener("click", downloadAiImage);
    els.aiStyle.addEventListener("change", () => {
      if (state.image.mode) setAiStatus("風格已變更，按「✨ 生成今日穿搭」重新產生。");
    });
    $$(".mlg-modal-backdrop", els.aiModal).forEach((el) => {
      el.addEventListener("click", () => closeModal(els.aiModal));
    });
  }

  function bindLineEvents() {
    els.lineBtn.addEventListener("click", openLine);
    els.lineClose.addEventListener("click", () => closeModal(els.lineModal));
    els.tabScan.addEventListener("click", () => setLineTab("scan"));
    els.tabBot.addEventListener("click", () => setLineTab("bot"));
    els.refreshSummary.addEventListener("click", () => {
      refreshLineSummary();
      toast("摘要已更新");
    });
    els.copyMessage.addEventListener("click", copyDigest);
    els.webhookSave.addEventListener("click", saveWebhook);
    els.webhookSend.addEventListener("click", sendWebhook);
    $$(".mlg-modal-backdrop", els.lineModal).forEach((el) => {
      el.addEventListener("click", () => closeModal(els.lineModal));
    });
  }

  function bindGlobalEvents() {
    document.addEventListener("keydown", (event) => {
      if (event.key !== "Escape") return;
      if (!els.aiModal.hidden) closeModal(els.aiModal);
      if (!els.lineModal.hidden) closeModal(els.lineModal);
    });
  }

  bindPlayerEvents();
  bindAiEvents();
  bindLineEvents();
  bindGlobalEvents();

  setVolume(0.6);
  els.webhookInput.value = safeGet(WEBHOOK_KEY, "");
  refreshAiContext();

  window.__MAGIC_MIRROR_MLG_API__ = {
    state,
    openPlayer,
    closePlayer,
    togglePlay,
    generateAiImage,
    refreshAiContext,
    openAi,
    openLine,
    buildDigest,
    refreshLineSummary
  };

  console.info("[Magic Mirror] media-line-gen.js 已載入：影音播放／AI 穿搭生圖／LINE 日報");
})();
