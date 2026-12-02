# Trạng thái dự án

Bàn giao mới nhất nằm ngay trong file này (3 mục gần nhất). Các bàn giao cũ được lưu ở
`docs/handoff/status/` — mỗi ngày một file, nối thêm vào cuối file của ngày đó khi cần.
Quy ước: sau mỗi việc, chèn bàn giao mới ngay dưới tiêu đề "Bàn giao gần nhất"; nếu quá 3 mục,
chuyển mục cũ nhất vào file lưu trữ đúng ngày của nó và cập nhật mục lục.

## Mục lục bàn giao
### 2026-12-01 — #400 Soi giao diện "Bài học trò chơi": 4 lỗi thật, 1 lỗi chặn trang

Đã chụp và soi bốn bề mặt ở 1366 (`tests/ui/shots/review2-lesson-*.png`): danh sách bài học, màn hình bắt
đầu, trình soạn bài học, bảng "Ghép từ trò có sẵn". Bốn lỗi đã sửa:

1. **Hộp thoại đang mở KHÔNG đóng khi đổi trang.** Mở "✎ Đổi tên người chơi" rồi bấm một mục ở sidebar ⇒
   lớp phủ vẫn nằm trên trang mới và nuốt mọi cú bấm (ảnh chụp thấy nó che nửa bảng chọn trò). Vì
   `askText` gắn lớp phủ vào `<body>`, nó không thuộc trang nào nên đổi trang không làm nó biến mất. Nay
   `closeAllDialogs()` (một cửa duy nhất, dọn cả `.ask-text-backdrop` và `.lesson-info-backdrop`) chạy
   trong `navigate()`.
2. **Tên bài học là slug tên tệp.** Giáo án `di-tim-le-song-viktor-emil-frankl.pdf` cho ra thẻ bài học
   mang đúng chuỗi đó. Nay `lessonTitleFromSourceName()` (game-engine): bỏ đuôi tệp, `-`/`_` ⇒ dấu cách,
   gộp khoảng trắng, viết hoa chữ đầu, **giữ nguyên dấu tiếng Việt**. Unit `lesson-title.test.ts` (5 nhóm).
3. **Ô "Mô tả" trong trình soạn là input một dòng** ⇒ câu mô tả dài bị cắt cụt giữa từ. Nay là textarea
   rộng 2 dòng, và ô "Tên bài học" chiếm 2 cột để hàng đầu đầy lưới (không còn khoảng trống bên phải).
   Thêm placeholder cho Môn / Lớp / Mục tiêu (trước đó là ô trống không nói cần gì).
4. **Thẻ bài học: ba số liệu dính nhau** ("5 chặng 32 phút 0/5 đã xong") ⇒ nay có dấu `·` và cả ba số đều
   đậm như nhau. Cột số thứ tự trong bảng chọn trò cũng có chỗ trống nhìn thấy được (`·`) thay vì biến mất
   cho tới lần tick đầu.

- **Cổng:** `ui-results-rename-check` **10 → 11/11** (mở hộp thoại → bấm sidebar → 1/0 lớp phủ, trang đã
  đổi); `ui-lesson-games-check` giữ **48/48**; `ui-lesson-autorun-full` **5/5 chặng** + chặng cuối "Xong ✓".
- **Kiểm lại:** `tsc` sạch · unit **127 → 128/128** · `npm run check` sạch · `verify:css` **66/66** ·
  `check:renderer-globals` 0 hàm thiếu (1353 hàm / 10 925 chỗ gọi) · `cargo tauri build` OK ·
  `ui-dark-surface-check` **35/35** · `ui-page-trail-check` **38/38** · `ui-lesson-page-check` **23/23** ·
  `ui-item-assets-editor-check` **157/157** · `ui-editor-cloud-check` **15/15**.
- **Chưa sửa (đã ghi nhận, không phải lỗi):** bảng "Tạo bài học từ giáo án" chiếm chỗ của danh sách khi đã
  có bài học (muốn thu gọn thì phải đổi cả ba cổng đang bấm trực tiếp vào nút trong bảng); khoảng trắng
  lớn dưới danh sách khi chỉ có 1–2 bài học; nhãn sidebar bị cắt "Đầu trường kiến thức —…" (danh sách
  "Gần đây" của sidebar, không thuộc trang này).
- **Việc nên làm tiếp:** thu gọn bảng tạo bài học thành một nút "＋ Tạo bài học mới" khi đã có bài (kèm sửa
  cổng), rồi **phát hành v0.5.8** (trang release vẫn chờ `GH_TOKEN` có `contents: write`).

### 2026-12-01 — #399b Ba phép đo còn thiếu của thông báo chuyển chặng: theme tối, chặng cuối, chế độ tự động

- **Theme tối:** khung "Chuyển chặng" được mở trên theme tối rồi đo bằng bộ đo dùng chung
  (`tests/ui/lib/dark-surface.js` — vẽ màu ra canvas, không đoán): **0 nền sáng, 0 chỗ chữ dưới 4,5:1**.
  Đo màu thì mở khung bằng chính hàm của app (cùng markup với đường thật) — phép đo ở đây là phép đo MÀU,
  đường đi đã đo ở #399.
- **Chặng cuối:** phép đo đầu tiên của tôi SAI và tự nó cho thấy tại sao — nó mở lại chặng cuối (đã xong)
  rồi đóng ngay, và không thấy khung nào, vì **chơi lại đặt chặng về "đang chơi"** nên lúc đóng nó là
  "gián đoạn", không phải "hoàn thành". Muốn đo nhánh chặng cuối thì phải **chơi hết chặng ấy thật**.
  Nay `ui-lesson-autorun-full` chơi lại chặng 5 tới hết (vòng tự chơi được tách thành `AUTO_STEP` để
  dùng lại, cộng một cờ `__egCloseResult` để đóng màn kết quả — màn kết quả của chặng cuối không có nút
  "tiếp" nào nên vòng cũ bấm "lưu kết quả" mãi): khung ghi **"🎉 Hoàn thành Chặng 5: Đường đua củng cố"**,
  nút **"Xong ✓"**, **không** mời "Sang Chặng", có câu "Đây là chặng cuối của bài học", bấm ⇒ khung đóng.
- **Chế độ "Chạy cả bài":** mỗi vòng của vòng tự chơi đọc số lớp phủ `.lesson-info-backdrop`; kết quả
  **0 trong suốt 5 chặng** — đúng thiết kế #399 (khung chờ bấm sẽ mâu thuẫn và chặn chính bước tự chuyển).
- **Cổng:** `ui-lesson-games-check` **47 → 48/48** (thêm #399b theme tối); `ui-lesson-autorun-full` nay
  đo thêm hai điều trên (in ra "khung … KHÔNG hiện lần nào trong chế độ tự động" và dòng chặng cuối).
- **Một lỗi của chính phép đo, đã sửa:** `ui-lesson-games-check` chạy **hai lượt trong một phiên** lần này
  đỏ hai phép đo hình (`elementFromPoint` trượt) vì lớp phủ của lượt trước còn sót; trên phiên mới chạy
  hai lượt liền đều **48/48**.
- **Kiểm lại:** `tsc` sạch · unit **127/127** · `npm run check` sạch · `verify:css` **66/66** ·
  `ui-lesson-games-check` **48/48** (hai lượt liền) · `ui-dark-surface-check` **35/35** ·
  `ui-page-trail-check` **38/38** · `ui-lesson-page-check` **23/23** · `ui-results-rename-check` **10/10** ·
  `ui-lesson-autorun-full` **5/5 chặng** + chặng cuối "Xong ✓" (0 bài tạm).
- **Chưa kiểm:** thông báo ở **1920** và cửa sổ hẹp ≤600px; bấm "Xong ✓" ở chặng cuối trên một bài học
  **một chặng** (đường đi có).
- **Việc nên làm tiếp:** đo khung ở 1920/≤600px, rồi tới việc **phát hành v0.5.8** (5 chỗ tăng version +
  2 gateway + worker + tag + trang release — trang release vẫn chờ `GH_TOKEN` có `contents: write`).

### 2026-12-01 — #399 Thông báo chuyển chặng sau khi xong một chặng (mẫu `docs/archive/nextc.png`)

- **Yêu cầu:** mẫu `docs/archive/nextc.png` — khung "Hoàn thành Chặng N: …", một dòng nói đã làm được
  gì, hai nút: **sang chặng sau** (nút chính) và **về trang chủ** (nút phụ).
- **Đã làm:** đóng màn kết quả của một chặng **đã xong** ⇒ hiện khung **"🎉 Hoàn thành Chặng N: …"** với
  **"N câu đã xong · P/M điểm"**, dòng **"Tiếp theo: Chặng N+1 · …"** (chặng cuối thì nói "Đây là chặng
  cuối của bài học."), và hai nút **"Sang Chặng N+1 →"** (mở đúng chặng kế) + **"🏠 Về mục lục"**. Chặng
  cuối thì nút chính đổi thành **"Xong ✓"**.
- **Chỗ đặt:** `lessonStageInterrupted()` — hàm này chạy khi sân chơi đóng (mọi trò đều đi qua đây), và nó
  chỉ báo thông báo khi chặng đã **hoàn thành**; chặng chưa xong vẫn được đánh dấu "gián đoạn" như trước.
  Nhờ vậy không trò nào phải biết về bài học, và không có đường báo thứ hai (cùng lý do #385 chọn
  `wireResultSession` làm nơi duy nhất báo "chặng đã xong").
- **Không hiện khi đang "Chạy cả bài":** ở chế độ ấy việc chuyển chặng **tự xảy ra sau 2,2 giây**, nên một
  khung chờ bấm sẽ mâu thuẫn với chính chế độ đó (và chặn luôn bước tự chuyển). Đọc `autoRun` TRƯỚC khi
  `lessonStageInterrupted` tắt nó — đọc sau thì giá trị luôn là `false`.
- **Hai nút gắn một lần trên `body`** (`lessonCompleteBindOnce`): khung được tạo lại mỗi lần, gắn listener
  theo khung thì mỗi lần tạo là một lần gắn thừa.
- **Ảnh chụp bắt hai lỗi chữ:** (a) tiêu đề khung "🎉 Hoàn thành chương" **lặp lại** câu của thân khung
  ("🎉 Hoàn thành Chặng 1: …") — nay tiêu đề là **"Chuyển chặng"**; (b) dòng "Tiếp theo: …" là dòng **nhạt
  nhất** trong khung dù nó là thông tin để đọc — nay dùng màu chữ chính.
- **Cổng `ui-lesson-games-check` 46 → 47/47:** đóng màn kết quả ⇒ khung hiện **đúng một** lớp phủ, tiêu đề
  có "Hoàn thành Chặng 1" + **tên chặng**, nút chính "Sang Chặng 2 →", có nút về mục lục, **chữ ≥16px**
  (19px), **nút ≥34px** (39px), khung **nằm trong cửa sổ**, lớp phủ phủ kín ngang; bấm nút chính ⇒ khung
  biến mất và `running.stageId === stage-02`.
- **Kiểm lại:** `tsc` sạch · unit **127/127** · `npm run check` sạch · `verify:css` **66/66** ·
  `check:renderer-globals` 0 hàm thiếu (1351 hàm / 10 919 chỗ gọi) · `cargo tauri build` OK ·
  `ui-lesson-games-check` **47/47** · `ui-dark-surface-check` **35/35** · `ui-page-trail-check` **38/38** ·
  `ui-lesson-page-check` **23/23** · `ui-lesson-autorun-full` **5/5 chặng** (không bị thông báo chặn).
- **Chưa kiểm:** thông báo ở theme tối (cổng tương phản chưa đi qua khung này); chặng cuối ("Xong ✓") —
  đường đi có, chưa đo; thông báo khi chặng vừa chơi **xong một phần** (không hiện — đúng thiết kế, chưa
  có phép đo riêng).
- **Việc nên làm tiếp:** đo nhánh **chặng cuối** ("Xong ✓", không có "Sang Chặng") và đo khung này trong
  theme tối; sau đó là "ở chế độ Chạy cả bài thì KHÔNG hiện" bằng một phép đo riêng.
