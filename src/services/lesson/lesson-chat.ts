/**
 * The "Giáo án" chat (#182).
 *
 * Everything here is Electron-free: the main process hands in a `LessonChatClient`
 * (the same shape the wizard steps use), the documents the teacher picked, and the
 * stored history, and this module returns the turn. That keeps the whole chat
 * testable with a plain mock client — and keeps `main.ts` from growing a second
 * prompt-and-repair pipeline.
 *
 * Two rules shape the design:
 *  - **The teacher's own words are the ceiling on what gets read.** A turn only
 *    answers from what it was given, so #186 made the giving explicit: an API
 *    provider and a GPU-backed local model get the complete lesson, a CPU-only
 *    laptop gets the matching passages, and every turn states under the answer how
 *    much of the attached text the model actually saw (`buildChatEvidence` → `meta`).
 *    Attaching **nothing** is still a supported turn (#183): the prompt says so
 *    explicitly and the answer is labelled a general pedagogical suggestion instead
 *    of pretending to be grounded.
 *  - **A question set is already a game draft.** The "predefined format" is the
 *    existing arena contract (`gameDraftJsonSchemas.arena` + `normalizeDraft`), so
 *    a set the teacher accepts goes straight into the wizard with no converter and
 *    no second model call.
 */
import { isQuestionSetRequest, LOCAL_DOCUMENT_ANALYSIS_MAX_CHARS, selectRelevantEvidence } from '../../ai-core/document-assist';
import { LESSON_PREPROCESS_NO_CUT } from './lesson-preprocess';
import { gameDraftJsonSchemas } from './lesson-contracts';
import { normalizeDraft } from './lesson-normalize';
import {
  buildDraftRepairMessages,
  buildDraftShortfallMessages,
  buildRepairMessages,
  type ChatMessage
} from './lesson-prompts';
import { itemCount } from './lesson-item-repair';
import { isCancelReason, type AiRequestRegistry } from '../ai/ai-transport';
import { runStructuredStep, type LessonChatClient } from './lesson-workflow';
import type {
  ArenaDraft,
  LessonChatCitation,
  LessonChatComposerMode,
  LessonChatEvidenceMeta,
  LessonChatIntent,
  LessonChatMessage
} from '../../shared/lesson-types';

/**
 * Passages taken from one lesson in retrieval mode. #182 sent 3, which on a real
 * 2.145-character giáo án meant ~200 characters of context and answers that could
 * not possibly mean anything (#186).
 */
export const CHAT_RETRIEVAL_QUOTES_PER_DOCUMENT = 12;
/**
 * The ceiling a local turn is held to, expressed in the runtime's own units:
 * characters are a poor proxy for tokens, and Vietnamese runs ~2.5–3 characters
 * per token, so a 12.000-character cap filled only about half of the 8.192-token
 * context the runtime is spawned with — the "AI đọc 12.000/15.000" line while
 * eleven thousand characters of headroom sat unused (#229).
 */
export const CHAT_LOCAL_CONTEXT_TOKENS = 8_192;
/** Vietnamese measures ~2.6 characters per token; 2.5 keeps the estimate honest. */
const CHARS_PER_TOKEN = 2.5;
/** Room kept for the system prompt, the question, the replayed turns and the answer. */
const CHAT_PROMPT_OVERHEAD_CHARS = 4_000;
/**
 * What a local run may read when the caller knows nothing about the context. It
 * replaces `LOCAL_DOCUMENT_ANALYSIS_MAX_CHARS` (12.000) as the chat budget: the
 * analysis path still caps there because its prompts are longer, but the chat was
 * never limited by the model — only by a number chosen before the context grew.
 */
export const CHAT_LOCAL_MAX_CHARS = Math.floor((CHAT_LOCAL_CONTEXT_TOKENS * CHARS_PER_TOKEN) - CHAT_PROMPT_OVERHEAD_CHARS);
/**
 * The marker inserted where a long lesson is cut in whole-document mode: `head X
 * y tail` (X + y ≈ 0.7 of the text), so a summary can still tell the beginning
 * from the end. Elision instead of truncation is the point — a silent tail cut
 * leaves the model believing the lesson ended mid-sentence.
 */
export const CHAT_ELISION_MARKER = '\n[… đã lược bớt phần giữa giáo án …]\n';
/** How the lesson is cut when it exceeds the budget: the middle goes, both ends stay. */
const CHAT_ELISION_HEAD_SHARE = 0.3;
const CHAT_ELISION_TAIL_SHARE = 0.4;
/** Fallback slice per lesson when nothing matched the question's words. */
export const CHAT_FALLBACK_CHARS_PER_DOCUMENT = 500;
/** Previous turns replayed so "ngắn hơn nữa" works (#182 is a chat, not a form). */
export const CHAT_HISTORY_MAX_MESSAGES = 6;
/** Characters kept from each stored turn when replaying history. */
export const CHAT_HISTORY_MAX_CHARS_PER_MESSAGE = 700;
export const CHAT_DEFAULT_QUESTION_COUNT = 5;
/** The arena contract caps a draft at 30 items. */
export const CHAT_MAX_QUESTION_COUNT = 30;

/** How much of the attached lessons a turn may read, decided per provider (#186). */
export interface ChatEvidencePolicy {
  /** Send each lesson complete instead of only the passages that match the question. */
  wholeDocument: boolean;
  quotesPerDocument: number;
  /** Ceiling for the whole prompt's lesson text; `Infinity` means "no ceiling". */
  maxChars: number;
}

/**
 * Cloud reads the lesson whole — the teacher attached the file, so withholding
 * nine tenths of it is the bug being fixed. A local runtime is bounded by the
 * context it was actually spawned with (`contextTokens`, from the runtime facts),
 * so the budget follows the runtime instead of a constant: a Vulkan laptop and a
 * CPU laptop get the same headroom, which is correct — CPU is slower, not blind
 * (#229). The caller passes the GPU fact from the runtime manager rather than
 * guessing from settings, because a Vulkan request that fell back to CPU is a
 * CPU machine.
 */
export function chatEvidencePolicyFor(input: { providerId?: string; localOnGpu?: boolean; contextTokens?: number }): ChatEvidencePolicy {
  if (input.providerId === 'local') {
    return input.localOnGpu
      ? { wholeDocument: true, quotesPerDocument: CHAT_RETRIEVAL_QUOTES_PER_DOCUMENT, maxChars: localChatBudget(input.contextTokens) }
      : { wholeDocument: false, quotesPerDocument: CHAT_RETRIEVAL_QUOTES_PER_DOCUMENT, maxChars: localChatBudget(input.contextTokens) };
  }
  return { wholeDocument: true, quotesPerDocument: CHAT_RETRIEVAL_QUOTES_PER_DOCUMENT, maxChars: LESSON_PREPROCESS_NO_CUT };
}

/** Characters a local turn may spend on lesson text for a runtime with this context. */
export function localChatBudget(contextTokens: number | undefined): number {
  const tokens = Number(contextTokens);
  if (!Number.isFinite(tokens) || tokens <= 0) return CHAT_LOCAL_MAX_CHARS;
  // Never below the old ceiling: a smaller context (a model spawned with --ctx-size
  // 4.096) must not make the chat read less than it did before this change.
  return Math.max(CHAT_LOCAL_MAX_CHARS, Math.floor((tokens * CHARS_PER_TOKEN) - CHAT_PROMPT_OVERHEAD_CHARS));
}

const CHAT_ANSWER_SYSTEM_PROMPT =
  'Bạn là trợ lý sư phạm tiếng Việt của giáo viên. Chỉ được trả lời dựa trên các đoạn trích dẫn của giáo án được cung cấp; nếu đoạn trích không đủ căn cứ, hãy nói rõ là giáo án không nêu điều đó và không bịa thêm. Trả lời ngắn gọn, xuống dòng theo ý. Chỉ trả về DUY NHẤT một đối tượng JSON hợp lệ có dạng {"answer":"..."}, không kèm markdown.';

/** The detail-short answer: the ceiling moves into the prompt so it is obeyable (#229). */
const CHAT_ANSWER_LENGTH_HINT = 'Giữ câu trả lời trong tối đa 6 câu.';
const CHAT_ANSWER_DETAIL_HINT = 'Giáo viên đang hỏi chi tiết, nên hãy trả lời đủ ý bằng các gạch đầu dòng ngắn; có thể dài hơn 6 câu nếu giáo án có nhiều nội dung liên quan, nhưng không lan man.';
/** Words that mean "give me the whole thing", not a one-line lookup (#229). */
const DETAIL_REQUEST = /giải thích|chi tiết|đầy đủ|toàn bộ|cụ thể|liệt kê|so sánh|phân tích|tóm tắt|trình bày|làm rõ|vì sao|tại sao/i;
/** Rough size of a Vietnamese question/answer pair — about 300 tokens (#229). */
const CHAT_PROMPT_PAIR_CHARS = 1_000;

/** The answer ceiling: 512 tokens cut a full "giải thích" answer off mid-sentence. */
export const CHAT_ANSWER_MAX_TOKENS = 1_024;
export const CHAT_ANSWER_DETAIL_MAX_TOKENS = 1_536;

/** How long the model may make a plain answer: detail requests get the longer budget. */
export function chatAnswerMaxTokens(question: string): number {
  return DETAIL_REQUEST.test(String(question || '')) ? CHAT_ANSWER_DETAIL_MAX_TOKENS : CHAT_ANSWER_MAX_TOKENS;
}

/**
 * Everything the prompt spends before the lesson text: the system prompt, the
 * replayed turns, the question and the room the answer needs. The lesson budget
 * is the context minus this, so a long conversation cannot push the answer out
 * of the window (#229).
 */
export function chatPromptOverhead(input: {
  history?: ChatMessage[];
  question?: string;
  answerMaxTokens?: number;
}): number {
  const system = Math.max(
    CHAT_ANSWER_SYSTEM_PROMPT.length, QUESTION_SET_SYSTEM_PROMPT.length,
    UNGROUNDED_ANSWER_SYSTEM_PROMPT.length, UNGROUNDED_QUESTION_SET_SYSTEM_PROMPT.length
  );
  const history = (Array.isArray(input.history) ? input.history : [])
    .reduce((total, message) => total + String(message?.content || '').length, 0);
  const question = String(input.question || '').length * 3 + CHAT_PROMPT_PAIR_CHARS;
  const answer = (Number(input.answerMaxTokens) || CHAT_ANSWER_MAX_TOKENS) * CHARS_PER_TOKEN;
  return Math.ceil(system + history + question + answer);
}

const QUESTION_SET_SYSTEM_PROMPT =
  'Bạn là trợ lý soạn câu hỏi trắc nghiệm tiếng Việt cho giáo viên. Chỉ được dùng nội dung giáo án trong các đoạn trích dẫn; mỗi câu phải có một đáp án đúng duy nhất, giải thích 1 câu và độ khó. Chỉ trả về DUY NHẤT một đối tượng JSON hợp lệ, không kèm markdown.';

/**
 * #183: a turn with **no** lesson attached is legal, so it needs its own system
 * prompt. The difference is not cosmetic — telling the model "chỉ được trả lời dựa
 * trên các đoạn trích dẫn" when there are no quotes invites either a refusal or a
 * fabrication about a document it never saw.
 */
const UNGROUNDED_ANSWER_SYSTEM_PROMPT =
  'Bạn là trợ lý sư phạm tiếng Việt của giáo viên. Lượt này giáo viên không gắn giáo án nào, nên hãy trả lời bằng kiến thức sư phạm chung và nói rõ đó là gợi ý chung chứ không trích từ giáo án của họ; không được bịa rằng mình đang đọc một tài liệu cụ thể. Trả lời ngắn gọn, xuống dòng theo ý. Chỉ trả về DUY NHẤT một đối tượng JSON hợp lệ có dạng {"answer":"..."}, không kèm markdown.';

const UNGROUNDED_QUESTION_SET_SYSTEM_PROMPT =
  'Bạn là trợ lý soạn câu hỏi trắc nghiệm tiếng Việt cho giáo viên. Lượt này không có giáo án kèm theo, nên hãy soạn theo đúng yêu cầu của giáo viên bằng kiến thức của bậc học được nêu; mỗi câu phải có một đáp án đúng duy nhất, giải thích 1 câu và độ khó. Chỉ trả về DUY NHẤT một đối tượng JSON hợp lệ, không kèm markdown.';

/** The arena draft is bigger than an answer, but it was never the cut (#229). */
export const CHAT_QUESTION_SET_MAX_TOKENS = 2_048;

/** The answer prompt carries its own ceiling so the model can obey it (#229). */
export function answerSystemPrompt(grounded: boolean, question: string): string {
  const base = grounded ? CHAT_ANSWER_SYSTEM_PROMPT : UNGROUNDED_ANSWER_SYSTEM_PROMPT;
  const hint = chatAnswerMaxTokens(question) === CHAT_ANSWER_DETAIL_MAX_TOKENS ? CHAT_ANSWER_DETAIL_HINT : CHAT_ANSWER_LENGTH_HINT;
  return `${base} ${hint}`;
}

/** The schema the model must answer into for an in-chat reply. */
export const lessonChatAnswerJsonSchema = {
  name: 'lesson_chat_answer',
  schema: {
    type: 'object',
    properties: { answer: { type: 'string' } },
    required: ['answer'],
    additionalProperties: false
  }
};

/**
 * The predefined question format is the arena draft, reused verbatim from the
 * wizard contract. The ref has its own name so a fixture or a mock can answer the
 * chat without shadowing the wizard's `game_draft_arena` responses.
 */
export function lessonQuestionSetSchemaRef(): { name: string; schema: unknown } | null {
  const schema = gameDraftJsonSchemas.arena;
  return schema ? { name: 'lesson_question_set', schema } : null;
}

/** One lesson the chat may read: what `lesson_documents` holds plus its text. */
export interface LessonChatDocument {
  id: string;
  name: string;
  text: string;
}

export interface ChatEvidenceInput {
  documents: LessonChatDocument[];
  question: string;
  quotesPerDocument?: number;
  maxChars?: number;
  wholeDocument?: boolean;
}

export interface ChatEvidence {
  citations: LessonChatCitation[];
  /** The passage block pasted into the prompt, numbered from 1 across lessons. */
  text: string;
  characters: number;
  /** True when nothing matched and the opening of each lesson was sent instead. */
  fallback: boolean;
  /** Lessons that contributed nothing — unreadable, empty, or out of budget. */
  namesWithoutEvidence: string[];
  /** What the teacher is told under the answer: read / attached / how / cut (#186). */
  meta: LessonChatEvidenceMeta;
}

export interface LessonChatTurnInput {
  client: LessonChatClient;
  registry: AiRequestRegistry;
  requestId: string;
  documents: LessonChatDocument[];
  question: string;
  /** Stored turns of this conversation, oldest first (may be empty). */
  history: LessonChatMessage[];
  /** What the composer's mode switch says; `'auto'` trusts the local classifier. */
  mode?: LessonChatComposerMode;
  /** Overrides the count parsed from the question (the composer's stepper). */
  questionCount?: number;
  /** True when the local runtime is offloading layers to a GPU (#186). Ignored for cloud. */
  localOnGpu?: boolean;
  /** The context window the local runtime was actually spawned with (#229). Ignored for cloud. */
  contextTokens?: number;
  onStage?: (stage: 'retrieve' | 'generate' | 'validate') => void;
}

export interface LessonChatTurnResult {
  intent: LessonChatIntent;
  answer: string;
  citations: LessonChatCitation[];
  questionSet: ArenaDraft | null;
  /** Set when the model failed: the answer is the honest fallback, not a reply. */
  errorCode: string;
  providerId: string;
  evidence: LessonChatEvidenceMeta;
  /** False when the teacher attached **no** lesson (#183) — the turn is a general suggestion. */
  grounded: boolean;
  namesWithoutEvidence: string[];
  requestedCount: number;
}

/**
 * Folds Vietnamese text for keyword matching: the intent patterns are written
 * without diacritics so `giáo án`, `game` and `trò chơi` all match whichever way
 * the teacher typed them. (`document-assist` folds the same way internally.)
 */
export function foldChatText(value: string): string {
  return String(value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase();
}

const GAME_NOUN = /\b(tro choi|game|quiz|thi dua|duong dua|o an chu|nha mau|khach tham du)\b/;
const MAKE_VERB = /\b(tao|lam|soan|viet|doi|ghi|nho|giup)\b/;

/**
 * Decides whether a turn wants an answer or a question set — offline, in a few
 * microseconds, because a second model call for intent would cost more than the
 * answer itself on the shipped local model.
 *
 * The composer's switch always wins (`mode !== 'auto'`): a teacher who pressed
 * "Bộ câu hỏi" must not be talked out of it by a heuristic. In `'auto'`, a request
 * ending in `?` is treated as a question even when it mentions games, because
 * "trò chơi trong bài là gì?" asks *about* the lesson.
 */
export function classifyLessonChatIntent(question: string, mode: LessonChatComposerMode = 'auto'): LessonChatIntent {
  if (mode === 'question_set') return 'question_set';
  if (mode === 'answer') return 'answer';
  const raw = String(question ?? '').trim();
  if (!raw) return 'answer';
  if (isQuestionSetRequest(raw)) return 'question_set';
  const folded = foldChatText(raw);
  if (/["?]\s*$/.test(raw)) return 'answer';
  return GAME_NOUN.test(folded) && MAKE_VERB.test(folded) ? 'question_set' : 'answer';
}

const COUNT_BEFORE_ITEM = /\b(\d{1,2})\b[^.\n]{0,15}\b(cau hoi|cau|hoi)\b/;
const COUNT_AFTER_ITEM = /\b(cau hoi|cau)\b[^.\n]{0,15}\b(\d{1,2})\b/;

/**
 * Reads the count out of the teacher's own words ("cho 8 câu hỏi"). Only digits:
 * spelling out "tám" is a language trap the heuristic would get wrong more often
 * than right, and the composer shows the number it is about to ask for.
 */
export function requestedQuestionCount(question: string, fallback = CHAT_DEFAULT_QUESTION_COUNT): number {
  const stated = explicitQuestionCount(question);
  return clampQuestionCount(stated === null ? fallback : stated);
}

/**
 * #413 — số câu hỏi GIÁO VIÊN ĐÃ NÓI RA ("cho 8 câu hỏi"), hoặc `null` khi họ không nói.
 *
 * `null` khác với "5": nó là thông tin duy nhất cho biết lượt này phải HỎI LẠI thay vì lặng lẽ lấy mặc định
 * của khung gõ. Chỉ đọc chữ số — đánh vần "tám" là cái bẫy ngôn ngữ mà luật này cố ý không đoán.
 */
export function explicitQuestionCount(question: string): number | null {
  const folded = foldChatText(question);
  const before = COUNT_BEFORE_ITEM.exec(folded);
  if (before) return clampQuestionCount(Number(before[1]));
  const after = COUNT_AFTER_ITEM.exec(folded);
  if (after) return clampQuestionCount(Number(after[2]));
  return null;
}

function clampQuestionCount(value: number): number {
  if (!Number.isFinite(value) || value < 1) return 1;
  return Math.min(Math.round(value), CHAT_MAX_QUESTION_COUNT);
}

/**
 * Merges retrieval across every lesson the teacher attached.
 *
 * Two modes (#186). **Whole-document** sends each lesson complete, which is what
 * an API provider or a GPU-backed local model gets — the teacher attached the file
 * precisely so the answer would be about the whole of it. **Retrieval** keeps the
 * keyword-matched passages for a CPU-only laptop, which cannot afford the tokens.
 * Either way the numbered block the prompt uses matches the `[n]` markers the UI
 * shows, and `meta` says exactly how much was read so the teacher is never left
 * guessing. When nothing matches in retrieval mode — a broad request like
 * "tóm tắt cả hai giáo án" — the opening of each lesson is sent instead and the
 * turn is marked `fallback`.
 */
export function buildChatEvidence(input: ChatEvidenceInput): ChatEvidence {
  const wholeDocument = input.wholeDocument === true;
  const quotesPerDocument = Math.max(1, Number(input.quotesPerDocument) || CHAT_RETRIEVAL_QUOTES_PER_DOCUMENT);
  const maxChars = toEvidenceBudget(input.maxChars);
  const documents = Array.isArray(input.documents) ? input.documents.filter(document => document && document.id) : [];
  const totalCharacters = documents.reduce((total, document) => total + String(document.text ?? '').trim().length, 0);
  const readable = documents.filter(document => String(document.text ?? '').trim());
  // Lessons attached together share one ceiling, so a long first article must not
  // starve the second: each gets an equal share, and whatever it does not use
  // stays available to the next.
  const share = wholeDocument && Number.isFinite(maxChars)
    ? Math.floor(maxChars / Math.max(1, readable.length))
    : maxChars;

  const citations: LessonChatCitation[] = [];
  let characters = 0;
  for (const document of readable) {
    const text = String(document.text ?? '').trim();
    const quotes = wholeDocument ? [text] : selectRelevantEvidence(text, input.question, quotesPerDocument) as string[];
    for (const quote of quotes) {
      const remaining = Math.min(share, maxChars - characters);
      if (remaining <= 0) break;
      const kept = wholeDocument && quote.length > remaining
        ? elideLesson(quote, remaining, documents.length === 1)
        : quote.slice(0, Math.min(quote.length, remaining));
      if (!kept.trim()) continue;
      characters += kept.length;
      citations.push({ documentId: document.id, documentName: document.name || document.id, quote: kept });
    }
  }

  const namesWithoutEvidence = new Set(
    citations.length
      ? documents
        .filter(document => !citations.some(citation => citation.documentId === document.id))
        .map(document => document.name || document.id)
      : documents.map(document => document.name || document.id)
  );
  // "fallback" means *nothing matched, so the opening slice was sent*. With zero
  // attached lessons nothing was sent at all, and calling that a fallback would
  // tell the teacher their lesson was skimped when they attached none (#183).
  const fallback = !wholeDocument && citations.length === 0 && documents.length > 0;
  if (fallback) {
    for (const document of documents) {
      const text = String(document.text ?? '').trim();
      if (!text || characters >= maxChars) continue;
      const kept = elideLesson(text, Math.min(CHAT_FALLBACK_CHARS_PER_DOCUMENT, maxChars - characters), documents.length === 1 && wholeDocument);
      characters += kept.length;
      citations.push({ documentId: document.id, documentName: document.name || document.id, quote: kept });
    }
    namesWithoutEvidence.clear();
  }

  return {
    citations,
    text: citations.map((citation, index) => `[${index + 1}] (${citation.documentName}) ${citation.quote}`).join('\n\n'),
    characters,
    fallback,
    namesWithoutEvidence: Array.from(namesWithoutEvidence),
    meta: {
      characters,
      totalCharacters,
      quotes: citations.length,
      mode: wholeDocument ? 'whole' : 'retrieval',
      trimmed: characters < totalCharacters,
      fallback
    }
  };
}

/** `Infinity` is a real budget here (cloud sends everything), so it must survive parsing. */
function toEvidenceBudget(value: number | undefined): number {
  const parsed = Number(value);
  return Number.isNaN(parsed) ? CHAT_LOCAL_MAX_CHARS : Math.max(200, parsed);
}

/**
 * Cuts a lesson that does not fit by removing its **middle** and saying so, so the
 * model sees both the opening (objectives, warm-up) and the ending (homework,
 * assessment) instead of a text that stops mid-sentence and looks complete (#229).
 */
export function elideLesson(text: string, limit: number, spreadEnds = false): string {
  const source = String(text || '');
  if (source.length <= limit) return source;
  const marker = CHAT_ELISION_MARKER;
  const room = Math.max(0, limit - marker.length);
  if (room === 0) return source.slice(0, limit);
  // One lesson keeps its head and tail; a lesson sharing a budget with others keeps
  // its head only, so two lessons at the same budget stay distinct instead of
  // ending with the same generic footer.
  const head = Math.floor(room * (spreadEnds ? CHAT_ELISION_HEAD_SHARE : 1 - CHAT_ELISION_TAIL_SHARE));
  const tail = room - head;
  return `${source.slice(0, head)}${marker}${source.slice(source.length - tail)}`;
}

/**
 * Replays the conversation, oldest first, skipping the turns that were only a
 * failure notice: feeding the model its own error text teaches it to answer like
 * an error.
 */
export function buildChatHistoryMessages(messages: LessonChatMessage[]): ChatMessage[] {
  const usable = (Array.isArray(messages) ? messages : [])
    .filter(message => message && message.text && !message.errorCode)
    .slice(-CHAT_HISTORY_MAX_MESSAGES);
  return usable.map(message => ({
    role: message.role === 'user' ? ('user' as const) : ('assistant' as const),
    content: message.text.slice(0, CHAT_HISTORY_MAX_CHARS_PER_MESSAGE)
  }));
}

export function buildChatAnswerPrompt(input: { question: string; evidence: ChatEvidence; grounded?: boolean }): string {
  if (input.grounded === false) {
    return `Câu hỏi của giáo viên: ${input.question}

Không có giáo án nào được gắn kèm lượt này, nên đây là gợi ý từ kiến thức sư phạm chung.

Trả về JSON: {"answer":"..."} và nhắc rõ trong "answer" rằng gợi ý này không trích từ giáo án của giáo viên.`;
  }
  return `Câu hỏi của giáo viên: ${input.question}

${evidenceHeading(input.evidence)}
${input.evidence.text || '(không có đoạn nào)'}

Trả về JSON: {"answer":"..."}. Nếu đoạn trích không đủ để trả lời, hãy nói rõ điều đó trong "answer".`;
}

export function buildQuestionSetPrompt(input: {
  question: string;
  evidence: ChatEvidence;
  count: number;
  grounded?: boolean;
}): string {
  const types = '"multiple-choice" | "true-false" | "fill-in-blank" | "short-answer"';
  const format = `Định dạng trả về (DUY NHẤT một đối tượng JSON, không markdown):
{
  "gameType": "arena",
  "questions": [
    {
      "type": "multiple-choice",
      "prompt": "Câu hỏi",
      "options": [{ "text": "Phương án A" }, { "text": "Phương án B" }],
      "correctOptionId": "a",
      "explanation": "Giải thích 1 câu.",
      "difficulty": "trung bình",
      "points": 100
    }
  ]
}
Quy tắc:
- "type" phải là một trong: ${types}.
- Với "multiple-choice": 2 đến 6 phương án, id là "a", "b", "c"… theo thứ tự; "correctOptionId" là id của phương án đúng.
- Với "true-false": đúng hai phương án "Đúng" và "Sai".
- Với "fill-in-blank" hoặc "short-answer": bỏ "options"/"correctOptionId", thay bằng "correctAnswer" (kèm "alternateAnswers" nếu có cách trả lời khác).
- "difficulty": "dễ" | "trung bình" | "khó". "points": số điểm, ví dụ 100.`;
  if (input.grounded === false) {
    return `Yêu cầu của giáo viên: ${input.question}

Hãy soạn đúng ${input.count} câu hỏi tiếng Việt cho yêu cầu trên. Không có đoạn trích giáo án nào kèm theo, nên hãy bám sát đúng chủ đề và bậc học giáo viên nêu.

${format}
- Không được để trống "explanation". Đừng dẫn chiếu tới một giáo án cụ thể nào.`;
  }
  return `Yêu cầu của giáo viên: ${input.question}

Hãy soạn đúng ${input.count} câu hỏi từ giáo án, tiếng Việt, bám sát nội dung giáo án bên dưới.

${evidenceHeading(input.evidence)}
${input.evidence.text || '(không có đoạn nào)'}

${format}
- Không được để trống "explanation" và không bịa nội dung ngoài giáo án.`;
}

/**
 * The block heading changes with the mode (#186): telling the model "đoạn trích
 * dẫn" when it is holding the complete lesson invites it to treat the rest of the
 * article as unknown and answer as though it had only seen a snippet.
 */
function evidenceHeading(evidence: ChatEvidence): string {
  return evidence.meta.mode === 'whole'
    ? 'Toàn bộ nội dung giáo án giáo viên đã gắn (mỗi tài liệu đánh số [n]):'
    : 'Đoạn trích dẫn từ giáo án:';
}

/**
 * Runs one chat turn end to end: retrieve → (answer | question set) → validate.
 *
 * A provider failure is *not* thrown to the caller (except a cancel, which main
 * must record as cancelled): the turn is returned with `errorCode` and an honest
 * fallback answer so it can be stored as part of the conversation, exactly like
 * the wizard keeps a failed generation visible in the project.
 */
export async function runLessonChatTurn(input: LessonChatTurnInput): Promise<LessonChatTurnResult> {
  const documents = Array.isArray(input.documents) ? input.documents : [];
  const providerId = (input.client as { providerId?: string }).providerId || '';
  const intent = classifyLessonChatIntent(input.question, input.mode || 'auto');
  /* #413 — câu giáo viên vừa viết thắng con số đang đứng trong khung: "tạo 8 câu hỏi" mà ô đang ghi 5 thì
     cả lượt trước đây sinh 5 câu và không ai thấy vì sao. Không nói số nào ⇒ dùng số của khung gõ, và nếu
     khung gõ chưa từng được chọn (0) thì mới rơi về mặc định. */
  const statedCount = explicitQuestionCount(input.question);
  const count = statedCount !== null
    ? statedCount
    : clampQuestionCount(Number(input.questionCount) || CHAT_DEFAULT_QUESTION_COUNT);
  const history = buildChatHistoryMessages(input.history);
  const answerMaxTokens = intent === 'question_set' ? CHAT_QUESTION_SET_MAX_TOKENS : chatAnswerMaxTokens(input.question);
  // A local turn shares one context between the lesson, the replayed turns, the
  // question and the answer. The lesson gets what is left after measuring the
  // rest, so a long conversation cannot squeeze the answer out of the window —
  // and the runtime's real context is used, not a constant (#229).
  const policy = chatEvidencePolicyFor({ providerId, localOnGpu: input.localOnGpu === true, contextTokens: input.contextTokens });
  const maxChars = providerId === 'local' && Number.isFinite(policy.maxChars)
    ? policy.maxChars - chatPromptOverhead({ history, question: input.question, answerMaxTokens })
    : policy.maxChars;
  const evidence = buildChatEvidence({ documents, question: input.question, ...policy, maxChars });
  // `documents.length`, not `citations.length`: a lesson that exists but matched no
  // quote still took part in the turn (the fallback slice is sent), whereas zero
  // attached lessons is the state the prompt has to describe honestly.
  const grounded = documents.length > 0;
  const base: Omit<LessonChatTurnResult, 'answer' | 'intent' | 'questionSet' | 'errorCode'> = {
    citations: evidence.citations,
    providerId,
    evidence: evidence.meta,
    grounded,
    namesWithoutEvidence: evidence.namesWithoutEvidence,
    requestedCount: intent === 'question_set' ? count : 0
  };
  const messages: ChatMessage[] = intent === 'question_set'
    ? [
      { role: 'system', content: grounded ? QUESTION_SET_SYSTEM_PROMPT : UNGROUNDED_QUESTION_SET_SYSTEM_PROMPT },
      ...history,
      { role: 'user', content: buildQuestionSetPrompt({ question: input.question, evidence, count, grounded }) }
    ]
    : [
      { role: 'system', content: answerSystemPrompt(grounded, input.question) },
      ...history,
      { role: 'user', content: buildChatAnswerPrompt({ question: input.question, evidence, grounded }) }
    ];

  try {
    if (intent === 'question_set') {
      input.onStage?.('generate');
      const draft = await runStructuredStep<ArenaDraft>({
        client: input.client,
        registry: input.registry,
        requestId: input.requestId,
        maxTokens: CHAT_QUESTION_SET_MAX_TOKENS,
        responseSchema: lessonQuestionSetSchemaRef(),
        messages,
        validate: value => {
          input.onStage?.('validate');
          return normalizeDraft('arena', value) as ArenaDraft;
        },
        repairMessages: info => buildDraftRepairMessages({
          gameType: 'arena',
          messages: info.messages,
          rawContent: info.rawContent,
          errorMessage: info.errorMessage
        }),
        incompleteReason: draft => {
          const found = itemCount(draft);
          return found < count ? `Mới có ${found}/${count} câu hỏi` : null;
        },
        completenessScore: draft => itemCount(draft),
        incompleteMessages: info => buildDraftShortfallMessages({
          gameType: 'arena',
          messages: info.messages,
          previous: info.validated,
          found: itemCount(info.validated),
          requested: count,
          unit: 'câu hỏi'
        })
      });
      return {
        ...base,
        intent,
        answer: questionSetReply(draft, count, grounded),
        questionSet: draft,
        errorCode: ''
      };
    }

    input.onStage?.('generate');
    const answer = await runStructuredStep<string>({
      client: input.client,
      registry: input.registry,
      requestId: input.requestId,
      maxTokens: answerMaxTokens,
      responseSchema: lessonChatAnswerJsonSchema,
      messages,
      validate: value => {
        const record = value && typeof value === 'object' && !Array.isArray(value)
          ? (value as Record<string, unknown>)
          : null;
        const text = typeof record?.answer === 'string' ? record.answer.trim() : '';
        if (!text) throw new Error('Thiếu trường "answer" trong JSON trả về.');
        return text;
      },
      repairMessages: info => buildRepairMessages({
        messages: info.messages,
        rawContent: info.rawContent,
        errorMessage: info.errorMessage
      })
    });
    return { ...base, intent, answer, questionSet: null, errorCode: '' };
  } catch (error) {
    if (isCancelReason(error)) throw error;
    const code = /\[([A-Z_]+)\]/.exec(String((error as Error)?.message || ''))?.[1] || 'AI_OUTPUT_INVALID';
    return {
      ...base,
      intent,
      answer: fallbackAnswer(code, intent, evidence, grounded),
      questionSet: null,
      errorCode: code
    };
  }
}

function questionSetReply(draft: ArenaDraft, requested: number, grounded = true): string {
  const found = (draft.questions || []).length;
  const list = (draft.questions || [])
    .map((question, index) => `${index + 1}. ${question.prompt}`)
    .join('\n');
  const note = grounded
    ? ''
    : '\n\nBộ câu hỏi này soạn khi không có giáo án kèm theo, nên hãy đối chiếu với bài trước khi cho học sinh chơi.';
  return `Bộ câu hỏi đã sẵn sàng (${found}/${requested} câu). Xem danh sách dưới đây rồi bấm “Tạo trò chơi” nếu muốn đưa vào trò chơi.${note}\n\n${list}`;
}

/**
 * What the teacher reads when the model did not answer. Never a shrug: the code
 * says which part of the chain failed, and the quotes are still shown — a chat
 * that quietly returns "AI không trả lời được" while hiding the evidence is worse
 * than no chat at all.
 */
function fallbackAnswer(code: string, intent: LessonChatIntent, evidence: ChatEvidence, grounded = true): string {
  const reason = code === 'AI_NOT_RUNNING'
    ? 'AI local chưa chạy. Mở Cài đặt AI · AI local, chọn model đã tải rồi nhấn “Bắt đầu chạy”, hoặc chọn AI đám mây.'
    : code === 'AI_CONFIG'
      ? 'Nhà cung cấp AI chưa được cấu hình đủ (thiếu base URL, tên model hoặc API key).'
      : code === 'AI_TIMEOUT'
        ? 'Nhà cung cấp AI phản hồi quá lâu nên lượt này bị dừng.'
        : code === 'AI_OUTPUT_INVALID'
          ? 'AI trả về nội dung chưa đúng định dạng câu hỏi. Hãy hỏi lại hoặc chọn chế độ khác.'
          : 'Nhà cung cấp AI trả về lỗi nên lượt này chưa có câu trả lời.';
  const quotes = evidence.citations.length
    ? `\n\nĐoạn liên quan trong giáo án vẫn được trích ra ở dưới (${evidence.citations.length} đoạn).`
    : grounded
      ? '\n\nKhông tìm thấy đoạn nào liên quan trong các giáo án đã chọn.'
      : '\n\nLượt này không gắn giáo án nào, nên lẽ ra chỉ cần nhà cung cấp trả lời là có kết quả.';
  return `${reason}${intent === 'question_set' ? ' Vì vậy chưa tạo được bộ câu hỏi.' : ''}${quotes}`;
}
