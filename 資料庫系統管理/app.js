// ============================================================================
// SQL Server (Ch06–Ch11) T-SQL 上機實戰刷題系統 - 核心互動邏輯
// ============================================================================

(function () {
  'use strict';

  const STORAGE_KEY = 'tsql_practice_v1';

  // -------------------- 狀態與持久化 --------------------
  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return { status: {}, codes: {}, notes: {}, lastId: 'p01' };
      const parsed = JSON.parse(raw);
      return {
        status: parsed.status || {},
        codes: parsed.codes || {},
        notes: parsed.notes || {},
        lastId: parsed.lastId || 'p01'
      };
    } catch {
      return { status: {}, codes: {}, notes: {}, lastId: 'p01' };
    }
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // 忽略私密瀏覽限制
    }
  }

  const state = loadState();
  let currentMode = 'fill'; // 'fill' (暖身填空) | 'blind' (上機盲打)
  let currentId = state.lastId;

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  function copyText(text, btn, originalLabel) {
    const done = () => {
      if (!btn) return;
      btn.textContent = '✅ 已複製';
      setTimeout(() => { btn.textContent = originalLabel; }, 1400);
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done);
    } else {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
      done();
    }
  }

  // -------------------- DOM 元素 --------------------
  const problemDrawer = document.getElementById('problem-drawer');
  const templateDrawer = document.getElementById('template-drawer');
  const backdrop = document.getElementById('drawer-backdrop');
  const filterChapter = document.getElementById('filter-chapter');
  const filterDifficulty = document.getElementById('filter-difficulty');
  const filterStatus = document.getElementById('filter-status');
  const problemListEl = document.getElementById('problem-list');
  const overallProgressEl = document.getElementById('overall-progress');

  const sqlEditor = document.getElementById('sql-editor');
  const lineNumbersEl = document.getElementById('line-numbers');
  const probNoteEl = document.getElementById('prob-note');
  const hintsBar = document.getElementById('hints-bar');
  const hintDisplay = document.getElementById('hint-display');
  const resultPanel = document.getElementById('result-panel');
  const diffWrap = document.getElementById('diff-wrap');

  // -------------------- 抽屜控制 --------------------
  function closeDrawers() {
    problemDrawer.classList.remove('open');
    templateDrawer.classList.remove('open');
    backdrop.hidden = true;
  }

  document.getElementById('toggle-list-btn').addEventListener('click', () => {
    closeDrawers();
    problemDrawer.classList.add('open');
    backdrop.hidden = false;
  });

  // 頂部「🏆 考古題實戰 (12)」快速入口
  document.getElementById('jump-exam-btn').addEventListener('click', () => {
    filterChapter.value = 'exam';
    filterDifficulty.value = 'all';
    filterStatus.value = 'all';
    const current = getCurrentProblem();
    if (current.ch !== 'exam') {
      loadProblem('e01');
    } else {
      renderProblemList();
    }
    closeDrawers();
    problemDrawer.classList.add('open');
    backdrop.hidden = false;
  });
  document.getElementById('close-list-btn').addEventListener('click', closeDrawers);

  document.getElementById('open-templates-btn').addEventListener('click', () => {
    closeDrawers();
    templateDrawer.classList.add('open');
    backdrop.hidden = false;
  });
  document.getElementById('close-templates-btn').addEventListener('click', closeDrawers);
  backdrop.addEventListener('click', closeDrawers);

  // 渲染救急模板抽屜
  const templateListEl = document.getElementById('template-list');
  templateListEl.innerHTML = PRACTICE_DATA.templates
    .map((t, i) => `
      <div class="tpl-card">
        <div class="tpl-head">
          <span>${escapeHtml(t.title)}</span>
          <button class="btn btn-xs btn-outline tpl-copy" data-tpl="${i}">📋 複製</button>
        </div>
        <pre class="tpl-pre">${escapeHtml(t.code)}</pre>
      </div>
    `)
    .join('');

  templateListEl.addEventListener('click', (e) => {
    const btn = e.target.closest('.tpl-copy');
    if (!btn) return;
    const tpl = PRACTICE_DATA.templates[Number(btn.dataset.tpl)];
    copyText(tpl.code, btn, '📋 複製');
  });

  // -------------------- 倒數計時器 --------------------
  let timerSec = 300; // 預設 5 分鐘
  let timerId = null;
  const timerDisplay = document.getElementById('timer-display');
  const timerToggleBtn = document.getElementById('timer-toggle');

  function updateTimerDisplay() {
    const m = String(Math.floor(timerSec / 60)).padStart(2, '0');
    const s = String(timerSec % 60).padStart(2, '0');
    timerDisplay.textContent = `${m}:${s}`;
    timerDisplay.style.color = timerSec <= 30 ? 'var(--danger)' : 'var(--warn)';
  }

  timerToggleBtn.addEventListener('click', () => {
    if (timerId) {
      clearInterval(timerId);
      timerId = null;
      timerToggleBtn.textContent = '▶ 計時';
    } else {
      timerToggleBtn.textContent = '⏸ 暫停';
      timerId = setInterval(() => {
        if (timerSec > 0) {
          timerSec--;
          updateTimerDisplay();
        } else {
          clearInterval(timerId);
          timerId = null;
          timerToggleBtn.textContent = '▶ 計時';
        }
      }, 1000);
    }
  });

  document.getElementById('timer-reset').addEventListener('click', () => {
    if (timerId) {
      clearInterval(timerId);
      timerId = null;
      timerToggleBtn.textContent = '▶ 計時';
    }
    timerSec = 300;
    updateTimerDisplay();
  });

  // -------------------- 題庫清單與篩選 --------------------
  filterChapter.innerHTML = PRACTICE_DATA.chapters
    .map((c) => `<option value="${c.id}">${c.label}</option>`)
    .join('');

  function getStatusLabel(st) {
    if (st === 'done') return '✅ 已練習';
    if (st === 'review') return '🔁 需重刷';
    return '未作答';
  }

  function updateOverallProgress() {
    const doneCount = PRACTICE_DATA.problems.filter((p) => state.status[p.id] === 'done').length;
    overallProgressEl.textContent = `已練習 ${doneCount} / ${PRACTICE_DATA.problems.length} 題`;
  }

  function renderProblemList() {
    const ch = filterChapter.value;
    const diff = filterDifficulty.value;
    const st = filterStatus.value;

    const list = PRACTICE_DATA.problems.filter((p) => {
      const pSt = state.status[p.id] || 'todo';
      if (ch !== 'all' && p.ch !== ch) return false;
      if (diff !== 'all' && p.difficulty !== diff) return false;
      if (st !== 'all' && pSt !== st) return false;
      return true;
    });

    problemListEl.innerHTML = list.length
      ? list.map((p) => {
          const pSt = state.status[p.id] || 'todo';
          return `
            <button class="prob-item ${p.id === currentId ? 'active' : ''}" data-pid="${p.id}">
              <div class="prob-item-top">
                <span>${p.ch.toUpperCase()} · ${p.difficulty}</span>
                <span>${getStatusLabel(pSt)}</span>
              </div>
              <div class="prob-item-title">${p.id.toUpperCase()} ${escapeHtml(p.title)}</div>
            </button>
          `;
        }).join('')
      : '<p class="muted" style="padding:10px;">沒有符合篩選條件的題目。</p>';
  }

  [filterChapter, filterDifficulty, filterStatus].forEach((sel) => {
    sel.addEventListener('change', renderProblemList);
  });

  problemListEl.addEventListener('click', (e) => {
    const btn = e.target.closest('.prob-item');
    if (!btn) return;
    loadProblem(btn.dataset.pid);
    closeDrawers();
  });

  // -------------------- 載入題目與 Schema --------------------
  function getCurrentProblem() {
    return PRACTICE_DATA.problems.find((p) => p.id === currentId) || PRACTICE_DATA.problems[0];
  }

  function updateLineNumbers() {
    const lines = sqlEditor.value.split('\n').length;
    lineNumbersEl.textContent = Array.from({ length: Math.max(lines, 1) }, (_, i) => i + 1).join('\n');
  }

  function renderSchemas(tableNames) {
    const container = document.getElementById('prob-schemas');
    if (!tableNames || !tableNames.length) {
      container.innerHTML = '<p class="muted">本題為資料庫／資料表建置或DDL操作題，無需參考既有資料表 Schema。</p>';
      return;
    }
    container.innerHTML = tableNames
      .map((name) => {
        const cols = PRACTICE_DATA.schemas[name] || [];
        return `
          <div>
            <div class="schema-table-title">資料表：【${escapeHtml(name)}】</div>
            <table class="schema-table">
              <thead><tr><th>欄位名稱</th><th>資料型別</th><th>鍵值 / 說明</th></tr></thead>
              <tbody>
                ${cols.map((c) => `<tr><td>${c.col}</td><td>${c.type}</td><td>${c.key}</td></tr>`).join('')}
              </tbody>
            </table>
          </div>
        `;
      })
      .join('');
  }

  function updateStatusBadge(p) {
    const st = state.status[p.id] || 'todo';
    const badge = document.getElementById('prob-status-badge');
    badge.className = `badge badge-status ${st}`;
    badge.textContent = getStatusLabel(st);
  }

  function loadProblem(id) {
    const idx = PRACTICE_DATA.problems.findIndex((p) => p.id === id);
    const p = idx >= 0 ? PRACTICE_DATA.problems[idx] : PRACTICE_DATA.problems[0];
    currentId = p.id;
    state.lastId = p.id;
    saveState();

    document.getElementById('prob-ch-badge').textContent = p.ch.toUpperCase();
    document.getElementById('prob-diff-badge').textContent = p.difficulty;
    document.getElementById('prob-index-label').textContent = `${idx + 1} / ${PRACTICE_DATA.problems.length}`;
    document.getElementById('prob-title').textContent = `${p.id.toUpperCase()}｜${p.title}`;
    document.getElementById('prob-prompt').textContent = p.prompt;
    document.getElementById('prob-sample-io').textContent = p.sampleIO;
    updateStatusBadge(p);
    renderSchemas(p.tables);

    // 載入筆記與程式碼
    probNoteEl.value = state.notes[p.id] || '';
    if (state.codes[p.id] !== undefined) {
      sqlEditor.value = state.codes[p.id];
    } else {
      sqlEditor.value = currentMode === 'fill' ? p.skeleton : '';
    }
    updateLineNumbers();

    // 重置提示與檢核面板
    hintDisplay.hidden = true;
    resultPanel.hidden = true;
    renderProblemList();
    updateOverallProgress();
  }

  // 上一題 / 下一題
  document.getElementById('prev-prob-btn').addEventListener('click', () => {
    const idx = PRACTICE_DATA.problems.findIndex((p) => p.id === currentId);
    const prev = (idx - 1 + PRACTICE_DATA.problems.length) % PRACTICE_DATA.problems.length;
    loadProblem(PRACTICE_DATA.problems[prev].id);
  });

  document.getElementById('next-prob-btn').addEventListener('click', () => {
    const idx = PRACTICE_DATA.problems.findIndex((p) => p.id === currentId);
    const next = (idx + 1) % PRACTICE_DATA.problems.length;
    loadProblem(PRACTICE_DATA.problems[next].id);
  });

  // 筆記與程式碼自動儲存
  probNoteEl.addEventListener('input', () => {
    state.notes[currentId] = probNoteEl.value;
    saveState();
  });

  sqlEditor.addEventListener('input', () => {
    state.codes[currentId] = sqlEditor.value;
    saveState();
    updateLineNumbers();
  });

  sqlEditor.addEventListener('scroll', () => {
    lineNumbersEl.scrollTop = sqlEditor.scrollTop;
  });

  // Tab 縮排與 Ctrl+Enter 快捷鍵
  sqlEditor.addEventListener('keydown', (e) => {
    if (e.key === 'Tab') {
      e.preventDefault();
      const start = sqlEditor.selectionStart;
      const end = sqlEditor.selectionEnd;
      sqlEditor.value = sqlEditor.value.slice(0, start) + '    ' + sqlEditor.value.slice(end);
      sqlEditor.selectionStart = sqlEditor.selectionEnd = start + 4;
      state.codes[currentId] = sqlEditor.value;
      saveState();
      updateLineNumbers();
    } else if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      runSyntaxCheck();
    }
  });

  // -------------------- 雙模式切換 --------------------
  const modeFillBtn = document.getElementById('mode-fill-btn');
  const modeBlindBtn = document.getElementById('mode-blind-btn');

  modeFillBtn.addEventListener('click', () => {
    currentMode = 'fill';
    modeFillBtn.className = 'btn btn-xs btn-primary';
    modeBlindBtn.className = 'btn btn-xs btn-outline';
    hintsBar.hidden = false;
    const p = getCurrentProblem();
    if (!sqlEditor.value.trim()) {
      sqlEditor.value = p.skeleton;
      state.codes[p.id] = sqlEditor.value;
      saveState();
      updateLineNumbers();
    }
  });

  modeBlindBtn.addEventListener('click', () => {
    currentMode = 'blind';
    modeBlindBtn.className = 'btn btn-xs btn-primary';
    modeFillBtn.className = 'btn btn-xs btn-outline';
    hintsBar.hidden = true;
    hintDisplay.hidden = true;
    sqlEditor.value = '';
    state.codes[currentId] = '';
    saveState();
    updateLineNumbers();
  });

  document.getElementById('clear-code-btn').addEventListener('click', () => {
    sqlEditor.value = '';
    state.codes[currentId] = '';
    saveState();
    updateLineNumbers();
  });

  document.getElementById('copy-ssms-btn').addEventListener('click', function () {
    copyText(sqlEditor.value, this, '📋 複製到 SSMS');
  });

  // -------------------- 三段式提示 --------------------
  document.querySelectorAll('.hint-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const idx = Number(btn.dataset.hint);
      const p = getCurrentProblem();
      if (idx === 2) {
        sqlEditor.value = p.skeleton;
        state.codes[p.id] = p.skeleton;
        saveState();
        updateLineNumbers();
        hintDisplay.hidden = false;
        hintDisplay.innerHTML = '<strong>③ 語法骨架已載入編輯器！</strong>請將底線 <code>_____</code> 處補齊。';
      } else {
        hintDisplay.hidden = false;
        hintDisplay.innerHTML = `<strong>${idx === 0 ? '① 解題思路' : '② 必用關鍵字提示'}：</strong>${escapeHtml(p.hints[idx])}`;
      }
    });
  });

  // -------------------- T-SQL 規則檢核與並排 Diff --------------------
  function normalizeLine(line) {
    return line.trim().replace(/\s+/g, ' ').toLowerCase();
  }

  function renderSideBySideDiff(userCode, solCode) {
    const uLines = userCode.split('\n');
    const sLines = solCode.split('\n');
    const maxLen = Math.max(uLines.length, sLines.length);

    let uHtml = '';
    let sHtml = '';
    for (let i = 0; i < maxLen; i++) {
      const ul = uLines[i] !== undefined ? uLines[i] : '';
      const sl = sLines[i] !== undefined ? sLines[i] : '';
      const same = normalizeLine(ul) === normalizeLine(sl);
      const cls = same ? 'diff-same' : 'diff-diff';
      uHtml += `<span class="diff-line ${cls}">${escapeHtml(ul || ' ')}</span>`;
      sHtml += `<span class="diff-line ${cls}">${escapeHtml(sl || ' ')}</span>`;
    }
    document.getElementById('diff-user').innerHTML = uHtml;
    document.getElementById('diff-solution').innerHTML = sHtml;
  }

  function runSyntaxCheck() {
    const p = getCurrentProblem();
    const code = sqlEditor.value.trim();
    resultPanel.hidden = false;
    diffWrap.hidden = false;

    let passCount = 0;
    const listHtml = p.checks
      .map((chk) => {
        const matched = chk.regex.test(code);
        const passed = chk.mustNotMatch ? !matched : matched;
        if (passed) passCount++;
        return `<li class="${passed ? 'pass' : 'fail'}">${passed ? '✅ 通過' : '❌ 未通過'}：${escapeHtml(chk.label)}</li>`;
      })
      .join('');

    const allPass = passCount === p.checks.length;
    document.getElementById('result-summary').textContent = allPass
      ? `🎉 全部 ${passCount} 項 T-SQL 規則檢核通過！（可複製到 SSMS 實際執行驗證）`
      : `⚠️ 通過 ${passCount} / ${p.checks.length} 項檢核，請檢查紅字項目！`;

    document.getElementById('check-list').innerHTML = listHtml;
    document.getElementById('pitfall-box').innerHTML = `<strong>⚠️ 上機容易扣分／報錯提醒：</strong>${escapeHtml(p.pitfalls)}`;

    renderSideBySideDiff(sqlEditor.value, p.solution);

    if (allPass && state.status[p.id] !== 'done') {
      state.status[p.id] = 'done';
      saveState();
      updateStatusBadge(p);
      renderProblemList();
      updateOverallProgress();
    }
  }

  document.getElementById('check-sql-btn').addEventListener('click', runSyntaxCheck);

  document.getElementById('toggle-solution-btn').addEventListener('click', () => {
    diffWrap.hidden = !diffWrap.hidden;
  });

  document.getElementById('mark-done-btn').addEventListener('click', () => {
    const p = getCurrentProblem();
    state.status[p.id] = 'done';
    saveState();
    updateStatusBadge(p);
    renderProblemList();
    updateOverallProgress();
  });

  document.getElementById('mark-review-btn').addEventListener('click', () => {
    const p = getCurrentProblem();
    state.status[p.id] = 'review';
    saveState();
    updateStatusBadge(p);
    renderProblemList();
    updateOverallProgress();
  });

  // 初始化
  updateTimerDisplay();
  loadProblem(currentId);
})();
