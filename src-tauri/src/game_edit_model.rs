//! S4 — TRANG SỬA TRÒ (bản Rust): đổi tiêu đề / môn / lớp và **lưu thật** vào `games.data_json`.
//!
//! Vì sao bắt đầu từ đúng ba trường này: đó là thứ giáo viên sửa nhiều nhất trước giờ dạy, và nó chứng minh được
//! điều quan trọng nhất của S4 — giao diện Rust **làm việc thật** với dữ liệu thật, không chỉ đọc. Sửa câu hỏi là
//! việc của trình soạn đầy đủ (S5); ở đây cố ý không chạm vào `questions`.
//!
//! Ba luật an toàn, vì tệp này ghi vào dữ liệu của giáo viên:
//!   1. **Trộn, không thay:** đọc `data_json` hiện có, chỉ đặt `title`/`subject`/`grade`, mọi khoá khác (câu hỏi,
//!      hình minh hoạ, cài đặt trò) còn nguyên — có test so sánh cả object sau khi lưu.
//!   2. **Một transaction:** cập nhật cả `data_json` lẫn hai cột tiêu đề/môn/lớp và `updated_at`, nên thư viện và
//!      trình soạn không bao giờ thấy hai phiên bản khác nhau của cùng một trò.
//!   3. **Không có trò ⇒ lỗi rõ ràng**, không tạo dòng mới: một lần gõ nhầm id không được sinh ra trò rác.

use rusqlite::Connection;
use serde_json::Value;
use std::path::Path;

/// Những gì màn hình sửa cần hiện: đủ để dựng form và đủ để biết mình đang sửa trò nào.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct GameEdit {
    pub id: String,
    pub title: String,
    pub subject: String,
    pub grade: String,
    pub template: String,
    pub question_count: i64,
}

/// Tiêu đề dài hơn mức này là lỗi gõ (hoặc dán), không phải một tiêu đề: chặn ở đây thay vì để nó tràn vào thư
/// viện của giáo viên.
pub const TITLE_MAX: usize = 120;

fn open_rw(path: &Path) -> Result<Connection, String> {
    if !path.exists() {
        return Err(format!("chưa có cơ sở dữ liệu thư viện: {}", path.display()));
    }
    Connection::open_with_flags(path, rusqlite::OpenFlags::SQLITE_OPEN_READ_WRITE | rusqlite::OpenFlags::SQLITE_OPEN_NO_MUTEX)
        .map_err(|error| format!("không mở được {}: {error}", path.display()))
}

fn text_at<'a>(value: &'a Value, key: &str) -> &'a str {
    value.get(key).and_then(Value::as_str).unwrap_or("")
}

/// Đọc một trò để sửa. `None` khi không có trò với id ấy.
pub fn read_game(db_path: &Path, game_id: &str) -> Result<Option<GameEdit>, String> {
    let connection = open_rw(db_path)?;
    read_game_from(&connection, game_id)
}

fn read_game_from(connection: &Connection, game_id: &str) -> Result<Option<GameEdit>, String> {
    let mut statement = connection
        .prepare("SELECT data_json FROM games WHERE id = ?1")
        .map_err(|error| format!("không đọc được bảng games: {error}"))?;
    let mut cursor = statement.query([game_id]).map_err(|error| format!("không chạy được truy vấn: {error}"))?;
    let Some(row) = cursor.next().map_err(|error| format!("lỗi đọc dòng: {error}"))? else { return Ok(None) };
    let raw: String = row.get(0).map_err(|error| format!("cột data_json hỏng: {error}"))?;
    let Ok(value) = serde_json::from_str::<Value>(&raw) else {
        return Err("dữ liệu trò chơi không đọc được (JSON hỏng)".to_string());
    };
    Ok(Some(edit_from_value(game_id, &value)))
}

fn edit_from_value(game_id: &str, value: &Value) -> GameEdit {
    let questions = value.get("questions").and_then(Value::as_array).map(|rows| rows.len() as i64).unwrap_or(0);
    GameEdit {
        id: game_id.to_string(),
        title: text_at(value, "title").to_string(),
        subject: text_at(value, "subject").to_string(),
        grade: text_at(value, "grade").to_string(),
        template: text_at(value, "template").to_string(),
        question_count: questions,
    }
}

/// Kiểm đầu vào **trước khi** mở transaction — một lỗi gõ không được để lại transaction dở.
pub fn validate_meta(title: &str, subject: &str, grade: &str) -> Result<(String, String, String), String> {
    let title = title.trim().to_string();
    if title.is_empty() {
        return Err("Tiêu đề trò chơi không được để trống.".to_string());
    }
    if title.chars().count() > TITLE_MAX {
        return Err(format!("Tiêu đề dài quá {TITLE_MAX} ký tự."));
    }
    Ok((title, subject.trim().to_string(), grade.trim().to_string()))
}

/// Lưu ba trường và trả về trạng thái sau khi lưu (để giao diện hiện đúng thứ đã nằm trên đĩa).
pub fn save_meta(db_path: &Path, game_id: &str, title: &str, subject: &str, grade: &str) -> Result<GameEdit, String> {
    let (title, subject, grade) = validate_meta(title, subject, grade)?;
    let mut connection = open_rw(db_path)?;
    let transaction = connection
        .transaction()
        .map_err(|error| format!("không mở được transaction: {error}"))?;

    let raw: String = transaction
        .query_row("SELECT data_json FROM games WHERE id = ?1", [game_id], |row| row.get(0))
        .map_err(|error| match error {
            rusqlite::Error::QueryReturnedNoRows => format!("Không tìm thấy trò chơi để lưu: {game_id}"),
            other => format!("không đọc được trò chơi: {other}"),
        })?;
    let mut value: Value = serde_json::from_str(&raw).map_err(|error| format!("dữ liệu trò chơi không đọc được: {error}"))?;
    if !value.is_object() {
        return Err("dữ liệu trò chơi không phải object".to_string());
    }
    value["title"] = Value::String(title.clone());
    value["subject"] = Value::String(subject.clone());
    value["grade"] = Value::String(grade.clone());

    let updated_at = now_iso();
    transaction
        .execute(
            "UPDATE games SET title = ?2, subject = ?3, grade = ?4, updated_at = ?5, data_json = ?6 WHERE id = ?1",
            rusqlite::params![game_id, title, subject, grade, updated_at, value.to_string()],
        )
        .map_err(|error| format!("không lưu được trò chơi: {error}"))?;
    transaction.commit().map_err(|error| format!("không ghi xong được thay đổi: {error}"))?;

    read_game(db_path, game_id)?.ok_or_else(|| "trò chơi biến mất sau khi lưu".to_string())
}

/// Mốc ISO-8601 UTC, cùng dạng với app (milli giây, `Z`).
fn now_iso() -> String {
    let now = std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).unwrap_or_default();
    let secs = now.as_secs() as i64;
    let millis = now.subsec_millis();
    // days-from-civil ngược: đủ cho mốc thời gian, không cần crate.
    let days = secs.div_euclid(86_400);
    let rem = secs.rem_euclid(86_400);
    let (year, month, day) = civil_from_days(days);
    format!(
        "{year:04}-{month:02}-{day:02}T{:02}:{:02}:{:02}.{millis:03}Z",
        rem / 3600,
        (rem % 3600) / 60,
        rem % 60
    )
}

fn civil_from_days(days: i64) -> (i64, i64, i64) {
    let z = days + 719_468;
    let era = if z >= 0 { z } else { z - 146_096 } / 146_097;
    let doe = z - era * 146_097;
    let yoe = (doe - doe / 1460 + doe / 36_524 - doe / 146_096) / 365;
    let y = yoe + era * 400;
    let doy = doe - (365 * yoe + yoe / 4 - yoe / 100);
    let mp = (5 * doy + 2) / 153;
    let d = doy - (153 * mp + 2) / 5 + 1;
    let m = if mp < 10 { mp + 3 } else { mp - 9 };
    (if m <= 2 { y + 1 } else { y }, m, d)
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    fn temp_db(tag: &str) -> (std::path::PathBuf, std::path::PathBuf) {
        let dir = std::env::temp_dir().join(format!("eg-edit-{}-{}", tag, std::process::id()));
        let _ = std::fs::remove_dir_all(&dir);
        std::fs::create_dir_all(&dir).unwrap();
        let path = dir.join("edugame.sqlite");
        let connection = Connection::open(&path).unwrap();
        connection
            .execute_batch(
                "CREATE TABLE games (id TEXT PRIMARY KEY, title TEXT, subject TEXT, grade TEXT, topic TEXT,
                   template TEXT, created_at TEXT, updated_at TEXT, data_json TEXT NOT NULL);",
            )
            .unwrap();
        // Hai trò: trò được sửa có câu hỏi + hình minh hoạ để chứng minh phần trộn.
        let rich = json!({
            "id": "g1",
            "title": "Tên cũ",
            "subject": "Toán",
            "grade": "4",
            "template": "quiz",
            "questions": [
                { "id": "q1", "prompt": "1+1?", "options": [{ "id": "o1", "text": "2" }], "correctOptionId": "o1" },
                { "id": "q2", "prompt": "2+2?", "options": [{ "id": "o1", "text": "4" }], "correctOptionId": "o1" }
            ],
            "illustration": { "scene": "biển", "items": [{ "id": "i1" }] }
        });
        connection
            .execute(
                "INSERT INTO games VALUES ('g1','Tên cũ','Toán','4','','quiz','2026-12-01T08:00:00.000Z','2026-12-01T08:00:00.000Z',?1)",
                rusqlite::params![rich.to_string()],
            )
            .unwrap();
        connection
            .execute(
                "INSERT INTO games VALUES ('g2','Trò khác','Văn','5','','quiz','2026-12-02T08:00:00.000Z','2026-12-02T08:00:00.000Z',?1)",
                rusqlite::params![json!({ "id": "g2", "title": "Trò khác", "template": "quiz", "questions": [] }).to_string()],
            )
            .unwrap();
        (dir, path)
    }

    #[test]
    fn đọc_được_trò_để_sửa_kèm_số_câu_hỏi() {
        let (dir, path) = temp_db("read");
        let edit = read_game(&path, "g1").unwrap().expect("có trò");
        assert_eq!(edit.title, "Tên cũ");
        assert_eq!(edit.subject, "Toán");
        assert_eq!(edit.grade, "4");
        assert_eq!(edit.template, "quiz");
        assert_eq!(edit.question_count, 2);
        assert!(read_game(&path, "không-có").unwrap().is_none());
        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn lưu_giữ_nguyên_câu_hỏi_và_minh_hoạ_của_trò() {
        let (dir, path) = temp_db("merge");
        let saved = save_meta(&path, "g1", "  Tên mới  ", "Lịch sử", "5").expect("lưu được");
        assert_eq!(saved.title, "Tên mới", "phải cắt khoảng trắng hai đầu");
        assert_eq!(saved.subject, "Lịch sử");
        assert_eq!(saved.grade, "5");
        assert_eq!(saved.question_count, 2, "câu hỏi phải còn nguyên");

        let connection = Connection::open(&path).unwrap();
        let raw: String = connection.query_row("SELECT data_json FROM games WHERE id='g1'", [], |row| row.get(0)).unwrap();
        let value: Value = serde_json::from_str(&raw).unwrap();
        assert_eq!(value["questions"].as_array().unwrap().len(), 2);
        assert_eq!(value["illustration"]["scene"], "biển");
        assert_eq!(value["title"], "Tên mới");
        // Cột tiêu đề cũng phải đổi: thư viện đọc cột này để sắp xếp/tìm.
        let column_title: String = connection.query_row("SELECT title FROM games WHERE id='g1'", [], |row| row.get(0)).unwrap();
        assert_eq!(column_title, "Tên mới");
        // Và trò khác không bị đụng.
        let other_title: String = connection.query_row("SELECT title FROM games WHERE id='g2'", [], |row| row.get(0)).unwrap();
        assert_eq!(other_title, "Trò khác");
        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn tiêu_đề_rỗng_hoặc_quá_dài_bị_từ_chối_trước_khi_đụng_tới_tệp() {
        let (dir, path) = temp_db("validate");
        assert!(save_meta(&path, "g1", "   ", "Toán", "4").is_err());
        assert!(save_meta(&path, "g1", &"x".repeat(TITLE_MAX + 1), "Toán", "4").is_err());
        // Tệp không đổi.
        let edit = read_game(&path, "g1").unwrap().unwrap();
        assert_eq!(edit.title, "Tên cũ");
        assert_eq!(validate_meta("  A  ", " B ", "").unwrap(), ("A".to_string(), "B".to_string(), String::new()));
        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn không_có_trò_thì_báo_lỗi_chứ_không_tạo_dòng_mới() {
        let (dir, path) = temp_db("missing");
        let error = save_meta(&path, "khong-co", "Tên", "Toán", "4").expect_err("phải lỗi");
        assert!(error.contains("Không tìm thấy"), "thông báo phải đọc được: {error}");
        let connection = Connection::open(&path).unwrap();
        let count: i64 = connection.query_row("SELECT COUNT(*) FROM games", [], |row| row.get(0)).unwrap();
        assert_eq!(count, 2, "không được sinh dòng mới");
        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn mốc_cập_nhật_được_ghi_lại_theo_dạng_iso_utc() {
        let (dir, path) = temp_db("stamp");
        save_meta(&path, "g1", "Tên mới", "", "").unwrap();
        let connection = Connection::open(&path).unwrap();
        let stamp: String = connection.query_row("SELECT updated_at FROM games WHERE id='g1'", [], |row| row.get(0)).unwrap();
        assert!(stamp.ends_with('Z') && stamp.len() == 24, "mốc phải dạng 2026-12-13T09:00:00.000Z: {stamp}");
        assert_ne!(stamp, "2026-12-01T08:00:00.000Z", "phải là mốc MỚI");
        let _ = std::fs::remove_dir_all(&dir);
    }
}
