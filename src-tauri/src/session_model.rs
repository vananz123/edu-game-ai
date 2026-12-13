//! S3c — `SessionService` bước đầu bằng **Rust**: đọc bảng `sessions` mà không cần WebView.
//!
//! Vì sao dịch vụ này được làm trước các dịch vụ khác: trang Thư viện (S4) cần nó ngay — mỗi thẻ trò phải nói
//! "đã chơi mấy lượt, điểm cao nhất bao nhiêu" — và báo cáo sau tiết học cũng đọc đúng bảng này. Hiện nó là
//! TypeScript chạy trong `deno_core`; tệp này là bản Rust đầu tiên của cùng luật, cùng câu SQL.
//!
//! Ranh giới: chỉ **đọc**. Ghi phiên vẫn do app chính (một nguồn sự thật duy nhất — quyết định #423): nhát cắt
//! này không mở đường ghi thứ hai vào dữ liệu của giáo viên.
//!
//! Bảng thật (`src/services/storage/library-ops.ts`): `sessions(id, created_at, data_json)`; toàn bộ phiên nằm
//! trong `data_json`, nên mọi trường đều phải phòng thủ — một dòng hỏng không được làm sập danh sách.

use rusqlite::Connection;
use serde_json::Value;
use std::path::Path;

/// Một lượt chơi, đã làm phẳng để tầng giao diện/báo cáo không phải chạm JSON.
#[derive(Debug, Clone, PartialEq)]
pub struct SessionRowData {
    pub id: String,
    pub game_id: String,
    pub game_title: String,
    pub player_name: String,
    pub points: i64,
    pub max: i64,
    /// 0–100, đã kẹp: dữ liệu cũ có thể thiếu `percent`.
    pub percent: i64,
    pub correct: i64,
    pub total: i64,
    pub duration_seconds: i64,
    pub created_at: String,
    /// "Hôm nay" / "Hôm qua" / "N ngày trước" — cùng hàm với thư viện để hai trang không lệch chữ.
    pub day: String,
}

/// Tổng hợp của một trò: thứ mà một thẻ thư viện cần.
#[derive(Debug, Clone, PartialEq, Eq, Default)]
pub struct GameSessionStats {
    pub plays: usize,
    pub best_points: i64,
    pub best_max: i64,
    /// Ngày của lượt gần nhất (chuỗi đã thân thiện), rỗng khi chưa chơi lượt nào.
    pub last_day: String,
}

fn text(value: Option<&Value>) -> String {
    value.and_then(Value::as_str).unwrap_or("").trim().to_string()
}

fn number(value: Option<&Value>) -> i64 {
    match value {
        Some(Value::Number(number)) => number.as_f64().map(|n| n.round() as i64).unwrap_or(0),
        Some(Value::String(text)) => text.trim().parse::<f64>().map(|n| n.round() as i64).unwrap_or(0),
        _ => 0,
    }
}

/// Một `data_json` của bảng `sessions` ⇒ một dòng. `None` khi JSON không phải object.
pub fn row_from_session(id: &str, created_at: &str, session: &Value, now: i64) -> Option<SessionRowData> {
    if !session.is_object() {
        return None;
    }
    let points = number(session.get("points"));
    let max = number(session.get("max"));
    // `percent` có thể thiếu (dữ liệu trước khi có trường này): tính lại từ points/max thay vì hiện 0 %.
    let percent = if session.get("percent").is_some() {
        number(session.get("percent"))
    } else if max > 0 {
        (points * 100 + max / 2) / max
    } else {
        0
    };
    let created = if created_at.trim().is_empty() {
        text(session.get("createdAt"))
    } else {
        created_at.to_string()
    };
    Some(SessionRowData {
        id: id.to_string(),
        game_id: text(session.get("gameId")),
        game_title: text(session.get("gameTitle")),
        player_name: text(session.get("playerName")),
        points,
        max,
        percent: percent.clamp(0, 100),
        correct: number(session.get("correct")),
        total: number(session.get("total")),
        duration_seconds: number(session.get("durationSeconds")),
        day: super::slint_model::relative_day(&created, now),
        created_at: created,
    })
}

/// Đọc phiên từ SQLite, **mới nhất trước**, có thể lọc theo trò và giới hạn số dòng.
///
/// Giới hạn có mặc định (1000) vì bảng này phình theo số lượt chơi thật của một lớp học; một màn hình không bao
/// giờ cần hơn thế, còn một câu SQL không giới hạn thì sẽ có ngày chậm trước khi ai kịp nhận ra.
pub fn read_sessions(
    db_path: &Path,
    game_id: Option<&str>,
    limit: usize,
    now: i64,
) -> Result<Vec<SessionRowData>, String> {
    if !db_path.exists() {
        return Err(format!("chưa có cơ sở dữ liệu thư viện: {}", db_path.display()));
    }
    let connection = Connection::open_with_flags(
        db_path,
        rusqlite::OpenFlags::SQLITE_OPEN_READ_ONLY | rusqlite::OpenFlags::SQLITE_OPEN_NO_MUTEX,
    )
    .map_err(|error| format!("không mở được {}: {error}", db_path.display()))?;
    let has_table: i64 = connection
        .query_row("SELECT COUNT(*) FROM sqlite_master WHERE type='table' AND name='sessions'", [], |row| row.get(0))
        .unwrap_or(0);
    if has_table == 0 {
        return Ok(Vec::new());
    }
    rows_from_connection(&connection, game_id, limit, now)
}

/// Phần đọc dùng chung, tách ra để test không cần tệp.
pub fn rows_from_connection(
    connection: &Connection,
    game_id: Option<&str>,
    limit: usize,
    now: i64,
) -> Result<Vec<SessionRowData>, String> {
    let mut statement = connection
        .prepare("SELECT id, created_at, data_json FROM sessions ORDER BY created_at DESC")
        .map_err(|error| format!("không đọc được bảng sessions: {error}"))?;
    let mut cursor = statement
        .query([])
        .map_err(|error| format!("không chạy được truy vấn phiên: {error}"))?;
    let mut rows = Vec::new();
    while let Some(row) = cursor.next().map_err(|error| format!("lỗi đọc dòng phiên: {error}"))? {
        let id: String = row.get(0).map_err(|error| format!("cột id hỏng: {error}"))?;
        let created_at: String = row.get(1).unwrap_or_default();
        let text_json: String = row.get(2).map_err(|error| format!("cột data_json hỏng: {error}"))?;
        let Ok(value) = serde_json::from_str::<Value>(&text_json) else { continue };
        let Some(entry) = row_from_session(&id, &created_at, &value, now) else { continue };
        // Lọc theo trò ở đây (không trong SQL): `gameId` nằm trong JSON, nên SQL không lọc thẳng được mà không
        // thêm cột — và thêm cột là đổi schema của app đang chạy.
        if let Some(wanted) = game_id {
            if entry.game_id != wanted {
                continue;
            }
        }
        rows.push(entry);
        if rows.len() >= limit {
            break;
        }
    }
    Ok(rows)
}

/// Câu thống kê của một thẻ thư viện: *"đã chơi 3 lượt · cao nhất 9/12"*.
///
/// Vì sao là hàm thuần có test: đây là câu giáo viên đọc để quyết định có cho lớp chơi lại hay không, và nó có
/// bốn trạng thái dễ sai (chưa chơi, cao nhất 0 điểm, chơi 1 lượt, mẫu số 0 của dữ liệu cũ).
pub fn stats_label(stats: &GameSessionStats) -> String {
    if stats.plays == 0 {
        return "chưa có lượt chơi nào".to_string();
    }
    let plays = if stats.plays == 1 { "1 lượt".to_string() } else { format!("{} lượt", stats.plays) };
    if stats.best_max > 0 {
        format!("đã chơi {plays} · cao nhất {}/{}", stats.best_points, stats.best_max)
    } else {
        format!("đã chơi {plays}")
    }
}

/// Tổng hợp cho một trò. `best_points` đi kèm `best_max` để câu "cao nhất 8/10" luôn đọc được.
pub fn stats_for_game(rows: &[SessionRowData]) -> GameSessionStats {
    let mut stats = GameSessionStats::default();
    for row in rows {
        stats.plays += 1;
        if row.points > stats.best_points || (row.points == stats.best_points && row.max > stats.best_max) {
            stats.best_points = row.points;
            stats.best_max = row.max;
        }
    }
    if let Some(first) = rows.first() {
        stats.last_day = first.day.clone();
    }
    stats
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    /// 2026-12-13T09:00:00Z — muộn hơn `RECENT` một giờ, nên "Hôm nay" là câu trả lời đúng duy nhất.
    const NOW: i64 = 1_797_148_800 + 3_600;
    const RECENT: &str = "2026-12-13T08:00:00.000Z";

    #[test]
    fn phiên_đầy_đủ_đọc_đúng_mọi_trường() {
        let session = json!({
            "gameId": "g1", "gameTitle": "Ôn tập", "playerName": "Lan",
            "points": 8, "max": 10, "percent": 80, "correct": 8, "total": 10,
            "durationSeconds": 95, "createdAt": RECENT
        });
        let row = row_from_session("s1", RECENT, &session, NOW).unwrap();
        assert_eq!(row.game_id, "g1");
        assert_eq!(row.player_name, "Lan");
        assert_eq!((row.points, row.max, row.percent), (8, 10, 80));
        assert_eq!(row.duration_seconds, 95);
        assert_eq!(row.day, "Hôm nay");
    }

    #[test]
    fn phiên_cũ_thiếu_percent_thì_tính_lại_thay_vì_hiện_0() {
        let session = json!({ "gameId": "g1", "points": 3, "max": 4 });
        let row = row_from_session("s2", RECENT, &session, NOW).unwrap();
        assert_eq!(row.percent, 75, "3/4 phải là 75 %, không phải 0 %");
    }

    #[test]
    fn percent_dữ_liệu_hỏng_bị_kẹp_vào_khoảng_0_100() {
        let session = json!({ "gameId": "g1", "points": 1, "max": 1, "percent": 250 });
        assert_eq!(row_from_session("s3", RECENT, &session, NOW).unwrap().percent, 100);
        let negative = json!({ "gameId": "g1", "percent": -20 });
        assert_eq!(row_from_session("s4", RECENT, &negative, NOW).unwrap().percent, 0);
    }

    #[test]
    fn json_hỏng_bị_bỏ_dòng_chứ_không_làm_sập_danh_sách() {
        assert!(row_from_session("s5", RECENT, &json!("không phải object"), NOW).is_none());
        assert!(row_from_session("s6", RECENT, &json!([1, 2]), NOW).is_none());
    }

    #[test]
    fn điểm_có_thể_là_chuỗi_như_dữ_liệu_cũ() {
        let session = json!({ "gameId": "g1", "points": "7", "max": "10" });
        let row = row_from_session("s7", RECENT, &session, NOW).unwrap();
        assert_eq!((row.points, row.max), (7, 10));
    }

    #[test]
    fn tổng_hợp_lấy_điểm_cao_nhất_kèm_mẫu_số_và_số_lượt() {
        let rows = vec![
            SessionRowData { id: "a".into(), game_id: "g1".into(), game_title: String::new(), player_name: String::new(), points: 5, max: 10, percent: 50, correct: 5, total: 10, duration_seconds: 30, created_at: RECENT.into(), day: "Hôm nay".into() },
            SessionRowData { id: "b".into(), game_id: "g1".into(), game_title: String::new(), player_name: String::new(), points: 9, max: 12, percent: 75, correct: 9, total: 12, duration_seconds: 40, created_at: RECENT.into(), day: "Hôm nay".into() },
            SessionRowData { id: "c".into(), game_id: "g1".into(), game_title: String::new(), player_name: String::new(), points: 2, max: 10, percent: 20, correct: 2, total: 10, duration_seconds: 20, created_at: RECENT.into(), day: "Hôm nay".into() },
        ];
        let stats = stats_for_game(&rows);
        assert_eq!(stats.plays, 3);
        assert_eq!((stats.best_points, stats.best_max), (9, 12));
        assert_eq!(stats.last_day, "Hôm nay");
        assert_eq!(stats_for_game(&[]), GameSessionStats::default());
    }

    #[test]
    fn câu_thống_kê_của_thẻ_đọc_được_ở_bốn_trạng_thái() {
        assert_eq!(stats_label(&GameSessionStats::default()), "chưa có lượt chơi nào");
        let one = GameSessionStats { plays: 1, best_points: 8, best_max: 10, last_day: "Hôm nay".into() };
        assert_eq!(stats_label(&one), "đã chơi 1 lượt · cao nhất 8/10", "một lượt phải nói 'lượt', không 'lượt chơi'");
        let many = GameSessionStats { plays: 3, best_points: 9, best_max: 12, last_day: String::new() };
        assert_eq!(stats_label(&many), "đã chơi 3 lượt · cao nhất 9/12");
        let no_max = GameSessionStats { plays: 2, best_points: 0, best_max: 0, last_day: String::new() };
        assert_eq!(stats_label(&no_max), "đã chơi 2 lượt", "mẫu số 0 thì không được hiện 'cao nhất 0/0'");
    }

    #[test]
    fn đọc_từ_sqlite_đúng_thứ_tự_mới_nhất_trước_và_lọc_được_theo_trò() {
        let connection = Connection::open_in_memory().unwrap();
        connection
            .execute_batch("CREATE TABLE sessions (id TEXT PRIMARY KEY, created_at TEXT NOT NULL, data_json TEXT NOT NULL);")
            .unwrap();
        let insert = |id: &str, created: &str, game: &str| {
            connection
                .execute(
                    "INSERT INTO sessions (id, created_at, data_json) VALUES (?1, ?2, ?3)",
                    rusqlite::params![id, created, json!({ "gameId": game, "points": 1, "max": 2 }).to_string()],
                )
                .unwrap();
        };
        insert("old", "2026-12-10T08:00:00.000Z", "g1");
        insert("new", "2026-12-13T08:00:00.000Z", "g2");
        let all = rows_from_connection(&connection, None, 100, NOW).unwrap();
        assert_eq!(all.iter().map(|row| row.id.as_str()).collect::<Vec<_>>(), vec!["new", "old"]);
        let only_g1 = rows_from_connection(&connection, Some("g1"), 100, NOW).unwrap();
        assert_eq!(only_g1.len(), 1);
        assert_eq!(only_g1[0].id, "old");
        let limited = rows_from_connection(&connection, None, 1, NOW).unwrap();
        assert_eq!(limited.len(), 1);
    }
}
