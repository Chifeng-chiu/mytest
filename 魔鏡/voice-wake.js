/* =========================================================================
   智慧魔鏡 · 免動手語音喚醒 / 全球重要新聞 外掛 (voice-wake.js)
   -------------------------------------------------------------------------
   - 獨立 IIFE，不修改 index.html、ai-brain.js、party-modes.js
   - A. 「魔鏡」Wake Word 背景監聽 + 指令路由 + 叮咚提示音 + 頂部字幕
   - B. Google News WORLD 頭條（rss2json）+ 離線 5 則備援 + 語音播報前 3 則
   ========================================================================= */
(() => {
  "use strict";

  if (window.__MAGIC_MIRROR_WAKE__) return;
  window.__MAGIC_MIRROR_WAKE__ = true;

  const WORLD_RSS = "https://news.google.com/rss/headlines/section/topic/WORLD?hl=zh-TW&gl=TW&ceid=TW:zh-Hant";
  const RSS2JSON_ENDPOINT = "https://api.rss2json.com/v1/api.json?rss_url=";
  const NEWS_TIMEOUT_MS = 9000;
  const NEWS_TTL_MS = 5 * 60 * 1000;
  const WAKE_COOLDOWN_MS = 2800;

  const FALLBACK_WORLD = [
    {
      title: "全球 AI 治理峰會聚焦模型安全、透明度與跨國監管",
      source: "國際科技",
      pubDate: "",
      link: ""
    },
    {
      title: "半導體供應鏈加速重組，各國推動在地化與多元布局",
      source: "全球產業",
      pubDate: "",
      link: ""
    },
    {
      title: "極端氣候衝擊糧食與能源，國際組織呼籲強化供應韌性",
      source: "國際要聞",
      pubDate: "",
      link: ""
    },
    {
      title: "低軌衛星通訊競爭升溫，偏鄉連網成為新一輪科技戰場",
      source: "全球科技",
      pubDate: "",
      link: ""
    },
    {
      title: "電動車與儲能技術持續突破，帶動綠能投資與電網升級",
      source: "綠能趨勢",
      pubDate: "",
      link: ""
    }
  ];

  const state = {
    enabled: false,
    active: false,
    recognition: null,
    starting: false,
    restartTimer: 0,
    subtitleTimer: 0,
    toastTimer: 0,
    lastWakeAt: 0,
    lastHeard: "",
    suppressUntil: 0,
    wasSpeaking: false,
    speakPoll: 0,
    audioCtx: null,
    news: {
      items: [],
      at: 0,
      loading: false,
      source: "",
      error: ""
    }
  };

  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));
  const pad2 = (n) => String(n).padStart(2, "0");

  function speak(text) {
    const synth = window.speechSynthesis;
    if (!synth || !text) return;
    try {
      synth.cancel();
      const utter = new SpeechSynthesisUtterance(String(text));
      utter.lang = "zh-TW";
      utter.rate = 1;
      utter.pitch = 1.02;
      utter.volume = 1;
      synth.speak(utter);
    } catch (err) {
      /* 忽略語音錯誤 */
    }
  }

  /* ===================== 注入樣式 ===================== */
  const CSS = `
    .vw-tools {
      display: flex;
      align-items: center;
      gap: 6px;
      flex: 0 0 auto;
    }
    .vw-tools--floating {
      position: fixed;
      left: 50%;
      bottom: 62px;
      z-index: 60;
      transform: translateX(-50%);
      padding: 5px;
      border-radius: 999px;
      background: rgba(3, 10, 18, 0.82);
      border: 1px solid rgba(143, 227, 255, 0.2);
      box-shadow: 0 14px 36px rgba(0, 0, 0, 0.46);
      backdrop-filter: blur(16px);
      -webkit-backdrop-filter: blur(16px);
    }

    .vw-btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 5px;
      height: 30px;
      padding: 0 10px;
      border: 1px solid rgba(143, 227, 255, 0.24);
      border-radius: 999px;
      background: rgba(56, 189, 248, 0.06);
      color: rgba(226, 245, 255, 0.86);
      font-family: "Noto Sans TC", "Microsoft JhengHei", "Segoe UI", sans-serif;
      font-size: 10.5px;
      letter-spacing: 0.03em;
      white-space: nowrap;
      cursor: pointer;
      transition: background 0.2s ease, border-color 0.2s ease, color 0.2s ease, box-shadow 0.2s ease;
    }
    .vw-btn:hover,
    .vw-btn:focus-visible {
      border-color: rgba(143, 227, 255, 0.55);
      background: rgba(56, 189, 248, 0.16);
      color: #ffffff;
      outline: none;
    }
    .vw-btn:disabled { cursor: not-allowed; opacity: 0.48; }
    .vw-btn.is-on {
      border-color: rgba(52, 211, 153, 0.55);
      background: rgba(52, 211, 153, 0.12);
      color: #a7f3d0;
      box-shadow: 0 0 18px rgba(52, 211, 153, 0.14);
    }
    .vw-btn b { font-weight: 700; }

    .vw-pulse {
      width: 6px;
      height: 6px;
      border-radius: 50%;
      background: rgba(148, 163, 184, 0.8);
      transition: background 0.2s ease, box-shadow 0.2s ease;
    }
    .vw-btn.is-on .vw-pulse {
      background: #34d399;
      box-shadow: 0 0 9px rgba(52, 211, 153, 0.9);
      animation: vwPulse 1.5s ease-in-out infinite;
    }
    @keyframes vwPulse {
      0%, 100% { opacity: 0.55; transform: scale(0.9); }
      50% { opacity: 1; transform: scale(1.15); }
    }

    #vw-subtitle {
      position: fixed;
      top: 78px;
      left: 50%;
      z-index: 245;
      display: flex;
      align-items: center;
      gap: 8px;
      max-width: min(700px, 82vw);
      padding: 8px 16px;
      border: 1px solid rgba(143, 227, 255, 0.3);
      border-radius: 999px;
      background: rgba(4, 14, 24, 0.92);
      box-shadow: 0 16px 44px rgba(0, 0, 0, 0.5), inset 0 1px 0 rgba(255, 255, 255, 0.06);
      backdrop-filter: blur(16px);
      -webkit-backdrop-filter: blur(16px);
      color: #eaf7ff;
      font-family: "Noto Sans TC", "Microsoft JhengHei", "Segoe UI", sans-serif;
      font-size: 12.5px;
      letter-spacing: 0.03em;
      opacity: 0;
      visibility: hidden;
      transform: translate(-50%, -10px);
      transition: opacity 0.24s ease, transform 0.24s ease, visibility 0.24s ease;
      pointer-events: none;
    }
    #vw-subtitle.is-visible {
      opacity: 1;
      visibility: visible;
      transform: translate(-50%, 0);
    }
    #vw-subtitle.is-wake {
      border-color: rgba(251, 191, 36, 0.5);
      box-shadow: 0 16px 44px rgba(0, 0, 0, 0.5), 0 0 26px rgba(251, 191, 36, 0.16);
    }
    .vw-sub-icon { font-size: 14px; }
    .vw-sub-text {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    #vw-news-modal {
      position: fixed;
      inset: 0;
      z-index: 240;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 18px;
      background: rgba(2, 7, 15, 0.34);
      backdrop-filter: blur(7px) saturate(1.08);
      -webkit-backdrop-filter: blur(7px) saturate(1.08);
      animation: vwFade 0.22s ease both;
    }
    @keyframes vwFade { from { opacity: 0; } to { opacity: 1; } }
    #vw-news-modal[hidden] { display: none !important; }

    .vw-news-backdrop { position: absolute; inset: 0; }

    .vw-news-card {
      position: relative;
      z-index: 1;
      width: min(690px, 95vw);
      max-height: calc(100vh - 40px);
      overflow: auto;
      padding: 16px;
      border: 1px solid rgba(143, 227, 255, 0.24);
      border-radius: 20px;
      background:
        radial-gradient(circle at 6% 0%, rgba(56, 189, 248, 0.16), transparent 36%),
        radial-gradient(circle at 96% 100%, rgba(167, 139, 250, 0.12), transparent 38%),
        linear-gradient(155deg, rgba(10, 19, 34, 0.97), rgba(7, 12, 22, 0.95));
      box-shadow: 0 32px 96px rgba(0, 0, 0, 0.6), inset 0 1px 0 rgba(255, 255, 255, 0.06);
      color: #eef8ff;
      font-family: "Noto Sans TC", "Microsoft JhengHei", "Segoe UI", sans-serif;
      scrollbar-width: thin;
      scrollbar-color: rgba(143, 227, 255, 0.26) transparent;
      animation: vwRise 0.3s cubic-bezier(0.22, 1, 0.36, 1) both;
    }
    @keyframes vwRise {
      from { opacity: 0; transform: translateY(14px) scale(0.986); }
      to { opacity: 1; transform: translateY(0) scale(1); }
    }
    .vw-news-card::-webkit-scrollbar { width: 7px; }
    .vw-news-card::-webkit-scrollbar-thumb { background: rgba(143, 227, 255, 0.22); border-radius: 999px; }

    .vw-news-head {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: 12px;
      margin-bottom: 11px;
    }
    .vw-kicker {
      margin: 0 0 3px;
      font-size: 9px;
      letter-spacing: 0.24em;
      color: #38bdf8;
      text-transform: uppercase;
    }
    .vw-title {
      margin: 0;
      font-size: clamp(19px, 2.4vw, 26px);
      letter-spacing: 0.04em;
    }
    .vw-close {
      flex: 0 0 auto;
      width: 31px;
      height: 31px;
      border: 1px solid rgba(143, 227, 255, 0.2);
      border-radius: 10px;
      background: rgba(255, 255, 255, 0.04);
      color: rgba(214, 236, 255, 0.72);
      cursor: pointer;
      line-height: 1;
    }
    .vw-close:hover { background: rgba(244, 114, 182, 0.16); color: #fff; }

    .vw-news-status {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      margin-bottom: 9px;
    }
    .vw-badge {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      padding: 3px 8px;
      border: 1px solid rgba(143, 227, 255, 0.24);
      border-radius: 999px;
      background: rgba(56, 189, 248, 0.1);
      color: rgba(226, 245, 255, 0.86);
      font-size: 9px;
      letter-spacing: 0.08em;
    }
    .vw-badge.is-live { border-color: rgba(52, 211, 153, 0.42); background: rgba(52, 211, 153, 0.12); color: #a7f3d0; }
    .vw-badge.is-fallback { border-color: rgba(251, 191, 36, 0.42); background: rgba(251, 191, 36, 0.12); color: #fde68a; }
    .vw-time { font-size: 9px; color: rgba(214, 236, 255, 0.56); }

    .vw-news-list {
      display: flex;
      flex-direction: column;
      gap: 6px;
      margin: 0;
      padding: 0;
      list-style: none;
      max-height: 46vh;
      overflow: auto;
    }
    .vw-news-item {
      display: grid;
      grid-template-columns: 28px minmax(0, 1fr) 20px;
      align-items: center;
      gap: 8px;
      width: 100%;
      padding: 9px;
      border: 1px solid rgba(143, 227, 255, 0.1);
      border-radius: 12px;
      background: rgba(255, 255, 255, 0.026);
      color: inherit;
      text-align: left;
      cursor: pointer;
      transition: background 0.2s ease, border-color 0.2s ease;
    }
    .vw-news-item:hover { background: rgba(143, 227, 255, 0.09); border-color: rgba(143, 227, 255, 0.34); }
    .vw-news-item.is-top { border-color: rgba(56, 189, 248, 0.3); background: rgba(56, 189, 248, 0.07); }
    .vw-rank {
      font-family: "Orbitron", "Segoe UI", sans-serif;
      font-size: 10px;
      letter-spacing: 0.06em;
      color: rgba(143, 227, 255, 0.62);
    }
    .vw-news-body { min-width: 0; }
    .vw-news-title {
      display: block;
      overflow: hidden;
      display: -webkit-box;
      -webkit-line-clamp: 2;
      -webkit-box-orient: vertical;
      font-size: 11.5px;
      line-height: 1.55;
    }
    .vw-news-meta {
      display: block;
      margin-top: 3px;
      font-size: 8.5px;
      color: rgba(214, 236, 255, 0.55);
    }
    .vw-news-speak { font-size: 12px; opacity: 0.6; }
    .vw-news-empty {
      padding: 18px;
      text-align: center;
      font-size: 11px;
      line-height: 1.8;
      color: rgba(214, 236, 255, 0.62);
    }

    .vw-actions {
      display: flex;
      flex-wrap: wrap;
      gap: 7px;
      margin-top: 11px;
    }
    .vw-action {
      flex: 1 1 auto;
      padding: 8px 11px;
      border: 1px solid rgba(143, 227, 255, 0.22);
      border-radius: 10px;
      background: rgba(255, 255, 255, 0.04);
      color: #eef8ff;
      font-family: inherit;
      font-size: 10.5px;
      cursor: pointer;
      transition: background 0.2s ease, border-color 0.2s ease;
    }
    .vw-action:hover { background: rgba(143, 227, 255, 0.12); border-color: rgba(143, 227, 255, 0.46); }
    .vw-action--primary {
      border-color: rgba(56, 189, 248, 0.5);
      background: linear-gradient(145deg, rgba(56, 189, 248, 0.24), rgba(167, 139, 250, 0.18));
      font-weight: 600;
    }
    .vw-note {
      margin: 8px 0 0;
      font-size: 9px;
      line-height: 1.65;
      color: rgba(214, 236, 255, 0.52);
    }

    @media (max-width: 720px) {
      .vw-long { display: none; }
      .vw-btn { padding: 0 8px; }
      #vw-subtitle { top: 72px; font-size: 11px; padding: 7px 12px; }
      .vw-news-list { max-height: 40vh; }
    }
    @media (max-width: 480px) {
      .vw-long2 { display: none; }
      .vw-news-card { padding: 12px; }
    }
  `;

  const styleEl = document.createElement("style");
  styleEl.id = "vw-style";
  styleEl.textContent = CSS;
  document.head.appendChild(styleEl);

  /* ===================== 額外樣式（提示吐司） ===================== */
  const extraStyle = document.createElement("style");
  extraStyle.textContent = `
    .vw-toast {
      position: fixed;
      left: 50%;
      bottom: 122px;
      z-index: 64;
      max-width: min(520px, 88vw);
      padding: 8px 16px;
      border: 1px solid rgba(143, 227, 255, 0.26);
      border-radius: 999px;
      background: rgba(4, 14, 24, 0.92);
      box-shadow: 0 14px 36px rgba(0, 0, 0, 0.46);
      backdrop-filter: blur(14px);
      -webkit-backdrop-filter: blur(14px);
      color: #eaf7ff;
      font-family: "Noto Sans TC", "Microsoft JhengHei", "Segoe UI", sans-serif;
      font-size: 11.5px;
      letter-spacing: 0.03em;
      text-align: center;
      opacity: 0;
      visibility: hidden;
      transform: translate(-50%, 10px);
      transition: opacity 0.24s ease, transform 0.24s ease, visibility 0.24s ease;
      pointer-events: none;
    }
    .vw-toast.is-visible {
      opacity: 1;
      visibility: visible;
      transform: translate(-50%, 0);
    }
  `;
  document.head.appendChild(extraStyle);

  /* ===================== 建立 UI ===================== */
  const shell = document.createElement("div");
  shell.className = "vw-shell";
  shell.innerHTML = `
    <div id="vw-subtitle" role="status" aria-live="polite">
      <span class="vw-sub-icon">👂</span>
      <span class="vw-sub-text" id="vw-sub-text">正在聆聽「魔鏡」…</span>
    </div>

    <div id="vw-news-modal" hidden>
      <div class="vw-news-backdrop" data-vw-close></div>
      <section class="vw-news-card" role="dialog" aria-modal="true" aria-labelledby="vw-news-title">
        <header class="vw-news-head">
          <div>
            <p class="vw-kicker">World News · 全球頭條</p>
            <h2 class="vw-title" id="vw-news-title">🌍 全球重要新聞</h2>
          </div>
          <button class="vw-close" type="button" data-vw-close aria-label="關閉全球新聞">✕</button>
        </header>
        <div class="vw-news-status">
          <span class="vw-badge" id="vw-news-badge">載入中…</span>
          <span class="vw-time" id="vw-news-time"></span>
        </div>
        <ul class="vw-news-list" id="vw-news-list"></ul>
        <div class="vw-actions">
          <button class="vw-action vw-action--primary" type="button" id="vw-news-speak">🔊 播報前 3 則</button>
          <button class="vw-action" type="button" id="vw-news-refresh">🔄 重新抓取</button>
          <button class="vw-action" type="button" id="vw-news-shut">關閉</button>
        </div>
        <p class="vw-note">來源：Google News（WORLD）· 透過 rss2json 轉送。若網路或 CORS 失敗，將自動改用內建 5 則國際與科技備援新聞。</p>
      </section>
    </div>

    <div id="vw-toast" class="vw-toast" role="status" aria-live="polite"></div>
  `;
  document.body.appendChild(shell);

  const els = {
    subtitle: $("#vw-subtitle"),
    subText: $("#vw-sub-text"),
    newsModal: $("#vw-news-modal"),
    newsList: $("#vw-news-list"),
    newsBadge: $("#vw-news-badge"),
    newsTime: $("#vw-news-time"),
    newsSpeak: $("#vw-news-speak"),
    newsRefresh: $("#vw-news-refresh"),
    newsShut: $("#vw-news-shut"),
    toast: $("#vw-toast"),
    wakeBtn: null,
    newsBtn: null
  };

  /* ===================== 工具列（掛在底部控制列） ===================== */
  const tools = document.createElement("div");
  tools.className = "vw-tools";
  tools.setAttribute("role", "group");
  tools.setAttribute("aria-label", "語音喚醒與全球新聞");
  tools.innerHTML = `
    <button class="vw-btn" id="vw-wake" type="button" aria-pressed="false" title="點擊開啟免動手語音喚醒（說「魔鏡」）">
      <span class="vw-pulse" aria-hidden="true"></span>
      <span>👂 <span class="vw-long">語音喚醒：</span><b>關</b></span>
    </button>
    <button class="vw-btn" id="vw-news" type="button" title="抓取全球重要新聞並語音播報">
      🌍 <span class="vw-long2">全球新聞</span>
    </button>
  `;

  const arBar = document.getElementById("ar-bar");
  const voiceBtn = arBar ? arBar.querySelector("#voice-btn") : null;
  if (arBar && voiceBtn) {
    voiceBtn.insertAdjacentElement("afterend", tools);
  } else if (arBar) {
    arBar.appendChild(tools);
  } else {
    tools.classList.add("vw-tools--floating");
    document.body.appendChild(tools);
  }

  els.wakeBtn = $("#vw-wake");
  els.newsBtn = $("#vw-news");

  /* ===================== 小工具 ===================== */
  const WAKE_WORDS = ["黑魔鏡", "嘿魔鏡", "小魔鏡", "魔鏡"];
  const CN_ORDINAL = ["一", "二", "三", "四", "五", "六", "七", "八"];

  function escapeHtml(text) {
    return String(text == null ? "" : text)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function showSubtitle(text, opts) {
    if (!els.subtitle || !els.subText) return;
    const options = opts || {};
    els.subText.textContent = String(text || "");
    els.subtitle.classList.add("is-visible");
    els.subtitle.classList.toggle("is-wake", !!options.wake);
    window.clearTimeout(state.subtitleTimer);
    state.subtitleTimer = window.setTimeout(() => {
      els.subtitle.classList.remove("is-visible");
    }, options.hold || 5200);
  }

  function showToast(text, hold) {
    if (!els.toast) return;
    els.toast.textContent = String(text || "");
    els.toast.classList.add("is-visible");
    window.clearTimeout(state.toastTimer);
    state.toastTimer = window.setTimeout(() => {
      els.toast.classList.remove("is-visible");
    }, hold || 3200);
  }

  function stopSpeak() {
    try {
      if (window.speechSynthesis) window.speechSynthesis.cancel();
    } catch (err) {
      /* 忽略 */
    }
  }

  function isSpeaking() {
    const synth = window.speechSynthesis;
    if (synth && (synth.speaking || synth.pending)) return true;
    return Date.now() < state.suppressUntil;
  }

  function speak(text) {
    const synth = window.speechSynthesis;
    const content = String(text || "").trim();
    if (!content) return;
    if (synth) {
      // 先估算朗讀期間，讓喚醒監聽忽略自己的聲音
      state.suppressUntil = Date.now() + Math.min(45000, 900 + content.length * 320);
    }
    if (!synth) return;
    try {
      synth.cancel();
      const utter = new SpeechSynthesisUtterance(content);
      utter.lang = "zh-TW";
      utter.rate = 1;
      utter.pitch = 1.02;
      utter.volume = 1;
      utter.onend = () => {
        state.suppressUntil = Math.max(state.suppressUntil, Date.now() + 420);
      };
      synth.speak(utter);
    } catch (err) {
      state.suppressUntil = 0;
    }
  }

  /* ===================== 叮咚提示音 ===================== */
  function playDing() {
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return;
    try {
      if (!state.audioCtx) state.audioCtx = new AudioCtor();
      const ctx = state.audioCtx;
      if (ctx.state === "suspended" && ctx.resume) ctx.resume();

      const now = ctx.currentTime;
      const tones = [
        { freq: 880, offset: 0, dur: 0.18, gain: 0.16 },
        { freq: 1320, offset: 0.14, dur: 0.26, gain: 0.2 }
      ];

      tones.forEach((tone) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(tone.freq, now + tone.offset);
        gain.gain.setValueAtTime(0.0001, now + tone.offset);
        gain.gain.exponentialRampToValueAtTime(tone.gain, now + tone.offset + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + tone.offset + tone.dur);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + tone.offset);
        osc.stop(now + tone.offset + tone.dur + 0.03);
      });
    } catch (err) {
      /* 忽略音訊錯誤 */
    }
  }

  /* ===================== 語音喚醒辨識 ===================== */
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;

  function updateWakeUI() {
    if (!els.wakeBtn) return;
    const on = state.enabled;
    els.wakeBtn.classList.toggle("is-on", on);
    els.wakeBtn.setAttribute("aria-pressed", on ? "true" : "false");
    els.wakeBtn.innerHTML = `
      <span class="vw-pulse" aria-hidden="true"></span>
      <span>👂 <span class="vw-long">語音喚醒：</span><b>${on ? (state.active ? "開" : "啟動中") : "關"}</b></span>
    `;
    els.wakeBtn.title = on
      ? "點擊關閉免動手語音喚醒"
      : "點擊開啟免動手語音喚醒（說「魔鏡」）";
  }

  function createRecognition() {
    if (!SR) return null;
    const rec = new SR();
    rec.lang = "zh-TW";
    rec.continuous = true;
    rec.interimResults = true;
    rec.maxAlternatives = 1;

    rec.onstart = () => {
      state.active = true;
      state.starting = false;
      updateWakeUI();
    };

    rec.onresult = handleRecognitionResult;

    rec.onerror = (event) => {
      const code = event && event.error ? event.error : "";
      if (code === "not-allowed" || code === "service-not-allowed") {
        state.enabled = false;
        state.active = false;
        updateWakeUI();
        showToast("⚠️ 麥克風權限被拒絕，請允許麥克風後再開啟");
        showSubtitle("⚠️ 需要麥克風權限才能使用語音喚醒", { hold: 4800 });
        return;
      }
      if (code === "audio-capture") {
        showToast("⚠️ 找不到麥克風裝置");
      }
    };

    rec.onend = () => {
      state.active = false;
      state.starting = false;
      updateWakeUI();
      if (!state.enabled) return;
      // 持續監聽：延遲 400ms 自動重啟，避免過於急促
      window.clearTimeout(state.restartTimer);
      state.restartTimer = window.setTimeout(() => {
        if (state.enabled && !state.active) startRecognition();
      }, 400);
    };

    return rec;
  }

  function startRecognition() {
    if (!state.enabled || !SR) return;
    window.clearTimeout(state.restartTimer);
    state.restartTimer = 0;

    if (state.recognition) {
      try {
        state.recognition.onend = null;
        state.recognition.onresult = null;
        state.recognition.onerror = null;
        state.recognition.abort();
      } catch (err) {
        /* 忽略 */
      }
      state.recognition = null;
    }

    const rec = createRecognition();
    if (!rec) return;
    state.recognition = rec;
    state.starting = true;

    try {
      rec.start();
    } catch (err) {
      state.starting = false;
      window.clearTimeout(state.restartTimer);
      state.restartTimer = window.setTimeout(() => {
        if (state.enabled) startRecognition();
      }, 900);
      updateWakeUI();
    }
  }

  function stopRecognition() {
    window.clearTimeout(state.restartTimer);
    state.restartTimer = 0;
    state.starting = false;
    state.active = false;
    const rec = state.recognition;
    state.recognition = null;
    if (rec) {
      try {
        rec.onend = null;
        rec.onresult = null;
        rec.onerror = null;
        rec.abort();
      } catch (err) {
        /* 忽略 */
      }
    }
    updateWakeUI();
  }

  function findWakeWord(text) {
    for (let i = 0; i < WAKE_WORDS.length; i += 1) {
      const word = WAKE_WORDS[i];
      const index = text.indexOf(word);
      if (index >= 0) {
        return { word, index, command: text.slice(index + word.length) };
      }
    }
    return null;
  }

  function normalizeCommand(raw) {
    return String(raw || "")
      .replace(/^[\s,，。、！!？?．.:：;；\-—]+/, "")
      .replace(/\s+/g, " ")
      .replace(/[。！？!?]+$/, "")
      .trim();
  }

  function handleRecognitionResult(event) {
    if (!state.enabled) return;
    if (isSpeaking()) return; // 防止魔鏡聽進自己的聲音

    let finalText = "";
    let interimText = "";
    for (let i = event.resultIndex; i < event.results.length; i += 1) {
      const result = event.results[i];
      const transcript = result && result[0] ? result[0].transcript : "";
      if (!transcript) continue;
      if (result.isFinal) finalText += transcript;
      else interimText += transcript;
    }

    const interim = interimText.replace(/\s+/g, " ").trim();
    if (!finalText) {
      if (interim && findWakeWord(interim)) {
        showSubtitle(`👂 ${interim}`, { hold: 2000, wake: true });
      }
      return;
    }

    const text = finalText.replace(/\s+/g, " ").trim();
    if (!text) return;
    state.lastHeard = text;

    const wake = findWakeWord(text);
    if (!wake) return;

    const now = Date.now();
    if (now - state.lastWakeAt < WAKE_COOLDOWN_MS) return;
    state.lastWakeAt = now;

    playDing();
    showSubtitle(`🎙️ 「${text}」`, { hold: 3600, wake: true });

    const command = normalizeCommand(wake.command);
    routeCommand(command);
  }

  /* ===================== 指令路由 ===================== */
  function pressKey(key) {
    try {
      const event = new KeyboardEvent("keydown", {
        key,
        bubbles: true,
        cancelable: true
      });
      document.dispatchEvent(event);
      return true;
    } catch (err) {
      return false;
    }
  }

  function switchParty(mode, label) {
    let ok = false;
    const party = window.magicMirrorParty;
    if (party && typeof party.setMode === "function") {
      try {
        party.setMode(mode);
        ok = true;
      } catch (err) {
        ok = false;
      }
    }
    if (!ok) {
      const keyMap = { photo: "2", food: "3", lie: "4", signin: "5" };
      ok = !!keyMap[mode] && pressKey(keyMap[mode]);
    }
    showSubtitle(`✨ 已喚醒：${label}`, { hold: 4200 });
    if (!ok) showToast(`⚠️ 找不到「${label}」模式`);
  }

  function openExtraMode(kind) {
    const api = window.__MAGIC_MIRROR_EXTRA_MODES_API__;
    let ok = false;
    if (kind === "community" && api && typeof api.openCommunity === "function") {
      try {
        api.openCommunity();
        ok = true;
      } catch (err) {
        ok = false;
      }
    }
    if (kind === "service" && api && typeof api.openService === "function") {
      try {
        api.openService();
        ok = true;
      } catch (err) {
        ok = false;
      }
    }
    if (!ok) ok = pressKey(kind === "community" ? "6" : "7");
    showSubtitle(kind === "community" ? "📦 社區小魔鏡" : "🤖 客服小魔鏡", { hold: 3600 });
    if (!ok) {
      showToast("⚠️ 對應外掛尚未載入");
      speak("對應的小魔鏡外掛還沒載入。");
    }
  }

  async function askAI(question) {
    const text = String(question || "").trim();
    if (!text) return;
    showSubtitle(`🤖 魔鏡思考中：${text}`, { hold: 7000 });

    const ai = window.magicMirrorAI;
    if (ai && typeof ai.ask === "function") {
      try {
        const reply = await ai.ask(text);
        const answer = reply == null ? "" : String(reply).trim();
        if (answer) {
          // ai-brain.js 會自行朗讀回覆；若沒有出聲則補朗讀
          window.setTimeout(() => {
            if (!isSpeaking()) speak(answer);
          }, 700);
          showSubtitle(`🤖 ${answer}`, { hold: 6000 });
          return;
        }
      } catch (err) {
        /* 改用離線回覆 */
      }
    }

    const fallback = "AI 大腦目前沒有回應，請稍後再試一次。";
    showSubtitle(`🤖 ${fallback}`, { hold: 4200 });
    showToast("⚠️ AI 大腦暫無回應");
    speak(fallback);
  }

  function routeCommand(command) {
    const cmd = String(command || "").trim();

    if (!cmd) {
      const reply = "在呢，有什麼事直接說！";
      showSubtitle(`🗣️ ${reply}`, { hold: 3600, wake: true });
      speak(reply);
      return;
    }

    if (/(全球新聞|國際新聞|世界新聞|國際要聞|全球頭條|新聞)/.test(cmd)) {
      openNews(true);
      return;
    }
    if (/(拍貼|拍照|相片|四格|拍立得)/.test(cmd)) {
      switchParty("photo", "韓系拍貼");
      return;
    }
    if (/(吃什麼|美食|拉霸|午餐|晚餐|吃什麼好)/.test(cmd)) {
      switchParty("food", "美食拉霸");
      return;
    }
    if (/(測謊|說謊|真心話)/.test(cmd)) {
      switchParty("lie", "測謊");
      return;
    }
    if (/(簽到|打卡|簽退)/.test(cmd)) {
      switchParty("signin", "簽到");
      return;
    }
    if (/(社區|包裹|管委會|住戶)/.test(cmd)) {
      openExtraMode("community");
      return;
    }
    if (/(客服|優惠|申辦|報修|會員卡|促銷)/.test(cmd)) {
      openExtraMode("service");
      return;
    }

    askAI(cmd);
  }

  /* ===================== 全球新聞 ===================== */
  function formatNewsTime(value) {
    if (!value) return "";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "";
    return `${pad2(date.getMonth() + 1)}/${pad2(date.getDate())} ${pad2(date.getHours())}:${pad2(date.getMinutes())}`;
  }

  function renderNews(loading) {
    if (!els.newsList) return;

    if (loading) {
      els.newsList.innerHTML = `<li class="vw-news-empty">🌍 正在抓取全球頭條…</li>`;
      if (els.newsBadge) {
        els.newsBadge.className = "vw-badge";
        els.newsBadge.textContent = "載入中…";
      }
      if (els.newsTime) els.newsTime.textContent = "";
      return;
    }

    const items = state.news.items || [];
    const live = state.news.source === "live";

    if (els.newsBadge) {
      els.newsBadge.className = `vw-badge ${live ? "is-live" : "is-fallback"}`;
      els.newsBadge.textContent = live ? "● LIVE 即時頭條" : "● 離線精選";
    }
    if (els.newsTime) {
      const stamp = formatNewsTime(new Date(state.news.at).toISOString());
      els.newsTime.textContent = `${stamp}${state.news.error ? ` · ${state.news.error}` : ""}`;
    }

    if (!items.length) {
      els.newsList.innerHTML = `<li class="vw-news-empty">目前沒有可顯示的新聞，請稍後重新抓取。</li>`;
      return;
    }

    els.newsList.innerHTML = items.map((item, index) => {
      const meta = [item.source, formatNewsTime(item.pubDate)].filter(Boolean).join(" · ");
      return `
        <li>
          <button class="vw-news-item${index < 3 ? " is-top" : ""}" type="button" data-vw-news="${index}" title="點擊朗讀這一則">
            <span class="vw-rank">${pad2(index + 1)}</span>
            <span class="vw-news-body">
              <span class="vw-news-title">${escapeHtml(item.title)}</span>
              ${meta ? `<span class="vw-news-meta">${escapeHtml(meta)}</span>` : ""}
            </span>
            <span class="vw-news-speak" aria-hidden="true">🔊</span>
          </button>
        </li>
      `;
    }).join("");
  }

  async function loadNews(force) {
    const now = Date.now();
    if (!force && state.news.items.length && now - state.news.at < NEWS_TTL_MS) {
      return state.news.items;
    }
    if (state.news.loading) return state.news.items;

    state.news.loading = true;
    renderNews(true);

    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), NEWS_TIMEOUT_MS);

    try {
      const response = await fetch(
        `${RSS2JSON_ENDPOINT}${encodeURIComponent(WORLD_RSS)}`,
        { signal: controller.signal, cache: "no-store" }
      );
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data = await response.json();
      if (!data || data.status !== "ok" || !Array.isArray(data.items)) {
        throw new Error("資料格式異常");
      }

      const items = data.items.map((item) => ({
        title: String(item.title || "")
          .replace(/<[^>]+>/g, "")
          .replace(/\s+/g, " ")
          .trim(),
        source: String(item.author || "Google News").trim() || "Google News",
        pubDate: item.pubDate || "",
        link: item.link || ""
      })).filter((item) => item.title);

      if (items.length < 3) throw new Error("新聞數量不足");

      state.news.items = items.slice(0, 8);
      state.news.source = "live";
      state.news.error = "";
    } catch (err) {
      state.news.items = FALLBACK_WORLD.slice();
      state.news.source = "fallback";
      state.news.error = err && err.name === "AbortError" ? "連線逾時" : "連線失敗";
    } finally {
      window.clearTimeout(timer);
      state.news.loading = false;
      state.news.at = Date.now();
    }

    renderNews();
    return state.news.items;
  }

  function speakNews(count) {
    const limit = count || 3;
    const items = (state.news.items || []).slice(0, limit);
    if (!items.length) {
      const empty = "目前沒有可播報的全球新聞。";
      showSubtitle(`🌍 ${empty}`, { hold: 4000 });
      speak(empty);
      return;
    }

    const parts = items.map((item, index) => {
      const ordinal = CN_ORDINAL[index] || String(index + 1);
      return `第${ordinal}則，${item.title}`;
    });

    const script = `全球重要新聞。${parts.join("。")}。以上是本次全球頭條播報。`;
    showSubtitle(`🌍 正在播報 ${items.length} 則全球頭條…`, { hold: 7000 });
    speak(script);
  }

  async function openNews(autoSpeak) {
    if (!els.newsModal) return;
    els.newsModal.hidden = false;
    showSubtitle("🌍 正在抓取全球重要新聞…", { hold: 5000 });
    await loadNews(false);
    renderNews();
    // 規範：點擊／喚醒後一律朗讀前 3 則（speak() 內會先 cancel 目前語音）
    speakNews(3);
    if (autoSpeak === false) {
      showToast("🌍 全球頭條已更新");
    }
  }

  function closeNews() {
    if (!els.newsModal || els.newsModal.hidden) return;
    els.newsModal.hidden = true;
    stopSpeak();
  }

  /* ===================== 開關 ===================== */
  function enableWake() {
    if (!SR) {
      showToast("⚠️ 此瀏覽器不支援語音喚醒（SpeechRecognition）");
      showSubtitle("⚠️ 此瀏覽器不支援語音喚醒", { hold: 4200 });
      return false;
    }
    if (state.enabled) return true;

    state.enabled = true;
    state.lastWakeAt = 0;
    startRecognition();
    updateWakeUI();
    showToast("👂 語音喚醒已開啟，說「魔鏡」即可");
    showSubtitle("👂 語音喚醒已開啟，請說「魔鏡」", { hold: 4600 });
    speak("語音喚醒已開啟。只要說魔鏡，我就會出現。");
    return true;
  }

  function disableWake() {
    if (!state.enabled) return false;
    state.enabled = false;
    stopRecognition();
    updateWakeUI();
    stopSpeak();
    showToast("👂 語音喚醒已關閉");
    showSubtitle("👂 語音喚醒已關閉", { hold: 2600 });
    return true;
  }

  function toggleWake() {
    if (state.enabled) disableWake();
    else enableWake();
  }

  /* ===================== 事件綁定 ===================== */
  function bindEvents() {
    if (els.wakeBtn) els.wakeBtn.addEventListener("click", toggleWake);
    if (els.newsBtn) els.newsBtn.addEventListener("click", () => openNews(false));

    $$("[data-vw-close]").forEach((node) => {
      node.addEventListener("click", closeNews);
    });
    if (els.newsShut) els.newsShut.addEventListener("click", closeNews);
    if (els.newsSpeak) els.newsSpeak.addEventListener("click", () => speakNews(3));
    if (els.newsRefresh) {
      els.newsRefresh.addEventListener("click", async () => {
        els.newsRefresh.disabled = true;
        await loadNews(true);
        els.newsRefresh.disabled = false;
        showToast(state.news.source === "live" ? "🌍 已更新即時頭條" : "🌍 已改用離線精選新聞");
      });
    }
    if (els.newsList) {
      els.newsList.addEventListener("click", (event) => {
        const btn = event.target.closest("[data-vw-news]");
        if (!btn) return;
        const index = Number(btn.getAttribute("data-vw-news"));
        const item = state.news.items[index];
        if (item) {
          showSubtitle(`🔊 ${item.title}`, { hold: 6000 });
          speak(item.title);
        }
      });
    }

    document.addEventListener("keydown", (event) => {
      if (event.key !== "Escape") return;
      if (els.newsModal && !els.newsModal.hidden) {
        event.preventDefault();
        closeNews();
      }
    }, true);

    document.addEventListener("visibilitychange", () => {
      if (!state.enabled) return;
      if (document.hidden) {
        window.clearTimeout(state.restartTimer);
        state.restartTimer = 0;
        const rec = state.recognition;
        state.recognition = null;
        state.active = false;
        if (rec) {
          try {
            rec.onend = null;
            rec.abort();
          } catch (err) {
            /* 忽略 */
          }
        }
        updateWakeUI();
      } else {
        window.clearTimeout(state.restartTimer);
        state.restartTimer = window.setTimeout(() => {
          if (state.enabled) startRecognition();
        }, 500);
      }
    });

    window.addEventListener("beforeunload", () => {
      state.enabled = false;
      stopRecognition();
    });
  }

  /* ===================== 初始化 ===================== */
  updateWakeUI();
  bindEvents();

  if (!SR) {
    if (els.wakeBtn) {
      els.wakeBtn.title = "此瀏覽器不支援語音喚醒（SpeechRecognition）";
      els.wakeBtn.classList.add("is-unsupported");
    }
    console.warn("[Magic Mirror] voice-wake.js：此瀏覽器不支援 SpeechRecognition，語音喚醒停用。");
  }

  window.__MAGIC_MIRROR_WAKE_API__ = {
    state,
    toggleWake,
    enableWake,
    disableWake,
    startRecognition,
    stopRecognition,
    openNews,
    closeNews,
    loadNews,
    speakNews,
    routeCommand,
    askAI,
    isSpeaking,
    showSubtitle,
    showToast,
    speak,
    playDing
  };

  console.info("[Magic Mirror] voice-wake.js 已載入：👂 魔鏡語音喚醒（6/7 指令整合）＋ 🌍 全球重要新聞");
})();
