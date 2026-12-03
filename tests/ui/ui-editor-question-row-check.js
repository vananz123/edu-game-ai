// ui-editor-question-row-check.js — #408 hàng công cụ trong thẻ câu hỏi + kéo-thả phải đánh dấu chưa lưu.
//
// Hai lỗi người dùng báo:
//   1. đầu thẻ câu hỏi bị GIÃN bất thường trên màn hình rộng (bảy phần tử chia đều khoảng trống: mỗi khe
//      rộng 143px ở 1366) và có nguy cơ tràn ở màn hình hẹp;
//   2. kéo-thả đổi thứ tự xong thanh lưu vẫn nói chưa có thay đổi.
//
// Cổng đo bằng HÌNH (khoảng cách thật giữa các nút, điểm bấm trúng) và bằng TRẠNG THÁI (cờ `data-dirty` của
// thanh lưu, thứ tự trong kho sau khi lưu) — không đọc chữ trên màn hình để đoán.
//
//   node tests/ui/ui-editor-question-row-check.js 9494
const { check, connect, results } = require('../manual/lib/ui-check-lib');
const { auditExpression } = require('./lib/dark-surface');

const sleep = ms => new Promise(r => setTimeout(r, ms));

/* Thẻ câu hỏi thường (trắc nghiệm) và bảng ghép cặp có kéo-thả — dựng thẳng bằng `openEditor`, không qua
   AI, không ghi vào kho cho tới phép đo "lưu xong giữ thứ tự". */
const ARENA = {
  id: 'probe-408-a', title: 'Quang hợp #408', subject: 'Sinh học', grade: '7', topic: 'Quang hợp', template: 'arena',
  description: 'thẻ đo hàng công cụ', tags: [], sourceName: 'probe-408.txt', createdAt: '2026-12-02T09:00:00.000Z',
  questions: [1, 2].map(n => ({
    id: 'q' + n, type: 'multiple-choice', prompt: 'Câu ' + n + ': Quang hợp cần gì?',
    options: [{ id: 'a', text: 'Ánh sáng' }, { id: 'b', text: 'Bóng tối' }, { id: 'c', text: 'Cát' }, { id: 'd', text: 'Đá' }],
    correctOptionId: 'a', explanation: 'Cần ánh sáng.', points: 100
  }))
};
const MATCH = {
  id: 'probe-408-m', title: 'Ghép cặp #408', subject: 'Sinh học', grade: '7', topic: '', template: 'matching',
  description: 'bảng kéo-thả', tags: [], sourceName: 'probe-408.txt', createdAt: '2026-12-02T09:00:00.000Z', questions: [],
  matchingGame: {
    mode: 'columns', pointsPerPair: 100, completionBonus: 200, wrongPenalty: 0, timeBonus: 50,
    bonusUnderSeconds: 60, practiceMode: false,
    pairs: [{ id: 'p1', left: 'Một', right: '1' }, { id: 'p2', left: 'Hai', right: '2' }, { id: 'p3', left: 'Ba', right: '3' }]
  }
};

(async () => {
  const { ws, evaluate, send } = await connect();
  await evaluate(`(async () => {
    const sleep = ms => new Promise(r => setTimeout(r, ms));
    for (let i = 0; i < 40; i++) { if (document.querySelector('#modalRoot .setup-fullscreen')) break; await sleep(100); }
    if (typeof closeSetupWizard === 'function') closeSetupWizard('close');
    window.__errs408 = [];
    window.addEventListener('error', (event) => window.__errs408.push(String(event.message || '')));
    await sleep(250);
    return true;
  })()`);

  const opened = await evaluate(`(async () => {
    const sleep = ms => new Promise(r => setTimeout(r, ms));
    if (typeof closeEditorPage === 'function') closeEditorPage({ cancel: true });
    await sleep(400);
    openEditor(JSON.parse(${JSON.stringify(JSON.stringify(ARENA))}), false, 'cổng đo #408');
    await sleep(900);
    const card = document.querySelector('[data-question-index]');
    const head = card ? card.querySelector('.editor-question-head') : null;
    return {
      page: state.page,
      card: Boolean(card),
      title: Boolean(head && head.querySelector('.editor-question-title')),
      tools: Boolean(head && head.querySelector('.editor-question-tools')),
      directKids: head ? head.children.length : 0
    };
  })()`);
  check('#408a đầu thẻ câu hỏi là HAI cụm (câu nào · làm gì với câu ấy), không phải bảy phần tử rời',
    opened.page === 'editor' && opened.card === true && opened.title === true && opened.tools === true &&
      opened.directKids === 2,
    'phần tử trực tiếp trong đầu thẻ=' + opened.directKids + ' · cụm tiêu đề=' + opened.title +
      ' · cụm công cụ=' + opened.tools);

  /* 1. Bố cục ở bốn kích thước. Số đo phải nói được hai điều: các nút THAO TÁC dính nhau (khe nhỏ), và
     không có gì tràn/chồng. Trước #408, khe giữa hai nút kề nhau là 143px ở 1366 vì `space-between` chia
     khoảng trống cho từng phần tử. */
  const layouts = [];
  for (const width of [1366, 1920, 820, 600]) {
    // Chiều cao cố định 768: màn hình rộng dùng để đo độ GIÃN, nên chiều cao không được đổi theo bề rộng
    // (đặt 820×461 từng làm nút rơi ra ngoài khung nhìn và phép đo "bấm trúng" đỏ oan).
    await send('Emulation.setDeviceMetricsOverride', { width, height: 768, deviceScaleFactor: 1, mobile: false });
    await sleep(350);
    await evaluate(`(async () => {
      const sleep = ms => new Promise(r => setTimeout(r, ms));
      const card = document.querySelector('[data-question-index]');
      const head = card ? card.querySelector('.editor-question-head') : null;
      if (head) head.scrollIntoView({ block: 'center' });
      await sleep(250);
      return 1;
    })()`);
    const measured = await evaluate(`(() => {
      const card = document.querySelector('[data-question-index]');
      const head = card ? card.querySelector('.editor-question-head') : null;
      const title = head ? head.querySelector('.editor-question-title') : null;
      const tools = head ? head.querySelector('.editor-question-tools') : null;
      if (!head || !title || !tools) return { error: 'không có cụm trong thẻ câu hỏi' };
      const box = (el) => { const r = el.getBoundingClientRect(); return { x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height), right: Math.round(r.right), bottom: Math.round(r.bottom) }; };
      const buttons = [...tools.querySelectorAll('button')].map(el => ({ el, ...box(el) }));
      const gaps = buttons.slice(1).map((button, index) => Math.round(button.x - (buttons[index].x + buttons[index].w)));
      // Nút phải NẰM TRONG khung nhìn thì elementFromPoint mới có nghĩa.
      const hit = buttons.map(button => {
        if (button.bottom < 0 || button.y > window.innerHeight) return { label: button.el.getAttribute('aria-label') || '', inView: false, ok: false };
        const found = document.elementFromPoint(button.x + button.w / 2, button.y + button.h / 2);
        return { label: button.el.getAttribute('aria-label') || '', inView: true, ok: Boolean(found && (found === button.el || button.el.contains(found))) };
      });
      const headBox = box(head);
      const titleBox = box(title);
      const toolsBox = box(tools);
      return {
        width: window.innerWidth,
        headW: headBox.w,
        headH: headBox.h,
        maxGap: gaps.length ? Math.max(...gaps) : 0,
        clusterGap: Math.round(toolsBox.x - titleBox.right),
        wrapped: toolsBox.y > titleBox.y,
        minButton: buttons.length ? Math.min(...buttons.map(button => Math.min(button.w, button.h))) : 0,
        allInView: hit.every(item => item.inView),
        allOnTop: hit.every(item => item.ok),
        hitFailures: hit.filter(item => !item.ok).map(item => item.label + '@' + item.inView),
        overflow: document.documentElement.scrollWidth > window.innerWidth + 1,
        headRight: headBox.right
      };
    })()`);
    layouts.push(measured);
  }
  await send('Emulation.setDeviceMetricsOverride', { width: 1366, height: 768, deviceScaleFactor: 1, mobile: false });
  await sleep(250);
  const measuredWidths = layouts.map(item => item.width).join(',');
  check('#408b đo được bố cục ở cả bốn kích thước (1366 · 1920 · 820 · 600)',
    measuredWidths === '1366,1920,820,600',
    'đo được: ' + measuredWidths);
  const spread = layouts.filter(item => !item.error);
  check('#408c trên màn hình RỘNG các nút thao tác vẫn DÍNH nhau (khe ≤ 12px), không bị chia đều chiều ngang',
    spread.length === 4 && spread.every(item => item.maxGap <= 12),
    spread.map(item => item.width + ':' + item.maxGap + 'px').join(' · '));
  check('#408d không có nút nào bị chồng, khuất hoặc bấm trượt; vùng bấm đủ lớn; không tràn ngang',
    spread.length === 4 && spread.every(item => item.overflow === false && item.minButton >= 20) &&
      spread.every(item => item.allOnTop === true),
    spread.map(item => item.width + ':' + (item.allOnTop ? 'trúng' : 'TRƯỢT[' + item.hitFailures.join(';') + ']') +
      '/≥' + item.minButton + 'px').join(' · '));
  check('#408e hàng công cụ tự xuống dòng khi chật, không che tiêu đề câu hỏi',
    spread.length === 4 && spread.every(item => item.clusterGap >= 8 || item.wrapped === true) &&
      spread.every(item => item.headW >= 400),
    spread.map(item => item.width + ':khe cụm=' + item.clusterGap + (item.wrapped ? ' (xuống dòng)' : '')).join(' · '));

  /* 2. Theme tối: đầu thẻ câu hỏi là một nền riêng (`--surface-2`), nên phải đo lại nền + chữ. */
  await evaluate(`(async () => {
    document.documentElement.dataset.theme = 'dark';
    return 1;
  })()`);
  /* Đo NGAY sau khi đổi theme thì nền đang chuyển màu (transition .15s) ⇒ phép đo đọc ra 10 nền sáng dù
     theme tối. POLL tới khi màu đứng yên rồi mới kết luận — đây là chờ hiển thị, không phải nới cổng. */
  let darkReport = await evaluate(auditExpression('.editor-question'));
  for (let i = 0; i < 10 && (darkReport.light.length || darkReport.low.length); i += 1) {
    await sleep(150);
    darkReport = await evaluate(auditExpression('.editor-question'));
  }
  check('#408f đầu thẻ câu hỏi ở theme TỐI: không nền sáng, không chữ dưới 4,5:1',
    darkReport.light.length === 0 && darkReport.low.length === 0,
    'nền sáng=' + darkReport.light.length + ' · chữ dưới 4,5:1=' + darkReport.low.length +
      (darkReport.low.length ? ' · ' + JSON.stringify(darkReport.low.slice(0, 2)) : ''));
  await evaluate(`(() => { document.documentElement.dataset.theme = ''; return 1; })()`);

  /* 3. KÉO-THẢ: thả vào đúng chỗ cũ KHÔNG được đánh dấu bẩn; thả sang chỗ khác thì phải bẩn. */
  const dragResult = await evaluate(`(async () => {
    const sleep = ms => new Promise(r => setTimeout(r, ms));
    if (typeof closeEditorPage === 'function') closeEditorPage({ cancel: true });
    await sleep(500);
    openEditor(JSON.parse(${JSON.stringify(JSON.stringify(MATCH))}), false, 'cổng đo kéo-thả #408');
    await sleep(900);
    const rows = () => [...document.querySelectorAll('.matching-pair-row')];
    const dirty = () => {
      const bar = document.querySelector('[data-editor-save-bar]');
      return bar ? bar.dataset.dirty : '?';
    };
    const hint = () => {
      const node = document.querySelector('[data-editor-save-hint]');
      return node ? node.textContent.replace(/\\s+/g, ' ').trim() : '';
    };
    const drag = (fromIndex, toIndex, ratio) => {
      const list = rows();
      const handle = list[fromIndex].querySelector('[data-pair-drag]');
      if (!handle) return false;
      const dt = new DataTransfer();
      handle.dispatchEvent(new DragEvent('dragstart', { bubbles: true, cancelable: true, dataTransfer: dt }));
      const target = rows()[toIndex];
      const rect = target.getBoundingClientRect();
      const x = rect.left + rect.width / 2;
      const y = rect.top + rect.height * ratio;
      target.dispatchEvent(new DragEvent('dragover', { bubbles: true, cancelable: true, dataTransfer: dt, clientX: x, clientY: y }));
      target.dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: dt, clientX: x, clientY: y }));
      return true;
    };
    const start = { dirty: dirty(), hint: hint(), rows: rows().length, order: rows().map(r => r.dataset.pairId).join(',') };
    // Thả câu 1 vào NỬA TRÊN của chính nó: vị trí không đổi.
    drag(0, 0, 0.25);
    await sleep(300);
    const afterNoop = { dirty: dirty(), hint: hint(), order: rows().map(r => r.dataset.pairId).join(',') };
    // Thả câu 1 xuống NỬA DƯỚI của câu 3: vị trí đổi thật.
    drag(0, 2, 0.85);
    await sleep(300);
    const afterMove = { dirty: dirty(), hint: hint(), order: rows().map(r => r.dataset.pairId).join(',') };
    return { start, afterNoop, afterMove, hasPredicate: typeof editorHasUnsavedChanges === 'function', predicate: typeof editorHasUnsavedChanges === 'function' ? editorHasUnsavedChanges() : null };
  })()`);
  check('#408g thả vào ĐÚNG chỗ cũ ⇒ không đánh dấu bẩn (không có gì để lưu)',
    !dragResult.start.error && dragResult.start.dirty === '0' && dragResult.afterNoop.dirty === '0' &&
      dragResult.afterNoop.order === dragResult.start.order,
    'đầu=' + dragResult.start.dirty + ' · sau khi thả tại chỗ=' + dragResult.afterNoop.dirty +
      ' · thứ tự=' + dragResult.afterNoop.order);
  check('#408h kéo đổi thứ tự thật ⇒ thanh lưu báo "Có thay đổi chưa lưu" và thứ tự mới hiện trên màn hình',
    dragResult.afterMove.dirty === '1' && /Có thay đổi chưa lưu/u.test(dragResult.afterMove.hint) &&
      dragResult.afterMove.order === 'p2,p3,p1',
    'cờ=' + dragResult.afterMove.dirty + ' · "' + dragResult.afterMove.hint + '" · thứ tự=' +
      dragResult.afterMove.order);
  check('#408i cờ chưa lưu đọc được từ ngoài (`editorHasUnsavedChanges`) cho cảnh báo rời trang',
    dragResult.hasPredicate === true && dragResult.predicate === true,
    'có hàm=' + dragResult.hasPredicate + ' · đang bẩn=' + dragResult.predicate);

  /* 4. Rời trang khi còn thay đổi ⇒ phải hỏi; lưu xong ⇒ thứ tự mới xuống đĩa. */
  const leave = await evaluate(`(async () => {
    const sleep = ms => new Promise(r => setTimeout(r, ms));
    const asked = [];
    window.confirmAction = async (message) => { asked.push(String(message || '')); return false; };
    const back = document.querySelector('[data-editor-back]');
    if (back) back.click();
    await sleep(600);
    return { asked: asked, page: state.page, stillEditor: Boolean(document.querySelector('[data-editor-save-bar]')) };
  })()`);
  check('#408j bấm quay lại khi còn thay đổi ⇒ hiện câu hỏi "Rời trình chỉnh sửa?" (chọn Ở LẠI thì vẫn ở trang soạn)',
    leave.asked.length === 1 && /Rời trình chỉnh sửa/u.test(leave.asked[0]) && leave.page === 'editor',
    'số lần hỏi=' + leave.asked.length + ' · "' + String(leave.asked[0] || '').slice(0, 60) + '" · trang=' + leave.page);

  const saved = await evaluate(`(async () => {
    const sleep = ms => new Promise(r => setTimeout(r, ms));
    window.confirmAction = async () => true;
    const save = document.getElementById('saveGameBtn');
    if (!save) return { error: 'không có nút lưu' };
    save.click();
    await sleep(2600);
    const list = (await desktop.call('getLibrary')).games || [];
    const game = list.find(item => /Ghép cặp #408/u.test(String(item.title || ''))) || null;
    return {
      gameId: game ? game.id : '',
      order: game && game.matchingGame ? game.matchingGame.pairs.map(pair => pair.id).join(',') : '',
      pairText: game && game.matchingGame ? game.matchingGame.pairs.map(pair => pair.left).join(',') : '',
      page: state.page
    };
  })()`);
  check('#408k lưu xong ⇒ thứ tự mới nằm đúng trong kho (p2,p3,p1 · "Hai,Ba,Một")',
    !saved.error && saved.order === 'p2,p3,p1' && saved.pairText === 'Hai,Ba,Một',
    saved.error ? saved.error : 'thứ tự=' + saved.order + ' · vế trái=' + saved.pairText +
      ' · trang=' + saved.page);

  const cleaned = await evaluate(`(async () => {
    const sleep = ms => new Promise(r => setTimeout(r, ms));
    const list = (await desktop.call('getLibrary')).games || [];
    const ids = list.filter(item => /Ghép cặp #408|Quang hợp #408/u.test(String(item.title || ''))).map(item => item.id);
    if (ids.length) await desktop.call('deleteGames', ids);
    await sleep(400);
    const after = (await desktop.call('getLibrary')).games || [];
    const leftover = after.filter(item => /Ghép cặp #408|Quang hợp #408/u.test(String(item.title || ''))).length;
    if (typeof closeEditorPage === 'function') closeEditorPage({ cancel: true });
    await sleep(400);
    await refreshDb();
    navigate('lesson-games');
    await sleep(600);
    return { removed: ids.length, leftover: leftover };
  })()`);
  check('#408l dọn sạch trò tạm của lượt đo (không để rác trong Thư viện)',
    cleaned.leftover === 0, 'đã xoá ' + cleaned.removed + ' trò · còn ' + cleaned.leftover);

  const errors = await evaluate(`window.__errs408 || []`);
  check('#408 không có lỗi JavaScript nào trong suốt lượt đo',
    Array.isArray(errors) && errors.length === 0, JSON.stringify(errors));

  const passed = results.filter(item => item.ok).length;
  console.log('\nui-editor-question-row-check: ' + passed + '/' + results.length + ' passed');
  if (passed !== results.length) process.exitCode = 1;
  void sleep;
  ws.close();
  process.exit(process.exitCode || 0);
})();
