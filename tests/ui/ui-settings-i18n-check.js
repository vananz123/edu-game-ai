#!/usr/bin/env node
/**
 * #479 — trang Cài đặt phải đổi ngôn ngữ theo Cài đặt → Ngôn ngữ (chỉ Việt + Anh, #478).
 *
 * Cái dễ hỏng lặng lẽ: ai đó thêm lại chữ Việt viết cứng trong các thẻ Cài đặt (nhãn, nút, lựa chọn,
 * thẻ tóm tắt) mà không đi qua `i18nText`, thì màn hình tiếng Anh vẫn lẫn tiếng Việt.
 *
 * Dùng hồ sơ CỔNG (dữ liệu tạm):
 *   set EDUGAME_TAURI_GATE=1   set EDUGAME_TAURI_DATA_DIR=<thư mục tạm>
 *   set WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS=--remote-debugging-port=9479
 *   src-tauri\target\release\edugame-studio-tauri.exe
 *   node tests/ui/ui-settings-i18n-check.js 9479
 *
 * Đối chứng âm (phải ĐỎ): ép `window.i18nText = (k, fb) => fb` rồi chạy lại.
 */
process.argv[2] = process.argv[2] || process.env.CDP_PORT || '9479';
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
  const sleep = ms => new Promise(r => setTimeout(r, ms));

  const openSettings = async () => {
    state.page = 'settings';
    render();
    await sleep(600);
  };
  const collect = async () => {
    const tabs = [...document.querySelectorAll('#pageContent [data-settings-section], #pageContent [data-tab]')];
    const texts = [document.querySelector('#pageContent h1')?.textContent.trim() || ''];
    texts.push(document.querySelector('#pageContent')?.textContent || '');
    // bấm từng thẻ để panel tương ứng được vẽ
    const tabBtns = [...document.querySelectorAll('#pageContent button[data-settings-section], #pageContent [settings-section]')];
    for (const b of tabBtns) { b.click(); await sleep(350); texts.push(document.querySelector('#pageContent')?.textContent || ''); }
    return { blob: texts.join(' \n '), tabCount: tabs.length || tabBtns.length, h1: texts[0] };
  };

  const out = {};
  await openSettings();
  await setLocale('en');
  await openSettings();
  out.en = await collect();

  // đối chứng âm được chạy từ ngoài (window.i18nText bị thay) — ở đây chỉ đo trạng thái bình thường
  await setLocale('vi');
  await openSettings();
  out.vi = await collect();
  return out;
})()`;

const EN_PROBES = [
  ['tiêu đề trang', 'App settings'],
  ['nhãn GIỌNG ĐIỆU', 'TONE'],
  ['lựa chọn giọng điệu', 'Inspiring'],
  ['nhãn MỨC ĐỘ HÀI HƯỚC', 'HUMOUR LEVEL'],
  ['lựa chọn hài hước', 'Lots of playful images'],
  ['nhãn PHONG CÁCH MỸ THUẬT', 'ART STYLE'],
  ['lựa chọn mỹ thuật', 'Hand-drawn cartoon'],
  ['thẻ tóm tắt', 'Configuration summary'],
  ['tóm tắt: nhà cung cấp', 'AI provider'],
  ['tóm tắt: giọng điệu', 'Tone'],
  ['tóm tắt: giao diện', 'Interface'],
  ['tóm tắt: đối tượng', 'Audience'],
  ['liên kết nhanh', 'Quick links'],
  ['nút xuất trò chơi', 'Export games'],
  ['nút nhập gói', 'Import a .egame package'],
  ['nút làm mới tác vụ', 'Refresh'],
  ['nút xác minh runtime', 'Verify runtime'],
  ['nút xuất chẩn đoán', 'Export diagnostics package'],
  ['nút mở thư mục log', 'Open log folder'],
  ['nút xóa log', 'Clear log'],
  ['nút kiểm tra kết nối', 'Test connection'],
  ['nút lưu khoá', 'Save key'],
  ['nhãn tên model', 'MODEL NAME'],
  ['bộ xử lý AI local', 'LOCAL AI PROCESSOR']
];

const VI_PROBES = ['Cấu hình máy', 'GHI CHÚ CHO AI', 'Tóm tắt cấu hình', 'Xuất trò chơi', 'Làm mới', 'Xác minh runtime', 'MỨC ĐỘ HÀI HƯỚC'];

(async () => {
  const { evaluate } = await connect();
  const out = await evaluate(SCENARIO);
  check('đo được chữ trang Cài đặt tiếng Anh', out.en.blob.length > 200, `${out.en.blob.length} ký tự`);
  for (const [label, probe] of EN_PROBES) check(`en: ${label}`, out.en.blob.includes(probe), probe);
  for (const probe of VI_PROBES) check(`en: KHÔNG còn "${probe}"`, !out.en.blob.includes(probe));
  check('vi: tiêu đề trang vẫn tiếng Việt', out.vi.h1 === 'Cài đặt ứng dụng', out.vi.h1);
  check('vi: vẫn còn "Cấu hình máy"', out.vi.blob.includes('Cấu hình máy'));
  const total = 1 + EN_PROBES.length + VI_PROBES.length + 2;
  console.log(`\n${failures === 0 ? 'OK' : 'FAIL'} — ${total - failures}/${total} kiểm tra đã qua`);
  process.exit(failures === 0 ? 0 : 1);
})().catch(error => { console.error('ERROR: ' + error.message); process.exit(1); });
