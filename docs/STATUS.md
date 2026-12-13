# Trạng thái dự án

Bàn giao mới nhất nằm ngay trong file này (3 mục gần nhất). Các bàn giao cũ được lưu ở
`docs/handoff/status/` — mỗi ngày một file, nối thêm vào cuối file của ngày đó khi cần.
Quy ước: sau mỗi việc, chèn bàn giao mới ngay dưới tiêu đề "Bàn giao gần nhất"; nếu quá 3 mục,
chuyển mục cũ nhất vào file lưu trữ đúng ngày của nó và cập nhật mục lục.

## Mục lục bàn giao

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

### #450 — S5b: THÊM và XOÁ CÂU HỎI, với luật "không xoá câu cuối cùng"

**Việc làm.** Trang Câu hỏi có thêm **Thêm câu** và **Xoá câu**. Một giáo viên giờ dựng được bài từ đầu trong giao
diện Rust: thêm câu → sửa nội dung/phương án/đáp án → lưu.

**Bốn luật (đều có test):**
1. **Câu mới phải HỢP LỆ ngay:** `prompt = "Câu hỏi mới"`, hai phương án `Phương án A/B`, đáp án đúng là A. Cố ý
   không tạo câu rỗng — câu rỗng làm trò không chơi được, còn ba chữ kia thì giáo viên thấy ngay là phải sửa.
2. **Không xoá câu cuối cùng** (`"Không xoá được câu cuối cùng — trò chơi sẽ không còn câu nào để chơi."`): bấm
   nhầm hai lần không được làm mất cả trò. Muốn bỏ hết thì xoá trò (đường khác, có xác nhận).
3. **Mã câu mới không trùng** (`q1`, `q2`, …): mã cũ giữ nguyên, chỉ cấp mã cho câu mới.
4. **Thêm vào danh sách RỖNG thì ĐƯỢC** — đó là đường sửa một trò hỏng (dữ liệu thật có trò 0 phương án), không
   phải lỗi. Ghi lại vì đây là chỗ dễ "sửa" thành chặn nhầm.

**Giao diện:** nút **Xoá câu** phải bấm **hai lần** — lần đầu chỉ bật `delete-armed` (nút đổi thành "Xoá thật?" màu
đỏ), lần thứ hai mới gọi sản phẩm. Cổng `slint_layout_gate` (6 → **7/7**) kiểm bằng chuột thật: *lần bấm đầu
**không** được xoá gì*, lần hai xoá đúng câu đang chọn và tắt chế độ chờ. Sau khi thêm/xoá, form chuyển sang câu
kế tiếp chứ không trỏ vào câu đã mất.

**Một lỗi bố cục cổng bắt được ngay:** bốn nút trên một hàng (440px + đệm) làm thẻ phình ra và **ô "Nội dung câu
hỏi" tràn phải** (`x=524 w=440` trên cửa sổ 900) — đúng loại lỗi #446. Sửa bằng **hai hàng** (Lưu/Thêm, Xoá/Xong);
cổng xanh lại và ảnh chụp xác nhận bốn nút nằm gọn trong thẻ.

**CLI:** `games add-question <id> [--after N]` (bỏ trống = cuối, `-1` = đầu) và `games delete-question <id>
--index N`. Cổng `cli_library_gate` (7 → **8/8**): thêm ⇒ 3 câu, câu mới ở cuối và hợp lệ; xoá ⇒ về 2 câu; xoá
tới 1 câu rồi xoá tiếp ⇒ **từ chối**, byte tệp không đổi.

**Đã chạy.** `cargo test --lib` **244 → 248/248** · `cli_library_gate` **8/8** · `slint_layout_gate` **7/7** ·
`slint_preview_gate` **2/2** · unit TS **132/132** · `cargo check` mặc định sạch. Ảnh
`tests/ui/shots/slint-questions-actions.png`.

**Chưa làm.** Ô **giải thích** chưa sửa được trên giao diện (model đã sẵn `Option<&str>`) · chưa đổi **thứ tự**
câu · chưa sửa được trò ghép cặp/kho báu/đường đua (mỗi loại một khuôn dữ liệu) · `AiService` bằng Rust chưa làm.
