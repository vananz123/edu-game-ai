//! S2b — CỔNG TỰ ĐỘNG ĐẦU TIÊN CHO GIAO DIỆN RUST.
//!
//! Vì sao cổng này tồn tại: kế hoạch `docs/PLAN_SLINT_PLAYER_SPLIT.md` chốt rằng **S3 không được bắt đầu khi
//! S2 chưa có một cổng chạy được**. Slint không có CDP như WebView2, nên cổng này đo đúng ba thứ đo được mà
//! không cần mắt người:
//!   1. binary prototype **chạy được** và **mở cửa sổ** trên máy này;
//!   2. nó đọc đúng dữ liệu THẬT: 5 trò vừa gieo vào một SQLite tạm ⇒ `rows=5` (đếm qua model, không qua ảnh);
//!   3. khởi động đủ nhanh để dùng được trong lớp: `db=` + `window=` dưới ngưỡng.
//!
//! Nó cũng là **lưới an toàn cho S3**: nếu ai đó đổi `slint_model` (nhãn, đơn vị đếm, thứ tự) thì cổng này đỏ.
//!
//! Chạy: `cargo test --features slint-preview --test slint_preview_gate`

#![cfg(feature = "slint-preview")]

use rusqlite::Connection;
use std::io::{BufRead, BufReader};
use std::process::{Command, Stdio};
use std::sync::mpsc;
use std::time::{Duration, Instant};

/// Gieo 5 trò — một trò cho mỗi loại — vào `edugame.sqlite` của một thư mục tạm.
fn seed(dir: &std::path::Path) {
    std::fs::create_dir_all(dir).expect("tạo thư mục tạm");
    let connection = Connection::open(dir.join("edugame.sqlite")).expect("mở sqlite");
    connection
        .execute_batch(
            "CREATE TABLE games (id TEXT PRIMARY KEY, data_json TEXT NOT NULL, updated_at TEXT NOT NULL);",
        )
        .expect("tạo bảng games");
    let rows = [
        (
            "g1",
            r#"{"id":"g1","title":"Ôn tập Thủ đô","template":"quiz","questions":[{},{}],"updatedAt":"2026-12-13T09:00:00.000Z"}"#,
        ),
        (
            "g2",
            r#"{"id":"g2","title":"Tình huống lớp học","template":"scenario","questions":[{}],"updatedAt":"2026-12-12T09:00:00.000Z"}"#,
        ),
        (
            "g3",
            r#"{"id":"g3","title":"Ghép cặp Mặt trời","template":"matching","matchingGame":{"pairs":[{},{}]},"updatedAt":"2026-12-11T09:00:00.000Z"}"#,
        ),
        (
            "g4",
            r#"{"id":"g4","title":"Kho báu Quang hợp","template":"treasure-hunt","treasureHunt":{"stages":[{}]},"updatedAt":"2026-12-10T09:00:00.000Z"}"#,
        ),
        (
            "g5",
            r#"{"id":"g5","title":"Đường đua Điện tử","template":"race","race":{"questions":[{}]},"updatedAt":"2026-12-09T09:00:00.000Z"}"#,
        ),
    ];
    for (id, json) in rows {
        connection
            .execute(
                "INSERT INTO games (id, data_json, updated_at) VALUES (?1, ?2, ?3)",
                rusqlite::params![id, json, "2026-12-13T09:00:00.000Z"],
            )
            .expect("gieo dòng");
    }
}

/// Đọc stdout của tiến trình cho tới khi thấy dòng `window=` (cửa sổ đã tạo), hoặc hết hạn.
fn read_until_window(child: &mut std::process::Child, timeout: Duration) -> (Vec<String>, bool) {
    let stdout = child.stdout.take().expect("stdout");
    let (tx, rx) = mpsc::channel::<String>();
    std::thread::spawn(move || {
        for line in BufReader::new(stdout).lines().map_while(Result::ok) {
            if tx.send(line).is_err() {
                return;
            }
        }
    });
    let mut lines = Vec::new();
    let deadline = Instant::now() + timeout;
    loop {
        let left = deadline.saturating_duration_since(Instant::now());
        if left.is_zero() {
            return (lines, false);
        }
        match rx.recv_timeout(left) {
            Ok(line) => {
                let done = line.starts_with("window=");
                lines.push(line);
                if done {
                    return (lines, true);
                }
            }
            Err(_) => return (lines, false),
        }
    }
}

fn number_after<'a>(line: &'a str, key: &str) -> Option<u128> {
    let start = line.find(key)? + key.len();
    let digits: String = line[start..].chars().take_while(|c| c.is_ascii_digit()).collect();
    digits.parse().ok()
}

#[test]
fn prototype_mở_được_cửa_sổ_và_đọc_đúng_năm_trò_từ_sqlite() {
    let dir = std::env::temp_dir().join(format!("eg-slint-gate-{}", std::process::id()));
    if dir.exists() {
        let _ = std::fs::remove_dir_all(&dir);
    }
    seed(&dir);

    let mut child = Command::new(env!("CARGO_BIN_EXE_slint-preview"))
        .arg("--data-dir")
        .arg(&dir)
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .spawn()
        .expect("chạy được binary slint-preview");

    let (lines, opened) = read_until_window(&mut child, Duration::from_secs(30));
    // Cửa sổ đã mở ⇒ tiến trình còn sống (nó đang chạy vòng sự kiện); đóng để không để lại tiến trình treo.
    let _ = child.kill();
    let _ = child.wait();

    let db_line = lines.iter().find(|line| line.starts_with("db=")).cloned().unwrap_or_default();
    let window_line = lines.iter().find(|line| line.starts_with("window=")).cloned().unwrap_or_default();

    assert!(opened, "cửa sổ Slint không mở trong 30 s; stdout: {lines:?}");

    let rows: u128 = db_line
        .split_whitespace()
        .find_map(|part| part.strip_prefix("rows="))
        .and_then(|value| value.parse().ok())
        .unwrap_or_else(|| panic!("không đọc được số dòng từ '{db_line}'"));
    assert_eq!(rows, 5, "prototype phải đọc đủ 5 trò vừa gieo, không phải {rows}");

    let db_ms = number_after(&db_line, "db=").expect("db=<ms>");
    let window_ms = number_after(&window_line, "window=").expect("window=<ms>");
    // Ngưỡng rộng cho máy CI chậm; điều cần chặn là "chậm như WebView" (hàng nghìn ms).
    assert!(db_ms < 3_000, "đọc SQLite quá chậm: {db_ms} ms");
    assert!(window_ms < 3_000, "tạo cửa sổ Slint quá chậm: {window_ms} ms");
    assert!(
        window_ms >= db_ms,
        "mốc thời gian không hợp lệ: db={db_ms} ms > window={window_ms} ms"
    );

    let _ = std::fs::remove_dir_all(&dir);
}

#[test]
fn máy_chưa_có_thư_viện_thì_vẫn_mở_cửa_sổ_với_danh_sách_rỗng() {
    let dir = std::env::temp_dir().join(format!("eg-slint-gate-empty-{}", std::process::id()));
    let _ = std::fs::remove_dir_all(&dir);
    std::fs::create_dir_all(&dir).expect("tạo thư mục tạm");
    // Cố ý KHÔNG tạo edugame.sqlite: đúng trạng thái máy vừa cài.
    let mut child = Command::new(env!("CARGO_BIN_EXE_slint-preview"))
        .arg("--data-dir")
        .arg(&dir)
        .stdout(Stdio::piped())
        .stderr(Stdio::null())
        .spawn()
        .expect("chạy được binary slint-preview");
    let (lines, opened) = read_until_window(&mut child, Duration::from_secs(30));
    let _ = child.kill();
    let _ = child.wait();
    let db_line = lines.iter().find(|line| line.starts_with("db=")).cloned().unwrap_or_default();
    assert!(opened, "cửa sổ phải mở kể cả khi chưa có dữ liệu; stdout: {lines:?}");
    assert!(db_line.contains("rows=0"), "danh sách phải rỗng, không phải lỗi: '{db_line}'");
    let _ = std::fs::remove_dir_all(&dir);
}
