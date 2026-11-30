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
    </div>
    <details class="lesson-game-create-paste">
      <summary>Hoặc dán thẳng nội dung bài học</summary>
      <div class="lesson-game-create-row">
        <label class="field"><span>Tên bài học</span><input id="lessonGamePasteTitle" placeholder="Ví dụ: Quang hợp ở thực vật"></label>
      </div>
      <textarea id="lessonGamePasteText" rows="6" placeholder="Dán nội dung bài học (mỗi đoạn một dòng hoặc theo tiêu đề mục)…"></textarea>
      <button class="btn btn-secondary btn-small" id="lessonGameFromTextBtn">Tạo bài học từ nội dung dán</button>
    </details>
    <p class="field-hint">Câu hỏi được bóc từ chính câu văn của giáo án — không thêm kiến thức ngoài tài liệu. Giáo viên sửa lại từng chặng sau khi tạo.</p>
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

function renderLessonGamePage() {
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
      <p class="field-hint">Chạy chặng nào cũng được — bài học không khoá theo thứ tự, và không tự chuyển sang chặng sau.</p>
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
  $('#pageContent').querySelectorAll('[data-lesson-stage]').forEach((button) => {
    button.addEventListener('click', () => lessonGameStartStage(button.dataset.lessonStage));
  });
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
