#!/usr/bin/env node
/**
 * #380 — "Huỷ" trong hộp thoại xác nhận phải THẬT SỰ huỷ.
 *
 * Lỗi gốc: `window.confirm` của bản Tauri là dialog plugin **bất đồng bộ** — nó trả một Promise.
 * Mã cũ viết `if (!confirm(...)) return;`, mà `!Promise` luôn là `false`, nên câu trả lời của
 * người dùng không bao giờ được đọc: bấm **Huỷ** vẫn xoá giáo án (và "Rời trình chỉnh sửa?" vẫn
 * làm mất bài đang sửa).
 *
 * Cổng này không thể bấm hộp thoại native, nên nó thay `window.confirm` bằng chính hai hình dạng
 * mà app gặp thật — `Promise` (Tauri) và boolean (Electron) — và đòi:
 *
 *   1. `Promise<false>` ⇒ KHÔNG có gì bị xoá, không có toast, danh sách còn nguyên;
 *   2. `Promise<true>`  ⇒ xoá đúng 3 giáo án đã chọn;
 *   3. boolean `false` (Electron) ⇒ cũng không xoá gì;
 *   4. boolean `true` ⇒ xoá.
 *
 * Trước khi sửa, (1) và (3) đều ĐỎ: danh sách mất 3 giáo án dù người dùng bấm Huỷ.
 *
 * Usage: `node tests/ui/ui-confirm-cancel-check.js [port]`. Cần một app đang chạy với
 * `--remote-debugging-port`. Cổng tự tạo và tự xoá các tài liệu thử của mình.
 */
process.argv[2] = process.argv[2] || process.env.CDP_PORT || '9407';

const fs = require('node:fs');
const { connect, check, results } = require('../manual/lib/ui-check-lib');

const SEED_COUNT = 3;

const seed = String.raw`(async () => {
  const ids = [];
  for (let i = 1; i <= ${SEED_COUNT}; i++) {
    const text = 'Tài liệu thử của cổng #380, số ' + i + '. Nội dung không phải dữ liệu thật của học sinh.';
    const stored = await desktop.call('saveLessonDocument', {
      name: 'Cổng 380 — tài liệu thử ' + i + '.txt', ext: 'txt',
      text, characters: text.length, sizeBytes: text.length,
    });
    ids.push(stored.id);
  }
  return ids;
})()`;

const SNAPSHOT = String.raw`(() => {
  const docs = Array.isArray(state.lessonLibrary) ? state.lessonLibrary : [];
  const seedIds = window.__seedIds || [];
  return {
    page: state.page,
    total: docs.length,
    seedAlive: seedIds.filter((id) => docs.some((document) => document.id === id)).length,
    selected: state.lessonSelection instanceof Set ? state.lessonSelection.size : 0,
    toast: (document.querySelector('.toast') || {}).textContent || '',
    boxes: document.querySelectorAll('[data-action="lesson-select"]').length,
  };
})()`;

(async () => {
  const c = await connect();
  await c.settle(800);
  await c.send('Emulation.setDeviceMetricsOverride', { width: 1366, height: 768, deviceScaleFactor: 1, mobile: false });
  await c.settle(500);

  // Dọn trước: bỏ mọi "tài liệu thử" còn sót của lần chạy hỏng trước.
  await c.evaluate(`window.__errs = []; window.addEventListener('error', (e) => window.__errs.push(String(e.message))); 1`);
  await c.evaluate(String.raw`(async () => {
    const docs = await desktop.call('listLessonLibrary').catch(() => []);
    const stale = (Array.isArray(docs) ? docs : []).filter((d) => /^Cổng 380 — tài liệu thử /u.test(d.name || ''));
    if (stale.length) await desktop.call('deleteLessonDocuments', stale.map((d) => d.id));
    return stale.length;
  })()`).catch(() => 0);

  const ids = await c.evaluate(seed);
  await c.evaluate(`window.__seedIds = ${JSON.stringify(ids)}`);
  check('tạo được 3 tài liệu thử (dữ liệu tổng hợp, không phải dữ liệu học sinh)', ids.length === SEED_COUNT, ids.length + ' tài liệu');

  await c.evaluate(`document.querySelector('.nav-item[data-page="lesson-plans"]').click(); 1`);
  await c.settle(1500);

  // Chọn lại đúng 3 tài liệu thử. PHAI bỏ tick của mọi ô trước: một lượt "Huỷ" không xoá
  // nhưng cũng không bỏ chọn, nên các ô vẫn đang tick và một lần click sẽ là BỎ tick — đo được
  // đúng lỗi này ở lượt thứ ba (nút Xoá bị disable nên không có gì xảy ra).
  const pickSeedDocs = async () => {
    await c.evaluate(`(() => { if (state.lessonSelection instanceof Set) state.lessonSelection.clear(); return 1; })()`);
    await c.evaluate(String.raw`(() => {
      const boxes = [...document.querySelectorAll('[data-action="lesson-select"]')];
      boxes.filter((box) => box.checked).forEach((box) => box.click());
      return 1;
    })()`);
    await c.settle(350);
    await c.evaluate(String.raw`(() => {
      const ids = window.__seedIds || [];
      const boxes = [...document.querySelectorAll('[data-action="lesson-select"]')];
      boxes.filter((box) => ids.includes(box.dataset.id)).forEach((box) => { if (!box.checked) box.click(); });
      return 1;
    })()`);
    await c.settle(500);
  };

  const base = await c.evaluate(SNAPSHOT);
  if (base.page !== 'lesson-plans' || base.boxes < SEED_COUNT) {
    console.error('REFUSE: không ở trang Giáo án với 3 ô chọn — ' + JSON.stringify(base));
    process.exit(2);
  }

  // 1. Promise<false> — hình dạng THẬT của confirm() trong bản Tauri.
  await pickSeedDocs();
  const beforeCancel = await c.evaluate(SNAPSHOT);
  if (beforeCancel.selected !== SEED_COUNT) {
    console.error('REFUSE: chưa chọn được 3 giáo án (' + beforeCancel.selected + ')');
    process.exit(2);
  }
  await c.evaluate(`window.confirm = () => Promise.resolve(false); 1`);
  await c.evaluate(`document.querySelector('#lessonDeleteSelectedBtn').click(); 1`);
  await c.settle(1800);
  const afterPromiseCancel = await c.evaluate(SNAPSHOT);
  check('Promise<false> (Tauri, bấm Huỷ) ⇒ KHÔNG xoá gì: 3 tài liệu còn nguyên, không toast',
    afterPromiseCancel.seedAlive === SEED_COUNT && !/Đã xoá/u.test(afterPromiseCancel.toast),
    'còn ' + afterPromiseCancel.seedAlive + '/3 · toast="' + afterPromiseCancel.toast + '"');

  // 2. boolean false — hình dạng của Electron/browser.
  await pickSeedDocs();
  await c.evaluate(`window.confirm = () => false; 1`);
  await c.evaluate(`document.querySelector('#lessonDeleteSelectedBtn').click(); 1`);
  await c.settle(1800);
  const afterSyncCancel = await c.evaluate(SNAPSHOT);
  check('false đồng bộ (Electron, bấm Huỷ) ⇒ cũng KHÔNG xoá gì',
    afterSyncCancel.seedAlive === SEED_COUNT && !/Đã xoá/u.test(afterSyncCancel.toast),
    'còn ' + afterSyncCancel.seedAlive + '/3 · toast="' + afterSyncCancel.toast + '"');

  // 3. Promise<true> — đồng ý thì phải xoá đúng 3.
  await pickSeedDocs();
  await c.evaluate(`window.confirm = () => Promise.resolve(true); 1`);
  await c.evaluate(`document.querySelector('#lessonDeleteSelectedBtn').click(); 1`);
  await c.settle(2200);
  const afterPromiseOk = await c.evaluate(SNAPSHOT);
  check('Promise<true> (Tauri, bấm đồng ý) ⇒ xoá đúng 3 tài liệu đã chọn',
    afterPromiseOk.seedAlive === 0 && /Đã xoá 3 giáo án/u.test(afterPromiseOk.toast),
    'còn ' + afterPromiseOk.seedAlive + '/3 · toast="' + afterPromiseOk.toast + '"');
  check('sau khi xoá, thanh chọn trở về trạng thái rỗng (không giữ id đã chết)',
    afterPromiseOk.selected === 0, 'đã chọn ' + afterPromiseOk.selected);

  // 4. boolean true — đường của Electron vẫn phải xoá được (không sửa quá tay).
  const ids2 = await c.evaluate(seed);
  await c.evaluate(`window.__seedIds = ${JSON.stringify(ids2)}`);
  await c.settle(400);
  await c.evaluate(`document.querySelector('.nav-item[data-page="lesson-plans"]').click(); 1`);
  await c.settle(1200);
  await pickSeedDocs();
  await c.evaluate(`window.confirm = () => true; 1`);
  await c.evaluate(`document.querySelector('#lessonDeleteSelectedBtn').click(); 1`);
  await c.settle(2200);
  const afterSyncOk = await c.evaluate(SNAPSHOT);
  check('true đồng bộ (Electron, bấm đồng ý) ⇒ vẫn xoá đúng 3',
    afterSyncOk.seedAlive === 0, 'còn ' + afterSyncOk.seedAlive + '/3 · toast="' + afterSyncOk.toast + '"');

  // 5. #410 — runtime TỪ CHỐI `confirm()` (Tauri thiếu quyền `dialog:allow-message`: Promise reject).
  //    Đo trên bản đóng gói: lỗi ấy ném vào chỗ bấm nút, nên bấm "Xoá" KHÔNG hiện hộp thoại nào,
  //    KHÔNG xoá gì, KHÔNG toast — thao tác xoá chết lặng. Giờ phải rơi về hộp thoại TRONG app.
  const ids3 = await c.evaluate(seed);
  await c.evaluate(`window.__seedIds = ${JSON.stringify(ids3)}`);
  await c.evaluate(`document.querySelector('.nav-item[data-page="lesson-plans"]').click(); 1`);
  await c.settle(1200);
  const askState = String.raw`(() => {
    const overlay = document.querySelector('.ask-confirm-backdrop');
    const ok = overlay && overlay.querySelector('[data-ask-ok]');
    const message = overlay && overlay.querySelector('.ask-confirm-message');
    return {
      open: Boolean(overlay),
      message: message ? String(message.textContent || '').trim() : '',
      buttons: overlay ? [...overlay.querySelectorAll('.modal-foot .btn')].map((b) => String(b.textContent || '').trim()) : [],
      inViewport: (() => {
        if (!ok) return false;
        const box = ok.getBoundingClientRect();
        const hit = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
        return box.width > 0 && box.height > 0 && box.top >= 0 && box.bottom <= window.innerHeight &&
          (hit === ok || ok.contains(hit));
      })(),
    };
  })()`;
  await pickSeedDocs();
  await c.evaluate(`window.confirm = () => Promise.reject(new Error('Command plugin:dialog|message not allowed by ACL')); 1`);
  await c.evaluate(`document.querySelector('#lessonDeleteSelectedBtn').click(); 1`);
  await c.settle(1200);
  const askOpen = await c.evaluate(askState);
  check('ACL từ chối confirm() ⇒ hộp thoại TRONG app hiện ra với đúng câu hỏi xoá',
    askOpen.open && /Xoá 3 giáo án/u.test(askOpen.message) && askOpen.buttons.join(',') === 'Huỷ,Đồng ý',
    JSON.stringify({ open: askOpen.open, message: askOpen.message.slice(0, 80), buttons: askOpen.buttons }));
  check('nút "Đồng ý" của hộp thoại trong app nằm trong màn hình và bấm trúng được',
    askOpen.inViewport, 'nút không bấm trúng được hoặc nằm ngoài màn hình');

  const askCancel = await c.evaluate(`(() => { const b = document.querySelector('.ask-confirm-backdrop [data-ask-cancel]'); if (!b) return false; b.click(); return true; })()`);
  await c.settle(600);
  const afterAskCancel = await c.evaluate(`(async () => {
    const docs = (await desktop.call('listLessonLibrary').catch(() => [])) || [];
    return { open: Boolean(document.querySelector('.ask-confirm-backdrop')),
      alive: (window.__seedIds || []).filter((id) => docs.some((d) => d.id === id)).length,
      toast: (document.querySelector('.toast') || {}).textContent || '' };
  })()`);
  check('bấm "Huỷ" trong hộp thoại ấy ⇒ KHÔNG xoá gì, hộp thoại đóng',
    askCancel && !afterAskCancel.open && afterAskCancel.alive === SEED_COUNT,
    'mở=' + afterAskCancel.open + ' · còn ' + afterAskCancel.alive + '/3 · toast="' + afterAskCancel.toast + '"');

  await pickSeedDocs();
  await c.evaluate(`document.querySelector('#lessonDeleteSelectedBtn').click(); 1`);
  await c.settle(1000);
  const askOk = await c.evaluate(`(() => { const b = document.querySelector('.ask-confirm-backdrop [data-ask-ok]'); if (!b) return false; b.click(); return true; })()`);
  await c.settle(2000);
  const afterAskOk = await c.evaluate(`(async () => {
    const docs = (await desktop.call('listLessonLibrary').catch(() => [])) || [];
    return { open: Boolean(document.querySelector('.ask-confirm-backdrop')),
      alive: (window.__seedIds || []).filter((id) => docs.some((d) => d.id === id)).length,
      toast: (document.querySelector('.toast') || {}).textContent || '' };
  })()`);
  check('bấm "Đồng ý" trong hộp thoại ấy ⇒ xoá đúng 3 (không phải huỷ lặng)',
    askOk && !afterAskOk.open && afterAskOk.alive === 0 && /Đã xoá 3 giáo án/u.test(afterAskOk.toast),
    'mở=' + afterAskOk.open + ' · còn ' + afterAskOk.alive + '/3 · toast="' + afterAskOk.toast + '"');

  // Esc cũng phải là huỷ, và KHÔNG để lại một `keydown` bắt phím của trang sau khi hộp thoại đóng.
  const ids4 = await c.evaluate(seed);
  await c.evaluate(`window.__seedIds = ${JSON.stringify(ids4)}`);
  await c.evaluate(`document.querySelector('.nav-item[data-page="lesson-plans"]').click(); 1`);
  await c.settle(1200);
  await pickSeedDocs();
  await c.evaluate(`document.querySelector('#lessonDeleteSelectedBtn').click(); 1`);
  await c.settle(900);
  const escKey = await c.evaluate(`(() => {
    const overlay = document.querySelector('.ask-confirm-backdrop');
    if (!overlay) return false;
    overlay.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    return true;
  })()`);
  await c.settle(600);
  const afterEsc = await c.evaluate(`(async () => {
    const docs = (await desktop.call('listLessonLibrary').catch(() => [])) || [];
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
    return { open: Boolean(document.querySelector('.ask-confirm-backdrop')),
      alive: (window.__seedIds || []).filter((id) => docs.some((d) => d.id === id)).length };
  })()`);
  check('Esc trong hộp thoại ấy ⇒ huỷ (không xoá) và không để lại phím Enter treo trên trang',
    escKey && !afterEsc.open && afterEsc.alive === SEED_COUNT,
    'mở=' + afterEsc.open + ' · còn ' + afterEsc.alive + '/3');

  const errs = await c.evaluate(`(window.__errs || []).slice(-4)`);
  check('không có lỗi JavaScript nào trong suốt các lượt', errs.length === 0, JSON.stringify(errs));

  // Dọn: xoá mọi tài liệu thử còn lại.
  const left = await c.evaluate(String.raw`(async () => {
    const docs = await desktop.call('listLessonLibrary').catch(() => []);
    // #410: quét CẢ hai tiền tố (380 của cổng cũ, 410 của hộp thoại trong app mới). Chỉ đụng vào
    // tài liệu do chính cổng này tạo — giáo án thật của giáo viên không khớp mẫu.
    const isSeed = (doc) => /^Cổng (380|410) /u.test(String((doc && doc.name) || ''));
    const stale = (Array.isArray(docs) ? docs : []).filter(isSeed);
    if (stale.length) await desktop.call('deleteLessonDocuments', stale.map((d) => d.id));
    const rest = (await desktop.call('listLessonLibrary').catch(() => [])) || [];
    return (Array.isArray(rest) ? rest : []).filter(isSeed).length;
  })()`);
  await c.evaluate(`document.querySelector('.nav-item[data-page="lesson-plans"]').click(); 1`);
  await c.settle(900);
  check('cổng dọn sạch tài liệu thử của chính nó', left === 0, left + ' tài liệu còn lại');

  try {
    fs.mkdirSync('tests/ui/shots', { recursive: true });
    const raw = await c.send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync('tests/ui/shots/lesson-confirm-cancel-380.png', Buffer.from((raw.result || raw).data, 'base64'));
  } catch (error) {
    console.log('  (không chụp được ảnh: ' + error.message + ')');
  }
  await c.send('Emulation.clearDeviceMetricsOverride', {});

  const failed = results.filter((row) => !row.ok).length;
  console.log('\nui-confirm-cancel-check: ' + (results.length - failed) + '/' + results.length + ' passed');
  process.exit(failed ? 1 : 0);
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
