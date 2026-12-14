//! S5e — CÂU HỎI NẰM SÂU trong dữ liệu trò: **đường đua** (`race.questions[]`) và **kho báu**
//! (`treasureHunt.stages[i].question`).
//!
//! Vì sao không dùng lại trang Câu hỏi: hai khuôn này dùng khoá `explanation` (không phải `explain`), và câu hỏi của
//! kho báu nằm **trong từng chặng** chứ không phải một danh sách phẳng. Gộp ẩu sẽ ghi sai khoá và làm mất lời giải
//! thích mà sân chơi vẫn đọc.
//!
//! Bốn luật:
//!   1. **Đúng khoá của từng loại:** ghi vào `explanation` cho cả hai, không bao giờ ghi `explain` vào đây (và không
//!      bao giờ xoá `explanation` khi giao diện không sửa nó — dùng `Option<&str>` như #449).
//!   2. **Kiểm bằng đúng bộ luật của câu hỏi** (`question_edit_model::validate_question`): một nguồn, không hai bộ
//!      luật lệch nhau.
//!   3. **Trộn:** mọi khoá khác của câu (tài nguyên, `hint` của kho báu, `difficulty` của đường đua) và mọi cài đặt
//!      trò (đường đua, chặng, điểm) nguyên vẹn.
//!   4. **Không thêm/xoá bừa:** thêm câu chỉ làm được ở **đường đua** (có danh sách phẳng); ở **kho báu** câu hỏi
//!      thuộc về một chặng — thêm chặng là thao tác khác, chưa làm, và phải báo rõ thay vì tạo chặng rác.

use crate::question_edit_model::{validate_question, QuestionView};
use rusqlite::Connection;
use serde_json::Value;
use std::path::Path;

/// Loại trò có câu hỏi nằm sâu — quyết định đường dẫn ghi.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum NestedKind {
    /// `race.questions[]`, nhãn "Câu N".
    Race,
    /// `treasureHunt.stages[i].question`, nhãn "Chặng N · <tên chặng>".
    Treasure,
}

impl NestedKind {
    pub fn parse_text(text: &str) -> Option<Self> {
        match text.trim() {
            "race" => Some(Self::Race),
            "treasure" => Some(Self::Treasure),
            _ => None,
        }
    }

    pub fn as_text(self) -> &'static str {
        match self {
            Self::Race => "race",
            Self::Treasure => "treasure",
        }
    }
}

/// Một câu hỏi sâu, kèm nhãn để giao diện/CLI nói rõ nó thuộc chặng nào.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct NestedQuestion {
    pub index: usize,
    pub label: String,
    pub question: QuestionView,
    /// Tên chặng — chỉ kho báu có; `None` với đường đua.
    pub stage_name: Option<String>,
    /// Điểm của chặng — chỉ kho báu có.
    pub stage_points: Option<i64>,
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

fn question_view(index: usize, node: &Value) -> QuestionView {
    let options: Vec<String> = node
        .get("options")
        .and_then(Value::as_array)
        .map(|items| {
            items
                .iter()
                .map(|item| item.get("text").and_then(Value::as_str).unwrap_or("").to_string())
                .collect()
        })
        .unwrap_or_default();
    let correct_id = node.get("correctOptionId").and_then(Value::as_str).unwrap_or("");
    let correct_index = node
        .get("options")
        .and_then(Value::as_array)
        .and_then(|items| items.iter().position(|item| item.get("id").and_then(Value::as_str) == Some(correct_id)))
        .map(|position| position as i64)
        .unwrap_or(-1);
    QuestionView {
        index,
        prompt: node.get("prompt").and_then(Value::as_str).unwrap_or("").to_string(),
        options,
        correct_index,
        // HAI khuôn này dùng `explanation`; chấp nhận cả `explain` để đọc được dữ liệu cũ/sai.
        explain: node
            .get("explanation")
            .and_then(Value::as_str)
            .or_else(|| node.get("explain").and_then(Value::as_str))
            .unwrap_or("")
            .to_string(),
    }
}

/// Đọc câu hỏi sâu. Trò không đúng loại ⇒ danh sách rỗng (không lỗi) — để giao diện chỉ cần biết "không có gì".
pub fn read_nested(db_path: &Path, game_id: &str, kind: NestedKind) -> Result<Vec<NestedQuestion>, String> {
    let connection = open_rw(db_path)?;
    let game = load_game(&connection, game_id)?;
    Ok(nested_from(&game, kind))
}

pub fn nested_from(game: &Value, kind: NestedKind) -> Vec<NestedQuestion> {
    match kind {
        NestedKind::Race => game
            .get("race")
            .and_then(|race| race.get("questions"))
            .and_then(Value::as_array)
            .map(|rows| {
                rows.iter()
                    .enumerate()
                    .map(|(index, node)| NestedQuestion {
                        index,
                        label: format!("Câu {}", index + 1),
                        question: question_view(index, node),
                        stage_name: None,
                        stage_points: None,
                    })
                    .collect()
            })
            .unwrap_or_default(),
        NestedKind::Treasure => game
            .get("treasureHunt")
            .and_then(|hunt| hunt.get("stages"))
            .and_then(Value::as_array)
            .map(|stages| {
                stages
                    .iter()
                    .enumerate()
                    .filter_map(|(index, stage)| {
                        let node = stage.get("question")?;
                        let name = stage.get("name").and_then(Value::as_str).unwrap_or("").trim();
                        let label = if name.is_empty() {
                            format!("Chặng {}", index + 1)
                        } else {
                            format!("Chặng {} · {name}", index + 1)
                        };
                        Some(NestedQuestion {
                            index,
                            label,
                            question: question_view(index, node),
                            stage_name: Some(name.to_string()),
                            stage_points: stage.get("points").and_then(Value::as_i64),
                        })
                    })
                    .collect()
            })
            .unwrap_or_default(),
    }
}

/// Sửa một câu hỏi sâu. `explain = None` nghĩa là **không chạm** tới `explanation` đang có.
pub fn save_nested(
    db_path: &Path,
    game_id: &str,
    kind: NestedKind,
    index: usize,
    prompt: &str,
    options: &[String],
    correct_index: i64,
    explain: Option<&str>,
) -> Result<Vec<NestedQuestion>, String> {
    let (prompt, options) = validate_question(prompt, options, correct_index)?;
    let mut connection = open_rw(db_path)?;
    let transaction = connection.transaction().map_err(|error| format!("không mở được transaction: {error}"))?;
    let mut game = load_game(&transaction, game_id)?;
    let node = node_mut(&mut game, kind, index)?;
    apply(node, &prompt, &options, correct_index as usize, explain)?;

    transaction
        .execute(
            "UPDATE games SET updated_at = ?2, data_json = ?3 WHERE id = ?1",
            rusqlite::params![game_id, now_iso(), game.to_string()],
        )
        .map_err(|error| format!("không lưu được câu hỏi: {error}"))?;
    transaction.commit().map_err(|error| format!("không ghi xong được thay đổi: {error}"))?;
    read_nested(db_path, game_id, kind)
}

/// Thêm một câu hỏi — **chỉ đường đua** (danh sách phẳng). Kho báu: từ chối và nói rõ vì sao.
pub fn add_nested(db_path: &Path, game_id: &str, kind: NestedKind, after: i64) -> Result<Vec<NestedQuestion>, String> {
    if kind == NestedKind::Treasure {
        return Err("Kho báu: câu hỏi thuộc về từng chặng, nên thêm câu phải là thêm CHẶNG — chưa làm được ở đây.".to_string());
    }
    let mut connection = open_rw(db_path)?;
    let transaction = connection.transaction().map_err(|error| format!("không mở được transaction: {error}"))?;
    let mut game = load_game(&transaction, game_id)?;
    let Some(rows) = game.get_mut("race").and_then(|race| race.get_mut("questions")).and_then(Value::as_array_mut) else {
        return Err("Trò chơi này không phải trò đường đua (không có race.questions).".to_string());
    };
    let position = if after < 0 { 0 } else { ((after as usize) + 1).min(rows.len()) };
    rows.insert(
        position,
        serde_json::json!({
            "id": next_id(rows),
            "prompt": "Câu hỏi mới",
            "options": [
                { "id": "o1", "text": "Phương án A" },
                { "id": "o2", "text": "Phương án B" }
            ],
            "correctOptionId": "o1",
            "explanation": ""
        }),
    );
    transaction
        .execute(
            "UPDATE games SET updated_at = ?2, data_json = ?3 WHERE id = ?1",
            rusqlite::params![game_id, now_iso(), game.to_string()],
        )
        .map_err(|error| format!("không lưu được câu hỏi: {error}"))?;
    transaction.commit().map_err(|error| format!("không ghi xong được thay đổi: {error}"))?;
    read_nested(db_path, game_id, kind)
}

/// Thêm một **chặng** vào trò kho báu (câu hỏi của kho báu thuộc về chặng, nên "thêm câu" = "thêm chặng").
///
/// Luật quan trọng: chặng nối nhau bằng `nextStageId`. Thêm chặng vào cuối mà không nối thì **chặng mới không bao
/// giờ tới được**, giáo viên thấy "đã thêm" mà học sinh không gặp. Vì vậy chặng cuối cũ được nối vào chặng mới, và
/// chặng mới là chặng kết thúc (`null`).
pub fn add_stage(db_path: &Path, game_id: &str) -> Result<Vec<NestedQuestion>, String> {
    let mut connection = open_rw(db_path)?;
    let transaction = connection.transaction().map_err(|error| format!("không mở được transaction: {error}"))?;
    let mut game = load_game(&transaction, game_id)?;
    let Some(stages) = game
        .get_mut("treasureHunt")
        .and_then(|hunt| hunt.get_mut("stages"))
        .and_then(Value::as_array_mut)
    else {
        return Err("Trò chơi này không phải trò kho báu (không có treasureHunt.stages).".to_string());
    };
    let new_id = next_stage_id(stages);
    let previous_last = stages.iter().rposition(|stage| stage.get("nextStageId").map(Value::is_null).unwrap_or(true));
    let stage = serde_json::json!({
        "id": new_id,
        "name": "Chặng mới",
        "story": "",
        "taskDescription": "",
        "attempts": 0,
        "points": 10,
        "completionBonus": 0,
        "nextStageId": null,
        "question": {
            "prompt": "Câu hỏi mới",
            "options": [
                { "id": "o1", "text": "Phương án A" },
                { "id": "o2", "text": "Phương án B" }
            ],
            "correctOptionId": "o1",
            "explanation": "",
            "hint": ""
        }
    });
    stages.push(stage);
    // Nối chặng kết thúc cũ vào chặng mới, nếu không chặng mới sẽ mồ côi.
    if let Some(index) = previous_last {
        if let Some(previous) = stages.get_mut(index) {
            previous["nextStageId"] = Value::String(new_id);
        }
    }
    write_nested(&transaction, game_id, &game)?;
    transaction.commit().map_err(|error| format!("không ghi xong được thay đổi: {error}"))?;
    read_nested(db_path, game_id, NestedKind::Treasure)
}

/// Xoá một chặng. Từ chối khi chỉ còn một chặng (trò không còn gì để chơi), và **nối lại** chặng trước vào chặng
/// sau của chặng bị xoá — nếu không, chuỗi chặng đứt và các chặng sau không tới được nữa.
pub fn delete_stage(db_path: &Path, game_id: &str, index: usize) -> Result<Vec<NestedQuestion>, String> {
    let mut connection = open_rw(db_path)?;
    let transaction = connection.transaction().map_err(|error| format!("không mở được transaction: {error}"))?;
    let mut game = load_game(&transaction, game_id)?;
    let Some(stages) = game
        .get_mut("treasureHunt")
        .and_then(|hunt| hunt.get_mut("stages"))
        .and_then(Value::as_array_mut)
    else {
        return Err("Trò chơi này không phải trò kho báu (không có treasureHunt.stages).".to_string());
    };
    if index >= stages.len() {
        return Err(format!("Kho báu không có chặng {}.", index + 1));
    }
    if stages.len() == 1 {
        return Err("Không xoá được chặng cuối cùng — kho báu sẽ không còn chặng nào.".to_string());
    }
    let removed_id = stages[index].get("id").and_then(Value::as_str).unwrap_or("").to_string();
    let next_of_removed = stages[index].get("nextStageId").cloned().unwrap_or(Value::Null);
    stages.remove(index);
    if !removed_id.is_empty() {
        for stage in stages.iter_mut() {
            let points_to_removed = stage.get("nextStageId").and_then(Value::as_str) == Some(removed_id.as_str());
            if points_to_removed {
                stage["nextStageId"] = next_of_removed.clone();
            }
        }
    }
    write_nested(&transaction, game_id, &game)?;
    transaction.commit().map_err(|error| format!("không ghi xong được thay đổi: {error}"))?;
    read_nested(db_path, game_id, NestedKind::Treasure)
}

/// Xoá một câu hỏi của **đường đua**. Không xoá câu cuối cùng: một đường đua không còn câu nào thì không chơi được.
///
/// Kho báu không dùng đường này: câu của kho báu thuộc về chặng, nên xoá phải là `delete_stage` (có nối lại chuỗi).
pub fn delete_nested(db_path: &Path, game_id: &str, kind: NestedKind, index: usize) -> Result<Vec<NestedQuestion>, String> {
    if kind == NestedKind::Treasure {
        return Err("Kho báu: xoá câu phải là xoá CHẶNG (dùng delete_stage) để nối lại chuỗi chặng.".to_string());
    }
    let mut connection = open_rw(db_path)?;
    let transaction = connection.transaction().map_err(|error| format!("không mở được transaction: {error}"))?;
    let mut game = load_game(&transaction, game_id)?;
    let Some(rows) = game.get_mut("race").and_then(|race| race.get_mut("questions")).and_then(Value::as_array_mut) else {
        return Err("Trò chơi này không phải trò đường đua (không có race.questions).".to_string());
    };
    if index >= rows.len() {
        return Err(format!("Đường đua không có câu số {}.", index + 1));
    }
    if rows.len() == 1 {
        return Err("Không xoá được câu cuối cùng — đường đua sẽ không còn câu nào để hỏi.".to_string());
    }
    rows.remove(index);
    write_nested(&transaction, game_id, &game)?;
    transaction.commit().map_err(|error| format!("không ghi xong được thay đổi: {error}"))?;
    read_nested(db_path, game_id, kind)
}

/// Sửa **tên và điểm** của một chặng kho báu (phần khung của chặng, không phải câu hỏi bên trong).
/// `name = None` / `points = None` nghĩa là **không chạm** trường ấy.
pub fn set_stage(
    db_path: &Path,
    game_id: &str,
    index: usize,
    name: Option<&str>,
    points: Option<i64>,
) -> Result<Vec<NestedQuestion>, String> {
    let trimmed_name = match name {
        Some(name) => {
            let trimmed = name.trim().to_string();
            if trimmed.is_empty() {
                return Err("Tên chặng không được để trống.".to_string());
            }
            if trimmed.chars().count() > 60 {
                return Err("Tên chặng dài tối đa 60 ký tự.".to_string());
            }
            Some(trimmed)
        }
        None => None,
    };
    if let Some(points) = points {
        if !(0..=1000).contains(&points) {
            return Err("Điểm của chặng phải trong khoảng 0–1000.".to_string());
        }
    }

    let mut connection = open_rw(db_path)?;
    let transaction = connection.transaction().map_err(|error| format!("không mở được transaction: {error}"))?;
    let mut game = load_game(&transaction, game_id)?;
    let Some(stages) = game
        .get_mut("treasureHunt")
        .and_then(|hunt| hunt.get_mut("stages"))
        .and_then(Value::as_array_mut)
    else {
        return Err("Trò chơi này không phải trò kho báu (không có treasureHunt.stages).".to_string());
    };
    let Some(stage) = stages.get_mut(index) else {
        return Err(format!("Kho báu không có chặng {}.", index + 1));
    };
    if let Some(name) = trimmed_name {
        stage["name"] = Value::String(name);
    }
    if let Some(points) = points {
        stage["points"] = Value::Number(points.into());
    }
    write_nested(&transaction, game_id, &game)?;
    transaction.commit().map_err(|error| format!("không ghi xong được thay đổi: {error}"))?;
    read_nested(db_path, game_id, NestedKind::Treasure)
}

/// Đổi thứ tự **chặng** kho báu: `delta` = -1 lên, +1 xuống.
///
/// Đây là chỗ dễ làm sai nhất: thứ tự chơi của kho báu do `nextStageId` quyết định, **không** do thứ tự trong mảng.
/// Hoán vị mảng mà không sửa liên kết thì học sinh vẫn đi theo thứ tự cũ — nút bấm trông như có tác dụng mà không
/// đổi gì. Vì vậy hàm này:
///   1. **Chỉ nhận chuỗi thẳng** (mỗi chặng trỏ tới chặng kế, chặng cuối `null`). Cấu trúc rẽ nhánh bị **từ chối**,
///      vì "đổi thứ tự" trên một cái cây là câu hỏi khác, không có một đáp án đúng duy nhất.
///   2. Hoán vị hai chặng **rồi dựng lại toàn bộ liên kết** theo thứ tự mới, nên dữ liệu luôn nhất quán.
pub fn move_stage(db_path: &Path, game_id: &str, index: usize, delta: i64) -> Result<Vec<NestedQuestion>, String> {
    let mut connection = open_rw(db_path)?;
    let transaction = connection.transaction().map_err(|error| format!("không mở được transaction: {error}"))?;
    let mut game = load_game(&transaction, game_id)?;
    let Some(stages) = game
        .get_mut("treasureHunt")
        .and_then(|hunt| hunt.get_mut("stages"))
        .and_then(Value::as_array_mut)
    else {
        return Err("Trò chơi này không phải trò kho báu (không có treasureHunt.stages).".to_string());
    };
    if index >= stages.len() {
        return Err(format!("Kho báu không có chặng {}.", index + 1));
    }
    let target = index as i64 + delta;
    if target < 0 {
        return Err("Chặng này đã ở đầu danh sách.".to_string());
    }
    if target as usize >= stages.len() {
        return Err("Chặng này đã ở cuối danh sách.".to_string());
    }
    if !is_linear_chain(stages) {
        return Err(
            "Cấu trúc chặng không phải một chuỗi thẳng (có chặng rẽ nhánh hoặc liên kết lạ) — chưa đổi thứ tự an toàn được."
                .to_string(),
        );
    }
    stages.swap(index, target as usize);
    relink_chain(stages);
    write_nested(&transaction, game_id, &game)?;
    transaction.commit().map_err(|error| format!("không ghi xong được thay đổi: {error}"))?;
    read_nested(db_path, game_id, NestedKind::Treasure)
}

/// Chuỗi thẳng nghĩa là: chặng i trỏ tới chặng i+1, chặng cuối là `null`. Thiếu `nextStageId` được coi là `null`.
fn is_linear_chain(stages: &[Value]) -> bool {
    for (position, stage) in stages.iter().enumerate() {
        let next = stage.get("nextStageId").and_then(Value::as_str);
        let expected = stages.get(position + 1).and_then(|next_stage| next_stage.get("id")).and_then(Value::as_str);
        match (next, expected) {
            (Some(actual), Some(expected)) if actual == expected => {}
            (None, None) => {}
            _ => return false,
        }
    }
    true
}

/// Dựng lại toàn bộ liên kết theo thứ tự trong mảng.
fn relink_chain(stages: &mut [Value]) {
    let ids: Vec<String> = stages.iter().map(|stage| stage.get("id").and_then(Value::as_str).unwrap_or("").to_string()).collect();
    for (position, stage) in stages.iter_mut().enumerate() {
        match ids.get(position + 1) {
            Some(next) => stage["nextStageId"] = Value::String(next.clone()),
            None => stage["nextStageId"] = Value::Null,
        }
    }
}

fn next_stage_id(stages: &[Value]) -> String {
    let used: Vec<&str> = stages.iter().filter_map(|stage| stage.get("id").and_then(Value::as_str)).collect();
    let mut candidate = stages.len() + 1;
    loop {
        let id = format!("stage{candidate}");
        if !used.contains(&id.as_str()) {
            return id;
        }
        candidate += 1;
    }
}

/// Một chỗ duy nhất để ghi `data_json` + `updated_at` cho mọi thao tác của tệp này.
fn write_nested(connection: &Connection, game_id: &str, game: &Value) -> Result<(), String> {
    connection
        .execute(
            "UPDATE games SET updated_at = ?2, data_json = ?3 WHERE id = ?1",
            rusqlite::params![game_id, now_iso(), game.to_string()],
        )
        .map_err(|error| format!("không lưu được thay đổi: {error}"))?;
    Ok(())
}

fn next_id(rows: &[Value]) -> String {
    let used: Vec<&str> = rows.iter().filter_map(|row| row.get("id").and_then(Value::as_str)).collect();
    let mut candidate = rows.len() + 1;
    loop {
        let id = format!("rq{candidate}");
        if !used.contains(&id.as_str()) {
            return id;
        }
        candidate += 1;
    }
}

fn node_mut<'a>(game: &'a mut Value, kind: NestedKind, index: usize) -> Result<&'a mut Value, String> {
    match kind {
        NestedKind::Race => {
            let rows = game
                .get_mut("race")
                .and_then(|race| race.get_mut("questions"))
                .and_then(Value::as_array_mut)
                .ok_or_else(|| "Trò chơi này không phải trò đường đua (không có race.questions).".to_string())?;
            rows.get_mut(index).ok_or_else(|| format!("Đường đua không có câu số {}.", index + 1))
        }
        NestedKind::Treasure => {
            let stages = game
                .get_mut("treasureHunt")
                .and_then(|hunt| hunt.get_mut("stages"))
                .and_then(Value::as_array_mut)
                .ok_or_else(|| "Trò chơi này không phải trò kho báu (không có treasureHunt.stages).".to_string())?;
            let stage = stages.get_mut(index).ok_or_else(|| format!("Kho báu không có chặng {}.", index + 1))?;
            stage
                .get_mut("question")
                .ok_or_else(|| format!("Chặng {} không có câu hỏi.", index + 1))
        }
    }
}

fn apply(node: &mut Value, prompt: &str, options: &[String], correct_index: usize, explain: Option<&str>) -> Result<(), String> {
    let existing: Vec<Value> = node.get("options").and_then(Value::as_array).cloned().unwrap_or_default();
    let next_option_id = |position: usize| -> String {
        match existing.get(position).and_then(|option| option.get("id")).and_then(Value::as_str) {
            Some(id) if !id.trim().is_empty() => id.to_string(),
            _ => format!("o{}", position + 1),
        }
    };
    let option_values: Vec<Value> = options
        .iter()
        .enumerate()
        .map(|(position, text)| serde_json::json!({ "id": next_option_id(position), "text": text }))
        .collect();
    let correct_id = option_values
        .get(correct_index)
        .and_then(|option| option.get("id"))
        .and_then(Value::as_str)
        .unwrap_or("o1")
        .to_string();

    node["prompt"] = Value::String(prompt.to_string());
    node["options"] = Value::Array(option_values);
    node["correctOptionId"] = Value::String(correct_id);
    if let Some(explain) = explain {
        if explain.trim().is_empty() {
            if let Some(map) = node.as_object_mut() {
                map.remove("explanation");
                map.remove("explain");
            }
        } else {
            node["explanation"] = Value::String(explain.trim().to_string());
        }
    }
    Ok(())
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
    use serde_json::json;

    fn temp_db(tag: &str) -> (std::path::PathBuf, std::path::PathBuf) {
        let dir = std::env::temp_dir().join(format!("eg-nested-{}-{}", tag, std::process::id()));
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
        let race = json!({
            "id": "r1", "title": "Đường đua", "template": "race",
            "questions": [
                { "id": "rq1", "prompt": "Xe nào nhanh hơn?", "difficulty": "easy",
                  "options": [{ "id": "a", "text": "Xe đạp" }, { "id": "b", "text": "Xe buýt" }],
                  "correctOptionId": "b", "explanation": "Xe buýt chạy nhanh hơn xe đạp." }
            ],
            "race": { "trackLength": 20, "maxRounds": 10, "teams": [{ "id": "t1", "name": "Đỏ" }],
                      "questions": [
                        { "id": "rq1", "prompt": "Xe nào nhanh hơn?", "difficulty": "easy",
                          "options": [{ "id": "a", "text": "Xe đạp" }, { "id": "b", "text": "Xe buýt" }],
                          "correctOptionId": "b", "explanation": "Xe buýt chạy nhanh hơn xe đạp." },
                        { "id": "rq2", "prompt": "Đèn đỏ thì sao?", "difficulty": "medium",
                          "options": [{ "id": "a", "text": "Đi tiếp" }, { "id": "b", "text": "Dừng lại" }],
                          "correctOptionId": "b", "explanation": "Phải dừng." }
                      ] }
        });
        let treasure = json!({
            "id": "t1", "title": "Kho báu", "template": "treasure-hunt",
            "treasureHunt": { "character": "explorer", "stages": [
                { "id": "s1", "name": "Cổng thành", "story": "…", "points": 10, "attempts": 0,
                  "question": { "prompt": "Cổng có mấy nhịp?", "hint": "Đếm trên hình",
                                "options": [{ "id": "a", "text": "Hai" }, { "id": "b", "text": "Ba" }],
                                "correctOptionId": "a", "explanation": "Hai nhịp." } },
                { "id": "s2", "name": "Hầm", "story": "…", "points": 10, "attempts": 0,
                  "question": { "prompt": "Hầm tối không?", "options": [{ "id": "a", "text": "Có" }, { "id": "b", "text": "Không" }],
                                "correctOptionId": "b", "explanation": "Có đèn." } }
            ] }
        });
        for (id, title, template, data) in [
            ("r1", "Đường đua", "race", race),
            ("t1", "Kho báu", "treasure-hunt", treasure),
            ("q1", "Trắc nghiệm", "quiz", json!({ "id": "q1", "template": "quiz", "questions": [] })),
        ] {
            connection
                .execute(
                    "INSERT INTO games VALUES (?1,?2,'','','',?3,'2026-12-01T08:00:00.000Z','2026-12-01T08:00:00.000Z',?4)",
                    rusqlite::params![id, title, template, data.to_string()],
                )
                .unwrap();
        }
        (dir, path)
    }

    fn stored(path: &std::path::Path, id: &str) -> Value {
        let connection = Connection::open(path).unwrap();
        let raw: String = connection.query_row("SELECT data_json FROM games WHERE id=?1", [id], |row| row.get(0)).unwrap();
        serde_json::from_str(&raw).unwrap()
    }

    #[test]
    fn đọc_câu_hỏi_đường_đua_và_kho_báu_kèm_nhãn_chặng() {
        let (dir, path) = temp_db("read");
        let race = read_nested(&path, "r1", NestedKind::Race).unwrap();
        assert_eq!(race.len(), 2);
        assert_eq!(race[0].label, "Câu 1");
        assert_eq!(race[0].question.explain, "Xe buýt chạy nhanh hơn xe đạp.", "đọc từ khoá `explanation`");

        let treasure = read_nested(&path, "t1", NestedKind::Treasure).unwrap();
        assert_eq!(treasure.len(), 2);
        assert_eq!(treasure[0].label, "Chặng 1 · Cổng thành");
        assert_eq!(treasure[1].question.correct_index, 1);

        // Trò khác loại ⇒ rỗng, không lỗi.
        assert!(read_nested(&path, "q1", NestedKind::Race).unwrap().is_empty());
        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn sửa_câu_đường_đua_ghi_đúng_khoá_explanation_và_trộn_phần_còn_lại() {
        let (dir, path) = temp_db("race-save");
        let saved = save_nested(&path, "r1", NestedKind::Race, 1, " Đèn đỏ thì làm gì? ", &["Đi".to_string(), "Dừng".to_string()], 1, Some("Phải dừng."))
            .expect("lưu được");
        assert_eq!(saved[1].question.prompt, "Đèn đỏ thì làm gì?");
        assert_eq!(saved[1].question.explain, "Phải dừng.");

        let value = stored(&path, "r1");
        let question = &value["race"]["questions"][1];
        assert_eq!(question["explanation"], "Phải dừng.", "phải ghi vào `explanation`");
        assert!(question.get("explain").is_none(), "KHÔNG được thêm khoá `explain` sai khuôn");
        assert_eq!(question["difficulty"], "medium", "trường riêng của đường đua phải còn");
        assert_eq!(question["options"][0]["id"], "a", "id phương án cũ giữ nguyên");
        assert_eq!(value["race"]["trackLength"], 20, "cài đặt trò phải nguyên vẹn");
        assert_eq!(value["race"]["questions"][0]["prompt"], "Xe nào nhanh hơn?", "câu khác không đụng");
        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn sửa_câu_kho_báu_giữ_hint_và_cấu_trúc_chặng() {
        let (dir, path) = temp_db("treasure-save");
        save_nested(&path, "t1", NestedKind::Treasure, 0, "Cổng thành có mấy nhịp?", &["Hai".to_string(), "Ba".to_string()], 0, None)
            .expect("lưu được");
        let value = stored(&path, "t1");
        let stage = &value["treasureHunt"]["stages"][0];
        assert_eq!(stage["question"]["explanation"], "Hai nhịp.", "`None` = không chạm lời giải thích");
        assert_eq!(stage["question"]["hint"], "Đếm trên hình", "gợi ý của kho báu phải còn");
        assert_eq!(stage["name"], "Cổng thành");
        assert_eq!(stage["points"], 10);
        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn dữ_liệu_sai_bị_từ_chối_và_tệp_không_đổi() {
        let (dir, path) = temp_db("validate");
        let before = std::fs::read(&path).unwrap();
        assert!(save_nested(&path, "r1", NestedKind::Race, 0, "  ", &["A".into(), "B".into()], 0, None).is_err());
        assert!(save_nested(&path, "r1", NestedKind::Race, 0, "Câu", &["A".into()], 0, None).is_err());
        assert!(save_nested(&path, "r1", NestedKind::Race, 0, "Câu", &["A".into(), "B".into()], 9, None).is_err());
        assert!(save_nested(&path, "r1", NestedKind::Race, 9, "Câu", &["A".into(), "B".into()], 0, None)
            .unwrap_err()
            .contains("không có câu số 10"));
        assert!(save_nested(&path, "t1", NestedKind::Treasure, 9, "Câu", &["A".into(), "B".into()], 0, None)
            .unwrap_err()
            .contains("không có chặng 10"));
        assert!(save_nested(&path, "q1", NestedKind::Race, 0, "Câu", &["A".into(), "B".into()], 0, None)
            .unwrap_err()
            .contains("không phải trò đường đua"));
        assert_eq!(std::fs::read(&path).unwrap(), before, "tệp không được đổi");
        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn đổi_thứ_tự_chặng_dựng_lại_liên_kết_nên_thứ_tự_chơi_thật_sự_đổi() {
        let (dir, path) = temp_db("stage-move");
        // Dựng chuỗi thẳng: s1 -> s2 (chặng cuối null).
        let connection = Connection::open(&path).unwrap();
        let mut value: Value = serde_json::from_str::<Value>(
            &connection.query_row("SELECT data_json FROM games WHERE id='t1'", [], |row| row.get::<_, String>(0)).unwrap(),
        )
        .unwrap();
        value["treasureHunt"]["stages"][0]["nextStageId"] = Value::String("s2".to_string());
        connection
            .execute("UPDATE games SET data_json = ?2 WHERE id = ?1", rusqlite::params!["t1", value.to_string()])
            .unwrap();
        drop(connection);

        let rows = move_stage(&path, "t1", 0, 1).expect("đổi được");
        assert_eq!(rows[0].label, "Chặng 1 · Hầm", "chặng 2 lên trước");
        assert_eq!(rows[1].label, "Chặng 2 · Cổng thành");

        // Điểm mấu chốt: LIÊN KẾT phải được dựng lại theo thứ tự mới, nếu không học sinh vẫn đi đường cũ.
        let value = stored(&path, "t1");
        let stages = value["treasureHunt"]["stages"].as_array().unwrap();
        assert_eq!(stages[0]["id"], "s2");
        assert_eq!(stages[1]["id"], "s1");
        assert_eq!(stages[0]["nextStageId"], "s1", "chặng đầu phải trỏ tới chặng sau nó");
        assert!(stages[1]["nextStageId"].is_null(), "chặng cuối phải là kết thúc");
        // Nội dung câu hỏi đi theo chặng, không theo vị trí.
        assert_eq!(stages[0]["question"]["prompt"], "Hầm tối không?");
        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn đổi_thứ_tự_chặng_bị_từ_chối_khi_rẽ_nhánh_hoặc_ra_ngoài_danh_sách() {
        let (dir, path) = temp_db("stage-move-guard");
        // Fixture không có `nextStageId` ⇒ coi là null hết ⇒ KHÔNG phải chuỗi thẳng liên tục.
        let branch = move_stage(&path, "t1", 0, 1).expect_err("phải từ chối");
        assert!(branch.contains("chuỗi thẳng"), "{branch}");

        let before = std::fs::read(&path).unwrap();
        assert!(move_stage(&path, "t1", 0, -1).unwrap_err().contains("đầu danh sách"));
        assert!(move_stage(&path, "t1", 1, 1).unwrap_err().contains("cuối danh sách"));
        assert!(move_stage(&path, "r1", 0, 1).unwrap_err().contains("không phải trò kho báu"));
        assert_eq!(std::fs::read(&path).unwrap(), before, "tệp không được đổi");
        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn xoá_câu_đường_đua_nhưng_không_xoá_câu_cuối_và_không_dùng_cho_kho_báu() {
        let (dir, path) = temp_db("delete-race");
        let left = delete_nested(&path, "r1", NestedKind::Race, 0).expect("xoá được");
        assert_eq!(left.len(), 1);
        assert_eq!(left[0].question.prompt, "Đèn đỏ thì sao?", "câu sau dồn lên");

        let before = std::fs::read(&path).unwrap();
        let last = delete_nested(&path, "r1", NestedKind::Race, 0).expect_err("phải từ chối");
        assert!(last.contains("câu cuối cùng"), "{last}");
        assert_eq!(std::fs::read(&path).unwrap(), before, "tệp không được đổi");

        let treasure = delete_nested(&path, "t1", NestedKind::Treasure, 0).expect_err("phải từ chối");
        assert!(treasure.contains("xoá CHẶNG"), "{treasure}");
        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn sửa_tên_và_điểm_của_chặng_giữ_nguyên_câu_hỏi_và_chuỗi() {
        let (dir, path) = temp_db("stage-meta");
        let rows = set_stage(&path, "t1", 0, Some("  Cổng phía Đông  "), Some(25)).expect("sửa được");
        assert_eq!(rows[0].label, "Chặng 1 · Cổng phía Đông", "nhãn phải đổi theo tên mới");

        let value = stored(&path, "t1");
        let stage = &value["treasureHunt"]["stages"][0];
        assert_eq!(stage["name"], "Cổng phía Đông", "phải cắt khoảng trắng");
        assert_eq!(stage["points"], 25);
        assert_eq!(stage["question"]["prompt"], "Cổng có mấy nhịp?", "câu hỏi trong chặng phải nguyên vẹn");
        assert_eq!(stage["question"]["hint"], "Đếm trên hình");
        assert_eq!(stage["story"], "…", "phần khung của chặng phải nguyên vẹn");
        assert_eq!(stage["attempts"], 0);
        assert!(stage.get("nextStageId").is_none(), "không được TỰ THÊM khoá nối chuỗi khi sửa tên/điểm");

        // `None` = không chạm.
        let rows = set_stage(&path, "t1", 1, None, Some(5)).expect("sửa điểm được");
        assert_eq!(rows[1].label, "Chặng 2 · Hầm", "không truyền tên thì tên giữ nguyên");
        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn tên_chặng_rỗng_hoặc_điểm_vô_lý_bị_từ_chối_và_tệp_không_đổi() {
        let (dir, path) = temp_db("stage-validate");
        let before = std::fs::read(&path).unwrap();
        assert!(set_stage(&path, "t1", 0, Some("   "), None).unwrap_err().contains("không được để trống"));
        assert!(set_stage(&path, "t1", 0, Some(&"x".repeat(61)), None).unwrap_err().contains("60 ký tự"));
        assert!(set_stage(&path, "t1", 0, None, Some(-1)).unwrap_err().contains("0–1000"));
        assert!(set_stage(&path, "t1", 0, None, Some(1001)).unwrap_err().contains("0–1000"));
        assert!(set_stage(&path, "t1", 9, Some("Tên"), None).unwrap_err().contains("không có chặng 10"));
        assert!(set_stage(&path, "r1", 0, Some("Tên"), None).unwrap_err().contains("không phải trò kho báu"));
        assert_eq!(std::fs::read(&path).unwrap(), before, "tệp không được đổi");
        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn thêm_chặng_nối_chuỗi_và_chặng_mới_là_kết_thúc() {
        let (dir, path) = temp_db("stage-add");
        let stages = add_stage(&path, "t1").expect("thêm được");
        assert_eq!(stages.len(), 3);
        assert_eq!(stages[2].label, "Chặng 3 · Chặng mới");
        assert_eq!(stages[2].question.prompt, "Câu hỏi mới");
        assert_eq!(stages[2].question.options.len(), 2, "câu của chặng mới phải hợp lệ ngay");

        let value = stored(&path, "t1");
        let raw_stages = value["treasureHunt"]["stages"].as_array().unwrap();
        assert!(raw_stages[2]["nextStageId"].is_null(), "chặng mới là chặng kết thúc");
        // Chặng cuối CŨ (không nối đi đâu) phải được nối vào chặng mới, nếu không nó mồ côi.
        assert_eq!(raw_stages[1]["nextStageId"], raw_stages[2]["id"], "chặng cuối cũ phải trỏ tới chặng mới");
        // Mã chặng không trùng.
        let ids: Vec<&str> = raw_stages.iter().filter_map(|stage| stage["id"].as_str()).collect();
        let unique: std::collections::HashSet<&str> = ids.iter().copied().collect();
        assert_eq!(unique.len(), ids.len(), "mã chặng không được trùng: {ids:?}");
        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn xoá_chặng_thì_nối_lại_chuỗi_và_không_xoá_chặng_cuối() {
        let (dir, path) = temp_db("stage-delete");
        // Nối s1 -> s2 để kiểm việc nối lại khi xoá s1.
        let connection = Connection::open(&path).unwrap();
        let mut value: Value = serde_json::from_str::<Value>(
            &connection.query_row("SELECT data_json FROM games WHERE id='t1'", [], |row| row.get::<_, String>(0)).unwrap(),
        )
        .unwrap();
        value["treasureHunt"]["stages"][0]["nextStageId"] = Value::String("s2".to_string());
        connection
            .execute("UPDATE games SET data_json = ?2 WHERE id = ?1", rusqlite::params!["t1", value.to_string()])
            .unwrap();
        drop(connection);

        let stages = delete_stage(&path, "t1", 0).expect("xoá được");
        assert_eq!(stages.len(), 1);
        assert_eq!(stages[0].label, "Chặng 1 · Hầm", "chặng sau dồn lên");

        let again = delete_stage(&path, "t1", 0).expect_err("phải từ chối");
        assert!(again.contains("chặng cuối cùng"), "{again}");
        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn thêm_câu_chỉ_làm_được_ở_đường_đua_và_báo_rõ_với_kho_báu() {
        let (dir, path) = temp_db("add");
        let race = add_nested(&path, "r1", NestedKind::Race, 0).expect("thêm được");
        assert_eq!(race.len(), 3);
        assert_eq!(race[1].question.prompt, "Câu hỏi mới");
        assert_eq!(race[1].question.options.len(), 2, "câu mới phải hợp lệ ngay");
        assert_eq!(race[1].question.explain, "", "khoá `explanation` rỗng, không phải `explain`");

        let treasure = add_nested(&path, "t1", NestedKind::Treasure, 0).expect_err("phải từ chối");
        assert!(treasure.contains("thêm CHẶNG"), "{treasure}");
        let _ = std::fs::remove_dir_all(&dir);
    }
}
