# Trạng thái dự án

Bàn giao mới nhất nằm ngay trong file này (3 mục gần nhất). Các bàn giao cũ được lưu ở
`docs/handoff/status/` — mỗi ngày một file, nối thêm vào cuối file của ngày đó khi cần.
Quy ước: sau mỗi việc, chèn bàn giao mới ngay dưới tiêu đề "Bàn giao gần nhất"; nếu quá 3 mục,
chuyển mục cũ nhất vào file lưu trữ đúng ngày của nó và cập nhật mục lục.

## Mục lục bàn giao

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



### #438 — Trả lời "đã chuyển sang Rust thuần tới đâu": UI **0 %**, backend đã ra khỏi WebView

**Số đo lại toàn kho (không phải ước lượng):**

| Khu vực | Tệp | Dòng |
| --- | --- | --- |
| Rust (`src-tauri/src`) | 40 | **20 900** |
| Renderer (WebView2) | 84 | **33 000** |
| Services (TypeScript, chạy trong V8 `deno_core` ở tiến trình chính) | 45 | **17 134** |
| `game-engine` | 9 | 1 921 |
| `shared` | 21 | 7 788 |

**Kết luận trung thực:** `slint` **không có** trong `src-tauri/Cargo.toml` lẫn `Cargo.lock` ⇒ **0 dòng UI bằng
Rust**. Toàn bộ giao diện vẫn là WebView2 + classic scripts. Cái đã ra khỏi WebView là **backend**: SQLite,
`.egame`, đọc tài liệu, AI HTTP, LAN, auth, chẩn đoán, tiến trình player — 20,9k dòng Rust sau 112+ kênh, và
TypeScript còn lại chạy trong V8 nhúng chứ **không** chạy trong webview.

**Đo tiến độ theo nhát cắt của `docs/PLAN_SLINT_PLAYER_SPLIT.md`:**

- **S1 (player tách rời): XONG** — bốn cổng live: session **10/10** · stage **5/5** · flag **4/4** · process **13/13**;
  mở nguội ~4,0 s (338 ms là nạp trang), ~1,4 s mỗi chặng trong phiên dạy.
- **S2 (prototype Slint): CHƯA BẮT ĐẦU** — chặn bởi một quyết định chưa làm: **bộ kiểm thử cho Slint**. 90 cổng
  hiện tại đo qua CDP; Slint không có CDP.
- **S3 (service ra khỏi Tauri): MỘT PHẦN, khác bản kế hoạch** — service đã ra khỏi WebView (đúng mục tiêu) nhưng
  vẫn là TypeScript trong `deno_core`, **chưa phải Rust**.

**Dấu hiệu tốt:** trong 45 tệp `services`, chỉ **8** còn chạm DOM (trước là 24/75) — phần lớn đã sẵn sàng để
chuyển sang Rust khi cần.

**Đã làm.** Cập nhật `docs/PLAN_SLINT_PLAYER_SPLIT.md` §9b: bảng trạng thái S1 (cũ, còn ghi 🟡/❌ cho những việc
đã xong #424–#437) thay bằng trạng thái thật + tỉ lệ mã + ba việc phải quyết trước S2.

**Chưa làm.** Chưa thêm `slint` vào build · chưa có cổng test nào cho Slint · chưa ghi công Slint vào
`docs/THIRD_PARTY_NOTICES.md` (chỉ có nghĩa khi Slint thực sự được dùng).

### #437 — "Chạy cả bài" trong player: chặng tự nối, giáo viên không phải bấm gì (cổng 10/10)

**Câu hỏi.** Chế độ "Chạy cả bài" là chế độ giáo viên **ngồi dạy** — không bấm gì giữa các chặng. Nó có còn
đúng khi chặng chạy trong tiến trình player không?

**Phép đo.** Cổng bấm nút `#lessonGameAutoRunBtn`, chơi hết chặng 1 trong player (chọn đáp án → đi tiếp), rồi
**không bấm gì nữa** và chờ: chặng 2 phải **tự mở** trong tiến trình player.

**Kết quả `10/10`:** sau khi chặng 1 xong, player tự mở **"Chặng 2 — Tình huống"** (`engine:true`), không có cú
bấm nào của cổng. Tức `lessonStageFinished` → `lessonGameScheduleNextStage` (nhịp 2,2 s) vẫn hoạt động qua
đường đối soát #435, không cần kênh mới.

**Đã chạy.** `check:ui-test-syntax` 0 · cổng **10/10** trên binary #435 (cờ bật).

**Chưa làm.** "Tiếp tục" (resume câu đã dừng) trong player · chưa chạy trọn **cả năm chặng** bằng chế độ tự
chuyển (cổng dừng sau chặng 2 để giữ thời gian chạy) · cờ vẫn mặc định TẮT.
