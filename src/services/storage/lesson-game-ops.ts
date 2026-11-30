/**
 * #385 — nhóm kênh `lesson-game:*`: lưu, đọc, xoá "Bài học trò chơi" và tiến trình chơi.
 *
 * Cùng ranh giới với `project-ops.ts`: luật nằm ở TypeScript, đóng gói vào bundle V8 nhúng
 * (`scripts/build-embedded-js.js`), nên bản Tauri và bản Electron có CHUNG một chỗ kiểm dữ liệu —
 * không viết lại bằng Rust.
 *
 * Ba điều cố ý:
 *  1. **Nội dung và tiến trình ở HAI bảng.** `game_lessons.data_json` là bài học; chơi xong một
 *     chặng chỉ ghi vào `game_lesson_progress`. Nhờ vậy không có đường nào để một lượt chơi sửa
 *     nội dung bài học (yêu cầu §11 của `docs/archive/specs/update_new.txt`).
 *  2. **Xoá bài học xoá luôn tiến trình** (`ON DELETE CASCADE`) — không để lại dòng mồ côi.
 *  3. **Không SQL nào chứa dữ liệu giáo viên**: giá trị luôn qua `params`; câu SQL là hằng số, và
 *     `embedded.rs::is_known_sql` so nguyên văn nên một câu mới ở đây mà quên ở đó là lỗi lúc chạy.
 */
import type { LibraryStore } from './library-ops';
import type { GameLesson, GameLessonProgress, GameLessonSummary } from '../../shared/game-lesson';
// Hàm chạy nằm ở `game-engine/game-lesson.ts`: renderer nạp tệp đó thành script toàn cục (và nó
// `require` được trong test), nên luật dữ liệu chỉ có MỘT bản.
// `game-engine/*` là script toàn cục (không phải ES module) nên đọc bằng `require` — đúng cách các
// tệp `answer-flow.ts`/`runtime.ts` được dùng trong test.
/* eslint-disable @typescript-eslint/no-var-requires */
const {
  emptyLessonProgress,
  normalizeGameLesson,
  summarizeGameLesson,
  validateGameLesson
} = require('../../game-engine/game-lesson');

export const LESSON_GAMES_DELETE_MAX = 200;

export const LESSON_SELECT_ALL_SQL = `
      SELECT id, title, subject, grade, stage_count, total_minutes, data_json, created_at, updated_at
      FROM game_lessons
      ORDER BY updated_at DESC`;

export const LESSON_SELECT_ROW_SQL = `
      SELECT id, created_at, data_json FROM game_lessons WHERE id = @id`;

export const LESSON_UPSERT_SQL = `
      INSERT INTO game_lessons (id,title,subject,grade,stage_count,total_minutes,data_json,schema_version,created_at,updated_at)
      VALUES (@id,@title,@subject,@grade,@stage_count,@total_minutes,@data_json,@schema_version,@created_at,@updated_at)
      ON CONFLICT(id) DO UPDATE SET title=excluded.title, subject=excluded.subject, grade=excluded.grade,
        stage_count=excluded.stage_count, total_minutes=excluded.total_minutes, data_json=excluded.data_json,
        schema_version=excluded.schema_version, updated_at=excluded.updated_at`;

export const LESSON_DELETE_SQL = `
      DELETE FROM game_lessons WHERE id = @id`;

export const PROGRESS_SELECT_ALL_SQL = `
      SELECT lesson_id, data_json FROM game_lesson_progress`;

export const PROGRESS_UPSERT_SQL = `
      INSERT INTO game_lesson_progress (lesson_id,data_json,updated_at)
      VALUES (@lesson_id,@data_json,@updated_at)
      ON CONFLICT(lesson_id) DO UPDATE SET data_json=excluded.data_json, updated_at=excluded.updated_at`;

function text(value: unknown): string {
  if (value === null || value === undefined) return '';
  return String(value).trim();
}

function parseProgress(dataJson: unknown, lessonId: string): GameLessonProgress {
  try {
    const raw = JSON.parse(String(dataJson)) as Partial<GameLessonProgress>;
    if (!raw || typeof raw !== 'object' || !raw.stages || typeof raw.stages !== 'object') {
      return emptyLessonProgress(lessonId, '');
    }
    return { lessonId, stages: raw.stages, updatedAt: text(raw.updatedAt) };
  } catch {
    return emptyLessonProgress(lessonId, '');
  }
}

/**
 * `lesson-game:save`: kiểm bài học → giữ `createdAt` của dòng cũ → ghi MỘT dòng.
 * Trả bài học đã lưu để trang soạn thảo cầm đúng id/createdAt mà đĩa đang có.
 */
export async function saveGameLesson(store: LibraryStore, input: unknown, now: string): Promise<GameLesson> {
  const normalized = normalizeGameLesson(input, now);
  const problems = validateGameLesson(normalized);
  if (problems.length) throw new Error(problems.join(' '));
  const existing = await store.select(LESSON_SELECT_ROW_SQL, { id: normalized.id });
  const createdAt = (existing.length ? text(existing[0].created_at) : '') || normalized.createdAt || now;
  const saved: GameLesson = { ...normalized, createdAt, updatedAt: now };
  await store.execute(LESSON_UPSERT_SQL, {
    id: saved.id,
    title: saved.title,
    subject: saved.subject,
    grade: saved.grade,
    stage_count: saved.stages.length,
    total_minutes: saved.totalMinutes,
    data_json: JSON.stringify(saved),
    schema_version: saved.schemaVersion,
    created_at: saved.createdAt,
    updated_at: saved.updatedAt
  });
  return saved;
}

/** `lesson-game:list` — tóm tắt cho trang danh sách, kèm số chặng đã xong. */
export async function listGameLessons(store: LibraryStore): Promise<GameLessonSummary[]> {
  const rows = await store.select(LESSON_SELECT_ALL_SQL, {});
  const progressRows = await store.select(PROGRESS_SELECT_ALL_SQL, {});
  // Mã bài học nằm ở CỘT `lesson_id`, không nằm trong `data_json` của bản đã lưu: đọc sai chỗ thì
  // mọi dòng tiến trình có khoá rỗng và trang danh sách luôn nói "0/x đã xong" (cổng bắt được).
  const progress = new Map<string, GameLessonProgress>();
  for (const row of progressRows) {
    const lessonId = text(row.lesson_id);
    if (!lessonId) continue;
    progress.set(lessonId, parseProgress(row.data_json, lessonId));
  }
  const out: GameLessonSummary[] = [];
  for (const row of rows) {
    let lesson: GameLesson;
    try {
      lesson = normalizeGameLesson(JSON.parse(String(row.data_json)), text(row.updated_at) || '');
    } catch {
      // Một dòng hỏng không được làm cả trang trống: hiện nó với đúng tiêu đề đã lưu.
      out.push({
        id: text(row.id),
        title: text(row.title) || 'Bài học không đọc được',
        subject: text(row.subject),
        grade: text(row.grade),
        stageCount: Number(row.stage_count) || 0,
        totalMinutes: Number(row.total_minutes) || 0,
        completedStages: 0,
        createdAt: text(row.created_at),
        updatedAt: text(row.updated_at)
      });
      continue;
    }
    out.push(summarizeGameLesson(lesson, progress.get(lesson.id) || null));
  }
  return out;
}

/** `lesson-game:get` — bài học đầy đủ + tiến trình của nó. */
export async function getGameLesson(store: LibraryStore, lessonId: unknown): Promise<{ lesson: GameLesson; progress: GameLessonProgress } | null> {
  const id = text(lessonId);
  if (!id) return null;
  const rows = await store.select(LESSON_SELECT_ROW_SQL, { id });
  if (!rows.length) return null;
  let lesson: GameLesson;
  try {
    lesson = normalizeGameLesson(JSON.parse(String(rows[0].data_json)), text(rows[0].created_at) || '');
  } catch {
    return null;
  }
  const progressRows = await store.select(PROGRESS_SELECT_ALL_SQL, {});
  const found = progressRows
    .filter((row) => text(row.lesson_id) === id)
    .map((row) => parseProgress(row.data_json, id))[0];
  return { lesson, progress: found || emptyLessonProgress(id, '') };
}

/** `lesson-game:delete` — xoá một hoặc nhiều bài học (tiến trình đi theo nhờ CASCADE). */
export async function deleteGameLessons(store: LibraryStore, lessonIds: unknown): Promise<{ deleted: number }> {
  const list = Array.isArray(lessonIds) ? lessonIds : [lessonIds];
  const ids: string[] = [];
  for (const entry of list) {
    const id = text(entry);
    if (id && ids.indexOf(id) < 0) ids.push(id);
  }
  if (!ids.length) throw new Error('Chưa chọn bài học để xoá.');
  if (ids.length > LESSON_GAMES_DELETE_MAX) {
    throw new Error('Mỗi lần chỉ xoá tối đa ' + LESSON_GAMES_DELETE_MAX + ' bài học.');
  }
  let deleted = 0;
  for (const id of ids) {
    deleted += await store.execute(LESSON_DELETE_SQL, { id });
  }
  return { deleted };
}

/** `lesson-game:save-progress` — chỉ ghi tiến trình; KHÔNG đọc/ghi nội dung bài học. */
export async function saveLessonProgress(store: LibraryStore, input: unknown, now: string): Promise<GameLessonProgress> {
  const raw = (input && typeof input === 'object' ? input : {}) as Partial<GameLessonProgress>;
  const lessonId = text(raw.lessonId);
  if (!lessonId) throw new Error('Thiếu mã bài học để lưu tiến trình.');
  const progress: GameLessonProgress = {
    lessonId,
    stages: raw.stages && typeof raw.stages === 'object' ? raw.stages : {},
    updatedAt: now
  };
  await store.execute(PROGRESS_UPSERT_SQL, {
    lesson_id: lessonId,
    data_json: JSON.stringify(progress),
    updated_at: now
  });
  return progress;
}
