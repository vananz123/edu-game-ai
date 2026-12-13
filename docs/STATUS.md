# Trạng thái dự án

Bàn giao mới nhất nằm ngay trong file này (3 mục gần nhất). Các bàn giao cũ được lưu ở
`docs/handoff/status/` — mỗi ngày một file, nối thêm vào cuối file của ngày đó khi cần.
Quy ước: sau mỗi việc, chèn bàn giao mới ngay dưới tiêu đề "Bàn giao gần nhất"; nếu quá 3 mục,
chuyển mục cũ nhất vào file lưu trữ đúng ngày của nó và cập nhật mục lục.

## Mục lục bàn giao

### #445 — Thẻ thư viện của prototype Slint nói được "đã chơi mấy lượt · cao nhất bao nhiêu"

**Việc làm.** Thẻ trong bản WebView có câu ấy từ lâu; prototype Rust mới chỉ có tên + loại + số câu. Nay mỗi thẻ
Slint có **dòng thứ ba** lấy từ `SessionService` (module của #443, không đọc SQL tại chỗ):

| Dữ liệu thật trên máy | Câu hiện ra |
| --- | --- |
| trò đã chơi 1 lượt, 100/100 | `đã chơi 1 lượt · cao nhất 100/100` |
| trò chưa có phiên | `chưa có lượt chơi nào` |

`stats_label` là hàm thuần, có test cho **bốn trạng thái dễ sai**: chưa chơi · đúng **1 lượt** (số ít, không
"1 lượt chơi") · nhiều lượt kèm mẫu số · mẫu số 0 của dữ liệu cũ (không được hiện "cao nhất 0/0").

**Đã chạy.** `cargo test --lib session_model` **8/8** · cổng bố cục
`cargo test --features slint-preview --test slint_layout_gate` **2/2** (thêm `stats-text` vào danh sách phần tử
phải nằm trong khung, ở cả 900×600 và 620×420) · ảnh chụp xác nhận dòng xanh hiện đúng, không bị cắt.

**Quan sát chưa xử lý.** Trong ảnh chụp có một **vệt dọc mảnh ở mép phải thẻ đầu** (nghi là track cuộn của
`ScrollView`). Nó không cắt chữ và không làm cổng đỏ, nhưng là thứ người dùng sẽ thấy — ghi lại để xử lý khi làm
đẹp S4, không phải bỏ qua.

**Còn lại:** `AiService` bằng Rust (S3 nốt) · tương tác trong prototype (chọn thẻ, mở chi tiết) · các trang còn
lại của S4 (Cài đặt, Editor, Wizard).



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
