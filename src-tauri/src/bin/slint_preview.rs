//! S2 — BINARY PROTOTYPE SLINT (kế hoạch `docs/PLAN_SLINT_PLAYER_SPLIT.md`).
//!
//! Chạy: `cargo run --features slint-preview --bin slint-preview -- --data-dir <thư mục edugame-data>`
//!
//! Vì sao là một binary RIÊNG chứ không phải một cửa sổ trong app: kế hoạch S2 nói prototype phải **không**
//! đụng vào đường phát hành. Cùng crate, khác target, có feature riêng ⇒ bản Tauri đang chạy không đổi một
//! dòng nào, và nếu S2 thất bại thì xoá feature là xong.
//!
//! Ba thứ in ra stdout để đo (không phải log trang trí):
//!   `db=<ms>`      mở SQLite + đọc + dựng model
//!   `window=<ms>`  tạo cửa sổ Slint (chưa vẽ)
//!   `first=<ms>`   lần vẽ đầu tiên đã xong (cửa sổ hiện trên màn hình)

use edugame_studio_tauri_lib::game_edit_model::{read_game, save_meta};
use edugame_studio_tauri_lib::question_edit_model::{
    add_question, delete_question, move_question, read_questions, save_question, QuestionView,
};
use edugame_studio_tauri_lib::session_model::{read_sessions, stats_for_game, stats_label};
use edugame_studio_tauri_lib::settings_view_model::{read_view, set_density};
use edugame_studio_tauri_lib::slint_model::{read_library, LibraryRowData};
// Component sinh trong lib (một bản duy nhất, để cổng đo bố cục đo đúng thứ người dùng thấy).
use edugame_studio_tauri_lib::nested_question_model::{
    add_nested, add_stage, delete_nested, delete_stage, move_stage, read_nested, save_nested, set_stage, NestedKind,
    NestedQuestion,
};
use edugame_studio_tauri_lib::pair_edit_model::{add_pair, delete_pair, read_pairs, save_pair, PairView};
use edugame_studio_tauri_lib::{LibraryRow, LibraryWindow, PairRow, QuestionRow};
// `show()`/`run()`/`window()` là phương thức của trait này, không phải của struct sinh ra.
use slint::ComponentHandle;

/// Thư mục dữ liệu: `--data-dir` trước, rồi biến của cổng kiểm tra, rồi `%APPDATA%` của bản Tauri.
///
/// Thứ tự này là chủ ý: cổng kiểm tra đo được trên thư mục tạm (không đụng dữ liệu thật), còn người dùng
/// mở bằng tay thì thấy đúng thư viện của mình.
fn resolve_data_dir() -> Result<std::path::PathBuf, String> {
    let mut args = std::env::args().skip(1);
    while let Some(arg) = args.next() {
        if arg == "--data-dir" {
            if let Some(value) = args.next() {
                return Ok(std::path::PathBuf::from(value));
            }
            return Err("--data-dir cần một đường dẫn".to_string());
        }
    }
    if std::env::var("EDUGAME_TAURI_GATE").ok().as_deref() == Some("1") {
        if let Some(dir) = std::env::var_os("EDUGAME_TAURI_DATA_DIR") {
            if !dir.is_empty() {
                return Ok(std::path::PathBuf::from(dir));
            }
        }
    }
    let appdata = std::env::var_os("APPDATA").ok_or_else(|| "không thấy %APPDATA%".to_string())?;
    Ok(std::path::PathBuf::from(appdata).join("vn.edugame.studio.tauri").join("edugame-data"))
}

fn main() -> Result<(), Box<dyn std::error::Error>> {
    let started = std::time::Instant::now();
    let data_dir = resolve_data_dir()?;
    let db_path = data_dir.join("edugame.sqlite");
    let now = now_unix();

    let rows = match read_library(&db_path, now) {
        Ok(rows) => rows,
        Err(error) => {
            // Không có DB là chuyện bình thường trên máy vừa cài: hiện trạng thái rỗng, in lý do ra stdout
            // để cổng kiểm tra đọc được, nhưng KHÔNG chặn cửa sổ mở — prototype phải luôn mở được.
            eprintln!("slint-preview: {error}");
            Vec::new()
        }
    };
    println!("db={} rows={} dir={}", started.elapsed().as_millis(), rows.len(), data_dir.display());

    /* S4 (bước đầu) — thẻ phải nói được "đã chơi mấy lượt, cao nhất bao nhiêu": đó là câu giáo viên dùng để
       quyết định cho lớp chơi lại. Số liệu lấy từ `SessionService` (cùng module với CLI), không tự đọc SQL ở đây. */
    let sessions = read_sessions(&db_path, None, 1000, now).unwrap_or_default();
    let model: Vec<LibraryRow> = rows
        .iter()
        .map(|row: &LibraryRowData| {
            let mine: Vec<_> = sessions.iter().filter(|session| session.game_id == row.id).cloned().collect();
            LibraryRow {
                id: row.id.clone().into(),
                title: row.title.clone().into(),
                meta: row.meta.clone().into(),
                updated: row.updated.clone().into(),
                stats: stats_label(&stats_for_game(&mine)).into(),
            }
        })
        .collect();

    // Trang Cài đặt: đọc `settings.json` THẬT của app. Chỉ hiển thị; khoá API không bao giờ được đọc ra.
    let settings_path = data_dir.join("settings.json");
    let view = read_view(&settings_path);

    let ui = LibraryWindow::new()?;
    let total = model.len();
    ui.set_rows(slint::ModelRc::new(slint::VecModel::from(model)));
    ui.set_subtitle(format!("{total} trò chơi · dữ liệu đọc trực tiếp từ edugame.sqlite").into());
    ui.set_ai_mode(view.ai_mode.clone().into());
    ui.set_provider(view.provider.clone().into());
    ui.set_model(view.model.clone().into());
    ui.set_has_key(view.has_key);
    ui.set_settings_readable(view.readable);
    ui.set_density(view.density.clone().into());
    /* Ghi mật độ: Rust ghi tệp rồi ĐỌC LẠI để giao diện luôn hiện đúng thứ đã nằm trên đĩa — nếu lần ghi hỏng,
       giao diện quay về giá trị cũ thay vì hiện một lựa chọn không tồn tại. */
    let ui_weak = ui.as_weak();
    let settings_for_cb = settings_path.clone();
    /* S4 — Sửa trò: `open-editor` đọc trò THẬT rồi đổ vào form; `save-meta` ghi thật vào `games.data_json`.
       Trạng thái "đang sửa trò nào" nằm ở Rust (không phải ở giao diện) để không có hai nguồn sự thật. */
    let editing: std::rc::Rc<std::cell::RefCell<Option<String>>> = std::rc::Rc::new(std::cell::RefCell::new(None));
    {
        let ui_weak = ui.as_weak();
        let db_for_open = db_path.clone();
        let editing_for_open = editing.clone();
        ui.on_open_editor(move |game_id| {
            let id = game_id.to_string();
            let Some(ui) = ui_weak.upgrade() else { return };
            match read_game(&db_for_open, &id) {
                Ok(Some(edit)) => {
                    ui.set_edit_title(edit.title.into());
                    ui.set_edit_subject(edit.subject.into());
                    ui.set_edit_grade(edit.grade.into());
                    ui.set_edit_message("".into());
                    *editing_for_open.borrow_mut() = Some(id);
                    ui.set_page(2);
                }
                Ok(None) => ui.set_edit_message("Không tìm thấy trò chơi này.".into()),
                Err(error) => ui.set_edit_message(format!("Không đọc được trò chơi: {error}").into()),
            }
        });
    }
    {
        let ui_weak = ui.as_weak();
        let db_for_save = db_path.clone();
        let editing_for_save = editing.clone();
        ui.on_save_meta(move |title, subject, grade| {
            let Some(ui) = ui_weak.upgrade() else { return };
            let Some(id) = editing_for_save.borrow().clone() else {
                ui.set_edit_message("Chưa chọn trò chơi để sửa.".into());
                return;
            };
            match save_meta(&db_for_save, &id, title.as_str(), subject.as_str(), grade.as_str()) {
                Ok(edit) => {
                    // Hiện lại đúng thứ đã nằm trên đĩa (tên đã cắt khoảng trắng), không phải thứ đang gõ.
                    ui.set_edit_title(edit.title.clone().into());
                    ui.set_edit_subject(edit.subject.into());
                    ui.set_edit_grade(edit.grade.into());
                    ui.set_edit_message(format!("Đã lưu · {} câu hỏi giữ nguyên", edit.question_count).into());
                }
                Err(error) => ui.set_edit_message(error.into()),
            }
        });
    }
    {
        let ui_weak = ui.as_weak();
        ui.on_back_to_library(move || {
            if let Some(ui) = ui_weak.upgrade() {
                ui.set_page(0);
            }
        });
    }
    /* S5 — trang Câu hỏi: đọc câu hỏi THẬT của trò đang sửa, đổ vào form, và ghi thật MỘT câu khi bấm Lưu câu.
       Danh sách câu giữ trong Rust để khi chọn câu khác không phải đọc lại đĩa. */
    let question_cache: std::rc::Rc<std::cell::RefCell<Vec<QuestionView>>> =
        std::rc::Rc::new(std::cell::RefCell::new(Vec::new()));

    fn fill_question_form(ui: &LibraryWindow, questions: &[QuestionView], index: usize) {
        let Some(question) = questions.get(index) else { return };
        ui.set_question_index(index as i32);
        ui.set_q_prompt(question.prompt.clone().into());
        let mut slots = vec![String::new(); 4];
        for (position, text) in question.options.iter().take(4).enumerate() {
            slots[position] = text.clone();
        }
        ui.set_q_option_1(slots[0].clone().into());
        ui.set_q_option_2(slots[1].clone().into());
        ui.set_q_option_3(slots[2].clone().into());
        ui.set_q_option_4(slots[3].clone().into());
        ui.set_q_correct(question.correct_index.max(0) as i32);
        ui.set_q_explain(question.explain.clone().into());
    }

    fn question_rows(questions: &[QuestionView]) -> Vec<QuestionRow> {
        questions
            .iter()
            .map(|question| QuestionRow {
                index: question.index as i32,
                prompt: question.prompt.clone().into(),
                meta: format!("Câu {} · {} phương án", question.index + 1, question.options.len()).into(),
            })
            .collect()
    }

    {
        let ui_weak = ui.as_weak();
        let db_for_questions = db_path.clone();
        let editing_for_questions = editing.clone();
        let cache_for_open = question_cache.clone();
        ui.on_open_questions(move |game_id| {
            let id = game_id.to_string();
            let Some(ui) = ui_weak.upgrade() else { return };
            match read_questions(&db_for_questions, &id) {
                Ok(questions) if questions.is_empty() => {
                    ui.set_q_message("Trò chơi này chưa có câu hỏi nào.".into());
                }
                Ok(questions) => {
                    ui.set_questions(std::rc::Rc::new(slint::VecModel::from(question_rows(&questions))).into());
                    fill_question_form(&ui, &questions, 0);
                    ui.set_q_message("".into());
                    *cache_for_open.borrow_mut() = questions;
                    *editing_for_questions.borrow_mut() = Some(id);
                    ui.set_page(3);
                }
                Err(error) => ui.set_q_message(format!("Không đọc được câu hỏi: {error}").into()),
            }
        });
    }
    {
        let ui_weak = ui.as_weak();
        let cache_for_pick = question_cache.clone();
        ui.on_pick_question(move |index| {
            let Some(ui) = ui_weak.upgrade() else { return };
            let cache = cache_for_pick.borrow();
            fill_question_form(&ui, &cache, index.max(0) as usize);
            ui.set_q_message("".into());
        });
    }
    {
        let ui_weak = ui.as_weak();
        let db_for_save = db_path.clone();
        let editing_for_save = editing.clone();
        let cache_for_save = question_cache.clone();
        ui.on_save_question(move |prompt, o1, o2, o3, o4, correct, explain| {
            let Some(ui) = ui_weak.upgrade() else { return };
            let Some(id) = editing_for_save.borrow().clone() else {
                ui.set_q_message("Chưa chọn trò chơi để sửa.".into());
                return;
            };
            let index = ui.get_question_index().max(0) as usize;
            // Ô phương án để trống nghĩa là "không dùng" — bỏ đi trước khi kiểm, để giáo viên không phải xoá trắng.
            let options: Vec<String> = [o1, o2, o3, o4]
                .iter()
                .map(|value| value.to_string())
                .filter(|value| !value.trim().is_empty())
                .collect();
            // Giao diện GIỜ đã sửa được ô giải thích, nên truyền `Some(..)`: để trống nghĩa là giáo viên chủ ý xoá.
            match save_question(
                &db_for_save,
                &id,
                index,
                prompt.as_str(),
                &options,
                correct as i64,
                Some(explain.as_str()),
            ) {
                Ok(questions) => {
                    ui.set_questions(std::rc::Rc::new(slint::VecModel::from(question_rows(&questions))).into());
                    fill_question_form(&ui, &questions, index);
                    ui.set_q_message(format!("Đã lưu câu {} · {} câu giữ nguyên", index + 1, questions.len()).into());
                    *cache_for_save.borrow_mut() = questions;
                }
                Err(error) => ui.set_q_message(error.into()),
            }
        });
    }
    {
        let ui_weak = ui.as_weak();
        let db_for_add = db_path.clone();
        let editing_for_add = editing.clone();
        let cache_for_add = question_cache.clone();
        ui.on_add_question(move |index| {
            let Some(ui) = ui_weak.upgrade() else { return };
            let Some(id) = editing_for_add.borrow().clone() else {
                ui.set_q_message("Chưa chọn trò chơi để sửa.".into());
                return;
            };
            match add_question(&db_for_add, &id, index as i64) {
                Ok(questions) => {
                    let position = (index.max(0) as usize + 1).min(questions.len().saturating_sub(1));
                    ui.set_questions(std::rc::Rc::new(slint::VecModel::from(question_rows(&questions))).into());
                    fill_question_form(&ui, &questions, position);
                    ui.set_q_message(format!("Đã thêm câu {} — hãy sửa nội dung", position + 1).into());
                    *cache_for_add.borrow_mut() = questions;
                }
                Err(error) => ui.set_q_message(error.into()),
            }
        });
    }
    {
        let ui_weak = ui.as_weak();
        let db_for_move = db_path.clone();
        let editing_for_move = editing.clone();
        let cache_for_move = question_cache.clone();
        ui.on_move_question(move |index, delta| {
            let Some(ui) = ui_weak.upgrade() else { return };
            let Some(id) = editing_for_move.borrow().clone() else {
                ui.set_q_message("Chưa chọn trò chơi để sửa.".into());
                return;
            };
            let from = index.max(0) as usize;
            match move_question(&db_for_move, &id, from, delta as i64) {
                Ok(questions) => {
                    let position = (from as i64 + delta as i64).max(0) as usize;
                    ui.set_questions(std::rc::Rc::new(slint::VecModel::from(question_rows(&questions))).into());
                    fill_question_form(&ui, &questions, position);
                    ui.set_q_message(format!("Đã đưa câu lên vị trí {}", position + 1).into());
                    *cache_for_move.borrow_mut() = questions;
                }
                Err(error) => ui.set_q_message(error.into()),
            }
        });
    }
    {
        let ui_weak = ui.as_weak();
        let db_for_delete = db_path.clone();
        let editing_for_delete = editing.clone();
        let cache_for_delete = question_cache.clone();
        ui.on_delete_question(move |index| {
            let Some(ui) = ui_weak.upgrade() else { return };
            let Some(id) = editing_for_delete.borrow().clone() else {
                ui.set_q_message("Chưa chọn trò chơi để sửa.".into());
                return;
            };
            let removed = index.max(0) as usize;
            match delete_question(&db_for_delete, &id, removed) {
                Ok(questions) => {
                    // Chọn câu kế tiếp (hoặc câu cuối nếu vừa xoá câu cuối) — không để form trỏ vào câu đã mất.
                    let position = removed.min(questions.len().saturating_sub(1));
                    ui.set_questions(std::rc::Rc::new(slint::VecModel::from(question_rows(&questions))).into());
                    fill_question_form(&ui, &questions, position);
                    ui.set_q_message(format!("Đã xoá câu {} · còn {} câu", removed + 1, questions.len()).into());
                    *cache_for_delete.borrow_mut() = questions;
                }
                Err(error) => ui.set_q_message(error.into()),
            }
        });
    }
    /* S5e — trang Cặp ghép: đọc cặp thật của trò ghép cặp, sửa/thêm/xoá (xoá phải bấm hai lần ở giao diện).
       Danh sách giữ trong Rust để chọn cặp khác không phải đọc lại đĩa. */
    let pair_cache: std::rc::Rc<std::cell::RefCell<Vec<PairView>>> = std::rc::Rc::new(std::cell::RefCell::new(Vec::new()));

    fn fill_pair_form(ui: &LibraryWindow, pairs: &[PairView], index: usize) {
        let Some(pair) = pairs.get(index) else { return };
        ui.set_pair_index(index as i32);
        ui.set_p_left(pair.left.clone().into());
        ui.set_p_right(pair.right.clone().into());
    }

    fn pair_rows(pairs: &[PairView]) -> Vec<PairRow> {
        pairs
            .iter()
            .map(|pair| PairRow {
                index: pair.index as i32,
                left: pair.left.clone().into(),
                right: pair.right.clone().into(),
                meta: if pair.has_asset {
                    format!("cặp {} · có hình/tài nguyên riêng", pair.index + 1)
                } else {
                    format!("cặp {}", pair.index + 1)
                }
                .into(),
            })
            .collect()
    }

    {
        let ui_weak = ui.as_weak();
        let db_for_pairs = db_path.clone();
        let editing_for_pairs = editing.clone();
        let cache_for_open = pair_cache.clone();
        ui.on_open_pairs(move |game_id| {
            let id = game_id.to_string();
            let Some(ui) = ui_weak.upgrade() else { return };
            match read_pairs(&db_for_pairs, &id) {
                Ok(pairs) if pairs.is_empty() => {
                    ui.set_pair_message("Trò này không phải trò ghép cặp (không có cặp nào).".into());
                }
                Ok(pairs) => {
                    ui.set_pairs(std::rc::Rc::new(slint::VecModel::from(pair_rows(&pairs))).into());
                    fill_pair_form(&ui, &pairs, 0);
                    ui.set_pair_message("".into());
                    ui.set_pair_delete_armed(false);
                    *cache_for_open.borrow_mut() = pairs;
                    *editing_for_pairs.borrow_mut() = Some(id);
                    ui.set_page(4);
                }
                Err(error) => ui.set_pair_message(format!("Không đọc được cặp: {error}").into()),
            }
        });
    }
    {
        let ui_weak = ui.as_weak();
        let cache_for_pick = pair_cache.clone();
        ui.on_pick_pair(move |index| {
            let Some(ui) = ui_weak.upgrade() else { return };
            let cache = cache_for_pick.borrow();
            fill_pair_form(&ui, &cache, index.max(0) as usize);
            ui.set_pair_message("".into());
            ui.set_pair_delete_armed(false);
        });
    }
    {
        let ui_weak = ui.as_weak();
        let db_for_save = db_path.clone();
        let editing_for_save = editing.clone();
        let cache_for_save = pair_cache.clone();
        ui.on_save_pair(move |left, right| {
            let Some(ui) = ui_weak.upgrade() else { return };
            let Some(id) = editing_for_save.borrow().clone() else {
                ui.set_pair_message("Chưa chọn trò chơi.".into());
                return;
            };
            let index = ui.get_pair_index().max(0) as usize;
            match save_pair(&db_for_save, &id, index, left.as_str(), right.as_str()) {
                Ok(pairs) => {
                    ui.set_pairs(std::rc::Rc::new(slint::VecModel::from(pair_rows(&pairs))).into());
                    fill_pair_form(&ui, &pairs, index);
                    ui.set_pair_message(format!("Đã lưu cặp {} · {} cặp giữ nguyên", index + 1, pairs.len()).into());
                    *cache_for_save.borrow_mut() = pairs;
                }
                Err(error) => ui.set_pair_message(error.into()),
            }
        });
    }
    {
        let ui_weak = ui.as_weak();
        let db_for_add = db_path.clone();
        let editing_for_add = editing.clone();
        let cache_for_add = pair_cache.clone();
        ui.on_add_pair(move |index| {
            let Some(ui) = ui_weak.upgrade() else { return };
            let Some(id) = editing_for_add.borrow().clone() else {
                ui.set_pair_message("Chưa chọn trò chơi.".into());
                return;
            };
            match add_pair(&db_for_add, &id, index as i64) {
                Ok(pairs) => {
                    let position = (index.max(0) as usize + 1).min(pairs.len().saturating_sub(1));
                    ui.set_pairs(std::rc::Rc::new(slint::VecModel::from(pair_rows(&pairs))).into());
                    fill_pair_form(&ui, &pairs, position);
                    ui.set_pair_message(format!("Đã thêm cặp {} — hãy sửa hai vế", position + 1).into());
                    *cache_for_add.borrow_mut() = pairs;
                }
                Err(error) => ui.set_pair_message(error.into()),
            }
        });
    }
    {
        let ui_weak = ui.as_weak();
        let db_for_delete = db_path.clone();
        let editing_for_delete = editing.clone();
        let cache_for_delete = pair_cache.clone();
        ui.on_delete_pair(move |index| {
            let Some(ui) = ui_weak.upgrade() else { return };
            let Some(id) = editing_for_delete.borrow().clone() else {
                ui.set_pair_message("Chưa chọn trò chơi.".into());
                return;
            };
            let removed = index.max(0) as usize;
            match delete_pair(&db_for_delete, &id, removed) {
                Ok(pairs) => {
                    let position = removed.min(pairs.len().saturating_sub(1));
                    ui.set_pairs(std::rc::Rc::new(slint::VecModel::from(pair_rows(&pairs))).into());
                    fill_pair_form(&ui, &pairs, position);
                    ui.set_pair_message(format!("Đã xoá cặp {} · còn {} cặp", removed + 1, pairs.len()).into());
                    *cache_for_delete.borrow_mut() = pairs;
                }
                Err(error) => ui.set_pair_message(error.into()),
            }
        });
    }
    /* S5f — trang Đường đua/Kho báu: loại trò do TEMPLATE quyết định (đọc từ dữ liệu trò), không do người dùng chọn,
       để không bao giờ ghi câu hỏi vào nhầm khuôn. Thêm: đường đua thêm CÂU, kho báu thêm CHẶNG. */
    let nested_cache: std::rc::Rc<std::cell::RefCell<Vec<NestedQuestion>>> = std::rc::Rc::new(std::cell::RefCell::new(Vec::new()));
    let nested_kind: std::rc::Rc<std::cell::RefCell<NestedKind>> =
        std::rc::Rc::new(std::cell::RefCell::new(NestedKind::Race));

    fn fill_nested_form(ui: &LibraryWindow, rows: &[NestedQuestion], index: usize) {
        let Some(row) = rows.get(index) else { return };
        let question = &row.question;
        ui.set_nested_index(index as i32);
        ui.set_n_prompt(question.prompt.clone().into());
        let mut slots = vec![String::new(); 4];
        for (position, text) in question.options.iter().take(4).enumerate() {
            slots[position] = text.clone();
        }
        ui.set_n_option_1(slots[0].clone().into());
        ui.set_n_option_2(slots[1].clone().into());
        ui.set_n_option_3(slots[2].clone().into());
        ui.set_n_option_4(slots[3].clone().into());
        ui.set_n_correct(question.correct_index.max(0) as i32);
        ui.set_n_explain(question.explain.clone().into());
        ui.set_n_stage_name(row.stage_name.clone().unwrap_or_default().into());
        ui.set_n_stage_points(
            row.stage_points.map(|points| points.to_string()).unwrap_or_default().into(),
        );
    }

    fn nested_rows(rows: &[NestedQuestion]) -> Vec<QuestionRow> {
        rows.iter()
            .map(|row| QuestionRow {
                index: row.index as i32,
                prompt: row.question.prompt.clone().into(),
                meta: format!("{} · {} phương án", row.label, row.question.options.len()).into(),
            })
            .collect()
    }

    {
        let ui_weak = ui.as_weak();
        let db_for_open = db_path.clone();
        let editing_for_open = editing.clone();
        let cache_for_open = nested_cache.clone();
        let kind_for_open = nested_kind.clone();
        ui.on_open_nested(move |game_id| {
            let id = game_id.to_string();
            let Some(ui) = ui_weak.upgrade() else { return };
            let template = read_game(&db_for_open, &id)
                .ok()
                .flatten()
                .map(|edit| edit.template)
                .unwrap_or_default();
            let kind = match template.as_str() {
                "treasure-hunt" => NestedKind::Treasure,
                "race" => NestedKind::Race,
                other => {
                    ui.set_n_message(format!("Trò loại “{other}” không có câu hỏi nằm sâu.").into());
                    return;
                }
            };
            match read_nested(&db_for_open, &id, kind) {
                Ok(rows) if rows.is_empty() => {
                    ui.set_n_message("Trò này chưa có câu hỏi nào ở phần này.".into());
                }
                Ok(rows) => {
                    ui.set_nested_kind(kind.as_text().into());
                    ui.set_nested_title(if kind == NestedKind::Treasure { "Kho báu — câu hỏi từng chặng" } else { "Đường đua — câu hỏi" }.into());
                    ui.set_nested(std::rc::Rc::new(slint::VecModel::from(nested_rows(&rows))).into());
                    fill_nested_form(&ui, &rows, 0);
                    ui.set_n_message("".into());
                    ui.set_n_delete_armed(false);
                    *cache_for_open.borrow_mut() = rows;
                    *kind_for_open.borrow_mut() = kind;
                    *editing_for_open.borrow_mut() = Some(id);
                    ui.set_page(5);
                }
                Err(error) => ui.set_n_message(format!("Không đọc được câu hỏi: {error}").into()),
            }
        });
    }
    {
        let ui_weak = ui.as_weak();
        let cache_for_pick = nested_cache.clone();
        ui.on_pick_nested(move |index| {
            let Some(ui) = ui_weak.upgrade() else { return };
            let cache = cache_for_pick.borrow();
            fill_nested_form(&ui, &cache, index.max(0) as usize);
            ui.set_n_message("".into());
            ui.set_n_delete_armed(false);
        });
    }
    {
        let ui_weak = ui.as_weak();
        let db_for_save = db_path.clone();
        let editing_for_save = editing.clone();
        let cache_for_save = nested_cache.clone();
        let kind_for_save = nested_kind.clone();
        ui.on_save_nested(move |prompt, o1, o2, o3, o4, correct, explain, stage_name, stage_points| {
            let Some(ui) = ui_weak.upgrade() else { return };
            let Some(id) = editing_for_save.borrow().clone() else {
                ui.set_n_message("Chưa chọn trò chơi.".into());
                return;
            };
            let kind = *kind_for_save.borrow();
            let index = ui.get_nested_index().max(0) as usize;
            let options: Vec<String> = [o1, o2, o3, o4]
                .iter()
                .map(|value| value.to_string())
                .filter(|value| !value.trim().is_empty())
                .collect();
            // Kho báu: lưu TÊN/ĐIỂM CHẶNG trước. Nếu tên rỗng hoặc điểm vô lý thì dừng ngay, không ghi dở câu hỏi.
            if kind == NestedKind::Treasure {
                let points = match stage_points.trim() {
                    "" => None,
                    text => match text.parse::<i64>() {
                        Ok(value) => Some(value),
                        Err(_) => {
                            ui.set_n_message("Điểm của chặng phải là số.".into());
                            return;
                        }
                    },
                };
                if let Err(error) = set_stage(&db_for_save, &id, index, Some(stage_name.as_str()), points) {
                    ui.set_n_message(error.into());
                    return;
                }
            }
            match save_nested(&db_for_save, &id, kind, index, prompt.as_str(), &options, correct as i64, Some(explain.as_str())) {
                Ok(rows) => {
                    ui.set_nested(std::rc::Rc::new(slint::VecModel::from(nested_rows(&rows))).into());
                    fill_nested_form(&ui, &rows, index);
                    ui.set_n_message(format!("Đã lưu · {} mục", rows.len()).into());
                    *cache_for_save.borrow_mut() = rows;
                }
                Err(error) => ui.set_n_message(error.into()),
            }
        });
    }
    {
        let ui_weak = ui.as_weak();
        let db_for_add = db_path.clone();
        let editing_for_add = editing.clone();
        let cache_for_add = nested_cache.clone();
        let kind_for_add = nested_kind.clone();
        ui.on_add_nested(move |index| {
            let Some(ui) = ui_weak.upgrade() else { return };
            let Some(id) = editing_for_add.borrow().clone() else {
                ui.set_n_message("Chưa chọn trò chơi.".into());
                return;
            };
            let kind = *kind_for_add.borrow();
            let outcome = if kind == NestedKind::Treasure {
                add_stage(&db_for_add, &id)
            } else {
                add_nested(&db_for_add, &id, kind, index as i64)
            };
            match outcome {
                Ok(rows) => {
                    let position = if kind == NestedKind::Treasure {
                        rows.len().saturating_sub(1)
                    } else {
                        (index.max(0) as usize + 1).min(rows.len().saturating_sub(1))
                    };
                    ui.set_nested(std::rc::Rc::new(slint::VecModel::from(nested_rows(&rows))).into());
                    fill_nested_form(&ui, &rows, position);
                    ui.set_n_message(
                        if kind == NestedKind::Treasure {
                            format!("Đã thêm chặng {} — hãy sửa nội dung", rows.len())
                        } else {
                            format!("Đã thêm câu {} — hãy sửa nội dung", position + 1)
                        }
                        .into(),
                    );
                    *cache_for_add.borrow_mut() = rows;
                }
                Err(error) => ui.set_n_message(error.into()),
            }
        });
    }
    {
        let ui_weak = ui.as_weak();
        let db_for_delete = db_path.clone();
        let editing_for_delete = editing.clone();
        let cache_for_delete = nested_cache.clone();
        let kind_for_delete = nested_kind.clone();
        ui.on_delete_nested(move |index| {
            let Some(ui) = ui_weak.upgrade() else { return };
            let Some(id) = editing_for_delete.borrow().clone() else {
                ui.set_n_message("Chưa chọn trò chơi.".into());
                return;
            };
            let kind = *kind_for_delete.borrow();
            let removed = index.max(0) as usize;
            // Kho báu: xoá CHẶNG (có nối lại chuỗi). Đường đua: xoá CÂU (không xoá câu cuối).
            let outcome = if kind == NestedKind::Treasure {
                delete_stage(&db_for_delete, &id, removed)
            } else {
                delete_nested(&db_for_delete, &id, kind, removed)
            };
            match outcome {
                Ok(rows) => {
                    let position = removed.min(rows.len().saturating_sub(1));
                    ui.set_nested(std::rc::Rc::new(slint::VecModel::from(nested_rows(&rows))).into());
                    fill_nested_form(&ui, &rows, position);
                    ui.set_n_message(format!("Đã xoá chặng {} · còn {} chặng", removed + 1, rows.len()).into());
                    *cache_for_delete.borrow_mut() = rows;
                }
                Err(error) => ui.set_n_message(error.into()),
            }
        });
    }
    {
        let ui_weak = ui.as_weak();
        let db_for_move = db_path.clone();
        let editing_for_move = editing.clone();
        let cache_for_move = nested_cache.clone();
        let kind_for_move = nested_kind.clone();
        ui.on_move_nested(move |index, delta| {
            let Some(ui) = ui_weak.upgrade() else { return };
            let Some(id) = editing_for_move.borrow().clone() else {
                ui.set_n_message("Chưa chọn trò chơi.".into());
                return;
            };
            if *kind_for_move.borrow() != NestedKind::Treasure {
                ui.set_n_message("Đổi thứ tự chỉ áp dụng cho chặng của kho báu.".into());
                return;
            }
            let from = index.max(0) as usize;
            match move_stage(&db_for_move, &id, from, delta as i64) {
                Ok(rows) => {
                    let position = (from as i64 + delta as i64).max(0) as usize;
                    ui.set_nested(std::rc::Rc::new(slint::VecModel::from(nested_rows(&rows))).into());
                    fill_nested_form(&ui, &rows, position);
                    ui.set_n_message(format!("Đã chuyển chặng tới vị trí {}", position + 1).into());
                    *cache_for_move.borrow_mut() = rows;
                }
                Err(error) => ui.set_n_message(error.into()),
            }
        });
    }
    {
        let ui_weak = ui.as_weak();
        ui.on_back_to_nested(move || {
            if let Some(ui) = ui_weak.upgrade() {
                ui.set_page(0);
            }
        });
    }
    {
        let ui_weak = ui.as_weak();
        ui.on_back_to_pairs(move || {
            if let Some(ui) = ui_weak.upgrade() {
                ui.set_page(0);
            }
        });
    }
    {
        let ui_weak = ui.as_weak();
        ui.on_back_to_questions(move || {
            if let Some(ui) = ui_weak.upgrade() {
                ui.set_page(0);
            }
        });
    }
    ui.on_set_density(move |value| {
        let _ = set_density(&settings_for_cb, value.as_str());
        let reread = read_view(&settings_for_cb);
        if let Some(ui) = ui_weak.upgrade() {
            ui.set_density(reread.density.into());
        }
    });
    /* Chọn sẵn một thẻ khi chụp ảnh kiểm: `EDUGAME_SLINT_SELECT=1` mở khung chi tiết ngay, để ảnh chụp chứng
       minh được cả trạng thái đã chọn (bấm chuột thật thì cổng `slint_layout_gate` đã đo). */
    /* Chụp ảnh kiểm trang Câu hỏi của MỘT trò thật: `EDUGAME_SLINT_GAME=<id>` (chỉ đọc, không ghi gì). */
    if let Ok(id) = std::env::var("EDUGAME_SLINT_GAME") {
        if !id.trim().is_empty() {
            ui.invoke_open_questions(id.trim().into());
        }
    }
    /* Chụp ảnh kiểm trang Cặp ghép của MỘT trò thật: `EDUGAME_SLINT_PAIRS=<id>` (chỉ đọc). */
    if let Ok(id) = std::env::var("EDUGAME_SLINT_PAIRS") {
        if !id.trim().is_empty() {
            ui.invoke_open_pairs(id.trim().into());
        }
    }
    /* Chụp ảnh kiểm trang Đường đua/Kho báu: `EDUGAME_SLINT_NESTED=<id>` (chỉ đọc). */
    if let Ok(id) = std::env::var("EDUGAME_SLINT_NESTED") {
        if !id.trim().is_empty() {
            ui.invoke_open_nested(id.trim().into());
        }
    }
    /* Mở thẳng một trang khi chụp ảnh kiểm: `EDUGAME_SLINT_PAGE=1` (Cài đặt) hoặc `=2` (Sửa trò). */
    if let Ok(raw) = std::env::var("EDUGAME_SLINT_PAGE") {
        match raw.trim().parse::<i32>() {
            Ok(page @ 0..=2) => ui.set_page(page),
            _ => {}
        }
    }
    if let Ok(raw) = std::env::var("EDUGAME_SLINT_SELECT") {
        if let Ok(index) = raw.trim().parse::<i32>() {
            if index >= 0 && (index as usize) < total {
                ui.set_selected(index);
            }
        }
    }
    println!("window={} title={}", started.elapsed().as_millis(), ui.window().is_visible());

    ui.run()?;
    Ok(())
}

/// Mốc "bây giờ" theo giây Unix — để hàm thuần `relative_day` nhận vào và test được.
fn now_unix() -> i64 {
    std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|d| d.as_secs() as i64)
        .unwrap_or(0)
}
