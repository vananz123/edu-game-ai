//! S3 — CỔNG CHỨNG MINH: dịch vụ thư viện gọi được **không cần WebView**.
//!
//! Tiêu chí dừng của S3 trong `docs/PLAN_SLINT_PLAYER_SPLIT.md`: `LibraryService` gọi được mà không có WebView.
//! Cổng này chạy binary `edugame-cli` (không Tauri, không Slint, không cửa sổ) trên một `edugame.sqlite` tạm và
//! đòi **đúng dữ liệu đã gieo** — kể cả mã trò, thứ mọi thao tác sau đó cần.
//!
//! Chạy: `cargo test --test cli_library_gate` (không cần feature nào).

use rusqlite::Connection;
use std::process::Command;

fn seed(dir: &std::path::Path) {
    std::fs::create_dir_all(dir).expect("tạo thư mục tạm");
    let connection = Connection::open(dir.join("edugame.sqlite")).expect("mở sqlite");
    connection
        .execute_batch("CREATE TABLE games (id TEXT PRIMARY KEY, data_json TEXT NOT NULL, updated_at TEXT NOT NULL);")
        .expect("tạo bảng games");
    let rows = [
        ("g1", r#"{"id":"g1","title":"Ôn tập Thủ đô","template":"quiz","questions":[{},{}]}"#, "2026-12-13T09:00:00.000Z"),
        ("g2", r#"{"id":"g2","title":"Ghép cặp Mặt trời","template":"matching","matchingGame":{"pairs":[{},{}]}}"#, "2026-12-12T09:00:00.000Z"),
    ];
    for (id, json, updated) in rows {
        connection
            .execute(
                "INSERT INTO games (id, data_json, updated_at) VALUES (?1, ?2, ?3)",
                rusqlite::params![id, json, updated],
            )
            .expect("gieo dòng");
    }
}

#[test]
fn cli_in_đúng_danh_sách_mà_không_cần_webview() {
    let dir = std::env::temp_dir().join(format!("eg-cli-gate-{}", std::process::id()));
    let _ = std::fs::remove_dir_all(&dir);
    seed(&dir);

    let output = Command::new(env!("CARGO_BIN_EXE_edugame-cli"))
        .arg("library")
        .arg("list")
        .arg("--data-dir")
        .arg(&dir)
        .output()
        .expect("chạy được edugame-cli");
    assert!(output.status.success(), "edugame-cli lỗi: {}", String::from_utf8_lossy(&output.stderr));

    let text = String::from_utf8(output.stdout).expect("stdout UTF-8");
    let lines: Vec<&str> = text.lines().collect();
    assert_eq!(lines.len(), 2, "phải in đúng 2 dòng, nhận được: {text:?}");
    // Cột: id \t title \t meta \t updated — có MÃ TRÒ, vì thao tác tiếp theo (mở/sửa/xoá) cần nó.
    assert!(lines[0].starts_with("g1\t"), "dòng đầu phải bắt đầu bằng mã trò: {:?}", lines[0]);
    assert!(lines[0].contains("Trắc nghiệm · 2 câu"), "meta sai: {:?}", lines[0]);
    assert!(lines[1].contains("Ghép cặp · 2 cặp"), "ghép cặp phải đếm CẶP: {:?}", lines[1]);

    let _ = std::fs::remove_dir_all(&dir);
}

#[test]
fn cli_báo_lỗi_rõ_ràng_khi_chưa_có_thư_viện() {
    let dir = std::env::temp_dir().join(format!("eg-cli-gate-empty-{}", std::process::id()));
    let _ = std::fs::remove_dir_all(&dir);
    std::fs::create_dir_all(&dir).expect("tạo thư mục tạm");
    let output = Command::new(env!("CARGO_BIN_EXE_edugame-cli"))
        .arg("library")
        .arg("list")
        .arg("--data-dir")
        .arg(&dir)
        .output()
        .expect("chạy được edugame-cli");
    assert_eq!(output.status.code(), Some(1), "máy chưa có dữ liệu phải thoát mã 1, không phải 0");
    let stderr = String::from_utf8_lossy(&output.stderr);
    assert!(stderr.contains("chưa có cơ sở dữ liệu"), "thông báo phải đọc được: {stderr}");
    let _ = std::fs::remove_dir_all(&dir);
}
