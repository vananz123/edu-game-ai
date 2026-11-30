#!/usr/bin/env node
/**
 * #384 — ô chữ của câu hỏi ĐIỀN TỪ.
 *
 * Chủ dự án đưa ảnh một trò chơi khác (đáp án vẽ thành ô vuông rời, nhóm theo từ) và hỏi
 * "phần trả lời câu hỏi theo dạng điền từ, có thể làm tương tự thế này không".
 *
 * Sáu câu, đo trên màn chơi thật:
 *   1. câu `fill-in-blank` có đúng hình dạng ô của đáp án (2 từ / 8 ô cho "quang hợp"), các ô
 *      cùng cỡ, và khoảng giữa HAI TỪ lớn hơn khoảng giữa hai chữ — nếu không thì không đọc ra
 *      "mấy từ";
 *   2. gõ 5 chữ ⇒ đúng 5 ô đầu có chữ, 3 ô sau rỗng, và chữ khớp từng ký tự;
 *   3. gõ KHÔNG làm sân khấu dựng lại và KHÔNG đổi hình chữ nhật của hàng ô (lỗi nháy #377);
 *   4. gõ dài hơn số ô ⇒ có phản hồi (`is-over`) mà không ô nào đổi kích thước;
 *   5. câu `short-answer` KHÔNG có ô chữ, và một đáp án dài (quá 4 từ / 24 chữ) cũng không;
 *   6. chốt câu ⇒ các ô hiện đáp án đúng (`is-revealed`), tức một câu sai vẫn dạy được điều đúng.
 *
 * Dùng `playGame()` với một trò dựng trong bộ nhớ — không ghi gì vào kho của máy.
 *
 * Usage: `node tests/ui/ui-fill-blank-boxes-check.js [port]`.
 */
process.argv[2] = process.argv[2] || process.env.CDP_PORT || '9421';

const fs = require('node:fs');
const { connect, check, results } = require('../manual/lib/ui-check-lib');

const SHORT_ANSWER = 'quang hợp';

const START = String.raw`(async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const game = {
    id: 'gate384', title: 'Điền từ — Quang hợp', subject: 'Tự nhiên', grade: '4', template: 'quiz',
    description: '', tags: [], sourceName: '', createdAt: new Date().toISOString(),
    gameSetup: { scoringMode: 'cơ bản' },
    questions: [
      { id: 'q1', type: 'fill-in-blank', prompt: 'Quá trình cây xanh tạo chất hữu cơ nhờ ánh sáng gọi là gì?',
        options: [], correctOptionId: '', correctAnswer: 'quang hợp', hint: 'Diễn ra ở lục lạp.', explanation: 'Quang hợp.', points: 100 },
      { id: 'q2', type: 'short-answer', prompt: 'Cá thở bằng gì?',
        options: [], correctOptionId: '', correctAnswer: 'mang', explanation: 'Bằng mang.', points: 100 },
    ],
  };
  playGame(game, {});
  await sleep(600);
  return !!document.querySelector('[data-letter-boxes]') && !!document.querySelector('#textAnswerInput');
})()`;

const SHAPE = String.raw`(() => {
  const host = document.querySelector('[data-letter-boxes]');
  if (!host) return null;
  const words = [...host.querySelectorAll('.letter-box-word')];
  const boxes = [...host.querySelectorAll('[data-letter-box]')];
  const rect = (el) => { const b = el.getBoundingClientRect(); return { t: b.top, l: b.left, w: b.width, h: b.height }; };
  const wordRects = words.map(rect);
  const letterGap = boxes.length > 1 && boxes[1] ? Math.round(rect(boxes[1]).l - (rect(boxes[0]).l + rect(boxes[0]).w)) : 0;
  const wordGap = wordRects.length > 1 ? Math.round(wordRects[1].l - (wordRects[0].l + wordRects[0].w)) : 0;
  return {
    words: words.length,
    boxes: boxes.length,
    wordLetters: words.map((w) => w.querySelectorAll('[data-letter-box]').length),
    texts: boxes.map((b) => b.textContent),
    filled: boxes.filter((b) => b.classList.contains('is-filled')).length,
    size: rect(boxes[0]),
    uniform: boxes.every((b) => Math.abs(rect(b).w - rect(boxes[0]).w) < 1 && Math.abs(rect(b).h - rect(boxes[0]).h) < 1),
    letterGap, wordGap,
    boxW: Math.round(rect(boxes[0]).w),
    boxH: Math.round(rect(boxes[0]).h),
    // Viền ô RỖNG so với nền của chính ô (ô nằm trên nền thẻ sáng): đo độ tương phản thật, vì
    // bản đầu dùng --line (1,15:1) và ba ô trống gần như biến mất trên ảnh chụp. KHÔNG dùng
    // dấu huyền trong khối String.raw: nó đóng template literal (bẫy đã ghi trong AGENTS).
    borderContrast: (() => {
      /* Màu viền của bản mới là color-mix(...), và trình duyệt trả về dạng color(srgb ...)
         — đọc bằng regex số thì ra 0..1, luminance ~0, và phép so sánh "đạt" một cách vô nghĩa
         (lần đầu đo được 20,92:1 trong khi mắt thấy viền xám nhạt). Nên tô màu ra canvas rồi đọc
         điểm ảnh: đúng giá trị RGB cuối cùng, không phụ thuộc cú pháp màu. Không dùng dấu huyền
         trong khối String.raw (nó đóng template literal). */
      const rgba = (color) => {
        const cv = document.createElement('canvas');
        cv.width = 1; cv.height = 1;
        const ctx = cv.getContext('2d');
        ctx.fillStyle = '#010203';
        ctx.fillStyle = color;
        ctx.fillRect(0, 0, 1, 1);
        const d = ctx.getImageData(0, 0, 1, 1).data;
        return [d[0], d[1], d[2]];
      };
      const lum = (color) => {
        const rgb = rgba(color);
        const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
        return 0.2126 * f(rgb[0]) + 0.7152 * f(rgb[1]) + 0.0722 * f(rgb[2]);
      };
      const cs = getComputedStyle(boxes[0]);
      const border = lum(cs.borderTopColor);
      const bg = lum(cs.backgroundColor);
      const hi = Math.max(border, bg), lo = Math.min(border, bg);
      return Math.round(((hi + 0.05) / (lo + 0.05)) * 100) / 100;
    })(),
    over: host.classList.contains('is-over'),
    revealed: host.classList.contains('is-revealed'),
    stage: document.querySelector('.game-stage') ? true : false,
    stageTop: document.querySelector('.game-stage') ? Math.round(document.querySelector('.game-stage').getBoundingClientRect().top) : -1,
  };
})()`;

const typeText = (value) => String.raw`(() => {
  const input = document.querySelector('#textAnswerInput');
  input.value = ${JSON.stringify(value)};
  input.dispatchEvent(new Event('input', { bubbles: true }));
  return 1;
})()`;

(async () => {
  const c = await connect();
  await c.settle(800);
  await c.send('Emulation.setDeviceMetricsOverride', { width: 1366, height: 768, deviceScaleFactor: 1, mobile: false });
  await c.settle(400);
  await c.evaluate(`window.__errs = []; window.addEventListener('error', (e) => window.__errs.push(String(e.message)));
    window.addEventListener('unhandledrejection', (e) => window.__errs.push('rej: ' + String((e.reason && e.reason.message) || e.reason))); 1`);

  const started = await c.evaluate(START);
  if (!started) {
    console.error('REFUSE: không mở được màn chơi của câu hỏi điền từ');
    process.exit(2);
  }
  await c.settle(500);

  const empty = await c.evaluate(SHAPE);
  check('câu điền từ "quang hợp" ⇒ 2 nhóm từ, 8 ô, các ô cùng cỡ',
    Boolean(empty) && empty.words === 2 && empty.boxes === 8 && empty.uniform === true,
    empty ? empty.words + ' từ / ' + empty.boxes + ' ô / cùng cỡ=' + empty.uniform : 'không có ô');
  check('nhóm theo từ đọc được: khoảng giữa hai TỪ lớn hơn khoảng giữa hai CHỮ',
    Boolean(empty) && empty.wordGap > empty.letterGap,
    empty ? 'giữa từ ' + empty.wordGap + 'px · giữa chữ ' + empty.letterGap + 'px' : '');
  check('chia ô đúng theo từ: 5 + 3',
    Boolean(empty) && JSON.stringify(empty.wordLetters) === '[5,3]',
    empty ? JSON.stringify(empty.wordLetters) : '');
  check('lúc chưa gõ, mọi ô rỗng (không lộ chữ nào của đáp án)',
    Boolean(empty) && empty.filled === 0 && empty.texts.every((t) => t === ''),
    empty ? JSON.stringify(empty.texts) : '');

  // #384b — chủ dự án: "ô chữ nhỏ quá, to thêm hình vuông như trong mẫu". Cỡ cũ 30x40. Cổng giữ
  // một ngưỡng CỤ THỂ để lần sau không ai thu nhỏ lại mà không biết: cao ≥ 44px (cao hơn dòng chữ
  // câu hỏi) và rộng ≥ 38px (gần vuông), và viền ô rỗng phải đọc được (≥ 2,2:1).
  check('ô chữ đủ to để đọc từ cuối lớp: ≥ 38px ngang × ≥ 44px cao, gần vuông',
    Boolean(empty) && empty.boxW >= 38 && empty.boxH >= 44 && empty.boxH >= empty.boxW,
    empty ? Math.round(empty.boxW) + 'x' + Math.round(empty.boxH) + 'px' : '');
  check('viền ô RỖNG đọc được trên nền thẻ (≥ 2,2:1, không phải --line 1,15:1)',
    Boolean(empty) && empty.borderContrast >= 2.2,
    empty ? empty.borderContrast + ':1' : '');

  // Hàng ô không được tràn ngang ở màn hẹp (máy chiếu 1024x768 là cỡ thấp nhất còn dùng được).
  await c.send('Emulation.setDeviceMetricsOverride', { width: 1024, height: 768, deviceScaleFactor: 1, mobile: false });
  await c.settle(500);
  const narrow = await c.evaluate(SHAPE);
  const narrowOverflow = await c.evaluate(`document.documentElement.scrollWidth > innerWidth + 1`);
  check('1024px: hàng ô không tràn ngang, ô vẫn ≥ 38px',
    Boolean(narrow) && narrowOverflow === false && narrow.boxW >= 38,
    narrow ? Math.round(narrow.boxW) + 'x' + Math.round(narrow.boxH) + 'px · tràn ngang=' + narrowOverflow : '');
  await c.send('Emulation.setDeviceMetricsOverride', { width: 1366, height: 768, deviceScaleFactor: 1, mobile: false });
  await c.settle(400);

  // Gõ 5 chữ đầu: đổ đúng 5 ô, giữ 3 ô rỗng, không dựng lại sân khấu.
  const stageBefore = await c.evaluate(`(() => { const s = document.querySelector('.game-stage'); s.dataset.probe = 'same-node'; return s.dataset.probe; })()`);
  await c.evaluate(typeText(SHORT_ANSWER.slice(0, 5)));
  await c.settle(300);
  const typed = await c.evaluate(SHAPE);
  const sameStage = await c.evaluate(`document.querySelector('.game-stage').dataset.probe === 'same-node'`);
  check('gõ "quang" ⇒ đúng 5 ô đầu có chữ, 3 ô cuối rỗng',
    Boolean(typed) && typed.filled === 5 && typed.texts.join('') === 'quang',
    typed ? JSON.stringify(typed.texts) : '');
  check('gõ KHÔNG dựng lại sân khấu (cùng một phần tử .game-stage)',
    sameStage === true && stageBefore === 'same-node', 'cùng node=' + sameStage);
  check('gõ không làm hàng ô đổi hình chữ nhật (không nháy, không nhảy dòng)',
    Boolean(typed) && Math.abs(typed.size.t - empty.size.t) < 1 && Math.abs(typed.size.h - empty.size.h) < 1,
    typed ? 'top ' + empty.size.t + '→' + typed.size.t + ' · cao ' + empty.size.h + '→' + typed.size.h : '');

  // Gõ dài hơn số ô: có phản hồi, không ô nào đổi cỡ.
  await c.evaluate(typeText('quanghopxyz'));
  await c.settle(250);
  const over = await c.evaluate(SHAPE);
  check('gõ dài hơn số ô ⇒ có phản hồi is-over, không ô nào đổi kích thước',
    Boolean(over) && over.over === true && Math.abs(over.size.w - empty.size.w) < 1 && Math.abs(over.size.h - empty.size.h) < 1,
    over ? 'over=' + over.over + ' · cỡ ' + Math.round(over.size.w) + 'x' + Math.round(over.size.h) : '');

  // Chốt câu SAI ⇒ các ô hiện đáp án đúng.
  await c.evaluate(typeText('quang hop sai'));
  await c.settle(200);
  await c.evaluate(`document.querySelector('#textAnswerBtn').click(); 1`);
  await c.settle(900);
  const revealed = await c.evaluate(SHAPE);
  check('chốt câu ⇒ các ô hiện đáp án đúng và mang dấu is-revealed',
    Boolean(revealed) && revealed.revealed === true && revealed.texts.join('') === 'quanghợp',
    revealed ? 'ô: ' + JSON.stringify(revealed.texts) + ' · revealed=' + revealed.revealed : '');

  try {
    fs.mkdirSync('tests/ui/shots', { recursive: true });
    const raw = await c.send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync('tests/ui/shots/fill-blank-384-revealed.png', Buffer.from((raw.result || raw).data, 'base64'));
  } catch (error) {
    console.log('  (không chụp được ảnh: ' + error.message + ')');
  }

  // Sang câu short-answer: KHÔNG có ô chữ.
  await c.evaluate(`(() => { const n = document.querySelector('#nextQuestionBtn'); if (n) n.click(); return 1; })()`);
  await c.settle(900);
  const shortShape = await c.evaluate(SHAPE);
  check('câu `short-answer` KHÔNG vẽ ô chữ (khác kiểu câu là khác cách hỏi)',
    shortShape === null && (await c.evaluate(`!!document.querySelector('#textAnswerInput')`)) === true,
    shortShape ? 'vẫn còn ' + shortShape.boxes + ' ô' : 'không có ô chữ, vẫn có ô nhập');

  // Đáp án DÀI: quá 4 từ hoặc quá 24 chữ ⇒ không vẽ ô (30 ô là bức tường, không phải gợi ý).
  await c.evaluate(`(async () => {
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    const game = {
      id: 'gate384-long', title: 'Điền từ dài', subject: 'Tự nhiên', grade: '4', template: 'quiz',
      description: '', tags: [], sourceName: '', createdAt: new Date().toISOString(),
      gameSetup: { scoringMode: 'cơ bản' },
      questions: [{ id: 'q1', type: 'fill-in-blank', prompt: 'Câu trả lời dài thử nghiệm?',
        options: [], correctOptionId: '', correctAnswer: 'một hai ba bốn năm sáu', explanation: '', points: 100 }],
    };
    playGame(game, {});
    await sleep(600);
    return 1;
  })()`);
  await c.settle(600);
  const longShape = await c.evaluate(SHAPE);
  check('đáp án quá dài (6 từ) ⇒ KHÔNG vẽ ô chữ',
    longShape === null, longShape ? 'vẫn có ' + longShape.boxes + ' ô' : 'không có ô chữ');

  const errs = await c.evaluate(`(window.__errs || []).slice(-4)`);
  check('không có lỗi JavaScript nào trong suốt lượt đo', errs.length === 0, JSON.stringify(errs));

  // Dọn: đóng sân chơi (không ghi gì vào kho, nhưng phải trả lại màn hình sạch cho cổng sau).
  await c.evaluate(`(() => { const x = document.querySelector('[data-play-close]'); if (x) x.click(); return 1; })()`);
  await c.settle(600);
  await c.send('Emulation.clearDeviceMetricsOverride', {});

  const failed = results.filter((row) => !row.ok).length;
  console.log('\nui-fill-blank-boxes-check: ' + (results.length - failed) + '/' + results.length + ' passed');
  process.exit(failed ? 1 : 0);
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
