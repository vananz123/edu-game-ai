// @ts-nocheck -- renderer classic script; dùng các global của sibling (escapeHtml, render, …).
//
// #385 — hai trang của "Bài học trò chơi":
//   • `lesson-games` — danh sách bài học (mục riêng trên sidebar, KHÔNG gộp vào Thư viện trò chơi);
//   • `lesson-game`  — mục lục của MỘT bài học: thông tin, các chặng, trạng thái, nút chạy.
//
// Mục lục là giao diện trung tâm chứ không phải trang trí: mỗi chặng có nút thật, chạy được ngay,
// kể cả chặng cuối khi chưa chơi chặng nào trước đó (yêu cầu §6).

function lessonStagesOf(lesson) {
  return lesson && Array.isArray(lesson.stages) ? lesson.stages : [];
}

function lessonStageStatusOf(open, stageId) {
  const stages = open && open.progress && open.progress.stages ? open.progress.stages : {};
  const entry = stages[stageId];
  return entry && entry.status ? entry.status : 'not_started';
}

function lessonStatusChipHtml(status) {
  const label = LESSON_STAGE_STATUS_LABELS[status] || LESSON_STAGE_STATUS_LABELS.not_started;
  return `<span class="lesson-stage-status is-${status}">${escapeHtml(label)}</span>`;
}

/** Nút của một chặng: chưa chơi ⇒ "Bắt đầu", đang chơi ⇒ "Tiếp tục", xong ⇒ "Chơi lại". */
function lessonStageActionHtml(stage, status) {
  const label = status === 'completed' ? '↻ Chơi lại' : status === 'playing' || status === 'interrupted' ? '▶ Tiếp tục' : '▶ Bắt đầu';
  return `<button class="btn ${status === 'completed' ? 'btn-secondary' : 'btn-primary'} btn-small" data-lesson-stage="${escapeHtml(stage.id)}">${label}</button>`;
}

function lessonGameCardHtml(summary) {
  const meta = [summary.subject, summary.grade ? 'Lớp ' + summary.grade : ''].filter(Boolean).join(' · ');
  const done = summary.completedStages || 0;
  return `<article class="lesson-game-card" data-lesson-card="${escapeHtml(summary.id)}">
    <div class="lesson-game-card-top">
      <h3>${escapeHtml(summary.title)}</h3>
      ${meta ? `<div class="lesson-game-card-meta">${escapeHtml(meta)}</div>` : ''}
    </div>
    <div class="lesson-game-card-stats">
      <span><strong>${summary.stageCount}</strong> chặng</span>
      <span><strong>${summary.totalMinutes}</strong> phút</span>
      <span>${done}/${summary.stageCount} đã xong</span>
    </div>
    <div class="lesson-game-card-actions">
      <button class="btn btn-primary btn-small" data-lesson-open="${escapeHtml(summary.id)}">Mở bài học</button>
      <button class="btn btn-secondary btn-small" data-lesson-delete="${escapeHtml(summary.id)}" data-lesson-title="${escapeHtml(summary.title)}">Xoá</button>
    </div>
  </article>`;
}

function renderLessonGames() {
  const lessons = lessonGamesState.lessons;
  const loading = lessonGamesState.loading && !lessons.length;
  const plans = Array.isArray(state.lessonLibrary) ? state.lessonLibrary : [];
  const options = plans
    .map((plan) => `<option value="${escapeHtml(plan.id)}">${escapeHtml(plan.name || 'Giáo án không tên')}</option>`)
    .join('');
  const createPanel = `<div class="panel lesson-game-create">
    <div class="section-head"><h3>Tạo bài học từ giáo án</h3><span class="small">Chia giáo án thành nhiều chặng, mỗi chặng một trò có sẵn</span></div>
    <div class="lesson-game-create-row">
      <label class="field lesson-game-create-select"><span>Giáo án đã lưu</span>
        <select id="lessonGamePlanSelect">${plans.length ? options : '<option value="">Chưa có giáo án nào</option>'}</select>
      </label>
      <button class="btn btn-primary btn-small" id="lessonGameFromPlanBtn"${plans.length ? '' : ' disabled'}>Tạo từ giáo án này</button>
      <button class="btn btn-secondary btn-small" id="lessonGameFromAiBtn" title="AI soạn câu hỏi, app dựng trò chơi; cần đăng nhập và dùng lượt tạo của kỳ">✨ Tạo bằng AI</button>
    </div>
    <p class="field-hint" id="lessonGameAiUsage" data-lesson-ai-usage></p>
    <details class="lesson-game-create-paste">
      <summary>Hoặc dán thẳng nội dung bài học</summary>
      <div class="lesson-game-create-row">
        <label class="field"><span>Tên bài học</span><input id="lessonGamePasteTitle" placeholder="Ví dụ: Quang hợp ở thực vật"></label>
      </div>
      <textarea id="lessonGamePasteText" rows="6" placeholder="Dán nội dung bài học (mỗi đoạn một dòng hoặc theo tiêu đề mục)…"></textarea>
      <button class="btn btn-secondary btn-small" id="lessonGameFromTextBtn">Tạo bài học từ nội dung dán</button>
    </details>
    <p class="field-hint">“Tạo từ giáo án này” và “Tạo bài học từ nội dung dán” chạy <strong>offline</strong>: câu hỏi được bóc từ chính câu văn của giáo án. “✨ Tạo bằng AI” soạn câu hỏi từ nội dung đang chọn (giáo án đã lưu, hoặc phần dán nếu có) — cần đăng nhập và dùng lượt tạo của kỳ; app dựng trò chơi từ câu hỏi đó, và giáo viên vẫn kiểm lại từng chặng trước khi lưu.</p>
  </div>`;
  let listHtml = '';
  if (loading) listHtml = '<div class="lib-empty">Đang tải danh sách bài học…</div>';
  else if (lessonGamesState.error) listHtml = `<div class="lib-empty lib-empty-dashed"><h3>Chưa đọc được bài học</h3><p>${escapeHtml(lessonGamesState.error)}</p></div>`;
  else if (!lessons.length) {
    listHtml = `<div class="lib-empty lib-empty-dashed"><div class="lib-empty-icon"><span data-icon="layers" data-icon-size="26"></span></div>
      <h3>Chưa có bài học trò chơi nào</h3>
      <p>Một bài học gồm nhiều chặng, mỗi chặng là một trò chơi có sẵn. Giáo viên chạy chặng nào cũng được, không phải theo thứ tự.</p></div>`;
  } else {
    listHtml = `<div class="lesson-game-grid">${lessons.map(lessonGameCardHtml).join('')}</div>`;
  }
  return `<section class="panel lesson-games-page">
    <div class="section-head"><h3>Bài học trò chơi</h3><span class="small">${lessons.length} bài học đã lưu</span></div>
    ${createPanel}
    ${listHtml}
  </section>`;
}

/**
 * #388 — câu cạnh nút "Chạy cả bài". Nó nói ĐÚNG việc nút làm, theo trạng thái hiện tại: bật thì
 * "đang chạy tới chặng x/y · hết mỗi chặng tự sang chặng kế", tắt thì "từ chặng 1 đến chặng cuối".
 * Có chặng đã xong thì nói thêm là chạy cả bài vẫn bắt đầu lại từ chặng 1 — không lặng lẽ bỏ qua.
 */
function lessonAutoRunNote(lesson, stageCount, done) {
  if (lessonGamesState.autoRun) {
    const position = lessonGameStagePosition(lesson, lessonGamesState.running ? lessonGamesState.running.stageId : '');
    // Chưa chạy chặng nào (đang ở mục lục) thì nói chặng 1 — vẫn kèm tổng số, không nói nửa câu.
    const at = 'chặng ' + (position.position || 1) + '/' + stageCount;
    // Không chép ký hiệu của nút vào câu chữ: nút "■ Dừng" đã ở ngay bên phải, câu chỉ cần gọi tên nó.
    return 'Đang chạy liên tục · ' + at + '. Hết mỗi chặng tự sang chặng kế; bấm “Dừng” để quay lại tự chọn.';
  }
  if (done > 0) return 'Chạy một mạch từ chặng 1 (kể cả ' + done + ' chặng đã xong) đến chặng ' + stageCount + ', tự sang chặng kế khi hết mỗi chặng.';
  return 'Chạy một mạch từ chặng 1 đến chặng ' + stageCount + ', tự sang chặng kế khi hết mỗi chặng.';
}

function renderLessonGamePage() {
  if (lessonGamesState.editing) return renderLessonGameEditor();
  const open = lessonGamesState.open;
  if (!open || !open.lesson) {
    return `<section class="panel"><div class="section-head"><h3>Chưa mở bài học</h3></div>
      <div class="lib-empty lib-empty-dashed"><p>Hãy mở một bài học từ danh sách.</p>
      <button class="btn btn-primary btn-small" data-page="lesson-games">Về danh sách bài học</button></div></section>`;
  }
  const lesson = open.lesson;
  const stages = lessonStagesOf(lesson);
  const done = stages.filter((stage) => lessonStageStatusOf(open, stage.id) === 'completed').length;
  const objectives = (lesson.objectives || []).map((text) => `<li>${escapeHtml(text)}</li>`).join('');
  const stageRows = stages.map((stage, index) => {
    const status = lessonStageStatusOf(open, stage.id);
    const progress = open.progress && open.progress.stages ? open.progress.stages[stage.id] : null;
    const score = progress && Number.isFinite(Number(progress.lastPoints))
      ? `<span class="lesson-stage-score">${progress.lastPoints}${Number.isFinite(Number(progress.lastMaxPoints)) ? '/' + progress.lastMaxPoints : ''} điểm</span>`
      : '';
    return `<li class="lesson-stage" data-lesson-stage-row="${escapeHtml(stage.id)}">
      <div class="lesson-stage-order">${index + 1}</div>
      <div class="lesson-stage-body">
        <div class="lesson-stage-title">${escapeHtml(stage.title)} ${lessonStatusChipHtml(status)} ${score}</div>
        <div class="lesson-stage-meta">${escapeHtml(LESSON_STAGE_PHASE_LABELS[stage.phase] || '')} · ${escapeHtml(LESSON_STAGE_GAME_LABELS[stage.gameType] || stage.gameType)} · ${stage.durationMinutes} phút</div>
        ${stage.objective ? `<div class="lesson-stage-objective">🎯 ${escapeHtml(stage.objective)}</div>` : ''}
        ${stage.reason ? `<div class="lesson-stage-reason">${escapeHtml(stage.reason)}</div>` : ''}
      </div>
      <div class="lesson-stage-actions">${lessonStageActionHtml(stage, status)}</div>
    </li>`;
  }).join('');
  return `<section class="panel lesson-game-page" data-lesson-id="${escapeHtml(lesson.id)}">
    <div class="section-head">
      <h3>${escapeHtml(lesson.title)}</h3>
      <span class="small">${stages.length} chặng · ${lesson.totalMinutes} phút · ${done}/${stages.length} đã xong</span>
    </div>
    <div class="lesson-game-head">
      ${lesson.description ? `<p class="lesson-game-desc">${escapeHtml(lesson.description)}</p>` : ''}
      ${objectives ? `<ul class="lesson-game-objectives">${objectives}</ul>` : ''}
      <p class="field-hint">Chạy chặng nào cũng được — bài học không khoá theo thứ tự. Mặc định mỗi chặng đứng riêng; bật “Chạy cả bài” nếu muốn đi một mạch.</p>
      <div class="lesson-game-runbar" data-lesson-autorun="${lessonGamesState.autoRun ? 'on' : 'off'}">
        <button class="btn btn-primary btn-small" id="lessonGameAutoRunBtn"${lessonGamesState.autoRun ? ' disabled' : ''}>▶ Chạy cả bài</button>
        <span class="lesson-game-runbar-note" id="lessonGameAutoRunNote">${escapeHtml(lessonAutoRunNote(lesson, stages.length, done))}</span>
        <button class="btn btn-secondary btn-small" id="lessonGameAutoRunOff"${lessonGamesState.autoRun ? '' : ' hidden'}>■ Dừng</button>
      </div>
      <button class="btn btn-secondary btn-small lesson-game-edit-btn" id="lessonGameEditBtn">✎ Sửa bài học</button>
    </div>
    <ol class="lesson-stage-list">${stageRows}</ol>
  </section>`;
}

function wireLessonGames() {
  // Nút trên THẺ bài học. `wirePage` chỉ nối `[data-action]`, nên hai nút này phải tự nối — thiếu
  // bước này thì "Mở bài học" là một cái nút không làm gì (cổng #385 bắt được: bấm xong vẫn ở
  // trang danh sách, mục lục 0 hàng).
  $('#pageContent').querySelectorAll('[data-lesson-open]').forEach((button) => {
    button.addEventListener('click', () => lessonGameOpen(button.dataset.lessonOpen));
  });
  $('#pageContent').querySelectorAll('[data-lesson-delete]').forEach((button) => {
    button.addEventListener('click', () => lessonGameDelete(button.dataset.lessonDelete, button.dataset.lessonTitle));
  });
  const planButton = $('#lessonGameFromPlanBtn');
  const planSelect = $('#lessonGamePlanSelect');
  if (planButton)
    planButton.addEventListener('click', async () => {
      const id = planSelect ? planSelect.value : '';
      if (!id) return toast('Hãy chọn một giáo án đã lưu.');
      planButton.disabled = true;
      planButton.textContent = 'Đang tạo…';
      try {
        const lesson = await lessonGameCreateFromDocument(id);
        await lessonGameOpen(lesson.id);
      } catch (error) {
        toast('Không tạo được bài học: ' + (error && error.message ? error.message : error));
        planButton.disabled = false;
        planButton.textContent = 'Tạo từ giáo án này';
      }
    });
  // Nút AI nằm ở hàng LUÔN THẤY (không giấu trong khối dán): nguồn chữ là phần dán nếu đã có chữ,
  // không thì giáo án đang chọn. Không có nguồn nào thì nói thẳng cần gì, không gọi máy chủ.
  // Hỏi hạn mức ngay khi mở trang (chỉ đọc), rồi vẽ số còn lại — nếu hết thì nút đã khoá trước khi
  // giáo viên bấm. Không chờ: trang không được đứng vì một lời gọi mạng.
  lessonGameLoadAiQuota();
  const aiButton = $('#lessonGameFromAiBtn');
  if (aiButton)
    aiButton.addEventListener('click', async () => {
      let title = ($('#lessonGamePasteTitle') || {}).value || '';
      let text = ($('#lessonGamePasteText') || {}).value || '';
      let sourceLessonId = null;
      if (String(text).trim().length < 40 && planSelect && planSelect.value) {
        try {
          const document = await desktop.call('getLessonDocument', planSelect.value);
          if (document) {
            text = String(document.text || '');
            title = title || String(document.name || '');
            sourceLessonId = document.id || null;
          }
        } catch (error) {
          toast('Không đọc được giáo án đang chọn: ' + (error && error.message ? error.message : error));
          return;
        }
      }
      if (String(text).trim().length < 40) {
        toast('Hãy chọn một giáo án đã lưu, hoặc dán nội dung bài học, rồi bấm “Tạo bằng AI”.');
        return;
      }
      aiButton.disabled = true;
      const label = aiButton.textContent;
      aiButton.textContent = 'AI đang soạn…';
      try {
        await lessonGameCreateFromAi({ text, sourceName: title, sourceLessonId, stageCount: 4 });
      } catch (error) {
        toast('Không tạo được bằng AI: ' + (error && error.message ? error.message : error), 6000);
        aiButton.disabled = false;
        aiButton.textContent = label;
      }
    });
  const textButton = $('#lessonGameFromTextBtn');
  if (textButton)
    textButton.addEventListener('click', async () => {
      const title = ($('#lessonGamePasteTitle') || {}).value || '';
      const text = ($('#lessonGamePasteText') || {}).value || '';
      textButton.disabled = true;
      textButton.textContent = 'Đang tạo…';
      try {
        const lesson = await lessonGameCreateFromText(title, text);
        await lessonGameOpen(lesson.id);
      } catch (error) {
        toast('Không tạo được bài học: ' + (error && error.message ? error.message : error));
        textButton.disabled = false;
        textButton.textContent = 'Tạo bài học từ nội dung dán';
      }
    });
}

function wireLessonGamePage() {
  const autoRunButton = $('#lessonGameAutoRunBtn');
  if (autoRunButton) autoRunButton.addEventListener('click', () => lessonGameStartAutoRun());
  const autoRunOff = $('#lessonGameAutoRunOff');
  if (autoRunOff) autoRunOff.addEventListener('click', () => lessonGameStopAutoRun(true));
  $('#pageContent').querySelectorAll('[data-lesson-stage]').forEach((button) => {
    button.addEventListener('click', () => lessonGameStartStage(button.dataset.lessonStage));
  });
  const edit = $('#lessonGameEditBtn');
  if (edit) edit.addEventListener('click', () => lessonGameStartEdit());
}

/**
 * Điểm vào của trang danh sách: đọc dữ liệu MỘT lần rồi vẽ.
 *
 * Bản đầu tự nạp lại mỗi khi danh sách rỗng ⇒ vòng lặp vô hạn "Đang tải danh sách bài học…": nạp
 * xong, rỗng, vẽ, thấy rỗng lại nạp… Trạng thái trống chỉ có nghĩa khi `loaded` đã bật.
 */
function renderLessonGamesPage() {
  if (!lessonGamesState.loaded && !lessonGamesState.loading) {
    lessonGamesState.loading = true;
    render();
    void lessonGamesLoad(true).then(() => {
      lessonGamesState.loaded = true;
      lessonGamesState.loading = false;
      if (state.page === 'lesson-games') render();
      else render();
    });
  }
  return renderLessonGames();
}

/**
 * #385b — trình soạn bài học (yêu cầu §9): sửa tên/mô tả/mục tiêu, sửa từng chặng, đổi loại trò,
 * thêm/xoá/đổi thứ tự chặng, rồi LƯU. Mọi thao tác sửa trên BẢN NHÁP (`lessonGamesState.editing`),
 * nên "Huỷ" trả lại đúng bài học đang có và mục lục không bị ảnh hưởng.
 */
function renderLessonGameEditor() {
  const draft = lessonGamesState.editing;
  const problems = lessonGamesState.editProblems || [];
  const problemHtml = problems.length
    ? `<div class="lesson-edit-problems" role="alert"><strong>Chưa lưu được:</strong><ul>${problems
        .map((problem) => `<li>${escapeHtml(problem)}</li>`)
        .join('')}</ul></div>`
    : '';
  const stageForms = draft.stages.map((stage, index) => {
    const gameSelect = Object.keys(LESSON_STAGE_GAME_LABELS)
      .map((value) => `<option value="${value}"${value === stage.gameType ? ' selected' : ''}>${LESSON_STAGE_GAME_LABELS[value]}</option>`)
      .join('');
    const phaseSelect = Object.keys(LESSON_STAGE_PHASE_LABELS)
      .map((value) => `<option value="${value}"${value === stage.phase ? ' selected' : ''}>${LESSON_STAGE_PHASE_LABELS[value]}</option>`)
      .join('');
    return `<li class="lesson-edit-stage" data-lesson-edit-stage="${stage.id}">
      <div class="lesson-edit-stage-head">
        <strong>Chặng ${index + 1}</strong>
        <span class="small">${lessonStageContentSummary(stage)}</span>
        <span class="lesson-edit-stage-move">
          <button class="btn btn-secondary btn-small" data-lesson-move="${stage.id}" data-delta="-1" title="Đưa lên"${index === 0 ? ' disabled' : ''}>↑</button>
          <button class="btn btn-secondary btn-small" data-lesson-move="${stage.id}" data-delta="1" title="Đưa xuống"${index === draft.stages.length - 1 ? ' disabled' : ''}>↓</button>
          <button class="btn btn-secondary btn-small" data-lesson-remove="${stage.id}" title="Xoá chặng">Xoá</button>
        </span>
      </div>
      <div class="lesson-edit-grid">
        <label class="field"><span>Tên chặng</span><input data-lesson-field="title" data-lesson-stage-id="${stage.id}" value="${escapeHtml(stage.title)}"></label>
        <label class="field"><span>Loại trò chơi</span><select data-lesson-field="gameType" data-lesson-stage-id="${stage.id}">${gameSelect}</select></label>
        <label class="field"><span>Giai đoạn</span><select data-lesson-field="phase" data-lesson-stage-id="${stage.id}">${phaseSelect}</select></label>
        <label class="field"><span>Thời lượng (phút)</span><input type="number" min="1" max="120" data-lesson-field="durationMinutes" data-lesson-stage-id="${stage.id}" value="${stage.durationMinutes}"></label>
        <label class="field lesson-edit-wide"><span>Mục tiêu chặng</span><input data-lesson-field="objective" data-lesson-stage-id="${stage.id}" value="${escapeHtml(stage.objective)}"></label>
        <label class="field lesson-edit-wide"><span>Vì sao chọn trò này</span><input data-lesson-field="reason" data-lesson-stage-id="${stage.id}" value="${escapeHtml(stage.reason)}"></label>
      </div>
    </li>`;
  }).join('');
  const objectivesText = (draft.objectives || []).join('\n');
  return `<section class="panel lesson-game-page lesson-edit-page" data-lesson-id="${draft.id}">
    <div class="section-head"><h3>✎ Sửa bài học</h3><span class="small"><span data-lesson-edit-total>${draft.totalMinutes}</span> phút · ${draft.stages.length} chặng</span></div>
    ${problemHtml}
    <div class="lesson-edit-grid">
      <label class="field"><span>Tên bài học</span><input id="lessonEditTitle" value="${escapeHtml(draft.title)}"></label>
      <label class="field"><span>Môn</span><input id="lessonEditSubject" value="${escapeHtml(draft.subject)}"></label>
      <label class="field"><span>Lớp</span><input id="lessonEditGrade" value="${escapeHtml(draft.grade)}"></label>
      <label class="field"><span>Mô tả</span><input id="lessonEditDescription" value="${escapeHtml(draft.description)}"></label>
      <label class="field lesson-edit-wide"><span>Mục tiêu chung (mỗi dòng một mục tiêu)</span><textarea id="lessonEditObjectives" rows="3">${escapeHtml(objectivesText)}</textarea></label>
    </div>
    <ol class="lesson-edit-stages">${stageForms}</ol>
    <div class="lesson-edit-actions">
      <button class="btn btn-secondary btn-small" id="lessonEditAddStageBtn">＋ Thêm chặng</button>
      <button class="btn btn-primary btn-small" id="lessonEditSaveBtn">Lưu bài học</button>
      <button class="btn btn-secondary btn-small" id="lessonEditCancelBtn">Huỷ</button>
    </div>
    <p class="field-hint">Không lưu được một chặng sai. Đổi loại trò chơi thì nội dung cũ bị bỏ, và chặng phải có nội dung hợp schema của trò mới.</p>
  </section>`;
}

/** Một dòng nói chặng đang có bao nhiêu nội dung — để "đổi loại trò" không phải đoán. */
function lessonStageContentSummary(stage) {
  const game = stage.game || {};
  if (game.template === 'matching') {
    const count = game.matchingGame && Array.isArray(game.matchingGame.pairs) ? game.matchingGame.pairs.length : 0;
    return count + ' cặp ghép cặp';
  }
  if (game.template === 'treasure-hunt') {
    const count = game.treasureHunt && Array.isArray(game.treasureHunt.stages) ? game.treasureHunt.stages.length : 0;
    return count + ' chặng kho báu';
  }
  if (game.template === 'race') {
    const count = game.race && Array.isArray(game.race.questions) ? game.race.questions.length : 0;
    return count + ' câu đường đua';
  }
  const count = Array.isArray(game.questions) ? game.questions.length : 0;
  return count + ' câu hỏi';
}

function wireLessonGameEditor() {
  const bindText = (selector, field) => {
    const node = $(selector);
    if (!node) return;
    node.addEventListener('input', () => lessonGameEditField(null, field, node.value));
  };
  bindText('#lessonEditTitle', 'title');
  bindText('#lessonEditDescription', 'description');
  bindText('#lessonEditSubject', 'subject');
  bindText('#lessonEditGrade', 'grade');
  bindText('#lessonEditObjectives', 'objectives');
  $('#pageContent').querySelectorAll('[data-lesson-field]').forEach((node) => {
    const stageId = node.dataset.lessonStageId;
    const field = node.dataset.lessonField;
    const handler = () => {
      if (field === 'gameType') lessonGameEditGameType(stageId, node.value);
      else lessonGameEditField(stageId, field, node.value);
    };
    node.addEventListener('input', handler);
    node.addEventListener('change', handler);
  });
  $('#pageContent').querySelectorAll('[data-lesson-move]').forEach((button) => {
    button.addEventListener('click', () => lessonGameEditMove(button.dataset.lessonMove, Number(button.dataset.delta)));
  });
  $('#pageContent').querySelectorAll('[data-lesson-remove]').forEach((button) => {
    button.addEventListener('click', () => lessonGameEditRemoveStage(button.dataset.lessonRemove));
  });
  const addBtn = $('#lessonEditAddStageBtn');
  if (addBtn) addBtn.addEventListener('click', () => lessonGameEditAddStage());
  const saveBtn = $('#lessonEditSaveBtn');
  if (saveBtn) saveBtn.addEventListener('click', () => { void lessonGameSaveEdit(); });
  const cancelBtn = $('#lessonEditCancelBtn');
  if (cancelBtn) cancelBtn.addEventListener('click', () => lessonGameCancelEdit());
}
