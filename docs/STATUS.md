# Trạng thái dự án

Bàn giao mới nhất nằm ngay trong file này (3 mục gần nhất). Các bàn giao cũ được lưu ở
`docs/handoff/status/` — mỗi ngày một file, nối thêm vào cuối file của ngày đó khi cần.
Quy ước: sau mỗi việc, chèn bàn giao mới ngay dưới tiêu đề "Bàn giao gần nhất"; nếu quá 3 mục,
chuyển mục cũ nhất vào file lưu trữ đúng ngày của nó và cập nhật mục lục.

## Mục lục bàn giao
### 2026-12-02 — #402 Phát hành v0.5.8

- **Tăng version 0.5.7 → 0.5.8** ở sáu chỗ (package.json, package-lock, tauri.conf.json, Cargo.toml,
  `server/index.ts` /health, `worker/index.ts` DEFAULT_VERSION) + bài kiểm `worker-gateway.test.ts`.
- **Gateway đã deploy** (`node --env-file=.env scripts/deploy-worker.js` — `npm run deploy:worker` KHÔNG nạp
  `.env` nên báo thiếu token): bundle 817 175 B, secret GEMINI + SUPABASE_SERVICE_ROLE ok. `/health` trả
  **0.5.8**; `smoke:gateway` **4/4**.
- **Bộ cài v0.5.8: 16 512 075 B**; `check:embedded` khớp 6228,9 KiB.
- **Cổng trên đúng bộ cài này:** `ui-dark-surface` 35/35 · `ui-lesson-games` **48/48** · `ui-page-trail`
  38/38 · `ui-lesson-page` 23/23 · `ui-results-rename` 11/11 · `ui-item-assets-editor` 157/157 ·
  `ui-editor-cloud` 15/15 · `ui-answer-reveal` 13/13 · `ui-fill-blank-boxes` 15/15 · `ui-account` 21/21 ·
  `ui-account-guest` 17/17 · `ui-lesson-autorun-full` **5/5 chặng** + chặng cuối "Xong ✓".
- **Lỗi token GitHub đã hết:** `GH_TOKEN` nay có `contents=write` (token fine-grained, repo public) ⇒
  `POST /releases` trả **201**. Đây là việc đã bị chặn từ v0.5.7.
- **Đã phát hành:** tag `v0.5.8` = `2e93cd8` (khớp HEAD) ⇒
  https://github.com/vananz123/edu-game-ai/releases/tag/v0.5.8 với tệp đính kèm
  `EduGame-Studio-0.5.8-x64-setup.exe` (16 512 075 B, state `uploaded`). Trang release còn thiếu của
  **v0.5.7** cũng đã tạo (nội dung đầy đủ, ghi rõ bộ cài nằm ở v0.5.8):
  https://github.com/vananz123/edu-game-ai/releases/tag/v0.5.7
- Nội dung phát hành: `docs/releases/v0.5.8.md` (gộp #378–#401).
- **Chưa kiểm:** cài lại bộ cài v0.5.8 trên máy khác; nhánh AI **thành công thật** qua nút gộp #401 với tài
  khoản còn lượt.
- **Việc nên làm tiếp:** cài thử bộ cài mới ở chế độ người dùng thật (giáo viên), rồi tới phần còn treo
  của trình soạn bài học (hình thẻ lấy từ minh họa câu hỏi đầu; thẻ ở ≤600px/1920).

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
