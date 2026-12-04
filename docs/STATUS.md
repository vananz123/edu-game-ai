# Trạng thái dự án

Bàn giao mới nhất nằm ngay trong file này (3 mục gần nhất). Các bàn giao cũ được lưu ở
`docs/handoff/status/` — mỗi ngày một file, nối thêm vào cuối file của ngày đó khi cần.
Quy ước: sau mỗi việc, chèn bàn giao mới ngay dưới tiêu đề "Bàn giao gần nhất"; nếu quá 3 mục,
chuyển mục cũ nhất vào file lưu trữ đúng ngày của nó và cập nhật mục lục.

## Mục lục bàn giao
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
