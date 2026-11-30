/**
 * #385d — payload AI (câu hỏi) → `GameLesson` ĐẦY ĐỦ, dựng bằng schema của 5 trò đang có.
 *
 * Điều quan trọng nhất: model không được quyền dựng trò chơi. Ba hệ quả được kiểm ở đây:
 *   1. mọi chặng sinh ra đều qua `validateGameLesson` (cùng luật với lúc ghi đĩa);
 *   2. chặng "ghép cặp" chỉ thành hình khi câu hỏi đủ để tạo ≥2 cặp — thiếu thì chặng bị BỎ, không
 *      phải lưu một chặng sẽ chết lúc chạy;
 *   3. đáp án đúng được tìm theo CHỮ của phương án (model đếm chỉ số trên mảng gốc, có thể lệch khi
 *      có phương án rỗng).
 */
import assert from 'node:assert/strict';

const engine = require('../../src/game-engine/game-lesson');
Object.assign(globalThis, engine);
const { gameLessonFromAi, lessonAiQuestion } = require('../../src/game-engine/game-lesson-from-ai');
const { validateGameLesson } = engine;

const NOW = '2026-11-30T10:00:00.000Z';

function question(prompt: string, options: string[], correctIndex: number) {
  return { prompt, options, correctIndex, explanation: 'Giải thích' };
}

function aiStage(overrides: Record<string, unknown> = {}) {
  return {
    title: 'Khởi động',
    objective: 'Nhớ thuật ngữ',
    description: 'Mô tả chặng',
    durationMinutes: 5,
    gameType: 'quiz',
    reason: 'Câu hỏi nhanh hợp để mở bài.',
    questions: [
      question('Quang hợp là gì?', ['Quá trình tạo chất hữu cơ', 'Quá trình hô hấp', 'Quá trình thoát hơi nước'], 0),
      question('Quang hợp diễn ra ở đâu?', ['Lục lạp', 'Không bào', 'Nhân'], 0)
    ],
    ...overrides
  };
}

function aiPayload(stages: unknown[], extra: Record<string, unknown> = {}) {
  return {
    title: 'Quang hợp ở thực vật',
    subject: 'Tự nhiên',
    grade: '4',
    description: 'Bài học nhiều chặng',
    objectives: ['Hiểu quang hợp'],
    stages,
    ...extra
  };
}

// 1. Payload tốt → bài học hợp lệ, mọi chặng có game đúng schema.
{
  const built = gameLessonFromAi(aiPayload([aiStage(), aiStage({ gameType: 'matching', title: 'Ghép cặp' })]), { now: NOW, sourceName: 'bai.txt' });
  assert.equal(built.problems.length, 0, 'bài học dựng từ AI phải tự hợp lệ: ' + built.problems.join(' | '));
  assert.equal(built.lesson.stages.length, 2);
  assert.deepEqual(validateGameLesson(built.lesson), []);
  assert.equal(built.lesson.stages[0].game.template, 'quiz');
  assert.equal(built.lesson.stages[0].game.questions.length, 2);
  assert.equal(built.lesson.stages[1].game.template, 'matching');
  assert.equal(built.lesson.stages[1].game.matchingGame.pairs.length, 2);
  assert.ok(built.lesson.stages.every((stage: { id: string; order: number }) => /^stage-0\d$/u.test(stage.id)));
  assert.equal(built.lesson.sourceName, 'bai.txt');
  assert.equal(built.lesson.createdAt, NOW);
}

// 2. Đáp án đúng tìm theo CHỮ, không theo chỉ số (model có thể đếm trên mảng có phương án rỗng).
{
  const built = gameLessonFromAi(aiPayload([aiStage(), aiStage()]), { now: NOW });
  const question0 = built.lesson.stages[0].game.questions[0];
  const correct = question0.options.find((option: { id: string }) => option.id === question0.correctOptionId);
  assert.equal(correct.text, 'Quá trình tạo chất hữu cơ');
  const shifted = lessonAiQuestion({ prompt: 'x', options: ['', 'A', 'B'], correctIndex: 2 }, 0);
  const shiftedCorrect = shifted.options.find((option: { id: string }) => option.id === shifted.correctOptionId);
  assert.equal(shiftedCorrect.text, 'B', 'chỉ số 2 trỏ vào "B" của mảng gốc');
}

// 3. Chặng không dựng được đúng schema bị BỎ (không lưu một chặng sẽ chết lúc chạy).
{
  const built = gameLessonFromAi(aiPayload([
    aiStage(),
    // "ghép cặp" chỉ có 1 câu dùng được ⇒ không đủ 2 cặp.
    aiStage({ gameType: 'matching', questions: [question('Chỉ một câu?', ['A', 'B'], 0)] }),
    aiStage({ title: 'Đường đua', gameType: 'race' })
  ]), { now: NOW });
  assert.equal(built.problems.length, 0);
  assert.deepEqual(built.lesson.stages.map((stage: { gameType: string }) => stage.gameType), ['quiz', 'race']);
}

// 4. Còn dưới 2 chặng dùng được ⇒ KHÔNG trả về "bài học một chặng".
{
  const built = gameLessonFromAi(aiPayload([aiStage(), { title: 'rác', questions: [] }]), { now: NOW });
  assert.equal(built.lesson, null);
  assert.ok(built.problems.length > 0);
  assert.ok(/ít hơn 2 chặng/u.test(built.problems.join(' ')));
  assert.equal(gameLessonFromAi(null, { now: NOW }).lesson, null);
}

// 5. Các loại trò còn lại cũng dựng được, và tất cả đều qua luật kiểm.
{
  for (const gameType of ['quiz', 'scenario', 'matching', 'treasure-hunt', 'race']) {
    const built = gameLessonFromAi(aiPayload([aiStage({ gameType }), aiStage({ gameType })]), { now: NOW });
    assert.equal(built.problems.length, 0, gameType + ' phải hợp lệ: ' + built.problems.join(' | '));
    assert.equal(built.lesson.stages[0].gameType, gameType);
  }
}

// 6. Thời lượng được kẹp và tổng thời lượng cộng đúng.
{
  const built = gameLessonFromAi(aiPayload([
    aiStage({ durationMinutes: 999 }),
    aiStage({ durationMinutes: 'x' })
  ]), { now: NOW });
  assert.deepEqual(built.lesson.stages.map((stage: { durationMinutes: number }) => stage.durationMinutes), [60, 6]);
  assert.equal(built.lesson.totalMinutes, 66);
}

console.log('game-lesson-from-ai: 6 nhóm hành vi (dựng hợp lệ, đáp án theo chữ, bỏ chặng hỏng, <2 chặng, 5 loại trò, thời lượng) — qua');
