/**
 * #392 — ghép nhiều trò chơi CÓ SẴN trong Thư viện thành một bài học nhiều chặng.
 *
 * Bốn điều phải luôn đúng:
 *   1. mỗi trò đã chọn thành đúng MỘT chặng, đúng thứ tự chọn, và qua `validateGameLesson`;
 *   2. chặng mang một BẢN SAO (không tham chiếu) — xoá/sửa trò trong Thư viện không được đổi bài học;
 *   3. loại trò lấy từ `template` của chính trò đó; template lạ ⇒ chặng bị loại, không đoán;
 *   4. dưới 2 chặng dùng được ⇒ cả bài học hỏng, không trả "bài học một chặng".
 */
import assert from 'node:assert/strict';

const engine = require('../../src/game-engine/game-lesson');
Object.assign(globalThis, engine);
const { lessonFromLibraryGames, lessonComposeGameType } = require('../../src/game-engine/game-lesson-compose');

const NOW = '2026-12-01T09:00:00.000Z';

function quizGame(id: string, title: string) {
  return {
    id,
    title,
    subject: 'Tự nhiên',
    grade: '4',
    topic: 'Quang hợp',
    template: 'quiz',
    description: 'Mô tả',
    questions: [
      { id: 'q1', type: 'multiple-choice', prompt: 'Câu 1?', options: [{ id: 'a', text: 'A' }, { id: 'b', text: 'B' }], correctOptionId: 'a', points: 100 },
      { id: 'q2', type: 'multiple-choice', prompt: 'Câu 2?', options: [{ id: 'a', text: 'A' }, { id: 'b', text: 'B' }], correctOptionId: 'b', points: 100 }
    ],
    createdAt: '2026-11-01T00:00:00.000Z'
  };
}

function matchingGame(id: string, title: string) {
  return {
    id,
    title,
    template: 'matching',
    subject: 'Tự nhiên',
    grade: '4',
    questions: [],
    matchingGame: {
      mode: 'columns',
      pairs: [{ id: 'p1', left: 'Lá', right: 'Quang hợp' }, { id: 'p2', left: 'Rễ', right: 'Hút nước' }],
      pointsPerPair: 10, completionBonus: 20, wrongPenalty: 0, timeBonus: 0, bonusUnderSeconds: 0, practiceMode: false
    },
    createdAt: '2026-11-02T00:00:00.000Z'
  };
}

// 1. Hai trò ⇒ hai chặng, đúng thứ tự chọn, qua luật kiểm.
{
  const built = lessonFromLibraryGames([matchingGame('g2', 'Ghép cặp lá'), quizGame('g1', 'Đấu trường')], { now: NOW });
  assert.equal(built.problems.length, 0, built.problems.join(' | '));
  assert.deepEqual(validateGameLesson(built.lesson), []);
  assert.deepEqual(built.lesson.stages.map((stage: { gameType: string }) => stage.gameType), ['matching', 'quiz']);
  assert.deepEqual(built.lesson.stages.map((stage: { title: string }) => stage.title), ['Ghép cặp lá', 'Đấu trường']);
  assert.deepEqual(built.lesson.stages.map((stage: { id: string }) => stage.id), ['stage-01', 'stage-02']);
  assert.deepEqual(built.lesson.stages.map((stage: { order: number }) => stage.order), [1, 2]);
  assert.equal(built.lesson.createdAt, NOW);
  assert.ok(built.lesson.totalMinutes >= 10, 'tổng thời lượng phải là tổng các chặng');
}

// 2. BẢN SAO, không tham chiếu: sửa/xoá trò gốc không được chạm vào chặng.
{
  const source = quizGame('g1', 'Đấu trường');
  const built = lessonFromLibraryGames([source, matchingGame('g2', 'Ghép cặp')], { now: NOW });
  const stageGame = built.lesson.stages[0].game;
  assert.notEqual(stageGame, source, 'chặng phải giữ một bản sao, không phải chính đối tượng gốc');
  assert.equal(stageGame.id, 'lesson-stage-1', 'mã trò trong bài học phải khác mã trò trong Thư viện');
  source.questions[0].prompt = 'ĐÃ SỬA TRONG THƯ VIỆN';
  source.title = 'ĐÃ ĐỔI TÊN';
  assert.equal(stageGame.questions[0].prompt, 'Câu 1?', 'sửa trò gốc không được đổi nội dung chặng');
  assert.equal(built.lesson.stages[0].title, 'Đấu trường');
}

// 3. Loại trò lấy từ template; template lạ bị loại và được NÓI RA.
{
  assert.equal(lessonComposeGameType('quiz'), 'quiz');
  assert.equal(lessonComposeGameType('treasure-hunt'), 'treasure-hunt');
  assert.equal(lessonComposeGameType('đấu-trường'), '');
  const built = lessonFromLibraryGames([
    quizGame('g1', 'Đấu trường'),
    { id: 'gX', title: 'Trò lạ', template: 'khong-co' },
    matchingGame('g2', 'Ghép cặp')
  ], { now: NOW });
  assert.equal(built.problems.length, 0);
  assert.equal(built.lesson.stages.length, 2, 'chặng có template lạ bị loại');
}

// 4. Dưới 2 chặng dùng được ⇒ hỏng, và câu lỗi nói đã bỏ trò nào.
{
  const built = lessonFromLibraryGames([quizGame('g1', 'Một trò'), { id: 'gX', title: 'Trò lạ', template: 'la' }], { now: NOW });
  assert.equal(built.lesson, null);
  assert.ok(/ít nhất 2/u.test(built.problems.join(' ')), built.problems.join(' | '));
  assert.ok(/Trò lạ/u.test(built.problems.join(' ')), 'phải nói rõ trò nào bị bỏ: ' + built.problems.join(' | '));
  assert.equal(lessonFromLibraryGames([], { now: NOW }).lesson, null);
  assert.equal(lessonFromLibraryGames(null, { now: NOW }).lesson, null);
}

// 5. Quá 12 trò ⇒ TỪ CHỐI, không cắt âm thầm. Một bài học thiếu hai chặng là bài học SAI.
{
  const many = Array.from({ length: 15 }, (_, index) => quizGame('g' + index, 'Trò ' + index));
  const built = lessonFromLibraryGames(many, { now: NOW });
  assert.equal(built.lesson, null, 'không được dựng một bài học 12 chặng khi giáo viên chọn 15 trò');
  const text = built.problems.join(' ');
  assert.ok(/tối đa 12/u.test(text), 'câu lỗi phải nói trần: ' + text);
  assert.ok(/15/u.test(text), 'câu lỗi phải nói số đang chọn: ' + text);
  assert.ok(/bỏ bớt 3/u.test(text), 'câu lỗi phải nói cần bỏ bao nhiêu: ' + text);
  // Đúng 13 trò cũng bị từ chối — ranh giới tính từ 12, không phải "nhiều hơn nhiều".
  assert.equal(lessonFromLibraryGames(many.slice(0, 13), { now: NOW }).lesson, null);
  // Đúng 12 trò thì DỰNG ĐƯỢC, đủ 12 chặng và qua validate.
  const full = lessonFromLibraryGames(many.slice(0, 12), { now: NOW });
  assert.equal(full.problems.length, 0, full.problems.join(' | '));
  assert.equal(full.lesson.stages.length, 12);
  assert.deepEqual(full.lesson.stages.map((stage) => stage.order), Array.from({ length: 12 }, (_, i) => i + 1));
  assert.equal(full.lesson.stages[11].id, 'stage-12');
}

console.log('game-lesson-compose: 5 nhóm hành vi (thứ tự + luật kiểm, bản sao, template lạ bị loại, <2 chặng, trần 12 TỪ CHỐI) — qua');
