# Trạng thái dự án

Bàn giao mới nhất nằm ngay trong file này (3 mục gần nhất). Các bàn giao cũ được lưu ở
`docs/handoff/status/` — mỗi ngày một file, nối thêm vào cuối file của ngày đó khi cần.
Quy ước: sau mỗi việc, chèn bàn giao mới ngay dưới tiêu đề "Bàn giao gần nhất"; nếu quá 3 mục,
chuyển mục cũ nhất vào file lưu trữ đúng ngày của nó và cập nhật mục lục.

## Mục lục bàn giao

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

### #436 — Mạch dạy khép kín: "Sang Chặng 2" mở đúng chặng kế trong tiến trình player (cổng 9/9)

**Việc làm.** Cổng `ui-lesson-session-player-check` thêm một phép đo cuối: từ khung *"🎉 Hoàn thành Chặng 1"*
bấm **đúng nút `[data-lesson-complete-next]` của sản phẩm** ("Sang Chặng 2 →") và đòi **chặng 2** mở ra trong
tiến trình player — engine thật, không khung dự phòng, tiêu đề đúng chặng kế.

**Kết quả `9/9`:**
- chơi hết chặng 1 trong player ⇒ phiên được app chính ghi (**120/120 điểm**), chặng `completed`;
- khung chuyển chặng hiện trong cửa sổ chính với đúng câu *"Tiếp theo: Chặng 2 · Thử thách tình huống"*;
- bấm "Sang Chặng 2 →" ⇒ player mở **"Chặng 2 — Tình huống"** (`engine:true, fallback:false`);
- không tiến trình mồ côi, cổng dọn sạch bài học.

Nghĩa là đường dạy thật — *vào bài → chạy chặng → xem kết quả → sang chặng kế* — đã đi trọn một vòng **giữa
hai cửa sổ**, không cần thao tác nào ngoài những nút sản phẩm đang có.

**Đã chạy.** `check:ui-test-syntax` 0 · cổng **9/9** trên binary #435 (cờ bật).

**Chưa làm.** "Tiếp tục" (resume đúng câu đã dừng) khi chặng chạy trong player — cần kênh tiến trình hai chiều
· chưa đo đường "Chạy cả bài" tự chuyển chặng khi chặng chạy trong player · cờ vẫn mặc định TẮT.
