# Trạng thái dự án

Bàn giao mới nhất nằm ngay trong file này (3 mục gần nhất). Các bàn giao cũ được lưu ở
`docs/handoff/status/` — mỗi ngày một file, nối thêm vào cuối file của ngày đó khi cần.
Quy ước: sau mỗi việc, chèn bàn giao mới ngay dưới tiêu đề "Bàn giao gần nhất"; nếu quá 3 mục,
chuyển mục cũ nhất vào file lưu trữ đúng ngày của nó và cập nhật mục lục.

## Mục lục bàn giao

### 2026-11-26 — #380 hộp thoại xác nhận trong bản Tauri trả Promise ⇒ "Huỷ" vẫn xoá

- **Yêu cầu (nguyên văn):** "trang giáo án khi tôi chọn trên 2 giáo án có sẵn và xóa chúng đi sẽ
  bị lỗi".
- **Gốc rễ (đo được trên bản đóng gói):** `String(window.confirm)` là
  `async function(e){return "Ok"===await n("plugin:dialog|message",…)}` — **Tauri v2 thay `confirm()`
  bằng dialog plugin BẤT ĐỒNG BỘ, trả về một Promise**. Mã cũ viết `if (!confirm(...)) return;`, mà
  `!Promise` **luôn** là `false`, nên câu trả lời của người dùng chưa bao giờ được đọc: **bấm Huỷ vẫn
  xoá**, đóng hộp thoại vẫn xoá, và hộp thoại còn mở trong khi danh sách đã bị sửa xong ở phía sau.
- **Không chỉ một chỗ:** 10 lời gọi `confirm()` trần trong renderer, gồm cả hai chỗ đáng sợ nhất —
  "Rời trình chỉnh sửa? Thay đổi chưa lưu sẽ mất." (⇒ **luôn** làm mất bài đang sửa) và "Dự án hiện
  tại có nội dung chưa lưu…" ở wizard (⇒ **luôn** thay thế bản nháp chưa lưu).
- **Sửa:** thêm `src/renderer/shared/dialog-confirm.ts` với `await`-able
  `confirmAction(message)` — chờ Promise (Tauri) **và** dùng được với boolean (Electron/browser);
  chỉ `true`/`'Ok'` là đồng ý, `confirm` ném lỗi hay không tồn tại thì coi như **huỷ** (đây là các
  thao tác không hoàn tác được). 10 chỗ gọi đổi sang `await confirmAction(...)`; ba handler phải
  thành `async` (`editor/page.ts` nút quay lại, và hai chỗ đã async sẵn).
- **Chứng minh cổng không "xanh khống" (canary):** đặt lại đúng luật cũ ở **một** chỗ
  (`if (!confirm(...))` cho "Xoá đã chọn") rồi chạy cổng ⇒ **6/8**, hai check "bấm Huỷ" đỏ với
  đúng bằng chứng *"còn 0/3 · toast=Đã xoá 3 giáo án."*. Khôi phục ⇒ **8/8**.
- **Cổng mới `tests/ui/ui-confirm-cancel-check.js` 8/8:** tạo 3 tài liệu tổng hợp, chọn đúng 3, rồi
  thay `window.confirm` bằng **bốn** hình dạng thật — `Promise<false>` (Tauri, Huỷ) ⇒ **không xoá
  gì**; `false` (Electron, Huỷ) ⇒ không xoá gì; `Promise<true>` ⇒ xoá đúng 3; `true` ⇒ xoá đúng 3.
  Cổng tự dọn tài liệu thử của mình và kiểm luôn "thanh chọn rỗng sau khi xoá".
- **Unit `tests/unit/dialog-confirm.test.ts` (119/119 suite):** 9 ca hành vi (boolean, Promise,
  `'Ok'`, `undefined`, ném lỗi) + **quét toàn bộ `src/renderer`** đòi **0** lời gọi `confirm(` trần
  + đòi `dialog-confirm.js` được nạp TRƯỚC `controller.js`.
- **Kết quả đo:** `tsc` sạch · unit **119/119** · `npm run check` sạch · `verify:css` **66/66** ·
  `check:renderer-globals` 0 undefined (**1 205** hàm, **9 718** call site) · `check:embedded`
  **6 217,2 KiB** · `cargo tauri build` OK · `ui-lesson-chat-attach-check` **28/28** ·
  `ui-lesson-chat-send-check` **15/15** · `ui-lesson-page-check` **21/21** · `ui-motion-check`
  **19/19** · `ui-account-check` **23/23**.
- **Ảnh:** `tests/ui/shots/lesson-confirm-cancel-380.png`.
- **Chưa đo:** hộp thoại native thật (cổng thay `confirm`, không bấm được hộp thoại của Windows) —
  bản thân plugin vẫn chưa được bấm bằng tay sau khi sửa; và chưa thử "Rời trình chỉnh sửa?" bằng
  tay để thấy bản nháp còn nguyên.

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
