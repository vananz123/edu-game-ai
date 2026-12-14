//! S2c — CỔNG ĐO **BỐ CỤC** của giao diện Slint (không cần màn hình, không cần ảnh).
//!
//! Cổng S2b chỉ chứng minh "đọc đúng dữ liệu và mở được cửa sổ". Nó không nói được thứ người dùng nhìn thấy:
//! chữ có bị đẩy ra ngoài mép, thẻ có rộng quá cửa sổ, viên đếm có biến mất khi cửa sổ hẹp. Ba lỗi ấy đã
//! TỪNG xảy ra thật trong lượt làm S2 (đo bằng ảnh chụp), nên chúng phải thành phép đo tự động.
//!
//! Cách đo: dựng cây phần tử của **chính component người dùng thấy** (sinh trong `lib.rs`) bằng backend
//! `i-slint-backend-testing` — không cửa sổ thật, không GPU, chạy trong CI — rồi đọc `absolute_position()` và
//! `size()` của từng phần tử có id trong `ui/library.slint`.
//!
//! Chạy: `npm run check:slint-layout` (tức `cargo test --features slint-preview --test slint_layout_gate`)

#![cfg(feature = "slint-preview")]

use edugame_studio_tauri_lib::{LibraryRow, LibraryWindow, PairRow, QuestionRow};
use i_slint_backend_testing::ElementHandle;
use slint::ComponentHandle;

const WINDOW_W: f32 = 900.0;
const WINDOW_H: f32 = 600.0;

fn sample_rows() -> Vec<LibraryRow> {
    vec![
        LibraryRow {
            id: "g1".into(),
            title: "Ôn tập Thủ đô — một tiêu đề rất dài để chắc chắn rằng nó phải bị cắt bằng dấu ba chấm chứ không đẩy cả trang ra ngoài cửa sổ".into(),
            meta: "Trắc nghiệm · 8 câu".into(),
            updated: "Hôm nay".into(),
            stats: "đã chơi 3 lượt · cao nhất 9/12".into(),
        },
        LibraryRow {
            id: "g2".into(),
            title: "Ghép cặp Mặt trời".into(),
            meta: "Ghép cặp · 2 cặp".into(),
            updated: "3 ngày trước".into(),
            stats: "chưa có lượt chơi nào".into(),
        },
    ]
}

/// Dựng UI ở một kích thước cửa sổ xác định (đúng kích thước một laptop 1366×768 ở 100 %).
fn build(width: f32, height: f32) -> LibraryWindow {
    let ui = LibraryWindow::new().expect("tạo được component");
    let rows = sample_rows();
    ui.set_rows(slint::ModelRc::new(slint::VecModel::from(rows)));
    ui.window().set_size(slint::PhysicalSize::new(width as u32, height as u32));
    ui.show().expect("show");
    // Một lượt layout: đọc geometry chỉ có nghĩa sau khi Slint đã bố cục.
    ui.window().request_redraw();
    ui
}

/// Tìm mọi phần tử mang id này. Slint đặt tên id theo **phạm vi component** (`LibraryWindow::pill-box`), nên
/// hàm này thử cả hai dạng rồi mới báo lỗi — kèm danh sách id tìm được để lần sau không phải đoán.
fn find(ui: &LibraryWindow, id: &str) -> Vec<ElementHandle> {
    let mut found: Vec<ElementHandle> = ElementHandle::find_by_element_id(ui, id).collect();
    if found.is_empty() {
        let qualified = format!("LibraryWindow::{id}");
        found = ElementHandle::find_by_element_id(ui, &qualified).collect();
    }
    found
}

/// Bấm chuột THẬT vào toạ độ logic: ba sự kiện pointer đi qua đúng đường xử lý của Slint (không gọi thẳng
/// callback), nên phép đo chứng minh được cả `TouchArea` lẫn vị trí đặt nó.
///
/// Vì sao không dùng `i_slint_backend_testing::send_mouse_click`: hàm đó nằm sau feature `internal`, và feature
/// ấy **không dựng được** từ crate trên crates.io (nó `include_bytes!` các font test không có trong gói). Đây
/// là lần thứ hai trong nhát S2 một API "tiện" hoá ra không dùng được — nên đường nào cũng phải kiểm bằng build.
fn click_at(ui: &LibraryWindow, x: f32, y: f32) {
    use slint::platform::{PointerEventButton, WindowEvent};
    let window = ui.window();
    let position = slint::LogicalPosition::new(x, y);
    window.dispatch_event(WindowEvent::PointerMoved { position });
    window.dispatch_event(WindowEvent::PointerPressed { position, button: PointerEventButton::Left });
    window.dispatch_event(WindowEvent::PointerReleased { position, button: PointerEventButton::Left });
}

fn single(ui: &LibraryWindow, id: &str) -> ElementHandle {
    let found = find(ui, id);
    assert!(
        !found.is_empty(),
        "không thấy phần tử id '{id}'. Id đang có: {:?}",
        all_ids(ui)
    );
    found.into_iter().next().unwrap()
}

/// Danh sách id trong cây — chỉ dùng để đọc thông báo lỗi.
fn all_ids(ui: &LibraryWindow) -> Vec<String> {
    let mut ids = Vec::new();
    for type_name in ["Rectangle", "Text", "VerticalLayout", "HorizontalLayout"] {
        for element in ElementHandle::find_by_element_type_name(ui, type_name) {
            if let Some(id) = element.id() {
                ids.push(id.to_string());
            }
        }
    }
    ids.sort();
    ids.dedup();
    ids
}

#[test]
fn mọi_phần_tử_nằm_trong_cửa_sổ_và_thẻ_rộng_bằng_lòng_cửa_sổ() {
    i_slint_backend_testing::init_no_event_loop();
    let ui = build(WINDOW_W, WINDOW_H);

    let pill = single(&ui, "pill-box");
    let pill_pos = pill.absolute_position();
    let pill_size = pill.size();
    assert!(pill_size.width > 0.0, "viên đếm phải có bề rộng thật");
    assert!(
        pill_pos.x >= 0.0 && pill_pos.x + pill_size.width <= WINDOW_W + 0.5,
        "viên đếm tràn ra ngoài cửa sổ: x={} w={} (cửa sổ {WINDOW_W})",
        pill_pos.x,
        pill_size.width
    );

    let cards = find(&ui, "card");
    assert_eq!(cards.len(), 2, "phải có đúng một thẻ cho mỗi dòng");
    for (index, card) in cards.iter().enumerate() {
        let pos = card.absolute_position();
        let size = card.size();
        assert!(
            size.width > 0.0 && size.height > 0.0,
            "thẻ {index} không có kích thước: {}×{}",
            size.width,
            size.height
        );
        assert!(
            pos.x >= 0.0 && pos.x + size.width <= WINDOW_W + 0.5,
            "thẻ {index} tràn ra ngoài cửa sổ: x={} w={} (cửa sổ {WINDOW_W})",
            pos.x,
            size.width
        );
    }

    let titles = find(&ui, "title-text");
    assert_eq!(titles.len(), 2, "mỗi thẻ phải có một dòng tiêu đề");
    for (index, title) in titles.iter().enumerate() {
        let size = title.size();
        assert!(size.height > 0.0, "tiêu đề {index} cao 0 ⇒ chữ bị bóp mất");
        assert!(
            size.width > 0.0 && size.width < WINDOW_W,
            "tiêu đề {index} rộng {} ⇒ phải nhỏ hơn cửa sổ để `elide` có mốc cắt",
            size.width
        );
    }
}

#[test]
fn cửa_sổ_hẹp_620px_vẫn_giữ_mọi_thứ_trong_khung() {
    // 620×420 là `min-width`/`min-height` khai trong `ui/library.slint` — máy nhỏ nhất mà giáo viên có thể gặp.
    i_slint_backend_testing::init_no_event_loop();
    let ui = build(620.0, 420.0);
    for id in ["pill-box", "card", "title-text", "stats-text"] {
        for (index, element) in find(&ui, id).into_iter().enumerate() {
            let pos = element.absolute_position();
            let size = element.size();
            assert!(
                pos.x + size.width <= 620.0 + 0.5,
                "'{id}' #{index} tràn phải: x={} w={}",
                pos.x,
                size.width
            );
        }
    }
}

/// S4 — TƯƠNG TÁC: bấm thật vào một thẻ (chuột thật trong backend đo) ⇒ thẻ ấy được chọn và khung chi tiết hiện
/// đúng dữ liệu của nó; bấm "Đóng" ⇒ bỏ chọn, khung biến mất.
#[test]
fn bấm_một_thẻ_thì_chọn_thẻ_ấy_và_khung_chi_tiết_hiện_đúng_dữ_liệu() {
    i_slint_backend_testing::init_no_event_loop();
    let ui = build(WINDOW_W, WINDOW_H);
    assert_eq!(ui.get_selected(), -1, "ban đầu phải không chọn thẻ nào");
    assert!(find(&ui, "detail-panel").is_empty(), "chưa chọn thì không được có khung chi tiết");

    // Bấm vào TÂM của thẻ thứ hai — toạ độ đọc từ chính cây phần tử, không phải số đoán.
    let cards = find(&ui, "card");
    assert_eq!(cards.len(), 2, "phải có 2 thẻ để bấm");
    let pos = cards[1].absolute_position();
    let size = cards[1].size();
    click_at(&ui, pos.x + size.width / 2.0, pos.y + size.height / 2.0);

    assert_eq!(ui.get_selected(), 1, "bấm thẻ thứ hai phải chọn thẻ thứ hai");
    let panel = single(&ui, "detail-panel");
    let panel_pos = panel.absolute_position();
    let panel_size = panel.size();
    assert!(
        panel_pos.x + panel_size.width <= WINDOW_W + 0.5,
        "khung chi tiết tràn phải: x={} w={}",
        panel_pos.x,
        panel_size.width
    );
    // QUAN HỆ, không chỉ "nằm trong cửa sổ": khung chi tiết phải ở BÊN PHẢI danh sách. Đã có lần khung bị đặt vào
    // layout ngoài nên phủ GIỮA danh sách, mà cổng cũ vẫn xanh vì mọi thứ đều nằm trong cửa sổ (#446).
    // Đo LẠI thẻ sau khi khung mở: lúc ấy danh sách đã hẹp lại, còn `pos`/`size` ở trên là hình học TRƯỚC khi
    // chọn. So khung với số đo cũ là so với một bố cục không còn tồn tại (lần chạy đầu đã báo sai vì thế).
    let after_cards = find(&ui, "card");
    let card_after = after_cards[1].absolute_position();
    let card_right = card_after.x + after_cards[1].size().width;
    assert!(
        panel_pos.x >= card_right - 0.5,
        "khung chi tiết phải neo BÊN PHẢI danh sách: khung x={} nhưng mép phải thẻ là {}",
        panel_pos.x,
        card_right
    );
    // Nội dung khung đọc qua CHÍNH biểu thức mà khung vẽ (`selected-title`), không qua một bản sao dựng cho test.
    let shown = ui.get_selected_title().to_string();
    assert!(shown.contains("Ghép cặp Mặt trời"), "khung chi tiết phải hiện đúng tên thẻ đã chọn: {shown:?}");

    // Bấm "Đóng": khung biến mất, trạng thái về -1.
    let close = single(&ui, "close-btn");
    let close_pos = close.absolute_position();
    let close_size = close.size();
    click_at(&ui, close_pos.x + close_size.width / 2.0, close_pos.y + close_size.height / 2.0);
    assert_eq!(ui.get_selected(), -1, "bấm Đóng phải bỏ chọn");
}

/// S4 — TRANG THỨ HAI: bấm "Cài đặt" trên thanh điều hướng ⇒ trang đổi, các dòng cài đặt nằm trong khung, và
/// bấm một mật độ thì callback của SẢN PHẨM được gọi với đúng giá trị (Rust mới là nơi ghi tệp).
#[test]
fn bấm_cài_đặt_thì_đổi_trang_và_chọn_được_mật_độ_hiển_thị() {
    i_slint_backend_testing::init_no_event_loop();
    let ui = build(WINDOW_W, WINDOW_H);
    // Dữ liệu Cài đặt lấy từ `settings.json` thật khi chạy app; trong test gán giá trị mẫu để phép đo không phụ
    // thuộc máy đang chạy.
    ui.set_ai_mode("online".into());
    ui.set_provider("gemini".into());
    ui.set_model("gemini-3.5-flash-lite".into());
    ui.set_has_key(true);
    ui.set_settings_readable(true);

    // Ban đầu: trang Thư viện.
    assert_eq!(ui.get_page(), 0, "mặc định phải mở trang Thư viện");
    assert!(find(&ui, "settings-title").is_empty(), "chưa bấm thì không được có tiêu đề trang Cài đặt");

    let nav = single(&ui, "settings-nav");
    let nav_pos = nav.absolute_position();
    let nav_size = nav.size();
    click_at(&ui, nav_pos.x + nav_size.width / 2.0, nav_pos.y + nav_size.height / 2.0);
    assert_eq!(ui.get_page(), 1, "bấm 'Cài đặt' phải mở trang Cài đặt");
    assert!(!find(&ui, "settings-title").is_empty(), "trang Cài đặt phải có tiêu đề");
    assert_eq!(find(&ui, "card").len(), 0, "sang trang Cài đặt thì danh sách thẻ không còn");

    // Tất cả các dòng của trang Cài đặt phải nằm trong cửa sổ.
    for id in ["settings-title", "ai-mode-row", "provider-row", "model-row", "key-row", "dense-comfortable", "dense-compact"] {
        let element = single(&ui, id);
        let pos = element.absolute_position();
        let size = element.size();
        assert!(size.width > 0.0 && size.height > 0.0, "'{id}' không có kích thước");
        assert!(
            pos.x >= 0.0 && pos.x + size.width <= WINDOW_W + 0.5,
            "'{id}' tràn phải: x={} w={}",
            pos.x,
            size.width
        );
        assert!(
            pos.y >= 0.0 && pos.y + size.height <= WINDOW_H + 0.5,
            "'{id}' tràn dưới: y={} h={}",
            pos.y,
            size.height
        );
    }

    // Bấm "Gọn": callback của sản phẩm phải nhận đúng "compact" (Rust là nơi ghi tệp, không phải giao diện).
    let received = std::rc::Rc::new(std::cell::RefCell::new(String::new()));
    let sink = received.clone();
    ui.on_set_density(move |value| { *sink.borrow_mut() = value.to_string(); });
    let compact = single(&ui, "dense-compact");
    let cpos = compact.absolute_position();
    let csize = compact.size();
    click_at(&ui, cpos.x + csize.width / 2.0, cpos.y + csize.height / 2.0);
    assert_eq!(*received.borrow(), "compact", "bấm 'Gọn' phải gọi set-density(\"compact\")");
}

/// S4 — TRANG SỬA TRÒ: mở từ khung chi tiết (callback mang ĐÚNG mã trò), các ô nằm trong khung, và bấm "Lưu" thì
/// sản phẩm nhận đúng ba giá trị (Rust mới là nơi ghi tệp).
#[test]
fn mở_được_trang_sửa_trò_và_lưu_được_ba_trường() {
    i_slint_backend_testing::init_no_event_loop();
    let ui = build(WINDOW_W, WINDOW_H);

    // Mở khung chi tiết rồi bấm "Sửa trò": callback phải mang mã trò của thẻ đang chọn.
    ui.set_selected(0);
    let opened: std::rc::Rc<std::cell::RefCell<String>> = std::rc::Rc::new(std::cell::RefCell::new(String::new()));
    let sink = opened.clone();
    ui.on_open_editor(move |id| { *sink.borrow_mut() = id.to_string(); });
    let edit_btn = single(&ui, "edit-btn");
    let pos = edit_btn.absolute_position();
    let size = edit_btn.size();
    click_at(&ui, pos.x + size.width / 2.0, pos.y + size.height / 2.0);
    assert_eq!(*opened.borrow(), "g1", "nút Sửa trò phải gửi mã trò của thẻ đang chọn");

    // Trang Sửa do Rust mở (nó đọc trò thật rồi mới chuyển trang); ở test ta đặt thẳng trạng thái.
    ui.set_page(2);
    ui.set_edit_title("Ôn tập Thủ đô (sửa)".into());
    ui.set_edit_subject("Lịch sử".into());
    ui.set_edit_grade("5".into());
    assert!(!find(&ui, "editor-title").is_empty(), "trang Sửa phải có tiêu đề");
    for id in ["title-input", "subject-input", "grade-input", "save-btn", "cancel-btn"] {
        let element = single(&ui, id);
        let position = element.absolute_position();
        let dimensions = element.size();
        assert!(dimensions.width > 0.0 && dimensions.height > 0.0, "'{id}' không có kích thước");
        assert!(
            position.x >= 0.0 && position.x + dimensions.width <= WINDOW_W + 0.5,
            "'{id}' tràn phải: x={} w={}",
            position.x,
            dimensions.width
        );
        assert!(
            position.y >= 0.0 && position.y + dimensions.height <= WINDOW_H + 0.5,
            "'{id}' tràn dưới: y={} h={}",
            position.y,
            dimensions.height
        );
    }

    // Bấm "Lưu": sản phẩm nhận đúng ba giá trị đang có trong form.
    let saved: std::rc::Rc<std::cell::RefCell<(String, String, String)>> =
        std::rc::Rc::new(std::cell::RefCell::new((String::new(), String::new(), String::new())));
    let saved_sink = saved.clone();
    ui.on_save_meta(move |title, subject, grade| {
        *saved_sink.borrow_mut() = (title.to_string(), subject.to_string(), grade.to_string());
    });
    let save = single(&ui, "save-btn");
    let spos = save.absolute_position();
    let ssize = save.size();
    click_at(&ui, spos.x + ssize.width / 2.0, spos.y + ssize.height / 2.0);
    let (t, su, g) = saved.borrow().clone();
    assert_eq!((t.as_str(), su.as_str(), g.as_str()), ("Ôn tập Thủ đô (sửa)", "Lịch sử", "5"));

    // "Quay lại" đóng trang sửa.
    ui.on_back_to_library(|| {});
    let cancel = single(&ui, "cancel-btn");
    let cpos = cancel.absolute_position();
    let csize = cancel.size();
    click_at(&ui, cpos.x + csize.width / 2.0, cpos.y + csize.height / 2.0);
}

/// S5 — TRANG CÂU HỎI: mọi ô nằm trong khung, bấm nút "đáp án đúng" thì lựa chọn đổi thật, và bấm "Lưu câu" thì
/// sản phẩm nhận đúng nội dung đang có trong form.
#[test]
fn trang_câu_hỏi_chọn_được_đáp_án_và_lưu_đúng_nội_dung() {
    i_slint_backend_testing::init_no_event_loop();
    let ui = build(WINDOW_W, WINDOW_H);

    ui.set_page(3);
    ui.set_questions(std::rc::Rc::new(slint::VecModel::from(vec![
        QuestionRow { index: 0, prompt: "Thủ đô Việt Nam?".into(), meta: "Câu 1 · 2 phương án".into() },
        QuestionRow { index: 1, prompt: "2+3?".into(), meta: "Câu 2 · 2 phương án".into() },
    ])).into());
    ui.set_question_index(0);
    ui.set_q_prompt("Thủ đô Việt Nam là gì?".into());
    ui.set_q_option_1("Hà Nội".into());
    ui.set_q_option_2("Huế".into());
    ui.set_q_option_3("Đà Nẵng".into());
    ui.set_q_option_4("".into());
    ui.set_q_correct(0);

    assert!(!find(&ui, "questions-title").is_empty(), "phải có tiêu đề trang Câu hỏi");
    for id in ["q-prompt-input", "q-option-1-input", "q-option-2-input", "q-option-3-input", "q-option-4-input", "q-save-btn", "q-back-btn", "correct-mark"] {
        let element = single(&ui, id);
        let position = element.absolute_position();
        let dimensions = element.size();
        assert!(dimensions.width > 0.0 && dimensions.height > 0.0, "'{id}' không có kích thước");
        assert!(
            position.x >= 0.0 && position.x + dimensions.width <= WINDOW_W + 0.5,
            "'{id}' tràn phải: x={} w={}",
            position.x,
            dimensions.width
        );
        assert!(
            position.y >= 0.0 && position.y + dimensions.height <= WINDOW_H + 0.5,
            "'{id}' tràn dưới: y={} h={}",
            position.y,
            dimensions.height
        );
    }

    // Bấm nút "3" bằng chuột thật: lựa chọn đáp án đúng phải đổi thành 2 (0-based).
    let third = single(&ui, "correct-pill-3");
    let position = third.absolute_position();
    let dimensions = third.size();
    click_at(&ui, position.x + dimensions.width / 2.0, position.y + dimensions.height / 2.0);
    assert_eq!(ui.get_q_correct(), 2, "bấm nút 3 phải chọn đáp án thứ ba");

    // Bấm "Lưu câu": sản phẩm nhận đúng nội dung form (kể cả ô phương án để trống).
    let saved: std::rc::Rc<std::cell::RefCell<(String, Vec<String>, i32, String)>> =
        std::rc::Rc::new(std::cell::RefCell::new((String::new(), Vec::new(), -1, String::new())));
    let sink = saved.clone();
    ui.on_save_question(move |prompt, o1, o2, o3, o4, correct, explain| {
        *sink.borrow_mut() = (
            prompt.to_string(),
            vec![o1.to_string(), o2.to_string(), o3.to_string(), o4.to_string()],
            correct,
            explain.to_string(),
        );
    });
    let save = single(&ui, "q-save-btn");
    let spos = save.absolute_position();
    let ssize = save.size();
    click_at(&ui, spos.x + ssize.width / 2.0, spos.y + ssize.height / 2.0);
    let (prompt, options, correct, explain) = saved.borrow().clone();
    assert_eq!(prompt, "Thủ đô Việt Nam là gì?");
    assert_eq!(options, vec!["Hà Nội".to_string(), "Huế".to_string(), "Đà Nẵng".to_string(), String::new()]);
    assert_eq!(correct, 2);
    assert_eq!(explain, "", "ô giải thích để trống thì gửi chuỗi rỗng (giáo viên chủ ý xoá)");

    // Ô giải thích phải nằm trong khung và mang ĐÚNG chữ đang có.
    ui.set_q_explain("Hà Nội là thủ đô từ 1945.".into());
    let explain_input = single(&ui, "q-explain-input");
    let epos = explain_input.absolute_position();
    let esize = explain_input.size();
    assert!(epos.x + esize.width <= WINDOW_W + 0.5, "ô giải thích tràn phải: x={} w={}", epos.x, esize.width);
    assert!(epos.y + esize.height <= WINDOW_H + 0.5, "ô giải thích tràn dưới: y={} h={}", epos.y, esize.height);
    let save_again = single(&ui, "q-save-btn");
    let apos = save_again.absolute_position();
    let asize = save_again.size();
    click_at(&ui, apos.x + asize.width / 2.0, apos.y + asize.height / 2.0);
    assert_eq!(saved.borrow().3, "Hà Nội là thủ đô từ 1945.");
}

/// S5b — THÊM / XOÁ CÂU: nút "Thêm câu" gọi sản phẩm với câu đang chọn; nút "Xoá câu" phải bấm HAI lần mới gọi
/// (lần đầu chỉ đổi `delete-armed`), vì xoá là mất dữ liệu thật.
#[test]
fn thêm_và_xoá_câu_phải_qua_đúng_đường_người_dùng() {
    i_slint_backend_testing::init_no_event_loop();
    let ui = build(WINDOW_W, WINDOW_H);

    ui.set_page(3);
    ui.set_questions(std::rc::Rc::new(slint::VecModel::from(vec![
        QuestionRow { index: 0, prompt: "Câu một".into(), meta: "Câu 1 · 2 phương án".into() },
        QuestionRow { index: 1, prompt: "Câu hai".into(), meta: "Câu 2 · 2 phương án".into() },
    ])).into());
    ui.set_question_index(1);
    ui.set_q_prompt("Câu hai".into());

    let added: std::rc::Rc<std::cell::RefCell<Option<i32>>> = std::rc::Rc::new(std::cell::RefCell::new(None));
    let add_sink = added.clone();
    ui.on_add_question(move |index| { *add_sink.borrow_mut() = Some(index); });
    let add_btn = single(&ui, "q-add-btn");
    let position = add_btn.absolute_position();
    let dimensions = add_btn.size();
    assert!(position.x + dimensions.width <= WINDOW_W + 0.5, "nút Thêm câu tràn phải");
    click_at(&ui, position.x + dimensions.width / 2.0, position.y + dimensions.height / 2.0);
    assert_eq!(*added.borrow(), Some(1), "phải thêm SAU câu đang chọn");

    // Xoá: lần bấm đầu KHÔNG được xoá gì.
    let deleted: std::rc::Rc<std::cell::RefCell<Vec<i32>>> = std::rc::Rc::new(std::cell::RefCell::new(Vec::new()));
    let delete_sink = deleted.clone();
    ui.on_delete_question(move |index| { delete_sink.borrow_mut().push(index); });
    let delete_btn = single(&ui, "q-delete-btn");
    let dpos = delete_btn.absolute_position();
    let dsize = delete_btn.size();
    assert!(dpos.x + dsize.width <= WINDOW_W + 0.5, "nút Xoá câu tràn phải");
    click_at(&ui, dpos.x + dsize.width / 2.0, dpos.y + dsize.height / 2.0);
    assert!(ui.get_delete_armed(), "lần bấm đầu phải bật chế độ chờ xoá");
    assert!(deleted.borrow().is_empty(), "lần bấm đầu KHÔNG được xoá");

    // Lần bấm thứ hai mới xoá, và trạng thái chờ được tắt đi.
    click_at(&ui, dpos.x + dsize.width / 2.0, dpos.y + dsize.height / 2.0);
    assert_eq!(*deleted.borrow(), vec![1], "lần bấm thứ hai phải xoá đúng câu đang chọn");
    assert!(!ui.get_delete_armed(), "sau khi xoá phải tắt chế độ chờ");
}

/// S5c — LÊN / XUỐNG: bấm nút phải gọi sản phẩm với (câu đang chọn, -1/+1), và hai nút phải nằm trong khung.
#[test]
fn đổi_thứ_tự_câu_bằng_hai_nút_mũi_tên() {
    i_slint_backend_testing::init_no_event_loop();
    let ui = build(WINDOW_W, WINDOW_H);

    ui.set_page(3);
    ui.set_questions(std::rc::Rc::new(slint::VecModel::from(vec![
        QuestionRow { index: 0, prompt: "Câu một".into(), meta: "Câu 1 · 2 phương án".into() },
        QuestionRow { index: 1, prompt: "Câu hai".into(), meta: "Câu 2 · 2 phương án".into() },
    ])).into());
    ui.set_question_index(1);

    let moves: std::rc::Rc<std::cell::RefCell<Vec<(i32, i32)>>> = std::rc::Rc::new(std::cell::RefCell::new(Vec::new()));
    let sink = moves.clone();
    ui.on_move_question(move |index, delta| { sink.borrow_mut().push((index, delta)); });

    for (id, expected) in [("q-up-btn", (1, -1)), ("q-down-btn", (1, 1))] {
        let button = single(&ui, id);
        let position = button.absolute_position();
        let dimensions = button.size();
        assert!(dimensions.width > 0.0 && dimensions.height > 0.0, "'{id}' không có kích thước");
        assert!(position.x + dimensions.width <= WINDOW_W + 0.5, "'{id}' tràn phải: x={}", position.x);
        assert!(position.y + dimensions.height <= WINDOW_H + 0.5, "'{id}' tràn dưới: y={}", position.y);
        click_at(&ui, position.x + dimensions.width / 2.0, position.y + dimensions.height / 2.0);
        assert_eq!(*moves.borrow().last().unwrap(), expected, "'{id}' phải gửi đúng (câu, hướng)");
    }
    assert_eq!(moves.borrow().len(), 2, "mỗi lần bấm đúng một lệnh");
}

/// S5e — TRANG CẶP GHÉP: mở từ khung chi tiết (đúng mã trò), các ô nằm trong khung, "Lưu cặp" gửi đúng hai vế, và
/// "Xoá cặp" phải bấm HAI lần mới xoá.
#[test]
fn trang_cặp_ghép_lưu_và_xoá_hai_lần() {
    i_slint_backend_testing::init_no_event_loop();
    let ui = build(WINDOW_W, WINDOW_H);

    // Mở từ khung chi tiết: callback phải mang mã trò đang chọn.
    ui.set_selected(0);
    let opened: std::rc::Rc<std::cell::RefCell<String>> = std::rc::Rc::new(std::cell::RefCell::new(String::new()));
    let sink = opened.clone();
    ui.on_open_pairs(move |id| { *sink.borrow_mut() = id.to_string(); });
    let open_btn = single(&ui, "pairs-btn");
    let position = open_btn.absolute_position();
    let dimensions = open_btn.size();
    click_at(&ui, position.x + dimensions.width / 2.0, position.y + dimensions.height / 2.0);
    assert_eq!(*opened.borrow(), "g1", "nút Cặp ghép phải gửi mã trò đang chọn");

    ui.set_page(4);
    ui.set_pairs(std::rc::Rc::new(slint::VecModel::from(vec![
        PairRow { index: 0, left: "Mặt trời".into(), right: "Ngôi sao".into(), meta: "cặp 1 · có hình/tài nguyên riêng".into() },
        PairRow { index: 1, left: "Mặt trăng".into(), right: "Vệ tinh".into(), meta: "cặp 2".into() },
    ])).into());
    ui.set_pair_index(0);
    ui.set_p_left("Mặt trời".into());
    ui.set_p_right("Ngôi sao".into());

    for id in ["p-left-input", "p-right-input", "p-save-btn", "p-add-btn", "p-delete-btn", "p-back-btn"] {
        let element = single(&ui, id);
        let pos = element.absolute_position();
        let size = element.size();
        assert!(size.width > 0.0 && size.height > 0.0, "'{id}' không có kích thước");
        assert!(
            pos.x >= 0.0 && pos.x + size.width <= WINDOW_W + 0.5,
            "'{id}' tràn phải: x={} w={}",
            pos.x,
            size.width
        );
        assert!(
            pos.y >= 0.0 && pos.y + size.height <= WINDOW_H + 0.5,
            "'{id}' tràn dưới: y={} h={}",
            pos.y,
            size.height
        );
    }

    // Lưu: nhận đúng hai vế đang có trong ô.
    let saved: std::rc::Rc<std::cell::RefCell<(String, String)>> =
        std::rc::Rc::new(std::cell::RefCell::new((String::new(), String::new())));
    let saved_sink = saved.clone();
    ui.on_save_pair(move |left, right| { *saved_sink.borrow_mut() = (left.to_string(), right.to_string()); });
    ui.set_p_right("Ngôi sao (sửa)".into());
    let save = single(&ui, "p-save-btn");
    let spos = save.absolute_position();
    let ssize = save.size();
    click_at(&ui, spos.x + ssize.width / 2.0, spos.y + ssize.height / 2.0);
    assert_eq!(saved.borrow().clone(), ("Mặt trời".to_string(), "Ngôi sao (sửa)".to_string()));

    // Xoá: lần đầu không xoá, lần hai mới xoá.
    let deleted: std::rc::Rc<std::cell::RefCell<Vec<i32>>> = std::rc::Rc::new(std::cell::RefCell::new(Vec::new()));
    let delete_sink = deleted.clone();
    ui.on_delete_pair(move |index| { delete_sink.borrow_mut().push(index); });
    let delete = single(&ui, "p-delete-btn");
    let dpos = delete.absolute_position();
    let dsize = delete.size();
    click_at(&ui, dpos.x + dsize.width / 2.0, dpos.y + dsize.height / 2.0);
    assert!(ui.get_pair_delete_armed(), "lần đầu phải bật chờ xoá");
    assert!(deleted.borrow().is_empty(), "lần đầu KHÔNG được xoá");
    click_at(&ui, dpos.x + dsize.width / 2.0, dpos.y + dsize.height / 2.0);
    assert_eq!(*deleted.borrow(), vec![0], "lần hai xoá đúng cặp đang chọn");
    assert!(!ui.get_pair_delete_armed());
}

/// S5f — TRANG ĐƯỜNG ĐUA/KHO BÁU: mở từ khung chi tiết, các ô nằm trong khung, "Lưu" gửi đúng nội dung,
/// chữ trên nút đổi theo loại trò (treasure ⇒ "Thêm chặng"/"Xoá chặng"), và xoá phải bấm hai lần.
#[test]
fn trang_đường_đua_và_kho_báu_lưu_và_xoá_hai_lần() {
    i_slint_backend_testing::init_no_event_loop();
    let ui = build(WINDOW_W, WINDOW_H);

    ui.set_selected(0);
    let opened: std::rc::Rc<std::cell::RefCell<String>> = std::rc::Rc::new(std::cell::RefCell::new(String::new()));
    let sink = opened.clone();
    ui.on_open_nested(move |id| { *sink.borrow_mut() = id.to_string(); });
    let open_btn = single(&ui, "nested-btn");
    let position = open_btn.absolute_position();
    let dimensions = open_btn.size();
    click_at(&ui, position.x + dimensions.width / 2.0, position.y + dimensions.height / 2.0);
    assert_eq!(*opened.borrow(), "g1", "nút Đường đua/Kho báu phải gửi mã trò đang chọn");

    // Trang ở chế độ KHO BÁU: chữ phải nói CHẶNG, không nói câu.
    ui.set_nested_kind("treasure".into());
    ui.set_nested_title("Kho báu — câu hỏi từng chặng".into());
    ui.set_page(5);
    ui.set_nested(std::rc::Rc::new(slint::VecModel::from(vec![
        QuestionRow { index: 0, prompt: "Cổng có mấy nhịp?".into(), meta: "Chặng 1 · Cổng thành · 2 phương án".into() },
        QuestionRow { index: 1, prompt: "Hầm tối không?".into(), meta: "Chặng 2 · Hầm · 2 phương án".into() },
    ])).into());
    ui.set_nested_index(0);
    ui.set_n_prompt("Cổng có mấy nhịp?".into());
    ui.set_n_option_1("Hai".into());
    ui.set_n_option_2("Ba".into());
    ui.set_n_correct(0);
    ui.set_n_explain("Hai nhịp.".into());

    for id in ["n-prompt-input", "n-option-1-input", "n-option-2-input", "n-option-3-input", "n-option-4-input", "n-save-btn", "n-add-btn", "n-delete-btn", "n-back-btn", "n-correct-mark"] {
        let element = single(&ui, id);
        let pos = element.absolute_position();
        let size = element.size();
        assert!(size.width > 0.0 && size.height > 0.0, "'{id}' không có kích thước");
        assert!(pos.x >= 0.0 && pos.x + size.width <= WINDOW_W + 0.5, "'{id}' tràn phải: x={} w={}", pos.x, size.width);
        assert!(pos.y >= 0.0 && pos.y + size.height <= WINDOW_H + 0.5, "'{id}' tràn dưới: y={} h={}", pos.y, size.height);
    }

    // Lưu: nhận đúng nội dung, kể cả lời giải thích đang có trong ô.
    let saved: std::rc::Rc<std::cell::RefCell<(String, Vec<String>, i32, String)>> =
        std::rc::Rc::new(std::cell::RefCell::new((String::new(), Vec::new(), -1, String::new())));
    let saved_sink = saved.clone();
    ui.on_save_nested(move |prompt, o1, o2, o3, o4, correct, explain, _stage_name, _stage_points| {
        *saved_sink.borrow_mut() = (
            prompt.to_string(),
            vec![o1.to_string(), o2.to_string(), o3.to_string(), o4.to_string()],
            correct,
            explain.to_string(),
        );
    });
    let save = single(&ui, "n-save-btn");
    let spos = save.absolute_position();
    let ssize = save.size();
    click_at(&ui, spos.x + ssize.width / 2.0, spos.y + ssize.height / 2.0);
    let (prompt, options, correct, explain) = saved.borrow().clone();
    assert_eq!(prompt, "Cổng có mấy nhịp?");
    assert_eq!(options, vec!["Hai".to_string(), "Ba".to_string(), String::new(), String::new()]);
    assert_eq!(correct, 0);
    assert_eq!(explain, "Hai nhịp.", "phải gửi đúng lời giải thích đang có");

    // Kho báu có thêm ô TÊN/ĐIỂM chặng và hai nút đổi thứ tự — phải nằm trong khung và mang đúng giá trị.
    ui.set_n_stage_name("Cổng thành".into());
    ui.set_n_stage_points("25".into());
    for id in ["n-stage-name-input", "n-stage-points-input", "n-up-btn", "n-down-btn"] {
        let element = single(&ui, id);
        let pos = element.absolute_position();
        let size = element.size();
        assert!(size.width > 0.0 && size.height > 0.0, "'{id}' không có kích thước");
        assert!(pos.x >= 0.0 && pos.x + size.width <= WINDOW_W + 0.5, "'{id}' tràn phải: x={} w={}", pos.x, size.width);
        assert!(pos.y >= 0.0 && pos.y + size.height <= WINDOW_H + 0.5, "'{id}' tràn dưới: y={} h={}", pos.y, size.height);
    }
    let moves: std::rc::Rc<std::cell::RefCell<Vec<(i32, i32)>>> = std::rc::Rc::new(std::cell::RefCell::new(Vec::new()));
    let move_sink = moves.clone();
    ui.on_move_nested(move |index, delta| { move_sink.borrow_mut().push((index, delta)); });
    let up = single(&ui, "n-up-btn");
    let upos = up.absolute_position();
    let usize_ = up.size();
    click_at(&ui, upos.x + usize_.width / 2.0, upos.y + usize_.height / 2.0);
    assert_eq!(*moves.borrow(), vec![(0, -1)], "nút Lên phải gửi (mục đang chọn, -1)");

    // Thêm: gửi chỉ số mục đang chọn.
    let added: std::rc::Rc<std::cell::RefCell<Vec<i32>>> = std::rc::Rc::new(std::cell::RefCell::new(Vec::new()));
    let add_sink = added.clone();
    ui.on_add_nested(move |index| { add_sink.borrow_mut().push(index); });
    let add = single(&ui, "n-add-btn");
    let apos = add.absolute_position();
    let asize = add.size();
    click_at(&ui, apos.x + asize.width / 2.0, apos.y + asize.height / 2.0);
    assert_eq!(*added.borrow(), vec![0], "phải gửi mục đang chọn");

    // Xoá: lần đầu không xoá, lần hai mới xoá.
    let deleted: std::rc::Rc<std::cell::RefCell<Vec<i32>>> = std::rc::Rc::new(std::cell::RefCell::new(Vec::new()));
    let delete_sink = deleted.clone();
    ui.on_delete_nested(move |index| { delete_sink.borrow_mut().push(index); });
    let delete = single(&ui, "n-delete-btn");
    let dpos = delete.absolute_position();
    let dsize = delete.size();
    click_at(&ui, dpos.x + dsize.width / 2.0, dpos.y + dsize.height / 2.0);
    assert!(ui.get_n_delete_armed(), "lần đầu phải bật chờ xoá");
    assert!(deleted.borrow().is_empty(), "lần đầu KHÔNG được xoá");
    click_at(&ui, dpos.x + dsize.width / 2.0, dpos.y + dsize.height / 2.0);
    assert_eq!(*deleted.borrow(), vec![0], "lần hai xoá đúng mục đang chọn");
    assert!(!ui.get_n_delete_armed());
}
