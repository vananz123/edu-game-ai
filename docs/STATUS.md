# Trạng thái dự án

Bàn giao mới nhất nằm ngay trong file này (3 mục gần nhất). Các bàn giao cũ được lưu ở
`docs/handoff/status/` — mỗi ngày một file, nối thêm vào cuối file của ngày đó khi cần.
Quy ước: sau mỗi việc, chèn bàn giao mới ngay dưới tiêu đề "Bàn giao gần nhất"; nếu quá 3 mục,
chuyển mục cũ nhất vào file lưu trữ đúng ngày của nó và cập nhật mục lục.

## Mục lục bàn giao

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

### #439 — S2 bắt đầu: prototype Slint đọc THẬT thư viện của giáo viên (25 trò) và chịu được 125/150 %

**Đã dựng (nhát cắt S2 của `docs/PLAN_SLINT_PLAYER_SPLIT.md`).** Một cửa sổ **Slint 1.19** hiển thị trang Thư
viện, đọc **trực tiếp `edugame.sqlite`** bằng `rusqlite` (chỉ-đọc), trong **binary riêng**
`slint-preview` sau feature `slint-preview` — bản phát hành Tauri không đổi một dòng nào.

| Tệp | Vai trò |
| --- | --- |
| `src-tauri/src/slint_model.rs` | dữ liệu thuần Rust (không Slint, không Tauri): đọc `games`, nhãn loại trò, đơn vị đếm, "Hôm nay / 3 ngày trước" |
| `src-tauri/ui/library.slint` | giao diện: đầu trang + viên đếm + danh sách thẻ + trạng thái rỗng |
| `src-tauri/src/bin/slint_preview.rs` | binary prototype; in `db=<ms> rows=<n>` và `window=<ms>` để đo |
| `src-tauri/Cargo.toml` | feature `slint-preview` (`[[bin]]` `required-features`), `slint-build` gọi trong `build.rs` **chỉ khi** bật feature |

**Đo được trên máy thật (dữ liệu thật, 25 trò):**
- đọc SQLite + dựng model: **10–22 ms**
- tạo cửa sổ Slint: **64–96 ms** (bản debug) — so với **338 ms** nạp trang WebView và **~4 000 ms** mở cửa sổ
  chơi nguội (#431)
- tiếng Việt: dấu hiển thị đúng bằng font hệ thống, không tofu, không cắt dấu
- 125 % / 150 %: đọc được, không chồng chữ, tiêu đề dài **elide bằng dấu …** trong thẻ

**Ba lỗi thật, và một lỗi ĐO:**
1. **Cái cân sai trước cái cân đúng.** Ảnh chụp đầu tiên cho thấy nội dung "tràn ra ngoài cửa sổ" — nhưng đó là
   **dụng cụ đo**: PowerShell không DPI-aware nên `GetWindowRect` trả kích thước ảo hoá (615×437 cho cửa sổ
   900×600) và `CopyFromScreen` chỉ chụp phần góc trên-trái. Gọi `SetProcessDpiAwareness(2)` thì cửa sổ đo
   đúng **922×656** và bố cục vốn đã đúng. *Một kết luận sai suýt được ghi vào hồ sơ.*
2. **`ScrollView` không phải phần tử dựng sẵn** — phải `import { ScrollView } from "std-widgets.slint";`.
3. **Ba cách "ghim chiều rộng" đều sai**: `viewport-width` đã bị deprecate; `content-width: self.width` và
   `width: parent.width` tạo **vòng lặp ràng buộc** (Slint báo rõ đường đi). Cách đúng: bề rộng thẻ tính từ
   `root.width - 48px`, còn `Text` phải có **bề rộng tường minh** mới `elide` được; viên đếm thì đặt bề rộng
   **cố định** (tự co theo `preferred-width` thì bị đẩy ra ngoài khi chữ to lên).
4. Thêm một điều chỉnh bố cục đo được: `preferred-width: 1100px` là quá lớn cho laptop 1366×768 ở 125 %;
   hạ xuống **900×600** (min 620×420) mới vừa màn hình của giáo viên.

**Kiểm tự động.** `cargo test --lib slint_model` — **7/7**: năm loại trò đếm đúng đơn vị của chính nó (câu / cặp /
chặng), trò chưa có câu hỏi không hiện "0 câu", tiêu đề trống có câu thay thế, JSON hỏng **bỏ dòng** thay vì
dựng dòng rác, mốc ISO-8601 → "Hôm nay/Hôm qua/N ngày trước", và thứ tự mới-nhất-trước đọc từ SQLite thật.

**Đã chạy.** `cargo check` (mặc định, **không** feature) sạch · `cargo build --features slint-preview` OK ·
`cargo test --lib slint_model` 7/7 · unit **132/132** · ảnh chụp 100/125/150 % trong `tests/ui/shots/`.

**Chưa làm.** Chưa có **cổng tự động nhìn được giao diện Slint** (đó là quyết định treo S3) · prototype mới có
trang Thư viện, chưa có nút/tương tác · chưa ghi công Slint vào `docs/THIRD_PARTY_NOTICES.md`.
