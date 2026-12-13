/* 臨時煙霧測試：用最小 DOM stub 載入 face-id.js，確認初始化不拋錯
   用法：node smoke-face-id.js  （測完可刪） */
"use strict";

class FakeClassList {
  constructor() { this.set = new Set(); }
  add(...c) { c.forEach((x) => this.set.add(x)); }
  remove(...c) { c.forEach((x) => this.set.delete(x)); }
  toggle(c, force) {
    const on = force !== undefined ? force : !this.set.has(c);
    if (on) this.set.add(c); else this.set.delete(c);
    return on;
  }
  contains(c) { return this.set.has(c); }
}

class FakeEl {
  constructor(tag) {
    this.tagName = String(tag).toUpperCase();
    this.children = [];
    this.attrs = {};
    this.classList = new FakeClassList();
    this.style = {};
    this.dataset = {};
    this.listeners = {};
    this.hidden = false;
    this.disabled = false;
    this.textContent = "";
    this.value = "";
    this.className = "";
  }
  get parentNode() { return this._parent || null; }
  set id(v) { this.attrs.id = v; }
  get id() { return this.attrs.id || ""; }
  appendChild(c) {
    c._parent = this;
    this.children.push(c);
    // 模擬 CDN 載入失敗（離線），讓 load() 走降級路徑而不是永遠 pending
    if (c.tagName === "SCRIPT" && typeof c.onerror === "function") {
      queueMicrotask(() => c.onerror(new Error("offline stub")));
    }
    return c;
  }
  append(...cs) { cs.forEach((c) => this.appendChild(c)); }
  setAttribute(k, v) { this.attrs[k] = String(v); }
  getAttribute(k) { return this.attrs[k]; }
  addEventListener(type, fn) { (this.listeners[type] = this.listeners[type] || []).push(fn); }
  removeEventListener() {}
  focus() {}
  blur() {}
  querySelector() { return null; }
  querySelectorAll() { return []; }
  getContext() { return null; }
}

const head = new FakeEl("head");
const body = new FakeEl("body");
const camera = new FakeEl("video");
camera.attrs.id = "camera";
camera.srcObject = null;
camera.readyState = 0;
camera.videoWidth = 0;
camera.videoHeight = 0;

const registry = { camera };

global.window = global;
global.document = {
  readyState: "complete",
  head,
  body,
  createElement: (tag) => new FakeEl(tag),
  getElementById: (id) => registry[id] || null,
  addEventListener: (type, fn) => { (global.document._listeners = global.document._listeners || {})[type] = fn; },
  querySelector: () => null,
  querySelectorAll: () => []
};
global.localStorage = {
  _m: {},
  getItem(k) { return k in this._m ? this._m[k] : null; },
  setItem(k, v) { this._m[k] = String(v); },
  removeItem(k) { delete this._m[k]; }
};
global.requestAnimationFrame = () => 0;
global.cancelAnimationFrame = () => {};
global.setTimeout = setTimeout;
global.clearTimeout = clearTimeout;
global.setInterval = setInterval;
global.clearInterval = clearInterval;

require("./face-id.js");

const api = window.magicMirrorFace;
if (!api) {
  console.error("FAIL: window.magicMirrorFace 未建立");
  process.exit(1);
}

const need = ["load", "start", "stop", "toggle", "enroll", "identifyOnce",
  "list", "remove", "clear", "setGreetEnabled", "on", "getState", "open", "close"];
const missing = need.filter((k) => typeof api[k] !== "function");
if (missing.length) {
  console.error("FAIL: 缺少 API：", missing);
  process.exit(1);
}

// 事件匯流排
let got = null;
const off = api.on((e) => { got = e; });
if (typeof off !== "function") { console.error("FAIL: on() 未回傳取消訂閱"); process.exit(1); }

// 狀態初始值
const s0 = api.getState();
if (s0.ready || s0.running || s0.people !== 0 || s0.enrolling) {
  console.error("FAIL: 初始狀態錯誤", s0);
  process.exit(1);
}

// list / 無鏡頭下的 identifyOnce 應回 null（不拋錯）
if (!Array.isArray(api.list())) { console.error("FAIL: list() 非陣列"); process.exit(1); }

(async () => {
  const r = await api.identifyOnce();
  if (r !== null) { console.error("FAIL: identifyOnce 無鏡頭應回 null，得到", r); process.exit(1); }

  // 無名字的 enroll 應拒絕
  let threw = false;
  try { await api.enroll("   "); } catch (e) { threw = true; }
  if (!threw) { console.error("FAIL: 空名字 enroll 未拒絕"); process.exit(1); }

  // setGreetEnabled / getState
  api.setGreetEnabled(false);
  if (api.getState().ready !== false) { console.error("FAIL: getState"); process.exit(1); }

  off();

  /* ===== 第二階段：模擬 faceapi 成功載入，驗證 Float32Array 轉換 ===== */
  const fail = (msg) => { throw new Error(msg); };
  class FakeLabeled {
    constructor(label, descriptors) {
      if (typeof label !== "string") fail("label not string");
      if (!Array.isArray(descriptors) || descriptors.some((d) => !(d instanceof Float32Array))) {
        // 與真實 face-api.js 同樣的嚴格檢查
        fail("descriptors must be array of Float32Array");
      }
      this.label = label;
      this.descriptors = descriptors;
    }
  }
  class FakeMatcher {
    constructor(inputs, threshold) {
      this.inputs = inputs;
      this.threshold = threshold;
      if (!inputs.length) fail("no inputs");
    }
    findBestMatch() { return { label: "unknown", distance: 1 }; }
  }
  window.faceapi = {
    LabeledFaceDescriptors: FakeLabeled,
    FaceMatcher: FakeMatcher,
    nets: {
      tinyFaceDetector: { loadFromUri: async () => {} },
      faceLandmark68TinyNet: { loadFromUri: async () => {} },
      faceRecognitionNet: { loadFromUri: async () => {} }
    },
    TinyFaceDetectorOptions: class {},
    detectSingleFace: () => ({ withFaceLandmarks: () => ({ withFaceDescriptor: async () => null }) })
  };

  // 預先塞一筆「普通陣列」資料（模擬 localStorage 回來的樣子）
  const plain = Array.from({ length: 128 }, () => Math.random() * 2 - 1);
  localStorage.setItem("magicMirrorFaceDB", JSON.stringify({
    people: [{ name: "測試", descriptors: [plain, plain], createdAt: 1 }]
  }));

  const okLoad = await api.load();
  if (!okLoad) { console.error("FAIL: 模擬載入失敗"); process.exit(1); }

  const s1 = api.getState();
  if (!s1.ready || s1.people !== 1) { console.error("FAIL: 載入後狀態", s1); process.exit(1); }

  // identifyOnce 應能走完整條偵測路徑（fake detect 回 null）
  const r2 = await api.identifyOnce();
  if (r2 !== null) { console.error("FAIL: identifyOnce fake 路徑", r2); process.exit(1); }

  console.log("PASS: 第二階段通過（Float32Array 轉換 + matcher 建立 + 偵測路徑）");
  process.exit(0);
})().catch((e) => {
  console.error("FAIL: 例外：", e);
  process.exit(1);
});
