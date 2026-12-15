# Trạng thái dự án

Bàn giao mới nhất nằm ngay trong file này (**3 mục gần nhất**). Mục cũ hơn chuyển sang
`docs/handoff/status/<YYYY-MM-DD>.md` — mỗi ngày một tệp, thêm vào cuối tệp của ngày đó.

**Quy ước:** sau mỗi việc, chèn bàn giao mới ngay dưới tiêu đề "Bàn giao gần nhất"; nếu quá 3 mục, chuyển mục cũ
nhất vào tệp lưu trữ đúng ngày của nó (kiểm bằng `grep -n "^### " docs/STATUS.md` để chắc không lặp thứ tự).

## Bàn giao gần nhất

### #469 — Trang Giáo án: pager dính đáy cột cuộn (phân trang dùng được thật)

**Yêu cầu:** "phân trang cho trang giáo án của tôi". Kiểm ra thì phân trang **đã có** từ #122 — vấn đề là nó
**không dùng được**.

**Đo trước khi sửa** (app thật, 35 giáo án, cửa sổ 700px): pager tồn tại ("Trang 1/3 · 35 giáo án · 12 mỗi trang"),
bấm "Sau" đổi đúng trang, nhưng pager ở **y=2326** — ngoài cửa sổ. 12 thẻ cao **2378px** trong cột cuộn **648px**,
nên phải cuộn hết danh sách mới thấy nút.

**Đã đổi**
- `src/renderer/styles/lesson-chat.css`: pager **`position: sticky; bottom: 0`** + nền `var(--bg)` + `border-top`,
  trong `@media (min-width: 1181px)` (đúng ngưỡng #373). Không đổi markup, không đổi 12 thẻ/trang (#122), không JS.
- `tests/ui/ui-lesson-pager-sticky-check.js`: cổng mới, tự tạo 15 tài liệu tổng hợp trên **hồ sơ cổng** rồi dọn.
- `package.json`: `check:lesson-pager-ui`.
- `tests/ui/shots/lesson-pager-469.png`: ảnh sau khi sửa (thư mục `shots/` bị gitignore nên ảnh không vào commit).

**Đo sau khi sửa** (cùng cửa sổ): pager ở **y 598–668** trong 700px, **vẫn thấy** khi cuộn giữa danh sách, khi cuộn
tới đáy, và sau khi bấm "Sau" sang trang 2.

**Lệnh đã chạy**
- `node tests/ui/ui-lesson-pager-sticky-check.js 9473` → **9/9** (app dựng bằng `cargo tauri build --no-bundle`,
  dữ liệu cách ly `EDUGAME_TAURI_GATE=1` + thư mục tạm).
- Đối chứng âm: tiêm `.lesson-list-col [data-lesson-pager]{position:static !important}` → **6/9**, đỏ đúng ba kiểm
  tra vị trí (`top 812` ngoài cửa sổ 700); nạp lại trang → **9/9**.
- `npm run check` sạch · `verify:css` **66/66** · `check:renderer-globals` 0 hàm thiếu · `check:ui-test-syntax`
  **93 tệp** · `npm test` **132/132**.

**Một bẫy đã sập (ghi lại):** `npm run build:tauri` **không** đọc CSS từ `src/` — nó lấy từ `dist/`. Thiếu
`npm run build` trước đó thì rule mới **không vào bundle**, và cổng đo đúng bản cũ (`position: static`). Tôi đã
tưởng CSS sai trong khi thật ra là bước dựng thiếu. Trình tự đúng: `npm run build` → `npm run build:tauri` →
`cargo tauri build --no-bundle`.

**Chưa kiểm:** chưa xem ở 1366×768 thật/máy chiếu (máy này 1280×700); dưới 1181px pager vẫn ở cuối danh sách (trang
cuộn theo body — chưa đo có cần dính không).



### #468 — Đăng ký `check:race-treasure-ui` (cổng có tệp nhưng chưa có lệnh)

**Mã đã đổi:** `package.json` (+1 lệnh), `tests/ui/ui-race-treasure-check.js` (chú thích cách chạy).

1. **Chạy cổng trên app dựng mới trước đã:** `WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS=--remote-debugging-port=9471`,
   hồ sơ `EDUGAME_USER_DATA` mới, binary `src-tauri/target/release/edugame-studio-tauri.exe` → **18/18**.
2. **Đối chứng âm (bắt buộc trước khi đăng ký):** tiêm `.game-stage { overflow: hidden }` → **17/18, exit 1**, đúng
   dòng `treasure: stage is a scroll container — hidden`; nạp lại trang → **18/18**. Cổng chứng minh được nó ĐỎ.
3. **Đăng ký:** `"check:race-treasure-ui": "node tests/ui/ui-race-treasure-check.js"` — chạy lại qua npm đúng **18/18**.
4. **Sửa chú thích sai vỏ trong chính cổng:** đầu tệp vẫn hướng dẫn `npx electron . --remote-debugging-port=…`
   (app là Tauri/WebView2) → nay ghi lệnh Tauri + biến môi trường, kèm câu đối chứng âm để lần sau khỏi đoán.
5. **Đóng hai dòng nợ sai trong `docs/ROADMAP.md`** (#207a, #208d): nay chỉ còn các dụng cụ `tests/manual/` (nợ
   #203e) là chưa có lệnh.

**Lệnh đã chạy:** cổng `18/18` (hai lần, trước và sau khi đăng ký) · đối chứng âm `17/18` · `check:ui-test-syntax`
**92 tệp, 0 lỗi** · `npm run check` sạch · `npm test` **132/132**.

**Còn mở:** cổng này mới đo ở viewport CDP (một máy), **chưa** đo trên máy chiếu thật — nợ #207b/c giữ nguyên.

### #467 — `docs/ROADMAP.md`: thêm mốc phát hành + danh sách việc đang mở

**Đã làm (chỉ tài liệu).** `docs/ROADMAP.md` **1257 → 1279 dòng**, thêm ba khối ở đầu tệp:
1. **"Cách đọc nhanh"** — nói thẳng: mục mới nhất ở trên, nhưng **thứ tự không tăng đều theo mã** (mục cùng chủ đề
   được giữ cạnh nhau, đúng ý người viết trước), nên muốn tìm thì `grep -n "^## .*#402"` chứ đừng suy từ số.
2. **Bảng mốc phát hành v0.5.2 → v0.5.11 + 0.4.x/0.5.0/0.5.1**, ngày lấy từ **tag** (`git log -1 --date=short`),
   kèm tệp `docs/releases/v0.5.7…v0.5.11.md`. Có ghi chú: ngày tag có thể lệch ngày trong mục roadmap.
3. **"Việc còn mở — 6 món đáng làm trước"** xếp theo rủi ro cho giáo viên thật (cài trên máy thứ hai · updater trên
   bản đã cài · tiết thật 1366×768 · llama.cpp thật · cổng chưa đăng ký · ký Authenticode).

**Đã kiểm lại ba điều trước khi viết, hai điều hoá ra SAI trong tài liệu cũ:**
- `## .*#243` **không tồn tại** — bản 0.5.2 chỉ có mục "Phát hành 0.5.2 …" không mang mã, nên bảng ghi theo tên mục.
- Nợ #207/#208 nói **ba** cổng chưa đăng ký; thực tế `ui-play-surface-check.js` **đã** có lệnh
  (`check:play-surface-ui`), chỉ `ui-race-treasure-check.js` là chưa. Đã sửa lại câu chữ.
- `grep -c "^- [ ]"` = **76** — con số này ghi trong tệp, sẽ lệch khi thêm việc mới (chấp nhận, nó là ảnh chụp).

**Không chạy lại cổng mã:** không đụng mã, cấu hình, phiên bản. (`ui-race-treasure-check.js` **vẫn chưa** đăng ký —
cố ý để nguyên trong lượt tài liệu này, vì phải chạy thử nó trước khi thêm vào `package.json`.)

## Tra cứu bàn giao cũ

Khoảng **#219–#469** nằm trong 42 tệp theo ngày. Bảng dưới chỉ để biết nên mở thư mục nào trước; số mục và khoảng
mã lấy từ tiêu đề `### #N` (vài tệp đầu dùng định dạng khác nên cột khoảng để trống — cứ mở tệp là thấy).

| Tháng | Tệp | Số mục | Khoảng mã | Đường dẫn |
|---|---|---|---|---|
| 2026-10 | 12 | 4 | — | `docs/handoff/status/2026-10-*.md` |
| 2026-11 | 21 | 213 | #219–#251 | `docs/handoff/status/2026-11-*.md` |
| 2026-12 | 8 | 82 | #401–#466 | `docs/handoff/status/2026-12-*.md` |
| (không ngày) | 1 | 0 | — | `docs/handoff/status/undated-070-079.md` |

**Tìm nhanh một mã việc:** `grep -rn "^### #449" docs/handoff/status/ docs/STATUS.md`

**Quyết định kỹ thuật (#57–#469):** `docs/DECISIONS.md`, cộng các tệp trong `docs/handoff/decisions/`.
