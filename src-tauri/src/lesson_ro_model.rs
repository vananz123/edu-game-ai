//! S3d — `LessonService` bước đầu bằng **Rust**: đọc bài học nhiều chặng và tiến trình của nó.
//!
//! Vì sao: trang "Bài học trò chơi" (S4) cần đúng hai thứ này cho mỗi thẻ — *bài gồm mấy chặng, đã xong mấy
//! chặng, tổng bao nhiêu phút*. Hiện nó là TypeScript trong `deno_core`; tệp này là bản Rust đầu tiên của cùng
//! luật đọc, trên **đúng hai bảng** của app: `game_lessons` (nội dung) và `game_lesson_progress` (tiến trình).
//!
//! Ranh giới giữ nguyên từ #385: **nội dung ≠ tiến trình**, và nhát cắt này **chỉ đọc** — app chính vẫn là nơi
//! duy nhất ghi (`lesson-game:save`, `lesson-game:save-progress`).

use rusqlite::Connection;
use serde_json::Value;
use std::collections::HashMap;
use std::path::Path;

/// Một bài học, kèm phần tiến trình mà mục lục cần. Đủ để vẽ một thẻ mà không phải đọc thêm bảng nào.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct LessonRowData {
    pub id: String,
    pub title: String,
    pub subject: String,
    pub grade: String,
    /// Số chặng theo cột `stage_count` (nguồn của app) — không đếm lại từ JSON để hai bên không lệch.
    pub stages: i64,
    pub total_minutes: i64,
    /// Số chặng đã `completed` trong tiến trình.
    pub completed_stages: i64,
    /// "đã xong 2/3 chặng" — câu mà giáo viên đọc trên thẻ; rỗng khi chưa có tiến trình.
    pub progress_label: String,
    pub updated: String,
}

/// Đếm chặng `completed` trong `game_lesson_progress.data_json`.
///
/// Hình dạng thật: `{ "stages": { "<stageId>": { "status": "completed", ... } } }`. Dữ liệu lạ (thiếu
/// `stages`, sai kiểu) trả 0 — mục lục hiện "chưa chơi" thay vì bịa tiến trình.
pub fn completed_stages(progress: Option<&Value>) -> i64 {
    let Some(progress) = progress else { return 0 };
    let Some(stages) = progress.get("stages").and_then(Value::as_object) else { return 0 };
    stages
        .values()
        .filter(|stage| stage.get("status").and_then(Value::as_str) == Some("completed"))
        .count() as i64
}

/// Câu hiển thị cho thẻ bài học. Tách khỏi SQL để test được mà không cần tệp.
pub fn progress_label(completed: i64, stages: i64) -> String {
    if stages <= 0 {
        return String::new();
    }
    if completed <= 0 {
        return format!("chưa chạy chặng nào · {stages} chặng");
    }
    if completed >= stages {
        return format!("đã xong {stages}/{stages} chặng");
    }
    format!("đã xong {completed}/{stages} chặng")
}

/// Đọc toàn bộ bài học, mới nhất trước, ghép tiến trình theo `lesson_id`.
pub fn read_lessons(db_path: &Path, now: i64) -> Result<Vec<LessonRowData>, String> {
    if !db_path.exists() {
        return Err(format!("chưa có cơ sở dữ liệu thư viện: {}", db_path.display()));
    }
    let connection = Connection::open_with_flags(
        db_path,
        rusqlite::OpenFlags::SQLITE_OPEN_READ_ONLY | rusqlite::OpenFlags::SQLITE_OPEN_NO_MUTEX,
    )
    .map_err(|error| format!("không mở được {}: {error}", db_path.display()))?;
    let has_table: i64 = connection
        .query_row("SELECT COUNT(*) FROM sqlite_master WHERE type='table' AND name='game_lessons'", [], |row| row.get(0))
        .unwrap_or(0);
    if has_table == 0 {
        return Ok(Vec::new());
    }
    rows_from_connection(&connection, now)
}

/// Phần đọc dùng chung — test dựng SQLite trong bộ nhớ, không cần tệp.
pub fn rows_from_connection(connection: &Connection, now: i64) -> Result<Vec<LessonRowData>, String> {
    // Tiến trình đọc trước thành bản đồ: một truy vấn, không N+1 cho mỗi bài học.
    let mut progress: HashMap<String, Value> = HashMap::new();
    let has_progress: i64 = connection
        .query_row("SELECT COUNT(*) FROM sqlite_master WHERE type='table' AND name='game_lesson_progress'", [], |row| row.get(0))
        .unwrap_or(0);
    if has_progress > 0 {
        let mut statement = connection
            .prepare("SELECT lesson_id, data_json FROM game_lesson_progress")
            .map_err(|error| format!("không đọc được bảng tiến trình: {error}"))?;
        let mut cursor = statement.query([]).map_err(|error| format!("không chạy được truy vấn tiến trình: {error}"))?;
        while let Some(row) = cursor.next().map_err(|error| format!("lỗi đọc dòng tiến trình: {error}"))? {
            let lesson_id: String = row.get(0).unwrap_or_default();
            let json: String = row.get(1).unwrap_or_default();
            if let Ok(value) = serde_json::from_str::<Value>(&json) {
                progress.insert(lesson_id, value);
            }
        }
    }

    let mut statement = connection
        .prepare(
            "SELECT id, title, subject, grade, stage_count, total_minutes, updated_at
             FROM game_lessons ORDER BY updated_at DESC",
        )
        .map_err(|error| format!("không đọc được bảng bài học: {error}"))?;
    let mut cursor = statement.query([]).map_err(|error| format!("không chạy được truy vấn bài học: {error}"))?;
    let mut rows = Vec::new();
    while let Some(row) = cursor.next().map_err(|error| format!("lỗi đọc dòng bài học: {error}"))? {
        let id: String = row.get(0).map_err(|error| format!("cột id hỏng: {error}"))?;
        let stages: i64 = row.get(4).unwrap_or(0);
        let completed = completed_stages(progress.get(&id));
        rows.push(LessonRowData {
            title: row.get::<_, String>(1).unwrap_or_default(),
            subject: row.get::<_, String>(2).unwrap_or_default(),
            grade: row.get::<_, String>(3).unwrap_or_default(),
            total_minutes: row.get(5).unwrap_or(0),
            updated: super::slint_model::relative_day(&row.get::<_, String>(6).unwrap_or_default(), now),
            progress_label: progress_label(completed, stages),
            completed_stages: completed,
            stages,
            id,
        });
    }
    Ok(rows)
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    const NOW: i64 = 1_797_148_800 + 3_600;
    const TODAY: &str = "2026-12-13T08:00:00.000Z";

    fn seed(connection: &Connection) {
        connection
            .execute_batch(
                "CREATE TABLE game_lessons (id TEXT PRIMARY KEY, title TEXT, subject TEXT, grade TEXT,
                   stage_count INTEGER, total_minutes INTEGER, data_json TEXT, schema_version INTEGER,
                   created_at TEXT, updated_at TEXT);
                 CREATE TABLE game_lesson_progress (lesson_id TEXT PRIMARY KEY, data_json TEXT, updated_at TEXT);",
            )
            .unwrap();
        connection
            .execute(
                "INSERT INTO game_lessons VALUES ('l1','Bài 3 chặng','Toán','4',3,25,'{}',1,?1,?1)",
                rusqlite::params![TODAY],
            )
            .unwrap();
        connection
            .execute(
                "INSERT INTO game_lessons VALUES ('l2','Bài chưa chơi','Văn','5',2,15,'{}',1,?1,?1)",
                rusqlite::params![TODAY],
            )
            .unwrap();
    }

    #[test]
    fn đếm_đúng_chặng_đã_xong_trong_tiến_trình() {
        let progress = json!({ "stages": {
            "stage-01": { "status": "completed" },
            "stage-02": { "status": "playing" },
            "stage-03": { "status": "completed" }
        }});
        assert_eq!(completed_stages(Some(&progress)), 2);
    }

    #[test]
    fn tiến_trình_hỏng_thiếu_hoặc_rỗng_thì_0_chứ_không_bịa() {
        assert_eq!(completed_stages(None), 0);
        assert_eq!(completed_stages(Some(&json!({}))), 0);
        assert_eq!(completed_stages(Some(&json!({ "stages": [] }))), 0);
        assert_eq!(completed_stages(Some(&json!("rác"))), 0);
    }

    #[test]
    fn câu_tiến_trình_đọc_được_ở_cả_ba_trạng_thái() {
        assert_eq!(progress_label(0, 3), "chưa chạy chặng nào · 3 chặng");
        assert_eq!(progress_label(2, 3), "đã xong 2/3 chặng");
        assert_eq!(progress_label(3, 3), "đã xong 3/3 chặng");
        assert_eq!(progress_label(0, 0), "", "bài không có chặng thì không có câu tiến trình");
    }

    #[test]
    fn đọc_hai_bảng_ghép_đúng_tiến_trình_vào_đúng_bài() {
        let connection = Connection::open_in_memory().unwrap();
        seed(&connection);
        connection
            .execute(
                "INSERT INTO game_lesson_progress VALUES ('l1', ?1, ?2)",
                rusqlite::params![
                    json!({ "stages": { "stage-01": { "status": "completed" }, "stage-02": { "status": "completed" } } }).to_string(),
                    TODAY
                ],
            )
            .unwrap();
        let rows = rows_from_connection(&connection, NOW).unwrap();
        assert_eq!(rows.len(), 2);
        let l1 = rows.iter().find(|row| row.id == "l1").unwrap();
        assert_eq!(l1.stages, 3);
        assert_eq!(l1.completed_stages, 2);
        assert_eq!(l1.progress_label, "đã xong 2/3 chặng");
        assert_eq!(l1.total_minutes, 25);
        assert_eq!(l1.updated, "Hôm nay");
        let l2 = rows.iter().find(|row| row.id == "l2").unwrap();
        assert_eq!(l2.completed_stages, 0);
        assert_eq!(l2.progress_label, "chưa chạy chặng nào · 2 chặng");
    }

    #[test]
    fn bảng_tiến_trình_chưa_tồn_tại_vẫn_đọc_được_bài_học() {
        let connection = Connection::open_in_memory().unwrap();
        connection
            .execute_batch(
                "CREATE TABLE game_lessons (id TEXT PRIMARY KEY, title TEXT, subject TEXT, grade TEXT,
                   stage_count INTEGER, total_minutes INTEGER, data_json TEXT, schema_version INTEGER,
                   created_at TEXT, updated_at TEXT);",
            )
            .unwrap();
        connection
            .execute("INSERT INTO game_lessons VALUES ('l1','Bài','Toán','4',2,10,'{}',1,?1,?1)", rusqlite::params![TODAY])
            .unwrap();
        let rows = rows_from_connection(&connection, NOW).unwrap();
        assert_eq!(rows.len(), 1);
        assert_eq!(rows[0].completed_stages, 0);
    }
}
