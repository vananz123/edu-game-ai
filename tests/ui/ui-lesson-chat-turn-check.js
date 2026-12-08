#!/usr/bin/env node
/**
 * #413 — ba câu chủ dự án nói về khung chat trang Giáo án:
 *
 *   1. "gõ xong tin nhắn rồi gửi thì không làm sạch liền khung input" — câu đã gửi phải RỜI ô ngay khi
 *      bấm Gửi, không đợi model trả lời (một lượt trên máy chỉ có CPU có thể mất vài phút);
 *   2. "AI đang viết sửa thành dấu 3 chấm" — bong bóng đang làm việc ở giai đoạn sinh chữ là BA DẤU CHẤM
 *      nhấp nháy, chữ "AI đang viết…" chỉ còn là `aria-label`;
 *   3. "khi nói tạo trò chơi thì mặc định ra 5 câu không hỏi lại" — lượt sẽ sinh bộ câu hỏi mà câu viết
 *      không nêu số, và ô số câu chưa từng được chọn ⇒ app HỎI số câu trước, không gửi; Huỷ thì không gửi gì.
 *
 * Cổng này không gọi model: `sendLessonChat` được thay bằng stub giữ lượt ở trạng thái chờ, nên nó đo được
 * đúng khoảnh khắc "đang gửi" mà không cần AI thật.
 *
 * Usage: `node tests/ui/ui-lesson-chat-turn-check.js [port]`.
 */
process.argv[2] = process.argv[2] || process.env.CDP_PORT || '9413';

const { connect, check, results } = require('../manual/lib/ui-check-lib');

const RESET = String.raw`(() => {
  lessonChatUi.draft = '';
  lessonChatUi.mode = 'auto';
  lessonChatUi.sending = false;
  lessonChatUi.stage = '';
  lessonChatUi.error = '';
  lessonChatUi.pendingQuestion = '';
  lessonChatUi.countTouched = false;
  lessonChatUi.questionCount = 5;
  const input = document.querySelector('#lessonChatInput');
  if (input) {
    input.value = '';
    input.dispatchEvent(new Event('input', { bubbles: true }));
  }
  render();
  return 1;
})()`;

const TYPE = (text) => `(() => {
  const input = document.querySelector('#lessonChatInput');
  input.value = ${JSON.stringify(text)};
  input.dispatchEvent(new Event('input', { bubbles: true }));
  return 1;
})()`;

const FIELD = String.raw`(() => {
  const input = document.querySelector('#lessonChatInput');
  const dialog = document.querySelector('[data-ask-text]');
  const working = document.querySelector('[data-lesson-chat-working]');
  const pending = document.querySelector('.lesson-chat-row.is-user .lesson-chat-bubble');
  return {
    inputValue: input ? input.value : null,
    sending: lessonChatUi.sending === true,
    pendingText: pending ? String(pending.textContent || '').trim() : '',
    askOpen: Boolean(dialog),
    askTitle: dialog ? String((dialog.querySelector('.modal-head h2') || {}).textContent || '').trim() : '',
    askValue: dialog ? String((dialog.querySelector('.ask-text-input') || {}).value || '') : '',
    workingHtml: working ? String(working.innerHTML || '') : '',
    dots: working ? working.querySelectorAll('.lesson-chat-typing i').length : -1,
    workingText: working ? String(working.textContent || '').replace(/\s+/gu, ' ').trim() : '',
  };
})()`;

(async () => {
  const c = await connect();
  await c.settle(1000);
  await c.evaluate(`document.querySelector('.nav-item[data-page="lesson-plans"]').click(); 1`);
  await c.settle(1400);
  await c.evaluate(`window.__errs = []; window.addEventListener('error', (e) => window.__errs.push(String(e.message))); 1`);

  const page = await c.evaluate(`state.page`);
  if (page !== 'lesson-plans') {
    console.error('REFUSE: không ở trang Giáo án (' + page + ')');
    process.exit(2);
  }
  const hasChat = await c.evaluate(`Boolean(document.querySelector('#lessonChatInput'))`);
  if (!hasChat) {
    console.error('REFUSE: không thấy khung chat của trang Giáo án');
    process.exit(2);
  }

  // Stub: mỗi lượt gửi được ghi lại và GIỮ ở trạng thái chờ, để đo khoảnh khắc "đang gửi".
  await c.evaluate(String.raw`(() => {
    window.__turns = [];
    window.__resolveTurn = null;
    desktop.stub('listLessonChats', () => Promise.resolve([]));
    desktop.stub('sendLessonChat', (payload) => {
      window.__turns.push(payload || {});
      return new Promise((resolve) => { window.__resolveTurn = resolve; });
    });
    return 1;
  })()`);
  await c.evaluate(RESET);
  await c.settle(500);

  // ── 1. Gửi là ô TRỐNG NGAY ────────────────────────────────────────────────────────────────
  await c.evaluate(TYPE('Mục tiêu của bài này là gì?'));
  await c.settle(300);
  await c.evaluate(`document.querySelector('.lesson-chat-field .lesson-chat-send').click(); 1`);
  await c.settle(400);
  const sending = await c.evaluate(FIELD);
  check('#413a bấm Gửi ⇒ ô gõ TRỐNG NGAY (không đợi model trả lời)',
    sending.sending === true && sending.inputValue === '',
    'đang gửi=' + sending.sending + ' · ô="' + sending.inputValue + '"');
  check('#413b câu vừa gửi hiện thành bong bóng của giáo viên (nó rời ô, không biến mất)',
    sending.pendingText === 'Mục tiêu của bài này là gì?', '"' + sending.pendingText + '"');

  // ── 2. "AI đang viết" là BA DẤU CHẤM ──────────────────────────────────────────────────────
  await c.evaluate(String.raw`(() => {
    lessonChatUi.stage = 'generate';
    render();
    return 1;
  })()`);
  await c.settle(400);
  const writing = await c.evaluate(FIELD);
  check('#413c lúc AI đang viết, bong bóng là BA DẤU CHẤM nhấp nháy (không phải một câu chữ)',
    writing.dots === 3 && writing.workingText === '',
    'chấm=' + writing.dots + ' · chữ="' + writing.workingText + '"');
  const aria = await c.evaluate(String.raw`(() => {
    const group = document.querySelector('.lesson-chat-typing');
    const dot = group ? group.querySelector('i') : null;
    const style = dot ? getComputedStyle(dot) : null;
    return { label: group ? group.getAttribute('aria-label') || '' : '', animation: style ? style.animationName : '', size: dot ? Math.round(dot.getBoundingClientRect().width) : 0 };
  })()`);
  check('#413d chữ "AI đang viết" vẫn đọc được bằng trình đọc màn hình, và chấm có chuyển động',
    /AI đang viết/u.test(aria.label) && aria.animation === 'lessonChatDot' && aria.size >= 4,
    'aria="' + aria.label + '" · animation=' + aria.animation + ' · ' + aria.size + 'px');

  // Trả lượt về để app rời trạng thái "đang gửi".
  await c.evaluate(String.raw`(async () => {
    const resolve = window.__resolveTurn;
    if (resolve) resolve({ chat: { id: 'gate-413', messages: [] }, intent: 'answer', answer: 'xong' });
    await new Promise((r) => setTimeout(r, 700));
    return 1;
  })()`);
  const settled = await c.evaluate(FIELD);
  check('#413e lượt xong ⇒ vẫn không có chữ nào bị trả lại ô gõ', settled.inputValue === '' && settled.sending === false,
    'ô="' + settled.inputValue + '" · đang gửi=' + settled.sending);

  // ── 3. "tạo trò chơi" mà không nói số ⇒ HỎI, không lặng lẽ lấy 5 ───────────────────────────
  await c.evaluate(RESET);
  await c.settle(400);
  await c.evaluate(String.raw`(() => { window.__turns = []; return 1; })()`);
  await c.evaluate(TYPE('tạo trò chơi về quang hợp'));
  await c.settle(300);
  await c.evaluate(`document.querySelector('.lesson-chat-field .lesson-chat-send').click(); 1`);
  await c.settle(700);
  const asked = await c.evaluate(FIELD);
  const turnsWhileAsking = await c.evaluate(`window.__turns.length`);
  check('#413f câu "tạo trò chơi" chưa nói số câu ⇒ app HỎI số câu, KHÔNG gửi lượt nào',
    asked.askOpen === true && /Bao nhiêu câu hỏi/u.test(asked.askTitle) && turnsWhileAsking === 0,
    'hộp="' + asked.askTitle + '" · lượt đã gửi=' + turnsWhileAsking);
  check('#413g hộp hỏi điền sẵn số đang có trong khung (không để trống)',
    Number(asked.askValue) >= 1, 'giá trị="' + asked.askValue + '"');

  // Huỷ ⇒ không gửi gì, câu vẫn còn trong ô.
  await c.evaluate(`(() => { const b = document.querySelector('[data-ask-text] [data-ask-cancel]'); if (b) b.click(); return 1; })()`);
  await c.settle(500);
  const cancelled = await c.evaluate(FIELD);
  const turnsAfterCancel = await c.evaluate(`window.__turns.length`);
  check('#413h Huỷ hộp hỏi ⇒ KHÔNG gửi gì và câu vẫn còn trong ô để sửa',
    cancelled.askOpen === false && cancelled.inputValue === 'tạo trò chơi về quang hợp' && cancelled.sending === false &&
      turnsAfterCancel === 0,
    'ô="' + cancelled.inputValue + '" · lượt=' + turnsAfterCancel);

  // Gửi lại, trả lời 8 ⇒ lượt đi với questionCount 8.
  await c.evaluate(`document.querySelector('.lesson-chat-field .lesson-chat-send').click(); 1`);
  await c.settle(700);
  const askedAgain = await c.evaluate(FIELD);
  check('#413i gửi lại vẫn hỏi (lựa chọn chưa được chốt)', askedAgain.askOpen === true, 'hộp="' + askedAgain.askTitle + '"');
  await c.evaluate(String.raw`(() => {
    const input = document.querySelector('[data-ask-text] .ask-text-input');
    input.value = '8';
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
    return 1;
  })()`);
  await c.settle(800);
  const afterCount = await c.evaluate(FIELD);
  const payload = await c.evaluate(`window.__turns[0] || null`);
  check('#413j trả lời 8 ⇒ lượt gửi đi với questionCount=8, ô gõ trống, không còn hộp hỏi',
    payload && Number(payload.questionCount) === 8 && afterCount.askOpen === false && afterCount.inputValue === '',
    JSON.stringify(payload ? { questionCount: payload.questionCount } : null) + ' · ô="' + afterCount.inputValue + '"');

  // Câu CÓ số ⇒ không hỏi.
  await c.evaluate(String.raw`(async () => {
    const resolve = window.__resolveTurn;
    if (resolve) resolve({ chat: { id: 'gate-413', messages: [] }, intent: 'question_set', answer: 'xong' });
    await new Promise((r) => setTimeout(r, 600));
    window.__turns = [];
    lessonChatUi.countTouched = false;
    lessonChatUi.sending = false;
    lessonChatUi.draft = '';
    render();
    return 1;
  })()`);
  await c.settle(400);
  await c.evaluate(TYPE('tạo 7 câu hỏi về quang hợp'));
  await c.settle(300);
  await c.evaluate(`document.querySelector('.lesson-chat-field .lesson-chat-send').click(); 1`);
  await c.settle(700);
  const stated = await c.evaluate(FIELD);
  const statedPayload = await c.evaluate(`window.__turns[0] || null`);
  check('#413k câu đã nói "7 câu" ⇒ KHÔNG hỏi lại, và lượt đi với questionCount=7',
    stated.askOpen === false && statedPayload && Number(statedPayload.questionCount) === 7,
    JSON.stringify(statedPayload ? { questionCount: statedPayload.questionCount } : null) + ' · hộp=' + stated.askOpen);

  // ── dọn dẹp ───────────────────────────────────────────────────────────────────────────────
  await c.evaluate(String.raw`(async () => {
    const resolve = window.__resolveTurn;
    if (resolve) resolve({ chat: { id: 'gate-413', messages: [] }, intent: 'answer', answer: 'xong' });
    await new Promise((r) => setTimeout(r, 600));
    desktop.stub('sendLessonChat', null);
    desktop.stub('listLessonChats', null);
    lessonChatUi.sending = false;
    lessonChatUi.stage = '';
    lessonChatUi.draft = '';
    lessonChatUi.pendingQuestion = '';
    lessonChatUi.countTouched = false;
    lessonChatUi.questionCount = 5;
    lessonChatUi.chat = null;
    lessonChatUi.chatId = '';
    const input = document.querySelector('#lessonChatInput');
    if (input) { input.value = ''; input.dispatchEvent(new Event('input', { bubbles: true })); }
    render();
    await new Promise((r) => setTimeout(r, 400));
    return 1;
  })()`);

  const errs = await c.evaluate(`(window.__errs || []).slice(-4)`);
  check('#413 không có lỗi JavaScript nào trong suốt lượt đo', errs.length === 0, JSON.stringify(errs));
  const clean = await c.evaluate(String.raw`(() => ({
    sending: lessonChatUi.sending === true,
    draft: String(lessonChatUi.draft || ''),
    ask: Boolean(document.querySelector('[data-ask-text]')),
  }))()`);
  check('#413 cổng trả khung chat về trạng thái nghỉ (không để hộp thoại hay lượt treo)',
    clean.sending === false && clean.draft === '' && clean.ask === false, JSON.stringify(clean));

  const failed = results.filter((row) => !row.ok).length;
  console.log('\nui-lesson-chat-turn-check: ' + (results.length - failed) + '/' + results.length + ' passed');
  process.exit(failed ? 1 : 0);
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
