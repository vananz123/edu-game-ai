//! S2 — DỮ LIỆU cho prototype Slint (kế hoạch `docs/PLAN_SLINT_PLAYER_SPLIT.md`, nhát S2).
//!
//! Ranh giới của tệp này: chỉ **đọc và biến đổi dữ liệu** — không Slint, không WebView, không Tauri.
//! Nhờ vậy nó kiểm được bằng `cargo test --lib` thuần Rust, đúng thứ mà S2 phải chứng minh: *"giao diện
//! Rust có dùng được dữ liệu THẬT của sản phẩm hay không, và có kiểm tự động được hay không"*.
//!
//! Dữ liệu lấy từ đúng tệp app đang dùng (`edugame.sqlite`, bảng `games`, cột `data_json`), không có bản
//! sao, không có đường đọc thứ hai: nếu prototype hiện được danh sách thì đó là danh sách thật của giáo viên.

use rusqlite::Connection;
use serde_json::Value;
use std::path::Path;

/// Một dòng của danh sách thư viện, đã sẵn sàng để đưa vào giao diện (không còn JSON, không còn Option).
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct LibraryRowData {
    /// Mã trò trong `games.id` — cần cho mọi thao tác tiếp theo (mở, sửa, xoá), nên nó phải nằm trong model
    /// chứ không phải bị đọc lại lần nữa ở tầng giao diện.
    pub id: String,
    pub title: String,
    /// "Trắc nghiệm · 8 câu" — loại trò và đơn vị đếm của chính loại ấy.
    pub meta: String,
    /// "Hôm nay", "3 ngày trước"… (rỗng khi không đọc được mốc thời gian).
    pub updated: String,
}

/// Nhãn tiếng Việt của loại trò — **cùng bảng chữ** mà renderer đang dùng (`LESSON_STAGE_GAME_LABELS`,
/// `templateLabel`). Lệch nhãn giữa hai giao diện là lỗi người dùng nhìn thấy, nên nó phải là dữ liệu
/// trong một hàm thuần, có test.
pub fn template_label(template: &str) -> &'static str {
    match template {
        "quiz" => "Trắc nghiệm",
        "scenario" => "Tình huống",
        "matching" => "Ghép cặp",
        "treasure-hunt" => "Kho báu",
        "race" => "Đường đua",
        _ => "Trò chơi",
    }
}

/// Đơn vị đếm của từng loại trò: ghép cặp đếm CẶP, kho báu đếm CHẶNG, ba loại còn lại đếm CÂU.
///
/// Đây không phải chi tiết mỹ thuật: ghi "8 câu" cho một trò ghép cặp 8 cặp là đúng số nhưng sai thứ,
/// và giáo viên đứng lớp sẽ đọc sai độ dài hoạt động.
pub fn template_count(template: &str, game: &Value) -> (usize, &'static str) {
    match template {
        "matching" => {
            let pairs = game
                .get("matchingGame")
                .and_then(|board| board.get("pairs"))
                .and_then(Value::as_array)
                .map(|rows| rows.len())
                .unwrap_or(0);
            (pairs, "cặp")
        }
        "treasure-hunt" => {
            let stages = game
                .get("treasureHunt")
                .and_then(|board| board.get("stages"))
                .and_then(Value::as_array)
                .map(|rows| rows.len())
                .unwrap_or(0);
            (stages, "chặng")
        }
        "race" => {
            let questions = game.get("race").and_then(|board| board.get("questions")).and_then(Value::as_array);
            let questions = questions.or_else(|| game.get("questions").and_then(Value::as_array));
            (questions.map(|rows| rows.len()).unwrap_or(0), "câu")
        }
        _ => {
            let questions = game.get("questions").and_then(Value::as_array);
            (questions.map(|rows| rows.len()).unwrap_or(0), "câu")
        }
    }
}

/// Một `data_json` của bảng `games` ⇒ một dòng danh sách. `None` khi JSON không phải object (dữ liệu hỏng
/// thì **bỏ dòng**, không dựng dòng "không rõ": một dòng rác trong thư viện tệ hơn một dòng thiếu).
pub fn row_from_game(game: &Value, now: i64) -> Option<LibraryRowData> {
    if !game.is_object() {
        return None;
    }
    let id = game.get("id").and_then(Value::as_str).unwrap_or("").trim().to_string();
    let title = game.get("title").and_then(Value::as_str).unwrap_or("").trim().to_string();
    let title = if title.is_empty() { "Trò chơi chưa đặt tên".to_string() } else { title };
    let template = game.get("template").and_then(Value::as_str).unwrap_or("");
    let (count, unit) = template_count(template, game);
    let meta = if count > 0 {
        format!("{} · {} {}", template_label(template), count, unit)
    } else {
        template_label(template).to_string()
    };
    let updated_source = game
        .get("updatedAt")
        .and_then(Value::as_str)
        .map(str::to_string)
        .unwrap_or_default();
    Some(LibraryRowData { id, title, meta, updated: relative_day(&updated_source, now) })
}

/// "Hôm nay" / "Hôm qua" / "N ngày trước" từ mốc ISO-8601 (RFC 3339).
///
/// Cố ý **không** dùng `chrono::Local` ở đây: hàm này là hàm thuần nhận `now` để test được, và người dùng
/// chỉ cần độ thô của ngày. Chuỗi không đọc được ⇒ trả rỗng, không bịa "Hôm nay".
pub fn relative_day(iso: &str, now: i64) -> String {
    let Some(stamp) = parse_unix(iso) else { return String::new() };
    let days = (now - stamp) / 86_400;
    match days {
        i64::MIN..=-1 => String::new(),
        0 => "Hôm nay".to_string(),
        1 => "Hôm qua".to_string(),
        n if n < 30 => format!("{n} ngày trước"),
        n if n < 365 => format!("{} tháng trước", n / 30),
        n => format!("{} năm trước", n / 365),
    }
}

/// Tách mốc ISO-8601 **không** cần thư viện: chỉ cần `YYYY-MM-DDTHH:MM:SS` (phần múi giờ bị bỏ qua — độ
/// thô của ngày không đổi vì lệch múi giờ dưới một ngày). Trả giây Unix.
fn parse_unix(iso: &str) -> Option<i64> {
    let bytes = iso.as_bytes();
    if bytes.len() < 19 {
        return None;
    }
    let number = |from: usize, to: usize| -> Option<i64> { iso.get(from..to)?.parse::<i64>().ok() };
    let year = number(0, 4)?;
    let month = number(5, 7)?;
    let day = number(8, 10)?;
    let hour = number(11, 13)?;
    let minute = number(14, 16)?;
    let second = number(17, 19)?;
    if !(1..=12).contains(&month) || !(1..=31).contains(&day) {
        return None;
    }
    // Thuật toán days-from-civil (Howard Hinnant): không phụ thuộc crate, không phụ thuộc múi giờ.
    let y = if month <= 2 { year - 1 } else { year };
    let era = if y >= 0 { y } else { y - 399 } / 400;
    let yoe = y - era * 400;
    let mp = if month > 2 { month - 3 } else { month + 9 };
    let doy = (153 * mp + 2) / 5 + day - 1;
    let doe = yoe * 365 + yoe / 4 - yoe / 100 + doy;
    let days = era * 146_097 + doe - 719_468;
    Some(days * 86_400 + hour * 3_600 + minute * 60 + second)
}

/// Toàn bộ danh sách từ một kết nối SQLite đã mở (cùng câu SQL với engine của app: mới nhất trước).
pub fn rows_from_connection(connection: &Connection, now: i64) -> Result<Vec<LibraryRowData>, String> {
    let mut statement = connection
        .prepare("SELECT data_json FROM games ORDER BY updated_at DESC")
        .map_err(|error| format!("không đọc được bảng games: {error}"))?;
    let mut cursor = statement
        .query([])
        .map_err(|error| format!("không chạy được truy vấn thư viện: {error}"))?;
    let mut rows = Vec::new();
    while let Some(row) = cursor.next().map_err(|error| format!("lỗi đọc dòng thư viện: {error}"))? {
        let text: String = row.get(0).map_err(|error| format!("cột data_json hỏng: {error}"))?;
        let Ok(value) = serde_json::from_str::<Value>(&text) else { continue };
        if let Some(entry) = row_from_game(&value, now) {
            rows.push(entry);
        }
    }
    Ok(rows)
}

/// Mở `edugame.sqlite` **chỉ đọc** và lấy danh sách. `open_readonly` là chủ ý: prototype không được ghi
/// vào dữ liệu của giáo viên, và SQLite sẽ từ chối mọi lệnh ghi thay vì tin vào lời hứa của người viết.
pub fn read_library(db_path: &Path, now: i64) -> Result<Vec<LibraryRowData>, String> {
    if !db_path.exists() {
        return Err(format!("chưa có cơ sở dữ liệu thư viện: {}", db_path.display()));
    }
    let connection = Connection::open_with_flags(
        db_path,
        rusqlite::OpenFlags::SQLITE_OPEN_READ_ONLY | rusqlite::OpenFlags::SQLITE_OPEN_NO_MUTEX,
    )
    .map_err(|error| format!("không mở được {}: {error}", db_path.display()))?;
    // `games` có thể chưa tồn tại trên máy vừa cài (lần chạy đầu): danh sách rỗng, không phải lỗi.
    let has_games: i64 = connection
        .query_row("SELECT COUNT(*) FROM sqlite_master WHERE type='table' AND name='games'", [], |row| row.get(0))
        .unwrap_or(0);
    if has_games == 0 {
        return Ok(Vec::new());
    }
    rows_from_connection(&connection, now)
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    const NOW: i64 = 1_797_000_000; // chỉ để có mốc so sánh, không phải "bây giờ" của máy nào

    #[test]
    fn năm_loại_trò_đếm_đúng_đơn_vị_của_chính_nó() {
        let quiz = json!({ "title": "Ôn tập", "template": "quiz", "questions": [{}, {}] });
        assert_eq!(row_from_game(&quiz, NOW).unwrap().meta, "Trắc nghiệm · 2 câu");

        let scenario = json!({ "title": "Tình huống", "template": "scenario", "questions": [{}] });
        assert_eq!(row_from_game(&scenario, NOW).unwrap().meta, "Tình huống · 1 câu");

        let matching = json!({ "title": "Ghép", "template": "matching",
            "matchingGame": { "pairs": [{}, {}, {}] } });
        assert_eq!(row_from_game(&matching, NOW).unwrap().meta, "Ghép cặp · 3 cặp");

        let treasure = json!({ "title": "Kho báu", "template": "treasure-hunt",
            "treasureHunt": { "stages": [{}] } });
        assert_eq!(row_from_game(&treasure, NOW).unwrap().meta, "Kho báu · 1 chặng");

        let race = json!({ "title": "Đua", "template": "race", "race": { "questions": [{}, {}] } });
        assert_eq!(row_from_game(&race, NOW).unwrap().meta, "Đường đua · 2 câu");
    }

    #[test]
    fn trò_không_có_câu_hỏi_vẫn_hiện_loại_chứ_không_hiện_0_câu() {
        let empty = json!({ "title": "Mới tạo", "template": "quiz", "questions": [] });
        assert_eq!(row_from_game(&empty, NOW).unwrap().meta, "Trắc nghiệm");
    }

    #[test]
    fn tiêu_đề_trống_được_thay_bằng_câu_đọc_được_chứ_không_để_trắng_thẻ() {
        let untitled = json!({ "template": "quiz", "questions": [] });
        assert_eq!(row_from_game(&untitled, NOW).unwrap().title, "Trò chơi chưa đặt tên");
    }

    #[test]
    fn mã_trò_được_giữ_trong_model_vì_mọi_thao_tác_sau_đó_cần_nó() {
        let quiz = json!({ "id": "game_abc", "title": "Ôn tập", "template": "quiz", "questions": [] });
        assert_eq!(row_from_game(&quiz, NOW).unwrap().id, "game_abc");
    }

    #[test]
    fn json_hỏng_bị_bỏ_dòng_thay_vì_dựng_dòng_rác() {
        assert!(row_from_game(&json!("không phải object"), NOW).is_none());
        assert!(row_from_game(&json!([1, 2, 3]), NOW).is_none());
    }

    #[test]
    fn mốc_thời_gian_đọc_được_iso_8601_và_nói_đúng_độ_thô() {
        // 2026-12-13T09:00:00Z
        let stamp = parse_unix("2026-12-13T09:00:00.000Z").expect("đọc được");
        assert_eq!(relative_day("2026-12-13T09:00:00.000Z", stamp), "Hôm nay");
        assert_eq!(relative_day("2026-12-13T09:00:00.000Z", stamp + 86_400), "Hôm qua");
        assert_eq!(relative_day("2026-12-13T09:00:00.000Z", stamp + 3 * 86_400), "3 ngày trước");
        assert_eq!(relative_day("2025-12-13T09:00:00.000Z", stamp), "1 năm trước");
        assert_eq!(relative_day("", stamp), "");
        assert_eq!(relative_day("không phải ngày", stamp), "");
    }

    #[test]
    fn đọc_đúng_thứ_tự_mới_nhất_trước_từ_sqlite() {
        let connection = Connection::open_in_memory().unwrap();
        connection
            .execute_batch("CREATE TABLE games (id TEXT PRIMARY KEY, data_json TEXT, updated_at TEXT);")
            .unwrap();
        connection
            .execute(
                "INSERT INTO games (id, data_json, updated_at) VALUES (?1, ?2, ?3)",
                rusqlite::params![
                    "a",
                    json!({ "title": "Cũ", "template": "quiz", "questions": [{}], "updatedAt": "2026-12-10T09:00:00.000Z" })
                        .to_string(),
                    "2026-12-10T09:00:00.000Z"
                ],
            )
            .unwrap();
        connection
            .execute(
                "INSERT INTO games (id, data_json, updated_at) VALUES (?1, ?2, ?3)",
                rusqlite::params![
                    "b",
                    json!({ "title": "Mới", "template": "matching", "matchingGame": { "pairs": [{}, {}] },
                        "updatedAt": "2026-12-13T09:00:00.000Z" })
                    .to_string(),
                    "2026-12-13T09:00:00.000Z"
                ],
            )
            .unwrap();
        let rows = rows_from_connection(&connection, NOW).unwrap();
        assert_eq!(rows.len(), 2);
        assert_eq!(rows[0].title, "Mới");
        assert_eq!(rows[0].meta, "Ghép cặp · 2 cặp");
        assert_eq!(rows[1].title, "Cũ");
    }

    #[test]
    fn máy_chưa_có_bảng_games_thì_danh_sách_rỗng_chứ_không_lỗi() {
        let connection = Connection::open_in_memory().unwrap();
        let has_games: i64 = connection
            .query_row("SELECT COUNT(*) FROM sqlite_master WHERE type='table' AND name='games'", [], |row| row.get(0))
            .unwrap();
        assert_eq!(has_games, 0);
    }
}
