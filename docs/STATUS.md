# Trạng thái dự án

Bàn giao mới nhất nằm ngay trong file này (3 mục gần nhất). Các bàn giao cũ được lưu ở
`docs/handoff/status/` — mỗi ngày một file, nối thêm vào cuối file của ngày đó khi cần.
Quy ước: sau mỗi việc, chèn bàn giao mới ngay dưới tiêu đề "Bàn giao gần nhất"; nếu quá 3 mục,
chuyển mục cũ nhất vào file lưu trữ đúng ngày của nó và cập nhật mục lục.

## Mục lục bàn giao

### 2026-11-26 — #382 phát hành v0.5.7

- **Vì sao có bản này:** #378–#381 sửa bốn lỗi người dùng báo trực tiếp (lời mời khung chat rỗng,
  kích thước ô đáp án khi trả lời, "Huỷ" vẫn xoá, `prompt()` treo renderer) — bản cài 0.5.6 vẫn
  mang cả bốn.
- **Năm nguồn phiên bản + hai gateway cùng nhảy lên 0.5.7:** `package.json` / `package-lock.json`,
  `src-tauri/Cargo.toml` (+ `Cargo.lock` của chính package), `src-tauri/tauri.conf.json`,
  `GET /health` của `server/index.ts`, `DEFAULT_VERSION` của `worker/index.ts`; test
  `worker-gateway` theo 0.5.7.
- **Worker deploy lại TRƯỚC khi dựng bộ cài:** bundle **811 000 B**, etag `b2d75b89d20d…`,
  `smoke:gateway --expect-version 0.5.7 --pilot` **4/4** (*version=0.5.7*).
- **Chuỗi dựng:** `tsc` sạch · unit **119/119** · `npm run build` · `check:embedded` khớp
  (**6 217,2 KiB**) · `check:pilot` **hai dòng OK** (*"gateway đang chạy là edugame-ai-gateway
  0.5.7 (200)"*, URL trong 57 973 KiB exe) · `cargo tauri build`.
- **Bộ cài:** `EduGame Studio (Tauri)_0.5.7_x64-setup.exe` — **16 413 665 B**, SHA-256
  `2d427e178c31e01745e5646e8e342df3bccb809643a4dd58d8eeeca5767f3283`.
- **Chưa làm được:** kiểm bằng cách **cài thật** (`/S`). Ba lần thử đều treo: tiến trình cài còn
  sống (~16 MB) mà không tạo thư mục đích, registry vẫn `DisplayVersion 0.5.6` ở
  `D:\Temp\eg-install-check`. Đã kill và **không** ghi nhận bản này là "đã cài thử". Bản 0.5.6
  từng cài được bằng đúng lệnh đó, nên nghi vấn nằm ở bước WebView2 bootstrapper của NSIS trên máy
  này, không ở nội dung bộ cài — nhưng **chưa chứng minh**.
- **Tag:** `v0.5.7` (annotated) và commit `cbf4785` đã đẩy lên `origin/main`.
- **⭐ CHƯA tạo được GitHub release:** `POST /releases` ⇒ **403** *"Resource not
  accessible by personal access token"*, header `x-accepted-github-permissions:
  contents=write` — `GH_TOKEN` trong `.env` là token fine-grained **không có quyền
  Contents: write**. Nội dung release đã soạn sẵn ở `docs/releases/v0.5.7.md` để dán
  vào trang tạo release, hoặc để một token có `contents=write` đăng bằng API.
- **Đường phát đã kiểm:** `GET /health` = 0.5.7 · `check:pilot` OK · asset sẵn sàng ở
  `src-tauri/target/release/bundle/nsis/EduGame Studio (Tauri)_0.5.7_x64-setup.exe`.

### 2026-11-26 — #381 rà các API Tauri đã đổi chữ ký: `prompt()` làm treo renderer

- **Yêu cầu:** sau #380, rà tiếp các API Tauri khác có thể đã đổi chữ ký (alert/prompt, clipboard,
  hộp chọn tệp) để không còn chỗ nào "im lặng sai".
- **Cách rà (ba lớp, đo được):**
  1. **Hợp đồng facade** so với cách renderer thật sự gọi: **107** mục (94 `value` + 3 `send` + 10
     `stream`), renderer gọi **90** hàm và nghe **đủ 10** kênh stream, **0** tên sai/thiếu. Kênh
     nào đó sai sẽ **hét lên** ("không có trong hợp đồng"), nên lớp này không có rủi ro im lặng.
  2. **API trình duyệt** có mặt trong renderer: `confirm` 10 chỗ (đã sửa #380), `prompt` **1 chỗ**,
     `alert` **0**, clipboard **0**, `window.open` **0**, `execCommand('copy')` **0**.
  3. **Đo hình dạng thật trong bản đóng gói:** `confirm` = plugin bất đồng bộ (đã sửa), `alert` =
     `function(e){n("plugin:dialog|message",…)}` (bắn-rồi-quên, **0** chỗ dùng), `prompt` **vẫn là
     bản native** (`function prompt() { [native code] }`).
- **Lỗi tìm được:** gọi `prompt()` trong bản Tauri **chặn luôn renderer** — một `Runtime.evaluate`
  gọi nó **không bao giờ trả về** (đo được: lệnh treo hết timeout, không có cả sự kiện
  `Page.javascriptDialogOpening`, tức hộp thoại nằm ngoài mọi thứ app điều khiển được). Chỗ dùng
  duy nhất là nút **"✎ Đổi tên người chơi"** ở màn kết quả.
- **Sửa:** thêm `askText()` vào `src/renderer/shared/dialog-confirm.ts` — hộp thoại **trong app**
  (cùng bộ class `.modal*`), `Esc`/bấm nền là huỷ, `Enter` là lưu, trả Promise<string|null>. Nó
  gắn vào `document.body` chứ **không** ghi vào `#modalRoot`, vì ở đó đang là màn kết quả mà giáo
  viên cần thấy phía sau. `results.ts` đổi sang `await askText({...})` với nhãn/ghợi ý rõ ràng
  ("Tên này được lưu cùng kết quả trong Lịch sử kết quả").
- **Cổng mới `tests/ui/ui-results-rename-check.js` 9/9** — chơi thật một trò **1 câu** tới màn kết
  quả, rồi: bấm nút ⇒ hộp thoại hiện (và **không** nằm trong `#modalRoot`, `prompt()` gọi **0**
  lần); gõ tên + `Enter` ⇒ trạng thái "✓ Đã lưu kết quả cho “Cổng 381 (tên thử)”."; mở lại + `Esc`
  ⇒ đóng và **không** lưu gì thêm; không lỗi JS; cổng tự xoá lượt chơi nó tạo.
- **Unit `dialog-confirm` mở rộng:** đòi **0** lời gọi `prompt(`/`alert(` trần trong toàn bộ
  `src/renderer`, đòi `askText` có lớp phủ riêng + đóng bằng `Esc` + được `await` ở `results.ts`.
  (Chính bài kiểm này bắt lỗi **trong lời chú thích** của tôi: chữ `` `prompt()` `` trong comment
  làm cổng đỏ — đã đổi cách viết, không nới luật.)
- **Kết quả đo:** `tsc` sạch · unit **119/119** · `verify:css` **66/66** ·
  `check:renderer-globals` 0 undefined (**1 206** hàm, **9 735** call site) · `cargo tauri build` OK ·
  `ui-results-rename-check` **9/9**.
- **Ảnh:** `tests/ui/shots/results-rename-381.png`.
- **Chưa đo:** hộp chọn tệp của Tauri (đi qua Rust command, không phải API bị shim) — chỉ suy ra từ
  hợp đồng facade; `window.print` (0 chỗ dùng).

### 2026-11-26 — #380 hộp thoại xác nhận trong bản Tauri trả Promise ⇒ "Huỷ" vẫn xoá

- **Yêu cầu (nguyên văn):** "trang giáo án khi tôi chọn trên 2 giáo án có sẵn và xóa chúng đi sẽ
  bị lỗi".
- **Gốc rễ (đo được trên bản đóng gói):** `String(window.confirm)` là
  `async function(e){return "Ok"===await n("plugin:dialog|message",…)}` — **Tauri v2 thay `confirm()`
  bằng dialog plugin BẤT ĐỒNG BỘ, trả về một Promise**. Mã cũ viết `if (!confirm(...)) return;`, mà
  `!Promise` **luôn** là `false`, nên câu trả lời của người dùng chưa bao giờ được đọc: **bấm Huỷ vẫn
  xoá**, đóng hộp thoại vẫn xoá, và hộp thoại còn mở trong khi danh sách đã bị sửa xong ở phía sau.
- **Không chỉ một chỗ:** 10 lời gọi `confirm()` trần trong renderer, gồm cả hai chỗ đáng sợ nhất —
  "Rời trình chỉnh sửa? Thay đổi chưa lưu sẽ mất." (⇒ **luôn** làm mất bài đang sửa) và "Dự án hiện
  tại có nội dung chưa lưu…" ở wizard (⇒ **luôn** thay thế bản nháp chưa lưu).
- **Sửa:** thêm `src/renderer/shared/dialog-confirm.ts` với `await`-able
  `confirmAction(message)` — chờ Promise (Tauri) **và** dùng được với boolean (Electron/browser);
  chỉ `true`/`'Ok'` là đồng ý, `confirm` ném lỗi hay không tồn tại thì coi như **huỷ** (đây là các
  thao tác không hoàn tác được). 10 chỗ gọi đổi sang `await confirmAction(...)`; ba handler phải
  thành `async` (`editor/page.ts` nút quay lại, và hai chỗ đã async sẵn).
- **Chứng minh cổng không "xanh khống" (canary):** đặt lại đúng luật cũ ở **một** chỗ
  (`if (!confirm(...))` cho "Xoá đã chọn") rồi chạy cổng ⇒ **6/8**, hai check "bấm Huỷ" đỏ với
  đúng bằng chứng *"còn 0/3 · toast=Đã xoá 3 giáo án."*. Khôi phục ⇒ **8/8**.
- **Cổng mới `tests/ui/ui-confirm-cancel-check.js` 8/8:** tạo 3 tài liệu tổng hợp, chọn đúng 3, rồi
  thay `window.confirm` bằng **bốn** hình dạng thật — `Promise<false>` (Tauri, Huỷ) ⇒ **không xoá
  gì**; `false` (Electron, Huỷ) ⇒ không xoá gì; `Promise<true>` ⇒ xoá đúng 3; `true` ⇒ xoá đúng 3.
  Cổng tự dọn tài liệu thử của mình và kiểm luôn "thanh chọn rỗng sau khi xoá".
- **Unit `tests/unit/dialog-confirm.test.ts` (119/119 suite):** 9 ca hành vi (boolean, Promise,
  `'Ok'`, `undefined`, ném lỗi) + **quét toàn bộ `src/renderer`** đòi **0** lời gọi `confirm(` trần
  + đòi `dialog-confirm.js` được nạp TRƯỚC `controller.js`.
- **Kết quả đo:** `tsc` sạch · unit **119/119** · `npm run check` sạch · `verify:css` **66/66** ·
  `check:renderer-globals` 0 undefined (**1 205** hàm, **9 718** call site) · `check:embedded`
  **6 217,2 KiB** · `cargo tauri build` OK · `ui-lesson-chat-attach-check` **28/28** ·
  `ui-lesson-chat-send-check` **15/15** · `ui-lesson-page-check` **21/21** · `ui-motion-check`
  **19/19** · `ui-account-check` **23/23**.
- **Ảnh:** `tests/ui/shots/lesson-confirm-cancel-380.png`.
- **Chưa đo:** hộp thoại native thật (cổng thay `confirm`, không bấm được hộp thoại của Windows) —
  bản thân plugin vẫn chưa được bấm bằng tay sau khi sửa; và chưa thử "Rời trình chỉnh sửa?" bằng
  tay để thấy bản nháp còn nguyên.
