# Trạng thái dự án

Bàn giao mới nhất nằm ngay trong file này (3 mục gần nhất). Các bàn giao cũ được lưu ở
`docs/handoff/status/` — mỗi ngày một file, nối thêm vào cuối file của ngày đó khi cần.
Quy ước: sau mỗi việc, chèn bàn giao mới ngay dưới tiêu đề "Bàn giao gần nhất"; nếu quá 3 mục,
chuyển mục cũ nhất vào file lưu trữ đúng ngày của nó và cập nhật mục lục.

## Mục lục bàn giao

### 2026-11-26 — #379 trả lời đáp án KHÔNG được đổi kích thước bốn ô (toàn màn hình)

- **Yêu cầu (nguyên văn):** "kiểm tra trò chơi tại trang số 3 ở cuối cùng chế độ toàn màn hình câu
  số 2 khi trả lời đáp án thì kích thước bị thay đổi. tôi cần nó không thay đổi gì". Trò đó là
  `sample-traffic-001` ("Thử thách an toàn giao thông", template `scenario`), thẻ **cuối** trang 3
  (9 thẻ/trang ⇒ thẻ 22/22).
- **Ba nguyên nhân, đo được ở 1366x768:**
  1. `#answerFeedback` là live region **ẨN** (`.quiz-answer-live`, 1x1, `clip-path: inset(50%)`), mà
     luật bố cục cũ key vào `> #answerFeedback:not(:empty)` ⇒ **chữ vô hình** vẫn làm lưới rời
     `flex: 1 1 auto`: hàng ô **126px → 67px**, lưới **265 → 161px**.
  2. `.stage-bottom` cao **17 → 42px** khi nút "Tình huống tiếp theo →" mọc ra (50px ở 1440x900,
     59px ở 1920x1080).
  3. `answer-celebrate`/`answer-shake` phóng **1.03x** và lắc **±6px** ⇒ ô đúng **630x126 →
     652x100**, ô sai dịch **-5.6px**.
- **Sửa:** (1) điều kiện bố cục đổi sang phản hồi **nhìn thấy được**
  (`#answerFeedback.quiz-answer-live:has(.feedback-discussion)` — thứ duy nhất mở live region thành
  khối theo #225); (2) chừa sẵn hàng đáy `min-height: clamp(42px, 3.6vw, 60px)`; (3) tắt hẳn hai
  animation đổi hình học khi toàn màn hình — màu ô đã nói đủ đúng/sai.
- **Ba cách đã thử, hai cách HỎNG** (ghi vào DECISIONS): `min-height: 42px` cứng chỉ đúng ≤1366px;
  đổi `.hidden` thành `display:block !important` **không có tác dụng** vì `.hidden` nằm trong
  `@layer utilities` và **layer không tên thua layer có tên** với `!important`; đưa nút ra khỏi luồng
  bằng `position: absolute` thì hết xê dịch nhưng nút **đè lên ô D 13px**.
- **Đo lại (5 cỡ màn):** 1024x640 · 1280x700 · 1366x768 · 1440x900 · 1920x1080 — hình chữ nhật của
  **cả bốn ô**, chiều cao hàng đáy và độ tràn sân khấu **giống nhau tuyệt đối** trước/sau khi bấm
  (lệch **0px**; ô 630x110 ở 1366, 664x160 ở 1440, 892x228 ở 1920). Nút không chồng lên ô nào.
- **Cổng mới `tests/ui/ui-fullscreen-answer-stable-check.js` 13/13**: mở đúng trò bằng đường người
  dùng đi (Thư viện → trang 3 → thẻ cuối → nút toàn màn hình), chơi thật để sang câu 2, đo trước
  khi bấm và ở **+120ms / +400ms / +1500ms**, sai lệch cho phép **1px**; kiểm cả 1440 và 1920; kiểm
  "cửa chống tràn còn nguyên" bằng cách chèn một khối thảo luận thật rồi đòi lưới **phải** nhường
  chiều cao; và **dọn sạch** bằng `[data-play-close]` (cổng để lại modal toàn màn hình từng làm
  `ui-fullscreen-check` đỏ 8/20 — nay 20/20 khi chạy ngay sau).
- **Kết quả đo:** `tsc` sạch · unit **118/118** · `npm run check` sạch · `verify:css` **66/66** ·
  `check:renderer-globals` 0 undefined · `check:embedded` **6 217,2 KiB** · `cargo tauri build` OK ·
  `ui-fullscreen-check` **20/20** · `ui-fullscreen-density-check` **8/8** · `ui-play-surface-check`
  **812/812** · `ui-answer-mode-check` **219/219** · `ui-motion-check` **19/19** ·
  `ui-lesson-page-check` **21/21**.
- **Ảnh:** `tests/ui/shots/fullscreen-q2-379-before.png`, `-after.png`.
- **Chưa đo:** trò **quiz** (Đấu trường) trên màn hình thật; cửa sổ ≤ 640px cao (ở 1024x640 sân khấu
  vẫn tràn 28px — **giống nhau** trước/sau, tức là không xê dịch, nhưng vẫn tràn như cũ); cảm giác
  bằng mắt khi bấm trên video.

### 2026-11-26 — #378 lời mời ở khung chat rỗng: "Hỏi về giáo án của bạn"

- **Yêu cầu:** "Cứ hỏi, không cần mở giáo án … Xóa câu này đổi lại thành hỏi về giáo án".
- **Câu cũ dài 4 dòng và chỉ vào một nút KHÔNG CÒN TỒN TẠI:** nó viết "gắn giáo án bằng nút **Chọn
  giáo án** trong khung gõ", nhưng từ #375 hai nút đó đã gộp thành **một nút "＋"** — tức là lời mời
  đang dạy người dùng đi tìm một thứ không có trên màn hình.
- **Câu mới:** tiêu đề **"Hỏi về giáo án của bạn"** + hai dòng: *"Gắn giáo án bằng nút **＋** trong
  khung gõ để câu trả lời kèm trích dẫn đúng bài. Cần bộ câu hỏi thì hỏi thẳng, ví dụ "tạo 8 câu hỏi
  về bài này"."* Ngắn hơn một nửa, và chỉ vào đúng control đang có.
- **Cổng `tests/ui/ui-lesson-page-check.js` 17 → 21/21** với bốn check mới: tiêu đề đúng chữ mới;
  câu cũ **đã biến mất**; câu mời **không** nhắc "Chọn giáo án" đã bị gộp; và câu mời **có** nhắc nút
  "＋". Ba check sau là loại lỗi đã xảy ra thật: một lời mời trỏ vào control đã bị gộp thì vẫn "qua"
  mọi cổng cũ vì không cổng nào đọc nội dung câu đó.
- **Kết quả đo:** `tsc` sạch · unit **118/118** · `npm run check` sạch · `verify:css` **66/66** ·
  `check:renderer-globals` 0 undefined · `check:embedded` **6 217,2 KiB** · `cargo tauri build` OK ·
  `ui-lesson-chat-attach-check` **28/28** · `ui-lesson-chat-send-check` **15/15** · `ui-motion-check`
  **19/19** · `ui-account-check` **23/23**.
- **Ảnh:** `tests/ui/shots/lesson-empty-378.png` (toàn trang) và `-zoom.png` (khối rỗng 2×).
- **Chưa đo:** chưa hỏi thử một câu thật để thấy khối rỗng biến mất đúng lúc; độ dài câu mới chỉ đo
  bằng số dòng nhìn thấy, không đo bằng số ký tự người đọc.

### 2026-11-26 — #377 popup dính sát nút "+", và hết nháy khi chọn giáo án

- **Yêu cầu (nguyên văn):** "tôi cần phần pop up gần nút + hơn, lỗi khi chọn giáo án bị nháy".
- **Vì sao popup ở xa:** nó được neo vào **đỉnh cả khung gõ** (`bottom: calc(100% + 8px)` của
  `.lesson-chat-field`), mà khung gõ cao 99 px ⇒ đo được đáy popup cách nút **69 px**. Giờ neo vào
  chính nút: `bottom: 46px` (nút chiếm 8–38 px từ đáy khung) + `left: 4px` ⇒ **cách nút 8 px, lệch
  trái 4 px**, và không che nút "+" hay mũi tên gửi. Nhân đó thu bề rộng **460 → 380 px** và
  `max-height 320 → 300`: ở 460 px nó phủ gần kín cả khung gõ lẫn hàng chip (ảnh 2× cho thấy đúng
  thế); tên tệp đã có "…" nên hẹp hơn không mất thông tin. Che khung gõ còn **54%**.
- **Nguyên nhân cú "nháy" (đo được):** mỗi lần tick một giáo án gọi `render()` — hàm vẽ lại **toàn
  bộ trang**: **29 mutation** trong `#pageContent`, phần tử `.lesson-chat-pop` bị **thay bằng phần tử
  mới**, nên `eg-pop-up` **chạy lại** ⇒ màn hình nháy đúng lúc người dùng đang tick.
- **Sửa:** thêm `lessonChatSyncPicked()` — chỉ sửa ba thứ thật sự đổi khi tick (hàng chip, câu gợi ý
  dưới khung gõ, trạng thái nút gửi) **tại chỗ**; bảng chọn không phải vẽ lại vì ô checkbox đã tự
  đổi. Áp cho cả `lesson-chat-pick-all` ("Chọn tất cả"/"Bỏ chọn" đổi mọi ô tại chỗ) và
  `lesson-chat-remove-doc`.
- **Đo lại:** tick một giáo án ⇒ **2 mutation** (trước 29), **cùng một phần tử popup**, **0** lần
  animation nhập cảnh; hàng chip và câu gợi ý vẫn cập nhật đúng ("Đã chọn 4 giáo án…"). "Chọn tất
  cả" ⇒ 4 mutation, cùng phần tử, 0 animation, 5 chip, mọi ô đã tick.
- **Cổng `tests/ui/ui-lesson-chat-attach-check.js` lên 28/28** (+5 check): popup cách nút **≤ 12 px**
  và lệch trái **≤ 10 px**; tick một giáo án ⇒ **cùng phần tử DOM**, **0 animation**, **≤ 6
  mutation**, chip/gợi ý khớp số đã tick. Một check cũ được viết lại cho đúng câu hỏi mới: popup dính
  vào nút thì **nằm đè** lên khung gõ là đúng, điều không được phép là che hai nút dưới cùng.
- **Kết quả đo:** `tsc` sạch · unit **118/118** · `npm run check` sạch · `verify:css` **66/66** ·
  `check:renderer-globals` 0 undefined · `check:embedded` **6 217,2 KiB** · `cargo tauri build` OK ·
  `ui-lesson-chat-send-check` **15/15** · `ui-lesson-page-check` **17/17** · `ui-motion-check`
  **19/19** · `ui-account-check` **23/23**.
- **Ảnh:** `tests/ui/shots/lesson-chat-popup-377.png` (toàn trang), `-zoom.png` (2×, bản 460 px trước
  khi thu hẹp).
- **Chưa đo:** cảm giác "hết nháy" bằng mắt người trên video (chỉ đo được: cùng phần tử, 0 animation,
  2 mutation); chưa thử khi cửa sổ ≤ 500 px cao.
