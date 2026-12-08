// @ts-nocheck -- renderer UI logic; workflow contracts are typed in src/shared/lesson-types.ts.
/** Wizard step 1 — import or paste the lesson material and store the source text. */

const WIZARD_MIN_CHARACTERS = 40;

function wizardHasText() {
  return String(wizardState.text || '').trim().length >= WIZARD_MIN_CHARACTERS;
}

function renderWizardInput() {
  const s = wizardState;
  const characters = String(s.text || '').trim().length;
  const meta = s.documentMeta;
  const ready = wizardHasText();
  const structureState = typeof wizardStructureState === 'function' ? wizardStructureState() : null;
  const tree = structureState ? structureState.tree : null;
  const treeCount = tree && tree.headingsFound ? Number(tree.headingsFound) : 0;
  const hasStructure = Boolean(tree && !tree.empty);
  const activeTab = s.inputTab === 'structure' || s.inputTab === 'content'
    ? s.inputTab
    : (ready ? 'structure' : 'content');
  // The panes are layout-only visibility (`display`), never `aria-hidden`:
  // keeping both panes in the accessibility tree means a screen reader, the
  // DOM checks and `wizardSyncStructureCheckboxes()` always find the tree.
  const tabButton = (id, label, badge, icon) => `<button type="button" role="tab" aria-selected="${activeTab === id ? 'true' : 'false'}" aria-controls="wizardTabPane-${id}" id="wizardTab-${id}" class="wizard-tab-btn flex items-center gap-2 py-2.5 px-4 font-bold text-[13px] border-b-2 rounded-t-lg transition-colors ${activeTab === id ? 'border-[#6366f1] text-[#4f46e5] dark:text-[#a5b4fc] bg-[#f8f7ff] dark:bg-[#1e2544]' : 'border-transparent text-[#4f5a6e] dark:text-[#94a3b8] hover:text-[#1e293b]'}" data-wizard-input-tab="${id}">
        ${icon ? `<span data-icon="${icon}" data-icon-size="14"></span>` : ''}
        <span>${label}</span>
        ${badge}
      </button>`;

  return `<section class="form-panel wizard-step-input-panel" data-wizard-step-body="input">
    <div class="flex items-center justify-between gap-3 mb-4 flex-wrap pb-3 border-b border-[#f1f5f9] dark:border-[#2a324b]">
      <div>
        <div class="flex items-center gap-2 mb-1">
          <span class="d-badge d-badge-primary d-badge-sm font-bold">BƯỚC 1 / 5</span>
          <h3 class="text-[17px] font-bold text-[#1e293b] dark:text-[#f1f5f9] m-0">Nhập nội dung bài học & giáo án</h3>
        </div>
        <p class="text-[12px] text-[#4f5a6e] dark:text-[#94a3b8] m-0 leading-relaxed">
          Tải tệp hoặc dán nội dung giáo án để bắt đầu.
        </p>
      </div>
      <span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#effaf5] border border-[#ddf4e8] text-[#0f7b5c] text-[12px] font-semibold dark:bg-[#132d24] dark:border-[#1e4a3b] dark:text-[#4ade80]">
        <span data-icon="lock" data-icon-size="12"></span> Bảo mật</span>
    </div>

    <!-- Khối 1: Tải lên tệp tài liệu -->
    <div class="wizard-import-card border-2 border-dashed border-[#cbd5e1] dark:border-[#334155] rounded-xl p-4 bg-[#f8fafc] dark:bg-[#151a30] transition hover:border-[#8b82ff] mb-4">
      ${meta || s.documentName ? `
        <div class="flex items-center justify-between gap-3 flex-wrap">
          <div class="flex items-center gap-3 min-w-0">
            <div class="w-10 h-10 rounded-lg bg-[#e0e7ff] text-[#4f46e5] dark:bg-[#283060] dark:text-[#a5b4fc] grid place-items-center shrink-0"><span data-icon="file-text" data-icon-size="20"></span></div>
            <div class="min-w-0">
              <div class="font-bold text-[13px] text-[#1e293b] dark:text-[#f8fafc] truncate" title="${escapeHtml(s.documentName)}">${escapeHtml(s.documentName)}</div>
              <div class="text-[12px] text-[#4f5a6e] dark:text-[#94a3b8] flex items-center gap-2 mt-0.5">
                <span class="font-semibold text-[#0f7b5c]">✓ Đã nạp thành công</span>
                <span>·</span>
                <span>${Number(meta?.characters || characters).toLocaleString('vi-VN')} ký tự</span>
                <span>·</span>
                <span class="uppercase font-semibold">${escapeHtml(meta?.ext || 'Tệp')}</span>
              </div>
            </div>
          </div>
          <button type="button" class="btn btn-secondary btn-small" data-wizard-action="import-file"${s.busy ? ' disabled' : ''}>
            <span data-icon="refresh-cw" data-icon-size="13"></span> Đổi tệp khác
          </button>
        </div>
      ` : `
        <div class="flex items-center justify-between gap-4 flex-wrap">
          <div class="flex items-center gap-3.5">
            <div class="w-11 h-11 rounded-xl bg-[#eef2ff] text-[#4f46e5] dark:bg-[#262c55] dark:text-[#a5b4fc] grid place-items-center text-[22px] shrink-0">
              <span data-icon="folder-open" data-icon-size="22"></span>
            </div>
            <div>
              <strong class="block text-[13px] text-[#1e293b] dark:text-[#f1f5f9]">Tải lên tệp giáo án</strong>
              <div class="flex items-center gap-1.5 mt-1 text-[12px] text-[#4f5a6e] dark:text-[#94a3b8] flex-wrap">
                <span>Hỗ trợ định dạng:</span>
                <span class="px-1.5 py-0.5 rounded bg-white dark:bg-[#1e2544] border border-[#e2e8f0] dark:border-[#334155] font-mono font-semibold text-[#475569] dark:text-[#cbd5e1]">DOCX</span>
                <span class="px-1.5 py-0.5 rounded bg-white dark:bg-[#1e2544] border border-[#e2e8f0] dark:border-[#334155] font-mono font-semibold text-[#475569] dark:text-[#cbd5e1]">PDF</span>
                <span class="px-1.5 py-0.5 rounded bg-white dark:bg-[#1e2544] border border-[#e2e8f0] dark:border-[#334155] font-mono font-semibold text-[#475569] dark:text-[#cbd5e1]">PPTX</span>
                <span class="px-1.5 py-0.5 rounded bg-white dark:bg-[#1e2544] border border-[#e2e8f0] dark:border-[#334155] font-mono font-semibold text-[#475569] dark:text-[#cbd5e1]">TXT / MD</span>
              </div>
            </div>
          </div>
          <button type="button" class="btn btn-primary" data-wizard-action="import-file"${s.busy ? ' disabled' : ''}>
            <span data-icon="upload" data-icon-size="13"></span> Chọn tệp giáo án
          </button>
        </div>
      `}
    </div>

    <!-- Tên tài liệu -->
    <div class="field mb-4">
      <label class="text-[12px] font-bold text-[#475569] dark:text-[#cbd5e1] mb-1 block">Tên bài học / tài liệu</label>
      <input id="wizardDocName" class="w-full px-3 py-2 border border-[#cbd5e1] dark:border-[#334155] rounded-lg bg-white dark:bg-[#1e2544] text-[#1e293b] dark:text-[#f8fafc] text-[13px] focus:outline-none focus:border-[#6366f1]" placeholder="Ví dụ: Bài 10 - Quang hợp ở thực vật" value="${escapeHtml(s.documentName || '')}"${s.busy ? ' disabled' : ''}>
    </div>

    <!-- Tab chọn giữa cấu trúc tài liệu và nội dung giáo án. -->
    <div class="wizard-tab-header flex items-center border-b border-[#e2e8f0] dark:border-[#2a324b] mb-4 gap-2" role="tablist">
      ${tabButton('structure', 'Cấu trúc tài liệu', hasStructure ? `<span data-wizard-tab-count class="px-1.5 py-0.5 rounded-full text-[12px] bg-[#eef2ff] text-[#4f46e5] dark:bg-[#283060] dark:text-[#a5b4fc]">${treeCount} mục</span>` : '', 'list')}
      ${tabButton('content', 'Nội dung giáo án', `<span data-wizard-tab-count class="px-1.5 py-0.5 rounded-full text-[12px] bg-[#f1f5f9] text-[#475569] dark:bg-[#1e2544] dark:text-[#cbd5e1]">${characters.toLocaleString('vi-VN')} ký tự</span>`, 'file-text')}
    </div>

    <!-- Tab 1 Pane: Cấu trúc tài liệu -->
    <div class="wizard-tab-pane ${activeTab === 'structure' ? '' : 'hidden'}" data-tab-pane="structure" role="tabpanel" aria-labelledby="wizardTab-structure" id="wizardTabPane-structure" data-active-pane="${activeTab === 'structure' ? 'true' : 'false'}">
      ${renderWizardStructureTabContent()}
    </div>

    <!-- Tab 2 Pane: Nội dung giáo án -->
    <div class="wizard-tab-pane ${activeTab === 'content' ? '' : 'hidden'}" data-tab-pane="content" role="tabpanel" aria-labelledby="wizardTab-content" id="wizardTabPane-content" data-active-pane="${activeTab === 'content' ? 'true' : 'false'}">
      <div class="field mb-4">
        <div class="flex items-center justify-between mb-1.5">
          <label class="text-[12px] font-bold text-[#475569] dark:text-[#cbd5e1]">Nội dung giáo án *</label>
          <button type="button" class="text-[12px] text-[#4f46e5] hover:underline bg-transparent border-0 cursor-pointer inline-flex items-center gap-[5px]" data-wizard-action="insert-sample"${s.busy ? ' disabled' : ''}><span data-icon="sparkles" data-icon-size="12"></span> Thử giáo án mẫu</button>
        </div>
        <textarea id="wizardDocText" rows="13" class="w-full p-3 border border-[#cbd5e1] dark:border-[#334155] rounded-xl bg-white dark:bg-[#1e2544] text-[#1e293b] dark:text-[#f8fafc] text-[13px] leading-relaxed focus:outline-none focus:border-[#6366f1] transition font-sans" placeholder="Dán nội dung bài học, mục tiêu cần đạt, kiến thức trọng tâm, câu hỏi hoặc ví dụ thực tế..."${s.busy ? ' disabled' : ''}>${escapeHtml(s.text || '')}</textarea>
        <div class="flex items-center justify-between mt-1.5 flex-wrap gap-2 text-[12px]">
          <div class="field-hint text-[#4f5a6e] dark:text-[#94a3b8]" id="wizardDocHint">
            ${ready ? `✓ ${characters.toLocaleString('vi-VN')} ký tự · Đủ điều kiện phân tích` : `Cần tối thiểu ${WIZARD_MIN_CHARACTERS} ký tự (${characters}/${WIZARD_MIN_CHARACTERS})`}
          </div>
          <div class="text-[12px] font-semibold ${ready ? 'text-[#0f7b5c]' : 'text-[#9c4808]'}">
            ${ready ? '● Sẵn sàng phân tích' : '○ Chưa đủ độ dài'}
          </div>
        </div>
      </div>
    </div>

    <!-- Nội dung gửi AI luôn nằm ngoài và bên dưới vùng tab. -->
    <div class="mt-4" data-wizard-ai-payload>
      ${wizardStructurePreviewPanel()}
    </div>

    <!-- Loại đầu vào (update_quy_trinh §2): chọn tay hoặc để hệ thống nhận diện bằng quy tắc.
         #414: khối này CHỈ hiện khi có nội dung và dạng nội dung đã xác định được (xem
         wizardInputKindPickerVisible). Host luôn có mặt để mẩu vá tại chỗ chèn nó vào khi vừa đủ điều kiện,
         mà không phải vẽ lại cả trang (vẽ lại sẽ rơi con trỏ khỏi ô văn bản). -->
    <div data-wizard-input-kind-host>${wizardInputKindPickerHtml(s)}</div>

    <!-- Actions Row -->
    <div class="publish-actions justify-between items-center w-full pt-3 border-t border-[#f1f5f9] dark:border-[#2a324b] gap-3 flex-wrap mt-4">
      <div class="field-hint" data-wizard-next-hint>${escapeHtml(wizardInputNextHint())}</div>
      <button class="btn btn-primary btn-large !py-2.5 !px-5 !text-[13px] !font-bold" id="wizardNextBtn" data-wizard-action="next"${ready && !s.busy && !wizardStructureScopeError() ? '' : ' disabled'}>
        ${s.busy === 'save' ? '⏳ Đang lưu giáo án…' : wizardInputNextLabel()}
      </button>
    </div>
  </section>`;
}

/**
 * Teacher-facing label for a detected input kind. Duplicated from
 * `services/input/input-classifier.ts` because the renderer is a classic script and cannot
 * import a module; `tests/unit/input-classifier.test.ts` pins the same strings.
 */
function wizardInputKindLabel(kind) {
  if (kind === 'questions') return 'Danh sách câu hỏi';
  if (kind === 'outline') return 'Dàn ý / khung sườn';
  if (kind === 'lesson') return 'Giáo án / tài liệu';
  return 'Chưa xác định';
}

/**
 * Step-1 input-type picker + the classifier's verdict.
 *
 * update_quy_trinh §2: the teacher may choose the input type; auto-detection only
 * helps, and the verdict is always shown so a wrong guess is one click away from
 * being fixed. §4.1: a complete question bank gets an informational notice, not a
 * confirmation dialog.
 */
/**
 * #414 — khi nào khối "Loại nội dung" đáng có mặt.
 *
 * Ba điều kiện, và mỗi điều kiện là một câu hỏi giáo viên KHÔNG cần trả lời:
 *   1. **Trang tạo từ giáo án** (`documentId`): nội dung đã là một giáo án có sẵn — hỏi lại "đây là loại nội
 *      dung gì" là hỏi lại điều app vừa đọc từ kho.
 *   2. **Chưa có nội dung**: bốn lựa chọn cho một ô trống chỉ là bốn câu đố; khối hiện ra khi giáo viên bắt
 *      đầu dán hoặc gõ.
 *   3. **Dạng nội dung chưa xác định** (`ambiguous`, hoặc chưa phân loại xong): lúc đó chưa có "dạng đúng" nào
 *      để nói, và bốn nút sẽ mời giáo viên tự phân loại thay app.
 * Có nội dung + phân loại xong ⇒ khối hiện, kèm câu "Tự động nhận diện: …" như trước.
 */
function wizardInputKindPickerVisible(s) {
  if (!s) return false;
  if (s.documentId) return false;
  if (!String(s.text || '').trim()) return false;
  const kind = s.inputClassification ? s.inputClassification.kind : null;
  return kind === 'lesson' || kind === 'outline' || kind === 'questions';
}

function wizardInputKindPickerHtml(s) {
  if (!wizardInputKindPickerVisible(s)) return '';
  const choice = s.inputKind || 'auto';
  const detected = s.inputClassification;
  // Shown kind can be `outline`/`ambiguous`; the *path* stays two-valued.
  const shownKind = typeof wizardDetectedKind === 'function' ? wizardDetectedKind() : (detected ? detected.kind : null);
  const kind = wizardResolveInputKind();
  const questionCount = (s.importedQuestions || []).length;
  const issueCount = (s.importIssues || []).length;
  const option = (value, label, hint) => `<button type="button" role="radio" aria-checked="${choice === value ? 'true' : 'false'}" class="flex-1 min-w-[150px] text-left px-3 py-2 rounded-xl border transition ${choice === value ? 'border-[#6366f1] bg-[#f5f3ff] dark:bg-[#262c55] text-[#4338ca] dark:text-[#c7d2fe]' : 'border-[#e2e8f0] dark:border-[#334155] bg-white dark:bg-[#1e2544] text-[#475569] dark:text-[#cbd5e1] hover:border-[#a5b4fc]'}" data-wizard-input-kind="${value}"${s.busy ? ' disabled' : ''}>
      <div class="font-bold text-[12px]">${label}</div>
      <div class="text-[12px] opacity-80 mt-0.5 leading-snug">${hint}</div>
    </button>`;
  const verdict = !detected
    ? ''
    : `<div class="mt-2 text-[12px] leading-relaxed flex items-center gap-1.5 flex-wrap">
        <span class="font-semibold text-[#4f5a6e] dark:text-[#94a3b8]">Tự động nhận diện:</span>
        <span class="px-1.5 py-0.5 rounded bg-[#eef2ff] dark:bg-[#262c55] font-bold text-[#4f46e5] dark:text-[#a5b4fc]">${escapeHtml(wizardInputKindLabel(shownKind))}</span>
        ${choice === 'auto' ? '' : '<span class="text-[#9c4808] font-semibold">(Đang dùng lựa chọn của bạn)</span>'}
        ${detected.reasons && detected.reasons.length ? `<span class="text-[#4f5a6e] dark:text-[#94a3b8]">· ${escapeHtml(detected.reasons.slice(0, 3).join(' · '))}</span>` : ''}
        ${wizardSemanticNote(s)}
      </div>`;
  // update_quy_trinh_2 §7: an outline is usable but thin, so say so instead of
  // silently treating it as a finished lesson.
  const outlineNote = shownKind !== 'outline'
    ? ''
    : `<div class="mt-2 text-[12px] px-2.5 py-2 rounded-lg bg-[#fff8e6] border border-[#f6e3b4] text-[#7a5b00] dark:bg-[#2d2614] dark:border-[#4a3d1a] dark:text-[#fbbf24] leading-relaxed">
        Tài liệu là <b>dàn ý</b>, chưa đủ chi tiết. Có thể dùng nội dung hiện có hoặc để AI phát triển thêm khi tạo trò chơi.
      </div>`;
  // #116: also shown when the parser recognized questions but the classifier settled
  // on another kind, so the teacher is never left without the two choices.
  const recognized = kind === 'questions'
    || (typeof wizardHasRecognizedQuestions === 'function' && wizardHasRecognizedQuestions());
  const questionsNote = recognized ? wizardQuestionBankNote(s, questionCount, issueCount) : '';
  return `<div class="mb-4 rounded-xl border border-[#e2e8f0] dark:border-[#334155] p-3" data-wizard-input-kind-picker>
    <div class="flex items-center gap-2 mb-2 flex-wrap">
      <span class="text-[12px] font-bold text-[#475569] dark:text-[#cbd5e1]">Loại nội dung</span>
    </div>
    <div class="flex gap-2 flex-wrap" role="radiogroup" aria-label="Loại nội dung đầu vào">
      ${option('auto', 'Tự phát hiện', 'Hệ thống đoán theo cấu trúc văn bản; bạn đổi được bất cứ lúc nào.')}
      ${option('lesson', 'Giáo án / tài liệu', 'Phân tích kiến thức bằng AI rồi mới tạo trò chơi.')}
      ${option('outline', 'Dàn ý / khung sườn', 'Mới có tiêu đề các phần; có thể dùng hoặc để AI phát triển thêm.')}
      ${option('questions', 'Danh sách câu hỏi', 'Dùng câu hỏi có sẵn, bỏ qua bước phân tích giáo án.')}
    </div>
    ${verdict}
    ${outlineNote}
    ${questionsNote}
  </div>`;
}

/**
 * What the app found in the text, and the two explicit choices (#115, plan §2.4a).
 *
 * The counts come from the parser's own statuses so they cannot disagree with the
 * list the teacher will see: "N câu · M cần xem lại · K không tương thích". The
 * buttons are two real choices — nothing is decided silently on the teacher's behalf.
 */
function wizardQuestionBankNote(s, questionCount, issueCount) {
  const parsed = Array.isArray(s.parsedQuestions) ? s.parsedQuestions : [];
  const needsReview = parsed.filter(item => item.status === 'needs-review').length;
  const incompatible = parsed.filter(item => item.status === 'incompatible').length;
  const total = parsed.length || questionCount;
  const recommended = typeof wizardRecommendedGame === 'function' ? wizardRecommendedGame() : null;
  const recommendedLabel = recommended ? wizardGameMeta(recommended).label : '';
  const counts = [`${total} câu`];
  if (needsReview) counts.push(`${needsReview} cần xem lại`);
  if (incompatible) counts.push(`${incompatible} không tương thích`);
  const busy = s.busy ? ' disabled' : '';
  return `<div class="mt-2 text-[12px] px-2.5 py-2 rounded-lg bg-[#effaf5] border border-[#ddf4e8] text-[#166534] dark:bg-[#132d24] dark:border-[#1e4a3b] dark:text-[#86efac] leading-relaxed" data-question-bank-summary>
        Tài liệu có vẻ là <b>ngân hàng câu hỏi</b> (${counts.join(' · ')}).${recommendedLabel ? ` Đề xuất: <b>${escapeHtml(recommendedLabel)}</b>.` : ''}
        ${issueCount ? `<br><span class="text-[#b45309] dark:text-[#fbbf24]">Còn ${issueCount} dòng cần bổ sung — giáo viên sửa được sau.</span>` : ''}
        <br>Câu hỏi, đáp án và lời giải được giữ nguyên, chỉ chuẩn hóa định dạng. <b>Không cần phân tích giáo án.</b>
        <div class="mt-2 flex flex-col gap-1.5">
          <button type="button" class="text-left px-2 py-1.5 rounded-lg border border-[#bbf7d0] bg-white text-[#166534] font-semibold hover:border-[#4ade80] disabled:opacity-60" data-wizard-action="bank-create-now"${busy}>
            [A] Tạo trò chơi ngay — dùng lại câu hỏi, không phân tích AI
          </button>
          <button type="button" class="text-left px-2 py-1.5 rounded-lg border border-[#e2e8f0] bg-white text-[#334155] font-semibold hover:border-[#a5b4fc] disabled:opacity-60" data-wizard-action="bank-analyze"${busy}>
            [B] Phân tích &amp; thêm câu hỏi — dùng AI hiện có, giữ câu gốc
          </button>
        </div>
      </div>`;
}

/**
 * One short line saying how the verdict was reached (update_quy_trinh_2 §2/§7).
 * Never claims the semantic layer ran when it did not.
 */
function wizardSemanticNote(s) {
  const semantic = s.inputSemantic;
  const note = s.inputSemanticNote;
  if (!semantic || semantic === 'skipped') return '';
  if (semantic === 'unavailable') {
    return '<span class="text-[#5a6478]">(phân loại bằng quy tắc — chưa có bộ đọc hiểu trên máy)</span>';
  }
  if (!note) return '';
  return `<span class="text-[#0f766e] dark:text-[#5eead4]">${escapeHtml(note)}</span>`;
}

/** Patches the tab counters in place (typing must not re-render the page). */
function wizardSyncStepInputStats() {
  const characters = String(wizardState.text || '').trim().length;
  const contentCount = document.querySelector('[data-wizard-input-tab="content"] [data-wizard-tab-count]');
  if (contentCount) contentCount.textContent = `${characters.toLocaleString('vi-VN')} ký tự`;
  const structureCount = document.querySelector('[data-wizard-input-tab="structure"] [data-wizard-tab-count]');
  if (structureCount) {
    const structureState = typeof wizardStructureState === 'function' ? wizardStructureState() : null;
    const tree = structureState ? structureState.tree : null;
    const hasStructure = Boolean(tree && !tree.empty);
    structureCount.textContent = hasStructure ? `${Number(tree.headingsFound || 0)} mục` : '';
    structureCount.classList.toggle('hidden', !hasStructure);
  }
}

function renderWizardStructureTabContent() {
  const characters = String(wizardState.text || '').trim().length;
  if (characters < WIZARD_MIN_CHARACTERS) {
    return `<div class="p-8 text-center border-2 border-dashed border-[#e2e8f0] dark:border-[#2a324b] rounded-xl bg-[#f8fafc] dark:bg-[#151a30] my-2">
      <span class="mb-2 block text-[#5f6a7d]"><span data-icon="list" data-icon-size="32"></span></span>
      <strong class="block text-[14px] text-[#1e293b] dark:text-[#f8fafc] mb-1">Chưa có cấu trúc tài liệu</strong>
      <p class="text-[12px] text-[#4f5a6e] dark:text-[#94a3b8] max-w-[440px] mx-auto mb-4 leading-relaxed">
        Hãy tải lên tệp giáo án hoặc dán nội dung văn bản ở tab "Nội dung giáo án". Hệ thống sẽ tự động bóc tách các chương, mục để bạn lựa chọn trọng tâm bài giảng.
      </p>
      <button type="button" class="btn btn-secondary btn-small" data-wizard-input-tab="content">
        Chuyển sang tab Nội dung giáo án <span data-icon="arrow-right" data-icon-size="13"></span>
      </button>
    </div>`;
  }
  const treeState = typeof wizardStructureState === 'function' ? wizardStructureState() : null;
  const beforeFirstScan = treeState && !treeState.tree && !treeState.loading && !treeState.error;
  if (beforeFirstScan && typeof wizardStructureSchedule === 'function') {
    // The debounced analyzer has not run yet (the teacher pasted, typed, or the
    // page was opened on an existing draft). Without this the pane stayed blank
    // until the next keystroke — it looked stuck right after switching tabs.
    wizardStructureSchedule(0);
    return `<div class="p-6 text-center border border-[#e2e8f0] dark:border-[#2a324b] rounded-xl bg-[#f8fafc] dark:bg-[#151a30] my-2">
      <strong class="block text-[13px] text-[#1e293b] dark:text-[#f8fafc] mb-1">Đang đọc cấu trúc tài liệu…</strong>
      <p class="text-[12px] text-[#4f5a6e] dark:text-[#94a3b8] m-0">Tách chương/mục bằng quy tắc cục bộ — không gọi AI.</p>
    </div>`;
  }
  return typeof renderWizardStructureTree === 'function' ? renderWizardStructureTree() : '';
}

function wizardInputInsertSample() {
  wizardState.documentName = 'Bai-10-Quang-hop-o-thuc-vat.txt';
  wizardState.documentMeta = null;
  wizardState.documentId = null;
  wizardState.text = `BÀI 10: QUANG HỢP Ở THỰC VẬT

I. Khái niệm và vai trò của quang hợp
1. Khái niệm quang hợp
Quang hợp ở thực vật là quá trình lục lạp hấp thụ và sử dụng năng lượng ánh sáng để chuyển hóa CO2 và H2O thành hợp chất hữu cơ (C6H12O6), đồng thời giải phóng O2.
Phương trình tổng quát: 6CO2 + 12H2O --(ánh sáng, diệp lục)--> C6H12O6 + 6O2 + 6H2O.

2. Vai trò của quang hợp
- Cung cấp nguồn chất hữu cơ làm thức ăn cho sinh vật dị dưỡng.
- Cung cấp năng lượng cho mọi hoạt động sống của sinh giới qua chuỗi thức ăn.
- Cung cấp O2 cho hô hấp của sinh vật và tạo tầng ozone bảo vệ Trái Đất.
- Hấp thụ CO2 giúp điều hòa khí hậu toàn cầu.

II. Hệ sắc tố quang hợp
1. Các loại sắc tố
Hệ sắc tố quang hợp gồm 2 nhóm chính:
- Diệp lục (chlorophyll): Diệp lục a tham gia trực tiếp chuyển hóa năng lượng ánh sáng, diệp lục b hấp thụ và truyền năng lượng cho diệp lục a. Diệp lục tạo nên màu xanh lục của lá.
- Carotenoid (sắc tố vàng, cam, đỏ): Gồm carotene và xanthophyll. Carotenoid hấp thụ ánh sáng và truyền năng lượng cho diệp lục, đồng thời bảo vệ diệp lục khỏi bị phân hủy khi cường độ ánh sáng quá mạnh.

2. Sự phân bố và vai trò của lá cây đối với quang hợp
Lá cây là cơ quan quang hợp chính. Diện tích bề mặt lá rộng giúp thu nhận nhiều ánh sáng. Khí khổng phân bố nhiều ở biểu bì dưới giúp trao đổi khí CO2 và O2 thuận lợi.

III. Các giai đoạn của quá trình quang hợp
1. Pha sáng
Xảy ra tại màng thylakoid của lục lạp. Cần có ánh sáng mặt trời để quang phân ly nước và tổng hợp ATP, NADPH, giải phóng O2.
2. Pha tối (chu trình Calvin)
Xảy ra tại chất nền (stroma) của lục lạp. Sử dụng CO2 cùng ATP và NADPH từ pha sáng để tổng hợp glucose (C6H12O6). Không cần ánh sáng trực tiếp nhưng phụ thuộc vào sản phẩm của pha sáng.`;
  wizardClearMessages();
  if (typeof wizardResetStructure === 'function') {
    wizardResetStructure({ rebuild: true });
  }
  wizardState.inputTab = 'content';
  render();
}

/** Small status strip about the local AI runtime, reused by the analyze step. */
/**
 * The one forward button of step 1 (DECISIONS #132 §D14). It always says "Tiếp tục";
 * the branch (reuse a question bank, or analyse a lesson) is explained next to it,
 * because a button label is not the place to teach two different flows.
 */
function wizardInputNextLabel() {
  return 'Tiếp tục <span data-icon="arrow-right" data-icon-size="13"></span>';
}

/** Said under the button, not inside it: which path "Tiếp tục" will take. */
function wizardInputNextHint() {
  if (wizardResolveInputKind() === 'questions') return 'Dùng các câu hỏi có sẵn — không chạy AI.';
  return 'Tiếp tục để phân tích giáo án bằng AI.';
}
function wizardAiReadinessHint() {
  // #132: this strip is about the local runtime only. A teacher using a cloud
  // provider does not need it (and must not be told their model is missing).
  if ((state.settings.ai || {}).provider !== 'local') return '';
  const machine = state.localAiMachine || {};
  const models = state.localAiModels || [];
  const selectedId = state.settings.ai && state.settings.ai.localModelId;
  const model = models.find(item => item.id === selectedId) || models[0];
  const running = machine.runtimeState === 'READY';
  const modelReady = Boolean(model && model.installed);
  const tone = running
    ? 'border-[#ddf4e8] bg-[#effaf5] dark:bg-[#132d24] dark:border-[#1e4a3b]'
    : 'border-[#f2e3c8] bg-[#fdf7ec] dark:bg-[#2d2413] dark:border-[#4a3b1e]';
  const title = running ? 'AI local đang chạy' : 'AI local chưa chạy';
  const detail = running
    ? `Model ${escapeHtml((model && (model.friendlyName || model.displayName)) || 'đang dùng')} sẵn sàng phân tích.`
    : modelReady
      ? 'Model đã tải. Hãy mở cửa sổ AI local và nhấn “Bắt đầu chạy”.'
      : 'Chưa có model. Hãy mở cửa sổ AI local để tải model Qwen trước khi phân tích.';
  return `<div class="flex gap-[12px] items-center border rounded-xl p-3 mb-4 ${tone}" id="wizardAiStatus" data-ai-running="${running ? 'true' : 'false'}">
    <span class="shrink-0" data-icon="${running ? 'circle-check' : 'circle-alert'}" data-icon-size="18"></span>
    <div class="min-w-0 flex-1">
      <strong class="text-[12px] block text-[#1e293b] dark:text-[#f8fafc]">${escapeHtml(title)}</strong>
      <small class="block text-[12px] text-[#4f5a6e] dark:text-[#94a3b8] mt-0.5 leading-snug">${detail}</small>
    </div>
    <button type="button" class="btn btn-secondary btn-small shrink-0" data-wizard-action="open-ai">Mở AI local</button>
  </div>`;
}

async function wizardInputImportFile() {
  try {
    const document = await desktop.call('importDocument');
    if (!document) return; // dialog cancelled
    wizardState.text = document.text || '';
    wizardState.documentName = document.name || 'giao-an.txt';
    wizardState.documentMeta = {
      characters: document.characters || String(document.text || '').length,
      ext: (document.name || '').split('.').pop() || 'txt',
      sizeBytes: document.sizeBytes || 0
    };
    wizardState.documentId = null; // re-save on advance so the new text is stored
    wizardClearMessages();
    if (!wizardHasText()) wizardSetError(new Error('Tệp không có nội dung văn bản đọc được. Hãy dùng tệp khác hoặc dán nội dung thủ công.'));
    else wizardSetNotice(`Đã trích xuất ${wizardState.documentMeta.characters.toLocaleString('vi-VN')} ký tự từ “${wizardState.documentName}”.`);
    // A new document invalidates the reviewed scope: the tree is rebuilt locally.
    wizardResetStructure({ rebuild: true });
    wizardState.inputTab = 'structure';
  } catch (error) {
    wizardSetError(error);
  }
  render();
}

/**
 * Step 1's primary action. When the text is a recognised question bank the teacher
 * gets two explicit choices (#115, plan §2.4a) instead of one "use the questions"
 * button — the bank is recognised, but deciding what to do with it is theirs:
 *
 *   A. "Tạo trò chơi ngay"          — reuse the questions, no AI at all.
 *   B. "Phân tích & thêm câu hỏi"   — run the normal pipeline, keep the bank too.
 *
 * Nothing is chosen silently: the business path is the default continuation, while
 * the options are rendered right above the button.
 */
async function wizardInputNext() {
  if (!wizardHasText()) {
    wizardSetError(new Error(`Hãy nhập hoặc chọn giáo án có tối thiểu ${WIZARD_MIN_CHARACTERS} ký tự.`));
    render();
    return;
  }
  // #116: one question, or a bank the classifier was not sure about, is still a bank —
  // the parser reads it (after cleaning symbols) and the recognized questions are
  // reused without a model. Without this the wizard fell through to the lesson path
  // and reported "Chưa chọn phần nào trong cấu trúc tài liệu" for a question bank.
  if (wizardResolveInputKind() !== 'questions' && wizardHasRecognizedQuestions()) {
    if (typeof wizardRecommendedGame === 'function' && wizardRecommendedGame()) {
      wizardState.selectedGameType = wizardRecommendedGame();
      wizardState.importedMode = true;
      wizardState.draftOrigin = 'source';
      wizardState.step = 'recommend';
      wizardClearMessages();
      render();
      return;
    }
    await wizardUseImportedQuestions(wizardRecommendedGame() || 'arena');
    return;
  }
  if (wizardResolveInputKind() === 'questions') {
    // Choosing "Tiếp tục" on a bank keeps the least surprising behaviour: reuse the
    // questions without a model run (branch A). The teacher can still pick B above.
    // The recommended genre is preselected, so step 3 can show the choice straight
    // away; nothing is saved or converted until the teacher confirms there.
    if (typeof wizardRecommendedGame === 'function' && wizardRecommendedGame()) {
      wizardState.selectedGameType = wizardRecommendedGame();
      wizardState.importedMode = true;
      wizardState.draftOrigin = 'source';
      wizardState.step = 'recommend';
      wizardClearMessages();
      render();
      return;
    }
    await wizardUseImportedQuestions(wizardRecommendedGame() || 'arena');
    return;
  }
  await wizardInputNextLesson();
}

/** The lesson path: store the text, then move to the analysis step (model runs there). */
async function wizardInputNextLesson() {
  if (!wizardHasText()) {
    wizardSetError(new Error(`Hãy nhập hoặc chọn giáo án có tối thiểu ${WIZARD_MIN_CHARACTERS} ký tự.`));
    render();
    return;
  }
  const scopeError = wizardStructureScopeError();
  if (scopeError) {
    wizardSetError(new Error(scopeError));
    render();
    return;
  }
  if (wizardState.busy) return;
  wizardState.busy = 'save';
  wizardClearMessages();
  render();
  try {
    const name = (wizardState.documentName || '').trim() || `giao-an-${Date.now()}.txt`;
    const document = await desktop.call('saveLessonDocument', {
      documentId: wizardState.documentId || undefined,
      name,
      ext: (name.split('.').pop() || 'txt').toLowerCase(),
      sizeBytes: (wizardState.documentMeta && wizardState.documentMeta.sizeBytes) || undefined,
      text: wizardState.text,
      characters: String(wizardState.text).length
    });
    wizardState.documentId = document.id;
    wizardState.documentName = document.name;
    wizardState.documentMeta = { characters: document.characters, ext: document.ext, sizeBytes: document.sizeBytes };
    wizardState.step = 'analyze';
    await wizardSaveProject('analyze');
    wizardState.busy = '';
    wizardSetNotice('Đã lưu giáo án và tạo dự án. Bước tiếp theo: phân tích bằng AI.');
  } catch (error) {
    wizardState.busy = '';
    wizardSetError(error);
  }
  render();
}
