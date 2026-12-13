# Trạng thái dự án

Bàn giao mới nhất nằm ngay trong file này (3 mục gần nhất). Các bàn giao cũ được lưu ở
`docs/handoff/status/` — mỗi ngày một file, nối thêm vào cuối file của ngày đó khi cần.
Quy ước: sau mỗi việc, chèn bàn giao mới ngay dưới tiêu đề "Bàn giao gần nhất"; nếu quá 3 mục,
chuyển mục cũ nhất vào file lưu trữ đúng ngày của nó và cập nhật mục lục.

## Mục lục bàn giao

### #455 — S5d: sửa CẶP GHÉP của trò ghép cặp (luật riêng, không dùng lại được của câu hỏi)

**Việc làm.** `pair_edit_model.rs` — trò ghép cặp **không** có `questions`; nội dung của nó là
`matchingGame.pairs[{id, left, right, …}]`. Vì vậy nó cần bộ luật riêng: đọc, sửa, thêm, xoá cặp.

**Bốn luật (đều có test):**
1. **Trộn:** chỉ `left`/`right` của cặp được sửa. `id`, **các trường tài nguyên của cặp** (thử bằng `emoji: ☀️`)
   và mọi cài đặt trò (`mode`, `connectionTemplate`, `pointsPerPair`) **nguyên vẹn** — kiểm bằng cách đọc lại
   `data_json` từ đĩa.
2. **Không xoá xuống dưới 2 cặp:** trò ghép cặp cần ≥ 2 cặp mới chơi được; bấm nhầm không làm hỏng trò.
3. **Kiểm trước khi ghi:** vế rỗng · vế dài quá 120 ký tự · **hai vế giống nhau** (ghép với chính nó thì vô nghĩa) ⇒
   lỗi, **byte tệp không đổi**.
4. **Đúng loại trò:** gọi `pairs` trên trò trắc nghiệm ⇒ "Trò chơi này không phải trò ghép cặp", **không** tự tạo
   `matchingGame` rỗng.

**Thêm cặp:** cặp mới có nội dung giữ chỗ **hợp lệ ngay** (`Vế trái mới` / `Vế phải mới`) và mã không trùng mã cũ
(`pair1`, `pair2`, …); kiểm bằng tập hợp mã duy nhất.

**CLI:** `pairs list <id>` · `pairs set <id> --index N --left … --right …` · `pairs add <id> [--after N]` ·
`pairs delete <id> --index N` (cột cuối in `có-tài-nguyên` để thấy cặp nào có hình riêng). Cổng
`cli_library_gate` **11 → 12/12**: sửa cặp 0 giữ `id` + `emoji` + `connectionTemplate`, cặp khác không đụng; xoá
một cặp rồi xoá tiếp ⇒ **từ chối**, byte tệp không đổi; hai vế giống nhau ⇒ từ chối; trò trắc nghiệm ⇒ từ chối.

**Đo trên dữ liệu thật:** thư viện thật của máy **không có trò ghép cặp nào** (13 trắc nghiệm + 12 tình huống), nên
phần này chỉ kiểm bằng dữ liệu dựng trong cổng. Ghi lại để không ai tưởng nó đã chạy trên bài thật của giáo viên.

**Đã chạy.** `cargo test --lib` **263 → 269/269** (6 test `pair_edit_model`) · `cli_library_gate` **12/12** ·
`slint_layout_gate` **8/8** · `slint_preview_gate` **2/2** · unit TS **132/132** · `cargo check` mặc định sạch.

**Chưa làm.** Chưa có **trang Cặp ghép trong Slint** (model + CLI đã sẵn; cần một trang thứ năm và cổng bố cục) ·
chưa sửa được câu hỏi của **kho báu** (`treasureHunt.stages[i].question`, khoá giải thích là `explanation`) và
**đường đua** (`race.questions`, cũng `explanation`) — hai khuôn này khác tên khoá nên cần luật riêng, không gộp
vào trang Câu hỏi được.



### #454 — Phát hành v0.5.10 (và một lỗi chặn phát hành do chính các nhát trước tạo ra)

**Việc làm.** Chốt mốc #420–#453: tăng phiên bản ở **sáu chỗ** (`package.json`, `package-lock.json`,
`src-tauri/tauri.conf.json`, `src-tauri/Cargo.toml`, `/health` của `server/index.ts`, `DEFAULT_VERSION` của worker +
test canh nó), chạy lại toàn bộ cổng, dựng bộ cài, viết `docs/releases/v0.5.10.md`, đẩy gateway và tạo release.

**Lỗi chặn phát hành (quan trọng):** `cargo tauri build` **thất bại** với
`failed to find main binary, make sure you have a package > default-run`. Nguyên nhân: các nhát #442/#439 thêm
`[[bin]] edugame-cli` và `[[bin]] slint-preview` vào cùng crate, nên Tauri không biết đâu là binary chính. Sửa:
`default-run = "edugame-studio-tauri"` trong `[package]`. **Nếu không chạy đúng lệnh dựng bản phát hành thì lỗi này
chỉ hiện ra đúng hôm phát hành** — nên `cargo tauri build` (không chỉ `cargo build`) phải nằm trong lần kiểm cuối.

**Đo được.** Gateway `/health` = **0.5.10** sau khi đẩy worker · bộ cài
`EduGame Studio (Tauri)_0.5.10_x64-setup.exe` · **26,71 MiB** · binary phát hành khởi động được với thư mục dữ liệu
mới (chạy 10 giây, không lỗi, rồi tắt).

**Cổng trước khi phát hành.** `tsc` sạch · unit TS **132/132** · `verify:css` **66/66** · `check:renderer-globals`
**0 hàm chưa khai báo** (92/94 tệp, 11212 lời gọi) · `check:ui-test-syntax` 92 tệp không lỗi · `cargo test --lib`
**263/263** · `cli_library_gate` **11/11** · `slint_layout_gate` **8/8** · `slint_preview_gate` **2/2** ·
`cargo check` mặc định sạch · `build:tauri` **214 tệp** · `cargo tauri build` OK.

**Nói rõ bản phát hành này CÓ gì và KHÔNG có gì.** Có: trình chơi tách tiến trình (bật bằng biến môi trường) và ba
lỗi thật đã sửa. **Không** có: giao diện Rust/Slint (prototype dựng riêng, feature tắt), sinh câu hỏi bằng AI trong
ứng dụng, thanh toán.

### #453 — S3 phần 2: transport HTTP THẬT, đo được trên máy chủ giả (không tốn một đồng nào)

**Việc làm.** `ai_http_transport.rs` — mã mạng thật cho `AiService`: dựng POST JSON, gắn `Authorization: Bearer`,
đọc mã trạng thái + thân, tách `Content-Length` **và `chunked`**, đo độ trễ, ánh xạ lỗi. Viết bằng `std::net` nên
không thêm phụ thuộc mới cho prototype.

**Cổng `ai live` đi trọn đường thật trên loopback:** tiến trình test dựng một máy chủ giả (`TcpListener`), chạy
`edugame-cli ai live --url http://127.0.0.1:<cổng>/v1/generate --token-file …`, rồi kiểm **yêu cầu máy chủ nhận
được**: `POST /v1/generate`, header `Bearer token-từ-tệp`, thân `{"kind":"questions", …}`; và kiểm phản hồi được
phân tích thành câu hỏi + in `status 200` + `ms <số thật>`. Không tốn tiền mà vẫn chạy đúng đoạn mã sẽ chạy với
gateway thật.

**Bốn luật:**
1. **Token không nằm trên dòng lệnh** (ai cũng đọc được argv): `--token-file`, và **không có `--url` thì từ chối**
   (mã thoát 2) để không ai vô tình gọi ra Internet.
2. **Mọi lỗi qua `redact`** — test kiểm lỗi 401 giữ được thông báo của máy chủ mà **không** lộ token.
3. **Có thời gian chờ** (`connect_timeout` + `set_read_timeout`); test đo rằng cổng đóng thì trả lỗi nhanh, không treo.
4. **Chỉ nhận `http://`** — prototype **chưa làm TLS**; gọi gateway `https://` là việc của bước sau, và lỗi nói rõ
   điều đó thay vì âm thầm gửi không mã hoá.

**Hai lỗi trong chính test (ghi lại vì dễ tái phạm):** (a) JSON lồng hai lớp tự viết dấu thoát đã hỏng — sửa bằng
`serde_json::json!`; (b) literal nhiều dòng trong mã Rust chỉ có `LF`, còn HTTP cần `\r\n`, nên phản hồi bị coi là
rỗng — sửa bằng escape tường minh trên một dòng.

**Đã chạy.** `cargo test --lib` **258 → 263/263** (5 test transport) · `cli_library_gate` **10 → 11/11** (thêm
`ai live` đường thật) · `slint_layout_gate` **8/8** · `slint_preview_gate` **2/2** · unit TS **132/132** ·
`cargo check` mặc định sạch.

**Chưa làm — và phải nói rõ:** gateway hiện **chưa có** đường `/v1/generate` cho *câu hỏi* (nó chỉ nhận yêu cầu
dựng trò từ bài giảng), gọi thật cần **token đăng nhập** của giáo viên mà CLI không có, và **TLS chưa làm**. Vì vậy
**chưa có lần gọi thật nào** và **chưa đo chi phí thật** của một lần sinh câu hỏi. Nút "Sinh câu hỏi" trong Slint
chưa có.
