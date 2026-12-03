# Trạng thái dự án

Bàn giao mới nhất nằm ngay trong file này (3 mục gần nhất). Các bàn giao cũ được lưu ở
`docs/handoff/status/` — mỗi ngày một file, nối thêm vào cuối file của ngày đó khi cần.
Quy ước: sau mỗi việc, chèn bàn giao mới ngay dưới tiêu đề "Bàn giao gần nhất"; nếu quá 3 mục,
chuyển mục cũ nhất vào file lưu trữ đúng ngày của nó và cập nhật mục lục.

## Mục lục bàn giao
### #408 — Hàng công cụ thẻ câu hỏi thành HAI cụm; kéo-thả biết mình đã làm bẩn

**Bối cảnh.** Đầu thẻ câu hỏi để `justify-content:space-between` chia khoảng trống cho **từng** phần tử: ở
1366px mỗi khe rộng **143px** (đo được), nên nút Xoá nằm cách nút Nhân bản cả gang tay, và mắt phải quét cả
chiều ngang thẻ mới nối được "câu này" với "xoá câu này". Cùng lúc: kéo-thả đổi thứ tự (cặp ghép, đội, ô,
câu hỏi đường đua) chỉ `insertBefore` rồi vẽ lại preview — không phát ra `input`/`change`/`click` nào, nên
thanh lưu vẫn nói "chưa có thay đổi" và rời trang lúc đó là mất thứ tự vừa sắp, im lặng.

**Đã làm.**
1. **Hai cụm** trong `features/editor/questions.ts` và `features/editor/race.ts`: `.editor-question-title`
   (số câu + ô chọn loại/độ khó, kèm tay nắm kéo ở bảng đường đua) và `.editor-question-tools` (AI · nhân
   bản · cặp mũi tên `.editor-question-nudge` · xoá **đứng cuối**). Nút xoá rời khỏi ô chọn loại câu.
2. **CSS** (`components.css`): đầu thẻ `flex-wrap` + `gap:8px 12px`, cụm công cụ `margin-left:auto` để chỉ
   còn **một** khe giữa hai cụm, và `.editor-question-nudge` gom cặp mũi tên thành một khối liền (khe trong
   cụm 0–5px thay vì 143px).
3. **Kéo-thả đánh dấu bẩn** (`features/editor/drag.ts`): `reorderByDrop()` so chỉ số **trước/sau** khi chèn
   và trả `true/false`; chỉ khi thứ tự THẬT SỰ đổi mới bắn `editor:reorder` (nổi bọt) — thả vào đúng chỗ cũ
   thì không bắn, nên không đánh dấu bẩn oan.
4. `features/editor/page.ts` nghe `editor:reorder` trên chính trang soạn ⇒ `markDirty()`; thêm
   `editorHasUnsavedChanges()` đọc cờ `data-dirty` của thanh lưu, và `core/bootstrap.ts` dùng nó cho cảnh báo
   đóng cửa sổ (trước đó chỉ cảnh báo khi còn bản nháp AI).
5. **Lỗi theme tối có sẵn, cổng bắt được**: 5 nút + ô nhập trong khối ảnh của mục (`.editor-art-swap`,
   `.editor-art-buttons select`, `input`/`textarea` trong `.editor-question`) vẫn `rgb(255,255,255)` trên nền
   tối. Đã thêm luật tối dùng lại bốn tầng `--surface-*`.

**Kiểm.** `tsc` sạch · unit **128/128** · `check` sạch · `verify:css` **66/66** ·
`check:renderer-globals` 0 (1369 hàm, 11 045 chỗ gọi) · `check:ui-test-syntax` 0 · `npm run build:tauri` +
`cargo tauri build` OK. Cổng mới **`ui-editor-question-row-check` 13/13** (`#408a…l`: đầu thẻ đúng **2** phần
tử trực tiếp · đo được cả bốn kích thước 1366/1920/820/600 · khe giữa các nút thao tác **5px** ở mọi kích
thước (trước: 143px) · không nút nào bị che/bấm trượt, vùng bấm ≥ 22px, không tràn ngang · hàng công cụ
xuống dòng khi chật (khe cụm 219px ở 820, 135px ở 600) · theme tối **0 nền sáng, 0 chữ < 4,5:1** · thả tại
chỗ ⇒ cờ `data-dirty` vẫn `0` · kéo thật ⇒ cờ `1` + "Có thay đổi chưa lưu" + thứ tự `p2,p3,p1` ·
`editorHasUnsavedChanges()` = true · bấm quay lại ⇒ hỏi "Rời trình chỉnh sửa?" và chọn Ở LẠI thì vẫn ở trang
soạn · lưu ⇒ kho có đúng `p2,p3,p1` ("Hai,Ba,Một") · dọn sạch trò tạm).
Cùng lượt xanh: `ui-item-assets-editor-check` 157/157 · `ui-dark-surface-check` 33/33 · `ui-page-trail-check`
38/38 · `ui-lesson-games-check` 64/64 · `ui-results-rename-check` 11/11 · `ui-wizard-setup-check` 14/14 ·
`ui-editor-cloud-check` 15/15.
Ảnh: `tests/ui/shots/review8-editor-row-1366.png`, `review8-editor-row-600.png`,
`review8-editor-row-1920.png`, `review8-editor-row-dark.png`.

**Chưa kiểm.** Cửa sổ rất hẹp (< 480px) nơi cụm công cụ có thể cần xuống hai dòng; cảnh báo đóng cửa sổ của
trình soạn qua hộp thoại Tauri thật (cổng đo `beforeunload` + hàm đọc cờ, không đóng app thật); kéo-thả bằng
chuột thật (cổng dùng `DragEvent` tổng hợp, như các cổng #294/#369).

### #407 — Ẩn/hiện cột "Dự án đang làm" trên màn tạo trò chơi

**Bối cảnh.** Cột "Dự án đang làm" chiếm `minmax(270px,.8fr)` bên phải (đo được **340px** ở 1366×768). Khi giáo
viên đang soạn một bài mới, nó không giúp gì mà còn đẩy form cấu hình xuống; trên máy chiếu trong lớp, 340px
ấy là chỗ của câu hỏi và đáp án.

**Đã làm.** Thêm công tắc ẩn/hiện, theo đúng luật của #368 (thanh bên):
1. `src/renderer/features/wizard/projects-panel.ts` — `wizardProjectsPrefRead/apply/set/toggle/init`, trạng thái ở
   `document.documentElement.dataset.wizardProjects` (`shown` | `hidden`) và nhớ trong `localStorage`
   (`edugame.wizard.projects`). Trạng thái nằm **ngoài** `#wizardRoot` vì mỗi lần `render()` dựng lại phần thân —
   một class trên `<aside>` sẽ mất y như #368.
2. Nút **"Ẩn"** nằm ngay trong phần đầu cột; nút **"Dự án đang làm (N)"** hiện ở phần đầu trang khi cột đã ẩn
   (chỉ khi đó mới có nghĩa). Phần đầu trang đọc trạng thái lúc vẽ (`wizardProjectsIsHidden()`), nên một lần vẽ
   lại không làm nút hiện sai chỗ.
3. CSS (`wizard.css`): ẩn thì lưới phải thành **MỘT cột** (`grid-template-columns:minmax(0,1fr)`), không chỉ
   `display:none` cái `<aside>` — nếu chỉ ẩn aside, lưới vẫn giữ cột 270px và form vẫn hẹp y như cũ.
4. `bootstrap.ts` gọi `initWizardProjectsToggle()` **trước** lần vẽ đầu tiên, như `initSidebarToggle()`.

**Kiểm.** `tsc` sạch · unit **128/128** · `check` sạch · `verify:css` **66/66** ·
`check:renderer-globals` 0 (1368 hàm, 11 039 chỗ gọi) · `check:ui-test-syntax` 0 · `build:tauri` +
`cargo tauri build` OK · **`ui-wizard-setup-check` 10 → 14/14** (#407a…d: cột hiện mặc định 340px + có nút Ẩn ·
ẩn ⇒ cột 0px, cột nội dung **724 → 1076px**, nút "Hiện" hiện ra · ẩn sống qua lần vẽ lại · bấm "Dự án đang
làm" ⇒ cột về 340px và cột nội dung về 724px) · `ui-draft-guard` 10/10 · `ui-input-routing` 52/52 ·
`ui-wizard-structure` 19/19 · `ui-wizard-motion` 8/8 · `ui-dark-surface` 29/29 · `ui-typography-readability`
PASS.
Ảnh: `tests/ui/shots/review7-panel-shown-407.png`, `review7-panel-hidden-407.png`,
`review7-panel-hidden-dark-407.png` — ẩn cột thì form rộng hết (cấu hình ở y=381/768, trong khung nhìn, không
tràn ngang).

**Chưa kiểm.** Bố cục ở ≤600px và 1920 của cả hai trạng thái; ẩn/hiện khi cửa sổ hẹp (dưới 1180px) nơi lưới
vốn đã một cột.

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
