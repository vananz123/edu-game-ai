#!/usr/bin/env node
/**
 * #474 — chuyển ngôn ngữ trong Cài đặt phải đổi chữ THẬT trên màn hình và nhớ sau khi mở lại app.
 *
 * Cái dễ hỏng lặng lẽ: đổi <select> mà quên vẽ lại (chữ vẫn tiếng Việt), hoặc chỉ đổi trong RAM mà
 * không ghi `settings.preferences.language` (mở lại app về tiếng Việt), hoặc đổi xong `preferences`
 * bị THAY cả object nên mất `theme`/`sound` đã lưu (lỗi merge của #447/#474).
 *
 * Dùng hồ sơ CỔNG (dữ liệu tạm):
 *   set EDUGAME_TAURI_GATE=1
 *   set EDUGAME_TAURI_DATA_DIR=<thư mục tạm rỗng>
 *   set WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS=--remote-debugging-port=9476
 *   src-tauri\target\release\edugame-studio-tauri.exe
 *   node tests/ui/ui-language-switch-check.js 9476
 *
 * Đối chứng âm (phải ĐỎ): làm `applyLocale` thành no-op (`window.applyLocale = () => 'en'`) rồi chạy lại —
 * các kiểm tra chữ trên thanh điều hướng phải đỏ.
 */
process.argv[2] = process.argv[2] || process.env.CDP_PORT || '9476';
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

  const navText = page => {
    const btn = document.querySelector('[data-page="' + page + '"] [data-i18n]');
    return btn ? btn.textContent.trim() : '';
  };
  const openInterfaceTab = async () => {
    const link = [...document.querySelectorAll('[data-page]')].find(n => n.dataset.page === 'settings');
    if (link) link.click();
    await new Promise(r => setTimeout(r, 800));
    const tab = document.getElementById('settingsTabBtn-interface');
    if (tab) tab.click();
    await new Promise(r => setTimeout(r, 600));
  };
  const pickLanguage = async code => {
    const select = document.getElementById('settingLanguage');
    if (!select) return false;
    select.value = code;
    select.dispatchEvent(new Event('change', { bubbles: true }));
    await new Promise(r => setTimeout(r, 700));
    return true;
  };

  const out = {};
  out.quickPick = {
    exists: Boolean(document.getElementById('languageQuickPick')),
    options: [...(document.getElementById('languageQuickPick')?.options || [])].map(o => o.value),
    value: document.getElementById('languageQuickPick')?.value || '',
    visible: (() => { const el = document.getElementById('languageQuickPick'); if (!el) return false; const r = el.getBoundingClientRect(); return r.width > 20 && r.height > 8 && r.top >= 0 && r.bottom <= innerHeight + 1; })()
  };
  out.defaultLocale = currentLocale();
  out.langBefore = document.documentElement.lang;
  out.navBefore = navText('library');
  await openInterfaceTab();
  out.selectExists = Boolean(document.getElementById('settingLanguage'));
  out.options = [...(document.getElementById('settingLanguage')?.options || [])].map(o => o.value);
  out.navAfterOpenSettings = navText('library');

  // 1) Đổi sang tiếng Anh.
  out.pickedEn = await pickLanguage('en');
  out.localeAfterEn = currentLocale();
  out.htmlLangAfterEn = document.documentElement.lang;
  out.navAfterEn = navText('library');
  out.navPlansAfterEn = navText('lesson-plans');
  out.saveLabelAfterEn = document.getElementById('saveSettingsBtn')?.textContent.trim() || '';
  out.savedPrefs = (await desktop.call('getSettings')).preferences || {};

  // 2) Đổi sang tiếng Nhật, rồi trung, Hàn, Thái — mỗi lần thanh điều hướng phải đổi chữ.
  const seen = {};
  for (const code of ['ja', 'zh', 'ko', 'th']) {
    await pickLanguage(code);
    seen[code] = navText('library');
  }
  out.seen = seen;

  // 2b) Đổi ngôn ngữ bằng ô ở THANH BÊN (nút chuyển luôn thấy #477) — không cần mở Cài đặt.
  const quick = document.getElementById('languageQuickPick');
  if (quick) {
    quick.value = 'en';
    quick.dispatchEvent(new Event('change', { bubbles: true }));
    await new Promise(r => setTimeout(r, 700));
  }
  out.quickToEn = { nav: navText('library'), lang: document.documentElement.lang, syncSettings: document.getElementById('settingLanguage')?.value || '' };

  // 3) Về tiếng Việt để cổng không để lại trạng thái lạ.
  await pickLanguage('vi');
  out.navBackToVi = navText('library');
  return out;
})()`;

(async () => {
  const { evaluate } = require('../manual/lib/ui-check-lib');
  void evaluate;
  const session = await connect();
  const out = await session.evaluate(SCENARIO);
  console.log('đo:', JSON.stringify(out));

  check('mặc định là tiếng Việt', out.defaultLocale === 'vi' && out.langBefore === 'vi-VN', `${out.defaultLocale}/${out.langBefore}`);
  check('thanh điều hướng mặc định bằng tiếng Việt', out.navBefore === 'Thư viện trò chơi', out.navBefore);
  check('Cài đặt → Giao diện có ô chọn ngôn ngữ', out.selectExists === true);
  check('có đủ 6 ngôn ngữ', ['vi', 'en', 'zh', 'ja', 'ko', 'th'].every(c => out.options.includes(c)), out.options.join(','));
  check('chọn English đổi locale', out.localeAfterEn === 'en' && out.htmlLangAfterEn === 'en', `${out.localeAfterEn}/${out.htmlLangAfterEn}`);
  check('tiếng Anh: nhãn sidebar đổi chữ', out.navAfterEn === 'Game library', out.navAfterEn);
  check('tiếng Anh: nhãn thứ hai cũng đổi', out.navPlansAfterEn === 'Lesson plans', out.navPlansAfterEn);
  check('tiếng Anh: nút Lưu trong Cài đặt đổi chữ', /Save changes/i.test(out.saveLabelAfterEn), out.saveLabelAfterEn);
  check('đã ghi vào settings.preferences.language', out.savedPrefs.language === 'en', String(out.savedPrefs.language));
  check('preferences KHÔNG mất theme/sound đã lưu', 'theme' in out.savedPrefs, Object.keys(out.savedPrefs).join(','));
  check('tiếng Nhật', out.seen.ja === 'ゲームライブラリ', out.seen.ja);
  check('tiếng Trung', out.seen.zh === '游戏库', out.seen.zh);
  check('tiếng Hàn', out.seen.ko === '게임 보관함', out.seen.ko);
  check('tiếng Thái', out.seen.th === 'คลังเกม', out.seen.th);
  check('quay lại tiếng Việt', out.navBackToVi === 'Thư viện trò chơi', out.navBackToVi);
  check('có ô chọn ngôn ngữ NGAY Ở THANH BÊN', out.quickPick.exists === true && out.quickPick.visible === true, JSON.stringify(out.quickPick));
  check('ô thanh bên có đủ 6 ngôn ngữ', ['vi', 'en', 'zh', 'ja', 'ko', 'th'].every(c => out.quickPick.options.includes(c)), out.quickPick.options.join(','));
  check('chọn English ở thanh bên đổi cả trang', out.quickToEn.nav === 'Game library' && out.quickToEn.lang === 'en', JSON.stringify(out.quickToEn));
  check('ô trong Cài đặt đồng bộ theo', out.quickToEn.syncSettings === 'en', out.quickToEn.syncSettings);

  console.log(`\n${failures === 0 ? 'OK' : 'FAIL'} — ${19 - failures}/19 kiểm tra đã qua`);
  process.exit(failures === 0 ? 0 : 1);
})().catch(error => { console.error('ERROR: ' + error.message); process.exit(1); });
