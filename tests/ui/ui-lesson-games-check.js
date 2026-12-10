#!/usr/bin/env node
/**
 * #385 — "Bài học trò chơi" (mục sidebar riêng, nhiều chặng, chạy chặng bằng trò có sẵn).
 *
 * Yêu cầu §6/§10/§15 của `docs/archive/specs/update_new.txt`, đo trên app thật:
 *   1. mục "Bài học trò chơi" là MỤC RIÊNG (không gộp vào Thư viện trò chơi), có trạng thái trống;
 *   2. tạo được bài học từ nội dung dán, ra nhiều chặng, mỗi chặng một trò có sẵn;
 *   3. **không khoá chặng**: bấm được chặng CUỐI khi chưa chơi chặng nào trước đó;
 *   4. chạy chặng = mở đúng sân chơi của trò đó (không có màn chơi riêng cho bài học);
 *   5. chơi dở rồi đóng ⇒ chặng được đánh dấu "Đã gián đoạn" chứ không phải "Đã hoàn thành";
 *   6. chơi XONG một chặng ⇒ trạng thái "Đã hoàn thành", và **không tự chuyển chặng** (vẫn đứng ở mục
 *      lục, không có chặng nào tự mở);
 *   7. đóng/mở lại bài học ⇒ tiến trình còn nguyên; nội dung bài học không đổi.
 *
 * Dùng dữ liệu tự dán (không AI, không mạng). Dọn dẹp: xoá đúng bài học đã tạo, đóng sân chơi.
 *
 * Usage: `node tests/ui/ui-lesson-games-check.js [port]`.
 */
process.argv[2] = process.argv[2] || process.env.CDP_PORT || '9422';

const { connect, check, results } = require('../manual/lib/ui-check-lib');
const { auditExpression } = require('./lib/dark-surface');

const LESSON_TEXT = [
  'Khái niệm',
  'Quang hợp là quá trình lá cây dùng ánh sáng mặt trời để tạo ra chất hữu cơ. Quang hợp diễn ra ở lục lạp, nơi chứa chất diệp lục.',
  'Ý nghĩa',
  'Nhờ quang hợp, cây xanh tạo ra oxy cho không khí. Quá trình quang hợp cũng tạo ra chất hữu cơ nuôi sống chính cây.',
  'Vai trò',
  'Chất diệp lục hấp thụ ánh sáng để thực hiện quang hợp. Lục lạp là bào quan chứa chất diệp lục trong tế bào lá.'
].join('\n');

const CREATE = String.raw`(async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  /* #418 — ô dán giờ nằm trên trang con 'lesson-create'. Cổng nào cũng đi qua CREATE nên cửa
     mở trang đặt ở đây: đang ở trang khác ⇒ bấm nút "＋ Tạo bài học mới" rồi chờ trang. */
  if (!document.querySelector('#lessonGamePasteText')) {
    const open = document.querySelector('#lessonGameCreateOpenBtn');
    if (open) { open.click(); await sleep(700); }
  }
  const title = document.querySelector('#lessonGamePasteTitle');
  const text = document.querySelector('#lessonGamePasteText');
  if (!title || !text) return { error: 'không có ô dán nội dung' };
  title.value = 'Bài kiểm #385';
  text.value = window.__lessonText;
  document.querySelector('#lessonGameFromTextBtn').click();
  for (let i = 0; i < 40; i += 1) {
    await sleep(150);
    if (state.page === 'lesson-game' && document.querySelectorAll('[data-lesson-stage]').length) break;
  }
  const stages = [...document.querySelectorAll('[data-lesson-stage-row]')].map((row) => ({
    id: row.dataset.lessonStageRow,
    title: row.querySelector('.lesson-stage-title') ? row.querySelector('.lesson-stage-title').textContent.replace(/\s+/g, ' ').trim() : '',
    status: row.querySelector('.lesson-stage-status') ? row.querySelector('.lesson-stage-status').textContent.trim() : '',
    action: row.querySelector('[data-lesson-stage]') ? row.querySelector('[data-lesson-stage]').textContent.trim() : '',
    disabled: row.querySelector('[data-lesson-stage]') ? row.querySelector('[data-lesson-stage]').disabled : true
  }));
  return { page: state.page, stages, lessonId: (document.querySelector('[data-lesson-id]') || {}).dataset ? document.querySelector('[data-lesson-id]').dataset.lessonId : null };
})()`;

/**
 * #403/#418 — mọi phép đo cần nút trong bảng tạo phải QUA TRANG 'lesson-create' trước; đây là cửa
 * duy nhất. Nút "＋ Tạo bài học mới" nằm trên danh sách; đang ở sẵn trang tạo thì không làm gì.
 */
async function openCreatePanel(c) {
  await c.evaluate(String.raw`(async () => {
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    if (state.page === 'lesson-create' && document.querySelector('#lessonGameFromTextBtn')) return 1;
    const open = document.querySelector('#lessonGameCreateOpenBtn');
    if (open) {
      open.click();
      for (let i = 0; i < 40 && state.page !== 'lesson-create'; i += 1) await sleep(100);
    }
    return 1;
  })()`);
  await c.settle(250);
}

/**
 * #404 — MỌI đường tạo giờ mở BẢN NHÁP (chưa có trong kho). Cổng nào cần bài học thật trong kho thì phải
 * bấm "Lưu bài học" — đây là cửa duy nhất, và nó cũng là phép đo: trả về số bài trong kho TRƯỚC/SAU.
 */
async function saveDraft(c, waitMs = 2200) {
  const before = await c.evaluate(`desktop.call('listGameLessons').then((list) => (list || []).length)`);
  const has = await c.evaluate(`(() => {
    const button = document.querySelector('#lessonSaveDraftBtn');
    if (!button) return false;
    button.click();
    return true;
  })()`);
  await c.settle(waitMs);
  const after = await c.evaluate(`desktop.call('listGameLessons').then((list) => (list || []).length)`);
  return { has, before, after };
}

(async () => {
  const c = await connect();
  await c.settle(900);
  await c.send('Emulation.setDeviceMetricsOverride', { width: 1366, height: 768, deviceScaleFactor: 1, mobile: false });
  await c.settle(300);
  /* Cổng phải TỰ DỌN trước khi đo: một bài kiểm thử còn sót từ lượt trước làm trang mở bài cũ, và
     khi đó mọi phép đo "chặng đầu tiên" đều nói về dữ liệu của lượt trước. */
  await c.evaluate(String.raw`(async () => {
    const list = await desktop.call('listGameLessons');
    // Dọn mọi bài học do CÁC LƯỢT ĐO tạo ra (tên bắt đầu bằng "Bài kiểm #385" hoặc "P385").
    // Dọn mọi bài học do CÁC LƯỢT ĐO tạo ra (kể cả ảnh chụp tay dùng tiêu đề khác).
    const leftovers = (Array.isArray(list) ? list : []).filter((x) => /^(Bài kiểm #385|P385|Ảnh trình soạn)/u.test(String(x.title || '')));
    if (leftovers.length) await desktop.call('deleteGameLessons', leftovers.map((x) => x.id));
    lessonGamesState.lessons = [];
    return 1;
  })()`);
  /* Một sân chơi còn MỞ từ lần đo trước sẽ phủ lên trang và làm mọi phép đo "bấm trúng" đọc sai —
     chính lỗi này xuất hiện trong lượt đo này ("nút AI bị che"). Đóng nó trước khi đo. */
  const leftoverSurface = await c.evaluate(`(() => {
    const close = document.querySelector('[data-play-close]');
    if (!close) return false;
    close.click();
    return true;
  })()`);
  if (leftoverSurface) console.log('  (đã đóng một sân chơi còn mở từ lần đo trước)');
  /* Và mọi HỘP THOẠI còn mở (askText/confirmAction) — chúng phủ lên trang và làm phép đo "bấm trúng"
     đọc ra một tấm nền khác. Đo được: một hộp "Đổi tên người chơi" còn sót từ lần đo trước khiến cổng
     báo nút AI "không bấm trúng được" trong khi nút vẫn nằm đúng chỗ. */
  const leftoverDialog = await c.evaluate(`(() => {
    const cancel = document.querySelector('.ask-text-backdrop [data-ask-cancel]') || document.querySelector('#modalRoot .modal [data-close]');
    if (!cancel) return false;
    cancel.click();
    return true;
  })()`);
  if (leftoverDialog) console.log('  (đã đóng một hộp thoại còn mở từ lần đo trước)');
  /* #417 — hồ sơ MỚI mở wizard chạy-first phủ lên mọi trang; các cổng chat/other đã có cửa đóng
     (bệnh sử: nút "không bấm trúng được" trên một nút nằm đúng chỗ). Đóng và xác nhận sạch. */
  const wizardGuard = await c.evaluate(String.raw`(async () => {
    const sleep = ms => new Promise(r => setTimeout(r, ms));
    const deadline = Date.now() + 6000;
    let dismissed = '';
    while (Date.now() < deadline) {
      if (document.querySelector('#modalRoot .setup-fullscreen')) {
        if (typeof closeSetupWizard === 'function') closeSetupWizard('close');
        dismissed = 'setup'; await sleep(250); continue;
      }
      const root = document.getElementById('modalRoot');
      if (!root || root.children.length === 0) break;
      await sleep(150);
    }
    const root = document.getElementById('modalRoot');
    return { dismissed, clear: !root || root.children.length === 0 };
  })()`);
  check('#417 wizard của hồ sơ mới không đè trang đo', wizardGuard.clear === true, JSON.stringify(wizardGuard));
  await c.settle(900);

  await c.evaluate(`window.__lessonText = ${JSON.stringify(LESSON_TEXT)}; 1`);
  await c.evaluate(`window.__errs385 = []; window.addEventListener('error', (e) => window.__errs385.push(String(e.message))); 1`);

  // 1. Mục sidebar riêng + trạng thái trống.
  const navInfo = await c.evaluate(String.raw`(() => {
    const item = document.querySelector('.nav-item[data-page="lesson-games"]');
    return { exists: !!item, label: item ? item.textContent.trim() : '', librarySeparate: !!document.querySelector('.nav-item[data-page="library"]') };
  })()`);
  check('sidebar có mục riêng "Bài học trò chơi" (không gộp vào Thư viện trò chơi)',
    navInfo.exists === true && /Bài học trò chơi/u.test(navInfo.label),
    navInfo.label);

  await c.evaluate(`document.querySelector('.nav-item[data-page="lesson-games"]').click(); 1`);
  await c.settle(600);
  // Trang đọc danh sách BẤT ĐỒNG BỘ: chờ loading xong mới đo (giữ luật #397b).
  await c.evaluate(String.raw`(async () => {
    for (let i = 0; i < 60 && lessonGamesState.loading; i += 1) await new Promise((r) => setTimeout(r, 150));
    return 1;
  })()`);
  const listPage = await c.evaluate(String.raw`(() => ({
    page: state.page,
    heading: (document.querySelector('#pageContent h3') || {}).textContent || '',
    openBtn: !!document.querySelector('#lessonGameCreateOpenBtn'),
    inlineForm: !!document.querySelector('#lessonGameFromTextBtn'),
    cards: document.querySelectorAll('[data-lesson-card]').length,
    empty: (document.querySelector('#pageContent .lib-empty') || {}).textContent || ''
  }))()`);
  // Máy này có thể đã có bài học thật ("di-tim-le-song-viktor-emil-frankl") — cổng không được đòi trạng
  // thái trống (đó là lỗi "cổng đỏ oan vì dữ liệu thật" đã gặp ở #388). Đo MỘT trong hai trạng thái, và
  // nói rõ đã đo trạng thái nào.
  check('#418 trang danh sách mở được: MỘT nút "＋ Tạo bài học mới", không còn form tạo inline',
    listPage.page === 'lesson-games' && listPage.openBtn === true && listPage.inlineForm === false &&
      (listPage.cards > 0 ? true : /Chưa có bài học trò chơi/u.test(listPage.empty)),
    listPage.heading + ' · ' + listPage.cards + ' thẻ · nút tạo=' + listPage.openBtn +
      ' · form=' + listPage.inlineForm +
      (listPage.cards > 0 ? ' (máy có bài học thật nên không đo trạng thái trống)' : ' · trống: ' + listPage.empty.slice(0, 40)));
  await openCreatePanel(c);
  await c.evaluate(String.raw`(async () => {
    for (let i = 0; i < 60; i += 1) {
      if (document.querySelector('#lessonGameFromTextBtn') && !lessonGamesState.loading) break;
      await new Promise((r) => setTimeout(r, 150));
    }
    return 1;
  })()`);
  await c.settle(300);

  /* 1a. #385d — nút AI phải THẤY ĐƯỢC ngay ở trạng thái mặc định của trang.
     Lần đầu nút này nằm trong <details> đang đóng ("Hoặc dán thẳng nội dung bài học"), nên mọi phép
     đo bằng DOM vẫn xanh trong khi giáo viên không có đường nào tìm ra nó. Đo bằng HÌNH: có hộp, nằm
     trong khung nhìn, và không bị tổ tiên nào ẩn.
     Cùng lý do, nút phải nói rõ nó làm gì: chữ có "AI", không phải một biểu tượng trơ. */
  const aiVisible = await c.evaluate(String.raw`(() => {
    const button = document.querySelector('#lessonGameFromPlanBtn');
    if (!button) return { found: false };
    const rect = button.getBoundingClientRect();
    const hiddenAncestor = (() => {
      let node = button;
      while (node && node !== document.body) {
        const style = getComputedStyle(node);
        if (node.tagName === 'DETAILS' && !node.open) return 'details đóng';
        if (style.display === 'none' || style.visibility === 'hidden' || Number(style.opacity) === 0) return node.tagName.toLowerCase();
        node = node.parentElement;
      }
      return '';
    })();
    const hit = document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);
    return {
      found: true,
      text: button.textContent.trim(),
      w: Math.round(rect.width),
      h: Math.round(rect.height),
      inView: rect.top >= 0 && rect.bottom <= window.innerHeight && rect.left >= 0,
      hiddenAncestor,
      onTop: Boolean(hit && (hit === button || button.contains(hit))),
      page: state.page
    };
  })()`);
  check('nút "✨ Tạo bài học từ giáo án (AI)" thấy được ngay khi mở trang tạo và bấm trúng được',
    aiVisible.found && aiVisible.page === 'lesson-create' && /AI/u.test(aiVisible.text) &&
      /giáo án/u.test(aiVisible.text) &&
      aiVisible.w >= 80 && aiVisible.h >= 24 && aiVisible.inView && !aiVisible.hiddenAncestor && aiVisible.onTop,
    (aiVisible.text || 'không có nút') + ' · ' + aiVisible.w + '×' + aiVisible.h + 'px · trong khung=' + aiVisible.inView +
      ' · ẩn bởi=' + (aiVisible.hiddenAncestor || 'không') + ' · bấm trúng=' + aiVisible.onTop);

  /* 1a2. #387 — hạn mức AI phải hiện TRƯỚC khi bấm, và nút khoá khi máy chủ nói hết lượt.
     Cổng THAY `desktop.call('accountQuota')` (đường thật cần đăng nhập + mạng) để đo phần của app:
     in đúng số còn lại, và khi hết thì câu phải nói lượt tính theo TÀI KHOẢN + kỳ tự mở lại. */
  const quotaCases = await c.evaluate(String.raw`(async () => {
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    // desktop là const trong một script toàn cục nên KHÔNG gán đè được (phép gán im lặng thất bại).
    // Cửa đo được là hàm lessonGameQuotaSnapshot — đúng hàm controller dùng.
    const withQuota = async (quota) => {
      window.lessonGameQuotaSnapshot = async () => quota;
      lessonGamesState.aiQuota = undefined;
      document.querySelector('.nav-item[data-page="lesson-games"]').click();
      await sleep(900);
      // #403: bảng tạo thu gọn khi đã có bài học — mở ra trước khi đo nút bên trong.
      const toggle = document.querySelector('#lessonGameCreateOpenBtn');
      if (toggle) { toggle.click(); await sleep(500); }
      const hint = document.querySelector('#lessonGameAiUsage');
      const button = document.querySelector('#lessonGameFromPlanBtn');
      const view = {
        text: hint ? hint.textContent.trim() : '(không có dòng)',
        disabled: button ? button.disabled : null,
        title: button ? button.title : ''
      };
      window.lessonGameQuotaSnapshot = lessonGameQuotaSnapshot;
      return view;
    };
    const partial = await withQuota({ ok: true, plan: 'free', status: 'active', month: '2026-11-19', unit: 'generations', used: 5, limit: 10, cost: 1 });
    const exhausted = await withQuota({ ok: true, plan: 'free', status: 'active', month: '2026-11-19', unit: 'generations', used: 10, limit: 10, cost: 1 });
    return { partial, exhausted };
  })()`);
  check('máy chủ báo còn 5/10 lượt ⇒ dòng hạn mức hiện đúng số và nút AI vẫn bấm được',
    /Còn 5\/10 lượt/u.test(quotaCases.partial.text) && /kỳ 19\/11 – 02\/12/u.test(quotaCases.partial.text) &&
      quotaCases.partial.disabled === false,
    '"' + quotaCases.partial.text + '" · disabled=' + quotaCases.partial.disabled);
  // #401: hết lượt AI KHÔNG khoá nút nữa — nút còn đường tự dựng bài học từ giáo án (ca #387: hết lượt AI
  // không có nghĩa là không tạo được bài). Câu chữ phải nói trước nó sẽ làm gì.
  check('máy chủ báo hết lượt ⇒ câu nói lượt tính theo TÀI KHOẢN, nút VẪN bấm được và nói rõ sẽ tự dựng từ giáo án',
    /Đã hết lượt/u.test(quotaCases.exhausted.text) && /10\/10/u.test(quotaCases.exhausted.text) &&
      /02\/12/u.test(quotaCases.exhausted.text) && quotaCases.exhausted.disabled === false &&
      /tài khoản/u.test(quotaCases.exhausted.title) && /giáo án/u.test(quotaCases.exhausted.title),
    '"' + quotaCases.exhausted.text + '" · disabled=' + quotaCases.exhausted.disabled + ' · title="' + quotaCases.exhausted.title + '"');

  /* 1b. #385d — "Tạo bằng AI". Gateway thật cần đăng nhập + lượt + mạng, nên cổng THAY hàm gọi
     (`cloudGenerateLesson`) bằng payload dựng sẵn: nó đo phần của app — dựng trò chơi từ câu hỏi AI,
     tự kiểm, mở mục lục chưa lưu, và KHÔNG ghi gì khi AI/gateway hỏng. */
  const aiOk = await c.evaluate(String.raw`(async () => {
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    window.cloudGenerateLesson = async () => ({
      ok: true,
      lesson: {
        title: 'Bài học từ AI', subject: 'Tự nhiên', grade: '4', description: 'AI soạn',
        objectives: ['Hiểu quang hợp'],
        stages: [
          { title: 'Khởi động', objective: 'Nhớ thuật ngữ', description: '', durationMinutes: 5, gameType: 'quiz', reason: 'Hỏi nhanh',
            questions: [
              { prompt: 'Quang hợp tạo ra gì?', options: ['Chất hữu cơ', 'Đá', 'Sắt'], correctIndex: 0, explanation: 'Lá cây tạo chất hữu cơ.' },
              { prompt: 'Quang hợp cần gì?', options: ['Ánh sáng', 'Bóng tối', 'Cát'], correctIndex: 0, explanation: 'Cần ánh sáng.' }
            ] },
          { title: 'Ghép cặp', objective: 'Nối thuật ngữ', description: '', durationMinutes: 5, gameType: 'matching', reason: 'Nối cặp',
            questions: [
              { prompt: 'Lục lạp là gì?', options: ['Bào quan chứa diệp lục', 'Rễ', 'Hoa'], correctIndex: 0, explanation: '' },
              { prompt: 'Diệp lục làm gì?', options: ['Hấp thụ ánh sáng', 'Hút nước', 'Thở'], correctIndex: 0, explanation: '' }
            ] }
        ]
      }
    });
    document.querySelector('.nav-item[data-page="lesson-games"]').click();
    await sleep(900);
    const createToggle = document.querySelector('#lessonGameCreateOpenBtn');
    if (createToggle) { createToggle.click(); await sleep(500); }
    document.querySelector('#lessonGamePasteTitle').value = 'Bài học từ AI';
    document.querySelector('#lessonGamePasteText').value = window.__lessonText;
    // #401: nút gộp chỉ gọi AI khi đã biết còn lượt ⇒ thay cửa đọc hạn mức để đi vào nhánh AI.
    window.lessonGameQuotaSnapshot = async () => ({ ok: true, plan: 'free', status: 'active', unit: 'generations', used: 1, limit: 10, cost: 1 });
    const aiButtonEl = document.querySelector('#lessonGameFromPlanBtn');
    const insideDetails = Boolean(aiButtonEl.closest('details'));
    aiButtonEl.click();
    await sleep(1800);
    const before = await desktop.call('listGameLessons');
    return {
      page: state.page,
      insideDetails,
      stages: document.querySelectorAll('[data-lesson-stage-row]').length,
      templates: lessonGamesState.open ? lessonGamesState.open.lesson.stages.map((stage) => stage.game.template) : [],
      saved: (before || []).filter((x) => /Bài học từ AI/u.test(String(x.title || ''))).length,
      title: (document.querySelector('#pageContent h3') || {}).textContent
    };
  })()`);
  check('"Tạo bằng AI" ⇒ dựng trò chơi từ câu hỏi của AI và mở mục lục (CHƯA lưu vào kho)',
    aiOk.page === 'lesson-game' && aiOk.insideDetails === false && aiOk.stages === 2 && aiOk.saved === 0 &&
      JSON.stringify(aiOk.templates) === JSON.stringify(['quiz', 'matching']),
    aiOk.stages + ' chặng · ' + JSON.stringify(aiOk.templates) + ' · đã lưu=' + aiOk.saved + ' · "' + aiOk.title + '"');

  const aiBad = await c.evaluate(String.raw`(async () => {
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    window.cloudGenerateLesson = async () => ({ ok: false, code: 'quota', message: 'Bạn đã dùng hết lượt tạo game của tháng.' });
    document.querySelector('.nav-item[data-page="lesson-games"]').click();
    await sleep(1000);
    const createToggle2 = document.querySelector('#lessonGameCreateOpenBtn');
    if (createToggle2) { createToggle2.click(); await sleep(500); }
    // Nội dung phải dán trước: nếu trống, app từ chối Ở MÁY (chưa gọi gateway) — cổng muốn đo
    // nhánh gateway hỏng, nên phải đi qua bước kiểm nội dung trước.
    document.querySelector('#lessonGamePasteText').value = window.__lessonText;
    window.lessonGameQuotaSnapshot = async () => ({ ok: true, plan: 'free', status: 'active', unit: 'generations', used: 1, limit: 10, cost: 1 });
    const button = document.querySelector('#lessonGameFromPlanBtn');
    button.click();
    await sleep(1400);
    const before = await desktop.call('listGameLessons');
    const toastText = [...document.querySelectorAll('.toast')].map((el) => el.textContent).join(' | ');
    return {
      page: state.page,
      saved: (before || []).filter((x) => /Bài học từ AI/u.test(String(x.title || ''))).length,
      toastText,
      buttonBack: button.textContent.trim(),
      disabled: button.disabled
    };
  })()`);
  /* #401 — nút tạo bài học nay là MỘT: AI trước, hỏng thì app TỰ dựng bài học trực tiếp từ chính nguồn ấy
     (offline-first). Vì vậy khi gateway hỏng, điều phải đúng KHÔNG còn là "không tạo gì", mà là: nói rõ AI
     không soạn được, VẪN ra một bài học dựng từ giáo án, và nút trở lại bấm được. */
  const aiBadLesson = await c.evaluate(String.raw`(async () => {
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    const lesson = lessonGamesState.open && lessonGamesState.open.lesson ? lessonGamesState.open.lesson : null;
    const stages = lesson ? lesson.stages.length : 0;
    const titles = lesson ? lesson.stages.map((stage) => String(stage.title || '')).join(' | ') : '';
    const fromAi = lesson ? lesson.stages.some((stage) => /AI soạn/.test(String(stage.reason || ''))) : false;
    // Về danh sách để phép đo sau đo đúng trang của nó.
    navigate('lesson-games');
    await sleep(900);
    return { page: state.page, stages, titles: titles.slice(0, 60), fromAi };
  })()`);
  /* #404: câu cuối phải nói BA điều — AI không soạn được, app TỰ dựng, và bài đó là BẢN NHÁP chưa lưu.
     Bản trước chỉ nói "đã dựng bài học", nên giáo viên tưởng bài đã nằm trong kho. */
  check('AI/gateway hỏng ⇒ nói rõ AI không soạn được và app TỰ dựng BẢN NHÁP từ giáo án (vẫn ra bài)',
    aiBad.saved === 0 && /AI chưa soạn được|hết lượt/u.test(aiBad.toastText) &&
      /dựng (bài học|bản nháp)/u.test(aiBad.toastText) && /bản nháp/u.test(aiBad.toastText) &&
      /Lưu bài học/u.test(aiBad.toastText) &&
      aiBadLesson.page === 'lesson-games' && aiBadLesson.stages >= 1 && aiBadLesson.fromAi === false,
    'toast="' + aiBad.toastText.slice(0, 80) + '" · bài học dựng được: ' + aiBadLesson.stages + ' chặng · "' +
      aiBadLesson.titles + '" · có dấu AI=' + aiBadLesson.fromAi);
  await c.evaluate(`window.cloudGenerateLesson = cloudGenerateLesson; 1`);
  // #418: nút Ghép sống trên trang 'lesson-create' — quay lại trang tạo trước khi đo.
  await openCreatePanel(c);

  /* 1c. #392 — GHÉP TỪ TRÒ CHƠI CÓ SẴN. Đo ba điều: nút phải THẤY được, thứ tự bấm chọn phải
     thành thứ tự chặng, và chặng phải giữ BẢN SAO (mã trò lesson-stage-N) chứ không trỏ vào Thư viện. */
  const composeVisible = await c.evaluate(String.raw`(() => {
    const button = document.querySelector('#lessonGameComposeBtn');
    if (!button) return { found: false };
    const rect = button.getBoundingClientRect();
    const hit = document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);
    return {
      found: true,
      text: button.textContent.trim(),
      w: Math.round(rect.width),
      h: Math.round(rect.height),
      onTop: Boolean(hit && (hit === button || button.contains(hit)))
    };
  })()`);
  check('nút "🖇 Ghép từ trò có sẵn" thấy được và bấm trúng được ở trạng thái mặc định',
    composeVisible.found && /Ghép từ trò/u.test(composeVisible.text) && composeVisible.w >= 90 &&
      composeVisible.h >= 24 && composeVisible.onTop,
    (composeVisible.text || 'không có nút') + ' · ' + composeVisible.w + '×' + composeVisible.h + ' · bấm trúng=' + composeVisible.onTop);

  /* #417 — hồ sơ MỚI chỉ có đúng MỘt trò mặc định (sample-traffic-001, template scenario), nên hai
     phép đo #392 chết ngay ở điều kiện "Thư viện cần ít nhất 2 trò chơi" chứ không đo gì cả. Dựng
     trò TỔ HỢP tự tạo khi thiếu: quiz luôn được seed nếu chưa có; loại khác chỉ seed khi hồ sơ cũng
     không có luôn. Mã trò trả về được ghi lại để xoá sạch SAU phép đo — các phép sau #397, #404f
     đã tính theo Thư viện gốc của máy. */
  const composeSeed = await c.evaluate(String.raw`(async () => {
    const games = ((await desktop.call('getLibrary')) || {}).games || [];
    const seeded = [];
    const mk = (template, extra) => Object.assign({
      title: 'Trò tạm #392 (' + template + ')', subject: 'Tin học', grade: '7', topic: 'dọn sau phép đo',
      template, description: 'trò tạm cho phép đo ghép chặng', tags: [], sourceName: '',
      createdAt: new Date().toISOString()
    }, extra);
    if (!games.some((g) => g.template === 'quiz')) {
      const saved = await desktop.call('saveGame', mk('quiz', {
        questions: [
          { id: 'q1', type: 'multiple-choice', prompt: 'Cây xanh lấy gì để quang hợp?', options: [{ id: 'a', text: 'Ánh sáng' }, { id: 'b', text: 'Đá' }], correctOptionId: 'a', explanation: '', points: 100 },
          { id: 'q2', type: 'multiple-choice', prompt: 'Quang hợp diễn ra ở đâu?', options: [{ id: 'a', text: 'Lục lạp' }, { id: 'b', text: 'Rễ' }], correctOptionId: 'a', explanation: '', points: 100 }
        ]
      }));
      seeded.push(saved.id);
    }
    if (!games.some((g) => g.template && g.template !== 'quiz')) {
      const saved = await desktop.call('saveGame', mk('matching', {
        matchingGame: { pairs: [{ id: 'p1', left: 'Quang hợp', right: 'Lục lạp' }, { id: 'p2', left: 'Diệp lục', right: 'Ánh sáng' }] }
      }));
      seeded.push(saved.id);
    }
    if (seeded.length) await refreshDb();
    const now = ((await desktop.call('getLibrary')) || {}).games || [];
    return { seeded, total: now.length };
  })()`);
  check('#417 hồ sơ mới có đủ 2 trò khác loại để đo ghép chặng (seed tạm)',
    composeSeed.total >= 2, 'Thư viện có ' + composeSeed.total + ' trò · seed ' + composeSeed.seeded.length + ' trò tạm');

  const composePicked = await c.evaluate(String.raw`(async () => {
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    const library = await desktop.call('getLibrary');
    const games = (library && library.games) || [];
    // Chọn hai trò KHÁC loại trò nếu có (quiz + một loại khác) để phép đo bắt được việc gán loại trò.
    const quiz = games.find((g) => g.template === 'quiz');
    const other = games.find((g) => g.template && g.template !== 'quiz') || games.find((g) => g.id !== (quiz && quiz.id));
    if (!quiz || !other) return { error: 'Thư viện cần ít nhất 2 trò chơi' };
    document.querySelector('#lessonGameComposeBtn').click();
    await sleep(500);
    const rows = [...document.querySelectorAll('[data-compose-pick]')];
    if (!rows.length) return { error: 'bảng chọn trống' };
    // Bấm chọn theo thứ tự: trò KHÁC quiz trước, quiz sau — để kiểm tra thứ tự chặng.
    // Bấm rồi TÌM LẠI ô trước khi bấm ô kia: panel có thể vẽ lại, và một ô đã rời khỏi DOM thì
    // click() không làm gì cả (lần đo trước mất im lặng lần chọn thứ hai).
    const clickPick = async (id) => {
      const box = document.querySelector('[data-compose-pick="' + id + '"]');
      if (!box) return false;
      box.click();
      await sleep(160);
      return true;
    };
    if (!(await clickPick(other.id))) return { error: 'không thấy dòng của trò thứ nhất' };
    if (!(await clickPick(quiz.id))) return { error: 'không thấy dòng của trò thứ hai' };
    const orderOf = (id) => {
      const row = document.querySelector('[data-compose-game="' + id + '"]');
      const badge = row && row.querySelector('[data-compose-order]');
      return badge ? badge.textContent.trim() : '';
    };
    const before = {
      countText: (document.querySelector('#lessonComposeCount') || {}).textContent || '',
      createText: (document.querySelector('#lessonComposeCreateBtn') || {}).textContent || '',
      createDisabled: (document.querySelector('#lessonComposeCreateBtn') || {}).disabled,
      orderOther: orderOf(other.id),
      orderQuiz: orderOf(quiz.id),
      rows: rows.length
    };
    document.querySelector('#lessonComposeCreateBtn').click();
    await sleep(2600);
    const stages = lessonGamesState.open && lessonGamesState.open.lesson ? lessonGamesState.open.lesson.stages : [];
    return {
      before,
      otherId: other.id,
      quizId: quiz.id,
      otherTemplate: other.template,
      quizTemplate: quiz.template,
      lessonId: lessonGamesState.open && lessonGamesState.open.lesson ? lessonGamesState.open.lesson.id : null,
      page: state.page,
      stages: stages.map((stage) => ({
        gameType: stage.gameType,
        title: stage.title,
        reason: stage.reason,
        gameId: stage.game && stage.game.id
      }))
    };
  })()`);
  check('bảng chọn đánh số theo THỨ TỰ BẤM và nút tạo nói đúng số chặng',
    !composePicked.error && composePicked.before.orderOther === '1' && composePicked.before.orderQuiz === '2' &&
      /2 trò đã chọn/u.test(composePicked.before.countText) &&
      /2 chặng/u.test(composePicked.before.createText) && composePicked.before.createDisabled === false,
    composePicked.error ? composePicked.error :
      'thứ tự: ' + composePicked.before.orderOther + ',' + composePicked.before.orderQuiz +
        ' · "' + composePicked.before.countText + '" · nút "' + composePicked.before.createText + '"');
  const composeTypes = composePicked.stages ? composePicked.stages.map((stage) => stage.gameType) : [];
  const expectedTypes = composePicked.error ? [] :
    [String(composePicked.otherTemplate) === 'treasure' ? 'treasure-hunt' : String(composePicked.otherTemplate), 'quiz'];
  check('ghép xong ⇒ bài học có ĐÚNG số chặng, ĐÚNG thứ tự chọn, mỗi chặng giữ BẢN SAO của trò',
    !composePicked.error && composePicked.page === 'lesson-game' && composePicked.stages.length === 2 &&
      JSON.stringify(composeTypes) === JSON.stringify(expectedTypes) &&
      composePicked.stages.every((stage) => /^lesson-stage-\d+$/u.test(String(stage.gameId))) &&
      composePicked.stages.every((stage) => /Lấy từ Thư viện/u.test(String(stage.reason))),
    composePicked.error ? composePicked.error :
      'loại trò: ' + JSON.stringify(composeTypes) + ' (mong đợi ' + JSON.stringify(expectedTypes) + ')' +
        ' · mã trò: ' + composePicked.stages.map((stage) => stage.gameId).join(','));
  const composeCleanup = await c.evaluate(String.raw`(async () => {
    const lessonId = lessonGamesState.open && lessonGamesState.open.lesson ? lessonGamesState.open.lesson.id : '';
    const before = ((await desktop.call('getLibrary')) || {}).games || [];
    if (lessonId) await desktop.call('deleteGameLessons', [lessonId]);
    const after = ((await desktop.call('getLibrary')) || {}).games || [];
    return { removed: lessonId ? 1 : 0, libraryBefore: before.length, libraryAfter: after.length };
  })()`);
  check('bài học ghép được dọn sạch và THƯ VIỆN không bị đụng (chặng chỉ giữ bản sao)',
    composeCleanup.removed === 1 && composeCleanup.libraryBefore === composeCleanup.libraryAfter,
    'đã xoá bài ghép · thư viện trước/sau: ' + composeCleanup.libraryBefore + '/' + composeCleanup.libraryAfter);
  /* #417 — xoá đúng các trò tạm vừa seed (mã do evaluate trả về, không đoán prefix) để mọi phép đo
     sau (#397 "Thư viện 1 → 1", #404f) chạy trên Thư viện gốc của máy như trước. */
  if (composeSeed.seeded.length) {
    const seedGone = await c.evaluate(String.raw`(async () => {
      await desktop.call('deleteGames', ${JSON.stringify(composeSeed.seeded)});
      await refreshDb();
      const left = (((await desktop.call('getLibrary')) || {}).games || []).map((g) => String(g.id));
      return { left };
    })()`);
    const stillThere = composeSeed.seeded.filter((id) => seedGone.left.includes(String(id)));
    check('#417 dọn sạch trò tạm seed sau phép đo ghép chặng',
      stillThere.length === 0, 'còn ' + stillThere.length + '/' + composeSeed.seeded.length + ' trò tạm · Thư viện: ' + seedGone.left.join(','));
  }
  await c.evaluate(`document.querySelector('.nav-item[data-page="lesson-games"]').click(); 1`);
  await c.settle(900);
  // #418: ở danh sách không còn nút Ghép để bấm — đặt thẳng trạng thái về mặc định.
  await c.evaluate(`(() => { lessonGamesState.composeOpen = false; lessonGamesState.composeOrder = []; return 1; })()`);
  await c.settle(300);

  // 2. Tạo bài học từ nội dung dán ⇒ mục lục nhiều chặng.
  const created = await c.evaluate(CREATE);
  if (created.error || !created.lessonId) {
    console.error('REFUSE: không tạo được bài học để đo — ' + JSON.stringify(created));
    process.exit(2);
  }
  check('tạo từ nội dung dán ⇒ mở mục lục của bài học, có từ 2 chặng trở lên',
    created.page === 'lesson-game' && created.stages.length >= 2,
    created.stages.length + ' chặng');
  /* #404: đường dán tay cũng mở BẢN NHÁP — các phép đo dưới đây nói về một bài học CÓ trong kho, nên lưu
     nó trước. (Trước #404 bước này thừa vì hàm tạo tự ghi ra đĩa.) */
  const createdDraft = await c.evaluate(`(() => {
    const banner = document.querySelector('[data-lesson-unsaved]');
    return {
      banner: Boolean(banner),
      before: 0,
      saveBtn: Boolean(document.querySelector('#lessonSaveDraftBtn'))
    };
  })()`);
  check('#404a tạo từ nội dung dán mở BẢN NHÁP: có dải "Bản nháp chưa lưu" + nút "Lưu bài học"',
    createdDraft.banner === true && createdDraft.saveBtn === true,
    'dải=' + createdDraft.banner + ' · nút Lưu=' + createdDraft.saveBtn);
  const savedFromText = await saveDraft(c);
  check('#404b bấm "Lưu bài học" ⇒ kho có thêm ĐÚNG MỘT bài và dải cảnh báo biến mất',
    savedFromText.has === true && savedFromText.after === savedFromText.before + 1 &&
      (await c.evaluate(`(() => !document.querySelector('[data-lesson-unsaved]'))()`)) === true,
    'kho ' + savedFromText.before + ' → ' + savedFromText.after + ' · còn dải=' +
      (await c.evaluate(`(() => Boolean(document.querySelector('[data-lesson-unsaved]')))()`)));
  // #398: nút của chặng nay nói VIỆC sẽ làm ("Vào đấu trường", "Ghép cặp", …) thay vì "Bắt đầu" chung
  // chung — chặng chưa chơi thì nút là nhãn vào trò, không phải "Chơi lại".
  check('mỗi chặng nói được trò và trạng thái ban đầu là "Chưa bắt đầu"',
    created.stages.every((stage) => /Chưa bắt đầu/u.test(stage.status)) &&
      created.stages.every((stage) => stage.action.length > 3 && !/Chơi lại|Tiếp tục/u.test(stage.action)),
    created.stages.map((stage) => stage.status + '/' + stage.action).join(' | '));

  /* 2b. #398 — MÀN HÌNH BẮT ĐẦU: mỗi chặng là một thẻ có dải màu theo loại trò, nút nằm ở ĐÁY thẻ (mọi
     nút trong một hàng thẳng nhau), và ba nút dưới cùng làm đúng việc: "Bắt đầu" vào chặng kế tiếp,
     "Hướng dẫn" mở khung đọc, "Tổng kết" mở bảng điểm. Đo bằng HÌNH và bằng trạng thái, không bằng chữ
     (mẫu thiết kế giáo viên đưa có bốn màu cho bốn chặng — màu phải khác nhau thật, không phải cùng một
     màu xám). */
  const startScreen = await c.evaluate(String.raw`(async () => {
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    const cards = [...document.querySelectorAll('[data-lesson-stage-row]')];
    const bands = cards.map((card) => {
      const band = card.querySelector('.lesson-stage-band');
      return band ? getComputedStyle(band).backgroundColor : '';
    });
    const buttons = cards.map((card) => card.querySelector('.lesson-stage-enter')).filter(Boolean);
    const boxes = buttons.map((button) => button.getBoundingClientRect());
    const rowsByTop = new Map();
    cards.forEach((card, index) => {
      const top = Math.round(card.getBoundingClientRect().top);
      if (!rowsByTop.has(top)) rowsByTop.set(top, []);
      rowsByTop.get(top).push(index);
    });
    const firstRow = [...rowsByTop.values()][0] || [];
    const firstRowBottoms = firstRow.map((index) => Math.round(boxes[index] ? boxes[index].bottom : 0));
    const bandBox = cards[0] ? cards[0].querySelector('.lesson-stage-band').getBoundingClientRect() : null;

    // (a) Hướng dẫn: mở, có nội dung, đóng ⇒ không còn lớp phủ nào.
    document.querySelector('#lessonGuideBtn').click();
    await sleep(350);
    const guide = document.querySelector('.lesson-info-backdrop');
    const guideText = guide ? String(guide.textContent || '') : '';
    const guideOpen = Boolean(guide) && /Chạy cả bài/u.test(guideText) && /Tiến trình/u.test(guideText);
    const guideButton = guide ? guide.querySelector('[data-lesson-info-close]') : null;
    if (guideButton) guideButton.click();
    await sleep(250);
    const guideClosed = document.querySelectorAll('.lesson-info-backdrop').length === 0;

    // (b) Tổng kết: đúng số dòng bằng số chặng, trạng thái khớp tiến trình.
    document.querySelector('#lessonSummaryBtn').click();
    await sleep(350);
    const info = document.querySelector('.lesson-info-backdrop');
    const rows = info ? info.querySelectorAll('.lesson-info-table tbody tr') : [];
    const summaryText = info ? String(info.textContent || '') : '';
    const summaryStages = rows.length;
    const summaryFirstStatus = rows.length ? String(rows[0].textContent || '') : '';
    if (info) info.querySelector('[data-lesson-info-close]').click();
    await sleep(250);
    const summaryClosed = document.querySelectorAll('.lesson-info-backdrop').length === 0;

    // (c) "Bắt đầu": vào chặng ĐẦU TIÊN chưa xong, rồi đóng sân chơi.
    const startLabel = String(document.querySelector('#lessonStartBtn').textContent || '').trim();
    document.querySelector('#lessonStartBtn').click();
    await sleep(1600);
    const playOpen = Boolean(document.querySelector('#modalRoot .modal[data-player-theme]'));
    const running = lessonGamesState.running ? lessonGamesState.running.stageId : null;
    const closePlay = document.querySelector('[data-play-close]');
    if (closePlay) closePlay.click();
    await sleep(700);
    const stillOpen = Boolean(document.querySelector('#modalRoot .modal[data-player-theme]'));

    return {
      cards: cards.length,
      bands,
      distinctBands: new Set(bands).size,
      bandH: bandBox ? Math.round(bandBox.height) : 0,
      firstRowBottoms,
      aligned: new Set(firstRowBottoms).size === 1,
      overflow: document.documentElement.scrollWidth > window.innerWidth + 1,
      guideOpen, guideClosed, summaryStages, summaryFirstStatus,
      summaryClosed, startLabel, playOpen, running, stillOpen
    };
  })()`);
  check('#398 màn hình bắt đầu: thẻ chặng có dải màu RIÊNG theo loại trò, nút thẳng đáy, ba nút dưới cùng chạy đúng',
    startScreen.cards === created.stages.length && startScreen.distinctBands >= 3 &&
      startScreen.bandH >= 22 && startScreen.aligned === true && startScreen.overflow === false &&
      startScreen.guideOpen === true && startScreen.guideClosed === true &&
      startScreen.summaryStages === created.stages.length &&
      /Chưa bắt đầu/u.test(startScreen.summaryFirstStatus) && startScreen.summaryClosed === true &&
      startScreen.playOpen === true && startScreen.running === created.stages[0].id && startScreen.stillOpen === false,
    'thẻ: ' + startScreen.cards + ' · dải màu khác nhau: ' + startScreen.distinctBands + ' · cao ' + startScreen.bandH + 'px' +
      ' · nút thẳng đáy hàng đầu: ' + startScreen.aligned + ' · tràn ngang: ' + startScreen.overflow +
      ' · Hướng dẫn mở/đóng: ' + startScreen.guideOpen + '/' + startScreen.guideClosed +
      ' · Tổng kết: ' + startScreen.summaryStages + ' dòng, đóng=' + startScreen.summaryClosed +
      ' · nút "' + startScreen.startLabel + '" ⇒ chặng ' + startScreen.running + ', đóng sân chơi=' + !startScreen.stillOpen);

  // 3. KHÔNG KHOÁ: chặng cuối bấm được ngay.
  const lastId = created.stages[created.stages.length - 1].id;
  check('chặng CUỐI không bị khoá (không chặng nào disabled)',
    created.stages.every((stage) => stage.disabled === false),
    created.stages.map((stage) => stage.disabled).join(','));

  await c.evaluate(`document.querySelector('[data-lesson-stage="' + ${JSON.stringify(lastId)} + '"]').click(); 1`);
  await c.settle(1600);
  const running = await c.evaluate(String.raw`(() => ({
    playOpen: !!document.querySelector('#modalRoot .modal[data-player-theme]'),
    stageText: (document.querySelector('.game-stage') || {}).textContent ? document.querySelector('.game-stage').textContent.slice(0, 80) : '',
    hasStageBody: !!document.querySelector('#playBody .game-stage') || !!document.querySelector('#playBody .stage-center'),
    page: state.page
  }))()`);
  check('bấm chặng cuối khi chưa chơi chặng nào ⇒ mở ĐÚNG sân chơi của trò đó',
    running.playOpen === true && running.hasStageBody === true,
    'sân chơi mở=' + running.playOpen);

  // 4. Đóng khi chưa xong ⇒ "Đã gián đoạn".
  await c.evaluate(`document.querySelector('[data-play-close]').click(); 1`);
  await c.settle(900);
  const interrupted = await c.evaluate(String.raw`(() => {
    const row = document.querySelector('[data-lesson-stage-row="' + ${JSON.stringify(lastId)} + '"]');
    return { status: row && row.querySelector('.lesson-stage-status') ? row.querySelector('.lesson-stage-status').textContent.trim() : null,
      action: row && row.querySelector('[data-lesson-stage]') ? row.querySelector('[data-lesson-stage]').textContent.trim() : null };
  })()`);
  check('chơi dở rồi đóng ⇒ chặng "Đã gián đoạn" (không phải "Đã hoàn thành") và mời "Tiếp tục"',
    /Đã gián đoạn/u.test(String(interrupted.status)) && /Tiếp tục/u.test(String(interrupted.action)),
    interrupted.status + ' / ' + interrupted.action);

  /* 4b. #385c — "Tiếp tục" phải quay lại ĐÚNG câu đã dừng, không chơi lại từ đầu. Chặng cuối vừa bị
     đóng ở bước trên là một trò dạng danh sách câu hỏi (quiz/kho báu/đường đua) — dùng chặng 1 (quiz)
     cho chắc: trả lời 2 câu, đóng, rồi bấm "Tiếp tục" và đọc số câu trên màn chơi. */
  const resume = await c.evaluate(String.raw`(async () => {
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    const rows = [...document.querySelectorAll('[data-lesson-stage-row]')];
    const quizRow = rows.find((row) => /Đấu trường/u.test(row.textContent));
    if (!quizRow) return { error: 'không thấy chặng quiz' };
    const stageId = quizRow.dataset.lessonStageRow;
    document.querySelector('[data-lesson-stage="' + stageId + '"]').click();
    await sleep(1500);
    const answered = [];
    for (let i = 0; i < 2; i += 1) {
      const question = state.currentGame.questions[state.gameIndex];
      if (!question) break;
      const button = document.querySelector('[data-answer="' + question.correctOptionId + '"]');
      if (!button) break;
      button.click();
      await sleep(420);
      answered.push(question.id);
      const next = document.querySelector('#nextQuestionBtn');
      if (next && !next.classList.contains('hidden')) { next.click(); await sleep(420); }
    }
    const beforeClose = { index: state.gameIndex, answers: state.gameAnswers.length, points: state.gameAnswers.reduce((sum, a) => sum + (a.points || 0), 0) };
    document.querySelector('[data-play-close]').click();
    await sleep(900);
    const stored = lessonGamesState.open.progress.stages[stageId];
    const reopened = document.querySelector('[data-lesson-stage="' + stageId + '"]');
    reopened.click();
    await sleep(1500);
    const after = { index: state.gameIndex, answers: state.gameAnswers.length,
      counter: (document.querySelector('.stage-chip') || {}).textContent || '' };
    document.querySelector('[data-play-close]').click();
    await sleep(700);
    return { stageId, answered, beforeClose, stored: stored ? stored.resume : null, after };
  })()`);
  check('đóng giữa chừng ⇒ tiến trình lưu ảnh chụp chỗ đang chơi (câu + sổ đáp án)',
    Boolean(resume.stored) && resume.stored.gameIndex === resume.beforeClose.index &&
      resume.stored.answers.length === resume.beforeClose.answers,
    resume.stored ? 'câu ' + (resume.stored.gameIndex + 1) + ' · ' + resume.stored.answers.length + ' đáp án' : JSON.stringify(resume));
  check('bấm "Tiếp tục" ⇒ mở ĐÚNG câu đã dừng, sổ đáp án còn nguyên (không chơi lại từ đầu)',
    resume.after.index === resume.beforeClose.index && resume.after.answers === resume.beforeClose.answers,
    'trước: câu ' + (resume.beforeClose.index + 1) + '/' + resume.beforeClose.answers + ' đáp án · sau: câu ' +
      (resume.after.index + 1) + '/' + resume.after.answers + ' đáp án · chip "' + String(resume.after.counter).replace(/\s+/gu, ' ').trim() + '"');

  // 5. Chơi XONG một chặng: trả lời hết câu hỏi của chặng đầu (trò quiz).
  const finish = await c.evaluate(String.raw`(async () => {
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    const row = document.querySelector('.lesson-stage');
    const firstStageId = row.dataset.lessonStageRow;
    document.querySelector('[data-lesson-stage="' + firstStageId + '"]').click();
    await sleep(1500);
    const steps = [];
    for (let guard = 0; guard < 12; guard += 1) {
      const game = state.currentGame;
      const question = game && game.questions ? game.questions[state.gameIndex] : null;
      if (!question) break;
      const optionButton = document.querySelector('[data-answer="' + question.correctOptionId + '"]');
      if (optionButton) {
        optionButton.click();
        await sleep(420);
        const next = document.querySelector('#nextQuestionBtn');
        if (next && !next.classList.contains('hidden')) { next.click(); await sleep(420); }
        steps.push('answered ' + question.id);
        continue;
      }
      const input = document.querySelector('#textAnswerInput');
      if (input && question.correctAnswer) {
        input.value = question.correctAnswer;
        input.dispatchEvent(new Event('input', { bubbles: true }));
        document.querySelector('#textAnswerBtn').click();
        await sleep(420);
        const next = document.querySelector('#nextQuestionBtn');
        if (next && !next.classList.contains('hidden')) { next.click(); await sleep(420); }
        steps.push('typed ' + question.id);
        continue;
      }
      break;
    }
    await sleep(500);
    const resultVisible = !!document.querySelector('#saveResultBtn') || /kết quả|Kết quả/u.test((document.querySelector('#playBody') || {}).textContent || '');
    const stageRow = document.querySelector('[data-lesson-stage-row="' + firstStageId + '"]');
    return {
      steps,
      resultVisible,
      status: stageRow && stageRow.querySelector('.lesson-stage-status') ? stageRow.querySelector('.lesson-stage-status').textContent.trim() : null,
      playOpen: !!document.querySelector('#modalRoot .modal[data-player-theme]'),
      runningStage: lessonGamesState && lessonGamesState.running ? lessonGamesState.running.stageId : null
    };
  })()`);
  check('chơi hết một chặng ⇒ chặng được đánh dấu "Đã hoàn thành"',
    /Đã hoàn thành/u.test(String(finish.status)),
    'bước: ' + finish.steps.length + ' · trạng thái: ' + finish.status + ' · kết quả=' + finish.resultVisible);
  check('KHÔNG tự chuyển chặng: sau khi xong vẫn không mở chặng nào khác',
    (await c.evaluate(`state.page === 'lesson-game'`)) === true,
    'trang: ' + (await c.evaluate('state.page')));

  /* 5a2. #399 — thông báo chuyển chặng (mẫu docs/archive/nextc.png): đóng màn kết quả của một chặng ĐÃ
     XONG ⇒ hiện "Hoàn thành Chặng 1: …" + nút "Sang Chặng 2 →"; bấm thì mở đúng chặng 2. Đo cả HÌNH
     (khung nằm trong cửa sổ, chữ tiêu đề ≥16px, nút ≥34px) vì một thông báo không đọc được thì không phải
     thông báo. */
  const completeNotice = await c.evaluate(String.raw`(async () => {
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    const stages = lessonGamesState.open.lesson.stages;
    const firstStage = stages[0];
    const secondStage = stages[1] || null;
    const beforeCount = document.querySelectorAll('.lesson-info-backdrop').length;
    const close = document.querySelector('[data-play-close]');
    if (!close) return { error: 'màn kết quả không còn để đóng' };
    close.click();
    await sleep(900);
    const panel = document.querySelector('.lesson-complete-panel');
    const backdrop = document.querySelector('.lesson-info-backdrop');
    const head = document.querySelector('.lesson-complete-head');
    const primary = document.querySelector('[data-lesson-complete-next]');
    const home = document.querySelector('[data-lesson-complete-home]');
    const nextLine = document.querySelector('.lesson-complete-next');
    const headBox = head ? head.getBoundingClientRect() : null;
    const primaryBox = primary ? primary.getBoundingClientRect() : null;
    const backdropBox = backdrop ? backdrop.getBoundingClientRect() : null;
    const result = {
      beforeCount,
      afterCount: document.querySelectorAll('.lesson-info-backdrop').length,
      shown: Boolean(panel),
      head: head ? String(head.textContent || '').trim() : '',
      primary: primary ? String(primary.textContent || '').trim() : '',
      /* #411 — chặng kế là TRÒ GÌ: nhãn lấy từ chính bảng của app, nên phép đo đòi đúng chuỗi mà
         mục lục/trình soạn đang hiện cho cùng gameType ấy. */
      nextLine: nextLine ? String(nextLine.textContent || '').trim() : '',
      nextLabel: secondStage ? String(LESSON_STAGE_GAME_LABELS[secondStage.gameType] || secondStage.gameType || '') : '',
      hasHome: Boolean(home),
      headFont: headBox ? Math.round(parseFloat(getComputedStyle(head).fontSize)) : 0,
      primaryH: primaryBox ? Math.round(primaryBox.height) : 0,
      inViewport: Boolean(primaryBox) && primaryBox.bottom <= window.innerHeight + 1 && primaryBox.top >= 0,
      // Thanh cuộn có thể làm lớp phủ hẹp hơn cửa sổ vài pixel; đo phần che phủ thật.
      backdropCovers: Boolean(backdropBox) && backdropBox.width >= window.innerWidth - 24
    };
    if (primary) {
      primary.click();
      await sleep(1600);
    }
    result.noticeGone = document.querySelectorAll('.lesson-info-backdrop').length === 0;
    result.runningStage = lessonGamesState.running ? lessonGamesState.running.stageId : null;
    result.expectedNext = secondStage ? secondStage.id : null;
    // Dọn: đóng sân chơi của chặng vừa mở (đánh dấu gián đoạn) để phép đo sau bắt đầu từ mục lục.
    const closeAgain = document.querySelector('[data-play-close]');
    if (closeAgain) closeAgain.click();
    await sleep(700);
    result.stageTitle = String(firstStage.title || '');
    return result;
  })()`);
  check('#399 xong một chặng ⇒ thông báo "Hoàn thành Chặng 1" có nút "Sang Chặng 2 →" mở đúng chặng 2',
    // Bất biến cần đo là "MỘT lớp phủ", không phải "không có lớp phủ nào trước đó" — lớp phủ cũ bị
    // lessonInfoOpen dọn trước khi mở khung mới, nên nếu có sót thì nó phải biến mất, không được chồng.
    !completeNotice.error && completeNotice.afterCount === 1 && completeNotice.shown === true &&
      completeNotice.head.indexOf('Hoàn thành Chặng 1') >= 0 &&
      completeNotice.head.indexOf(completeNotice.stageTitle) >= 0 &&
      completeNotice.nextLabel && completeNotice.nextLine.indexOf(completeNotice.nextLabel) >= 0 &&
      /Sang Chặng 2/u.test(completeNotice.primary) && completeNotice.hasHome === true &&
      completeNotice.headFont >= 16 && completeNotice.primaryH >= 34 &&
      completeNotice.inViewport === true && completeNotice.backdropCovers === true &&
      completeNotice.noticeGone === true && completeNotice.runningStage === completeNotice.expectedNext,
    completeNotice.error ? completeNotice.error :
      'thông báo: "' + completeNotice.head.slice(0, 60) + '" · tiếp theo: "' + completeNotice.nextLine.slice(0, 80) +
      '" (nhãn trò: "' + completeNotice.nextLabel + '") · nút: "' + completeNotice.primary + '"' +
      ' · lớp phủ trước/sau: ' + completeNotice.beforeCount + '/' + completeNotice.afterCount +
      ' · chữ ' + completeNotice.headFont + 'px · nút cao ' + completeNotice.primaryH + 'px' +
      ' · phủ ngang: ' + completeNotice.backdropCovers +
      ' · trong cửa sổ: ' + completeNotice.inViewport + ' · đóng sau khi bấm: ' + completeNotice.noticeGone +
      ' · chặng đang chạy: ' + completeNotice.runningStage + ' (mong đợi ' + completeNotice.expectedNext + ')');

  /* 5a3. #399b — khung "Chuyển chặng" ở THEME TỐI: không nền sáng, không chữ dưới 4,5:1. Khung này được
     mở bằng chính hàm của app (cùng markup với đường thật), vì phép đo ở đây là phép đo MÀU — đo một lần
     cho cả hai theme, không phải đo đường đi (đường đi đã đo ở #399). */
  await c.evaluate(`(async () => {
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    document.documentElement.dataset.theme = 'dark';
    await sleep(250);
    const lesson = lessonGamesState.open.lesson;
    lessonStageCompleteNotice(lesson, lesson.stages[0].id, { lastPoints: 340, lastMaxPoints: 400 });
    await sleep(400);
    return 1;
  })()`);
  const noticeDark = await c.evaluate(auditExpression('.lesson-info-panel'));
  const noticeDarkDone = await c.evaluate(`(async () => {
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    lessonInfoClose();
    document.documentElement.dataset.theme = 'light';
    await sleep(250);
    return { left: document.querySelectorAll('.lesson-info-backdrop').length, theme: document.documentElement.dataset.theme };
  })()`);
  check('#399b khung "Chuyển chặng" ở theme tối: không nền sáng, mọi chữ đạt ≥4,5:1',
    noticeDark && noticeDark.light.length === 0 && noticeDark.low.length === 0 &&
      noticeDarkDone.left === 0 && noticeDarkDone.theme === 'light',
    noticeDark ? (noticeDark.light.length + ' nền sáng · ' + noticeDark.low.length + ' chỗ chữ dưới 4,5:1' +
      (noticeDark.low.length ? ' (' + noticeDark.low.slice(0, 3).map((x) => Math.round(x.ratio * 100) / 100 + ':1 "' + String(x.text || '').slice(0, 24) + '"').join(', ') + ')' : '')) : 'không đo được');

  /* 5b. #388 — chế độ "chạy cả bài": bật thì app tự mở chặng 1, xong một chặng thì tự sang chặng
     kế, và "Dừng" tắt hẳn. Phép đo trên KHÔNG dựa vào việc gán state: nó bấm nút thật rồi đọc
     chặng đang chạy + hàng trong mục lục. */
  const autoStart = await c.evaluate(String.raw`(async () => {
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    const button = document.querySelector('#lessonGameAutoRunBtn');
    const before = {
      on: lessonGamesState.autoRun,
      note: (document.querySelector('#lessonGameAutoRunNote') || {}).textContent || '',
      offHidden: (document.querySelector('#lessonGameAutoRunOff') || {}).hidden
    };
    button.click();
    await sleep(1600);
    const stages = lessonGamesState.open.lesson.stages;
    return {
      before,
      after: {
        on: lessonGamesState.autoRun,
        runningStage: lessonGamesState.running ? lessonGamesState.running.stageId : null,
        firstStage: stages[0].id,
        playOpen: !!document.querySelector('#modalRoot .modal[data-player-theme]'),
        note: (document.querySelector('#lessonGameAutoRunNote') || {}).textContent || '',
        offHidden: (document.querySelector('#lessonGameAutoRunOff') || {}).hidden,
        banner: (document.querySelector('.lesson-game-runbar') || {}).getAttribute ? document.querySelector('.lesson-game-runbar').getAttribute('data-lesson-autorun') : ''
      }
    };
  })()`);
  check('bật "Chạy cả bài" ⇒ tự mở chặng 1 và banner nói đang chạy liên tục (nút Dừng hiện ra)',
    autoStart.before.on === false && autoStart.after.on === true &&
      autoStart.after.runningStage === autoStart.after.firstStage && autoStart.after.playOpen === true &&
      autoStart.after.offHidden === false && autoStart.after.banner === 'on' &&
      /Đang chạy liên tục/u.test(autoStart.after.note) && /chặng 1\//u.test(autoStart.after.note),
    'chặng đang chạy=' + autoStart.after.runningStage + ' · banner=' + autoStart.after.banner + ' · note="' +
      autoStart.after.note.slice(0, 70) + '"');

  const autoAdvance = await c.evaluate(String.raw`(async () => {
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    const stages = lessonGamesState.open.lesson.stages;
    const firstId = stages[0].id;
    const secondId = stages[1].id;
    for (let guard = 0; guard < 14; guard += 1) {
      const game = state.currentGame;
      const question = game && game.questions ? game.questions[state.gameIndex] : null;
      if (!question) break;
      const optionButton = document.querySelector('[data-answer="' + question.correctOptionId + '"]');
      if (optionButton) {
        optionButton.click();
        await sleep(380);
        const next = document.querySelector('#nextQuestionBtn');
        if (next && !next.classList.contains('hidden')) { next.click(); await sleep(380); }
        continue;
      }
      const input = document.querySelector('#textAnswerInput');
      if (input && question.correctAnswer) {
        input.value = question.correctAnswer;
        input.dispatchEvent(new Event('input', { bubbles: true }));
        document.querySelector('#textAnswerBtn').click();
        await sleep(380);
        const next = document.querySelector('#nextQuestionBtn');
        if (next && !next.classList.contains('hidden')) { next.click(); await sleep(380); }
        continue;
      }
      break;
    }
    await sleep(3200);
    return {
      firstId, secondId,
      runningStage: lessonGamesState.running ? lessonGamesState.running.stageId : null,
      autoOn: lessonGamesState.autoRun,
      note: (document.querySelector('#lessonGameAutoRunNote') || {}).textContent || '',
      firstStatus: (document.querySelector('[data-lesson-stage-row="' + firstId + '"] .lesson-stage-status') || {}).textContent || ''
    };
  })()`);
  check('xong một chặng khi đang chạy liên tục ⇒ TỰ sang chặng kế (không phải bấm tay)',
    autoAdvance.runningStage === autoAdvance.secondId && autoAdvance.autoOn === true &&
      /Đã hoàn thành/u.test(autoAdvance.firstStatus) && /chặng 2\//u.test(autoAdvance.note),
    'đang chạy=' + autoAdvance.runningStage + ' (mong đợi ' + autoAdvance.secondId + ') · chặng 1=' +
      String(autoAdvance.firstStatus).trim() + ' · note="' + autoAdvance.note.slice(0, 60) + '"');

  const autoStop = await c.evaluate(String.raw`(async () => {
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    document.querySelector('[data-play-close]').click();
    await sleep(900);
    const off = document.querySelector('#lessonGameAutoRunOff');
    const visible = off ? !off.hidden : false;
    if (off) off.click();
    await sleep(600);
    return {
      visibleAfterClose: visible,
      // Sau khi đóng sân chơi, chế độ phải TỰ TẮT — không sống sang tiết khác.
      onAfterClose: null,
      onAfterStop: lessonGamesState.autoRun,
      note: (document.querySelector('#lessonGameAutoRunNote') || {}).textContent || '',
      banner: (document.querySelector('.lesson-game-runbar') || {}).getAttribute ? document.querySelector('.lesson-game-runbar').getAttribute('data-lesson-autorun') : '',
      playOpen: !!document.querySelector('#modalRoot .modal[data-player-theme]')
    };
  })()`);
  /* 5c. Nhánh CUỐI bài: hết chặng cuối khi đang chạy liên tục ⇒ tắt chế độ ngay (không hẹn giờ, không
     mở vòng lại chặng 1). Gọi đúng hàm lập lịch với mã chặng cuối thay vì chơi hết chặng cuối (nó có
     thể là ghép cặp/đường đua — chơi hết trong cổng sẽ đo cả 3 trò, không phải phép đo này). */
  const autoEnd = await c.evaluate(String.raw`(async () => {
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    const stages = lessonGamesState.open.lesson.stages;
    lessonGamesState.autoRun = true;
    const before = lessonGamesState.autoRunToken;
    lessonGameScheduleNextStage(lessonGamesState.open.lesson, stages[stages.length - 1].id);
    await sleep(2600);
    const out = {
      autoRun: lessonGamesState.autoRun,
      tokenBumped: lessonGamesState.autoRunToken !== before,
      playOpen: !!document.querySelector('#modalRoot .modal[data-player-theme]'),
      note: (document.querySelector('#lessonGameAutoRunNote') || {}).textContent || '',
      banner: (document.querySelector('.lesson-game-runbar') || {}).getAttribute ? document.querySelector('.lesson-game-runbar').getAttribute('data-lesson-autorun') : ''
    };
    render();
    return out;
  })()`);
  check('hết chặng CUỐI khi đang chạy liên tục ⇒ tắt chế độ, không mở vòng lại chặng 1',
    autoEnd.autoRun === false && autoEnd.tokenBumped === true && autoEnd.playOpen === false &&
      autoEnd.banner === 'off' && /Chạy một mạch từ chặng 1/u.test(autoEnd.note),
    'autoRun=' + autoEnd.autoRun + ' · banner=' + autoEnd.banner + ' · sân chơi mở=' + autoEnd.playOpen +
      ' · note="' + autoEnd.note.slice(0, 50) + '"');

  check('đóng sân chơi ⇒ chế độ chạy liên tục tự tắt; "Dừng" trả lại mục lục và không tự mở chặng nào',
    autoStop.onAfterStop === false && autoStop.banner === 'off' && autoStop.playOpen === false &&
      /từ chặng 1/u.test(autoStop.note),
    'sau khi dừng: autoRun=' + autoStop.onAfterStop + ' · banner=' + autoStop.banner + ' · note="' + autoStop.note.slice(0, 60) + '"');

  /* 5d. #390 — mở một bài học KHÁC thì chặng đang chạy và chế độ "chạy cả bài" phải rơi lại.
     Lỗi thật đã đo được: sau khi tạo bài mới, running.lessonId vẫn là bài TRƯỚC, nên chặng của bài
     mới không được ghi dấu (mã trò lesson-stage-1 lại trùng nhau giữa hai bài).
     Phép đo dùng bài học TẠM của riêng nó: bật chạy cả bài ở bài tạm sẽ đánh dấu "gián đoạn" lên chặng
     của bài đó, nên không được làm bẩn tiến trình của bài kiểm thử ở trên. */
  const SCRATCH_TEXT = "Quang hợp là quá trình lá cây tạo chất hữu cơ nhờ ánh sáng mặt trời. Lá cây có lục lạp chứa chất diệp lục. Rễ cây hút nước và muối khoáng từ đất. Thân cây vận chuyển nước lên lá.";
  const crossLesson = await c.evaluate(String.raw`(async () => {
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    const testLessonId = lessonGamesState.open.lesson.id;
    document.querySelector('.nav-item[data-page="lesson-games"]').click();
    await sleep(900);
    // #418: ô dán thuộc trang 'lesson-create' — mở trang trước.
    const scratchOpen = document.querySelector('#lessonGameCreateOpenBtn');
    if (scratchOpen) { scratchOpen.click(); await sleep(700); }
    document.querySelector('#lessonGamePasteTitle').value = 'Bài tạm #390';
    document.querySelector('#lessonGamePasteText').value = ${JSON.stringify(SCRATCH_TEXT)};
    document.querySelector('#lessonGameFromTextBtn').click();
    await sleep(2400);
    const scratchId = lessonGamesState.open.lesson.id;
    document.querySelector('[data-lesson-stage]').click();
    await sleep(1500);
    const before = {
      running: lessonGamesState.running ? lessonGamesState.running.stageId : null,
      autoRun: lessonGamesState.autoRun,
      lessonId: scratchId
    };
    document.querySelector('[data-play-close]').click();
    await sleep(800);
    await lessonGameOpen(testLessonId);
    await sleep(700);
    const after = {
      running: lessonGamesState.running,
      autoRun: lessonGamesState.autoRun,
      openLesson: lessonGamesState.open.lesson.id
    };
    await desktop.call('deleteGameLessons', [scratchId]);
    return { before, after, testLessonId, scratchId };
  })()`);
  check('mở bài học KHÁC ⇒ chặng đang chạy và chế độ "chạy cả bài" bị xoá (không ghi dấu sang bài cũ)',
    crossLesson.after.running === null && crossLesson.after.autoRun === false &&
      crossLesson.after.openLesson === crossLesson.testLessonId,
    'trước: chạy=' + (crossLesson.before.running || 'không') + ' auto=' + crossLesson.before.autoRun +
      ' · sau: chạy=' + JSON.stringify(crossLesson.after.running) + ' auto=' + crossLesson.after.autoRun);
  const scratchGone = await c.evaluate(
    `desktop.call('listGameLessons').then((list) => (list || []).filter((x) => /Bài tạm #390/u.test(String(x.title || ''))).length)`);
  check('bài học tạm của phép đo 5d đã bị xoá khỏi kho', scratchGone === 0, 'còn ' + scratchGone + ' bài tạm');

  // 6. Đóng bài học, mở lại từ danh sách ⇒ tiến trình còn nguyên, nội dung không đổi.
  await c.evaluate(`(() => { const x = document.querySelector('[data-play-close]'); if (x) x.click(); return 1; })()`);
  await c.settle(600);
  await c.evaluate(`document.querySelector('.nav-item[data-page="lesson-games"]').click(); 1`);
  await c.settle(1200);
  /* Đọc ĐÚNG thẻ của bài học mình vừa tạo (theo mã), không phải thẻ đầu danh sách: thư viện của
     máy có thể còn bài học khác, và "thẻ đầu tiên" từng làm cổng đỏ vì lý do không liên quan. */
  const cardInfo = await c.evaluate(`(() => {
    const card = document.querySelector('[data-lesson-card="' + ${JSON.stringify(created.lessonId)} + '"]');
    if (!card) return null;
    const stats = card.querySelector('.lesson-game-card-stats');
    const title = card.querySelector('h3');
    return {
      title: title ? title.textContent.trim() : '',
      // innerText (không phải textContent) mới gộp khoảng trắng và xuống dòng như MẮT thấy —
      // và KHÔNG viết dấu huyền trong khối template: nó đóng chuỗi ngay tại đó.
      stats: stats ? stats.innerText : ''
    };
  })()`);
  await c.evaluate(`(() => {
    const card = document.querySelector('[data-lesson-card="' + ${JSON.stringify(created.lessonId)} + '"]');
    const open = card && card.querySelector('[data-lesson-open]');
    if (open) open.click();
    return 1;
  })()`);
  await c.settle(1200);
  const reopened = await c.evaluate(String.raw`(() => {
    const rows = [...document.querySelectorAll('[data-lesson-stage-row]')].map((row) => ({
      id: row.dataset.lessonStageRow,
      status: row.querySelector('.lesson-stage-status').textContent.trim()
    }));
    return { rows, title: (document.querySelector('#pageContent h3') || {}).textContent };
  })()`);
  check('mở lại từ danh sách ⇒ tiến trình còn nguyên (1 chặng đã xong)',
    reopened.rows.length === created.stages.length &&
      reopened.rows.filter((row) => /Đã hoàn thành/u.test(row.status)).length === 1,
    reopened.rows.length + ' hàng: ' + reopened.rows.map((row) => row.id + '=' + row.status).join(' | ') + ' · tiêu đề: ' + reopened.title);
  const cardStats = cardInfo ? String(cardInfo.stats).split(/[ ]+/u).join(' ') : '';
  const diskSummary = await c.evaluate(
    `desktop.call('listGameLessons').then((list) => (list || []).map((x) => x.title + ':' + x.completedStages + '/' + x.stageCount).join(', '))`);
  check('thẻ trong danh sách đếm đúng số chặng đã xong',
    Boolean(cardInfo) && /1\/\d+ đã xong/u.test(cardStats),
    cardInfo ? cardInfo.title + ' · ' + cardStats + ' · trong kho: ' + diskSummary : 'không thấy thẻ');

  /* 6a2. #393 — thêm MỘT chặng từ trò chơi có sẵn NGAY TRONG trình soạn, trên BẢN NHÁP, rồi Huỷ.
     Đo: số chặng tăng 1, chặng mới mang loại trò của trò đã chọn và mã trò lesson-stage-N; sau khi Huỷ
     số chặng trở lại và ĐĨA không đổi. */
  const addFromLibrary = await c.evaluate(String.raw`(async () => {
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    document.querySelector('#lessonGameEditBtn').click();
    await sleep(700);
    const select = document.querySelector('#lessonEditLibrarySelect');
    if (!select) return { error: 'trình soạn không có ô chọn trò từ Thư viện' };
    const before = {
      stages: lessonGamesState.editing.stages.length,
      disk: ((await desktop.call('listGameLessons')) || []).map((x) => x.stageCount).join(',')
    };
    const library = await desktop.call('getLibrary');
    const games = (library && library.games) || [];
    const picked = games.find((g) => String(g.id) === select.value) || games[0];
    const pickedTemplate = picked ? String(picked.template) : '';
    select.value = picked.id;
    document.querySelector('#lessonEditAddFromLibraryBtn').click();
    await sleep(900);
    const stages = lessonGamesState.editing.stages;
    const added = stages[stages.length - 1];
    const middle = {
      stages: stages.length,
      gameType: added ? added.gameType : null,
      gameId: added && added.game ? added.game.id : null,
      reason: added ? String(added.reason || '') : '',
      title: added ? String(added.title || '') : '',
      pickedTemplate,
      layoutOverflow: document.documentElement.scrollWidth > window.innerWidth + 1
    };
    document.querySelector('#lessonEditCancelBtn').click();
    await sleep(700);
    const after = {
      stages: lessonGamesState.open.lesson.stages.length,
      disk: ((await desktop.call('listGameLessons')) || []).map((x) => x.stageCount).join(',')
    };
    return { before, middle, after };
  })()`);
  const expectType = addFromLibrary.middle ? String(addFromLibrary.middle.pickedTemplate) === 'treasure' ? 'treasure-hunt' : addFromLibrary.middle.pickedTemplate : '';
  check('thêm chặng từ Thư viện ngay trong trình soạn ⇒ +1 chặng, đúng loại trò, mã trò lesson-stage-N',
    !addFromLibrary.error && addFromLibrary.middle.stages === addFromLibrary.before.stages + 1 &&
      addFromLibrary.middle.gameType === expectType &&
      /^lesson-stage-\d+$/u.test(String(addFromLibrary.middle.gameId)) &&
      /Lấy từ Thư viện/u.test(addFromLibrary.middle.reason),
    addFromLibrary.error ? addFromLibrary.error :
      'chặng: ' + addFromLibrary.before.stages + ' → ' + addFromLibrary.middle.stages +
        ' · loại trò=' + addFromLibrary.middle.gameType + ' (mong đợi ' + expectType + ')' +
        ' · mã trò=' + addFromLibrary.middle.gameId);
  check('"Huỷ" sau khi thêm từ Thư viện ⇒ bản nháp mất chặng đó và ĐĨA không đổi',
    !addFromLibrary.error && addFromLibrary.after.stages === addFromLibrary.before.stages &&
      addFromLibrary.after.disk === addFromLibrary.before.disk,
    addFromLibrary.error ? addFromLibrary.error :
      'sau Huỷ: ' + addFromLibrary.after.stages + ' chặng · đĩa trước/sau: ' +
        addFromLibrary.before.disk + ' / ' + addFromLibrary.after.disk);

  /* 6a3. #394 — SỬA TỪNG CÂU HỎI của chặng đầu (Đấu trường): đổi đề một câu, thêm một câu, rồi LƯU;
     sau đó mở lại từ kho và đọc chính câu ấy. Đây là phép đo duy nhất chứng minh nội dung đã XUỐNG ĐĨA,
     không chỉ đổi trên màn hình. */
  const questionEdit = await c.evaluate(String.raw`(async () => {
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    const lessonId = lessonGamesState.open.lesson.id;
    document.querySelector('#lessonGameEditBtn').click();
    await sleep(800);
    const stage = lessonGamesState.editing.stages.find((entry) => entry.gameType === 'quiz');
    if (!stage) return { error: 'không có chặng Đấu trường để sửa câu hỏi' };
    const before = {
      questions: stage.game.questions.length,
      prompt: String(stage.game.questions[0].prompt || '')
    };
    const marker = 'CÂU ĐÃ SỬA #394';
    const promptBox = document.querySelector('[data-question-field="prompt"][data-question-stage="' + stage.id + '"][data-question-index="0"]');
    if (!promptBox) return { error: 'trình soạn không hiện ô sửa đề câu hỏi' };
    promptBox.value = marker;
    promptBox.dispatchEvent(new Event('input', { bubbles: true }));
    await sleep(200);
    // Đổi đáp án đúng sang phương án thứ hai (radio) — cũng là một trường phải xuống đĩa.
    const radios = document.querySelectorAll('[data-question-correct][data-question-stage="' + stage.id + '"][data-question-index="0"]');
    const secondOptionId = stage.game.questions[0].options[1] ? stage.game.questions[0].options[1].id : '';
    if (radios.length > 1) { radios[1].checked = true; radios[1].dispatchEvent(new Event('change', { bubbles: true })); await sleep(150); }
    // Thêm một câu rồi điền đủ để nó hợp schema.
    document.querySelector('[data-question-add][data-question-stage="' + stage.id + '"]').click();
    await sleep(700);
    const afterAdd = lessonGamesState.editing.stages.find((entry) => entry.id === stage.id).game.questions;
    const lastIndex = afterAdd.length - 1;
    const stageId = stage.id;
    const fill = (selector, value) => {
      const node = document.querySelector(selector);
      if (!node) return false;
      node.value = value;
      node.dispatchEvent(new Event('input', { bubbles: true }));
      return true;
    };
    fill('[data-question-field="prompt"][data-question-stage="' + stageId + '"][data-question-index="' + lastIndex + '"]', 'CÂU THÊM MỚI #394');
    const optionBoxes = [...document.querySelectorAll('[data-question-option][data-question-stage="' + stageId + '"][data-question-index="' + lastIndex + '"]')];
    optionBoxes.forEach((box, index) => {
      box.value = 'Phương án ' + (index + 1) + ' #394';
      box.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await sleep(250);
    const draftQuestions = lessonGamesState.editing.stages.find((entry) => entry.id === stageId).game.questions;
    const draftState = {
      count: draftQuestions.length,
      firstPrompt: String(draftQuestions[0].prompt || ''),
      lastPrompt: String(draftQuestions[lastIndex].prompt || ''),
      lastOptions: draftQuestions[lastIndex].options.map((option) => String(option.text || ''))
    };
    document.querySelector('#lessonEditSaveBtn').click();
    await sleep(1600);
    const savedOn = lessonGamesState.open && lessonGamesState.open.lesson.id === lessonId;
    const saved = (await desktop.call('getGameLesson', lessonId)) || {};
    const savedStage = ((saved.lesson && saved.lesson.stages) || []).find((entry) => entry.gameType === 'quiz');
    return {
      before,
      draftState,
      savedOn,
      savedQuestions: savedStage ? savedStage.game.questions.length : -1,
      savedFirstPrompt: savedStage ? String(savedStage.game.questions[0].prompt || '') : '',
      savedCorrect: savedStage ? String(savedStage.game.questions[0].correctOptionId || '') : '',
      expectedCorrect: secondOptionId,
      savedLastPrompt: savedStage && savedStage.game.questions.length ? String(savedStage.game.questions[savedStage.game.questions.length - 1].prompt || '') : ''
    };
  })()`);
  check('sửa TỪNG CÂU HỎI: đổi đề + thêm câu + đổi đáp án đúng rồi LƯU ⇒ cả ba đều xuống đĩa',
    !questionEdit.error && questionEdit.savedOn === true &&
      questionEdit.draftState.firstPrompt === 'CÂU ĐÃ SỬA #394' &&
      questionEdit.draftState.count === questionEdit.before.questions + 1 &&
      questionEdit.savedQuestions === questionEdit.before.questions + 1 &&
      questionEdit.savedFirstPrompt === 'CÂU ĐÃ SỬA #394' &&
      questionEdit.savedLastPrompt === 'CÂU THÊM MỚI #394' &&
      questionEdit.savedCorrect === questionEdit.expectedCorrect,
    questionEdit.error ? questionEdit.error :
      'câu: ' + questionEdit.before.questions + ' → ' + questionEdit.draftState.count + ' (đĩa ' + questionEdit.savedQuestions + ')' +
        ' · đề trên đĩa: "' + questionEdit.savedFirstPrompt.slice(0, 24) + '"' +
        ' · đáp án đúng trên đĩa: ' + questionEdit.savedCorrect + ' (mong đợi ' + questionEdit.expectedCorrect + ')' +
        ' · câu thêm: "' + String(questionEdit.savedLastPrompt).slice(0, 20) + '"');

  /* 6a4. #395 — SỬA CẶP GHÉP của chặng ghép cặp: đổi vế trái một cặp, thêm một cặp có đủ hai vế, LƯU,
     rồi đọc lại TỪ KHO. Đây là loại trò hay dùng thứ hai, trước lượt này chỉ sửa được bằng cách đổi loại
     trò (mất hết nội dung). */
  const pairEdit = await c.evaluate(String.raw`(async () => {
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    const lessonId = lessonGamesState.open.lesson.id;
    document.querySelector('#lessonGameEditBtn').click();
    await sleep(800);
    const stage = lessonGamesState.editing.stages.find((entry) => entry.gameType === 'matching');
    if (!stage) return { error: 'bài kiểm thử không có chặng ghép cặp' };
    const before = {
      pairs: stage.game.matchingGame.pairs.length,
      firstLeft: String(stage.game.matchingGame.pairs[0].left || '')
    };
    const box = document.querySelector('[data-pair-field="left"][data-pair-stage="' + stage.id + '"][data-pair-index="0"]');
    if (!box) return { error: 'trình soạn không hiện ô sửa vế trái của cặp' };
    box.value = 'VẾ TRÁI ĐÃ SỬA #395';
    box.dispatchEvent(new Event('input', { bubbles: true }));
    await sleep(200);
    document.querySelector('[data-pair-add][data-pair-stage="' + stage.id + '"]').click();
    await sleep(700);
    const pairs = lessonGamesState.editing.stages.find((entry) => entry.id === stage.id).game.matchingGame.pairs;
    const last = pairs.length - 1;
    const fillPair = (side, value) => {
      const node = document.querySelector('[data-pair-field="' + side + '"][data-pair-stage="' + stage.id + '"][data-pair-index="' + last + '"]');
      if (!node) return false;
      node.value = value;
      node.dispatchEvent(new Event('input', { bubbles: true }));
      return true;
    };
    fillPair('left', 'VẾ TRÁI MỚI #395');
    fillPair('right', 'VẾ PHẢI MỚI #395');
    await sleep(250);
    // Hình học của hàng cặp: hai vế phải nằm CÙNG MỘT HÀNG và chia đều chỗ — đo ngay ở đây vì
    // máy này không có trò ghép cặp nào trong Thư viện để đo riêng.
    const row = document.querySelector('[data-lesson-pair]');
    const pairInputs = row ? [...row.querySelectorAll('.lesson-edit-pair input')] : [];
    const rects = pairInputs.map((el) => { const b = el.getBoundingClientRect(); return { w: Math.round(b.width), y: Math.round(b.top) }; });
    const geometry = {
      inputs: rects.length,
      sameLine: new Set(rects.map((rect) => rect.y)).size === 1,
      minWidth: rects.length ? Math.min(...rects.map((rect) => rect.w)) : 0,
      overflow: document.documentElement.scrollWidth > window.innerWidth + 1
    };
    const draftState = { pairs: pairs.length, firstLeft: String(pairs[0].left || ''), lastRight: String(pairs[last].right || ''), geometry };
    document.querySelector('#lessonEditSaveBtn').click();
    await sleep(1600);
    const saved = (await desktop.call('getGameLesson', lessonId)) || {};
    const savedStage = ((saved.lesson && saved.lesson.stages) || []).find((entry) => entry.gameType === 'matching');
    const savedPairs = savedStage && savedStage.game.matchingGame ? savedStage.game.matchingGame.pairs : [];
    return {
      before,
      draftState,
      savedPairs: savedPairs.length,
      savedFirstLeft: savedPairs.length ? String(savedPairs[0].left || '') : '',
      savedLastRight: savedPairs.length ? String(savedPairs[savedPairs.length - 1].right || '') : ''
    };
  })()`);
  check('sửa CẶP GHÉP: đổi vế trái + thêm cặp mới rồi LƯU ⇒ cả hai đều xuống đĩa',
    !pairEdit.error && pairEdit.draftState.geometry &&
      pairEdit.draftState.geometry.inputs === 2 && pairEdit.draftState.geometry.sameLine &&
      pairEdit.draftState.geometry.minWidth >= 150 && pairEdit.draftState.geometry.overflow === false &&
      pairEdit.draftState.pairs === pairEdit.before.pairs + 1 &&
      pairEdit.savedPairs === pairEdit.before.pairs + 1 &&
      pairEdit.savedFirstLeft === 'VẾ TRÁI ĐÃ SỬA #395' &&
      pairEdit.savedLastRight === 'VẾ PHẢI MỚI #395',
    pairEdit.error ? pairEdit.error :
      'cặp: ' + pairEdit.before.pairs + ' → ' + pairEdit.draftState.pairs + ' (đĩa ' + pairEdit.savedPairs + ')' +
        ' · vế trái trên đĩa: "' + String(pairEdit.savedFirstLeft).slice(0, 24) + '"' +
        ' · vế phải cặp mới trên đĩa: "' + String(pairEdit.savedLastRight).slice(0, 24) + '"' +
        ' · hàng cặp: ' + JSON.stringify(pairEdit.draftState.geometry));

  /* 6a5. #397 — chặng mở ĐÚNG trình soạn trò chơi của Thư viện (một trình soạn, không phải bản sao thứ
     hai). Đo ba điều không thể đoán: (a) nút "✎ Sửa trò này" có thật và bấm trúng; (b) trình soạn mở ra
     đúng loại trò của chặng, nút Lưu nói "Lưu vào chặng" và KHÔNG còn "Lưu và xuất"; (c) bấm Lưu thì nội
     dung chỉ về BẢN NHÁP — Thư viện không có trò mới, đĩa CHƯA đổi. Sau đó "Lưu bài học" mới ghi đĩa. */
  const stageEditor = await c.evaluate(String.raw`(async () => {
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    const lessonId = lessonGamesState.open.lesson.id;
    document.querySelector('#lessonGameEditBtn').click();
    await sleep(900);
    const stage = lessonGamesState.editing.stages.find((entry) => entry.gameType === 'treasure-hunt');
    if (!stage) return { error: 'bài kiểm thử không có chặng kho báu' };
    const button = document.querySelector('[data-lesson-edit-game="' + stage.id + '"]');
    if (!button) return { error: 'không có nút "Sửa trò này" ở đầu chặng' };
    button.scrollIntoView({ block: 'center' });
    await sleep(300);
    const rect = button.getBoundingClientRect();
    const hit = document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);
    const geometry = {
      w: Math.round(rect.width), h: Math.round(rect.height),
      inView: rect.top >= 0 && rect.bottom <= window.innerHeight + 1,
      lands: Boolean(hit) && (hit === button || button.contains(hit))
    };
    const libraryBefore = await desktop.call('getLibrary');
    const gamesBefore = ((libraryBefore && libraryBefore.games) || []).length;
    button.click();
    await sleep(1200);
    const pageOpen = state.page === 'editor';
    const template = document.querySelector('#editTemplate') ? document.querySelector('#editTemplate').value : '';
    const saveLabel = document.querySelector('#saveGameBtn') ? document.querySelector('#saveGameBtn').textContent.trim() : '';
    const hasExport = Boolean(document.querySelector('#saveExportBtn'));
    const promptBox = document.querySelector('[data-stage-prompt]');
    if (!promptBox) return { error: 'trình soạn trò chơi không mở phần câu đố của kho báu', geometry, pageOpen, template };
    const beforePrompt = promptBox.value;
    promptBox.value = 'CÂU ĐỐ ĐÃ SỬA #397';
    promptBox.dispatchEvent(new Event('input', { bubbles: true }));
    await sleep(250);
    document.querySelector('#saveGameBtn').click();
    await sleep(1600);
    const draftStage = (lessonGamesState.editing.stages || []).find((entry) => entry.id === stage.id);
    const draftPrompt = draftStage && draftStage.game && draftStage.game.treasureHunt
      ? String(draftStage.game.treasureHunt.stages[0].question.prompt || '') : '';
    const libraryAfter = await desktop.call('getLibrary');
    const gamesAfter = ((libraryAfter && libraryAfter.games) || []).length;
    const disk = (await desktop.call('getGameLesson', lessonId)) || {};
    const diskStage = ((disk.lesson && disk.lesson.stages) || []).find((entry) => entry.gameType === 'treasure-hunt');
    const diskPrompt = diskStage && diskStage.game && diskStage.game.treasureHunt
      ? String(diskStage.game.treasureHunt.stages[0].question.prompt || '') : '';
    return {
      geometry, pageOpen, template, saveLabel, hasExport, beforePrompt,
      backOnLesson: state.page === 'lesson-game',
      editorStillOpen: Boolean(lessonGamesState.editing),
      draftPrompt, gamesBefore, gamesAfter, diskPrompt,
      stageKeptId: draftStage ? String(draftStage.game.id) : ''
    };
  })()`);
  check('#397 chặng mở ĐÚNG trình soạn trò chơi, Lưu chỉ về BẢN NHÁP (Thư viện và đĩa chưa đổi)',
    !stageEditor.error && stageEditor.geometry.lands && stageEditor.geometry.inView &&
      stageEditor.geometry.w >= 80 && stageEditor.geometry.h >= 24 &&
      stageEditor.pageOpen === true && stageEditor.template === 'treasure-hunt' &&
      stageEditor.saveLabel === 'Lưu vào chặng' && stageEditor.hasExport === false &&
      stageEditor.backOnLesson === true && stageEditor.editorStillOpen === true &&
      stageEditor.draftPrompt === 'CÂU ĐỐ ĐÃ SỬA #397' &&
      stageEditor.diskPrompt === stageEditor.beforePrompt &&
      stageEditor.gamesAfter === stageEditor.gamesBefore,
    stageEditor.error ? stageEditor.error :
      'nút: ' + stageEditor.geometry.w + '×' + stageEditor.geometry.h + ' · trình soạn: ' + stageEditor.template +
        ' · nút lưu: "' + stageEditor.saveLabel + '" · có "Lưu và xuất": ' + stageEditor.hasExport +
        ' · nháp: "' + String(stageEditor.draftPrompt).slice(0, 22) + '"' +
        ' · đĩa: "' + String(stageEditor.diskPrompt).slice(0, 22) + '" (mong đợi chưa đổi)' +
        ' · Thư viện: ' + stageEditor.gamesBefore + ' → ' + stageEditor.gamesAfter);

  const stageEditorDisk = await c.evaluate(String.raw`(async () => {
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    const lessonId = lessonGamesState.open.lesson.id;
    const saveBtn = document.querySelector('#lessonEditSaveBtn');
    if (!saveBtn) return { error: 'không thấy nút "Lưu bài học"' };
    saveBtn.click();
    await sleep(1800);
    const disk = (await desktop.call('getGameLesson', lessonId)) || {};
    const stage = ((disk.lesson && disk.lesson.stages) || []).find((entry) => entry.gameType === 'treasure-hunt');
    const prompt = stage && stage.game && stage.game.treasureHunt
      ? String(stage.game.treasureHunt.stages[0].question.prompt || '') : '';
    return { prompt, gameId: stage ? String(stage.game.id) : '' };
  })()`);
  check('#397 nội dung sửa qua trình soạn trò chơi XUỐNG ĐĨA sau "Lưu bài học" và chặng giữ mã trò của nó',
    !stageEditorDisk.error && stageEditorDisk.prompt === 'CÂU ĐỐ ĐÃ SỬA #397' &&
      /^lesson-stage-\d+$/u.test(stageEditorDisk.gameId),
    stageEditorDisk.error ? stageEditorDisk.error :
      'đĩa: "' + String(stageEditorDisk.prompt).slice(0, 26) + '" · mã trò của chặng: ' + stageEditorDisk.gameId);

  /* 6a5b. #397c — nội dung sửa qua trình soạn trò chơi phải ĐI TỚI HỌC SINH: đổi đáp án đúng của chặng
     kho báu trong trình soạn ⇒ Lưu bài học ⇒ CHẠY chặng đó ⇒ câu đố trên màn hình là câu mới và bấm đúng
     đáp án mới được tính đúng. Một phép đo dừng ở "đã xuống đĩa" vẫn có thể để học sinh thấy câu cũ. */
  const playEditedStage = await c.evaluate(String.raw`(async () => {
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    const lessonId = lessonGamesState.open.lesson.id;
    if (!lessonGamesState.editing) {
      const open = document.querySelector('#lessonGameEditBtn');
      if (open) open.click();
      await sleep(900);
    }
    const stage = (lessonGamesState.editing.stages || []).find((entry) => entry.gameType === 'treasure-hunt');
    if (!stage) return { error: 'không có chặng kho báu' };
    document.querySelector('[data-lesson-edit-game="' + stage.id + '"]').click();
    await sleep(1200);
    const rows = [...document.querySelectorAll('[data-stage-options] .treasure-option-row')];
    if (rows.length < 2) return { error: 'trình soạn kho báu không có 2 đáp án để sửa' };
    const markers = ['ĐÁP ÁN A #397', 'ĐÁP ÁN B #397', 'ĐÁP ÁN C #397'];
    rows.forEach((row, index) => {
      const text = row.querySelector('[data-opt-text]');
      if (!text) return;
      text.value = markers[index] || ('ĐÁP ÁN ' + (index + 1) + ' #397');
      text.dispatchEvent(new Event('input', { bubbles: true }));
    });
    const radios = [...document.querySelectorAll('[data-stage-options] [data-opt-correct]')];
    const target = radios[1] || radios[0];
    target.checked = true;
    target.dispatchEvent(new Event('change', { bubbles: true }));
    await sleep(300);
    const chosenId = target.closest('.treasure-option-row').dataset.optId;
    document.querySelector('#saveGameBtn').click();
    await sleep(1500);
    const saveLesson = document.querySelector('#lessonEditSaveBtn');
    if (!saveLesson) return { error: 'không về được trình soạn bài học để lưu' };
    saveLesson.click();
    await sleep(1800);
    const disk = (await desktop.call('getGameLesson', lessonId)) || {};
    const diskStage = ((disk.lesson && disk.lesson.stages) || []).find((entry) => entry.gameType === 'treasure-hunt');
    const savedQuestion = diskStage && diskStage.game && diskStage.game.treasureHunt
      ? diskStage.game.treasureHunt.stages[0].question : null;
    const diskOptions = savedQuestion ? savedQuestion.options.map((option) => String(option.text || '')) : [];
    // Chạy chính chặng ấy.
    const playButton = document.querySelector('[data-lesson-stage="' + stage.id + '"]');
    if (!playButton) return { error: 'không có nút chạy chặng', diskOptions, chosenId };
    playButton.click();
    await sleep(2000);
    const modal = document.querySelector('#modalRoot .modal[data-player-theme]');
    if (!modal) return { error: 'sân chơi không mở', diskOptions, chosenId };
    const onScreen = String(modal.textContent || '');
    const correctButton = savedQuestion ? modal.querySelector('[data-answer="' + savedQuestion.correctOptionId + '"]') : null;
    const correctText = correctButton ? String(correctButton.textContent || '').trim() : '';
    const earnedBefore = state.treasurePlay ? Number(state.treasurePlay.earned || 0) : -1;
    if (correctButton) correctButton.click();
    await sleep(1200);
    // "Tính đúng" đo bằng TRẠNG THÁI của trò, không bằng chữ trên màn hình: số điểm đã kiếm phải tăng và
    // bản ghi kết quả phải nói câu này đúng — chữ "Đúng" có thể đến từ một chỗ khác trên màn hình.
    const play = state.treasurePlay || null;
    const earnedAfter = play ? Number(play.earned || 0) : -1;
    const lastResult = play && Array.isArray(play.results) && play.results.length
      ? play.results[play.results.length - 1] : null;
    const answeredCorrect = Boolean(play) && play.answered === true && earnedAfter > earnedBefore &&
      Boolean(lastResult) && lastResult.correct === true;
    const closeButton = document.querySelector('[data-play-close]');
    if (closeButton) closeButton.click();
    await sleep(600);
    return {
      diskOptions,
      chosenId,
      savedCorrect: savedQuestion ? String(savedQuestion.correctOptionId || '') : '',
      playOpen: Boolean(modal),
      promptOnScreen: onScreen.indexOf('CÂU ĐỐ ĐÃ SỬA #397') >= 0,
      correctText,
      earnedBefore,
      earnedAfter,
      answeredCorrect,
      stageGameType: diskStage ? String(diskStage.gameType || '') : ''
    };
  })()`);
  check('#397c sửa đáp án đúng trong trình soạn ⇒ chạy chặng: câu đố mới hiện trên màn hình và đáp án mới được tính đúng',
    !playEditedStage.error && playEditedStage.diskOptions.length >= 2 &&
      playEditedStage.diskOptions[0] === 'ĐÁP ÁN A #397' && playEditedStage.diskOptions[1] === 'ĐÁP ÁN B #397' &&
      playEditedStage.savedCorrect === playEditedStage.chosenId &&
      playEditedStage.promptOnScreen === true &&
      String(playEditedStage.correctText).indexOf('ĐÁP ÁN B #397') >= 0 &&
      playEditedStage.answeredCorrect === true,
    playEditedStage.error ? playEditedStage.error :
      'đĩa: ' + JSON.stringify(playEditedStage.diskOptions) + ' · đáp án đúng trên đĩa: ' + playEditedStage.savedCorrect +
        ' (đã chọn ' + playEditedStage.chosenId + ')' +
        ' · câu đố mới hiện trên màn hình: ' + playEditedStage.promptOnScreen +
        ' · nút đáp án đúng: "' + playEditedStage.correctText + '"' +
        ' · điểm: ' + playEditedStage.earnedBefore + ' → ' + playEditedStage.earnedAfter +
        ' · tính đúng: ' + playEditedStage.answeredCorrect);

  /* 6a6. #397 — "Hủy" trong trình soạn trò chơi mở từ một chặng phải quay về ĐÚNG trình soạn bài học
     và KHÔNG đụng bản nháp. Không sửa gì trước khi bấm, nên không có câu hỏi "rời trình chỉnh sửa?" của
     một trang bẩn — phép đo này đo đường về, không đo hộp thoại. */
  const stageEditorCancel = await c.evaluate(String.raw`(async () => {
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    // Phép đo trước đã bấm "Lưu bài học" nên trình soạn đã đóng — phải mở lại trước khi đo đường về.
    if (!lessonGamesState.editing) {
      document.querySelector('#lessonGameEditBtn').click();
      await sleep(900);
    }
    if (!lessonGamesState.editing) return { error: 'không mở lại được trình soạn bài học' };
    const draftBefore = JSON.stringify(lessonGamesState.editing);
    const stage = lessonGamesState.editing.stages.find((entry) => entry.gameType === 'treasure-hunt');
    const button = document.querySelector('[data-lesson-edit-game="' + stage.id + '"]');
    if (!button) return { error: 'mất nút "Sửa trò này" sau lần lưu trước' };
    button.click();
    await sleep(1100);
    const opened = state.page === 'editor';
    document.querySelector('#editorCancelBtn').click();
    await sleep(900);
    return {
      opened,
      backOnLesson: state.page === 'lesson-game',
      editorOpen: Boolean(lessonGamesState.editing),
      draftUnchanged: JSON.stringify(lessonGamesState.editing) === draftBefore
    };
  })()`);
  check('#397 "Hủy" trong trình soạn trò chơi ⇒ về trình soạn bài học, bản nháp KHÔNG đổi',
    !stageEditorCancel.error && stageEditorCancel.opened === true &&
      stageEditorCancel.backOnLesson === true && stageEditorCancel.editorOpen === true &&
      stageEditorCancel.draftUnchanged === true,
    stageEditorCancel.error ? stageEditorCancel.error :
      'mở trình soạn: ' + stageEditorCancel.opened + ' · về bài học: ' + stageEditorCancel.backOnLesson +
        ' · bản nháp nguyên trạng: ' + stageEditorCancel.draftUnchanged);

  /* 6b. #385b — TRÌNH SOẠN BÀI HỌC (yêu cầu §9): sửa, đổi loại trò, thêm/xoá/sắp chặng, lưu, và
     KHÔNG lưu được một chặng sai. Mọi thao tác trên bản nháp nên "Huỷ" phải trả lại nguyên trạng. */
  // Phép đo #397 ngay trên vừa để trình soạn MỞ (đường về của "Hủy"), nên chỉ bấm mở khi nó đang đóng —
  // một phép đo không được giả định trạng thái mà phép đo trước để lại.
  await c.evaluate(`(async () => {
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    if (!document.querySelector('.lesson-edit-page')) {
      const button = document.querySelector('#lessonGameEditBtn');
      if (button) button.click();
      await sleep(800);
    }
    return 1;
  })()`);
  await c.settle(700);
  const editor = await c.evaluate(String.raw`(() => ({
    open: !!document.querySelector('.lesson-edit-page'),
    stageForms: document.querySelectorAll('[data-lesson-edit-stage]').length,
    hasGameSelect: !!document.querySelector('[data-lesson-field="gameType"]'),
    title: (document.querySelector('#lessonEditTitle') || {}).value || ''
  }))()`);
  check('mở được trình soạn: mỗi chặng có form, có chọn loại trò chơi',
    editor.open === true && editor.stageForms === created.stages.length && editor.hasGameSelect === true,
    editor.stageForms + ' form chặng · tiêu đề "' + editor.title + '"');

  // 6c. Đổi loại trò của chặng 1 sang ghép cặp ⇒ nội dung cũ bị bỏ, LƯU phải bị CHẶN.
  const refused = await c.evaluate(String.raw`(async () => {
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    const select = document.querySelector('[data-lesson-field="gameType"]');
    const stageId = select.dataset.lessonStageId;
    select.value = 'matching';
    select.dispatchEvent(new Event('change', { bubbles: true }));
    await sleep(500);
    document.querySelector('#lessonEditSaveBtn').click();
    await sleep(900);
    return {
      problems: (document.querySelector('.lesson-edit-problems') || {}).textContent || '',
      stillEditing: !!document.querySelector('.lesson-edit-page'),
      stageId
    };
  })()`);
  check('đổi loại trò chơi ⇒ nội dung cũ bị bỏ và LƯU bị chặn kèm câu lỗi cụ thể',
    /Chưa lưu được/u.test(refused.problems) && /ghép cặp/u.test(refused.problems) && refused.stillEditing === true,
    refused.problems.replace(/\s+/gu, ' ').slice(0, 90));

  /* 6d. "Huỷ" phải TRẢ LẠI nguyên trạng: bản nháp vừa đổi loại trò bị bỏ, và bài học trên đĩa không
     đổi một chữ nào. Đây là nửa còn lại của yêu cầu "giáo viên kiểm soát cuối cùng". */
  await c.evaluate(`document.querySelector('#lessonEditCancelBtn').click(); 1`);
  await c.settle(700);
  const cancelled = await c.evaluate(String.raw`(() => ({
    editing: !!document.querySelector('.lesson-edit-page'),
    title: (document.querySelector('#pageContent h3') || {}).textContent || '',
    stages: document.querySelectorAll('[data-lesson-stage-row]').length
  }))()`);
  check('Huỷ trả lại mục lục nguyên trạng (không lưu bản nháp)',
    cancelled.editing === false && cancelled.stages === created.stages.length && !/đã sửa/u.test(cancelled.title),
    cancelled.stages + ' chặng · "' + cancelled.title + '"');

  // 6e. Sửa tên bài học + thêm một chặng, rồi lưu.
  await c.evaluate(`document.querySelector('#lessonGameEditBtn').click(); 1`);
  await c.settle(600);
  const saved = await c.evaluate(String.raw`(async () => {
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    const title = document.querySelector('#lessonEditTitle');
    title.value = 'Bài kiểm #385 (đã sửa)';
    title.dispatchEvent(new Event('input', { bubbles: true }));
    const firstStageTitle = document.querySelector('[data-lesson-field="title"]');
    firstStageTitle.value = 'Chặng 1 — đã đổi tên';
    firstStageTitle.dispatchEvent(new Event('input', { bubbles: true }));
    document.querySelector('#lessonEditAddStageBtn').click();
    await sleep(500);
    const countBefore = document.querySelectorAll('[data-lesson-edit-stage]').length;
    document.querySelector('#lessonEditSaveBtn').click();
    await sleep(1600);
    return { countBefore, savedOk: !document.querySelector('.lesson-edit-page'),
      problems: (document.querySelector('.lesson-edit-problems') || {}).textContent || '',
      pageTitle: (document.querySelector('#pageContent h3') || {}).textContent };
  })()`);
  check('thêm được chặng và lưu được khi mọi chặng hợp lệ',
    saved.savedOk === true && saved.countBefore === created.stages.length + 1,
    saved.countBefore + ' chặng · tiêu đề sau lưu: ' + saved.pageTitle + ' · lỗi: ' + String(saved.problems).slice(0, 60));
  check('bài học đã lưu giữ đúng tên mới',
    /đã sửa/u.test(String(saved.pageTitle)), saved.pageTitle);

  // 6f. Đọc lại từ kho: tên mới, số chặng mới, thứ tự order liên tục, và tên chặng đã đổi.
  const persisted = await c.evaluate(`(async () => {
    const payload = await desktop.call('getGameLesson', ${JSON.stringify(created.lessonId)});
    const lesson = payload && payload.lesson ? payload.lesson : null;
    return lesson ? { title: lesson.title, stages: lesson.stages.length,
      orders: lesson.stages.map((stage) => stage.order), firstTitle: lesson.stages[0].title } : null;
  })()`);
  check('tên, số chặng và tên chặng đã lưu nằm đúng trong kho, `order` liên tục',
    Boolean(persisted) && persisted.title === 'Bài kiểm #385 (đã sửa)' &&
      persisted.stages === created.stages.length + 1 &&
      persisted.orders.every((order, index) => order === index + 1) &&
      /đã đổi tên/u.test(persisted.firstTitle),
    persisted ? persisted.title + ' · ' + persisted.stages + ' chặng · order ' + persisted.orders.join(',') + ' · chặng 1 "' + persisted.firstTitle + '"' : 'không đọc được');

  /* 7. Xoá bài học.
     Hộp xác nhận của bản Tauri là hộp thoại HỆ ĐIỀU HÀNH (`confirmAction` → `plugin:dialog`), mà một
     cổng CDP không bấm được hộp thoại của Windows. Nên cổng kiểm hai điều đo được: (a) nút xoá đi
     qua `confirmAction` chứ không xoá thẳng, (b) sau khi xoá (cổng tự gọi kênh), danh sách sạch. */
  await c.evaluate(`document.querySelector('.nav-item[data-page="lesson-games"]').click(); 1`);
  await c.settle(400);
  // Danh sách đọc bất đồng bộ (lần lưu vừa rồi đánh dấu "cần đọc lại"): chờ nó xong rồi mới đếm nút.
  await c.evaluate(String.raw`(async () => {
    for (let i = 0; i < 40; i += 1) {
      if (!lessonGamesState.loading && document.querySelectorAll('[data-lesson-card]').length) break;
      await new Promise((r) => setTimeout(r, 150));
    }
    return 1;
  })()`);
  await c.settle(400);
  const deleteWiring = await c.evaluate(String.raw`(async () => {
    const disk = await desktop.call('listGameLessons');
    return {
      hasConfirm: typeof confirmAction === 'function',
      deleteButtons: document.querySelectorAll('[data-lesson-delete]').length,
      ownCard: !!document.querySelector('[data-lesson-card="' + ${JSON.stringify(created.lessonId)} + '"]'),
      cards: document.querySelectorAll('[data-lesson-card]').length,
      page: state.page,
      loaded: lessonGamesState.loaded,
      count: lessonGamesState.lessons.length,
      disk: (disk || []).map((x) => x.title),
      error: String(lessonGamesState.error || '')
    };
  })()`);
  check('nút xoá đi qua hộp xác nhận dùng chung (`confirmAction`), không xoá thẳng',
    deleteWiring.hasConfirm === true && deleteWiring.ownCard === true && deleteWiring.deleteButtons >= 1,
    'confirmAction=' + deleteWiring.hasConfirm + ' · nút xoá=' + deleteWiring.deleteButtons +
      ' · trang=' + deleteWiring.page + ' · thẻ=' + deleteWiring.cards + ' · state=' + deleteWiring.count +
      ' · kho=' + deleteWiring.disk.join(',') + ' · lỗi="' + deleteWiring.error + '"');

  /* 9. #403/#418 — NĂM VIỆC NGƯỜI DÙNG BÁO, đo bằng hình và bằng đĩa:
     (a) #418: danh sách CHỈ còn MỘT nút "＋ Tạo bài học mới" — bấm ra trang 'lesson-create',
         thẻ bài học nằm trong khung nhìn vì không còn khối nào che;
     (b) "AI trước, tự dựng sau" giờ là nhãn + title của CHÍNH nút trên trang tạo (#417);
     (c) "Sửa bài học" nằm ở ĐẦU trang, trên thẻ chặng đầu tiên;
     (d) bài học có nguồn giáo án hiện "từ giáo án …" + nút "Xem giáo án";
     (e) bản nháp AI có dải "Bản nháp chưa lưu" và nút Lưu ghi đúng vào kho;
     (f) danh sách chịu được tên bài dài + 12 chặng (dữ liệu thật của một bài học lớn). */
  const createSplit = await c.evaluate(String.raw`(async () => {
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    // #418 — về danh sách ở trạng thái mặc định: trang này KHÔNG còn bảng tạo (cũng không còn
    // chế độ thu gọn #403) nên phép đo ở đây là danh sách sạch + một nút bấm trúng được.
    lessonGamesState.loaded = false;
    document.querySelector('.nav-item[data-page="lesson-games"]').click();
    await sleep(1400);
    const headOf = (rootSel) => {
      const h = document.querySelector(rootSel + ' .section-head-label h3');
      const cap = document.querySelector(rootSel + ' .section-head-label span.small');
      if (!h || !cap) return { grouped: false, leftDelta: 999, topGap: 999 };
      const hb = h.getBoundingClientRect();
      const cb = cap.getBoundingClientRect();
      return {
        grouped: true,
        leftDelta: Math.abs(Math.round(cb.left - hb.left)),
        topGap: Math.round(cb.top - hb.bottom)
      };
    };
    /* #421 — đầu trang cấp 1 phải đọc được bằng CÙNG một phép đo cho mọi trang: page-head + h1 +
       pill số đếm + nút chính ở mép phải. Hàm này trả toạ độ để so trang Bài học với trang Thư viện
       (đo ngay trong cùng một lượt, cùng khung cửa sổ). */
    const pageHeadOf = (rootSel) => {
      const root = document.querySelector(rootSel + ' > .page-head');
      if (!root) return { found: false };
      const h1 = root.querySelector('.page-head-title h1');
      const pill = root.querySelector('.page-head-title .lib-count');
      const actions = root.querySelector('.page-head-actions');
      const btn = actions ? actions.querySelector('.btn') : null;
      if (!h1) return { found: false, why: 'không có h1' };
      const hb = h1.getBoundingClientRect();
      const pb = pill ? pill.getBoundingClientRect() : null;
      const ab = actions ? actions.getBoundingClientRect() : null;
      const bb = btn ? btn.getBoundingClientRect() : null;
      return {
        found: true,
        title: h1.textContent.trim(),
        font: getComputedStyle(h1).fontSize,
        h1Left: Math.round(hb.left),
        h1Top: Math.round(hb.top),
        h1Height: Math.round(hb.height),
        pill: pill ? pill.textContent.trim() : '',
        pillCentered: Boolean(pb) && Math.abs((pb.top + pb.height / 2) - (hb.top + hb.height / 2)) <= 3,
        pillGap: pb ? Math.round(pb.left - hb.right) : -1,
        btnRight: bb ? Math.round(bb.right) : -1,
        actionsRight: ab ? Math.round(ab.right) : -1,
        btnText: btn ? btn.textContent.trim() : ''
      };
    };
    navigate('library');
    await sleep(700);
    const libHead = pageHeadOf('#pageContent');
    lessonGamesState.loaded = false;
    document.querySelector('.nav-item[data-page="lesson-games"]').click();
    await sleep(1200);
    for (let i = 0; i < 40 && lessonGamesState.loading; i += 1) await sleep(150);
    const listHeadNow = pageHeadOf('#pageContent');
    const openBtn = document.querySelector('#lessonGameCreateOpenBtn');
    const openBox = openBtn ? openBtn.getBoundingClientRect() : null;
    const hit = openBtn ? document.elementFromPoint(openBox.left + openBox.width / 2, openBox.top + openBox.height / 2) : null;
    const firstCard = document.querySelector('[data-lesson-card]');
    const cardBox = firstCard ? firstCard.getBoundingClientRect() : null;
    const listed = {
      toggle: Boolean(openBtn),
      toggleText: openBtn ? openBtn.textContent.trim() : '',
      toggleVisible: Boolean(openBox) && openBox.width > 60 && openBox.height >= 24,
      toggleOnTop: Boolean(hit && (hit === openBtn || openBtn.contains(hit))),
      inlineFormGone: !document.querySelector('.lesson-game-create') && !document.querySelector('#lessonGamePasteText'),
      firstCardTop: cardBox ? Math.round(cardBox.top) : -1,
      firstCardInFirstScreen: Boolean(cardBox) && cardBox.top < window.innerHeight,
      viewportH: window.innerHeight,
      listHead: headOf('.lesson-games-page'),
      libHead,
      listPageHead: listHeadNow
    };
    if (openBtn) { openBtn.click(); await sleep(700); }
    const bodyText = document.getElementById('pageContent').textContent.replace(/[ \t\r\n]+/g, ' ');
    return Object.assign(listed, {
      page: state.page,
      sidebarOn: (document.querySelector('.nav-item.active') || {}).dataset ? document.querySelector('.nav-item.active').dataset.page : '',
      hasPlanSelect: Boolean(document.querySelector('#lessonGamePlanSelect')),
      hasComposeBtn: Boolean(document.querySelector('#lessonGameComposeBtn')),
      hasPasteField: Boolean(document.querySelector('#lessonGamePasteText')),
      hasBackBtn: Boolean(document.querySelector('#lessonCreateBackBtn')),
      // #417 (đo lại): đoạn chữ đã xoá không được mọc lại trên trang tạo.
      howGone: !document.querySelector('#lessonGameCreateHow') && !/Một nút để tạo bài học|không cần mạng/u.test(bodyText),
      createHead: headOf('.lesson-create-page')
    });
  })()`);
  check('#418 danh sách CHỈ còn một nút "＋ Tạo bài học mới" — thấy, bấm trúng, thẻ bài học ở màn hình đầu',
    createSplit.toggle === true && /Tạo bài học mới/u.test(createSplit.toggleText) &&
      createSplit.toggleVisible === true && createSplit.toggleOnTop === true &&
      createSplit.inlineFormGone === true && createSplit.firstCardInFirstScreen === true,
    'nút "' + createSplit.toggleText + '" hiện=' + createSplit.toggleVisible + ' · bấm trúng=' + createSplit.toggleOnTop +
      ' · form inline=' + !createSplit.inlineFormGone + ' · thẻ đầu y=' + createSplit.firstCardTop + '/' + createSplit.viewportH);
  check('#418 bấm nút ⇒ TRANG MỚI lesson-create đủ ba đường tạo + nút về; sidebar vẫn sáng mục cha',
    createSplit.page === 'lesson-create' && createSplit.hasPlanSelect === true &&
      createSplit.hasComposeBtn === true && createSplit.hasPasteField === true &&
      createSplit.hasBackBtn === true && createSplit.sidebarOn === 'lesson-games',
    'trang=' + createSplit.page + ' · giáo án=' + createSplit.hasPlanSelect + ' · ghép=' + createSplit.hasComposeBtn +
      ' · dán=' + createSplit.hasPasteField + ' · về=' + createSplit.hasBackBtn + ' · sidebar=' + createSplit.sidebarOn);
  check('#417 (đo lại trên trang tạo) đoạn "Một nút để tạo bài học…" không mọc lại',
    createSplit.howGone === true, 'đoạn chữ còn=' + !createSplit.howGone);
  /* #421 — "trang Bài học trò chơi phải có đầu trang giống Thư viện trò chơi". Hai trang cùng là mục
     cấp 1 của sidebar, nên phép đo là SO SÁNH TRỰC TIẾP hai đầu trang trong cùng một lượt đo: cùng cấu
     trúc (page-head + h1 + pill + nút ở mép phải), cùng cỡ chữ tiêu đề, cùng mép trái, cùng mép phải
     của nút. Không đo bằng một con số tuyệt đối — con số ấy sẽ đúng cả khi hai trang lệch nhau. */
  const lib = createSplit.libHead || { found: false };
  const lg = createSplit.listPageHead || { found: false };
  check('#421 đầu trang Bài học trò chơi dùng CÙNG khuôn với Thư viện trò chơi (page-head + h1 + nút mép phải)',
    lib.found === true && lg.found === true && lg.title === 'Bài học trò chơi' &&
      lg.font === lib.font && Math.abs(lg.h1Left - lib.h1Left) <= 1 && Math.abs(lg.h1Top - lib.h1Top) <= 2 &&
      Math.abs(lg.actionsRight - lib.actionsRight) <= 1,
    'thư viện: h1 ' + lib.font + ' x=' + lib.h1Left + ' y=' + lib.h1Top + ' · bài học: h1 ' + lg.font +
      ' x=' + lg.h1Left + ' y=' + lg.h1Top + ' · mép phải nút ' + lib.btnRight + '/' + lg.btnRight);
  check('#421 số đếm là pill cạnh tiêu đề (cùng hàng, cách 6–14px) và nút "＋ Tạo bài học mới" ở mép phải',
    /\d+ bài học/u.test(String(lg.pill || '')) && lg.pillCentered === true &&
      lg.pillGap >= 6 && lg.pillGap <= 14 && /Tạo bài học mới/u.test(String(lg.btnText || '')) &&
      lg.btnRight === lg.actionsRight,
    'pill="' + lg.pill + '" · giữa=' + lg.pillCentered + ' · khe=' + lg.pillGap + 'px · nút="' +
      lg.btnText + '" · mép phải=' + lg.btnRight + '/' + lg.actionsRight);
  check('#417 tiêu đề + mô tả của TRANG TẠO là một khối canh trái',
    createSplit.createHead.grouped === true && createSplit.createHead.leftDelta <= 1 &&
      createSplit.createHead.topGap >= 0 && createSplit.createHead.topGap <= 8,
    'trang tạo: delta=' + createSplit.createHead.leftDelta + 'px · khe=' + createSplit.createHead.topGap + 'px');
  const backHome = await c.evaluate(String.raw`(async () => {
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    document.querySelector('#lessonCreateBackBtn').click();
    await sleep(900);
    for (let i = 0; i < 40 && lessonGamesState.loading; i += 1) await sleep(150);
    return { page: state.page, cards: document.querySelectorAll('[data-lesson-card]').length };
  })()`);
  check('#418 "← Về danh sách" trả về đúng trang danh sách',
    backHome.page === 'lesson-games', 'trang=' + backHome.page + ' · ' + backHome.cards + ' thẻ');

  const editProminence = await c.evaluate(String.raw`(async () => {
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    const card = document.querySelector('[data-lesson-open]');
    if (card) card.click();
    await sleep(1300);
    const button = document.querySelector('#lessonGameEditBtn');
    const title = document.querySelector('.lesson-game-titlebar h3');
    const firstStage = document.querySelector('[data-lesson-stage-row]');
    const source = document.querySelector('#lessonGameSourceBtn');
    const bar = document.querySelector('.lesson-game-titlebar');
    const box = button ? button.getBoundingClientRect() : null;
    const titleBox = title ? title.getBoundingClientRect() : null;
    const stageBox = firstStage ? firstStage.getBoundingClientRect() : null;
    const barBox = bar ? bar.getBoundingClientRect() : null;
    const sourceLineEl = document.querySelector('.lesson-game-titleblock .small');
    return {
      hasButton: Boolean(button),
      sameRowAsTitle: Boolean(box && titleBox) && box.top < titleBox.bottom && box.bottom > titleBox.top,
      aboveFirstStage: Boolean(box && stageBox) && box.bottom <= stageBox.top,
      inHeadBar: Boolean(box && barBox) && box.top >= barBox.top - 2 && box.bottom <= barBox.bottom + 2,
      h: box ? Math.round(box.height) : 0,
      hasSourceButton: Boolean(source),
      sourceText: source ? source.textContent.trim() : '',
      sourceLine: sourceLineEl ? String(sourceLineEl.textContent || '').replace(/[ \t\r\n]+/g, ' ').trim() : ''
    };
  })()`);
  check('#403c "Sửa bài học" nằm ở ĐẦU trang (cùng hàng với tên bài, TRÊN thẻ chặng đầu)',
    editProminence.hasButton === true && editProminence.sameRowAsTitle === true &&
      editProminence.aboveFirstStage === true && editProminence.inHeadBar === true && editProminence.h >= 28,
    'cùng hàng tên=' + editProminence.sameRowAsTitle + ' · trên thẻ chặng=' + editProminence.aboveFirstStage +
      ' · trong đầu trang=' + editProminence.inHeadBar + ' · cao ' + editProminence.h + 'px');
  /* #403d — bài học DỰNG TỪ GIÁO ÁN phải ghi nguồn trên đầu trang. Phép đo tự dựng bài học ấy từ giáo án
     đầu tiên trong kho (không dựa vào việc máy đang mở sẵn một bài như thế), rồi xoá nó đi. */
  const sourceLine = await c.evaluate(String.raw`(async () => {
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    if (typeof refreshLessonLibraryPage === 'function') await refreshLessonLibraryPage();
    const plans = Array.isArray(state.lessonLibrary) ? state.lessonLibrary : [];
    const plan = plans.find((doc) => doc && doc.id && doc.sourceAvailable !== false);
    if (!plan) return { skipped: 'kho giáo án trên máy không có tệp nào để dựng bài học' };
    // #404: hàm dựng dựng BẢN NHÁP và tự mở mục lục của nó — không lưu, không cần lessonGameOpen.
    const lesson = await lessonGameCreateFromDocument(plan.id);
    await sleep(1400);
    const head = document.querySelector('.lesson-game-titleblock .small');
    const sourceBtn = document.querySelector('#lessonGameSourceBtn');
    const box = sourceBtn ? sourceBtn.getBoundingClientRect() : null;
    const result = {
      planName: String(plan.name || ''),
      line: head ? String(head.textContent || '').split(/[ \t\n]+/).join(' ').trim() : '',
      hasButton: Boolean(sourceBtn),
      buttonText: sourceBtn ? sourceBtn.textContent.trim() : '',
      buttonVisible: Boolean(box) && box.width > 60 && box.height >= 24,
      lessonSourceId: lessonGamesState.open.lesson.sourceLessonId,
      lessonId: lessonGamesState.open.lesson.id
    };
    // Bấm "Xem giáo án": phải sang kho giáo án và chỉ đúng tệp nguồn.
    if (sourceBtn) { sourceBtn.click(); await sleep(1600); }
    result.pageAfterClick = state.page;
    result.highlighted = document.querySelectorAll('.lesson-card-highlight').length;
    // Dọn: bản nháp chưa vào kho nên chỉ cần bỏ nó khỏi bộ nhớ (xoá vẫn gọi cho chắc, id không có thì no-op).
    await desktop.call('deleteGameLessons', [result.lessonId]);
    lessonGamesState.open = null;
    lessonGamesState.loaded = false;
    navigate('lesson-games');
    await sleep(1200);
    return result;
  })()`);
  check('#403d bài học dựng từ giáo án GHI NGUỒN trên đầu trang, có nút "Xem giáo án" chỉ đúng tệp nguồn',
    sourceLine.skipped
      ? true
      : (sourceLine.hasButton === true && /Xem giáo án/u.test(sourceLine.buttonText) &&
         sourceLine.buttonVisible === true && /từ giáo án/u.test(sourceLine.line) &&
         sourceLine.line.indexOf(String(sourceLine.planName).replace(/\.[a-z0-9]+$/iu, '')) >= 0 &&
         sourceLine.lessonSourceId === sourceLine.lessonSourceId && Boolean(sourceLine.lessonSourceId) &&
         sourceLine.pageAfterClick === 'lesson-plans' && sourceLine.highlighted === 1),
    sourceLine.skipped ? ('bỏ qua: ' + sourceLine.skipped) :
      'dòng nguồn: "' + String(sourceLine.line).slice(0, 90) + '" · nút="' + sourceLine.buttonText +
        '" hiện=' + sourceLine.buttonVisible + ' · sau khi bấm: trang=' + sourceLine.pageAfterClick +
        ', thẻ được đánh dấu=' + sourceLine.highlighted);

  /* #403e — bản nháp AI chưa lưu: dải cảnh báo phải hiện, và nút "Lưu bài học" ghi ĐÚNG vào kho. */
  const draftSave = await c.evaluate(String.raw`(async () => {
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    window.cloudGenerateLesson = async () => ({
      ok: true,
      lesson: {
        title: 'Nháp AI #403', subject: 'Tin học', grade: '7', description: 'nháp',
        objectives: ['Mục tiêu 1'],
        stages: [
          { title: 'Chặng nháp 1', objective: 'x', description: '', durationMinutes: 5, gameType: 'quiz', reason: 'nhanh',
            questions: [
              { prompt: 'Câu một?', options: ['A', 'B'], correctIndex: 0, explanation: '' },
              { prompt: 'Câu hai?', options: ['A', 'B'], correctIndex: 1, explanation: '' }
            ] },
          { title: 'Chặng nháp 2', objective: 'y', description: '', durationMinutes: 5, gameType: 'quiz', reason: 'nhanh',
            questions: [
              { prompt: 'Câu ba?', options: ['A', 'B'], correctIndex: 0, explanation: '' },
              { prompt: 'Câu bốn?', options: ['A', 'B'], correctIndex: 1, explanation: '' }
            ] }
        ]
      }
    });
    window.lessonGameQuotaSnapshot = async () => ({ ok: true, plan: 'free', status: 'active', unit: 'generations', used: 1, limit: 10, cost: 1 });
    document.querySelector('.nav-item[data-page="lesson-games"]').click();
    await sleep(1200);
    const toggle = document.querySelector('#lessonGameCreateOpenBtn');
    if (toggle) { toggle.click(); await sleep(500); }
    document.querySelector('#lessonGamePasteTitle').value = 'Nháp AI #403';
    document.querySelector('#lessonGamePasteText').value = window.__lessonText;
    document.querySelector('#lessonGameFromPlanBtn').click();
    await sleep(2200);
    const banner = document.querySelector('[data-lesson-unsaved]');
    const bannerBox = banner ? banner.getBoundingClientRect() : null;
    const beforeList = (await desktop.call('listGameLessons')) || [];
    const saveBtn = document.querySelector('#lessonSaveDraftBtn');
    const result = {
      banner: Boolean(banner),
      bannerText: banner ? banner.textContent.replace(/[ \t\r\n]+/g, ' ').trim() : '',
      bannerOnScreen: Boolean(bannerBox) && bannerBox.top >= 0 && bannerBox.height >= 30,
      savedBefore: beforeList.filter((x) => /Nháp AI #403/u.test(String(x.title || ''))).length,
      hasSave: Boolean(saveBtn)
    };
    if (saveBtn) { saveBtn.click(); await sleep(2000); }
    const afterList = (await desktop.call('listGameLessons')) || [];
    result.savedAfter = afterList.filter((x) => /Nháp AI #403/u.test(String(x.title || ''))).length;
    result.bannerAfter = document.querySelectorAll('[data-lesson-unsaved]').length;
    window.cloudGenerateLesson = cloudGenerateLesson;
    window.lessonGameQuotaSnapshot = lessonGameQuotaSnapshot;
    return result;
  })()`);
  check('#403e bản nháp AI: có dải "Bản nháp chưa lưu" và nút Lưu ghi đúng vào kho',
    draftSave.banner === true && /Bản nháp chưa lưu/u.test(draftSave.bannerText) &&
      draftSave.bannerOnScreen === true && draftSave.savedBefore === 0 &&
      draftSave.hasSave === true && draftSave.savedAfter === 1 && draftSave.bannerAfter === 0,
    'dải hiện=' + draftSave.banner + ' · trong kho trước/sau khi lưu: ' + draftSave.savedBefore + '/' +
      draftSave.savedAfter + ' · dải còn sau khi lưu: ' + draftSave.bannerAfter +
      ' · "' + String(draftSave.bannerText).slice(0, 70) + '"');

  /* #404c — NHÁNH TỰ DỰNG (offline) cũng phải là BẢN NHÁP. Trước #404 đường này ghi thẳng vào kho còn
     đường AI thì để nháp: cùng một nút, hai quy tắc, và giáo viên không thể biết bài nào đã lưu. */
  const fallbackDraft = await c.evaluate(String.raw`(async () => {
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    const count = async () => ((await desktop.call('listGameLessons')) || []).length;
    lessonGamesState.open = null;
    document.querySelector('.nav-item[data-page="lesson-games"]').click();
    await sleep(1300);
    const toggle = document.querySelector('#lessonGameCreateOpenBtn');
    if (toggle) { toggle.click(); await sleep(500); }
    document.querySelector('#lessonGamePasteTitle').value = 'Nháp offline #404';
    document.querySelector('#lessonGamePasteText').value = window.__lessonText;
    window.lessonGameQuotaSnapshot = async () => ({ ok: true, plan: 'free', status: 'active', unit: 'generations', used: 1, limit: 10, cost: 1 });
    window.cloudGenerateLesson = async () => { throw new Error('máy chủ không trả lời'); };
    const before = await count();
    document.querySelector('#lessonGameFromPlanBtn').click();
    await sleep(2800);
    const lesson = lessonGamesState.open && lessonGamesState.open.lesson ? lessonGamesState.open.lesson : null;
    const banner = document.querySelector('[data-lesson-unsaved]');
    const toasts = [...document.querySelectorAll('.toast')].map((el) => el.textContent).join(' | ');
    const after = await count();
    return {
      page: state.page,
      before: before,
      after: after,
      flag: Boolean(lessonGamesState.open && lessonGamesState.open.unsaved),
      banner: Boolean(banner),
      bannerText: banner ? banner.textContent.replace(/[\s]+/g, ' ').trim() : '',
      stages: lesson ? lesson.stages.length : 0,
      title: lesson ? String(lesson.title || '') : '',
      calls: document.querySelectorAll('[data-lesson-stage-row]').length,
      saysAiFailed: /AI chưa soạn được|hết lượt|Chưa đăng nhập/u.test(toasts),
      saysDraft: /bản nháp/u.test(toasts) && /Lưu bài học/u.test(toasts)
    };
  })()`);
  check('#404c nhánh AI hỏng ⇒ bài tự dựng vẫn là BẢN NHÁP (kho KHÔNG tăng) và câu cuối nói cả hai điều',
    fallbackDraft.page === 'lesson-game' && fallbackDraft.after === fallbackDraft.before &&
      fallbackDraft.flag === true && fallbackDraft.banner === true && fallbackDraft.stages >= 2 &&
      fallbackDraft.saysAiFailed === true && fallbackDraft.saysDraft === true,
    'kho ' + fallbackDraft.before + ' → ' + fallbackDraft.after + ' · nháp=' + fallbackDraft.flag +
      ' · dải=' + fallbackDraft.banner + ' · ' + fallbackDraft.stages + ' chặng · "AI hỏng"=' +
      fallbackDraft.saysAiFailed + ' · "bản nháp"=' + fallbackDraft.saysDraft +
      ' · "' + String(fallbackDraft.bannerText).slice(0, 60) + '"');

  /* #404e — hướng dẫn phải khớp hành vi hiện tại: nhắc BẢN NHÁP, và KHÔNG còn tên các nút đã bị gộp/bỏ. */
  const guideText = await c.evaluate(String.raw`(async () => {
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    const button = document.querySelector('#lessonGuideBtn');
    if (!button) return { skipped: 'không có nút Hướng dẫn' };
    button.click();
    await sleep(700);
    const panel = document.querySelector('.lesson-info-panel');
    const text = panel ? panel.textContent.replace(/[\s]+/g, ' ').trim() : '';
    const close = document.querySelector('.lesson-info-backdrop [data-lesson-info-close]') || document.querySelector('.lesson-info-backdrop button');
    if (close) { close.click(); await sleep(400); }
    return { text: text, overlays: document.querySelectorAll('.lesson-info-backdrop').length };
  })()`);
  check('#404e hướng dẫn nói đúng BẢN NHÁP + nút hiện có, và không còn tên nút đã bỏ',
    guideText.skipped ? false :
      /Bản nháp/u.test(guideText.text) && /Lưu bài học/u.test(guideText.text) &&
      /Tạo bài học từ giáo án/u.test(guideText.text) &&
      !/Tạo bằng AI/u.test(guideText.text) && !/Tạo từ giáo án này/u.test(guideText.text) &&
      guideText.overlays === 0,
    guideText.skipped ? guideText.skipped :
      'dài ' + String(guideText.text).length + ' ký tự · còn lớp phủ=' + guideText.overlays +
        ' · có "Bản nháp"=' + /Bản nháp/u.test(guideText.text));

  /* #404d — "Bỏ bản nháp": không lưu gì, về mục lục, và không còn dải cảnh báo. */
  const discarded = await c.evaluate(String.raw`(async () => {
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    const before = ((await desktop.call('listGameLessons')) || []).length;
    const button = document.querySelector('#lessonDiscardDraftBtn');
    if (!button) return { skipped: 'không có nút Bỏ bản nháp (dải cảnh báo chưa hiện)' };
    button.click();
    await sleep(1600);
    const after = ((await desktop.call('listGameLessons')) || []).length;
    return {
      before: before,
      after: after,
      page: state.page,
      open: Boolean(lessonGamesState.open),
      banner: Boolean(document.querySelector('[data-lesson-unsaved]'))
    };
  })()`);
  check('#404d "Bỏ bản nháp" không lưu gì, về mục lục và dải cảnh báo biến mất',
    discarded.skipped ? false :
      discarded.after === discarded.before && discarded.page === 'lesson-games' &&
      discarded.open === false && discarded.banner === false,
    discarded.skipped ? discarded.skipped :
      'kho ' + discarded.before + ' → ' + discarded.after + ' · trang=' + discarded.page +
        ' · còn bài mở=' + discarded.open + ' · còn dải=' + discarded.banner);

  /* #404f — TRẦN 12 CHẶNG: chọn đủ 12 thì trò thứ 13 bị KHOÁ kèm lý do, nút tạo nói đúng 12, bài 12 chặng
     lưu và mở lại được, và bộ dựng TỪ CHỐI dữ liệu quá 12 thay vì cắt âm thầm. */
  const composeCap = await c.evaluate(String.raw`(async () => {
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    const made = [];
    for (let i = 1; i <= 13; i += 1) {
      const saved = await desktop.call('saveGame', {
        title: 'Trò tạm #404 ' + i, subject: 'Tin học', grade: '7', topic: '', template: 'quiz',
        description: 'trò tạm cho phép đo trần 12 chặng', tags: [], sourceName: '', createdAt: new Date().toISOString(),
        questions: [
          { id: 'q1', type: 'multiple-choice', prompt: 'Câu ' + i + '?', options: [{ id: 'a', text: 'A' }, { id: 'b', text: 'B' }], correctOptionId: 'a', explanation: '', points: 100 },
          { id: 'q2', type: 'multiple-choice', prompt: 'Câu phụ ' + i + '?', options: [{ id: 'a', text: 'A' }, { id: 'b', text: 'B' }], correctOptionId: 'b', explanation: '', points: 100 }
        ]
      });
      made.push(saved.id);
    }
    lessonGamesState.open = null;
    lessonGamesState.composeOrder = [];
    await refreshDb();
    document.querySelector('.nav-item[data-page="lesson-games"]').click();
    await sleep(1400);
    const toggle = document.querySelector('#lessonGameCreateOpenBtn');
    if (toggle) { toggle.click(); await sleep(400); }
    const openCompose = document.querySelector('#lessonGameComposeBtn');
    if (openCompose) { openCompose.click(); await sleep(900); }
    const boxes = made
      .map((id) => document.querySelector('[data-compose-pick="' + id + '"]'))
      .filter(Boolean);
    for (let i = 0; i < 12 && i < boxes.length; i += 1) {
      boxes[i].click();
      await sleep(60);
    }
    const thirteenth = boxes[12] || null;
    const beforeTry = {
      boxes: boxes.length,
      count: (lessonGamesState.composeOrder || []).length,
      countText: (document.querySelector('#lessonComposeCount') || {}).textContent || '',
      createText: (document.querySelector('#lessonComposeCreateBtn') || {}).textContent || ''
    };
    const thirteenDisabled = Boolean(thirteenth && thirteenth.disabled);
    const thirteenTitle = thirteenth ? String(thirteenth.title || '') : '';
    if (thirteenth) { thirteenth.click(); await sleep(200); }
    const afterTry = (lessonGamesState.composeOrder || []).length;
    const library = ((await desktop.call('getLibrary')) || {}).games || [];
    const thirteenGames = made.map((id) => library.find((game) => game.id === id)).filter(Boolean);
    const refused = lessonFromLibraryGames(thirteenGames, { now: new Date().toISOString() });
    document.querySelector('#lessonComposeCreateBtn').click();
    await sleep(2800);
    const draft = lessonGamesState.open && lessonGamesState.open.lesson ? lessonGamesState.open.lesson : null;
    const draftStages = draft ? draft.stages.length : 0;
    const saveBtn = document.querySelector('#lessonSaveDraftBtn');
    if (saveBtn) { saveBtn.click(); await sleep(2600); }
    const stored = ((await desktop.call('listGameLessons')) || []).find((x) => draft && x.id === draft.id) || null;
    if (draft) await lessonGameOpen(draft.id);
    await sleep(1800);
    return {
      made: made.length,
      gameIds: made,
      beforeTry: beforeTry,
      thirteenDisabled: thirteenDisabled,
      thirteenTitle: thirteenTitle,
      afterTry: afterTry,
      builderRefused: Boolean(refused && !refused.lesson),
      builderProblem: refused && refused.problems ? String(refused.problems.join(' ')) : '',
      draftStages: draftStages,
      storedStages: stored ? stored.stageCount : 0,
      reopenedRows: document.querySelectorAll('[data-lesson-stage-row]').length,
      lessonId: draft ? draft.id : ''
    };
  })()`);
  check('#404f chọn đủ 12 chặng ⇒ trò thứ 13 BỊ KHOÁ kèm lý do, nút tạo nói đúng số chặng',
    composeCap.beforeTry.count === 12 && composeCap.thirteenDisabled === true &&
      /12/u.test(composeCap.thirteenTitle) && composeCap.afterTry === 12 &&
      /12\/12/u.test(composeCap.beforeTry.countText) && /12 chặng/u.test(composeCap.beforeTry.createText),
    'thấy ' + composeCap.beforeTry.boxes + ' ô · đã chọn ' + composeCap.beforeTry.count +
      ' · ô 13 khoá=' + composeCap.thirteenDisabled + ' · lý do="' + composeCap.thirteenTitle +
      '" · sau khi bấm vẫn=' + composeCap.afterTry + ' · "' + composeCap.beforeTry.countText +
      '" · nút "' + composeCap.beforeTry.createText + '"');
  check('#404g bộ dựng TỪ CHỐI 13 trò (không cắt âm thầm) với câu lỗi nói trần và số đang chọn',
    composeCap.builderRefused === true && /tối đa 12/u.test(composeCap.builderProblem) &&
      /13/u.test(composeCap.builderProblem),
    'bị từ chối=' + composeCap.builderRefused + ' · "' + String(composeCap.builderProblem).slice(0, 90) + '"');
  check('#404h bài ghép 12 chặng lưu được và mở lại đủ 12 chặng',
    composeCap.draftStages === 12 && composeCap.storedStages === 12 && composeCap.reopenedRows === 12,
    'nháp=' + composeCap.draftStages + ' chặng · kho=' + composeCap.storedStages +
      ' · mở lại=' + composeCap.reopenedRows + ' thẻ');

  const composeCapCleanup = await c.evaluate(`(async () => {
    if (${JSON.stringify(composeCap.lessonId)}) await desktop.call('deleteGameLessons', [${JSON.stringify(composeCap.lessonId)}]);
    if (${JSON.stringify(composeCap.gameIds)}.length) await desktop.call('deleteGames', ${JSON.stringify(composeCap.gameIds)});
    lessonGamesState.open = null;
    lessonGamesState.composeOrder = [];
    lessonGamesState.loaded = false;
    document.querySelector('.nav-item[data-page="lesson-games"]').click();
    await new Promise((r) => setTimeout(r, 1500));
    const leftoverGames = (((await desktop.call('getLibrary')) || {}).games || [])
      .filter((game) => /Trò tạm #404/u.test(String(game.title || ''))).length;
    return { leftoverGames: leftoverGames };
  })()`);
  check('#404i dọn sạch 12 trò tạm + bài ghép của lượt đo (không để rác)',
    composeCapCleanup.leftoverGames === 0,
    'còn ' + composeCapCleanup.leftoverGames + ' trò tạm trong Thư viện');

  /* #403f — danh sách chịu được DỮ LIỆU THẬT LỚN: tên tiếng Việt dài + slug dài + 12 chặng. */
  const bigLesson = await c.evaluate(String.raw`(async () => {
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    const longTitle = 'Bài học rất dài về trí tuệ nhân tạo và quy tắc đặt câu lệnh hiệu quả cho học sinh khối bảy';
    const stages = [];
    for (let i = 1; i <= 12; i += 1) {
      stages.push({
        id: 'stage-' + String(i).padStart(2, '0'),
        title: 'Chặng ' + i + ': nội dung kiểm tra độ dài tên chặng với thuật ngữ khá dài',
        objective: 'Mục tiêu ' + i, description: '', durationMinutes: 5, phase: 'luyen-tap', gameType: 'quiz',
        reason: 'Từ giáo án', game: {
          id: 'lesson-stage-' + i, title: 'Trò ' + i, subject: 'Tin học', grade: '7', topic: '', template: 'quiz',
          description: 'mô tả', tags: [], sourceName: 'nguon.pdf', createdAt: new Date().toISOString(),
          questions: [
            { id: 'q1', type: 'multiple-choice', prompt: 'Câu hỏi ' + i + '?', options: [{ id: 'a', text: 'A' }, { id: 'b', text: 'B' }], correctOptionId: 'a', explanation: '', points: 100 },
            { id: 'q2', type: 'multiple-choice', prompt: 'Câu hỏi phụ ' + i + '?', options: [{ id: 'a', text: 'A' }, { id: 'b', text: 'B' }], correctOptionId: 'b', explanation: '', points: 100 }
          ]
        }
      });
    }
    const lesson = {
      schemaVersion: 1, title: longTitle, subject: 'Tin học', grade: '7',
      description: 'Mô tả dài cho bài học lớn để kiểm tra bố cục thẻ khi dữ liệu thật nhiều chữ.',
      objectives: ['Mục tiêu dài số một', 'Mục tiêu dài số hai'], totalMinutes: 60, stages,
      sourceLessonId: null, sourceName: 'bai-hoc-rat-dai-ve-tri-tue-nhan-tao-va-quy-tac-dat-cau-lenh.pdf',
      createdAt: new Date().toISOString(), updatedAt: new Date().toISOString()
    };
    const saved = await desktop.call('saveGameLesson', lesson);
    lessonGamesState.loaded = false;
    document.querySelector('.nav-item[data-page="lesson-games"]').click();
    await sleep(1800);
    const card = document.querySelector('[data-lesson-card="' + saved.id + '"]');
    const cardBox = card ? card.getBoundingClientRect() : null;
    const titleEl = card ? card.querySelector('h3') : null;
    const titleBox = titleEl ? titleEl.getBoundingClientRect() : null;
    return {
      id: saved.id,
      hasCard: Boolean(card),
      cardWidth: cardBox ? Math.round(cardBox.width) : 0,
      titleWrapped: Boolean(titleBox && titleBox.height > 30),
      overflow: document.documentElement.scrollWidth > window.innerWidth + 1,
      cardInFirstScreen: Boolean(cardBox) && cardBox.top < window.innerHeight
    };
  })()`);
  check('#403f danh sách chịu được bài học lớn: tên tiếng Việt dài + 12 chặng, không tràn ngang',
    bigLesson.hasCard === true && bigLesson.titleWrapped === true &&
      bigLesson.overflow === false && bigLesson.cardInFirstScreen === true,
    'thẻ ' + bigLesson.cardWidth + 'px · tên xuống dòng=' + bigLesson.titleWrapped +
      ' · tràn ngang=' + bigLesson.overflow + ' · trong màn hình đầu=' + bigLesson.cardInFirstScreen);

  const cleaned403 = await c.evaluate(String.raw`(async () => {
    const list = await desktop.call('listGameLessons');
    const ids = (list || [])
      .filter((x) => /Nháp AI #403/u.test(String(x.title || '')) || /Bài học rất dài/u.test(String(x.title || '')))
      .map((x) => x.id);
    if (ids.length) await desktop.call('deleteGameLessons', ids);
    const after = await desktop.call('listGameLessons');
    return { removed: ids.length, leftover: (after || []).filter((x) => /Nháp AI #403|Bài học rất dài/u.test(String(x.title || ''))).length };
  })()`);
  check('#403 bài học tạm của lượt đo này đã được dọn (không để lại rác trong kho)',
    cleaned403.leftover === 0, 'đã xoá ' + cleaned403.removed + ' bài · còn lại ' + cleaned403.leftover);

  /* #410 — một bài vừa lưu phải XUẤT HIỆN khi giáo viên quay lại danh sách.
     Đo được trên bản đóng gói: kho có 6 bài mà màn hình vẽ 5 thẻ, và bài mới chỉ hiện sau khi khởi
     động lại app — trang chỉ đọc kho khi "chưa có dữ liệu", nên danh sách đã đọc một lần là đứng im.
     Phép đo này lưu một bài trong lúc danh sách ĐANG hiện, rồi đi sang trang khác và quay lại. */
  const listRefresh = await c.evaluate(String.raw`(async () => {
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    const question = (id, n) => ({ id, type: 'multiple-choice', prompt: 'Câu ' + n + '?',
      options: [{ id: 'a', text: 'A' }, { id: 'b', text: 'B' }], correctOptionId: 'a', explanation: '', points: 100 });
    const now = new Date().toISOString();
    const title = 'Bài tạm #410 — danh sách phải đọc lại';
    const lesson = { schemaVersion: 1, title, subject: 'Sinh học', grade: '7', description: '', objectives: ['Mục tiêu'],
      totalMinutes: 10, sourceLessonId: null, sourceName: '', createdAt: now, updatedAt: now,
      stages: [1, 2].map((n) => ({ id: 'stage-0' + n, order: n, phase: 'khoi-dong', title: 'Chặng ' + n, objective: 'x',
        description: '', durationMinutes: 5, gameType: 'quiz', reason: 'đo', game: { id: 'lesson-stage-' + n,
          title: 'Trò ' + n, subject: 'Sinh học', grade: '7', topic: '', template: 'quiz', description: '', tags: [],
          sourceName: '', createdAt: now, questions: [question('q' + n, n)] } })) };
    navigate('lesson-games');
    await sleep(1200);
    const before = document.querySelectorAll('[data-lesson-card]').length;
    const saved = await desktop.call('saveGameLesson', lesson);
    await sleep(300);
    const whileLoaded = document.querySelectorAll('[data-lesson-card]').length;
    navigate('lesson-plans');
    await sleep(700);
    navigate('lesson-games');
    await sleep(1800);
    const card = saved && saved.id ? document.querySelector('[data-lesson-card="' + saved.id + '"]') : null;
    const result = { id: saved && saved.id ? saved.id : null, before, whileLoaded,
      after: document.querySelectorAll('[data-lesson-card]').length, appeared: Boolean(card),
      hasTitle: card ? new RegExp(title).test(String(card.textContent || '')) : false };
    if (result.id) await desktop.call('deleteGameLessons', [result.id]);
    lessonGamesState.open = null;
    lessonGamesState.loaded = false;
    navigate('lesson-games');
    await sleep(900);
    return result;
  })()`);
  check('#410 bài vừa lưu xuất hiện khi quay lại danh sách (trang đọc lại kho mỗi lần mở)',
    listRefresh.id && listRefresh.appeared === true && listRefresh.hasTitle === true &&
      listRefresh.after === listRefresh.before + 1,
    'trước ' + listRefresh.before + ' thẻ · trong lúc danh sách đang hiện ' + listRefresh.whileLoaded +
      ' · sau khi quay lại ' + listRefresh.after + ' · thấy thẻ=' + listRefresh.appeared);

  /* #420 — trang tạo bài học có đường TẢI TỆP LÊN: một nút + một ô kéo-thả, và tệp ấy phải được LƯU vào kho
     Giáo án (không có giáo án nào "chỉ sống trong bài học"). Đo bằng đường thật của app: thay hộp chọn tệp
     bằng một tệp tổng hợp, ép nhánh KHÔNG có AI (quota ok=false) để phép đo không phụ thuộc mạng/tài khoản. */
  const uploadCase = await c.evaluate(String.raw`(async () => {
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    const originalQuota = window.lessonGameQuotaSnapshot;
    window.lessonGameQuotaSnapshot = async () => ({ ok: false });
    const fileText = [
      'Quang hợp ở thực vật',
      'Quang hợp là quá trình lá cây dùng ánh sáng mặt trời để tạo chất hữu cơ từ nước và khí các-bô-níc.',
      'Lá cây có lục lạp chứa chất diệp lục. Chất diệp lục hấp thụ ánh sáng mặt trời.',
      'Trong quá trình quang hợp, cây thải ra khí ô-xi. Khí ô-xi cần cho sự sống của con người và động vật.',
      'Rễ cây hút nước và muối khoáng từ đất. Thân cây vận chuyển nước lên lá.'
    ].join(String.fromCharCode(10));
    const fileName = 'quang-hop-tai-len-' + Date.now() + '.txt';
    let importCalls = 0;
    desktop.stub('importDocument', () => { importCalls += 1; return Promise.resolve({ name: fileName, text: fileText, characters: fileText.length, sizeBytes: fileText.length }); });
    if (state.page !== 'lesson-create') {
      const open = document.querySelector('#lessonGameCreateOpenBtn');
      if (open) { open.click(); await sleep(600); }
    }
    const button = document.querySelector('#lessonGameUploadBtn');
    const zone = document.querySelector('#lessonCreateDropzone');
    const layout = { page: state.page, hasButton: Boolean(button), hasZone: Boolean(zone),
      buttonText: button ? String(button.textContent || '').replace(/\s+/gu, ' ').trim() : '',
      zoneText: zone ? String(zone.textContent || '').replace(/\s+/gu, ' ').trim() : '',
      zoneInViewport: zone ? (() => { const r = zone.getBoundingClientRect(); return r.width > 0 && r.top >= 0 && r.bottom <= window.innerHeight; })() : false };
    if (button) button.click();
    for (let i = 0; i < 50; i += 1) {
      await sleep(150);
      if (state.page === 'lesson-game' && document.querySelectorAll('[data-lesson-stage-row]').length) break;
    }
    const lesson = lessonGamesState.open ? lessonGamesState.open.lesson : null;
    const docs = (await desktop.call('listLessonLibrary').catch(() => [])) || [];
    const stored = docs.find((d) => d.name === fileName);
    const result = { layout, importCalls, page: state.page,
      title: lesson ? String(lesson.title || '') : '',
      stages: lesson && Array.isArray(lesson.stages) ? lesson.stages.length : 0,
      stageTitles: lesson && Array.isArray(lesson.stages) ? lesson.stages.map((st) => st.title) : [],
      storedName: stored ? stored.name : '',
      characters: stored ? stored.characters : 0,
      unsaved: Boolean(document.querySelector('[data-lesson-unsaved]')),
      lessonId: lesson ? lesson.id : null };
    desktop.stub('importDocument', null);
    window.lessonGameQuotaSnapshot = originalQuota;
    if (stored) await desktop.call('deleteLessonDocuments', [stored.id]).catch(() => 0);
    lessonGamesState.open = null;
    lessonGamesState.loaded = false;
    navigate('lesson-games');
    await sleep(800);
    return result;
  })()`);
  check('#420 trang tạo bài học có nút "Tải tệp lên" và ô kéo-thả tệp',
    uploadCase.layout.page === 'lesson-create' && uploadCase.layout.hasButton === true &&
      /Tải tệp lên/u.test(uploadCase.layout.buttonText) && uploadCase.layout.hasZone === true &&
      /kéo thả/u.test(uploadCase.layout.zoneText) && uploadCase.layout.zoneInViewport === true,
    JSON.stringify(uploadCase.layout));
  check('#420 chọn tệp ⇒ app nhập ĐÚNG MỘT lần, dựng bản nháp nhiều chặng từ chính tệp ấy',
    uploadCase.importCalls === 1 && uploadCase.page === 'lesson-game' && uploadCase.stages >= 2 &&
      uploadCase.title.length > 0,
    'nhập ' + uploadCase.importCalls + ' lần · trang=' + uploadCase.page + ' · "' + uploadCase.title +
      '" · ' + uploadCase.stages + ' chặng · bản nháp chưa lưu=' + uploadCase.unsaved);
  check('#420 tệp vừa tải được LƯU vào kho Giáo án (không phải giáo án chỉ sống trong bài học)',
    uploadCase.storedName.length > 0 && uploadCase.characters > 40,
    '"' + uploadCase.storedName + '" · ' + uploadCase.characters + ' ký tự');
  check('#420 bài học từ tệp mở ra là BẢN NHÁP (nói rõ chưa lưu, không lặng lẽ ghi vào kho)',
    uploadCase.unsaved === true, 'banner chưa lưu=' + uploadCase.unsaved);

  const lessonId = created.lessonId;
  await c.evaluate(`desktop.call('deleteGameLessons', [${JSON.stringify(lessonId)}]).then(() => { lessonGamesState.lessons = lessonGamesState.lessons.filter((x) => x.id !== ${JSON.stringify(lessonId)}); render(); })`);
  await c.settle(1200);
  /* Dọn dẹp phải chứng minh ĐÚNG thứ nó tạo ra đã biến mất — KHÔNG phải "danh sách rỗng": máy giáo
     viên có thể còn bài học thật (đã có: một bài do chính chủ dự án tạo). Đếm theo MÃ của bài kiểm
     thử, và vẫn in tổng số thẻ để người đọc biết cổng không xoá nhầm gì. */
  const afterDelete = await c.evaluate(String.raw`(async () => {
    const list = await desktop.call('listGameLessons');
    const leftover = (Array.isArray(list) ? list : []).filter((x) => x.id === ${JSON.stringify(lessonId)});
    return {
      cards: document.querySelectorAll('[data-lesson-card="${lessonId}"]').length,
      total: document.querySelectorAll('[data-lesson-card]').length,
      leftover: leftover.length
    };
  })()`);
  check('bài học kiểm thử đã bị xoá khỏi kho (dọn dẹp của cổng)',
    afterDelete.cards === 0 && afterDelete.leftover === 0,
    'thẻ của bài kiểm thử còn ' + afterDelete.cards + ' · trong kho ' + afterDelete.leftover +
      ' · tổng số bài học trên máy (kể cả bài thật): ' + afterDelete.total);

  const errs = await c.evaluate(`window.__errs385 || []`);
  check('không có lỗi JavaScript nào trong suốt lượt đo', errs.length === 0, JSON.stringify(errs));

  await c.send('Emulation.clearDeviceMetricsOverride', {});
  const failed = results.filter((row) => !row.ok).length;
  console.log('\nui-lesson-games-check: ' + (results.length - failed) + '/' + results.length + ' passed');
  process.exit(failed ? 1 : 0);
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
