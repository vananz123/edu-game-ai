# Trạng thái dự án

Bàn giao mới nhất nằm ngay trong file này (**3 mục gần nhất**). Mục cũ hơn chuyển sang
`docs/handoff/status/<YYYY-MM-DD>.md` — mỗi ngày một tệp, thêm vào cuối tệp của ngày đó.

**Quy ước:** sau mỗi việc, chèn bàn giao mới ngay dưới tiêu đề "Bàn giao gần nhất"; nếu quá 3 mục, chuyển mục cũ
nhất vào tệp lưu trữ đúng ngày của nó (kiểm bằng `grep -n "^### " docs/STATUS.md` để chắc không lặp thứ tự).

## Bàn giao gần nhất

### #474 — Chuyển đổi ngôn ngữ: cơ chế i18n + 6 ngôn ngữ (thanh điều hướng & Cài đặt trước)

**Yêu cầu:** "tạo thêm cơ chế chuyển đổi ngôn ngữ và vài ngôn ngữ phổ biến".

**Đã thêm**
- `src/renderer/shared/i18n.ts` — global script nạp ngay sau `shared.js`: `t(key, vars)`, `i18nText(key, fallback)`,
  `currentLocale()`, `applyLocale()`, `setLocale()`; bảng `I18N_LANGUAGES` và `I18N_PACKS`.
- **6 ngôn ngữ:** Tiếng Việt (mặc định) · English · 简体中文 · 日本語 · 한국어 · ไทย (30 khoá mỗi ngôn ngữ).
- `src/index.html`: 8 nhãn thanh điều hướng mang `data-i18n`; nạp `renderer/shared/i18n.js`.
- Ô chọn **NGÔN NGỮ** trong Cài đặt → Giao diện (đổi là áp dụng ngay, ghi `settings.preferences.language`).
- Nhãn tab Cài đặt + các nhãn trong tab Giao diện đi qua `i18nText` (có chuỗi Việt dự phòng).
- `tests/unit/i18n.test.ts` — bộ khoá mọi ngôn ngữ phải **trùng khít** `vi`; thiếu khoá thì rơi về `vi`; mã lạ ⇒
  `vi`; `applyLocale` đặt `<html lang>` đúng thẻ BCP-47.
- Cổng `tests/ui/ui-language-switch-check.js` → `npm run check:language-ui`.

**Phạm vi dịch bước đầu (nói rõ):** thanh điều hướng + nhãn tab/label của Cài đặt trước. Renderer còn ~4.000 chuỗi
tiếng Việt ở các trang Bài học/Trò chơi/… — chúng **giữ tiếng Việt** (rơi về `vi`), và Cài đặt có dòng ghi chú
điều đó. Không dịch dữ liệu người dùng (tên tệp, nội dung giáo án, tên trò chơi).

**Lệnh đã chạy**
- `npm run check` sạch · `npm test` **133/133** (thêm `i18n.test.ts`) · `check:renderer-globals` 0 · `npm run build`
  → `npm run build:tauri` (216 tệp) → `cargo tauri build --no-bundle`.
- `node tests/ui/ui-language-switch-check.js 9476` → **15/15** (en/ja/zh/ko/th đổi đúng chữ, ghi settings, giữ
  `theme`/`sound`, về lại vi).
- **Đối chứng âm:** ép `applyLocale` thành no-op → **8/15** (đỏ đúng các kiểm tra chữ trên thanh điều hướng).
- **Mở lại app:** sau khi chọn English và tắt/mở lại, `html lang=en`, thanh bên "Game library" — nhớ đúng.

**Còn kẹt từ lượt trước (không do #474):** `docs/legal/PRIVACY_POLICY.md` người dùng đã điền email liên hệ — đã
đồng bộ sang `privacy-policy.html` (bản HTML hết `__CONTACT_EMAIL__`).

**Chưa kiểm:** chưa đo chữ dài của tiếng Đức/Nga (không có trong danh sách); chưa xem bằng mắt trạng thái trộn
Việt–Anh trên các trang khác ngoài Cài đặt (ảnh `tests/ui/shots/i18n-settings-en.png` cho thấy giao diện Cài đặt
vẫn sạch, có dòng các mục còn tiếng Việt là đúng thiết kế).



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

## Tra cứu bàn giao cũ

Khoảng **#219–#474** nằm trong 42 tệp theo ngày. Bảng dưới chỉ để biết nên mở thư mục nào trước; số mục và khoảng
mã lấy từ tiêu đề `### #N` (vài tệp đầu dùng định dạng khác nên cột khoảng để trống — cứ mở tệp là thấy).

| Tháng | Tệp | Số mục | Khoảng mã | Đường dẫn |
|---|---|---|---|---|
| 2026-10 | 12 | 4 | — | `docs/handoff/status/2026-10-*.md` |
| 2026-11 | 21 | 213 | #219–#251 | `docs/handoff/status/2026-11-*.md` |
| 2026-12 | 8 | 87 | #401–#471 | `docs/handoff/status/2026-12-*.md` |
| (không ngày) | 1 | 0 | — | `docs/handoff/status/undated-070-079.md` |

**Tìm nhanh một mã việc:** `grep -rn "^### #449" docs/handoff/status/ docs/STATUS.md`

**Quyết định kỹ thuật (#57–#474):** `docs/DECISIONS.md`, cộng các tệp trong `docs/handoff/decisions/`.
