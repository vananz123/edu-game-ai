#!/usr/bin/env node
/**
 * #381 — "✎ Đổi tên người chơi" phải mở hộp thoại TRONG app, không phải `prompt()` của WebView2.
 *
 * Đo trên bản đóng gói: `confirm` đã bị Tauri thay bằng dialog plugin (bất đồng bộ, #380), nhưng
 * `prompt` thì **vẫn là bản native** — và gọi nó **chặn luôn renderer** (một `Runtime.evaluate`
 * gọi `prompt()` không bao giờ trả về). Chỗ dùng duy nhất là nút đổi tên ở màn kết quả, nên nó
 * được thay bằng `askText()` — hộp thoại của chính app.
 *
 * Bốn câu, đo trên đường người dùng đi thật (chơi hết một trò 1 câu ⇒ màn kết quả):
 *   1. bấm "✎ Đổi tên người chơi" ⇒ hộp thoại trong app hiện ra, và màn kết quả phía sau KHÔNG
 *      bị dựng lại (nó không ghi vào `#modalRoot`);
 *   2. gõ tên + Enter ⇒ hộp thoại đóng, trạng thái đổi thành "✓ Đã lưu kết quả cho “…”";
 *   3. mở lại rồi bấm Esc ⇒ đóng, trạng thái cũ giữ nguyên (huỷ thật sự);
 *   4. không có lỗi JavaScript nào, và không có `prompt()` nào bị gọi.
 *
 * Usage: `node tests/ui/ui-results-rename-check.js [port]`. Cổng tự xoá lượt chơi nó tạo ra.
 */
process.argv[2] = process.argv[2] || process.env.CDP_PORT || '9411';

const fs = require('node:fs');
const { connect, check, results } = require('../manual/lib/ui-check-lib');

const NAME = 'Cổng 381 (tên thử)';

const SNAP = String.raw`(() => {
  const overlay = document.querySelector('[data-ask-text]');
  const button = document.getElementById('saveResultBtn');
  return {
    modal: !!document.querySelector('.modal[data-player-theme]'),
    resultBehind: !!document.querySelector('.result-score'),
    dialog: overlay ? {
      title: (overlay.querySelector('h2') || {}).textContent || '',
      label: (overlay.querySelector('.ask-text-label span') || {}).textContent || '',
      value: (overlay.querySelector('.ask-text-input') || {}).value || '',
      hint: (overlay.querySelector('.ask-text-hint') || {}).textContent || '',
      confirm: (overlay.querySelector('[data-ask-ok]') || {}).textContent || '',
      inModalRoot: !!document.querySelector('#modalRoot [data-ask-text]'),
      focused: document.activeElement === overlay.querySelector('.ask-text-input'),
    } : null,
    buttonText: button ? button.textContent.trim() : '',
    status: (document.getElementById('resultSaveStatus') || {}).textContent || '',
    promptCalls: window.__promptCalls || 0,
    errs: (window.__errs || []).slice(-4),
  };
})()`;

(async () => {
  const c = await connect();
  await c.settle(900);
  await c.send('Emulation.setDeviceMetricsOverride', { width: 1366, height: 768, deviceScaleFactor: 1, mobile: false });
  await c.settle(500);
  await c.evaluate(String.raw`window.__errs = []; window.addEventListener('error', (e) => window.__errs.push(String(e.message)));
    window.addEventListener('unhandledrejection', (e) => window.__errs.push('rej: ' + String((e.reason && e.reason.message) || e.reason)));
    window.__promptCalls = 0; try { const real = window.prompt; window.prompt = function () { window.__promptCalls++; return real.apply(window, arguments); }; } catch (e) {}
    1`);

  await c.evaluate(`document.querySelector('.nav-item[data-page="library"]').click(); 1`);
  await c.settle(1000);

  // Một trò có ĐÚNG 1 câu để tới màn kết quả chỉ bằng một lượt trả lời.
  const opened = await c.evaluate(String.raw`(() => {
    const games = (state.db && state.db.games) || [];
    const game = games.find((g) => (g.questions || []).length === 1);
    if (!game) return { ok: false, why: 'không có trò nào 1 câu' };
    const card = document.querySelector('[data-game-card="' + game.id + '"]');
    if (!card) return { ok: false, why: 'thẻ của ' + game.id + ' không ở trang này' };
    card.querySelector('[data-action="play-fullscreen"]').click();
    return { ok: true, id: game.id, title: game.title };
  })()`);
  await c.settle(1600);
  const openedOk = await c.evaluate(`(() => ({ modal: !!document.querySelector('.modal[data-player-theme]'), opts: document.querySelectorAll('.answer-option').length }))()`);
  if (!opened.ok || !openedOk.modal || !openedOk.opts) {
    console.error('REFUSE: không mở được một trò 1 câu — ' + JSON.stringify({ opened, openedOk }));
    process.exit(2);
  }

  // Chơi hết câu duy nhất rồi sang màn kết quả bằng chính nút của app.
  await c.evaluate(`document.querySelectorAll('.answer-option')[0].click(); 1`);
  await c.settle(900);
  await c.evaluate(`(() => { const n = document.querySelector('#nextQuestionBtn'); if (n && !n.classList.contains('hidden')) n.click(); return 1; })()`);
  await c.settle(1800);

  // Đợi auto-save: nút đổi thành "✎ Đổi tên người chơi".
  let ready = null;
  for (let i = 0; i < 40; i++) {
    ready = await c.evaluate(SNAP);
    if (/Đổi tên/iu.test(ready.buttonText)) break;
    await c.settle(300);
  }
  if (!ready || !/Đổi tên/iu.test(ready.buttonText)) {
    console.error('REFUSE: nút đổi tên không xuất hiện (trạng thái: ' + (ready && ready.buttonText) + ' / ' + (ready && ready.status) + ')');
    process.exit(2);
  }

  const beforeClick = await c.evaluate(SNAP);
  check('màn kết quả đã sẵn sàng đổi tên (nút "✎ Đổi tên người chơi")',
    /Đổi tên/iu.test(beforeClick.buttonText) && beforeClick.resultBehind && beforeClick.dialog === null,
    'nút="' + beforeClick.buttonText + '"');

  await c.evaluate(`document.getElementById('saveResultBtn').click(); 1`);
  await c.settle(700);
  const open = await c.evaluate(SNAP);
  check('bấm nút ⇒ hộp thoại TRONG app hiện ra (không phải prompt của WebView2)',
    !!open.dialog && open.dialog.title === 'Đổi tên người chơi' && open.promptCalls === 0,
    open.dialog ? 'tiêu đề="' + open.dialog.title + '" · prompt() gọi ' + open.promptCalls + ' lần' : 'không có hộp thoại');
  check('hộp thoại nằm NGOÀI #modalRoot nên màn kết quả phía sau còn nguyên',
    !!open.dialog && open.dialog.inModalRoot === false && open.resultBehind === true,
    'trong #modalRoot=' + (open.dialog ? open.dialog.inModalRoot : '?') + ' · kết quả còn=' + open.resultBehind);
  check('ô nhập đã có sẵn tên cũ và đang được focus',
    !!open.dialog && open.dialog.value.length > 0 && open.dialog.focused === true,
    open.dialog ? '"' + open.dialog.value + '" · focus=' + open.dialog.focused : '');

  // Gõ tên mới rồi Enter.
  await c.evaluate(String.raw`(() => {
    const input = document.querySelector('.ask-text-input');
    input.value = ${JSON.stringify(NAME)};
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    return 1;
  })()`);
  await c.settle(1400);
  const saved = await c.evaluate(SNAP);
  check('Enter ⇒ hộp thoại đóng và trạng thái báo đã lưu với tên mới',
    saved.dialog === null && saved.status.includes(NAME),
    'trạng thái="' + saved.status.slice(0, 80) + '"');
  check('không có lời gọi prompt() nào suốt lượt đổi tên', saved.promptCalls === 0, String(saved.promptCalls));

  // Mở lại rồi Esc ⇒ huỷ thật.
  await c.evaluate(`document.getElementById('saveResultBtn').click(); 1`);
  await c.settle(700);
  const reopened = await c.evaluate(SNAP);
  await c.evaluate(`document.querySelector('.ask-text-input').dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); 1`);
  await c.settle(700);
  const cancelled = await c.evaluate(SNAP);
  check('Esc ⇒ hộp thoại đóng và không lưu gì thêm (trạng thái giữ nguyên)',
    !!reopened.dialog && cancelled.dialog === null && cancelled.status === saved.status,
    'mở lại=' + !!reopened.dialog + ' · trạng thái="' + cancelled.status.slice(0, 60) + '"');

  const errs = await c.evaluate(SNAP);
  check('không có lỗi JavaScript nào trong cả lượt', errs.errs.length === 0, JSON.stringify(errs.errs));

  try {
    fs.mkdirSync('tests/ui/shots', { recursive: true });
    const raw = await c.send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync('tests/ui/shots/results-rename-381.png', Buffer.from((raw.result || raw).data, 'base64'));
  } catch (error) {
    console.log('  (không chụp được ảnh: ' + error.message + ')');
  }

  // Dọn: xoá lượt chơi do chính cổng này tạo, rồi đóng sân chơi.
  // Lượt chơi đọc từ `getLibrary` (hợp đồng không có `listSessions`) — đúng nguồn mà trang
  // "Lịch sử kết quả" dùng.
  const cleaned = await c.evaluate(String.raw`(async () => {
    const library = await desktop.call('getLibrary').catch(() => null);
    const sessions = (library && Array.isArray(library.sessions)) ? library.sessions : [];
    const mine = sessions.filter((s) => String(s.playerName || '').includes('Cổng 381'));
    if (mine.length) await desktop.call('deleteSessions', mine.map((s) => s.id));
    return mine.length;
  })()`).catch(() => -1);
  check('cổng dọn lượt chơi thử của chính nó khỏi Lịch sử kết quả', cleaned >= 1, cleaned + ' lượt đã xoá');

  await c.evaluate(`(() => { const x = document.querySelector('[data-play-close]'); if (x) x.click(); return 1; })()`);
  await c.settle(700);
  /* #391 — CHỈ MỘT hộp askText tại một lúc. Mỗi lần mở là một tấm nền phủ toàn trang; hai lần mở
     liền nhau từng để lại hai tấm, và một phiên đo tích lại 150 tấm làm cả trang không bấm được nữa
     (cổng khác báo oan "nút bị che"). Phép đo: mở hai lần, đếm tấm nền, rồi đóng. */
  const singleDialog = await c.evaluate(String.raw`(async () => {
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    askText({ title: 'Lần một', label: 'Tên', value: 'A' });
    await sleep(200);
    askText({ title: 'Lần hai', label: 'Tên', value: 'B' });
    await sleep(300);
    const overlays = document.querySelectorAll('.ask-text-backdrop').length;
    const cancel = document.querySelector('.ask-text-backdrop [data-ask-cancel]');
    if (cancel) cancel.click();
    await sleep(250);
    return { overlays, afterClose: document.querySelectorAll('.ask-text-backdrop').length };
  })()`);
  check('mở askText hai lần liền ⇒ chỉ MỘT tấm nền (không xếp chồng, không nuốt cú bấm của trang)',
    singleDialog.overlays === 1 && singleDialog.afterClose === 0,
    'tấm nền khi mở hai lần: ' + singleDialog.overlays + ' · sau khi đóng: ' + singleDialog.afterClose);

  /* #400 — hộp thoại đang mở thuộc về TRANG CŨ: đổi trang (bấm một mục ở sidebar) phải đóng nó. Đo được
     trên máy: mở "Đổi tên người chơi" rồi bấm "Thư viện trò chơi" ⇒ hộp thoại vẫn nằm trên trang mới và
     nuốt mọi cú bấm. */
  const dialogOnNavigate = await c.evaluate(String.raw`(async () => {
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    askText({ title: 'Đổi tên người chơi', label: 'Tên', value: 'Khách' });
    await sleep(250);
    const before = document.querySelectorAll('.ask-text-backdrop').length;
    const nav = document.querySelector('.nav-item[data-page="library"]');
    if (!nav) return { error: 'không có mục sidebar để đổi trang' };
    nav.click();
    await sleep(700);
    return {
      before,
      after: document.querySelectorAll('.ask-text-backdrop').length,
      page: state.page
    };
  })()`);
  check('#400 đổi trang khi hộp thoại đang mở ⇒ hộp thoại đóng, không chắn trang mới',
    !dialogOnNavigate.error && dialogOnNavigate.before === 1 &&
      dialogOnNavigate.after === 0 && dialogOnNavigate.page === 'library',
    dialogOnNavigate.error ? dialogOnNavigate.error :
      'tấm nền trước/sau khi đổi trang: ' + dialogOnNavigate.before + '/' + dialogOnNavigate.after +
        ' · trang: ' + dialogOnNavigate.page);

  await c.send('Emulation.clearDeviceMetricsOverride', {});

  const failed = results.filter((row) => !row.ok).length;
  console.log('\nui-results-rename-check: ' + (results.length - failed) + '/' + results.length + ' passed');
  console.log('  (trò đã chơi: ' + opened.title + ')');
  process.exit(failed ? 1 : 0);
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
