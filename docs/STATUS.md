# Trạng thái dự án

Bàn giao mới nhất nằm ngay trong file này (3 mục gần nhất). Các bàn giao cũ được lưu ở
`docs/handoff/status/` — mỗi ngày một file, nối thêm vào cuối file của ngày đó khi cần.
Quy ước: sau mỗi việc, chèn bàn giao mới ngay dưới tiêu đề "Bàn giao gần nhất"; nếu quá 3 mục,
chuyển mục cũ nhất vào file lưu trữ đúng ngày của nó và cập nhật mục lục.

## Mục lục bàn giao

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

### #452 — S3 phần 1: `AiService` bằng Rust, kiểm được **không cần mạng**

**Việc làm.** `ai_service_model.rs` — mảnh cuối của S3, nhưng nhát này **cố ý chưa gọi mạng**. Mọi thứ nguy hiểm
của AI đều nằm quanh lời gọi mạng (prompt sai, phân tích JSON sai, **rò khoá vào log/lỗi**), và cả ba kiểm được
offline. Nối HTTP là bước sau, khi ba chỗ ấy đã có test.

**Bốn luật (đều có test):**
1. **Cấu hình phải thật:** đọc `settings.json` (qua `settings_view_model::read_view`) và **từ chối** khi ngoại
   tuyến · chưa có khoá · chưa chọn mô hình · tệp cài đặt hỏng · số câu ngoài 1–20 · chủ đề rỗng.
2. **Khoá không bao giờ đi ra ngoài:** mọi lỗi và mọi dòng in đều qua `redact` — che khoá đã biết **và** che cả
   mẫu `AIza…` (khoá Google) khi ta không biết khoá cụ thể.
3. **Phản hồi của mô hình là DỮ LIỆU KHÔNG TIN ĐƯỢC:** đọc JSON (chịu được ```json fence và lời dẫn Việt), rồi
   **loại** từng câu sai khuôn — nội dung rỗng, dưới 2 phương án, quá 6, đáp án ngoài danh sách, phương án trùng.
   Không câu nào dùng được ⇒ lỗi nói rõ ("N câu bị loại vì sai khuôn"), **không** im lặng trả danh sách rỗng.
4. **Nhận cả hai khuôn thật:** `options` dạng chuỗi hoặc `{id,text}`, và `correct_index` hoặc `correctOptionId`
   (ánh xạ id → chỉ số). Trả nhiều hơn số đặt thì **cắt bớt**.

**Cổng gọi mạng là một trait** (`AiTransport`) nên test dùng bản giả: `generate()` chạy trọn hai bước *chuẩn bị →
phân tích* mà không mở socket nào. Đây cũng là cách kiểm "lỗi transport chứa khoá thì ra ngoài đã bị che".

**CLI (đo được, không cần mạng):**
`ai prepare --topic … [--subject --grade --count]` in mô hình + prompt + dòng "chưa gọi mạng";
`ai parse --file <phản hồi đã lưu>` kiểm một phản hồi thật trên đĩa. Cả hai chạy trên `settings.json` thật của máy:
`model gemini-3.5-flash-lite · mode online`.

**Đã chạy.** `cargo test --lib` **250 → 258/258** (8 test mới cho `ai_service_model`) · `cli_library_gate`
**9 → 10/10** (thêm test: prepare đúng mô hình, ngoại tuyến bị từ chối, thiếu khoá bị từ chối, parse phản hồi có
fence, parse rác báo lỗi) · unit TS **132/132** · `cargo check` mặc định sạch.

**Chưa làm (và phải làm trước khi bật):** chưa có transport HTTP thật (Gemini/gateway) · chưa đếm/hạn mức theo tài
khoản · chưa có nút "Sinh câu hỏi" trong giao diện Slint · chưa đo chi phí một lần sinh.
