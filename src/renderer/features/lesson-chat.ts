// @ts-nocheck -- renderer feature; contracts it reads are typed in src/shared/lesson-types.ts.
//
// Khung chatbot của trang Giáo án (#182).
//
// Một cuộc trò chuyện đọc từ 0..n giáo án đã lưu: có giáo án thì trả lời kèm trích
// dẫn, không có giáo án nào thì trả lời bằng kiến thức chung và nói rõ điều đó
// (#183). Khi giáo viên hỏi kiểu "tạo bộ câu hỏi" thì kết quả là ĐÚNG định dạng draft
// của trò chơi (ArenaDraft) — cùng cấu trúc mà bước "duyệt nội dung" vẫn đọc.
// Vì vậy bộ câu hỏi không cần một hợp đồng mới: nó đi thẳng vào con đường
// `draftSource` đã có (không gọi model lần nữa).
//
// Provider: `providerId` rỗng nghĩa là "để main chọn theo chính sách"; danh sách
// lấy từ `settings.ai.providers` (main sở hữu, renderer không bao giờ thấy key).

/**
 * Trạng thái riêng của khung chat. Not persisted: the transcript lives in SQLite
 * (`lesson_chats`), this object only holds what the teacher has typed but not sent
 * and which panels are open.
 */
const lessonChatUi = {
  chatId: '',
  chat: null,
  chats: null,
  draft: '',
  mode: 'auto',
  questionCount: 5,
  /* #413 — giáo viên ĐÃ CHỌN số câu hay chưa. `questionCount: 5` một mình không nói được điều đó, và đó
     chính là lý do một câu "tạo trò chơi" lặng lẽ ra 5 câu: app không phân biệt được "5 vì người ta chọn 5"
     với "5 vì ô này chưa ai đụng vào". */
  countTouched: false,
  docIds: [],
  providerId: '',
  sending: false,
  stage: '',
  error: '',
  showPicker: false,
  showHistory: false,
  chatsError: '',
  pendingQuestion: '',
  requestId: '',
  scrollTop: null,
  pinned: true,
  focusComposer: false,
  caret: null,
  lastTurn: null
};

const LESSON_CHAT_MODES = [
  { id: 'auto', label: 'Tự động', icon: 'sparkles' },
  { id: 'answer', label: 'Trả lời', icon: 'message-square' },
  { id: 'question_set', label: 'Bộ câu hỏi', icon: 'list-checks' }
];

const LESSON_CHAT_STAGE_LABELS = {
  retrieve: 'Đang đọc giáo án…',
  generate: 'AI đang viết…',
  validate: 'Đang kiểm tra định dạng…',
  repair: 'Đang sửa lại kết quả…',
  ready: 'Đã xong.'
};

function lessonChatStageLabel(stage) {
  if (stage === 'retrieve' && !lessonChatIsGrounded()) return 'Đang chuẩn bị câu hỏi…';
  return LESSON_CHAT_STAGE_LABELS[String(stage || '')] || 'Đang trả lời…';
}

/**
 * #413 — ruột của bong bóng "đang làm việc".
 *
 * Lúc AI đang VIẾT, giáo viên không cần đọc một câu chữ nữa: ba dấu chấm nhấp nháy là tín hiệu quen thuộc
 * của mọi khung chat, và nó nói đúng một việc — "đang có chữ được sinh ra". Chữ "AI đang viết…" cũ giữ
 * nguyên cho nhãn đọc màn hình (`aria-label`), nên không mất thông tin nào.
 *
 * Các giai đoạn khác (đọc giáo án, kiểm định dạng, sửa lại) vẫn có chữ: chúng nói app đang làm GÌ, thứ mà
 * ba dấu chấm không nói được.
 */
function lessonChatWorkingHtml(stage) {
  const label = lessonChatStageLabel(stage);
  if (String(stage || '') === 'generate') {
    return `<span class="lesson-chat-typing" role="status" aria-label="${escapeHtml(label)}"><i></i><i></i><i></i></span>`;
  }
  return `<span data-icon="loader" data-icon-size="13" data-icon-class="animate-spin"></span> ${escapeHtml(label)}`;
}

/**
 * Called after the lesson library (re)loads (#182).
 *
 * Dangling ids are dropped — a lesson deleted from the batch bar or another page
 * must not stay attached — and an empty chat opens with the first lesson so the
 * frame is usable without an extra click. The conversation list is read here once
 * instead of on every render.
 */
async function lessonChatSyncWithLibrary() {
  const library = Array.isArray(state.lessonLibrary) ? state.lessonLibrary : [];
  const existing = new Set(library.map(document => document && document.id).filter(Boolean));
  lessonChatUi.docIds = lessonChatUi.docIds.filter(id => existing.has(id));
  if (!lessonChatUi.docIds.length && !lessonChatUi.chatId && library.length) {
    lessonChatUi.docIds = [library[0].id];
  }
  await lessonChatRefreshChats();
}

/** Giáo án đang được chat đọc, theo đúng thứ tự đã chọn. */
function lessonChatDocuments() {
  const library = Array.isArray(state.lessonLibrary) ? state.lessonLibrary : [];
  return lessonChatUi.docIds
    .map(id => library.find(document => document && document.id === id))
    .filter(Boolean);
}

/**
 * Nhà cung cấp giáo viên có thể chọn. Main đã lọc sẵn `wizardEligible`; ở đây giữ
 * cả provider chưa sẵn sàng để lỗi trả về là lỗi thật ("AI local chưa chạy") thay
 * vì âm thầm chạy trên nhà cung cấp khác.
 */
function lessonChatProviderOptions() {
  const list = typeof aiProviderList === 'function' ? aiProviderList() : [];
  return list.filter(provider => provider && provider.wizardEligible);
}

/**
 * Nhà cung cấp sẽ thực sự chạy. `providerId` rỗng nghĩa "để main chọn", nhưng select
 * phải hiện đúng cái sắp chạy — nên ô chọn luôn neo vào nhà cung cấp đang hoạt động
 * cho tới khi giáo viên bấm đổi.
 */
function lessonChatProviderSelection() {
  if (lessonChatUi.providerId) return lessonChatUi.providerId;
  const active = typeof aiActiveProvider === 'function' ? aiActiveProvider() : null;
  return active ? active.id : '';
}

/** Một dòng thay cho ô chọn khi chỉ có một (hoặc không có) nhà cung cấp. */
function lessonChatProviderStatusText(selected, options) {
  if (!options.length) return 'Chưa có nhà cung cấp AI — bật AI local hoặc thêm API trong Cài đặt.';
  const provider = options.find(item => item.id === selected) || options[0];
  return `Nhà cung cấp: ${provider.label}${provider.usable ? '' : ' (chưa sẵn sàng)'}`;
}

/**
 * #183: a turn with no lesson attached is a real request, not a half-filled form,
 * so nothing here requires `docIds`. The frame only needs something to ask.
 */
function lessonChatCanSend() {
  return !lessonChatUi.sending
    && String(lessonChatUi.draft || '').trim().length >= 3;
}

function lessonChatIsGrounded() {
  return lessonChatUi.docIds.length > 0;
}

function lessonChatRequestId() {
  return `chat-${Date.now()}-${Math.floor(Math.random() * 1e4)}`;
}

/**
 * `render()` thay toàn bộ `#pageContent` bằng chuỗi HTML mới, nên vị trí cuộn của
 * khung chat phải được đọc TRƯỚC khi chuỗi được dựng (lúc DOM cũ còn sống) — cùng
 * cách `wizardStructureCaptureView()` giữ cuộn ở cây cấu trúc.
 */
function lessonChatCaptureScroll() {
  const box = document.getElementById('lessonChatScroll');
  if (!box) return;
  const distance = box.scrollHeight - box.scrollTop - box.clientHeight;
  lessonChatUi.pinned = distance < 48;
  lessonChatUi.scrollTop = lessonChatUi.pinned ? null : box.scrollTop;
}

function lessonChatRestoreScroll() {
  const box = document.getElementById('lessonChatScroll');
  if (!box) return;
  box.scrollTop = lessonChatUi.pinned ? box.scrollHeight : (Number(lessonChatUi.scrollTop) || 0);
}

/**
 * #250: `render()` rebuilds the whole page, so every composer control that calls it
 * (answer mode, attach/detach a lesson, provider, question count, delete, new) used to
 * leave the caret on `<body>`: the teacher keeps typing, nothing appears, and the box
 * reads as "không nhập được nữa". Remembering WHICH field held the caret before the
 * markup is thrown away is what makes the hand-back general — a button's own focus is
 * not brought back, only a typing field (plus the caret offsets) is.
 *
 * The memory has to be taken on `mousedown`, not when the handler runs: pressing a
 * button already moved focus off the textarea by then, so the click saw `BUTTON` and
 * had nothing to hand back (`focusout` before `mousedown`, page-side). `mousedown`
 * fires first, while the textarea still owns the caret.
 */
function lessonChatCaptureFocus() {
  const active = document.activeElement;
  if (!active || active.id !== 'lessonChatInput') return;
  lessonChatUi.focusComposer = true;
  lessonChatUi.caret = active.selectionStart;
}

let lessonChatMouseWired = false;

/** Subscribed once: the composer is rebuilt on every render, the document is not. */
function wireLessonChatDocumentOnce() {
  if (lessonChatMouseWired || typeof document === 'undefined') return;
  lessonChatMouseWired = true;
  // #376: Esc đóng mọi lớp nổi của chat (bảng chọn giáo án, danh sách cuộc trò chuyện).
  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape') return;
    if (!lessonChatUi.showPicker && !lessonChatUi.showHistory) return;
    lessonChatUi.showPicker = false;
    lessonChatUi.showHistory = false;
    render();
  });
  document.addEventListener('mousedown', event => {
    const target = event.target;
    if (!target || typeof target.closest !== 'function') return;
    if (!target.closest('.lesson-chat-col')) {
      // A click elsewhere is a deliberate move away from the composer.
      lessonChatUi.focusComposer = false;
      lessonChatUi.caret = null;
      return;
    }
    // #376: bảng chọn giáo án giờ là một popup NỔI trên khung gõ, nên bấm ra ngoài phải đóng nó
    // (Esc lo ở listener bên dưới) — một lớp nổi không có đường tắt là một lớp chắn tầm nhìn.
    if (lessonChatUi.showPicker || lessonChatUi.showHistory) {
      const insidePop = target.closest('.lesson-chat-pop');
      const onToggle = target.closest('[data-action="lesson-chat-picker"], [data-action="lesson-chat-history"]');
      if (!insidePop && !onToggle) {
        lessonChatUi.showPicker = false;
        lessonChatUi.showHistory = false;
        render();
        return;
      }
    }
    lessonChatCaptureFocus();
    if (target === document.getElementById('lessonChatInput')) {
      // A click inside the box keeps its own caret: nothing to hand back later.
      lessonChatUi.focusComposer = false;
      lessonChatUi.caret = null;
    }
  }, true);
}

function lessonChatFocusField() {
  const target = document.getElementById('lessonChatInput');
  if (!target) return;
  target.focus();
  const end = Number.isFinite(lessonChatUi.caret) ? lessonChatUi.caret : target.value.length;
  try { target.setSelectionRange(end, end); } catch (error) { /* caret placement is cosmetic */ }
}

// ---------------------------------------------------------------------------
// Markup
// ---------------------------------------------------------------------------

function lessonChatHeadHtml() {
  const title = lessonChatUi.chat && lessonChatUi.chat.title ? lessonChatUi.chat.title : 'Cuộc trò chuyện mới';
  const chats = Array.isArray(lessonChatUi.chats) ? lessonChatUi.chats.length : 0;
  return `<div class="lesson-chat-head">
    <span class="lesson-chat-avatar"><span data-icon="bot" data-icon-size="17"></span></span>
    <div class="lesson-chat-title">
      <strong>${escapeHtml(title)}</strong>
    </div>
    <div class="lesson-chat-head-actions">
      <!-- #412: nút "hiện" của khối Tài liệu của tôi nằm ở ĐÂY, không nằm trong cột đã bị ẩn — một nút nói
           "hiện" mà nằm trong thứ đang ẩn thì không bấm được. Cùng chỗ với #407 (nút "Dự án đang làm (N)"
           ở phần đầu trang, chỉ hiện khi cột đã ẩn). -->
      <button type="button" class="lesson-chat-mode" data-lesson-docs-show${typeof lessonDocsIsHidden === 'function' && lessonDocsIsHidden() ? '' : ' hidden'} title="Hiện lại danh sách tệp nguồn (nhớ lựa chọn)" aria-label="Hiện khối Tài liệu của tôi"><span data-icon="folder-open" data-icon-size="13"></span> Tài liệu của tôi${Array.isArray(state.lessonLibrary) && state.lessonLibrary.length ? ` (${state.lessonLibrary.length})` : ''}</button>
      <!-- #373: hai nút của trang Giáo án chuyển vào đây khi hàng tiêu đề bị bỏ. -->
      <button type="button" class="lesson-chat-mode" data-action="import-document" title="Nhập giáo án từ tệp"><span data-icon="upload" data-icon-size="13"></span> Nhập tệp</button>
      <button type="button" class="lesson-chat-mode" data-page="create-wizard" title="Tạo dự án mới từ giáo án"><span data-icon="circle-plus" data-icon-size="13"></span> Dự án mới</button>
      <button type="button" class="lesson-chat-mode" data-action="lesson-chat-history" aria-pressed="${lessonChatUi.showHistory ? 'true' : 'false'}" title="Cuộc trò chuyện trước (${chats})"><span data-icon="list" data-icon-size="13"></span> ${chats}</button>
      <button type="button" class="lesson-chat-mode" data-action="lesson-chat-new" title="Bắt đầu cuộc trò chuyện mới"><span data-icon="plus" data-icon-size="13"></span> Mới</button>
    </div>
  </div>`;
}

/**
 * Hàng gắn giáo án — từ #184 nó nằm NGAY TRONG khung gõ thay vì thành một băng
 * riêng dưới tiêu đề: chip là giáo án đang đọc, hai nút còn lại là cách thêm.
 * Một lượt hỏi những gì thì mọi thứ quyết định nó phải nằm cạnh chỗ gõ.
 */
function lessonChatAttachHtml() {
  const docs = lessonChatDocuments();
  const chips = docs.map(document =>
    `<span class="lesson-chat-chip"><span title="${escapeHtml(document.name || '')}">${escapeHtml(document.name || 'Giáo án')}</span><button type="button" class="lesson-chat-mode" data-action="lesson-chat-remove-doc" data-id="${escapeHtml(document.id)}" aria-label="Bỏ ${escapeHtml(document.name || 'giáo án')} khỏi cuộc trò chuyện"><span data-icon="x" data-icon-size="12"></span></button></span>`
  ).join('');
  // #375: hai nút chữ "Chọn giáo án" + "Tải giáo án mới" đã gộp thành MỘT nút "+" nằm trong
  // khung gõ (xem `lessonChatAttachButtonHtml`). Hàng này giờ chỉ còn chip của những giáo án
  // đang đọc — đúng một việc: cho biết AI đang đọc gì. Không có chip thì hàng này rỗng và biến mất.
  if (!chips) return '';
  return `<div class="lesson-chat-attach" data-lesson-chat-sources>${chips}</div>`;
}

function lessonChatPickerHtml() {
  if (!lessonChatUi.showPicker) return '';
  const library = Array.isArray(state.lessonLibrary) ? state.lessonLibrary : [];
  // #375: dòng "Tải giáo án mới" nằm TRONG bảng này, nên nút "+" một mình vẫn làm được cả hai việc
  // cũ (chọn tệp đã có, hoặc nhập tệp mới).
  const importRow = '<div class="lesson-chat-set-actions"><button type="button" class="lesson-chat-mode" data-action="lesson-chat-import"><span data-icon="upload" data-icon-size="13"></span> Tải giáo án mới</button></div>';
  if (!library.length) {
    return `<div class="lesson-chat-pop" data-lesson-chat-picker><h4>Chọn giáo án</h4><div class="lesson-chat-empty-sources">Kho chưa có giáo án nào. Tải một tệp để bắt đầu.</div>${importRow}</div>`;
  }
  const rows = library.map(document =>
    `<label class="lesson-chat-pick"><input type="checkbox" class="lesson-check" data-lesson-chat-pick data-id="${escapeHtml(document.id)}"${lessonChatUi.docIds.includes(document.id) ? ' checked' : ''}><span title="${escapeHtml(document.name || '')}">${escapeHtml(document.name || 'Giáo án')}</span></label>`
  ).join('');
  return `<div class="lesson-chat-pop" data-lesson-chat-picker>
    <h4>Chọn giáo án để cùng đọc (${library.length})</h4>
    ${rows}
    <div class="lesson-chat-set-actions">
      <button type="button" class="lesson-chat-mode" data-action="lesson-chat-pick-all" data-id="all">Chọn tất cả</button>
      <button type="button" class="lesson-chat-mode" data-action="lesson-chat-pick-all" data-id="none">Bỏ chọn</button>
      <button type="button" class="lesson-chat-mode" data-action="lesson-chat-import"><span data-icon="upload" data-icon-size="13"></span> Tải giáo án mới</button>
      <button type="button" class="btn btn-primary btn-small" data-action="lesson-chat-picker-close">Xong</button>
    </div>
  </div>`;
}

function lessonChatHistoryHtml() {
  if (!lessonChatUi.showHistory) return '';
  const chats = Array.isArray(lessonChatUi.chats) ? lessonChatUi.chats : [];
  const rows = chats.map(chat =>
    `<div class="lesson-chat-history-item">
      <button type="button" data-action="lesson-chat-open" data-id="${escapeHtml(chat.id)}" title="${escapeHtml(chat.title || '')}">${escapeHtml(chat.title || 'Cuộc trò chuyện')} · ${Number(chat.messageCount) / 2} lượt</button>
      <button type="button" class="lesson-chat-mode" data-action="lesson-chat-delete" data-id="${escapeHtml(chat.id)}" aria-label="Xoá cuộc trò chuyện ${escapeHtml(chat.title || '')}"><span data-icon="trash" data-icon-size="12"></span></button>
    </div>`
  ).join('');
  // #187: an unreadable list is NOT "no conversations". Silently emptying it made a
  // store fault look like the delete had destroyed everything the teacher had.
  const empty = lessonChatUi.chatsError
    ? `Không đọc được danh sách cuộc trò chuyện: ${escapeHtml(lessonChatUi.chatsError)}`
    : 'Chưa có cuộc trò chuyện nào được lưu.';
  return `<div class="lesson-chat-pop" data-lesson-chat-history>
    <h4>Cuộc trò chuyện trước</h4>
    ${rows || `<div class="lesson-chat-empty-sources">${empty}</div>`}
  </div>`;
}

function lessonChatQuestionSetHtml(draft) {
  const questions = Array.isArray(draft && draft.questions) ? draft.questions : [];
  if (!questions.length) return '';
  const items = questions.map((question, index) => {
    const options = Array.isArray(question.options) ? question.options : [];
    const optionLines = options.map(option =>
      `<div class="lesson-chat-set-opt${option.id === question.correctOptionId ? ' is-correct' : ''}">${escapeHtml(String(option.text || ''))}</div>`
    ).join('');
    const answer = options.length ? optionLines : `<div class="lesson-chat-set-opt is-correct">${escapeHtml(String(question.correctAnswer || ''))}</div>`;
    return `<div class="lesson-chat-set-item">
      <div class="lesson-chat-set-q">${index + 1}. ${escapeHtml(String(question.prompt || ''))}</div>
      ${answer}
      <div class="lesson-chat-set-meta">${escapeHtml(String(question.difficulty || ''))}${question.points ? ` · ${Number(question.points)} điểm` : ''}${question.explanation ? ` · ${escapeHtml(String(question.explanation))}` : ''}</div>
    </div>`;
  }).join('');
  return `<div class="lesson-chat-set" data-lesson-chat-set>
    ${items}
    <div class="lesson-chat-set-actions">
      <button type="button" class="btn btn-primary btn-small" data-action="lesson-chat-game" data-lesson-chat-game="${questions.length}"><span data-icon="wand-sparkles" data-icon-size="13"></span> Tạo trò chơi (${questions.length} câu)</button>
    </div>
  </div>`;
}

function lessonChatCitationsHtml(citations) {
  const list = Array.isArray(citations) ? citations.filter(citation => citation && citation.quote) : [];
  if (!list.length) return '';
  return `<details class="lesson-chat-evidence"><summary>Nguồn trong giáo án (${list.length} đoạn)</summary><ol>${list
    .map(citation => `<li><strong>${escapeHtml(citation.documentName || 'Giáo án')}</strong> — ${escapeHtml(citation.quote)}</li>`)
    .join('')}</ol></details>`;
}

/**
 * #186: the teacher must never have to guess whether the AI actually read the
 * lesson. One line under every assistant turn that knows what it read, with the
 * numbers kept exactly as stored so a complaint can be checked against the log.
 * Turns saved before this column exists show nothing — inventing "100 %" for a
 * turn whose budget is unknown would be a lie.
 */
function lessonChatReadsHtml(message) {
  const meta = message && message.evidence;
  if (!meta || !(Number(meta.totalCharacters) > 0)) return '';
  const read = Number(meta.characters) || 0;
  const total = Number(meta.totalCharacters) || 0;
  const percent = Math.min(100, Math.round((read / total) * 100));
  const vi = value => Number(value || 0).toLocaleString('vi-VN');
  const scope = meta.mode === 'whole'
    ? (meta.trimmed ? 'toàn bộ giáo án, lược bớt phần giữa vì dài hơn cửa sổ ngữ cảnh' : 'toàn bộ giáo án, không cắt bớt')
    : `${vi(meta.quotes)} đoạn liên quan${meta.trimmed ? ', có cắt bớt' : ''}`;
  const cut = meta.fallback ? ' · không tìm thấy đoạn khớp câu hỏi nên lấy phần đầu bài' : '';
  const badge = percent === 100
    ? '<span class="px-1.5 py-0.5 rounded text-[11px] font-bold bg-[#effaf5] dark:bg-[#132d24] text-[#0f7b5c] dark:text-[#4ade80] mr-1.5">Đầy đủ 100%</span>'
    : '<span class="px-1.5 py-0.5 rounded text-[11px] font-bold bg-[#fff8e6] dark:bg-[#2d2410] text-[#b45309] dark:text-[#fbbf24] mr-1.5">Trích đoạn</span>';
  return `<div class="lesson-chat-reads${meta.trimmed ? ' is-cut' : ''}" data-lesson-chat-reads="${percent}" data-lesson-chat-trimmed="${meta.trimmed ? '1' : '0'}">${badge}<span data-icon="book-open" data-icon-size="12"></span> AI đã đọc ${vi(read)} / ${vi(total)} ký tự (${percent} %) · ${scope}${cut}</div>`;
}

function lessonChatMessageHtml(message) {
  const isUser = message.role === 'user';
  return `<div class="lesson-chat-row${isUser ? ' is-user' : ''}" data-lesson-chat-message="${escapeHtml(message.id || '')}">
    <div class="lesson-chat-bubble${message.errorCode ? ' is-error' : ''}"${message.errorCode ? ' data-lesson-chat-error="1"' : ''}>${escapeHtml(message.text || '')}${
      isUser ? ''
        : `${lessonChatReadsHtml(message)}${lessonChatCitationsHtml(message.citations)}${lessonChatQuestionSetHtml(message.questionSet)}`
    }</div>
  </div>`;
}

function lessonChatPendingHtml() {
  if (!lessonChatUi.sending && !lessonChatUi.error) return '';
  const pending = lessonChatUi.pendingQuestion
    ? `<div class="lesson-chat-row is-user"><div class="lesson-chat-bubble">${escapeHtml(lessonChatUi.pendingQuestion)}</div></div>`
    : '';
  const working = lessonChatUi.sending
    ? `<div class="lesson-chat-row"><div class="lesson-chat-bubble" data-lesson-chat-working>${lessonChatWorkingHtml(lessonChatUi.stage)}</div></div>`
    : '';
  const error = !lessonChatUi.sending && lessonChatUi.error
    ? `<div class="lesson-chat-row"><div class="lesson-chat-bubble is-error" data-lesson-chat-error="1">${escapeHtml(lessonChatUi.error)}<div class="lesson-chat-note">${lessonChatIsGrounded() ? 'Giáo án vẫn còn nguyên; hãy thử lại hoặc đổi nhà cung cấp.' : 'Hãy thử lại hoặc đổi nhà cung cấp.'}</div></div></div>`
    : '';
  return pending + working + error;
}

function lessonChatTranscriptHtml() {
  const messages = lessonChatUi.chat && Array.isArray(lessonChatUi.chat.messages)
    ? lessonChatUi.chat.messages
    : [];
  if (!messages.length && !lessonChatUi.sending && !lessonChatUi.error) {
    // #378: câu cũ ("Cứ hỏi, không cần mở giáo án…") đã bị bỏ. Nó dài bốn dòng, và nó chỉ vào
    // một nút KHÔNG CÒN TỒN TẠI ("Chọn giáo án" — từ #375 đã gộp thành nút "＋" trong khung gõ),
    // tức là một chỉ dẫn sai. Câu mới nói đúng việc đang có: hỏi về giáo án, gắn bài bằng "＋".
    return `<div class="lesson-chat-empty" data-lesson-chat-empty>
      <strong>Hỏi về giáo án của bạn</strong>
      Gắn giáo án bằng nút <b>＋</b> trong khung gõ để câu trả lời kèm trích dẫn đúng bài. Cần bộ
      câu hỏi thì hỏi thẳng, ví dụ "tạo 8 câu hỏi về bài này".
    </div>`;
  }
  return `${messages.map(message => lessonChatMessageHtml(message)).join('')}${lessonChatPendingHtml()}`;
}

/**
 * #375 — MỘT nút "+" thay cho hai nút chữ, và nó nằm TRONG khung gõ.
 *
 * Trước: "Chọn giáo án" và "Tải giáo án mới" là hai nút chữ chiếm trọn một hàng phía trên khung
 * gõ, trong khi cả hai đều dẫn tới cùng một chỗ: bảng chọn giáo án (bảng đó đã có mục tải tệp
 * mới). Hai nút cho một việc, và cả hai đều cách xa nơi con trỏ đang đứng.
 *
 * Giờ: một nút tròn 30×30 ở góc dưới-TRÁI của khung gõ (đối xứng với mũi tên gửi ở góc dưới-phải),
 * mở đúng bảng chọn đó. Nó là icon-only nên tên đọc được nằm ở aria-label/title, và aria-expanded
 * nói bảng đang mở hay đóng.
 */
function lessonChatAttachButtonHtml() {
  const grounded = lessonChatDocuments().length > 0;
  const open = lessonChatUi.showPicker ? 'true' : 'false';
  return '<button type="button" class="lesson-chat-attach-btn' + (lessonChatUi.showPicker ? ' is-open' : '') + '"'
    + ' data-action="lesson-chat-picker" aria-expanded="' + open + '"'
    + ' aria-label="Chọn hoặc tải giáo án"'
    + ' title="' + (grounded ? 'Chọn hoặc tải giáo án khác' : 'Chưa gắn giáo án nào — chọn hoặc tải một tệp để AI trích dẫn') + '">'
    + '<span data-icon="circle-plus" data-icon-size="16"></span></button>';
}

/**
 * #377 — đồng bộ "đang chọn giáo án nào" TẠI CHỖ, không vẽ lại cả trang.
 *
 * Đo được trước khi sửa: bấm một checkbox trong bảng chọn ⇒ **29 mutation** trong `#pageContent`,
 * phần tử `.lesson-chat-pop` bị **thay bằng phần tử mới**, nên `eg-pop-up` chạy lại ⇒ màn hình
 * nháy đúng lúc người dùng đang tick. Nguyên nhân: mỗi lần đổi lựa chọn gọi `render()` — hàm vẽ
 * lại TOÀN BỘ trang.
 *
 * Ở đây chỉ ba thứ thật sự đổi khi tick: hàng chip, câu gợi ý dưới khung gõ, và trạng thái nút gửi.
 * Bảng chọn thì không phải đổi (ô checkbox đã tự đổi khi người dùng bấm).
 */
function lessonChatSyncPicked() {
  const composer = document.querySelector('.lesson-chat-composer');
  if (!composer) return;
  const html = lessonChatAttachHtml();
  const host = composer.querySelector('[data-lesson-chat-sources]');
  if (host) {
    if (html) host.outerHTML = html;
    else host.remove();
  } else if (html) {
    const anchor = composer.querySelector('.lesson-chat-modes');
    if (anchor) anchor.insertAdjacentHTML('beforebegin', html);
  }
  /* #414 — nút ✕ của chip vừa được Dựng LẠI ở trên nằm ngoài mọi lần `render()`, nên nó chưa từng
     đi qua bước nối listener của `wirePage` (`controller.ts`: `querySelectorAll('[data-action]')`).
     Đo được: bấm "Chọn tất cả" ⇒ hàng chip bị `outerHTML` thay bằng nút mới **không listener** ⇒ bấm ✕
     không bỏ được giáo án, `docIds` giữ nguyên. Nối lại đúng các nút vừa chèn. */
  const fresh = composer.querySelector('[data-lesson-chat-sources]');
  if (fresh) fresh.querySelectorAll('[data-action]').forEach((btn) => {
    btn.addEventListener('click', () => handleAction(btn.dataset.action, btn.dataset.id, btn));
  });
  const hint = composer.querySelector('[data-lesson-chat-hint]');
  if (hint) {
    hint.textContent = lessonChatUi.docIds.length
      ? `Đã chọn ${lessonChatUi.docIds.length} giáo án — AI sẽ đối chiếu và trả lời bám sát nội dung.`
      : 'Cứ hỏi thẳng — không cần chọn hay tải giáo án nào cả.';
  }
  const send = composer.querySelector('[data-lesson-chat-send]');
  if (send) send.disabled = !lessonChatCanSend();
  const attach = composer.querySelector('.lesson-chat-attach-btn');
  if (attach) {
    attach.title = lessonChatDocuments().length
      ? 'Chọn hoặc tải giáo án khác'
      : 'Chưa gắn giáo án nào — chọn hoặc tải một tệp để AI trích dẫn';
  }
}

function lessonChatComposerHtml() {
  const options = lessonChatProviderOptions();
  const selected = lessonChatProviderSelection();
  const countField = lessonChatUi.mode === 'question_set'
    ? `<label class="lesson-chat-count">Số câu hỏi<input type="number" id="lessonChatCount" min="1" max="30" step="1" value="${clampQuestionCountUi(lessonChatUi.questionCount)}"${lessonChatUi.sending ? ' disabled' : ''}></label>`
    : '';
  // #187: a turn in flight never locks the box itself. On a CPU-only laptop an answer
  // takes minutes, and a textarea that stops taking keystrokes for no visible reason
  // is exactly what "xoá xong không nhập chat được nữa" felt like. The teacher reads
  // the answer forming above and types the next question; Enter and the footer stay
  // locked until it lands (`lessonChatCanSend`).
  return `<div class="lesson-chat-composer">
    ${lessonChatAttachHtml()}
    <div class="lesson-chat-modes" role="group" aria-label="Chế độ trả lời">
      ${LESSON_CHAT_MODES.map(mode =>
        `<button type="button" class="lesson-chat-mode${lessonChatUi.mode === mode.id ? ' is-active' : ''}" data-action="lesson-chat-mode" data-id="${mode.id}" aria-pressed="${lessonChatUi.mode === mode.id ? 'true' : 'false'}"><span data-icon="${mode.icon}" data-icon-size="12"></span> ${mode.label}</button>`
      ).join('')}
    </div>
    <!-- #374: nút Gửi nằm TRONG khung gõ, là một mũi tên tròn ở góc dưới-phải — chỗ ngón tay
         và mắt đã ở đó sau khi gõ xong. Hook data-lesson-chat-send giữ nguyên tên nên mọi wiring cũ
         (Enter, đếm ký tự, khoá khi đang gửi) không phải sửa. Nút là icon-only, nên nhãn đọc được
         nằm ở aria-label + title. (Không viết dấu huyền trong khối template này.) -->
    <div class="lesson-chat-field">
      ${lessonChatAttachButtonHtml()}
      ${lessonChatPickerHtml()}
      <textarea id="lessonChatInput" class="lesson-chat-input" placeholder="${lessonChatUi.mode === 'question_set' ? 'Ví dụ: tạo 8 câu hỏi trắc nghiệm về quang hợp' : 'Ví dụ: Mục tiêu của bài này là gì?'}">${escapeHtml(lessonChatUi.draft)}</textarea>
      ${lessonChatUi.sending
        ? `<button type="button" class="lesson-chat-send is-stop" data-action="lesson-chat-stop" aria-label="Dừng trả lời" title="Dừng trả lời"><span data-icon="square" data-icon-size="12"></span></button>`
        : `<button type="button" class="lesson-chat-send" data-action="lesson-chat-send" data-lesson-chat-send aria-label="Gửi câu hỏi" title="Gửi (Enter)"${lessonChatCanSend() ? '' : ' disabled'}><span data-icon="arrow-up" data-icon-size="15"></span></button>`}
    </div>
    <div class="lesson-chat-foot">
      ${options.length > 1
        ? `<select id="lessonChatProvider" class="lesson-chat-provider" aria-label="Nhà cung cấp AI">${options.map(provider =>
            `<option value="${escapeHtml(provider.id)}"${provider.id === selected ? ' selected' : ''}>${escapeHtml(provider.label)}${provider.usable ? '' : ' (chưa sẵn sàng)'}${provider.model ? ` · ${escapeHtml(provider.model)}` : ''}</option>`
          ).join('')}</select>`
        : `<span class="lesson-chat-status" data-lesson-chat-provider>${escapeHtml(lessonChatProviderStatusText(selected, options))}</span>`}
      ${countField}
    </div>
    <small class="lesson-chat-status" data-lesson-chat-hint>${lessonChatUi.docIds.length ? `Đã chọn ${lessonChatUi.docIds.length} giáo án — AI sẽ đối chiếu và trả lời bám sát nội dung.` : 'Cứ hỏi thẳng — không cần chọn hay tải giáo án nào cả.'}</small>
  </div>`;
}

function clampQuestionCountUi(value) {
  const number = Math.round(Number(value));
  if (!Number.isFinite(number)) return 5;
  return Math.min(30, Math.max(1, number));
}

/** Khung chat — cột trái của trang Giáo án (#182). */
function lessonChatPanelHtml() {
  lessonChatCaptureScroll();
  lessonChatCaptureFocus();
  return `<aside class="lesson-chat-col" id="lessonChatCol">
    <div class="lesson-chat-frame" data-lesson-chat-frame>
      ${lessonChatHeadHtml()}
      ${lessonChatHistoryHtml()}
      <div class="lesson-chat-scroll" id="lessonChatScroll" role="log" aria-live="polite">${lessonChatTranscriptHtml()}</div>
      ${lessonChatComposerHtml()}
    </div>
  </aside>`;
}

// ---------------------------------------------------------------------------
// Wiring
// ---------------------------------------------------------------------------

let lessonChatProgressWired = false;
let lessonChatProgressStop = null;

function wireLessonChat() {
  wireLessonChatDocumentOnce();
  const input = document.getElementById('lessonChatInput');
  if (input) {
    input.addEventListener('input', event => {
      lessonChatUi.draft = event.target.value;
      const send = document.querySelector('[data-lesson-chat-send]');
      if (send) send.disabled = !lessonChatCanSend();
    });
    // Enter = gửi, Shift+Enter = xuống dòng (đúng thói quen của một khung chat).
    input.addEventListener('keydown', event => {
      if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
        event.preventDefault();
        lessonChatSend();
      }
    });
    if (lessonChatUi.focusComposer) {
      lessonChatUi.focusComposer = false;
      lessonChatFocusField();
      lessonChatUi.caret = null;
    }
  }
  document.querySelectorAll('#pageContent [data-lesson-chat-pick]').forEach(box => {
    box.addEventListener('change', () => {
      const id = box.dataset.id;
      if (!id) return;
      if (box.checked) {
        if (!lessonChatUi.docIds.includes(id)) lessonChatUi.docIds.push(id);
      } else {
        lessonChatUi.docIds = lessonChatUi.docIds.filter(item => item !== id);
      }
      // #377: KHÔNG gọi render() — xem `lessonChatSyncPicked`.
      lessonChatSyncPicked();
    });
  });
  const provider = document.getElementById('lessonChatProvider');
  if (provider) provider.addEventListener('change', event => {
    lessonChatUi.providerId = event.target.value || '';
    render();
  });
  const count = document.getElementById('lessonChatCount');
  if (count) count.addEventListener('change', event => {
    lessonChatUi.questionCount = clampQuestionCountUi(event.target.value);
    lessonChatUi.countTouched = true;
    render();
  });
  // O7 pattern (create-wizard.ts): subscribe once, filter by requestId, and write
  // the stage into the working bubble instead of re-rendering the whole page.
  if (!lessonChatProgressWired && desktop.info().adapter !== 'none') {
    lessonChatProgressWired = true;
    lessonChatProgressStop = desktop.listen('onLessonProgress', progress => {
      if (!progress || progress.requestId !== lessonChatUi.requestId) return;
      lessonChatUi.stage = String(progress.stage || '');
      const host = document.querySelector('[data-lesson-chat-working]');
      if (host) host.innerHTML = lessonChatWorkingHtml(lessonChatUi.stage);
      if (typeof paintUiIcons === 'function') paintUiIcons(document);
      if (typeof window.refreshAiStatusBar === 'function') window.refreshAiStatusBar();
    });
  }
  lessonChatRestoreScroll();
}

// ---------------------------------------------------------------------------
// Actions
// ---------------------------------------------------------------------------

/** Returns true when the action belongs to the chat and was handled. */
async function lessonChatHandle(action, element) {
  const id = element && element.dataset ? element.dataset.id : '';
  if (action === 'lesson-chat-mode') {
    lessonChatUi.mode = LESSON_CHAT_MODES.some(mode => mode.id === id) ? id : 'auto';
    render();
    return true;
  }
  if (action === 'lesson-chat-picker') {
    lessonChatUi.showPicker = !lessonChatUi.showPicker;
    lessonChatUi.showHistory = false;
    render();
    return true;
  }
  if (action === 'lesson-chat-picker-close') {
    lessonChatUi.showPicker = false;
    render();
    return true;
  }
  if (action === 'lesson-chat-history') {
    lessonChatUi.showHistory = !lessonChatUi.showHistory;
    lessonChatUi.showPicker = false;
    await lessonChatRefreshChats();
    render();
    return true;
  }
  if (action === 'lesson-chat-pick-all') {
    const library = Array.isArray(state.lessonLibrary) ? state.lessonLibrary : [];
    lessonChatUi.docIds = id === 'none' ? [] : library.map(document => document.id);
    // #377: đổi trạng thái các ô TẠI CHỖ rồi đồng bộ — vẽ lại cả trang sẽ dựng lại bảng chọn và
    // làm nó nháy ngay giữa thao tác.
    document.querySelectorAll('[data-lesson-chat-pick]').forEach(box => {
      box.checked = lessonChatUi.docIds.includes(box.dataset.id);
    });
    lessonChatSyncPicked();
    return true;
  }
  if (action === 'lesson-chat-remove-doc') {
    lessonChatUi.docIds = lessonChatUi.docIds.filter(item => item !== id);
    document.querySelectorAll('[data-lesson-chat-pick]').forEach(box => {
      if (box.dataset.id === id) box.checked = false;
    });
    lessonChatSyncPicked();
    return true;
  }
  if (action === 'lesson-chat-import') {
    await lessonChatImportDocument();
    return true;
  }
  if (action === 'lesson-chat-new') {
    lessonChatUi.chatId = '';
    lessonChatUi.chat = null;
    lessonChatUi.draft = '';
    lessonChatUi.error = '';
    // #413: cuộc mới thì câu hỏi lại "bao nhiêu câu?" cũng phải mới.
    lessonChatUi.countTouched = false;
    lessonChatUi.questionCount = 5;
    lessonChatUi.pendingQuestion = '';
    lessonChatUi.showHistory = false;
    lessonChatUi.focusComposer = true;
    render();
    return true;
  }
  if (action === 'lesson-chat-open') {
    await lessonChatOpen(id);
    return true;
  }
  if (action === 'lesson-chat-delete') {
    await lessonChatDelete(id);
    return true;
  }
  if (action === 'lesson-chat-send') {
    await lessonChatSend();
    return true;
  }
  if (action === 'lesson-chat-stop') {
    if (lessonChatUi.requestId) await desktop.call('cancelAi', lessonChatUi.requestId);
    return true;
  }
  if (action === 'lesson-chat-game') {
    await lessonChatOpenGame();
    return true;
  }
  return false;
}

async function lessonChatRefreshChats() {
  try {
    lessonChatUi.chats = await desktop.call('listLessonChats') || [];
    lessonChatUi.chatsError = '';
  } catch (error) {
    lessonChatUi.chats = [];
    // Same two steps `lessonChatSend` uses: the teacher does not need the IPC wrapper
    // or the error class name in front of the reason.
    lessonChatUi.chatsError = String((error && error.message) || error || '')
      .replace(/^Error invoking remote method '[^']*':\s*/, '')
      .replace(/^[A-Za-z]*Error:\s*/, '')
      .trim() || 'lỗi không xác định';
  }
}

async function lessonChatOpen(chatId) {
  if (!chatId) return;
  try {
    const chat = await desktop.call('getLessonChat', chatId);
    if (!chat) {
      toast('Không tìm thấy cuộc trò chuyện này.');
      await lessonChatRefreshChats();
      render();
      return;
    }
    lessonChatUi.chat = chat;
    lessonChatUi.chatId = chat.id;
    lessonChatUi.docIds = Array.isArray(chat.documentIds) ? chat.documentIds.slice() : [];
    lessonChatUi.showHistory = false;
    lessonChatUi.error = '';
    lessonChatUi.pinned = true;
    render();
  } catch (error) {
    toast(`Không mở được cuộc trò chuyện: ${(error && error.message) || 'lỗi không xác định'}`);
  }
}

async function lessonChatDelete(chatId) {
  if (!chatId) return;
  // #380: `confirm` của Tauri trả Promise — phải await, nếu không thì "Huỷ" cũng xoá.
  const confirmed = await confirmAction('Xoá cuộc trò chuyện này? Các giáo án và trò chơi đã lưu không bị xoá theo.');
  if (!confirmed) {
    closeHistoryAndRefocusComposer();
    return;
  }
  try {
    const result = await desktop.call('deleteLessonChats', [chatId]);
    if (lessonChatUi.chatId === chatId) {
      lessonChatUi.chatId = '';
      lessonChatUi.chat = null;
    }
    await lessonChatRefreshChats();
    closeHistoryAndRefocusComposer();
    toast(result && result.deleted ? 'Đã xoá cuộc trò chuyện.' : 'Không tìm thấy cuộc trò chuyện để xoá.');
  } catch (error) {
    closeHistoryAndRefocusComposer();
    toast(`Không xoá được cuộc trò chuyện: ${(error && error.message) || 'lỗi không xác định'}`);
  }
}

/**
 * #187: the delete redraws the composer, and the element that held the caret — the
 * trash button inside the history popover — is gone with the old markup. Left alone,
 * the page comes back with `<body>` focused and the popover still hanging over the
 * frame, which reads as "the chat box stopped taking input". "Mới" and a finished
 * turn already hand the caret back; the delete must do the same, in every branch.
 */
function closeHistoryAndRefocusComposer() {
  lessonChatUi.showHistory = false;
  lessonChatUi.focusComposer = true;
  render();
}

/**
 * Tải một giáo án mới ngay trong khung chat và gắn nó vào cuộc trò chuyện.
 * Cùng hai bước mà nút "Nhập giáo án từ tệp" vẫn làm (đọc tệp → lưu vào kho).
 */
async function lessonChatImportDocument() {
  try {
    const doc = await desktop.call('importDocument');
    if (!doc) return;
    const stored = await desktop.call('saveLessonDocument', {
      name: doc.name,
      ext: (doc.name || '').split('.').pop() || 'txt',
      text: doc.text,
      characters: doc.characters,
      sizeBytes: Number(doc.sizeBytes) || 0
    });
    state.importedDoc = { ...doc, id: stored.id };
    state.lessonLibrary = null;
    await refreshLessonLibraryPage();
    if (!lessonChatUi.docIds.includes(stored.id)) lessonChatUi.docIds.push(stored.id);
    lessonChatUi.focusComposer = true;
    render();
    toast(`Đã tải “${doc.name}” vào cuộc trò chuyện.`);
  } catch (error) {
    toast(`Không tải được giáo án: ${(error && error.message) || 'lỗi không xác định'}`);
  }
}

async function lessonChatSend() {
  if (lessonChatUi.sending) return;
  const question = String(lessonChatUi.draft || '').trim();
  // #183: không còn chốt "phải chọn giáo án" ở đây — một câu hỏi trơn cũng là một
  // lượt hợp lệ, main sẽ soạn prompt "không có giáo án kèm theo".
  if (question.length < 3) {
    // #250: a refused turn still takes the sentence out of the box. Leaving it there
    // read as "bấm Gửi mà ô không tự xoá"; the hint says what to do instead, because
    // a bare "quá ngắn" with an empty box would hide why nothing was sent.
    lessonChatUi.draft = '';
    lessonChatUi.error = '';
    lessonChatUi.focusComposer = true;
    render();
    toast('Câu hỏi quá ngắn — hãy viết ít nhất 3 ký tự.');
    return;
  }
  /* #413 — "tạo trò chơi" mà KHÔNG nói số câu: hỏi lại, đừng lặng lẽ lấy 5.
     Trước đây khung gõ luôn gửi `questionCount: 5` (giá trị mặc định của ô), nên một câu không có số nào vẫn
     sinh đúng 5 câu và giáo viên không được hỏi. Luật mới: nếu lượt này sẽ sinh BỘ CÂU HỎI mà câu viết không
     nêu số, và ô số câu chưa từng được chọn trong cuộc này ⇒ hỏi một lần, rồi nhớ lựa chọn ấy cho các lượt
     sau. Huỷ hộp thoại = không gửi gì, câu vẫn còn nguyên trong ô. */
  const asksForSet = typeof lessonChatIntentOf === 'function'
    && lessonChatIntentOf(question, lessonChatUi.mode) === 'question_set';
  if (asksForSet && lessonChatUi.countTouched !== true) {
    const stated = typeof lessonChatStatedCount === 'function' ? lessonChatStatedCount(question) : null;
    if (stated === null) {
      const answer = await askText({
        title: 'Bao nhiêu câu hỏi?',
        label: 'Số câu hỏi (1–30)',
        value: String(clampQuestionCountUi(lessonChatUi.questionCount)),
        hint: 'Câu này chưa nói số câu nên app hỏi trước. Gõ số rồi Enter, hoặc Huỷ để viết lại câu hỏi.'
      });
      if (answer === null || answer === undefined) return;
      const number = Number(String(answer).trim());
      if (!Number.isFinite(number) || number < 1) {
        toast('Số câu hỏi phải là một số từ 1 đến 30 — chưa gửi gì.');
        return;
      }
      lessonChatUi.questionCount = clampQuestionCountUi(number);
    }
    lessonChatUi.countTouched = true;
  }
  const statedCount = typeof lessonChatStatedCount === 'function' ? lessonChatStatedCount(question) : null;
  const requestId = lessonChatRequestId();
  lessonChatUi.sending = true;
  lessonChatUi.requestId = requestId;
  lessonChatUi.stage = 'retrieve';
  lessonChatUi.error = '';
  lessonChatUi.pendingQuestion = question;
  lessonChatUi.pinned = true;
  /* #413 — ô gõ TRỐNG NGAY khi gửi, không đợi lượt trả lời xong. Trước đây câu chỉ được xoá trong `finally`
     (sau khi IPC trả về, có khi vài phút trên máy chỉ có CPU), nên giáo viên bấm Gửi xong vẫn thấy nguyên câu
     vừa viết và tưởng nút không ăn. Xoá ở đây cũng là thứ cho họ gõ câu kế tiếp ngay. */
  lessonChatUi.draft = '';
  render();
  try {
    const turn = await desktop.call('sendLessonChat', {
      chatId: lessonChatUi.chatId || '',
      documentIds: lessonChatUi.docIds.slice(),
      question,
      providerId: lessonChatUi.providerId || '',
      requestId,
      mode: lessonChatUi.mode,
      /* #413 — số câu GỬI ĐI: câu nói ra số nào thì số ấy thắng; không nói thì số đã chọn; chưa chọn gì thì 0
         ("chưa chọn"), để main không tự lấy 5 sau lưng giáo viên. */
      questionCount: statedCount !== null
        ? statedCount
        : (lessonChatUi.countTouched ? clampQuestionCountUi(lessonChatUi.questionCount) : 0)
    });
    lessonChatUi.chat = turn && turn.chat ? turn.chat : lessonChatUi.chat;
    lessonChatUi.chatId = (lessonChatUi.chat || {}).id || lessonChatUi.chatId;
    lessonChatUi.lastTurn = turn || null;
    if (turn && turn.intent === 'question_set') lessonChatUi.mode = 'question_set';
    await lessonChatRefreshChats();
  } catch (error) {
    const raw = String((error && error.message) || error || '').trim();
    // cùng hai bước bỏ đặc trưng mà wizardParseError và trang Cài đặt đã dùng:
    // giáo viên không cần đọc "Error invoking remote method" hay tên lớp lỗi.
    const message = raw
      .replace(/^Error invoking remote method '[^']*':\s*/, '')
      .replace(/^[A-Za-z]*Error:\s*/, '')
      .trim() || 'AI không trả lời được.';
    // main lưu cả lượt lỗi vào lịch sử, nên transcript phải được đọc lại.
    if (lessonChatUi.chatId) await lessonChatOpen(lessonChatUi.chatId);
    // lessonChatOpen xoá lỗi đang hiển thị. Với lỗi cấu hình (chưa có AI nào sẵn
    // sàng) main ném ra trước khi ghi lượt, nên lịch sử không có gì để hiện —
    // phải đặt lại thông báo sau khi đọc lịch sử, nếu không giáo viên bấm Gửi
    // mà không thấy gì xảy ra.
    lessonChatUi.error = message;
  } finally {
    /* #413 — không đụng vào `draft` ở đây nữa: câu đã được lấy ra khỏi ô ngay lúc gửi, nên bất cứ thứ gì
       đang nằm trong ô bây giờ là câu giáo viên gõ trong lúc chờ (#187) — xoá nó là xoá công của họ. */
    lessonChatUi.sending = false;
    lessonChatUi.pendingQuestion = '';
    lessonChatUi.stage = '';
    lessonChatUi.requestId = '';
    lessonChatUi.focusComposer = true;
    render();
  }
}

/** Bộ câu hỏi mới nhất AI trả ra trong cuộc trò chuyện này. */
function lessonChatLatestSet() {
  const messages = lessonChatUi.chat && Array.isArray(lessonChatUi.chat.messages) ? lessonChatUi.chat.messages : [];
  for (let index = messages.length - 1; index >= 0; index -= 1) {
    const message = messages[index];
    if (message && message.role === 'assistant' && message.questionSet) return message;
  }
  return null;
}

/**
 * "Tạo trò chơi" từ bộ câu hỏi đã duyệt: mở trình tạo ở bước hoàn tất, với draft
 * chính là bộ câu hỏi vừa lưu trong lịch sử chat. `wizardAdoptQuestionSet` dựng project
 * nháp rồi đi qua đúng pipeline "không gọi model" mà một ngân hàng câu hỏi dán tay vẫn
 * dùng (#117) — nên định dạng câu hỏi không cần thêm hợp đồng trung gian nào.
 */
async function lessonChatOpenGame() {
  const message = lessonChatLatestSet();
  if (!message || !message.questionSet) {
    toast('Chưa có bộ câu hỏi nào để chuyển sang trò chơi.');
    return;
  }
  await wizardAdoptQuestionSet(message.questionSet, {
    documentIds: lessonChatUi.docIds.slice(),
    documentNames: lessonChatDocuments().map(document => document.name).filter(Boolean),
    chatId: lessonChatUi.chatId,
    chatTitle: (lessonChatUi.chat || {}).title || '',
    providerId: message.providerId || lessonChatUi.providerId
  });
}
