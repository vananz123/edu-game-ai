#!/usr/bin/env node
/**
 * #475 — trang Thư viện + khung đầu hộp chơi phải đổi ngôn ngữ theo Cài đặt (#474).
 *
 * Cái dễ hỏng lặng lẽ: ai đó thêm lại chữ Việt viết cứng vào thẻ trò chơi / thanh công cụ / hộp chơi
 * (không đi qua `i18nText`), thì màn hình ở tiếng Anh vẫn lẫn tiếng Việt mà không ai thấy.
 *
 * Dùng hồ sơ CỔNG (dữ liệu tạm):
 *   set EDUGAME_TAURI_GATE=1   set EDUGAME_TAURI_DATA_DIR=<thư mục tạm>
 *   set WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS=--remote-debugging-port=9477
 *   src-tauri\target\release\edugame-studio-tauri.exe
 *   node tests/ui/ui-library-i18n-check.js 9477
 *
 * Đối chứng âm (phải ĐỎ): ép `window.i18nText = (k, fb) => fb` rồi chạy lại — mọi kiểm tra tiếng Anh đỏ.
 */
process.argv[2] = process.argv[2] || process.env.CDP_PORT || '9477';
const { connect } = require('../manual/lib/ui-check-lib');

let failures = 0;
function check(label, ok, detail = '') {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}${detail ? `  — ${detail}` : ''}`);
  if (!ok) failures += 1;
}

const SCENARIO = String.raw`(async () => {
  for (let i = 0; i < 60; i++) {
    if (document.querySelector('#modalRoot .setup-fullscreen')) break;
    await new Promise(r => setTimeout(r, 100));
  }
  if (typeof closeSetupWizard === 'function') closeSetupWizard('close');
  await new Promise(r => setTimeout(r, 300));

  const existing = await desktop.call('getLibrary');
  for (const g of (existing && existing.games) || []) {
    if (String(g.id || '').startsWith('probe-i18n-')) await desktop.call('deleteGame', g.id);
  }
  const game = {
    id: 'probe-i18n-game', title: 'Probe i18n', subject: 'Toán', grade: '5', template: 'quiz',
    description: '', tags: [], sourceName: '', createdAt: new Date().toISOString(),
    gameSetup: { scoringMode: 'cơ bản' },
    questions: [{ id: 'q1', prompt: '1 + 1 = ?', options: [{ id: 'a', text: '2' }, { id: 'b', text: '3' }], correctOptionId: 'a', points: 100 }]
  };
  await desktop.call('saveGame', game);

  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const reload = async () => {
    state.db = await desktop.call('getLibrary');
    state.page = 'library';
    state.search = '';
    render();
    await sleep(500);
  };
  const read = () => ({
    h1: document.querySelector('#pageContent h1')?.textContent.trim() || '',
    filterFirst: document.querySelector('#templateFilter option')?.textContent.trim() || '',
    filterQuiz: document.querySelector('#templateFilter option[value="quiz"]')?.textContent.trim() || '',
    count: document.querySelector('.lib-count')?.textContent.trim() || '',
    playNow: document.querySelector('[data-game-card] .lib-card-play')?.textContent.trim() || '',
    qCount: [...document.querySelectorAll('[data-game-card] .lib-chip-text')].map(n => n.textContent.trim()).join(' | '),
    kind: document.querySelector('[data-game-card] .lib-card-kind')?.textContent.trim() || '',
    mode: document.querySelector('[data-game-card] [data-play-mode]')?.textContent.trim() || '',
    fullscreenTitle: document.querySelector('[data-game-card] [data-action="play-fullscreen"]')?.getAttribute('title') || '',
    importBtn: document.querySelector('.lib-import')?.textContent.trim() || ''
  });

  const out = {};
  await reload();
  out.vi = read();

  // ---- sang tiếng Anh ----
  await setLocale('en');
  await reload();
  out.en = read();

  // ---- hộp chơi: khung đầu ----
  document.querySelector('[data-game-card] .lib-card-play')?.click();
  await sleep(900);
  out.playEn = {
    open: Boolean(document.querySelector('.modal .play-head')),
    present: document.querySelector('.play-tool-present .play-tool-label')?.textContent.trim() || '',
    shortcut: document.querySelector('.play-shortcut')?.textContent.trim() || '',
    closeTitle: document.querySelector('[data-play-close]')?.getAttribute('title') || ''
  };
  document.querySelector('[data-play-close]')?.click();
  await sleep(400);

  // ---- về tiếng Việt, dọn ----
  await setLocale('vi');
  await reload();
  out.viAgain = read();
  await desktop.call('deleteGame', 'probe-i18n-game');
  await reload();
  return out;
})()`;

(async () => {
  const { evaluate } = await connect();
  const out = await evaluate(SCENARIO);
  console.log('đo:', JSON.stringify(out));

  check('vi: tiêu đề trang', out.vi.h1 === 'Thư viện trò chơi', out.vi.h1);
  check('vi: nút chơi', out.vi.playNow === 'Chơi ngay', out.vi.playNow);
  check('en: tiêu đề trang', out.en.h1 === 'Game library', out.en.h1);
  check('en: bộ lọc thể loại đầu tiên', out.en.filterFirst === 'All types', out.en.filterFirst);
  check('en: tên loại trò chơi trong bộ lọc', out.en.filterQuiz === 'Knowledge Arena', out.en.filterQuiz);
  check('en: đếm trò chơi (số + "games")', /^\d+ games$/.test(out.en.count), out.en.count);
  check('en: nút "Chơi ngay"', out.en.playNow === 'Play now', out.en.playNow);
  check('en: chip câu hỏi', out.en.qCount.includes('1 questions'), out.en.qCount);
  check('en: nhãn loại trên thẻ', out.en.kind === 'Knowledge Arena', out.en.kind);
  check('en: chip cách chơi', out.en.mode === 'Mode: Classic', out.en.mode);
  check('en: title nút chơi toàn màn hình', out.en.fullscreenTitle === 'Play fullscreen', out.en.fullscreenTitle);
  check('en: nút nhập gói', out.en.importBtn === 'Import .egame package', out.en.importBtn);
  check('en: hộp chơi mở được', out.playEn.open === true);
  check('en: nút Trình chiếu trong hộp chơi', out.playEn.present === 'Present', out.playEn.present);
  check('en: dòng phím tắt trong hộp chơi', out.playEn.shortcut === 'F11 fullscreen · Esc back', out.playEn.shortcut);
  check('en: title nút đóng hộp chơi', out.playEn.closeTitle === 'Close game (Esc)', out.playEn.closeTitle);
  check('vi lại: tiêu đề trang', out.viAgain.h1 === 'Thư viện trò chơi', out.viAgain.h1);

  console.log(`\n${failures === 0 ? 'OK' : 'FAIL'} — ${17 - failures}/17 kiểm tra đã qua`);
  process.exit(failures === 0 ? 0 : 1);
})().catch(error => { console.error('ERROR: ' + error.message); process.exit(1); });
