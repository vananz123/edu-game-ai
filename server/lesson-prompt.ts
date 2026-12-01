/**
 * #385d — prompt và bộ đọc kết quả cho "Bài học trò chơi" sinh bằng AI.
 *
 * Dùng chung cho CẢ HAI gateway (`server/index.ts` chạy Express, `worker/index.ts` chạy Cloudflare
 * Workers — worker `import` thẳng từ đây), nên câu prompt và luật kiểm dữ liệu chỉ có một bản.
 *
 * Ba quyết định:
 *  1. **AI trả `questions`, không trả game object.** Model không được quyền dựng schema game: nó trả
 *     câu hỏi (prompt + phương án + chỉ số đáp án đúng), còn app dựng `EducationalGame` bằng code của
 *     mình. Nhờ vậy một câu trả lời "gần đúng" không thể tạo ra một trò chơi sai schema.
 *  2. **Chỉ 5 loại trò đang có.** `gameType` nằm trong danh sách trắng; model trả loại khác thì cả
 *     chặng bị loại, không phải "đoán gần nhất".
 *  3. **Đọc được là một phần của hợp đồng.** `parseLessonPayload` không ném: nó trả
 *     `{ok:false, reason}` để gateway trả 502 có câu tiếng Việt thay vì 500 trống.
 */

export const LESSON_GAME_TYPES = ['quiz', 'scenario', 'matching', 'treasure-hunt', 'race'] as const;
export type LessonPayloadGameType = (typeof LESSON_GAME_TYPES)[number];

export const LESSON_MIN_STAGES = 2;
export const LESSON_MAX_STAGES = 6;
export const LESSON_MIN_QUESTIONS = 2;
export const LESSON_MAX_QUESTIONS = 8;

export interface LessonPayloadQuestion {
  prompt: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface LessonPayloadStage {
  title: string;
  objective: string;
  description: string;
  durationMinutes: number;
  gameType: LessonPayloadGameType;
  reason: string;
  questions: LessonPayloadQuestion[];
}

export interface LessonPayload {
  title: string;
  subject: string;
  grade: string;
  description: string;
  objectives: string[];
  stages: LessonPayloadStage[];
}

export interface LessonPromptInput {
  text: string;
  sourceName?: string;
  subject?: string;
  grade?: string;
  stageCount?: number;
}

/** Câu prompt. Nói rõ "không bịa" — cùng luật với bộ thiết kế offline đang dùng. */
export function lessonPrompt(input: LessonPromptInput): string {
  const stageCount = Math.max(LESSON_MIN_STAGES, Math.min(LESSON_MAX_STAGES, Math.round(Number(input.stageCount) || 4)));
  // Loại trò gán THEO CHẶNG chứ không chỉ "hãy đa dạng": model nhỏ nhận một lời khuyên chung vẫn trả
  // toàn `quiz` (đã đo thật hai lần), còn một danh sách đích danh thì nó theo.
  const rotation = ['quiz', 'matching', 'scenario', 'treasure-hunt', 'race'];
  const plan: string[] = [];
  for (let index = 0; index < stageCount; index += 1) {
    plan.push(`chặng ${index + 1} "${rotation[index % rotation.length]}"`);
  }
  return `Bạn thiết kế MỘT bài học tương tác nhiều chặng bằng tiếng Việt cho học sinh phổ thông. Chỉ trả về JSON, không markdown, không giải thích ngoài JSON.
Schema: {"title":"","subject":"","grade":"","description":"","objectives":[""],"stages":[{"title":"","objective":"","description":"","durationMinutes":5,"gameType":"quiz|scenario|matching|treasure-hunt|race","reason":"","questions":[{"prompt":"","options":["","",""],"correctIndex":0,"explanation":""}]}]}
Tạo ${stageCount} chặng (từ ${LESSON_MIN_STAGES} đến ${LESSON_MAX_STAGES}), mỗi chặng ${LESSON_MIN_QUESTIONS}-${LESSON_MAX_QUESTIONS} câu, 3 phương án mỗi câu và đúng MỘT đáp án (correctIndex là chỉ số 0-based).
"reason" là một câu giải thích vì sao loại trò đó hợp với nội dung chặng.
Dùng ĐÚNG loại trò này cho từng chặng: ${plan.join(', ')}. (Các chặng vẫn luôn trả "questions" như schema; với "matching" hãy cho mỗi câu một thuật ngữ ngắn làm "prompt" và đáp án đúng là định nghĩa ngắn.)
Môn: ${input.subject || 'tự xác định từ tài liệu'}; lớp: ${input.grade || 'tự xác định'}; tài liệu: ${input.sourceName || 'không có'}.
CHỈ dùng kiến thức có trong tài liệu dưới đây. Không thêm điều luật, số liệu, tên riêng hay dữ kiện nào không có trong tài liệu; nếu tài liệu thiếu dữ kiện để hỏi thì hỏi ít câu hơn.
Nội dung tài liệu:
${input.text}`;
}

function text(value: unknown): string {
  if (value === null || value === undefined) return '';
  return String(value).trim();
}

/** Một câu: `options` phải có ≥2 phương án khác rỗng và `correctIndex` phải trỏ vào MỘT phương án. */
function parseQuestion(raw: unknown): LessonPayloadQuestion | null {
  if (!raw || typeof raw !== 'object') return null;
  const entry = raw as Record<string, unknown>;
  const prompt = text(entry.prompt);
  if (!prompt) return null;
  const options = (Array.isArray(entry.options) ? entry.options : []).map(text).filter(Boolean);
  if (options.length < 2) return null;
  const index = Number(entry.correctIndex);
  if (!Number.isInteger(index) || index < 0 || index >= options.length) return null;
  return { prompt, options, correctIndex: index, explanation: text(entry.explanation) };
}

/** Một chặng: loại trò phải thuộc danh sách trắng và phải có câu hỏi dùng được. */
function parseStage(raw: unknown): LessonPayloadStage | null {
  if (!raw || typeof raw !== 'object') return null;
  const entry = raw as Record<string, unknown>;
  const gameType = text(entry.gameType) as LessonPayloadGameType;
  if (!LESSON_GAME_TYPES.includes(gameType)) return null;
  const questions = (Array.isArray(entry.questions) ? entry.questions : [])
    .map(parseQuestion)
    .filter((question): question is LessonPayloadQuestion => Boolean(question))
    .slice(0, LESSON_MAX_QUESTIONS);
  if (questions.length < LESSON_MIN_QUESTIONS) return null;
  const duration = Number(entry.durationMinutes);
  return {
    title: text(entry.title) || 'Chặng',
    objective: text(entry.objective),
    description: text(entry.description),
    durationMinutes: Number.isFinite(duration) && duration > 0 ? Math.min(60, Math.round(duration)) : 6,
    gameType,
    reason: text(entry.reason),
    questions
  };
}

/**
 * Đọc JSON của model. Không ném. Chặng hỏng bị **loại** (không phải sửa); nếu còn dưới
 * `LESSON_MIN_STAGES` chặng thì cả bài học bị coi là không dùng được — im lặng bỏ bớt rồi trả một
 * "bài học" một chặng sẽ khiến giáo viên tưởng AI làm đúng yêu cầu.
 */
export function parseLessonPayload(raw: string): { ok: true; lesson: LessonPayload } | { ok: false; reason: string } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(String(raw || ''));
  } catch {
    return { ok: false, reason: 'invalid_lesson_json' };
  }
  // Một MẢNG không phải bài học: từ chối ngay thay vì rơi xuống nhánh "thiếu chặng", để câu lỗi
  // của gateway nói đúng chuyện (model trả sai hình dạng, không phải trả thiếu chặng).
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { ok: false, reason: 'invalid_lesson_json' };
  }
  const entry = parsed as Record<string, unknown>;
  const stages = (Array.isArray(entry.stages) ? entry.stages : [])
    .map(parseStage)
    .filter((stage): stage is LessonPayloadStage => Boolean(stage))
    .slice(0, LESSON_MAX_STAGES);
  if (stages.length < LESSON_MIN_STAGES) return { ok: false, reason: 'not_enough_usable_stages' };
  const title = text(entry.title);
  if (!title) return { ok: false, reason: 'missing_title' };
  return {
    ok: true,
    lesson: {
      title,
      subject: text(entry.subject),
      grade: text(entry.grade),
      description: text(entry.description),
      objectives: (Array.isArray(entry.objectives) ? entry.objectives : []).map(text).filter(Boolean).slice(0, 6),
      stages
    }
  };
}
