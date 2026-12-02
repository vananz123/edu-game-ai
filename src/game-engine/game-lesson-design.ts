// @ts-nocheck -- game-engine: script toàn cục cho renderer (và `require` được trong test).
//
// #385 — thiết kế "Bài học trò chơi" từ nội dung giáo án, KHÔNG gọi AI.
//
// Yêu cầu của chủ dự án: AI phân tích giáo án rồi chia bài học thành nhiều chặng, mỗi chặng là một
// trò có sẵn. Nhưng có một ràng buộc mạnh hơn: **AI phải bảo toàn tính chính xác của kiến thức từ
// tài liệu nguồn**, và app phải chạy **offline-first**. Vì vậy lớp này làm phần việc không thể sai
// kiến thức: nó **bóc chữ từ chính tài liệu** (cloze trên câu có sẵn, cặp thuật ngữ ↔ câu định
// nghĩa) thay vì "viết ra" kiến thức mới. Không câu hỏi nào ở đây chứa dữ kiện không có trong giáo
// án — mọi phương án nhiễu đều là thuật ngữ khác của cùng bài.
//
// Vì sao ở `game-engine/` chứ không ở `services/`: trang mục lục chạy trong renderer, mà renderer chỉ
// nạp `game-engine/*.js`; `services/*.ts` chạy ở tiến trình chính. Tệp này không `import` gì — một
// `import` sẽ biến nó thành module và mất tính script toàn cục.
//
// Số chặng KHÔNG cố định: nó phụ thuộc lượng câu bóc được, không phải số tiêu đề của giáo án.

/** Từ dừng tiếng Việt (đã bỏ dấu): giữ chúng lại thì câu hỏi sẽ vô nghĩa. */
const LESSON_STOP_WORDS = {
  nhung: 1, cung: 1, trong: 1, duoc: 1, khong: 1, nhieu: 1, phai: 1, nhu: 1, theo: 1, bang: 1,
  giua: 1, truoc: 1, sau: 1, tren: 1, duoi: 1, ngoai: 1, cach: 1, viec: 1, dieu: 1, nhom: 1,
  phan: 1, thuoc: 1, giup: 1, cho: 1, cua: 1, khi: 1, hoac: 1, vi: 1, nen: 1, va: 1, la: 1,
  co: 1, cac: 1, mot: 1, hai: 1, ba: 1, bon: 1, nam: 1, sau: 1, bay: 1, tam: 1, chin: 1, muoi: 1
};

const LESSON_TERM_MAX = 8;
const LESSON_QUESTION_MIN = 3;

function lessonFold(text) {
  return String(text || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/gu, '')
    .replace(/đ/gu, 'd')
    .replace(/Đ/gu, 'D')
    .toLowerCase();
}

function lessonSentences(text) {
  return String(text || '')
    .split(/(?<=[.!?…])\s+|\n+/u)
    .map((line) => line.trim())
    .filter((line) => line.length >= 24 && line.length <= 240);
}

/**
 * Bóc thuật ngữ ứng viên: cụm 1–3 chữ, không phải từ dừng, xuất hiện ≥ 2 lần trong toàn giáo án.
 *
 * Đếm theo CỬA SỔ TRƯỢT trên dãy từ chứ không bằng regex tham lam: một mẫu
 * `\p{L}+(?:\s+\p{L}+){0,2}` nuốt trọn ba chữ đầu câu ("Quang hợp là") rồi bị loại vì có từ dừng,
 * và cụm thật "Quang hợp" không bao giờ được đếm (đo được đúng một thuật ngữ cho cả giáo án).
 */
function extractLessonTerms(input) {
  const provided = (input && Array.isArray(input.keyConcepts) ? input.keyConcepts : [])
    .map((term) => String(term || '').trim())
    .filter(Boolean);
  const sections = input && Array.isArray(input.sections) ? input.sections : [];
  const corpus = [String((input && input.title) || '')]
    .concat(sections.map((section) => String(section.heading || '') + '. ' + String(section.text || '')))
    .join('\n');
  const counts = new Map();
  const words = corpus.match(/[\p{L}][\p{L}\p{M}'’-]*/gu) || [];
  for (let start = 0; start < words.length; start += 1) {
    for (let size = 1; size <= 3 && start + size <= words.length; size += 1) {
      const window = words.slice(start, start + size);
      let blocked = false;
      for (const word of window) {
        const folded = lessonFold(word);
        if (LESSON_STOP_WORDS[folded] || folded.length < 3) {
          blocked = true;
          break;
        }
      }
      if (blocked) continue;
      const label = window.join(' ');
      const key = lessonFold(label);
      if (key.length < 4) continue;
      const current = counts.get(key);
      if (current) current.count += 1;
      else counts.set(key, { label, count: 1 });
    }
  }
  /* Xếp hạng rồi bỏ CỤM CON của cụm đã chọn: cửa sổ trượt luôn sinh ra "Quang", "chất", "chất diệp"
     bên cạnh "Quang hợp", "chất diệp lục" — giữ cả hai thì nhiễu cũng thành đáp án đúng. */
  const rankedRaw = [...counts.values()]
    .filter((entry) => entry.count >= 2)
    .sort((a, b) => b.count - a.count || b.label.length - a.label.length)
    .map((entry) => entry.label);
  const ranked = [];
  for (const label of rankedRaw) {
    const key = lessonFold(label);
    if (ranked.some((chosen) => lessonFold(chosen).includes(key))) continue;
    ranked.push(label);
  }
  const merged = [];
  for (const term of provided.concat(ranked)) {
    const key = lessonFold(term);
    if (!key || merged.some((existing) => lessonFold(existing) === key)) continue;
    merged.push(term);
    if (merged.length >= LESSON_TERM_MAX) break;
  }
  return merged;
}

/** Câu gốc → câu hỏi điền khuyết: bỏ đúng thuật ngữ, giữ nguyên phần còn lại của tài liệu. */
function buildClozeItems(input, terms) {
  const sections = input && Array.isArray(input.sections) ? input.sections : [];
  const items = [];
  const lines = [];
  for (const section of sections) {
    for (const line of lessonSentences(section.text)) lines.push(line);
  }
  for (const term of terms) {
    const needle = lessonFold(term);
    const line = lines.find((candidate) => lessonFold(candidate).includes(needle));
    if (!line) continue;
    const index = lessonFold(line).indexOf(needle);
    const prompt = (line.slice(0, index) + '………' + line.slice(index + term.length)).trim();
    const distractors = terms.filter((other) => lessonFold(other) !== needle).slice(0, 3);
    if (distractors.length < 2) continue;
    items.push({ prompt, answer: term, distractors: distractors.slice(0, 2), source: line });
  }
  return items;
}

function lessonOptionsFor(item, seed) {
  // Nhiễu đặt cố định theo `seed` để hai lần dựng cùng một giáo án ra cùng một bài học.
  const slots = [item.answer].concat(item.distractors);
  const shift = seed % slots.length;
  const ordered = slots.slice(shift).concat(slots.slice(0, shift));
  const options = ordered.map((text, index) => ({ id: String.fromCharCode(97 + index), text }));
  const correct = options.find((option) => option.text === item.answer);
  return { options, correctOptionId: correct ? correct.id : 'a' };
}

function lessonMcq(item, index) {
  const built = lessonOptionsFor(item, index);
  return {
    id: 'q' + (index + 1),
    type: 'multiple-choice',
    prompt: item.prompt,
    options: built.options,
    correctOptionId: built.correctOptionId,
    explanation: item.source,
    points: 100
  };
}

function lessonTextQuestion(item, index) {
  return {
    id: 'q' + (index + 1),
    type: 'fill-in-blank',
    prompt: item.prompt,
    options: [],
    correctOptionId: '',
    correctAnswer: item.answer,
    explanation: item.source,
    points: 100
  };
}

function lessonBaseGame(input, stageTitle, template) {
  return {
    id: '',
    title: stageTitle,
    subject: (input && input.subject) || '',
    grade: (input && input.grade) || '',
    topic: (input && input.title) || '',
    template,
    description: 'Chặng của bài học: ' + ((input && input.title) || ''),
    questions: [],
    tags: ['bài học trò chơi'],
    sourceName: (input && input.sourceName) || '',
    createdAt: (input && input.now) || new Date().toISOString(),
    gameSetup: { scoringMode: 'tra-loi:thi-dau' }
  };
}

function lessonQuizStage(input, items, stageIndex, phase, title, objective) {
  if (items.length < LESSON_QUESTION_MIN) return null;
  const game = lessonBaseGame(input, title, 'quiz');
  game.questions = items.slice(0, 4).map((item, index) => lessonMcq(item, index));
  return {
    id: '',
    order: stageIndex + 1,
    phase,
    title,
    objective,
    description: 'Các câu hỏi lấy nguyên câu văn của giáo án, chỉ bỏ đi thuật ngữ cần điền.',
    durationMinutes: 6,
    gameType: 'quiz',
    reason: 'Chặng mở đầu hợp với câu hỏi nhanh để cả lớp cùng vào bài.',
    game
  };
}

function lessonMatchingStage(input, items, stageIndex) {
  const pairs = items.slice(0, 4).map((item, index) => ({ id: 'p' + (index + 1), left: item.answer, right: item.source }));
  if (pairs.length < 2) return null;
  const game = lessonBaseGame(input, 'Ghép cặp: ' + input.title, 'matching');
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
  return {
    id: '',
    order: stageIndex + 1,
    phase: 'kham-pha',
    title: 'Ghép thuật ngữ với câu trong giáo án',
    objective: 'Nhận ra thuật ngữ qua đúng câu văn của bài học.',
    description: 'Kéo mỗi thuật ngữ về đúng câu định nghĩa lấy nguyên văn từ giáo án.',
    durationMinutes: 5,
    gameType: 'matching',
    reason: 'Nội dung là cặp thuật ngữ ↔ câu gốc, nên dạng ghép cặp kiểm tra trí nhớ mà không thêm chữ mới.',
    game
  };
}

function lessonTreasureStage(input, items, stageIndex) {
  if (items.length < 2) return null;
  const game = lessonBaseGame(input, 'Kho báu: ' + input.title, 'treasure-hunt');
  const picked = items.slice(0, 3);
  game.treasureHunt = {
    character: 'Nhà thám hiểm',
    intro: 'Mỗi câu đúng mở một chặng của hành trình.',
    journeyBonus: 50,
    hiddenItemBonus: 20,
    stages: picked.map((item, index) => {
      const question = lessonMcq(item, index);
      return {
        id: 'ts' + (index + 1),
        name: 'Chặng ' + (index + 1),
        story: 'Câu văn của bài học đang bị giấu mất một thuật ngữ.',
        taskDescription: 'Chọn thuật ngữ còn thiếu trong câu.',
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
        nextStageId: index + 1 < picked.length ? 'ts' + (index + 2) : null
      };
    })
  };
  return {
    id: '',
    order: stageIndex + 1,
    phase: 'luyen-tap',
    title: 'Giải mã kho báu',
    objective: 'Điền đúng thuật ngữ để mở từng chặng của hành trình.',
    description: 'Ba chặng, mỗi chặng là một câu lấy từ giáo án với một chỗ trống.',
    durationMinutes: 7,
    gameType: 'treasure-hunt',
    reason: 'Chuỗi câu ngắn của giáo án vừa với dạng hành trình nhiều chặng của trò kho báu.',
    game
  };
}

function lessonTextStage(input, items, stageIndex) {
  if (items.length < 2) return null;
  const game = lessonBaseGame(input, 'Điền thuật ngữ', 'quiz');
  game.questions = items.slice(0, 4).map((item, index) => lessonTextQuestion(item, index));
  return {
    id: '',
    order: stageIndex + 1,
    phase: 'van-dung',
    title: 'Tự viết thuật ngữ',
    objective: 'Nhớ và viết đúng thuật ngữ, không cần phương án để chọn.',
    description: 'Gõ lại thuật ngữ còn thiếu trong câu gốc.',
    durationMinutes: 6,
    gameType: 'quiz',
    reason: 'Sau khi đã nhận ra thuật ngữ, viết lại là bước nhớ sâu hơn chọn phương án.',
    game
  };
}

function lessonRaceStage(input, items, stageIndex) {
  if (items.length < 3) return null;
  const game = lessonBaseGame(input, 'Đường đua: ' + input.title, 'race');
  game.race = {
    trackLength: 20,
    maxRounds: 3,
    stepByDifficulty: true,
    luckEnabled: false,
    teams: [ { id: 't1', name: 'Đội 1', icon: '🚀' }, { id: 't2', name: 'Đội 2', icon: '⭐' } ],
    cells: [],
    questions: items.slice(0, 5).map((item, index) => {
      const built = lessonOptionsFor(item, index);
      return {
        id: 'rq' + (index + 1),
        prompt: item.prompt,
        options: built.options.map((option) => ({ id: option.id, text: option.text })),
        correctOptionId: built.correctOptionId,
        explanation: item.source
      };
    })
  };
  return {
    id: '',
    order: stageIndex + 1,
    phase: 'cung-co',
    title: 'Đường đua củng cố',
    objective: 'Trả lời nhanh và đúng để đưa đội về đích.',
    description: 'Hai đội thi đua trên các câu bóc từ giáo án.',
    durationMinutes: 8,
    gameType: 'race',
    reason: 'Phần cuối bài cần nhịp nhanh và cạnh tranh — đúng thế mạnh của trò đường đua.',
    game
  };
}

/**
 * Giáo án → bài học. Không AI, không mạng, cùng đầu vào ⇒ cùng đầu ra.
 *
 * Thứ tự chặng là một *gợi ý* sư phạm (khởi động → khám phá → luyện tập → vận dụng → củng cố) và
 * chỉ dùng những dạng có đủ dữ liệu thật; thiếu dữ liệu thì bỏ chặng đó chứ không bịa.
 */
function designGameLesson(input) {
  const terms = extractLessonTerms(input);
  const items = buildClozeItems(input, terms);
  const candidates = [
    lessonQuizStage(input, items.slice(0, 4), 0, 'khoi-dong', 'Khởi động: nhận ra thuật ngữ', 'Nhớ lại thuật ngữ quen thuộc trong bài.'),
    lessonMatchingStage(input, items, 1),
    lessonTreasureStage(input, items.slice(2), 2),
    lessonTextStage(input, items.slice(1), 3),
    lessonRaceStage(input, items.slice(1), 4)
  ];
  const stages = [];
  for (const stage of candidates) {
    if (!stage) continue;
    stage.id = lessonStageId(stages.length + 1);
    stage.order = stages.length + 1;
    stage.game.id = 'lesson-stage-' + (stages.length + 1);
    stage.game.title = String(input.title || 'Bài học') + ' — ' + stage.title;
    stages.push(stage);
  }
  if (!stages.length) {
    // Không đủ dữ liệu để chia chặng: vẫn trả MỘT bài học hợp lệ, và nói thẳng vì sao.
    const fallback = lessonBaseGame(input, String(input.title || 'Bài học'), 'quiz');
    fallback.questions = [
      {
        id: 'q1',
        type: 'multiple-choice',
        prompt: 'Giáo án chưa đủ câu văn để bóc câu hỏi. Hãy soạn câu hỏi cho chặng này.',
        options: [ { id: 'a', text: 'Đồng ý' }, { id: 'b', text: 'Sửa sau' } ],
        correctOptionId: 'a',
        explanation: '',
        points: 100
      }
    ];
    stages.push({
      id: lessonStageId(1),
      order: 1,
      phase: 'khoi-dong',
      title: String(input.title || 'Bài học'),
      objective: (input.objectives && input.objectives[0]) || 'Mục tiêu của bài học.',
      description: 'Chặng duy nhất, cần bổ sung nội dung.',
      durationMinutes: 5,
      gameType: 'quiz',
      reason: 'Giáo án quá ngắn để chia chặng — hãy soạn thêm câu hỏi.',
      game: fallback
    });
  }
  const totalMinutes = stages.reduce((sum, stage) => sum + stage.durationMinutes, 0);
  return {
    id: newGameLessonId(),
    schemaVersion: GAME_LESSON_SCHEMA_VERSION,
    title: String(input.title || 'Bài học trò chơi'),
    description: 'Bài học nhiều chặng dựng từ giáo án “' + String((input && input.sourceName) || (input && input.title) || '') + '”.',
    objectives: (input && Array.isArray(input.objectives) ? input.objectives : []).slice(0, 4),
    subject: (input && input.subject) || '',
    grade: (input && input.grade) || '',
    sourceLessonId: (input && input.sourceLessonId) || null,
    sourceName: (input && input.sourceName) || '',
    totalMinutes,
    stages,
    createdAt: (input && input.now) || new Date().toISOString(),
    updatedAt: (input && input.now) || new Date().toISOString()
  };
}


/**
 * #400 — tên bài học lấy từ TÊN TỆP giáo án.
 *
 * Tên tệp thật là `di-tim-le-song-viktor-emil-frankl.pdf`; bê nguyên vào thẻ bài học thì giáo viên đọc
 * một chuỗi slug do máy tạo, không phải tên bài. Bỏ đuôi tệp, đổi `-`/`_` thành dấu cách, gộp khoảng
 * trắng, viết hoa chữ đầu. Không "dịch" gì thêm: tên người đặt là tên người đặt.
 */
function lessonTitleFromSourceName(name) {
  const base = String(name == null ? '' : name).replace(/\.[a-z0-9]{1,5}$/iu, '').trim();
  const words = base.replace(/[-_]+/gu, ' ').replace(/\s+/gu, ' ').trim();
  if (!words) return 'Bài học trò chơi';
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/** Đổi loại trò của một chặng: nội dung cũ KHÔNG được giữ lại nếu không hợp schema mới. */
function convertStageGameType(stage, gameType) {
  if (stage.gameType === gameType) return stage;
  const questions = Array.isArray(stage.game && stage.game.questions) ? stage.game.questions : [];
  const game = Object.assign({}, stage.game, { template: gameType, id: stage.id, title: (stage.game && stage.game.title) || stage.title });
  if (gameType === 'quiz' || gameType === 'scenario') game.questions = questions;
  else game.questions = [];
  return Object.assign({}, stage, { gameType, game });
}

if (typeof module !== 'undefined') module.exports = {
  lessonTitleFromSourceName,
  extractLessonTerms,
  buildClozeItems,
  designGameLesson,
  convertStageGameType
};
