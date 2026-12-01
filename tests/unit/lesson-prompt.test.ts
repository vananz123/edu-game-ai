/**
 * #385d — prompt + bộ đọc kết quả "Bài học trò chơi" của AI.
 *
 * Tệp này là bản dùng chung của CẢ HAI gateway (Express ở `server/`, Workers ở `worker/`), nên bốn
 * điều phải luôn đúng:
 *   1. prompt nói rõ schema, số chặng và luật "không bịa kiến thức";
 *   2. chặng có `gameType` ngoài 5 loại đang có ⇒ bị LOẠI (không "đoán gần nhất");
 *   3. câu hỏi thiếu phương án hoặc `correctIndex` trỏ ra ngoài ⇒ bị loại;
 *   4. còn dưới 2 chặng dùng được ⇒ cả bài học bị coi là hỏng, KHÔNG trả về "bài học một chặng" để
 *      giáo viên tưởng AI làm đúng yêu cầu.
 */
import assert from 'node:assert/strict';
import { LESSON_MAX_STAGES, lessonPrompt, parseLessonPayload } from '../../server/lesson-prompt';

function question(prompt = 'Câu hỏi?', options = ['A', 'B', 'C'], correctIndex = 0) {
  return { prompt, options, correctIndex, explanation: 'Vì A đúng.' };
}

function stage(overrides: Record<string, unknown> = {}) {
  return {
    title: 'Khởi động',
    objective: 'Nhớ thuật ngữ',
    description: 'Mô tả',
    durationMinutes: 5,
    gameType: 'quiz',
    reason: 'Câu hỏi nhanh hợp để mở bài.',
    questions: [question(), question('Câu 2?')],
    ...overrides
  };
}

function payload(stages: unknown[], extra: Record<string, unknown> = {}) {
  return JSON.stringify({ title: 'Quang hợp', subject: 'Tự nhiên', grade: '4', description: 'Mô tả', objectives: ['Mục tiêu 1'], stages, ...extra });
}

// 1. Prompt: đủ schema, đủ số chặng, và có luật "không bịa".
{
  const prompt = lessonPrompt({ text: 'Nội dung bài học', sourceName: 'bai.txt', subject: 'Sinh', grade: '4', stageCount: 5 });
  assert.ok(prompt.includes('"stages"'), 'prompt phải nói schema có stages');
  assert.ok(prompt.includes('"correctIndex"'), 'prompt phải nói chỉ số đáp án đúng');
  assert.ok(prompt.includes('Tạo 5 chặng'), 'prompt phải nói số chặng mong muốn');
  assert.ok(/Không thêm điều luật/u.test(prompt), 'prompt phải cấm bịa dữ kiện');
  assert.ok(prompt.includes('Nội dung bài học'), 'prompt phải mang nội dung tài liệu');
  assert.ok(/Dùng ĐÚNG loại trò/u.test(prompt), 'prompt phải chỉ định loại trò cho từng chặng');
  assert.ok(prompt.includes('chặng 1 "quiz"') && prompt.includes('chặng 2 "matching"'), 'hai chặng đầu phải khác loại trò');
  const five = lessonPrompt({ text: 'x', stageCount: 5 });
  assert.ok(five.includes('chặng 5 "race"'), 'chặng thứ năm là đường đua');
  const two = lessonPrompt({ text: 'x', stageCount: 2 });
  assert.ok(!two.includes('chặng 3'), 'xin 2 chặng thì không được nhắc chặng 3');
  const clamped = lessonPrompt({ text: 'x', stageCount: 99 });
  assert.ok(clamped.includes('6 chặng'), 'số chặng bị kẹp trong 2–6');
}

// 2. Đọc được payload tốt.
{
  const parsed = parseLessonPayload(payload([stage(), stage({ gameType: 'matching' })]));
  assert.equal(parsed.ok, true, 'payload hợp lệ phải đọc được');
  if (parsed.ok) {
    assert.equal(parsed.lesson.title, 'Quang hợp');
    assert.equal(parsed.lesson.stages.length, 2);
    assert.equal(parsed.lesson.stages[1].gameType, 'matching');
    assert.equal(parsed.lesson.stages[0].questions[0].correctIndex, 0);
  }
}

// 3. JSON hỏng / không phải JSON.
{
  assert.deepEqual(parseLessonPayload('{không phải json'), { ok: false, reason: 'invalid_lesson_json' });
  assert.deepEqual(parseLessonPayload('[]'), { ok: false, reason: 'invalid_lesson_json' });
}

// 4. Loại chặng hỏng thay vì sửa: gameType lạ, câu hỏi thiếu phương án, correctIndex sai.
{
  const parsed = parseLessonPayload(payload([
    stage(),
    stage({ gameType: 'khong-co-loai-nay' }),
    stage({ questions: [ { prompt: 'x', options: ['A'], correctIndex: 0 } ] }),
    stage({ questions: [ { prompt: 'y', options: ['A', 'B'], correctIndex: 5 } ] }),
    stage({ gameType: 'race', title: 'Đường đua' })
  ]));
  assert.equal(parsed.ok, true);
  if (parsed.ok) {
    assert.equal(parsed.lesson.stages.length, 2, 'chỉ 2 chặng dùng được (quiz + race)');
    assert.deepEqual(parsed.lesson.stages.map((entry) => entry.gameType), ['quiz', 'race']);
  }
}

// 5. Dưới 2 chặng dùng được ⇒ cả bài học hỏng (không trả "bài học một chặng").
{
  const parsed = parseLessonPayload(payload([stage(), stage({ gameType: 'la' })]));
  assert.deepEqual(parsed, { ok: false, reason: 'not_enough_usable_stages' });
  assert.equal(parseLessonPayload(payload([])).ok, false);
}

// 6. Thiếu tên bài học ⇒ hỏng; quá nhiều chặng ⇒ cắt còn 6.
{
  assert.deepEqual(parseLessonPayload(payload([stage(), stage()], { title: '  ' })), { ok: false, reason: 'missing_title' });
  const many = parseLessonPayload(payload(new Array(10).fill(null).map(() => stage())));
  assert.equal(many.ok, true);
  if (many.ok) assert.equal(many.lesson.stages.length, LESSON_MAX_STAGES, 'cắt còn tối đa 6 chặng');
}

// 7. Thời lượng vô lý được kẹp, không làm hỏng chặng.
{
  const parsed = parseLessonPayload(payload([stage({ durationMinutes: 999 }), stage({ durationMinutes: 'x' })]));
  assert.equal(parsed.ok, true);
  if (parsed.ok) {
    assert.equal(parsed.lesson.stages[0].durationMinutes, 60, 'kẹp trần 60 phút');
    assert.equal(parsed.lesson.stages[1].durationMinutes, 6, 'giá trị hỏng ⇒ 6 phút');
  }
}

console.log('lesson-prompt: 7 nhóm hành vi (prompt, payload tốt, JSON hỏng, loại chặng hỏng, <2 chặng, tên/trần chặng, thời lượng) — qua');
