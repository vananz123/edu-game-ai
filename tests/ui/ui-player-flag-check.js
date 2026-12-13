#!/usr/bin/env node
/**
 * #430 — ĐƯỜNG SẢN PHẨM: cờ `EDUGAME_PLAYER_UI=1` ⇒ bấm "Chơi" của thẻ thư viện mở TIẾN TRÌNH player.
 *
 * Khác `ui-player-process-check` (đo đường ống bằng `playerLaunch`): cổng này bấm đúng nút mà giáo viên bấm,
 * cho cả NĂM loại trò, và kiểm cửa sổ chơi mở ra đúng engine của loại ấy.
 *
 * Yêu cầu môi trường (nếu thiếu, cổng TỪ CHỐI thay vì báo đỏ sai):
 *   EDUGAME_PLAYER_UI=1            — bật đường player trong sản phẩm;
 *   EDUGAME_PLAYER_DEBUG_PORT=…    — cổng CDP của cửa sổ chơi (khác cổng của app chính).
 *
 * Usage: `node tests/ui/ui-player-flag-check.js [port]`
 */
process.argv[2] = process.argv[2] || process.env.CDP_PORT || '9570';
const { connect, check, results } = require('../manual/lib/ui-check-lib');
const { execFileSync } = require('node:child_process');

const PLAYER_PORT = Number(process.env.EDUGAME_PLAYER_DEBUG_PORT || 0);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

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
    const message = JSON.parse(event.data);
    if (message.id && pending.has(message.id)) {
      const entry = pending.get(message.id);
      pending.delete(message.id);
      message.error ? entry.reject(new Error(message.error.message)) : entry.resolve(message.result);
    }
  });
  const evaluate = (expression) => new Promise((resolve, reject) => {
    const next = ++id;
    pending.set(next, { resolve, reject });
    ws.send(JSON.stringify({ id: next, method: 'Runtime.evaluate', params: { expression, awaitPromise: true, returnByValue: true } }));
    setTimeout(() => { if (pending.has(next)) { pending.delete(next); reject(new Error('cdp timeout')); } }, 15000);
  }).then((result) => {
    if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description || 'eval error');
    return result.result.value;
  });
  return { evaluate, close: () => ws.close() };
}

async function main() {
  const c = await connect();
  const port = Number(process.argv[2]);

  const info = await c.evaluate(`desktop.call('appInfo')`).catch((error) => ({ error: String(error && error.message) }));
  check('#430 cổng chỉ chạy khi cờ `EDUGAME_PLAYER_UI=1` đang bật (nếu không: TỪ CHỐI, không báo đỏ sai)',
    Boolean(info) && info.playerUi === true && PLAYER_PORT > 0 && PLAYER_PORT !== port,
    'appInfo.playerUi=' + (info && info.playerUi) + ' · cổng chơi=' + (PLAYER_PORT || 'chưa đặt'));
  if (!info || info.playerUi !== true) {
    console.log('\nui-player-flag-check: TỪ CHỐI — chạy app với EDUGAME_PLAYER_UI=1 và EDUGAME_PLAYER_DEBUG_PORT.');
    process.exit(3);
  }

  await c.evaluate(`(async () => { try { await desktop.call('playerStop'); } catch (error) {} return 1; })()`).catch(() => {});
  await sleep(1200);
  const before = processCount();

  // Năm loại trò, mỗi loại một hình dạng ĐÚNG luật kiểm định (xem DECISIONS #426/#427).
  const seeded = await c.evaluate(String.raw`(async () => {
    const stamp = Date.now();
    const mc = (q) => ({ question: q, options: ['Đúng', 'Sai'], correct: 0, explain: 'vì vậy' });
    const tq = (q) => ({ prompt: q, options: [{ id: 'o1', text: 'Đúng' }, { id: 'o2', text: 'Sai' }], correctOptionId: 'o1' });
    const shapes = [
      { key: 'quiz', game: { title: 'Flag quiz ' + stamp, template: 'quiz', questions: [mc('Câu quiz 1?'), mc('Câu quiz 2?')] } },
      { key: 'scenario', game: { title: 'Flag scenario ' + stamp, template: 'scenario', questions: [mc('Tình huống 1?')] } },
      { key: 'matching', game: { title: 'Flag matching ' + stamp, template: 'matching', questions: [], matchingGame: { mode: 'columns', pairs: [
        { id: 'p1', left: 'Một', right: 'Số 1' }, { id: 'p2', left: 'Hai', right: 'Số 2' }, { id: 'p3', left: 'Ba', right: 'Số 3' }] } } },
      { key: 'treasure-hunt', game: { title: 'Flag treasure ' + stamp, template: 'treasure-hunt', questions: [], treasureHunt: { stages: [
        { id: 's1', name: 'Chặng một', question: tq('Kho báu ở đâu?') }, { id: 's2', name: 'Chặng hai', question: tq('Ai giữ chìa khoá?') }] } } },
      { key: 'race', game: { title: 'Flag race ' + stamp, template: 'race', questions: [], race: {
        teams: [{ id: 't1', name: 'Đội A' }, { id: 't2', name: 'Đội B' }], trackLength: 20, maxRounds: 3, cells: [],
        questions: [{ id: 'rq1', prompt: 'Ai nhanh hơn?', options: [{ id: 'a', text: 'A' }, { id: 'b', text: 'B' }], correctOptionId: 'a' }] } } }
    ];
    const out = [];
    for (const row of shapes) {
      try {
        const saved = await desktop.call('saveGame', row.game);
        out.push({ key: row.key, id: saved.id, title: saved.title });
      } catch (error) {
        out.push({ key: row.key, error: String(error && error.message || error) });
      }
    }
    return out;
  })()`);

  const opened = [];
  for (const row of seeded) {
    if (!row || !row.id) { opened.push({ key: row && row.key, ok: false, why: (row && row.error) || 'không lưu được' }); continue; }
    // Bấm ĐÚNG nút mà giáo viên bấm: "Chơi ngay" trên thẻ thư viện.
    const clicked = await c.evaluate(`(async () => {
      // Danh sách thẻ vẽ từ state.db: đọc lại kho TRƯỚC khi vẽ, nếu không thẻ của trò vừa lưu chưa có
      // (đúng lỗi #410 — trang chỉ đọc kho khi chưa có dữ liệu).
      if (typeof refreshDb === 'function') await refreshDb();
      navigate('library');
      for (let i = 0; i < 20 && !document.querySelector('[data-library-item]'); i += 1) {
        await new Promise((r) => setTimeout(r, 150));
      }
      await new Promise((r) => setTimeout(r, 500));
      const buttons = [...document.querySelectorAll('[data-action=play]')];
      const button = buttons.find((b) => b.dataset.id === ${JSON.stringify(row.id)});
      if (!button) return { ok: false, why: 'không thấy nút Chơi của thẻ', buttons: buttons.length };
      button.click();
      return { ok: true };
    })()`);
    if (!clicked || clicked.ok !== true) { opened.push({ key: row.key, ok: false, why: clicked && clicked.why }); continue; }
    let player = null;
    for (let i = 0; i < 40 && !player; i += 1) {
      await sleep(500);
      try { player = await connectPort(PLAYER_PORT); } catch (error) { player = null; }
    }
    // #433 — CHỜ sân chơi, không lấy mẫu một lần: mục tiêu CDP xuất hiện ngay khi cửa sổ được tạo, còn
    // `player_bootstrap` (đọc snapshot qua stdin) chỉ xong sau đó. Lấy mẫu lúc mới kết nối được cho ra
    // `engine=false, title=""` — đúng cái cổng này từng báo oan cho cả năm loại trò.
    let seen = null;
    if (player) {
      for (let i = 0; i < 30 && !(seen && seen.engine === true); i += 1) {
      try {
        seen = await player.evaluate(`(() => {
          const modal = document.querySelector('#modalRoot .modal');
          const text = modal ? modal.innerText : '';
          return { engine: Boolean(modal), fallback: Boolean(document.querySelector('.player-fallback')),
            answers: document.querySelectorAll('#modalRoot .answer-option, #modalRoot [data-match-card], #modalRoot [data-race-answer]').length,
            title: (document.querySelector('#modalRoot .play-head h2') || {}).textContent || '',
            text: text.slice(0, 80), url: location.href, scripts: document.scripts.length };
        })()`);
      } catch (error) { seen = { error: String(error && error.message) }; }
        if (!(seen && seen.engine === true)) await sleep(400);
      }
      player.close();
    }
    opened.push({ key: row.key, ok: Boolean(seen && seen.engine === true && seen.fallback === false && String(seen.title).includes(row.title)), seen });
    await c.evaluate(`(async () => { try { await desktop.call('playerStop'); } catch (error) {} return 1; })()`).catch(() => {});
    for (let i = 0; i < 30 && processCount() !== before; i += 1) await sleep(300);
  }

  check('#430 cả NĂM loại trò mở được sân chơi thật trong tiến trình player, bằng nút "Chơi" của sản phẩm',
    opened.length === 5 && opened.every((row) => row.ok === true),
    opened.map((row) => row.key + '=' + (row.ok ? 'ok' : (row.why || (row.seen && (row.seen.error || ('engine=' + row.seen.engine + ' title="' + row.seen.title + '" url=' + row.seen.url + ' scripts=' + row.seen.scripts)))))).join(' · '));
  check('#430 sau mỗi ván, tiến trình chơi đóng lại (không để lại cửa sổ mồ côi)',
    processCount() === before, 'tiến trình=' + processCount() + ' (mốc ' + before + ')');

  const cleanup = await c.evaluate(`(async () => {
    const ids = ${JSON.stringify(seeded.filter((row) => row && row.id).map((row) => row.id))};
    if (ids.length) await desktop.call('deleteGames', ids).catch(() => 0);
    const after = await desktop.call('getLibrary');
    return { left: ((after && after.games) || []).filter((g) => g && ids.indexOf(g.id) >= 0).length };
  })()`);
  check('#430 cổng dọn sạch năm trò của lượt đo', cleanup.left === 0, JSON.stringify(cleanup));

  const failed = results.filter((r) => !r.ok).length;
  console.log(`\nui-player-flag-check: ${results.length - failed}/${results.length} passed`);
  process.exit(failed ? 1 : 0);
}

main().catch((error) => {
  console.error('ui-player-flag-check lỗi:', error && error.message ? error.message : error);
  process.exit(2);
});
