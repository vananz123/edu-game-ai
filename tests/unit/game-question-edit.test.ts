/**
 * #394 — sửa TỪNG CÂU HỎI của một chặng trong trình soạn bài học.
 *
 * Năm luật được kiểm ở đây:
 *   1. chỉ hai template dùng `game.questions` (quiz, scenario) mới sửa được; ba trò còn lại trả
 *      `supported: false` để giao diện NÓI RA (không im lặng không cho sửa);
 *   2. sửa đề/giải thích/phương án là sửa đúng đối tượng, không tạo bản sao mới;
 *   3. đáp án đúng CHỈ nhận mã có thật trong phương án của chính câu đó;
 *   4. thêm/xoá phương án giữ luật 2–4 phương án, và không bỏ được phương án đang là đáp án đúng;
 *   5. thêm/xoá câu giữ cho chặng còn ít nhất một câu, và câu mới HỢP SCHEMA ngay.
 */
import assert from 'node:assert/strict';

const engine = require('../../src/game-engine/game-lesson');
Object.assign(globalThis, engine);
const edit = require('../../src/game-engine/game-question-edit');

function game(overrides: Record<string, unknown> = {}) {
  return {
    id: 'lesson-stage-1',
    title: 'Đấu trường',
    template: 'quiz',
    questions: [
      {
        id: 'q1',
        type: 'multiple-choice',
        prompt: 'Quang hợp tạo ra gì?',
        options: [ { id: 'a', text: 'Chất hữu cơ' }, { id: 'b', text: 'Đá' }, { id: 'c', text: 'Sắt' } ],
        correctOptionId: 'b',
        explanation: 'Vì lá cây tạo chất hữu cơ.',
        points: 100
      }
    ],
    ...overrides
  };
}

// 1. Phạm vi: chỉ quiz/scenario.
{
  assert.equal(edit.gameQuestionEditView(game()).supported, true);
  assert.equal(edit.gameQuestionEditView(game({ template: 'scenario' })).supported, true);
  for (const template of ['matching', 'treasure-hunt', 'race']) {
    const view = edit.gameQuestionEditView({ template, questions: [] });
    assert.equal(view.supported, false, template + ' không được coi là sửa được bằng danh sách câu hỏi');
    assert.deepEqual(view.questions, []);
  }
  assert.equal(edit.gameQuestionEditView(null).supported, false);
}

// 2. Sửa chữ: đúng một đối tượng, và câu trả về chính câu đó.
{
  const g = game();
  const question = edit.questionDraftSet(g, 0, 'prompt', 'Lá cây tạo ra gì?');
  assert.equal(g.questions[0].prompt, 'Lá cây tạo ra gì?');
  assert.equal(question, g.questions[0], 'phải trả chính đối tượng câu hỏi trong game');
  edit.questionDraftSet(g, 0, 'explanation', 'Giải thích mới.');
  assert.equal(g.questions[0].explanation, 'Giải thích mới.');
  assert.equal(edit.questionDraftSet(g, 0, 'khong-co-truong', 'x'), null, 'trường lạ bị từ chối');
  assert.equal(edit.questionDraftSet(g, 9, 'prompt', 'x'), null, 'chỉ số ngoài danh sách bị từ chối');
  const option = edit.questionDraftSetOption(g, 0, 'b', 'Khí ô-xi');
  assert.equal(option.text, 'Khí ô-xi');
  assert.equal(edit.questionDraftSetOption(g, 0, 'zz', 'x'), null);
}

// 3. Đáp án đúng: chỉ mã có thật.
{
  const g = game();
  edit.questionDraftSetCorrect(g, 0, 'a');
  assert.equal(g.questions[0].correctOptionId, 'a');
  assert.equal(edit.questionDraftSetCorrect(g, 0, 'khong-co'), null);
  assert.equal(g.questions[0].correctOptionId, 'a', 'mã sai không được đổi đáp án');
}

// 4. Phương án: 2–4, không bỏ phương án đang đúng.
{
  const g = game();
  assert.equal(g.questions[0].options.length, 3);
  assert.equal(edit.questionDraftAddOption(g, 0).id, 'd');
  assert.equal(edit.questionDraftAddOption(g, 0), null, 'quá 4 phương án thì không thêm');
  assert.equal(edit.questionDraftRemoveOption(g, 0, 'b'), null, 'không bỏ được đáp án đang đúng');
  assert.ok(edit.questionDraftRemoveOption(g, 0, 'c'));
  assert.equal(g.questions[0].options.length, 3);
  edit.questionDraftRemoveOption(g, 0, 'd');
  assert.equal(g.questions[0].options.length, 2);
  assert.equal(edit.questionDraftRemoveOption(g, 0, 'a'), null, 'không xuống dưới 2 phương án');
}

// 5. Câu: thêm câu mới hợp schema, không xoá câu cuối cùng.
{
  const g = game();
  const added = edit.questionDraftAdd(g);
  assert.equal(g.questions.length, 2);
  // Câu mới có đề mẫu nhưng phương án TRỐNG ⇒ lỗi phải nói về phương án, không phải về đề.
  assert.equal(edit.questionDraftProblem(added), 'Cần ít nhất 2 phương án có chữ.');
  assert.ok(added.options.length >= 2, 'câu mới phải có ≥2 phương án ngay');
  assert.ok(added.options.some((option: { id: string; text: string }) => option.id === added.correctOptionId),
    'đáp án đúng của câu mới phải nằm trong phương án');
  assert.ok(edit.questionDraftRemove(g, 0));
  assert.equal(g.questions.length, 1);
  assert.equal(edit.questionDraftRemove(g, 0), null, 'không xoá câu cuối cùng của chặng');
  assert.equal(edit.questionDraftAdd({ template: 'matching', questions: [] }), null);
}

// 6. `questionDraftProblem` nói đúng chỗ hỏng.
{
  const filled = game();
  assert.equal(edit.questionDraftProblem(filled.questions[0]), '', 'câu đủ dữ kiện thì không có lỗi');
  const emptyOption = game({ questions: [{ id: 'q1', prompt: 'X?', options: [ { id: 'a', text: 'A' }, { id: 'b', text: '' } ], correctOptionId: 'a' }] });
  assert.ok(/2 phương án/u.test(edit.questionDraftProblem(emptyOption.questions[0])));
  const wrongCorrect = game({ questions: [{ id: 'q1', prompt: 'X?', options: [ { id: 'a', text: 'A' }, { id: 'b', text: 'B' } ], correctOptionId: 'c' }] });
  assert.ok(/Đáp án đúng/u.test(edit.questionDraftProblem(wrongCorrect.questions[0])));
  assert.ok(/đề câu hỏi/u.test(edit.questionDraftProblem({ prompt: '', options: [] })));
}

// 7. #395 — cặp ghép: hai vế, ≥2 cặp, mã cặp không trùng, và chẩn đoán đúng vế trống.
{
  const matching = {
    id: 'lesson-stage-2',
    title: 'Ghép cặp',
    template: 'matching',
    questions: [],
    matchingGame: { mode: 'columns', pairs: [ { id: 'p1', left: 'Lá', right: 'Quang hợp' }, { id: 'p2', left: 'Rễ', right: 'Hút nước' } ] }
  };
  assert.equal(edit.gamePairEditView(matching).supported, true, 'chặng ghép cặp phải mở được trình sửa cặp');
  assert.equal(edit.gamePairEditView({ template: 'quiz', questions: [] }).supported, false);
  assert.equal(edit.gamePairEditView({ template: 'matching' }).supported, false, 'thiếu matchingGame thì không sửa được');

  const pair = edit.pairDraftSet(matching, 0, 'left', 'Lá cây');
  assert.equal(pair.left, 'Lá cây');
  assert.equal(edit.pairDraftSet(matching, 0, 'sai-ve', 'x'), null, 'chỉ nhận left/right');
  assert.equal(edit.pairDraftSet(matching, 5, 'left', 'x'), null);

  const added = edit.pairDraftAdd(matching);
  assert.equal(matching.matchingGame.pairs.length, 3);
  assert.ok(['p3'].includes(added.id), 'mã cặp mới phải không trùng: ' + added.id);
  assert.equal(edit.pairDraftProblem(added), 'Cặp này còn trống cả hai vế.');
  edit.pairDraftSet(matching, 2, 'left', 'Thân');
  assert.equal(edit.pairDraftProblem(matching.matchingGame.pairs[2]), 'Vế phải còn trống.');

  assert.ok(edit.pairDraftRemove(matching, 2));
  assert.equal(matching.matchingGame.pairs.length, 2);
  assert.equal(edit.pairDraftRemove(matching, 0), null, 'không xuống dưới 2 cặp');
  assert.equal(edit.pairDraftProblem(matching.matchingGame.pairs[0]), '');
  assert.equal(edit.pairDraftAdd({ template: 'quiz', questions: [] }), null);
}

console.log('game-question-edit: 7 nhóm hành vi (phạm vi, sửa chữ, đáp án đúng, phương án 2–4, thêm/xoá câu, chẩn đoán, cặp ghép) — qua');
