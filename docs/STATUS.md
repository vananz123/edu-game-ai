# Trạng thái dự án

Bàn giao mới nhất nằm ngay trong file này (3 mục gần nhất). Các bàn giao cũ được lưu ở
`docs/handoff/status/` — mỗi ngày một file, nối thêm vào cuối file của ngày đó khi cần.
Quy ước: sau mỗi việc, chèn bàn giao mới ngay dưới tiêu đề "Bàn giao gần nhất"; nếu quá 3 mục,
chuyển mục cũ nhất vào file lưu trữ đúng ngày của nó và cập nhật mục lục.

## Mục lục bàn giao
### #406 — Bước 3+4 gộp thành MỘT màn "Chọn trò chơi & cấu hình"

**Bối cảnh.** Chọn thể loại (bước 3) rồi bấm "Tiếp tục · Cấu hình" để sang một trang thứ hai chỉ có form
(bước 4): giáo viên đi qua một bước trống, và mỗi lần đổi ý về thể loại lại phải quay về đầu. Tệ hơn, đổi thể
loại dựng lại config từ đầu — số câu giáo viên vừa gõ về mặc định mà không ai báo.

**Đã làm.**
1. **Một màn, một nút.** `renderWizardSetup()` dựng cả hai phần: danh sách thể loại ở trên, cấu hình của thể
   loại ĐANG chọn hiện ngay dưới (`data-wizard-config-host`), chân màn hình chỉ còn **"Tiếp tục tạo nội
   dung"**. `wizardNext()` ở cả `recommend` lẫn `configure` gọi `wizardRecommendNext()` → lưu cấu hình → sang
   bước tạo. Chọn thể loại giờ **đưa phần cấu hình vào khung nhìn** (`wizardRevealConfigHost`): ở 1366×768 ô
   "Tên trò chơi" từng nằm ở y=798/768.
2. **Hợp đồng lưu dự án KHÔNG đổi.** `wizardSteps` còn 4 mục (bước 4 thành `generate`), nhưng `project.step`
   vẫn là `'recommend'`/`'configure'` như cũ; `wizardStepIndex()` ánh xạ `'configure'` về cùng một mục, nên dự
   án đã lưu vẫn mở đúng. Dự án lưu ở `configure` mở lại là màn gộp với đúng thể loại + cấu hình.
3. **Đổi thể loại không mất cấu hình.** `wizardRememberGenreCount()` nhớ số lượng của từng trò;
   `wizardConfigForGenreSwitch()` mang theo trường CHUNG (tên, chủ đề, môn, lớp, độ khó, thời lượng, chế độ
   tạo, đối tượng, hình thức, phong cách, mục tiêu trọng tâm) và khôi phục số lượng của trò được quay lại
   (đặt `countTouched` để dự báo không ghi đè).
4. **Dự báo vẫn đúng.** Prediction về sau chỉ điền khi `!countTouched`; số giáo viên tự chỉnh (kể cả khi mở
   lại dự án đã lưu cấu hình) không bị ghi đè — sửa thêm: `wizardOpenProject` nay coi **cấu hình đã lưu** là
   đã chốt số lượng (cổng đo được: lưu 11, mở lại thành 4).
5. **Nhánh ngân hàng câu hỏi vẫn không dùng AI.** Bỏ bản nháp cũ nay **giữ `draftSource`** khi
   `draftOrigin === 'source'` — trước đó nó bị xoá và màn gộp mời Fast/Thinking cho một lần chạy không gọi
   model. Nhánh này cũng không còn nút "Tiếp tục · Cấu hình".
6. **Hướng dẫn gộp theo (#405).** Bảng tạo chỉ còn MỘT lời: AI trước → tự dựng offline; ghép 2–12 trò; dán
   tay; mọi đường ra bản nháp phải "Lưu bài học". Không còn "Tạo bằng AI"/"Tạo từ giáo án này".
7. **Chữ nhỏ hơn 11px** trong thẻ Thư viện (`lib-card-kind`, `lib-mode-pill` 10,5px) được nâng lên **11px** —
   cổng `ui-typography-readability-check` bắt được.

**Kiểm.** `tsc` sạch · unit **128/128** (nhóm `ui-wizard-refinement` cập nhật: hàng nút cuối nay nằm ở màn gộp,
không còn nút "Tiếp tục · Cấu hình") · `npm run check` sạch · `verify:css` **66/66** ·
`check:renderer-globals` 0 (1362 hàm, 11 020 chỗ gọi) · `check:ui-test-syntax` 0 · `npm run build:tauri` +
`cargo tauri build` OK.
Cổng trên binary mới (cùng một lượt): **`ui-wizard-setup-check` mới, 9/9** (`#406a…i`: một màn + cấu hình
trong khung nhìn y=400/768 · thanh bước 4 mục, không còn bước `configure` · một nút cuối bấm được · đổi thể
loại giữ tên/môn/lớp · quay lại trò cũ giữ số 9 · dự báo 4 nhưng ô giữ 11 · lưu rồi mở lại đúng 11/11 và có
khối cấu hình · ngân hàng câu hỏi 0 lựa chọn AI + ghi chú "không dùng AI" · dọn sạch 0 dự án tạm) ·
`ui-draft-guard-check` 10/10 · `ui-input-routing-check` 52/52 · `ui-wizard-structure-check` 19/19 ·
`ui-wizard-motion-check` 8/8 · `ui-wizard-cloud-check` 11/11 · `ui-wizard-cancel-genre-check` 8/8 ·
`ui-dark-surface-check` 29/29 · `ui-typography-readability-check` PASS (sau khi nâng 11px) ·
`ui-lesson-games-check` 64/64 · `ui-page-trail-check` 38/38 · `ui-lesson-page-check` 23/23 ·
`ui-results-rename-check` 11/11 · `ui-account-check` 21/21 · `ui-account-guest-check` 17/17 ·
`ui-ai-provider-wizard-check` PASS · `ui-project-selection-check` PASS.
Ảnh: `tests/ui/shots/review6-setup-merged-406.png` (sáng) và `review6-setup-merged-dark-406.png` (tối) — thẻ
thể loại và form là một cột liền, không lớp phủ, không tràn ngang.

**Chưa kiểm.** Bố cục ở ≤600px và 1920 (ảnh đo chạy 1366×768); nhánh AI **thành công thật** qua gateway thật
(cổng vẫn dùng `window.cloudGenerateLesson` giả); cảnh báo rời trang khi còn bản nháp.

### #405 — Bỏ đoạn hướng dẫn cũ trong bảng tạo (gộp còn MỘT lời)

**Bối cảnh.** #404 gộp quy tắc lưu, nhưng bảng tạo vẫn còn **đoạn thứ hai** (`src/renderer/pages/lesson-games.ts`
dòng ~145) mô tả “Tạo từ giáo án này” và “✨ Tạo bằng AI” như **hai đường riêng** — hai nút ấy đã gộp từ #401.
Giáo viên đọc đoạn đó sẽ tưởng nút AI không có đường offline, đúng điều #401 đã sửa trên nút mà bỏ quên trong
chữ.

**Đã làm.** Xoá hẳn đoạn đó; mở rộng `#lessonGameCreateHow` thành **một** lời duy nhất nói đủ: nút chính thử
AI trước → chưa đăng nhập/hết lượt/AI lỗi thì **tự dựng ngay trên máy, không cần mạng**; “🖇 Ghép từ trò có
sẵn” = 2–12 trò trong Thư viện thành chặng; mục dán tay dựng offline; mọi đường đều ra **bản nháp** nên phải
bấm “Lưu bài học”. Không còn tên nút đã gộp ở bất kỳ đâu trên trang tạo.

**Kiểm.** `tsc` sạch · `check:renderer-globals` 0 (1358 hàm, 10 993 chỗ gọi) · `check:ui-test-syntax` sạch ·
`npm run build:tauri` + `cargo tauri build` OK · **`ui-lesson-games-check` 64/64** với phép đo `#403b` viết
lại: lời hướng dẫn phải chứa “AI soạn”, “tự dựng”, “không cần mạng”, “Ghép từ trò”, “bản nháp”, “Lưu bài
học” **và** không chứa “Tạo bằng AI”/“Tạo từ giáo án này” · `ui-page-trail-check` 38/38 ·
`ui-dark-surface-check` 35/35 · ảnh `tests/ui/shots/review5-create-hint-405.png`: một đoạn hướng dẫn 3 dòng,
cao 36px, rộng 1086px, không tràn ngang (dòng thứ hai trong ảnh là **hạn mức AI**, không phải hướng dẫn).

**Chưa kiểm.** Lời hướng dẫn này ở theme sáng (ảnh và cổng đo chạy theme tối của máy); nội dung chữ không phụ
thuộc theme nên rủi ro thấp.

### #404 — Một quy tắc lưu cho mọi đường tạo; trần 12 chặng bị TỪ CHỐI, không cắt; hướng dẫn nói đúng

**Bối cảnh.** Giáo viên không thể đoán trước bài vừa tạo đã nằm trong kho hay chưa: "Tạo từ giáo án này" /
"Tạo từ nội dung dán" / "Ghép từ trò có sẵn" ghi thẳng ra đĩa, còn nút AI thì để nháp. Ba đường, hai quy tắc.
Cùng lượt đó: chọn 13 trò vẫn bấm được "Tạo bài học (13 chặng)" và nhận bài 12 chặng (bộ dựng lặng lẽ dừng),
và Hướng dẫn còn nhắc nút đã bị gộp ở #401.

**Đã làm.**
1. `lessonDraftOpen(lesson, message)` trong `src/renderer/features/lesson-games/controller.ts` — **cả bốn đường
   tạo** (AI, tự dựng từ giáo án, dán tay, ghép từ Thư viện) đều mở **bản nháp** (`unsaved: true`, dải
   "Bản nháp chưa lưu"); **chỉ** `lessonGameSaveDraft` (và "Lưu bài học" của trình soạn bài học) gọi
   `saveGameLesson`. `lessonGameCreateFromDocument` / `FromText` / `lessonGameComposeFromLibrary` không còn ghi
   đĩa và không còn `lessonGameOpen` (bài chưa có trong kho thì mở sẽ hỏng).
2. Câu cuối của nhánh tự dựng nói **ba** điều: AI không soạn được · app đã dựng · đây là **bản nháp**, bấm
   "Lưu bài học". (Trước đó câu này bị chính toast cũ đè mất — #401.)
3. **Tiến trình của bản nháp**: `game_lesson_progress` có khoá ngoại tới `game_lessons`, nên ghi tiến trình cho
   bản nháp sẽ hỏng giữa giờ dạy ⇒ giữ trong bộ nhớ, ghi ra đĩa ngay khi bấm "Lưu bài học".
4. **Trần 12 chặng**: `lessonFromLibraryGames` **từ chối** >12 trò với câu nói trần + số đang chọn + cần bỏ
   bao nhiêu (trước: vòng lặp lặng lẽ dừng ở 12). Giao diện: đã đủ 12 thì ô **chưa chọn bị khoá** kèm `title`
   nói lý do, bộ đếm thành "12/12 trò đã chọn — đã đủ", nút tạo vẫn nói đúng "12 chặng"; và handler `change`
   tự từ chối tick thứ 13 (kèm toast) chứ không tin vào `disabled`.
5. `lessonComposeMax()` đọc trần từ chính bộ dựng — hai con số 12 ở hai nơi là hai luật lệch nhau.
6. Hướng dẫn viết lại thành **một** lời khớp giao diện hiện tại (một nút tạo, AI trước/tự dựng sau, bản nháp
   phải Lưu, "Xem giáo án", trần 12 chặng); không còn "Tạo bằng AI" / "Tạo từ giáo án này".

**Sửa lỗi thật trong lượt này.** `npm run build` chỉ biên dịch TS vào `dist/`; **`npm run build:tauri` mới sinh
`dist-tauri/`** mà binary nhúng. Bỏ bước đó ⇒ cổng đo một binary cũ và báo 8 phép đo đỏ oan ("ô 13 không bị
khoá", "chưa có chữ 12/12", hướng dẫn cũ) — bài học: *cổng đỏ sau khi sửa giao diện thì kiểm bản nhúng trước
khi sửa cổng.*

**Kiểm.** `npx tsc` sạch · unit **128/128** (nhóm `game-lesson-compose` nay khẳng định 13 trò bị TỪ CHỐI,
đúng 12 trò vẫn dựng được 12 chặng `stage-01…stage-12`) · `npm run check` sạch · `verify:css` 66/66 ·
`check:renderer-globals` 0 (1358 hàm, 10 990 chỗ gọi) · `check:ui-test-syntax` sạch · `cargo tauri build` OK.
Cổng trên binary mới: **`ui-lesson-games-check` 55 → 64/64** (thêm `#404a…i`: dán tay mở nháp; Lưu ⇒ kho +1
và dải biến mất; nhánh AI hỏng ⇒ kho **không** tăng, dải hiện, câu cuối nói AI hỏng + bản nháp; hướng dẫn
khớp; "Bỏ bản nháp" ⇒ kho nguyên, về mục lục; 12 trò ⇒ ô 13 khoá + lý do + nút "12 chặng"; bộ dựng từ chối 13;
bài 12 chặng lưu và mở lại đủ 12 thẻ; dọn 13 trò tạm + bài ghép còn 0) ·
`ui-results-rename-check` 11/11 · `ui-page-trail-check` 38/38 · `ui-lesson-page-check` 23/23 ·
`ui-lesson-autorun-full` 5/5 chặng (nay lưu bản nháp trước khi chạy, như giáo viên thật) · dải nháp ở **theme
tối** đo bằng bộ #383: **0 nền sáng, 0 chữ dưới 4,5:1** (`.tmp-404-dark.js`, đã xoá).

**Chưa kiểm.** Cảnh báo khi **rời trang** lúc còn bản nháp (hiện chỉ có dải tại chỗ); bài học cũ tạo trước
#400 vẫn mang tên slug; nhánh AI **thành công thật** qua gateway thật (cổng vẫn dùng
`window.cloudGenerateLesson` giả).
