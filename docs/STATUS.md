# Trạng thái dự án

Bàn giao mới nhất nằm ngay trong file này (3 mục gần nhất). Các bàn giao cũ được lưu ở
`docs/handoff/status/` — mỗi ngày một file, nối thêm vào cuối file của ngày đó khi cần.
Quy ước: sau mỗi việc, chèn bàn giao mới ngay dưới tiêu đề "Bàn giao gần nhất"; nếu quá 3 mục,
chuyển mục cũ nhất vào file lưu trữ đúng ngày của nó và cập nhật mục lục.

## Mục lục bàn giao

### #448 — S4 trang thứ ba: SỬA TRÒ bằng Slint và LƯU THẬT vào `games.data_json`

**Việc làm.** Đây là mốc mà prototype từ "xem được" thành "làm việc thật": từ khung chi tiết bấm **Sửa trò** ⇒
trang Sửa mở với dữ liệu thật của trò đó ⇒ sửa **tiêu đề / môn / lớp** ⇒ **Lưu** ⇒ ghi vào
`edugame.sqlite` (`games.data_json` + ba cột `title/subject/grade` + `updated_at`), **trong một transaction**.

**Ba luật an toàn của `game_edit_model` (đều có test):**
1. **Trộn, không thay:** chỉ ba khoá được đặt; `questions`, hình minh hoạ và mọi khoá khác **nguyên vẹn** — test
   đọc lại `data_json` từ đĩa và so số câu hỏi + `illustration.scene`.
2. **Kiểm trước khi mở transaction:** tiêu đề rỗng hoặc dài quá 120 ký tự bị từ chối, tệp không đổi.
3. **Không có trò ⇒ lỗi rõ ràng**, không `INSERT`: một lần gõ nhầm id không sinh ra trò rác (test đếm số dòng).

**CLI (đo được, không cần giao diện):** `edugame-cli games show <id>` và
`edugame-cli games set-meta <id> --title … [--subject …] [--grade …]`. Cổng `cli_library_gate` thêm test:
sửa `g1` ⇒ in trạng thái sau khi lưu, cột `title` đổi, **2 câu hỏi còn nguyên**, trò `g2` không bị đụng, và tiêu đề
rỗng bị từ chối (mã thoát 1).

**Trang Slint:** `title-input`/`subject-input`/`grade-input` (`LineEdit`), nút **Lưu** gọi `save-meta(...)`, nút
**Quay lại** đóng trang; trạng thái "đang sửa trò nào" giữ ở **Rust**, để giao diện không thành nguồn sự thật thứ
hai. Cổng `slint_layout_gate` thêm test: bấm "Sửa trò" ⇒ callback mang **đúng mã trò** của thẻ đang chọn; các ô
nằm trong khung; bấm "Lưu" ⇒ sản phẩm nhận đúng ba giá trị.

**Đã chạy.** `cargo test --lib` **232 → 237/237** (thêm 5 test `game_edit_model`) · `cli_library_gate` **5 → 6/6** ·
`slint_layout_gate` **4 → 5/5** · `slint_preview_gate` **2/2** · unit TS **132/132** · `cargo check` mặc định sạch.
Ảnh chụp trang Sửa trò xác nhận đúng bố cục, không tràn.

**Một báo động giả của công cụ:** mô hình đọc ảnh nói nhãn là "Lóp" thay vì "Lớp"; kiểm mã nguồn thì là **"Lớp"**
đúng — sai do OCR, không phải lỗi sản phẩm. Ghi lại vì kết luận từ ảnh luôn phải đối chiếu nguồn.

**Chưa làm.** Chưa sửa **câu hỏi** (S5, cần trình soạn đầy đủ) · chưa có thông báo khi ghi thất bại giữa phiên ·
`AiService` bằng Rust chưa làm.



### #447 — S4 trang thứ hai: CÀI ĐẶT bằng Slint, đọc `settings.json` thật, ghi DUY NHẤT khoá của prototype

**Việc làm.** Prototype có thanh điều hướng hai mục (Thư viện · Cài đặt). Trang Cài đặt hiện **đúng những gì app
thật đang dùng**, đọc trực tiếp `settings.json`: `ai.mode`, `ai.provider`, `ai.providers.<provider>.model`,
`ai.hasKey` (chỉ CÓ/KHÔNG — nội dung khoá không bao giờ được đọc ra giao diện), cộng một lựa chọn mật độ của
riêng bản thử nghiệm.

**Ranh giới ghi — điểm quan trọng nhất.** `settings.json` là tệp thật của giáo viên, có `ai.apiKeyEncrypted`
(mã hoá DPAPI). Vì vậy `settings_view_model::set_density` **trộn** chứ không thay tệp: đọc object hiện có, chỉ đặt
`slintPreview.density`, ghi tệp tạm rồi đổi tên (nguyên tử). Kèm ba luật phòng thủ:
- giá trị lạ bị **từ chối**, không đụng tới tệp;
- tệp **hỏng** ⇒ **không ghi đè**, sao lưu `settings.json.corrupt` rồi báo lỗi (mất cấu hình giáo viên là hỏng
  nặng hơn mọi tính năng của prototype);
- khoá lạ (kể cả khoá đã mã hoá) phải **nguyên vẹn từng byte** sau khi ghi — có test riêng khẳng định việc này.

**Đã chạy.** `cargo test --lib` **225 → 232/232** (thêm 7 test settings: thiếu tệp, JSON hỏng, đọc đúng giá trị
thật, trộn giữ nguyên khoá bí mật, từ chối giá trị lạ, sao lưu tệp hỏng, mật độ rác → mặc định) ·
`slint_layout_gate` **3 → 4/4** (thêm test bấm "Cài đặt": đổi trang, mọi dòng nằm trong cửa sổ, bấm "Gọn" ⇒
callback của sản phẩm nhận đúng `compact`) · `cli_library_gate` **5/5** · `slint_preview_gate` **2/2** · unit TS
**132/132** · `cargo check` mặc định sạch.

**Ảnh chụp xác nhận (dữ liệu thật của máy):** sidebar có "Thư viện"/"Cài đặt" (Cài đặt được tô), card "Trợ lý AI"
hiện `online · gemini · gemini-3.5-flash-lite · đã lưu (đã mã hoá)`, card "Hiển thị (thử nghiệm)" có hai nút; không
chữ nào bị cắt.

**Chưa làm.** Chưa có ô nhập liệu (mới có lựa chọn), chưa có trang Editor/Wizard · `AiService` bằng Rust chưa làm.

### #446 — S4: prototype có TƯƠNG TÁC (bấm thẻ → khung chi tiết) và cổng đo bằng chuột THẬT

**Việc làm.** Prototype Slint từ "chỉ đọc" thành "dùng được": bấm một thẻ trong danh sách để chọn, khung **chi
tiết neo bên phải** hiện tên/loại/điểm thống kê/ngày và nút **Đóng**; thẻ đang chọn có viền xanh; khung chi tiết
mở ra thì danh sách hẹp lại và thẻ hẹp theo (bề rộng lấy từ vùng cuộn, không từ `root`).

**Cổng đo (điểm quan trọng).** `tests/slint_layout_gate.rs` thêm test tương tác dùng **sự kiện chuột thật** đi
qua đường xử lý của Slint (`PointerMoved/Pressed/Released`), toạ độ đọc từ chính cây phần tử:

1. ban đầu `selected == -1` và **không** có khung chi tiết;
2. bấm tâm thẻ thứ hai ⇒ `selected == 1`, khung chi tiết xuất hiện, **nằm trong cửa sổ**, và tiêu đề của nó bằng
   đúng tiêu đề thẻ đã chọn (đọc qua `selected-title` — chính biểu thức mà khung vẽ, không phải bản sao cho test);
3. bấm "Đóng" ⇒ `selected == -1`, khung biến mất.

**Hai lỗi thật của lượt này:**
1. **Khung chi tiết bị đặt sai chỗ**: nó nằm trong `VerticalLayout` ngoài (vì lần chèn `HorizontalLayout` đầu tiên
   không khớp thụt lề nên **im lặng không xảy ra**) ⇒ ảnh chụp cho thấy nó **phủ giữa danh sách**, che tiêu đề thẻ,
   và nút "Đóng" bị đẩy khỏi khung. Chỉ ảnh chụp bắt được; cổng hình học lúc ấy vẫn xanh vì nó chỉ kiểm "nằm
   trong cửa sổ". Sửa bằng cách viết lại cả khối bố cục, và **cổng mới kiểm luôn khung phải nằm bên phải danh sách**.
2. **`i_slint_backend_testing::send_mouse_click` không dùng được**: nó nằm sau feature `internal`, mà feature ấy
   **không dựng được** từ crate trên crates.io (`include_bytes!` các font test không có trong gói). Thay bằng
   `Window::dispatch_event` — vẫn là đường xử lý sự kiện thật, không gọi thẳng callback.

**Một lỗi ĐO nữa, cùng họ:** phép kiểm "khung phải ở bên phải danh sách" lần đầu so khung với hình học thẻ đo
**TRƯỚC** khi khung mở — lúc ấy danh sách còn rộng, nên nó báo `khung x=576 < mép phải thẻ 856` trong khi ảnh chụp
cho thấy bố cục đúng. Sửa: **đo lại thẻ SAU khi chọn** rồi mới so. Bài học: khi so hai phần tử mà một phép đo làm
phần tử kia đổi kích thước, phải đo lại sau, không dùng số cũ.

**Đã chạy.** `cargo test --lib` **225/225** · `cli_library_gate` **5/5** · `slint_layout_gate` **3/3** (thêm test
tương tác) · `slint_preview_gate` **2/2** · unit TS **132/132** · `cargo check` mặc định sạch · ảnh chụp xác nhận
khung neo phải, nút "Đóng" hiện, thẻ chọn có viền xanh.

**Số đo khởi động (ghi lại vì dao động mạnh):** đọc DB **10–23 ms** và tạo cửa sổ **64–195 ms** ở lượt ấm; lượt
đầu sau khi dựng lại exe: **891–1 241 ms** / **3 439–6 451 ms** (antivirus/cold cache). Vì vậy mọi con số khởi
động phải ghi kèm điều kiện "ấm/nguội", và cổng chỉ chặn ngưỡng rộng 3 000 ms.

**Còn lại:** `AiService` bằng Rust · trang Cài đặt · editor/wizard.
