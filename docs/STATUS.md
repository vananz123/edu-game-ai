# Trạng thái dự án

Bàn giao mới nhất nằm ngay trong file này (3 mục gần nhất). Các bàn giao cũ được lưu ở
`docs/handoff/status/` — mỗi ngày một file, nối thêm vào cuối file của ngày đó khi cần.
Quy ước: sau mỗi việc, chèn bàn giao mới ngay dưới tiêu đề "Bàn giao gần nhất"; nếu quá 3 mục,
chuyển mục cũ nhất vào file lưu trữ đúng ngày của nó và cập nhật mục lục.

## Mục lục bàn giao
### 2026-12-02 — #403 Năm việc người dùng báo về trang Bài học trò chơi

- **① Bảng tạo thu gọn khi đã có bài học.** Trước: bảng đầy đủ (ô chọn giáo án + ba nút + khối dán + dòng
  gợi ý) nằm trên danh sách, chiếm gần nửa màn hình 1366×768 và đẩy bài học xuống dưới. Nay: **chưa có bài
  học nào ⇒ bảng mở** (đó là việc duy nhất làm được); **đã có bài ⇒ một hàng "＋ Tạo bài học mới"** kèm một
  câu mô tả, và bảng mở ra khi bấm (có nút "Thu gọn" để đóng lại). Đo được: thẻ bài học đầu tiên ở **y=83**
  trong khung 768px, bảng tạo `hidden`.
- **② Quy trình "AI trước, tự dựng sau" nói ngay trên màn hình.** Dòng mới dưới hàng nút: *"Bấm nút trên:
  **AI soạn câu hỏi trước**; chưa đăng nhập hoặc hết lượt thì app **tự dựng bài học** từ chính giáo án ấy
  (không cần mạng). Dù đi đường nào, bài học tạo ra vẫn cần bạn xem lại rồi bấm “Lưu bài học”."* — đo bằng
  hình chữ nhật: nằm trong bảng, trong khung nhìn, cao ≥28px.
- **③ "Sửa bài học" lên ĐẦU trang.** Nay nằm cùng hàng với tên bài, bên phải (cạnh "📄 Xem giáo án"), **trên
  thẻ chặng đầu tiên** — không còn trôi xuống dưới phần mô tả. Đo: cùng hàng với tiêu đề, cao 30px, trên
  thẻ chặng, trong dải đầu trang.
- **④ Nguồn giáo án ngay trên đầu trang.** Bài học dựng từ giáo án hiện *"… · từ giáo án
  `di-tim-le-song-viktor-emil-frankl.pdf`"* và nút **"📄 Xem giáo án"**: về kho giáo án, cuộn tới đúng thẻ
  và **đánh dấu** nó 1,8 giây. Nếu tệp nguồn đã bị xoá thì nói thẳng.
- **⑤ Bản nháp AI phải nói "chưa lưu".** Trước: bài học do AI soạn nằm trên mục lục mà **không có gì nói nó
  chưa được ghi**; giáo viên rời trang và mất. Nay có dải cảnh báo **"Bản nháp chưa lưu"** với hai nút
  **"Lưu bài học"** (ghi vào kho ngay) và **"Bỏ bản nháp"**. Đo được: trước khi lưu kho có 0 bài tên đó,
  sau khi bấm Lưu có 1, dải biến mất.
- **Một lỗi thật của chính lượt này:** dòng hạn mức AI **biến mất sau mỗi lần vẽ lại trang** — `lessonGameLoadAiQuota()`
  trả về sớm khi đã có số trong bộ nhớ, mà lần vẽ mới thì phần tử là rỗng mới. Nay luôn `lessonGameDrawAiQuota()`
  trước khi trả về (cổng đo được: dòng hạn mức rỗng ngay sau khi mở bảng tạo).
- **Cổng `ui-lesson-games-check` 48 → 55/55**, sáu phép đo mới: bảng thu gọn + thẻ trong màn hình đầu; dòng
  quy trình thấy được trong bảng; "Sửa bài học" ở đầu trang; nguồn giáo án + "Xem giáo án" chỉ đúng tệp;
  bản nháp AI có dải + Lưu ghi đúng kho; **danh sách chịu dữ liệu thật lớn** (tên tiếng Việt dài + slug dài
  + **12 chặng**: thẻ 351px, tên xuống dòng, không tràn ngang, thẻ nằm trong màn hình đầu) và dọn sạch bài
  tạm (còn 0).
- **Kiểm lại:** `tsc` sạch · unit **128/128** · `npm run check` sạch · `verify:css` **66/66** ·
  `check:renderer-globals` 0 hàm thiếu (1356 hàm / 10 975 chỗ gọi) · `cargo tauri build` OK ·
  `ui-lesson-games-check` **55/55** · `ui-dark-surface-check` **35/35** · `ui-page-trail-check` **38/38** ·
  `ui-lesson-page-check` **23/23** · `ui-results-rename-check` **11/11** · `ui-account-check` **21/21** ·
  `ui-account-guest-check` **17/17** · `ui-lesson-autorun-full` **5/5 chặng**.
- **Chưa kiểm:** dải "Bản nháp chưa lưu" ở **theme tối** (cổng tương phản chưa đi qua dải này); cảnh báo khi
  **rời trang** lúc còn bản nháp (hiện chỉ có dải tại chỗ, không chặn điều hướng); bài học cũ tạo trước #400
  vẫn mang tên slug — đổi tên được bằng "Sửa bài học", không tự sửa dữ liệu người dùng.
- **Việc nên làm tiếp:** đo dải nháp ở theme tối + cảnh báo rời trang; rồi **phát hành v0.5.9** cho nhóm
  việc #403 (v0.5.8 đã lên GitHub, gồm #378–#401).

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
