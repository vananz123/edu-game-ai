#!/usr/bin/env node
/**
 * #369 — đường dẫn trang cha → trang con: "Thư viện trò chơi › Chỉnh sửa trò chơi".
 *
 * Đo trên app THẬT, bằng cú bấm thật (menu "•••" của thẻ game → "Chỉnh sửa"), không gọi
 * `editGame()` trực tiếp: cái phải chứng minh là *đường đi* mang theo trang cha, không phải
 * một hàm biết làm đúng khi được gọi đúng.
 *
 * Năm câu: (1) sáu trang cấp 1 KHÔNG có breadcrumb; (2) vào trình soạn thảo từ thư viện thì
 * đường dẫn đúng và nằm TRÊN đầu trang; (3) mắt cha là liên kết thật và bấm được; (4) mục
 * sidebar của CHA vẫn sáng khi đang ở trang con; (5) nút quay lại ghi tên trang cha thật.
 *
 * Usage: `node tests/ui/ui-page-trail-check.js [port]`.
 */
process.argv[2] = process.argv[2] || process.env.CDP_PORT || '9369';

const { connect, check, results } = require('../manual/lib/ui-check-lib');

const TRAIL = String.raw`(() => {
  const trail = document.querySelector('.page-trail');
  const nav = [...document.querySelectorAll('.nav-item[data-page]')].filter(el => el.classList.contains('active')).map(el => el.dataset.page);
  const head = document.querySelector('.editor-page-head, .page-head');
  const back = document.querySelector('[data-editor-back]');
  return {
    page: (typeof state !== 'undefined' && state.page) || '',
    hasTrail: !!trail,
    text: trail ? trail.innerText.replace(/\s+/g, ' ').trim() : '',
    // Mắt cha có hai dạng: [data-page] (điều hướng thẳng, dùng cho trang con nói chung) và
    // [data-page-trail-parent] (bản trong header trình soạn thảo, phải đi qua câu hỏi chưa-lưu).
    // Không dùng dấu huyền trong khối này: chuỗi String.raw ở trên sẽ bị đóng giữa chừng.
    parentLink: trail ? !!trail.querySelector('button[data-page], button[data-page-trail-parent]') : false,
    parentPage: trail && trail.querySelector('button[data-page], button[data-page-trail-parent]')
      ? (trail.querySelector('button[data-page], button[data-page-trail-parent]').dataset.page
        || trail.querySelector('button[data-page], button[data-page-trail-parent]').dataset.pageTrailParent)
      : '',
    currentAria: trail && trail.querySelector('[aria-current="page"]') ? trail.querySelector('[aria-current="page"]').getAttribute('aria-current') : '',
    trailTop: trail ? Math.round(trail.getBoundingClientRect().top) : -1,
    headTop: head ? Math.round(head.getBoundingClientRect().top) : -1,
    trailInHead: trail ? !!trail.closest('.editor-page-head') : false,
    trailFontSize: trail ? getComputedStyle(trail).fontSize : '',
    trailH1: trail ? !!trail.querySelector('h1.page-trail-current') : false,
    h1Count: document.querySelectorAll('#pageContent h1').length,
    h1Text: document.querySelector('#pageContent h1') ? document.querySelector('#pageContent h1').innerText.trim() : '',
    dangles: trail ? /[›»>]\s*$/u.test(trail.innerText.replace(/\s+/g, ' ').trim()) : false,
    trailLineHeight: trail ? getComputedStyle(trail).lineHeight : '',
    h1Top: document.querySelector('.editor-page-head h1') ? Math.round(document.querySelector('.editor-page-head h1').getBoundingClientRect().top) : -1,
    backHook: (() => {
      const el = document.querySelector('[data-editor-back]');
      return el ? { tag: el.tagName, inTrail: !!el.closest('.page-trail'), page: el.dataset.pageTrailParent || '', title: el.getAttribute('title') || '', dataPage: el.dataset.page || '' } : null;
    })(),
    // Số DÒNG xếp chồng trước nội dung đầu tiên: mỗi offset top khác nhau là một dòng.
    rowsBeforeContent: (() => {
      // Mốc "nội dung bắt đầu": phần tử đầu tiên của trang KHÔNG phải header/thanh Lưu
      // (trình soạn thảo dùng ".editor-page-body, các trang khác dùng .panel).
      const skip = new Set(['editor-page-head', 'editor-save-bar', 'page-trail']);
      let content = null;
      const root = document.querySelector('#pageContent > *');
      if (root) {
        for (const child of root.children) {
          if ([...skip].some((cls) => child.classList.contains(cls))) continue;
          content = child;
          break;
        }
      }
      if (!content) content = document.querySelector('#pageContent .panel');
      if (!content) return -1;
      const limit = content.getBoundingClientRect().top;
      const rows = new Set();
      document.querySelectorAll('#pageContent .page-trail, #pageContent .editor-page-head, #pageContent .editor-save-bar').forEach((el) => {
        // Đường dẫn NẰM TRONG header là một dòng của header, không phải một dòng xếp chồng
        // riêng — đếm nó là đếm hai lần cùng một dải.
        if (el.classList.contains('page-trail') && el.closest('.editor-page-head')) return;
        const r = el.getBoundingClientRect();
        if (r.height > 0 && r.top < limit) rows.add(Math.round(r.top));
      });
      return rows.size;
    })(),
    activeNav: nav,
    backLabel: back ? back.innerText.trim() : '',
    backTitle: back ? back.getAttribute('title') : '',
  };
})()`;

// Tương phản (WCAG) của chữ trên nền thật — đo, không đoán. Ngưỡng 7:1 vì đây là chữ phải
// đọc để biết mình đang ở đâu, và vì bản sửa #369 làm màu tiêu đề đi qua token.
const CONTRAST = String.raw`(() => {
  const parse = (s) => s.match(/[\d.]+/g).map(Number);
  const lum = (c) => { const [r, g, b] = c.slice(0, 3).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const ratio = (a, b) => { const la = lum(parse(a)); const lb = lum(parse(b)); const hi = Math.max(la, lb); const lo = Math.min(la, lb); return Math.round(((hi + 0.05) / (lo + 0.05)) * 100) / 100; };
  const bgOf = (el) => { let n = el; while (n) { const bg = getComputedStyle(n).backgroundColor; if (bg && bg !== 'rgba(0, 0, 0, 0)' && bg !== 'transparent') return bg; n = n.parentElement; } return 'rgb(255, 255, 255)'; };
  const at = (sel) => { const el = document.querySelector(sel); if (!el) return null; const cs = getComputedStyle(el); return ratio(cs.color, bgOf(el)); };
  return { h1: at('.page-trail.is-head h1'), link: at('.page-trail.is-head .page-trail-link'), sep: at('.page-trail.is-head .page-trail-sep') };
})()`;

(async () => {
  const c = await connect();
  await c.settle(1000);

  // 1. Sáu trang cấp 1: không breadcrumb (bấm thật vào sidebar).
  for (const page of ['create-wizard', 'create', 'lesson-plans', 'my-projects', 'sessions', 'settings', 'library']) {
    await c.evaluate(`document.querySelector('.nav-item[data-page="${page}"]').click(); 1`);
    await c.settle(600);
    const m = await c.evaluate(TRAIL);
    check(`trang cấp 1 "${page}" không có đường dẫn`, m.hasTrail === false && m.text === '', m.text || '(không có)');
    check(`trang cấp 1 "${page}" sáng đúng mục sidebar`, m.activeNav.length === 1 && m.activeNav[0] === page, JSON.stringify(m.activeNav));
  }

  // 2. Vào trình soạn thảo bằng cú bấm thật trên thẻ game.
  await c.evaluate(`document.querySelector('.nav-item[data-page="library"]').click(); 1`);
  await c.settle(900);
  const opened = await c.evaluate(String.raw`(() => {
    const card = document.querySelector('[data-game-card]');
    if (!card) return { error: 'không có thẻ game nào' };
    const toggle = card.querySelector('[data-menu-toggle]');
    toggle.click();
    const edit = card.querySelector('[data-action="edit"]');
    if (!edit) return { error: 'thẻ game không có mục Chỉnh sửa' };
    edit.click();
    return { clicked: true, gameId: card.dataset.gameCard };
  })()`);
  check('mở được trình soạn thảo từ thẻ game', opened.clicked === true, JSON.stringify(opened));
  await c.settle(1200);
  const inEditor = await c.evaluate(TRAIL);
  check('đang ở trang trình soạn thảo', inEditor.page === 'editor', inEditor.page);
  check('có đường dẫn', inEditor.hasTrail === true, inEditor.text);
  // Bản 1 thiếu mắt cuối ("dấu › cụt"), bản 2 lặp tên trang hai lần. Bản 3: mắt cuối CHÍNH LÀ
  // <h1> — đường dẫn đọc đủ "cha › con" trên một dòng và cái tên chỉ tồn tại một lần.
  check('đường dẫn đọc đủ "← Thư viện trò chơi › Chỉnh sửa trò chơi"', inEditor.text === '← Thư viện trò chơi › Chỉnh sửa trò chơi', inEditor.text);
  check('không có dấu "›" cụt ở cuối đường dẫn', inEditor.dangles === false, inEditor.text);
  check('mắt cuối của đường dẫn LÀ <h1>', inEditor.trailH1 === true, String(inEditor.trailH1));
  check('trang chỉ có MỘT <h1> (tên trang không bị viết hai lần)', inEditor.h1Count === 1, String(inEditor.h1Count));
  check('nội dung <h1> là tên trang đang mở', inEditor.h1Text === 'Chỉnh sửa trò chơi', inEditor.h1Text);
  check('đường dẫn nằm TRONG header và một dòng', inEditor.trailInHead === true && inEditor.trailLineHeight !== '32px', inEditor.trailInHead + ' / lh ' + inEditor.trailLineHeight);
  // Chỉ còn HAI dòng trước nội dung (header + thanh Lưu); trước #369b là ba (thêm dòng
  // breadcrumb riêng). Đây là con số đo được của việc "bớt rối", không phải cảm nhận.
  check('chỉ còn 2 dòng xếp chồng trước nội dung (header + thanh Lưu)', inEditor.rowsBeforeContent === 2, String(inEditor.rowsBeforeContent));
  check('chỉ còn MỘT nút rời trang, và nó chính là mắt cha', inEditor.backHook !== null && inEditor.backHook.inTrail === true, JSON.stringify(inEditor.backHook));
  check('mắt cha trỏ về library qua data-page-trail-parent', inEditor.parentLink === true && inEditor.parentPage === 'library', inEditor.parentPage);
  // Mắt cha KHÔNG được là `data-page`: `[data-page]` là điều hướng thẳng của controller và sẽ
  // bỏ qua câu hỏi "thay đổi chưa lưu sẽ mất" mà wireEditorPage gắn cho [data-editor-back].
  check('mắt cha không dùng data-page (để câu hỏi chưa-lưu vẫn được hỏi)', !inEditor.backHook.dataPage, inEditor.backHook.dataPage || '(không có)');
  check('mắt cha NÓI RÕ nó về đâu', inEditor.backHook.title === 'Về Thư viện trò chơi', inEditor.backHook.title);
  check('sidebar vẫn sáng mục CHA (library), không mục nào khác', inEditor.activeNav.length === 1 && inEditor.activeNav[0] === 'library', JSON.stringify(inEditor.activeNav));

  // 2b. Tương phản chữ ở CẢ HAI theme (dark mode từng làm tiêu đề gần như vô hình: 1,27:1).
  const lightContrast = await c.evaluate(CONTRAST);
  // Ngưỡng theo CỠ CHỮ, không theo một con số chung: tiêu đề 18px/800 phải đạt 7:1; mắt cha và
  // dấu › là chữ phụ 12px, chuẩn AA là 4,5:1 — đòi 7:1 ở đây sẽ phải kéo chúng về gần đen và
  // làm chúng tranh chỗ với tiêu đề, tức là quay lại đúng cái rối vừa bỏ.
  check('tương phản SÁNG: tiêu đề ≥ 7, chữ phụ ≥ 4,5',
    lightContrast.h1 >= 7 && lightContrast.link >= 4.5 && lightContrast.sep >= 4.5, JSON.stringify(lightContrast));
  await c.evaluate(`document.documentElement.setAttribute('data-theme','dark'); 1`);
  await c.settle(600);
  const darkContrast = await c.evaluate(CONTRAST);
  check('tương phản TỐI: tiêu đề ≥ 7, chữ phụ ≥ 4,5 — không còn màu hard-code',
    darkContrast.h1 >= 7 && darkContrast.link >= 4.5 && darkContrast.sep >= 4.5, JSON.stringify(darkContrast));
  await c.evaluate(`document.documentElement.setAttribute('data-theme','light'); 1`);
  await c.settle(500);

  /* #409 — mẫu breadcrumb của Windows Settings (docs/archive/Screenshot 2026-12-03 222811.png):
     mắt CHA xám, mũi tên mảnh xám, mắt CUỐI đen đậm. Trước #409 mắt cha tím thương hiệu + weight 600,
     nên nó ngang hàng với trang đang mở: hai liên kết cùng nổi, không còn "tôi đang ở đây". */
  const hierarchy = await c.evaluate(String.raw`(() => {
    const trail = document.querySelector('.page-trail.is-head');
    if (!trail) return { error: 'không có đường dẫn trong header' };
    const link = trail.querySelector('.page-trail-link');
    const sep = trail.querySelector('.page-trail-sep');
    const current = trail.querySelector('.page-trail-current');
    const root = getComputedStyle(document.documentElement);
    const ink = (value) => { const probe = document.createElement('span'); probe.style.color = value.trim(); document.body.appendChild(probe); const out = getComputedStyle(probe).color; probe.remove(); return out; };
    const rgb = (value) => { const m = String(value).match(/(\d+),\s*(\d+),\s*(\d+)/); return m ? 'rgb(' + m[1] + ', ' + m[2] + ', ' + m[3] + ')' : value; };
    const style = (el) => { const cs = getComputedStyle(el); const r = el.getBoundingClientRect(); return { color: rgb(cs.color), weight: Number(cs.fontWeight) || 400, size: Math.round(parseFloat(cs.fontSize) * 10) / 10, top: Math.round(r.top), bottom: Math.round(r.bottom), h: Math.round(r.height), w: Math.round(r.width) }; };
    const trailBox = trail.getBoundingClientRect();
    return {
      muted: rgb(ink(root.getPropertyValue('--muted'))),
      text: rgb(ink(root.getPropertyValue('--text'))),
      brand: rgb(ink(root.getPropertyValue('--purple'))),
      link: style(link), sep: style(sep), current: style(current),
      arrow: style(trail.querySelector('.page-trail-arrow')),
      colGap: Math.round(parseFloat(getComputedStyle(trail).columnGap) || 0),
      trailH: Math.round(trailBox.height),
      paddingTop: Math.round(parseFloat(getComputedStyle(trail).paddingTop) || 0),
      sepOpacity: Number(getComputedStyle(sep).opacity)
    };
  })()`);
  check('#409a mắt CHA dùng mực xám của token (không phải tím thương hiệu) — mẫu: "Bluetooth & devices"',
    !hierarchy.error && hierarchy.link.color === hierarchy.muted && hierarchy.link.color !== hierarchy.brand &&
      hierarchy.link.weight <= 700,
    hierarchy.error ? hierarchy.error :
      'link=' + hierarchy.link.color + ' · muted=' + hierarchy.muted + ' · brand=' + hierarchy.brand +
        ' · weight=' + hierarchy.link.weight);
  check('#409b mắt CUỐI dùng mực chính và đậm hơn mắt cha — mẫu: "Devices" in đậm/đen',
    !hierarchy.error && hierarchy.current.color === hierarchy.text &&
      hierarchy.current.weight >= 700 && hierarchy.current.weight > hierarchy.link.weight,
    hierarchy.error ? hierarchy.error :
      'current=' + hierarchy.current.color + '/' + hierarchy.current.weight +
        ' · link=' + hierarchy.link.color + '/' + hierarchy.link.weight);
  check('#409c dấu › nhỏ hơn và mờ hơn cả hai mắt — một dấu ngăn, không phải một mắt thứ ba',
    !hierarchy.error && hierarchy.sep.size <= hierarchy.link.size &&
      hierarchy.sepOpacity >= 0.7 && hierarchy.sepOpacity <= 0.9,
    hierarchy.error ? hierarchy.error :
      'cỡ ›=' + hierarchy.sep.size + 'px (link ' + hierarchy.link.size + 'px) · opacity=' +
        hierarchy.sepOpacity);
  /* "Không bị cắt" đo bằng HỘP DÒNG, không bằng padding: hộp của <h1> phải cao hơn cỡ chữ ít nhất
     1,15 lần, tức còn leading trên/dưới cho nét cao và dấu xuống. Đòi thêm padding dọc chỉ làm header
     cao lên mà không thêm một pixel chữ nào — bản đầu của phép đo này đỏ oan vì thế. */
  /* #409b — MỘT cỡ chữ cho cả dòng. Người dùng chỉ ra đúng chỗ này: mắt cha 12px đứng cạnh <h1> 18px
     trên cùng một dòng đường dẫn. Mẫu giữ hai nhãn CÙNG cỡ, bậc thang nằm ở mực + độ đậm. */
  check('#409e mắt cha và mắt cuối CÙNG cỡ chữ trong header (bậc thang ở mực/độ đậm, không ở cỡ)',
    !hierarchy.error && hierarchy.link.size === hierarchy.current.size && hierarchy.link.size >= 16,
    hierarchy.error ? hierarchy.error :
      'cha=' + hierarchy.link.size + 'px · hiện tại=' + hierarchy.current.size + 'px');
  check('#409f dấu › và mũi tên ← đều NHỎ hơn chữ của hai nhãn (không mắt nào to hơn câu)',
    !hierarchy.error && hierarchy.sep.size < hierarchy.link.size && hierarchy.arrow.size < hierarchy.current.size &&
      hierarchy.arrow.size >= 13,
    hierarchy.error ? hierarchy.error :
      '›=' + hierarchy.sep.size + 'px · ←=' + hierarchy.arrow.size + 'px · nhãn=' + hierarchy.link.size + 'px');
  check('#409d ba mắt nằm trên CÙNG một dòng, khe 8px, hộp dòng đủ leading (không bị cắt nét)',
    !hierarchy.error && hierarchy.colGap >= 6 && hierarchy.colGap <= 10 &&
      Math.abs(hierarchy.link.bottom - hierarchy.current.bottom) <= 3 &&
      hierarchy.current.h >= hierarchy.current.size * 1.15,
    hierarchy.error ? hierarchy.error :
      'khe=' + hierarchy.colGap + 'px · đáy link/current=' + hierarchy.link.bottom + '/' +
        hierarchy.current.bottom + ' · hộp dòng=' + hierarchy.current.h + 'px cho ' +
        hierarchy.current.size + 'px chữ');

  /* #409 (cỡ chữ) — một cỡ chữ phải sống ở MỌI bề rộng: 18px cho cả hai nhãn làm dòng dài hơn, nên phải
     đo lại lúc cửa sổ hẹp — nếu nó xuống hai dòng thì "bằng nhau" đã đổi lấy một hàng breadcrumb gãy. */
  const trailWidths = {};
  for (const width of [1024, 820]) {
    await c.send('Emulation.setDeviceMetricsOverride', { width, height: 768, deviceScaleFactor: 1, mobile: false });
    await c.settle(320);
    trailWidths[width] = await c.evaluate(String.raw`(() => {
      const trail = document.querySelector('.page-trail.is-head');
      if (!trail) return { error: 'không có đường dẫn' };
      const link = trail.querySelector('.page-trail-link');
      const current = trail.querySelector('.page-trail-current');
      const sep = trail.querySelector('.page-trail-sep');
      const box = (el) => { const r = el.getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height) }; };
      return {
        lines: Math.round(trail.getBoundingClientRect().height / current.getBoundingClientRect().height),
        sameSize: getComputedStyle(link).fontSize === getComputedStyle(current).fontSize,
        sepSmaller: parseFloat(getComputedStyle(sep).fontSize) < parseFloat(getComputedStyle(current).fontSize),
        width: window.innerWidth,
        overflow: document.documentElement.scrollWidth > window.innerWidth + 1,
        box: box(trail)
      };
    })()`);
  }
  await c.send('Emulation.setDeviceMetricsOverride', { width: 1366, height: 768, deviceScaleFactor: 1, mobile: false });
  await c.settle(300);
  const widthList = Object.keys(trailWidths);
  check('#409g ở cửa sổ hẹp (1024 · 820) đường dẫn vẫn MỘT dòng, hai nhãn cùng cỡ, không tràn',
    widthList.every(width => !trailWidths[width].error && trailWidths[width].lines === 1 &&
      trailWidths[width].sameSize === true && trailWidths[width].sepSmaller === true &&
      trailWidths[width].overflow === false),
    widthList.map(width => width + ':' + JSON.stringify(trailWidths[width])).join(' · '));

  // 3. Bấm mắt cha ⇒ về thư viện, đường dẫn biến mất.
  await c.evaluate(`document.querySelector('.page-trail [data-page-trail-parent]').click(); 1`);
  await c.settle(900);
  const back = await c.evaluate(TRAIL);
  check('bấm mắt cha quay về thư viện', back.page === 'library' && back.hasTrail === false, back.page + ' trail=' + back.hasTrail);

  // 4. Nút quay lại trong trình soạn thảo cũng phải về đúng cha.
  const again = await c.evaluate(String.raw`(() => {
    const card = document.querySelector('[data-game-card]');
    if (!card) return false;
    card.querySelector('[data-menu-toggle]').click();
    const edit = card.querySelector('[data-action="edit"]');
    if (!edit) return false;
    edit.click();
    return true;
  })()`);
  check('mở lại trình soạn thảo được', again === true, String(again));
  await c.settle(1200);
  await c.evaluate(`document.querySelector('[data-editor-back]').click(); 1`);
  await c.settle(900);
  const afterBack = await c.evaluate(TRAIL);
  check('nút quay lại trong trình soạn thảo về đúng trang cha', afterBack.page === 'library' && afterBack.hasTrail === false, afterBack.page);

  // 5. Trang cha KHÔNG hard-code: mở trình soạn thảo từ "Tạo trò chơi" thì đường dẫn phải đổi
  //    thành "← Tạo trò chơi › Duyệt và hoàn thiện trò chơi" (tên mới của trang khi tạo mới).
  await c.evaluate(`document.querySelector('.nav-item[data-page="create"]').click(); 1`);
  await c.settle(900);
  const toNew = await c.evaluate(String.raw`(() => {
    const btn = [...document.querySelectorAll('#pageContent button')].find((el) => /Mở trình chỉnh sửa câu hỏi/u.test(el.innerText || ''));
    if (!btn) return false;
    btn.click();
    return true;
  })()`);
  check('mở được trình soạn thảo từ trang "Tạo trò chơi"', toNew === true, String(toNew));
  await c.settle(1300);
  const fresh = await c.evaluate(TRAIL);
  check('đường dẫn đổi theo trang cha thật: "← Tạo trò chơi › Duyệt và hoàn thiện trò chơi"',
    fresh.text === '← Tạo trò chơi › Duyệt và hoàn thiện trò chơi', fresh.text);
  check('trang tạo mới vẫn chỉ một <h1>', fresh.h1Count === 1 && fresh.trailH1 === true, fresh.h1Count + ' / h1-in-trail=' + fresh.trailH1);
  await c.evaluate(`document.querySelector('[data-editor-back]').click(); 1`);
  await c.settle(800);
  const backCreate = await c.evaluate(TRAIL);
  check('từ trình soạn thảo mới quay lại đúng trang "Tạo trò chơi"', backCreate.page === 'create', backCreate.page);
  await c.evaluate(`document.querySelector('.nav-item[data-page="library"]').click(); 1`);
  await c.settle(600);

  const failed = results.filter((row) => !row.ok).length;
  console.log('\nui-page-trail-check: ' + (results.length - failed) + '/' + results.length + ' passed');
  process.exit(failed ? 1 : 0);
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
