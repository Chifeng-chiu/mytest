/* =========================================================================
   智慧魔鏡 · 社區小魔鏡 / 客服小魔鏡 外掛 (extra-modes.js)
   -------------------------------------------------------------------------
   - 獨立 IIFE，不修改 index.html 與 party-modes.js
   - 入口：右上角毛玻璃膠囊（自動物件避開天氣面板與右側資訊堆疊）
   - 快捷鍵：6 = 社區、7 = 客服、Esc = 關閉
   - A. 社區：刷臉門禁、包裹／掛號收發、取件條碼、社區公告語音
   - B. 客服：優惠輪播、業務申辦進度、AI／離線 Q&A、招財事業運勢
   ========================================================================= */
(() => {
  "use strict";

  if (window.__MAGIC_MIRROR_EXTRA_MODES__) return;
  window.__MAGIC_MIRROR_EXTRA_MODES__ = true;

  const PARCEL_KEY = "magicMirrorParcelsV1";
  const SERVICE_KEY = "magicMirrorServiceRequestsV1";
  const SERVICE_SEQ_KEY = "magicMirrorServiceSeqV1";
  const PROMO_KEY = "magicMirrorPromoClaimsV1";

  const FALLBACK_RESIDENT = "訪客／VIP 住戶（A棟 8F）";

  const ANNOUNCEMENTS = [
    {
      icon: "🛠️",
      tag: "設備公告",
      time: "今日 09:00–12:00",
      title: "A 棟電梯例行保養",
      text: "上午 9 點至 12 點進行鋼索與門機保養，期間請改搭 B 棟電梯，造成不便敬請見諒。"
    },
    {
      icon: "🚛",
      tag: "垃圾清運",
      time: "每日 19:30",
      title: "垃圾車停靠 B 棟側門",
      text: "資源回收每週二、五加收，請提前 10 分鐘將垃圾與回收物放置指定區域。"
    },
    {
      icon: "📦",
      tag: "包裹室",
      time: "每日 08:00–22:00",
      title: "包裹室開放時間",
      text: "冷凍與生鮮包裹請於到貨 24 小時內領取，超過期限將由管理員代為退回物流。"
    }
  ];

  const SERVICE_TYPES = {
    visitor: { icon: "📝", label: "訪客臨時通行證", hint: "訪客姓名、來訪戶別與停留時間" },
    repair: { icon: "🔧", label: "設備報修登記", hint: "報修位置與故障狀況" },
    card: { icon: "💳", label: "會員卡補發", hint: "姓名、聯絡電話與補發原因" }
  };

  const SERVICE_STEPS = ["已受理", "處理中", "待取件", "已完成"];

  const PROMOS = [
    {
      id: "kinmen88",
      emoji: "🏮",
      badge: "金門在地聯名",
      title: "風獅爺咖啡 × 魔鏡住戶",
      desc: "出示優惠碼，手沖單品第二杯 5 折，限金門三間門市。",
      code: "KINMEN88",
      accent: "gold"
    },
    {
      id: "new50",
      emoji: "🎁",
      badge: "新戶註冊禮",
      title: "智慧魔鏡 App 新戶 50 元",
      desc: "完成註冊並綁定門禁卡，立即折抵社區周邊合作店家消費。",
      code: "NEWMIRROR50",
      accent: "cyan"
    },
    {
      id: "vipcoffee",
      emoji: "☕",
      badge: "VIP 專屬",
      title: "每月一杯免費咖啡",
      desc: "A 棟 8F 以上 VIP 住戶，本月可至大廳咖啡機兌換一杯美式。",
      code: "VIPCOFFEE",
      accent: "violet"
    }
  ];

  const QUICK_QUESTIONS = [
    "包裹要怎麼領取？",
    "訪客通行證怎麼申請？",
    "設備壞了如何報修？",
    "會員卡遺失可以補發嗎？",
    "今天有什麼優惠？"
  ];

  const WEALTH_FORTUNES = [
    { level: "★★★★★", text: "正財偏財同步到位，適合處理久懸的帳務與報價。", color: "金色" },
    { level: "★★★★☆", text: "貴人帶財，主動打招呼會換來一筆意外合作。", color: "琥珀" },
    { level: "★★★☆☆", text: "守成為上，衝動購物前先放進購物車冷却 24 小時。", color: "湖水綠" },
    { level: "★★★★☆", text: "小額投資有驚喜，但仍請量力而為、分散風險。", color: "珊瑚紅" }
  ];

  const CAREER_FORTUNES = [
    { level: "★★★★★", text: "提案氣場全開，今天開口爭取的資源很容易到手。", color: "霓虹藍" },
    { level: "★★★★☆", text: "適合整理作品集與履歷，會被關鍵人物看見。", color: "薄荷綠" },
    { level: "★★★☆☆", text: "會議容易離題，先寫好三點結論再進場。", color: "霧灰紫" },
    { level: "★★★★☆", text: "同事的求助其實是機會，伸手幫忙會累積信任資產。", color: "暖橘" }
  ];

  const OFFLINE_FAQ = [
    {
      keys: ["包裹", "領取", "取件", "掛號", "冷凍"],
      reply: "包裹室位於一樓大廳右側，開放時間 08:00–22:00。請點選「🙂 刷臉認證領包裹」，或在待領包裹旁按「📲 刷臉領取」產生取件條碼；冷凍與生鮮請於 24 小時內領取。"
    },
    {
      keys: ["訪客", "通行", "臨時", "門禁"],
      reply: "訪客臨時通行證可由住戶在「一鍵業務申辦櫃檯」申請，填寫訪客姓名與來訪戶別後會產生 QR 通行序號，有效期限預設 4 小時。"
    },
    {
      keys: ["報修", "維修", "故障", "壞", "設備"],
      reply: "設備報修請選擇「🔧 設備報修登記」，填寫位置與故障狀況。送出後會取得 #SRV 單號，維修人員通常於 1 個工作天內聯繫。"
    },
    {
      keys: ["會員", "補發", "卡片", "遺失"],
      reply: "會員卡補發請使用「💳 會員卡補發」，填寫姓名與聯絡電話。補發期間可使用刷臉門禁，不影響進出。"
    },
    {
      keys: ["優惠", "折扣", "活動", "咖啡", "折價"],
      reply: "目前有金門在地咖啡聯名第二杯 5 折、新戶註冊 50 元與 VIP 每月免費咖啡。點擊上方活動橫幅即可領取優惠碼並自動複製。"
    },
    {
      keys: ["時間", "營業", "開放", "幾點"],
      reply: "管理中心服務時間為每日 08:00–22:00；包裹室同上。夜間緊急事故請撥打社區警衛室分機 0。"
    },
    {
      keys: ["垃圾", "回收", "清運"],
      reply: "垃圾車每日 19:30 停靠 B 棟側門，資源回收每週二、五加收。請提前 10 分鐘放置，避免影響動線。"
    },
    {
      keys: ["電梯", "保養"],
      reply: "A 棟電梯今日 09:00–12:00 例行保養，期間請改搭 B 棟電梯；造成不便敬請見諒。"
    }
  ];

  const state = {
    resident: null,
    identifying: false,
    parcels: [],
    services: [],
    seq: 41,
    claims: [],
    claim: null,
    promoIndex: 0,
    promoTimer: 0,
    serviceOpen: false,
    busy: false
  };

  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));
  const pad2 = (n) => String(n).padStart(2, "0");
  const clamp = (v, min, max) => Math.min(max, Math.max(min, v));

  function safeGet(key, fallback) {
    try {
      const raw = window.localStorage.getItem(key);
      return raw === null ? fallback : raw;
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

  function readJSON(key, fallback) {
    try {
      const raw = safeGet(key, "");
      if (!raw) return fallback;
      const parsed = JSON.parse(raw);
      return parsed;
    } catch (err) {
      return fallback;
    }
  }

  function stamp() {
    const d = new Date();
    return `${d.getFullYear()}${pad2(d.getMonth() + 1)}${pad2(d.getDate())}`;
  }

  function fmtDateTime(iso) {
    const d = iso ? new Date(iso) : new Date();
    if (Number.isNaN(d.getTime())) return "—";
    return `${pad2(d.getMonth() + 1)}/${pad2(d.getDate())} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
  }

  function todaySlash() {
    const d = new Date();
    return `${d.getFullYear()}/${pad2(d.getMonth() + 1)}/${pad2(d.getDate())}`;
  }

  function escapeHtml(text) {
    return String(text == null ? "" : text)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function withTimeout(promise, ms) {
    let timer = 0;
    return new Promise((resolve, reject) => {
      timer = window.setTimeout(() => {
        const err = new Error("timeout");
        err.name = "TimeoutError";
        reject(err);
      }, ms);
      Promise.resolve(promise).then(
        (value) => {
          window.clearTimeout(timer);
          resolve(value);
        },
        (err) => {
          window.clearTimeout(timer);
          reject(err);
        }
      );
    });
  }

  function speak(text) {
    const synth = window.speechSynthesis;
    if (!synth || !text) return;
    try {
      synth.cancel();
      const utter = new SpeechSynthesisUtterance(String(text).replace(/[✨🧧📦📲🙂🤖✅🛡️🎉💰🏮🎁☕🔧💳📝]/g, ""));
      utter.lang = "zh-TW";
      utter.rate = 1.0;
      utter.pitch = 1.02;
      utter.volume = 1;
      synth.speak(utter);
    } catch (err) {
      /* 忽略語音錯誤 */
    }
  }

  function stopSpeak() {
    try {
      if (window.speechSynthesis) window.speechSynthesis.cancel();
    } catch (err) {
      /* 忽略 */
    }
  }

  /* ===================== 注入樣式 ===================== */
  const CSS = `
    .xm-sh {
      --xm-ink: #eef8ff;
      --xm-dim: rgba(214, 236, 255, 0.62);
      font-family: "Noto Sans TC", "Microsoft JhengHei", "Segoe UI", sans-serif;
      color: var(--xm-ink);
    }
    .xm-sh * { box-sizing: border-box; }
    .xm-sh button, .xm-sh input, .xm-sh select, .xm-sh textarea { font: inherit; }
    .xm-sh [hidden] { display: none !important; }

    #xm-dock {
      position: fixed;
      left: 50%;
      top: 72px;
      z-index: 45;
      transform: translateX(-50%);
      display: flex;
      align-items: center;
      gap: 8px;
      pointer-events: none;
    }

    .xm-dock-btn {
      pointer-events: auto;
      display: inline-flex;
      align-items: center;
      gap: 5px;
      height: 30px;
      padding: 0 10px;
      border: 1px solid rgba(143, 227, 255, 0.24);
      border-radius: 999px;
      background: linear-gradient(140deg, rgba(8, 18, 32, 0.8), rgba(8, 14, 24, 0.62));
      color: #eaf7ff;
      font-size: 10.5px;
      letter-spacing: 0.02em;
      white-space: nowrap;
      cursor: pointer;
      box-shadow: 0 10px 26px rgba(0, 0, 0, 0.38), inset 0 1px 0 rgba(255, 255, 255, 0.06);
      backdrop-filter: blur(16px) saturate(1.25);
      -webkit-backdrop-filter: blur(16px) saturate(1.25);
      transition: transform 0.2s ease, border-color 0.2s ease, background 0.2s ease;
    }
    .xm-dock-btn:hover,
    .xm-dock-btn:focus-visible {
      transform: translateY(-1px);
      border-color: rgba(143, 227, 255, 0.55);
      background: linear-gradient(140deg, rgba(20, 40, 66, 0.86), rgba(10, 20, 34, 0.7));
      outline: none;
    }
    .xm-dock-btn kbd {
      padding: 0 3px;
      border: 1px solid rgba(143, 227, 255, 0.24);
      border-radius: 4px;
      font-size: 8px;
      line-height: 13px;
      color: rgba(214, 236, 255, 0.7);
    }

    .xm-modal {
      position: fixed;
      inset: 0;
      z-index: 210;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 18px;
      background: rgba(2, 7, 15, 0.48);
      backdrop-filter: blur(9px) saturate(1.1);
      -webkit-backdrop-filter: blur(9px) saturate(1.1);
      animation: xmFade 0.22s ease both;
    }
    @keyframes xmFade { from { opacity: 0; } to { opacity: 1; } }

    .xm-backdrop { position: absolute; inset: 0; }

    .xm-window {
      position: relative;
      z-index: 1;
      width: min(1080px, 96vw);
      max-height: calc(100vh - 36px);
      overflow: auto;
      padding: 18px;
      border-radius: 24px;
      border: 1px solid rgba(143, 227, 255, 0.22);
      background:
        radial-gradient(circle at 8% 0%, rgba(var(--xm-glow, 56, 189, 248), 0.15), transparent 34%),
        radial-gradient(circle at 92% 100%, rgba(var(--xm-glow2, 167, 139, 250), 0.12), transparent 36%),
        linear-gradient(155deg, rgba(10, 19, 34, 0.97), rgba(7, 12, 22, 0.94));
      box-shadow: 0 36px 110px rgba(0, 0, 0, 0.6), inset 0 1px 0 rgba(255, 255, 255, 0.06);
      scrollbar-width: thin;
      scrollbar-color: rgba(143, 227, 255, 0.26) transparent;
      animation: xmRise 0.32s cubic-bezier(0.22, 1, 0.36, 1) both;
    }
    @keyframes xmRise {
      from { opacity: 0; transform: translateY(16px) scale(0.985); }
      to { opacity: 1; transform: translateY(0) scale(1); }
    }
    .xm-window::-webkit-scrollbar { width: 7px; }
    .xm-window::-webkit-scrollbar-thumb { background: rgba(143, 227, 255, 0.22); border-radius: 999px; }

    #xm-community { --xm-glow: 52, 211, 153; --xm-glow2: 251, 191, 36; --xm-accent: #fbbf24; --xm-accent2: #34d399; }
    #xm-service { --xm-glow: 167, 139, 250; --xm-glow2: 56, 189, 248; --xm-accent: #a78bfa; --xm-accent2: #38bdf8; }

    .xm-head {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: 14px;
      margin-bottom: 14px;
    }
    .xm-kicker {
      margin: 0 0 3px;
      font-size: 9px;
      letter-spacing: 0.24em;
      color: var(--xm-accent2);
      text-transform: uppercase;
    }
    .xm-title {
      margin: 0;
      font-size: clamp(20px, 2.6vw, 29px);
      line-height: 1.15;
      letter-spacing: 0.04em;
    }
    .xm-sub {
      margin: 5px 0 0;
      font-size: 11px;
      line-height: 1.6;
      color: var(--xm-dim);
    }
    .xm-close {
      flex: 0 0 auto;
      width: 32px;
      height: 32px;
      border: 1px solid rgba(143, 227, 255, 0.2);
      border-radius: 11px;
      background: rgba(255, 255, 255, 0.04);
      color: var(--xm-dim);
      cursor: pointer;
      line-height: 1;
      transition: background 0.2s ease, color 0.2s ease;
    }
    .xm-close:hover { background: rgba(244, 114, 182, 0.16); color: #fff; }

    .xm-layout {
      display: grid;
      grid-template-columns: minmax(0, 1.42fr) minmax(270px, 0.78fr);
      gap: 14px;
      align-items: start;
    }
    .xm-layout--service {
      grid-template-columns: minmax(0, 1.12fr) minmax(300px, 0.88fr);
    }
    .xm-stack { display: flex; flex-direction: column; gap: 14px; min-width: 0; }

    .xm-card {
      min-width: 0;
      padding: 13px;
      border: 1px solid rgba(143, 227, 255, 0.12);
      border-radius: 17px;
      background: rgba(255, 255, 255, 0.026);
    }
    .xm-card--accent {
      border-color: rgba(var(--xm-glow), 0.28);
      background:
        radial-gradient(circle at 100% 0%, rgba(var(--xm-glow2), 0.12), transparent 42%),
        rgba(255, 255, 255, 0.03);
    }
    .xm-card-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      margin-bottom: 10px;
    }
    .xm-label {
      margin: 0;
      font-size: 9px;
      letter-spacing: 0.2em;
      color: rgba(143, 227, 255, 0.68);
      text-transform: uppercase;
    }
    .xm-card-title {
      margin: 2px 0 0;
      font-size: 14px;
      letter-spacing: 0.03em;
    }

    .xm-btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 6px;
      padding: 9px 12px;
      border: 1px solid rgba(143, 227, 255, 0.22);
      border-radius: 11px;
      background: rgba(255, 255, 255, 0.045);
      color: var(--xm-ink);
      font-size: 11.5px;
      cursor: pointer;
      transition: background 0.2s ease, border-color 0.2s ease, transform 0.2s ease;
    }
    .xm-btn:hover {
      background: rgba(143, 227, 255, 0.12);
      border-color: rgba(143, 227, 255, 0.46);
      transform: translateY(-1px);
    }
    .xm-btn:disabled { cursor: wait; opacity: 0.55; transform: none; }
    .xm-btn--accent {
      border-color: rgba(var(--xm-glow), 0.5);
      background: linear-gradient(145deg, rgba(var(--xm-glow), 0.3), rgba(var(--xm-glow2), 0.2));
      box-shadow: 0 0 22px rgba(var(--xm-glow), 0.14);
      font-weight: 600;
    }
    .xm-btn--wide { width: 100%; }
    .xm-mini {
      padding: 5px 9px;
      border: 1px solid rgba(143, 227, 255, 0.2);
      border-radius: 8px;
      background: rgba(255, 255, 255, 0.04);
      color: var(--xm-dim);
      font-size: 10px;
      cursor: pointer;
      white-space: nowrap;
    }
    .xm-mini:hover { color: #fff; background: rgba(143, 227, 255, 0.12); }

    .xm-identity {
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 10px;
      border: 1px solid rgba(143, 227, 255, 0.14);
      border-radius: 14px;
      background: rgba(0, 0, 0, 0.2);
    }
    .xm-avatar {
      display: grid;
      place-items: center;
      width: 42px;
      height: 42px;
      flex: 0 0 42px;
      border-radius: 50%;
      border: 1px solid rgba(var(--xm-glow), 0.4);
      background: radial-gradient(circle at 35% 28%, rgba(var(--xm-glow2), 0.38), rgba(var(--xm-glow), 0.16));
      font-size: 20px;
    }
    .xm-identity-name {
      margin: 0;
      font-size: 13px;
      font-weight: 600;
      letter-spacing: 0.02em;
    }
    .xm-identity-meta {
      margin: 2px 0 0;
      font-size: 10px;
      color: var(--xm-dim);
    }
    .xm-chip {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      padding: 3px 7px;
      border-radius: 999px;
      border: 1px solid rgba(143, 227, 255, 0.2);
      background: rgba(143, 227, 255, 0.08);
      font-size: 9px;
      letter-spacing: 0.06em;
      color: rgba(238, 248, 255, 0.82);
    }
    .xm-chip--ok { border-color: rgba(52, 211, 153, 0.4); background: rgba(52, 211, 153, 0.12); color: #a7f3d0; }
    .xm-chip--warn { border-color: rgba(251, 191, 36, 0.4); background: rgba(251, 191, 36, 0.12); color: #fde68a; }

    .xm-parcels { display: flex; flex-direction: column; gap: 7px; max-height: 292px; overflow: auto; padding-right: 2px; }
    .xm-parcel {
      display: grid;
      grid-template-columns: 36px minmax(0, 1fr) auto;
      align-items: center;
      gap: 9px;
      padding: 9px;
      border: 1px solid rgba(143, 227, 255, 0.1);
      border-radius: 13px;
      background: rgba(255, 255, 255, 0.025);
    }
    .xm-parcel--signed { opacity: 0.66; }
    .xm-parcel-icon {
      display: grid;
      place-items: center;
      width: 36px;
      height: 36px;
      border-radius: 10px;
      background: rgba(143, 227, 255, 0.08);
      border: 1px solid rgba(143, 227, 255, 0.12);
      font-size: 17px;
    }
    .xm-parcel-title {
      margin: 0;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      font-size: 11.5px;
      font-weight: 600;
    }
    .xm-parcel-meta {
      margin: 2px 0 0;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      font-size: 9.5px;
      color: var(--xm-dim);
    }
    .xm-parcel-actions { display: flex; flex-direction: column; align-items: flex-end; gap: 3px; }

    .xm-form { display: grid; gap: 7px; margin-top: 10px; }
    .xm-form-row { display: grid; grid-template-columns: 1fr 1fr; gap: 7px; }
    .xm-input, .xm-select, .xm-textarea {
      width: 100%;
      padding: 8px 10px;
      border: 1px solid rgba(143, 227, 255, 0.2);
      border-radius: 10px;
      background: rgba(0, 0, 0, 0.26);
      color: var(--xm-ink);
      font-size: 11px;
      outline: none;
    }
    .xm-textarea { min-height: 58px; resize: vertical; }
    .xm-input:focus, .xm-select:focus, .xm-textarea:focus { border-color: rgba(143, 227, 255, 0.55); }
    .xm-select option { background: #0b1526; color: #eef8ff; }

    .xm-notes { display: flex; flex-direction: column; gap: 8px; }
    .xm-note-item {
      display: grid;
      grid-template-columns: 30px minmax(0, 1fr);
      gap: 9px;
      padding: 9px;
      border-radius: 12px;
      background: rgba(255, 255, 255, 0.025);
      border: 1px solid rgba(143, 227, 255, 0.09);
    }
    .xm-note-icon { font-size: 17px; line-height: 1.3; }
    .xm-note-title { margin: 0; font-size: 11.5px; font-weight: 600; }
    .xm-note-text { margin: 3px 0 0; font-size: 9.5px; line-height: 1.65; color: var(--xm-dim); }
    .xm-note-tag { font-size: 8.5px; letter-spacing: 0.08em; color: var(--xm-accent); }

    .xm-status {
      min-height: 15px;
      margin: 7px 0 0;
      font-size: 10px;
      line-height: 1.55;
      color: var(--xm-dim);
    }
    .xm-status.is-ok { color: #86efac; }
    .xm-status.is-err { color: #fda4af; }
    .xm-status.is-busy { color: var(--xm-accent2); animation: xmPulse 1.1s ease-in-out infinite; }
    @keyframes xmPulse { 0%, 100% { opacity: 0.55; } 50% { opacity: 1; } }

    /* ---------- 客服：優惠輪播 ---------- */
    .xm-promo {
      position: relative;
      overflow: hidden;
      border-radius: 18px;
      border: 1px solid rgba(143, 227, 255, 0.18);
      background: #08111f;
      box-shadow: 0 16px 44px rgba(0, 0, 0, 0.32);
    }
    .xm-promo-track { display: flex; transition: transform 0.62s cubic-bezier(0.22, 1, 0.36, 1); }
    .xm-slide {
      position: relative;
      flex: 0 0 100%;
      min-height: 174px;
      padding: 18px;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      gap: 10px;
      overflow: hidden;
      cursor: pointer;
    }
    .xm-slide::after {
      content: attr(data-emoji);
      position: absolute;
      right: -8px;
      bottom: -26px;
      font-size: 118px;
      opacity: 0.16;
      transform: rotate(-9deg);
      pointer-events: none;
    }
    .xm-slide::before {
      content: "";
      position: absolute;
      inset: 0;
      background-image:
        linear-gradient(rgba(255, 255, 255, 0.05) 1px, transparent 1px),
        linear-gradient(90deg, rgba(255, 255, 255, 0.05) 1px, transparent 1px);
      background-size: 38px 38px;
      mask-image: radial-gradient(circle at 78% 30%, #000, transparent 72%);
      -webkit-mask-image: radial-gradient(circle at 78% 30%, #000, transparent 72%);
      pointer-events: none;
    }
    .xm-slide--gold { background: linear-gradient(120deg, rgba(120, 53, 15, 0.92), rgba(8, 17, 31, 0.96) 62%), #08111f; }
    .xm-slide--cyan { background: linear-gradient(120deg, rgba(8, 72, 96, 0.92), rgba(8, 17, 31, 0.96) 62%), #08111f; }
    .xm-slide--violet { background: linear-gradient(120deg, rgba(76, 29, 100, 0.92), rgba(8, 17, 31, 0.96) 62%), #08111f; }
    .xm-slide > * { position: relative; z-index: 1; }
    .xm-promo-badge {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      align-self: flex-start;
      padding: 3px 8px;
      border-radius: 999px;
      border: 1px solid rgba(255, 255, 255, 0.26);
      background: rgba(255, 255, 255, 0.1);
      font-size: 9px;
      letter-spacing: 0.12em;
    }
    .xm-promo-title {
      margin: 0;
      max-width: 78%;
      font-size: clamp(16px, 2vw, 22px);
      line-height: 1.3;
      letter-spacing: 0.02em;
      text-shadow: 0 0 26px rgba(255, 255, 255, 0.18);
    }
    .xm-promo-desc {
      margin: 4px 0 0;
      max-width: 76%;
      font-size: 10px;
      line-height: 1.65;
      color: rgba(238, 248, 255, 0.76);
    }
    .xm-promo-foot { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
    .xm-code {
      padding: 4px 9px;
      border: 1px dashed rgba(255, 255, 255, 0.42);
      border-radius: 7px;
      background: rgba(0, 0, 0, 0.26);
      font-family: "Cascadia Code", Consolas, monospace;
      font-size: 11px;
      letter-spacing: 0.8px;
    }
    .xm-promo-dots {
      position: absolute;
      right: 14px;
      bottom: 13px;
      z-index: 2;
      display: flex;
      gap: 5px;
    }
    .xm-dot {
      width: 6px;
      height: 6px;
      padding: 0;
      border: 0;
      border-radius: 50%;
      background: rgba(255, 255, 255, 0.28);
      cursor: pointer;
      transition: width 0.25s ease, background 0.25s ease;
    }
    .xm-dot.is-on { width: 17px; border-radius: 999px; background: rgba(255, 255, 255, 0.86); }

    /* ---------- 客服：業務申辦 ---------- */
    .xm-svc-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 7px; }
    .xm-svc {
      display: flex;
      flex-direction: column;
      align-items: flex-start;
      gap: 4px;
      min-height: 76px;
      padding: 9px;
      border: 1px solid rgba(143, 227, 255, 0.14);
      border-radius: 12px;
      background: rgba(255, 255, 255, 0.03);
      color: var(--xm-ink);
      text-align: left;
      cursor: pointer;
      transition: background 0.2s ease, border-color 0.2s ease, transform 0.2s ease;
    }
    .xm-svc:hover, .xm-svc.is-on {
      border-color: rgba(var(--xm-glow), 0.5);
      background: rgba(var(--xm-glow), 0.12);
      transform: translateY(-1px);
    }
    .xm-svc-emoji { font-size: 19px; }
    .xm-svc-name { font-size: 10.5px; font-weight: 600; line-height: 1.35; }
    .xm-svc-hint { font-size: 8.5px; line-height: 1.45; color: var(--xm-dim); }

    .xm-svc-list { display: flex; flex-direction: column; gap: 6px; max-height: 210px; overflow: auto; margin-top: 9px; }
    .xm-svc-item {
      display: grid;
      grid-template-columns: minmax(0, 1fr) auto;
      gap: 8px;
      align-items: center;
      padding: 8px 9px;
      border-radius: 11px;
      border: 1px solid rgba(143, 227, 255, 0.09);
      background: rgba(255, 255, 255, 0.025);
    }
    .xm-svc-id { font-family: "Cascadia Code", Consolas, monospace; font-size: 10px; color: var(--xm-accent2); }
    .xm-svc-meta { margin: 2px 0 0; font-size: 9px; color: var(--xm-dim); }
    .xm-progress {
      height: 4px;
      margin-top: 5px;
      overflow: hidden;
      border-radius: 999px;
      background: rgba(255, 255, 255, 0.09);
    }
    .xm-progress span {
      display: block;
      height: 100%;
      border-radius: inherit;
      background: linear-gradient(90deg, var(--xm-accent2), var(--xm-accent));
      transition: width 0.4s ease;
    }

    /* ---------- 客服：Q&A / 運勢 ---------- */
    .xm-qa-log {
      display: flex;
      flex-direction: column;
      gap: 7px;
      max-height: 236px;
      min-height: 96px;
      overflow: auto;
      padding: 9px;
      border: 1px solid rgba(143, 227, 255, 0.1);
      border-radius: 13px;
      background: rgba(0, 0, 0, 0.22);
    }
    .xm-bubble {
      max-width: 88%;
      padding: 7px 10px;
      border-radius: 11px;
      font-size: 10.5px;
      line-height: 1.65;
      word-break: break-word;
      white-space: pre-wrap;
    }
    .xm-bubble--user {
      align-self: flex-end;
      border: 1px solid rgba(56, 189, 248, 0.34);
      background: rgba(56, 189, 248, 0.14);
      border-bottom-right-radius: 4px;
    }
    .xm-bubble--ai {
      align-self: flex-start;
      border: 1px solid rgba(167, 139, 250, 0.28);
      background: rgba(167, 139, 250, 0.1);
      border-bottom-left-radius: 4px;
    }
    .xm-bubble--sys {
      align-self: center;
      padding: 4px 8px;
      border: 1px dashed rgba(143, 227, 255, 0.2);
      color: var(--xm-dim);
      font-size: 9px;
    }
    .xm-quick { display: flex; flex-wrap: wrap; gap: 5px; margin-top: 7px; }
    .xm-quick .xm-mini { white-space: normal; text-align: left; line-height: 1.4; }
    .xm-qa-form { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 6px; margin-top: 7px; }
    .xm-fortune {
      display: grid;
      gap: 6px;
      padding: 11px;
      border-radius: 14px;
      border: 1px solid rgba(251, 191, 36, 0.24);
      background:
        radial-gradient(circle at 90% 0%, rgba(251, 191, 36, 0.2), transparent 50%),
        linear-gradient(145deg, rgba(66, 32, 6, 0.52), rgba(18, 12, 6, 0.42));
    }
    .xm-fortune-row { display: flex; align-items: baseline; justify-content: space-between; gap: 8px; }
    .xm-fortune-label { font-size: 9px; letter-spacing: 0.14em; color: #fde68a; }
    .xm-fortune-level { font-size: 12px; color: #fbbf24; letter-spacing: 1px; }
    .xm-fortune-text { margin: 0; font-size: 10px; line-height: 1.6; color: rgba(255, 251, 235, 0.86); }

    /* ---------- 取件憑證 ---------- */
    #xm-pass { z-index: 230; }
    .xm-pass-window { width: min(560px, 94vw); }
    .xm-pass-canvas {
      display: block;
      width: 100%;
      border-radius: 11px;
      background: #fff;
      box-shadow: 0 10px 30px rgba(0, 0, 0, 0.32);
    }
    .xm-pass-meta {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 7px;
      margin: 10px 0;
    }
    .xm-pass-meta div {
      padding: 7px 9px;
      border: 1px solid rgba(143, 227, 255, 0.12);
      border-radius: 9px;
      background: rgba(255, 255, 255, 0.025);
    }
    .xm-pass-meta dt { margin: 0; font-size: 8.5px; letter-spacing: 0.1em; color: var(--xm-dim); }
    .xm-pass-meta dd { margin: 2px 0 0; font-size: 11px; }

    .xm-toast {
      position: fixed;
      left: 50%;
      bottom: 26px;
      z-index: 330;
      transform: translateX(-50%);
      padding: 9px 15px;
      border: 1px solid rgba(143, 227, 255, 0.28);
      border-radius: 999px;
      background: rgba(8, 18, 32, 0.94);
      box-shadow: 0 16px 44px rgba(0, 0, 0, 0.48);
      color: var(--xm-ink);
      font-size: 11px;
      letter-spacing: 0.03em;
      white-space: nowrap;
      animation: xmToast 0.26s ease both;
    }
    @keyframes xmToast {
      from { opacity: 0; transform: translate(-50%, 8px); }
      to { opacity: 1; transform: translate(-50%, 0); }
    }

    @media (max-width: 980px) {
      .xm-layout, .xm-layout--service { grid-template-columns: 1fr; }
      .xm-parcels, .xm-qa-log { max-height: 260px; }
    }
    @media (max-width: 760px) {
      #xm-dock { right: 10px; top: auto; bottom: 150px; flex-direction: column; align-items: flex-end; }
      .xm-dock-btn { height: 32px; font-size: 10px; }
      .xm-dock-btn kbd { display: none; }
      .xm-modal { padding: 8px; }
      .xm-window { padding: 13px; max-height: calc(100vh - 16px); border-radius: 18px; }
      .xm-svc-grid { grid-template-columns: 1fr; }
      .xm-svc { min-height: 0; flex-direction: row; align-items: center; }
      .xm-svc-hint { display: none; }
      .xm-svc-emoji { font-size: 16px; }
      .xm-pass-meta { grid-template-columns: 1fr; }
    }
    @media (max-height: 640px) {
      .xm-window { max-height: calc(100vh - 16px); }
      .xm-parcels { max-height: 220px; }
    }
  `;

  const HTML = `
    <div class="xm-sh">
      <aside id="xm-dock" role="toolbar" aria-label="社區與客服魔鏡快速入口">
        <button id="xm-open-community" class="xm-dock-btn" type="button" aria-haspopup="dialog" aria-controls="xm-community">
          <span aria-hidden="true">📦</span><span>社區魔鏡</span><kbd>6</kbd>
        </button>
        <button id="xm-open-service" class="xm-dock-btn" type="button" aria-haspopup="dialog" aria-controls="xm-service">
          <span aria-hidden="true">🤖</span><span>客服魔鏡</span><kbd>7</kbd>
        </button>
      </aside>

      <div id="xm-community" class="xm-modal" hidden>
        <div class="xm-backdrop" data-xm-close="community" aria-hidden="true"></div>
        <div class="xm-window" role="dialog" aria-modal="true" aria-labelledby="xm-community-title">
          <header class="xm-head">
            <div>
              <p class="xm-kicker">COMMUNITY CONCIERGE · 6</p>
              <h2 id="xm-community-title" class="xm-title">📦 社區小魔鏡</h2>
              <p class="xm-sub">刷臉門禁、包裹與掛號收發、社區即時公告，一站完成。</p>
            </div>
            <button id="xm-community-close" class="xm-close" type="button" aria-label="關閉社區小魔鏡">✕</button>
          </header>

          <div class="xm-layout">
            <div class="xm-stack">
              <section class="xm-card xm-card--accent" aria-label="住戶刷臉認證">
                <div class="xm-identity">
                  <div id="xm-avatar" class="xm-avatar" aria-hidden="true">🙂</div>
                  <div style="min-width:0;flex:1;">
                    <p id="xm-resident-name" class="xm-identity-name">尚未完成刷臉認證</p>
                    <p id="xm-resident-meta" class="xm-identity-meta">目前為訪客模式，仍可產生取件憑證</p>
                  </div>
                  <span id="xm-resident-chip" class="xm-chip">GUEST</span>
                </div>
                <button id="xm-face-btn" class="xm-btn xm-btn--accent xm-btn--wide" type="button" style="margin-top:9px;">🙂 刷臉認證領包裹</button>
                <p id="xm-face-status" class="xm-status">按下後優先使用既有 magicMirrorFace 辨識；未註冊時自動切換 VIP 住戶示範模式。</p>
              </section>

              <section class="xm-card" aria-label="包裹與掛號收發管理">
                <div class="xm-card-head">
                  <div>
                    <p class="xm-label">PARCEL DESK</p>
                    <h3 class="xm-card-title">待領包裹與掛號</h3>
                  </div>
                  <button id="xm-parcel-toggle" class="xm-mini" type="button">＋ 模擬管理員登錄</button>
                </div>
                <div id="xm-parcel-list" class="xm-parcels" aria-live="polite"></div>
                <form id="xm-parcel-form" class="xm-form" hidden>
                  <div class="xm-form-row">
                    <input id="xm-parcel-courier" class="xm-input" type="text" maxlength="24" placeholder="物流／寄件者，如黑貓宅急便" required>
                    <select id="xm-parcel-type" class="xm-select">
                      <option value="冷凍包裹">🧊 冷凍包裹</option>
                      <option value="常溫包裹" selected>📦 常溫包裹</option>
                      <option value="掛號信">✉️ 掛號信</option>
                      <option value="宅配箱">🚚 宅配箱</option>
                    </select>
                  </div>
                  <div class="xm-form-row">
                    <input id="xm-parcel-recipient" class="xm-input" type="text" maxlength="30" placeholder="收件人／戶別" value="A棟 8F 林先生" required>
                    <input id="xm-parcel-note" class="xm-input" type="text" maxlength="40" placeholder="備註（選填）">
                  </div>
                  <button class="xm-btn xm-btn--accent xm-btn--wide" type="submit">📥 登錄新包裹</button>
                </form>
              </section>
            </div>

            <div class="xm-stack">
              <section class="xm-card" aria-label="社區即時公告">
                <div class="xm-card-head">
                  <div>
                    <p class="xm-label">LIVE NOTICE</p>
                    <h3 class="xm-card-title">社區即時公告欄</h3>
                  </div>
                  <button id="xm-announce-speak" class="xm-mini" type="button">🔊 語音播報</button>
                </div>
                <div id="xm-announce-list" class="xm-notes"></div>
              </section>

              <section class="xm-card" aria-label="刷臉取件流程">
                <p class="xm-label">HOW IT WORKS</p>
                <div class="xm-notes" style="margin-top:8px;">
                  <div class="xm-note-item">
                    <div class="xm-note-icon">1️⃣</div>
                    <div><p class="xm-note-title">刷臉或訪客認證</p><p class="xm-note-text">優先比對已註冊人臉；未註冊時以 VIP 住戶示範模式通關。</p></div>
                  </div>
                  <div class="xm-note-item">
                    <div class="xm-note-icon">2️⃣</div>
                    <div><p class="xm-note-title">產生取件條碼</p><p class="xm-note-text">每件包裹都有獨立取件編號與 Canvas 一維條碼。</p></div>
                  </div>
                  <div class="xm-note-item">
                    <div class="xm-note-icon">3️⃣</div>
                    <div><p class="xm-note-title">確認簽收</p><p class="xm-note-text">簽收後記錄時間與住戶，並語音播報完成。</p></div>
                  </div>
                </div>
              </section>
            </div>
          </div>
        </div>
      </div>

      <div id="xm-service" class="xm-modal" hidden>
        <div class="xm-backdrop" data-xm-close="service" aria-hidden="true"></div>
        <div class="xm-window" role="dialog" aria-modal="true" aria-labelledby="xm-service-title">
          <header class="xm-head">
            <div>
              <p class="xm-kicker">SERVICE CONCIERGE · 7</p>
              <h2 id="xm-service-title" class="xm-title">🤖 客服小魔鏡</h2>
              <p class="xm-sub">優惠宣導、業務申辦、AI 客服問答與今日商業運勢。</p>
            </div>
            <button id="xm-service-close" class="xm-close" type="button" aria-label="關閉客服小魔鏡">✕</button>
          </header>

          <div class="xm-promo" id="xm-promo" aria-label="優惠活動輪播">
            <div id="xm-promo-track" class="xm-promo-track"></div>
            <div id="xm-promo-dots" class="xm-promo-dots" role="tablist" aria-label="優惠活動頁籤"></div>
          </div>

          <div class="xm-layout xm-layout--service" style="margin-top:14px;">
            <div class="xm-stack">
              <section class="xm-card" aria-label="一鍵業務申辦">
                <div class="xm-card-head">
                  <div>
                    <p class="xm-label">SERVICE COUNTER</p>
                    <h3 class="xm-card-title">一鍵業務申辦櫃檯</h3>
                  </div>
                  <span id="xm-svc-count" class="xm-chip">0 件</span>
                </div>

                <div class="xm-svc-grid">
                  <button class="xm-svc" type="button" data-svc="visitor">
                    <span class="xm-svc-emoji" aria-hidden="true">📝</span>
                    <span class="xm-svc-name">訪客臨時通行證</span>
                    <span class="xm-svc-hint">來訪登記 · 4 小時有效</span>
                  </button>
                  <button class="xm-svc" type="button" data-svc="repair">
                    <span class="xm-svc-emoji" aria-hidden="true">🔧</span>
                    <span class="xm-svc-name">設備報修登記</span>
                    <span class="xm-svc-hint">水電、門禁、公設</span>
                  </button>
                  <button class="xm-svc" type="button" data-svc="card">
                    <span class="xm-svc-emoji" aria-hidden="true">💳</span>
                    <span class="xm-svc-name">會員卡補發</span>
                    <span class="xm-svc-hint">遺失、感應不良</span>
                  </button>
                </div>

                <form id="xm-svc-form" class="xm-form" style="margin-top:9px;">
                  <div class="xm-form-row">
                    <select id="xm-svc-type" class="xm-select" aria-label="申辦類型">
                      <option value="visitor">📝 訪客臨時通行證</option>
                      <option value="repair">🔧 設備報修登記</option>
                      <option value="card">💳 會員卡補發</option>
                    </select>
                    <input id="xm-svc-name" class="xm-input" type="text" maxlength="24" placeholder="申請人姓名" required>
                  </div>
                  <div class="xm-form-row">
                    <input id="xm-svc-contact" class="xm-input" type="text" maxlength="30" placeholder="聯絡電話／戶別" required>
                    <input id="xm-svc-note" class="xm-input" type="text" maxlength="48" placeholder="補充說明（選填）">
                  </div>
                  <button class="xm-btn xm-btn--accent xm-btn--wide" type="submit">🚀 送出申辦</button>
                </form>

                <ul id="xm-svc-list" class="xm-svc-list" aria-live="polite"></ul>
              </section>
            </div>

            <div class="xm-stack">
              <section class="xm-card xm-card--accent" aria-label="互動式客服問答">
                <div class="xm-card-head">
                  <div>
                    <p class="xm-label">AI HELP DESK</p>
                    <h3 class="xm-card-title">互動客服 Q&amp;A</h3>
                  </div>
                  <span id="xm-qa-engine" class="xm-chip">離線客服</span>
                </div>
                <div id="xm-qa-log" class="xm-qa-log" aria-live="polite">
                  <div class="xm-bubble xm-bubble--ai">您好，我是客服小魔鏡。包裹、通行證、報修或優惠，都可以直接問我。</div>
                </div>
                <div id="xm-quick" class="xm-quick"></div>
                <form id="xm-qa-form" class="xm-qa-form">
                  <input id="xm-qa-input" class="xm-input" type="text" maxlength="120" placeholder="輸入您的問題…" autocomplete="off">
                  <button class="xm-btn xm-btn--accent" type="submit">送出</button>
                </form>
              </section>

              <section class="xm-card" aria-label="今日商業運勢">
                <div class="xm-card-head">
                  <div>
                    <p class="xm-label">DAILY FORTUNE</p>
                    <h3 class="xm-card-title">今日招財／事業運勢</h3>
                  </div>
                  <button id="xm-fortune-btn" class="xm-mini" type="button">🧧 抽一支</button>
                </div>
                <div id="xm-fortune" class="xm-fortune">
                  <div class="xm-fortune-row">
                    <span class="xm-fortune-label">💰 招財運勢</span>
                    <span class="xm-fortune-level" id="xm-fortune-level">尚未抽籤</span>
                  </div>
                  <p class="xm-fortune-text" id="xm-fortune-text">按下「🧧 抽一支」，讓客服小魔鏡為你揭曉今日財運與事業指引。</p>
                </div>
              </section>
            </div>
          </div>
        </div>
      </div>

      <div id="xm-pass" class="xm-modal" hidden>
        <div class="xm-backdrop" data-xm-close="pass" aria-hidden="true"></div>
        <div class="xm-window xm-pass-window" role="dialog" aria-modal="true" aria-labelledby="xm-pass-title">
          <header class="xm-head">
            <div>
              <p class="xm-kicker">PICKUP CERTIFICATE</p>
              <h2 id="xm-pass-title" class="xm-title">📲 刷臉取件憑證</h2>
              <p class="xm-sub">請確認條碼與取件編號，確認為本人後完成簽收。</p>
            </div>
            <button id="xm-pass-close" class="xm-close" type="button" aria-label="關閉取件憑證">✕</button>
          </header>
          <canvas id="xm-pass-canvas" class="xm-pass-canvas" width="840" height="340" aria-label="取件一維條碼"></canvas>
          <dl class="xm-pass-meta">
            <div><dt>取件編號</dt><dd id="xm-pass-code">—</dd></div>
            <div><dt>物流／寄件</dt><dd id="xm-pass-courier">—</dd></div>
            <div><dt>收件人</dt><dd id="xm-pass-recipient">—</dd></div>
            <div><dt>認證住戶</dt><dd id="xm-pass-resident">—</dd></div>
          </dl>
          <div style="display:flex;gap:7px;">
            <button id="xm-pass-confirm" class="xm-btn xm-btn--accent" style="flex:1;" type="button">✅ 確認簽收</button>
            <button id="xm-pass-cancel" class="xm-btn" type="button">取消</button>
          </div>
          <p id="xm-pass-status" class="xm-status">簽收後會記錄時間，並同步更新包裹狀態。</p>
        </div>
      </div>

      <div id="xm-toast" class="xm-toast" hidden role="status" aria-live="polite"></div>
    </div>
  `;

  const styleEl = document.createElement("style");
  styleEl.id = "xm-style";
  styleEl.textContent = CSS;
  document.head.appendChild(styleEl);

  const shell = document.createElement("div");
  shell.className = "xm-shell";
  shell.innerHTML = HTML;
  document.body.appendChild(shell);

  const els = {
    dock: $("#xm-dock"),
    openCommunity: $("#xm-open-community"),
    openService: $("#xm-open-service"),

    community: $("#xm-community"),
    communityClose: $("#xm-community-close"),
    avatar: $("#xm-avatar"),
    residentName: $("#xm-resident-name"),
    residentMeta: $("#xm-resident-meta"),
    residentChip: $("#xm-resident-chip"),
    faceBtn: $("#xm-face-btn"),
    faceStatus: $("#xm-face-status"),

    parcelList: $("#xm-parcel-list"),
    parcelToggle: $("#xm-parcel-toggle"),
    parcelForm: $("#xm-parcel-form"),
    parcelCourier: $("#xm-parcel-courier"),
    parcelType: $("#xm-parcel-type"),
    parcelRecipient: $("#xm-parcel-recipient"),
    parcelNote: $("#xm-parcel-note"),

    announceList: $("#xm-announce-list"),
    announceSpeak: $("#xm-announce-speak"),

    service: $("#xm-service"),
    serviceClose: $("#xm-service-close"),
    promoTrack: $("#xm-promo-track"),
    promoDots: $("#xm-promo-dots"),
    promo: $("#xm-promo"),

    svcGrid: $(".xm-svc-grid"),
    svcForm: $("#xm-svc-form"),
    svcType: $("#xm-svc-type"),
    svcName: $("#xm-svc-name"),
    svcContact: $("#xm-svc-contact"),
    svcNote: $("#xm-svc-note"),
    svcList: $("#xm-svc-list"),
    svcCount: $("#xm-svc-count"),

    qaLog: $("#xm-qa-log"),
    qaForm: $("#xm-qa-form"),
    qaInput: $("#xm-qa-input"),
    qaEngine: $("#xm-qa-engine"),
    quick: $("#xm-quick"),
    fortune: $("#xm-fortune"),
    fortuneBtn: $("#xm-fortune-btn"),
    fortuneLevel: $("#xm-fortune-level"),
    fortuneText: $("#xm-fortune-text"),

    pass: $("#xm-pass"),
    passClose: $("#xm-pass-close"),
    passCanvas: $("#xm-pass-canvas"),
    passCode: $("#xm-pass-code"),
    passCourier: $("#xm-pass-courier"),
    passRecipient: $("#xm-pass-recipient"),
    passResident: $("#xm-pass-resident"),
    passConfirm: $("#xm-pass-confirm"),
    passCancel: $("#xm-pass-cancel"),
    passStatus: $("#xm-pass-status"),

    toast: $("#xm-toast")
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

  function positionDock() {
    const dock = els.dock;
    if (!dock) return;
    if (window.matchMedia("(max-width: 760px)").matches) {
      dock.style.top = "";
      dock.style.left = "";
      dock.style.right = "";
      dock.style.transform = "";
      return;
    }

    const nav = document.getElementById("pm-nav");
    let top = 72;

    if (nav) {
      const style = window.getComputedStyle(nav);
      const rect = nav.getBoundingClientRect();
      if (style.display !== "none" && rect.height > 0) top = rect.bottom + 8;
    }

    dock.style.top = `${Math.round(top)}px`;
    dock.style.left = "50%";
    dock.style.right = "auto";
    dock.style.transform = "translateX(-50%)";
  }

  /* ===================== 包裹資料 ===================== */
  function defaultParcels() {
    const now = Date.now();
    const day = stamp();
    return [
      {
        id: "p-seed-cat",
        courier: "黑貓宅急便",
        type: "冷凍包裹",
        recipient: "A棟 8F 林先生",
        note: "冷凍海鮮，請盡速領取",
        code: `PKG-${day}-001`,
        status: "pending",
        arrivedAt: new Date(now - 65 * 60 * 1000).toISOString()
      },
      {
        id: "p-seed-shopee",
        courier: "蝦皮店到店",
        type: "常溫包裹",
        recipient: "A棟 8F 林先生",
        note: "箱裝，請至包裹室 B 櫃",
        code: `PKG-${day}-002`,
        status: "pending",
        arrivedAt: new Date(now - 3.2 * 60 * 60 * 1000).toISOString()
      },
      {
        id: "p-seed-post",
        courier: "中華郵政",
        type: "掛號信",
        recipient: "A棟 8F 林先生",
        note: "掛號信，需本人簽收",
        code: `REG-${day}-003`,
        status: "pending",
        arrivedAt: new Date(now - 6.5 * 60 * 60 * 1000).toISOString()
      }
    ];
  }

  function parcelIcon(type) {
    if (type === "冷凍包裹") return "🧊";
    if (type === "掛號信") return "✉️";
    if (type === "宅配箱") return "🚚";
    return "📦";
  }

  function normalizeParcel(raw) {
    if (!raw || typeof raw !== "object") return null;
    const code = String(raw.code || "").trim();
    if (!code) return null;
    return {
      id: String(raw.id || `p-${Math.random().toString(36).slice(2, 9)}`),
      courier: String(raw.courier || "社區包裹室").slice(0, 30),
      type: String(raw.type || "常溫包裹").slice(0, 12),
      recipient: String(raw.recipient || "A棟住戶").slice(0, 40),
      note: String(raw.note || "").slice(0, 60),
      code,
      status: raw.status === "signed" ? "signed" : "pending",
      arrivedAt: raw.arrivedAt ? String(raw.arrivedAt) : new Date().toISOString(),
      signedAt: raw.signedAt ? String(raw.signedAt) : "",
      signedBy: raw.signedBy ? String(raw.signedBy) : ""
    };
  }

  function loadParcels() {
    const parsed = readJSON(PARCEL_KEY, null);
    if (Array.isArray(parsed) && parsed.length) {
      state.parcels = parsed.map(normalizeParcel).filter(Boolean);
    } else {
      state.parcels = defaultParcels();
      saveParcels();
    }
  }

  function saveParcels() {
    safeSet(PARCEL_KEY, JSON.stringify(state.parcels));
  }

  function renderParcels() {
    if (!els.parcelList) return;
    const sorted = state.parcels.slice().sort((a, b) => {
      if (a.status !== b.status) return a.status === "pending" ? -1 : 1;
      return new Date(b.arrivedAt) - new Date(a.arrivedAt);
    });

    if (!sorted.length) {
      els.parcelList.innerHTML = `<p class="xm-note-text" style="padding:10px;">目前沒有待領包裹，包裹室很乾淨。</p>`;
      return;
    }

    els.parcelList.innerHTML = sorted.map((parcel) => {
      const signed = parcel.status === "signed";
      const signMeta = signed
        ? `✅ 已簽收 · ${fmtDateTime(parcel.signedAt)}${parcel.signedBy ? ` · ${escapeHtml(parcel.signedBy)}` : ""}`
        : `到貨 ${fmtDateTime(parcel.arrivedAt)}${parcel.note ? ` · ${escapeHtml(parcel.note)}` : ""}`;
      return `
        <div class="xm-parcel${signed ? " xm-parcel--signed" : ""}">
          <div class="xm-parcel-icon" aria-hidden="true">${parcelIcon(parcel.type)}</div>
          <div style="min-width:0;">
            <p class="xm-parcel-title">${escapeHtml(parcel.courier)} · ${escapeHtml(parcel.type)}</p>
            <p class="xm-parcel-meta">${escapeHtml(parcel.code)} · ${escapeHtml(parcel.recipient)}</p>
            <p class="xm-parcel-meta">${signMeta}</p>
          </div>
          <div class="xm-parcel-actions">
            ${signed
              ? `<span class="xm-chip xm-chip--ok">✅ 已簽收</span>`
              : `<button class="xm-mini" type="button" data-claim="${escapeHtml(parcel.id)}">📲 刷臉領取</button>`}
          </div>
        </div>
      `;
    }).join("");
  }

  /* ===================== 住戶認證 ===================== */
  function renderIdentity() {
    if (!els.residentName) return;
    if (state.resident) {
      els.residentName.textContent = state.resident.label;
      els.residentMeta.textContent = state.resident.source === "face"
        ? "人臉辨識成功 · 門禁與包裹領取已解鎖"
        : "示範模式 · 可產生取件憑證與簽收紀錄";
      els.residentChip.textContent = state.resident.source === "face" ? "VERIFIED" : "VIP DEMO";
      els.residentChip.className = "xm-chip " + (state.resident.source === "face" ? "xm-chip--ok" : "xm-chip--warn");
      els.avatar.textContent = state.resident.source === "face" ? "😎" : "🙂";
    } else {
      els.residentName.textContent = "尚未完成刷臉認證";
      els.residentMeta.textContent = "目前為訪客模式，仍可產生取件憑證";
      els.residentChip.textContent = "GUEST";
      els.residentChip.className = "xm-chip";
      els.avatar.textContent = "🙂";
    }
  }

  function setFaceStatus(text, tone) {
    if (!els.faceStatus) return;
    els.faceStatus.textContent = text;
    els.faceStatus.className = "xm-status" + (tone ? ` is-${tone}` : "");
  }

  function applyFallbackResident(reason) {
    state.resident = { name: "", label: FALLBACK_RESIDENT, source: "fallback", reason };
    renderIdentity();
  }

  function ensureResident() {
    if (!state.resident) {
      applyFallbackResident("尚未刷臉");
      return false;
    }
    return state.resident.source === "face";
  }

  async function identifyResident() {
    if (state.identifying) return;
    state.identifying = true;
    els.faceBtn.disabled = true;
    els.residentChip.textContent = "SCANNING";
    els.residentChip.className = "xm-chip xm-chip--warn";
    setFaceStatus("🙂 正在透過 magicMirrorFace 比對住戶人臉…請看向鏡頭。", "busy");

    let name = "";
    const face = window.magicMirrorFace;

    if (face && typeof face.identifyOnce === "function") {
      try {
        const result = await withTimeout(face.identifyOnce(), 9000);
        if (result && result.name) name = String(result.name);
      } catch (err) {
        name = "";
      }
    }

    state.identifying = false;
    els.faceBtn.disabled = false;

    if (name) {
      state.resident = { name, label: `${name} · 住戶`, source: "face" };
      renderIdentity();
      setFaceStatus(`✅ 歡迎回來，${name}。門禁與包裹領取已解鎖。`, "ok");
      speak(`歡迎回來，${name}。門禁與包裹領取已解鎖。`);
      toast(`✅ 已辨識 ${name}`);
    } else {
      applyFallbackResident("人臉未註冊或鏡頭未啟動");
      setFaceStatus("⚠️ 未找到已註冊人臉（或鏡頭未啟動），已切換「訪客／VIP 住戶（A棟 8F）」示範模式。", "err");
      speak("人臉資料尚未註冊，已為您啟用訪客與 VIP 住戶示範模式，仍可領取包裹。");
      toast("已切換 VIP 住戶示範模式");
    }
  }

  /* ===================== 社區公告 ===================== */
  function renderAnnouncements() {
    if (!els.announceList) return;
    els.announceList.innerHTML = ANNOUNCEMENTS.map((item) => `
      <div class="xm-note-item">
        <div class="xm-note-icon" aria-hidden="true">${item.icon}</div>
        <div>
          <p class="xm-note-tag">${escapeHtml(item.tag)} · ${escapeHtml(item.time)}</p>
          <p class="xm-note-title">${escapeHtml(item.title)}</p>
          <p class="xm-note-text">${escapeHtml(item.text)}</p>
        </div>
      </div>
    `).join("");
  }

  function speakAnnouncements() {
    const text = ANNOUNCEMENTS.map((item) => `${item.title}。${item.text}`).join(" ");
    speak(`社區通知。${text}`);
    toast("🔊 正在播報社區通知");
  }

  /* ===================== 取件條碼 ===================== */
  function hashString(text) {
    let hash = 2166136261;
    for (let i = 0; i < text.length; i += 1) {
      hash ^= text.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
    return hash >>> 0;
  }

  function drawBarcode(canvas, parcel) {
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const W = canvas.width;
    const H = canvas.height;
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, W, H);

    ctx.fillStyle = "#0b1220";
    ctx.textAlign = "left";
    ctx.font = '600 20px "Segoe UI", "Noto Sans TC", sans-serif';
    ctx.fillText("MAGIC MIRROR · COMMUNITY PARCEL", 46, 48);

    ctx.textAlign = "right";
    ctx.font = '500 15px "Noto Sans TC", "Segoe UI", sans-serif';
    ctx.fillStyle = "#475569";
    ctx.fillText(`ISSUED ${todaySlash()}`, W - 46, 48);

    ctx.strokeStyle = "#0b1220";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(46, 64);
    ctx.lineTo(W - 46, 64);
    ctx.stroke();

    const top = 82;
    const bottom = H - 112;
    const barHeight = bottom - top;
    const seedBase = `${parcel.code}|${parcel.recipient}|${parcel.courier}`;

    let seed = hashString(seedBase) || 1;
    const units = [];
    let totalUnits = 0;
    for (let i = 0; i < 96; i += 1) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      const unit = 1 + (seed % 4);
      units.push(unit);
      totalUnits += unit;
    }

    const left = 52;
    const right = W - 52;
    const scale = (right - left) / totalUnits;
    let x = left;
    ctx.fillStyle = "#0b1220";

    // 左右護線
    ctx.fillRect(left - 6, top, 2, barHeight);
    ctx.fillRect(right + 4, top, 2, barHeight);

    for (let i = 0; i < units.length; i += 1) {
      const width = units[i] * scale;
      if (i % 2 === 0) {
        ctx.fillRect(x, top, Math.max(1, width - 0.35), barHeight);
      }
      x += width;
    }

    ctx.textAlign = "center";
    ctx.fillStyle = "#0b1220";
    ctx.font = '700 26px "Cascadia Code", Consolas, monospace';
    ctx.fillText(parcel.code, W / 2, H - 62);

    ctx.fillStyle = "#475569";
    ctx.font = '500 14px "Noto Sans TC", "Segoe UI", sans-serif';
    ctx.fillText(`${parcel.courier} · ${parcel.type} · ${parcel.recipient}`, W / 2, H - 34);

    ctx.strokeStyle = "#cbd5e1";
    ctx.lineWidth = 1;
    ctx.strokeRect(12, 12, W - 24, H - 24);
  }

  function setPassStatus(text, tone) {
    if (!els.passStatus) return;
    els.passStatus.textContent = text;
    els.passStatus.className = "xm-status" + (tone ? ` is-${tone}` : "");
  }

  function openPass(parcel) {
    if (!parcel || parcel.status !== "pending") return;
    state.claim = parcel;
    ensureResident();
    const residentLabel = state.resident ? state.resident.label : FALLBACK_RESIDENT;

    els.passCode.textContent = parcel.code;
    els.passCourier.textContent = `${parcel.courier} · ${parcel.type}`;
    els.passRecipient.textContent = parcel.recipient;
    els.passResident.textContent = residentLabel;
    setPassStatus("確認無誤後按「✅ 確認簽收」，系統會記錄簽收時間。");
    drawBarcode(els.passCanvas, parcel);
    els.pass.hidden = false;
    els.passConfirm.disabled = false;
    speak(`請確認取件憑證，編號 ${parcel.code}，收件人 ${parcel.recipient}。`);
  }

  function closePass() {
    if (!els.pass) return;
    els.pass.hidden = true;
    state.claim = null;
  }

  function confirmPass() {
    const parcel = state.claim;
    if (!parcel) return;
    ensureResident();
    parcel.status = "signed";
    parcel.signedAt = new Date().toISOString();
    parcel.signedBy = state.resident ? state.resident.label : FALLBACK_RESIDENT;
    saveParcels();
    renderParcels();
    els.passConfirm.disabled = true;
    setPassStatus(`✅ 已由 ${parcel.signedBy} 完成簽收，包裹狀態已更新。`, "ok");
    speak("包裹已完成簽收。");
    toast("✅ 包裹已完成簽收");
    window.setTimeout(closePass, 750);
  }

  /* ===================== 包裹登錄 ===================== */
  function toggleParcelForm(force) {
    const show = typeof force === "boolean" ? force : els.parcelForm.hidden;
    els.parcelForm.hidden = !show;
    els.parcelToggle.textContent = show ? "✕ 收起登錄表單" : "＋ 模擬管理員登錄";
    if (show) els.parcelCourier.focus();
  }

  function addParcel(event) {
    event.preventDefault();
    const courier = els.parcelCourier.value.trim();
    const type = els.parcelType.value;
    const recipient = els.parcelRecipient.value.trim();
    if (!courier || !recipient) {
      els.parcelForm.reportValidity();
      return;
    }

    const day = stamp();
    const sameDay = state.parcels.filter((p) => p.code.includes(day)).length + 1;
    const code = `${type === "掛號信" ? "REG" : "PKG"}-${day}-${String(sameDay).padStart(3, "0")}`;
    const parcel = {
      id: `p-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      courier,
      type,
      recipient,
      note: els.parcelNote.value.trim(),
      code,
      status: "pending",
      arrivedAt: new Date().toISOString()
    };

    state.parcels.unshift(parcel);
    saveParcels();
    renderParcels();
    els.parcelCourier.value = "";
    els.parcelNote.value = "";
    toggleParcelForm(false);
    toast(`📥 已登錄 ${courier} 包裹`);
    speak(`已為 ${recipient} 登錄新包裹，取件編號 ${code}。`);
  }

  /* ===================== 社區面板開關 ===================== */
  function openCommunity() {
    if (!els.community) return;
    stopSpeak();
    stopPromo();
    els.service.hidden = true;
    els.community.hidden = false;
    els.pass.hidden = true;
    positionDock();
    renderIdentity();
    renderParcels();
    renderAnnouncements();
    speak("社區小魔鏡已開啟。可以刷臉認證、領取包裹，或聆聽社區通知。");
  }

  /* ===================== 優惠輪播 ===================== */
  function loadClaims() {
    const parsed = readJSON(PROMO_KEY, []);
    state.claims = Array.isArray(parsed)
      ? parsed.map((item) => String(typeof item === "string" ? item : (item && item.code) || "")).filter(Boolean)
      : [];
  }

  function saveClaims() {
    safeSet(PROMO_KEY, JSON.stringify(state.claims));
  }

  function renderPromos() {
    if (!els.promoTrack || !els.promoDots) return;
    els.promoTrack.innerHTML = PROMOS.map((promo, index) => {
      const claimed = state.claims.includes(promo.code);
      return `
        <article class="xm-slide xm-slide--${promo.accent}" data-emoji="${promo.emoji}" data-slide-promo="${promo.id}" aria-hidden="${index === 0 ? "false" : "true"}">
          <span class="xm-promo-badge">✨ ${escapeHtml(promo.badge)}</span>
          <div>
            <h3 class="xm-promo-title">${escapeHtml(promo.title)}</h3>
            <p class="xm-promo-desc">${escapeHtml(promo.desc)}</p>
          </div>
          <div class="xm-promo-foot">
            <span class="xm-code">${escapeHtml(promo.code)}</span>
            <button class="xm-mini" type="button" data-promo="${promo.id}">${claimed ? "✅ 再複製優惠碼" : "🎁 領取並複製"}</button>
          </div>
        </article>
      `;
    }).join("");

    els.promoDots.innerHTML = PROMOS.map((promo, index) => `
      <button class="xm-dot${index === 0 ? " is-on" : ""}" type="button" role="tab" data-dot="${index}" aria-label="第 ${index + 1} 張：${escapeHtml(promo.title)}" aria-selected="${index === 0}"></button>
    `).join("");

    state.promoIndex = 0;
    updatePromo();
  }

  function updatePromo(index) {
    if (typeof index === "number") {
      state.promoIndex = ((index % PROMOS.length) + PROMOS.length) % PROMOS.length;
    }
    const current = state.promoIndex;
    els.promoTrack.style.transform = `translateX(-${current * 100}%)`;
    $$(".xm-slide", els.promoTrack).forEach((slide, i) => {
      slide.setAttribute("aria-hidden", i === current ? "false" : "true");
    });
    $$(".xm-dot", els.promoDots).forEach((dot, i) => {
      dot.classList.toggle("is-on", i === current);
      dot.setAttribute("aria-selected", i === current ? "true" : "false");
    });
  }

  function startPromo() {
    stopPromo();
    if (els.service.hidden) return;
    state.promoTimer = window.setInterval(() => {
      updatePromo(state.promoIndex + 1);
    }, 5200);
  }

  function stopPromo() {
    if (state.promoTimer) {
      window.clearInterval(state.promoTimer);
      state.promoTimer = 0;
    }
  }

  async function copyText(text) {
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
      return true;
    } catch (err) {
      return false;
    }
  }

  async function claimPromo(id, button) {
    const promo = PROMOS.find((item) => item.id === id);
    if (!promo) return;
    const ok = await copyText(promo.code);

    if (!state.claims.includes(promo.code)) {
      state.claims.push(promo.code);
      saveClaims();
    }
    if (button) button.textContent = "✅ 再複製優惠碼";

    toast(ok ? `🎁 已複製優惠碼 ${promo.code}` : `優惠碼：${promo.code}`);
    speak(ok
      ? `優惠碼 ${promo.code} 已複製，結帳時出示即可享有優惠。`
      : `優惠碼是 ${promo.code}，請手動記下。`);
  }

  /* ===================== 業務申辦 ===================== */
  function loadServices() {
    const parsed = readJSON(SERVICE_KEY, []);
    state.services = Array.isArray(parsed)
      ? parsed.map(normalizeService).filter(Boolean)
      : [];

    const stored = Number(safeGet(SERVICE_SEQ_KEY, "41"));
    let max = Number.isFinite(stored) && stored > 0 ? stored : 41;
    max = Math.max(41, max);
    state.services.forEach((service) => {
      const match = /#SRV-\d{4}-(\d+)/.exec(service.serial || "");
      if (match) max = Math.max(max, Number(match[1]));
    });
    state.seq = max;
  }

  function normalizeService(raw) {
    if (!raw || typeof raw !== "object" || !raw.serial) return null;
    return {
      id: String(raw.id || `s-${Math.random().toString(36).slice(2, 9)}`),
      serial: String(raw.serial),
      type: String(raw.type || "visitor"),
      name: String(raw.name || "住戶").slice(0, 30),
      contact: String(raw.contact || "").slice(0, 40),
      note: String(raw.note || "").slice(0, 60),
      step: clamp(Number(raw.step) || 0, 0, SERVICE_STEPS.length - 1),
      createdAt: raw.createdAt ? String(raw.createdAt) : new Date().toISOString()
    };
  }

  function saveServices() {
    safeSet(SERVICE_KEY, JSON.stringify(state.services));
  }

  function nextSerial() {
    state.seq += 1;
    safeSet(SERVICE_SEQ_KEY, String(state.seq));
    const year = new Date().getFullYear();
    return `#SRV-${year}-${String(state.seq).padStart(3, "0")}`;
  }

  function renderServices() {
    if (!els.svcList) return;
    if (els.svcCount) els.svcCount.textContent = `${state.services.length} 件`;

    if (!state.services.length) {
      els.svcList.innerHTML = `<li class="xm-svc-meta" style="padding:9px;">尚無申辦紀錄，選擇上方任一業務即可送出第一件。</li>`;
      return;
    }

    els.svcList.innerHTML = state.services.map((service) => {
      const info = SERVICE_TYPES[service.type] || SERVICE_TYPES.visitor;
      const done = service.step >= SERVICE_STEPS.length - 1;
      const chipClass = done ? "xm-chip--ok" : (service.step >= 1 ? "xm-chip--warn" : "");
      const progress = Math.round(((service.step + 1) / SERVICE_STEPS.length) * 100);
      return `
        <li class="xm-svc-item">
          <div style="min-width:0;">
            <span class="xm-svc-id">${escapeHtml(service.serial)}</span>
            <p class="xm-svc-meta">${info.icon} ${escapeHtml(info.label)} · ${escapeHtml(service.name)}${service.contact ? ` · ${escapeHtml(service.contact)}` : ""}</p>
            <p class="xm-svc-meta">${fmtDateTime(service.createdAt)} 送出${service.note ? ` · ${escapeHtml(service.note)}` : ""}</p>
            <div class="xm-progress" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${progress}"><span style="width:${progress}%;"></span></div>
          </div>
          <div style="display:flex;flex-direction:column;align-items:flex-end;gap:4px;">
            <span class="xm-chip ${chipClass}">${SERVICE_STEPS[service.step]}</span>
            ${done ? "" : `<button class="xm-mini" type="button" data-advance="${escapeHtml(service.id)}">▶ 推進</button>`}
          </div>
        </li>
      `;
    }).join("");
  }

  function selectServiceType(type) {
    const info = SERVICE_TYPES[type];
    if (!info) return;
    els.svcType.value = type;
    $$(".xm-svc", els.svcGrid).forEach((btn) => {
      btn.classList.toggle("is-on", btn.getAttribute("data-svc") === type);
    });
    els.svcNote.placeholder = info.hint;
    els.svcName.focus();
  }

  function submitService(event) {
    event.preventDefault();
    const type = els.svcType.value;
    const name = els.svcName.value.trim();
    const contact = els.svcContact.value.trim();
    if (!name || !contact) {
      els.svcForm.reportValidity();
      return;
    }

    const serial = nextSerial();
    const service = {
      id: `s-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      serial,
      type,
      name,
      contact,
      note: els.svcNote.value.trim(),
      step: 0,
      createdAt: new Date().toISOString()
    };
    state.services.unshift(service);
    saveServices();
    renderServices();

    els.svcName.value = "";
    els.svcContact.value = "";
    els.svcNote.value = "";
    $$(".xm-svc", els.svcGrid).forEach((btn) => btn.classList.remove("is-on"));

    toast(`🚀 申辦成功 ${serial}`);
    speak(`申辦成功，單號 ${serial.replace("#", "").replace(/-/g, " ")}，目前狀態已受理。`);
  }

  function advanceService(id) {
    const service = state.services.find((item) => item.id === id);
    if (!service) return;
    if (service.step >= SERVICE_STEPS.length - 1) return;
    service.step += 1;
    saveServices();
    renderServices();
    const label = SERVICE_STEPS[service.step];
    toast(`🔄 ${service.serial} → ${label}`);
    speak(`申辦單號 ${service.serial.replace("#", "")} 進度更新為 ${label}。`);
  }

  /* ===================== 客服 Q&A ===================== */
  function appendQa(role, text) {
    if (!els.qaLog) return null;
    const div = document.createElement("div");
    div.className = `xm-bubble xm-bubble--${role}`;
    div.textContent = text;
    els.qaLog.appendChild(div);
    els.qaLog.scrollTop = els.qaLog.scrollHeight;
    return div;
  }

  function renderQuickQuestions() {
    if (!els.quick) return;
    els.quick.innerHTML = QUICK_QUESTIONS.map((question) => (
      `<button class="xm-mini" type="button" data-q="${escapeHtml(question)}">${escapeHtml(question)}</button>`
    )).join("");
  }

  function offlineAnswer(question) {
    const text = String(question || "").toLowerCase();
    const hit = OFFLINE_FAQ.find((item) => item.keys.some((key) => text.includes(key)));
    if (hit) return hit.reply;
    return "這個問題我先幫你記下。您可以詢問包裹領取、訪客通行證、設備報修、會員卡補發、社區公告或優惠活動；若需要真人協助，管理中心服務時間為每日 08:00–22:00。";
  }

  function engineLabel() {
    try {
      const info = window.magicMirrorAI && window.magicMirrorAI.getState
        ? window.magicMirrorAI.getState()
        : null;
      const engine = info && (info.activeEngine || info.engine);
      if (engine === "gemini") return "Gemini 客服";
      if (engine === "ollama") return "Ollama 客服";
      if (engine === "offline") return "AI 離線回覆";
      return "AI 客服";
    } catch (err) {
      return "AI 客服";
    }
  }

  async function askService(question) {
    const text = String(question || "").trim();
    if (!text) return;
    if (state.busy) {
      toast("客服正在回覆上一題，請稍候");
      return;
    }

    state.busy = true;
    appendQa("user", text);
    const typing = appendQa("sys", "客服查詢中…");

    let reply = "";
    let usedAI = false;
    const ai = window.magicMirrorAI;
    const aiState = ai && typeof ai.getState === "function" ? ai.getState() : null;
    const canUseLiveAI = Boolean(
      ai && typeof ai.ask === "function" && aiState &&
      aiState.engine !== "offline" &&
      (aiState.hasKey || aiState.engine === "ollama")
    );

    if (canUseLiveAI) {
      try {
        const result = await withTimeout(ai.ask(text), 25000);
        if (result && String(result).trim()) {
          reply = String(result).trim();
          usedAI = true;
        }
      } catch (err) {
        reply = "";
      }
    }

    if (!reply) {
      reply = offlineAnswer(text);
    }

    if (typing) typing.remove();
    appendQa("ai", reply);
    if (els.qaEngine) els.qaEngine.textContent = usedAI ? engineLabel() : "離線客服";

    if (!usedAI) speak(reply);
    toast(usedAI ? "🤖 AI 客服已回覆" : "📚 已使用離線客服回覆");
    state.busy = false;
  }

  /* ===================== 商業運勢 ===================== */
  function drawFortune() {
    const wealth = WEALTH_FORTUNES[Math.floor(Math.random() * WEALTH_FORTUNES.length)];
    const career = CAREER_FORTUNES[Math.floor(Math.random() * CAREER_FORTUNES.length)];
    const luckyNumber = Math.floor(Math.random() * 9) + 1;
    const luckyColor = ["金色", "霓虹藍", "薄荷綠", "珊瑚紅", "琥珀橘"][Math.floor(Math.random() * 5)];

    if (!els.fortune) return;
    els.fortune.innerHTML = `
      <div class="xm-fortune-row">
        <span class="xm-fortune-label">💰 今日招財</span>
        <span class="xm-fortune-level">${wealth.level}</span>
      </div>
      <p class="xm-fortune-text">${escapeHtml(wealth.text)}</p>
      <div class="xm-fortune-row">
        <span class="xm-fortune-label">📈 事業運勢</span>
        <span class="xm-fortune-level">${career.level}</span>
      </div>
      <p class="xm-fortune-text">${escapeHtml(career.text)}</p>
      <div class="xm-fortune-row">
        <span class="xm-fortune-label">🍀 幸運色 / 數字</span>
        <span class="xm-fortune-level" style="font-size:10px;">${escapeHtml(luckyColor)} · ${luckyNumber}</span>
      </div>
    `;

    toast("🧧 今日運勢已抽出");
    speak(`今日招財運勢 ${wealth.level.replace(/★/g, "星").replace(/☆/g, "半星")}。${wealth.text} 事業方面，${career.text} 幸運色是 ${luckyColor}。`);
  }

  /* ===================== 客服面板開關 ===================== */
  function openService() {
    if (!els.service) return;
    stopSpeak();
    stopPromo();
    els.community.hidden = true;
    els.pass.hidden = true;
    els.service.hidden = false;
    positionDock();
    renderPromos();
    renderServices();
    renderQuickQuestions();
    if (els.qaEngine) els.qaEngine.textContent = window.magicMirrorAI ? engineLabel() : "離線客服";
    startPromo();
    speak("客服小魔鏡已開啟。可以領取優惠、申辦業務，或直接詢問客服問題。");
  }

  function closeAll() {
    if (els.community) els.community.hidden = true;
    if (els.service) els.service.hidden = true;
    if (els.pass) els.pass.hidden = true;
    state.claim = null;
    stopPromo();
    stopSpeak();
  }

  /* ===================== 事件綁定 ===================== */
  function bindEvents() {
    els.openCommunity.addEventListener("click", openCommunity);
    els.openService.addEventListener("click", openService);
    els.communityClose.addEventListener("click", closeAll);
    els.serviceClose.addEventListener("click", closeAll);
    els.passClose.addEventListener("click", closePass);
    els.passCancel.addEventListener("click", closePass);

    $$("[data-xm-close]", shell).forEach((node) => {
      node.addEventListener("click", () => {
        if (node.getAttribute("data-xm-close") === "pass") closePass();
        else closeAll();
      });
    });

    els.faceBtn.addEventListener("click", identifyResident);
    els.parcelToggle.addEventListener("click", () => toggleParcelForm());
    els.parcelForm.addEventListener("submit", addParcel);
    els.parcelList.addEventListener("click", (event) => {
      const btn = event.target.closest("[data-claim]");
      if (!btn) return;
      const parcel = state.parcels.find((item) => item.id === btn.getAttribute("data-claim"));
      if (parcel) openPass(parcel);
    });
    els.passConfirm.addEventListener("click", confirmPass);
    els.announceSpeak.addEventListener("click", speakAnnouncements);

    els.svcGrid.addEventListener("click", (event) => {
      const btn = event.target.closest("[data-svc]");
      if (btn) selectServiceType(btn.getAttribute("data-svc"));
    });
    els.svcForm.addEventListener("submit", submitService);
    els.svcList.addEventListener("click", (event) => {
      const btn = event.target.closest("[data-advance]");
      if (btn) advanceService(btn.getAttribute("data-advance"));
    });

    els.quick.addEventListener("click", (event) => {
      const btn = event.target.closest("[data-q]");
      if (!btn) return;
      askService(btn.getAttribute("data-q"));
    });
    els.qaForm.addEventListener("submit", (event) => {
      event.preventDefault();
      const value = els.qaInput.value;
      els.qaInput.value = "";
      askService(value);
    });
    els.fortuneBtn.addEventListener("click", drawFortune);

    els.promoTrack.addEventListener("click", (event) => {
      const btn = event.target.closest("[data-promo]");
      const slide = event.target.closest("[data-slide-promo]");
      const id = btn ? btn.getAttribute("data-promo") : (slide ? slide.getAttribute("data-slide-promo") : "");
      if (id) claimPromo(id, btn || (slide ? slide.querySelector("[data-promo]") : null));
    });
    els.promoDots.addEventListener("click", (event) => {
      const dot = event.target.closest("[data-dot]");
      if (!dot) return;
      updatePromo(Number(dot.getAttribute("data-dot")));
      startPromo();
    });
    els.promo.addEventListener("mouseenter", stopPromo);
    els.promo.addEventListener("mouseleave", () => {
      if (!els.service.hidden) startPromo();
    });

    document.addEventListener("keydown", (event) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      const target = event.target;
      const tag = (target && target.tagName ? target.tagName : "").toLowerCase();
      const typing = tag === "input" || tag === "textarea" || tag === "select" || (target && target.isContentEditable);

      if (event.key === "6" || event.key === "7") {
        if (typing) return;
        event.preventDefault();
        if (event.key === "6") openCommunity();
        else openService();
        return;
      }

      if (event.key === "Escape") {
        if (!els.pass.hidden) {
          closePass();
          return;
        }
        if (!els.community.hidden || !els.service.hidden) {
          closeAll();
        }
      }
    }, true);

    window.addEventListener("resize", positionDock);
    window.addEventListener("orientationchange", () => window.setTimeout(positionDock, 160));
    window.addEventListener("load", positionDock);
  }

  /* ===================== 初始化 ===================== */
  loadParcels();
  loadServices();
  loadClaims();
  renderParcels();
  renderAnnouncements();
  renderPromos();
  renderQuickQuestions();
  renderServices();
  renderIdentity();
  bindEvents();
  positionDock();
  window.setTimeout(positionDock, 700);

  window.__MAGIC_MIRROR_EXTRA_MODES_API__ = {
    state,
    openCommunity,
    openService,
    closeAll,
    identifyResident,
    openPass,
    closePass,
    confirmPass,
    askService,
    drawFortune,
    renderParcels,
    renderServices,
    renderPromos
  };

  console.info("[Magic Mirror] extra-modes.js 已載入：社區小魔鏡（6）／客服小魔鏡（7）");
})();
