/**
 * #385 — "Bài học trò chơi": hợp đồng dữ liệu, luật kiểm, tiến trình và bộ thiết kế từ giáo án.
 *
 * Những điều bài kiểm này giữ, vì cả bốn đều có thể hỏng lặng lẽ:
 *   1. **Không khoá chặng.** Không hàm nào ở đây từ chối một chặng vì chặng trước chưa xong;
 *      `suggestNextStage` chỉ *đề xuất*, và vẫn trả chặng khi chặng đầu chưa chơi.
 *   2. **Nội dung ≠ tiến trình.** `recordStageProgress` trả bản mới và không sửa bài học.
 *   3. **Chặng mang trò chơi ĐẦY ĐỦ, đúng schema hiện có** — không schema game mới. Chặng hỏng dữ
 *      liệu phải bị `validateGameLesson` bắt, không phải để `playGame()` ném giữa lớp.
 *   4. **Bộ thiết kế không bịa kiến thức.** Mọi câu hỏi sinh ra đều bóc từ chính câu văn của giáo
 *      án, và mọi đáp án đúng đều là chữ có trong tài liệu.
 */
import assert from 'node:assert/strict';
import type { GameLesson, GameLessonProgress, LessonStage } from '../../src/shared/game-lesson';
const lessonEngine = require('../../src/game-engine/game-lesson');
const {
  GAME_LESSON_SCHEMA_VERSION,
  emptyLessonProgress,
  lessonStageId,
  normalizeGameLesson,
  recordStageProgress,
  suggestNextStage,
  summarizeGameLesson,
  validateGameLesson
} = require('../../src/game-engine/game-lesson');
// `game-lesson-design.js` dùng `lessonStageId`/`GAME_LESSON_SCHEMA_VERSION` như GLOBALS (renderer nạp
// `game-lesson.js` ngay trước nó). Mỗi bài kiểm chạy trong tiến trình `node` riêng, nên phát các hàm
// đó lên `globalThis` ở đây là cách duy nhất để chạy ĐÚNG mã mà app chạy, không phải một bản sao.
Object.assign(globalThis, lessonEngine);
const { convertStageGameType, designGameLesson } = require('../../src/game-engine/game-lesson-design');

const NOW = '2026-11-30T10:00:00.000Z';

function mcqGame(template: 'quiz' | 'scenario' = 'quiz') {
  return {
    id: 'g1',
    title: 'Trò thử',
    subject: 'Tự nhiên',
    grade: '4',
    topic: '',
    template,
    description: '',
    questions: [
      {
        id: 'q1',
        type: 'multiple-choice' as const,
        prompt: 'Câu hỏi?',
        options: [ { id: 'a', text: 'A' }, { id: 'b', text: 'B' } ],
        correctOptionId: 'a',
        explanation: '',
        points: 100
      }
    ],
    tags: [],
    sourceName: '',
    createdAt: NOW
  };
}

function stage(id: string, order: number, overrides: Partial<LessonStage> = {}): LessonStage {
  return {
    id,
    order,
    phase: 'khoi-dong',
    title: 'Chặng ' + order,
    objective: '',
    description: '',
    durationMinutes: 5,
    gameType: 'quiz',
    reason: '',
    game: mcqGame(),
    ...overrides
  };
}

function lesson(stages: LessonStage[]): GameLesson {
  return {
    id: 'lesson_1',
    schemaVersion: GAME_LESSON_SCHEMA_VERSION,
    title: 'Bài học thử',
    description: '',
    objectives: [],
    subject: '',
    grade: '',
    sourceLessonId: null,
    sourceName: '',
    totalMinutes: stages.reduce((sum, entry) => sum + entry.durationMinutes, 0),
    stages,
    createdAt: NOW,
    updatedAt: NOW
  };
}

// 1. Chuẩn hoá: dữ liệu cũ/AI thiếu trường vẫn đọc được, và không ném.
{
  const normalized = normalizeGameLesson({
    title: 'Bài cũ',
    stages: [
      { title: 'Chặng B', order: 2, gameType: 'quiz', game: mcqGame() },
      { title: 'Chặng A', order: 1, gameType: 'quiz', game: mcqGame(), durationMinutes: '7' }
    ],
    trườngLạ: 'bỏ đi'
  }, NOW);
  assert.equal(normalized.title, 'Bài cũ');
  assert.deepEqual(normalized.stages.map((entry) => entry.title), ['Chặng A', 'Chặng B'], 'sắp lại theo order');
  assert.deepEqual(normalized.stages.map((entry) => entry.order), [1, 2], 'order được đánh lại liên tục');
  assert.equal(normalized.stages[0].durationMinutes, 7, 'thời lượng dạng chuỗi đọc được');
  assert.equal(normalized.stages[1].id, lessonStageId(2), 'chặng thiếu id được cấp id ổn định');
  assert.ok(!('trườngLạ' in normalized), 'trường lạ không được giữ');
  assert.equal(normalized.totalMinutes, 12, 'tổng thời lượng tính từ các chặng');
  assert.equal(normalized.schemaVersion, GAME_LESSON_SCHEMA_VERSION);
}

// 2. Luật kiểm: bắt đúng chỗ hỏng, và KHÔNG phạt một bài học hợp lệ.
{
  assert.deepEqual(validateGameLesson(lesson([stage('stage-01', 1)])), [], 'bài học tối giản hợp lệ');
  assert.ok(validateGameLesson({ title: '', stages: [] }).length >= 2, 'thiếu tên và thiếu chặng đều bị bắt');
  assert.ok(
    validateGameLesson(lesson([stage('stage-01', 1), stage('stage-01', 2)])).some((problem) => /trùng mã chặng/u.test(problem)),
    'hai chặng cùng mã phải bị chặn — tiến trình dựa vào mã'
  );
  const emptyMatching = { ...mcqGame('quiz'), template: 'matching' as const, questions: [] };
  assert.ok(
    validateGameLesson(lesson([stage('stage-01', 1, { gameType: 'matching', game: emptyMatching })])).some((problem) => /ghép cặp/u.test(problem)),
    'chặng ghép cặp thiếu cặp phải bị chặn'
  );
  assert.ok(
    validateGameLesson(lesson([stage('stage-01', 1, { gameType: 'scenario' })])).some((problem) => /không khớp/u.test(problem)),
    'loại trò chơi khai báo lệch với nội dung phải bị chặn'
  );
  const brokenAnswer = mcqGame();
  brokenAnswer.questions[0].correctOptionId = 'z';
  assert.ok(
    validateGameLesson(lesson([stage('stage-01', 1, { game: brokenAnswer })])).some((problem) => /đáp án đúng/u.test(problem)),
    'câu hỏi trắc nghiệm không có đáp án trong phương án phải bị chặn'
  );
  const textGame = mcqGame();
  textGame.questions[0] = {
    ...textGame.questions[0],
    type: 'fill-in-blank' as never,
    options: [],
    correctOptionId: '',
    correctAnswer: ''
  } as never;
  assert.ok(
    validateGameLesson(lesson([stage('stage-01', 1, { game: textGame })])).some((problem) => /chưa có đáp án/u.test(problem)),
    'câu trả lời chữ thiếu đáp án phải bị chặn'
  );
}

// 3. Tiến trình: chỉ ghi tiến trình, không chạm nội dung; chặng đã xong chơi lại vẫn "đã xong".
{
  const base = lesson([stage('stage-01', 1), stage('stage-02', 2)]);
  const snapshot = JSON.stringify(base);
  const started = recordStageProgress(emptyLessonProgress(base.id, NOW), base.id, 'stage-02', { kind: 'started' }, NOW);
  assert.equal(started.stages['stage-02'].status, 'playing');
  assert.equal(started.stages['stage-02'].plays, 1);
  const again = recordStageProgress(started, base.id, 'stage-02', { kind: 'started' }, NOW);
  assert.equal(again.stages['stage-02'].plays, 2, 'chơi lại vẫn tăng số lượt');
  const done = recordStageProgress(again, base.id, 'stage-02', { kind: 'finished', points: 80, maxPoints: 100 }, NOW);
  assert.equal(done.stages['stage-02'].status, 'completed');
  assert.equal(done.stages['stage-02'].lastPoints, 80);
  const interruptedAfterDone = recordStageProgress(done, base.id, 'stage-02', { kind: 'interrupted' }, NOW);
  assert.equal(interruptedAfterDone.stages['stage-02'].status, 'completed', 'đã xong thì không bị hạ về gián đoạn');
  assert.equal(started.stages['stage-01'], undefined, 'chặng chưa chơi không có dòng tiến trình');
  assert.equal(JSON.stringify(base), snapshot, 'tiến trình không được sửa nội dung bài học');
  assert.notEqual(again, started, 'trả bản mới, không sửa tham số');
}

// 4. Đề xuất chặng kế: không khoá, không bắt buộc, bỏ qua chặng đã xong.
{
  const base = lesson([stage('stage-01', 1), stage('stage-02', 2), stage('stage-03', 3)]);
  const progress: GameLessonProgress = recordStageProgress(
    recordStageProgress(emptyLessonProgress(base.id, NOW), base.id, 'stage-02', { kind: 'finished', points: 50 }, NOW),
    base.id,
    'stage-03',
    { kind: 'finished', points: 60 },
    NOW
  );
  const next = suggestNextStage(base, progress, 'stage-01');
  assert.equal(next, null, 'mọi chặng khác đã xong ⇒ không đề xuất gì (không tự chuyển chặng)');
  const partial = recordStageProgress(emptyLessonProgress(base.id, NOW), base.id, 'stage-02', { kind: 'finished' }, NOW);
  assert.equal(suggestNextStage(base, partial, 'stage-01')?.id, 'stage-03', 'đề xuất là chặng CHƯA xong kế tiếp');
  const fromLast = suggestNextStage(base, emptyLessonProgress(base.id, NOW), 'stage-03');
  assert.equal(fromLast?.id, 'stage-01', 'đang ở chặng cuối ⇒ đề xuất vòng về chặng đầu (chưa xong)');
  const allDone = recordStageProgress(progress, base.id, 'stage-01', { kind: 'finished', points: 100 }, NOW);
  assert.equal(suggestNextStage(base, allDone, 'stage-01'), null, 'xong hết thì không đề xuất gì');
}

// 5. Tóm tắt cho trang danh sách.
{
  const base = lesson([stage('stage-01', 1), stage('stage-02', 2)]);
  const progress = recordStageProgress(emptyLessonProgress(base.id, NOW), base.id, 'stage-01', { kind: 'finished' }, NOW);
  const summary = summarizeGameLesson(base, progress);
  assert.equal(summary.stageCount, 2);
  assert.equal(summary.completedStages, 1);
  assert.equal(summary.totalMinutes, 10);
}

// 6. Bộ thiết kế: bám tài liệu, không bịa, và mọi chặng tự qua được luật kiểm.
{
  const source = {
    title: 'Quang hợp ở thực vật',
    subject: 'Tự nhiên',
    grade: '4',
    sourceName: 'bai-quang-hop.txt',
    now: NOW,
    sections: [
      {
        heading: 'Khái niệm',
        text: 'Quang hợp là quá trình lá cây dùng ánh sáng mặt trời để tạo ra chất hữu cơ. Quang hợp diễn ra ở lục lạp, nơi chứa chất diệp lục.'
      },
      {
        heading: 'Ý nghĩa',
        text: 'Nhờ quang hợp, cây xanh tạo ra oxy cho không khí. Quá trình quang hợp cũng tạo ra chất hữu cơ nuôi sống chính cây.'
      },
      {
        heading: 'Vai trò',
        text: 'Chất diệp lục hấp thụ ánh sáng để thực hiện quang hợp. Lục lạp là bào quan chứa chất diệp lục trong tế bào lá.'
      }
    ]
  };
  const designed = designGameLesson(source);
  assert.ok(designed.stages.length >= 2, 'giáo án có nội dung phải ra từ 2 chặng trở lên');
  assert.deepEqual(validateGameLesson(designed), [], 'bài học do bộ thiết kế tạo phải tự hợp lệ');
  assert.equal(designed.stages[0].id, 'stage-01');
  assert.deepEqual(designed.stages.map((entry) => entry.order), designed.stages.map((_, index) => index + 1));
  assert.ok(designed.stages.every((entry) => entry.reason && entry.objective), 'mỗi chặng phải nói được vì sao chọn trò đó');
  const allowed = new Set(['quiz', 'scenario', 'matching', 'treasure-hunt', 'race']);
  assert.ok(designed.stages.every((entry) => allowed.has(entry.gameType)), 'chỉ dùng 5 trò có sẵn');
  // Không bịa: mỗi đáp án đúng của câu trắc nghiệm phải là chữ có trong tài liệu gốc.
  const corpus = source.sections.map((section) => section.text).join(' ');
  const answers: string[] = [];
  for (const entry of designed.stages) {
    for (const question of entry.game.questions || []) {
      if (question.type === 'fill-in-blank' || question.type === 'short-answer') answers.push(String(question.correctAnswer || ''));
      else answers.push((question.options || []).find((option) => option.id === question.correctOptionId)?.text || '');
    }
    for (const stageEntry of entry.game.treasureHunt?.stages || []) {
      const question = stageEntry.question;
      answers.push((question.options || []).find((option) => option.id === question.correctOptionId)?.text || '');
    }
    for (const pair of entry.game.matchingGame?.pairs || []) answers.push(pair.left);
    for (const question of entry.game.race?.questions || []) {
      answers.push((question.options || []).find((option) => option.id === question.correctOptionId)?.text || '');
    }
  }
  assert.ok(answers.length > 0, 'phải sinh được câu hỏi từ giáo án');
  for (const answer of answers) {
    assert.ok(answer && corpus.includes(answer), 'đáp án phải bóc từ tài liệu, không được bịa: ' + answer);
  }
  // Cùng đầu vào ⇒ cùng đầu ra (không phụ thuộc thời gian/ngẫu nhiên).
  const again = designGameLesson(source);
  assert.deepEqual(
    again.stages.map((entry) => entry.id + ':' + entry.title),
    designed.stages.map((entry) => entry.id + ':' + entry.title),
    'thiết kế phải tất định'
  );
  assert.ok(designed.totalMinutes === designed.stages.reduce((sum, entry) => sum + entry.durationMinutes, 0));
}

// 7. Giáo án quá ngắn: vẫn ra một bài học hợp lệ, và nói thẳng là cần soạn thêm.
{
  const designed = designGameLesson({ title: 'Bài ngắn', now: NOW, sections: [{ heading: '', text: 'Một câu duy nhất.' }] });
  assert.equal(designed.stages.length, 1);
  assert.ok(/soạn thêm câu hỏi/u.test(designed.stages[0].reason), 'phải nói rõ vì sao chỉ có một chặng');
  assert.deepEqual(validateGameLesson(designed), []);
}

// 8. Đổi loại trò của một chặng: không giữ dữ liệu không hợp schema mới.
{
  const quizStage = designGameLesson({
    title: 'Quang hợp',
    now: NOW,
    sections: [{ heading: '', text: 'Quang hợp là quá trình lá cây dùng ánh sáng mặt trời để tạo ra chất hữu cơ. Quang hợp diễn ra ở lục lạp.' }]
  }).stages[0];
  const converted = convertStageGameType(quizStage, 'matching');
  assert.equal(converted.gameType, 'matching');
  assert.deepEqual(converted.game.questions, [], 'dữ liệu câu hỏi cũ không được giữ khi sang trò ghép cặp');
  assert.ok(
    validateGameLesson(lesson([converted])).some((problem) => /ghép cặp/u.test(problem)),
    'sau khi đổi mà chưa có cặp thì phải bị luật kiểm chặn'
  );
  const backToQuiz = convertStageGameType({ ...quizStage, gameType: 'quiz' }, 'treasure-hunt');
  assert.deepEqual(backToQuiz.game.questions, [], 'sang kho báu cũng không giữ câu hỏi rời');
}

console.log('game-lesson: 8 nhóm hành vi (chuẩn hoá, luật kiểm, tiến trình, đề xuất, tóm tắt, thiết kế, giáo án ngắn, đổi loại trò) — qua');
