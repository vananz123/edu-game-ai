# Trạng thái dự án

Bàn giao mới nhất nằm ngay trong file này (3 mục gần nhất). Các bàn giao cũ được lưu ở
`docs/handoff/status/` — mỗi ngày một file, nối thêm vào cuối file của ngày đó khi cần.
Quy ước: sau mỗi việc, chèn bàn giao mới ngay dưới tiêu đề "Bàn giao gần nhất"; nếu quá 3 mục,
chuyển mục cũ nhất vào file lưu trữ đúng ngày của nó và cập nhật mục lục.

## Mục lục bàn giao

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
