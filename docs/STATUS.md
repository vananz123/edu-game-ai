# Trạng thái dự án

Bàn giao mới nhất nằm ngay trong file này (3 mục gần nhất). Các bàn giao cũ được lưu ở
`docs/handoff/status/` — mỗi ngày một file, nối thêm vào cuối file của ngày đó khi cần.
Quy ước: sau mỗi việc, chèn bàn giao mới ngay dưới tiêu đề "Bàn giao gần nhất"; nếu quá 3 mục,
chuyển mục cũ nhất vào file lưu trữ đúng ngày của nó và cập nhật mục lục.

## Mục lục bàn giao

### #433b — Xác minh LIVE: chặng bài học mở đúng trò trong tiến trình player

**Cổng mới `ui-lesson-stage-player-check` — 5/5.** Cổng tự dựng một bài học thật (2 chặng, hai loại trò khác
nhau: `quiz` + `matching`) qua chính kênh `saveGameLesson`, rồi bấm **đúng nút của sản phẩm**: "Mở bài học" →
nút chạy chặng `[data-lesson-stage]`. Mỗi chặng phải mở cửa sổ chơi với **engine thật** và tiêu đề đúng của
chặng ấy; sau mỗi chặng tiến trình chơi phải đóng; cuối cùng cổng xoá bài học của lượt đo và kiểm còn 0.

**Một lỗi thật, chỉ lộ ra khi đo LIVE.** Cờ được đọc **lười ở lần bấm "Chơi" đầu tiên của THƯ VIỆN** — nên
giáo viên vào thẳng trang bài học (đúng đường dạy học) có `window.egPlayerUi === undefined`, và chặng **lặng
lẽ chạy trong cửa sổ chính** dù cờ bật. Không có cổng nào báo: cổng đọc mã nguồn vẫn thấy `playerLaunch` trong
tệp, còn cổng #430 chỉ đi qua thẻ thư viện. Vá: chặng đọc cờ lười + nhớ, cùng nguồn `app:info` như thư viện.

**Khuôn dữ liệu cũng là một cái bẫy đã ghi lại:** bài học kiểm câu hỏi theo khuôn **sân chơi** (`prompt` +
`options[{id,text}]` + `correctOptionId`); dùng khuôn cũ (`question` + mảng chuỗi) thì `saveGameLesson` từ chối
ngay với "Chặng 1, câu 1 chưa có câu hỏi" — cổng đầu tiên đã chết đúng như vậy.

**Đã chạy trên binary mới (`cargo tauri build`)**: `ui-lesson-stage-player-check` **5/5** ·
`ui-player-flag-check` **4/4** · `ui-player-process-check` **13/13** · unit **132/132**.

**Chưa làm.** Chưa đo "Tiếp tục" đúng câu đã dừng khi chặng chạy trong player (tiến trình chặng vẫn do app
chính ghi lúc bấm chặng) · chưa thử bài học nhiều chặng liên tiếp trong một phiên dạy dài · cờ vẫn mặc định TẮT.



### #433 — Chặng của Bài học trò chơi chạy trong TIẾN TRÌNH player (vá khoảng trống #432)

**Việc làm.** `player_launch` nhận **id HOẶC snapshot** `{ gameId, game }`, cả hai đi qua **cùng**
`validate_snapshot`; chặng bài học gửi snapshot (trò của chặng không nằm trong thư viện). Cờ tắt (mặc định) ⇒
đường cũ `playGame` y nguyên.

**Ba lỗi thật đã bắt được trong lượt này** (mỗi lỗi đều làm cổng đỏ vì lý do KHÔNG liên quan tới điều nó đo):

1. **Cửa sổ chơi trắng, không sân chơi, không khung dự phòng.** Đo được: trang nạp đủ 50 script mà
   `#modalRoot .modal` và `.player-fallback` đều không có ⇒ `player_bootstrap` **không bao giờ trả về**. Nguyên
   nhân: một cuộc đua lúc khởi động — lời gọi Tauri phát ra trước khi cầu IPC sẵn sàng (console chỉ có dòng
   *"IPC custom protocol failed, Tauri will now use the postMessage interface instead"*), nên `await` treo.
   Vá: `player-app.ts` gọi `player_bootstrap` **có thử lại** (12 lượt × 1,5 s, mỗi lượt có hạn). An toàn vì
   Rust **nhớ snapshot** (gọi lần hai trả ngay bản đã lưu) và đã có chặn 5 s cho lần đọc stdin đầu.
2. **Cổng #430 báo oan cả năm loại trò.** Nó kết nối CDP rồi **lấy mẫu MỘT lần**; mục tiêu CDP xuất hiện ngay
   khi cửa sổ được tạo, còn snapshot chỉ tới sau. Vá: chờ tới 30 × 400 ms cho tới khi engine có mặt.
3. **Cổng #423 chết ở bước DỌN** với `eval error` không mô tả: nó gọi trực tiếp
   `invoke('player_launch', { gameId })`, mà tham số nay tên `target` ⇒ Tauri trả *"missing required key
   target"*. Vá: `{ target }`; phần dọn viết lại theo hình dạng đã chạy được ở #430, mỗi lời gọi có try/catch
   riêng và kết nối lại khi ngữ cảnh bị huỷ.

**Đo lại.** `ui-player-flag-check` **4/4** (quiz=ok · scenario=ok · matching=ok · treasure-hunt=ok · race=ok) ·
`ui-player-process-check` **13/13** · `tsc` sạch · unit **132/132** · `check` sạch · `verify:css` 66/66 ·
`check:renderer-globals` 0 · `check:ui-test-syntax` 0.

**Chưa kiểm được.** Đường chặng-bài-học-qua-player mới chỉ có **test đọc mã nguồn**; chưa có fixture bài học
(seed bài học cần AI/gọi giáo án), nên **chưa chạy live** — ghi rõ là chưa xác minh. Chưa đo "Tiếp tục" đúng câu
đã dừng khi chặng chạy trong player (kênh tiến trình vẫn do app chính ghi lúc bấm chặng).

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
