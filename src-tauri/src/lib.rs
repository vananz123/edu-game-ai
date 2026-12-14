//! Vỏ Tauri v2 của EduGame Studio — giai đoạn 1 của kế hoạch chuyển đổi.
//!
//! Giai đoạn 1 chỉ chạy UI đã đóng gói sẵn trong WebView2 với HTML/CSS/thứ tự
//! script y như bản Electron, trong một định danh ứng dụng và thư mục dữ liệu
//! riêng (quyết định #251 câu 2). Không đọc, không ghi profile Electron.
//!
//! Giai đoạn 3 mở `edugame.sqlite` một lần trong `setup` (`library::install`) và
//! giữ kết nối trong state của ứng dụng; mọi kênh `library:*` chạy trên đó. Nhóm
//! nhập tệp ảnh dùng giao thức `edugame-file:` thay cho `protocol.handle` của
//! Electron — cùng một kho ảnh, cùng luật chỉ phục vụ id do app sinh ra.

pub mod about;
pub mod ai_generate;
pub mod ai_http;
pub mod ai_local;
pub mod ai_tasks;
pub mod api;
// Phase 1 của docs/archive/specs/cloud-auth-plan.md: đăng nhập Google qua Supabase,
// phiên lưu bằng DPAPI. Tách khỏi `api.rs` vì đây là luồng riêng, có test riêng.
pub mod auth;
pub mod billing;
pub mod cloud;
pub mod base64;
pub mod diagnostics;
pub mod document;
pub mod embedded;
pub mod illustration;
pub mod lan;
pub mod lesson;
/// S2 — dữ liệu cho prototype giao diện Rust (thuần, không Slint, không Tauri): test bằng `cargo test --lib`.
pub mod slint_model;

/// S3c — `SessionService` bước đầu: đọc bảng `sessions` (đọc thôi; ghi vẫn do app chính).
pub mod session_model;

/// S3d — `LessonService` bước đầu: đọc `game_lessons` + `game_lesson_progress` (đọc thôi).
pub mod lesson_ro_model;

/// S4 — trang Cài đặt (bản Rust): đọc `settings.json` thật, ghi DUY NHẤT khoá của prototype.
pub mod settings_view_model;

/// S4 — trang Sửa trò (bản Rust): đổi tiêu đề/môn/lớp và lưu THẬT vào `games.data_json` (trộn, có transaction).
pub mod game_edit_model;

/// S5 (mở màn) — sửa CÂU HỎI (bản Rust): cập nhật một câu, giữ id phương án cũ, trộn, kiểm trước khi ghi.
pub mod question_edit_model;

/// S3 (mảnh cuối, phần 1) — `AiService` bằng Rust: dựng yêu cầu, kiểm phản hồi, che khoá. CHƯA gọi mạng.
pub mod ai_service_model;

/// S3 phần 2 — transport HTTP thật (std::net) cho `AiService`, đo được bằng máy chủ giả trên loopback.
pub mod ai_http_transport;

/// S5d — sửa CẶP GHÉP của trò ghép cặp (bản Rust): trộn, giữ id/tài nguyên, không xoá dưới 2 cặp.
pub mod pair_edit_model;

/// S5e — câu hỏi nằm SÂU: đường đua (`race.questions`) và kho báu (`stages[i].question`), khoá `explanation`.
pub mod nested_question_model;

// S2 — component Slint sinh ra Ở ĐÂY (không ở binary) để **cổng đo bố cục** dùng đúng component mà người
// dùng thấy: đo một bản sao khác là đo thứ khác. Chỉ tồn tại khi bật feature `slint-preview`.
#[cfg(feature = "slint-preview")]
slint::include_modules!();
mod scene;
pub mod lesson_store;
pub mod library;
pub mod package;
pub mod paths;
pub mod picker;
// #423 — tiến trình player: cùng binary, chế độ `--player`, không mở thư viện/SQLite.
pub mod player;
pub mod presentation;
pub mod secrets;
pub mod settings;
pub mod setup;
pub mod usage;
pub mod sql_params;
pub mod storage;

use tauri::Manager;

pub fn run() {
    // #423 — MỘT binary, HAI chế độ. Quyết định chế độ đọc từ dòng lệnh trước khi dựng bất cứ thứ gì:
    // tiến trình player không được mở thư viện, không được mở SQLite, và chỉ đăng ký hai lệnh.
    let context = tauri::generate_context!();
    if player::is_player_process() {
        return run_player(context);
    }
    run_main(context);
}

/// Vỏ ứng dụng chính: thư viện, SQLite, AI, editor. Đây là toàn bộ chuỗi cũ, chỉ đổi chỗ nhận
/// `context` (để cả hai chế độ dùng chung `generate_context!` một lần).
fn run_main(context: tauri::Context<tauri::Wry>) {
    tauri::Builder::default()
        // Hộp thoại mở/lưu của gói `.egame`. Plugin chỉ được Rust gọi
        // (`AppHandle::dialog()`); frontend không có quyền `dialog:*` nào.
        .plugin(tauri_plugin_dialog::init())
        // Ảnh minh hoạ: `edugame-file://img/<id>` đọc đúng một tệp `<id>.img`
        // trong `<data>/images`. Cùng CSP với bản Electron (`img-src` cho phép
        // `edugame-file:`), và không tệp nào khác trên đĩa đọc được từ trang.
        .register_uri_scheme_protocol("edugame-file", |ctx, request| {
            let bytes = ctx
                .app_handle()
                .try_state::<library::Library>()
                .and_then(|library| illustration::read_image(&library.images_dir(), request.uri().path()));
            match bytes {
                Some(image) => tauri::http::Response::builder()
                    .status(200)
                    .header(tauri::http::header::CONTENT_TYPE, image.mime)
                    .header(tauri::http::header::CACHE_CONTROL, "no-cache")
                    .body(image.bytes)
                    .unwrap_or_else(|_| not_found()),
                None => not_found(),
            }
        })
        .setup(|app| {
            // Không mở được thư viện thì dừng hẳn: một cửa sổ mà mọi lệnh lưu/xoá
            // đều hỏng sẽ khiến giáo viên tưởng đã mất dữ liệu.
            library::Library::install(app.handle()).map_err(|error| Box::<dyn std::error::Error>::from(error.to_string()))?;
            // Log chẩn đoán mở sau thư viện: thư mục log nằm cùng thư mục dữ liệu,
            // và một dòng `app.start` lỗi thư mục không được chặn cửa sổ.
            diagnostics::Logs::install(app.handle()).map_err(|error| Box::<dyn std::error::Error>::from(error))?;
            // AI local: danh mục/tải model và tiến trình llama-server do vỏ này
            // quản lý. State rỗng cho tới lần tải/khởi động đầu tiên.
            app.manage(ai_local::AiLocal::default());
            // Wizard cài đặt lần đầu: trạng thái bền vững ở `setup.rs`, khóa
            // chạy/cờ hủy/cache kế hoạch ở đây.
            app.manage(setup::Setup::default());
            // Khoá một-lượt + cờ huỷ của mọi lượt gọi model. `lesson:analyze`
            // giữ khoá này; `ai:cancel` bật cờ để luồng HTTP của Rust dừng.
            app.manage(ai_http::AiGate::default());
            // #423 — ổ của tiến trình player: tối đa một ván, và trạng thái để nút "Chơi" biết
            // mình có được mở ván mới hay không.
            app.manage(player::PlayerSlot::default());
            app.manage(player::PlayerState::default());
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            api::app_info,
            api::shell_info,
            // Giai đoạn 2: hai cửa chung cho façade renderer (xem api.rs đầu tệp).
            api::invoke_channel,
            api::send_channel,
            api::get_library,
            api::get_settings,
            api::get_local_ai_models,
            api::set_fullscreen,
            api::save_game,
            api::delete_game,
            api::delete_games,
            api::save_session,
            api::delete_sessions,
            api::save_lesson_document,
            api::get_lesson_document,
            api::list_lesson_library,
            api::delete_lesson_document,
            api::delete_lesson_documents,
            api::save_project_draft,
            api::get_project,
            api::list_projects,
            api::delete_project,
            api::delete_projects,
            // #385 — "Bài học trò chơi": năm lệnh sinh bởi `library_channel!`.
            api::save_game_lesson,
            api::list_game_lessons,
            api::get_game_lesson,
            api::delete_game_lessons,
            api::save_lesson_progress,
            api::import_document,
            api::import_document_from_path,
            api::import_questions,
            api::parse_questions,
            api::export_game,
            api::import_game,
            api::save_settings,
            api::get_ai_providers,
            api::test_ai_provider,
            api::get_local_runtime_status,
            api::install_local_ai_model,
            api::remove_local_ai_model,
            api::start_local_runtime,
            api::stop_local_runtime,
            api::cancel_ai,
            api::list_ai_tasks,
            api::verify_cpu_runtime,
            api::get_setup_status,
            api::preflight_setup,
            api::start_setup,
            api::cancel_setup,
            api::export_diagnostics,
            api::diagnostics_info,
            api::clear_diagnostics,
            api::open_diagnostics_folder,
            api::analyze_lesson,
            api::suggest_scene,
            api::classify_lesson_input,
            api::convert_lesson_draft,
            api::inspect_lesson_structure,
            api::preview_lesson_selection,
            api::send_lesson_chat,
            api::list_lesson_chats,
            api::get_lesson_chat,
            api::delete_lesson_chats,
            api::recommend_games,
            api::estimate_lesson_capacity,
            api::get_lesson_analysis,
            api::save_lesson_analysis,
            api::get_lesson_recommendations,
            api::generate_lesson_draft,
            api::regenerate_lesson_item,
            api::check_lesson_quality,
            api::patch_lesson_item_assets,
            api::import_illustration,
            api::delete_illustration,
            api::generate_game,
            api::start_presentation,
            api::stop_presentation,
            api::toggle_presentation,
            api::get_displays,
            api::open_about,
            api::about_info,
            api::about_state,
            api::about_check,
            api::about_download,
            api::about_install,
            api::about_open_releases,
            api::lan_start,
            api::lan_stop,
            api::lan_assign_team,
            api::lan_begin,
            api::lan_next,
            api::lan_finish,
            // Phase 1 (cloud auth): năm lệnh của luồng đăng nhập Google.
            api::get_auth_status,
            api::get_auth_session,
            api::start_auth_oauth,
            api::refresh_auth_session,
            api::sign_out_auth,
            api::cloud_generate,
            api::get_usage_history,
            api::get_account_quota,
            api::account_billing,
            api::account_checkout,
            // Bản gọi trực tiếp (không qua kênh) để chẩn đoán bằng CDP: cùng
            // một hàm, hai tên lệnh khác nhau nên không có tên nào bị đăng ký hai lần.
            auth::auth_status,
            auth::auth_get_session,
            auth::auth_start_oauth,
            auth::auth_refresh_session,
            auth::auth_logout,
            // #423/#425 — cửa duy nhất mở tiến trình chơi (lệnh ở `api.rs`, thân ở `player.rs`).
            api::player_launch,
            api::player_status,
            api::player_stop,
        ])
        .run(context)
        .expect("không khởi động được vỏ Tauri");
}

/// #423 — Vỏ PLAYER: không thư viện, không SQLite, không AI, không `.egame`, không cài đặt.
///
/// Chỉ hai lệnh: `player_bootstrap` (nhận snapshot đã xác thực qua stdin) và `player_finish` (gửi
/// kết quả qua stdout rồi thoát). Mọi kênh `library:*` của ứng dụng chính **không tồn tại** ở đây —
/// không phải bị chặn bằng danh sách, mà là không được đăng ký, nên không có đường nào để gọi nhầm.
fn run_player(context: tauri::Context<tauri::Wry>) {
    tauri::Builder::default()
        .manage(player::Snapshot::default())
        .setup(|app| {
            // Cửa sổ chơi tạo TẠI ĐÂY (không khai trong `tauri.conf.json`) để ứng dụng chính không
            // bao giờ dựng nó; `main` do config dựng sẽ bị đóng ngay trong chế độ này.
            let window = tauri::WebviewWindowBuilder::new(app, "player", tauri::WebviewUrl::App("player.html".into()))
                .title("EduGame Player")
                .inner_size(1280.0, 800.0)
                .min_inner_size(900.0, 600.0)
                .build()?;
            let _ = window.set_focus();
            if let Some(main) = app.get_webview_window("main") {
                let _ = main.close();
            }
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            player::player_bootstrap,
            player::player_finish,
            player::player_abort,
        ])
        .run(context)
        .expect("không khởi động được tiến trình chơi");
}

/// Câu trả lời của mọi đường dẫn `edugame-file:` không được phục vụ — cùng câu
/// "Not found" của handler bên `main.ts`.
fn not_found() -> tauri::http::Response<Vec<u8>> {
    tauri::http::Response::builder()
        .status(tauri::http::StatusCode::NOT_FOUND)
        .header(tauri::http::header::CONTENT_TYPE, "text/plain")
        .body(b"Not found".to_vec())
        .expect("câu trả lời 404 dựng được")
}
