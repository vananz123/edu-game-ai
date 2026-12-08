/**
 * #413 — luật "câu này có đòi một BỘ CÂU HỎI không?" có HAI bản: bản thật ở main
 * (`src/services/lesson/lesson-chat.ts`) và bản song cho renderer (classic script, không import được module
 * của main). Hai bản chỉ đáng có khi chúng nói CÙNG MỘT CÂU trên mọi câu giáo viên gõ.
 *
 * Vì sao renderer cần bản ấy: cú Gửi phải biết TRƯỚC khi gọi IPC là lượt này sẽ sinh bộ câu hỏi hay không,
 * để hỏi lại "bao nhiêu câu?" thay vì lặng lẽ lấy 5 (đúng lỗi chủ dự án báo). Nếu hai bản lệch, app sẽ hỏi
 * những lượt không cần hỏi — hoặc tệ hơn, không hỏi lượt cần hỏi.
 *
 * Cổng này chạy cả hai trên một bộ câu: có dấu, không dấu, viết hoa, có dấu hỏi cuối câu, có số, không số,
 * ba chế độ (`auto`/`answer`/`question_set`).
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const DIST = path.join(__dirname, '..', '..', '..', 'dist', 'src');
const SERVICE = path.join(DIST, 'services', 'lesson', 'lesson-chat.js');
const MIRROR = path.join(DIST, 'renderer', 'shared', 'lesson-chat-intent.js');
assert.ok(fs.existsSync(SERVICE), 'services/lesson/lesson-chat.js phải tồn tại — chạy npm run build');
assert.ok(fs.existsSync(MIRROR), 'renderer/shared/lesson-chat-intent.js phải tồn tại — chạy npm run build');

const service = require(SERVICE);

const context = vm.createContext({});
vm.runInContext(fs.readFileSync(MIRROR, 'utf8'), context, { filename: MIRROR });
const run = (code) => vm.runInContext(code, context);

const CORPUS = [
  'Mục tiêu của bài này là gì?',
  'Mục tiêu của bài này là gì',
  'tóm tắt giáo án',
  'Trò chơi trong bài là gì?',
  'trò chơi trong bài là gì',
  'tạo trò chơi về quang hợp',
  'Tạo trò chơi về quang hợp',
  'tao tro choi ve quang hop',
  'tạo 8 câu hỏi trắc nghiệm về quang hợp',
  'soạn 2 câu hỏi ôn tập',
  'soan bo cau hoi ve quang hop',
  'Hãy soạn bộ câu hỏi về bài này',
  'cho tôi 8 câu hỏi',
  'cho toi 8 cau hoi',
  '8 câu hỏi về quang hợp',
  '99 câu hỏi',
  '0 câu hỏi',
  'câu hỏi khác về bài này',
  'bộ câu hỏi mới',
  'đổi 5 câu hỏi khác',
  'làm giúp tôi một bộ câu hỏi',
  'ghi nhớ nội dung bài',
  '',
  '   ',
  'a',
  'giúp tôi với',
  'tạo game cho lớp',
  'tạo 12 câu hỏi cho đường đua',
  'TẠO TRÒ CHƠI',
  'Tạo trò chơi?',
];

const MODES = ['auto', 'answer', 'question_set'];
let compared = 0;

for (const question of CORPUS) {
  for (const mode of MODES) {
    const expected = service.classifyLessonChatIntent(question, mode);
    const actual = run(`lessonChatIntentOf(${JSON.stringify(question)}, ${JSON.stringify(mode)})`);
    assert.equal(actual, expected,
      `lệch ý định cho ${JSON.stringify(question)} ở chế độ ${mode}: renderer "${actual}" vs main "${expected}"`);
    compared += 1;
  }
  const expectedCount = service.explicitQuestionCount(question);
  const actualCount = run(`lessonChatStatedCount(${JSON.stringify(question)})`);
  assert.equal(actualCount, expectedCount,
    `lệch SỐ CÂU cho ${JSON.stringify(question)}: renderer ${String(actualCount)} vs main ${String(expectedCount)}`);
  compared += 1;
}

assert.ok(compared >= 100, `chỉ so được ${compared} cặp — bộ câu quá ngắn để nói gì`);
console.log(`lesson-chat-intent-mirror: ${compared} cặp câu khớp giữa main và bản song của renderer`);

export {};
