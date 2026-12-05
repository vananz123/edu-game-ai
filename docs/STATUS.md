# Trạng thái dự án

Bàn giao mới nhất nằm ngay trong file này (3 mục gần nhất). Các bàn giao cũ được lưu ở
`docs/handoff/status/` — mỗi ngày một file, nối thêm vào cuối file của ngày đó khi cần.
Quy ước: sau mỗi việc, chèn bàn giao mới ngay dưới tiêu đề "Bàn giao gần nhất"; nếu quá 3 mục,
chuyển mục cũ nhất vào file lưu trữ đúng ngày của nó và cập nhật mục lục.

## Mục lục bàn giao
### #413 — Khung chat Giáo án hỏi số câu khi chưa được chọn

**Đã làm.**
1. `src/renderer/shared/lesson-chat-intent.ts` — bản mirror classic-script của luật nhận diện ý định và số
   câu; `tests/unit/lesson-chat-intent-mirror.test.ts` đối chiếu trực tiếp với luật main để bắt sai lệch.
2. `src/renderer/features/lesson-chat.ts` — khi yêu cầu tạo bộ câu hỏi chưa nêu số và giáo viên chưa chỉnh
   số câu trong cuộc chat, hỏi số câu trước khi gửi. Huỷ không gửi và giữ nguyên câu hỏi; số nói trong câu
   thắng giá trị ô; ô soạn được làm trống ngay khi gửi nhưng không xoá nội dung mới gõ trong lúc chờ.
3. Khi AI đang sinh câu trả lời, bong bóng dùng ba chấm động, giữ nhãn truy cập cho screen reader và tôn
   trọng `prefers-reduced-motion`.
4. `src/services/lesson/lesson-chat.ts` — số được nói rõ trong câu hỏi thắng số truyền từ giao diện.

**Kiểm.** `npm run check` — TypeScript sạch, cú pháp 87 tệp UI sạch. `npm test` — build thành công,
**130/130** unit test qua; gồm parity intent/count main ↔ renderer. Lượt `npm test` đầu tiên báo import type
chưa export; đã sửa nguồn import và chạy lại thành công. `git diff --check` sạch.

**Chưa kiểm.** Cổng CDP `check:lesson-chat-ui` và thao tác trực tiếp trên Tauri chưa chạy; kiểm thử mới bao
phủ parity luật và toàn bộ unit suite. Tiếp theo: chạy cổng chat trên Tauri/WebView2 với profile dữ liệu cô
lập, đo hỏi số / huỷ / gửi chậm / gõ câu tiếp theo và trạng thái `prefers-reduced-motion`.

### #412 — Trang Giáo án: ẩn/hiện khối "Tài liệu của tôi"

**Bối cảnh.** Chủ dự án: "với trang giáo án cho phép ẩn/hiện tài liệu của tôi". Trang Giáo án vốn hai cột cố
định (`clamp(600px,63%,900px)` cho chat + phần còn lại cho danh sách, #182): khi giáo viên đang hỏi AI hoặc
đứng trước lớp với một bài đã mở, danh sách tệp nguồn chỉ chiếm chỗ. Không có đường thu nó lại.

**Đã làm.**
1. `src/renderer/features/lesson-plans-docs.ts` — `lessonDocsPrefRead/apply/set/toggle/init`, trạng thái ở
   `document.documentElement.dataset.lessonDocs` (`shown` | `hidden`), nhớ trong `localStorage`
   (`edugame.lessonDocs`). Cùng luật với #368 (thanh bên) và #407 (cột "Dự án đang làm"): CSS đọc thuộc tính
   trên `<html>`, JS chỉ nói ý định, nên một lần `render()` không thể làm cột hiện lại.
2. `src/renderer/pages/lesson-plans.ts` — `<section data-lesson-docs-panel>` + nút **"Ẩn"** trong phần đầu
   khối, `aria-expanded` đổi theo trạng thái.
3. `src/renderer/features/lesson-chat.ts` — nút **"Tài liệu của tôi (N)"** nằm ở phần đầu KHUNG CHAT, chỉ hiện
   khi khối đã ẩn. Một nút nói "hiện" mà nằm trong thứ đang ẩn thì không bấm được; đây đúng chỗ #407 đã đặt
   nút "Dự án đang làm (N)".
4. `src/renderer/styles/lesson-chat.css` — ẩn thì **cả cột** danh sách rời bố cục **và lưới về MỘT cột**
   (`html[data-lesson-docs="hidden"] .lesson-two-col{grid-template-columns:minmax(0,1fr)}`). Chỉ `display:none`
   cái `<section>` là chưa đủ: track ~37% vẫn còn và khung chat vẫn hẹp y như cũ — đúng lỗi #407 đã đo.
5. `src/index.html` nạp script trước `pages/lesson-plans.js`; `bootstrap.ts` gọi `initLessonDocsToggle()`
   **trước** lần vẽ đầu để cột không nhá ra rồi biến mất ở mỗi lần mở app.

**Lỗi thứ hai, ảnh chụp bắt được.** Khi cột đã ẩn, khung chat chỉ rộng **795px** trong cột **1086px**: một dải
trống 291px bên phải trông y như cột cũ còn sót. Nguyên nhân: ở ≥1181px `.lesson-chat-col` là flex row (để
giãn chiều cao), mà trong flex row một mục `width:auto` co lại bằng nội dung. Sửa: `.lesson-chat-frame` thêm
`width:100%`. Đo lại: khung **1086px trong cột 1086px**, không còn dải trống.

**Kiểm.** `tsc` sạch · unit **128 → 129/129** (suite mới `tests/unit/lesson-docs-toggle.test.ts`: mặc định
hiện · đã ẩn thì mở app ra là ẩn · sáu giá trị rác đều ra "hiện" · công tắc nhớ hai chiều · bấm nút thật ·
localStorage bị chặn vẫn đổi được) · `check` sạch · `verify:css` **66/66** ·
`check:renderer-globals` 0 · `check:ui-test-syntax` 0 · `build:tauri` + `cargo tauri build` OK ·
**cổng mới `ui-lesson-docs-toggle-check` 18/18** trên binary: khối hiện + có thẻ tệp · bấm "Ẩn" ⇒ **cả cột**
rời bố cục, khung chat **684 → 1086px** và lấp đầy cột · localStorage = `hidden` · nút "Tài liệu của tôi (31)"
hiện trong phần đầu khung chat, nằm trong màn hình và bấm trúng · rời trang rồi quay lại vẫn ẩn · bấm nút
hiện ⇒ cột **372px** và chat **684px** trở lại, localStorage = `shown` · không tràn ngang · theme tối nút hiện
đạt **7,97:1** trên nền `rgb(21,26,41)` · cổng tự dọn tài liệu thử và trả trạng thái về "hiện".
Đo thêm ở 1366/1024/820/600: khung chat luôn bằng đúng bề rộng cột, không tràn ngang ở cả bốn cỡ.
Ảnh: `tests/ui/shots/review12-lesson-docs-shown-412.png`, `review12-lesson-docs-hidden-412.png` (chat chiếm
hết chỗ, nút "Tài liệu của tôi (31)" ở phần đầu khung chat).

**Chưa kiểm.** Theme tối của CẢ trang khi cột đã ẩn (mới đo riêng nút "hiện") · trạng thái khi kho tệp
**rỗng** (nút "hiện" không có số đếm) · cửa sổ **< 600px** · và nợ cũ của #410/#411 giữ nguyên.

### #411 — Câu chuyển chặng nói rõ chặng kế là TRÒ GÌ

**Bối cảnh.** Chủ dự án, ngay sau #410: "lúc chuyển chặng phải hiện thông báo kiểu, sang chặng tiếp theo là
trò gì đó". Bản #399 chỉ ghi `Tiếp theo: Chặng 2 · <tên chặng>` — mà tên chặng thường đặt theo NỘI DUNG
("Ghép thuật ngữ với câu trong giáo án"), không nói loại trò. Giáo viên đứng trước lớp không biết mình sắp mở
ghép cặp hay đường đua để kịp dặn học sinh.

**Đã làm** (`src/renderer/features/lesson-games/controller.ts`, chỉ hai chỗ nói câu ấy):
1. Khung "Chuyển chặng" (`lessonStageCompleteNotice`): nhãn trò lấy từ `LESSON_STAGE_GAME_LABELS` — cùng bảng
   mà mục lục, thẻ chặng và trình soạn đang dùng, nên ba màn không lệch. Câu mới:
   `Tiếp theo: Chặng 2 · Ghép cặp kiến thức — Ghép thuật ngữ với câu trong giáo án`.
2. Dòng báo tự chuyển chặng ("Chạy cả bài"): cùng thứ tự, `Sang Chặng 2/5 · Ghép cặp kiến thức — <tên chặng>`.
3. Nhãn trò suy từ `gameType` của chính chặng kế (không chép chuỗi), nên đổi tên loại trò một chỗ là cả ba
   màn đổi theo.

**Kiểm.** `tsc` sạch · unit **128/128** · `check` sạch · `verify:css` **66/66** ·
`check:renderer-globals` 0 · `check:ui-test-syntax` 0 · `build:tauri` + `cargo tauri build` OK ·
**`ui-lesson-games-check` 65/65** — phép đo #399 giờ ĐÒI câu "Tiếp theo" chứa đúng nhãn trò của chặng kế
(lấy từ chính bảng của app, không phải chuỗi viết tay) · **`ui-lesson-autorun-full` 5/5** — dòng toast tự
chuyển chặng phải khớp một trong năm nhãn trò, đo được
`"Sang Chặng 2/5 · Ghép cặp kiến thức — Ghép thuật ngữ với câu trong giáo án"`.
Đo bố cục ở 1366/1024/820/600: câu "Tiếp theo" vẫn **một dòng**, 13px, nằm trong panel (620px, ở 600px là
576px), không tràn ngang, tiêu đề và hai nút vẫn trong khung.
Ảnh: `tests/ui/shots/review11-next-stage-411.png`, `review11-next-stage-600-411.png` (câu chuyển chặng đọc
được trọn, hai nút cùng hàng).
Cùng lượt xanh trên cùng binary: `ui-confirm-cancel` 13/13 · `ui-page-trail` 45/45 · `ui-wizard-setup` 14/14 ·
`ui-editor-question-row` 13/13 · `ui-lesson-page` 23/23 · `ui-input-routing` 52/52 · `ui-dark-surface` 33/33 ·
`ui-typography-readability` PASS · `ui-wizard-cloud` 11/11 · `ui-wizard-structure` 19/19 · `ui-wizard-motion`
8/8 · `ui-wizard-cancel-genre` 8/8 · `ui-draft-guard` 10/10 · `ui-results-rename` 11/11 · `ui-editor-cloud`
15/15 · `ui-item-assets-editor` 157/157 · `ui-account` 21/21 · `ui-account-guest` 17/17 ·
`ui-project-selection` PASS.

**Chưa kiểm.** Nhãn trò trong câu chuyển chặng khi chặng kế là **kho báu/đường đua/điền từ** (mới đo qua
ghép cặp; ba loại kia đi cùng một bảng nhãn nên rủi ro thấp, nhưng chưa chạy) · câu dài hơn ở cửa sổ
**< 600px** (mới đo 600) · và toàn bộ nợ cũ của #410 giữ nguyên (đồng ý khi thao tác xoá lỗi giữa đường,
nhánh `confirm()` của Electron thật, breadcrumb < 600px).
