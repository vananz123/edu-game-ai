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
        // Bảng games đúng hình dạng thật (đủ cột để `games set-meta` cập nhật được cả cột tiêu đề).
        .execute_batch(
            "CREATE TABLE games (id TEXT PRIMARY KEY, title TEXT, subject TEXT, grade TEXT, topic TEXT,
               template TEXT, created_at TEXT, updated_at TEXT, data_json TEXT NOT NULL);",
        )
        .expect("tạo bảng games");
    // Bài học nhiều chặng: nội dung và tiến trình ở HAI bảng, đúng như #385 quy định.
    connection
        .execute_batch(
            "CREATE TABLE game_lessons (id TEXT PRIMARY KEY, title TEXT, subject TEXT, grade TEXT,
               stage_count INTEGER, total_minutes INTEGER, data_json TEXT, schema_version INTEGER,
               created_at TEXT, updated_at TEXT);
             CREATE TABLE game_lesson_progress (lesson_id TEXT PRIMARY KEY, data_json TEXT, updated_at TEXT);",
        )
        .expect("tạo bảng bài học");
    connection
        .execute(
            "INSERT INTO game_lessons VALUES ('l1','Bài 3 chặng','Toán','4',3,25,'{}',1,?1,?1)",
            rusqlite::params!["2026-12-13T08:00:00.000Z"],
        )
        .expect("gieo bài học");
    connection
        .execute(
            "INSERT INTO game_lesson_progress VALUES ('l1', ?1, ?2)",
            rusqlite::params![
                r#"{"stages":{"stage-01":{"status":"completed"},"stage-02":{"status":"completed"}}}"#,
                "2026-12-13T08:00:00.000Z"
            ],
        )
        .expect("gieo tiến trình");

    // Bảng phiên có cùng hình dạng thật của app: toàn bộ phiên nằm trong `data_json`.
    connection
        .execute_batch("CREATE TABLE sessions (id TEXT PRIMARY KEY, created_at TEXT NOT NULL, data_json TEXT NOT NULL);")
        .expect("tạo bảng sessions");
    for (id, created, json) in [
        ("s1", "2026-12-10T08:00:00.000Z", r#"{"gameId":"g1","gameTitle":"Ôn tập Thủ đô","playerName":"Lan","points":5,"max":10,"percent":50,"createdAt":"2026-12-10T08:00:00.000Z"}"#),
        ("s2", "2026-12-12T08:00:00.000Z", r#"{"gameId":"g1","gameTitle":"Ôn tập Thủ đô","playerName":"Minh","points":9,"max":12,"percent":75,"createdAt":"2026-12-12T08:00:00.000Z"}"#),
        ("s3", "2026-12-11T08:00:00.000Z", r#"{"gameId":"g2","gameTitle":"Ghép cặp Mặt trời","playerName":"Hà","points":2,"max":2,"createdAt":"2026-12-11T08:00:00.000Z"}"#),
    ] {
        connection
            .execute(
                "INSERT INTO sessions (id, created_at, data_json) VALUES (?1, ?2, ?3)",
                rusqlite::params![id, created, json],
            )
            .expect("gieo phiên");
    }
    let rows = [
        ("g1", "Ôn tập Thủ đô", "Toán", "4", "quiz", r#"{"id":"g1","title":"Ôn tập Thủ đô","template":"quiz","questions":[{},{}]}"#, "2026-12-13T09:00:00.000Z"),
        ("g2", "Ghép cặp Mặt trời", "Tự nhiên", "3", "matching", r#"{"id":"g2","title":"Ghép cặp Mặt trời","template":"matching","matchingGame":{"pairs":[{},{}]}}"#, "2026-12-12T09:00:00.000Z"),
    ];
    for (id, title, subject, grade, template, json, updated) in rows {
        connection
            .execute(
                "INSERT INTO games (id, title, subject, grade, topic, template, created_at, updated_at, data_json)
                 VALUES (?1, ?2, ?3, ?4, '', ?5, ?6, ?6, ?7)",
                rusqlite::params![id, title, subject, grade, template, updated, json],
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

/// S3c — `sessions list` phải đọc đúng bảng phiên và **mới nhất trước**, lọc được theo trò.
#[test]
fn cli_liệt_kê_phiên_chơi_mới_nhất_trước() {
    let dir = std::env::temp_dir().join(format!("eg-cli-sessions-{}", std::process::id()));
    let _ = std::fs::remove_dir_all(&dir);
    seed(&dir);

    let output = Command::new(env!("CARGO_BIN_EXE_edugame-cli"))
        .arg("sessions")
        .arg("list")
        .arg("--data-dir")
        .arg(&dir)
        .output()
        .expect("chạy được edugame-cli");
    assert!(output.status.success(), "edugame-cli lỗi: {}", String::from_utf8_lossy(&output.stderr));
    let text = String::from_utf8(output.stdout).expect("stdout UTF-8");
    let lines: Vec<&str> = text.lines().collect();
    assert_eq!(lines.len(), 3, "phải in 3 phiên, nhận được: {text:?}");
    assert!(lines[0].starts_with("s2	"), "mới nhất phải đứng đầu: {:?}", lines[0]);
    assert!(lines[2].starts_with("s1	"), "cũ nhất phải đứng cuối: {:?}", lines[2]);
    // Cột: id, gameId, title, player, points/max, percent, day
    assert!(lines[0].contains("	9/12	"), "điểm phải theo dạng points/max: {:?}", lines[0]);

    let filtered = Command::new(env!("CARGO_BIN_EXE_edugame-cli"))
        .arg("sessions")
        .arg("list")
        .arg("--game")
        .arg("g1")
        .arg("--data-dir")
        .arg(&dir)
        .output()
        .expect("chạy được edugame-cli");
    let filtered_text = String::from_utf8(filtered.stdout).expect("stdout UTF-8");
    assert_eq!(filtered_text.lines().count(), 2, "lọc g1 phải còn 2 phiên: {filtered_text:?}");

    let limited = Command::new(env!("CARGO_BIN_EXE_edugame-cli"))
        .arg("sessions")
        .arg("list")
        .arg("--limit")
        .arg("1")
        .arg("--data-dir")
        .arg(&dir)
        .output()
        .expect("chạy được edugame-cli");
    assert_eq!(String::from_utf8(limited.stdout).expect("stdout").lines().count(), 1);

    let _ = std::fs::remove_dir_all(&dir);
}

/// S3c — `sessions stats` phải nói đúng số lượt + điểm cao nhất kèm mẫu số (thứ thẻ thư viện sẽ hiện).
#[test]
fn cli_thống_kê_một_trò_đúng_số_lượt_và_điểm_cao_nhất() {
    let dir = std::env::temp_dir().join(format!("eg-cli-stats-{}", std::process::id()));
    let _ = std::fs::remove_dir_all(&dir);
    seed(&dir);
    let output = Command::new(env!("CARGO_BIN_EXE_edugame-cli"))
        .arg("sessions")
        .arg("stats")
        .arg("g1")
        .arg("--data-dir")
        .arg(&dir)
        .output()
        .expect("chạy được edugame-cli");
    assert!(output.status.success(), "edugame-cli lỗi: {}", String::from_utf8_lossy(&output.stderr));
    let text = String::from_utf8(output.stdout).expect("stdout UTF-8");
    assert!(text.starts_with("g1	2	9/12	"), "phải là 'g1, 2 lượt, 9/12': {text:?}");

    let empty = Command::new(env!("CARGO_BIN_EXE_edugame-cli"))
        .arg("sessions")
        .arg("stats")
        .arg("khong_co")
        .arg("--data-dir")
        .arg(&dir)
        .output()
        .expect("chạy được edugame-cli");
    let empty_text = String::from_utf8(empty.stdout).expect("stdout");
    assert!(empty_text.starts_with("khong_co	0	0/0"), "trò chưa chơi phải là 0 lượt, 0/0: {empty_text:?}");
    let _ = std::fs::remove_dir_all(&dir);
}

/// S3d — `lessons list` phải ghép ĐÚNG tiến trình vào bài học và nói được "đã xong mấy chặng".
#[test]
fn cli_liệt_kê_bài_học_kèm_tiến_trình_từng_chặng() {
    let dir = std::env::temp_dir().join(format!("eg-cli-lessons-{}", std::process::id()));
    let _ = std::fs::remove_dir_all(&dir);
    seed(&dir);
    let output = Command::new(env!("CARGO_BIN_EXE_edugame-cli"))
        .arg("lessons")
        .arg("list")
        .arg("--data-dir")
        .arg(&dir)
        .output()
        .expect("chạy được edugame-cli");
    assert!(output.status.success(), "edugame-cli lỗi: {}", String::from_utf8_lossy(&output.stderr));
    let text = String::from_utf8(output.stdout).expect("stdout UTF-8");
    let line = text.lines().next().unwrap_or_default();
    // Cột: id, title, subject, grade, stages, minutes, progress, updated
    assert!(line.starts_with("l1	Bài 3 chặng	Toán	4	3	25	"), "cột sai thứ tự: {line:?}");
    assert!(line.contains("đã xong 2/3 chặng"), "phải đọc được tiến trình: {line:?}");
    let _ = std::fs::remove_dir_all(&dir);
}

/// S4 — `games set-meta` phải LƯU THẬT ba trường và **không** làm mất câu hỏi của trò.
#[test]
fn cli_sửa_tiêu_đề_môn_lớp_và_giữ_nguyên_câu_hỏi() {
    let dir = std::env::temp_dir().join(format!("eg-cli-edit-{}", std::process::id()));
    let _ = std::fs::remove_dir_all(&dir);
    seed(&dir);

    let output = Command::new(env!("CARGO_BIN_EXE_edugame-cli"))
        .arg("games")
        .arg("set-meta")
        .arg("g1")
        .arg("--title")
        .arg("  Ôn tập Thủ đô (sửa) ")
        .arg("--subject")
        .arg("Lịch sử")
        .arg("--grade")
        .arg("5")
        .arg("--data-dir")
        .arg(&dir)
        .output()
        .expect("chạy được edugame-cli");
    assert!(output.status.success(), "edugame-cli lỗi: {}", String::from_utf8_lossy(&output.stderr));
    let text = String::from_utf8(output.stdout).expect("stdout UTF-8");
    assert!(text.starts_with("g1	Ôn tập Thủ đô (sửa)	Lịch sử	5	quiz	2"), "phải in trạng thái sau khi lưu: {text:?}");

    // Đọc lại từ đĩa: cột tiêu đề đổi, câu hỏi còn nguyên, trò khác không bị đụng.
    let connection = rusqlite::Connection::open(dir.join("edugame.sqlite")).expect("mở lại sqlite");
    let title: String = connection.query_row("SELECT title FROM games WHERE id='g1'", [], |row| row.get(0)).unwrap();
    assert_eq!(title, "Ôn tập Thủ đô (sửa)");
    let raw: String = connection.query_row("SELECT data_json FROM games WHERE id='g1'", [], |row| row.get(0)).unwrap();
    let value: serde_json::Value = serde_json::from_str(&raw).unwrap();
    assert_eq!(value["questions"].as_array().unwrap().len(), 2, "câu hỏi phải còn nguyên");
    assert_eq!(value["subject"], "Lịch sử");
    let other: String = connection.query_row("SELECT title FROM games WHERE id='g2'", [], |row| row.get(0)).unwrap();
    assert_eq!(other, "Ghép cặp Mặt trời");

    // Tiêu đề rỗng bị từ chối và không đổi gì.
    let rejected = Command::new(env!("CARGO_BIN_EXE_edugame-cli"))
        .arg("games").arg("set-meta").arg("g1").arg("--title").arg("   ").arg("--data-dir").arg(&dir)
        .output()
        .expect("chạy được edugame-cli");
    assert_eq!(rejected.status.code(), Some(1), "tiêu đề rỗng phải bị từ chối");
    assert!(String::from_utf8_lossy(&rejected.stderr).contains("không được để trống"));
    let _ = std::fs::remove_dir_all(&dir);
}

/// S5 — `games set-question` phải LƯU THẬT một câu: giữ id phương án cũ, không đụng câu khác, kiểm đầu vào.
#[test]
fn cli_sửa_một_câu_hỏi_và_giữ_nguyên_phần_còn_lại() {
    let dir = std::env::temp_dir().join(format!("eg-cli-qedit-{}", std::process::id()));
    let _ = std::fs::remove_dir_all(&dir);
    seed(&dir);

    // g1 có 2 câu nhưng nội dung rỗng (`questions: [{},{}]`), nên ta ghi nội dung bằng chính đường ghi cần kiểm.
    for (index, prompt, options, correct) in [
        (0usize, "Thủ đô Việt Nam?", vec!["Hà Nội", "Huế"], "0"),
        (1usize, "2+3?", vec!["4", "5"], "1"),
    ] {
        let mut command = Command::new(env!("CARGO_BIN_EXE_edugame-cli"));
        command.arg("games").arg("set-question").arg("g1").arg("--index").arg(index.to_string()).arg("--prompt").arg(prompt);
        for option in &options {
            command.arg("--option").arg(option);
        }
        command.arg("--correct").arg(correct).arg("--data-dir").arg(&dir);
        let output = command.output().expect("chạy được edugame-cli");
        assert!(output.status.success(), "set-question lỗi: {}", String::from_utf8_lossy(&output.stderr));
    }

    let listed = Command::new(env!("CARGO_BIN_EXE_edugame-cli"))
        .arg("games").arg("questions").arg("g1").arg("--data-dir").arg(&dir)
        .output()
        .expect("chạy được edugame-cli");
    let text = String::from_utf8(listed.stdout).expect("stdout UTF-8");
    let lines: Vec<&str> = text.lines().collect();
    assert_eq!(lines.len(), 2, "phải có đúng 2 câu: {text:?}");
    assert_eq!(lines[0], "0	Thủ đô Việt Nam?	2	0	");
    assert_eq!(lines[1], "1	2+3?	2	1	");

    // Sửa câu 0: 3 phương án, đáp án đúng là phương án thứ ba ⇒ id mới, id cũ giữ nguyên.
    let output = Command::new(env!("CARGO_BIN_EXE_edugame-cli"))
        .arg("games").arg("set-question").arg("g1")
        .arg("--index").arg("0")
        .arg("--prompt").arg("Thủ đô Việt Nam là gì?")
        .arg("--option").arg("Hà Nội").arg("--option").arg("Huế").arg("--option").arg("Đà Nẵng")
        .arg("--correct").arg("2")
        .arg("--explain").arg("Hà Nội là thủ đô.")
        .arg("--data-dir").arg(&dir)
        .output()
        .expect("chạy được edugame-cli");
    assert!(output.status.success(), "{}", String::from_utf8_lossy(&output.stderr));

    let connection = rusqlite::Connection::open(dir.join("edugame.sqlite")).expect("mở lại sqlite");
    let raw: String = connection.query_row("SELECT data_json FROM games WHERE id='g1'", [], |row| row.get(0)).unwrap();
    let value: serde_json::Value = serde_json::from_str(&raw).unwrap();
    let question = &value["questions"][0];
    assert_eq!(question["prompt"], "Thủ đô Việt Nam là gì?");
    assert_eq!(question["options"].as_array().unwrap().len(), 3);
    assert_eq!(question["options"][0]["id"], "o1", "phương án 1 giữ id cũ");
    assert_eq!(question["options"][2]["id"], "o3", "phương án mới sinh id");
    assert_eq!(question["correctOptionId"], "o3");
    assert_eq!(question["explain"], "Hà Nội là thủ đô.");
    assert_eq!(value["questions"][1]["prompt"], "2+3?", "câu khác không bị đụng");

    // Đầu vào sai: một phương án ⇒ từ chối, tệp không đổi.
    let before = std::fs::read(dir.join("edugame.sqlite")).unwrap();
    let rejected = Command::new(env!("CARGO_BIN_EXE_edugame-cli"))
        .arg("games").arg("set-question").arg("g1").arg("--index").arg("0")
        .arg("--prompt").arg("Câu").arg("--option").arg("Chỉ một").arg("--correct").arg("0")
        .arg("--data-dir").arg(&dir)
        .output()
        .expect("chạy được edugame-cli");
    assert_eq!(rejected.status.code(), Some(1));
    assert!(String::from_utf8_lossy(&rejected.stderr).contains("ít nhất 2 phương án"));
    assert_eq!(std::fs::read(dir.join("edugame.sqlite")).unwrap(), before);
    let _ = std::fs::remove_dir_all(&dir);
}

/// S5b — `games add-question` / `delete-question`: thêm câu hợp lệ, xoá câu, và **không** cho xoá câu cuối cùng.
#[test]
fn cli_thêm_và_xoá_câu_hỏi_an_toàn() {
    let dir = std::env::temp_dir().join(format!("eg-cli-qadd-{}", std::process::id()));
    let _ = std::fs::remove_dir_all(&dir);
    seed(&dir);

    // g1 có 2 câu (nội dung rỗng) — thêm một câu vào CUỐI.
    let added = Command::new(env!("CARGO_BIN_EXE_edugame-cli"))
        .arg("games").arg("add-question").arg("g1").arg("--data-dir").arg(&dir)
        .output()
        .expect("chạy được edugame-cli");
    assert!(added.status.success(), "{}", String::from_utf8_lossy(&added.stderr));
    let text = String::from_utf8(added.stdout).expect("stdout UTF-8");
    let lines: Vec<&str> = text.lines().collect();
    assert_eq!(lines.len(), 3, "phải in 3 câu sau khi thêm: {text:?}");
    assert_eq!(lines[2], "2\tCâu hỏi mới\t2\t0\t", "câu mới ở cuối, có 2 phương án hợp lệ");

    // Xoá câu vừa thêm ⇒ về 2 câu, câu cũ còn nguyên.
    let deleted = Command::new(env!("CARGO_BIN_EXE_edugame-cli"))
        .arg("games").arg("delete-question").arg("g1").arg("--index").arg("2").arg("--data-dir").arg(&dir)
        .output()
        .expect("chạy được edugame-cli");
    assert!(deleted.status.success(), "{}", String::from_utf8_lossy(&deleted.stderr));
    assert_eq!(String::from_utf8(deleted.stdout).unwrap().lines().count(), 2);

    // Xoá tiếp câu 0 ⇒ còn 1 câu; xoá câu cuối cùng ⇒ bị TỪ CHỐI và tệp không đổi.
    let to_one = Command::new(env!("CARGO_BIN_EXE_edugame-cli"))
        .arg("games").arg("delete-question").arg("g1").arg("--index").arg("0").arg("--data-dir").arg(&dir)
        .output()
        .expect("chạy được edugame-cli");
    assert!(to_one.status.success());
    let before = std::fs::read(dir.join("edugame.sqlite")).unwrap();
    let refused = Command::new(env!("CARGO_BIN_EXE_edugame-cli"))
        .arg("games").arg("delete-question").arg("g1").arg("--index").arg("0").arg("--data-dir").arg(&dir)
        .output()
        .expect("chạy được edugame-cli");
    assert_eq!(refused.status.code(), Some(1));
    assert!(String::from_utf8_lossy(&refused.stderr).contains("câu cuối cùng"));
    assert_eq!(std::fs::read(dir.join("edugame.sqlite")).unwrap(), before, "tệp không được đổi");

    // Trò không có danh sách câu hỏi ⇒ lỗi rõ ràng, không tạo câu.
    let connection = rusqlite::Connection::open(dir.join("edugame.sqlite")).expect("mở lại sqlite");
    connection
        .execute(
            "INSERT INTO games (id, title, subject, grade, topic, template, created_at, updated_at, data_json)
             VALUES ('g3','Ghép','','','','matching','2026-12-01T08:00:00.000Z','2026-12-01T08:00:00.000Z',
                     '{\"id\":\"g3\",\"template\":\"matching\",\"questions\":[]}')",
            [],
        )
        .unwrap();
    drop(connection);
    let no_list = Command::new(env!("CARGO_BIN_EXE_edugame-cli"))
        .arg("games").arg("add-question").arg("g3").arg("--data-dir").arg(&dir)
        .output()
        .expect("chạy được edugame-cli");
    // Danh sách RỖNG thì vẫn thêm được: đó là đường sửa một trò hỏng, không phải lỗi.
    assert!(no_list.status.success(), "{}", String::from_utf8_lossy(&no_list.stderr));
    assert_eq!(String::from_utf8(no_list.stdout).unwrap().trim_end(), "0	Câu hỏi mới	2	0");
    let _ = std::fs::remove_dir_all(&dir);
}

/// S5c — `games move-question`: đổi thứ tự thật, và từ chối khi đã ở đầu/cuối (giáo viên phải biết nút không
/// làm gì chứ không tưởng đã đổi).
#[test]
fn cli_đổi_thứ_tự_câu() {
    let dir = std::env::temp_dir().join(format!("eg-cli-qmove-{}", std::process::id()));
    let _ = std::fs::remove_dir_all(&dir);
    seed(&dir);

    for (index, prompt, correct) in [(0usize, "Câu một", "0"), (1usize, "Câu hai", "1")] {
        let output = Command::new(env!("CARGO_BIN_EXE_edugame-cli"))
            .arg("games").arg("set-question").arg("g1").arg("--index").arg(index.to_string())
            .arg("--prompt").arg(prompt).arg("--option").arg("A").arg("--option").arg("B")
            .arg("--correct").arg(correct).arg("--data-dir").arg(&dir)
            .output()
            .expect("chạy được edugame-cli");
        assert!(output.status.success(), "{}", String::from_utf8_lossy(&output.stderr));
    }

    // Đưa câu 0 xuống ⇒ đổi chỗ hai câu.
    let moved = Command::new(env!("CARGO_BIN_EXE_edugame-cli"))
        .arg("games").arg("move-question").arg("g1").arg("--index").arg("0").arg("--delta").arg("1")
        .arg("--data-dir").arg(&dir)
        .output()
        .expect("chạy được edugame-cli");
    assert!(moved.status.success(), "{}", String::from_utf8_lossy(&moved.stderr));
    let text = String::from_utf8(moved.stdout).expect("stdout UTF-8");
    let lines: Vec<&str> = text.lines().collect();
    assert!(lines[0].contains("Câu hai"), "câu 2 phải lên trước: {text:?}");
    assert!(lines[1].contains("Câu một"), "câu 1 phải xuống sau: {text:?}");

    // Ở đầu rồi thì không lên được nữa ⇒ lỗi rõ ràng, tệp không đổi.
    let before = std::fs::read(dir.join("edugame.sqlite")).unwrap();
    let refused = Command::new(env!("CARGO_BIN_EXE_edugame-cli"))
        .arg("games").arg("move-question").arg("g1").arg("--index").arg("0").arg("--delta").arg("-1")
        .arg("--data-dir").arg(&dir)
        .output()
        .expect("chạy được edugame-cli");
    assert_eq!(refused.status.code(), Some(1));
    assert!(String::from_utf8_lossy(&refused.stderr).contains("đầu danh sách"));
    assert_eq!(std::fs::read(dir.join("edugame.sqlite")).unwrap(), before);

    // `--delta` chỉ nhận -1 hoặc 1.
    let bad_delta = Command::new(env!("CARGO_BIN_EXE_edugame-cli"))
        .arg("games").arg("move-question").arg("g1").arg("--index").arg("0").arg("--delta").arg("5")
        .arg("--data-dir").arg(&dir)
        .output()
        .expect("chạy được edugame-cli");
    assert_eq!(bad_delta.status.code(), Some(2));
    let _ = std::fs::remove_dir_all(&dir);
}

/// S3 — `ai prepare` và `ai parse` chạy được KHÔNG cần mạng: dựng yêu cầu từ `settings.json` thật, kiểm phản hồi
/// đã lưu, và từ chối rõ ràng khi ngoại tuyến / chưa có khoá.
#[test]
fn cli_ai_dựng_yêu_cầu_và_kiểm_phản_hồi_không_cần_mạng() {
    let dir = std::env::temp_dir().join(format!("eg-cli-ai-{}", std::process::id()));
    let _ = std::fs::remove_dir_all(&dir);
    std::fs::create_dir_all(&dir).unwrap();

    let online = r#"{"ai":{"mode":"online","provider":"gemini","hasKey":true,
        "providers":{"gemini":{"model":"gemini-test-model","apiKeyEncrypted":"không-đọc"}}}}"#;
    std::fs::write(dir.join("settings.json"), online).unwrap();

    let prepared = Command::new(env!("CARGO_BIN_EXE_edugame-cli"))
        .arg("ai").arg("prepare").arg("--topic").arg("Giao thông đô thị").arg("--grade").arg("5")
        .arg("--count").arg("2").arg("--data-dir").arg(&dir)
        .output()
        .expect("chạy được edugame-cli");
    assert!(prepared.status.success(), "{}", String::from_utf8_lossy(&prepared.stderr));
    let text = String::from_utf8(prepared.stdout).expect("stdout UTF-8");
    assert!(text.contains("model	gemini-test-model"), "phải dùng mô hình trong cài đặt: {text}");
    assert!(text.contains("Chủ đề: Giao thông đô thị"));
    assert!(text.contains("Số câu cần: 2"));
    assert!(text.contains("chưa gọi mạng"), "phải nói rõ nhát này chưa gọi mạng");

    // Ngoại tuyến ⇒ từ chối, mã thoát 1.
    let offline = r#"{"ai":{"mode":"local","provider":"gemini","hasKey":true,
        "providers":{"gemini":{"model":"m"}}}}"#;
    std::fs::write(dir.join("settings.json"), offline).unwrap();
    let refused = Command::new(env!("CARGO_BIN_EXE_edugame-cli"))
        .arg("ai").arg("prepare").arg("--topic").arg("x").arg("--data-dir").arg(&dir)
        .output()
        .expect("chạy được edugame-cli");
    assert_eq!(refused.status.code(), Some(1));
    assert!(String::from_utf8_lossy(&refused.stderr).contains("ngoại tuyến"));

    // Chưa có khoá ⇒ từ chối.
    let no_key = r#"{"ai":{"mode":"online","provider":"gemini","hasKey":false,
        "providers":{"gemini":{"model":"m"}}}}"#;
    std::fs::write(dir.join("settings.json"), no_key).unwrap();
    let no_key_run = Command::new(env!("CARGO_BIN_EXE_edugame-cli"))
        .arg("ai").arg("prepare").arg("--topic").arg("x").arg("--data-dir").arg(&dir)
        .output()
        .expect("chạy được edugame-cli");
    assert_eq!(no_key_run.status.code(), Some(1));
    assert!(String::from_utf8_lossy(&no_key_run.stderr).contains("khoá API"));

    // `ai parse`: phản hồi có lời dẫn + code fence vẫn kiểm được; câu sai khuôn bị loại.
    let reply = dir.join("reply.txt");
    std::fs::write(
        &reply,
        "Kết quả:
```json
{\"questions\":[
         {\"prompt\":\"Xe buýt là gì?\",\"options\":[\"Phương tiện công cộng\",\"Xe cá nhân\"],\"correct_index\":0,\"explain\":\"Đi chung.\"},
         {\"prompt\":\"\",\"options\":[\"A\",\"B\"],\"correct_index\":0}
]}
```",
    )
    .unwrap();
    let parsed = Command::new(env!("CARGO_BIN_EXE_edugame-cli"))
        .arg("ai").arg("parse").arg("--file").arg(&reply).arg("--data-dir").arg(&dir)
        .output()
        .expect("chạy được edugame-cli");
    assert!(parsed.status.success(), "{}", String::from_utf8_lossy(&parsed.stderr));
    assert_eq!(String::from_utf8(parsed.stdout).unwrap().trim_end(), "Xe buýt là gì?	2	0	Đi chung.");

    // Phản hồi rác ⇒ lỗi rõ ràng, không im lặng trả về danh sách rỗng.
    let junk = dir.join("junk.txt");
    std::fs::write(&junk, "Xin chào, tôi không trả JSON.").unwrap();
    let junk_run = Command::new(env!("CARGO_BIN_EXE_edugame-cli"))
        .arg("ai").arg("parse").arg("--file").arg(&junk).arg("--data-dir").arg(&dir)
        .output()
        .expect("chạy được edugame-cli");
    assert_eq!(junk_run.status.code(), Some(1));
    assert!(String::from_utf8_lossy(&junk_run.stderr).contains("không chứa JSON"));
    let _ = std::fs::remove_dir_all(&dir);
}

/// S3 phần 2 — `ai live` đi TRỌN đường mạng thật (socket, header, mã trạng thái, độ trễ) trên một máy chủ giả
/// trong tiến trình test. Không tốn tiền, nhưng là cùng một mã sẽ chạy với gateway thật.
#[test]
fn cli_ai_live_đi_qua_đường_mạng_thật_tới_máy_chủ_giả() {
    use std::io::{Read, Write};
    use std::net::TcpListener;

    let dir = std::env::temp_dir().join(format!("eg-cli-live-{}", std::process::id()));
    let _ = std::fs::remove_dir_all(&dir);
    std::fs::create_dir_all(&dir).unwrap();
    std::fs::write(
        dir.join("settings.json"),
        r#"{"ai":{"mode":"online","provider":"gemini","hasKey":true,
            "providers":{"gemini":{"model":"gemini-giả"}}}}"#,
    )
    .unwrap();
    std::fs::write(dir.join("token.txt"), "token-từ-tệp\n").unwrap();

    let listener = TcpListener::bind("127.0.0.1:0").expect("mở cổng");
    let port = listener.local_addr().unwrap().port();
    let (sender, receiver) = std::sync::mpsc::channel::<String>();
    std::thread::spawn(move || {
        if let Ok((mut stream, _)) = listener.accept() {
            let mut buffer = [0u8; 8192];
            let read = stream.read(&mut buffer).unwrap_or(0);
            sender.send(String::from_utf8_lossy(&buffer[..read]).to_string()).ok();
            // Dựng bằng serde_json thay vì tự viết dấu thoát: JSON lồng hai lớp rất dễ sai.
            let inner = serde_json::json!({"questions": [{
                "prompt": "Xe buýt là gì?",
                "options": ["Công cộng", "Cá nhân"],
                "correct_index": 0
            }]})
            .to_string();
            let payload = serde_json::json!({ "text": inner }).to_string();
            // Dòng trạng thái phải có CRLF THẬT: literal nhiều dòng trong mã Rust chỉ có LF, còn HTTP cần \r\n.
            let reply = format!(
                "HTTP/1.1 200 OK\r\nContent-Type: application/json\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{}",
                payload.len(),
                payload
            );
            stream.write_all(reply.as_bytes()).ok();
            stream.flush().ok();
        }
    });

    let output = Command::new(env!("CARGO_BIN_EXE_edugame-cli"))
        .arg("ai").arg("live")
        .arg("--topic").arg("Giao thông đô thị")
        .arg("--url").arg(format!("http://127.0.0.1:{port}/v1/generate"))
        .arg("--token-file").arg(dir.join("token.txt"))
        .arg("--count").arg("1")
        .arg("--data-dir").arg(&dir)
        .output()
        .expect("chạy được edugame-cli");
    assert!(output.status.success(), "{}", String::from_utf8_lossy(&output.stderr));
    let text = String::from_utf8(output.stdout).expect("stdout UTF-8");
    assert!(text.contains("status\t200"), "{text}");
    assert!(text.contains("ms\t"), "phải in độ trễ đo được: {text}");
    assert!(text.contains("Xe buýt là gì?\t2\t0"), "{text}");
    assert!(text.contains("câu\t1"), "{text}");

    // Yêu cầu thật đã tới máy chủ: đúng đường, đúng header, token đọc từ TỆP (không nằm trên argv).
    let request = receiver.recv_timeout(std::time::Duration::from_secs(5)).expect("máy chủ nhận được");
    assert!(request.starts_with("POST /v1/generate HTTP/1.1"), "{request}");
    assert!(request.contains("Authorization: Bearer token-từ-tệp"), "{request}");

    // Không có --url thì từ chối: không ai vô tình gọi ra Internet.
    let no_url = Command::new(env!("CARGO_BIN_EXE_edugame-cli"))
        .arg("ai").arg("live").arg("--topic").arg("x").arg("--data-dir").arg(&dir)
        .output()
        .expect("chạy được edugame-cli");
    assert_eq!(no_url.status.code(), Some(2));
    assert!(String::from_utf8_lossy(&no_url.stderr).contains("--token-file"));
    let _ = std::fs::remove_dir_all(&dir);
}

/// S5d — `pairs` sửa dược CẶP GHÉP thật: giữ `id` + emoji của cặp, không đụng cài đặt trò, không cho xoá dưới
/// 2 cặp, và từ chối trò không phải ghép cặp.
#[test]
fn cli_sửa_cặp_ghép_giữ_tài_nguyên_và_chặn_xoá_quá_ít() {
    use serde_json::json;

    let dir = std::env::temp_dir().join(format!("eg-cli-pairs-{}", std::process::id()));
    let _ = std::fs::remove_dir_all(&dir);
    seed(&dir);

    // Gieo một trò GHÉP CẶP thật (3 cặp, cặp đầu có emoji riêng).
    let connection = rusqlite::Connection::open(dir.join("edugame.sqlite")).expect("mở sqlite");
    let game = json!({
        "id": "m1", "title": "Ghép cặp", "template": "matching", "questions": [],
        "matchingGame": {
            "mode": "connection", "connectionTemplate": "orion", "pointsPerPair": 10,
            "pairs": [
                { "id": "p1", "left": "Mặt trời", "right": "Ngôi sao", "emoji": "☀️" },
                { "id": "p2", "left": "Mặt trăng", "right": "Vệ tinh" },
                { "id": "p3", "left": "Trái đất", "right": "Hành tinh" }
            ]
        }
    });
    connection
        .execute(
            "INSERT INTO games (id, title, subject, grade, topic, template, created_at, updated_at, data_json)
             VALUES ('m1','Ghép cặp','Tự nhiên','3','','matching','2026-12-01T08:00:00.000Z','2026-12-01T08:00:00.000Z',?1)",
            rusqlite::params![game.to_string()],
        )
        .unwrap();
    drop(connection);

    let listed = Command::new(env!("CARGO_BIN_EXE_edugame-cli"))
        .arg("pairs").arg("list").arg("m1").arg("--data-dir").arg(&dir)
        .output()
        .expect("chạy được edugame-cli");
    assert!(listed.status.success(), "{}", String::from_utf8_lossy(&listed.stderr));
    let text = String::from_utf8(listed.stdout).expect("stdout UTF-8");
    assert!(text.contains("0	Mặt trời	Ngôi sao	có-tài-nguyên"), "{text}");
    assert!(text.contains("1	Mặt trăng	Vệ tinh	"), "cặp không có tài nguyên thì để trống cột cuối: {text}");

    // Sửa cặp 0: đổi chữ, giữ id + emoji + cài đặt trò.
    let saved = Command::new(env!("CARGO_BIN_EXE_edugame-cli"))
        .arg("pairs").arg("set").arg("m1").arg("--index").arg("0")
        .arg("--left").arg("  Mặt trời  ").arg("--right").arg("Sao")
        .arg("--data-dir").arg(&dir)
        .output()
        .expect("chạy được edugame-cli");
    assert!(saved.status.success(), "{}", String::from_utf8_lossy(&saved.stderr));
    assert!(String::from_utf8(saved.stdout).unwrap().contains("0	Mặt trời	Sao	có-tài-nguyên"));

    let connection = rusqlite::Connection::open(dir.join("edugame.sqlite")).expect("mở lại sqlite");
    let raw: String = connection.query_row("SELECT data_json FROM games WHERE id='m1'", [], |row| row.get(0)).unwrap();
    let value: serde_json::Value = serde_json::from_str(&raw).unwrap();
    assert_eq!(value["matchingGame"]["pairs"][0]["id"], "p1");
    assert_eq!(value["matchingGame"]["pairs"][0]["emoji"], "☀️", "emoji của cặp phải còn");
    assert_eq!(value["matchingGame"]["connectionTemplate"], "orion", "cài đặt trò phải nguyên vẹn");
    assert_eq!(value["matchingGame"]["pairs"][1]["left"], "Mặt trăng", "cặp khác không đổi");

    // Xoá 1 cặp ⇒ còn 2; xoá tiếp ⇒ TỪ CHỐI, tệp không đổi.
    let deleted = Command::new(env!("CARGO_BIN_EXE_edugame-cli"))
        .arg("pairs").arg("delete").arg("m1").arg("--index").arg("0").arg("--data-dir").arg(&dir)
        .output()
        .expect("chạy được edugame-cli");
    assert!(deleted.status.success(), "{}", String::from_utf8_lossy(&deleted.stderr));
    let before = std::fs::read(dir.join("edugame.sqlite")).unwrap();
    let refused = Command::new(env!("CARGO_BIN_EXE_edugame-cli"))
        .arg("pairs").arg("delete").arg("m1").arg("--index").arg("0").arg("--data-dir").arg(&dir)
        .output()
        .expect("chạy được edugame-cli");
    assert_eq!(refused.status.code(), Some(1));
    assert!(String::from_utf8_lossy(&refused.stderr).contains("ít nhất 2 cặp"));
    assert_eq!(std::fs::read(dir.join("edugame.sqlite")).unwrap(), before);

    // Hai vế giống nhau ⇒ từ chối (không ghép được gì).
    let same = Command::new(env!("CARGO_BIN_EXE_edugame-cli"))
        .arg("pairs").arg("set").arg("m1").arg("--index").arg("0")
        .arg("--left").arg("Mặt trăng").arg("--right").arg("Mặt trăng").arg("--data-dir").arg(&dir)
        .output()
        .expect("chạy được edugame-cli");
    assert_eq!(same.status.code(), Some(1));
    assert!(String::from_utf8_lossy(&same.stderr).contains("giống nhau"));

    // Trò KHÔNG phải ghép cặp ⇒ lỗi rõ ràng thay vì tạo `matchingGame` rỗng.
    let wrong = Command::new(env!("CARGO_BIN_EXE_edugame-cli"))
        .arg("pairs").arg("set").arg("g1").arg("--index").arg("0")
        .arg("--left").arg("A").arg("--right").arg("B").arg("--data-dir").arg(&dir)
        .output()
        .expect("chạy được edugame-cli");
    assert_eq!(wrong.status.code(), Some(1));
    assert!(String::from_utf8_lossy(&wrong.stderr).contains("không phải trò ghép cặp"));
    let _ = std::fs::remove_dir_all(&dir);
}

/// S5e — `nested`: sửa câu hỏi NẰM SÂU của đường đua và kho báu, ghi đúng khoá `explanation`, giữ trường riêng
/// (`difficulty`, `hint`) và cài đặt trò; thêm câu chỉ làm được ở đường đua.
#[test]
fn cli_sửa_câu_hỏi_đường_đua_và_kho_báu() {
    use serde_json::json;

    let dir = std::env::temp_dir().join(format!("eg-cli-nested-{}", std::process::id()));
    let _ = std::fs::remove_dir_all(&dir);
    seed(&dir);

    let connection = rusqlite::Connection::open(dir.join("edugame.sqlite")).expect("mở sqlite");
    let race = json!({
        "id": "r1", "title": "Đường đua", "template": "race", "questions": [],
        "race": { "trackLength": 20, "maxRounds": 10, "teams": [{"id": "t1", "name": "Đỏ"}],
                  "questions": [
                    { "id": "rq1", "prompt": "Xe nào nhanh hơn?", "difficulty": "easy",
                      "options": [{"id": "a", "text": "Xe đạp"}, {"id": "b", "text": "Xe buýt"}],
                      "correctOptionId": "b", "explanation": "Xe buýt nhanh hơn." }
                  ] }
    });
    let treasure = json!({
        "id": "t1", "title": "Kho báu", "template": "treasure-hunt", "questions": [],
        "treasureHunt": { "character": "explorer", "stages": [
            { "id": "s1", "name": "Cổng thành", "story": "…", "points": 10, "attempts": 0,
              "question": { "prompt": "Cổng có mấy nhịp?", "hint": "Đếm trên hình",
                            "options": [{"id": "a", "text": "Hai"}, {"id": "b", "text": "Ba"}],
                            "correctOptionId": "a", "explanation": "Hai nhịp." } }
        ] }
    });
    for (id, title, template, data) in [("r1", "Đường đua", "race", race), ("t1", "Kho báu", "treasure-hunt", treasure)] {
        connection
            .execute(
                "INSERT INTO games (id, title, subject, grade, topic, template, created_at, updated_at, data_json)
                 VALUES (?1,?2,'','','',?3,'2026-12-01T08:00:00.000Z','2026-12-01T08:00:00.000Z',?4)",
                rusqlite::params![id, title, template, data.to_string()],
            )
            .unwrap();
    }
    drop(connection);

    // Đọc: nhãn phải nói rõ câu/chặng.
    let listed = Command::new(env!("CARGO_BIN_EXE_edugame-cli"))
        .arg("nested").arg("list").arg("race").arg("r1").arg("--data-dir").arg(&dir)
        .output()
        .expect("chạy được edugame-cli");
    assert!(listed.status.success(), "{}", String::from_utf8_lossy(&listed.stderr));
    assert!(String::from_utf8(listed.stdout).unwrap().starts_with("Câu 1	Xe nào nhanh hơn?	2	1	Xe buýt nhanh hơn."));

    let treasure_list = Command::new(env!("CARGO_BIN_EXE_edugame-cli"))
        .arg("nested").arg("list").arg("treasure").arg("t1").arg("--data-dir").arg(&dir)
        .output()
        .expect("chạy được edugame-cli");
    assert!(String::from_utf8(treasure_list.stdout).unwrap().starts_with("Chặng 1 · Cổng thành	Cổng có mấy nhịp?"));

    // Sửa câu đường đua: khoá `explanation` mới, `difficulty` còn, không sinh khoá `explain`.
    let saved = Command::new(env!("CARGO_BIN_EXE_edugame-cli"))
        .arg("nested").arg("set").arg("race").arg("r1").arg("--index").arg("0")
        .arg("--prompt").arg("Phương tiện nào chở được nhiều người?")
        .arg("--option").arg("Xe đạp").arg("--option").arg("Xe buýt").arg("--option").arg("Xe máy")
        .arg("--correct").arg("1").arg("--explain").arg("Xe buýt chở được nhiều người nhất.")
        .arg("--data-dir").arg(&dir)
        .output()
        .expect("chạy được edugame-cli");
    assert!(saved.status.success(), "{}", String::from_utf8_lossy(&saved.stderr));

    let connection = rusqlite::Connection::open(dir.join("edugame.sqlite")).expect("mở lại sqlite");
    let raw: String = connection.query_row("SELECT data_json FROM games WHERE id='r1'", [], |row| row.get(0)).unwrap();
    let value: serde_json::Value = serde_json::from_str(&raw).unwrap();
    let question = &value["race"]["questions"][0];
    assert_eq!(question["prompt"], "Phương tiện nào chở được nhiều người?");
    assert_eq!(question["explanation"], "Xe buýt chở được nhiều người nhất.");
    assert!(question.get("explain").is_none(), "không được ghi khoá `explain` sai khuôn");
    assert_eq!(question["difficulty"], "easy", "trường riêng phải còn");
    assert_eq!(value["race"]["trackLength"], 20);

    // Sửa câu kho báu: `hint` phải còn; giải thích không truyền thì KHÔNG bị xoá.
    let treasure_save = Command::new(env!("CARGO_BIN_EXE_edugame-cli"))
        .arg("nested").arg("set").arg("treasure").arg("t1").arg("--index").arg("0")
        .arg("--prompt").arg("Cổng thành có bao nhiêu nhịp?")
        .arg("--option").arg("Hai").arg("--option").arg("Ba")
        .arg("--correct").arg("0").arg("--data-dir").arg(&dir)
        .output()
        .expect("chạy được edugame-cli");
    assert!(treasure_save.status.success(), "{}", String::from_utf8_lossy(&treasure_save.stderr));
    let raw: String = connection.query_row("SELECT data_json FROM games WHERE id='t1'", [], |row| row.get(0)).unwrap();
    let value: serde_json::Value = serde_json::from_str(&raw).unwrap();
    let stage = &value["treasureHunt"]["stages"][0];
    assert_eq!(stage["question"]["prompt"], "Cổng thành có bao nhiêu nhịp?");
    assert_eq!(stage["question"]["hint"], "Đếm trên hình", "gợi ý phải còn");
    assert_eq!(stage["question"]["explanation"], "Hai nhịp.", "không truyền --explain thì không được xoá");

    // Thêm câu: đường đua được, kho báu bị TỪ CHỐI và nói rõ lý do.
    let added = Command::new(env!("CARGO_BIN_EXE_edugame-cli"))
        .arg("nested").arg("add").arg("race").arg("r1").arg("--data-dir").arg(&dir)
        .output()
        .expect("chạy được edugame-cli");
    assert!(added.status.success(), "{}", String::from_utf8_lossy(&added.stderr));
    assert_eq!(String::from_utf8(added.stdout).unwrap().lines().count(), 2);

    let refused = Command::new(env!("CARGO_BIN_EXE_edugame-cli"))
        .arg("nested").arg("add").arg("treasure").arg("t1").arg("--data-dir").arg(&dir)
        .output()
        .expect("chạy được edugame-cli");
    assert_eq!(refused.status.code(), Some(1));
    assert!(String::from_utf8_lossy(&refused.stderr).contains("thêm CHẶNG"));
    let _ = std::fs::remove_dir_all(&dir);
}

/// S5f — thêm/xoá CHẶNG của kho báu: chặng mới được nối vào chuỗi (không mồ côi), xoá thì nối lại, và không xoá
/// được chặng cuối cùng.
#[test]
fn cli_thêm_và_xoá_chặng_kho_báu_nối_lại_chuỗi() {
    use serde_json::json;

    let dir = std::env::temp_dir().join(format!("eg-cli-stages-{}", std::process::id()));
    let _ = std::fs::remove_dir_all(&dir);
    seed(&dir);

    let connection = rusqlite::Connection::open(dir.join("edugame.sqlite")).expect("mở sqlite");
    let treasure = json!({
        "id": "t1", "title": "Kho báu", "template": "treasure-hunt", "questions": [],
        "treasureHunt": { "character": "explorer", "stages": [
            { "id": "s1", "name": "Cổng thành", "story": "", "points": 10, "attempts": 0, "nextStageId": null,
              "question": { "prompt": "Cổng có mấy nhịp?", "hint": "", "explanation": "",
                            "options": [{"id": "a", "text": "Hai"}, {"id": "b", "text": "Ba"}], "correctOptionId": "a" } }
        ] }
    });
    connection
        .execute(
            "INSERT INTO games (id, title, subject, grade, topic, template, created_at, updated_at, data_json)
             VALUES ('t1','Kho báu','','','','treasure-hunt','2026-12-01T08:00:00.000Z','2026-12-01T08:00:00.000Z',?1)",
            rusqlite::params![treasure.to_string()],
        )
        .unwrap();
    drop(connection);

    // Thêm chặng: chặng cũ phải được nối vào chặng mới (nếu không chặng mới mồ côi).
    let added = Command::new(env!("CARGO_BIN_EXE_edugame-cli"))
        .arg("nested").arg("add-stage").arg("t1").arg("--data-dir").arg(&dir)
        .output()
        .expect("chạy được edugame-cli");
    assert!(added.status.success(), "{}", String::from_utf8_lossy(&added.stderr));
    let text = String::from_utf8(added.stdout).expect("stdout UTF-8");
    assert!(text.contains("Chặng 2 · Chặng mới"), "{text}");

    let connection = rusqlite::Connection::open(dir.join("edugame.sqlite")).expect("mở lại sqlite");
    let raw: String = connection.query_row("SELECT data_json FROM games WHERE id='t1'", [], |row| row.get(0)).unwrap();
    let value: serde_json::Value = serde_json::from_str(&raw).unwrap();
    let stages = value["treasureHunt"]["stages"].as_array().unwrap();
    assert_eq!(stages.len(), 2);
    assert_eq!(stages[0]["nextStageId"], stages[1]["id"], "chặng 1 phải trỏ tới chặng 2");
    assert!(stages[1]["nextStageId"].is_null(), "chặng mới là chặng kết thúc");
    drop(connection);

    // Xoá chặng 1: chuỗi phải được nối lại (không còn ai trỏ tới chặng đã xoá).
    let deleted = Command::new(env!("CARGO_BIN_EXE_edugame-cli"))
        .arg("nested").arg("delete-stage").arg("t1").arg("--index").arg("0").arg("--data-dir").arg(&dir)
        .output()
        .expect("chạy được edugame-cli");
    assert!(deleted.status.success(), "{}", String::from_utf8_lossy(&deleted.stderr));

    // Chỉ còn một chặng ⇒ không xoá được nữa, tệp không đổi.
    let before = std::fs::read(dir.join("edugame.sqlite")).unwrap();
    let refused = Command::new(env!("CARGO_BIN_EXE_edugame-cli"))
        .arg("nested").arg("delete-stage").arg("t1").arg("--index").arg("0").arg("--data-dir").arg(&dir)
        .output()
        .expect("chạy được edugame-cli");
    assert_eq!(refused.status.code(), Some(1));
    assert!(String::from_utf8_lossy(&refused.stderr).contains("chặng cuối cùng"));
    assert_eq!(std::fs::read(dir.join("edugame.sqlite")).unwrap(), before);

    // Đường đua không phải kho báu ⇒ từ chối rõ ràng.
    let wrong = Command::new(env!("CARGO_BIN_EXE_edugame-cli"))
        .arg("nested").arg("add-stage").arg("g1").arg("--data-dir").arg(&dir)
        .output()
        .expect("chạy được edugame-cli");
    assert_eq!(wrong.status.code(), Some(1));
    assert!(String::from_utf8_lossy(&wrong.stderr).contains("không phải trò kho báu"));
    let _ = std::fs::remove_dir_all(&dir);
}

/// S5g — `nested delete` (đường đua) và `nested stage` (tên + điểm chặng kho báu): xoá được nhưng không xoá câu cuối,
/// đổi tên/điểm mà không đụng câu hỏi bên trong và không tự thêm khoá nối chuỗi.
#[test]
fn cli_xoá_câu_đường_đua_và_sửa_tên_điểm_chặng() {
    use serde_json::json;

    let dir = std::env::temp_dir().join(format!("eg-cli-stage-meta-{}", std::process::id()));
    let _ = std::fs::remove_dir_all(&dir);
    seed(&dir);

    let connection = rusqlite::Connection::open(dir.join("edugame.sqlite")).expect("mở sqlite");
    let race = json!({
        "id": "r1", "title": "Đường đua", "template": "race", "questions": [],
        "race": { "trackLength": 20, "questions": [
            { "id": "rq1", "prompt": "Câu một", "options": [{"id":"a","text":"A"},{"id":"b","text":"B"}], "correctOptionId": "a", "explanation": "" },
            { "id": "rq2", "prompt": "Câu hai", "options": [{"id":"a","text":"A"},{"id":"b","text":"B"}], "correctOptionId": "b", "explanation": "" }
        ] }
    });
    let treasure = json!({
        "id": "t1", "title": "Kho báu", "template": "treasure-hunt", "questions": [],
        "treasureHunt": { "stages": [
            { "id": "s1", "name": "Cổng thành", "story": "…", "points": 10, "attempts": 0,
              "question": { "prompt": "Cổng có mấy nhịp?", "hint": "Đếm", "explanation": "",
                            "options": [{"id":"a","text":"Hai"},{"id":"b","text":"Ba"}], "correctOptionId": "a" } }
        ] }
    });
    for (id, title, template, data) in [("r1", "Đường đua", "race", race), ("t1", "Kho báu", "treasure-hunt", treasure)] {
        connection
            .execute(
                "INSERT INTO games (id, title, subject, grade, topic, template, created_at, updated_at, data_json)
                 VALUES (?1,?2,'','','',?3,'2026-12-01T08:00:00.000Z','2026-12-01T08:00:00.000Z',?4)",
                rusqlite::params![id, title, template, data.to_string()],
            )
            .unwrap();
    }
    drop(connection);

    // Xoá câu đường đua ⇒ còn một câu; xoá tiếp ⇒ từ chối, tệp không đổi.
    let deleted = Command::new(env!("CARGO_BIN_EXE_edugame-cli"))
        .arg("nested").arg("delete").arg("race").arg("r1").arg("--index").arg("0").arg("--data-dir").arg(&dir)
        .output()
        .expect("chạy được edugame-cli");
    assert!(deleted.status.success(), "{}", String::from_utf8_lossy(&deleted.stderr));
    assert!(String::from_utf8(deleted.stdout).unwrap().contains("Câu 1	Câu hai"), "câu sau dồn lên");

    let before = std::fs::read(dir.join("edugame.sqlite")).unwrap();
    let refused = Command::new(env!("CARGO_BIN_EXE_edugame-cli"))
        .arg("nested").arg("delete").arg("race").arg("r1").arg("--index").arg("0").arg("--data-dir").arg(&dir)
        .output()
        .expect("chạy được edugame-cli");
    assert_eq!(refused.status.code(), Some(1));
    assert!(String::from_utf8_lossy(&refused.stderr).contains("câu cuối cùng"));
    assert_eq!(std::fs::read(dir.join("edugame.sqlite")).unwrap(), before);

    // Xoá câu cho KHO BÁU ⇒ từ chối, chỉ đường xoá chặng.
    let treasure_delete = Command::new(env!("CARGO_BIN_EXE_edugame-cli"))
        .arg("nested").arg("delete").arg("treasure").arg("t1").arg("--index").arg("0").arg("--data-dir").arg(&dir)
        .output()
        .expect("chạy được edugame-cli");
    assert_eq!(treasure_delete.status.code(), Some(1));
    assert!(String::from_utf8_lossy(&treasure_delete.stderr).contains("xoá CHẶNG"));

    // Sửa tên + điểm của chặng: đổi nhãn, giữ câu hỏi và gợi ý.
    let renamed = Command::new(env!("CARGO_BIN_EXE_edugame-cli"))
        .arg("nested").arg("stage").arg("t1").arg("--index").arg("0")
        .arg("--name").arg("  Cổng phía Đông  ").arg("--points").arg("25").arg("--data-dir").arg(&dir)
        .output()
        .expect("chạy được edugame-cli");
    assert!(renamed.status.success(), "{}", String::from_utf8_lossy(&renamed.stderr));
    assert!(String::from_utf8(renamed.stdout).unwrap().starts_with("Chặng 1 · Cổng phía Đông	Cổng có mấy nhịp?"));

    let connection = rusqlite::Connection::open(dir.join("edugame.sqlite")).expect("mở lại sqlite");
    let raw: String = connection.query_row("SELECT data_json FROM games WHERE id='t1'", [], |row| row.get(0)).unwrap();
    let value: serde_json::Value = serde_json::from_str(&raw).unwrap();
    let stage = &value["treasureHunt"]["stages"][0];
    assert_eq!(stage["name"], "Cổng phía Đông");
    assert_eq!(stage["points"], 25);
    assert_eq!(stage["question"]["hint"], "Đếm", "câu hỏi trong chặng phải nguyên vẹn");
    assert_eq!(stage["story"], "…");

    // Điểm ngoài khoảng ⇒ từ chối.
    let bad_points = Command::new(env!("CARGO_BIN_EXE_edugame-cli"))
        .arg("nested").arg("stage").arg("t1").arg("--index").arg("0").arg("--points").arg("5000")
        .arg("--data-dir").arg(&dir)
        .output()
        .expect("chạy được edugame-cli");
    assert_eq!(bad_points.status.code(), Some(1));
    assert!(String::from_utf8_lossy(&bad_points.stderr).contains("0–1000"));
    let _ = std::fs::remove_dir_all(&dir);
}

/// S5h — `nested move-stage`: đổi thứ tự chặng THẬT (dựng lại `nextStageId`) khi chuỗi thẳng, và từ chối khi cấu
/// trúc rẽ nhánh. Đây là chỗ dễ làm giả: hoán vị mảng mà không sửa liên kết thì học sinh vẫn đi thứ tự cũ.
#[test]
fn cli_đổi_thứ_tự_chặng_chỉ_khi_chuỗi_thẳng() {
    use serde_json::json;

    let dir = std::env::temp_dir().join(format!("eg-cli-move-stage-{}", std::process::id()));
    let _ = std::fs::remove_dir_all(&dir);
    seed(&dir);

    let connection = rusqlite::Connection::open(dir.join("edugame.sqlite")).expect("mở sqlite");
    let treasure = json!({
        "id": "t1", "title": "Kho báu", "template": "treasure-hunt", "questions": [],
        "treasureHunt": { "stages": [
            { "id": "s1", "name": "Một", "story": "", "points": 10, "attempts": 0, "nextStageId": "s2",
              "question": { "prompt": "Câu 1", "options": [{"id":"a","text":"A"},{"id":"b","text":"B"}], "correctOptionId": "a", "explanation": "" } },
            { "id": "s2", "name": "Hai", "story": "", "points": 10, "attempts": 0, "nextStageId": null,
              "question": { "prompt": "Câu 2", "options": [{"id":"a","text":"A"},{"id":"b","text":"B"}], "correctOptionId": "a", "explanation": "" } }
        ] }
    });
    let branchy = json!({
        "id": "t2", "title": "Rẽ nhánh", "template": "treasure-hunt", "questions": [],
        "treasureHunt": { "stages": [
            { "id": "s1", "name": "Một", "story": "", "points": 10, "attempts": 0, "nextStageId": "s3",
              "question": { "prompt": "Câu 1", "options": [{"id":"a","text":"A"},{"id":"b","text":"B"}], "correctOptionId": "a", "explanation": "" } },
            { "id": "s2", "name": "Hai", "story": "", "points": 10, "attempts": 0, "nextStageId": null,
              "question": { "prompt": "Câu 2", "options": [{"id":"a","text":"A"},{"id":"b","text":"B"}], "correctOptionId": "a", "explanation": "" } },
            { "id": "s3", "name": "Ba", "story": "", "points": 10, "attempts": 0, "nextStageId": null,
              "question": { "prompt": "Câu 3", "options": [{"id":"a","text":"A"},{"id":"b","text":"B"}], "correctOptionId": "a", "explanation": "" } }
        ] }
    });
    for (id, title, data) in [("t1", "Kho báu", treasure), ("t2", "Rẽ nhánh", branchy)] {
        connection
            .execute(
                "INSERT INTO games (id, title, subject, grade, topic, template, created_at, updated_at, data_json)
                 VALUES (?1,?2,'','','','treasure-hunt','2026-12-01T08:00:00.000Z','2026-12-01T08:00:00.000Z',?3)",
                rusqlite::params![id, title, data.to_string()],
            )
            .unwrap();
    }
    drop(connection);

    let moved = Command::new(env!("CARGO_BIN_EXE_edugame-cli"))
        .arg("nested").arg("move-stage").arg("t1").arg("--index").arg("0").arg("--delta").arg("1")
        .arg("--data-dir").arg(&dir)
        .output()
        .expect("chạy được edugame-cli");
    assert!(moved.status.success(), "{}", String::from_utf8_lossy(&moved.stderr));
    let text = String::from_utf8(moved.stdout).expect("stdout UTF-8");
    assert!(text.starts_with("Chặng 1 · Hai"), "chặng 2 phải lên trước: {text}");

    // Điểm mấu chốt: LIÊN KẾT được dựng lại theo thứ tự mới.
    let connection = rusqlite::Connection::open(dir.join("edugame.sqlite")).expect("mở lại sqlite");
    let raw: String = connection.query_row("SELECT data_json FROM games WHERE id='t1'", [], |row| row.get(0)).unwrap();
    let value: serde_json::Value = serde_json::from_str(&raw).unwrap();
    let stages = value["treasureHunt"]["stages"].as_array().unwrap();
    assert_eq!(stages[0]["id"], "s2");
    assert_eq!(stages[0]["nextStageId"], "s1", "chặng đầu phải trỏ tới chặng kế");
    assert!(stages[1]["nextStageId"].is_null(), "chặng cuối là kết thúc");
    assert_eq!(stages[0]["question"]["prompt"], "Câu 2", "câu hỏi đi theo chặng");

    // Rẽ nhánh ⇒ từ chối, tệp không đổi.
    let before = std::fs::read(dir.join("edugame.sqlite")).unwrap();
    let refused = Command::new(env!("CARGO_BIN_EXE_edugame-cli"))
        .arg("nested").arg("move-stage").arg("t2").arg("--index").arg("0").arg("--delta").arg("1")
        .arg("--data-dir").arg(&dir)
        .output()
        .expect("chạy được edugame-cli");
    assert_eq!(refused.status.code(), Some(1));
    assert!(String::from_utf8_lossy(&refused.stderr).contains("chuỗi thẳng"));
    assert_eq!(std::fs::read(dir.join("edugame.sqlite")).unwrap(), before);

    // --delta chỉ nhận ±1.
    let bad = Command::new(env!("CARGO_BIN_EXE_edugame-cli"))
        .arg("nested").arg("move-stage").arg("t1").arg("--index").arg("0").arg("--delta").arg("3")
        .arg("--data-dir").arg(&dir)
        .output()
        .expect("chạy được edugame-cli");
    assert_eq!(bad.status.code(), Some(2));
    let _ = std::fs::remove_dir_all(&dir);
}
