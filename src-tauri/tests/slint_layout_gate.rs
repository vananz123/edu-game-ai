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

use edugame_studio_tauri_lib::{LibraryRow, LibraryWindow};
use i_slint_backend_testing::ElementHandle;
use slint::ComponentHandle;

const WINDOW_W: f32 = 900.0;
const WINDOW_H: f32 = 600.0;

fn sample_rows() -> Vec<LibraryRow> {
    vec![
        LibraryRow {
            title: "Ôn tập Thủ đô — một tiêu đề rất dài để chắc chắn rằng nó phải bị cắt bằng dấu ba chấm chứ không đẩy cả trang ra ngoài cửa sổ".into(),
            meta: "Trắc nghiệm · 8 câu".into(),
            updated: "Hôm nay".into(),
            stats: "đã chơi 3 lượt · cao nhất 9/12".into(),
        },
        LibraryRow {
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
