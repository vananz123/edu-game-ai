#!/usr/bin/env node
/**
 * #481 — trang "Bài học trò chơi" (danh sách + thanh bắt đầu + thẻ chặng) phải đổi ngôn ngữ.
 *
 * Cái dễ hỏng lặng lẽ: bảng nhãn nút vào chặng (`LESSON_STAGE_ENTER_LABELS`) là hằng cấp module; nếu gọi
 * `i18nText` ngay trên bảng đó thì nó đông cứng tiếng Việt TRƯỚC khi `applyLocale()` chạy (lúc nạp tệp).
 * Cổng này đo bằng cách gọi `lessonStageEnterLabel()` (hàm tra lúc vẽ) sau khi đổi ngôn ngữ.
 *
 * Dùng hồ sơ CỔNG (dữ liệu tạm):
 *   set EDUGAME_TAURI_GATE=1   set EDUGAME_TAURI_DATA_DIR=<thư mục tạm>
 *   set WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS=--remote-debugging-port=9481
 *   src-tauri\target\release\edugame-studio-tauri.exe
 *   node tests/ui/ui-lesson-games-i18n-check.js 9481
 *
 * Đối chứng âm (phải ĐỎ): ép `window.i18nText = (k, fb) => fb` rồi chạy lại.
 */
process.argv[2] = process.argv[2] || process.env.CDP_PORT || '9481';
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
  const sleep = ms => new Promise(r => setTimeout(r, ms));

  const openPage = async () => {
    state.page = 'lesson-games';
    render();
    await sleep(700);
  };
  const read = () => ({
    h1: document.querySelector('#pageContent h1')?.textContent.trim() || '',
    count: document.querySelector('#pageContent [data-lesson-count]')?.textContent.trim() || '',
    createBtn: document.querySelector('#lessonGameCreateOpenBtn')?.textContent.trim() || '',
    createTitle: document.querySelector('#lessonGameCreateOpenBtn')?.getAttribute('title') || '',
    body: document.querySelector('#pageContent')?.textContent || '',
    enterQuiz: typeof lessonStageEnterLabel === 'function' ? lessonStageEnterLabel('quiz') : 'NO_FN',
    enterRace: typeof lessonStageEnterLabel === 'function' ? lessonStageEnterLabel('race') : 'NO_FN',
    enterUnknown: typeof lessonStageEnterLabel === 'function' ? lessonStageEnterLabel('does-not-exist') : 'NO_FN',
    startLabel: document.querySelector('#lessonStartBtn')?.textContent.trim() || '',
    guide: document.querySelector('#lessonGuideBtn')?.textContent.trim() || '',
    summary: document.querySelector('#lessonSummaryBtn')?.textContent.trim() || ''
  });

  const out = {};
  await openPage();
  out.vi = read();
  await setLocale('en');
  await openPage();
  out.en = read();
  await setLocale('vi');
  await openPage();
  out.viAgain = read();
  return out;
})()`;

(async () => {
  const { evaluate } = await connect();
  const out = await evaluate(SCENARIO);

  check('vi: tiêu đề trang', out.vi.h1 === 'Bài học trò chơi', out.vi.h1);
  check('vi: nút vào chặng quiz', out.vi.enterQuiz === '⚔️ Vào đấu trường', out.vi.enterQuiz);
  check('en: tiêu đề trang', out.en.h1 === 'Lesson games', out.en.h1);
  check('en: số bài học đã lưu', /^\d+ saved lessons$/.test(out.en.count), out.en.count);
  check('en: nút tạo bài học mới', out.en.createBtn === '＋ New lesson', out.en.createBtn);
  check('en: title nút tạo bài học', /^Open the lesson builder/.test(out.en.createTitle), out.en.createTitle);
  check('en: trạng thái rỗng', out.en.body.includes('No lesson games yet'), out.en.body.slice(0, 120));
  check('en: câu giải thích trạng thái rỗng', out.en.body.includes('A lesson is made of stages'), '');
  check('en: nút vào chặng quiz (hàm tra lúc vẽ)', out.en.enterQuiz === '⚔️ Enter the arena', out.en.enterQuiz);
  check('en: nút vào chặng race', out.en.enterRace === '🏁 Start the race', out.en.enterRace);
  check('en: loại chặng lạ ⇒ nhãn dự phòng tiếng Anh', out.en.enterUnknown === '▶ Enter stage', out.en.enterUnknown);
  check('en: KHÔNG còn "Bài học trò chơi" trong trang', !out.en.body.includes('Bài học trò chơi'), '');
  check('en: KHÔNG còn "bài học đã lưu"', !out.en.body.includes('bài học đã lưu'), '');
  check('vi lại: tiêu đề trang', out.viAgain.h1 === 'Bài học trò chơi', out.viAgain.h1);
  check('vi lại: nút vào chặng quiz', out.viAgain.enterQuiz === '⚔️ Vào đấu trường', out.viAgain.enterQuiz);

  console.log(`\n${failures === 0 ? 'OK' : 'FAIL'} — ${15 - failures}/15 kiểm tra đã qua`);
  process.exit(failures === 0 ? 0 : 1);
})().catch(error => { console.error('ERROR: ' + error.message); process.exit(1); });
