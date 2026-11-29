/**
 * #383 — thẻ trò chơi không được in ra chữ của một giá trị THIẾU.
 *
 * Đo trên bản đóng gói ở theme tối (1366x768): một thẻ trong Thư viện có chip đúng chữ
 * **"null"**. Dữ liệu của lần nhập cũ lưu chuỗi `"null"` vào `subject`, và `game.subject ||
 * 'Chưa phân môn'` không bắt được nó — `"null"` là chuỗi khác rỗng, tức "có giá trị".
 *
 * Bài kiểm giữ hai điều: `realText` coi bốn chữ của sự thiếu là RỖNG, và ba chỗ trong thẻ
 * (môn học, lớp, bài học) thật sự đi qua nó.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const ROOT = path.join(__dirname, '..', '..', '..');
const DIST = path.join(ROOT, 'dist', 'src');
const FILE = path.join(DIST, 'renderer', 'shared.js');
assert.ok(fs.existsSync(FILE), 'renderer/shared.js phải tồn tại — chạy npm run build');

const context = vm.createContext({ console, window: {}, document: { documentElement: {} } });
vm.runInContext(fs.readFileSync(FILE, 'utf8'), context, { filename: FILE });
const realText = (value) => vm.runInContext(`realText(${JSON.stringify(value)})`, context);

// 1. Chữ của sự thiếu ⇒ rỗng, để `|| fallback` mới chạy được.
for (const missing of ['null', 'NULL', ' null ', 'undefined', 'None', 'n/a', '-', '—', '', '   ']) {
  assert.equal(realText(missing), '', `"${missing}" phải coi là không có giá trị`);
}
for (const absent of [null, undefined]) {
  assert.equal(realText(absent), '', `${String(absent)} phải coi là không có giá trị`);
}

// 2. Giá trị thật phải đi qua nguyên vẹn — kể cả chữ có số và chữ Việt.
assert.equal(realText('Tự nhiên'), 'Tự nhiên');
assert.equal(realText(4), '4');
assert.equal(realText(0), '0', '"0" là giá trị thật, không phải rỗng');
assert.equal(realText('  Lớp 3  '), 'Lớp 3', 'phải trim');
assert.equal(realText('nullified'), 'nullified', 'chỉ khớp ĐÚNG chữ của sự thiếu');

// 3. Ba chỗ trong thẻ trò chơi đi qua `realText`, nếu không thì luật trên là vô nghĩa.
const shared = fs.readFileSync(path.join(DIST, 'renderer', 'shared.js'), 'utf8');
assert.ok(/realText\(game\.subject\)/u.test(shared), 'chip môn học phải dùng realText(game.subject)');
assert.ok(/realText\(game\.grade\)/u.test(shared), 'chip lớp phải dùng realText(game.grade)');
assert.ok(/realText\(game\.topic\)/u.test(shared), 'dòng bài học phải dùng realText(game.topic)');
assert.ok(!/game\.subject \|\| 'Chưa phân môn'/u.test(shared), 'không được quay lại `game.subject || …`');

console.log('realText: 4 chữ của sự thiếu + 5 giá trị thật + 3 chỗ dùng trong thẻ — qua');
