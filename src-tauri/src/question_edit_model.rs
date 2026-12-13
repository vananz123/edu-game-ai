//! S5 (mở màn) — SỬA CÂU HỎI bằng Rust: đọc và cập nhật MỘT câu trong `games.data_json`.
//!
//! Đây là thứ giáo viên thật sự sửa trước giờ dạy: câu hỏi quá khó, đáp án sai, lỗi chính tả. Nhát cắt này chỉ làm
//! **cập nhật một câu đã có** — thêm/xoá câu để nhát sau, vì mỗi thao tác thêm vào là một đường ghi mới vào dữ
//! liệu của giáo viên và phải có luật riêng.
//!
//! Khuôn dữ liệu (khuôn THẬT của sân chơi): `questions[i] = { id, prompt, options: [{id,text}], correctOptionId,
//! explain }`. Ba luật an toàn:
//!   1. **Trộn:** chỉ câu thứ `index` đổi; mọi câu khác và mọi khoá khác (minh hoạ, cài đặt trò) nguyên vẹn.
//!   2. **Giữ id phương án khi có thể:** hình minh hoạ/bộ tài nguyên có thể gắn theo id phương án, nên nếu số phương
//!      án không đổi và phương án ấy còn id thì **dùng lại id cũ**; chỉ sinh id mới cho phương án mới.
//!   3. **Kiểm trước khi ghi:** câu hỏi không được rỗng, phải có ≥ 2 phương án, mỗi phương án không rỗng, và
//!      `correctOptionId` phải nằm trong danh sách. Sai ⇒ lỗi, tệp không đổi.

use rusqlite::Connection;
use serde_json::{json, Value};
use std::path::Path;

/// Số phương án tối thiểu để một câu trắc nghiệm có nghĩa.
pub const MIN_OPTIONS: usize = 2;
/// Trần số phương án cho một câu (giao diện hiện tại cũng chỉ dựng tới 6).
pub const MAX_OPTIONS: usize = 6;

/// Một câu hỏi đã làm phẳng để giao diện vẽ được mà không chạm JSON.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct QuestionView {
    pub index: usize,
    pub prompt: String,
    pub options: Vec<String>,
    /// Chỉ số phương án đúng trong `options` (-1 khi dữ liệu hỏng).
    pub correct_index: i64,
    pub explain: String,
}

fn open_rw(path: &Path) -> Result<Connection, String> {
    if !path.exists() {
        return Err(format!("chưa có cơ sở dữ liệu thư viện: {}", path.display()));
    }
    Connection::open_with_flags(path, rusqlite::OpenFlags::SQLITE_OPEN_READ_WRITE | rusqlite::OpenFlags::SQLITE_OPEN_NO_MUTEX)
        .map_err(|error| format!("không mở được {}: {error}", path.display()))
}

fn load_game(connection: &Connection, game_id: &str) -> Result<Value, String> {
    let raw: String = connection
        .query_row("SELECT data_json FROM games WHERE id = ?1", [game_id], |row| row.get(0))
        .map_err(|error| match error {
            rusqlite::Error::QueryReturnedNoRows => format!("Không tìm thấy trò chơi: {game_id}"),
            other => format!("không đọc được trò chơi: {other}"),
        })?;
    serde_json::from_str(&raw).map_err(|error| format!("dữ liệu trò chơi không đọc được: {error}"))
}

fn option_text(option: &Value) -> String {
    option.get("text").and_then(Value::as_str).unwrap_or("").to_string()
}

/// Đọc danh sách câu hỏi. Trò ghép cặp/kho báu/đường đua không có `questions` ⇒ danh sách rỗng (không lỗi).
pub fn read_questions(db_path: &Path, game_id: &str) -> Result<Vec<QuestionView>, String> {
    let connection = open_rw(db_path)?;
    let game = load_game(&connection, game_id)?;
    Ok(questions_from(&game))
}

pub fn questions_from(game: &Value) -> Vec<QuestionView> {
    let Some(rows) = game.get("questions").and_then(Value::as_array) else { return Vec::new() };
    rows.iter()
        .enumerate()
        .map(|(index, question)| {
            let options: Vec<String> = question
                .get("options")
                .and_then(Value::as_array)
                .map(|list| list.iter().map(option_text).collect())
                .unwrap_or_default();
            let correct_id = question.get("correctOptionId").and_then(Value::as_str).unwrap_or("");
            let correct_index = question
                .get("options")
                .and_then(Value::as_array)
                .and_then(|list| {
                    list.iter().position(|option| option.get("id").and_then(Value::as_str) == Some(correct_id))
                })
                .map(|position| position as i64)
                .unwrap_or(-1);
            QuestionView {
                index,
                prompt: question.get("prompt").and_then(Value::as_str).unwrap_or("").to_string(),
                options,
                correct_index,
                explain: question.get("explain").and_then(Value::as_str).unwrap_or("").to_string(),
            }
        })
        .collect()
}

/// Kiểm đầu vào (tách riêng để test được và để lỗi hiện ra TRƯỚC khi mở transaction).
pub fn validate_question(prompt: &str, options: &[String], correct_index: i64) -> Result<(String, Vec<String>), String> {
    let prompt = prompt.trim().to_string();
    if prompt.is_empty() {
        return Err("Câu hỏi không được để trống.".to_string());
    }
    let options: Vec<String> = options.iter().map(|option| option.trim().to_string()).collect();
    if options.len() < MIN_OPTIONS {
        return Err(format!("Câu hỏi cần ít nhất {MIN_OPTIONS} phương án."));
    }
    if options.len() > MAX_OPTIONS {
        return Err(format!("Câu hỏi chỉ nhận tối đa {MAX_OPTIONS} phương án."));
    }
    if options.iter().any(|option| option.is_empty()) {
        return Err("Phương án không được để trống.".to_string());
    }
    if correct_index < 0 || correct_index as usize >= options.len() {
        return Err("Phải chọn đáp án đúng trong các phương án.".to_string());
    }
    Ok((prompt, options))
}

/// Cập nhật câu thứ `index`. Trả về danh sách câu sau khi lưu (để giao diện vẽ lại đúng thứ trên đĩa).
pub fn save_question(
    db_path: &Path,
    game_id: &str,
    index: usize,
    prompt: &str,
    options: &[String],
    correct_index: i64,
    // `None` = KHÔNG chạm vào `explain` đã có. Giao diện hiện chưa sửa được ô giải thích, nên nó phải truyền
    // `None`; nếu truyền `Some("")` thì mỗi lần lưu câu sẽ **xoá mất** lời giải thích của giáo viên.
    explain: Option<&str>,
) -> Result<Vec<QuestionView>, String> {
    let (prompt, options) = validate_question(prompt, options, correct_index)?;
    let mut connection = open_rw(db_path)?;
    let transaction = connection.transaction().map_err(|error| format!("không mở được transaction: {error}"))?;
    let mut game = load_game(&transaction, game_id)?;

    let Some(rows) = game.get_mut("questions").and_then(Value::as_array_mut) else {
        return Err("Trò chơi này không có danh sách câu hỏi.".to_string());
    };
    if rows.is_empty() {
        // Danh sách rỗng khác với "không có danh sách": giáo viên cần biết trò này chưa có câu nào để sửa.
        return Err("Trò chơi này chưa có câu hỏi nào.".to_string());
    }
    let Some(question) = rows.get_mut(index) else {
        return Err(format!("Không có câu hỏi số {}.", index + 1));
    };

    // Giữ id cũ của phương án ở cùng vị trí: bộ tài nguyên/minh hoạ có thể gắn theo id đó.
    let existing: Vec<Value> = question.get("options").and_then(Value::as_array).cloned().unwrap_or_default();
    let next_id = |position: usize| -> String {
        match existing.get(position).and_then(|option| option.get("id")).and_then(Value::as_str) {
            Some(id) if !id.trim().is_empty() => id.to_string(),
            _ => format!("o{}", position + 1),
        }
    };
    let option_values: Vec<Value> = options
        .iter()
        .enumerate()
        .map(|(position, text)| json!({ "id": next_id(position), "text": text }))
        .collect();
    let correct_option_id = option_values
        .get(correct_index as usize)
        .and_then(|option| option.get("id"))
        .and_then(Value::as_str)
        .unwrap_or("o1")
        .to_string();

    question["prompt"] = Value::String(prompt);
    question["options"] = Value::Array(option_values);
    question["correctOptionId"] = Value::String(correct_option_id);
    if let Some(explain) = explain {
        if explain.trim().is_empty() {
            // `Some("")` nghĩa là giáo viên CHỦ Ý xoá lời giải thích: bỏ hẳn khoá, không để chuỗi rỗng.
            if let Some(map) = question.as_object_mut() {
                map.remove("explain");
            }
        } else {
            question["explain"] = Value::String(explain.trim().to_string());
        }
    }

    transaction
        .execute(
            "UPDATE games SET updated_at = ?2, data_json = ?3 WHERE id = ?1",
            rusqlite::params![game_id, now_iso(), game.to_string()],
        )
        .map_err(|error| format!("không lưu được câu hỏi: {error}"))?;
    transaction.commit().map_err(|error| format!("không ghi xong được thay đổi: {error}"))?;

    read_questions(db_path, game_id)
}

fn now_iso() -> String {
    let now = std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).unwrap_or_default();
    let secs = now.as_secs() as i64;
    let millis = now.subsec_millis();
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

    fn temp_db(tag: &str) -> (std::path::PathBuf, std::path::PathBuf) {
        let dir = std::env::temp_dir().join(format!("eg-qedit-{}-{}", tag, std::process::id()));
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
        let game = json!({
            "id": "g1",
            "title": "Ôn tập",
            "template": "quiz",
            "questions": [
                { "id": "q1", "prompt": "Thủ đô Việt Nam?", "options": [
                    { "id": "opt-hn", "text": "Hà Nội" }, { "id": "opt-hue", "text": "Huế" } ],
                  "correctOptionId": "opt-hn", "explain": "Hà Nội." },
                { "id": "q2", "prompt": "2+3?", "options": [
                    { "id": "a", "text": "4" }, { "id": "b", "text": "5" } ],
                  "correctOptionId": "b" }
            ],
            "illustration": { "scene": "lớp học" }
        });
        connection
            .execute(
                "INSERT INTO games VALUES ('g1','Ôn tập','Toán','4','','quiz','2026-12-01T08:00:00.000Z','2026-12-01T08:00:00.000Z',?1)",
                rusqlite::params![game.to_string()],
            )
            .unwrap();
        (dir, path)
    }

    #[test]
    fn đọc_đúng_câu_hỏi_phương_án_và_chỉ_số_đáp_án_đúng() {
        let (dir, path) = temp_db("read");
        let questions = read_questions(&path, "g1").unwrap();
        assert_eq!(questions.len(), 2);
        assert_eq!(questions[0].prompt, "Thủ đô Việt Nam?");
        assert_eq!(questions[0].options, vec!["Hà Nội".to_string(), "Huế".to_string()]);
        assert_eq!(questions[0].correct_index, 0);
        assert_eq!(questions[1].correct_index, 1);
        assert_eq!(questions[1].explain, "", "câu không có explain thì rỗng, không phải lỗi");
        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn sửa_một_câu_giữ_nguyên_câu_khác_và_minh_hoạ() {
        let (dir, path) = temp_db("merge");
        let saved = save_question(
            &path,
            "g1",
            1,
            "  3+3 bằng mấy?  ",
            &["6".to_string(), "7".to_string(), "8".to_string()],
            0,
            Some("Sáu."),
        )
        .expect("lưu được");
        assert_eq!(saved.len(), 2, "số câu không đổi");
        assert_eq!(saved[0].prompt, "Thủ đô Việt Nam?", "câu khác phải nguyên vẹn");
        assert_eq!(saved[1].prompt, "3+3 bằng mấy?", "phải cắt khoảng trắng");
        assert_eq!(saved[1].options.len(), 3);
        assert_eq!(saved[1].correct_index, 0);
        assert_eq!(saved[1].explain, "Sáu.");

        let connection = Connection::open(&path).unwrap();
        let raw: String = connection.query_row("SELECT data_json FROM games WHERE id='g1'", [], |row| row.get(0)).unwrap();
        let value: Value = serde_json::from_str(&raw).unwrap();
        assert_eq!(value["illustration"]["scene"], "lớp học", "khoá khác phải nguyên vẹn");
        assert_eq!(value["questions"][0]["options"][0]["id"], "opt-hn", "id phương án câu KHÁC không được đổi");
        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn giữ_id_phương_án_cũ_ở_cùng_vị_trí_và_chỉ_sinh_id_cho_phương_án_mới() {
        let (dir, path) = temp_db("ids");
        save_question(
            &path,
            "g1",
            0,
            "Thủ đô Việt Nam?",
            &["Hà Nội".to_string(), "Huế".to_string(), "Đà Nẵng".to_string()],
            2,
            None,
        )
        .unwrap();
        let connection = Connection::open(&path).unwrap();
        let raw: String = connection.query_row("SELECT data_json FROM games WHERE id='g1'", [], |row| row.get(0)).unwrap();
        let value: Value = serde_json::from_str(&raw).unwrap();
        let options = value["questions"][0]["options"].as_array().unwrap();
        assert_eq!(options[0]["id"], "opt-hn", "phương án 1 phải giữ id cũ");
        assert_eq!(options[1]["id"], "opt-hue", "phương án 2 phải giữ id cũ");
        assert_eq!(options[2]["id"], "o3", "phương án MỚI mới được sinh id");
        assert_eq!(value["questions"][0]["correctOptionId"], "o3", "đáp án đúng phải trỏ tới phương án đã chọn");
        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn explain_rỗng_thì_bỏ_hẳn_khoá_thay_vì_để_chuỗi_rỗng() {
        let (dir, path) = temp_db("explain");
        save_question(&path, "g1", 0, "Câu", &["A".to_string(), "B".to_string()], 0, Some("   ")).unwrap();
        let connection = Connection::open(&path).unwrap();
        let raw: String = connection.query_row("SELECT data_json FROM games WHERE id='g1'", [], |row| row.get(0)).unwrap();
        let value: Value = serde_json::from_str(&raw).unwrap();
        assert!(value["questions"][0].get("explain").is_none());
        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn giao_diện_truyền_none_thì_lời_giải_thích_cũ_được_giữ_nguyên() {
        // Đây là lỗi dữ liệu THẬT nếu không có luật này: trang Câu hỏi chưa sửa được ô giải thích, nên mỗi lần
        // bấm "Lưu câu" sẽ xoá mất lời giải thích giáo viên đã viết.
        let (dir, path) = temp_db("keep-explain");
        save_question(&path, "g1", 0, "Thủ đô Việt Nam?", &["Hà Nội".to_string(), "Huế".to_string()], 0, None).unwrap();
        let connection = Connection::open(&path).unwrap();
        let raw: String = connection.query_row("SELECT data_json FROM games WHERE id='g1'", [], |row| row.get(0)).unwrap();
        let value: Value = serde_json::from_str(&raw).unwrap();
        assert_eq!(value["questions"][0]["explain"], "Hà Nội.", "phải giữ nguyên lời giải thích");
        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn đầu_vào_sai_bị_từ_chối_và_tệp_không_đổi() {
        let (dir, path) = temp_db("validate");
        let before = std::fs::read(&path).unwrap();
        assert!(save_question(&path, "g1", 0, "  ", &["A".into(), "B".into()], 0, None).is_err(), "câu rỗng");
        assert!(save_question(&path, "g1", 0, "Câu", &["A".into()], 0, None).is_err(), "một phương án");
        assert!(save_question(&path, "g1", 0, "Câu", &["A".into(), "  ".into()], 0, None).is_err(), "phương án rỗng");
        assert!(save_question(&path, "g1", 0, "Câu", &["A".into(), "B".into()], 5, None).is_err(), "đáp án ngoài danh sách");
        assert!(save_question(&path, "g1", 9, "Câu", &["A".into(), "B".into()], 0, None).is_err(), "câu không tồn tại");
        assert_eq!(std::fs::read(&path).unwrap(), before, "tệp không được đổi");
        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn trò_không_có_danh_sách_câu_hỏi_thì_báo_lỗi_rõ_ràng() {
        let (dir, path) = temp_db("none");
        let connection = Connection::open(&path).unwrap();
        connection
            .execute(
                "INSERT INTO games VALUES ('g2','Ghép','','','','matching','2026-12-01T08:00:00.000Z','2026-12-01T08:00:00.000Z',?1)",
                rusqlite::params![json!({ "id": "g2", "template": "matching", "questions": [] }).to_string()],
            )
            .unwrap();
        assert!(read_questions(&path, "g2").unwrap().is_empty());
        let error = save_question(&path, "g2", 0, "Câu", &["A".into(), "B".into()], 0, None).expect_err("phải lỗi");
        assert!(error.contains("chưa có câu hỏi nào"), "{error}");
        let _ = std::fs::remove_dir_all(&dir);
    }
}
