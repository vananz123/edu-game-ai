# Trạng thái dự án

Bàn giao mới nhất nằm ngay trong file này (**3 mục gần nhất**). Mục cũ hơn chuyển sang
`docs/handoff/status/<YYYY-MM-DD>.md` — mỗi ngày một tệp, thêm vào cuối tệp của ngày đó.

**Quy ước:** sau mỗi việc, chèn bàn giao mới ngay dưới tiêu đề "Bàn giao gần nhất"; nếu quá 3 mục, chuyển mục cũ
nhất vào tệp lưu trữ đúng ngày của nó (kiểm bằng `grep -n "^### " docs/STATUS.md` để chắc không lặp thứ tự).

## Bàn giao gần nhất

### #472 — Dựng lại MSIX bằng Product identity thật (`VANAN.edugamestudio`)

**Ba giá trị chủ dự án đưa** (Partner Center → Product identity): Name `VANAN.edugamestudio` · Publisher
`CN=ABC4998F-1A43-44C4-9048-665A9EB69929` · Publisher display name `VANAN` · Display name `EduGame Studio`.

**Đã làm:** chạy lại `node scripts/build-msix.js` với ba giá trị trên (hết cảnh báo "identity mẫu"), giải nén kiểm
lại manifest đúng từng trường, rồi chép gói ra ngoài thư mục dự án:
`D:\Laptrinh\EduGame-Studio-0.5.12-x64.msix` — **24.343.230 B** (23,22 MiB), SHA-256 `b02e00b7bb7f9209…`.
Ghi lại identity + lệnh dựng vào `docs/MSIX_STORE.md` để lần sau khỏi phải hỏi.

**Đã kiểm:** `AppxManifest.xml` trong gói: `Name="VANAN.edugamestudio"`, `Publisher="CN=ABC4998F-…"`,
`Version="0.5.12.0"`, `ProcessorArchitecture="x64"`, `PublisherDisplayName=VANAN`, `DisplayName=EduGame Studio`,
chỉ `runFullTrust`.

**Chưa kiểm (giữ nguyên từ #471):** chưa cài thử bằng `Add-AppxPackage` (signtool ký MSIX lỗi `0x8007000b` trên
máy này); gói chưa được Store chứng nhận.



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

## Tra cứu bàn giao cũ

Khoảng **#219–#472** nằm trong 42 tệp theo ngày. Bảng dưới chỉ để biết nên mở thư mục nào trước; số mục và khoảng
mã lấy từ tiêu đề `### #N` (vài tệp đầu dùng định dạng khác nên cột khoảng để trống — cứ mở tệp là thấy).

| Tháng | Tệp | Số mục | Khoảng mã | Đường dẫn |
|---|---|---|---|---|
| 2026-10 | 12 | 4 | — | `docs/handoff/status/2026-10-*.md` |
| 2026-11 | 21 | 213 | #219–#251 | `docs/handoff/status/2026-11-*.md` |
| 2026-12 | 8 | 85 | #401–#469 | `docs/handoff/status/2026-12-*.md` |
| (không ngày) | 1 | 0 | — | `docs/handoff/status/undated-070-079.md` |

**Tìm nhanh một mã việc:** `grep -rn "^### #449" docs/handoff/status/ docs/STATUS.md`

**Quyết định kỹ thuật (#57–#472):** `docs/DECISIONS.md`, cộng các tệp trong `docs/handoff/decisions/`.
