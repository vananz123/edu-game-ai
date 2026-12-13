# Trạng thái dự án

Bàn giao mới nhất nằm ngay trong file này (3 mục gần nhất). Các bàn giao cũ được lưu ở
`docs/handoff/status/` — mỗi ngày một file, nối thêm vào cuối file của ngày đó khi cần.
Quy ước: sau mỗi việc, chèn bàn giao mới ngay dưới tiêu đề "Bàn giao gần nhất"; nếu quá 3 mục,
chuyển mục cũ nhất vào file lưu trữ đúng ngày của nó và cập nhật mục lục.

## Mục lục bàn giao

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
