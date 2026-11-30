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
    lessonGamesState.open = { lesson: payload.lesson, progress: payload.progress || null };
    state.pageParent = 'lesson-games';
    navigate('lesson-game');
    return true;
  } catch (error) {
    toast('Không mở được bài học: ' + (error && error.message ? error.message : error));
    return false;
  }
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
    title: String(document.name || 'Bài học trò chơi').replace(/\.[a-z0-9]+$/iu, ''),
    subject: '',
    grade: '',
    sourceLessonId: document.id || null,
    sourceName: document.name || '',
    sections,
    now: new Date().toISOString()
  });
  const saved = await desktop.call('saveGameLesson', lesson);
  await lessonGamesLoad(true);
  toast('Đã tạo bài học ' + saved.stages.length + ' chặng từ giáo án.');
  return saved;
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
  const saved = await desktop.call('saveGameLesson', lesson);
  await lessonGamesLoad(true);
  toast('Đã tạo bài học ' + saved.stages.length + ' chặng.');
  return saved;
}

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
  const started = playGame(stage.game, { fullscreen: false });
  if (!started) {
    lessonGamesState.running = null;
    toast('Chặng này chưa chạy được: nội dung trò chơi chưa hợp lệ. Hãy mở trình soạn để sửa.');
    return false;
  }
  render();
  return true;
}

/**
 * Trò vừa chạy xong (được gọi từ `wireResultSession` của mọi trò, nên không trò nào phải biết về
 * bài học). Chỉ ghi dấu hoàn thành + mời giáo viên chọn bước tiếp — KHÔNG tự sang chặng sau.
 */
function lessonStageFinished(game, summary) {
  const running = lessonGamesState.running;
  if (!running || !game) return;
  // Khớp theo `gameId` của chặng đang chạy; trò chơi lại (nút "Chơi lại") vẫn là chính chặng đó nên
  // cùng một id. Khác id ⇒ một trò khác đang chạy, không phải chặng của bài học.
  if (running.gameId && game.id && String(game.id) !== String(running.gameId)) return;
  const open = lessonGamesState.open;
  if (!open || open.lesson.id !== running.lessonId) return;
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
}

/** Đóng sân chơi một chặng mà chưa xong: đánh dấu "gián đoạn" để mục lục nói đúng sự thật. */
function lessonStageInterrupted() {
  const running = lessonGamesState.running;
  const open = lessonGamesState.open;
  lessonGamesState.running = null;
  if (!running || !open || open.lesson.id !== running.lessonId) return;
  const stageProgress = open.progress && open.progress.stages ? open.progress.stages[running.stageId] : null;
  if (!stageProgress || stageProgress.status === 'completed') return;
  const now = new Date().toISOString();
  const progress = recordStageProgress(open.progress, open.lesson.id, running.stageId, { kind: 'interrupted' }, now);
  void lessonGamePinProgress(open.lesson.id, progress);
  // Mục lục đang mở phải nói đúng NGAY: đóng sân chơi không kéo theo một lần vẽ nào khác.
  if (state.page === 'lesson-game') render();
}
