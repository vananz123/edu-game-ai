# Trạng thái dự án

Bàn giao mới nhất nằm ngay trong file này (3 mục gần nhất). Các bàn giao cũ được lưu ở
`docs/handoff/status/` — mỗi ngày một file, nối thêm vào cuối file của ngày đó khi cần.
Quy ước: sau mỗi việc, chèn bàn giao mới ngay dưới tiêu đề "Bàn giao gần nhất"; nếu quá 3 mục,
chuyển mục cũ nhất vào file lưu trữ đúng ngày của nó và cập nhật mục lục.

## Mục lục bàn giao
### 2026-12-01 — #401 Gộp hai nút "Tạo từ giáo án này" + "✨ Tạo bằng AI" thành MỘT nút

- **Yêu cầu:** một nút duy nhất tạo bài học từ giáo án bằng AI.
- **Đã làm:** hàng tạo bài học còn **hai** nút — **"✨ Tạo bài học từ giáo án (AI)"** (chính) và "🖇 Ghép từ
  trò có sẵn". Một nút, ba nhánh theo thứ tự:
  1. **AI soạn** (`lessonGameCreateFromAi`, `kind: lesson`) khi đã đăng nhập và **còn lượt**;
  2. **app TỰ dựng** bài học trực tiếp từ chính nội dung ấy (`designGameLesson`) khi chưa đăng nhập / hết
     lượt / AI lỗi — kèm **một câu cuối** nói rõ: "… App đã dựng bài học N chặng trực tiếp từ chính nội
     dung ấy (không dùng AI).";
  3. chưa có nguồn nào (không chọn giáo án, không dán) ⇒ nói thẳng cần gì, **không gọi máy chủ**.
  Nguồn chữ giữ như #386b: **phần dán thắng** nếu đã có ≥40 ký tự, else giáo án đang chọn.
- **Vì sao có nhánh tự dựng:** nguyên tắc offline-first — hết lượt AI **không** có nghĩa là không tạo được
  bài (đúng ca #387). Vì vậy nút **không bị khoá** khi hết lượt; câu `title` nói trước nó sẽ làm gì.
- **Ba lỗi của chính lượt này, đều do phép đo bắt:**
  1. nút bị **khoá khi chưa có giáo án đã lưu** — mà nút còn nhận nội dung dán tay ⇒ mất đường tạo bài;
  2. câu giải thích "AI chưa soạn được…" bị chính câu "Đã tạo bài học 5 chặng" của đường tự dựng **đè
     mất** ⇒ giáo viên tưởng AI đã làm việc (cổng đo được: toast cuối chỉ còn "Đã tạo bài học 5 chặng.");
  3. hàng nút lệch 2–6px giữa ô chọn và hai nút ⇒ `align-items: center`.
- **Cổng `ui-lesson-games-check` giữ 48/48 với ba phép đo được viết lại cho hợp đồng mới:** nút gộp phải
  thấy được + bấm trúng và nói cả "AI" lẫn "giáo án"; hết lượt ⇒ câu nói lượt tính theo **tài khoản**, nút
  **vẫn bấm được** và `title` hứa "tự dựng từ giáo án"; gateway hỏng ⇒ nói rõ AI không soạn được **và vẫn
  ra một bài học** dựng từ giáo án (không phải "không tạo gì" như trước).
- **Kiểm lại:** `tsc` sạch · unit **128/128** · `npm run check` sạch · `verify:css` **66/66** ·
  `check:renderer-globals` 0 hàm thiếu (1353 hàm / 10 933 chỗ gọi) · `cargo tauri build` OK (installer
  **16 510 126 B**) · `ui-lesson-games-check` **48/48** (hai lượt liền) · `ui-dark-surface-check` **35/35** ·
  `ui-page-trail-check` **38/38** · `ui-lesson-page-check` **23/23** · `ui-results-rename-check` **11/11** ·
  `ui-cloud-generate-check` **5/5** · `ui-wizard-cloud-check` **11/11** · `ui-lesson-autorun-full` **5/5
  chặng** + chặng cuối "Xong ✓".
- **Chưa kiểm:** nhánh AI **thành công thật** qua nút gộp với một giáo án đã chọn (cổng đo bằng payload
  dựng sẵn + cửa hạn mức thay thế; đường thật cần tài khoản còn lượt); nhánh tự dựng khi **hết lượt** trên
  một tài khoản thật.
- **Việc nên làm tiếp:** chạy thử bằng tay một lượt có thật (đăng nhập + còn lượt) để thấy AI soạn, rồi
  **phát hành v0.5.8** (trang release vẫn chờ `GH_TOKEN` có `contents: write`).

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
