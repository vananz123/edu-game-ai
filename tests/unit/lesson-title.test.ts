// #400 — tên bài học lấy từ TÊN TỆP giáo án phải đọc được như tên bài, không phải slug do máy tạo.
import assert from 'node:assert/strict';

const design = require('../../src/game-engine/game-lesson-design');

// 1. Slug tên tệp thật của một giáo án trong máy: bỏ đuôi, đổi gạch nối thành dấu cách, viết hoa chữ đầu.
assert.equal(
  design.lessonTitleFromSourceName('di-tim-le-song-viktor-emil-frankl.pdf'),
  'Di tim le song viktor emil frankl',
  'slug tên tệp phải thành câu chữ đọc được'
);

// 2. Tên tiếng Việt có dấu: GIỮ NGUYÊN dấu, chỉ viết hoa chữ đầu.
assert.equal(design.lessonTitleFromSourceName('bài ôn tập AI.docx'), 'Bài ôn tập AI');
assert.equal(design.lessonTitleFromSourceName('Ôn tập cuối kỳ 1.pdf'), 'Ôn tập cuối kỳ 1');

// 3. Gạch dưới và khoảng trắng thừa cũng phải gọn lại.
assert.equal(design.lessonTitleFromSourceName('bai__kiem_tra   so 2.txt'), 'Bai kiem tra so 2');

// 4. Không có tên ⇒ tên mặc định, không phải chuỗi rỗng (thẻ bài học trống tên là một lỗi).
assert.equal(design.lessonTitleFromSourceName(''), 'Bài học trò chơi');
assert.equal(design.lessonTitleFromSourceName(null), 'Bài học trò chơi');
assert.equal(design.lessonTitleFromSourceName('   '), 'Bài học trò chơi');

// 5. Đuôi tệp chỉ bị bỏ khi nó THẬT SỰ là đuôi (một câu có dấu chấm ở cuối vẫn giữ).
assert.equal(design.lessonTitleFromSourceName('bai hoc.phan 2.pdf'), 'Bai hoc.phan 2');

console.log('lesson-title: 5 nhóm hành vi (slug tệp, tiếng Việt có dấu, gạch dưới, rỗng, đuôi tệp) — qua');
