# Trạng thái dự án

Bàn giao mới nhất nằm ngay trong file này (3 mục gần nhất). Các bàn giao cũ được lưu ở
`docs/handoff/status/` — mỗi ngày một file, nối thêm vào cuối file của ngày đó khi cần.
Quy ước: sau mỗi việc, chèn bàn giao mới ngay dưới tiêu đề "Bàn giao gần nhất"; nếu quá 3 mục,
chuyển mục cũ nhất vào file lưu trữ đúng ngày của nó và cập nhật mục lục.

## Mục lục bàn giao

### 2026-11-26 — #383 giao diện tối: hết "chỗ trắng", bảng màu dịu lại, chữ đọc được

- **Yêu cầu (nguyên văn):** "giao diện tối khá tệ, có nhiều chỗ bị trắng, và dùng màu không đẹp".
- **Đo trước khi sửa (1366x768, quét cả 7 trang):** **63 phần tử nền sáng** — không rải rác, mà
  thuộc đúng **bốn lớp component chưa bao giờ có bản tối**: `.btn-secondary` **16×** (nền #fff ⇒
  nút trắng giữa nền tối), `.quick-action` **6×** (mỗi tấm 18 839px², cả cột "Dự án đang làm"
  trắng), `.quick-icon`/`.quick-copy`, và `.d-badge-secondary` của daisyUI.
- **Quét tiếp ra ba họ lớn hơn nữa:** `.wizard-item-*` ở bước 4 (**120 233px² mỗi thẻ**, năm
  thẻ); `.field` ở bước "Cấu hình" (**7 ô nhập trắng** + nhãn `.field label` #3f4859 = **1,87:1**,
  gần như không đọc được); trang Chỉnh sửa: `.editor-art-slots` **156 581px²** #fafbfe và ba ô chữ
  câu hỏi ở **1,32:1** (mực #263047 trên nền trong suốt ⇒ nền tối). Thêm `.correct-select span`
  ("Thời gian (giây)") 2,33:1 và `.tag` chip #f5f6fa.
- **Bảng màu tối được làm dịu (đây là phần "màu không đẹp"):** nền `#0f1220 → #0d111c` (bớt tím,
  phân tầng rõ hơn), `--panel #171b2e → #151a29`, `--line #2a3148 → #252d42`, mực `#e8eaf2 →
  #e9edf8`, phụ chú `#a0a7bc → #a6b0c7` (chữ 11–12px ở theme tối là chỗ đọc mệt nhất), bốn tầng
  `--surface-*` theo cùng thang.
- **Một bug dữ liệu lộ ra trong ảnh:** thẻ trò chơi in ra chip đúng chữ **"null"** (một bản ghi cũ
  lưu chuỗi `"null"` vào `subject`, và `value || fallback` không bắt được chuỗi khác rỗng). Thêm
  `realText()` trong `shared.ts`: bốn chữ của sự thiếu (`null`/`undefined`/`none`/`n/a`) coi là
  rỗng; áp cho môn học, lớp, bài học.
- **Hai lần tự bắt lỗi của chính mình:**
  1. `[data-theme="dark"] .field select { border-color: var(--line) }` (specificity 0,2,1) **thắng**
     `dark:border-[#334155]` của markup ⇒ `ui-dark-theme-check` đỏ ngay (`#localModelSelect` đổi
     viền). Đã bỏ `border-color` khỏi rule đó — đúng cái bẫy đã ghi sẵn trong `shell.css`.
  2. Bảng dịch màu cũ **ghim** `--muted` về bảng sáng trong `.quick-action` để giữ nó là "hòn đảo
     sáng" (#181). Khi tấm đó thành tối, chữ 12px ra `#5f6a7d` trên `#151a29` = **2,9:1**. Đã đảo
     quyết định đó, kèm lý do và số đo.
- **Cổng mới `tests/ui/ui-dark-surface-check.js` — 29/29 (sau đó 25/25 ở lần chạy thứ hai):** bật
  theme tối rồi đi qua **13 bề mặt thật** (7 trang + 5 bước wizard + trình soạn + modal tài khoản +
  hộp thoại `askText` của #381), đòi **0** phần tử nền sáng (luminance > 0,35, ≥ 800px²) và **0**
  chữ dưới **4,5:1**. Nền được **tính alpha** trộn từ `<body>` xuống — đọc thẳng `backgroundColor`
  từng báo nhầm 31 chỗ ở "Dự án của tôi" chỉ vì chip `rgba(255,255,255,.06)`. Cổng **từ chối chạy**
  nếu không bật được theme tối, và kiểm lại theme sau mỗi bề mặt.
- **Unit mới `tests/unit/real-text.test.ts`:** 4 chữ của sự thiếu + 5 giá trị thật (kể cả `0`) + ba
  chỗ dùng trong thẻ. (Nó bắt luôn lỗi **trong lời chú thích** của tôi — cùng cái bẫy #381.)
- **Sửa thêm một cổng phụ thuộc dữ liệu:** `ui-lesson-page-check` đỏ 2/21 khi kho giáo án **trống**
  (nó cần danh sách dài để đo cuộn) ⇒ nay cổng **tự tạo 14 tài liệu tổng hợp** và tự dọn; 23/23,
  chạy hai lần liên tiếp đều xanh, và `leftovers === 0`.
- **Kết quả đo:** `tsc` sạch · unit **120/120** · `npm run check` sạch · `verify:css` **66/66** ·
  `check:renderer-globals` 0 undefined (**1 207** hàm, **9 739** call site) · `check:embedded`
  **6 217,2 KiB** · `cargo tauri build` OK · `ui-dark-surface-check` **29/29** ·
  `ui-dark-theme-check` **toàn bộ qua** · `ui-account-check` **23/23** · `ui-lesson-page-check`
  **23/23** · `ui-motion-check` **19/19**.
- **Ảnh:** `tests/ui/shots/dark/*-after.png` (13 bề mặt) + `report.json`; theme **sáng** cũng chụp
  lại hai bề mặt để chắc không bị lật nhầm (`library-light-after.png`,
  `wizard-configure-light-after.png`).
- **Chưa đo:** theme tối của **sân chơi** (`.modal[data-player-theme]` — nó có bảng màu theo "thế
  giới" riêng, không thuộc theme app) và của bảng LAN/trình chiếu; chưa thử `prefers-color-scheme`
  của Windows ở chế độ "Theo hệ thống".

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
