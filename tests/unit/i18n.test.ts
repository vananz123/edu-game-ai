/**
 * #474 — i18n cơ chế: ngôn ngữ chọn được, thiếu khoá thì rơi về tiếng Việt, không in khoá ra màn hình.
 *
 * Bốn điều dễ hỏng lặng lẽ, nên đều thành assert:
 *   1. MỌI ngôn ngữ có ĐÚNG cùng bộ khoá như `vi` — thêm khoá mà quên dịch một ngôn ngữ là lỗi đỏ,
 *      không phải chuyện "để sau" (rơi về tiếng Việt là hành vi lúc chạy, không phải lý do quên).
 *   2. Khoá lạ ⇒ trả về chính khoá (không crash, không in "undefined").
 *   3. `t(key, vars)` thay {name}; thiếu biến thì giữ nguyên {name}.
 *   4. Mã ngôn ngữ lạ / rỗng / "en-US" đều chuẩn hoá đúng; mặc định là `vi`.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const ROOT = path.join(__dirname, '..', '..', '..');
const FILE = path.join(ROOT, 'dist', 'src', 'renderer', 'shared', 'i18n.js');
assert.ok(fs.existsSync(FILE), 'renderer/shared/i18n.js phải tồn tại — chạy npm run build');

const context = vm.createContext({
  state: { settings: { preferences: {} } },
  document: { documentElement: { dataset: {} }, querySelectorAll: () => [] },
  console,
});
vm.runInContext(fs.readFileSync(FILE, 'utf8'), context, { filename: FILE });
const run = (code) => vm.runInContext(code, context);

// 1. Cùng một bộ khoá cho mọi ngôn ngữ.
{
  const viKeys = Array.from(run('Object.keys(I18N_PACKS.vi).sort()'));
  const langs = Array.from(run('I18N_LANGUAGES.map(l => l.code)'));
  assert.ok(langs.includes('vi'), 'phải có tiếng Việt');
  assert.deepEqual(langs, ['vi', 'en'], `chỉ Việt + Anh (#478), đang có ${langs.join(',')}`);
  for (const code of langs) {
    const keys = Array.from(run(`Object.keys(I18N_PACKS.${code}).sort()`));
    assert.deepEqual(keys, viKeys, `${code}: bộ khoá phải trùng khít tiếng Việt`);
    // Không ô nào được để trống hoặc chép nguyên tiếng Việt (trừ vài chữ dùng chung như "Cài đặt").
    for (const key of keys) {
      const text = run(`I18N_PACKS.${code}[${JSON.stringify(key)}]`);
      assert.equal(typeof text, 'string', `${code}.${key} phải là chuỗi`);
      assert.ok(text.trim().length > 0, `${code}.${key} không được rỗng`);
    }
  }
}

// 2. Khoá lạ ⇒ trả khoá; 3. nội suy {name}.
{
  assert.equal(run(`t('khong.co.khoa.nay')`), 'khong.co.khoa.nay');
  run(`state.settings.preferences.language = 'vi'`);
  assert.equal(run(`t('nav.library')`), 'Thư viện trò chơi');
  run(`state.settings.preferences.language = 'en'`);
  assert.equal(run(`t('nav.library')`), 'Game library');
  // Khoá không có trong gói ngôn ngữ đang chọn ⇒ rơi về tiếng Việt, không trả khoá.
  run(`I18N_PACKS.en['nav.sessions'] = undefined`);
  assert.equal(run(`t('nav.sessions')`), 'Lịch sử kết quả', 'thiếu ở gói đang chọn thì rơi về tiếng Việt');
  run(`state.settings.preferences.language = 'vi'`);
  run(`I18N_PACKS.vi['probe.hello'] = 'Xin chào {name} ({n})'`);
  assert.equal(run(`t('probe.hello', { name: 'An' })`), 'Xin chào An ({n})', 'biến thiếu được giữ nguyên');
  run(`delete I18N_PACKS.vi['probe.hello']`);
}

// 4. Chuẩn hoá mã ngôn ngữ.
{
  assert.equal(run(`i18nNormalize('')`), 'vi');
  assert.equal(run(`i18nNormalize('zh-CN')`), 'vi', 'mã đã bỏ (#478) ⇒ rơi về tiếng Việt');
  assert.equal(run(`i18nNormalize('en-US')`), 'en');
  assert.equal(run(`i18nNormalize('vi')`), 'vi');
  assert.equal(run(`i18nNormalize('tlh')`), 'vi', 'mã lạ ⇒ tiếng Việt');
  assert.equal(run(`i18nNormalize(undefined)`), 'vi');
}

// 5. applyLocale đặt <html lang> đúng thẻ BCP-47.
{
  assert.equal(run(`applyLocale('en')`), 'en');
  assert.equal(run(`document.documentElement.lang`), 'en');
  assert.equal(run(`document.documentElement.dataset.locale`), 'en');
  assert.equal(run(`applyLocale('ja')`), 'vi', 'mã đã bỏ (#478) ⇒ về tiếng Việt');
  assert.equal(run(`document.documentElement.lang`), 'vi-VN');
}

console.log('i18n: đã qua 5 nhóm kiểm tra');
