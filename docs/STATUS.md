# Trạng thái dự án

Bàn giao mới nhất nằm ngay trong file này (3 mục gần nhất). Các bàn giao cũ được lưu ở
`docs/handoff/status/` — mỗi ngày một file, nối thêm vào cuối file của ngày đó khi cần.
Quy ước: sau mỗi việc, chèn bàn giao mới ngay dưới tiêu đề "Bàn giao gần nhất"; nếu quá 3 mục,
chuyển mục cũ nhất vào file lưu trữ đúng ngày của nó và cập nhật mục lục.

## Mục lục bàn giao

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
