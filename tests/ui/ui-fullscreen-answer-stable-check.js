#!/usr/bin/env node
/**
 * #379 — trả lời một đáp án KHÔNG được đổi kích thước của bốn ô đáp án.
 *
 * Yêu cầu nguyên văn của chủ dự án: "kiểm tra trò chơi tại trang số 3 ở cuối cùng chế độ toàn
 * màn hình câu số 2 khi trả lời đáp án thì kích thước bị thay đổi. tôi cần nó không thay đổi gì".
 *
 * Trò đó là `sample-traffic-001` ("Thử thách an toàn giao thông", template `scenario`), thẻ CUỐI
 * của trang 3 trong Thư viện (9 thẻ/trang ⇒ thẻ 22/22).
 *
 * Hai nguyên nhân đo được ở 1366x768, toàn màn hình, câu 2:
 *   1. `#answerFeedback` là live region ẨN (`.quiz-answer-live`, 1x1, `clip-path: inset(50%)`),
 *      nhưng luật bố cục cũ key vào `> #answerFeedback:not(:empty)` ⇒ chữ vô hình vẫn làm lưới
 *      rời `flex: 1 1 auto` ⇒ hàng ô **126px → 67px**, lưới **265 → 161px**.
 *   2. `.stage-bottom` cao **17 → 42px** khi nút "Tình huống tiếp theo →" mọc ra.
 *   (Kèm: `answer-celebrate`/`answer-shake` phóng 1.03x và lắc ±6px ⇒ ô đúng 630x126 → 652x100.)
 *
 * Cổng này đo đúng thứ người dùng nhìn: HÌNH CHỮ NHẬT của bốn ô, của lưới, của hàng đáy và của
 * cột chữ — trước khi bấm, ở +120ms, +400ms và +1500ms sau khi bấm. Sai lệch cho phép: **1px**
 * (làm tròn thiết bị).
 *
 * Usage: `node tests/ui/ui-fullscreen-answer-stable-check.js [port]`.
 */
process.argv[2] = process.argv[2] || process.env.CDP_PORT || '9398';

const fs = require('node:fs');
const { connect, check, results } = require('../manual/lib/ui-check-lib');

const GAME_ID = 'sample-traffic-001';
const QUESTION_INDEX = 1; // câu 2 — đúng câu chủ dự án chỉ ra

const SNAP = String.raw`(() => {
  const rect = (el) => {
    if (!el) return null;
    const b = el.getBoundingClientRect();
    return { l: Math.round(b.left), t: Math.round(b.top), w: Math.round(b.width), h: Math.round(b.height) };
  };
  const main = document.querySelector('.stage-col.is-main');
  const opts = [...document.querySelectorAll('.answer-option')];
  return {
    page: (typeof state !== 'undefined' && state.page) || '',
    fullscreen: document.documentElement.getAttribute('data-fullscreen'),
    counter: (document.querySelector('.stage-chip b') || {}).textContent || '',
    stage: rect(document.querySelector('.game-stage')),
    main: rect(main),
    question: rect(document.querySelector('.stage-question')),
    grid: rect(document.querySelector('.answer-grid')),
    gridRows: getComputedStyle(document.querySelector('.answer-grid')).gridTemplateRows,
    bottom: rect(document.querySelector('.stage-bottom')),
    opts: opts.map(rect),
    optCls: opts.map((o) => o.className.replace('answer-option', '').trim()),
    optTransform: opts.map((o) => getComputedStyle(o).transform),
    feedbackLen: ((document.querySelector('#answerFeedback') || {}).innerText || '').trim().length,
    stageOverflow: document.querySelector('.game-stage')
      ? document.querySelector('.game-stage').scrollHeight - document.querySelector('.game-stage').clientHeight
      : null,
    correctId: (() => {
      if (typeof state === 'undefined' || !state.currentGame) return '';
      const q = state.currentGame.questions[state.gameIndex];
      return q ? String(q.correctOptionId || '') : '';
    })(),
  };
})()`;

/** Sai lệch lớn nhất giữa hai hình chữ nhật (px). */
const drift = (a, b) => (a && b ? Math.max(Math.abs(a.l - b.l), Math.abs(a.t - b.t), Math.abs(a.w - b.w), Math.abs(a.h - b.h)) : 999);

function rowsDrift(before, after) {
  const p = (s) => String(s).trim().split(/\s+/).map(parseFloat);
  const x = p(before);
  const y = p(after);
  if (x.length !== y.length) return 999;
  return Math.max(...x.map((v, i) => Math.abs(v - y[i])));
}

(async () => {
  const c = await connect();
  await c.settle(900);
  await c.send('Emulation.setDeviceMetricsOverride', { width: 1366, height: 768, deviceScaleFactor: 1, mobile: false });
  await c.settle(600);

  // Mở ĐÚNG trò, ĐÚNG cách người dùng mở: Thư viện → trang 3 → thẻ cuối → nút toàn màn hình.
  await c.evaluate(`document.querySelector('.nav-item[data-page="library"]').click(); 1`);
  await c.settle(900);
  const pager = await c.evaluate(`(() => {
    const b = document.querySelector('[data-action="library-page"][data-page-index="2"]');
    if (b) b.click();
    return !!b;
  })()`);
  await c.settle(800);
  const open = await c.evaluate(`(() => {
    const card = document.querySelector('[data-game-card="${GAME_ID}"]');
    if (!card) return { ok: false, why: 'không thấy thẻ ${GAME_ID} ở trang 3' };
    const btn = card.querySelector('[data-action="play-fullscreen"]');
    if (!btn) return { ok: false, why: 'thẻ không có nút toàn màn hình' };
    btn.click();
    return { ok: true, last: [...document.querySelectorAll('[data-game-card]')].pop().dataset.gameCard };
  })()`);
  await c.settle(1600);

  let snap = await c.evaluate(SNAP);

  // Cổng TỪ CHỐI CHẠY nếu màn hình không ở đúng trạng thái cần đo.
  // `state.page` vẫn là 'library': sân chơi là MODAL, không phải trang. Nên điều kiện "đã vào
  // đúng màn" là: có `.game-stage` thật, có 4 ô đáp án, và cờ toàn màn hình đã bật.
  if (!pager || !open.ok || snap.fullscreen !== '1' || !snap.stage || snap.opts.length !== 4) {
    console.error('REFUSE: không mở được ' + GAME_ID + ' ở chế độ toàn màn hình — ' + JSON.stringify({ pager, open, page: snap.page, fullscreen: snap.fullscreen, stage: snap.stage, opts: snap.opts.length }));
    process.exit(2);
  }

  // Sang câu 2 bằng cách chơi thật: chọn một đáp án rồi bấm "Tình huống tiếp theo →".
  await c.evaluate(`document.querySelectorAll('.answer-option')[0].click(); 1`);
  await c.settle(900);
  await c.evaluate(`(() => {
    const n = document.querySelector('#nextQuestionBtn');
    if (n && !n.classList.contains('hidden')) n.click();
    return 1;
  })()`);
  await c.settle(1300);

  const before = await c.evaluate(SNAP);
  if (before.counter !== String(QUESTION_INDEX + 1)) {
    console.error('REFUSE: chưa tới câu ' + (QUESTION_INDEX + 1) + ' (đang ở "' + before.counter + '")');
    process.exit(2);
  }
  check('đang ở câu 2 trong trò "Thử thách an toàn giao thông", chế độ toàn màn hình',
    before.fullscreen === '1' && before.counter === '2' && before.opts.length === 4,
    'toàn màn hình=' + before.fullscreen + ' · câu ' + before.counter + ' · ' + before.opts.length + ' ô');

  // Bấm một đáp án SAI (để cả hai trạng thái — ô đỏ và ô xanh — cùng xuất hiện).
  const wrongIndex = await c.evaluate(`(() => {
    const opts = [...document.querySelectorAll('.answer-option')];
    const idx = opts.findIndex((o) => o.dataset.answer !== ${JSON.stringify('__CORRECT__')});
    return idx;
  })()`);
  const picked = await c.evaluate(`(() => {
    const opts = [...document.querySelectorAll('.answer-option')];
    const correct = (() => {
      if (typeof state === 'undefined' || !state.currentGame) return '';
      const q = state.currentGame.questions[state.gameIndex];
      return q ? String(q.correctOptionId || '') : '';
    })();
    const i = opts.findIndex((o) => o.dataset.answer !== correct);
    opts[i].click();
    return { i, id: opts[i].dataset.answer, correct };
  })()`);

  await c.settle(120);
  const at120 = await c.evaluate(SNAP);
  await c.settle(280);
  const at400 = await c.evaluate(SNAP);
  await c.settle(1100);
  const after = await c.evaluate(SNAP);

  check('đã trả lời thật: có ô đỏ (sai) và ô xanh (đáp án đúng), live region có chữ',
    after.optCls.includes('wrong') && after.optCls.includes('correct') && after.feedbackLen > 10,
    'lớp=' + JSON.stringify(after.optCls) + ' · phản hồi ' + after.feedbackLen + ' ký tự');

  // 1. Bốn ô đáp án: không đổi một pixel nào.
  const optDrift = after.opts.map((o, i) => drift(before.opts[i], o));
  const worstOpt = Math.max(...optDrift);
  check('kích thước + vị trí bốn ô đáp án KHÔNG đổi sau khi trả lời (≤1px)',
    worstOpt <= 1, 'lệch ' + JSON.stringify(optDrift) + ' · trước ' + JSON.stringify(before.opts.map((o) => o.w + 'x' + o.h)));

  // 2. Ngay giữa animation cũng không được đổi (không còn scale/lắc).
  const midDrift = Math.max(...at120.opts.map((o, i) => drift(before.opts[i], o)), ...at400.opts.map((o, i) => drift(before.opts[i], o)));
  check('+120ms và +400ms: ô đáp án vẫn nguyên hình (không scale, không lắc)',
    midDrift <= 1, 'lệch tối đa ' + midDrift + 'px');
  check('không ô nào mang transform sau khi trả lời',
    after.optTransform.every((t) => t === 'none'), JSON.stringify(after.optTransform));

  // 3. Lưới, hàng đáy, câu hỏi, cột chữ: không đổi.
  check('lưới đáp án không đổi chiều cao (không nhường chỗ cho phản hồi ẩn)',
    drift(before.grid, after.grid) <= 1 && rowsDrift(before.gridRows, after.gridRows) <= 1,
    'lưới ' + JSON.stringify(before.grid) + ' → ' + JSON.stringify(after.grid) + ' · hàng ' + before.gridRows + ' → ' + after.gridRows);
  check('hàng đáy không đổi chiều cao (nút "Tình huống tiếp theo" đã có chỗ chừa sẵn)',
    drift(before.bottom, after.bottom) <= 1,
    JSON.stringify(before.bottom) + ' → ' + JSON.stringify(after.bottom));
  check('câu hỏi và cột chữ không dịch chuyển',
    drift(before.question, after.question) <= 1 && drift(before.main, after.main) <= 1,
    'câu hỏi lệch ' + drift(before.question, after.question) + 'px · cột lệch ' + drift(before.main, after.main) + 'px');

  // 4. Sân khấu không mọc thêm thanh cuộn (một cách "đổi kích thước" khác).
  check('sân khấu không tràn thêm sau khi trả lời (không mọc thanh cuộn)',
    after.stageOverflow <= (before.stageOverflow + 1) && after.stageOverflow <= 1,
    'tràn ' + before.stageOverflow + ' → ' + after.stageOverflow + 'px');

  // 5. Cửa thoát TRÀN vẫn phải còn: khối thảo luận THẬT (nhìn thấy được) thì lưới vẫn nhường
  //    chiều cao. Nếu không đo bước này, "bỏ luật co lại" và "chỉ co khi thấy phản hồi" là hai
  //    thay đổi khác hẳn nhau mà cổng trên không phân biệt được.
  await c.evaluate(`(() => {
    const fb = document.querySelector('#answerFeedback');
    if (!fb) return false;
    fb.insertAdjacentHTML('beforeend', '<div class="feedback-discussion">Cả lớp thảo luận: vì sao cách đi này an toàn hơn?</div>');
    return true;
  })()`);
  await c.settle(500);
  const discussed = await c.evaluate(SNAP);
  check('phản hồi NHÌN THẤY (khối thảo luận) vẫn được nhường chiều cao — cửa chống tràn còn nguyên',
    discussed.grid.h < before.grid.h - 20, 'lưới ' + before.grid.h + ' → ' + discussed.grid.h + 'px');

  // 6. Ba cỡ màn của lớp học: 1366x768 đã đo ở trên, thêm 1440x900 và 1920x1080 — vì nút
  //    "Tình huống tiếp theo" cao theo `clamp(14px, 1.05vw, 17px)` (42 → 50 → 59px), nên một
  //    `min-height: 42px` cứng sẽ chỉ đúng ở 1366 và vẫn làm ô đáp án co ở hai cỡ kia.
  for (const size of [[1440, 900], [1920, 1080]]) {
    await c.evaluate(`document.querySelector('[data-play-close]')?.click(); 1`);
    await c.settle(500);
    await c.send('Emulation.setDeviceMetricsOverride', { width: size[0], height: size[1], deviceScaleFactor: 1, mobile: false });
    await c.settle(500);
    await c.evaluate(`document.querySelector('.nav-item[data-page="library"]').click(); 1`);
    await c.settle(800);
    await c.evaluate(`document.querySelector('[data-action="library-page"][data-page-index="2"]')?.click(); 1`);
    await c.settle(700);
    const reopened = await c.evaluate(`(() => {
      const card = document.querySelector('[data-game-card="${GAME_ID}"]');
      const btn = card ? card.querySelector('[data-action="play-fullscreen"]') : null;
      if (btn) btn.click();
      return !!btn;
    })()`);
    await c.settle(1600);
    await c.evaluate(`document.querySelectorAll('.answer-option')[0].click(); 1`);
    await c.settle(900);
    await c.evaluate(`(() => { const n = document.querySelector('#nextQuestionBtn'); if (n && !n.classList.contains('hidden')) n.click(); return 1; })()`);
    await c.settle(1200);
    const b2 = await c.evaluate(SNAP);
    await c.evaluate(`document.querySelectorAll('.answer-option')[1].click(); 1`);
    await c.settle(1200);
    const a2 = await c.evaluate(SNAP);
    const drift2 = reopened && b2.counter === '2' ? Math.max(...a2.opts.map((o, i) => drift(b2.opts[i], o))) : 999;
    check(size[0] + 'x' + size[1] + ': bốn ô đáp án cũng KHÔNG đổi (≤1px) — chỗ chừa phải theo cỡ chữ của nút',
      drift2 <= 1 && drift(b2.bottom, a2.bottom) <= 1,
      'ô ' + JSON.stringify(b2.opts.map((o) => o.w + 'x' + o.h)) + ' · lệch ' + drift2 + 'px · hàng đáy ' + b2.bottom.h + '→' + a2.bottom.h + 'px');
  }

  try {
    fs.mkdirSync('tests/ui/shots', { recursive: true });
    const raw = await c.send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync('tests/ui/shots/fullscreen-answer-379-answered.png', Buffer.from((raw.result || raw).data, 'base64'));
  } catch (error) {
    console.log('  (không chụp được ảnh: ' + error.message + ')');
  }

  // Dọn sân khấu bằng CHÍNH đường thoát của app (`[data-play-close]`) — nút X của modal chung
  // không đóng được sân chơi, và một cổng để lại modal toàn màn hình sẽ làm cổng chạy sau nó đỏ
  // (đo được: `ui-fullscreen-check` 8/20 ngay sau cổng này, 20/20 khi chạy lại).
  await c.evaluate(`(() => { const x = document.querySelector('[data-play-close]'); if (x) x.click(); return !!x; })()`);
  await c.settle(800);
  const cleanup = await c.evaluate(`(() => ({
    modal: !!document.querySelector('.modal'),
    flag: document.documentElement.getAttribute('data-fullscreen'),
  }))()`);
  check('cổng dọn sạch: đóng sân chơi, cờ toàn màn hình trả về 0',
    cleanup.modal === false && cleanup.flag === '0', JSON.stringify(cleanup));
  await c.send('Emulation.clearDeviceMetricsOverride', {});

  const failed = results.filter((row) => !row.ok).length;
  console.log('\nui-fullscreen-answer-stable-check: ' + (results.length - failed) + '/' + results.length + ' passed');
  console.log('  (đáp án đã bấm: ' + picked.id + ' · đáp án đúng: ' + picked.correct + ')');
  process.exit(failed ? 1 : 0);
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
