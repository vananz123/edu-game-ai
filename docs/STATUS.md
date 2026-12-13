# Trạng thái dự án

Bàn giao mới nhất nằm ngay trong file này (3 mục gần nhất). Các bàn giao cũ được lưu ở
`docs/handoff/status/` — mỗi ngày một file, nối thêm vào cuối file của ngày đó khi cần.
Quy ước: sau mỗi việc, chèn bàn giao mới ngay dưới tiêu đề "Bàn giao gần nhất"; nếu quá 3 mục,
chuyển mục cũ nhất vào file lưu trữ đúng ngày của nó và cập nhật mục lục.

## Mục lục bàn giao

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

### #451 — S5c: ô GIẢI THÍCH trên giao diện + đổi THỨ TỰ câu; ba lần cổng bố cục bắt lỗi thật

**Việc làm.** Trang Câu hỏi có thêm ô **Giải thích khi trả lời** (`q-explain-input`) và hai nút **Lên / Xuống**.
Với ô giải thích, giao diện **giờ** gửi `Some(explain)` — trước đó nó cố ý gửi `None` để không xoá mất lời giải
thích (#449); nay để trống nghĩa là giáo viên **chủ ý** xoá, và model bỏ hẳn khoá đó.

**Mô hình `move_question`:** `-1` lên, `+1` xuống, `swap` hai câu (mã câu đi theo câu, không theo vị trí), và
**không tự kẹp** ở đầu/cuối — báo "Câu này đã ở đầu/cuối danh sách." để giáo viên biết nút không làm gì thay vì
tưởng đã đổi. CLI: `games move-question <id> --index N --delta -1|1` (delta khác ±1 ⇒ mã thoát 2).

**Cổng bắt ba lỗi bố cục, cùng một gốc:**
1. **Nút Lên/Xuống lọt vào hàng 2** (Xoá + Lên + Xuống + Xong = 430px) ⇒ ô nhập tràn phải (`x=524 w=430` trên
   cửa sổ 900). Sửa: hàng thứ ba riêng cho Lên/Xuống.
2. **Form cao quá khung** ở 900×600 ⇒ hàng nút cuối bị cắt dưới (`q-up-btn` y=598). Sửa: bốn nhãn rời thành
   `placeholder-text` + `padding`/`spacing` gọn lại (bớt ~80px chiều cao).
3. **Vòng lặp binding** khi thử `width: q-page.width - 324px` / `root.width - 524px` cho thẻ form — mọi cách lấy bề
   rộng từ layout đều lặp (lần thứ tư trong dự án). Cách đúng ở đây là **để layout tự chia** và bỏ hẳn bề rộng ép.

**Bài học ghi lại:** "thẻ tràn" không phải lỗi của thẻ — nó là **một hàng con quá rộng** hoặc **một nhãn Text không
có `min-width: 0`**. Cách tìm nhanh: đặt id cho thẻ và từng hàng con rồi in `absolute_position()/size()` của các
phần tử đó trong cổng (đã làm ở lượt này), thay vì đoán.

**Đã chạy.** `cargo test --lib` **248 → 250/250** · `cli_library_gate` **8 → 9/9** · `slint_layout_gate` **7 → 8/8**
(lần lượt với chuột thật cho cả Lên và Xuống) · `slint_preview_gate` **2/2** · unit TS **132/132** · `cargo check`
mặc định sạch. Ảnh `tests/ui/shots/slint-questions-move.png`: sáu nút ba hàng, ô giải thích có placeholder, không
gì bị cắt.

**Chưa làm.** Chưa sửa được trò ghép cặp/kho báu/đường đua (mỗi loại một khuôn dữ liệu) · `AiService` bằng Rust.
