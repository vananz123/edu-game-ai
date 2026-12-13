# Trạng thái dự án

Bàn giao mới nhất nằm ngay trong file này (3 mục gần nhất). Các bàn giao cũ được lưu ở
`docs/handoff/status/` — mỗi ngày một file, nối thêm vào cuối file của ngày đó khi cần.
Quy ước: sau mỗi việc, chèn bàn giao mới ngay dưới tiêu đề "Bàn giao gần nhất"; nếu quá 3 mục,
chuyển mục cũ nhất vào file lưu trữ đúng ngày của nó và cập nhật mục lục.

## Mục lục bàn giao

### #435 — Chơi hết một chặng trong player: ghi kết quả + mời "Sang Chặng 2" (và hai lỗi thật của lớp chặn)

**Việc làm.** Khi chặng chạy trong tiến trình player, không có `wireResultSession` nào chạy trong cửa sổ chính,
nên chặng không bao giờ được đánh dấu xong và giáo viên không thấy lời mời chuyển chặng. Nay: sau khi mở player,
app chính **theo dõi `playerStatus`**; khi cửa sổ chơi đóng thì **đối soát** với phiên vừa ghi — có phiên ⇒ ghi
`completed` + điểm qua đúng `lessonStageFinished` và hiện khung "Hoàn thành Chặng 1 … Sang Chặng 2"; không có
phiên (giáo viên đóng giữa ván) ⇒ ghi `interrupted`. Một nguồn sự thật duy nhất: bảng phiên.

**Hai lỗi thật, chỉ lộ khi chơi hết một ván trong player:**

1. **Kết quả không bao giờ tới app chính.** Màn kết quả hiện *"Chưa lưu được kết quả. Bấm Thử lưu lại"*, bấm
   lại vẫn hỏng, tiến trình chơi treo. Nguyên nhân đo được: `window.__TAURI__.core` **ĐÓNG BĂNG**
   (`Object.isFrozen(core) === true`, `invoke` không cấu hình lại được), nên mọi cách vá `core.invoke` đều
   ném lỗi trong im lặng — lớp chặn cũ chưa bao giờ được cài. Thêm nữa `desktop-adapter-tauri` **giữ** bản
   chụp `api.core.invoke` lúc dựng. Vá: lớp chặn **thay cả `__TAURI__.core`** bằng một lớp kế thừa (descriptor
   của `core` là `configurable+ writable`, đã kiểm live) và **chờ** `__TAURI__` xuất hiện (20 ms × 500);
   adapter đọc `api.core.invoke` **lúc gọi**.
2. **Cổng #433b đỏ vì lý do không liên quan.** Nó bấm nút "Mở bài học" trong danh sách, mà danh sách chỉ đọc
   kho khi CHƯA có dữ liệu (họ lỗi #410) ⇒ lượt chạy sau một cổng khác không thấy bài vừa seed. Vá: cổng mở
   bài bằng đúng hàm `lessonGameOpen` — phép đo của nó là **nút chạy chặng**, không phải danh sách.

**Kết quả (binary mới, cờ bật):** `ui-lesson-session-player-check` **8/8** — chơi hết chặng 1:
`{"panel":true,"status":"completed","points":120,"max":120}`, khung ghi *"🎉 Hoàn thành Chặng 1: … 120/120 điểm
· Tiếp theo: Chặng 2 · Thử thách tình huống"* · `ui-lesson-stage-player-check` **5/5** ·
`ui-player-flag-check` **4/4** · `ui-player-process-check` **13/13** · unit **132/132**.

**Chưa làm.** Chưa đo "Tiếp tục" (resume câu đã dừng) khi chặng chạy trong player · chưa thử bấm "Sang Chặng 2"
để đi tiếp cả bài trong một mạch · cờ vẫn mặc định TẮT.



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
