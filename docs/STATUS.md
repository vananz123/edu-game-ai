# Trạng thái dự án

Bàn giao mới nhất nằm ngay trong file này (**3 mục gần nhất**). Mục cũ hơn chuyển sang
`docs/handoff/status/<YYYY-MM-DD>.md` — mỗi ngày một tệp, thêm vào cuối tệp của ngày đó.

**Quy ước:** sau mỗi việc, chèn bàn giao mới ngay dưới tiêu đề "Bàn giao gần nhất"; nếu quá 3 mục, chuyển mục cũ
nhất vào tệp lưu trữ đúng ngày của nó (kiểm bằng `grep -n "^### " docs/STATUS.md` để chắc không lặp thứ tự).

## Bàn giao gần nhất

### #471 — Đóng gói MSIX cho Microsoft Store (Tauri 2 không có đích này)

**Yêu cầu:** đóng gói thành `.msix` để đưa lên Windows Store.

**Đã thêm**
- `src-tauri/msix/AppxManifest.xml` — mẫu manifest, kiểu `packagedClassicApp`, **chỉ** `runFullTrust` (không khai
  `internetClient` để khỏi kéo về câu hỏi quyền riêng tư).
- `scripts/build-msix.js` + `npm run msix:build` — phiên bản 4 phần số, chép exe + 3 DLL VC runtime + 5 logo, thay
  chỗ trống, gọi `makeappx.exe` (Windows SDK 10.0.26100). Identity/publisher là **tham số**; dùng giá trị mẫu thì
  **cảnh báo** là gói không nộp được.
- `src-tauri/icons/Wide310x150Logo.png` — logo ngói rộng (sinh từ icon trên nền tím thương hiệu).
- `docs/MSIX_STORE.md` — cách lấy ba giá trị từ Partner Center, dựng gói, nộp Store, và những điều phải biết
  (dữ liệu trong hộp cách ly — bản Store **không thấy** thư viện của bản NSIS; không tự cập nhật; WebView2).

**Đã đo**
- `npm run msix:build` → `EduGame-Studio-0.5.12-x64.msix` **23,22 MiB** (24.343.186 B); `makeappx unpack` vòng lại
  đủ 9 tệp + `AppxManifest.xml` + blockmap + `[Content_Types].xml`; `ProductVersion` trong gói = **0.5.12**.
- **Exe giải nén từ gói chạy thật:** trang render (readyState complete, 4 khối nội dung, `desktop` facade có),
  tạo `edugame.sqlite` + `settings.json` + `logs`.

**Chưa kiểm (nói thẳng)** — **chưa cài thử** bằng `Add-AppxPackage`: `signtool` của SDK ký **được** `.exe` nhưng ký
**MSIX** báo `0x8007000b` (đã thử cert `/sha1`, PFX, có/không timestamp, cert 2048-bit SHA256 — cùng lỗi), nên
không có bản ký để cài. Gói hợp lệ theo `makeappx` và nội dung chạy được khi giải nén, nhưng **chưa chứng minh ở
dạng đã cài**. Khi nộp Store, Microsoft ký lại nên không cần ký ở máy.

**Lệnh đã chạy:** `npm run check` sạch · `check:ui-test-syntax` 93 tệp · `node scripts/build-msix.js` (thành công).



### #470 — Phát hành v0.5.12 (bộ cài NSIS 15,79 MiB)

**Nội dung:** một sửa lỗi người dùng thấy (#469 pager trang Giáo án) + đăng ký một cổng cũ (#468). Không thêm tính
năng, không đổi dữ liệu/định dạng → thay bản cũ được, không cần chuyển dữ liệu.

**Bản phát hành**
- Bộ cài `EduGame-Studio-0.5.12-x64-setup.exe` — **15,79 MiB** (16.561.651 B),
  SHA-256 `09acb925…793add4c`; `ProductVersion` của exe = **0.5.12**.
- Gateway `https://ai-gateway.dovanan-bth2017.workers.dev/health` → `version: 0.5.12` (lần đọc đầu còn trả 0.5.11 —
  biên Cloudflare trễ vài giây sau deploy).
- Phiên bản đã đổi ở **6 chỗ**: `package.json`, `package-lock.json`, `src-tauri/tauri.conf.json`,
  `src-tauri/Cargo.toml`, `server/index.ts` (`/health`), `worker/index.ts` (`DEFAULT_VERSION`) + test
  `tests/unit/worker-gateway.test.ts`. `grep -rn "0.5.11"` trong mã = **0**.

**Đã kiểm**
- `npm run check` sạch · `npm test` **132/132** · `verify:css` **66/66** · `check:renderer-globals` 0 · `check:ui-test-syntax`
  **93 tệp**.
- `npm run build` → `npm run build:tauri` (**214 tệp**) → `cargo tauri build` → 1 bundle NSIS.
- **App dựng ra chạy thật:** mở bằng CDP trên hồ sơ cổng, `readyState=complete`, trang chủ render, **0 lỗi**, và
  rule CSS `data-lesson-pager` **có trong stylesheet đang chạy** (không chỉ nằm trong `dist/`).

**Đã đăng:** release id **482572459** — `https://github.com/vananz123/edu-game-ai/releases/tag/v0.5.12` · tag
`v0.5.12` → `59accdc` · asset `EduGame-Studio-0.5.12-x64-setup.exe` **16.561.651 B**, tải lại từ GitHub cho
**SHA-256 trùng** (`09acb925…`) · trang release **HTTP 200**.

**Bài học ghi vào #470:** (1) thiếu `npm run build` thì CSS mới không vào bundle mà cổng UI vẫn xanh — "xanh giả"
nguy hiểm hơn đỏ; (2) `/health` của workers.dev có thể trả bản cũ vài giây sau khi deploy; (3) chuỗi
`git add ... && git commit && git tag && git push` **đã đẩy một tag sai** trong lượt này vì `git add` thoát mã khác 0
khi có đường dẫn bị ignore — phải đọc `git log --oneline -1` **trước khi** tạo tag (đã xoá tag sai và làm lại).

**Chưa kiểm:** chưa cài bộ cài này trên máy thứ hai, chưa thử `/S` (khoảng trống của cả dòng 0.5.x); chưa đo pager ở
1366×768 thật.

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

## Tra cứu bàn giao cũ

Khoảng **#219–#471** nằm trong 42 tệp theo ngày. Bảng dưới chỉ để biết nên mở thư mục nào trước; số mục và khoảng
mã lấy từ tiêu đề `### #N` (vài tệp đầu dùng định dạng khác nên cột khoảng để trống — cứ mở tệp là thấy).

| Tháng | Tệp | Số mục | Khoảng mã | Đường dẫn |
|---|---|---|---|---|
| 2026-10 | 12 | 4 | — | `docs/handoff/status/2026-10-*.md` |
| 2026-11 | 21 | 213 | #219–#251 | `docs/handoff/status/2026-11-*.md` |
| 2026-12 | 8 | 84 | #401–#468 | `docs/handoff/status/2026-12-*.md` |
| (không ngày) | 1 | 0 | — | `docs/handoff/status/undated-070-079.md` |

**Tìm nhanh một mã việc:** `grep -rn "^### #449" docs/handoff/status/ docs/STATUS.md`

**Quyết định kỹ thuật (#57–#471):** `docs/DECISIONS.md`, cộng các tệp trong `docs/handoff/decisions/`.
