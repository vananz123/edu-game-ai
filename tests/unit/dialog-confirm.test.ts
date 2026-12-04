/**
 * #380 — hộp thoại xác nhận phải CHỜ câu trả lời.
 *
 * `String(window.confirm)` trong bản Tauri đóng gói ra
 * `async function(e){return "Ok"===await n("plugin:dialog|message",…)}` — nó trả một **Promise**.
 * Mọi chỗ viết `if (!confirm(...)) return;` vì thế không bao giờ đọc câu trả lời: `!Promise` là
 * `false`, nên bấm **Huỷ** vẫn xoá. Bài kiểm này giữ hai điều:
 *
 *   1. `confirmAction` trả `true` CHỈ khi người dùng đồng ý, cho cả runtime đồng bộ (Electron:
 *      `confirm()` trả boolean) và bất đồng bộ (Tauri: trả Promise);
 *   2. không tệp renderer nào còn gọi `confirm(` trực tiếp — đây là cách duy nhất để không tái
 *      phạm lỗi này ở một chỗ mới.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const ROOT = path.join(__dirname, '..', '..', '..');
const DIST = path.join(ROOT, 'dist', 'src');
const FILE = path.join(DIST, 'renderer', 'shared', 'dialog-confirm.js');
assert.ok(fs.existsSync(FILE), 'renderer/shared/dialog-confirm.js phải tồn tại — chạy npm run build');

const code = fs.readFileSync(FILE, 'utf8');
const context = vm.createContext({});
vm.runInContext(code, context, { filename: FILE });

/** Gọi `confirmAction` với một `confirm` giả lập. */
const ask = async (impl) => {
  context.confirm = impl;
  return vm.runInContext('confirmAction("Xoá?")', context);
};

/**
 * #410 — khi runtime TỪ CHỐI `confirm()` (Tauri thiếu quyền `dialog:allow-message`: Promise
 * reject), câu hỏi phải rơi về hộp thoại TRONG app, không được biến mất. Ở đây `askConfirm`
 * được thay bằng một hàm đếm, vì bản thật cần DOM.
 */
const asked = [];
const askViaFallback = async (impl, fallbackAnswer) => {
  asked.length = 0;
  context.askConfirm = (message) => { asked.push(String(message)); return Promise.resolve(fallbackAnswer); };
  const answer = await ask(impl);
  delete context.askConfirm;
  return { answer, asked: asked.slice() };
};

async function behaviour() {
  // 1. Runtime ĐỒNG BỘ (Electron, trình duyệt): boolean, đúng như `confirm()` cổ điển.
  assert.equal(await ask(() => true), true, 'confirm() trả true ⇒ đồng ý');
  assert.equal(await ask(() => false), false, 'confirm() trả false ⇒ huỷ');
  assert.equal(await ask(() => undefined), false, 'confirm() không trả gì ⇒ coi như huỷ');

  // 2. Runtime BẤT ĐỒNG BỘ (Tauri v2 dialog plugin): đây là ca đã hỏng trong app.
  assert.equal(await ask(() => Promise.resolve(true)), true, 'Promise<true> ⇒ đồng ý');
  assert.equal(await ask(() => Promise.resolve(false)), false, 'Promise<false> ⇒ HUỶ, đây là lỗi #380');
  assert.equal(await ask(async () => 'Ok'), true, 'plugin trả "Ok" ⇒ đồng ý');
  assert.equal(await ask(async () => true), true, 'hàm async trả true ⇒ đồng ý');

  // 3. #410 — runtime TỪ CHỐI (Promise reject vì ACL) ⇒ hộp thoại TRONG app, đọc đúng câu trả lời.
  {
    const rejected = () => Promise.reject(new Error('Command plugin:dialog|message not allowed by ACL'));
    const cancelled = await askViaFallback(rejected, false);
    assert.equal(cancelled.answer, false, 'ACL từ chối + bấm Huỷ ⇒ huỷ');
    assert.deepEqual(cancelled.asked, ['Xoá?'], 'câu hỏi phải được chuyển nguyên văn sang hộp thoại trong app');
    const accepted = await askViaFallback(rejected, true);
    assert.equal(accepted.answer, true, 'ACL từ chối + bấm Đồng ý ⇒ đồng ý (nút xoá phải chạy được)');
    const thrown = await askViaFallback(() => { throw new Error('plugin không có'); }, false);
    assert.equal(thrown.answer, false, 'confirm ném lỗi đồng bộ ⇒ vẫn hỏi trong app, và tôn trọng câu trả lời');
    assert.equal(await ask(undefined), false, 'không có confirm và không có hộp thoại ⇒ huỷ');
  }
}

const RENDERER = path.join(ROOT, 'src', 'renderer');
const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
  const full = path.join(dir, entry.name);
  if (entry.isDirectory()) return walk(full);
  return entry.name.endsWith('.ts') ? [full] : [];
});

// 3b. #381: `prompt()` và `alert()` cũng không được gọi trần trong renderer.
//     `prompt` của WebView2 CHẶN renderer (một Runtime.evaluate gọi nó không bao giờ trả về) và
//     `alert` của Tauri là plugin bất đồng bộ — cùng một họ lỗi với `confirm` ở #380.
{
  const bad = [];
  for (const file of walk(RENDERER)) {
    if (file.endsWith(path.join('shared', 'dialog-confirm.ts'))) continue;
    const text = fs.readFileSync(file, 'utf8');
    for (const match of text.matchAll(/(^|[^\w.$])(prompt|alert)\s*\(/gm)) {
      bad.push(`${path.relative(ROOT, file)}: ${match[2]}(`);
    }
  }
  assert.deepEqual(bad, [], 'hộp thoại hỏi/báo phải dùng askText()/toast(), không gọi prompt()/alert() trần: ' + bad.join(' '));
  const helper = fs.readFileSync(path.join(DIST, 'renderer', 'shared', 'dialog-confirm.js'), 'utf8');
  assert.ok(/function askText\(/.test(helper), 'dialog-confirm phải khai báo askText() cho hộp thoại một dòng chữ');
  // #410: hộp Yes/No trong app là đường dự phòng của confirmAction, phải cùng bộ class và đóng được.
  assert.ok(/function askConfirm\(/.test(helper), 'dialog-confirm phải khai báo askConfirm() — dự phòng khi runtime từ chối confirm()');
  assert.ok(/ask-confirm-backdrop/.test(helper), 'askConfirm phải dùng lớp phủ .ask-confirm-backdrop để closeAllDialogs() dọn được');
  assert.ok(/ask-confirm-backdrop/.test(fs.readFileSync(path.join(DIST, 'renderer', 'shared', 'dialog-confirm.js'), 'utf8')) && /ask-text-modal/.test(helper), 'hộp xác nhận dùng lại bề rộng .ask-text-modal');
  assert.ok(/data-ask-text/.test(helper) && /Escape/.test(helper), 'askText phải có lớp phủ riêng và đóng được bằng Esc');
  const results = fs.readFileSync(path.join(ROOT, 'src', 'renderer', 'features', 'results.ts'), 'utf8');
  assert.ok(/await askText\(/.test(results), 'nút đổi tên người chơi phải await askText()');
}

// 4. Không tệp renderer nào được gọi `confirm(` trực tiếp nữa.
const offenders = [];
let usage = 0;
for (const file of walk(RENDERER)) {
  if (file.endsWith(path.join('shared', 'dialog-confirm.ts'))) continue;
  const text = fs.readFileSync(file, 'utf8');
  // `confirmAction(` chứa chuỗi `confirm(`? Không: nó là `confirmAction(`, nên chỉ cần nhìn
  // ký tự đứng trước — `[^\w]confirm(` bắt đúng lời gọi trần.
  for (const match of text.matchAll(/(^|[^\w.$])confirm\s*\(/gm)) {
    offenders.push(`${path.relative(ROOT, file)}: ${text.slice(match.index, match.index + 40).split('\n')[0]}`);
  }
  usage += (text.match(/confirmAction\s*\(/g) || []).length;
}
assert.deepEqual(offenders, [], 'mọi hộp thoại xác nhận phải đi qua `confirmAction` (await được):\n' + offenders.join('\n'));
assert.ok(usage >= 10, `chỉ thấy ${usage} chỗ dùng confirmAction — có vẻ đã bị thay bằng confirm() trần`);

// 5. Script phải được nạp TRƯỚC controller (nơi gọi nó), nếu không là ReferenceError lúc chạy.
const index = fs.readFileSync(path.join(DIST, 'index.html'), 'utf8');
const at = (src) => index.indexOf(`src="${src}"`);
assert.ok(at('renderer/shared/dialog-confirm.js') >= 0, 'index.html phải nạp renderer/shared/dialog-confirm.js');
assert.ok(
  at('renderer/shared/dialog-confirm.js') < at('renderer/core/controller.js'),
  'dialog-confirm.js phải đứng trước controller.js',
);

behaviour().then(() => {
  console.log('dialog-confirm: 9 ca hành vi + quét toàn bộ renderer (0 lời gọi confirm trần) — qua');
}).catch((error) => { console.error(error); process.exit(1); });
