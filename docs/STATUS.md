# Trạng thái dự án

Bàn giao mới nhất nằm ngay trong file này (3 mục gần nhất). Các bàn giao cũ được lưu ở
`docs/handoff/status/` — mỗi ngày một file, nối thêm vào cuối file của ngày đó khi cần.
Quy ước: sau mỗi việc, chèn bàn giao mới ngay dưới tiêu đề "Bàn giao gần nhất"; nếu quá 3 mục,
chuyển mục cũ nhất vào file lưu trữ đúng ngày của nó và cập nhật mục lục.

## Mục lục bàn giao

### #444 — S3d: `LessonService` bằng Rust (bài học + tiến trình chặng) và 5 test riêng

**Việc làm.** Dịch vụ thứ ba của S3, thứ mà trang "Bài học trò chơi" (S4) cần cho mỗi thẻ: *bài gồm mấy chặng,
đã xong mấy chặng, tổng bao nhiêu phút*. `src-tauri/src/lesson_ro_model.rs` đọc **hai bảng thật** — nội dung ở
`game_lessons`, tiến trình ở `game_lesson_progress` — đúng ranh giới #385 (nội dung ≠ tiến trình), **chỉ đọc**.

- Tiến trình đọc **một lượt** thành bản đồ rồi ghép theo `lesson_id` (không N+1 cho mỗi bài).
- `completed_stages` đếm chặng `status = "completed"`; dữ liệu lạ (thiếu `stages`, sai kiểu, rỗng) trả **0** —
  mục lục hiện "chưa chạy chặng nào" thay vì bịa tiến trình.
- `progress_label` là một hàm thuần có test: `chưa chạy chặng nào · 3 chặng` / `đã xong 2/3 chặng` /
  `đã xong 3/3 chặng`, và **rỗng** khi bài không có chặng.
- Bảng tiến trình **chưa tồn tại** (máy vừa cài) vẫn đọc được bài học, chỉ là 0 chặng xong.

**Đo trên dữ liệu thật.** `edugame-cli lessons list` chạy trên máy này không lỗi (hiện 0 dòng sau lượt dọn của
cổng — đúng, vì các bài học của cổng đã bị xoá).

**Đã chạy.** `cargo test --lib` **224/224** (thêm 5 test của `lesson_ro_model`) ·
`cargo test --test cli_library_gate` **5/5** (thêm 1: `lessons list` ghép đúng tiến trình, cột đúng thứ tự,
"đã xong 2/3 chặng").

**Còn lại của S3:** `AiService` bằng Rust (hiện là TypeScript trong `deno_core`) — cỡ tuần và rủi ro cao hơn ba
dịch vụ đã làm, vì nó chạm mạng + khoá + hạn mức.



### #443 — S3c: `SessionService` bằng Rust (đọc bảng phiên) + CLI và 7 test riêng

**Việc làm.** Dịch vụ thứ hai của S3 là dịch vụ mà trang Thư viện (S4) cần **ngay**: mỗi thẻ trò phải nói
"đã chơi mấy lượt, cao nhất bao nhiêu". Nay nó có bản Rust: `src-tauri/src/session_model.rs`.

- Đọc bảng thật `sessions(id, created_at, data_json)` — **chỉ đọc**; ghi phiên vẫn do app chính (một nguồn sự
  thật, quyết định #423).
- Làm phẳng mọi trường (`gameId`, `playerName`, `points/max`, `percent`, `correct/total`, `durationSeconds`, ngày
  thân thiện) để tầng giao diện/báo cáo không phải chạm JSON.
- **Luật dữ liệu cũ được xử lý tường minh:** thiếu `percent` thì **tính lại** từ points/max (3/4 ⇒ 75 %, không
  phải 0 %); `percent` rác bị **kẹp** 0–100; điểm dạng chuỗi vẫn đọc được; JSON hỏng **bỏ dòng**, không làm sập
  danh sách; giới hạn mặc định 1000 dòng (bảng này phình theo số lượt của cả lớp).
- `stats_for_game` trả `plays` + `best_points/best_max` (đi kèm mẫu số để câu "cao nhất 9/12" luôn đọc được).

**CLI (chứng minh không cần WebView).** `edugame-cli sessions list [--game <id>] [--limit <n>]` và
`edugame-cli sessions stats <id>`. Đo trên dữ liệu thật của máy: `sessions list --limit 3` in 3 phiên mới nhất
(`session_mxftpeh7… · lesson-stage-4 · 0/400 · 0 · 4 ngày trước`), `sessions stats <trò>` trả `0 · 0/0` cho trò
chưa có phiên.

**Đã chạy.** `cargo test --lib` **219/219** (thêm 7 test của `session_model`) ·
`cargo test --test cli_library_gate` **4/4** (thêm 2: thứ tự mới-nhất-trước + lọc/limit; và thống kê đúng
số lượt/điểm cao nhất, kể cả trò chưa chơi) · unit TS **132/132**.

**Còn lại của S3:** `LessonService` và `AiService` bằng Rust (hiện là TypeScript trong `deno_core`) — cỡ tuần;
sau đó S4 mới là giao diện.

### #442 — S3 bắt đầu: dịch vụ thư viện gọi được **không cần WebView** (và có cổng chứng minh)

**Tiêu chí dừng của S3** là "service gọi được mà không cần WebView". Bước nhỏ nhất chứng minh được điều đó mà
không cần viết lại 17 134 dòng service: một **CLI** dùng đúng module dữ liệu với prototype Slint, không Tauri,
không Slint, không cửa sổ.

- `src-tauri/src/bin/edugame_cli.rs` — `edugame-cli library list [--data-dir …]`, mỗi dòng một trò, cột ngăn
  bằng TAB: `id · title · meta · updated`.
- `LibraryRowData` nay mang **`id`** (`games.id`): mọi thao tác tiếp theo (mở/sửa/xoá) cần nó, nên nó thuộc
  model chứ không để tầng giao diện đọc lại lần nữa.
- Cổng `src-tauri/tests/cli_library_gate.rs` — **2/2**: (1) gieo 2 trò vào SQLite tạm ⇒ CLI in đúng 2 dòng, có
  mã trò, meta đúng đơn vị đếm ("Trắc nghiệm · 2 câu", "Ghép cặp · 2 **cặp**"); (2) máy chưa có thư viện ⇒ thoát
  **mã 1** với câu "chưa có cơ sở dữ liệu", không im lặng trả 0.

**Đo trên dữ liệu thật:** `edugame-cli library list` in **25 trò** của máy này, không mở cửa sổ nào.

**Ba cổng của giao diện Rust nay đủ bộ:** dữ liệu (`slint_model` **8/8**) · khởi động (`slint_preview_gate`
**2/2**) · bố cục (`slint_layout_gate` **2/2**, có đối chứng âm) · cộng cổng dịch vụ này **2/2**.

**Còn lại của S3 (chưa làm, cỡ tuần):** `LessonService`, `AiService`, `SessionService` bằng Rust — hiện chúng
vẫn là TypeScript trong `deno_core`; sau đó S4–S6 mới là viết lại UI.
