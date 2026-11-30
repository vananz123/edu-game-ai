/**
 * #384 — ô chữ của câu hỏi ĐIỀN TỪ.
 *
 * Chủ dự án đưa ảnh một trò chơi khác (đáp án vẽ thành các ô vuông rời, nhóm theo từ) và hỏi
 * "có thể làm tương tự thế này không".
 *
 * Bốn điều bài kiểm này giữ, vì cả bốn đều là thứ dễ hỏng lặng lẽ:
 *   1. dấu tiếng Việt là MỘT chữ, không phải hai ô (dùng điểm mã, không dùng `length` UTF-16);
 *   2. đáp án có nhiều phương án ("quang hợp; quang hợp ở lục lạp") vẽ theo phương án NGẮN nhất;
 *   3. đáp án dài (quá 4 từ hoặc quá 24 chữ) KHÔNG vẽ ô — hàng 30 ô không phải gợi ý mà là bức
 *      tường, và nó cho không gần hết đáp án;
 *   4. `short-answer` không đi qua đường này (hàm chỉ được gọi cho `fill-in-blank` ở quiz.ts).
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const ROOT = path.join(__dirname, '..', '..', '..');
const DIST = path.join(ROOT, 'dist', 'src');
const FILE = path.join(DIST, 'renderer', 'shared', 'letter-boxes.js');
assert.ok(fs.existsSync(FILE), 'renderer/shared/letter-boxes.js phải tồn tại — chạy npm run build');

const context = vm.createContext({ document: { querySelector: () => null } });
vm.runInContext(fs.readFileSync(FILE, 'utf8'), context, { filename: FILE });
const run = (code) => vm.runInContext(code, context);

// 1. Tách từ + đếm chữ theo điểm mã (dấu tiếng Việt là một ô).
{
  const words = run(`letterBoxWords('quang hợp')`);
  assert.equal(words.length, 2, 'hai từ');
  // `Array.from`: mảng trả về từ `vm` thuộc realm KHÁC, `deepEqual` so cả prototype và sẽ đỏ
  // dù hai bên in ra giống hệt.
  assert.deepEqual(Array.from(words.map((w) => w.length)), [5, 3], '"quang" 5 ô, "hợp" 3 ô — "ợ" là MỘT ô');
  assert.equal(run(`letterBoxCount(letterBoxWords('quang hợp'))`), 8);
  const bare = run(`letterBoxWords('hop')`);
  assert.deepEqual(Array.from(bare.map((w) => w.length)), [3], 'không dấu vẫn 3 ô');
}

// 2. Nhiều phương án ⇒ phương án ngắn nhất.
{
  const words = run(`letterBoxWords('quang hợp ở lục lạp; quang hợp')`);
  assert.deepEqual(Array.from(words.map((w) => w.length)), [5, 3], 'phải chọn "quang hợp", không phải phương án dài');
  assert.equal(run(`letterBoxWords(';')`).length, 0, 'chuỗi toàn dấu chấm phẩy ⇒ không có ô');
}

// 3. Giới hạn: quá dài thì KHÔNG vẽ ô.
{
  assert.equal(run(`letterBoxWords('')`).length, 0, 'rỗng ⇒ không ô');
  assert.equal(run(`letterBoxWords('một hai ba bốn năm')`).length, 0, '5 từ ⇒ không ô');
  assert.equal(run(`letterBoxWords('a'.repeat(25))`).length, 0, '25 chữ ⇒ không ô');
  assert.equal(run(`letterBoxWords('a'.repeat(24))`).length, 1, '24 chữ vẫn vẽ (đúng biên)');
  assert.equal(run(`letterBoxWords('một hai ba bốn')`).length, 4, '4 từ vẫn vẽ (đúng biên)');
}

// 4. HTML: đúng số ô, có nhóm theo từ, và trình đọc màn hình không đọc các ô.
{
  const html = run(`letterBoxesHtml('quang hợp')`);
  // Đếm theo class chứ không theo `data-letter-box`: host cũng mang `data-letter-boxes` và
  // khớp cùng một mẫu (đo được 9 thay vì 8).
  const boxes = (html.match(/class="letter-box"/gu) || []).length;
  assert.equal(boxes, 8, 'phải có 8 ô cho "quang hợp"');
  assert.equal((html.match(/letter-box-word/gu) || []).length, 2, 'hai nhóm từ');
  assert.ok(/aria-hidden="true"/u.test(html), 'các ô phải aria-hidden — cùng thông tin đã có trong ô nhập');
  assert.equal(run(`letterBoxesHtml('')`), '', 'đáp án rỗng ⇒ chuỗi rỗng, không phải div rỗng');
}

// 5. quiz.ts chỉ dùng nó cho `fill-in-blank`, và có điền theo từng chữ gõ (không vẽ lại).
{
  const quiz = fs.readFileSync(path.join(DIST, 'renderer', 'features', 'games', 'quiz.js'), 'utf8');
  assert.ok(/q\.type === 'fill-in-blank' \? letterBoxesHtml\(q\.correctAnswer\)/u.test(quiz),
    'ô chữ phải key vào type fill-in-blank, không phải mọi câu trả lời chữ');
  assert.ok(/addEventListener\('input', \(\) => fillLetterBoxes\(/u.test(quiz),
    'phải điền ô tại chỗ khi gõ (vẽ lại sân khấu mỗi lần gõ = lỗi nháy #377)');
  assert.ok(/revealLetterBoxes\(\$\('#playBody'\), question\.correctAnswer, correct\)/u.test(quiz),
    'khi chốt câu phải lộ đáp án trong các ô');
}

console.log('letter-boxes: 4 nhóm hành vi (dấu tiếng Việt, nhiều phương án, giới hạn độ dài, HTML) + 3 chỗ nối với quiz — qua');
