// @ts-nocheck -- game-engine: script toàn cục cho renderer (và `require` được trong test).
//
// #385d — AI trả về BÀI HỌC (câu hỏi), app dựng TRÒ CHƠI.
//
// Ranh giới cố ý: model không được quyền dựng `EducationalGame`. Nó chỉ trả câu hỏi đã được
// `server/lesson-prompt.ts` kiểm (prompt, ≥2 phương án, chỉ số đáp án đúng). Tệp này biến câu hỏi
// đó thành đúng schema của 5 trò đang có — nên một câu trả lời "gần đúng" của model KHÔNG thể tạo ra
// một trò sai schema, và mọi thứ đi ra vẫn qua `validateGameLesson` như bài học dựng offline.
//
// Không `import` gì: đây là script toàn cục dùng `lessonStageId`/`newGameLessonId`/`GAME_LESSON_SCHEMA_VERSION`
// của `game-engine/game-lesson.js` (nạp ngay trước nó) cùng `validateGameLesson` để tự kiểm.

const LESSON_AI_MIN_STAGES = 2;
const LESSON_AI_MAX_STAGES = 6;

function lessonAiText(value) {
  return value === null || value === undefined ? '' : String(value).trim();
}

/** Một phương án AI trả (`options: string[]`) → `GameOption` với id `a`, `b`, `c`… */
function lessonAiOptions(question) {
  const list = Array.isArray(question && question.options) ? question.options : [];
  const options = [];
  for (let index = 0; index < list.length; index += 1) {
    const text = lessonAiText(list[index]);
    if (text) options.push({ id: String.fromCharCode(97 + options.length), text });
  }
  return options;
}

/**
 * `correctIndex` của model đếm trên mảng GỐC; sau khi bỏ phương án rỗng thì chỉ số có thể lệch, nên
 * đáp án đúng được tìm theo CHỮ chứ không theo vị trí.
 */
function lessonAiCorrectId(question, options) {
  const original = Array.isArray(question && question.options) ? question.options : [];
  const rawIndex = Number(question && question.correctIndex);
  const label = Number.isInteger(rawIndex) && rawIndex >= 0 ? lessonAiText(original[rawIndex]) : '';
  const match = options.find((option) => option.text === label);
  return match ? match.id : options.length ? options[0].id : '';
}

/** Câu AI → `GameQuestion` trắc nghiệm (đúng schema của `quiz`/`scenario`). */
function lessonAiQuestion(question, index) {
  const options = lessonAiOptions(question);
  return {
    id: 'q' + (index + 1),
    type: 'multiple-choice',
    prompt: lessonAiText(question && question.prompt),
    options,
    correctOptionId: lessonAiCorrectId(question, options),
    explanation: lessonAiText(question && question.explanation),
    points: 100
  };
}

function lessonAiBaseGame(lesson, stageTitle, template, now) {
  return {
    id: '',
    title: String(lessonAiText(lesson.title) || 'Bài học') + ' — ' + stageTitle,
    subject: lessonAiText(lesson.subject),
    grade: lessonAiText(lesson.grade),
    topic: lessonAiText(lesson.title),
    template,
    description: 'Chặng của bài học: ' + lessonAiText(lesson.title),
    questions: [],
    tags: ['bài học trò chơi'],
    sourceName: '',
    createdAt: now,
    gameSetup: { scoringMode: 'tra-loi:thi-dau' }
  };
}

/**
 * AI stage → chặng của bài học. Trả `null` khi chặng không dựng được đúng schema của loại trò nó
 * khai (ví dụ "ghép cặp" mà câu hỏi không đủ để thành 2 cặp) — bỏ chặng hỏng còn hơn lưu một chặng
 * sẽ chết lúc chạy.
 */
function lessonAiStage(lesson, stage, index, now) {
  const questions = (Array.isArray(stage && stage.questions) ? stage.questions : [])
    .map((question, questionIndex) => lessonAiQuestion(question, questionIndex))
    .filter((question) => question.prompt && question.options.length >= 2 && question.correctOptionId);
  if (questions.length < 2) return null;
  const gameType = lessonAiText(stage.gameType) || 'quiz';
  const game = lessonAiBaseGame(lesson, lessonAiText(stage.title) || 'Chặng ' + (index + 1), gameType, now);
  if (gameType === 'matching') {
    const pairs = questions.slice(0, 5).map((question, pairIndex) => ({
      id: 'p' + (pairIndex + 1),
      left: question.prompt.length > 90 ? question.prompt.slice(0, 87) + '…' : question.prompt,
      right: (question.options.find((option) => option.id === question.correctOptionId) || {}).text || ''
    })).filter((pair) => pair.right);
    if (pairs.length < 2) return null;
    game.matchingGame = {
      mode: 'columns',
      pairs,
      pointsPerPair: 10,
      completionBonus: 20,
      wrongPenalty: 0,
      timeBonus: 0,
      bonusUnderSeconds: 0,
      practiceMode: false
    };
    game.questions = [];
  } else if (gameType === 'treasure-hunt') {
    const picked = questions.slice(0, 4);
    game.treasureHunt = {
      character: 'Nhà thám hiểm',
      intro: 'Mỗi câu đúng mở một chặng của hành trình.',
      journeyBonus: 50,
      hiddenItemBonus: 20,
      stages: picked.map((question, huntIndex) => ({
        id: 'ts' + (huntIndex + 1),
        name: 'Chặng ' + (huntIndex + 1),
        story: 'Câu hỏi của bài học.',
        taskDescription: 'Chọn đáp án đúng.',
        question: {
          prompt: question.prompt,
          options: question.options.map((option) => ({ id: option.id, text: option.text })),
          correctOptionId: question.correctOptionId,
          explanation: question.explanation,
          hint: ''
        },
        attempts: 0,
        points: 100,
        completionBonus: 20,
        nextStageId: huntIndex + 1 < picked.length ? 'ts' + (huntIndex + 2) : null
      }))
    };
    game.questions = [];
  } else if (gameType === 'race') {
    game.race = {
      trackLength: 20,
      maxRounds: 3,
      stepByDifficulty: true,
      luckEnabled: false,
      teams: [ { id: 't1', name: 'Đội 1', icon: '🚀' }, { id: 't2', name: 'Đội 2', icon: '⭐' } ],
      cells: [],
      questions: questions.slice(0, 8).map((question, raceIndex) => ({
        id: 'rq' + (raceIndex + 1),
        prompt: question.prompt,
        options: question.options.map((option) => ({ id: option.id, text: option.text })),
        correctOptionId: question.correctOptionId,
        explanation: question.explanation
      }))
    };
    game.questions = [];
  } else {
    game.questions = questions;
  }
  return {
    id: '',
    order: index + 1,
    phase: ['khoi-dong', 'kham-pha', 'luyen-tap', 'van-dung', 'cung-co'][Math.min(index, 4)],
    title: lessonAiText(stage.title) || 'Chặng ' + (index + 1),
    objective: lessonAiText(stage.objective),
    description: lessonAiText(stage.description),
    durationMinutes: Math.max(1, Math.min(60, Math.round(Number(stage.durationMinutes) || 6))),
    gameType,
    reason: lessonAiText(stage.reason),
    game
  };
}

/**
 * Payload của gateway (`{title, subject, grade, description, objectives[], stages[]}`) → `GameLesson`
 * ĐẦY ĐỦ, đã qua `validateGameLesson`.
 *
 * Trả `{ lesson, problems }` — `problems` rỗng nghĩa là lưu được. Không ném: trang gọi hàm này cần
 * một câu tiếng Việt để hiện, không phải một stack trace.
 */
function gameLessonFromAi(payload, options) {
  const settings = options || {};
  const now = lessonAiText(settings.now) || new Date().toISOString();
  if (!payload || typeof payload !== 'object') {
    return { lesson: null, problems: ['AI không trả về bài học.'] };
  }
  const rawStages = Array.isArray(payload.stages) ? payload.stages : [];
  const stages = [];
  for (let index = 0; index < rawStages.length && stages.length < LESSON_AI_MAX_STAGES; index += 1) {
    const stage = lessonAiStage(payload, rawStages[index], index, now);
    if (!stage) continue;
    stage.id = lessonStageId(stages.length + 1);
    stage.order = stages.length + 1;
    stage.game.id = 'lesson-stage-' + (stages.length + 1);
    stages.push(stage);
  }
  if (stages.length < LESSON_AI_MIN_STAGES) {
    return { lesson: null, problems: ['AI trả về ít hơn 2 chặng dùng được — chưa đủ để thành một bài học.'] };
  }
  const lesson = {
    id: newGameLessonId(),
    schemaVersion: GAME_LESSON_SCHEMA_VERSION,
    title: lessonAiText(payload.title) || 'Bài học trò chơi',
    description: lessonAiText(payload.description) || 'Bài học nhiều chặng do AI soạn từ giáo án.',
    objectives: (Array.isArray(payload.objectives) ? payload.objectives : []).map(lessonAiText).filter(Boolean).slice(0, 6),
    subject: lessonAiText(payload.subject),
    grade: lessonAiText(payload.grade),
    sourceLessonId: settings.sourceLessonId || null,
    sourceName: lessonAiText(settings.sourceName),
    totalMinutes: stages.reduce((sum, stage) => sum + stage.durationMinutes, 0),
    stages,
    createdAt: now,
    updatedAt: now
  };
  return { lesson, problems: validateGameLesson(lesson) };
}

if (typeof module !== 'undefined') module.exports = { gameLessonFromAi, lessonAiQuestion, lessonAiStage };
