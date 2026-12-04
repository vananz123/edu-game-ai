// #412 — cổng đo ẩn/hiện khối "Tài liệu của tôi" trên app THẬT.
process.argv[2] = process.argv[2] || process.env.CDP_PORT || '9412';
const fs = require('node:fs');
const { connect, check, results } = require('../manual/lib/ui-check-lib');

const SEED_COUNT = 3;

const seed = String.raw`(async () => {
  const ids = [];
  for (let i = 1; i <= ${SEED_COUNT}; i++) {
    const text = 'Tài liệu thử của cổng #412, số ' + i + '. Nội dung tổng hợp, không phải dữ liệu học sinh.';
    const stored = await desktop.call('saveLessonDocument', {
      name: 'Cổng 412 — tài liệu thử ' + i + '.txt', ext: 'txt',
      text, characters: text.length, sizeBytes: text.length,
    });
    ids.push(stored.id);
  }
  return ids;
})()`;

/**
 * Đo cả HÌNH lẫn trạng thái: khối tài liệu có chiếm chỗ không, cột chat rộng bao nhiêu, nút "hiện" có
 * thật bấm được không. `data-lesson-docs` là nguồn sự thật của CSS; localStorage là thứ sống qua lần mở app.
 */
const PROBE = String.raw`(() => {
  const rect = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height), x: Math.round(r.left) }; };
  const section = document.querySelector('[data-lesson-docs-panel]');
  const listCol = document.querySelector('.lesson-list-col');
  const chatCol = document.querySelector('.lesson-chat-col');
  const hide = document.querySelector('[data-lesson-docs-hide]');
  const reveal = document.querySelector('[data-lesson-docs-show]');
  const revealBox = reveal ? reveal.getBoundingClientRect() : null;
  const revealHit = reveal ? document.elementFromPoint(revealBox.x + revealBox.width / 2, revealBox.y + revealBox.height / 2) : null;
  return {
    state: document.documentElement.getAttribute('data-lesson-docs'),
    stored: (() => { try { return localStorage.getItem('edugame.lessonDocs'); } catch { return 'blocked'; } })(),
    sectionDisplay: section ? getComputedStyle(section).display : 'missing',
    /* Khi CỘT cha bị display:none, chính <section> vẫn báo display "block" — cái mất là hộp của nó.
       Đo hộp (0px) chứ không đo display của con: đây là phép đo "người dùng còn thấy nó không". */
    sectionVisible: section ? section.getBoundingClientRect().width > 0 : false,
    section: rect(section),
    listColDisplay: listCol ? getComputedStyle(listCol).display : 'missing',
    listCol: rect(listCol),
    chatCol: rect(chatCol),
    frame: rect(document.querySelector('.lesson-chat-frame')),
    hideAria: hide ? hide.getAttribute('aria-expanded') : 'missing',
    revealHidden: reveal ? reveal.hidden : 'missing',
    revealDisplay: reveal ? getComputedStyle(reveal).display : 'missing',
    revealText: reveal ? String(reveal.textContent || '').replace(/\s+/gu, ' ').trim() : '',
    revealHit: reveal ? (revealHit === reveal || reveal.contains(revealHit)) : false,
    revealInViewport: revealBox ? revealBox.width > 0 && revealBox.height > 0 && revealBox.top >= 0 &&
      revealBox.bottom <= window.innerHeight && revealBox.left >= 0 && revealBox.right <= window.innerWidth : false,
    cards: document.querySelectorAll('[data-lesson-id]').length,
    overflow: document.documentElement.scrollWidth > window.innerWidth + 1,
  };
})()`;

(async () => {
  const c = await connect();
  await c.settle(900);
  await c.send('Emulation.setDeviceMetricsOverride', { width: 1366, height: 768, deviceScaleFactor: 1, mobile: false });
  await c.settle(500);
  await c.evaluate(`window.__errs = []; window.addEventListener('error', (e) => window.__errs.push(String(e.message))); 1`);

  // Dọn trước: bỏ mọi tài liệu thử còn sót của lần chạy hỏng trước.
  await c.evaluate(String.raw`(async () => {
    const docs = await desktop.call('listLessonLibrary').catch(() => []);
    const stale = (Array.isArray(docs) ? docs : []).filter((d) => /^Cổng 412 — tài liệu thử /u.test(d.name || ''));
    if (stale.length) await desktop.call('deleteLessonDocuments', stale.map((d) => d.id));
    return stale.length;
  })()`).catch(() => 0);

  const ids = await c.evaluate(seed);
  check('tạo được 3 tài liệu thử (dữ liệu tổng hợp)', ids.length === SEED_COUNT, ids.length + ' tài liệu');
  await c.evaluate(`document.querySelector('.nav-item[data-page="lesson-plans"]').click(); 1`);
  await c.settle(1600);

  const before = await c.evaluate(PROBE);
  const t = (name, ok, detail) => check(name, ok, detail === undefined ? '' : String(detail));
  t('trang Giáo án: khối "Tài liệu của tôi" đang hiện và có thẻ tệp',
    before.state === 'shown' && before.sectionVisible === true && before.section.w > 300 && before.cards >= SEED_COUNT,
    JSON.stringify({ state: before.state, section: before.section, cards: before.cards }));
  t('nút ẩn khai báo aria-expanded=true; nút hiện đang bị ẩn',
    before.hideAria === 'true' && before.revealHidden === true && before.revealDisplay === 'none',
    before.hideAria + '/' + before.revealHidden + '/' + before.revealDisplay);
  const chatBefore = before.chatCol ? before.chatCol.w : 0;

  // Bấm nút ẩn THẬT.
  await c.evaluate(`document.querySelector('[data-lesson-docs-hide]').click(); 1`);
  await c.settle(600);
  const hidden = await c.evaluate(PROBE);
  t('bấm "Ẩn" ⇒ CẢ CỘT danh sách rời bố cục (không chỉ khối tài liệu)',
    hidden.state === 'hidden' && hidden.listColDisplay === 'none' && hidden.sectionVisible === false,
    JSON.stringify({ state: hidden.state, listCol: hidden.listColDisplay, sectionVisible: hidden.sectionVisible }));
  t('khung chat nhận lại chỗ (rộng hơn hẳn)',
    hidden.chatCol && hidden.chatCol.w > chatBefore + 100, chatBefore + ' → ' + (hidden.chatCol ? hidden.chatCol.w : 0));
  t('khung chat LẤP ĐẦY cột (không còn dải trống bên phải như cột cũ sót lại)',
    hidden.frame && hidden.chatCol && hidden.frame.w === hidden.chatCol.w,
    (hidden.frame ? hidden.frame.w : 0) + 'px trong cột ' + (hidden.chatCol ? hidden.chatCol.w : 0) + 'px');
  t('lựa chọn được nhớ xuống localStorage',
    hidden.stored === 'hidden', String(hidden.stored));
  t('nút "hiện" xuất hiện trong phần đầu khung chat, chữ nói đúng thứ sẽ hiện',
    hidden.revealHidden === false && hidden.revealDisplay !== 'none' &&
      /Tài liệu của tôi/u.test(hidden.revealText) && hidden.revealText.indexOf('(') >= 0,
    hidden.revealHidden + '/' + hidden.revealDisplay + ' "' + hidden.revealText + '"');
  t('nút "hiện" nằm trong màn hình và bấm trúng được',
    hidden.revealInViewport === true && hidden.revealHit === true,
    JSON.stringify({ inViewport: hidden.revealInViewport, hit: hidden.revealHit }));
  t('không tràn ngang khi đã ẩn cột', hidden.overflow === false, String(hidden.overflow));

  /* Ở theme tối, nút "hiện" là thứ DUY NHẤT còn nói khối tài liệu đang ẩn — một nút xám trên nền đen là
     một cánh cửa không nhìn thấy. Đo tương phản bằng cách vẽ màu lên canvas 1×1 (đúng luật của repo), và
     chờ hết `transition .15s` trước khi đọc: đọc ngay sau `data-theme` từng đo ra màu cũ. */
  const revealDark = await c.evaluate(`(async () => {
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    document.documentElement.dataset.theme = 'dark';
    await sleep(400);
    const button = document.querySelector('[data-lesson-docs-show]');
    if (!button) return { found: false };
    const canvas = document.createElement('canvas');
    canvas.width = 1; canvas.height = 1;
    const ctx = canvas.getContext('2d');
    const paint = (value) => {
      ctx.fillStyle = '#000'; ctx.fillStyle = value; ctx.fillRect(0, 0, 1, 1);
      const d = ctx.getImageData(0, 0, 1, 1).data;
      return [d[0], d[1], d[2]];
    };
    const lum = (rgb) => rgb.map((v) => { const c = v / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; })
      .reduce((sum, v, index) => sum + v * [0.2126, 0.7152, 0.0722][index], 0);
    let node = button;
    let background = 'rgba(0, 0, 0, 0)';
    while (node && (background === 'rgba(0, 0, 0, 0)' || background === 'transparent')) {
      background = getComputedStyle(node).backgroundColor;
      node = node.parentElement;
    }
    const ink = getComputedStyle(button).color;
    const a = lum(paint(ink)); const b = lum(paint(background || '#ffffff'));
    const ratio = Math.round(((Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)) * 100) / 100;
    const box = button.getBoundingClientRect();
    const result = { found: true, ratio, ink, background,
      light: background === 'rgb(255, 255, 255)' || background === 'rgba(0, 0, 0, 0)',
      size: Math.round(parseFloat(getComputedStyle(button).fontSize)),
      w: Math.round(box.width), h: Math.round(box.height), theme: document.documentElement.dataset.theme };
    document.documentElement.dataset.theme = 'light';
    await sleep(400);
    return result;
  })()`);
  t('theme tối: nút "hiện" đạt ≥4,5:1 trên nền thật của nó, không phải nền sáng',
    revealDark.found === true && revealDark.theme === 'dark' && revealDark.light === false &&
      revealDark.ratio >= 4.5 && revealDark.w > 0 && revealDark.h >= 22,
    revealDark.found ? revealDark.ratio + ':1 · mực ' + revealDark.ink + ' trên ' + revealDark.background +
      ' · ' + revealDark.w + '×' + revealDark.h + 'px' : 'không thấy nút');

  // Đổi trang rồi quay lại: trạng thái phải sống qua lần vẽ lại.
  await c.evaluate(`document.querySelector('.nav-item[data-page="my-projects"]').click(); 1`);
  await c.settle(900);
  await c.evaluate(`document.querySelector('.nav-item[data-page="lesson-plans"]').click(); 1`);
  await c.settle(1600);
  const rerendered = await c.evaluate(PROBE);
  t('rời trang rồi quay lại ⇒ vẫn ẩn, không nhá ra',
    rerendered.state === 'hidden' && rerendered.listColDisplay === 'none' &&
      rerendered.revealHidden === false,
    JSON.stringify({ state: rerendered.state, listCol: rerendered.listColDisplay, reveal: rerendered.revealHidden }));

  // Bấm nút hiện.
  await c.evaluate(`document.querySelector('[data-lesson-docs-show]').click(); 1`);
  await c.settle(700);
  const shown = await c.evaluate(PROBE);
  t('bấm "Tài liệu của tôi" ⇒ cột danh sách trở lại, cùng bề rộng, chat về chỗ cũ',
    shown.state === 'shown' && shown.sectionVisible === true && shown.listColDisplay !== 'none' &&
      shown.section.w === before.section.w && shown.chatCol && shown.chatCol.w === chatBefore &&
      shown.frame && shown.frame.w === shown.chatCol.w,
    JSON.stringify({ state: shown.state, section: shown.section, chat: shown.chatCol }));
  t('trạng thái "shown" được nhớ; nút hiện ẩn lại',
    shown.stored === 'shown' && shown.revealHidden === true && shown.revealDisplay === 'none',
    shown.stored + '/' + shown.revealHidden);
  t('nút ẩn cập nhật aria-expanded=true sau khi hiện lại',
    shown.hideAria === 'true', String(shown.hideAria));

  try {
    fs.mkdirSync('tests/ui/shots', { recursive: true });
    const raw = await c.send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync('tests/ui/shots/review12-lesson-docs-shown-412.png', Buffer.from((raw.result || raw).data, 'base64'));
    await c.evaluate(String.raw`(async () => {
      const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
      document.querySelector('[data-lesson-docs-hide]').click();
      await sleep(700);
      return 1;
    })()`);
    const raw2 = await c.send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync('tests/ui/shots/review12-lesson-docs-hidden-412.png', Buffer.from((raw2.result || raw2).data, 'base64'));
  } catch (error) {
    console.log('  (không chụp được ảnh: ' + error.message + ')');
  }
  await c.send('Emulation.clearDeviceMetricsOverride', {});

  const errs = await c.evaluate(`(window.__errs || []).slice(-4)`);
  t('không có lỗi JavaScript nào trong suốt lượt đo', errs.length === 0, JSON.stringify(errs));

  // Dọn: xoá đúng 3 tài liệu thử của cổng này, và trả trang về trạng thái hiện.
  await c.evaluate(String.raw`(async () => {
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    const docs = await desktop.call('listLessonLibrary').catch(() => []);
    const stale = (Array.isArray(docs) ? docs : []).filter((d) => /^Cổng 412 — tài liệu thử /u.test(d.name || ''));
    if (stale.length) await desktop.call('deleteLessonDocuments', stale.map((d) => d.id));
    window.__ids412 = null;
    if (typeof setLessonDocsHidden === 'function') setLessonDocsHidden(false);
    else if (typeof applyLessonDocsState === 'function') applyLessonDocsState('shown');
    navigate('lesson-plans');
    await sleep(1100);
    return 1;
  })()`);
  const left = await c.evaluate(String.raw`(async () => {
    const docs = await desktop.call('listLessonLibrary').catch(() => []);
    return (Array.isArray(docs) ? docs : []).filter((d) => /^Cổng 412 — tài liệu thử /u.test(d.name || '')).length;
  })()`);
  const final = await c.evaluate(PROBE);
  t('cổng dọn sạch tài liệu thử của chính nó', left === 0, left + ' tài liệu còn lại');
  t('cổng trả khối tài liệu về trạng thái hiện (không để máy ở cột ẩn)',
    final.state === 'shown' && final.stored === 'shown', final.state + '/' + final.stored);

  const failed = results.filter((row) => !row.ok).length;
  console.log('\nui-lesson-docs-toggle-check: ' + (results.length - failed) + '/' + results.length + ' passed');
  process.exit(failed ? 1 : 0);
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
