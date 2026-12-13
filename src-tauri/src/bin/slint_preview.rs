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

use edugame_studio_tauri_lib::session_model::{read_sessions, stats_for_game, stats_label};
use edugame_studio_tauri_lib::settings_view_model::{read_view, set_density};
use edugame_studio_tauri_lib::slint_model::{read_library, LibraryRowData};
// Component sinh trong lib (một bản duy nhất, để cổng đo bố cục đo đúng thứ người dùng thấy).
use edugame_studio_tauri_lib::{LibraryRow, LibraryWindow};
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
    ui.on_set_density(move |value| {
        let _ = set_density(&settings_for_cb, value.as_str());
        let reread = read_view(&settings_for_cb);
        if let Some(ui) = ui_weak.upgrade() {
            ui.set_density(reread.density.into());
        }
    });
    /* Chọn sẵn một thẻ khi chụp ảnh kiểm: `EDUGAME_SLINT_SELECT=1` mở khung chi tiết ngay, để ảnh chụp chứng
       minh được cả trạng thái đã chọn (bấm chuột thật thì cổng `slint_layout_gate` đã đo). */
    /* Mở thẳng trang Cài đặt khi chụp ảnh kiểm: `EDUGAME_SLINT_PAGE=1`. */
    if std::env::var("EDUGAME_SLINT_PAGE").ok().as_deref() == Some("1") {
        ui.set_page(1);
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
