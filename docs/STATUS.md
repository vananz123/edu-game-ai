# Trạng thái dự án

Bàn giao mới nhất nằm ngay trong file này (3 mục gần nhất). Các bàn giao cũ được lưu ở
`docs/handoff/status/` — mỗi ngày một file, nối thêm vào cuối file của ngày đó khi cần.
Quy ước: sau mỗi việc, chèn bàn giao mới ngay dưới tiêu đề "Bàn giao gần nhất"; nếu quá 3 mục,
chuyển mục cũ nhất vào file lưu trữ đúng ngày của nó và cập nhật mục lục.

## Mục lục bàn giao

### #432 — Khoảng trống đã biết: chặng của Bài học trò chơi CHƯA chạy qua player

**Phát hiện khi chuẩn bị "phiên dạy 15 phút".** Cờ `EDUGAME_PLAYER_UI` mở player cho **thẻ thư viện**, nhưng
**chặng của Bài học trò chơi** vẫn chạy `playGame(stage.game)` trong cửa sổ chính (`lesson-games/controller.ts`).
Không thể chỉ đổi sang `playerLaunch` được, vì hai ràng buộc thật:

1. `player_launch(app, game_id: String)` đọc trò **từ thư viện theo id**; trò của chặng chỉ sống trong bảng
   `game_lessons` (id `lesson-stage-N`) ⇒ cửa sổ chơi sẽ mở ra lỗi "Không tìm thấy trò chơi".
2. Chặng cần **tiến trình** (`game_lesson_progress`: `started` / `resume` / điểm từng chặng). IPC hiện chỉ có
   một chiều vào (snapshot) và một chiều ra (`result`) — **không có kênh `progress`**.

Vì vậy lượt này **giữ nguyên** hành vi và ghi khoảng trống thành test thay vì một dòng TODO:
`tests/unit/lesson-stage-player-gap.test.ts` (**3 khẳng định**) đọc mã nguồn và chốt ba điều — chặng vẫn gọi
`playGame`; chặng **không** gọi `playerLaunch` (một lần "vá nửa vời" sẽ hỏng âm thầm giữa giờ dạy); và
`player_launch` **vẫn nhận id** (nếu chữ ký đổi sang snapshot thì test này phải được cập nhật — đó chính là
lúc khoảng trống được vá).

**Đã chạy.** `tsc` sạch · unit **131 → 132/132** · `check` sạch. Không đổi mã sản phẩm.

**Còn lại để vá khoảng trống (một đợt riêng, S1.3b):** `player_launch` nhận **snapshot** (giữ `gameId` làm
nhãn) · thêm kênh `progress` hai chiều cho player (hoặc app chính tự suy tiến trình từ `result` như đường
lesson hiện tại) · và một phép đo: chặng 3 chơi qua player rồi "Tiếp tục" vẫn đúng câu đã dừng.



### #431 — Đo đường chi phí mở player: 4 s là WebView2 khởi động, KHÔNG phải nạp script

**Câu hỏi.** Có nên tỉa `player.html` (48 script) để mở cửa sổ chơi nhanh hơn? Đo trước, sửa sau.

**Đo (CDP trên cửa sổ chơi thật).**
| Phần | Số đo |
| --- | --- |
| Mở cửa sổ chơi (façade → câu hỏi đầu) | **~4 000 ms** |
| Trang tự tải (`loadEventEnd`) | **338 ms** |
| Tổng thời lượng 50 tệp `.js` (cộng dồn, chồng lấn) | **1 595 ms** |
| Tổng mọi tài nguyên | 1 606 ms |

⇒ Toàn bộ việc nạp trang (kể cả 50 script) chỉ là **338 ms ≈ 8 %** thời gian mở; ~3,6 s còn lại là **khởi động
tiến trình + WebView2 + IPC + engine dựng câu hỏi đầu**. Tỉa script **không** phải đòn bẩy cho tốc độ.

**Quyết định.** Không tỉa bundle vì tốc độ. Việc tỉa vẫn nên làm, nhưng vì **ranh giới bảo mật** (player không
được mang mã quản lý) — và khi làm thì làm theo **danh sách cho phép** (chỉ script sân chơi cần), đo lại sau.
Đòn bẩy thật cho 4 s, nếu cần, là giữ tiến trình player **ấm** (mở sẵn một cửa sổ ẩn từ lúc bấm "Chuẩn bị
chơi", rồi đưa snapshot vào) — chưa làm, và chưa cần: 4 s cho một lần bấm "Chơi" là chấp nhận được.

**Đã chạy.** Phép đo thực hiện trên binary #430 (cờ bật), qua CDP của cửa sổ chơi; không đổi mã sản phẩm.

**Chưa làm.** Chưa đo lại trên máy cấu hình thấp · chưa đo phương án "tiến trình ấm" · chưa tỉa tài nguyên.

### #430 — Cổng đường sản phẩm: cờ bật ⇒ nút "Chơi" mở player cho CẢ NĂM loại trò

**Việc làm.** `ui-player-process-check` đo đường ống bằng `playerLaunch`; nó **không** chứng minh được nút
"Chơi" của giáo viên đi qua player. Cổng mới `tests/ui/ui-player-flag-check.js` bấm **đúng nút "Chơi ngay"** của
thẻ thư viện, cho cả năm loại trò, và đòi cửa sổ chơi mở ra **engine thật** của loại ấy.

1. Cổng **từ chối chạy** (exit 3, không báo đỏ sai) nếu `appInfo.playerUi !== true` hoặc thiếu
   `EDUGAME_PLAYER_DEBUG_PORT` — cổng đo một cấu hình, nên thiếu cấu hình là "không đo được", không phải "hỏng".
2. Seed năm trò theo đúng luật kiểm định (công thức của #426/#427): quiz, scenario, matching, treasure-hunt, race.
3. Với từng trò: `refreshDb()` + `navigate('library')` + chờ thẻ, rồi `click()` nút `[data-action=play][data-id=…]`.
   **Bài học đo được**: lần chạy đầu cổng báo "không thấy nút Chơi của thẻ" cả năm lần — vì danh sách thẻ vẽ từ
   `state.db` cũ; phải đọc lại kho trước khi vẽ (đúng họ lỗi #410).
4. Sau mỗi ván: `playerStop` + chờ số tiến trình về mốc ⇒ đo luôn "không để lại cửa sổ mồ côi".

**Kết quả: `ui-player-flag-check` 4/4** — *quiz=ok · scenario=ok · matching=ok · treasure-hunt=ok · race=ok*,
tiến trình về đúng **1** sau mỗi ván, và cổng dọn sạch năm trò của lượt đo.

**Đã chạy.** `check:ui-test-syntax` 0 (91 tệp) · unit **131/131** · cổng mới **4/4** trên binary #429 với
`EDUGAME_PLAYER_UI=1`.

**Chưa làm.** Chưa chạy cổng này trong một **phiên dạy dài** (nhiều vòng vào/ra, mở bài học nhiều chặng) · cờ
vẫn mặc định TẮT nên máy giáo viên chưa thấy đường mới · chưa tỉa tài nguyên player (vẫn 48 script, mở 4 035 ms)
· trình chiếu/LAN trong player chưa có backend.
