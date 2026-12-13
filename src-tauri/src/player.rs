// #423 — TIẾN TRÌNH PLAYER (S1 của `docs/PLAN_SLINT_PLAYER_SPLIT.md`).
//
// Cùng một file `.exe`, hai chế độ:
//   * không có `--player`  ⇒ ứng dụng chính (thư viện, editor, AI, SQLite);
//   * có `--player`        ⇒ tiến trình CHỈ chơi game. Không mở thư viện, không mở SQLite,
//                            không nhận `library:*` nào trừ đúng một kênh kết quả.
//
// Vì sao vẫn là cùng một exe (và chưa phải `edugame-player.exe` riêng): `cargo tauri build` sinh một
// bộ cài cho một crate; tách crate thứ hai là việc của S1.3 khi bộ tài nguyên đã được tỉa. Ở đây cái
// được đo là **ranh giới tiến trình**: cùng binary nhưng khác chế độ, khác state, khác quyền — và một
// cửa sổ chính không hề tạo WebView nào cho tới khi bấm "Chơi".
//
// IPC: ống chuẩn của tiến trình con (stdin/stdout), mỗi dòng một JSON object.
//   * Vì sao không dùng named pipe: `std` của Rust không tạo được pipe server trên Windows, và thêm
//     một crate WinAPI chỉ cho việc này là cái giá không cần trả. Stdin/stdout của tiến trình con
//     **chặt hơn** named pipe: không tiến trình nào khác cùng người dùng mở được, không có tên để dò,
//     và tiến trình con không có đường nào để nghe thêm ai.
//   * Vì sao không truyền snapshot qua dòng lệnh: dòng lệnh đọc được từ Task Manager và từ mọi tiến
//     trình cùng người dùng; snapshot chứa toàn bộ nội dung giáo án của giáo viên.
use std::io::{BufRead, BufReader, Write};
use std::process::{Child, Command, Stdio};
use std::sync::Mutex;

use serde_json::{json, Value};
use tauri::{AppHandle, Emitter, Manager};

/// Cờ chọn chế độ. Có mặt ⇒ tiến trình này là player.
pub const PLAYER_ARG: &str = "--player";

/// #428 — cờ mở đường "Chơi" qua tiến trình player trong SẢN PHẨM. Mặc định TẮT: nút "Chơi" vẫn chạy
/// sân chơi ngay trong cửa sổ chính như trước, để còn đường quay lại nếu player có lỗi trên máy giáo viên.
/// Bật bằng biến môi trường `EDUGAME_PLAYER_UI=1` (đọc một lần, lúc khởi động).
pub fn ui_enabled() -> bool {
    std::env::var("EDUGAME_PLAYER_UI")
        .map(|value| value.trim() == "1")
        .unwrap_or(false)
}

pub fn is_player_process() -> bool {
    std::env::args().any(|arg| arg == PLAYER_ARG)
}

/// Tiến trình con đang chạy (tối đa một — đúng luật "một cửa sổ chơi" của kế hoạch).
#[derive(Default)]
pub struct PlayerSlot(pub Mutex<Option<Child>>);

/// Trạng thái phiên ở phía ỨNG DỤNG CHÍNH.
#[derive(Default, Clone)]
pub struct PlayerStatus {
    pub running: bool,
    pub game_id: String,
}

#[derive(Default)]
pub struct PlayerState(pub Mutex<PlayerStatus>);

fn set_status(app: &AppHandle, running: bool, game_id: &str) {
    if let Some(state) = app.try_state::<PlayerState>() {
        if let Ok(mut status) = state.0.lock() {
            status.running = running;
            status.game_id = game_id.to_string();
        }
    }
    let _ = app.emit(
        "player-status",
        json!({ "running": running, "gameId": game_id }),
    );
}

/// Đọc một trò chơi từ thư viện. Trả `Err` khi không có — app chính KHÔNG được mở player với một
/// snapshot rỗng rồi để giáo viên nhìn màn hình trắng.
fn read_game(app: &AppHandle, game_id: &str) -> Result<Value, String> {
    let library = crate::api::get_library(app.clone())?;
    let games = library
        .get("games")
        .and_then(Value::as_array)
        .cloned()
        .unwrap_or_default();
    games
        .into_iter()
        .find(|game| game.get("id").and_then(Value::as_str) == Some(game_id))
        .ok_or_else(|| format!("Không tìm thấy trò chơi {game_id} trong thư viện."))
}

/// Kiểm tối thiểu trước khi mở player: sai cấu trúc thì nói ngay trong app chính, không mở một cửa
/// sổ chơi rỗng. (Luật đầy đủ vẫn là luật của engine lúc chơi; đây là cửa chặn của ranh giới tiến
/// trình, không phải bản sao thứ hai của bộ kiểm định.)
fn validate_snapshot(game: &Value) -> Result<(), String> {
    let template = game.get("template").and_then(Value::as_str).unwrap_or("");
    if template.is_empty() {
        return Err("Trò chơi không có loại (template).".into());
    }
    let has = |key: &str| {
        game.get(key)
            .and_then(Value::as_array)
            .map(|items| !items.is_empty())
            .unwrap_or(false)
    };
    let ok = match template {
        "quiz" | "scenario" => has("questions"),
        "matching" => game
            .get("matchingGame")
            .and_then(|m| m.get("pairs"))
            .and_then(Value::as_array)
            .map(|pairs| pairs.len() >= 2)
            .unwrap_or(false),
        "treasure-hunt" => game
            .get("treasureHunt")
            .and_then(|t| t.get("stages"))
            .and_then(Value::as_array)
            .map(|stages| {
                stages
                    .first()
                    .and_then(|stage| stage.get("question"))
                    .map(|q| !q.is_null())
                    .unwrap_or(false)
            })
            .unwrap_or(false),
        "race" => game
            .get("race")
            .and_then(|race| race.get("questions"))
            .and_then(Value::as_array)
            .map(|questions| !questions.is_empty())
            .unwrap_or(false),
        other => return Err(format!("Loại trò chơi chưa hỗ trợ trong player: {other}")),
    };
    if !ok {
        return Err("Trò chơi chưa đủ dữ liệu để chơi. Hãy chỉnh sửa và lưu lại.".into());
    }
    Ok(())
}

/// Câu lệnh "Chơi": nhận **id** (đọc trò từ thư viện) hoặc **snapshot** (trò không nằm trong thư viện — ví dụ
/// một CHẶNG của Bài học trò chơi), xác thực, rồi mở đúng MỘT tiến trình player và gửi snapshot qua stdin.
/// (Lệnh Tauri tương ứng nằm ở `api.rs` — hợp đồng kênh cần đúng một hàm cho mỗi kênh.)
///
/// Vì sao nhận cả snapshot: chặng của bài học sống trong `game_lessons` (id `lesson-stage-N`), **không** có
/// trong `games`; đọc theo id sẽ ra "Không tìm thấy trò chơi" — và đó là lỗi giữa giờ dạy, không phải lỗi cấu
/// hình. Snapshot vẫn đi qua CÙNG `validate_snapshot` như đường id.
pub async fn player_launch(app: AppHandle, target: Value) -> Result<Value, String> {
    {
        let state = app.state::<PlayerState>();
        let status = state.0.lock().map_err(|_| "player state hỏng")?;
        if status.running {
            return Err("Một ván chơi đang mở. Hãy đóng cửa sổ chơi trước.".into());
        }
    }
    // Hai hình dạng: chuỗi id (thẻ thư viện) hoặc `{ gameId, game }` (chặng bài học, trò chưa lưu).
    let (game_id, snapshot_game) = match &target {
        Value::String(id) => (id.clone(), None),
        Value::Object(map) => {
            let id = map.get("gameId").and_then(Value::as_str).unwrap_or("").to_string();
            let game = map.get("game").cloned();
            match game {
                Some(game) if game.is_object() => (id, Some(game)),
                _ => (id, None),
            }
        }
        _ => (String::new(), None),
    };
    let game = match snapshot_game {
        Some(game) => game,
        None => read_game(&app, &game_id)?,
    };
    let game_id = if game_id.is_empty() {
        game.get("id").and_then(Value::as_str).unwrap_or("snapshot").to_string()
    } else {
        game_id
    };
    validate_snapshot(&game)?;

    let exe = std::env::current_exe().map_err(|error| format!("Không đọc được đường dẫn ứng dụng: {error}"))?;
    let started_at = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|d| d.as_millis())
        .unwrap_or(0);

    let mut command = Command::new(exe);
    command
        .arg(PLAYER_ARG)
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .stderr(Stdio::null());
    // Cổng gỡ lỗi RIÊNG cho cửa sổ chơi, chỉ khi biến môi trường có mặt (cổng UI dùng để đo tiến
    // trình con). Bản phát hành không có biến này ⇒ player không mở cổng nào.
    if let Ok(port) = std::env::var("EDUGAME_PLAYER_DEBUG_PORT") {
        let profile = std::env::var("EDUGAME_PLAYER_PROFILE")
            .unwrap_or_else(|_| std::env::temp_dir().join("edugame-player-webview").to_string_lossy().to_string());
        command
            .env("WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS", format!("--remote-debugging-port={port}"))
            .env("WEBVIEW2_USER_DATA_FOLDER", profile)
            // Player không được thừa hưởng cổng gỡ lỗi của cửa sổ chính: hai WebView2 cùng cổng là
            // một trong hai không lên được.
            .env_remove("EDUGAME_AI_GATEWAY_URL");
    }
    let mut child = command
        .spawn()
        .map_err(|error| format!("Không mở được cửa sổ chơi: {error}"))?;

    // Snapshot đi qua stdin của CHÍNH tiến trình con: không dòng lệnh, không tệp tạm, không cổng mạng.
    let open = json!({
        "type": "open",
        "protocol": 1,
        "gameId": game_id,
        "game": game,
        "startedAtMs": started_at,
    });
    if let Some(stdin) = child.stdin.as_mut() {
        let mut line = serde_json::to_string(&open).map_err(|error| error.to_string())?;
        line.push('\n');
        stdin
            .write_all(line.as_bytes())
            .and_then(|_| stdin.flush())
            .map_err(|error| format!("Không gửi được dữ liệu cho cửa sổ chơi: {error}"))?;
    }
    let stdout = child.stdout.take().ok_or("Cửa sổ chơi không có ống kết quả")?;
    let pid = child.id();

    // Một luồng đọc kết quả: player là tiến trình NGẮN SỐNG, và nó chỉ nói hai thứ — "ready" và "result".
    let worker = app.clone();
    let game_id_for_thread = game_id.clone();
    std::thread::spawn(move || {
        let reader = BufReader::new(stdout);
        let mut saved: Option<Value> = None;
        for line in reader.lines() {
            let Ok(line) = line else { break };
            let Ok(message) = serde_json::from_str::<Value>(&line) else { continue };
            match message.get("type").and_then(Value::as_str) {
                Some("ready") => {
                    let _ = worker.emit("player-ready", json!({ "gameId": game_id_for_thread }));
                }
                Some("result") => {
                    let session = message.get("session").cloned().unwrap_or(Value::Null);
                    // Kết quả chỉ được ghi bởi ỨNG DỤNG CHÍNH — đúng một đường, đúng kênh đang dùng.
                    match crate::library::run(&worker, "library:save-session", &[session]) {
                        Ok(stored) => {
                            saved = Some(stored.clone());
                            let _ = worker.emit(
                                "player-result",
                                json!({ "gameId": game_id_for_thread, "session": stored }),
                            );
                        }
                        Err(error) => {
                            let _ = worker.emit(
                                "player-error",
                                json!({ "gameId": game_id_for_thread, "message": error }),
                            );
                        }
                    }
                }
                Some("error") => {
                    let text = message.get("message").and_then(Value::as_str).unwrap_or("lỗi không rõ");
                    let _ = worker.emit("player-error", json!({ "message": text }));
                }
                _ => {}
            }
        }
        // Player đóng (bình thường hay bất thường) đều dừng ở đây: trả cửa sổ chính về trạng thái
        // "không có ván chơi" và nói rõ kết quả đã lưu hay chưa.
        let _ = worker.emit(
            "player-closed",
            json!({ "gameId": game_id_for_thread, "saved": saved.is_some() }),
        );
        set_status(&worker, false, "");
        if let Some(slot) = worker.try_state::<PlayerSlot>() {
            if let Ok(mut guard) = slot.0.lock() {
                if let Some(mut child) = guard.take() {
                    let _ = child.wait();
                }
            }
        }
    });

    if let Some(slot) = app.try_state::<PlayerSlot>() {
        if let Ok(mut guard) = slot.0.lock() {
            *guard = Some(child);
        }
    }
    set_status(&app, true, &game_id);
    Ok(json!({ "ok": true, "pid": pid, "gameId": game_id }))
}

/// Trạng thái phiên player cho cửa sổ chính (nút "Chơi" cần biết để không mở hai ván).
pub fn player_status(app: AppHandle) -> Value {
    let running = app
        .try_state::<PlayerState>()
        .and_then(|state| state.0.lock().ok().map(|status| status.running))
        .unwrap_or(false);
    json!({ "running": running })
}

/// Đóng player từ cửa sổ chính ("Dừng ván chơi").
pub fn player_stop(app: AppHandle) -> Value {
    if let Some(slot) = app.try_state::<PlayerSlot>() {
        if let Ok(mut guard) = slot.0.lock() {
            if let Some(child) = guard.as_mut() {
                let _ = child.kill();
            }
        }
    }
    set_status(&app, false, "");
    json!({ "ok": true })
}

// ─────────────────────────── phía PLAYER (tiến trình con) ───────────────────────────

/// Snapshot đã nhận từ ứng dụng chính. Đọc đúng MỘT lần: một tiến trình = một ván chơi.
#[derive(Default)]
pub struct Snapshot(pub Mutex<Option<Value>>);

/// Player hỏi "ván chơi của tôi đâu" — cửa duy nhất để lấy dữ liệu chơi.
#[tauri::command]
pub fn player_bootstrap(state: tauri::State<Snapshot>) -> Result<Value, String> {
    let mut slot = state.0.lock().map_err(|_| "snapshot hỏng")?;
    if let Some(snapshot) = slot.as_ref() {
        return Ok(snapshot.clone());
    }
    // Chặn tối đa 5 s: nếu ứng dụng chính chết trước khi kịp gửi, player không được treo vô hạn.
    let (tx, rx) = std::sync::mpsc::channel();
    std::thread::spawn(move || {
        let stdin = std::io::stdin();
        let mut line = String::new();
        let _ = stdin.lock().read_line(&mut line);
        let _ = tx.send(line);
    });
    let line = rx
        .recv_timeout(std::time::Duration::from_secs(5))
        .map_err(|_| "Không nhận được dữ liệu ván chơi".to_string())?;
    let snapshot: Value = serde_json::from_str(line.trim())
        .map_err(|error| format!("Dữ liệu ván chơi không đọc được: {error}"))?;
    *slot = Some(snapshot.clone());
    Ok(snapshot)
}

/// Gửi một dòng JSON cho ứng dụng chính rồi (tuỳ chọn) thoát.
pub fn send_line(message: &Value, then_exit: bool) {
    let text = match serde_json::to_string(message) {
        Ok(text) => text,
        Err(_) => return,
    };
    {
        let stdout = std::io::stdout();
        let mut lock = stdout.lock();
        let _ = writeln!(lock, "{text}");
        let _ = lock.flush();
    }
    if then_exit {
        std::process::exit(0);
    }
}

/// Kênh kết quả của player: nhận đúng payload `saveSession` mà renderer đang dựng, chuyển nguyên văn
/// cho ứng dụng chính (nơi DUY NHẤT ghi SQLite), rồi tự thoát.
pub fn finish(session: Value) {
    send_line(&json!({ "type": "result", "session": session }), true);
}

/// Đóng cửa sổ chơi mà KHÔNG gửi kết quả (giáo viên bấm ✕). Tiến trình kết thúc ngay; ứng dụng
/// chính thấy ống đóng và phát `player-closed` với `saved: false`.
#[tauri::command]
pub fn player_abort() {
    std::process::exit(0);
}

/// Lệnh duy nhất mà player được gọi để trả kết quả. Không có tham số kênh, không có `args`: một
/// tiến trình chơi chỉ có MỘT việc để nói với ứng dụng chính.
#[tauri::command]
pub fn player_finish(session: Value) {
    finish(session);
}

