# Trạng thái dự án

Bàn giao mới nhất nằm ngay trong file này (**3 mục gần nhất**). Mục cũ hơn chuyển sang
`docs/handoff/status/<YYYY-MM-DD>.md` — mỗi ngày một tệp, thêm vào cuối tệp của ngày đó.

**Quy ước:** sau mỗi việc, chèn bàn giao mới ngay dưới tiêu đề "Bàn giao gần nhất"; nếu quá 3 mục, chuyển mục cũ
nhất vào tệp lưu trữ đúng ngày của nó (kiểm bằng `grep -n "^### " docs/STATUS.md` để chắc không lặp thứ tự).

## Bàn giao gần nhất

### #475 — Dịch trang Thư viện + thẻ trò chơi + khung hộp chơi (41 khoá mới)

**Đã thêm:** **41 khoá × 6 ngôn ngữ** (tổng 71): tiêu đề/ô tìm/bộ lọc/số trò chơi/nhập gói/thanh chọn/pager/trạng
thái rỗng của Thư viện; thẻ trò chơi (`gameCard`); 5 tên loại trò chơi (`templateLabel`); khung đầu hộp chơi (phím
tắt, Trình chiếu, đóng).

**Đã sửa:** `pages/library.ts`, `shared.ts` (`templateLabel`, `gameCard`), `features/games/result-screen.ts` (play
head). `templateLabel` giữ bảng chữ Việt nguyên dạng vì cổng `ui-identity.test` ghim chữ hoa/thường ở đó — thêm
bảng khoá dịch riêng thay vì đổi cấu trúc (đổi xong cổng đỏ, đã sửa lại).

**Cổng mới:** `tests/ui/ui-library-i18n-check.js` → `npm run check:library-i18n-ui` **17/17** (tạo 1 trò chơi tổng
hợp, đọc tiếng Việt → `en` → mọi nhãn phải đổi → về `vi` lại). **Đối chứng âm:** ép `i18nText = (k, fb) => fb`
→ **4/17**.

**Lệnh đã chạy:** `npm run check` sạch · `npm test` **133/133** · `npm run build` → `build:tauri` (216 tệp) →
`cargo tauri build --no-bundle` · `node tests/ui/ui-library-i18n-check.js 9477` 17/17 · đối chứng âm 4/17.

**Còn lại (chưa dịch, vẫn tiếng Việt):** các trang/khối: Giáo án, Bài học trò chơi, Tạo trò chơi, Wizard, hộp
chơi (thân từng trò: câu hỏi, đáp án, điểm), Lịch sử kết quả, Dự án của tôi, Cài đặt (phần lớn), thông báo/toast.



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

## Tra cứu bàn giao cũ

Khoảng **#219–#475** nằm trong 42 tệp theo ngày. Bảng dưới chỉ để biết nên mở thư mục nào trước; số mục và khoảng
mã lấy từ tiêu đề `### #N` (vài tệp đầu dùng định dạng khác nên cột khoảng để trống — cứ mở tệp là thấy).

| Tháng | Tệp | Số mục | Khoảng mã | Đường dẫn |
|---|---|---|---|---|
| 2026-10 | 12 | 4 | — | `docs/handoff/status/2026-10-*.md` |
| 2026-11 | 21 | 213 | #219–#251 | `docs/handoff/status/2026-11-*.md` |
| 2026-12 | 8 | 88 | #401–#472 | `docs/handoff/status/2026-12-*.md` |
| (không ngày) | 1 | 0 | — | `docs/handoff/status/undated-070-079.md` |

**Tìm nhanh một mã việc:** `grep -rn "^### #449" docs/handoff/status/ docs/STATUS.md`

**Quyết định kỹ thuật (#57–#475):** `docs/DECISIONS.md`, cộng các tệp trong `docs/handoff/decisions/`.
