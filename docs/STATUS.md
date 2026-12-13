# Trạng thái dự án

Bàn giao mới nhất nằm ngay trong file này (3 mục gần nhất). Các bàn giao cũ được lưu ở
`docs/handoff/status/` — mỗi ngày một file, nối thêm vào cuối file của ngày đó khi cần.
Quy ước: sau mỗi việc, chèn bàn giao mới ngay dưới tiêu đề "Bàn giao gần nhất"; nếu quá 3 mục,
chuyển mục cũ nhất vào file lưu trữ đúng ngày của nó và cập nhật mục lục.

## Mục lục bàn giao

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



### #441 — S2c: cổng đo BỐ CỤC cho giao diện Slint (và đối chứng âm chứng minh nó đỏ được)

**Việc làm.** Cổng thứ ba cho giao diện Rust: `src-tauri/tests/slint_layout_gate.rs` — dựng cây phần tử của
**chính** component người dùng thấy (sinh trong `lib.rs`, không phải bản sao) bằng backend
`i-slint-backend-testing`, rồi đọc **vị trí/kích thước** từng phần tử có id trong `ui/library.slint`. Không cần
màn hình, không cần GPU, không cần ảnh — chạy được trong CI.

Ba khẳng định, đúng ba lỗi đã xảy ra thật ở lượt S2:
1. viên đếm phải nằm **trọn trong cửa sổ** (lỗi cũ: pill tự co theo `preferred-width` rồi bị đẩy ra ngoài);
2. mỗi thẻ phải có kích thước thật và **không tràn phải** (lỗi cũ: thẻ rộng theo nội dung);
3. mỗi dòng tiêu đề phải **có bề rộng tường minh nhỏ hơn cửa sổ** (điều kiện để `elide` cắt được) và **cao > 0**.
Chạy ở **hai** kích thước: 900×600 và **620×420** (`min-width`/`min-height` của giáo viên dùng máy nhỏ).

**Đối chứng âm (quan trọng hơn màu xanh).** Đặt viên đếm rộng `2000px` ⇒ cổng **đỏ đúng câu**:
*"viên đếm tràn ra ngoài cửa sổ: x=226 w=2000 (cửa sổ 900)"*, cả hai test đỏ. Hoàn nguyên ⇒ xanh lại. Một cổng
không chứng minh được nó đỏ thì chưa phải cổng.

**Một cái bẫy phải ghi.** `ElementHandle` cần **thông tin gỡ lỗi** trong mã Slint sinh ra: thiếu
`SLINT_EMIT_DEBUG_INFO=1` thì nó trả **rỗng** kèm một dòng cảnh báo, và test đỏ với lý do "không thấy phần tử"
— trông như lỗi id trong khi thật ra là lỗi cấu hình dựng. Nay `build.rs` tự đặt biến ấy khi bật feature, và
hàm tìm kiếm thử **cả hai dạng tên** (`pill-box` và `LibraryWindow::pill-box`) rồi in toàn bộ id đang có khi
không thấy.

**Đã chạy.** `cargo test --features slint-preview --test slint_layout_gate` **2/2** ·
`--test slint_preview_gate` **2/2** · `cargo test --lib slint_model` **7/7** · đối chứng âm đỏ đúng chỗ (rồi
hoàn nguyên) · `cargo check` mặc định không feature vẫn sạch (thêm script `npm run check:slint-layout`).

**Còn lại.** Chưa có AccessKit/so ảnh (cổng này đo hình học, không đo màu/màu chữ) · prototype vẫn một trang,
chưa có tương tác · bản phát hành vẫn 100 % WebView.

### #440 — S2b: cổng tự động ĐẦU TIÊN cho giao diện Rust (không cần CDP, không cần mắt người)

**Vì sao là mốc chặn.** Kế hoạch chốt: **S3 không được bắt đầu khi S2 chưa có một cổng chạy được**. Slint không có
CDP như WebView2, nên câu hỏi thật là *"đo giao diện Rust bằng gì?"*. Trả lời một phần ngay hôm nay, bằng thứ đo
được mà không cần ảnh:

`src-tauri/tests/slint_preview_gate.rs` (integration test, chỉ biên dịch khi bật `slint-preview`) — **2/2**:

1. **Đọc đúng dữ liệu thật:** gieo 5 trò (mỗi loại một trò) vào một `edugame.sqlite` **tạm**, chạy binary
   prototype với `--data-dir`, đọc stdout, đòi `rows=5`. Đổi nhãn/đơn vị đếm/thứ tự trong `slint_model` ⇒ cổng
   này đỏ, tức nó là lưới an toàn cho S3 (không phụ thuộc ảnh).
2. **Máy vừa cài (chưa có DB):** cửa sổ **vẫn phải mở** với danh sách rỗng (`rows=0`), không phải màn hình lỗi.
3. Cổng còn đọc `db=<ms>` / `window=<ms>` và chặn ngưỡng 3 000 ms — đủ rộng cho máy CI chậm, đủ chặt để bắt hồi
   quy kiểu "chậm như WebView". Cửa sổ được **kill ngay sau khi đo** ⇒ không để tiến trình treo trong CI.

**Đã chạy.** `cargo test --features slint-preview --test slint_preview_gate` **2/2** (thêm script
`npm run check:slint-gate`) · `cargo check` mặc định (không feature) vẫn sạch.

**Còn lại của S2b (chưa quyết):** so ảnh chụp (pixel diff) cho **bố cục** và AccessKit cho **ngữ nghĩa** — cổng
hôm nay đo **dữ liệu + khởi động**, không đo "trông có đúng không". Đó là giới hạn đã ghi, không phải đã xong.
