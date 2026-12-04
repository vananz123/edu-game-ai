# Trạng thái dự án

Bàn giao mới nhất nằm ngay trong file này (3 mục gần nhất). Các bàn giao cũ được lưu ở
`docs/handoff/status/` — mỗi ngày một file, nối thêm vào cuối file của ngày đó khi cần.
Quy ước: sau mỗi việc, chèn bàn giao mới ngay dưới tiêu đề "Bàn giao gần nhất"; nếu quá 3 mục,
chuyển mục cũ nhất vào file lưu trữ đúng ngày của nó và cập nhật mục lục.

## Mục lục bàn giao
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

### #409 — Đường dẫn trang theo mẫu breadcrumb Windows Settings (cha xám · › mảnh · con đậm)

**Bối cảnh.** Mẫu gửi kèm — `docs/archive/Screenshot 2026-12-03 222811.png`, dải **634×78px**, đúng một
hàng `Bluetooth & devices › Devices`: nhãn cha **xám**, mũi tên `›` **mảnh xám**, trang hiện tại **đen
đậm**. Đường dẫn của app đang để mắt cha màu **tím thương hiệu + weight 600**, nên nó **ngang hàng** với
trang đang mở: hai liên kết cùng nổi, không còn "tôi đang ở đây".

**Đã làm** (`src/renderer/styles/navigation.css`, chỉ CSS — markup `page-trail.ts` giữ nguyên):
1. Mắt cha dùng `color: inherit` ⇒ mực xám `var(--muted)`; hover **đổi sang** `var(--text)` + gạch chân (trước
   chỉ gạch chân), nên liên kết vẫn thấy bấm được khi trỏ vào. Đo được: link `rgb(95,106,125)` = đúng token
   `--muted`, không còn `--purple` `rgb(98,88,232)`; weight **600**.
2. Mắt cuối `var(--text)` + weight **700** (trong header 18px/800) — **đậm hơn mắt cha**, đúng tương phản bậc
   thang của mẫu.
3. Dấu `›` nhỏ hơn chữ (**11px** so với 12/18px), `opacity .85`, xám — một dấu ngăn, không phải mắt thứ ba.
4. `align-items: baseline`, khe **8px** (trước 6px), `line-height 1.5`/header 1.25 — ba mắt cùng một dòng,
   hộp dòng **22px cho 18px chữ** (leading đủ, không cắt nét).
5. Mũi tên `←` về giữ **màu thương hiệu**: đó là thứ duy nhất trong dòng nói "bấm được để lùi", còn nhãn chữ
   đi theo mực xám như mẫu.

**Sửa tiếp (chủ dự án: "xem lại cỡ chữ đi, không bằng nhau").** Bản đầu để mắt cha **12px** đứng cạnh `<h1>`
**18px** trên CÙNG một dòng: cùng một câu mà chữ nhảy cỡ giữa hai mắt. Mẫu Windows giữ hai nhãn **cùng cỡ**,
bậc thang nằm ở **mực + độ đậm**. Nay header trail có một biến `--trail-size: 18px` cho cả hai nhãn (cha
600 xám · hiện tại 800 mực chính), `›` **14px**, `←` **15px** — không mắt nào to hơn câu. Đo ở bốn bề rộng
(1366/1024/820/600): hai nhãn luôn `18px`, dòng vẫn **một hàng**, không tràn.

**Kiểm.** `tsc` sạch · unit **128/128** · `check` sạch · `verify:css` **66/66** · `check:renderer-globals` 0
(1369 hàm, 11 045 chỗ gọi) · `check:ui-test-syntax` 0 · `npm run build:tauri` + `cargo tauri build` OK ·
**`ui-page-trail-check` 38 → 45/45** — thêm bốn phép đo `#409a…d`: mắt cha **đúng mực xám** và **không phải
tím thương hiệu** (weight ≤ 700) · mắt cuối **đậm hơn** mắt cha (700/800 so với 600) và đúng mực chính · dấu
`›` nhỏ hơn + opacity .85 · ba mắt cùng dòng, khe **8px**, hộp dòng ≥ 1,15× cỡ chữ (không cắt nét) ·
`#409e` hai nhãn **CÙNG cỡ chữ ≥ 16px** · `#409f` `›` và `←` đều **nhỏ hơn** chữ của hai nhãn ·
`#409g` ở **1024/820** vẫn một dòng, cùng cỡ, `›` nhỏ hơn, không tràn.
Cùng lượt xanh trên cùng binary: `ui-dark-surface` 33/33 · `ui-lesson-games` 64/64 · `ui-lesson-page` 23/23 ·
`ui-editor-question-row` 13/13 · `ui-input-routing` 52/52 · `ui-wizard-setup` 14/14.
Ảnh: `tests/ui/shots/review9-trail-light.png`, `review9-trail-dark.png`, `review9b-trail-equal-409.png` — nhãn
cha xám, `›` nhỏ xám, trang hiện tại đen đậm, **cùng cỡ chữ 18px**, cùng baseline, không cắt chữ.

**Chưa kiểm.** Mẫu của Windows có ~50% chiều cao là khoảng trống trên/dưới; đường dẫn của app nằm trong header
nên giữ hộp dòng gọn (22px) thay vì đệm dọc — chưa đo cảm giác ở máy chiếu; tương phản ở theme tối đo qua
cổng chữ của `ui-page-trail-check`, chưa audit toàn màn bằng `ui-dark-surface` khi đang mở trình soạn; bề rộng
**< 600px** (nơi 18px + hai nhãn có thể phải xuống hai dòng) chưa đo.
