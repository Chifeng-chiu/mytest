/* =========================================================================
   智慧魔鏡 · AI 大腦擴充模組 (ai-brain.js)
   -------------------------------------------------------------------------
   ☁️ Google Gemini API  →  💻 本地 Ollama  →  🛡️ 離線規則庫（自動降級）
   - 由 index.html 以 <script src="ai-brain.js"></script> 引入
   - 所有 UI 皆由本檔動態注入，不影響原本的魔鏡版面
   - Gemini API Key 只存在 localStorage，不寫死在程式碼裡
   ========================================================================= */
(() => {
  "use strict";

  if (window.__MAGIC_MIRROR_AI_BRAIN__) return;
  window.__MAGIC_MIRROR_AI_BRAIN__ = true;

  /* ===================== 常數 ===================== */
  const STORAGE = {
    geminiKey: "magicMirrorGeminiKey",
    engine: "magicMirrorAiEngine",
    ollamaModel: "magicMirrorOllamaModel"
  };

  const GEMINI_MODEL = "gemini-2.5-flash";
  const GEMINI_ENDPOINT =
    `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`;

  const OLLAMA_BASES = ["http://localhost:11434", "http://127.0.0.1:11434"];

  const SYSTEM_INSTRUCTION =
    "你是金門大學資工系學生專屬的智慧魔鏡毒舌管家，說話幽默、帶點朋友間的微毒舌但其實很貼心，" +
    "回答請控制在 2~3 句話以內（約 60 字內），方便語音直接朗讀，不要使用 Markdown 符號。";

  const ENGINES = ["auto", "gemini", "ollama", "offline"];
  const ENGINE_LABEL = {
    auto: "🛡️ 自動降級",
    gemini: "☁️ Gemini",
    ollama: "💻 Ollama",
    offline: "🛡️ 離線規則庫"
  };

  const OFFLINE_DEFAULTS = [
    "這題超出我的離線腦容量了，但我猜你只是想被安慰：今天已經夠努力，剩下的交給明天。",
    "我現在是離線模式，查不了網路，但以你的實力，應該還是撐得過去。",
    "沒有雲端大腦的我，只能送你一句：先喝水，再繼續寫扣。",
    "問得好，但我離線。先把眼前那件事做完，別再開新分頁了。",
    "我聽懂了，但我的網路沒聽懂。先確認 Gemini Key 或 Ollama，再問我一次。"
  ];

  /* ===================== 小工具 ===================== */
  function readStorage(key, fallback) {
    try {
      const value = window.localStorage.getItem(key);
      return value === null ? fallback : value;
    } catch (err) {
      return fallback;
    }
  }

  function writeStorage(key, value) {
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

  function getGeminiKey() {
    return String(readStorage(STORAGE.geminiKey, "") || "").trim();
  }

  function hasGeminiKey() {
    return getGeminiKey().length > 0;
  }

  function engineLabel(engine) {
    return ENGINE_LABEL[engine] || ENGINE_LABEL.auto;
  }

  function readText(selector) {
    const el = document.querySelector(selector);
    return el ? String(el.textContent || "").replace(/\s+/g, " ").trim() : "";
  }

  function nowText() {
    const d = new Date();
    const hh = String(d.getHours()).padStart(2, "0");
    const mm = String(d.getMinutes()).padStart(2, "0");
    return `${d.getMonth() + 1} 月 ${d.getDate()} 日 ${hh}:${mm}`;
  }

  function greetingWord() {
    const h = new Date().getHours();
    if (h < 11) return "早安";
    if (h < 18) return "午安";
    return "晚安";
  }

  function cleanReply(text) {
    return String(text || "")
      .replace(/```[\s\S]*?```/g, " ")
      .replace(/[*#`_>~]/g, "")
      .replace(/\s*\n+\s*/g, " ")
      .replace(/\s{2,}/g, " ")
      .replace(/^["「『]+|["」』]+$/g, "")
      .trim()
      .slice(0, 400);
  }

  class AiError extends Error {
    constructor(message, code) {
      super(message);
      this.name = "AiError";
      this.code = code || "AI_ERROR";
      this.userMessage = message;
    }
  }

  /* ===================== 狀態 ===================== */
  const savedEngine = readStorage(STORAGE.engine, "auto");
  const state = {
    engine: ENGINES.includes(savedEngine) ? savedEngine : "auto",
    open: false,
    busy: false,
    listening: false,
    welcomed: false,
    probeStarted: false,
    activeEngine: null,
    lastMirrorText: "",
    offlineIndex: 0,
    ollamaBase: null,
    ollamaModels: [],
    ollamaProbe: null,
    ollamaFailedAt: 0,
    weatherCache: null
  };

  /* ===================== 注入樣式 ===================== */
  const AI_CSS = `
    #ai-brain-toggle {
      position: fixed;
      right: 16px;
      bottom: 96px;
      z-index: 45;
      display: inline-flex;
      align-items: center;
      gap: 7px;
      padding: 9px 14px;
      border: 1px solid rgba(143, 227, 255, 0.3);
      border-radius: 999px;
      background: rgba(3, 10, 18, 0.84);
      box-shadow: 0 12px 34px rgba(0, 0, 0, 0.5), inset 0 0 22px rgba(56, 189, 248, 0.06);
      backdrop-filter: blur(14px);
      -webkit-backdrop-filter: blur(14px);
      color: #eaf6ff;
      font-family: "Noto Sans TC", "Microsoft JhengHei", sans-serif;
      font-size: 12px;
      letter-spacing: 0.08em;
      cursor: pointer;
      transition: border-color 0.2s ease, background 0.2s ease, box-shadow 0.2s ease, opacity 0.2s ease;
    }
    #ai-brain-toggle:hover,
    #ai-brain-toggle:focus-visible {
      border-color: rgba(143, 227, 255, 0.72);
      background: rgba(56, 189, 248, 0.14);
      box-shadow: 0 0 26px rgba(56, 189, 248, 0.24);
      outline: none;
    }
    #ai-brain-toggle.is-hidden {
      opacity: 0;
      visibility: hidden;
      pointer-events: none;
      transform: translateY(6px);
    }

    #ai-brain-panel {
      position: fixed;
      right: 16px;
      bottom: 96px;
      z-index: 45;
      display: none;
      flex-direction: column;
      width: min(372px, calc(100vw - 24px));
      max-height: min(48vh, 520px);
      overflow: hidden;
      border: 1px solid rgba(143, 227, 255, 0.22);
      border-radius: 18px;
      background: linear-gradient(160deg, rgba(8, 18, 30, 0.95), rgba(2, 8, 14, 0.93));
      box-shadow: 0 28px 76px rgba(0, 0, 0, 0.66), inset 0 0 54px rgba(56, 189, 248, 0.045);
      backdrop-filter: blur(20px);
      -webkit-backdrop-filter: blur(20px);
      color: #eaf6ff;
      font-family: "Noto Sans TC", "Microsoft JhengHei", sans-serif;
      font-size: 13px;
    }
    #ai-brain-panel.is-open {
      display: flex;
      animation: ai-brain-rise 0.3s cubic-bezier(0.22, 1, 0.36, 1);
    }
    @keyframes ai-brain-rise {
      from { opacity: 0; transform: translateY(14px) scale(0.985); }
      to   { opacity: 1; transform: translateY(0) scale(1); }
    }

    .ai-head {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: 10px;
      padding: 14px 15px 12px;
      border-bottom: 1px solid rgba(143, 227, 255, 0.12);
      background: linear-gradient(180deg, rgba(56, 189, 248, 0.07), transparent);
    }
    .ai-title {
      margin: 0;
      font-size: 14px;
      font-weight: 500;
      letter-spacing: 0.1em;
      color: #ffffff;
    }
    .ai-engine-state {
      display: flex;
      align-items: center;
      gap: 6px;
      margin: 5px 0 0;
      font-family: "Orbitron", "Segoe UI", sans-serif;
      font-size: 9px;
      letter-spacing: 0.08em;
      color: rgba(226, 244, 255, 0.46);
    }
    .ai-engine-state::before {
      content: "";
      width: 6px;
      height: 6px;
      border-radius: 50%;
      background: rgba(143, 227, 255, 0.5);
      box-shadow: 0 0 8px rgba(143, 227, 255, 0.6);
      flex: 0 0 auto;
    }
    .ai-engine-state[data-tone="ok"] { color: rgba(134, 239, 172, 0.85); }
    .ai-engine-state[data-tone="ok"]::before { background: #4ade80; box-shadow: 0 0 9px rgba(74, 222, 128, 0.8); }
    .ai-engine-state[data-tone="warn"] { color: rgba(253, 224, 71, 0.85); }
    .ai-engine-state[data-tone="warn"]::before { background: #facc15; box-shadow: 0 0 9px rgba(250, 204, 21, 0.8); }
    .ai-engine-state[data-tone="bad"] { color: rgba(252, 165, 165, 0.9); }
    .ai-engine-state[data-tone="bad"]::before { background: #f87171; box-shadow: 0 0 9px rgba(248, 113, 113, 0.8); }
    .ai-engine-state[data-tone="busy"]::before { animation: ai-brain-pulse 1s ease-in-out infinite; }
    @keyframes ai-brain-pulse {
      0%, 100% { opacity: 0.25; transform: scale(0.85); }
      50%      { opacity: 1; transform: scale(1.12); }
    }

    .ai-head-btns { display: flex; gap: 5px; flex: 0 0 auto; }
    .ai-icon-btn {
      width: 27px;
      height: 27px;
      padding: 0;
      border: 1px solid rgba(143, 227, 255, 0.2);
      border-radius: 8px;
      background: rgba(0, 0, 0, 0.3);
      color: rgba(226, 244, 255, 0.66);
      font-size: 13px;
      line-height: 1;
      cursor: pointer;
      transition: color 0.2s ease, border-color 0.2s ease, background 0.2s ease;
    }
    .ai-icon-btn:hover,
    .ai-icon-btn:focus-visible {
      color: #ffffff;
      border-color: rgba(143, 227, 255, 0.6);
      background: rgba(56, 189, 248, 0.16);
      outline: none;
    }

    .ai-engine-row {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 10px 15px;
      border-bottom: 1px solid rgba(143, 227, 255, 0.08);
    }
    .ai-engine-row label {
      flex: 0 0 auto;
      font-size: 10px;
      letter-spacing: 0.12em;
      color: rgba(143, 227, 255, 0.55);
    }
    #ai-engine {
      flex: 1 1 auto;
      min-width: 0;
      padding: 7px 9px;
      border: 1px solid rgba(143, 227, 255, 0.2);
      border-radius: 9px;
      background: rgba(0, 0, 0, 0.42);
      color: #eaf6ff;
      font-family: inherit;
      font-size: 11.5px;
      color-scheme: dark;
      cursor: pointer;
    }
    #ai-engine:focus-visible { outline: 1px solid rgba(143, 227, 255, 0.6); outline-offset: 1px; }
    #ai-engine option { background: #061019; color: #eaf6ff; }

    .ai-log {
      flex: 1 1 auto;
      min-height: 90px;
      max-height: 22vh;
      overflow-y: auto;
      overscroll-behavior: contain;
      display: flex;
      flex-direction: column;
      gap: 8px;
      padding: 12px 14px;
      scrollbar-width: thin;
      scrollbar-color: rgba(143, 227, 255, 0.26) transparent;
    }
    .ai-log::-webkit-scrollbar { width: 4px; }
    .ai-log::-webkit-scrollbar-thumb { background: rgba(143, 227, 255, 0.26); border-radius: 99px; }

    .ai-msg {
      max-width: 92%;
      padding: 8px 10px;
      border: 1px solid rgba(143, 227, 255, 0.12);
      border-radius: 11px;
      background: rgba(255, 255, 255, 0.04);
      animation: ai-msg-in 0.24s ease;
    }
    @keyframes ai-msg-in {
      from { opacity: 0; transform: translateY(5px); }
      to   { opacity: 1; transform: translateY(0); }
    }
    .ai-msg--user {
      align-self: flex-end;
      border-color: rgba(143, 227, 255, 0.34);
      background: rgba(56, 189, 248, 0.13);
      border-bottom-right-radius: 4px;
    }
    .ai-msg--ai {
      align-self: flex-start;
      border-color: rgba(143, 227, 255, 0.18);
      background: linear-gradient(150deg, rgba(8, 22, 36, 0.9), rgba(3, 10, 18, 0.7));
      border-bottom-left-radius: 4px;
    }
    .ai-msg--sys {
      align-self: stretch;
      max-width: 100%;
      padding: 4px 2px;
      border: 0;
      background: none;
      font-size: 10.5px;
      line-height: 1.6;
      color: rgba(226, 244, 255, 0.4);
    }
    .ai-msg--err {
      align-self: stretch;
      max-width: 100%;
      border-color: rgba(248, 113, 113, 0.36);
      background: rgba(248, 113, 113, 0.09);
      color: #fecaca;
    }
    .ai-msg-role {
      display: block;
      margin-bottom: 3px;
      font-family: "Orbitron", "Segoe UI", sans-serif;
      font-size: 7.5px;
      letter-spacing: 0.16em;
      text-transform: uppercase;
      color: rgba(143, 227, 255, 0.5);
    }
    .ai-msg--user .ai-msg-role { color: rgba(143, 227, 255, 0.72); text-align: right; }
    .ai-msg--err .ai-msg-role { color: rgba(252, 165, 165, 0.8); }
    .ai-msg--sys .ai-msg-role { display: none; }
    .ai-msg-text {
      margin: 0;
      font-size: 12.5px;
      font-weight: 300;
      line-height: 1.75;
      letter-spacing: 0.02em;
      white-space: pre-wrap;
      word-break: break-word;
    }
    .ai-msg.is-thinking .ai-msg-text::after {
      content: "…";
      animation: ai-dots 1.1s steps(4, end) infinite;
    }
    @keyframes ai-dots {
      0%   { opacity: 0.2; }
      50%  { opacity: 1; }
      100% { opacity: 0.2; }
    }

    .ai-vision-wrap { padding: 0 14px 10px; }
    #ai-vision {
      width: 100%;
      padding: 10px 12px;
      border: 1px solid rgba(143, 227, 255, 0.32);
      border-radius: 11px;
      background: linear-gradient(120deg, rgba(56, 189, 248, 0.16), rgba(167, 139, 250, 0.14));
      color: #eaf6ff;
      font-family: inherit;
      font-size: 12px;
      letter-spacing: 0.04em;
      cursor: pointer;
      transition: border-color 0.2s ease, box-shadow 0.2s ease, transform 0.15s ease;
    }
    #ai-vision:hover,
    #ai-vision:focus-visible {
      border-color: rgba(143, 227, 255, 0.8);
      box-shadow: 0 0 24px rgba(56, 189, 248, 0.24);
      outline: none;
    }
    #ai-vision:active { transform: scale(0.99); }
    #ai-vision:disabled { opacity: 0.45; cursor: wait; }

    .ai-form {
      display: grid;
      grid-template-columns: 1fr auto auto;
      gap: 6px;
      padding: 10px 14px 8px;
      border-top: 1px solid rgba(143, 227, 255, 0.1);
    }
    #ai-input {
      min-width: 0;
      padding: 9px 11px;
      border: 1px solid rgba(143, 227, 255, 0.2);
      border-radius: 10px;
      background: rgba(0, 0, 0, 0.42);
      color: #f2f8ff;
      font-family: inherit;
      font-size: 12px;
    }
    #ai-input::placeholder { color: rgba(226, 244, 255, 0.28); }
    #ai-input:focus { outline: 1px solid rgba(143, 227, 255, 0.55); outline-offset: 0; }
    .ai-send,
    .ai-mic {
      padding: 0 11px;
      border: 1px solid rgba(143, 227, 255, 0.34);
      border-radius: 10px;
      background: rgba(56, 189, 248, 0.16);
      color: #eaf6ff;
      font-family: inherit;
      font-size: 12px;
      line-height: 1;
      cursor: pointer;
      transition: background 0.2s ease, border-color 0.2s ease;
    }
    .ai-send:hover, .ai-mic:hover,
    .ai-send:focus-visible, .ai-mic:focus-visible {
      background: rgba(56, 189, 248, 0.3);
      border-color: rgba(143, 227, 255, 0.7);
      outline: none;
    }
    .ai-send:disabled, .ai-mic:disabled { opacity: 0.4; cursor: wait; }
    .ai-mic {
      width: 38px;
      padding: 0;
      font-size: 15px;
      background: rgba(0, 0, 0, 0.3);
    }
    .ai-mic.is-listening {
      border-color: rgba(248, 113, 113, 0.8);
      background: rgba(248, 113, 113, 0.18);
      animation: ai-mic-pulse 1.4s ease-out infinite;
    }
    @keyframes ai-mic-pulse {
      0%   { box-shadow: 0 0 0 0 rgba(248, 113, 113, 0.5); }
      70%  { box-shadow: 0 0 0 9px rgba(248, 113, 113, 0); }
      100% { box-shadow: 0 0 0 0 rgba(248, 113, 113, 0); }
    }

    .ai-foot {
      margin: 0;
      padding: 0 15px 12px;
      font-size: 9.5px;
      line-height: 1.55;
      letter-spacing: 0.03em;
      color: rgba(226, 244, 255, 0.28);
    }

    .ai-modal {
      position: fixed;
      inset: 0;
      z-index: 80;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 20px;
      background: rgba(0, 4, 8, 0.62);
      backdrop-filter: blur(6px);
      -webkit-backdrop-filter: blur(6px);
      animation: ai-msg-in 0.2s ease;
    }
    .ai-modal[hidden] { display: none !important; }
    .ai-modal-card {
      width: min(380px, 92vw);
      padding: 20px;
      border: 1px solid rgba(143, 227, 255, 0.26);
      border-radius: 16px;
      background: linear-gradient(160deg, rgba(10, 22, 36, 0.98), rgba(3, 10, 18, 0.98));
      box-shadow: 0 30px 80px rgba(0, 0, 0, 0.7);
      color: #eaf6ff;
      font-family: "Noto Sans TC", "Microsoft JhengHei", sans-serif;
    }
    .ai-modal-title {
      margin: 0;
      font-size: 14px;
      letter-spacing: 0.08em;
    }
    .ai-modal-desc {
      margin: 9px 0 14px;
      font-size: 11px;
      line-height: 1.75;
      color: rgba(226, 244, 255, 0.5);
    }
    #ai-key-input {
      width: 100%;
      padding: 10px 11px;
      border: 1px solid rgba(143, 227, 255, 0.24);
      border-radius: 10px;
      background: rgba(0, 0, 0, 0.5);
      color: #ffffff;
      font-family: "Orbitron", monospace;
      font-size: 12px;
      letter-spacing: 0.04em;
    }
    #ai-key-input:focus { outline: 1px solid rgba(143, 227, 255, 0.65); }
    .ai-key-error {
      min-height: 15px;
      margin: 7px 0 0;
      font-size: 10.5px;
      color: #fca5a5;
    }
    .ai-modal-actions {
      display: flex;
      justify-content: flex-end;
      gap: 7px;
      margin-top: 12px;
    }
    .ai-mini {
      padding: 8px 13px;
      border: 1px solid rgba(143, 227, 255, 0.26);
      border-radius: 9px;
      background: rgba(0, 0, 0, 0.3);
      color: rgba(234, 246, 255, 0.78);
      font-family: inherit;
      font-size: 11.5px;
      cursor: pointer;
      transition: background 0.2s ease, border-color 0.2s ease, color 0.2s ease;
    }
    .ai-mini:hover, .ai-mini:focus-visible {
      color: #ffffff;
      border-color: rgba(143, 227, 255, 0.66);
      background: rgba(56, 189, 248, 0.16);
      outline: none;
    }
    .ai-mini--primary {
      border-color: rgba(143, 227, 255, 0.6);
      background: rgba(56, 189, 248, 0.24);
      color: #ffffff;
    }
    .ai-modal-hint {
      margin: 12px 0 0;
      font-size: 9.5px;
      letter-spacing: 0.04em;
      color: rgba(226, 244, 255, 0.3);
    }

    @media (max-width: 520px) {
      #ai-brain-panel {
        right: 8px;
        left: 8px;
        width: auto;
        bottom: 88px;
        max-height: 58vh;
      }
      #ai-brain-toggle { right: 10px; bottom: 92px; padding: 8px 12px; font-size: 11px; }
      .ai-log { max-height: 26vh; }
    }
    @media (prefers-reduced-motion: reduce) {
      #ai-brain-panel.is-open,
      .ai-msg,
      #ai-brain-toggle,
      .ai-mic.is-listening { animation: none !important; }
    }
  `;

  /* ===================== 注入 DOM ===================== */
  const styleEl = document.createElement("style");
  styleEl.id = "ai-brain-style";
  styleEl.textContent = AI_CSS;
  document.head.appendChild(styleEl);

  const panel = document.createElement("section");
  panel.id = "ai-brain-panel";
  panel.className = "ai-panel";
  panel.setAttribute("aria-label", "AI 智慧大腦對話面板");
  panel.innerHTML = `
    <header class="ai-head">
      <div>
        <p class="ai-title">🧠 AI 智慧大腦</p>
        <p id="ai-engine-state" class="ai-engine-state" data-tone="idle">自動偵測中…</p>
      </div>
      <div class="ai-head-btns">
        <button id="ai-key-btn" class="ai-icon-btn" type="button" aria-label="設定 Gemini API Key" title="設定 Gemini API Key">🔑</button>
        <button id="ai-close-btn" class="ai-icon-btn" type="button" aria-label="收合 AI 面板" title="收合">✕</button>
      </div>
    </header>

    <div class="ai-engine-row">
      <label for="ai-engine">ENGINE</label>
      <select id="ai-engine" aria-label="選擇 AI 引擎">
        <option value="auto">🛡️ 自動降級（Gemini → Ollama → 離線）</option>
        <option value="gemini">☁️ Google Gemini API</option>
        <option value="ollama">💻 本地 Ollama</option>
        <option value="offline">🛡️ 離線規則庫</option>
      </select>
    </div>

    <div id="ai-log" class="ai-log" role="log" aria-live="polite"></div>

    <div class="ai-vision-wrap">
      <button id="ai-vision" type="button">📸 Gemini 視覺穿搭與氣色鑑定</button>
    </div>

    <form id="ai-form" class="ai-form" autocomplete="off">
      <input id="ai-input" type="text" maxlength="220" placeholder="問我任何事，例如：今天適合穿什麼？" aria-label="輸入想問 AI 的問題">
      <button id="ai-send" class="ai-send" type="submit">💬 傳送</button>
      <button id="ai-mic" class="ai-mic" type="button" aria-label="語音提問" title="語音提問">🎙️</button>
    </form>

    <p class="ai-foot">API Key 只存在這台裝置的 localStorage｜Gemini 失敗會自動改用 Ollama，再不行就用離線規則庫。</p>
  `;

  const toggleBtn = document.createElement("button");
  toggleBtn.id = "ai-brain-toggle";
  toggleBtn.type = "button";
  toggleBtn.setAttribute("aria-expanded", "false");
  toggleBtn.setAttribute("aria-controls", "ai-brain-panel");
  toggleBtn.textContent = "🧠 AI 管家";

  const keyModal = document.createElement("div");
  keyModal.id = "ai-key-modal";
  keyModal.className = "ai-modal";
  keyModal.hidden = true;
  keyModal.innerHTML = `
    <div class="ai-modal-card" role="dialog" aria-modal="true" aria-labelledby="ai-key-title">
      <p id="ai-key-title" class="ai-modal-title">🔑 Gemini API Key</p>
      <p class="ai-modal-desc">貼上你的 Google AI Studio API Key。它只會存在這台裝置的 localStorage，不會寫進程式碼，也不會傳到其他地方。</p>
      <input id="ai-key-input" type="password" autocomplete="off" spellcheck="false" placeholder="AIza…">
      <p id="ai-key-error" class="ai-key-error" role="alert"></p>
      <div class="ai-modal-actions">
        <button id="ai-key-clear" class="ai-mini" type="button">清除</button>
        <button id="ai-key-cancel" class="ai-mini" type="button">取消</button>
        <button id="ai-key-save" class="ai-mini ai-mini--primary" type="button">儲存</button>
      </div>
      <p class="ai-modal-hint">取得 Key：aistudio.google.com/apikey</p>
    </div>
  `;

  document.body.append(panel, toggleBtn, keyModal);

  const els = {
    panel,
    toggle: toggleBtn,
    close: document.getElementById("ai-close-btn"),
    keyBtn: document.getElementById("ai-key-btn"),
    engine: document.getElementById("ai-engine"),
    engineState: document.getElementById("ai-engine-state"),
    log: document.getElementById("ai-log"),
    vision: document.getElementById("ai-vision"),
    form: document.getElementById("ai-form"),
    input: document.getElementById("ai-input"),
    send: document.getElementById("ai-send"),
    mic: document.getElementById("ai-mic"),
    keyModal,
    keyInput: document.getElementById("ai-key-input"),
    keyError: document.getElementById("ai-key-error"),
    keySave: document.getElementById("ai-key-save"),
    keyClear: document.getElementById("ai-key-clear"),
    keyCancel: document.getElementById("ai-key-cancel")
  };

  /* ===================== UI 輔助 ===================== */
  const ROLE_LABEL = { user: "YOU", ai: "MIRROR", sys: "SYSTEM", err: "ERROR" };

  function setEngineState(text, tone) {
    els.engineState.textContent = text;
    els.engineState.dataset.tone = tone || "idle";
  }

  function appendMsg(role, text, extraClass) {
    const row = document.createElement("div");
    row.className = `ai-msg ai-msg--${role}`;
    if (extraClass) row.classList.add(extraClass);

    const roleEl = document.createElement("span");
    roleEl.className = "ai-msg-role";
    roleEl.textContent = ROLE_LABEL[role] || "SYSTEM";

    const body = document.createElement("p");
    body.className = "ai-msg-text";
    body.textContent = text;

    row.append(roleEl, body);
    els.log.appendChild(row);

    while (els.log.children.length > 14) {
      els.log.firstElementChild.remove();
    }

    els.log.scrollTop = els.log.scrollHeight;
    return row;
  }

  function setBusy(busy) {
    state.busy = busy;
    els.send.disabled = busy;
    els.mic.disabled = busy;
    els.vision.disabled = busy;
    els.panel.classList.toggle("is-busy", busy);
  }

  function syncEngineUI() {
    els.engine.value = state.engine;

    if (state.activeEngine) {
      setEngineState(`LAST · ${engineLabel(state.activeEngine)}`, state.activeEngine === "offline" ? "warn" : "ok");
      return;
    }

    if (state.engine === "auto") {
      setEngineState(
        hasGeminiKey() ? "AUTO · Gemini 就緒，失敗自動降級" : "AUTO · 未設 Key，優先嘗試 Ollama",
        "idle"
      );
      return;
    }

    if (state.engine === "gemini") {
      setEngineState(hasGeminiKey() ? "GEMINI · Key 已設定" : "GEMINI · 尚未設定 Key", hasGeminiKey() ? "ok" : "warn");
      return;
    }

    if (state.engine === "ollama") {
      setEngineState("OLLAMA · 本地推論", "idle");
      return;
    }

    setEngineState("OFFLINE · 內建規則庫", "warn");
  }

  /* ===================== 天氣資料（優先讀魔鏡既有面板） ===================== */
  function weatherCodeText(code) {
    if (code === 0) return "晴朗";
    if (code === 1) return "大致晴朗";
    if (code === 2) return "局部多雲";
    if (code === 3) return "陰天";
    if (code === 45 || code === 48) return "有霧";
    if (code >= 51 && code <= 57) return "毛毛雨";
    if (code >= 61 && code <= 67) return "下雨";
    if (code >= 71 && code <= 77) return "下雪";
    if (code >= 80 && code <= 82) return "陣雨";
    if (code >= 95) return "雷雨";
    return "天氣未知";
  }

  async function getWeather() {
    const tempText = readText("#weather-temp");
    const condText = readText("#weather-cond-text");
    const metaText = readText("#weather-meta");

    if (/^-?\d+(\.\d+)?$/.test(tempText)) {
      const temp = Number(tempText);
      return {
        temp,
        cond: condText || "天氣未知",
        summary: `金門現在 ${tempText}°C、${condText || "天氣未知"}${metaText ? `（${metaText}）` : ""}`
      };
    }

    if (state.weatherCache && Date.now() - state.weatherCache.at < 5 * 60 * 1000) {
      return state.weatherCache.data;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 6000);

    try {
      const params = new URLSearchParams({
        latitude: "24.44",
        longitude: "118.32",
        current: "temperature_2m,apparent_temperature,relative_humidity_2m,is_day,weather_code",
        daily: "precipitation_probability_max",
        forecast_days: "1",
        timezone: "Asia/Taipei"
      });

      const res = await fetch(`https://api.open-meteo.com/v1/forecast?${params}`, {
        signal: controller.signal,
        cache: "no-store"
      });
      if (!res.ok) throw new Error(`Weather HTTP ${res.status}`);

      const data = await res.json();
      const current = data && data.current ? data.current : null;
      if (!current || typeof current.temperature_2m !== "number") {
        throw new Error("Invalid weather payload");
      }

      const temp = Math.round(current.temperature_2m);
      const cond = weatherCodeText(Number(current.weather_code));
      const details = [];
      if (typeof current.apparent_temperature === "number") {
        details.push(`體感 ${Math.round(current.apparent_temperature)}°`);
      }
      if (typeof current.relative_humidity_2m === "number") {
        details.push(`濕度 ${Math.round(current.relative_humidity_2m)}%`);
      }

      const result = {
        temp,
        cond,
        summary: `金門現在 ${temp}°C、${cond}${details.length ? `（${details.join(" · ")}）` : ""}`
      };

      state.weatherCache = { at: Date.now(), data: result };
      return result;
    } catch (err) {
      return {
        temp: null,
        cond: "天氣未知",
        summary: "金門天氣資料暫時無法取得"
      };
    } finally {
      window.clearTimeout(timer);
    }
  }

  /* ===================== 鏡頭擷取（Gemini 視覺用） ===================== */
  function getVideo() {
    const video = document.getElementById("camera");
    return video && video.videoWidth > 0 ? video : null;
  }

  function cameraReady() {
    const video = getVideo();
    return Boolean(video && video.readyState >= 2);
  }

  function computeStats(ctx, width, height) {
    try {
      const data = ctx.getImageData(0, 0, width, height).data;
      let sum = 0;
      let sumSq = 0;
      let count = 0;
      let centerSum = 0;
      let centerCount = 0;
      let edgeSum = 0;
      let edgeCount = 0;

      for (let y = 0; y < height; y += 2) {
        for (let x = 0; x < width; x += 2) {
          const i = (y * width + x) * 4;
          const lum = 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];

          sum += lum;
          sumSq += lum * lum;
          count += 1;

          const inCenter =
            x > width * 0.28 && x < width * 0.72 &&
            y > height * 0.2 && y < height * 0.68;

          if (inCenter) {
            centerSum += lum;
            centerCount += 1;
          } else {
            edgeSum += lum;
            edgeCount += 1;
          }
        }
      }

      if (!count) return null;

      const avg = sum / count;
      return {
        avg,
        contrast: Math.sqrt(Math.max(0, sumSq / count - avg * avg)),
        center: centerCount ? centerSum / centerCount : avg,
        edge: edgeCount ? edgeSum / edgeCount : avg
      };
    } catch (err) {
      return null;
    }
  }

  function captureFrame() {
    const video = getVideo();
    if (!video) return null;

    const maxSide = 768;
    const scale = Math.min(1, maxSide / Math.max(video.videoWidth, video.videoHeight));
    const width = Math.max(1, Math.round(video.videoWidth * scale));
    const height = Math.max(1, Math.round(video.videoHeight * scale));

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;

    const ctx = canvas.getContext("2d");
    if (!ctx) return null;

    try {
      ctx.drawImage(video, 0, 0, width, height);
    } catch (err) {
      return null;
    }

    let image = "";
    try {
      image = canvas.toDataURL("image/jpeg", 0.86).split(",")[1] || "";
    } catch (err) {
      return null;
    }

    if (!image) return null;
    return { image, stats: computeStats(ctx, width, height) };
  }

  /* ===================== Prompt 組裝 ===================== */
  function buildTextPrompt(userText, weather) {
    return (
      `現在時間是 ${nowText()}，${weather.summary}。` +
      `使用者對魔鏡管家說：「${userText}」。` +
      "請用繁體中文、口語化、像朋友一樣回答。"
    );
  }

  function buildVisionPrompt(weather) {
    return (
      `現在時間是 ${nowText()}，${weather.summary}。` +
      "這是魔鏡鏡頭前的即時畫面。請看著畫面中的本人，針對他目前的穿搭、髮型、表情與精神氣色，" +
      "用 2 到 3 句毒舌但貼心的方式點評，最後給一個具體可行的改善建議。" +
      "若畫面裡沒有人，就吐槽他躲去哪裡了。不要提到你在分析圖片。"
    );
  }

  /* ===================== 語音朗讀（先 cancel 再播） ===================== */
  let voiceCache = null;

  if ("speechSynthesis" in window) {
    const resetVoices = () => {
      voiceCache = null;
    };
    if (typeof window.speechSynthesis.addEventListener === "function") {
      window.speechSynthesis.addEventListener("voiceschanged", resetVoices);
    } else {
      window.speechSynthesis.onvoiceschanged = resetVoices;
    }
  }

  function pickZhVoice() {
    if (!("speechSynthesis" in window)) return null;
    if (voiceCache) return voiceCache;

    const voices = window.speechSynthesis.getVoices() || [];
    voiceCache =
      voices.find((voice) => /^zh[-_]TW/i.test(voice.lang)) ||
      voices.find((voice) => /^zh[-_]Hant/i.test(voice.lang)) ||
      voices.find((voice) => /^zh/i.test(voice.lang)) ||
      null;

    return voiceCache;
  }

  function speak(text) {
    if (!("speechSynthesis" in window) || !text) return;

    const clean = cleanReply(text);
    if (!clean) return;

    try {
      window.speechSynthesis.cancel();

      const utterance = new SpeechSynthesisUtterance(clean);
      utterance.lang = "zh-TW";
      utterance.rate = 1;
      utterance.pitch = 0.94;
      utterance.volume = 1;

      const voice = pickZhVoice();
      if (voice) utterance.voice = voice;

      window.speechSynthesis.speak(utterance);
    } catch (err) {
      console.warn("[AI Brain] 語音朗讀失敗：", err);
    }
  }

  /* ===================== 把回覆寫進魔鏡中央台詞區 ===================== */
  function showInMirror(text) {
    const stage = document.getElementById("advice");
    const typed = document.getElementById("advice-typed");
    if (!typed) return;

    const write = () => {
      if (stage) {
        stage.hidden = false;
        stage.classList.add("is-done");
      }
      typed.textContent = text;
      state.lastMirrorText = text;
    };

    const typing =
      stage &&
      !stage.hidden &&
      !stage.classList.contains("is-done") &&
      typed.textContent.trim() &&
      typed.textContent !== state.lastMirrorText;

    if (!typing) {
      write();
      return;
    }

    let waited = 0;
    const timer = window.setInterval(() => {
      waited += 150;
      if (stage.hidden || stage.classList.contains("is-done") || waited > 7000) {
        window.clearInterval(timer);
        write();
      }
    }, 150);
  }

  /* ===================== 離線規則庫 ===================== */
  function outfitLine(temp) {
    if (typeof temp !== "number") {
      return "天氣抓不到，帶件薄外套和傘，至少不會太狼狽。";
    }
    if (temp >= 30) return `${temp} 度熱成這樣，短袖加防曬，別跟太陽硬碰硬。`;
    if (temp >= 24) return `${temp} 度還算舒服，T 恤加件薄外套，晚上溫差別鐵齒。`;
    if (temp >= 18) return `${temp} 度有點涼，薄外套穿著，別只穿一件耍帥。`;
    return `${temp} 度冷成這樣，防風外套和圍巾都給我上身。`;
  }

  function offlineVision(stats, weather) {
    if (!stats) {
      return `鏡頭沒畫面，我連你的臉都看不到，還想鑑定？先按「點擊啟動魔鏡」。${outfitLine(weather.temp)}`;
    }

    let light;
    if (stats.avg < 42) {
      light = "畫面暗成這樣，你是想省電還是想省人生？先把燈打開。";
    } else if (stats.avg > 208) {
      light = "亮成這樣，鏡頭都快被你閃瞎了，往旁邊站一點。";
    } else if (stats.center < stats.edge * 0.62) {
      light = "你背後的光太強，整張臉像在演懺悔戲，換個方向站。";
    } else if (stats.contrast < 18) {
      light = "畫面灰濛濛的，鏡頭該擦了，還是你今天心情也一樣？";
    } else {
      light = "光線還行，至少看得出你今天有出門見人。";
    }

    return `${light} ${outfitLine(weather.temp)}`;
  }

  function offlineAnswer(question, options) {
    const opts = options || {};
    const weather = opts.weather || { temp: null, summary: "金門天氣資料暫時無法取得" };

    if (opts.vision) return offlineVision(opts.stats, weather);

    const q = String(question || "");
    if (!q.trim()) return "你什麼都沒問，是要我通靈嗎？";

    if (/你好|嗨|哈囉|早安|午安|晚安|在嗎|hello|^hi$/i.test(q)) {
      return `${greetingWord()}，魔鏡在。${outfitLine(weather.temp)}`;
    }

    if (/天氣|下雨|雨傘|穿搭|穿什麼|外套|很冷|好熱|溫差/.test(q)) {
      return `${outfitLine(weather.temp)} 現在${weather.summary.replace(/^金門現在\s*/, "")}。`;
    }

    if (/運勢|運氣|星座/.test(q)) {
      const quip = readText("#fortune-quip");
      const stars = document.querySelectorAll("#fortune-stars .star.is-on").length;
      if (quip) return `今天 ${stars || "?"} 顆星。${quip}`;
      return "離線模式看不到星象，但以你的作息，大概兩顆星，其中一顆還是同情分。";
    }

    if (/新聞|時事|頭條/.test(q)) {
      const titles = Array.from(document.querySelectorAll("#ticker-track .ticker-item"))
        .slice(0, 2)
        .map((el) => el.textContent.replace(/\s+/g, " ").trim())
        .filter(Boolean);
      if (titles.length) return `離線新聞台：${titles.join("；")}。`;
      return "離線新聞台暫時沒有訊號，但世界應該還在轉。";
    }

    if (/待辦|行程|要做什麼|todo/i.test(q)) {
      const items = Array.from(document.querySelectorAll("#todo-list .todo-item"))
        .slice(0, 3)
        .map((el) => el.textContent.replace(/\s+/g, " ").trim())
        .filter(Boolean);
      return items.length
        ? `今天的待辦：${items.join("；")}。做完再耍廢。`
        : "今天沒有待辦，難得清閒，好好珍惜。";
    }

    if (/膚質|氣色|黑眼圈|皮膚/.test(q)) {
      return "離線模式沒有視覺模型，但從你的語氣聽起來，昨晚又熬夜了。多喝水，少滑手機。";
    }

    if (/午餐|晚餐|吃什麼|宵夜|肚子餓/.test(q)) {
      return "吃點蛋白質，別再拿珍奶當一餐，你的身體不是回收桶。";
    }

    if (/謝謝|感謝|thanks/i.test(q)) {
      return "客氣什麼，我只是不想看你繼續爛下去。";
    }

    if (/再見|掰|bye/i.test(q)) {
      return "去吧，記得回來照鏡子，我隨時都在。";
    }

    const reply = OFFLINE_DEFAULTS[state.offlineIndex % OFFLINE_DEFAULTS.length];
    state.offlineIndex += 1;
    return reply;
  }

  /* ===================== 共用的 JSON fetch ===================== */
  async function fetchJson(url, options, timeoutMs) {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), timeoutMs || 8000);

    try {
      const res = await fetch(url, Object.assign({}, options, { signal: controller.signal }));
      const raw = await res.text();

      let data = null;
      try {
        data = raw ? JSON.parse(raw) : null;
      } catch (err) {
        data = null;
      }

      if (!res.ok) {
        let detail = `HTTP ${res.status}`;
        if (data && typeof data.error === "string") detail = data.error;
        else if (data && data.error && typeof data.error.message === "string") detail = data.error.message;
        else if (data && typeof data.message === "string") detail = data.message;
        throw new AiError(detail, "HTTP_" + res.status);
      }

      return data;
    } finally {
      window.clearTimeout(timer);
    }
  }

  /* ===================== 本地 Ollama ===================== */
  async function resolveOllamaBase() {
    if (state.ollamaBase) return state.ollamaBase;
    if (state.ollamaProbe) return state.ollamaProbe;

    // 失敗後 60 秒內不再重試，避免每次對話都卡在探測
    if (state.ollamaFailedAt && Date.now() - state.ollamaFailedAt < 60000) return null;

    state.ollamaProbe = (async () => {
      for (const base of OLLAMA_BASES) {
        try {
          const data = await fetchJson(`${base}/api/tags`, { cache: "no-store" }, 2200);
          const models = data && Array.isArray(data.models)
            ? data.models.map((m) => (m && (m.name || m.model)) || "").filter(Boolean)
            : [];

          state.ollamaBase = base;
          state.ollamaModels = models;
          state.ollamaFailedAt = 0;
          return base;
        } catch (err) {
          // 換下一個位址再試
        }
      }

      state.ollamaBase = null;
      state.ollamaModels = [];
      state.ollamaFailedAt = Date.now();
      return null;
    })();

    try {
      return await state.ollamaProbe;
    } finally {
      state.ollamaProbe = null;
    }
  }

  function isVisionModel(name) {
    return /llava|bakllava|moondream|vision|gemma3|qwen2(\.5)?[-_.]?vl|minicpm-v|llama3\.2-vision/i.test(String(name || ""));
  }

  function resolveOllamaModel(wantVision) {
    const models = state.ollamaModels || [];
    const stored = String(readStorage(STORAGE.ollamaModel, "") || "").trim();

    if (stored) {
      const exists = !models.length ||
        models.includes(stored) ||
        models.some((m) => m.split(":")[0] === stored.split(":")[0]);
      if (exists && (!wantVision || isVisionModel(stored))) return stored;
    }

    if (!models.length) return stored || null;

    if (wantVision) {
      return models.find((m) => isVisionModel(m)) || null;
    }

    const prefers = ["qwen2.5", "qwen2", "llama3.2", "llama3.1", "llama3", "gemma3", "gemma2", "mistral", "phi4", "phi3"];
    for (const key of prefers) {
      const hit = models.find((m) => m.toLowerCase().includes(key));
      if (hit) return hit;
    }

    return models[0];
  }

  /* ===================== ☁️ Google Gemini ===================== */
  async function callGemini(prompt, imageBase64) {
    const key = getGeminiKey();
    if (!key) {
      throw new AiError("尚未設定 Gemini API Key，請點右上角 🔑 設定。", "NO_KEY");
    }

    const parts = [{ text: prompt }];
    if (imageBase64) {
      parts.push({
        inlineData: { mimeType: "image/jpeg", data: imageBase64 }
      });
    }

    const body = {
      systemInstruction: { parts: [{ text: SYSTEM_INSTRUCTION }] },
      contents: [{ role: "user", parts }],
      generationConfig: {
        temperature: 0.95,
        topP: 0.95,
        maxOutputTokens: 512
      }
    };

    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 45000);

    try {
      let res;
      try {
        res = await fetch(GEMINI_ENDPOINT, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": key
          },
          body: JSON.stringify(body),
          signal: controller.signal
        });
      } catch (err) {
        if (err && err.name === "AbortError") {
          throw new AiError("Gemini 回應逾時，請再試一次。", "TIMEOUT");
        }
        throw new AiError("無法連線到 Gemini，請檢查網路。", "NETWORK");
      }

      let data = null;
      try {
        data = await res.json();
      } catch (err) {
        data = null;
      }

      if (!res.ok) {
        const detail =
          data && data.error && data.error.message ? data.error.message : `HTTP ${res.status}`;

        if (res.status === 400 && /api key|invalid/i.test(detail)) {
          throw new AiError("Gemini API Key 無效，請點 🔑 重新設定。", "BAD_KEY");
        }
        if (res.status === 401 || res.status === 403) {
          throw new AiError("Gemini 拒絕存取，Key 可能過期或沒有權限。", "BAD_KEY");
        }
        if (res.status === 429) {
          throw new AiError("Gemini 免費額度暫時用完，稍後再試或改用 Ollama。", "RATE");
        }
        throw new AiError(`Gemini 回應失敗：${detail}`, "GEMINI");
      }

      if (data && data.promptFeedback && data.promptFeedback.blockReason) {
        throw new AiError("Gemini 認為這個問題太辛辣，換個說法吧。", "BLOCKED");
      }

      const candidate = data && data.candidates && data.candidates[0];
      const text =
        candidate &&
        candidate.content &&
        Array.isArray(candidate.content.parts)
          ? candidate.content.parts
              .filter((part) => part && typeof part.text === "string" && !part.thought)
              .map((part) => part.text)
              .join("")
              .trim()
          : "";

      if (!text) {
        if (candidate && candidate.finishReason === "SAFETY") {
          throw new AiError("Gemini 把這段回覆安全下架了，換個問法試試。", "SAFETY");
        }
        throw new AiError("Gemini 沒有給出內容，再問一次吧。", "EMPTY");
      }

      return cleanReply(text);
    } finally {
      window.clearTimeout(timer);
    }
  }

  /* ===================== 💻 本地 Ollama ===================== */
  async function callOllama(prompt, imageBase64) {
    const base = await resolveOllamaBase();
    if (!base) {
      throw new AiError("找不到本地 Ollama，請先執行 ollama serve。", "NO_OLLAMA");
    }

    const model = resolveOllamaModel(Boolean(imageBase64));
    if (!model) {
      throw new AiError("Ollama 沒有安裝任何模型，請先 ollama pull llama3.2。", "NO_MODEL");
    }
    if (imageBase64 && !isVisionModel(model)) {
      throw new AiError("本地 Ollama 沒有視覺模型，請先 ollama pull llava。", "NO_VISION_MODEL");
    }

    const messages = [
      { role: "system", content: SYSTEM_INSTRUCTION },
      { role: "user", content: prompt }
    ];
    if (imageBase64) messages[1].images = [imageBase64];

    let data;
    try {
      data = await fetchJson(`${base}/api/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model,
          stream: false,
          options: { temperature: 0.9 },
          messages
        })
      }, 60000);
    } catch (err) {
      if (err && err.name === "TypeError") {
        state.ollamaBase = null;
        state.ollamaFailedAt = Date.now();
        throw new AiError("Ollama 連線中斷，請確認 ollama serve 是否還在跑。", "OLLAMA_DOWN");
      }
      throw err;
    }

    const text = data && data.message && data.message.content;
    if (!text) {
      throw new AiError("Ollama 沒有回覆內容。", "EMPTY");
    }

    return cleanReply(text);
  }

  /* ===================== 引擎鏈與降級 ===================== */
  function buildEngineChain() {
    if (state.engine === "auto") {
      const chain = [];
      if (hasGeminiKey()) chain.push("gemini");
      chain.push("ollama", "offline");
      return chain;
    }
    if (state.engine === "gemini") {
      return hasGeminiKey() ? ["gemini"] : [];
    }
    return [state.engine];
  }

  async function runChain(prompt, options) {
    const opts = options || {};
    const chain = buildEngineChain();

    if (!chain.length) {
      openKeyModal();
      throw new AiError("尚未設定 Gemini API Key，請先貼上 Key 或改用 Ollama／離線。", "NO_KEY");
    }

    let lastError = null;

    for (let i = 0; i < chain.length; i += 1) {
      const engine = chain[i];

      try {
        setEngineState(`${engineLabel(engine)} 處理中…`, "busy");

        if (engine === "offline") {
          return { engine, reply: offlineAnswer(opts.userText, opts) };
        }

        const reply = engine === "gemini"
          ? await callGemini(prompt, opts.image || null)
          : await callOllama(prompt, opts.image || null);

        return { engine, reply };
      } catch (err) {
        lastError = err;
        const nextEngine = chain[i + 1];

        if (state.engine === "auto" && nextEngine) {
          appendMsg("sys", `${engineLabel(engine)} 不可用，自動降級至 ${engineLabel(nextEngine)}…`);
          continue;
        }
        break;
      }
    }

    throw lastError || new AiError("所有 AI 引擎都無法回應。", "ALL_FAILED");
  }

  /* ===================== 對話主流程 ===================== */
  function friendlyError(err) {
    if (err && err.userMessage) return err.userMessage;
    if (err && err.name === "AbortError") return "AI 回應逾時，請再試一次。";
    return "AI 大腦暫時離線，請確認網路、Gemini Key 或 Ollama。";
  }

  async function performAsk(userText, vision) {
    const question = String(userText || "").trim();
    const wantVision = Boolean(vision);

    if (state.busy) return null;
    if (!wantVision && !question) return null;

    if (wantVision && !cameraReady()) {
      const message = "鏡頭還沒開，先按「點擊啟動魔鏡」再讓我鑑定。";
      appendMsg("err", message);
      showInMirror(message);
      speak(message);
      return null;
    }

    appendMsg("user", wantVision ? "📸 請看著鏡頭，鑑定我今天的穿搭與氣色" : question);

    const thinking = appendMsg("sys", "魔鏡思考中…", "is-thinking");
    setBusy(true);

    const startedAt = performance.now();

    try {
      const weather = await getWeather();
      let result;

      if (wantVision) {
        const frame = captureFrame();
        if (!frame) {
          throw new AiError("無法擷取鏡頭畫面，請確認鏡頭已啟動。", "NO_FRAME");
        }

        result = await runChain(buildVisionPrompt(weather), {
          vision: true,
          userText: "",
          weather,
          image: frame.image,
          stats: frame.stats
        });
      } else {
        result = await runChain(buildTextPrompt(question, weather), {
          vision: false,
          userText: question,
          weather,
          image: null,
          stats: null
        });
      }

      thinking.remove();

      const latency = ((performance.now() - startedAt) / 1000).toFixed(1);
      const reply = cleanReply(result.reply);

      state.activeEngine = result.engine;
      appendMsg("ai", reply);
      setEngineState(`${engineLabel(result.engine)} · ${latency}s`, result.engine === "offline" ? "warn" : "ok");

      showInMirror(reply);
      speak(reply);

      return reply;
    } catch (err) {
      thinking.remove();

      const message = friendlyError(err);
      appendMsg("err", message);
      setEngineState("連線失敗 · 請檢查設定", "bad");

      const spoken = "我現在連不上大腦，先確認 API Key 或本地 Ollama，再問我一次。";
      showInMirror(spoken);
      speak(spoken);

      return null;
    } finally {
      setBusy(false);
    }
  }

  /* ===================== 🎙️ 語音提問 ===================== */
  const SpeechRecognitionCtor = window.SpeechRecognition || window.webkitSpeechRecognition;
  let voiceRecognition = null;

  function resetMicUI() {
    state.listening = false;
    els.mic.classList.remove("is-listening");
    els.mic.setAttribute("aria-pressed", "false");
    if (!state.busy) syncEngineUI();
  }

  function askByVoice() {
    if (!SpeechRecognitionCtor) {
      appendMsg("sys", "此瀏覽器不支援語音辨識，請用 Chrome 或 Edge，或直接打字。");
      return;
    }

    if (state.listening) {
      try {
        voiceRecognition.stop();
      } catch (err) {
        // 忽略
      }
      return;
    }

    if (state.busy) return;

    if ("speechSynthesis" in window) window.speechSynthesis.cancel();

    if (!voiceRecognition) {
      voiceRecognition = new SpeechRecognitionCtor();
      voiceRecognition.lang = "zh-TW";
      voiceRecognition.interimResults = true;
      voiceRecognition.continuous = false;
      voiceRecognition.maxAlternatives = 1;

      voiceRecognition.onstart = () => {
        state.listening = true;
        els.mic.classList.add("is-listening");
        els.mic.setAttribute("aria-pressed", "true");
        setEngineState("🎙️ 正在聆聽…說完直接送出", "busy");
      };

      voiceRecognition.onresult = (event) => {
        let interim = "";
        let finalText = "";

        for (let i = event.resultIndex; i < event.results.length; i += 1) {
          const result = event.results[i];
          const transcript = result[0] ? result[0].transcript : "";
          if (result.isFinal) finalText += transcript;
          else interim += transcript;
        }

        if (interim) els.input.value = interim;
        if (finalText.trim()) {
          const text = finalText.trim();
          els.input.value = text;
          try {
            voiceRecognition.stop();
          } catch (err) {
            // 忽略
          }
          performAsk(text, false);
        }
      };

      voiceRecognition.onerror = (event) => {
        const map = {
          "not-allowed": "麥克風權限被拒絕，請在網址列允許麥克風。",
          "service-not-allowed": "瀏覽器不允許語音服務，建議改用 Chrome。",
          "no-speech": "沒聽到聲音，再說一次吧。",
          "audio-capture": "找不到麥克風裝置。",
          "network": "語音服務連線失敗，檢查一下網路。",
          "aborted": ""
        };
        const message = map[event.error];
        if (message) appendMsg("err", message);
      };

      voiceRecognition.onend = resetMicUI;
    }

    try {
      voiceRecognition.start();
    } catch (err) {
      // 已在收音時重複 start() 會丟錯，忽略即可
    }
  }

  /* ===================== 面板開關 ===================== */
  function openPanel() {
    if (state.open) return;
    state.open = true;
    els.panel.classList.add("is-open");
    els.toggle.classList.add("is-hidden");
    els.toggle.setAttribute("aria-expanded", "true");

    if (!state.welcomed) {
      state.welcomed = true;
      appendMsg(
        "sys",
        "嗨，我是你的毒舌 AI 管家。預設會自動選引擎：Gemini → Ollama → 離線。點右上角 🔑 貼上 Key，就能叫我看著鏡頭吐槽你的穿搭。"
      );
    }

    syncEngineUI();

    if (!state.probeStarted) {
      state.probeStarted = true;
      resolveOllamaBase().then((base) => {
        if (state.activeEngine) return;
        if (base) {
          if (state.engine === "auto" && !hasGeminiKey()) {
            setEngineState("AUTO · Ollama 已上線，隨時候補", "ok");
          }
        } else if (!hasGeminiKey() && state.engine === "auto") {
          setEngineState("AUTO · Ollama 未上線，將使用離線庫", "warn");
        }
      }).catch(() => {});
    }

    if (window.matchMedia && window.matchMedia("(pointer: fine)").matches) {
      window.setTimeout(() => els.input.focus(), 120);
    }
  }

  function closePanel() {
    if (!state.open) return;
    state.open = false;
    els.panel.classList.remove("is-open");
    els.toggle.classList.remove("is-hidden");
    els.toggle.setAttribute("aria-expanded", "false");
  }

  function setEngine(value) {
    if (!ENGINES.includes(value)) return;
    state.engine = value;
    state.activeEngine = null;
    writeStorage(STORAGE.engine, value);
    syncEngineUI();
  }

  /* ===================== 🔑 API Key 彈窗 ===================== */
  function openKeyModal() {
    els.keyModal.hidden = false;
    els.keyError.textContent = "";
    els.keyInput.value = "";
    window.setTimeout(() => els.keyInput.focus(), 60);
  }

  function closeKeyModal() {
    els.keyModal.hidden = true;
    els.keyError.textContent = "";
    els.keyInput.value = "";
  }

  function saveKeyFromModal() {
    const value = els.keyInput.value.trim();

    if (value.length < 20) {
      els.keyError.textContent = "這看起來不像有效的 API Key，請貼上完整字串。";
      return;
    }

    if (!writeStorage(STORAGE.geminiKey, value)) {
      els.keyError.textContent = "無法寫入 localStorage，請確認瀏覽器沒有封鎖儲存空間。";
      return;
    }

    closeKeyModal();
    state.activeEngine = null;
    syncEngineUI();
    appendMsg("sys", "✅ Gemini API Key 已儲存，只存在這台裝置。");
    if (state.engine === "auto") {
      appendMsg("sys", "自動模式會優先使用 Gemini，失敗再降到 Ollama 或離線規則庫。");
    }
  }

  function clearKeyFromModal() {
    writeStorage(STORAGE.geminiKey, null);
    closeKeyModal();
    state.activeEngine = null;
    syncEngineUI();
    appendMsg("sys", "🗑️ 已清除 Gemini API Key。");
  }

  /* ===================== 事件綁定 ===================== */
  els.toggle.addEventListener("click", () => {
    if (state.open) closePanel();
    else openPanel();
  });

  els.close.addEventListener("click", closePanel);

  els.keyBtn.addEventListener("click", openKeyModal);
  els.keySave.addEventListener("click", saveKeyFromModal);
  els.keyClear.addEventListener("click", clearKeyFromModal);
  els.keyCancel.addEventListener("click", closeKeyModal);

  els.keyInput.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      saveKeyFromModal();
    }
  });

  els.keyModal.addEventListener("click", (event) => {
    if (event.target === els.keyModal) closeKeyModal();
  });

  els.engine.addEventListener("change", () => {
    const value = els.engine.value;
    setEngine(value);

    if (value === "gemini" && !hasGeminiKey()) {
      appendMsg("sys", "☁️ 已切到 Gemini，但還沒設定 Key。點右上角 🔑 貼上，或改用自動降級。");
      return;
    }

    appendMsg("sys", `🔧 引擎已切換為 ${engineLabel(value)}。`);
    if (value === "ollama") {
      resolveOllamaBase().then((base) => {
        if (!base) appendMsg("sys", "找不到本地 Ollama，請先執行 ollama serve（預設 11434 埠）。");
      }).catch(() => {});
    }
  });

  els.form.addEventListener("submit", (event) => {
    event.preventDefault();
    const text = els.input.value.trim();
    if (!text) return;
    els.input.value = "";
    performAsk(text, false);
  });

  els.vision.addEventListener("click", () => {
    performAsk("", true);
  });

  els.mic.addEventListener("click", askByVoice);

  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") return;
    if (!els.keyModal.hidden) {
      closeKeyModal();
      return;
    }
    if (state.open) closePanel();
  });

  /* ===================== 對外測試／整合接口 ===================== */
  window.magicMirrorAI = {
    open: openPanel,
    close: closePanel,
    ask: (text) => performAsk(text, false),
    vision: () => performAsk("", true),
    setEngine,
    getState: () => ({
      engine: state.engine,
      activeEngine: state.activeEngine,
      busy: state.busy,
      listening: state.listening,
      hasKey: hasGeminiKey(),
      ollamaBase: state.ollamaBase,
      ollamaModels: (state.ollamaModels || []).slice()
    })
  };

  /* ===================== 初始化 ===================== */
  els.engine.value = state.engine;
  els.mic.setAttribute("aria-pressed", "false");
  pickZhVoice();
  syncEngineUI();

  console.info("[AI Brain] 已載入｜預設引擎：", engineLabel(state.engine));
})();
