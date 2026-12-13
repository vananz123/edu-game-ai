# Trạng thái dự án

Bàn giao mới nhất nằm ngay trong file này (3 mục gần nhất). Các bàn giao cũ được lưu ở
`docs/handoff/status/` — mỗi ngày một file, nối thêm vào cuối file của ngày đó khi cần.
Quy ước: sau mỗi việc, chèn bàn giao mới ngay dưới tiêu đề "Bàn giao gần nhất"; nếu quá 3 mục,
chuyển mục cũ nhất vào file lưu trữ đúng ngày của nó và cập nhật mục lục.

## Mục lục bàn giao

### #434 — Phiên dạy 5 chặng trong player: cổng live `ui-lesson-session-player-check` 7/7

**Câu hỏi của một giáo viên.** Đi hết cả bài — năm chặng, năm loại trò — với player thì sao? Cổng #433b chỉ
chứng minh MỘT chặng. Cổng mới dựng bài học **5 chặng** (quiz · scenario · matching · treasure-hunt · race) qua
`saveGameLesson`, mở bài học, rồi bấm nút chạy **từng chặng một**, đo ba thứ mỗi lượt: sân chơi có mở không,
**tiến trình chặng có được app chính ghi lại** không (`plays ≥ 1`), và tiến trình chơi đã đóng chưa.

| Chặng | Loại | Thời gian mở |
| --- | --- | --- |
| stage-01 | quiz | 1 502 ms |
| stage-02 | scenario | 1 395 ms |
| stage-03 | matching | 1 354 ms |
| stage-04 | treasure-hunt | 1 388 ms |
| stage-05 | race | 1 361 ms |

**Kết quả 7/7.** Cả năm chặng mở đúng trò (engine thật, đúng tiêu đề chặng), `plays` của từng chặng đều ≥ 1,
không tiến trình mồ côi, cổng dọn sạch bài học.

**Điều đáng ghi:** trong một phiên dạy, chặng mở **~1,4 s** — nhanh hơn nhiều so với **~4,0 s** khi mở từ thẻ
thư viện (#431), vì WebView2 đã ấm. Thời gian cũng **không chậm dần** qua năm chặng (chênh lệch dưới 150 ms),
tức tiến trình chơi đóng sạch sau mỗi chặng, không rò tài nguyên.

**Đã chạy.** `check:ui-test-syntax` 0 · cổng mới **7/7** trên binary #433b (cờ bật).

**Chưa làm.** Cổng bấm "chạy chặng" rồi **dừng tiến trình chơi** (`playerStop`) chứ chưa chơi hết câu để đi qua
hộp "chuyển chặng" của sản phẩm · chưa đo "Tiếp tục" đúng câu đã dừng · cờ vẫn mặc định TẮT.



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
