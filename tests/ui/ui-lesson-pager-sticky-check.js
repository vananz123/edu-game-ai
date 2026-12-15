#!/usr/bin/env node
/**
 * #469 — the "Giáo án" pager must be reachable WITHOUT scrolling.
 *
 * Measured on the real machine (35 lesson documents): 12 cards are ~2380px tall inside a
 * 648px scrolling column, so `[data-lesson-pager]` sat at y=2326 — outside a 700px window.
 * Paging (#122) existed but could not be used: a teacher had to scroll the whole list before
 * reaching "Sau". The fix pins the pager to the bottom of the scrolling column.
 *
 * This gate creates its own 15 synthetic lessons (2 pages), so run it on a THROWAWAY data dir:
 *   set EDUGAME_TAURI_GATE=1
 *   set EDUGAME_TAURI_DATA_DIR=<empty temp dir>
 *   set WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS=--remote-debugging-port=9473
 *   src-tauri\target\release\edugame-studio-tauri.exe
 *   node tests/ui/ui-lesson-pager-sticky-check.js 9473
 *
 * Negative control (must go RED): inject
 *   `.lesson-list-col [data-lesson-pager]{position:static !important}`
 * then checks 2-4 below fail because the pager leaves the viewport.
 */
process.argv[2] = process.argv[2] || process.env.CDP_PORT || '9473';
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

  const existing = await desktop.call('listLessonLibrary');
  for (const doc of (Array.isArray(existing) ? existing : []).filter(d => String(d.name || '').startsWith('probe-pager-'))) {
    await desktop.call('deleteLessonDocument', doc.id);
  }
  for (let index = 0; index < 15; index += 1) {
    await desktop.call('saveLessonDocument', {
      name: 'probe-pager-' + String(index).padStart(2, '0') + '.txt',
      ext: 'txt',
      text: 'Nội dung thử pager số ' + index + '. ' + 'x'.repeat(120),
      characters: 160,
      sizeBytes: 160
    });
  }

  state.lessonLibrary = null;
  state.lessonPage = 0;
  state.lessonSelection = new Set();
  const link = [...document.querySelectorAll('[data-page]')].find(node => node.dataset.page === 'lesson-plans');
  if (link) link.click();
  await new Promise(r => setTimeout(r, 1200));

  const pager = () => document.querySelector('[data-lesson-pager]');
  const col = () => document.querySelector('.lesson-list-col');
  const inViewport = () => {
    const box = pager()?.getBoundingClientRect();
    if (!box) return { ok: false, why: 'không có pager' };
    return {
      ok: box.top >= 0 && box.bottom <= innerHeight + 1 && box.height > 0,
      top: Math.round(box.top), bottom: Math.round(box.bottom),
      window: innerHeight, position: getComputedStyle(pager()).position
    };
  };
  const text = () => (pager()?.textContent || '').replace(/\s+/g, ' ').trim();

  const out = {};
  out.cards = document.querySelectorAll('[data-lesson-id]').length;
  out.hasPager = Boolean(pager());
  out.pagerText = text();
  out.colScroll = col() ? { client: col().clientHeight, scroll: col().scrollHeight } : null;
  // 1. Pager on screen with the column at the TOP (no scrolling by the teacher).
  out.atTop = inViewport();

  // 2. Same after scrolling to the middle of the list (sticky must hold).
  if (col()) { col().scrollTop = Math.round((col().scrollHeight - col().clientHeight) / 2); }
  await new Promise(r => setTimeout(r, 250));
  out.atMiddle = inViewport();

  // 3. Same at the very bottom.
  if (col()) { col().scrollTop = col().scrollHeight; }
  await new Promise(r => setTimeout(r, 250));
  out.atBottom = inViewport();

  // 4. "Sau" works from wherever we are, and the pager stays on screen afterwards.
  const next = document.getElementById('lessonNextBtn');
  const before = document.querySelector('[data-lesson-id]')?.getAttribute('data-lesson-id');
  if (next) next.click();
  await new Promise(r => setTimeout(r, 600));
  const cards = [...document.querySelectorAll('[data-lesson-id]')];
  out.page2 = {
    text: text(),
    firstCardChanged: cards[0]?.getAttribute('data-lesson-id') !== before,
    cards: cards.length
  };
  out.afterNext = inViewport();

  // Dọn: xoá đúng những tài liệu vừa tạo.
  const all = await desktop.call('listLessonLibrary');
  for (const doc of (Array.isArray(all) ? all : []).filter(d => String(d.name || '').startsWith('probe-pager-'))) {
    await desktop.call('deleteLessonDocument', doc.id);
  }
  return out;
})()`;

(async () => {
  const { evaluate } = await connect();
  const out = await evaluate(SCENARIO);
  console.log('đo:', JSON.stringify(out));

  check('có pager khi danh sách dài hơn một trang', out.hasPager === true, out.pagerText);
  check('12 thẻ một trang (#122 giữ nguyên)', out.cards === 12, String(out.cards));
  check('cột danh sách đúng là thứ cuộn', Boolean(out.colScroll && out.colScroll.scroll > out.colScroll.client + 40),
    out.colScroll ? `${out.colScroll.scroll} > ${out.colScroll.client}` : 'không thấy cột');
  check('pager nằm trong cửa sổ khi chưa cuộn (#469)', out.atTop.ok === true,
    `top ${out.atTop.top} bottom ${out.atTop.bottom} / cửa sổ ${out.atTop.window} · ${out.atTop.position}`);
  check('pager vẫn trong cửa sổ khi cuộn giữa danh sách', out.atMiddle.ok === true,
    `top ${out.atMiddle.top} bottom ${out.atMiddle.bottom} · ${out.atMiddle.position}`);
  check('pager vẫn trong cửa sổ khi cuộn tới đáy', out.atBottom.ok === true,
    `top ${out.atBottom.top} bottom ${out.atBottom.bottom}`);
  check('"Sau" đổi sang trang 2', /Trang 2\//.test(out.page2.text), out.page2.text);
  check('"Sau" đổi nội dung danh sách', out.page2.firstCardChanged === true, `${out.page2.cards} thẻ`);
  check('pager vẫn trong cửa sổ sau khi đổi trang', out.afterNext.ok === true,
    `top ${out.afterNext.top} bottom ${out.afterNext.bottom}`);

  console.log(`\n${failures === 0 ? 'OK' : 'FAIL'} — ${9 - failures}/9 kiểm tra đã qua`);
  process.exit(failures === 0 ? 0 : 1);
})().catch(error => { console.error('ERROR: ' + error.message); process.exit(1); });
