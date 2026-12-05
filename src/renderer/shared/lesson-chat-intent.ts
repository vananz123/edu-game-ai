// @ts-nocheck -- renderer chrome; classic script, khai báo global cho các tệp anh em.
//
// #413 — bản SONG của luật "câu này có đòi một BỘ CÂU HỎI không?".
//
// Luật thật nằm ở main: `src/services/lesson/lesson-chat.ts` (`classifyLessonChatIntent`,
// `requestedQuestionCount`) cùng `isQuestionSetRequest` của `src/ai-core/document-assist.ts`. Renderer là
// classic script, không import được module của main, mà cú gửi thì phải biết TRƯỚC khi gọi IPC là lượt này
// có sinh bộ câu hỏi hay không — để hỏi lại "bao nhiêu câu?" thay vì lặng lẽ lấy 5.
//
// Vì sao không viết một luật thứ hai tuỳ hứng: `tests/unit/lesson-chat-intent-mirror.test.ts` chạy CẢ HAI
// bản trên cùng một bộ câu (có dấu, không dấu, có số, có dấu hỏi cuối câu, ba chế độ) và đòi kết quả giống
// nhau từng câu. Lệch một chỗ là đỏ — đó là cách giữ "một luật" khi buộc phải có hai bản.
const LESSON_CHAT_MAX_COUNT = 30;
const LESSON_CHAT_GAME_NOUN = /\b(tro choi|game|quiz|thi dua|duong dua|o an chu|nha mau|khach tham du)\b/;
const LESSON_CHAT_MAKE_VERB = /\b(tao|lam|soan|viet|doi|ghi|nho|giup)\b/;
const LESSON_CHAT_COUNT_BEFORE_ITEM = /\b(\d{1,2})\b[^.\n]{0,15}\b(cau hoi|cau|hoi)\b/;
const LESSON_CHAT_COUNT_AFTER_ITEM = /\b(cau hoi|cau)\b[^.\n]{0,15}\b(\d{1,2})\b/;

/** Bỏ dấu tiếng Việt, giữ nguyên dấu câu — đúng như `foldChatText` của main. */
function foldLessonChatText(value) {
  return String(value == null ? '' : value)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase();
}

/** Bỏ dấu VÀ dấu câu — đúng như `normalizeText` mà `isQuestionSetRequest` dùng. */
function foldLessonChatWords(value) {
  return foldLessonChatText(value).replace(/[^a-z0-9]+/g, ' ').trim();
}

/** `isQuestionSetRequest` của main, nguyên văn ba mẫu. */
function lessonChatIsQuestionSetRequest(question) {
  const normalized = foldLessonChatWords(question);
  return /\b(tao|soan|viet|doi|thay|lam|cho)\b.{0,45}\b(bo|danh sach|cau hoi)\b/.test(normalized) ||
    /\b(bo|danh sach)\b.{0,35}\b(cau hoi)\b.{0,30}\b(khac|moi|tiep|nua)\b/.test(normalized) ||
    /\b(cau hoi)\b.{0,30}\b(khac|moi|tiep|nua)\b/.test(normalized);
}

/** `'answer'` | `'question_set'` — cùng thứ tự quyết định với `classifyLessonChatIntent` của main. */
function lessonChatIntentOf(question, mode) {
  if (mode === 'question_set') return 'question_set';
  if (mode === 'answer') return 'answer';
  const raw = String(question == null ? '' : question).trim();
  if (!raw) return 'answer';
  if (lessonChatIsQuestionSetRequest(raw)) return 'question_set';
  if (/["?]\s*$/.test(raw)) return 'answer';
  const folded = foldLessonChatText(raw);
  return LESSON_CHAT_GAME_NOUN.test(folded) && LESSON_CHAT_MAKE_VERB.test(folded) ? 'question_set' : 'answer';
}

/**
 * Số câu hỏi GIÁO VIÊN ĐÃ NÓI RA trong câu, hoặc `null` khi họ không nói.
 *
 * `null` là thông tin, không phải lỗi: đó chính là lúc app phải hỏi lại thay vì lặng lẽ lấy 5. Chỉ đọc chữ
 * số — đánh vần "tám" là cái bẫy ngôn ngữ mà luật này cố ý không đoán (cùng quyết định với main).
 */
function lessonChatStatedCount(question) {
  const folded = foldLessonChatText(question);
  const before = LESSON_CHAT_COUNT_BEFORE_ITEM.exec(folded);
  if (before) return Math.min(LESSON_CHAT_MAX_COUNT, Math.max(1, Math.round(Number(before[1]))));
  const after = LESSON_CHAT_COUNT_AFTER_ITEM.exec(folded);
  if (after) return Math.min(LESSON_CHAT_MAX_COUNT, Math.max(1, Math.round(Number(after[2]))));
  return null;
}
