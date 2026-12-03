// @ts-nocheck -- game-engine: script toàn cục cho renderer (và `require` được trong test).
//
// #392 — ghép NHIỀU TRÒ CHƠI CÓ SẴN trong Thư viện thành một bài học nhiều chặng.
//
// Ba ranh giới:
//  1. **Chặng mang một BẢN SAO của trò chơi**, không phải một tham chiếu tới thư viện. Nếu chặng chỉ
//     trỏ tới `games.id` thì xoá trò trong Thư viện sẽ làm chết một chặng của bài học đang dạy, và sửa
//     trò trong Thư viện sẽ lặng lẽ đổi bài học của tiết trước. Bản sao cũng có mã trò RIÊNG
//     (`lesson-stage-N`) để `playGame()` không nhầm với trò gốc trong thư viện.
//  2. **Loại trò lấy từ chính trò chơi** (`template`), không hỏi lại giáo viên: một trò ghép cặp đã là
//     "ghép cặp". Template lạ ⇒ chặng bị loại, không đoán.
//  3. **Thứ tự chọn là thứ tự chặng.** Giáo viên chọn theo thứ tự mình sẽ dạy; app không sắp lại theo
//     bảng chữ cái hay theo ngày tạo.

const LESSON_COMPOSE_PHASES = ['khoi-dong', 'kham-pha', 'luyen-tap', 'van-dung', 'cung-co'];
const LESSON_COMPOSE_MIN = 2;
const LESSON_COMPOSE_MAX = 12;

/** `EducationalGame.template` → loại trò của chặng. Không biết thì trả chuỗi rỗng (chặng bị loại). */
function lessonComposeGameType(template) {
  const value = String(template || '').trim();
  if (value === 'quiz') return 'quiz';
  if (value === 'scenario') return 'scenario';
  if (value === 'matching') return 'matching';
  if (value === 'treasure-hunt' || value === 'treasure') return 'treasure-hunt';
  if (value === 'race') return 'race';
  return '';
}

function lessonComposeQuestions(game) {
  if (Array.isArray(game.questions) && game.questions.length) return game.questions.length;
  if (game.matchingGame && Array.isArray(game.matchingGame.pairs)) return game.matchingGame.pairs.length;
  if (game.treasureHunt && Array.isArray(game.treasureHunt.stages)) return game.treasureHunt.stages.length;
  if (game.race && Array.isArray(game.race.questions)) return game.race.questions.length;
  return 0;
}

/**
 * Một trò chơi trong Thư viện → một chặng.
 *
 * `durationMinutes`: ước lượng theo số câu (mỗi câu ~1,5 phút, tối thiểu 5, tối đa 25) — một con số
 * đọc được thay vì một hằng số vô nghĩa cho mọi chặng.
 */
function lessonComposeStage(game, index, now) {
  const gameType = lessonComposeGameType(game && game.template);
  if (!gameType) return null;
  const clone = JSON.parse(JSON.stringify(game));
  const stageNumber = index + 1;
  clone.id = 'lesson-stage-' + stageNumber;
  if (!clone.createdAt) clone.createdAt = now;
  const questions = lessonComposeQuestions(clone);
  return {
    id: '',
    order: stageNumber,
    phase: LESSON_COMPOSE_PHASES[Math.min(index, LESSON_COMPOSE_PHASES.length - 1)],
    title: String(game.title || 'Chặng ' + stageNumber).trim() || 'Chặng ' + stageNumber,
    objective: String(game.topic || game.description || '').trim(),
    description: 'Trò chơi có sẵn trong Thư viện: ' + String(game.title || '').trim(),
    durationMinutes: Math.max(5, Math.min(25, Math.round(5 + questions * 1.5))),
    gameType,
    // Nói ĐÚNG nguồn gốc: giáo viên cần biết chặng này là một trò đã có, không phải nội dung mới.
    reason: 'Lấy từ Thư viện: ' + String(game.title || 'trò chơi').trim() + '.',
    game: clone
  };
}

/**
 * Danh sách trò chơi (theo thứ tự giáo viên chọn) → `GameLesson` đã qua `validateGameLesson`.
 *
 * Trả `{ lesson, problems }`. Không ném: trang gọi cần một câu tiếng Việt để hiện.
 */
function lessonFromLibraryGames(games, options) {
  const settings = options || {};
  const now = String(settings.now || new Date().toISOString());
  const source = Array.isArray(games) ? games : [];
  /* #404 — quá 12 trò thì TỪ CHỐI, không cắt âm thầm. Bản đầu lặng lẽ dừng ở 12 (điều kiện vòng lặp), nên
     giáo viên chọn 14 trò vẫn thấy "đã ghép" và mất hai chặng mà không ai nói gì — một bài học thiếu hai
     chặng là một bài học sai, không phải một bài học gọn. */
  if (source.length > LESSON_COMPOSE_MAX) {
    return {
      lesson: null,
      problems: [
        'Một bài học chỉ nên có tối đa ' + LESSON_COMPOSE_MAX + ' chặng — đang chọn ' + source.length +
          ' trò. Hãy bỏ bớt ' + (source.length - LESSON_COMPOSE_MAX) + ' trò rồi ghép lại.'
      ]
    };
  }
  const stages = [];
  const skipped = [];
  for (let index = 0; index < source.length && stages.length < LESSON_COMPOSE_MAX; index += 1) {
    const stage = lessonComposeStage(source[index], stages.length, now);
    if (!stage) {
      skipped.push(String((source[index] && source[index].title) || 'một trò chơi'));
      continue;
    }
    stage.id = lessonStageId(stages.length + 1);
    stage.order = stages.length + 1;
    stages.push(stage);
  }
  if (stages.length < LESSON_COMPOSE_MIN) {
    return {
      lesson: null,
      problems: [
        'Cần ít nhất ' + LESSON_COMPOSE_MIN + ' trò chơi dùng được để ghép thành một bài học' +
          (skipped.length ? ' (đã bỏ: ' + skipped.join(', ') + ').' : '.')
      ]
    };
  }
  const titles = stages.map((stage) => stage.title);
  const lesson = {
    id: newGameLessonId(),
    schemaVersion: GAME_LESSON_SCHEMA_VERSION,
    title: String(settings.title || '').trim() || 'Bài học ghép: ' + titles[0] + (titles.length > 1 ? ' …' : ''),
    description:
      String(settings.description || '').trim() ||
      'Bài học gồm ' + stages.length + ' chặng, mỗi chặng là một trò chơi có sẵn trong Thư viện.',
    objectives: [],
    subject: String(settings.subject || '').trim(),
    grade: String(settings.grade || '').trim(),
    sourceLessonId: null,
    sourceName: '',
    totalMinutes: stages.reduce((sum, stage) => sum + stage.durationMinutes, 0),
    stages,
    createdAt: now,
    updatedAt: now
  };
  return { lesson, problems: validateGameLesson(lesson) };
}

if (typeof module !== 'undefined') {
  module.exports = { lessonFromLibraryGames, lessonComposeStage, lessonComposeGameType };
}
