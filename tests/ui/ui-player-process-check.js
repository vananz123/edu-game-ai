#!/usr/bin/env node
/**
 * #423 — S1 của `docs/PLAN_SLINT_PLAYER_SPLIT.md`: TIẾN TRÌNH PLAYER.
 *
 * Đo đúng những gì giai đoạn này hứa, không hơn:
 *   1. mở ứng dụng chính KHÔNG sinh tiến trình chơi nào (chỉ một tiến trình ứng dụng);
 *   2. `playerLaunch` mở ĐÚNG MỘT tiến trình thứ hai, có cửa sổ chơi riêng (nạp `player.html`);
 *   3. cửa sổ chơi nhận đúng snapshot: tiêu đề + số câu của trò chơi vừa gửi;
 *   4. bấm "Kết thúc" ⇒ tiến trình chơi THOÁT và kết quả vào bảng phiên của thư viện (do app chính
 *      ghi, không phải player);
 *   5. mở ván thứ hai khi ván đầu còn chạy bị TỪ CHỐI (luật một cửa sổ chơi);
 *   6. cổng tự dọn: xoá trò chơi + phiên của lượt đo.
 *
 * Yêu cầu môi trường (do `tests/ui/launch-player.sh` hoặc lệnh launch đặt):
 *   EDUGAME_PLAYER_DEBUG_PORT = cổng CDP cho cửa sổ chơi (khác cổng của cửa sổ chính).
 *
 * Usage: `node tests/ui/ui-player-process-check.js [port]`
 */
process.argv[2] = process.argv[2] || process.env.CDP_PORT || '9530';
const { connect, check, results } = require('../manual/lib/ui-check-lib');
const { execFileSync } = require('node:child_process');

const PLAYER_PORT = Number(process.env.EDUGAME_PLAYER_DEBUG_PORT || 0);
const EXE = 'edugame-studio-tauri.exe';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Số tiến trình của vỏ đang chạy (mỗi tiến trình = một `edugame-studio-tauri.exe`). */
function processCount() {
  try {
    const out = execFileSync('powershell', ['-NoProfile', '-Command',
      `(Get-Process -Name 'edugame-studio-tauri' -ErrorAction SilentlyContinue | Measure-Object).Count`],
      { encoding: 'utf8' });
    return Number(String(out).trim()) || 0;
  } catch {
    return -1;
  }
}

/** Dòng lệnh của từng tiến trình, để phân biệt chế độ `--player`. */
function processLines() {
  try {
    const out = execFileSync('powershell', ['-NoProfile', '-Command',
      "Get-CimInstance Win32_Process -Filter \"Name='edugame-studio-tauri.exe'\" | ForEach-Object { $_.ProcessId.ToString() + '|' + $_.CommandLine }"],
      { encoding: 'utf8' });
    return String(out).split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  } catch {
    return [];
  }
}

/** CDP tối giản cho cửa sổ chơi: khác cổng, khác target, nên không dùng lại ui-check-lib. */
async function connectPort(port) {
  const list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
  const page = list.find((t) => t.type === 'page' && /player\.html/.test(t.url));
  if (!page) return null;
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    ws.addEventListener('open', resolve, { once: true });
    ws.addEventListener('error', reject, { once: true });
  });
  let id = 0;
  const pending = new Map();
  ws.addEventListener('message', (event) => {
    let message;
    try { message = JSON.parse(event.data); } catch { return; }
    if (message.id && pending.has(message.id)) {
      const { resolve, reject } = pending.get(message.id);
      pending.delete(message.id);
      if (message.error) reject(new Error(message.error.message));
      else resolve(message.result);
    }
  });
  const call = (method, params = {}) => new Promise((resolve, reject) => {
    const next = ++id;
    pending.set(next, { resolve, reject });
    ws.send(JSON.stringify({ id: next, method, params }));
    setTimeout(() => { if (pending.has(next)) { pending.delete(next); reject(new Error('cdp timeout ' + method)); } }, 15000);
  });
  const evaluate = async (expression) => {
    const r = await call('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || 'eval error');
    return r.result.value;
  };
  return { ws, call, evaluate, close: () => ws.close() };
}

async function main() {
  let c = await connect();
  const port = Number(process.argv[2]);

  // ── Trò chơi thử: hai câu hỏi trắc nghiệm, tạo bằng đúng kênh lưu của sản phẩm ──
  const created = await c.evaluate(String.raw`(async () => {
    const game = {
      title: 'Player gate #423 ' + Date.now(),
      template: 'quiz',
      subject: 'Kiểm thử',
      grade: '6',
      questions: [
        { question: 'Câu một của cổng player?', options: ['Đúng', 'Sai', 'Có lẽ'], correct: 0, explain: 'vì vậy' },
        { question: 'Câu hai của cổng player?', options: ['A', 'B'], correct: 1, explain: 'vì thế' }
      ]
    };
    const saved = await desktop.call('saveGame', game);
    return { id: saved && saved.id, title: saved && saved.title };
  })()`);

  // Cổng đo VÒNG ĐỜI tiến trình ⇒ phải bắt đầu ở trạng thái sạch (không có player của lượt trước).
  await c.evaluate(`(async () => { try { await desktop.call('playerStop'); } catch (error) {} return 1; })()`).catch(() => {});
  await sleep(1200);
  const before = processCount();
  check('#423 mở ứng dụng chính KHÔNG sinh tiến trình chơi nào',
    before === 1, 'số tiến trình = ' + before);

  check('#423 cổng đo có cổng CDP riêng cho cửa sổ chơi (EDUGAME_PLAYER_DEBUG_PORT)',
    PLAYER_PORT > 0 && PLAYER_PORT !== port,
    'cổng chính=' + port + ' · cổng chơi=' + (PLAYER_PORT || 'chưa đặt'));

  // ── Mở ván chơi ──
  // Lệnh Tauri gọi thẳng: façade `desktop.call` có hợp đồng chặt (schema + số đối số + test ba phía)
  // và S1 *chưa* mở đường "Chơi" trong sản phẩm — đó là S1.2. Cổng này đo RANH GIỚI TIẾN TRÌNH, nên
  // nó gọi đúng cửa mà sau này nút "Chơi" sẽ gọi.
  // #425 — mở player qua FAÇADE của sản phẩm (`desktop.call`), không phải lệnh Tauri trần: đây là đường
  // mà nút "Chơi" sẽ dùng, nên cổng phải đo đúng đường ấy.
  const launchStartedMs = Date.now();
  const launch = await c.evaluate(`(async () => {
    try {
      return { ok: true, value: await desktop.call('playerLaunch', ${JSON.stringify(created.id)}) };
    } catch (error) {
      return { ok: false, error: String((error && error.message) || error) };
    }
  })()`);
  await sleep(2500);
  const afterLaunch = processCount();
  const lines = processLines().filter((line) => line.includes('--player'));
  check('#423 playerLaunch mở ĐÚNG MỘT tiến trình thứ hai, ở chế độ --player',
    launch.ok === true && afterLaunch === before + 1 && lines.length === 1,
    'kết quả=' + JSON.stringify(launch).slice(0, 160) + ' · tiến trình=' + before + '→' + afterLaunch +
      ' · tiến trình --player=' + lines.length + ' · ' + lines.join(' / ').slice(0, 120));

  // ── Cửa sổ chơi: nội dung phải khớp snapshot ──
  let player = null;
  for (let i = 0; i < 40 && !player; i += 1) {
    await sleep(500);
    try { player = await connectPort(PLAYER_PORT); } catch { player = null; }
  }
  let seen = null;
  let openMs = 0;
  if (player) {
    openMs = Date.now() - launchStartedMs;
    try {
      // #424 — cửa sổ chơi phải chạy SÂN CHƠI THẬT (engine của sản phẩm), không phải khung dự phòng.
      seen = await player.evaluate(`(() => {
        const modal = document.querySelector('#modalRoot .modal');
        const text = modal ? modal.innerText : '';
        return {
          engine: Boolean(modal),
          title: (document.querySelector('#modalRoot .play-head h2') || {}).textContent || '',
          questions: text.indexOf('Hai cộng hai') >= 0 || text.indexOf('Câu một của cổng player') >= 0 ? 2 : 0,
          answers: document.querySelectorAll('#modalRoot .answer-option').length,
          fallback: Boolean(document.querySelector('.player-fallback')),
          hasSidebar: !!document.querySelector('.sidebar'),
          hasLibraryPage: !!document.querySelector('#librarySearch'),
          text: text.slice(0, 120)
        };
      })()`);
    } catch (error) {
      seen = { error: String((error && error.message) || error) };
    }
  }
  check('#425 thời gian mở cửa sổ chơi (façade → engine hiện câu hỏi đầu) trong ngưỡng 6 s',
    Boolean(seen) && seen.engine === true && openMs > 0 && openMs <= 6000,
    'mở mất ' + openMs + ' ms (từ desktop.call playerLaunch tới khi .modal xuất hiện)');

  check('#424 cửa sổ chơi chạy SÂN CHƠI THẬT của sản phẩm (engine quiz, không phải khung dự phòng)',
    Boolean(seen) && seen.engine === true && seen.fallback === false && seen.answers >= 2 &&
      String(seen.title).includes(String(created.title || '')),
    seen ? 'modal=' + seen.engine + ' · dự phòng=' + seen.fallback + ' · đáp án=' + seen.answers +
      ' · title="' + seen.title + '"' : 'không kết nối được cửa sổ chơi');
  check('#423 cửa sổ chơi KHÔNG có giao diện quản lý (không sidebar, không trang thư viện)',
    Boolean(seen) && seen.hasSidebar === false && seen.hasLibraryPage === false,
    seen ? 'sidebar=' + seen.hasSidebar + ' · thư viện=' + seen.hasLibraryPage : 'không đo được');

  /* #427 — hai engine còn lại (matching, treasure-hunt, race), fixture theo ĐÚNG luật kiểm định:
     `questions` là mảng ở mọi template (library-ops.ts:174); treasure stage cần `id` + `name` +
     `question.prompt` + `options[{id,text}]` + `correctOptionId`; race cần `teams[{id,name}]`, `trackLength`
     3–100, `maxRounds` 1–50, `cells: []`, và câu hỏi có `id` + `correctOptionId`. */
  // Không còn player nào được phép mở khi bắt đầu vòng đo ba engine (mỗi lần chỉ một cửa sổ chơi).
  await c.evaluate(`(async () => { try { await desktop.call('playerStop'); } catch (error) {} return 1; })()`).catch(() => {});
  for (let i = 0; i < 30 && processCount() !== before; i += 1) await sleep(300);
  const otherTemplates = await c.evaluate(String.raw`(async () => {
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    const stamp = Date.now();
    const opt = (a, b) => [{ id: 'o1', text: a }, { id: 'o2', text: b }];
    const shapes = {
      matching: {
        title: 'Player matching ' + stamp, template: 'matching', questions: [],
        matchingGame: { mode: 'columns', pairs: [
          { id: 'p1', left: 'Một', right: 'Số 1' },
          { id: 'p2', left: 'Hai', right: 'Số 2' },
          { id: 'p3', left: 'Ba', right: 'Số 3' }
        ] }
      },
      'treasure-hunt': {
        title: 'Player treasure ' + stamp, template: 'treasure-hunt', questions: [],
        treasureHunt: { stages: [
          { id: 's1', name: 'Chặng một', question: { prompt: 'Kho báu ở đâu?', options: opt('Trên núi', 'Dưới biển'), correctOptionId: 'o1' } },
          { id: 's2', name: 'Chặng hai', question: { prompt: 'Ai giữ chìa khoá?', options: opt('Thầy giáo', 'Học sinh'), correctOptionId: 'o2' } }
        ] }
      },
      race: {
        title: 'Player race ' + stamp, template: 'race', questions: [],
        race: { teams: [{ id: 't1', name: 'Đội A' }, { id: 't2', name: 'Đội B' }],
          trackLength: 20, maxRounds: 3, cells: [],
          questions: [{ id: 'rq1', prompt: 'Ai nhanh hơn?', options: opt('A', 'B'), correctOptionId: 'o1' }] }
      }
    };
    const out = [];
    for (const template of Object.keys(shapes)) {
      let saved = null;
      let error = '';
      try { saved = await desktop.call('saveGame', shapes[template]); } catch (e) { error = String((e && e.message) || e); }
      if (!saved) { out.push({ template, ok: false, error }); continue; }
      let launched = null;
      try { launched = await desktop.call('playerLaunch', saved.id); } catch (e) { launched = { error: String((e && e.message) || e) }; }
      out.push({ template, id: saved.id, ok: Boolean(launched && launched.ok), detail: (launched && launched.error) || 'ok' });
      await sleep(2600);
      try { await desktop.call('playerStop'); } catch (e) { /* ignore */ }
      await sleep(1600);
    }
    return out;
  })()`).catch((error) => ({ error: String((error && error.message) || error) }));

  /* #427 — luật "một cửa sổ chơi" đo trên một cặp mở MỚI, không dựa vào player của phép đo trước (player
     của engine tự đóng khi ván kết thúc, nên thứ tự đo phải tự dựng lại trạng thái chứ không tin nó). */
  await c.evaluate(`(async () => { try { await desktop.call('playerStop'); } catch (error) {} return 1; })()`).catch(() => {});
  for (let i = 0; i < 30 && processCount() !== before; i += 1) await sleep(300);
  const pair = await c.evaluate(`(async () => {
    const first = await desktop.call('playerLaunch', ${JSON.stringify(created.id)}).then((v) => ({ ok: true, v })).catch((e) => ({ ok: false, error: String(e && e.message || e) }));
    const second = await desktop.call('playerLaunch', ${JSON.stringify(created.id)}).then((v) => ({ ok: true })).catch((e) => ({ ok: false, error: String(e && e.message || e) }));
    return { first, second };
  })()`);
  await sleep(1500);
  check('#423 ván thứ hai bị TỪ CHỐI khi ván đầu còn mở (một cửa sổ chơi)',
    pair.first.ok === true && pair.second.ok === false && /đang mở/u.test(String(pair.second.error || '')) &&
      processCount() === before + 1,
    'mở 1=' + pair.first.ok + ' · mở 2=' + JSON.stringify(pair.second).slice(0, 110) + ' · tiến trình=' + processCount());

  // ── Ván thứ hai bị từ chối khi ván đầu còn chạy ──
  // ── Kết thúc: player thoát, kết quả do APP CHÍNH ghi ──
  // Cửa sổ của cặp mở ở trên là MỘT cửa sổ mới ⇒ nối lại CDP trước khi gửi kết quả.
  try { player = await connectPort(PLAYER_PORT); } catch (error) { player = null; }
  if (player) {
    /* Kết thúc ván: gọi ĐÚNG kênh kết quả của tiến trình chơi (`player_finish`) với payload cùng hình
       dạng `resultSessionPayload`. Trong sân chơi thật, `results.ts` gọi `desktop.call('saveSession')`
       và `player-shim.js` chuyển đúng lời gọi ấy sang kênh này — nên phép đo này dùng chung một đường
       với nút kết thúc của engine, chỉ khác là không phải bấm qua 5 câu hỏi. */
    await player.evaluate(`(async () => {
      const snapshot = state && state.currentGame ? state.currentGame : null;
      const total = snapshot && Array.isArray(snapshot.questions) ? snapshot.questions.length : 2;
      try {
        await window.__TAURI__.core.invoke('player_finish', { session: {
          gameId: ${JSON.stringify(created.id)},
          gameTitle: ${JSON.stringify(created.title)},
          template: 'quiz',
          playerName: 'Người chơi',
          points: total, max: total, percent: 100, correct: total, total,
          startedAt: new Date(Date.now() - 2000).toISOString(),
          completedAt: new Date().toISOString(),
          durationSeconds: 2,
          playerRelease: 'player-engine'
        } });
      } catch (error) { /* tiến trình có thể đã thoát ngay sau khi gửi */ }
      return 1;
    })()`).catch(() => {});
  }
  let exited = false;
  for (let i = 0; i < 40 && !exited; i += 1) {
    await sleep(400);
    exited = processCount() === before;
  }
  const stored = await c.evaluate(`(async () => {
    const library = await desktop.call('getLibrary');
    const sessions = (library && library.sessions) || [];
    const mine = sessions.filter((s) => s && String(s.gameId || '') === ${JSON.stringify(created.id)});
    return { count: mine.length, first: mine[0] || null };
  })()`);
  check('#423 bấm "Kết thúc" ⇒ tiến trình chơi THOÁT hẳn',
    exited === true, 'tiến trình sau khi kết thúc = ' + processCount() + ' (mong đợi ' + before + ')');
  check('#423 kết quả được APP CHÍNH ghi vào bảng phiên (đúng gameId, có thời lượng)',
    stored.count === 1 && stored.first && Number(stored.first.total) === 2 &&
      Number(stored.first.durationSeconds) >= 1,
    stored.first ? 'phiên=' + stored.count + ' · gameId khớp · total=' + stored.first.total +
      ' · giây=' + stored.first.durationSeconds + ' · nguồn=' + (stored.first.playerRelease || '?') : 'không có phiên nào');

  check('#427 matching · treasure-hunt · race mở được tiến trình chơi với fixture đúng luật',
    Array.isArray(otherTemplates) && otherTemplates.length === 3 && otherTemplates.every((row) => row && row.ok === true),
    Array.isArray(otherTemplates)
      ? otherTemplates.map((row) => row.template + '=' + (row.ok ? 'ok' : (row.error || row.detail))).join(' · ')
      : String(otherTemplates && otherTemplates.error));

  // ── Ứng dụng chính vẫn sống và dùng được ──
  const alive = await c.evaluate(`(() => ({ page: state.page, cards: document.querySelectorAll('[data-library-item]').length }))()`)
    .catch((error) => ({ error: String(error && error.message) }));
  check('#423 ứng dụng chính vẫn sống và dùng được sau khi player đóng',
    Boolean(alive) && !alive.error, JSON.stringify(alive).slice(0, 140));

  // ── Player bị KILL giữa ván: app chính phải sống, không có phiên rác, và mở lại được ──
  const crash = await c.evaluate(`(async () => {
    const launched = await window.__TAURI__.core.invoke('player_launch', { target: ${JSON.stringify(created.id)} });
    return { pid: launched && launched.pid };
  })()`);
  await sleep(2500);
  const killed = (() => {
    try {
      execFileSync('powershell', ['-NoProfile', '-Command', `Stop-Process -Id ${Number(crash.pid)} -Force -ErrorAction SilentlyContinue`], { encoding: 'utf8' });
      return true;
    } catch { return false; }
  })();
  let gone = false;
  for (let i = 0; i < 30 && !gone; i += 1) { await sleep(300); gone = processCount() === before; }
  const afterCrash = await c.evaluate(`(async () => {
    const status = await window.__TAURI__.core.invoke('player_status');
    const library = await desktop.call('getLibrary');
    const sessions = ((library && library.sessions) || []).filter((s) => s && String(s.gameId || '') === ${JSON.stringify(created.id)});
    return { running: status && status.running, sessions: sessions.length, page: state.page };
  })()`);
  check('#423 player bị kill giữa ván: tiến trình biến mất, app chính sống, KHÔNG ghi phiên rác',
    killed === true && gone === true && afterCrash.running === false && afterCrash.sessions === 1 &&
      afterCrash.page === 'library',
    'kill=' + killed + ' · tiến trình=' + processCount() + ' · running=' + afterCrash.running +
      ' · phiên=' + afterCrash.sessions + ' (chỉ phiên của ván trước) · trang=' + afterCrash.page);

  // ── Dọn: phiên + trò chơi của lượt đo ──
  // #433 — dọn bằng đúng hình dạng đã chạy được ở cổng #430 (một lời gọi, dữ liệu truyền vào bằng JSON
  // đã chuẩn hoá). Bản cũ nhét ba biểu thức JSON.stringify vào trong template và trang nhận một
  // SyntaxError — cổng báo "eval error" ở bước DỌN, tức đỏ vì lý do không liên quan tới điều nó đo.
  const cleanupIds = {
    game: String(created.id || ''),
    extras: (Array.isArray(otherTemplates) ? otherTemplates : []).map((row) => row && row.id).filter(Boolean)
  };
  let cleanup = null;
  for (let attempt = 0; attempt < 3 && !cleanup; attempt += 1) {
    try {
      // Mỗi lời gọi có try/catch RIÊNG trong trang: nếu `deleteSessions`/`deleteGames` hỏng thì cổng phải nói
      // được cái gì hỏng, thay vì "eval error" không mô tả (kiểu lỗi đã che mất nguyên nhân ở đây một lần).
      cleanup = await c.evaluate(`(async () => {
        const ids = ${JSON.stringify(cleanupIds)};
        const failed = [];
        const attempt = async (label, fn) => { try { await fn(); } catch (error) { failed.push(label + ': ' + (error && error.message || error)); } };
        const library = await desktop.call('getLibrary');
        const sessions = ((library && library.sessions) || []).filter((s) => s && String(s.gameId || '') === ids.game);
        const sessionIds = sessions.map((s) => s && s.id).filter(Boolean);
        if (sessionIds.length) await attempt('deleteSessions', () => desktop.call('deleteSessions', sessionIds));
        const all = ids.extras.concat([ids.game]).filter(Boolean);
        if (all.length) await attempt('deleteGames', () => desktop.call('deleteGames', all));
        const after = await desktop.call('getLibrary');
        return {
          failed: failed,
          extraLeft: ((after && after.games) || []).filter((g) => g && ids.extras.indexOf(g.id) >= 0).length,
          sessions: ((after && after.sessions) || []).filter((s) => s && String(s.gameId || '') === ids.game).length,
          game: ((after && after.games) || []).some((g) => g && g.id === ids.game)
        };
      })()`);
    } catch (error) {
      if (attempt === 2) throw error;
      await new Promise((r) => setTimeout(r, 600));
      try { c = await connect({ port: Number(process.argv[2] || process.env.CDP_PORT || 9341) }); } catch (ignored) {}
    }
  }
  check('#423 cổng dọn sạch phiên + trò chơi của lượt đo',
    cleanup.sessions === 0 && cleanup.game === false && cleanup.extraLeft === 0, JSON.stringify(cleanup));

  if (player) player.close();
  const failed = results.filter((r) => !r.ok).length;
  console.log(`\nui-player-process-check: ${results.length - failed}/${results.length} passed`);
  process.exit(failed ? 1 : 0);
}

main().catch((error) => {
  console.error('ui-player-process-check lỗi:', error && error.message ? error.message : error);
  process.exit(2);
});
