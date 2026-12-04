# Trạng thái dự án

Bàn giao mới nhất nằm ngay trong file này (3 mục gần nhất). Các bàn giao cũ được lưu ở
`docs/handoff/status/` — mỗi ngày một file, nối thêm vào cuối file của ngày đó khi cần.
Quy ước: sau mỗi việc, chèn bàn giao mới ngay dưới tiêu đề "Bàn giao gần nhất"; nếu quá 3 mục,
chuyển mục cũ nhất vào file lưu trữ đúng ngày của nó và cập nhật mục lục.

## Mục lục bàn giao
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

### #410 — "Xoá" phải xoá: `confirm()` của bản Tauri bị ACL từ chối; danh sách đọc lại mỗi lần mở; báo chặng có tên

**Bối cảnh.** Chủ dự án báo hai lỗi trên bản đóng gói trong cùng một lượt: (1) "lỗi không xóa được" — bấm
**Xoá** một bài học trò chơi thì không có gì xảy ra: không hộp thoại, không mất bài, không một dòng báo;
(2) "chuyển giữa các chặng không có thông báo". Cả hai đo lại được trên binary trước khi sửa.

**Lỗi 1 — `await` cũng NÉM, và nó ném vào chỗ bấm nút.** `confirmAction` bọc lời gọi `confirm(...)` trong
`try`, nhưng **`await Promise.resolve(answer)`** nằm NGOÀI. Trong bản Tauri `confirm` là shim gọi
`plugin:dialog|message`; capability của cửa sổ chính chỉ có `core:default`, nên lời gọi **reject**:
`Command plugin:dialog|message not allowed by ACL`. Lỗi ấy thoát ra khỏi handler click ⇒ không hộp thoại,
không xoá, không toast — và **mọi** thao tác không hoàn tác được của app đều đi qua đây. Không mở quyền
`dialog:`: `tests/unit/tauri-contract.test.ts` CẤM quyền ấy (frontend không được chạm hộp thoại/tệp), nên
chữa đúng chỗ là **hộp thoại trong app**:
1. `confirmAction` bắt cả lỗi đồng bộ lẫn Promise reject ⇒ `askConfirm()`;
2. `askConfirm()` (`src/renderer/shared/dialog-confirm.ts`) là modal trong app, cùng bộ class
   `.modal*`/`.ask-text-modal`, `Enter` = đồng ý, `Esc`/bấm nền = huỷ, phím gắn vào **chính lớp phủ** (gỡ
   node là gỡ listener — không để lại một `keydown` bắt `Enter` của trang sau);
3. `closeAllDialogs()` gọi `__cancel` của hộp đang chờ **trước khi** gỡ: bỏ node mà không settle thì
   `await confirmAction(...)` ở nơi gọi treo mãi.

**Lỗi 2 — danh sách chỉ đọc kho khi CHƯA có dữ liệu.** Trang chỉ đọc khi `!loaded` (hoặc khi danh sách
RỖNG đã cũ), nên một lần đọc xong là đứng im: đo được kho **6** bài mà màn hình vẽ **5** thẻ, bài vừa lưu
chỉ hiện sau khi khởi động lại app. `navigate()` giờ đặt `lessonGamesState.loaded = false` khi mở trang Bài
học trò chơi — chỗ DUY NHẤT biết "người dùng vừa bước vào trang"; luật chống vòng lặp của #397b trong thân
trang giữ nguyên.

**Lỗi 3 — "chuyển chặng" tự động chỉ nói "Chặng 2/3".** Ở chế độ "Chạy cả bài", dòng báo chuyển chặng giờ
mang **tên chặng**: `Sang Chặng 2/3 · Ôn tập ánh sáng và bóng tối qua thí nghiệm 2` — đo được **371px**,
2 dòng, trong khung nhìn, không tràn ngang ở 1366×768. Khung "Chuyển chặng" (#399) vẫn KHÔNG hiện trong chế
độ tự động, đúng thiết kế.

**Kiểm.** `tsc` sạch · unit **128/128** · `check` sạch · `verify:css` **66/66** ·
`check:renderer-globals` 0 (1370 hàm, 11 067 chỗ gọi) · `check:ui-test-syntax` 0 (86 tệp) · `build:tauri` +
`cargo tauri build` OK · **`ui-confirm-cancel-check` 5 → 13/13** (ACL từ chối ⇒ hộp thoại trong app hiện
đúng câu hỏi + hai nút "Huỷ"/"Đồng ý" · nút Đồng ý trong màn hình và bấm trúng · Huỷ ⇒ không xoá · Đồng ý ⇒
xoá đúng 3 · Esc ⇒ huỷ, không để lại phím Enter treo) · **`ui-lesson-games-check` 64 → 65/65** (lưu một bài
trong lúc danh sách đang hiện, sang trang khác rồi quay lại ⇒ thẻ mới xuất hiện, 6 → 7 thẻ) ·
**`ui-lesson-autorun-full` 5/5** + dòng báo có tên chặng. Cùng lượt xanh trên cùng binary: `ui-page-trail`
45/45 · `ui-wizard-setup` 14/14 · `ui-editor-question-row` 13/13 · `ui-lesson-page` 23/23 · `ui-input-routing`
52/52 · `ui-dark-surface` 33/33 · `ui-typography-readability` PASS · `ui-wizard-cloud` 11/11 ·
`ui-wizard-structure` 19/19 · `ui-wizard-motion` 8/8 · `ui-wizard-cancel-genre` 8/8 · `ui-draft-guard` 10/10 ·
`ui-results-rename` 11/11 · `ui-editor-cloud` 15/15.
Hộp xác nhận đo ở 1366/1024/820/600: rộng **460px**, luôn trong khung nhìn, hai nút cùng hàng, không tràn
ngang; theme tối giữ **hòn đảo sáng** như mọi `.modal` khác của app (chữ `#172033` trên `#fff` = **16,3:1**).
Ảnh: `tests/ui/shots/review10-confirm-dialog-410.png` (câu hỏi dài xuống 3 dòng, hai nút cùng hàng) ·
`review10-confirm-410.png` (sau khi xoá: thẻ biến mất, toast "Đã xoá bài học.") ·
`review10-autorun-toast-410.png` (dòng "Sang Chặng 2/3 · <tên chặng>" ở góc phải dưới).

**Chưa kiểm.** "Đồng ý" khi chính thao tác xoá thất bại giữa đường (lỗi từ `deleteGameLessons` sau khi đã
đồng ý) · nhánh `confirm()` của Electron thật (chỉ đo qua stub boolean) · hộp thoại khi trang đang cuộn sâu
(lớp phủ `position:fixed`, chưa đo với trang dài) · và toàn bộ nợ cũ của #409 giữ nguyên (breadcrumb ở
<600px, audit tối toàn màn khi đang mở trình soạn).
