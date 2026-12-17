# Trạng thái dự án

Bàn giao mới nhất nằm ngay trong file này (**3 mục gần nhất**). Mục cũ hơn chuyển sang
`docs/handoff/status/<YYYY-MM-DD>.md` — mỗi ngày một tệp, thêm vào cuối tệp của ngày đó.

**Quy ước:** sau mỗi việc, chèn bàn giao mới ngay dưới tiêu đề "Bàn giao gần nhất"; nếu quá 3 mục, chuyển mục cũ
nhất vào tệp lưu trữ đúng ngày của nó (kiểm bằng `grep -n "^### " docs/STATUS.md` để chắc không lặp thứ tự).

## Bàn giao gần nhất

### #473 — Văn bản chính sách bảo mật tiếng Anh cho Microsoft Store

**Đã thêm:** `docs/legal/PRIVACY_POLICY.md` (nguồn) + `docs/legal/privacy-policy.html` (bản một tệp, CSS nhúng,
để đăng làm URL cho Store). 10 mục: bản ngắn · dữ liệu trên máy · dữ liệu khi dùng tính năng mạng (tài khoản Google
qua Supabase, văn bản giáo án gửi AI, thanh toán, kiểm tra cập nhật) · bên xử lý thay (Google, Supabase, Cloudflare,
VNPAY/PayOS, Microsoft, GitHub) · lưu trữ và xoá · an toàn · trẻ em · quyền của bạn · thay đổi · liên hệ.

**Viết dựa trên mã, không phải mẫu chung:** không có SDK analytics/telemetry nào trong mã · đăng nhập bằng Google
OAuth qua Supabase (`auth.rs`: PKCE, token lưu DPAPI) · gateway nhận `text` ≤60.000 ký tự + tên tệp/môn/lớp/số
câu/template, ghi bộ đếm lượt theo `user_id`+tháng · `billing_orders` chỉ có user_id, plan, provider, provider_ref,
amount_vnd, status, months, paid_at (`server/migrations/2026-11-26-billing.sql`) · khoá API tự nhập nằm trên máy,
mã hoá DPAPI (`settings.rs`) · kiểm tra cập nhật gọi `api.github.com`.

**Còn thiếu trước khi đăng:** ô `__CONTACT_EMAIL__` (2 chỗ) phải thay bằng email thật — Store đòi liên hệ được.
**Chưa có URL công khai** — Store bắt buộc có URL chính sách riêng tư.
**Đã kiểm hình thức:** mở bản HTML bằng Edge headless, chụp ảnh và soi: tiêu đề/mục/bảng/danh sách hiện đúng, không
lộ ký hiệu Markdown.

**Chưa chạy lại cổng mã** — không đụng mã, cấu hình hay phiên bản.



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

## Tra cứu bàn giao cũ

Khoảng **#219–#473** nằm trong 42 tệp theo ngày. Bảng dưới chỉ để biết nên mở thư mục nào trước; số mục và khoảng
mã lấy từ tiêu đề `### #N` (vài tệp đầu dùng định dạng khác nên cột khoảng để trống — cứ mở tệp là thấy).

| Tháng | Tệp | Số mục | Khoảng mã | Đường dẫn |
|---|---|---|---|---|
| 2026-10 | 12 | 4 | — | `docs/handoff/status/2026-10-*.md` |
| 2026-11 | 21 | 213 | #219–#251 | `docs/handoff/status/2026-11-*.md` |
| 2026-12 | 8 | 86 | #401–#470 | `docs/handoff/status/2026-12-*.md` |
| (không ngày) | 1 | 0 | — | `docs/handoff/status/undated-070-079.md` |

**Tìm nhanh một mã việc:** `grep -rn "^### #449" docs/handoff/status/ docs/STATUS.md`

**Quyết định kỹ thuật (#57–#473):** `docs/DECISIONS.md`, cộng các tệp trong `docs/handoff/decisions/`.
