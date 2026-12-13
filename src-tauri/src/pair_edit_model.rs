//! S5d — SỬA CẶP GHÉP của trò GHÉP CẶP (bản Rust): đọc, sửa, thêm, xoá `matchingGame.pairs`.
//!
//! Trò ghép cặp không có `questions`; nội dung của nó là **cặp** `{ id, left, right }` (kèm các trường tài
//! nguyên/hình của từng cặp). Vì vậy nó cần luật riêng, không dùng lại được `question_edit_model`.
//!
//! Bốn luật:
//!   1. **Trộn:** chỉ `left`/`right` của cặp được sửa; `id` và mọi trường khác của cặp (tài nguyên, emoji…) cùng
//!      mọi khoá khác của trò (điểm, chế độ, ngôi sao của mẫu chòm sao) **nguyên vẹn**.
//!   2. **Không xoá xuống dưới 2 cặp:** trò ghép cặp cần ít nhất hai cặp mới chơi được; bấm nhầm không được làm hỏng trò.
//!   3. **Kiểm trước khi ghi:** hai vế không được rỗng, không dài quá 120 ký tự; sai ⇒ lỗi, tệp không đổi.
//!   4. **Câu chữ đọc được:** mọi lỗi nói rõ cặp số mấy và sai ở đâu.

use rusqlite::Connection;
use serde_json::{json, Value};
use std::path::Path;

/// Độ dài tối đa cho mỗi vế — dài hơn là dán cả đoạn văn, không phải một vế ghép.
pub const SIDE_MAX: usize = 120;
/// Số cặp tối thiểu để trò ghép cặp còn chơi được.
pub const MIN_PAIRS: usize = 2;

/// Một cặp đã làm phẳng để giao diện vẽ được.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct PairView {
    pub index: usize,
    pub left: String,
    pub right: String,
    /// Cặp này có tài nguyên/hình riêng không — giao diện cần biết để không làm mất nó khi sửa.
    pub has_asset: bool,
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

fn pairs_mut(game: &mut Value) -> Result<&mut Vec<Value>, String> {
    game.get_mut("matchingGame")
        .and_then(|matching| matching.get_mut("pairs"))
        .and_then(Value::as_array_mut)
        .ok_or_else(|| "Trò chơi này không phải trò ghép cặp (không có matchingGame.pairs).".to_string())
}

fn view_of(index: usize, pair: &Value) -> PairView {
    let has_asset = pair
        .as_object()
        .map(|map| map.keys().any(|key| key != "id" && key != "left" && key != "right"))
        .unwrap_or(false);
    PairView {
        index,
        left: pair.get("left").and_then(Value::as_str).unwrap_or("").to_string(),
        right: pair.get("right").and_then(Value::as_str).unwrap_or("").to_string(),
        has_asset,
    }
}

fn views(pairs: &[Value]) -> Vec<PairView> {
    pairs.iter().enumerate().map(|(index, pair)| view_of(index, pair)).collect()
}

pub fn read_pairs(db_path: &Path, game_id: &str) -> Result<Vec<PairView>, String> {
    let connection = open_rw(db_path)?;
    let game = load_game(&connection, game_id)?;
    Ok(views(game.get("matchingGame").and_then(|m| m.get("pairs")).and_then(Value::as_array).unwrap_or(&Vec::new())))
}

/// Kiểm hai vế (tách riêng để test được và để lỗi hiện ra trước khi ghi).
pub fn validate_sides(left: &str, right: &str) -> Result<(String, String), String> {
    let left = left.trim().to_string();
    let right = right.trim().to_string();
    if left.is_empty() || right.is_empty() {
        return Err("Cả hai vế của cặp đều không được để trống.".to_string());
    }
    if left.chars().count() > SIDE_MAX || right.chars().count() > SIDE_MAX {
        return Err(format!("Mỗi vế dài tối đa {SIDE_MAX} ký tự."));
    }
    if left == right {
        return Err("Hai vế giống nhau thì không ghép được.".to_string());
    }
    Ok((left, right))
}

pub fn save_pair(db_path: &Path, game_id: &str, index: usize, left: &str, right: &str) -> Result<Vec<PairView>, String> {
    let (left, right) = validate_sides(left, right)?;
    write_pair_change(db_path, game_id, |pairs| {
        if index >= pairs.len() {
            return Err(format!("Không có cặp số {}.", index + 1));
        }
        pairs[index]["left"] = Value::String(left);
        pairs[index]["right"] = Value::String(right);
        Ok(())
    })
}

/// Thêm một cặp **sau** cặp thứ `after` (`-1` = lên đầu, quá cuối = thêm cuối). Cặp mới có nội dung giữ chỗ hợp lệ.
pub const NEW_LEFT: &str = "Vế trái mới";
pub const NEW_RIGHT: &str = "Vế phải mới";

pub fn add_pair(db_path: &Path, game_id: &str, after: i64) -> Result<Vec<PairView>, String> {
    write_pair_change(db_path, game_id, |pairs| {
        let position = if after < 0 { 0 } else { ((after as usize) + 1).min(pairs.len()) };
        let id = next_pair_id(pairs);
        pairs.insert(position, json!({ "id": id, "left": NEW_LEFT, "right": NEW_RIGHT }));
        Ok(())
    })
}

pub fn delete_pair(db_path: &Path, game_id: &str, index: usize) -> Result<Vec<PairView>, String> {
    write_pair_change(db_path, game_id, |pairs| {
        if index >= pairs.len() {
            return Err(format!("Không có cặp số {}.", index + 1));
        }
        if pairs.len() <= MIN_PAIRS {
            return Err(format!("Không xoá được: trò ghép cặp cần ít nhất {MIN_PAIRS} cặp để chơi."));
        }
        pairs.remove(index);
        Ok(())
    })
}

fn next_pair_id(pairs: &[Value]) -> String {
    let used: Vec<&str> = pairs.iter().filter_map(|pair| pair.get("id").and_then(Value::as_str)).collect();
    let mut candidate = pairs.len() + 1;
    loop {
        let id = format!("pair{candidate}");
        if !used.contains(&id.as_str()) {
            return id;
        }
        candidate += 1;
    }
}

/// Khung chung: mở transaction, sửa trong bộ nhớ, ghi lại `data_json` + `updated_at`, đọc lại để trả về.
fn write_pair_change<F>(db_path: &Path, game_id: &str, change: F) -> Result<Vec<PairView>, String>
where
    F: FnOnce(&mut Vec<Value>) -> Result<(), String>,
{
    let mut connection = open_rw(db_path)?;
    let transaction = connection.transaction().map_err(|error| format!("không mở được transaction: {error}"))?;
    let mut game = load_game(&transaction, game_id)?;
    let pairs = pairs_mut(&mut game)?;
    change(pairs)?;
    let snapshot = views(pairs);
    transaction
        .execute(
            "UPDATE games SET updated_at = ?2, data_json = ?3 WHERE id = ?1",
            rusqlite::params![game_id, now_iso(), game.to_string()],
        )
        .map_err(|error| format!("không lưu được cặp ghép: {error}"))?;
    transaction.commit().map_err(|error| format!("không ghi xong được thay đổi: {error}"))?;
    Ok(snapshot)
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
        let dir = std::env::temp_dir().join(format!("eg-pair-{}-{}", tag, std::process::id()));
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
            "id": "m1",
            "title": "Ghép cặp Mặt trời",
            "template": "matching",
            "questions": [],
            "matchingGame": {
                "mode": "connection",
                "connectionTemplate": "orion",
                "pointsPerPair": 10,
                "pairs": [
                    { "id": "p1", "left": "Mặt trời", "right": "Ngôi sao", "emoji": "☀️" },
                    { "id": "p2", "left": "Mặt trăng", "right": "Vệ tinh tự nhiên" },
                    { "id": "p3", "left": "Trái đất", "right": "Hành tinh" }
                ]
            }
        });
        connection
            .execute(
                "INSERT INTO games VALUES ('m1','Ghép cặp Mặt trời','Tự nhiên','3','','matching','2026-12-01T08:00:00.000Z','2026-12-01T08:00:00.000Z',?1)",
                rusqlite::params![game.to_string()],
            )
            .unwrap();
        // Trò không phải ghép cặp, để kiểm thông báo lỗi.
        connection
            .execute(
                "INSERT INTO games VALUES ('q1','Trắc nghiệm','','','','quiz','2026-12-01T08:00:00.000Z','2026-12-01T08:00:00.000Z',?1)",
                rusqlite::params![json!({ "id": "q1", "template": "quiz", "questions": [] }).to_string()],
            )
            .unwrap();
        (dir, path)
    }

    #[test]
    fn đọc_đúng_cặp_và_biết_cặp_nào_có_tài_nguyên_riêng() {
        let (dir, path) = temp_db("read");
        let pairs = read_pairs(&path, "m1").unwrap();
        assert_eq!(pairs.len(), 3);
        assert_eq!(pairs[0].left, "Mặt trời");
        assert_eq!(pairs[0].right, "Ngôi sao");
        assert!(pairs[0].has_asset, "cặp 1 có emoji riêng");
        assert!(!pairs[1].has_asset, "cặp 2 không có trường phụ");
        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn sửa_một_cặp_giữ_nguyên_id_emoji_và_cài_đặt_trò() {
        let (dir, path) = temp_db("save");
        let pairs = save_pair(&path, "m1", 0, "  Mặt trời  ", "Sao").expect("sửa được");
        assert_eq!(pairs[0].left, "Mặt trời", "phải cắt khoảng trắng");
        assert_eq!(pairs[0].right, "Sao");
        assert!(pairs[0].has_asset, "emoji của cặp phải còn");

        let connection = Connection::open(&path).unwrap();
        let raw: String = connection.query_row("SELECT data_json FROM games WHERE id='m1'", [], |row| row.get(0)).unwrap();
        let value: Value = serde_json::from_str(&raw).unwrap();
        assert_eq!(value["matchingGame"]["pairs"][0]["id"], "p1");
        assert_eq!(value["matchingGame"]["pairs"][0]["emoji"], "☀️");
        assert_eq!(value["matchingGame"]["connectionTemplate"], "orion", "cài đặt trò phải nguyên vẹn");
        assert_eq!(value["matchingGame"]["pairs"][1]["left"], "Mặt trăng", "cặp khác không đổi");
        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn đầu_vào_sai_bị_từ_chối_và_tệp_không_đổi() {
        let (dir, path) = temp_db("validate");
        let before = std::fs::read(&path).unwrap();
        assert!(save_pair(&path, "m1", 0, "  ", "B").unwrap_err().contains("không được để trống"));
        assert!(save_pair(&path, "m1", 0, "A", " ").is_err());
        assert!(save_pair(&path, "m1", 0, "A", "A").unwrap_err().contains("giống nhau"));
        assert!(save_pair(&path, "m1", 0, &"x".repeat(SIDE_MAX + 1), "B").unwrap_err().contains("tối đa"));
        assert!(save_pair(&path, "m1", 9, "A", "B").unwrap_err().contains("Không có cặp số 10"));
        assert_eq!(std::fs::read(&path).unwrap(), before, "tệp không được đổi");
        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn thêm_cặp_mới_hợp_lệ_ngay_và_mã_không_trùng() {
        let (dir, path) = temp_db("add");
        let pairs = add_pair(&path, "m1", 0).expect("thêm được");
        assert_eq!(pairs.len(), 4);
        assert_eq!(pairs[1].left, NEW_LEFT, "cặp mới nằm ngay sau cặp 0");
        assert_eq!(pairs[1].right, NEW_RIGHT);

        let connection = Connection::open(&path).unwrap();
        let raw: String = connection.query_row("SELECT data_json FROM games WHERE id='m1'", [], |row| row.get(0)).unwrap();
        let value: Value = serde_json::from_str(&raw).unwrap();
        let ids: Vec<&str> = value["matchingGame"]["pairs"].as_array().unwrap().iter().filter_map(|p| p["id"].as_str()).collect();
        assert_eq!(ids.len(), 4);
        let unique: std::collections::HashSet<&str> = ids.iter().copied().collect();
        assert_eq!(unique.len(), 4, "mã cặp không được trùng: {ids:?}");
        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn không_xoá_được_khi_chỉ_còn_hai_cặp() {
        let (dir, path) = temp_db("delete");
        delete_pair(&path, "m1", 0).expect("còn 3 cặp thì xoá được");
        let before = std::fs::read(&path).unwrap();
        let error = delete_pair(&path, "m1", 0).expect_err("phải từ chối");
        assert!(error.contains("ít nhất 2 cặp"), "{error}");
        assert_eq!(std::fs::read(&path).unwrap(), before, "tệp không được đổi");
        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn trò_không_phải_ghép_cặp_thì_báo_lỗi_rõ_ràng() {
        let (dir, path) = temp_db("wrong-type");
        assert!(read_pairs(&path, "q1").unwrap().is_empty(), "không có pairs ⇒ danh sách rỗng, không lỗi");
        let error = save_pair(&path, "q1", 0, "A", "B").expect_err("phải lỗi");
        assert!(error.contains("không phải trò ghép cặp"), "{error}");
        let _ = std::fs::remove_dir_all(&dir);
    }
}
