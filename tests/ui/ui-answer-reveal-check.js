#!/usr/bin/env node
/**
 * #384c — nút "👁 Đáp án" của câu hỏi ĐIỀN TỪ (theo ảnh mẫu của chủ dự án).
 *
 * Ảnh mẫu có ba nút: "✓ Kiểm tra", "💡 Gợi ý 0/3" và "Đáp án" (nút trắng, hình con mắt).
 * Chủ dự án yêu cầu "cho tính năng hiển thị đáp án để giống với mẫu".
 *
 * Ranh giới sản phẩm: hiện đáp án là một hành động của GIÁO VIÊN trước cả lớp, nên nó phải nói
 * rõ cái giá của nó — câu đó không tính điểm. Cổng này giữ bảy điều:
 *   1. nút tồn tại trên câu điền từ có hàng ô, nhãn đúng "Đáp án";
 *   2. bấm ⇒ các ô hiện đáp án và mang dấu `is-revealed`;
 *   3. bấm ⇒ dòng đáp án nói CẢ HAI: đáp án là gì, và "không tính điểm";
 *   4. bấm ⇒ khoá ô nhập + nút Trả lời + nút Gợi ý (không cho "vừa xem vừa trả lời");
 *   5. bấm ⇒ mở nút đi tiếp, và bấm nút đó sang đúng câu sau;
 *   6. sổ điểm ghi ĐÚNG MỘT dòng, 0 điểm, `revealedAnswer: true` — không phải dòng "sai";
 *   7. câu `short-answer` (không có hàng ô) không có nút này.
 *
 * Dựng trò trong bộ nhớ; không ghi gì vào kho của máy.
 *
 * Usage: `node tests/ui/ui-answer-reveal-check.js [port]`.
 */
process.argv[2] = process.argv[2] || process.env.CDP_PORT || '9421';

const { connect, check, results } = require('../manual/lib/ui-check-lib');

const START = String.raw`(async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const game = {
    id: 'gate384c', title: 'Điền từ — Đáp án', subject: 'Tự nhiên', grade: '4', template: 'quiz',
    description: '', tags: [], sourceName: '', createdAt: new Date().toISOString(),
    gameSetup: { scoringMode: 'cơ bản' },
    questions: [
      { id: 'q1', type: 'fill-in-blank', prompt: 'Quá trình cây xanh tạo chất hữu cơ nhờ ánh sáng gọi là gì?',
        options: [], correctOptionId: '', correctAnswer: 'quang hợp', hint: 'Diễn ra ở lục lạp.', explanation: 'Quang hợp.', points: 100 },
      { id: 'q2', type: 'fill-in-blank', prompt: 'Khí nào cây nhả ra khi quang hợp?',
        options: [], correctOptionId: '', correctAnswer: 'oxy', explanation: 'Oxy.', points: 100 },
      { id: 'q3', type: 'short-answer', prompt: 'Cá thở bằng gì?',
        options: [], correctOptionId: '', correctAnswer: 'mang', explanation: '', points: 100 },
    ],
  };
  window.__revealErrs = [];
  window.addEventListener('error', (e) => window.__revealErrs.push(String(e.message)));
  playGame(game, {});
  await sleep(600);
  return !!document.querySelector('[data-answer-reveal]');
})()`;

const STATE = String.raw`(() => {
  const btn = document.querySelector('[data-answer-reveal]');
  const host = document.querySelector('[data-letter-boxes]');
  const note = document.querySelector('.letter-boxes-note');
  const input = document.querySelector('#textAnswerInput');
  const submit = document.querySelector('#textAnswerBtn');
  const hint = document.querySelector('[data-answer-hint]');
  const next = document.querySelector('#nextQuestionBtn');
  const nextShown = !!next && !next.classList.contains('hidden') &&
    getComputedStyle(next).display !== 'none';
  const chip = document.querySelector('.stage-chip-score b');
  return {
    hasButton: !!btn,
    buttonLabel: btn ? btn.textContent.trim() : '',
    buttonDisabled: !!btn && btn.disabled,
    boxes: host ? [...host.querySelectorAll('[data-letter-box]')].map((b) => b.textContent).join('') : null,
    revealed: !!host && host.classList.contains('is-revealed'),
    noteText: note ? note.textContent.replace(/\s+/g, ' ').trim() : null,
    inputValue: input ? input.value : null,
    inputDisabled: !!input && input.disabled,
    submitDisabled: !!submit && submit.disabled,
    hintDisabled: !!hint && hint.disabled,
    nextShown,
    nextLabel: next ? next.textContent.trim() : '',
    score: chip ? chip.textContent.trim() : null,
    noteClipped: (() => {
      const el = document.querySelector('.letter-boxes-note');
      if (!el) return null;
      const r = el.getBoundingClientRect();
      const modal = document.querySelector('.modal[data-player-theme]');
      const mr = modal ? modal.getBoundingClientRect() : { bottom: innerHeight };
      return r.bottom > Math.min(mr.bottom, innerHeight) + 0.5;
    })(),
    // "Thêm hàng" = số con trực tiếp của cột câu hỏi tăng lên. Đây là thứ đã làm bản đầu tràn đáy.
    addedRows: window.__mainRowsBefore === undefined || !document.querySelector('.stage-col.is-main')
      ? 0
      : document.querySelector('.stage-col.is-main').children.length - window.__mainRowsBefore,
    records: (state.gameAnswers || []).map((a) => ({ id: a.questionId, points: a.points, revealed: !!a.revealedAnswer, text: a.answerText })),
  };
})()`;

(async () => {
  const c = await connect();
  await c.settle(800);
  await c.send('Emulation.setDeviceMetricsOverride', { width: 1366, height: 768, deviceScaleFactor: 1, mobile: false });
  await c.settle(400);

  const started = await c.evaluate(START);
  if (!started) {
    console.error('REFUSE: câu điền từ không có nút "Đáp án" — không đo được gì');
    process.exit(2);
  }
  await c.settle(400);

  await c.evaluate(`window.__mainRowsBefore = document.querySelector('.stage-col.is-main').children.length; 1`);
  const before = await c.evaluate(STATE);
  check('câu điền từ có hàng ô thì có nút "👁 Đáp án" (như ảnh mẫu)',
    before.hasButton === true && /Đáp án/u.test(before.buttonLabel),
    before.buttonLabel);
  check('trước khi bấm: chưa lộ đáp án, ô nhập rỗng và vẫn dùng được',
    before.revealed === false && before.inputDisabled === false && (before.inputValue || '') === '' &&
      (before.boxes || '').trim() === '',
    'ô: "' + (before.boxes || '') + '" · input disabled=' + before.inputDisabled);

  // Bấm "Đáp án".
  await c.evaluate(`document.querySelector('[data-answer-reveal]').click(); 1`);
  await c.settle(700);
  const after = await c.evaluate(STATE);

  check('bấm "Đáp án" ⇒ các ô hiện đáp án đúng và mang dấu is-revealed',
    after.revealed === true && after.boxes === 'quanghợp',
    'ô: "' + after.boxes + '" · revealed=' + after.revealed);
  /* Đáp án phải hiện ra ở chỗ ĐÃ CÓ SẴN chỗ, không phải một hàng mới: bản đầu chèn thêm một dòng
     dưới hàng nút và ảnh chụp cho thấy nó bị cắt ở đáy modal, đè lên dòng đếm từ. */
  check('đáp án hiện trong chính ô nhập (điền sẵn rồi khoá), không thêm hàng nào vào sân chơi',
    after.inputValue === 'quang hợp' && after.inputDisabled === true && after.addedRows === 0,
    'ô nhập: "' + after.inputValue + '" · hàng thêm=' + after.addedRows);
  /* Câu "không tính điểm" phải đứng CÙNG HÀNG với các ô vừa hiện đáp án: bản trước đặt nó vào
     dòng gợi ý đáy sân chơi, mà `.stage-tip` nằm dưới đáy modal 8px (đo được: tip.bottom 673,
     modal.bottom 665) nên bị cắt — không đọc được chữ nào. */
  check('câu "không tính điểm" đứng cạnh các ô vừa hiện đáp án, và KHÔNG bị cắt',
    Boolean(after.noteText) && /không tính điểm/u.test(after.noteText) && after.noteClipped === false,
    (after.noteText || '') + ' · bị cắt=' + after.noteClipped);
  check('khoá ô nhập + Trả lời + Gợi ý sau khi lộ đáp án (không cho vừa xem vừa trả lời)',
    after.inputDisabled === true && after.submitDisabled === true && after.hintDisabled === true,
    'input=' + after.inputDisabled + ' · trả lời=' + after.submitDisabled + ' · gợi ý=' + after.hintDisabled);
  check('nút Đáp án tự tắt và đổi nhãn thành "Đã hiện đáp án"',
    after.buttonDisabled === true && /Đã hiện đáp án/u.test(after.buttonLabel),
    after.buttonLabel);
  check('mở nút đi tiếp, nhãn đúng là "Câu tiếp theo →" (chưa phải câu cuối)',
    after.nextShown === true && /Câu tiếp theo/u.test(after.nextLabel),
    after.nextLabel);
  check('sổ điểm: ĐÚNG MỘT dòng cho câu này, 0 điểm, đánh dấu revealedAnswer (không phải dòng sai)',
    after.records.length === 1 && after.records[0].points === 0 && after.records[0].revealed === true,
    JSON.stringify(after.records));
  check('điểm trên bảng vẫn là 0 sau khi xem đáp án',
    String(after.score) === '0', 'bảng điểm: ' + after.score);

  // Nút đi tiếp phải sang đúng câu sau (không quay lại câu vừa xem đáp án).
  await c.evaluate(`document.querySelector('#nextQuestionBtn').click(); 1`);
  await c.settle(800);
  const second = await c.evaluate(String.raw`(() => {
    const chip = document.querySelector('.stage-chip b');
    const host = document.querySelector('[data-letter-boxes]');
    return {
      counter: chip ? chip.textContent.trim() : null,
      boxes: host ? [...host.querySelectorAll('[data-letter-box]')].length : 0,
      recorded: (state.gameAnswers || []).length,
    };
  })()`);
  check('bấm "Câu tiếp theo" ⇒ sang câu 2 và sổ điểm vẫn 1 dòng',
    second.counter === '2' && second.boxes === 3 && second.recorded === 1,
    'câu ' + second.counter + ' · ô ' + second.boxes + ' · sổ ' + second.recorded);

  // Câu short-answer không có hàng ô ⇒ không có nút Đáp án (cùng luật với #384).
  // Đi qua câu 2 bằng chính nút Đáp án rồi nút đi tiếp — không đoán đường khác.
  await c.evaluate(`document.querySelector('[data-answer-reveal]').click(); 1`);
  await c.settle(600);
  await c.evaluate(`document.querySelector('#nextQuestionBtn').click(); 1`);
  await c.settle(900);
  const onThird = await c.evaluate(String.raw`(() => {
    const chip = document.querySelector('.stage-chip b');
    return { counter: chip ? chip.textContent.trim() : null, hasInput: !!document.querySelector('#textAnswerInput') };
  })()`);
  const noReveal = (await c.evaluate(`!document.querySelector('[data-answer-reveal]')`)) && onThird.counter === '3';
  check('câu `short-answer` không có nút "Đáp án" (không có hàng ô để điền)',
    noReveal === true, 'còn nút=' + !noReveal);

  const errs = await c.evaluate(`(window.__revealErrs || []).slice(-4)`);
  check('không có lỗi JavaScript nào trong suốt lượt đo', errs.length === 0, JSON.stringify(errs));

  // Dọn: đóng sân chơi.
  await c.evaluate(`(() => { const x = document.querySelector('[data-play-close]'); if (x) x.click(); return 1; })()`);
  await c.settle(600);
  await c.send('Emulation.clearDeviceMetricsOverride', {});

  const failed = results.filter((row) => !row.ok).length;
  console.log('\nui-answer-reveal-check: ' + (results.length - failed) + '/' + results.length + ' passed');
  process.exit(failed ? 1 : 0);
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
