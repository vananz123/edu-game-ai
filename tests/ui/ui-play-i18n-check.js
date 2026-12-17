#!/usr/bin/env node
/**
 * #476 — thân hộp chơi (câu hỏi, đáp án, phản hồi, nút tiếp, màn kết quả) đổi ngôn ngữ theo Cài đặt.
 *
 * Đo bằng một trò quiz 1 câu tổng hợp: trả lời SAI → đọc phản hồi + nhãn nút; bấm tiếp → màn kết quả;
 * rồi về tiếng Việt. Cổng đỏ nếu ai đó viết cứng chữ Việt thay vì `i18nText`.
 *
 *   set EDUGAME_TAURI_GATE=1   set EDUGAME_TAURI_DATA_DIR=<thư mục tạm>
 *   set WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS=--remote-debugging-port=9478
 *   src-tauri\target\release\edugame-studio-tauri.exe
 *   node tests/ui/ui-play-i18n-check.js 9478
 *
 * Đối chứng âm (phải ĐỎ): ép `window.i18nText = (k, fb) => fb` rồi chạy lại.
 */
process.argv[2] = process.argv[2] || process.env.CDP_PORT || '9478';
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

  const existing = await desktop.call('getLibrary');
  for (const g of (existing && existing.games) || []) {
    if (String(g.id || '').startsWith('probe-i18n-play-')) await desktop.call('deleteGame', g.id);
  }
  const game = {
    id: 'probe-i18n-play-1', title: 'Probe play i18n', subject: 'Toán', grade: '5', template: 'quiz',
    description: '', tags: [], sourceName: '', createdAt: new Date().toISOString(),
    gameSetup: { scoringMode: 'cơ bản' },
    questions: [
      { id: 'q1', prompt: '1 + 1 = ?', options: [{ id: 'a', text: '2' }, { id: 'b', text: '3' }], correctOptionId: 'a', explanation: 'Hai cộng một bằng hai.', points: 100 },
      { id: 'q2', prompt: '2 + 2 = ?', options: [{ id: 'a', text: '4' }, { id: 'b', text: '5' }], correctOptionId: 'a', explanation: 'Bốn.', points: 100 }
    ]
  };
  await desktop.call('saveGame', game);

  const out = {};
  const runQuiz = async () => {
    state.db = await desktop.call('getLibrary');
    state.page = 'library';
    render();
    await sleep(400);
    // mở trò chơi bằng nút "Chơi ngay" của thẻ vừa tạo
    const card = [...document.querySelectorAll('[data-game-card]')].find(c => c.getAttribute('data-game-card') === 'probe-i18n-play-1');
    card.querySelector('.lib-card-play').click();
    await sleep(800);
    const wrong = [...document.querySelectorAll('.answer-option')][1]; // "3" — sai
    const nextBefore = document.getElementById('nextQuestionBtn')?.textContent.trim() || '';
    wrong.click();
    await sleep(600);
    const feedback = (document.getElementById('answerFeedback')?.textContent || '').replace(/\s+/g, ' ').trim();
    const nextAfter = document.getElementById('nextQuestionBtn')?.textContent.trim() || '';
    // câu 1 xong → bấm tiếp; câu 2 trả lời đúng rồi xem kết quả
    document.getElementById('nextQuestionBtn').click();
    await sleep(700);
    const right2 = [...document.querySelectorAll('.answer-option')][0];
    right2.click();
    await sleep(500);
    const next2 = document.getElementById('nextQuestionBtn')?.textContent.trim() || '';
    document.getElementById('nextQuestionBtn').click();
    await sleep(800);
    const result = {
      kicker: document.querySelector('.result-screen .stage-kicker')?.textContent.trim() || '',
      stats: [...document.querySelectorAll('.result-screen [data-result-stat], .result-screen .result-stat')].map(n => n.textContent.replace(/\s+/g, ' ').trim()).slice(0, 6).join(' | '),
      body: (document.querySelector('.result-screen')?.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 200)
    };
    document.querySelector('[data-play-close]')?.click();
    await sleep(400);
    return { nextBefore, feedback, nextAfter, next2, result };
  };

  out.vi = await runQuiz();
  await setLocale('en');
  out.en = await runQuiz();
  await setLocale('vi');
  await desktop.call('deleteGame', 'probe-i18n-play-1');
  return out;
})()`;

(async () => {
  const { evaluate } = await connect();
  const out = await evaluate(SCENARIO);
  console.log('đo (en):', JSON.stringify(out.en));

  check('en: phản hồi sai dùng chữ Anh', /Not quite\./i.test(out.en.feedback), out.en.feedback.slice(0, 80));
  check('en: câu "The correct answer is marked."', /The correct answer is marked/i.test(out.en.feedback), out.en.feedback.slice(0, 120));
  check('en: nút tiếp sau câu 1', out.en.nextAfter === 'Next question →', out.en.nextAfter);
  check('en: nút tiếp sau câu 2 (hết bài)', out.en.next2 === 'See results →', out.en.next2);
  check('en: màn kết quả đổi tiêu đề', out.en.result.kicker === 'CHALLENGE COMPLETE', out.en.result.kicker);
  check('en: màn kết quả nhãn "Correct answers"', /Correct answers/i.test(out.en.result.body), out.en.result.body.slice(0, 120));
  check('en: màn kết quả nhãn "Time"', /Time/i.test(out.en.result.body), out.en.result.body.slice(0, 140));
  check('vi: phản hồi sai tiếng Việt', /Chưa chính xác|Chưa đúng/i.test(out.vi.feedback), out.vi.feedback.slice(0, 80));
  check('vi: câu "Đáp án đúng đã được đánh dấu."', /Đáp án đúng đã được đánh dấu/i.test(out.vi.feedback), out.vi.feedback.slice(0, 120));
  check('vi: nút tiếp sau câu 1', out.vi.nextAfter === 'Câu tiếp theo →', out.vi.nextAfter);
  check('vi: nút tiếp sau câu 2', out.vi.next2 === 'Xem kết quả →', out.vi.next2);
  check('vi: màn kết quả tiếng Việt', out.vi.result.kicker === 'THỬ THÁCH HOÀN THÀNH', out.vi.result.kicker);
  check('en: dòng điểm không còn chữ Việt', !/điểm/i.test(out.en.result.body), out.en.result.body.slice(0, 160));
  check('vi: dòng điểm giữ chữ Việt', /điểm/i.test(out.vi.result.body), out.vi.result.body.slice(0, 160));

  console.log(`\n${failures === 0 ? 'OK' : 'FAIL'} — ${14 - failures}/14 kiểm tra đã qua`);
  process.exit(failures === 0 ? 0 : 1);
})().catch(error => { console.error('ERROR: ' + error.message); process.exit(1); });
