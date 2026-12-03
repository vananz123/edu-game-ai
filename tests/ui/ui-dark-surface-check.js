#!/usr/bin/env node
/**
 * #383 — theme tối không được còn "chỗ trắng", và chữ phải đọc được.
 *
 * Yêu cầu nguyên văn: "giao diện tối khá tệ, có nhiều chỗ bị trắng, và dùng màu không đẹp".
 *
 * Hai câu hỏi, đo trên từng bề mặt thật của app (7 trang + 5 bước wizard + trình soạn + hai
 * modal), ở 1366x768:
 *   1. có phần tử nào NỀN SÁNG (luminance > 0,35, diện tích ≥ 800px²) nằm giữa theme tối không;
 *   2. có chữ nào tương phản < 4,5:1 với nền hiệu dụng của nó không (sàn #181).
 *
 * Nền được TÍNH ALPHA, trộn từ `<body>` xuống: chip và pill trong app là `rgba(255,255,255,.06)`,
 * đọc thẳng `backgroundColor` sẽ báo nhầm chúng thành "nền trắng".
 *
 * Trước #383, lần đo đầu tiên ra **63 phần tử nền sáng** chỉ thuộc bốn lớp component
 * (`.btn-secondary` 16×, `.quick-action` 6×, `.quick-icon`/`.quick-copy` 2×, `.d-badge-secondary`)
 * và sau khi sửa tiếp là `.wizard-item-*` (mỗi thẻ 120 233px²), `.field` (7 ô nhập trắng + nhãn
 * 1,87:1), `.editor-art-slots` (156 581px²) cùng ba ô chữ của trình soạn câu hỏi ở **1,32:1**.
 *
 * Usage: `node tests/ui/ui-dark-surface-check.js [port]`.
 */
process.argv[2] = process.argv[2] || process.env.CDP_PORT || '9417';

const fs = require('node:fs');
const { connect, check, results } = require('../manual/lib/ui-check-lib');
const { auditExpression } = require('./lib/dark-surface');

const LIMIT_LIGHT = 0;
const LIMIT_LOW = 0;

const openEditor = `(() => {
  document.querySelector('.nav-item[data-page="library"]').click();
  return 1;
})()`;

const editFirstGame = `(() => {
  const card = document.querySelector('[data-game-card]');
  if (!card) return false;
  const menu = card.querySelector('[data-menu-toggle]');
  if (menu) menu.click();
  const edit = document.querySelector('[role="menu"] [data-action="edit"]');
  if (edit) { edit.click(); return true; }
  return false;
})()`;

(async () => {
  const c = await connect();
  await c.settle(900);
  await c.send('Emulation.setDeviceMetricsOverride', { width: 1366, height: 768, deviceScaleFactor: 1, mobile: false });
  await c.settle(400);

  await c.evaluate(`(() => {
    if (state.settings && state.settings.preferences) state.settings.preferences.theme = 'dark';
    applyTheme('dark');
    return document.documentElement.dataset.theme;
  })()`);
  await c.settle(500);
  const theme = await c.evaluate(`document.documentElement.dataset.theme`);
  if (theme !== 'dark') {
    console.error('REFUSE: không bật được theme tối (dataset.theme = "' + theme + '")');
    process.exit(2);
  }

  const shots = 'tests/ui/shots/dark';
  fs.mkdirSync(shots, { recursive: true });
  const report = [];

  const visit = async (label, action, selector) => {
    if (action) await c.evaluate(action);
    await c.settle(1400);
    const res = await c.evaluate(auditExpression(selector));
    const state = await c.evaluate(`(() => ({ page: (typeof state !== 'undefined' && state.page) || '', theme: document.documentElement.dataset.theme }))()`);
    if (state.theme !== 'dark') {
      console.error('REFUSE: theme bị đổi về "' + state.theme + '" khi ở ' + label);
      process.exit(2);
    }
    report.push({ label, page: state.page, light: res.light, low: res.low });
    const raw = await c.send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(shots + '/' + label + '-after.png', Buffer.from((raw.result || raw).data, 'base64'));
  };

  // 1. Bảy trang cấp 1.
  for (const page of ['library', 'lesson-plans', 'create-wizard', 'create', 'my-projects', 'sessions', 'settings']) {
    await visit(page, `(() => { document.querySelector('.nav-item[data-page="${page}"]')?.click(); return 1; })()`);
  }

  // 2. Các bước của wizard (mở một dự án đã lưu rồi đi qua từng bước). #406: bước 3+4 gộp còn một mục
  // "Chọn trò chơi & cấu hình", nên danh sách dưới đây chỉ còn những mục thật sự có trên thanh bước.
  await c.evaluate(`(() => { document.querySelector('.nav-item[data-page="create-wizard"]').click(); const b = document.querySelector('[data-wizard-open]'); if (b) b.click(); return 1; })()`);
  await c.settle(1400);
  for (const step of ['input', 'analyze', 'recommend', 'generate']) {
    const moved = await c.evaluate(`(() => { const b = document.querySelector('[data-wizard-goto="${step}"]'); if (!b || b.disabled) return false; b.click(); return true; })()`);
    if (!moved) {
      // Bước bị khoá vì chưa phân tích xong: bỏ qua, nhưng NÓI RA, không im lặng.
      console.log('  (bỏ qua bước wizard "' + step + '": chưa mở khoá)');
      continue;
    }
    await visit('wizard-' + step);
  }

  // 3. Trình soạn trò chơi (trang con, mở từ thẻ trong Thư viện).
  await visit('editor-list', openEditor);
  const inEditor = await c.evaluate(editFirstGame);
  if (!inEditor) {
    console.error('REFUSE: không mở được trình soạn từ thẻ đầu tiên của Thư viện');
    process.exit(2);
  }
  /* #384: bảng Ghép cặp có khung `.correct-select` chỉ hiện khi `#editTemplate` là matching —
     trước đây bề mặt này được đo *may rủi*, tuỳ trò nào đứng đầu thư viện, nên một chỗ 1,7:1 đã
     lọt qua 29/29. Cổng phải TỰ DỰNG trạng thái nó đo. */
  const switched = await c.evaluate(`(() => {
    const select = document.querySelector('#editTemplate');
    if (!select) return null;
    const was = select.value;
    select.value = 'matching';
    if (select.value !== 'matching') return null;
    select.dispatchEvent(new Event('change', { bubbles: true }));
    return was;
  })()`);
  if (switched === null) {
    console.error('REFUSE: không đổi được mẫu trò chơi sang Ghép cặp để đo bảng Ghép cặp');
    process.exit(2);
  }
  await c.settle(700);
  const matchingPanel = await c.evaluate(`!!document.querySelector('.correct-select label')`);
  if (!matchingPanel) {
    console.error('REFUSE: mẫu Ghép cặp được chọn nhưng bảng Ghép cặp không hiện ra');
    process.exit(2);
  }
  await visit('editor-matching');
  await visit('editor');
  /* Đổi mẫu làm trang soạn "bẩn"; rời trang sẽ hỏi "Rời trình chỉnh sửa?" bằng hộp thoại
     NATIVE (confirm của Tauri), mà cổng không bấm được hộp thoại hệ điều hành. Dọn cờ bẩn
     thay vì để cổng treo — đây là dọn dẹp của cổng, không phải thay đổi sản phẩm. */
  await c.evaluate(`(() => { const bar = document.querySelector('[data-editor-save-bar]'); if (bar) bar.dataset.dirty = '0'; return 1; })()`);

  // 4. Modal tài khoản (khách hoặc thành viên — cả hai đều đã có bản tối).
  await c.evaluate(`(() => { document.querySelector('.nav-item[data-page="library"]').click(); return 1; })()`);
  await c.settle(900);
  const opened = await c.evaluate(`(() => { const b = document.querySelector('.sidebar-user'); if (b) b.click(); return !!b; })()`);
  if (opened) await visit('account-modal', null, '#modalRoot');
  else console.log('  (bỏ qua modal tài khoản: không thấy nút người dùng)');

  // 4b. Hộp thoại trong app của #381 (askText) — bề mặt mới, phải tối như phần còn lại.
  await c.evaluate(`(() => { document.querySelector('#modalRoot .modal [data-close]')?.click(); return 1; })()`);
  await c.settle(500);
  await c.evaluate(`askText({ title: 'Đổi tên người chơi', label: 'Tên', value: 'Cổng 383', hint: 'Kiểm theme tối.' }); 1`);
  await c.settle(700);
  await visit('ask-text', null, '#modalRoot');
  await c.evaluate(`document.querySelector('.ask-text-backdrop [data-ask-cancel]')?.click(); 1`);
  await c.settle(400);

  // ---- Báo cáo ----
  let lightTotal = 0;
  let lowTotal = 0;
  for (const surface of report) {
    const worstLight = surface.light.slice(0, 3).map((i) => i.rgb + ' ' + i.area + 'px² ' + i.sig.slice(0, 52));
    const worstLow = surface.low.slice(0, 3).map((i) => i.ratio + ':1 ' + i.sig.slice(0, 40) + ' "' + i.text.slice(0, 18) + '"');
    lightTotal += surface.light.length;
    lowTotal += surface.low.length;
    check(surface.label + ': không còn nền sáng ở theme tối',
      surface.light.length <= LIMIT_LIGHT,
      surface.light.length + ' chỗ' + (worstLight.length ? ' — ' + worstLight.join(' | ') : ''));
    check(surface.label + ': mọi chữ đạt ≥ 4,5:1',
      surface.low.length <= LIMIT_LOW,
      surface.low.length + ' chỗ' + (worstLow.length ? ' — ' + worstLow.join(' | ') : ''));
  }

  check('không còn nền sáng nào trên TOÀN BỘ ' + report.length + ' bề mặt đã đo',
    lightTotal <= LIMIT_LIGHT, lightTotal + ' phần tử');
  check('không còn chữ dưới 4,5:1 trên toàn bộ bề mặt',
    lowTotal <= LIMIT_LOW, lowTotal + ' chỗ');
  check('theme vẫn là "dark" sau khi đi hết các bề mặt (không bị reset giữa đường)',
    (await c.evaluate(`document.documentElement.dataset.theme`)) === 'dark', '');

  fs.writeFileSync(shots + '/report.json', JSON.stringify(report, null, 1));
  await c.send('Emulation.clearDeviceMetricsOverride', {});

  const failed = results.filter((row) => !row.ok).length;
  console.log('\nui-dark-surface-check: ' + (results.length - failed) + '/' + results.length + ' passed');
  console.log('  (nền sáng: ' + lightTotal + ' · chữ <4,5:1: ' + lowTotal + ' · bề mặt đo: ' + report.length + ')');
  process.exit(failed ? 1 : 0);
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
