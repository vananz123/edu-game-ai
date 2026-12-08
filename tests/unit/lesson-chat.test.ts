import assert from 'node:assert/strict';
import { AiRequestRegistry, AiTransportError } from '../../src/services/ai/ai-transport';
import {
  CHAT_ANSWER_DETAIL_MAX_TOKENS,
  CHAT_ANSWER_MAX_TOKENS,
  CHAT_DEFAULT_QUESTION_COUNT,
  CHAT_ELISION_MARKER,
  CHAT_LOCAL_MAX_CHARS,
  CHAT_QUESTION_SET_MAX_TOKENS,
  CHAT_RETRIEVAL_QUOTES_PER_DOCUMENT,
  buildChatAnswerPrompt,
  buildChatEvidence,
  buildChatHistoryMessages,
  buildQuestionSetPrompt,
  chatAnswerMaxTokens,
  chatEvidencePolicyFor,
  chatPromptOverhead,
  classifyLessonChatIntent,
  elideLesson,
  explicitQuestionCount,
  foldChatText,
  localChatBudget,
  requestedQuestionCount,
  runLessonChatTurn,
  type LessonChatDocument
} from '../../src/services/lesson/lesson-chat';
import type { LessonChatClient, LessonChatRequest } from '../../src/services/lesson/lesson-workflow';
import type { LessonChatMessage } from '../../src/shared/lesson-types';

// Synthetic lesson text — no real school documents, no student data (AGENTS.md).
const DOC_A: LessonChatDocument = {
  id: 'doc_a',
  name: 'Giao an A — Quang hop.txt',
  text: [
    'Bài 12: Quang hợp ở thực vật.',
    'Mục tiêu: học sinh trình bày được khái niệm quang hợp và vai trò của ánh sáng.',
    'Quang hợp là quá trình thực vật sử dụng năng lượng ánh sáng để tổng hợp chất hữu cơ.',
    'Diệp lục trong lá hấp thụ ánh sáng và chuyển hóa năng lượng ánh sáng.'
  ].join('\n')
};
const DOC_B: LessonChatDocument = {
  id: 'doc_b',
  name: 'Giao an B — Ho hap.txt',
  text: [
    'Bài 13: Hô hấp ở thực vật.',
    'Hô hấp là quá trình phân giải chất hữu cơ thành nước và khí cacbonic, giải phóng năng lượng.',
    'Cây cần ánh sáng để quang hợp tạo chất hữu cơ cho hô hấp.',
    'Nhiệt độ và độ ẩm ảnh hưởng đến cường độ hô hấp ở thực vật.'
  ].join('\n')
};
const QUESTION = 'Hai bài nói gì về vai trò của ánh sáng?';

/**
 * A lesson long enough that #182's 3.200-character budget cut it to pieces — the
 * measurement behind the teacher's "câu trả lời không có ý nghĩa" (#186).
 */
const LONG_TEXT = Array.from({ length: 60 }, (unused, index) =>
  `Hoạt động ${index + 1}: học sinh tìm hiểu quang hợp và vai trò của ánh sáng đối với quang hợp.`).join('\n');
const DOC_LONG: LessonChatDocument = { id: 'doc_long', name: 'Giao an dai.txt', text: LONG_TEXT };
/** Longer than any chat budget, so the whole-document path has to elide it. */
const DOC_HUGE: LessonChatDocument = { id: 'doc_huge', name: 'Giao an qua dai.txt', text: LONG_TEXT.repeat(6) };

/** The arena shape the wizard contract already accepts (#182). */
function arenaQuestions(count: number) {
  const labels = ['Lá', 'Rễ', 'Hoa', 'Thân', 'Quả'];
  return Array.from({ length: count }, (unused, index) => ({
    type: 'multiple-choice',
    prompt: `Câu hỏi ôn tập số ${index + 1} về bài?`,
    options: [{ text: labels[index % labels.length] }, { text: 'Phương án sai' }],
    correctOptionId: 'a',
    explanation: `Giải thích cho câu ${index + 1}.`,
    difficulty: 'trung bình',
    points: 100
  }));
}

class RecordingClient implements LessonChatClient {
  readonly requests: LessonChatRequest[] = [];

  /** `providerId` is what the #186 evidence policy reads, so the test can set it. */
  constructor(
    private readonly reply: (request: LessonChatRequest) => unknown,
    readonly providerId = ''
  ) {}

  async chatJson(request: LessonChatRequest): Promise<unknown> {
    this.requests.push(request);
    const value = this.reply(request);
    if (value instanceof Error) throw value;
    return value;
  }
}

/** Answers like the cloud gate's mock: a set request gets a set, everything else an answer. */
function answeringClient(setCount = 0, providerId = 'gemini'): RecordingClient {
  return new RecordingClient(request => {
    const system = request.messages.filter(message => message.role === 'system').map(message => message.content).join(' ');
    return /soạn câu hỏi/.test(system)
      ? { gameType: 'arena', questions: arenaQuestions(setCount || 2) }
      : { answer: 'Gợi ý: kiểm tra bài cũ bằng hai câu hỏi nhanh trong 3 phút.' };
  }, providerId);
}

function textOf(request: LessonChatRequest, role: 'system' | 'user'): string {
  const list = request.messages.filter(message => message.role === role);
  return String((role === 'user' ? list[list.length - 1] : list[0])?.content || '');
}

async function main(): Promise<void> {
  const registry = new AiRequestRegistry();

  // --- evidence ------------------------------------------------------------

  // #183: zero attached lessons is a supported turn, so it must not look like a
  // retrieval that failed. `fallback` means "nothing matched, the opening slice was
  // sent instead" — with no lessons at all, nothing was sent and nothing was skimped.
  const none = buildChatEvidence({ documents: [], question: QUESTION });
  assert.equal(none.citations.length, 0);
  assert.equal(none.text, '');
  assert.equal(none.characters, 0);
  assert.equal(none.fallback, false, 'a lesson-free turn is not a skimped lesson');
  assert.equal(none.namesWithoutEvidence.length, 0);

  const merged = buildChatEvidence({ documents: [DOC_A, DOC_B], question: QUESTION });
  assert.ok(merged.citations.length >= 2, `expected quotes from both lessons, got ${merged.citations.length}`);
  assert.ok(merged.characters <= CHAT_LOCAL_MAX_CHARS, 'the global budget must hold');
  assert.ok(merged.text.startsWith('[1] ('), merged.text.slice(0, 40));
  assert.ok(/\[2\] \(/.test(merged.text), 'numbering continues across lessons, it restarts per lesson');
  assert.ok(merged.text.includes('(Giao an A'), merged.text.slice(0, 60));
  assert.ok(merged.text.includes('(Giao an B'), merged.text.slice(0, 60));
  assert.deepEqual(
    Array.from(new Set(merged.citations.map(citation => citation.documentId))).sort(),
    ['doc_a', 'doc_b'],
    'every quote keeps the lesson it came from'
  );

  // An attached lesson that holds no text did take part in the turn, so this *is* a
  // fallback — the state a lesson-free turn must never be confused with.
  const emptyDoc = buildChatEvidence({ documents: [{ id: 'doc_c', name: 'Trống.txt', text: '   ' }], question: QUESTION });
  assert.equal(emptyDoc.citations.length, 0);
  assert.equal(emptyDoc.fallback, true);

  // Nothing matched the wording, so the opening slice stands in and the turn is
  // marked as running on fallback quotes.
  const offTopic = buildChatEvidence({
    documents: [{ id: 'doc_d', name: 'Giao an D — Dung cu thi nghiem.txt', text: 'Học sinh chuẩn bị kính hiển vi, dao mổ và khay đựng mẫu vật cho tiết thực hành.' }],
    question: 'Nhiệt độ ảnh hưởng đến hô hấp ra sao?'
  });
  assert.equal(offTopic.fallback, true);
  assert.equal(offTopic.citations.length, 1, 'the opening slice is sent instead');
  assert.ok(offTopic.citations[0].quote.startsWith('Học sinh chuẩn bị'), offTopic.citations[0].quote.slice(0, 40));
  assert.equal(offTopic.namesWithoutEvidence.length, 0, 'a fallback still covered the lesson');

  // --- who gets the whole lesson (#186) -------------------------------------

  const cloud = chatEvidencePolicyFor({ providerId: 'gemini' });
  assert.equal(cloud.wholeDocument, true);
  assert.equal(Number.isFinite(cloud.maxChars), false, 'a cloud turn is not cut at all — the #180 rule, now for chat');
  const localGpu = chatEvidencePolicyFor({ providerId: 'local', localOnGpu: true });
  assert.equal(localGpu.wholeDocument, true, 'a GPU laptop can hold the article');
  assert.equal(localGpu.maxChars, CHAT_LOCAL_MAX_CHARS, 'and is still bounded by the 8.192-token local context');
  assert.equal(localChatBudget(16_384), Math.floor((16_384 * 2.5) - 4_000), 'a bigger context buys a bigger lesson (#229)');
  assert.equal(localChatBudget(4_096), CHAT_LOCAL_MAX_CHARS, 'a smaller one never reads less than the old ceiling');
  assert.equal(localChatBudget(undefined), CHAT_LOCAL_MAX_CHARS, 'a caller that knows nothing keeps the default');
  assert.equal(chatEvidencePolicyFor({ providerId: 'local', localOnGpu: true, contextTokens: 16_384 }).maxChars, localChatBudget(16_384));
  const localCpu = chatEvidencePolicyFor({ providerId: 'local', localOnGpu: false });
  assert.equal(localCpu.wholeDocument, false, 'a CPU laptop keeps the cut');
  assert.equal(localCpu.quotesPerDocument, CHAT_RETRIEVAL_QUOTES_PER_DOCUMENT, 'but reads four times more of it than #182 did');
  assert.equal(chatEvidencePolicyFor({ providerId: 'local' }).wholeDocument, false, 'no GPU fact means CPU, never an optimistic whole document');

  const wholeLong = buildChatEvidence({ documents: [DOC_LONG], question: QUESTION, ...cloud });
  assert.ok(LONG_TEXT.length > 3200, 'the fixture must be longer than the budget #182 cut at');
  assert.equal(wholeLong.characters, LONG_TEXT.trim().length, 'the cloud turn gets every character');
  assert.equal(wholeLong.citations.length, 1, 'one passage per lesson keeps [n] aligned with the UI');
  assert.equal(wholeLong.meta.mode, 'whole');
  assert.equal(wholeLong.meta.trimmed, false);
  assert.equal(wholeLong.meta.totalCharacters, LONG_TEXT.trim().length);
  assert.equal(wholeLong.meta.characters, wholeLong.meta.totalCharacters, 'the disclosure adds up to 100 %');

  const cpuLong = buildChatEvidence({ documents: [DOC_LONG], question: QUESTION, ...localCpu });
  assert.ok(cpuLong.characters < LONG_TEXT.trim().length, 'the CPU turn still trims');
  assert.ok(cpuLong.meta.quotes > 3, `#182 sent 3 passages, #186 sends ${cpuLong.meta.quotes}`);
  assert.equal(cpuLong.meta.mode, 'retrieval');
  assert.equal(cpuLong.meta.trimmed, true, 'and says so');
  assert.equal(cpuLong.meta.totalCharacters, LONG_TEXT.trim().length, 'the denominator is the lesson, not the quote');

  // Local GPU with an article the context cannot hold: cut, but honestly.
  const tooBig = DOC_HUGE;
  const gpuHuge = buildChatEvidence({ documents: [tooBig], question: QUESTION, ...localGpu });
  assert.equal(gpuHuge.meta.characters, CHAT_LOCAL_MAX_CHARS);
  assert.equal(gpuHuge.meta.trimmed, true, 'a whole-document mode that had to cut must not claim 100 %');
  // #229: the cut removes the middle — the lesson's ending (homework, assessment)
  // is as important as its opening, and a silent tail cut reads as a complete text.
  const hugeQuote = gpuHuge.citations[0].quote;
  assert.ok(hugeQuote.includes(CHAT_ELISION_MARKER), 'the elided middle is marked, not silent');
  assert.ok(hugeQuote.startsWith('Hoạt động 1:'), 'the opening survives');
  assert.ok(hugeQuote.endsWith('quang hợp.'), 'and so does the ending');
  const hugeTail = hugeQuote.slice(hugeQuote.indexOf(CHAT_ELISION_MARKER));
  assert.ok(hugeTail.trim().endsWith('quang hợp.'), 'the tail runs to the very last line of the lesson');
  assert.ok(hugeTail.length > hugeQuote.length * 0.5, 'and the tail is the bigger half — the ending is worth more than the header');
  assert.ok(hugeQuote.length - hugeTail.length - CHAT_ELISION_MARKER.length < hugeQuote.length * 0.4, 'the head is the smaller share');

  assert.equal(elideLesson('ngắn', 100), 'ngắn', 'a lesson under budget is returned untouched');
  assert.ok(elideLesson(LONG_TEXT, 1_000, true).length <= 1_000);
  assert.equal(elideLesson(LONG_TEXT.repeat(3), 60).length, 60, 'a budget smaller than the marker still yields a hard cut');

  // Two lessons on one budget: neither may be starved by the other.
  const gpuPair = buildChatEvidence({ documents: [DOC_LONG, tooBig], question: QUESTION, ...localGpu });
  assert.deepEqual(gpuPair.citations.map(citation => citation.documentId), ['doc_long', 'doc_huge'], 'both lessons are represented');
  assert.ok(gpuPair.citations[1].quote.length > 0 && gpuPair.characters <= CHAT_LOCAL_MAX_CHARS);
  const cloudPair = buildChatEvidence({ documents: [DOC_LONG, DOC_B], question: QUESTION, ...cloud });
  assert.equal(cloudPair.meta.characters, cloudPair.meta.totalCharacters, 'cloud sends both lessons complete');

  // --- the teacher is told (#186) -------------------------------------------

  const freeEvidence = buildChatEvidence({ documents: [], question: QUESTION });
  assert.equal(freeEvidence.meta.totalCharacters, 0);
  assert.equal(freeEvidence.meta.trimmed, false, 'nothing attached means nothing was withheld');
  assert.equal(none.meta.mode, 'retrieval');

  // --- prompts --------------------------------------------------------------

  const groundedAnswer = buildChatAnswerPrompt({ question: QUESTION, evidence: merged });
  assert.ok(groundedAnswer.includes('Đoạn trích dẫn từ giáo án:'), 'undefined means grounded: old callers keep the quotes');
  assert.ok(groundedAnswer.includes('[1] ('));
  const wholeAnswer = buildChatAnswerPrompt({ question: QUESTION, evidence: wholeLong });
  assert.ok(wholeAnswer.includes('Toàn bộ nội dung giáo án'), 'the model is told it is holding the whole article (#186)');
  assert.ok(!wholeAnswer.includes('Đoạn trích dẫn từ giáo án:'), 'or it will answer as though it had seen a snippet');
  const ungroundedAnswer = buildChatAnswerPrompt({ question: QUESTION, evidence: none, grounded: false });
  assert.ok(ungroundedAnswer.includes('Không có giáo án nào được gắn kèm lượt này'), ungroundedAnswer.slice(0, 80));
  assert.ok(!ungroundedAnswer.includes('Đoạn trích dẫn từ giáo án:'), 'no quote block may be promised');
  assert.ok(!ungroundedAnswer.includes('[1] ('), 'and none may be sent');
  assert.ok(ungroundedAnswer.includes(QUESTION), 'the question still travels');

  const groundedSet = buildQuestionSetPrompt({ question: 'Soạn 3 câu hỏi', evidence: merged, count: 3 });
  assert.ok(/Hãy soạn đúng 3 câu hỏi từ giáo án/.test(groundedSet), groundedSet.slice(0, 60));
  assert.ok(groundedSet.includes('[1] ('));
  const ungroundedSet = buildQuestionSetPrompt({ question: 'Soạn 3 câu hỏi', evidence: none, count: 3, grounded: false });
  assert.ok(/Hãy soạn đúng 3 câu hỏi/.test(ungroundedSet), 'the count phrase the transport and UI both key on');
  assert.ok(ungroundedSet.includes('Không có đoạn trích giáo án nào kèm theo'), ungroundedSet.slice(0, 80));
  assert.ok(!ungroundedSet.includes('[1] ('));
  // Same predefined format either way: a set is still the arena contract, so the
  // handoff to the wizard needs no second model call (#182).
  for (const prompt of [groundedSet, ungroundedSet]) {
    assert.ok(prompt.includes('"gameType": "arena"'));
    assert.ok(prompt.includes('correctOptionId'));
    assert.ok(prompt.includes('Không được để trống "explanation"'));
  }

  // --- the answer budget (#229) ---------------------------------------------

  assert.equal(chatAnswerMaxTokens(QUESTION), CHAT_ANSWER_MAX_TOKENS, 'a lookup gets the plain ceiling');
  for (const wording of ['Giải thích chi tiết mục tiêu', 'Tóm tắt toàn bộ bài', 'So sánh vai trò ánh sáng và nhiệt độ', 'Vì sao lá phải xanh?']) {
    assert.equal(chatAnswerMaxTokens(wording), CHAT_ANSWER_DETAIL_MAX_TOKENS, `"${wording}" asks for the whole thing`);
  }
  assert.ok(chatPromptOverhead({ history: [], question: QUESTION, answerMaxTokens: CHAT_ANSWER_DETAIL_MAX_TOKENS })
    > chatPromptOverhead({ history: [], question: QUESTION }), 'a longer answer reserves more of the window');
  assert.ok(chatPromptOverhead({ history: [{ role: 'user', content: 'x'.repeat(700) }] }) > chatPromptOverhead({ history: [] }), 'and the replayed turns are counted, not ignored');

  // --- intent and count -----------------------------------------------------

  assert.equal(classifyLessonChatIntent('Mục tiêu của bài này là gì?'), 'answer');
  assert.equal(classifyLessonChatIntent('tạo 8 câu hỏi trắc nghiệm về quang hợp'), 'question_set');
  assert.equal(classifyLessonChatIntent('Trò chơi trong bài là gì?'), 'answer', 'a question about a game is still a question');
  assert.equal(classifyLessonChatIntent('Mục tiêu là gì?', 'question_set'), 'question_set', 'the composer switch always wins');
  assert.equal(classifyLessonChatIntent('soan bo cau hoi ve quang hop', 'answer'), 'answer');

  assert.equal(requestedQuestionCount('cho tôi 8 câu hỏi'), 8);
  /* #413 — "không nói số" phải phân biệt được với "nói số 5": đó là điều kiện để app hỏi lại thay vì lặng
     lẽ lấy mặc định của khung gõ. */
  assert.equal(explicitQuestionCount('cho tôi 8 câu hỏi'), 8);
  assert.equal(explicitQuestionCount('Hãy soạn bộ câu hỏi về bài này'), null, 'không nói số ⇒ null, không phải 5');
  assert.equal(explicitQuestionCount('tạo trò chơi về quang hợp'), null);
  assert.equal(explicitQuestionCount('99 câu hỏi'), 30);
  assert.equal(requestedQuestionCount('Hãy soạn bộ câu hỏi về bài này'), CHAT_DEFAULT_QUESTION_COUNT);
  assert.equal(requestedQuestionCount('99 câu hỏi'), 30, 'the arena contract caps at 30');
  assert.equal(requestedQuestionCount('0 câu hỏi'), 1);
  assert.equal(foldChatText('Giáo án trò chơi'), 'giao an tro choi');

  // --- history --------------------------------------------------------------

  const historyMessages: LessonChatMessage[] = Array.from({ length: 9 }, (unused, index) => ({
    id: `msg_${index}`,
    chatId: 'chat_1',
    position: index,
    role: index % 2 === 0 ? 'user' : 'assistant',
    text: index === 3 ? 'Nhà cung cấp AI trả về lỗi nên lượt này chưa có câu trả lời.' : `Lời ${index}`,
    intent: 'answer',
    citations: [],
    questionSet: null,
    providerId: index % 2 === 0 ? '' : 'gemini',
    errorCode: index === 3 ? 'AI_TIMEOUT' : '',
    evidence: null,
    createdAt: '2026-01-01T00:00:00.000Z'
  }));
  const history = buildChatHistoryMessages(historyMessages);
  assert.equal(history.length, 6, 'only the newest turns are replayed');
  assert.ok(!history.some(message => /AI_TIMEOUT|chưa có câu trả lời/.test(message.content)), 'the model must not read its own error');
  assert.ok(history[history.length - 1].content.startsWith('Lời'), history[history.length - 1].content);

  // --- a turn with no lesson attached (#183) --------------------------------

  const freeClient = answeringClient();
  const free = await runLessonChatTurn({
    client: freeClient,
    registry,
    requestId: 'req-free',
    documents: [],
    question: 'Gợi ý cách kiểm tra bài cũ trong 3 phút ở lớp 10?',
    history: [],
    mode: 'answer'
  });
  assert.equal(free.grounded, false);
  assert.equal(free.evidence.characters, 0);
  assert.equal(free.evidence.fallback, false);
  assert.equal(free.evidence.totalCharacters, 0);
  assert.equal(free.citations.length, 0);
  assert.equal(free.errorCode, '');
  assert.equal(freeClient.requests.length, 1);
  assert.ok(/không gắn giáo án nào/.test(textOf(freeClient.requests[0], 'system')), freeClient.requests[0].messages[0].content.slice(0, 60));
  assert.ok(!/Chỉ được trả lời dựa trên các đoạn trích dẫn/.test(textOf(freeClient.requests[0], 'system')));
  assert.ok(/tối đa 6 câu/.test(textOf(freeClient.requests[0], 'system')), 'a plain lookup still says the answer stays short');
  assert.ok(!/\[\d\] \(/.test(textOf(freeClient.requests[0], 'user')));

  const grounded = await runLessonChatTurn({
    client: answeringClient(),
    registry,
    requestId: 'req-grounded',
    documents: [DOC_A, DOC_B],
    question: QUESTION,
    history: [],
    mode: 'answer'
  });
  assert.equal(grounded.grounded, true);
  assert.ok(grounded.citations.length >= 2);
  assert.equal(grounded.evidence.fallback, false);

  // --- the policy reaches the model through the client (#186) ----------------

  const cloudLongClient = answeringClient(0, 'gemini');
  const cloudLong = await runLessonChatTurn({
    client: cloudLongClient,
    registry,
    requestId: 'req-cloud-long',
    documents: [DOC_LONG],
    question: QUESTION,
    history: [],
    mode: 'answer'
  });
  assert.equal(cloudLong.evidence.mode, 'whole');
  assert.equal(cloudLong.evidence.characters, LONG_TEXT.trim().length, 'the API provider reads the whole lesson');
  assert.ok(textOf(cloudLongClient.requests[0], 'user').includes('Toàn bộ nội dung giáo án'), 'and the prompt says so');

  const cpuTurn = await runLessonChatTurn({
    client: answeringClient(0, 'local'),
    registry,
    requestId: 'req-cpu-long',
    documents: [DOC_LONG],
    question: QUESTION,
    history: [],
    mode: 'answer',
    localOnGpu: false
  });
  assert.equal(cpuTurn.evidence.mode, 'retrieval', 'a CPU laptop keeps the cut');
  assert.ok(cpuTurn.evidence.characters < LONG_TEXT.trim().length);
  assert.equal(cpuTurn.evidence.trimmed, true);

  const gpuTurn = await runLessonChatTurn({
    client: answeringClient(0, 'local'),
    registry,
    requestId: 'req-gpu-long',
    documents: [DOC_LONG],
    question: QUESTION,
    history: [],
    mode: 'answer',
    localOnGpu: true
  });
  assert.equal(gpuTurn.evidence.mode, 'whole', 'the same machine on a GPU gets the whole lesson');
  assert.equal(gpuTurn.evidence.trimmed, false, 'and it fits the local context, so nothing was cut');

  // #229: a desk without a GPU still runs retrieval (small prompts are what a CPU
  // can afford), but each budget is the runtime's own context, not a constant.
  const cpuBudget = localChatBudget(8_192) - chatPromptOverhead({ history: [], question: QUESTION });
  assert.ok(cpuTurn.evidence.characters <= cpuBudget, `${cpuTurn.evidence.characters} > ${cpuBudget}`);
  assert.ok(cpuTurn.evidence.characters < 12_000, 'retrieval stays leaner than the whole-document path');

  const roomyTurn = await runLessonChatTurn({
    client: answeringClient(0, 'local'),
    registry,
    requestId: 'req-gpu-16k',
    documents: [DOC_LONG],
    question: QUESTION,
    history: [],
    mode: 'answer',
    localOnGpu: true,
    contextTokens: 16_384
  });
  assert.equal(roomyTurn.evidence.trimmed, false, 'a 16k context still fits the 60-activity lesson');
  const tinyTurn = await runLessonChatTurn({
    client: answeringClient(0, 'local'),
    registry,
    requestId: 'req-gpu-4k',
    documents: [{ id: 'doc_4k', name: 'Giao an 4k.txt', text: LONG_TEXT.repeat(6) }],
    question: QUESTION,
    history: [],
    mode: 'answer',
    localOnGpu: true,
    contextTokens: 4_096
  });
  assert.equal(tinyTurn.evidence.trimmed, true, 'a smaller context cuts more, it does not pretend to fit');

  const detailClient = answeringClient(0, 'local');
  await runLessonChatTurn({
    client: detailClient,
    registry,
    requestId: 'req-detail',
    documents: [DOC_A],
    question: 'Giải thích chi tiết mục tiêu của bài',
    history: [],
    mode: 'answer'
  });
  const detailRequest = detailClient.requests[0] as LessonChatRequest & { maxTokens?: number };
  assert.equal(detailRequest.maxTokens, CHAT_ANSWER_DETAIL_MAX_TOKENS, 'the ceiling reaches the transport, not just the prompt');
  assert.ok(/gạch đầu dòng/.test(textOf(detailRequest, 'system')), 'and the model is told it may go long');
  assert.ok(!/tối đa 6 câu/.test(textOf(detailRequest, 'system')));

  // The same turn asked for a question set: still the arena contract, still labelled.
  const freeSet = await runLessonChatTurn({
    client: answeringClient(2),
    registry,
    requestId: 'req-free-set',
    documents: [],
    question: 'Soạn 2 câu hỏi ôn tập',
    history: [],
    mode: 'question_set',
    questionCount: 2
  });
  assert.equal(freeSet.intent, 'question_set');
  assert.equal(freeSet.grounded, false);
  /* #413 — số câu GIÁO VIÊN VIẾT trong câu thắng con số mặc định của khung gõ (5), nếu không thì một câu
     "tạo 8 câu hỏi" vẫn ra 5 câu và không ai thấy vì sao. */
  const statedSet = await runLessonChatTurn({
    client: answeringClient(8),
    registry,
    requestId: 'req-set-stated',
    documents: [],
    question: 'tạo 8 câu hỏi ôn tập',
    history: [],
    mode: 'auto',
    questionCount: 5
  });
  assert.equal(statedSet.intent, 'question_set');
  assert.equal(statedSet.requestedCount, 8, 'câu nói 8 thì lái lượt bằng 8, không phải 5 của khung gõ');
  assert.equal(statedSet.questionSet?.questions.length, 8);
  assert.equal(freeSet.questionSet?.questions.length, 2);
  assert.ok(/không có giáo án kèm theo/.test(freeSet.answer), freeSet.answer.slice(0, 120));
  assert.ok(/hãy đối chiếu với bài/.test(freeSet.answer), 'the reply tells the teacher to check it against the lesson');

  const groundedSetTurn = await runLessonChatTurn({
    client: answeringClient(2),
    registry,
    requestId: 'req-set',
    documents: [DOC_A],
    question: 'Soạn 2 câu hỏi ôn tập',
    history: [],
    mode: 'question_set',
    questionCount: 2
  });
  assert.equal(groundedSetTurn.grounded, true);
  assert.ok(!/không có giáo án kèm theo/.test(groundedSetTurn.answer), 'a grounded set is not labelled as a guess');
  const setRequest = answeringClient(2, 'gemini');
  await runLessonChatTurn({
    client: setRequest,
    registry,
    requestId: 'req-set-ceiling',
    documents: [DOC_A],
    question: 'Soạn 2 câu hỏi ôn tập',
    history: [],
    mode: 'question_set',
    questionCount: 2
  });
  assert.equal((setRequest.requests[0] as LessonChatRequest & { maxTokens?: number }).maxTokens, CHAT_QUESTION_SET_MAX_TOKENS, 'a set keeps its own ceiling, unchanged');

  // A provider failure on a lesson-free turn must not claim the lesson was at fault.
  const failing = new RecordingClient(() => new AiTransportError('AI_TIMEOUT', 'AI quá thời gian chờ.'));
  const failed = await runLessonChatTurn({
    client: failing,
    registry,
    requestId: 'req-fail',
    documents: [],
    question: 'Gợi ý kiểm tra bài cũ?',
    history: [],
    mode: 'answer'
  });
  assert.equal(failed.errorCode, 'AI_TIMEOUT');
  assert.equal(failed.grounded, false);
  assert.ok(/Lượt này không gắn giáo án nào/.test(failed.answer), failed.answer);
  assert.ok(!/Không tìm thấy đoạn nào liên quan trong các giáo án đã chọn/.test(failed.answer));

  assert.equal(registry.size, 0, 'every turn releases its requestId');
  console.log('Lesson chat tests passed');
}

main().catch(error => {
  console.error(error);
  process.exit(1);
});
