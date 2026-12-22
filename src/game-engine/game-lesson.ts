// @ts-nocheck -- game-engine: script toàn cục cho renderer, cũng `require` được trong test.
//
// #385 — "Bài học trò chơi": luật dữ liệu + tiến trình, dạng hàm toàn cục.
//
// Vì sao ở `game-engine/` chứ không ở `services/`: renderer KHÔNG nạp `services/*.ts` (chúng chạy
// trong tiến trình chính / V8 nhúng), còn `game-engine/*.js` thì có (xem `src/index.html`). Trang mục
// lục cần đúng những hàm này để nói "chặng này đang chơi / đã xong", nên chúng phải là global.
// `types` vẫn nằm ở `src/shared/game-lesson.ts` (chỉ là kiểu, bị xoá khi biên dịch).
//
// Ba ranh giới:
//  1. Không có game engine mới: mỗi chặng mang một `EducationalGame` đầy đủ, đúng schema hiện có.
//  2. Cấu hình bài học ≠ nội dung chặng ≠ tiến trình chơi. Hàm ở đây không bao giờ sửa nội dung.
//  3. Chặng không có khoá: `status` chỉ để theo dõi, không hàm nào từ chối chạy một chặng.

const LESSON_STAGE_PHASE_LABELS = {
  'khoi-dong': 'Khởi động',
  'kham-pha': 'Khám phá',
  'luyen-tap': 'Luyện tập',
  'van-dung': 'Vận dụng',
  'cung-co': 'Củng cố'
};

const LESSON_STAGE_GAME_LABELS = {
  quiz: 'Đấu trường kiến thức',
  scenario: 'Thử thách tình huống',
  matching: 'Ghép cặp kiến thức',
  'treasure-hunt': 'Giải mã kho báu',
  race: 'Đường đua chinh phục'
};

const LESSON_STAGE_STATUS_LABELS = {
  not_started: 'Chưa bắt đầu',
  playing: 'Đang chơi',
  completed: 'Đã hoàn thành',
  interrupted: 'Đã gián đoạn'
};

/* #483 — nhãn loại trò / trạng thái chặng tra LÚC VẼ (không phải lúc nạp tệp), vì đổi ngôn ngữ xảy ra sau
   khi tệp đã nạp. `i18nText` chỉ có trong renderer; ở Node (dịch vụ, test) thì giữ nguyên tiếng Việt. */
const LESSON_STAGE_GAME_LABEL_KEYS = {
  quiz: 'template.quiz',
  scenario: 'template.scenario',
  matching: 'template.matching',
  'treasure-hunt': 'template.treasure',
  race: 'template.race'
};
const LESSON_STAGE_STATUS_KEYS = {
  not_started: 'lg.status.notStarted',
  playing: 'lg.status.playing',
  completed: 'lg.status.completed',
  interrupted: 'lg.status.interrupted'
};
function lessonStageGameLabel(gameType) {
  const vi = LESSON_STAGE_GAME_LABELS[gameType];
  if (!vi) return String(gameType || '');
  const key = LESSON_STAGE_GAME_LABEL_KEYS[gameType];
  return typeof i18nText === 'function' ? i18nText(key, vi) : vi;
}
function lessonStageStatusLabel(status) {
  const vi = LESSON_STAGE_STATUS_LABELS[status] || LESSON_STAGE_STATUS_LABELS.not_started;
  const key = LESSON_STAGE_STATUS_KEYS[status] || LESSON_STAGE_STATUS_KEYS.not_started;
  return typeof i18nText === 'function' ? i18nText(key, vi) : vi;
}

const GAME_LESSON_SCHEMA_VERSION = 1;
const LESSON_STAGE_ID_PATTERN = /^stage-[a-z0-9-]+$/u;

/** `stage-01` từ số thứ tự — id ổn định để tiến trình cũ còn khớp sau khi sửa bài học. */
function lessonStageId(order) {
  return 'stage-' + String(Math.max(1, Math.trunc(Number(order) || 1))).padStart(2, '0');
}

function newGameLessonId(now) {
  const stamp = Number.isFinite(Number(now)) ? Number(now) : Date.now();
  return 'lesson_' + stamp.toString(36) + '_' + Math.random().toString(36).slice(2, 8);
}

function lessonText(value) {
  if (value === null || value === undefined) return '';
  const raw = String(value).trim();
  if (!raw || raw === 'null' || raw === 'undefined') return '';
  return raw;
}

function lessonMinutes(value) {
  const numeric = Number(value);
  if (!Number.isFinite(numeric) || numeric <= 0) return 5;
  return Math.min(120, Math.round(numeric));
}

function isLessonPhase(value) {
  return typeof value === 'string' && Object.prototype.hasOwnProperty.call(LESSON_STAGE_PHASE_LABELS, value);
}

function isLessonGameType(value) {
  return typeof value === 'string' && Object.prototype.hasOwnProperty.call(LESSON_STAGE_GAME_LABELS, value);
}

function lessonPhaseForIndex(index) {
  const order = ['khoi-dong', 'kham-pha', 'luyen-tap', 'van-dung', 'cung-co'];
  return order[Math.min(index, order.length - 1)];
}

/**
 * Chuẩn hoá bài học đọc từ đĩa/bản nháp: chỉ giữ trường đã biết, sắp lại `order`, vá chỗ thiếu bằng
 * giá trị vô hại. KHÔNG ném — dữ liệu cũ hoặc do AI trả về luôn đọc được; `validateGameLesson` mới
 * là chỗ nói "không lưu được".
 */
function normalizeGameLesson(input, now) {
  const raw = input && typeof input === 'object' ? input : {};
  const stamp = lessonText(now) || new Date().toISOString();
  const stagesRaw = Array.isArray(raw.stages) ? raw.stages : [];
  const stages = stagesRaw.map((entry, index) => {
    const stage = entry && typeof entry === 'object' ? entry : {};
    const order = Number(stage.order);
    const game = stage.game && typeof stage.game === 'object' ? stage.game : {};
    return {
      // '' = "chưa có mã": mã được cấp SAU khi sắp lại thứ tự, nếu không một chặng thiếu mã ở vị trí
      // thứ nhất lại mang mã `stage-01` trong khi đứng thứ hai.
      id: typeof stage.id === 'string' && LESSON_STAGE_ID_PATTERN.test(stage.id) ? stage.id : '',
      order: Number.isFinite(order) && order > 0 ? Math.trunc(order) : index + 1,
      phase: isLessonPhase(stage.phase) ? stage.phase : lessonPhaseForIndex(index),
      title: lessonText(stage.title) || 'Chặng ' + (index + 1),
      objective: lessonText(stage.objective),
      description: lessonText(stage.description),
      durationMinutes: lessonMinutes(stage.durationMinutes),
      gameType: isLessonGameType(stage.gameType) ? stage.gameType : (isLessonGameType(game.template) ? game.template : 'quiz'),
      reason: lessonText(stage.reason),
      game
    };
  });
  stages.sort((a, b) => a.order - b.order);
  const usedIds = new Set();
  stages.forEach((stage, index) => {
    stage.order = index + 1;
    if (!stage.id) stage.id = lessonStageId(index + 1);
    while (usedIds.has(stage.id)) stage.id = lessonStageId(index + 1) + '-' + usedIds.size;
    usedIds.add(stage.id);
  });
  const totalMinutes = stages.reduce((sum, stage) => sum + stage.durationMinutes, 0);
  return {
    id: lessonText(raw.id) || newGameLessonId(),
    schemaVersion: GAME_LESSON_SCHEMA_VERSION,
    title: lessonText(raw.title) || 'Bài học trò chơi',
    description: lessonText(raw.description),
    objectives: (Array.isArray(raw.objectives) ? raw.objectives : []).map(lessonText).filter(Boolean).slice(0, 6),
    subject: lessonText(raw.subject),
    grade: lessonText(raw.grade),
    sourceLessonId: lessonText(raw.sourceLessonId) || null,
    sourceName: lessonText(raw.sourceName),
    totalMinutes: totalMinutes || lessonMinutes(raw.totalMinutes),
    stages,
    createdAt: lessonText(raw.createdAt) || stamp,
    updatedAt: lessonText(raw.updatedAt) || stamp
  };
}

/** Nội dung của chặng phải đúng schema của CHÍNH trò đó — không có schema bài học riêng. */
function lessonStageContentProblems(stage, label) {
  const problems = [];
  const game = stage.game;
  if (!game || typeof game !== 'object') {
    problems.push(label + ' chưa có nội dung trò chơi.');
    return problems;
  }
  if (game.template !== stage.gameType) problems.push(label + ' có loại trò chơi không khớp với nội dung.');
  if (game.template === 'matching') {
    const pairs = game.matchingGame && game.matchingGame.pairs;
    if (!Array.isArray(pairs) || pairs.length < 2) problems.push(label + ' (ghép cặp) cần ít nhất 2 cặp.');
    return problems;
  }
  if (game.template === 'treasure-hunt') {
    if (!game.treasureHunt || !Array.isArray(game.treasureHunt.stages) || !game.treasureHunt.stages.length) {
      problems.push(label + ' (kho báu) cần ít nhất 1 chặng có câu hỏi.');
    }
    return problems;
  }
  if (game.template === 'race') {
    if (!game.race || !Array.isArray(game.race.teams) || game.race.teams.length < 2) problems.push(label + ' (đường đua) cần ít nhất 2 đội.');
    if (!game.race || !Array.isArray(game.race.questions) || !game.race.questions.length) problems.push(label + ' (đường đua) cần câu hỏi.');
    return problems;
  }
  const questions = Array.isArray(game.questions) ? game.questions : [];
  if (!questions.length) {
    problems.push(label + ' chưa có câu hỏi.');
    return problems;
  }
  questions.forEach((question, index) => {
    const qLabel = label + ', câu ' + (index + 1);
    if (!question || !lessonText(question.prompt)) problems.push(qLabel + ' chưa có câu hỏi.');
    const textAnswer = question && (question.type === 'fill-in-blank' || question.type === 'short-answer');
    if (textAnswer) {
      if (!lessonText(question.correctAnswer)) problems.push(qLabel + ' chưa có đáp án.');
      return;
    }
    const options = question && Array.isArray(question.options) ? question.options : [];
    if (options.length < 2) problems.push(qLabel + ' cần ít nhất 2 phương án.');
    if (!options.some((option) => option && option.id === question.correctOptionId)) {
      problems.push(qLabel + ' chưa chọn đáp án đúng trong các phương án.');
    }
  });
  return problems;
}

/** Luật "lưu được hay không": danh sách câu lỗi tiếng Việt (rỗng = hợp lệ). Không kiểm thứ tự chặng. */
function validateGameLesson(input) {
  const problems = [];
  if (!input || typeof input !== 'object') return ['Bài học không có dữ liệu.'];
  if (!lessonText(input.title)) problems.push('Bài học chưa có tên.');
  const stages = Array.isArray(input.stages) ? input.stages : [];
  if (!stages.length) problems.push('Bài học cần ít nhất một chặng.');
  if (stages.length > 12) problems.push('Một bài học chỉ nên có tối đa 12 chặng.');
  const seenIds = new Set();
  stages.forEach((stage, index) => {
    const label = 'Chặng ' + (index + 1);
    if (!stage || typeof stage !== 'object') {
      problems.push(label + ' không có dữ liệu.');
      return;
    }
    if (!lessonText(stage.title)) problems.push(label + ' chưa có tên.');
    if (!isLessonGameType(stage.gameType)) problems.push(label + ' dùng loại trò chơi không được hỗ trợ.');
    if (!lessonText(stage.id) || !LESSON_STAGE_ID_PATTERN.test(String(stage.id))) problems.push(label + ' có mã chặng không hợp lệ.');
    else if (seenIds.has(String(stage.id))) problems.push(label + ' trùng mã chặng với chặng khác.');
    else seenIds.add(String(stage.id));
    lessonStageContentProblems(stage, label).forEach((problem) => problems.push(problem));
  });
  return problems;
}

/** Tóm tắt cho trang danh sách: cần `progress` để nói "đã xong mấy chặng". */
function summarizeGameLesson(lesson, progress) {
  const stages = lesson && Array.isArray(lesson.stages) ? lesson.stages : [];
  const done = stages.filter((stage) => progress && progress.stages && progress.stages[stage.id] &&
    progress.stages[stage.id].status === 'completed').length;
  return {
    id: lesson.id,
    title: lesson.title,
    subject: lesson.subject,
    grade: lesson.grade,
    stageCount: stages.length,
    totalMinutes: lesson.totalMinutes || stages.reduce((sum, stage) => sum + stage.durationMinutes, 0),
    completedStages: done,
    createdAt: lesson.createdAt,
    updatedAt: lesson.updatedAt
  };
}

function emptyLessonProgress(lessonId, now) {
  return { lessonId, stages: {}, updatedAt: now };
}

/**
 * Ghi một lượt chơi vào tiến trình và trả BẢN MỚI. `started` → `playing`, `finished` → `completed`;
 * không bao giờ hạ một chặng đã xong xuống thấp hơn.
 */
function recordStageProgress(progress, lessonId, stageId, event, now) {
  const base = progress && progress.lessonId === lessonId
    ? { lessonId, stages: Object.assign({}, progress.stages), updatedAt: progress.updatedAt }
    : emptyLessonProgress(lessonId, now);
  const current = base.stages[stageId] || { status: 'not_started', plays: 0, updatedAt: now };
  const next = Object.assign({}, current, { updatedAt: now });
  if (event && event.kind === 'started') {
    next.status = 'playing';
    next.plays = (Number(current.plays) || 0) + 1;
  } else if (event && event.kind === 'finished') {
    next.status = 'completed';
    if (Number.isFinite(Number(event.points))) next.lastPoints = Number(event.points);
    if (Number.isFinite(Number(event.maxPoints))) next.lastMaxPoints = Number(event.maxPoints);
  } else {
    next.status = current.status === 'completed' ? 'completed' : 'interrupted';
  }
  base.stages[stageId] = next;
  base.updatedAt = now;
  return base;
}

/** Chặng kế tiếp được *đề xuất* (không bắt buộc) — chặng chưa xong kế tiếp, không phải bản thân nó. */
function suggestNextStage(lesson, progress, currentStageId) {
  const stages = lesson && Array.isArray(lesson.stages) ? lesson.stages : [];
  const currentIndex = stages.findIndex((stage) => stage.id === currentStageId);
  const ordered = currentIndex >= 0 ? stages.slice(currentIndex + 1).concat(stages.slice(0, currentIndex)) : stages;
  return ordered.find((stage) => {
    const state = progress && progress.stages ? progress.stages[stage.id] : undefined;
    return !state || state.status !== 'completed';
  }) || null;
}

if (typeof module !== 'undefined') module.exports = {
  LESSON_STAGE_PHASE_LABELS,
  LESSON_STAGE_GAME_LABELS,
  LESSON_STAGE_STATUS_LABELS,
  GAME_LESSON_SCHEMA_VERSION,
  lessonStageId,
  newGameLessonId,
  normalizeGameLesson,
  validateGameLesson,
  summarizeGameLesson,
  emptyLessonProgress,
  recordStageProgress,
  suggestNextStage
};
