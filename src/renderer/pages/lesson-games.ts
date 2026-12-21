// @ts-nocheck -- renderer classic script; dùng các global của sibling (escapeHtml, render, …).
//
// #385 — các trang của "Bài học trò chơi":
//   • `lesson-games` — danh sách bài học (mục riêng trên sidebar, KHÔNG gộp vào Thư viện trò chơi);
//   • `lesson-create` — trang tạo bài học (#418: một nút trên danh sách mở ra đây);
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

/** #398 — hình của mỗi loại trò trên thẻ chặng (chỉ để nhận ra, không phải minh họa nội dung). */
const LESSON_STAGE_ART = {
  quiz: '🏛️',
  scenario: '🎭',
  matching: '🧩',
  'treasure-hunt': '🗝️',
  race: '🏁'
};

/** Nhãn nút vào chặng, theo loại trò: "VÀO ĐẤU TRƯỜNG" nói rõ việc sẽ làm hơn "Bắt đầu". */
const LESSON_STAGE_ENTER_KEYS = {
  quiz: 'lg.enter.quiz',
  scenario: 'lg.enter.scenario',
  matching: 'lg.enter.matching',
  'treasure-hunt': 'lg.enter.treasure',
  race: 'lg.enter.race'
};
const LESSON_STAGE_ENTER_VI = {
  quiz: '⚔️ Vào đấu trường',
  scenario: '🎭 Vào tình huống',
  matching: '🧩 Ghép cặp',
  'treasure-hunt': '🗝️ Giải mã kho báu',
  race: '🏁 Vào đường đua'
};
// #481: tra lúc vẽ, không phải lúc nạp tệp — applyLocale() chạy sau khi tệp đã nạp.
function lessonStageEnterLabel(gameType) {
  const vi = LESSON_STAGE_ENTER_VI[gameType];
  if (!vi) return i18nText('lg.enterStage', '▶ Vào chặng');
  return i18nText(LESSON_STAGE_ENTER_KEYS[gameType], vi);
}

function lessonStageArt(gameType) {
  return LESSON_STAGE_ART[gameType] || '🎮';
}

/**
 * #398 — thanh hành động dưới cùng của màn hình bắt đầu: "Bắt đầu" (vào chặng đầu tiên còn dở, hoặc
 * chặng 1 nếu đã xong hết), "Hướng dẫn" (cách bài học vận hành) và "Tổng kết" (điểm từng chặng).
 */
function lessonStartBarHtml(stages, done) {
  const next = lessonStartStage(stages, done);
  const allDone = stages.length > 0 && done === stages.length;
  const label = allDone ? i18nText('lg.startReplay', '▶ Chơi lại từ đầu') : done > 0 ? i18nText('lg.startContinue', '▶ Chơi tiếp') : i18nText('lg.start', '▶ Bắt đầu');
  return `<div class="lesson-startbar" data-lesson-startbar>
    <button class="btn btn-primary" id="lessonStartBtn" data-lesson-start-next="${escapeHtml(next ? next.id : '')}"${stages.length ? '' : ' disabled'}>${label}</button>
    <button class="btn btn-secondary" id="lessonGuideBtn">${i18nText('lg.guide', '📖 Hướng dẫn')}</button>
    <button class="btn btn-secondary" id="lessonSummaryBtn">${i18nText('lg.summary', '🏆 Tổng kết')}</button>
    <span class="lesson-startbar-note">${stages.length ? i18nText('lg.nextStage', 'Chặng kế tiếp: {title} · {done}/{total} chặng đã xong', { title: escapeHtml(next ? next.title : '—'), done, total: stages.length }) : i18nText('lg.noStages', 'Bài học chưa có chặng nào.')}</span>
  </div>`;
}

/** Chặng để bấm "Bắt đầu": chặng ĐẦU TIÊN chưa xong; xong hết thì chặng 1. */
function lessonStartStage(stages, done) {
  if (!stages.length) return null;
  const firstUnfinished = stages.find((stage) => lessonStageStatusOf(lessonGamesState.open, stage.id) !== 'completed');
  if (firstUnfinished) return firstUnfinished;
  return done >= stages.length ? stages[0] : stages[0];
}

/** Nút của một chặng: chưa chơi ⇒ "Bắt đầu", đang chơi ⇒ "Tiếp tục", xong ⇒ "Chơi lại". */
function lessonStageActionHtml(stage, status) {
  // #398: nút nói VIỆC sẽ làm ("Vào đấu trường"), kèm trạng thái khi đáng nói (Tiếp tục / Chơi lại).
  const enter = lessonStageEnterLabel(stage.gameType);
  const label = status === 'completed' ? i18nText('lg.replay', '↻ Chơi lại') : status === 'playing' || status === 'interrupted' ? i18nText('lg.resume', '▶ Tiếp tục') : enter;
  return `<button class="btn ${status === 'completed' ? 'btn-secondary' : 'btn-primary'} btn-small lesson-stage-enter" data-lesson-stage="${escapeHtml(stage.id)}">${label}</button>`;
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
      <span aria-hidden="true">·</span>
      <span><strong>${summary.totalMinutes}</strong> phút</span>
      <span aria-hidden="true">·</span>
      <span><strong>${done}/${summary.stageCount}</strong> đã xong</span>
    </div>
    <div class="lesson-game-card-actions">
      <button class="btn btn-primary btn-small" data-lesson-open="${escapeHtml(summary.id)}">${i18nText('lg.openLesson', 'Mở bài học')}</button>
      <button class="btn btn-secondary btn-small" data-lesson-delete="${escapeHtml(summary.id)}" data-lesson-title="${escapeHtml(summary.title)}">${i18nText('lg.delete', 'Xoá')}</button>
    </div>
  </article>`;
}

function renderLessonGames() {
  const lessons = lessonGamesState.lessons;
  const loading = lessonGamesState.loading && !lessons.length;
  /* #418 — trang này CHỈ còn danh sách: mọi ô tạo bài học sang trang
     con 'lesson-create'. */
  let listHtml = '';
  if (loading) listHtml = '<div class="lib-empty">' + i18nText('lg.loading', 'Đang tải danh sách bài học…') + '</div>';
  else if (lessonGamesState.error) listHtml = `<div class="lib-empty lib-empty-dashed"><h3>${i18nText('lg.loadError', 'Chưa đọc được bài học')}</h3><p>${escapeHtml(lessonGamesState.error)}</p></div>`;
  else if (!lessons.length) {
    listHtml = `<div class="lib-empty lib-empty-dashed"><div class="lib-empty-icon"><span data-icon="layers" data-icon-size="26"></span></div>
      <h3>${i18nText('lg.emptyTitle', 'Chưa có bài học trò chơi nào')}</h3>
      <p>${i18nText('lg.emptyBody', 'Một bài học gồm nhiều chặng, mỗi chặng là một trò chơi có sẵn. Giáo viên chạy chặng nào cũng được, không phải theo thứ tự.')}</p></div>`;
  } else {
    listHtml = `<div class="lesson-game-grid">${lessons.map(lessonGameCardHtml).join('')}</div>`;
  }
  /* #421 — đầu trang dùng ĐÚNG khuôn của "Thư viện trò chơi": `page-head` với `<h1>` cỡ trang, số đếm là
     một pill cạnh tiêu đề, và nút chính nằm ở mép phải. Trước đây trang này là một `.panel` có
     `.section-head` + `<h3>` cỡ khối — cùng một hàng "tiêu đề + nút" nhưng nhỏ hơn, nằm trong thẻ, và
     lệch hẳn nhịp với sáu trang còn lại của sidebar. Hai trang cùng cấp 1 phải có cùng một đầu trang. */
  return `<div class="page-head lesson-games-page">
    <div class="page-head-title"><h1>${i18nText('lg.pageTitle', 'Bài học trò chơi')}</h1><span class="lib-count" data-lesson-count>${i18nText('lg.countSaved', '{n} bài học đã lưu', { n: lessons.length })}</span></div>
    <div class="page-head-actions"><button class="btn btn-primary btn-small" id="lessonGameCreateOpenBtn" title="${i18nText('lg.newLessonTitle', 'Mở trang tạo bài học: từ giáo án, bằng chữ dán, hoặc ghép trò có sẵn')}">${i18nText('lg.newLesson', '＋ Tạo bài học mới')}</button></div>
  </div>
  ${listHtml}`;
}

/**
 * #418 — TRANG TẠO bài học (trang con 'lesson-create' của "Bài học trò chơi").
 *
 * #403 từng vá bằng cách thu bảng tạo thành một nút NGAY TRÊN trang danh sách, nhưng bảng vẫn là
 * một khối sống chung màn hình với danh sách. Yêu cầu #418: MỘT nút duy nhất, bấm ra trang mới —
 * ba đường tạo (giáo án + AI / dán chữ / ghép từ Thư viện) đều ở đây, danh sách không bị gì che.
 * Tạo xong thì bản nháp mở luôn (luật #404), còn "Về danh sách" là nút data-page thường.
 */
function renderLessonCreatePage() {
  const plans = Array.isArray(state.lessonLibrary) ? state.lessonLibrary : [];
  const options = plans
    .map((plan) => `<option value="${escapeHtml(plan.id)}">${escapeHtml(plan.name || i18nText('lg.planUntitled', 'Giáo án không tên'))}</option>`)
    .join('');
  return `<section class="panel lesson-games-page lesson-create-page">
    <div class="section-head"><div class="section-head-label"><h3>${i18nText('lg.createTitle', 'Tạo bài học từ giáo án hoặc tệp')}</h3><span class="small">${i18nText('lg.createSubtitle', 'Chia nội dung thành nhiều chặng, mỗi chặng một trò có sẵn')}</span></div>
      <button class="btn btn-secondary btn-small" id="lessonCreateBackBtn" data-page="lesson-games" title="${i18nText('lg.backToList', 'Về danh sách bài học')}">${i18nText('lg.backShort', '← Về danh sách')}</button></div>
    <div class="lesson-game-create-row">
      <label class="field lesson-game-create-select"><span>${i18nText('lg.savedPlans', 'Giáo án đã lưu')}</span>
        <select id="lessonGamePlanSelect">${plans.length ? options : '<option value="">' + i18nText('lg.noPlans', 'Chưa có giáo án nào') + '</option>'}</select>
      </label>
      <!-- #401: KHÔNG khoá khi chưa có giáo án đã lưu — nút này còn nhận nội dung DÁN TAY. Khoá nó là
           lấy đi đường tạo bài học khi chưa có giáo án nào (và cổng đo được đúng lỗi ấy). -->
      <button class="btn btn-primary btn-small" id="lessonGameFromPlanBtn" title="${i18nText('lg.fromPlanTitle', 'AI soạn câu hỏi rồi app dựng trò chơi; hết lượt hoặc chưa đăng nhập thì app tự dựng bài học trực tiếp từ giáo án')}">${i18nText('lg.fromPlanBtn', '✨ Tạo bài học từ giáo án (AI)')}</button>
      <button class="btn btn-secondary btn-small" id="lessonGameComposeBtn" title="${i18nText('lg.composeBtnTitle', 'Mỗi trò đã có trong Thư viện thành một chặng của bài học')}">${i18nText('lg.composeBtn', '🖇 Ghép từ trò có sẵn')}</button>
    </div>
    <!-- #420: tải tệp lên ngay tại đây. Trước đây đường duy nhất là sang trang Giáo án nhập tệp rồi quay lại
         chọn trong ô "Giáo án đã lưu" — và tệp vừa nhập chưa chắc đã có trong ô ấy. -->
    <div class="lesson-game-create-row lesson-create-upload">
      <button class="btn btn-secondary btn-small" id="lessonGameUploadBtn" title="${i18nText('lg.uploadBtnTitle', 'Chọn tệp TXT, MD, DOCX, PDF, PPTX từ máy — app lưu vào kho Giáo án rồi dựng bài học từ chính nội dung ấy')}"><span data-icon="upload" data-icon-size="13"></span> ${i18nText('lg.uploadBtn', 'Tải tệp lên')}</button>
      <div class="lesson-create-drop" id="lessonCreateDropzone" ondragover="event.preventDefault(); this.classList.add('is-over')" ondragleave="this.classList.remove('is-over')" ondrop="handleLessonCreateDrop(event)"><span data-icon="file-text" data-icon-size="14"></span> ${i18nText('lg.dropHere', 'hoặc kéo thả tệp vào đây')}</div>
    </div>
    ${lessonComposePanelHtml()}
    <!-- #417: đoạn "Một nút để tạo bài học…" đã bị chủ dự án xoá — nhãn + title các nút đã nói đủ.
         Cổng #403b do đó đo NGƯỢC: đoạn chữ không được mọc lại ở trang tạo. -->
    <p class="field-hint" id="lessonGameAiUsage" data-lesson-ai-usage></p>
    <details class="lesson-game-create-paste">
      <summary>Hoặc dán thẳng nội dung bài học</summary>
      <div class="lesson-game-create-row">
        <label class="field"><span>${i18nText('lg.lessonName', 'Tên bài học')}</span><input id="lessonGamePasteTitle" placeholder="${i18nText('lg.lessonNamePlaceholder', 'Ví dụ: Quang hợp ở thực vật')}"></label>
      </div>
      <textarea id="lessonGamePasteText" rows="6" placeholder="${i18nText('lg.pastePlaceholder', 'Dán nội dung bài học (mỗi đoạn một dòng hoặc theo tiêu đề mục)…')}"></textarea>
      <button class="btn btn-secondary btn-small" id="lessonGameFromTextBtn">${i18nText('lg.fromTextBtn', 'Tạo bài học từ nội dung dán')}</button>
    </details>
  </section>`;
}

/**
 * #392 — bảng chọn trò chơi có sẵn. Mỗi dòng là MỘT trò trong Thư viện; đánh số theo thứ tự bấm chọn
 * (thứ tự đó là thứ tự chặng). Dòng nào không dùng được (template lạ) thì không có mặt — bảng chọn
 * không được mời một việc sẽ hỏng ở bước sau.
 */
function lessonComposePanelHtml() {
  const open = lessonGamesState.composeOpen;
  if (!open) return '';
  const candidates = lessonComposeCandidates();
  if (!candidates.length) {
    return `<div class="lesson-compose" id="lessonComposePanel">
      <p class="field-hint">${i18nText('lg.composeEmpty', 'Thư viện chưa có trò chơi nào dùng được (Đấu trường, Tình huống, Ghép cặp, Kho báu, Đường đua). Hãy tạo một trò trước.')}</p>
    </div>`;
  }
  const order = lessonGamesState.composeOrder || [];
  const rows = candidates.map((game) => {
    const position = order.indexOf(String(game.id));
    return `<label class="lesson-compose-row" data-compose-game="${escapeHtml(game.id)}">
      <input type="checkbox" data-compose-pick="${escapeHtml(game.id)}"${position >= 0 ? ' checked' : ''}>
      <span class="lesson-compose-order" data-compose-order aria-hidden="true">${position >= 0 ? position + 1 : '·'}</span>
      <span class="lesson-compose-title">${escapeHtml(game.title)}</span>
      <span class="lesson-compose-meta">${escapeHtml(LESSON_STAGE_GAME_LABELS[game.gameType] || game.gameType)} · ${i18nText('lg.composeItems', '{n} mục', { n: game.questions })}</span>
    </label>`;
  }).join('');
  return `<div class="lesson-compose" id="lessonComposePanel">
    <p class="field-hint">${i18nText('lg.composeHint', 'Chọn các trò chơi theo <strong>thứ tự sẽ dạy</strong>: mỗi trò thành một chặng, và chặng giữ một bản sao của trò (xoá trò trong Thư viện sau đó không làm hỏng bài học).')}</p>
    <div class="lesson-compose-list">${rows}</div>
    <div class="lesson-compose-foot">
      <span class="small" id="lessonComposeCount">${order.length ? i18nText('lg.composeChosen', '{n} trò đã chọn', { n: order.length }) : i18nText('lg.composeNone', 'Chưa chọn trò nào')}</span>
      <button class="btn btn-primary btn-small" id="lessonComposeCreateBtn"${order.length >= 2 ? '' : ' disabled'}>${order.length ? i18nText('lg.composeCreateN', 'Tạo bài học ({n} chặng)', { n: order.length }) : i18nText('lg.composeCreate', 'Tạo bài học')}</button>
    </div>
  </div>`;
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
    const at = i18nText('lg.autoRunAt', 'chặng {a}/{b}', { a: position.position || 1, b: stageCount });
    // Không chép ký hiệu của nút vào câu chữ: nút "■ Dừng" đã ở ngay bên phải, câu chỉ cần gọi tên nó.
    return i18nText('lg.autoRunOn', 'Đang chạy liên tục · {at}. Hết mỗi chặng tự sang chặng kế; bấm “Dừng” để quay lại tự chọn.', { at });
  }
  if (done > 0) return i18nText('lg.autoRunFromDone', 'Chạy một mạch từ chặng 1 (kể cả {done} chặng đã xong) đến chặng {total}, tự sang chặng kế khi hết mỗi chặng.', { done, total: stageCount });
  return i18nText('lg.autoRunFromStart', 'Chạy một mạch từ chặng 1 đến chặng {total}, tự sang chặng kế khi hết mỗi chặng.', { total: stageCount });
}

function renderLessonGamePage() {
  if (lessonGamesState.editing) return renderLessonGameEditor();
  const open = lessonGamesState.open;
  if (!open || !open.lesson) {
    return `<section class="panel"><div class="section-head"><h3>${i18nText('lg.noOpenTitle', 'Chưa mở bài học')}</h3></div>
      <div class="lib-empty lib-empty-dashed"><p>${i18nText('lg.noOpenBody', 'Hãy mở một bài học từ danh sách.')}</p>
      <button class="btn btn-primary btn-small" data-page="lesson-games">${i18nText('lg.backToList', 'Về danh sách bài học')}</button></div></section>`;
  }
  const lesson = open.lesson;
  const stages = lessonStagesOf(lesson);
  const done = stages.filter((stage) => lessonStageStatusOf(open, stage.id) === 'completed').length;
  const objectives = (lesson.objectives || []).map((text) => `<li>${escapeHtml(text)}</li>`).join('');
  const stageRows = stages.map((stage, index) => {
    const status = lessonStageStatusOf(open, stage.id);
    const progress = open.progress && open.progress.stages ? open.progress.stages[stage.id] : null;
    const score = progress && Number.isFinite(Number(progress.lastPoints))
      ? `<span class="lesson-stage-score">${i18nText('lg.stageScore', '{score} điểm', { score: progress.lastPoints + (Number.isFinite(Number(progress.lastMaxPoints)) ? '/' + progress.lastMaxPoints : '') })}</span>`
      : '';
    /* #398 — mỗi chặng là một THẺ như màn hình bắt đầu của sách bài tập: dải màu "CHẶNG N" theo loại trò,
       hình, tên chặng, một dòng nội dung, trạng thái, và một nút thật. Dải màu là thứ duy nhất khác nhau
       giữa các loại trò nên mắt nhận ra "chặng này chơi kiểu gì" trước khi đọc chữ — cùng lý do mẫu
       thiết kế dùng bốn màu cho bốn chặng. */
    const gameLabel = LESSON_STAGE_GAME_LABELS[stage.gameType] || stage.gameType;
    return `<li class="lesson-stage lesson-stage-card is-${escapeHtml(stage.gameType)}" data-lesson-stage-row="${escapeHtml(stage.id)}">
      <div class="lesson-stage-band"><span>${i18nText('lg.stageBadge', 'CHẶNG {n}', { n: index + 1 })}</span><span class="lesson-stage-band-type">${escapeHtml(gameLabel)}</span></div>
      <div class="lesson-stage-art" aria-hidden="true">${lessonStageArt(stage.gameType)}</div>
      <div class="lesson-stage-body">
        <div class="lesson-stage-title">${escapeHtml(stage.title)}</div>
        <div class="lesson-stage-meta">${escapeHtml(lessonStageContentSummary(stage))} · ${i18nText('lg.stageMinutes', '{n} phút', { n: stage.durationMinutes })}</div>
        ${stage.objective ? `<div class="lesson-stage-objective">🎯 ${escapeHtml(stage.objective)}</div>` : ''}
        <div class="lesson-stage-flags">${lessonStatusChipHtml(status)} ${score}</div>
      </div>
      <div class="lesson-stage-actions">${lessonStageActionHtml(stage, status)}</div>
    </li>`;
  }).join('');
  const unsaved = Boolean(lessonGamesState.open && lessonGamesState.open.unsaved);
  return `<section class="panel lesson-game-page" data-lesson-id="${escapeHtml(lesson.id)}"${unsaved ? ' data-unsaved="1"' : ''}>
    <div class="section-head lesson-game-titlebar">
      <div class="lesson-game-titleblock">
        <h3>${escapeHtml(lesson.title)}</h3>
        <span class="small">${i18nText('lg.lessonMetaStages', '{n} chặng · {m} phút · {d}/{n} đã xong', { n: stages.length, m: lesson.totalMinutes, d: done })}${
          lesson.sourceName ? i18nText('lg.fromPlanSource', ' · từ giáo án <strong>{name}</strong>', { name: escapeHtml(lesson.sourceName) }) : ''}</span>
      </div>
      <div class="lesson-game-titlebar-actions">
        ${lesson.sourceLessonId ? '<button class="btn btn-secondary btn-small" id="lessonGameSourceBtn" title="' + i18nText('lg.viewSourceTitle', 'Mở kho giáo án và chỉ đúng tệp nguồn') + '">' + i18nText('lg.viewSource', '📄 Xem giáo án') + '</button>' : ''}
        <button class="btn btn-secondary btn-small lesson-game-edit-btn" id="lessonGameEditBtn">${i18nText('lg.editLesson', '✎ Sửa bài học')}</button>
      </div>
    </div>
    ${unsaved ? `<div class="lesson-unsaved-banner" data-lesson-unsaved>
      <span class="lesson-unsaved-text"><strong>${i18nText('lg.draftUnsavedStrong', 'Bản nháp chưa lưu.')}</strong> ${lesson.sourceName ? i18nText('lg.draftBodyAI', 'Bài học này do AI soạn từ giáo án và <strong>chưa có trong kho</strong> — rời trang là mất.') : i18nText('lg.draftBodyNew', 'Bài học này vừa được tạo và <strong>chưa có trong kho</strong> — rời trang là mất.')}</span>
      <span class="lesson-unsaved-actions">
        <button class="btn btn-primary btn-small" id="lessonSaveDraftBtn">${i18nText('lg.saveLesson', 'Lưu bài học')}</button>
        <button class="btn btn-secondary btn-small" id="lessonDiscardDraftBtn">${i18nText('lg.discardDraft', 'Bỏ bản nháp')}</button>
      </span>
    </div>` : ''}
    <div class="lesson-game-head">
      ${lesson.description ? `<p class="lesson-game-desc">${escapeHtml(lesson.description)}</p>` : ''}
      ${objectives ? `<ul class="lesson-game-objectives">${objectives}</ul>` : ''}
      <p class="field-hint">${i18nText('lg.orderHint', 'Chạy chặng nào cũng được — bài học không khoá theo thứ tự. Mặc định mỗi chặng đứng riêng; bật “Chạy cả bài” nếu muốn đi một mạch.')}</p>
      <div class="lesson-game-runbar" data-lesson-autorun="${lessonGamesState.autoRun ? 'on' : 'off'}">
        <button class="btn btn-primary btn-small" id="lessonGameAutoRunBtn"${lessonGamesState.autoRun ? ' disabled' : ''}>${i18nText('lg.autoRunBtn', '▶ Chạy cả bài')}</button>
        <span class="lesson-game-runbar-note" id="lessonGameAutoRunNote">${escapeHtml(lessonAutoRunNote(lesson, stages.length, done))}</span>
        <button class="btn btn-secondary btn-small" id="lessonGameAutoRunOff"${lessonGamesState.autoRun ? '' : ' hidden'}>${i18nText('lg.autoRunStop', '■ Dừng')}</button>
      </div>
    </div>
    <ol class="lesson-stage-list">${stageRows}</ol>
    ${lessonStartBarHtml(stages, done)}
  </section>`;
}

function wireLessonGames() {
  // #420 — nút tải tệp của trang tạo bài học. Nút là `id`, không phải `[data-action]`, nên phải tự nối
  // (cùng lý do với hai nút của thẻ bài học bên dưới).
  const uploadBtn = $('#lessonGameUploadBtn');
  if (uploadBtn) uploadBtn.addEventListener('click', () => lessonGameUploadFile());
  // Nút trên THẺ bài học. `wirePage` chỉ nối `[data-action]`, nên hai nút này phải tự nối — thiếu
  // bước này thì "Mở bài học" là một cái nút không làm gì (cổng #385 bắt được: bấm xong vẫn ở
  // trang danh sách, mục lục 0 hàng).
  $('#pageContent').querySelectorAll('[data-lesson-open]').forEach((button) => {
    button.addEventListener('click', () => lessonGameOpen(button.dataset.lessonOpen));
  });
  $('#pageContent').querySelectorAll('[data-lesson-delete]').forEach((button) => {
    button.addEventListener('click', () => lessonGameDelete(button.dataset.lessonDelete, button.dataset.lessonTitle));
  });
  /* #418 — MỘT nút mở trang tạo. Luật cũ "thu gọn/mở bảng" (#403) hết: bảng không còn nằm trên
     danh sách. Chọn ghép được đặt lại để lần vào trang không rơi về bảng mở dở của lượt trước;
     "← Về danh sách" là nút [data-page] thường, wirePage đã nối. */
  const createOpenBtn = $('#lessonGameCreateOpenBtn');
  if (createOpenBtn) createOpenBtn.addEventListener('click', () => {
    lessonGamesState.composeOpen = false;
    lessonGamesState.composeOrder = [];
    navigate('lesson-create');
  });
  /* #392/#396 — bảng chọn trò chơi dùng listener UỶ NHIỆM trên `#pageContent`: danh sách bài học nạp
     bất đồng bộ và có thể vẽ lại trang trong lúc giáo viên đang tick, làm mọi listener gắn theo nút cũ
     biến mất (cổng đo được: tick hai ô xong mà "Chưa chọn trò nào"). Một listener cho cả trang, gắn
     MỘT lần (cờ trên chính phần tử), nên render lại bao nhiêu lần cũng không mất tương tác.
     Chữa lại số thứ tự thì cập nhật tại chỗ, không vẽ lại — vẽ lại sẽ thay chính ô vừa bấm. */
  const listContent = $('#pageContent');
  if (listContent && listContent.dataset.lessonComposeBound !== '1') {
    listContent.dataset.lessonComposeBound = '1';
    const updateComposeUi = () => {
      const order = lessonGamesState.composeOrder || [];
      listContent.querySelectorAll('[data-compose-game]').forEach((row) => {
        const badge = row.querySelector('[data-compose-order]');
        const position = order.indexOf(String(row.dataset.composeGame));
        // Ô trống vẫn phải TRÔNG như một ô: chuỗi rỗng làm cột số thứ tự biến mất cho tới lần tick đầu.
        if (badge) badge.textContent = position >= 0 ? String(position + 1) : '·';
      });
      // #404: đủ 12 chặng thì ô CHƯA chọn bị vô hiệu hoá, và nói lý do ngay trên ô ấy.
      const max = lessonComposeMax();
      const full = order.length >= max;
      listContent.querySelectorAll('[data-compose-pick]').forEach((box) => {
        const picked = order.indexOf(String(box.dataset.composePick)) >= 0;
        box.disabled = full && !picked;
        box.title = full && !picked ? 'Đã đủ ' + max + ' chặng — bỏ bớt một trò để chọn trò khác.' : '';
      });
      const count = $('#lessonComposeCount');
      if (count) {
        count.textContent = order.length
          ? order.length + '/' + max + ' trò đã chọn' + (full ? ' — đã đủ' : '')
          : 'Chưa chọn trò nào';
      }
      const create = $('#lessonComposeCreateBtn');
      if (create) {
        create.disabled = order.length < 2;
        create.textContent = order.length ? 'Tạo bài học (' + order.length + ' chặng)' : 'Tạo bài học';
      }
    };
    listContent.addEventListener('change', (event) => {
      const box = event.target && event.target.closest ? event.target.closest('[data-compose-pick]') : null;
      if (!box) return;
      const id = String(box.dataset.composePick);
      const order = lessonGamesState.composeOrder || [];
      /* #404 — đã đủ 12 chặng thì KHÔNG nhận trò thứ 13 và phải nói lý do. Bản đầu vẫn tick rồi bộ dựng
         lặng lẽ dừng ở 12: giáo viên chọn 13 trò, thấy "Tạo bài học (13 chặng)", bấm, và nhận bài học 12
         chặng — một bài học thiếu một chặng mà không ai báo. */
      if (box.checked && order.length >= lessonComposeMax() && order.indexOf(id) < 0) {
        box.checked = false;
        toast('Một bài học chỉ nên có tối đa ' + lessonComposeMax() +
          ' chặng. Hãy bỏ bớt một trò rồi chọn trò này.', 6500);
        return;
      }
      const at = order.indexOf(id);
      if (box.checked && at < 0) order.push(id);
      if (!box.checked && at >= 0) order.splice(at, 1);
      lessonGamesState.composeOrder = order;
      updateComposeUi();
    });
    listContent.addEventListener('click', async (event) => {
      const target = event.target && event.target.closest ? event.target.closest('#lessonGameComposeBtn, #lessonComposeCreateBtn') : null;
      if (!target) return;
      if (target.id === 'lessonGameComposeBtn') {
        lessonGameToggleCompose();
        return;
      }
      const picked = (lessonGamesState.composeOrder || []).slice();
      if (picked.length < 2) return;
      target.disabled = true;
      target.textContent = 'Đang ghép…';
      try {
        await lessonGameComposeFromLibrary(picked);
      } catch (error) {
        toast('Không ghép được bài học: ' + (error && error.message ? error.message : error), 6000);
        target.disabled = false;
        target.textContent = 'Tạo bài học';
      }
    });
  }
  // Trạng thái hiển thị (số đã chọn, nút bật/tắt) phải đúng ngay sau mỗi lần vẽ.
  if (lessonGamesState.composeOpen) {
    listContent.querySelectorAll('[data-compose-game]').forEach((row) => {
      const badge = row.querySelector('[data-compose-order]');
      const position = (lessonGamesState.composeOrder || []).indexOf(String(row.dataset.composeGame));
      // Ô trống vẫn phải TRÔNG như một ô: chuỗi rỗng làm cột số thứ tự biến mất cho tới lần tick đầu.
        if (badge) badge.textContent = position >= 0 ? String(position + 1) : '·';
      const box = row.querySelector('[data-compose-pick]');
      if (box) box.checked = position >= 0;
      // #404: cùng luật với `updateComposeUi` — ô chưa chọn bị khoá khi đã đủ 12.
      if (box) {
        const full = (lessonGamesState.composeOrder || []).length >= lessonComposeMax();
        box.disabled = full && position < 0;
        box.title = box.disabled
          ? 'Đã đủ ' + lessonComposeMax() + ' chặng — bỏ bớt một trò để chọn trò khác.'
          : '';
      }
    });
  }
  /* #401 — MỘT nút tạo bài học (thay hai nút "Tạo từ giáo án này" + "✨ Tạo bằng AI").
     Thứ tự: AI soạn câu hỏi rồi app dựng trò chơi; AI không dùng được (chưa đăng nhập / hết lượt / máy
     chủ lỗi) thì app TỰ dựng bài học trực tiếp từ chính nguồn ấy và nói rõ vì sao — giữ đúng nguyên tắc
     offline-first: không có mạng vẫn tạo được bài. Nguồn chữ: phần dán nếu đã có (≥40 ký tự), không thì
     giáo án đang chọn; không có nguồn nào thì nói thẳng cần gì, không gọi máy chủ. */
  const planButton = $('#lessonGameFromPlanBtn');
  const planSelect = $('#lessonGamePlanSelect');
  if (planButton)
    planButton.addEventListener('click', async () => {
      const label = planButton.textContent;
      const restore = () => {
        planButton.disabled = false;
        planButton.textContent = label;
      };
      planButton.disabled = true;
      planButton.textContent = 'Đang tạo…';
      try {
        let text = String((($('#lessonGamePasteText') || {}).value) || '');
        let title = String((($('#lessonGamePasteTitle') || {}).value) || '');
        let sourceLessonId = null;
        let documentId = '';
        if (text.trim().length < 40 && planSelect && planSelect.value) {
          documentId = String(planSelect.value);
          const document = await desktop.call('getLessonDocument', documentId);
          if (!document || !String(document.text || '').trim()) {
            restore();
            return toast('Giáo án này chưa có nội dung chữ để dựng bài học.');
          }
          text = String(document.text || '');
          title = title || String(document.name || '');
          sourceLessonId = document.id || null;
        }
        if (text.trim().length < 40) {
          restore();
          return toast('Hãy chọn một giáo án đã lưu, hoặc dán nội dung bài học, rồi bấm nút này.');
        }
        const offline = async (why) => {
          planButton.textContent = 'Đang dựng bài học…';
          // #404: đường tự dựng KHÔNG ghi vào kho nữa — nó dựng bản nháp và tự mở mục lục. Vì vậy ở đây
          // không gọi `lessonGameOpen(lesson.id)` (bài chưa có trong kho thì mở sẽ ra "không tìm thấy").
          const lesson = documentId
            ? await lessonGameCreateFromDocument(documentId)
            : await lessonGameCreateFromText(title, text);
          if (!lesson) return;
          /* #401: câu giải thích phải là câu CUỐI CÙNG trên màn hình — bản đầu báo "AI chưa soạn được…" rồi
             bị chính câu "Đã tạo bài học 5 chặng" của đường tự dựng đè mất, nên giáo viên tưởng AI đã làm
             việc (cổng đo được: toast cuối chỉ còn "Đã tạo bài học 5 chặng.").
             #404: và phải nói luôn TRẠNG THÁI LƯU — bài vừa dựng là BẢN NHÁP, chưa nằm trong kho. */
          toast(why + ' App đã dựng bản nháp “' + String(lesson.title || '') + '” · ' +
            ((lesson.stages || []).length) + ' chặng trực tiếp từ chính nội dung ấy (không dùng AI). ' +
            'Xem lại rồi bấm “Lưu bài học”.', 9500);
        };
        const quota = await lessonGameQuotaSnapshot().catch(() => false);
        const aiReady = quota && quota.ok === true && !cloudUsageExhausted(quota);
        if (!aiReady) {
          return await offline(quota && quota.ok === true
            ? 'Đã hết lượt tạo bằng AI trong kỳ này.'
            : 'Chưa đăng nhập nên chưa dùng được AI.');
        }
        planButton.textContent = 'AI đang soạn…';
        try {
          await lessonGameCreateFromAi({ text, sourceName: title, sourceLessonId, stageCount: 4 });
          return;
        } catch (error) {
          return await offline('AI chưa soạn được (' + (error && error.message ? error.message : error) + ').');
        }
      } catch (error) {
        restore();
        toast('Không tạo được bài học: ' + (error && error.message ? error.message : error));
      }
    });
  // #401: nút tạo bài học bằng AI đã gộp vào nút duy nhất ở trên (AI trước, tự dựng khi AI không dùng
  // được). Hạn mức vẫn được đọc khi mở trang để câu dưới hàng nút nói đúng số lượt còn lại.
  lessonGameLoadAiQuota();
  const textButton = $('#lessonGameFromTextBtn');
  if (textButton)
    textButton.addEventListener('click', async () => {
      const title = ($('#lessonGamePasteTitle') || {}).value || '';
      const text = ($('#lessonGamePasteText') || {}).value || '';
      textButton.disabled = true;
      textButton.textContent = 'Đang tạo…';
      try {
        // #404: bản nháp — hàm dựng đã tự mở mục lục và nói trạng thái chưa lưu.
        await lessonGameCreateFromText(title, text);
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
  // #403: lưu / bỏ bản nháp chưa lưu, và mở giáo án nguồn.
  const saveDraft = $('#lessonSaveDraftBtn');
  if (saveDraft) saveDraft.addEventListener('click', () => lessonGameSaveDraft());
  const discardDraft = $('#lessonDiscardDraftBtn');
  if (discardDraft) discardDraft.addEventListener('click', () => lessonGameDiscardDraft());
  const sourceBtn = $('#lessonGameSourceBtn');
  if (sourceBtn) sourceBtn.addEventListener('click', () => lessonGameOpenSourcePlan());
  // #398: ba nút của màn hình bắt đầu.
  const startNext = $('#lessonStartBtn');
  if (startNext) startNext.addEventListener('click', () => lessonGameStartNext());
  const guide = $('#lessonGuideBtn');
  if (guide) guide.addEventListener('click', () => lessonGameShowGuide());
  const summary = $('#lessonSummaryBtn');
  if (summary) summary.addEventListener('click', () => lessonGameShowSummary());
}

/**
 * Điểm vào của trang danh sách: đọc dữ liệu MỘT lần rồi vẽ.
 *
 * Bản đầu tự nạp lại mỗi khi danh sách rỗng ⇒ vòng lặp vô hạn "Đang tải danh sách bài học…": nạp
 * xong, rỗng, vẽ, thấy rỗng lại nạp… Trạng thái trống chỉ có nghĩa khi `loaded` đã bật.
 */
function renderLessonGamesPage() {
  /* #397b — danh sách rỗng vì lần đọc ĐẦU xảy ra trước khi kho sẵn sàng thì `loaded` vẫn bật, và trang
     sẽ trống mãi dù kho có bài học (đo được: `listGameLessons` trả 1, danh sách vẽ 0, chỉ `render()` tay
     mới hiện). Một kết quả RỖNG vì thế có hạn dùng: quá 3 giây thì đọc lại khi mở trang. Danh sách có
     bài thì không đọc lại — không có vòng lặp. */
  const staleEmpty = lessonGamesState.loaded && !lessonGamesState.lessons.length &&
    (!lessonGamesState.loadedAt || Date.now() - lessonGamesState.loadedAt > 3000);
  if ((!lessonGamesState.loaded || staleEmpty) && !lessonGamesState.loading) {
    /* #397b — KHÔNG tự bật `loading` rồi mới gọi `lessonGamesLoad`: hàm đó trả về NGAY khi `loading`
       đang bật, nên việc đọc không bao giờ chạy và `loadedAt` không bao giờ được cập nhật ⇒ mỗi lần vẽ
       lại thấy "danh sách rỗng đã cũ" và đọc lại mãi: một vòng lặp làm treo giao diện (đo được: cửa sổ
       đứng, `Runtime.evaluate` không trả lời). Để chính `lessonGamesLoad` bật cờ và đặt `loadedAt`. */
    void lessonGamesLoad(true).then(() => {
      lessonGamesState.loaded = true;
      lessonGamesState.loading = false;
      lessonGamesState.loadedAt = Date.now();
      render();
    });
  }
  return renderLessonGames();
}

/**
 * #394 — sửa TỪNG CÂU HỎI của một chặng. Chỉ hiện với chặng mà nội dung là `game.questions` (Đấu
 * trường, Tình huống); ba trò còn lại giữ câu hỏi ở nơi khác nhau nên hiện đúng một câu nói ra điều đó
 * — không im lặng bỏ trống, để giáo viên không tưởng câu hỏi đã biến mất.
 */
function lessonEditQuestionsHtml(stage) {
  // #395: chặng ghép cặp có trình sửa RIÊNG (hai vế của từng cặp), không phải danh sách câu hỏi.
  const pairView = stage && stage.game && typeof gamePairEditView === 'function' ? gamePairEditView(stage.game) : null;
  if (pairView && pairView.supported) return lessonEditPairsHtml(stage, pairView);
  const view = stage && stage.game && typeof gameQuestionEditView === 'function' ? gameQuestionEditView(stage.game) : null;
  if (!view || !view.supported) {
    // #397: kho báu và đường đua giữ câu hỏi trong dữ liệu riêng — nhưng KHÔNG bỏ trống: nút "✎ Sửa trò
    // này" ở đầu chặng mở đúng trình soạn trò chơi, nên lời hứa trên màn hình vẫn có đường đi thật.
    return `<p class="lesson-edit-q-na">Chặng “${escapeHtml(LESSON_STAGE_GAME_LABELS[stage.gameType] || stage.gameType)}”: câu hỏi của trò này nằm trong dữ liệu riêng của nó. Bấm <strong>✎ Sửa trò này</strong> ở trên để sửa bằng trình soạn trò chơi (thêm câu, sửa đáp án, chọn minh họa).</p>`;
  }
  if (!view.questions.length) {
    return `<div class="lesson-edit-questions"><p class="lesson-edit-q-na">Chặng này chưa có câu hỏi nào.</p></div>`;
  }
  const rows = view.questions.map((question, index) => {
    const problem = questionDraftProblem(question);
    const options = (question.options || []).map((option) => `<span class="lesson-edit-opt">
          <input type="radio" name="correct-${escapeHtml(stage.id)}-${index}" data-question-correct="${escapeHtml(option.id)}" data-question-stage="${escapeHtml(stage.id)}" data-question-index="${index}" aria-label="Đáp án đúng: ${escapeHtml(option.id)}"${String(question.correctOptionId) === String(option.id) ? ' checked' : ''}>
          <input class="lesson-edit-opt-text" data-question-option="${escapeHtml(option.id)}" data-question-stage="${escapeHtml(stage.id)}" data-question-index="${index}" value="${escapeHtml(String(option.text || ''))}" placeholder="Phương án ${escapeHtml(option.id)}">
          <button type="button" class="btn btn-secondary btn-small lesson-edit-opt-drop" data-question-remove-option="${escapeHtml(option.id)}" data-question-stage="${escapeHtml(stage.id)}" data-question-index="${index}" title="Bỏ phương án này">−</button>
        </span>`).join('');
    return `<div class="lesson-edit-qrow" data-lesson-question="${escapeHtml(stage.id)}-${index}"${problem ? ' data-question-problem="1"' : ''}>
        <div class="lesson-edit-qrow-head">
          <strong>Câu ${index + 1}</strong>
          <button type="button" class="btn btn-secondary btn-small" data-question-remove-option="" data-question-remove-question="${index}" data-question-stage="${escapeHtml(stage.id)}" title="Xoá câu này">Xoá câu</button>
        </div>
        <textarea data-question-field="prompt" data-question-stage="${escapeHtml(stage.id)}" data-question-index="${index}" rows="2" placeholder="Đề câu hỏi">${escapeHtml(String(question.prompt || ''))}</textarea>
        <div class="lesson-edit-opts">${options}
          <button type="button" class="btn btn-secondary btn-small" data-question-add-option="" data-question-index="${index}" data-question-stage="${escapeHtml(stage.id)}" title="Thêm phương án">＋ phương án</button>
        </div>
        <input class="lesson-edit-q-hint" data-question-field="explanation" data-question-stage="${escapeHtml(stage.id)}" data-question-index="${index}" value="${escapeHtml(String(question.explanation || ''))}" placeholder="Giải thích khi chữa bài (không bắt buộc)">
        ${problem ? `<p class="lesson-edit-qproblem">${escapeHtml(problem)}</p>` : ''}
      </div>`;
  }).join('');
  return `<div class="lesson-edit-questions">
      <div class="lesson-edit-questions-head"><span>${view.questions.length} câu hỏi</span>
        <button type="button" class="btn btn-secondary btn-small" data-question-add="" data-question-stage="${escapeHtml(stage.id)}">＋ Thêm câu</button></div>
      ${rows}
    </div>`;
}

/**
 * #395 — sửa các CẶP GHÉP của một chặng: mỗi cặp là hai vế, sửa được từng chữ, thêm/xoá cặp (≥2).
 * Cặp thiếu chữ được tô viền + nói rõ vế nào trống — luật kiểm của bài học cần cả hai vế.
 */
function lessonEditPairsHtml(stage, view) {
  const rows = view.pairs.map((pair, index) => {
    const problem = pairDraftProblem(pair);
    return `<div class="lesson-edit-qrow lesson-edit-pairrow" data-lesson-pair="${escapeHtml(stage.id)}-${index}"${problem ? ' data-pair-problem="1"' : ''}>
        <div class="lesson-edit-qrow-head"><strong>Cặp ${index + 1}</strong>
          <button type="button" class="btn btn-secondary btn-small" data-pair-remove="${index}" data-pair-stage="${escapeHtml(stage.id)}" title="Xoá cặp này">Xoá cặp</button></div>
        <div class="lesson-edit-pair">
          <input data-pair-field="left" data-pair-stage="${escapeHtml(stage.id)}" data-pair-index="${index}" value="${escapeHtml(String(pair.left || ''))}" placeholder="Vế trái (ví dụ: Lá cây)">
          <span class="lesson-edit-pair-arrow" aria-hidden="true">↔</span>
          <input data-pair-field="right" data-pair-stage="${escapeHtml(stage.id)}" data-pair-index="${index}" value="${escapeHtml(String(pair.right || ''))}" placeholder="Vế phải (ví dụ: Quang hợp)">
        </div>
        ${problem ? `<p class="lesson-edit-qproblem">${escapeHtml(problem)}</p>` : ''}
      </div>`;
  }).join('');
  return `<div class="lesson-edit-questions">
      <div class="lesson-edit-questions-head"><span>${view.pairs.length} cặp ghép</span>
        <button type="button" class="btn btn-secondary btn-small" data-pair-add="" data-pair-stage="${escapeHtml(stage.id)}">＋ Thêm cặp</button></div>
      ${rows}
    </div>`;
}

/**
 * #393 — thêm MỘT chặng từ trò chơi có sẵn NGAY TRONG trình soạn: bổ sung một trò vào bài đã có mà
 * không phải ghép lại từ đầu. Một `<select>` + một nút, không mở hộp thoại thứ hai: giáo viên đang ở
 * giữa form sửa, một lớp phủ nữa chỉ làm họ mất chỗ đang đứng.
 */
function lessonEditLibraryHtml() {
  const candidates = lessonComposeCandidates();
  if (!candidates.length) {
    return `<p class="field-hint">Thư viện chưa có trò chơi nào dùng được để thêm vào bài học.</p>`;
  }
  const options = candidates
    .map((game) => `<option value="${escapeHtml(game.id)}">${escapeHtml(game.title)} — ${escapeHtml(LESSON_STAGE_GAME_LABELS[game.gameType] || game.gameType)} · ${game.questions} mục</option>`)
    .join('');
  return `<div class="lesson-edit-lib">
      <label class="field lesson-edit-lib-select"><span>Thêm một chặng từ Thư viện</span>
        <select id="lessonEditLibrarySelect">${options}</select></label>
      <button class="btn btn-secondary btn-small" id="lessonEditAddFromLibraryBtn">＋ Thêm chặng này</button>
    </div>`;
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
          <button class="btn btn-secondary btn-small" data-lesson-edit-game="${stage.id}" title="Sửa nội dung trò chơi của chặng này trong trình soạn trò chơi">✎ Sửa trò này</button>
          <button class="btn btn-secondary btn-small" data-lesson-remove="${stage.id}" title="Xoá chặng">${i18nText('lg.delete', 'Xoá')}</button>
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
      ${lessonEditQuestionsHtml(stage)}
    </li>`;
  }).join('');
  const objectivesText = (draft.objectives || []).join('\n');
  return `<section class="panel lesson-game-page lesson-edit-page" data-lesson-id="${draft.id}">
    <div class="section-head"><div class="section-head-label"><h3>✎ Sửa bài học</h3><span class="small"><span data-lesson-edit-total>${draft.totalMinutes}</span> phút · ${draft.stages.length} chặng</span></div></div>
    ${problemHtml}
    <div class="lesson-edit-grid">
      <label class="field lesson-edit-span2"><span>${i18nText('lg.lessonName', 'Tên bài học')}</span><input id="lessonEditTitle" value="${escapeHtml(draft.title)}"></label>
      <label class="field"><span>Môn</span><input id="lessonEditSubject" value="${escapeHtml(draft.subject)}" placeholder="VD: Tin học"></label>
      <label class="field"><span>Lớp</span><input id="lessonEditGrade" value="${escapeHtml(draft.grade)}" placeholder="VD: 7"></label>
      <label class="field lesson-edit-wide"><span>Mô tả</span><textarea id="lessonEditDescription" rows="2" placeholder="Một hai câu nói bài học này gồm những gì">${escapeHtml(draft.description)}</textarea></label>
      <label class="field lesson-edit-wide"><span>Mục tiêu chung (mỗi dòng một mục tiêu)</span><textarea id="lessonEditObjectives" rows="3" placeholder="VD: Nhận ra khái niệm AI&#10;Giải thích được vai trò của dữ liệu">${escapeHtml(objectivesText)}</textarea></label>
    </div>
    <ol class="lesson-edit-stages">${stageForms}</ol>
    ${lessonEditLibraryHtml()}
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
  // #394: câu hỏi của từng chặng. Sửa chữ ⇒ không vẽ lại trang (giữ con trỏ); thêm/xoá ⇒ cấu trúc đổi
  // nên có vẽ lại, và mọi nút ở đây được nối lại ngay sau lần vẽ đó.
  $('#pageContent').querySelectorAll('[data-question-field]').forEach((node) => {
    const handler = () => lessonGameEditQuestion(node.dataset.questionStage, node.dataset.questionIndex, node.dataset.questionField, node.value);
    node.addEventListener('input', handler);
  });
  $('#pageContent').querySelectorAll('[data-question-option]').forEach((node) => {
    node.addEventListener('input', () => lessonGameEditQuestionOption(
      node.dataset.questionStage, node.dataset.questionIndex, node.dataset.questionOption, node.value));
    node.addEventListener('change', () => lessonGameEditQuestionOption(
      node.dataset.questionStage, node.dataset.questionIndex, node.dataset.questionOption, node.value));
    if (node.dataset.questionRemoveOption) {
      node.addEventListener('click', () => lessonGameEditQuestionRemoveOption(
        node.dataset.questionStage, node.dataset.questionIndex, node.dataset.questionRemoveOption));
    }
  });
  $('#pageContent').querySelectorAll('[data-question-correct]').forEach((node) => {
    node.addEventListener('change', () => {
      if (!node.checked) return;
      lessonGameEditQuestionCorrect(node.dataset.questionStage, node.dataset.questionIndex, node.dataset.questionCorrect);
    });
  });
  $('#pageContent').querySelectorAll('[data-question-add]').forEach((button) => {
    button.addEventListener('click', () => lessonGameEditQuestionAdd(button.dataset.questionStage));
  });
  $('#pageContent').querySelectorAll('[data-question-remove-question]').forEach((button) => {
    button.addEventListener('click', () => lessonGameEditQuestionRemove(button.dataset.questionStage, button.dataset.questionRemoveQuestion));
  });
  $('#pageContent').querySelectorAll('[data-question-add-option]').forEach((button) => {
    button.addEventListener('click', () => lessonGameEditQuestionAddOption(button.dataset.questionStage, button.dataset.questionIndex));
  });
  $('#pageContent').querySelectorAll('[data-question-remove-option]').forEach((button) => {
    if (!button.dataset.questionRemoveOption) return;
    button.addEventListener('click', () => lessonGameEditQuestionRemoveOption(
      button.dataset.questionStage, button.dataset.questionIndex, button.dataset.questionRemoveOption));
  });
  // #395: hai vế của từng cặp ghép.
  // #397: mở trình soạn trò chơi cho đúng chặng này — một trình soạn, không phải bản sao thứ hai.
  $('#pageContent').querySelectorAll('[data-lesson-edit-game]').forEach((button) => {
    button.addEventListener('click', () => lessonGameEditStageInEditor(button.dataset.lessonEditGame));
  });
  $('#pageContent').querySelectorAll('[data-pair-field]').forEach((node) => {
    const handler = () => lessonGameEditPair(node.dataset.pairStage, node.dataset.pairIndex, node.dataset.pairField, node.value);
    node.addEventListener('input', handler);
  });
  $('#pageContent').querySelectorAll('[data-pair-add]').forEach((button) => {
    button.addEventListener('click', () => lessonGameEditPairAdd(button.dataset.pairStage));
  });
  $('#pageContent').querySelectorAll('[data-pair-remove]').forEach((button) => {
    button.addEventListener('click', () => lessonGameEditPairRemove(button.dataset.pairStage, button.dataset.pairRemove));
  });
  const addFromLibrary = $('#lessonEditAddFromLibraryBtn');
  const librarySelect = $('#lessonEditLibrarySelect');
  if (addFromLibrary && librarySelect) {
    addFromLibrary.addEventListener('click', () => {
      const picked = librarySelect.value;
      if (!picked) return;
      void lessonGameEditAddStageFromLibrary(picked);
    });
  }
  const saveBtn = $('#lessonEditSaveBtn');
  if (saveBtn) saveBtn.addEventListener('click', () => { void lessonGameSaveEdit(); });
  const cancelBtn = $('#lessonEditCancelBtn');
  if (cancelBtn) cancelBtn.addEventListener('click', () => lessonGameCancelEdit());
}
