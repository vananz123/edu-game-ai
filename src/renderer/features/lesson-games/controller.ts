// @ts-nocheck -- renderer classic script: dùng `desktop`, `state`, `render`, `toast` của sibling.
//
// #385 — "Bài học trò chơi": lớp điều phối (Game Lesson Controller).
//
// Bốn luật của lớp này, lấy thẳng từ yêu cầu §6/§7 của `docs/archive/specs/update_new.txt`:
//
//  1. **Không khoá chặng.** Mọi chặng đều bấm được ở mọi lúc; `status` chỉ để theo dõi, không phải
//     điều kiện vào. Không hàm nào ở đây kiểm tra "chặng trước đã xong chưa".
//  2. **Không tự chuyển chặng.** Chơi xong chỉ ghi trạng thái + mời giáo viên chọn; việc sang chặng
//     khác là một cú bấm của giáo viên.
//  3. **Không viết lại gameplay.** Chạy chặng = `playGame(stage.game)` — đúng hàm mà Thư viện dùng.
//     Các trò không biết gì về bài học; chúng chỉ báo "đã xong" qua `wireResultSession`.
//  4. **Tiến trình không sửa nội dung.** Ghi tiến trình đi qua `lesson-game:save-progress`; nội dung
//     chỉ đổi khi giáo viên lưu bài học.

const lessonGamesState = {
  /** Tóm tắt cho trang danh sách. */
  lessons: [],
  /** Bài học đang mở (đầy đủ) + tiến trình của nó. */
  open: null,
  /** Chặng đang chạy trong sân chơi, nếu có. */
  running: null,
  loading: false,
  /** Đã đọc xong danh sách ít nhất một lần ⇒ trạng thái rỗng mới có nghĩa. */
  loaded: false,
  /**
   * #387: hạn mức AI của tài khoản đang đăng nhập (`null` = chưa hỏi, `false` = chưa đăng nhập).
   * Có số này ngay trên trang thì giáo viên thấy "còn 5/10 lượt" TRƯỚC khi bấm, và khi hết lượt thì
   * nút khoá kèm lý do — thay vì bấm rồi mới biết.
   */
  aiQuota: undefined,
  /**
   * #388 — "chạy cả bài": giáo viên BẬT thì hết một chặng app tự sang chặng kế, hết chặng cuối thì
   * về mục lục. Mặc định TẮT, và mọi lần đóng sân chơi đều tắt nó: một chế độ tự chạy còn bật sau
   * khi giáo viên đã rời bài học sẽ tự mở trò tiếp theo giữa một tiết khác.
   */
  autoRun: false,
  /** #392: bảng chọn trò chơi có sẵn đang mở. */
  composeOpen: false,
  /**
   * #392: mã các trò đã chọn, THEO THỨ TỰ BẤM. Phải nằm trong state, không đọc từ DOM: thứ tự trong
   * DOM là thứ tự của Thư viện, không phải thứ tự giáo viên chọn — bản đầu đánh số theo DOM nên chọn
   * "trò thứ hai rồi trò thứ nhất" vẫn ra chặng 1 là trò thứ nhất (cổng bắt được: thứ tự 2,1).
   */
  composeOrder: [],
  /** Tăng mỗi lần bật/tắt: huỷ lượt chuyển chặng đang chờ (không có chuyển trễ "mồ côi"). */
  autoRunToken: 0,
  /** #385b: bản nháp đang sửa (null = chỉ xem mục lục). */
  editing: null,
  /** Mốc thời gian của lần đọc danh sách gần nhất (xem `renderLessonGamesPage`). */
  loadedAt: 0,
  /** Câu lỗi của luật kiểm, hiện ngay trên trang soạn. */
  editProblems: [],
  error: ''
};

async function lessonGamesLoad(force) {
  if (lessonGamesState.loading) return lessonGamesState.lessons;
  if (lessonGamesState.lessons.length && !force) return lessonGamesState.lessons;
  lessonGamesState.loading = true;
  try {
    const list = await desktop.call('listGameLessons');
    lessonGamesState.lessons = Array.isArray(list) ? list : [];
    lessonGamesState.error = '';
  } catch (error) {
    lessonGamesState.lessons = [];
    lessonGamesState.error = 'Không đọc được danh sách bài học: ' + (error && error.message ? error.message : error);
  } finally {
    lessonGamesState.loading = false;
    lessonGamesState.loaded = true;
    lessonGamesState.loadedAt = Date.now();
  }
  return lessonGamesState.lessons;
}

/** Mở một bài học: đọc đầy đủ nội dung + tiến trình rồi sang trang mục lục. */
async function lessonGameOpen(lessonId) {
  try {
    const payload = await desktop.call('getGameLesson', lessonId);
    if (!payload || !payload.lesson) {
      toast('Không tìm thấy bài học này.');
      return false;
    }
    /* #390: mở một bài học KHÁC thì mọi thứ của bài trước phải rơi lại: `running` (chặng đang chạy) và
       chế độ "chạy cả bài". Mã trò của chặng là `lesson-stage-1`... nên hai bài học khác nhau có mã
       trùng nhau; một `running` còn sót lại từ bài trước sẽ khiến chặng của bài MỚI không được ghi
       dấu (và tệ hơn: dấu rơi sang bài cũ). Đo được: sau khi tạo bài mới, `running.lessonId` vẫn là
       bài trước và `lessonStageFinished` im lặng bỏ qua. */
    if (!lessonGamesState.open || lessonGamesState.open.lesson.id !== (payload.lesson && payload.lesson.id)) {
      lessonGamesState.running = null;
      lessonGamesState.autoRun = false;
      lessonGamesState.autoRunToken += 1;
    }
    lessonGamesState.open = { lesson: payload.lesson, progress: payload.progress || null };
    // Mở một bài học là bắt đầu XEM nó: bản nháp sửa của bài khác (hoặc của lượt trước) phải bỏ đi,
    // nếu không trang sẽ mở thẳng vào form sửa của bài cũ.
    lessonGamesState.editing = null;
    lessonGamesState.editProblems = [];
    state.pageParent = 'lesson-games';
    navigate('lesson-game');
    return true;
  } catch (error) {
    toast('Không mở được bài học: ' + (error && error.message ? error.message : error));
    return false;
  }
}

/**
 * #404 — MỌI đường tạo đều mở một BẢN NHÁP chưa lưu.
 *
 * Trước đây "Tạo từ giáo án này", "Tạo bài học từ nội dung dán" và "Ghép từ trò có sẵn" ghi thẳng vào kho,
 * còn đường AI thì để nháp — ba đường, hai quy tắc, và giáo viên không thể đoán trước bài nào đã lưu. Nay
 * cả bốn đường đi qua đây: dựng bài, mở mục lục với dải "Bản nháp chưa lưu", và **chỉ** "Lưu bài học" mới
 * gọi `saveGameLesson`.
 */
function lessonDraftOpen(lesson, message) {
  if (!lesson) return null;
  lessonGamesState.open = { lesson, progress: null, unsaved: true };
  lessonGamesState.editing = null;
  lessonGamesState.editProblems = [];
  lessonGamesState.running = null;
  lessonGamesState.autoRun = false;
  lessonGamesState.autoRunToken += 1;
  state.pageParent = 'lesson-games';
  navigate('lesson-game');
  toast(message, 6500);
  return lesson;
}

/**
 * Tạo bài học từ một giáo án đã lưu. Tất cả việc "phân tích" nằm ở
 * `services/lesson/game-lesson-design.ts` và chạy offline, không gọi model — mọi câu hỏi bóc từ
 * chính câu văn của tài liệu.
 */
async function lessonGameCreateFromDocument(lessonId) {
  const document = await desktop.call('getLessonDocument', lessonId);
  if (!document || !String(document.text || '').trim()) {
    throw new Error('Giáo án này chưa có nội dung chữ để dựng bài học.');
  }
  const sections = lessonSectionsFromText(document.text);
  const lesson = designGameLesson({
    // #400: tên tệp `di-tim-le-song-…pdf` không phải tên bài học.
    title: lessonTitleFromSourceName(document.name),
    subject: '',
    grade: '',
    sourceLessonId: document.id || null,
    sourceName: document.name || '',
    sections,
    now: new Date().toISOString()
  });
  return lessonDraftOpen(lesson, 'Đã dựng bản nháp “' + String(lesson.title || '') + '” · ' +
    lesson.stages.length + ' chặng từ giáo án “' + String(document.name || '') +
    '”. Xem lại rồi bấm “Lưu bài học”.');
}

/** Tạo bài học bằng chữ dán tay: cùng bộ thiết kế, không cần tệp. */
async function lessonGameCreateFromText(title, text) {
  const clean = String(text || '').trim();
  if (!clean) throw new Error('Hãy dán nội dung bài học trước.');
  const lesson = designGameLesson({
    title: String(title || '').trim() || 'Bài học trò chơi',
    sections: lessonSectionsFromText(clean),
    now: new Date().toISOString()
  });
  return lessonDraftOpen(lesson, 'Đã dựng bản nháp “' + String(lesson.title || '') + '” · ' +
    lesson.stages.length + ' chặng từ nội dung dán. Xem lại rồi bấm “Lưu bài học”.');
}

/**
 * #420 — tải tệp lên NGAY TRONG trang tạo bài học.
 *
 * Trước đây muốn dựng bài học từ một tệp mới, giáo viên phải đi đường vòng: sang trang Giáo án, nhập tệp,
 * đợi lưu, quay lại đây, chọn đúng giáo án trong ô chọn rồi mới bấm tạo. Tệp ấy cũng chưa chắc đã nằm trong
 * ô chọn của trang này (danh sách đọc lúc mở trang). Nay một nút (hoặc kéo-thả) là đủ, và tệp vẫn được LƯU
 * vào kho Giáo án — không có đường tắt nào tạo ra một giáo án "chỉ sống trong bài học".
 *
 * Nguồn chữ đi đúng đường của nút "✨ Tạo bài học từ giáo án (AI)": điền vào ô dán rồi bấm chính nút ấy, nên
 * mọi nhánh (AI soạn được / hết lượt / chưa đăng nhập / AI lỗi ⇒ tự dựng) giữ nguyên một chỗ.
 */
async function lessonGameImportIntoDraft(source) {
  const name = String((source && source.name) || 'Bài học tải lên');
  const text = String((source && source.text) || '');
  if (text.trim().length < 40) {
    toast('Tệp này quá ngắn để dựng bài học (cần ít nhất 40 ký tự chữ). Hãy chọn tệp khác.');
    return false;
  }
  const ext = (name.split('.').pop() || 'txt').toLowerCase();
  try {
    await desktop.call('saveLessonDocument', {
      name,
      ext,
      text,
      characters: text.length,
      sizeBytes: Number(source && source.sizeBytes) || text.length
    });
    // Danh sách giáo án của trang này phải có tệp vừa nhập: nếu không, giáo viên quay lại trang tạo sẽ không
    // thấy nó trong ô "Giáo án đã lưu" và tưởng lần nhập vừa rồi đã mất.
    const library = await desktop.call('listLessonLibrary').catch(() => null);
    if (Array.isArray(library)) state.lessonLibrary = library;
  } catch (error) {
    toast('Không lưu được tệp vào kho giáo án: ' + (error && error.message ? error.message : error));
    return false;
  }
  const titleInput = document.getElementById('lessonGamePasteTitle');
  const textInput = document.getElementById('lessonGamePasteText');
  if (titleInput) titleInput.value = lessonTitleFromSourceName(name);
  if (textInput) textInput.value = text;
  toast('Đã nhập “' + name + '” (' + Number(text.length).toLocaleString('vi-VN') + ' ký tự) — đang dựng bài học…');
  const planButton = document.getElementById('lessonGameFromPlanBtn');
  if (planButton) planButton.click();
  return true;
}

/** Nút "Tải tệp lên": hộp chọn tệp của hệ điều hành (cùng đường nhập tệp của trang Giáo án). */
async function lessonGameUploadFile() {
  try {
    const doc = await desktop.call('importDocument');
    if (!doc) return false; // giáo viên đóng hộp chọn tệp — không phải lỗi
    return await lessonGameImportIntoDraft({
      name: doc.name, text: doc.text, characters: doc.characters, sizeBytes: doc.sizeBytes
    });
  } catch (error) {
    toast('Không nhập được tệp: ' + (error && error.message ? error.message : error));
    return false;
  }
}

/** Kéo-thả tệp vào ô của trang tạo bài học. */
async function handleLessonCreateDrop(event) {
  try {
    if (event && event.preventDefault) event.preventDefault();
    const zone = document.getElementById('lessonCreateDropzone');
    if (zone) zone.classList.remove('is-over');
    const file = event && event.dataTransfer && event.dataTransfer.files && event.dataTransfer.files[0];
    const filePath = file && file.path;
    if (!filePath) {
      toast('Không lấy được đường dẫn tệp. Hãy dùng nút “Tải tệp lên”.');
      return false;
    }
    const doc = await desktop.call('importDocumentFromPath', filePath);
    if (!doc) return false;
    return await lessonGameImportIntoDraft({
      name: doc.name, text: doc.text, characters: doc.characters, sizeBytes: doc.sizeBytes
    });
  } catch (error) {
    toast('Không nhập được tệp: ' + (error && error.message ? error.message : error));
    return false;
  }
}
window.handleLessonCreateDrop = handleLessonCreateDrop;

/**
 * Chia chữ thành "phần": tiêu đề dòng ngắn (không có dấu chấm cuối) mở một phần mới, các dòng còn
 * lại là thân. Không có tiêu đề nào thì cả tài liệu là một phần — bộ thiết kế vẫn bóc được câu.
 */
function lessonSectionsFromText(text) {
  const lines = String(text || '').split(/\r?\n/u).map((line) => line.trim()).filter(Boolean);
  const sections = [];
  let current = { heading: '', text: '' };
  for (const line of lines) {
    const shortLine = line.length <= 70 && !/[.!?…]$/u.test(line);
    if (shortLine && current.text) {
      sections.push(current);
      current = { heading: line, text: '' };
      continue;
    }
    if (shortLine && !current.heading) {
      current.heading = line;
      continue;
    }
    current.text = current.text ? current.text + ' ' + line : line;
  }
  if (current.text) sections.push(current);
  return sections.length ? sections : [{ heading: '', text: String(text || '').trim() }];
}

async function lessonGameDelete(lessonId, title) {
  const ok = await confirmAction('Xoá bài học “' + (title || 'này') + '”? Nội dung bài học và tiến trình các chặng sẽ mất.');
  if (!ok) return false;
  await desktop.call('deleteGameLessons', [lessonId]);
  lessonGamesState.lessons = lessonGamesState.lessons.filter((entry) => entry.id !== lessonId);
  if (lessonGamesState.open && lessonGamesState.open.lesson.id === lessonId) lessonGamesState.open = null;
  toast('Đã xoá bài học.');
  render();
  return true;
}

async function lessonGamePinProgress(lessonId, progress) {
  // Vào state TRƯỚC khi ghi đĩa: lần vẽ ngay sau đó phải thấy trạng thái mới. Bản đầu chỉ gán sau
  // `await`, nên mục lục vẽ lại vẫn nói "Đang chơi" dù chặng vừa xong (cổng bắt được).
  if (lessonGamesState.open && lessonGamesState.open.lesson.id === lessonId) {
    lessonGamesState.open.progress = progress;
  }
  /* Tiến trình vừa đổi ⇒ bản tóm tắt trong danh sách đã cũ. Cập nhật NGAY trong bộ nhớ (thẻ phải
     đúng ở lần vẽ kế tiếp, kể cả khi lần đọc đĩa trước đó còn đang chạy) và đánh dấu để lần mở trang
     danh sách sau đọc lại từ đĩa. Bản đầu chỉ đánh dấu `loaded = false`, nên một lượt đọc cũ đang
     chạy có thể ghi đè bằng dữ liệu trước đó — thẻ vẫn nói "0/x đã xong" (cổng bắt được). */
  if (lessonGamesState.open && lessonGamesState.open.lesson.id === lessonId) {
    const index = lessonGamesState.lessons.findIndex((entry) => entry.id === lessonId);
    if (index >= 0) lessonGamesState.lessons[index] = summarizeGameLesson(lessonGamesState.open.lesson, progress);
  }
  lessonGamesState.loaded = false;
  /* #404 — bản nháp CHƯA có trong `game_lessons`, mà `game_lesson_progress` có khoá ngoại tới đó: ghi
     tiến trình cho nó sẽ hỏng và làm hiện một câu lỗi giữa giờ dạy. Giữ tiến trình trong bộ nhớ; nó được
     ghi ra đĩa ngay khi giáo viên bấm "Lưu bài học" (`lessonGameSaveDraft`). */
  if (lessonGamesState.open && lessonGamesState.open.lesson.id === lessonId && lessonGamesState.open.unsaved) return;
  try {
    await desktop.call('saveLessonProgress', progress);
  } catch (error) {
    // Không lưu được tiến trình KHÔNG được chặn giáo viên đang dạy: chặng vẫn chạy, chỉ mất dấu.
    toast('Chưa lưu được tiến trình chặng: ' + (error && error.message ? error.message : error));
  }
}

/**
 * Bắt đầu một chặng — kể cả chặng 3 khi chưa chơi chặng 1.
 *
 * Ghi `started` TRƯỚC khi mở sân chơi để mục lục đã đúng nếu máy chiếu đang mở; `playGame` là
 * đúng đường của Thư viện, không có nhánh chơi riêng nào cho bài học.
 */
async function lessonGameStartStage(stageId) {
  const open = lessonGamesState.open;
  if (!open || !open.lesson) return false;
  const stage = (open.lesson.stages || []).find((entry) => entry.id === stageId);
  if (!stage) {
    toast('Không tìm thấy chặng này.');
    return false;
  }
  const now = new Date().toISOString();
  const progress = recordStageProgress(open.progress, open.lesson.id, stageId, { kind: 'started' }, now);
  await lessonGamePinProgress(open.lesson.id, progress);
  lessonGamesState.running = { lessonId: open.lesson.id, stageId: stage.id, gameId: String(stage.game && stage.game.id || ''), title: stage.title };
  /* #433 — cờ `EDUGAME_PLAYER_UI=1`: chặng chạy trong TIẾN TRÌNH player. Snapshot đi kèm vì trò của chặng
     KHÔNG nằm trong thư viện (id `lesson-stage-N`) — đọc theo id sẽ là "Không tìm thấy trò chơi" giữa giờ dạy.
     Cờ tắt (mặc định) ⇒ đường cũ `playGame` y nguyên. */
  // Cờ phải đọc Ở ĐÂY nữa: `window.egPlayerUi` được đặt lười ở lần bấm "Chơi" đầu tiên của THƯ VIỆN, nên
  // với giáo viên vào thẳng trang bài học (đúng đường dạy học) cờ vẫn `undefined` ⇒ chặng lặng lẽ chạy
  // trong cửa sổ chính. Đọc lười + nhớ, cùng một nguồn `app:info` như thư viện.
  if (typeof window.egPlayerUi === 'undefined') {
    try {
      const info = await desktop.call('appInfo');
      window.egPlayerUi = Boolean(info && (info.playerUi === true || info.player_ui === true));
    } catch (error) {
      window.egPlayerUi = false;
    }
  }
  if (window.egPlayerUi === true) {
    try {
      await desktop.call('playerLaunch', { gameId: String(stage.game && stage.game.id || ''), game: stage.game });
      /* #435 — cửa sổ chơi là một TIẾN TRÌNH khác: khi nó đóng, không có `wireResultSession` nào chạy
         trong cửa sổ chính, nên chặng sẽ không bao giờ được đánh dấu xong và giáo viên không thấy lời mời
         "Sang Chặng 2". Theo dõi `playerStatus` rồi ĐỐI SOÁT với phiên mà app chính vừa ghi — dùng đúng
         `lessonStageFinished` của đường trong-cửa-sổ, nên luật tính điểm/ghi tiến trình vẫn một nơi. */
      lessonGameWatchPlayerStage(stage);
      render();
      return true;
    } catch (error) {
      lessonGamesState.running = null;
      toast('Không mở được cửa sổ chơi: ' + ((error && error.message) || error));
      return false;
    }
  }
  const started = playGame(stage.game, { fullscreen: false });
  if (started) {
    /* #385c — "Tiếp tục": quay lại đúng câu đã dừng với đúng sổ điểm đã có. `playGame` luôn mở từ
       câu 1, nên chỗ này là nơi duy nhất đặt lại vị trí; điểm trên bảng được vẽ lại từ chính
       `state.gameAnswers` ⇒ không có đường tính điểm thứ hai. */
    const resume = open.progress && open.progress.stages && open.progress.stages[stageId]
      ? open.progress.stages[stageId].resume
      : null;
    const template = String((stage.game && stage.game.template) || '');
    if (resume && Array.isArray(resume.answers) && resume.answers.length &&
      (template === 'quiz' || template === 'scenario')) {
      state.gameAnswers = JSON.parse(JSON.stringify(resume.answers));
      state.gameIndex = Math.min(Math.max(0, Number(resume.gameIndex) || 0), (stage.game.questions || []).length - 1);
      renderQuestion();
      syncScoreChip();
      toast('Tiếp tục chặng ở câu ' + (state.gameIndex + 1) + '.');
    }
  }
  if (!started) {
    lessonGamesState.running = null;
    toast('Chặng này chưa chạy được: nội dung trò chơi chưa hợp lệ. Hãy mở trình soạn để sửa.');
    return false;
  }
  render();
  return true;
}

// --- #388: chế độ "chạy cả bài" ---------------------------------------------------------------

/** Mã chặng kế tiếp trong bài học, hoặc chuỗi rỗng nếu đang ở chặng cuối. */
function lessonGameNextStageId(lesson, stageId) {
  const stages = (lesson && lesson.stages) || [];
  const index = stages.findIndex((stage) => stage.id === stageId);
  if (index < 0 || index + 1 >= stages.length) return '';
  return stages[index + 1].id;
}

/** Vị trí 1-based của một chặng, và tổng số chặng — cho câu "chặng 2/5". */
function lessonGameStagePosition(lesson, stageId) {
  const stages = (lesson && lesson.stages) || [];
  const index = stages.findIndex((stage) => stage.id === stageId);
  return { position: index >= 0 ? index + 1 : 0, total: stages.length };
}

/** Bật "chạy cả bài" và mở NGAY chặng 1 (yêu cầu: tự chạy từ chặng 1 đến chặng cuối). */
async function lessonGameStartAutoRun() {
  const open = lessonGamesState.open;
  if (!open || !open.lesson) return false;
  const stages = lessonStagesOf(open.lesson);
  if (!stages.length) {
    toast('Bài học này chưa có chặng nào để chạy.');
    return false;
  }
  lessonGamesState.autoRun = true;
  lessonGamesState.autoRunToken += 1;
  render();
  toast('Chạy liên tục: chặng 1/' + stages.length + ' — hết một chặng sẽ tự sang chặng kế.');
  return lessonGameStartStage(stages[0].id);
}

/** Tắt "chạy cả bài". Huỷ luôn lượt chuyển chặng đang chờ. */
function lessonGameStopAutoRun(announce) {
  const wasOn = lessonGamesState.autoRun;
  lessonGamesState.autoRun = false;
  lessonGamesState.autoRunToken += 1;
  if (announce && wasOn) toast('Đã tắt chạy liên tục — chặng tiếp theo sẽ không tự mở.');
  if (state.page === 'lesson-game') render();
}

/**
 * Chặng vừa xong trong chế độ chạy liên tục: chờ một nhịp để giáo viên kịp đọc bảng điểm rồi mở
 * chặng kế. Chờ bằng `setTimeout` + DẤU (token) chứ không bằng `await` trong luồng ghi tiến trình:
 * giáo viên có thể bấm "Dừng" hoặc đóng sân chơi trong lúc chờ, và lượt chuyển trễ phải chết theo.
 */
function lessonGameScheduleNextStage(lesson, finishedStageId) {
  const nextId = lessonGameNextStageId(lesson, finishedStageId);
  const token = ++lessonGamesState.autoRunToken;
  if (!nextId) {
    lessonGamesState.autoRun = false;
    const stages = lessonStagesOf(lesson);
    if (state.page === 'lesson-game') render();
    toast('Đã chạy hết ' + stages.length + ' chặng. Điểm từng chặng ở mục lục.');
    return;
  }
  const position = lessonGameStagePosition(lesson, nextId);
  setTimeout(() => {
    // Huỷ nếu giáo viên đã tắt, đã đóng sân chơi, hoặc đã bấm một chặng khác trong lúc chờ.
    if (!lessonGamesState.autoRun || lessonGamesState.autoRunToken !== token) return;
    const running = lessonGamesState.running;
    if (running && String(running.stageId) !== String(finishedStageId)) return;
    if (state.page !== 'lesson-game') return;
    /* #410 — chuyển chặng tự động phải NÓI nó đang đi đâu. Một dòng "Chặng 2/3" trống tên là thứ dễ
       trôi qua mắt nhất ở màn hình thứ hai của lớp; thêm tên chặng để giáo viên nhận ra bài đang chạy. */
    const nextStage = lessonStagesOf(lesson).find((stage) => stage.id === nextId);
    const nextTitle = nextStage && nextStage.title ? String(nextStage.title).trim() : '';
    // #411 — dòng báo tự chuyển chặng cũng phải nói TRÒ GÌ, cùng thứ tự với khung "Chuyển chặng".
    const nextLabel = nextStage ? (lessonStageGameLabel(nextStage.gameType)) : '';
    toast('Sang Chặng ' + position.position + '/' + position.total +
      (nextLabel ? ' · ' + nextLabel : '') + (nextTitle ? ' — ' + nextTitle : ''));
    lessonGameStartStage(nextId);
  }, 2200);
}

/**
 * #435 — chặng đang chạy trong TIẾN TRÌNH player: chờ nó đóng rồi ĐỐI SOÁT với phiên vừa được ghi.
 *
 * Vì sao phải đối soát chứ không "biết" là xong: cửa sổ chơi có thể bị đóng giữa ván (Esc, X, giáo viên
 * bấm nhầm) — khi đó KHÔNG có phiên nào, và chặng phải quay về `interrupted`, không được ghi như đã học
 * xong. Chỉ một nguồn sự thật: bảng phiên trong app chính.
 */
function lessonGameWatchPlayerStage(stage) {
  if (!stage || !stage.game) return;
  const stageId = String(stage.id || '');
  const gameId = String(stage.game.id || '');
  const startedAt = Date.now();
  const tick = async () => {
    const current = lessonGamesState.running;
    // Giáo viên đã đóng bài học / bấm chặng khác trong lúc chờ: dừng theo dõi, không ghi nhầm chặng.
    if (!current || String(current.stageId) !== stageId || String(current.gameId || '') !== gameId) return;
    let running = false;
    try {
      const status = await desktop.call('playerStatus');
      running = Boolean(status && status.running);
    } catch (error) {
      running = false;
    }
    if (running) {
      setTimeout(tick, 700);
      return;
    }
    const open = lessonGamesState.open;
    if (!open || !open.lesson || String(open.lesson.id) !== String(current.lessonId)) return;
    let latest = null;
    try {
      const library = await desktop.call('getLibrary');
      const sessions = ((library && library.sessions) || [])
        .filter((row) => row && String(row.gameId || '') === gameId)
        .filter((row) => {
          const when = Date.parse(String(row.completedAt || row.createdAt || '')) || 0;
          return when >= startedAt - 10000;
        });
      sessions.sort((a, b) => (Date.parse(String(b.createdAt || '')) || 0) - (Date.parse(String(a.createdAt || '')) || 0));
      latest = sessions[0] || null;
    } catch (error) {
      latest = null; // Mất dấu không được chặn giáo viên đang dạy.
    }
    if (!latest) {
      /* Không có phiên ⇒ ván bị đóng giữa đường. Ghi `interrupted` để mục lục nói đúng sự thật. */
      const progress = recordStageProgress(open.progress, open.lesson.id, stageId, { kind: 'interrupted' }, new Date().toISOString());
      void lessonGamePinProgress(open.lesson.id, progress);
      if (state.page === 'lesson-game') render();
      return;
    }
    lessonStageFinished(stage.game, { points: latest.points, max: latest.max });
    const after = lessonGamesState.open;
    const progress = after && after.progress && after.progress.stages ? after.progress.stages[stageId] : null;
    if (!lessonGamesState.autoRun && after && after.lesson && progress) {
      lessonStageCompleteNotice(after.lesson, stageId, progress);
    }
  };
  setTimeout(tick, 900);
}

/**
 * Trò vừa chạy xong (được gọi từ `wireResultSession` của mọi trò, nên không trò nào phải biết về
 * bài học). Ghi dấu hoàn thành; nếu giáo viên đã bật "chạy cả bài" thì mời chặng kế, còn không thì
 * đứng yên và để giáo viên chọn (mặc định như #385).
 */
function lessonStageFinished(game, summary) {
  const running = lessonGamesState.running;
  if (!running || !game) return;
  // Khớp theo `gameId` của chặng đang chạy; trò chơi lại (nút "Chơi lại") vẫn là chính chặng đó nên
  // cùng một id. Khác id ⇒ một trò khác đang chạy, không phải chặng của bài học.
  if (running.gameId && game.id && String(game.id) !== String(running.gameId)) return;
  const open = lessonGamesState.open;
  if (!open || open.lesson.id !== running.lessonId) return;
  /* Mã trò của một chặng chỉ là `lesson-stage-N`, nên nó KHÔNG chứng minh trò này thuộc bài học đang
     mở. Kiểm thêm: chặng đang chạy phải thật sự mang trò đó. Không khớp ⇒ không ghi gì (một dấu sai
     bài học còn tệ hơn một dấu thiếu). */
  const stageOfRunning = (open.lesson.stages || []).find((stage) => stage.id === running.stageId);
  if (!stageOfRunning || !stageOfRunning.game || String(stageOfRunning.game.id) !== String(game.id || '')) return;
  const now = new Date().toISOString();
  const points = Number(summary && summary.points);
  const maxPoints = Number(summary && summary.max);
  const progress = recordStageProgress(
    open.progress,
    open.lesson.id,
    running.stageId,
    { kind: 'finished', points: Number.isFinite(points) ? points : undefined, maxPoints: Number.isFinite(maxPoints) ? maxPoints : undefined },
    now
  );
  void lessonGamePinProgress(open.lesson.id, progress);
  if (state.page === 'lesson-game') render();
  if (lessonGamesState.autoRun) lessonGameScheduleNextStage(open.lesson, running.stageId);
}

/**
 * #399 — thông báo chuyển chặng sau khi đóng màn kết quả của một chặng ĐÃ XONG.
 *
 * Mẫu thiết kế (docs/archive/nextc.png): "Hoàn thành Chặng N: …" + một dòng nói đã làm được gì, rồi
 * hai nút — đi tiếp chặng sau, hoặc về mục lục. Đây là chỗ DUY NHẤT báo chuyển chặng khi giáo viên chạy
 * từng chặng; ở chế độ "Chạy cả bài" thì KHÔNG hiện, vì ở đó việc chuyển chặng đã tự xảy ra sau 2,2 giây
 * và một khung chờ bấm sẽ mâu thuẫn với chính chế độ ấy.
 */
function lessonStageCompleteNotice(lesson, stageId, progress) {
  if (!lesson || state.page !== 'lesson-game') return false;
  const stages = lessonStagesOf(lesson);
  const index = stages.findIndex((stage) => stage.id === stageId);
  if (index < 0) return false;
  const stage = stages[index];
  const next = stages[index + 1] || null;
  /* #411 — câu chuyển chặng phải nói chặng kế là TRÒ GÌ, không chỉ số thứ tự và tên chặng: giáo viên
     đứng trước lớp cần biết mình sắp mở "ghép cặp" hay "đường đua" để kịp dặn học sinh. Nhãn lấy từ
     `LESSON_STAGE_GAME_LABELS` — cùng bảng mà mục lục và trình soạn đang dùng, nên ba màn không lệch. */
  const nextLabel = next ? (lessonStageGameLabel(next.gameType)) : '';
  const points = progress && Number.isFinite(Number(progress.lastPoints)) ? Number(progress.lastPoints) : null;
  const max = progress && Number.isFinite(Number(progress.lastMaxPoints)) ? Number(progress.lastMaxPoints) : null;
  const scoreLine = points === null ? '' : ` · <strong>${points}${max ? '/' + max : ''} điểm</strong>`;
  const body = `<div class="lesson-complete-panel" role="dialog" aria-modal="true" aria-label="Hoàn thành chặng">
    <div class="lesson-complete-head">🎉 Hoàn thành Chặng ${index + 1}: ${escapeHtml(stage.title)}</div>
    <p class="lesson-complete-body">${escapeHtml(lessonStageContentSummary(stage))} đã xong${scoreLine}${
      next ? `<br><span class="lesson-complete-next">Tiếp theo: Chặng ${index + 2} · ${escapeHtml(nextLabel)} — ${escapeHtml(next.title)}</span>` : '<br><span class="lesson-complete-next">Đây là chặng cuối của bài học.</span>'}</p>
    <div class="lesson-complete-actions">
      <button class="btn btn-primary" data-lesson-complete-next="${next ? escapeHtml(next.id) : ''}">${next ? 'Sang Chặng ' + (index + 2) + ' →' : 'Xong ✓'}</button>
      <button class="btn btn-secondary" data-lesson-complete-home>🏠 Về mục lục</button>
    </div>
  </div>`;
  // Tiêu đề khung KHÔNG lặp lại câu của thân khung (bản đầu ghi "🎉 Hoàn thành chương" rồi thân khung
  // cũng mở bằng "🎉 Hoàn thành Chặng 1": hai dòng cùng một ý, ảnh chụp bắt được).
  lessonInfoOpen('Chuyển chặng', body);
  return true;
}

/** Đóng sân chơi một chặng mà chưa xong: đánh dấu "gián đoạn" để mục lục nói đúng sự thật. */
function lessonStageInterrupted() {
  const running = lessonGamesState.running;
  const open = lessonGamesState.open;
  // #399: đóng màn kết quả của một chặng ĐÃ XONG là lúc báo chuyển chặng — nhưng không phải khi đang
  // "Chạy cả bài" (ở đó chuyển chặng tự động, xem lessonStageCompleteNotice).
  const wasAutoRun = lessonGamesState.autoRun;
  lessonGamesState.running = null;
  // Đóng sân chơi là hết "chạy cả bài": chế độ này không được sống qua một tiết khác.
  lessonGamesState.autoRun = false;
  lessonGamesState.autoRunToken += 1;
  if (!running || !open || open.lesson.id !== running.lessonId) return;
  const stageProgress = open.progress && open.progress.stages ? open.progress.stages[running.stageId] : null;
  if (!stageProgress) return;
  if (stageProgress.status === 'completed') {
    if (!wasAutoRun) lessonStageCompleteNotice(open.lesson, running.stageId, stageProgress);
    return;
  }
  const now = new Date().toISOString();
  let progress = recordStageProgress(open.progress, open.lesson.id, running.stageId, { kind: 'interrupted' }, now);
  /* #385c: chụp lại chỗ đang chơi để "Tiếp tục" mở đúng câu ấy. Chỉ trò dạng danh sách câu hỏi
     (quiz/tình huống) mới khôi phục được vị trí; với ghép cặp/kho báu/đường đua thì chặng chơi lại
     từ đầu — một ảnh chụp nửa vời của ba trò đó sẽ làm giáo viên tưởng đã quay lại đúng chỗ. */
  const template = String((state.currentGame && state.currentGame.template) || '');
  if ((template === 'quiz' || template === 'scenario') && Array.isArray(state.gameAnswers)) {
    const snapshot = {
      gameIndex: Math.max(0, Number(state.gameIndex) || 0),
      answers: JSON.parse(JSON.stringify(state.gameAnswers)),
      updatedAt: now
    };
    const stageEntry = Object.assign({}, progress.stages[running.stageId], { resume: snapshot, updatedAt: now });
    progress = Object.assign({}, progress, {
      stages: Object.assign({}, progress.stages, { [running.stageId]: stageEntry }),
      updatedAt: now
    });
  }
  void lessonGamePinProgress(open.lesson.id, progress);
  // Mục lục đang mở phải nói đúng NGAY: đóng sân chơi không kéo theo một lần vẽ nào khác.
  if (state.page === 'lesson-game') render();
}

// --- #385b: trình soạn bài học (sửa trước khi lưu) ---------------------------------------------
//
// Yêu cầu §9 của spec: giáo viên phải xem và sửa được bài học TRƯỚC khi xác nhận lưu — sửa tên/mô
// tả/mục tiêu, sửa từng chặng, đổi loại trò, thêm/xoá/sắp chặng, và **không lưu được một chặng sai**.
//
// Bản nháp nằm ở `editing` (một bản sao sâu) nên bấm "Huỷ" là mọi thứ trở lại như cũ, và mục lục
// đang chạy không bị ảnh hưởng. Luật kiểm là `validateGameLesson` của game-engine — cùng luật mà
// lúc lưu trên đĩa dùng, không có bộ kiểm thứ hai.

/** Bắt đầu sửa: sao chép sâu bài học đang mở (không sửa chính nó). */
function lessonGameStartEdit() {
  const open = lessonGamesState.open;
  if (!open || !open.lesson) return false;
  lessonGamesState.editing = JSON.parse(JSON.stringify(open.lesson));
  lessonGamesState.editProblems = [];
  render();
  return true;
}

function lessonGameCancelEdit() {
  lessonGamesState.editing = null;
  lessonGamesState.editProblems = [];
  render();
}

/** Sửa một trường của bài học hoặc của một chặng. `field` là tên trường thật trong dữ liệu. */
function lessonGameEditField(stageId, field, value) {
  const draft = lessonGamesState.editing;
  if (!draft) return;
  if (!stageId) {
    draft[field] = value;
    if (field === 'objectives') draft.objectives = String(value || '').split('\n').map((line) => line.trim()).filter(Boolean);
  } else {
    const stage = (draft.stages || []).find((entry) => entry.id === stageId);
    if (!stage) return;
    stage[field] = field === 'durationMinutes' ? Math.max(1, Math.min(120, Number(value) || 1)) : value;
  }
  // Không vẽ lại cả trang khi gõ: chỉ cập nhật tổng thời lượng + xoá danh sách lỗi cũ.
  lessonGamesState.editProblems = [];
  const total = (draft.stages || []).reduce((sum, stage) => sum + (Number(stage.durationMinutes) || 0), 0);
  draft.totalMinutes = total;
  const totalNode = document.querySelector('[data-lesson-edit-total]');
  if (totalNode) totalNode.textContent = String(total);
}

/** Thêm một chặng TRỐNG có nội dung hợp lệ tối thiểu, để giáo viên thấy ngay là phải soạn tiếp. */
function lessonGameEditAddStage() {
  const draft = lessonGamesState.editing;
  if (!draft) return;
  const index = (draft.stages || []).length + 1;
  draft.stages.push({
    id: lessonStageId(index),
    order: index,
    phase: 'luyen-tap',
    title: 'Chặng mới ' + index,
    objective: '',
    description: '',
    durationMinutes: 5,
    gameType: 'quiz',
    reason: '',
    game: {
      id: 'lesson-stage-' + index,
      title: draft.title + ' — Chặng mới ' + index,
      subject: draft.subject || '',
      grade: draft.grade || '',
      topic: draft.title,
      template: 'quiz',
      description: '',
      questions: [
        {
          id: 'q1',
          type: 'multiple-choice',
          prompt: 'Hãy soạn câu hỏi cho chặng này',
          options: [ { id: 'a', text: 'Đúng' }, { id: 'b', text: 'Sai' } ],
          correctOptionId: 'a',
          explanation: '',
          points: 100
        }
      ],
      tags: ['bài học trò chơi'],
      sourceName: draft.sourceName || '',
      createdAt: new Date().toISOString(),
      gameSetup: { scoringMode: 'tra-loi:thi-dau' }
    }
  });
  draft.totalMinutes = draft.stages.reduce((sum, stage) => sum + (Number(stage.durationMinutes) || 0), 0);
  render();
}

function lessonGameEditRemoveStage(stageId) {
  const draft = lessonGamesState.editing;
  if (!draft || (draft.stages || []).length <= 1) {
    toast('Bài học phải còn ít nhất một chặng.');
    return;
  }
  draft.stages = draft.stages.filter((entry) => entry.id !== stageId);
  lessonGameEditReorder();
}

function lessonGameEditMove(stageId, delta) {
  const draft = lessonGamesState.editing;
  if (!draft) return;
  const index = draft.stages.findIndex((entry) => entry.id === stageId);
  const target = index + delta;
  if (index < 0 || target < 0 || target >= draft.stages.length) return;
  const [moved] = draft.stages.splice(index, 1);
  draft.stages.splice(target, 0, moved);
  lessonGameEditReorder();
}

/** Đánh lại `order` + tổng thời lượng sau khi thêm/xoá/đổi thứ tự, rồi vẽ lại. */
function lessonGameEditReorder() {
  const draft = lessonGamesState.editing;
  if (!draft) return;
  draft.stages.forEach((stage, index) => {
    stage.order = index + 1;
  });
  draft.totalMinutes = draft.stages.reduce((sum, stage) => sum + (Number(stage.durationMinutes) || 0), 0);
  lessonGamesState.editProblems = [];
  render();
}

/**
 * Đổi loại trò của một chặng. Dùng `convertStageGameType` (game-engine) để **không giữ lại dữ liệu
 * không hợp schema mới**; sau đó luật kiểm sẽ nói thẳng nếu chặng còn thiếu nội dung.
 */
function lessonGameEditGameType(stageId, gameType) {
  const draft = lessonGamesState.editing;
  if (!draft) return;
  const index = draft.stages.findIndex((entry) => entry.id === stageId);
  if (index < 0) return;
  draft.stages[index] = convertStageGameType(draft.stages[index], gameType);
  lessonGamesState.editProblems = validateGameLesson(draft);
  render();
}

/** Lưu bản nháp: luật kiểm chạy TRƯỚC, lỗi thì hiện tại chỗ và không ghi gì. */
async function lessonGameSaveEdit() {
  const draft = lessonGamesState.editing;
  if (!draft) return false;
  const problems = validateGameLesson({ ...draft, totalMinutes: draft.totalMinutes });
  if (problems.length) {
    lessonGamesState.editProblems = problems;
    render();
    toast('Chưa lưu được: bài học còn ' + problems.length + ' chỗ cần sửa.');
    return false;
  }
  try {
    const saved = await desktop.call('saveGameLesson', draft);
    lessonGamesState.editing = null;
    lessonGamesState.editProblems = [];
    // #404: lưu bài học ở trình soạn chính là ghi ra đĩa ⇒ bản nháp hết là nháp, dải cảnh báo phải tắt.
    lessonGamesState.open = { lesson: saved, progress: lessonGamesState.open ? lessonGamesState.open.progress : null, unsaved: false };
    /* Đọc lại danh sách NGAY tại đây thay vì chỉ đánh dấu "cần đọc lại": một lần đọc cũ đang chạy có
       thể kết thúc sau đó với dữ liệu trước khi lưu, và cờ `loaded` sẽ khoá luôn kết quả rỗng đó
       (cổng #385 bắt được: kho có bài học mà danh sách hiện 0 thẻ). */
    lessonGamesState.lessons = [];
    lessonGamesState.loaded = false;
    await lessonGamesLoad(true);
    toast('Đã lưu bài học ' + saved.stages.length + ' chặng.');
    render();
    return true;
  } catch (error) {
    lessonGamesState.editProblems = [String(error && error.message ? error.message : error)];
    render();
    return false;
  }
}

// --- #385d: tạo bài học bằng AI (cần đăng nhập) ------------------------------------------------
//
// AI chỉ trả CÂU HỎI; `gameLessonFromAi` dựng trò chơi theo đúng 5 schema đang có rồi tự kiểm bằng
// `validateGameLesson`. Giáo viên luôn là người duyệt cuối: kết quả mở ra ở MỤC LỤC, chưa lưu gì;
// muốn giữ thì bấm "Lưu bài học" trong trình soạn.
//
// Hỏng ở bất kỳ bước nào (chưa đăng nhập, hết lượt, AI trả rác) ⇒ KHÔNG ghi gì, và câu báo nói rõ
// nên dùng cách nào tiếp: vẫn còn bộ thiết kế offline ngay trên trang.

async function lessonGameCreateFromAi(input) {
  const request = input || {};
  const text = String(request.text || '').trim();
  if (text.length < 40) throw new Error('Cần ít nhất 40 ký tự nội dung để AI soạn bài học.');
  const result = await cloudGenerateLesson({
    text,
    sourceName: String(request.sourceName || ''),
    subject: String(request.subject || ''),
    grade: String(request.grade || ''),
    stageCount: Math.max(2, Math.min(6, Number(request.stageCount) || 4)),
    questionCount: 8,
    template: 'quiz'
  });
  if (!result || result.ok === false) {
    const message = result && result.message ? result.message : 'Không gọi được Cloud AI.';
    throw new Error(message + ' (Có thể dùng “Tạo từ nội dung dán” — cách này chạy offline.)');
  }
  const built = gameLessonFromAi(result.lesson, {
    sourceLessonId: request.sourceLessonId || null,
    sourceName: request.sourceName || '',
    now: new Date().toISOString()
  });
  if (!built.lesson || (built.problems && built.problems.length)) {
    const problems = built.problems && built.problems.length ? built.problems.join(' ') : 'AI trả về bài học không dùng được.';
    throw new Error(problems + ' Hãy thử lại hoặc dùng cách tạo offline.');
  }
  /* #403: bài học do AI soạn CHƯA được ghi vào kho. Trước đây giáo viên chỉ biết điều đó nếu đọc kỹ
     câu toast — đóng trang là mất, mà màn hình không hề nói "chưa lưu". Nay bản nháp mang cờ
     `unsaved: true` và trang mục lục hiện một dải cảnh báo có nút Lưu. */
  lessonGamesState.open = { lesson: built.lesson, progress: null, unsaved: true };
  lessonGamesState.editing = null;
  lessonGamesState.editProblems = [];
  state.pageParent = 'lesson-games';
  navigate('lesson-game');
  toast('AI đã soạn ' + built.lesson.stages.length + ' chặng. Kiểm tra rồi bấm “Sửa bài học” để lưu.');
  return built.lesson;
}

// --- #387: hạn mức AI của tài khoản, hiện ngay trên trang -------------------------------------
//
// Đọc `accountQuota` (cùng kênh với panel tài khoản: `GET /v1/usage`, chỉ ĐỌC, không trừ). Không
// đọc được thì im lặng: một câu "không rõ còn bao nhiêu lượt" chỉ làm giáo viên lo, còn nút vẫn
// bấm được và lỗi thật (nếu có) sẽ do máy chủ nói.

/**
 * Cửa DUY NHẤT đọc hạn mức cho trang này. Tách ra để cổng UI thay được bằng số dựng sẵn (đường thật
 * cần đăng nhập + mạng), mà vẫn đo đúng phần app: số → câu hiển thị → nút khoá.
 */
async function lessonGameQuotaSnapshot() {
  return desktop.call('accountQuota');
}

async function lessonGameLoadAiQuota() {
  /* #403: đã biết hạn mức rồi vẫn phải VẼ LẠI. Trang được dựng lại (mở bảng tạo, tick một trò…) thì dòng
     hạn mức mới là một phần tử rỗng mới; trả về sớm mà không vẽ làm câu "Còn 5/10 lượt…" biến mất sau
     mỗi lần bấm — đo được: dòng hạn mức rỗng ngay sau khi mở bảng tạo. */
  if (lessonGamesState.aiQuota !== undefined) {
    lessonGameDrawAiQuota();
    return lessonGamesState.aiQuota;
  }
  try {
    const result = await lessonGameQuotaSnapshot();
    lessonGamesState.aiQuota = result && result.ok === true ? result : false;
  } catch (error) {
    lessonGamesState.aiQuota = false;
  }
  lessonGameDrawAiQuota();
  return lessonGamesState.aiQuota;
}

/** "Còn 5/10 lượt tạo game (kỳ 19/11 – 02/12)" / "Đã hết 10/10 lượt…". Rỗng khi chưa biết. */
function lessonAiQuotaLine(quota) {
  if (!quota || typeof quota !== 'object' || quota.ok !== true) return '';
  const used = Number(quota.used);
  const limit = Number(quota.limit);
  if (!Number.isFinite(used) || !Number.isFinite(limit) || limit <= 0) return '';
  const unit = quota.unit === 'credits' ? 'credits' : 'lượt';
  const left = Math.max(0, Math.trunc(limit - used));
  const period = accountPeriodText(quota.month);
  if (left <= 0) {
    return 'Đã hết ' + unit + ' tạo bài học của kỳ này (' + Math.trunc(used) + '/' + Math.trunc(limit) + ')'
      + (period ? ' — kỳ mới tự mở lại từ sau ' + period.split('–').pop().trim() : '') + '.';
  }
  return 'Còn ' + left + '/' + Math.trunc(limit) + ' ' + unit + ' tạo bài học bằng AI'
    + (period ? ' (kỳ ' + period + ')' : '') + '.';
}

/** Vẽ dòng hạn mức + khoá nút AI khi đã biết là hết. Chỉ chạm vào NỘI DUNG, không dựng lại trang. */
function lessonGameDrawAiQuota() {
  const hint = $('#lessonGameAiUsage');
  if (hint) hint.textContent = lessonAiQuotaLine(lessonGamesState.aiQuota);
  /* #401: nút tạo bài học KHÔNG bị khoá khi hết lượt — nút này còn đường tự dựng bài học trực tiếp từ
     giáo án. Khoá nó là lấy đi đường duy nhất còn dùng được (đúng ca của #387: hết lượt AI không có nghĩa
     là không tạo được bài). Câu `title` nói trước nó sẽ làm gì. */
  const button = $('#lessonGameFromPlanBtn');
  if (button) {
    const exhausted = Boolean(hint && /^Đã hết/u.test(hint.textContent || ''));
    // #482: chữ ở đây GHI ĐÈ `title` trong template trang tạo bài học, nên phải dịch tại đây
    // (đã gặp đúng bẫy: sửa template xong cổng vẫn đo ra tiếng Việt).
    button.title = exhausted
      ? i18nText('lg.fromPlanTitleOut', 'Đã hết lượt tạo AI của kỳ này (lượt tính theo tài khoản). Bấm để app tự dựng bài học từ giáo án.')
      : i18nText('lg.fromPlanTitle', 'AI soạn câu hỏi rồi app dựng trò chơi; chưa đăng nhập hoặc hết lượt thì app tự dựng từ giáo án');
  }
}

// --- #392: ghép nhiều trò chơi CÓ SẴN thành một bài học -----------------------------------------
//
// Mỗi trò được chọn thành một chặng, và chặng mang một BẢN SAO của trò (xem game-lesson-compose):
// xoá trò trong Thư viện sau đó không làm chết chặng của bài học đang dạy, và sửa trò trong Thư viện
// cũng không lặng lẽ đổi bài học của tiết trước.

/**
 * Danh sách trò chơi trong Thư viện mà bài học có thể dùng — đọc từ chính bộ nhớ app (`state.db`),
 * KHÔNG đọc lại từ đĩa: trang đã có sẵn danh sách này, và một lời gọi mạng/đĩa ở đây chỉ làm bảng
 * chọn chậm hiện.
 */
/**
 * #404 — trần số chặng đọc từ chính BỘ DỰNG, không chép lại con số 12.
 * Hai con số ở hai nơi là hai luật lệch nhau: giao diện cho chọn 12, bộ dựng cắt ở 12, nhưng lần sau ai đó
 * đổi một bên là giáo viên thấy "Tạo bài học (13 chặng)" rồi nhận bài 12 chặng.
 */
function lessonComposeMax() {
  return typeof LESSON_COMPOSE_MAX === 'number' ? LESSON_COMPOSE_MAX : 12;
}

function lessonComposeCandidates() {
  const games = state && state.db && Array.isArray(state.db.games) ? state.db.games : [];
  return games
    .filter((game) => Boolean(lessonComposeGameType(game && game.template)))
    .map((game) => ({
      id: String(game.id),
      title: String(game.title || 'Trò chơi không tên'),
      template: String(game.template || ''),
      gameType: lessonComposeGameType(game.template),
      subject: String(game.subject || ''),
      grade: String(game.grade || ''),
      questions: lessonComposeQuestions(game)
    }));
}

/** Mở/đóng bảng chọn. Chỉ vẽ lại trang — không đụng dữ liệu nào. */
function lessonGameToggleCompose(open) {
  const next = typeof open === 'boolean' ? open : !lessonGamesState.composeOpen;
  // Đóng bảng chọn thì bỏ luôn lựa chọn: lần sau mở lại phải bắt đầu từ danh sách trống, không mở ra
  // với hai trò đã tick từ lượt trước mà giáo viên không còn nhớ.
  if (lessonGamesState.composeOpen && !next) lessonGamesState.composeOrder = [];
  lessonGamesState.composeOpen = next;
  render();
}

/**
 * Ghép các trò đã chọn thành bài học, lưu, rồi mở nó.
 * Giữ ĐÚNG thứ tự giáo viên bấm chọn (thứ tự dạy), không sắp lại.
 */
async function lessonGameComposeFromLibrary(gameIds) {
  const ids = (Array.isArray(gameIds) ? gameIds : []).map(String).filter(Boolean);
  if (ids.length < 2) throw new Error('Cần chọn ít nhất 2 trò chơi để ghép thành một bài học.');
  const library = await desktop.call('getLibrary');
  const all = library && Array.isArray(library.games) ? library.games : [];
  const ordered = ids.map((id) => all.find((game) => String(game.id) === id)).filter(Boolean);
  if (ordered.length < 2) throw new Error('Không đọc được các trò chơi đã chọn trong Thư viện.');
  const built = lessonFromLibraryGames(ordered, { now: new Date().toISOString() });
  if (!built.lesson || (built.problems && built.problems.length)) {
    throw new Error((built.problems || []).join(' ') || 'Không ghép được bài học từ các trò đã chọn.');
  }
  lessonGamesState.composeOpen = false;
  // Ghép xong thì lựa chọn cũng hết: mở lại bảng chọn phải là danh sách trống, không phải hai trò đã
  // tick từ lượt trước (cổng đo được đúng hiện tượng này khi chạy hai lượt trong một phiên).
  lessonGamesState.composeOrder = [];
  return lessonDraftOpen(built.lesson, 'Đã ghép bản nháp “' + String(built.lesson.title || '') + '” · ' +
    built.lesson.stages.length + ' chặng từ trò có sẵn. Xem lại rồi bấm “Lưu bài học”.');
}

// --- #393: thêm MỘT chặng từ trò chơi có sẵn, ngay trong trình soạn ----------------------------
//
// Cùng bộ dựng với #392 (`lessonComposeStage`) nên chặng thêm vào cũng là một BẢN SAO: sửa/xoá trò
// trong Thư viện sau đó không đổi bài học. Chỉ đụng vào BẢN NHÁP — "Huỷ" vẫn trả lại nguyên trạng, và
// chỉ "Lưu bài học" mới ghi đĩa (qua đúng `validateGameLesson`).
async function lessonGameEditAddStageFromLibrary(gameId) {
  const draft = lessonGamesState.editing;
  if (!draft) return false;
  const id = String(gameId || '');
  if (!id) return false;
  let game = null;
  try {
    const library = await desktop.call('getLibrary');
    const games = library && Array.isArray(library.games) ? library.games : [];
    game = games.find((entry) => String(entry.id) === id) || null;
  } catch (error) {
    toast('Không đọc được Thư viện: ' + (error && error.message ? error.message : error));
    return false;
  }
  if (!game) {
    toast('Không tìm thấy trò chơi này trong Thư viện.');
    return false;
  }
  if ((draft.stages || []).length >= 12) {
    toast('Một bài học chỉ có tối đa 12 chặng.');
    return false;
  }
  const stageNumber = (draft.stages || []).length + 1;
  const stage = lessonComposeStage(game, stageNumber - 1, new Date().toISOString());
  if (!stage) {
    toast('Trò chơi này chưa có loại trò dùng được trong bài học.');
    return false;
  }
  // Mã chặng/mã trò phải theo VỊ TRÍ MỚI trong bài, không theo vị trí trong Thư viện.
  stage.id = lessonStageId(stageNumber);
  stage.game.id = 'lesson-stage-' + stageNumber;
  draft.stages.push(stage);
  draft.totalMinutes = draft.stages.reduce((sum, entry) => sum + (Number(entry.durationMinutes) || 0), 0);
  lessonGamesState.editProblems = [];
  render();
  toast('Đã thêm chặng "' + stage.title + '" từ Thư viện — bấm “Lưu bài học” để giữ.');
  return true;
}

// --- #394: sửa TỪNG CÂU HỎI của một chặng --------------------------------------------------------
//
// Mọi thao tác trên BẢN NHÁP (như mọi trường khác của trình soạn). Sửa chữ thì cập nhật TẠI CHỖ (không
// `render()`), vì vẽ lại cả trang khi đang gõ làm mất chỗ con trỏ; thêm/xoá câu thì cấu trúc ĐỔI nên
// phải vẽ lại.
//
// Bốn trò có bốn nơi giữ câu hỏi khác nhau; lượt này chỉ mở `game.questions` (quiz, tình huống). Ba trò
// còn lại hiện dòng "sửa trong trình soạn của trò đó" — nói ra, không im lặng.

function lessonEditStageById(stageId) {
  const draft = lessonGamesState.editing;
  if (!draft) return null;
  return (draft.stages || []).find((stage) => stage.id === stageId) || null;
}

/** Câu hỏi của một chặng đang sửa được (null = chặng không thuộc phạm vi trình sửa câu). */
function lessonEditQuestionView(stageId) {
  const stage = lessonEditStageById(stageId);
  if (!stage || !stage.game) return null;
  const view = gameQuestionEditView(stage.game);
  return view && view.supported ? view : null;
}

function lessonEditQuestionTouch(stageId) {
  const stage = lessonEditStageById(stageId);
  if (!stage) return;
  const draft = lessonGamesState.editing;
  draft.updatedAt = new Date().toISOString();
  lessonGamesState.editProblems = [];
  // Dòng tóm tắt của chặng ("4 câu hỏi") phải nói đúng ngay, không đợi vẽ lại cả trang.
  const head = document.querySelector('[data-lesson-edit-stage="' + stageId + '"] .lesson-edit-stage-head .small');
  if (head) head.textContent = lessonStageContentSummary(stage);
  const problemNode = document.querySelector('[data-lesson-question-problem="' + stageId + '"]');
  if (problemNode) problemNode.textContent = '';
}

function lessonGameEditQuestion(stageId, index, field, value) {
  const stage = lessonEditStageById(stageId);
  if (!stage || !stage.game) return false;
  const question = questionDraftSet(stage.game, Number(index), field, value);
  if (!question) return false;
  lessonEditQuestionTouch(stageId);
  const problem = questionDraftProblem(question);
  const row = document.querySelector('[data-lesson-question="' + stageId + '-' + Number(index) + '"]');
  if (row) row.dataset.questionProblem = problem ? '1' : '';
  return true;
}

function lessonGameEditQuestionOption(stageId, index, optionId, value) {
  const stage = lessonEditStageById(stageId);
  if (!stage || !stage.game) return false;
  const option = questionDraftSetOption(stage.game, Number(index), optionId, value);
  if (!option) return false;
  lessonEditQuestionTouch(stageId);
  return true;
}

function lessonGameEditQuestionCorrect(stageId, index, optionId) {
  const stage = lessonEditStageById(stageId);
  if (!stage || !stage.game) return false;
  const question = questionDraftSetCorrect(stage.game, Number(index), optionId);
  if (!question) return false;
  lessonEditQuestionTouch(stageId);
  return true;
}

function lessonGameEditQuestionAdd(stageId) {
  const stage = lessonEditStageById(stageId);
  if (!stage || !stage.game) return false;
  const added = questionDraftAdd(stage.game);
  if (!added) {
    toast('Chặng này không sửa được câu hỏi ở đây (chỉ Đấu trường và Tình huống).');
    return false;
  }
  lessonEditQuestionTouch(stageId);
  render();
  return true;
}

function lessonGameEditQuestionRemove(stageId, index) {
  const stage = lessonEditStageById(stageId);
  if (!stage || !stage.game) return false;
  const removed = questionDraftRemove(stage.game, Number(index));
  if (!removed) {
    toast('Mỗi chặng phải còn ít nhất một câu hỏi.');
    return false;
  }
  lessonEditQuestionTouch(stageId);
  render();
  return true;
}

function lessonGameEditQuestionAddOption(stageId, index) {
  const stage = lessonEditStageById(stageId);
  if (!stage || !stage.game) return false;
  const added = questionDraftAddOption(stage.game, Number(index));
  if (!added) {
    toast('Mỗi câu có tối đa 4 phương án.');
    return false;
  }
  lessonEditQuestionTouch(stageId);
  render();
  return true;
}

function lessonGameEditQuestionRemoveOption(stageId, index, optionId) {
  const stage = lessonEditStageById(stageId);
  if (!stage || !stage.game) return false;
  const kept = questionDraftRemoveOption(stage.game, Number(index), optionId);
  if (!kept) {
    toast('Mỗi câu cần ít nhất 2 phương án, và không bỏ được phương án đang là đáp án đúng.');
    return false;
  }
  lessonEditQuestionTouch(stageId);
  render();
  return true;
}

// --- #395: sửa các CẶP GHÉP của một chặng ------------------------------------------------------
//
// Cùng nguyên tắc với #394: mọi thao tác trên bản nháp; sửa chữ tại chỗ; thêm/xoá cặp thì cấu trúc đổi
// nên vẽ lại. Luật kiểm của bài học đòi ≥2 cặp, nên nút xoá phải dừng ở đúng chỗ đó.

function lessonEditPairById(stageId) {
  const stage = lessonEditStageById(stageId);
  if (!stage || !stage.game) return null;
  const view = gamePairEditView(stage.game);
  return view && view.supported ? view : null;
}

function lessonGameEditPair(stageId, index, side, value) {
  const stage = lessonEditStageById(stageId);
  if (!stage || !stage.game) return false;
  const pair = pairDraftSet(stage.game, Number(index), side, value);
  if (!pair) return false;
  lessonEditQuestionTouch(stageId);
  const row = document.querySelector('[data-lesson-pair="' + stageId + '-' + Number(index) + '"]');
  if (row) row.dataset.pairProblem = pairDraftProblem(pair) ? '1' : '';
  return true;
}

function lessonGameEditPairAdd(stageId) {
  const stage = lessonEditStageById(stageId);
  if (!stage || !stage.game) return false;
  const added = pairDraftAdd(stage.game);
  if (!added) {
    toast('Chặng này không thêm được cặp nữa (tối đa 12 cặp).');
    return false;
  }
  lessonEditQuestionTouch(stageId);
  render();
  return true;
}

function lessonGameEditPairRemove(stageId, index) {
  const stage = lessonEditStageById(stageId);
  if (!stage || !stage.game) return false;
  const removed = pairDraftRemove(stage.game, Number(index));
  if (!removed) {
    toast('Một chặng ghép cặp cần ít nhất 2 cặp.');
    return false;
  }
  lessonEditQuestionTouch(stageId);
  render();
  return true;
}

// --- #397: mở TRÌNH SOẠN TRÒ CHƠI thật cho một chặng -------------------------------------------
//
// Không có trình sửa thứ hai: chặng mở đúng trình soạn của Thư viện (kho báu, đường đua, ghép cặp,
// minh họa, cách chơi — mọi thứ), chỉ khác đích của nút Lưu. Nhờ vậy mọi loại trò đều sửa được ngay
// trong bài học mà không phải viết thêm một bộ ô nhập cho từng loại.

function lessonGameEditStageInEditor(stageId) {
  const draft = lessonGamesState.editing;
  if (!draft || !Array.isArray(draft.stages)) return false;
  const index = draft.stages.findIndex((entry) => entry.id === stageId);
  if (index < 0) return false;
  const stage = draft.stages[index];
  if (!stage.game) return false;
  const copy = JSON.parse(JSON.stringify(stage.game));
  openEditor(
    copy,
    false,
    'Đang sửa chặng ' + (index + 1) + ' của bài học “' + draft.title + '”. Nội dung quay về bài học, không ghi vào Thư viện.',
    null,
    { lessonId: draft.id, stageId: stage.id }
  );
  return true;
}

/**
 * #397 — đưa nội dung vừa sửa trong trình soạn trò chơi về BẢN NHÁP của bài học.
 * Mã trò của chặng (`lesson-stage-N`) được GIỮ NGUYÊN: mã ấy là thứ liên kết tiến trình đã chơi với
 * chặng, đổi nó là làm mất dấu "đã hoàn thành".
 */
function lessonStageEditorCommit(returnStage, game) {
  const draft = lessonGamesState.editing;
  if (!draft || !Array.isArray(draft.stages)) return { ok: false, problem: 'Bài học đang sửa không còn mở.' };
  if (String(returnStage.lessonId || '') && String(returnStage.lessonId) !== String(draft.id)) {
    return { ok: false, problem: 'Bài học đã đổi trong lúc sửa chặng. Hãy mở lại chặng.' };
  }
  const stage = draft.stages.find((entry) => entry.id === returnStage.stageId);
  if (!stage) return { ok: false, problem: 'Chặng này không còn trong bài học.' };
  const type = lessonComposeGameType(game && game.template);
  if (!type) return { ok: false, problem: 'Loại trò chơi này không dùng được trong một chặng.' };
  const next = JSON.parse(JSON.stringify(game));
  next.id = String((stage.game && stage.game.id) || next.id || '');
  stage.game = next;
  stage.gameType = type;
  draft.updatedAt = new Date().toISOString();
  lessonGamesState.editProblems = validateGameLesson(draft);
  render();
  return { ok: true, stageId: stage.id, gameType: type, problems: lessonGamesState.editProblems.length };
}

// --- #398: màn hình bắt đầu — vào chặng kế tiếp, hướng dẫn, tổng kết -------------------------------
//
// Ba nút dưới cùng của màn hình bắt đầu. "Hướng dẫn" và "Tổng kết" là hai khung ĐỌC, không phải biểu mẫu:
// chúng không đổi dữ liệu nào, nên không có nút Lưu và không cần hỏi trước khi đóng. Một lớp phủ duy nhất
// tại một thời điểm — bài học #389: mỗi lớp phủ là một tấm chắn toàn trang, chồng hai cái là chặn hết cú
// nhấp mà không có lỗi nào trong console.

function lessonGameStartNext() {
  const open = lessonGamesState.open;
  if (!open || !open.lesson) return false;
  const stages = lessonStagesOf(open.lesson);
  const stage = lessonStartStage(stages, stages.filter((entry) => lessonStageStatusOf(open, entry.id) === 'completed').length);
  if (!stage) {
    toast('Bài học chưa có chặng nào để chạy.');
    return false;
  }
  return lessonGameStartStage(stage.id);
}

/** Đóng khung thông tin (nếu có) — luôn gọi trước khi mở khung mới. */
function lessonInfoClose() {
  document.querySelectorAll('.lesson-info-backdrop').forEach((node) => node.remove());
}

/** #399 — hai nút của thông báo chuyển chặng. Uỷ nhiệm trên `body` MỘT lần để sống qua mọi lần vẽ lại. */
function lessonCompleteBindOnce() {
  if (document.body.dataset.lessonCompleteBound === '1') return;
  document.body.dataset.lessonCompleteBound = '1';
  document.body.addEventListener('click', (event) => {
    const target = event.target && event.target.closest ? event.target : null;
    if (!target) return;
    const next = target.closest('[data-lesson-complete-next]');
    if (next) {
      const stageId = String(next.dataset.lessonCompleteNext || '');
      lessonInfoClose();
      if (stageId) lessonGameStartStage(stageId);
      else toast('Đã chạy hết bài học. Điểm từng chặng ở mục lục.');
      return;
    }
    if (target.closest('[data-lesson-complete-home]')) lessonInfoClose();
  });
}

function lessonInfoOpen(title, bodyHtml) {
  lessonCompleteBindOnce();
  lessonInfoClose();
  const backdrop = document.createElement('div');
  backdrop.className = 'lesson-info-backdrop';
  backdrop.innerHTML = `<div class="lesson-info-panel" role="dialog" aria-modal="true" aria-label="${escapeHtml(title)}">
    <div class="lesson-info-head"><h3>${escapeHtml(title)}</h3>
      <button type="button" class="btn btn-secondary btn-small" data-lesson-info-close>Đóng</button></div>
    <div class="lesson-info-body">${bodyHtml}</div>
  </div>`;
  document.body.appendChild(backdrop);
  const close = () => {
    lessonInfoClose();
    document.removeEventListener('keydown', onKey);
  };
  const onKey = (event) => { if (event.key === 'Escape') close(); };
  document.addEventListener('keydown', onKey);
  backdrop.addEventListener('click', (event) => {
    if (event.target === backdrop || (event.target.closest && event.target.closest('[data-lesson-info-close]'))) close();
  });
  return true;
}

function lessonGameShowGuide() {
  const open = lessonGamesState.open;
  const stages = open && open.lesson ? lessonStagesOf(open.lesson) : [];
  const count = stages.length || 'nhiều';
  return lessonInfoOpen(i18nText('lg.guideTitle', 'Hướng dẫn bài học trò chơi'), `
    <p><strong>Tạo bài học:</strong> bấm <em>“✨ Tạo bài học từ giáo án (AI)”</em> — app thử AI soạn câu hỏi
    trước; chưa đăng nhập, hết lượt hoặc AI lỗi thì app <strong>tự dựng</strong> bài học từ chính nội dung ấy
    (không cần mạng). Nguồn chữ là phần <strong>dán tay</strong> nếu đã có, không thì <strong>giáo án đang
    chọn</strong>; chưa có nguồn nào thì app nói thẳng cần gì, không gọi máy chủ.</p>
    <p><strong>Bản nháp:</strong> mọi đường tạo — AI, tự dựng, dán tay, ghép từ trò có sẵn — đều mở
    <strong>bản nháp chưa lưu</strong>: bài <strong>chưa có trong kho</strong> và dải “Bản nháp chưa lưu” nói
    đúng điều đó. Bấm <em>“Lưu bài học”</em> để ghi vào kho; <em>“Bỏ bản nháp”</em> thì không lưu gì.</p>
    <p><strong>Bài học này:</strong> ${count} chặng, chạy chặng nào trước cũng được — bài học
    <strong>không khoá</strong> thứ tự. <em>“▶ Chạy cả bài”</em> đi một mạch, tự sang chặng kế sau khi hết mỗi
    chặng; <em>“■ Dừng”</em> trả lại tự chọn.</p>
    <p><strong>Sửa:</strong> <em>“✎ Sửa bài học”</em> ở đầu trang để đổi tên, thêm/bớt chặng (tối đa 12),
    đổi loại trò; trong mỗi chặng, <em>“✎ Sửa trò này”</em> mở đúng trình soạn trò chơi và nút Lưu của nó
    ghi vào <strong>bản nháp bài học</strong> — chỉ <em>“Lưu bài học”</em> mới ghi ra đĩa. Bài học dựng từ
    giáo án có nút <em>“📄 Xem giáo án”</em> mở lại đúng tệp nguồn.</p>
    <p><strong>Tiến trình:</strong> mỗi chặng ghi “đã hoàn thành / đang dở” cùng điểm của <strong>lượt gần
    nhất</strong> (không cộng dồn nhiều lượt); đóng giữa chừng thì mở lại sẽ tiếp tục đúng câu đã dừng.</p>`);
}

function lessonGameShowSummary() {
  const open = lessonGamesState.open;
  if (!open || !open.lesson) return false;
  const stages = lessonStagesOf(open.lesson);
  const rows = stages.map((stage, index) => {
    const entry = open.progress && open.progress.stages ? open.progress.stages[stage.id] : null;
    const status = entry && entry.status ? entry.status : 'not_started';
    const label = lessonStageStatusLabel(status);
    const points = entry && Number.isFinite(Number(entry.lastPoints))
      ? Number(entry.lastPoints) + (Number.isFinite(Number(entry.lastMaxPoints)) ? '/' + entry.lastMaxPoints : '')
      : '—';
    return `<tr><td>${index + 1}</td><td>${escapeHtml(stage.title)}</td>
      <td>${escapeHtml(lessonStageGameLabel(stage.gameType))}</td>
      <td>${escapeHtml(label)}</td><td class="lesson-info-points">${escapeHtml(String(points))}</td></tr>`;
  }).join('');
  const played = stages.filter((stage) => {
    const entry = open.progress && open.progress.stages ? open.progress.stages[stage.id] : null;
    return entry && Number.isFinite(Number(entry.lastPoints));
  });
  const total = played.reduce((sum, stage) => sum + Number(open.progress.stages[stage.id].lastPoints || 0), 0);
  const done = stages.filter((stage) => lessonStageStatusOf(open, stage.id) === 'completed').length;
  return lessonInfoOpen(i18nText('lg.summaryTitle', 'Tổng kết bài học'), `
    <p><strong>${escapeHtml(open.lesson.title)}</strong> · ${i18nText('lg.summaryDone', '{done}/{total} chặng đã hoàn thành', { done, total: stages.length })}${
      played.length ? i18nText('lg.summaryPoints', ' · {total} điểm ở {n} chặng đã có điểm', { total, n: played.length }) : i18nText('lg.summaryNoPoints', ' · chưa chặng nào có điểm')}</p>
    <table class="lesson-info-table"><thead><tr><th>#</th><th>${i18nText('lg.col.stage', 'Chặng')}</th><th>${i18nText('lg.col.game', 'Trò')}</th><th>${i18nText('lg.col.status', 'Trạng thái')}</th><th>${i18nText('lg.col.lastScore', 'Điểm gần nhất')}</th></tr></thead>
      <tbody>${rows}</tbody></table>
    <p class="small">${i18nText('lg.summaryNote', 'Điểm là của LƯỢT GẦN NHẤT mỗi chặng, không phải tổng nhiều lượt.')}</p>`);
}

// --- #403: lưu bản nháp AI + mở giáo án nguồn -------------------------------------------------

/** Bản nháp (AI soạn) chưa nằm trong kho: ghi vào kho, rồi coi nó như bài học đã lưu. */
async function lessonGameSaveDraft() {
  const open = lessonGamesState.open;
  if (!open || !open.lesson || !open.unsaved) return false;
  try {
    const saved = await desktop.call('saveGameLesson', open.lesson);
    lessonGamesState.open = { lesson: saved.lesson || saved, progress: open.progress || null, unsaved: false };
    // #404: tiến trình của bản nháp chưa từng được ghi (khoá ngoại) — ghi lại ngay khi bài đã có trong kho.
    if (open.progress) {
      try {
        await desktop.call('saveLessonProgress', open.progress);
      } catch (error) {
        // Mất dấu tiến trình không được chặn việc lưu nội dung.
      }
    }
    await lessonGamesLoad(true);
    if (state.page === 'lesson-game') render();
    toast('Đã lưu bài học “' + String((saved.lesson || saved).title || '') + '” · ' +
      (((saved.lesson || saved).stages) || []).length + ' chặng vào kho.');
    return true;
  } catch (error) {
    toast('Không lưu được bài học: ' + (error && error.message ? error.message : error), 7000);
    return false;
  }
}

/** Bỏ bản nháp chưa lưu (không có gì để xoá trên đĩa — nó chưa từng được ghi). */
function lessonGameDiscardDraft() {
  lessonGamesState.open = null;
  lessonGamesState.running = null;
  lessonGamesState.autoRun = false;
  lessonGamesState.autoRunToken += 1;
  navigate('lesson-games');
  toast('Đã bỏ bản nháp chưa lưu.');
  return true;
}

/**
 * "Xem giáo án" — về kho giáo án và chỉ đúng tệp nguồn của bài học này.
 * Không mở lại trình phân tích (đó là một luồng nặng khác); việc cần ở đây là ĐỐI CHIẾU: bài học này
 * dựng từ tệp nào.
 */
async function lessonGameOpenSourcePlan() {
  const lesson = lessonGamesState.open && lessonGamesState.open.lesson;
  const sourceId = lesson ? String(lesson.sourceLessonId || '') : '';
  if (!sourceId) {
    toast('Bài học này không ghi nguồn giáo án.');
    return false;
  }
  if (typeof refreshLessonLibraryPage === 'function') await refreshLessonLibraryPage();
  navigate('lesson-plans');
  setTimeout(() => {
    const card = document.querySelector('[data-lesson-id="' + sourceId + '"]');
    if (!card) {
      toast('Không tìm thấy giáo án nguồn trong kho (có thể đã bị xoá).', 7000);
      return;
    }
    card.scrollIntoView({ block: 'center' });
    card.classList.add('lesson-card-highlight');
    setTimeout(() => card.classList.remove('lesson-card-highlight'), 1800);
  }, 400);
  return true;
}
