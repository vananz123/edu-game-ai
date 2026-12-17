# Trạng thái dự án

Bàn giao mới nhất nằm ngay trong file này (**3 mục gần nhất**). Mục cũ hơn chuyển sang
`docs/handoff/status/<YYYY-MM-DD>.md` — mỗi ngày một tệp, thêm vào cuối tệp của ngày đó.

**Quy ước:** sau mỗi việc, chèn bàn giao mới ngay dưới tiêu đề "Bàn giao gần nhất"; nếu quá 3 mục, chuyển mục cũ
nhất vào tệp lưu trữ đúng ngày của nó (kiểm bằng `grep -n "^### " docs/STATUS.md` để chắc không lặp thứ tự).

## Bàn giao gần nhất

### #476 — Dịch thân hộp chơi + màn kết quả quiz (51 khoá mới)

**Đã thêm:** 51 khoá × 6 ngôn ngữ (tổng 122): kiểu câu thực tế/điền từ/trả lời ngắn/đúng-sai, gợi ý, hiện đáp án,
placeholder + nút Trả lời, các nhãn nút tiếp (Tiếp tục/Câu tiếp/Tình huống tiếp/Xem kết quả/Bỏ qua), phản hồi
Đúng/Chưa chính xác, "Đáp án đúng:", "Giải thích", màn kết quả (tiêu đề, 3 chỉ số, câu điểm, nút Đóng/Chơi lại/Đang
lưu, dòng tự lưu, nút Đổi tên người chơi).

**Bẫy đo được (ghi vào DECISIONS #476):** câu điểm vẫn ra "100 / 200 điểm" ở tiếng Anh vì `animateResultScore`
(`features/results.ts`) **ghi đè `textContent` của `.result-score` sau khi màn đã vẽ** bằng chuỗi ghép tay. Đã dịch
cả chỗ đó; cổng giờ kiểm `/điểm/` không còn trong màn kết quả tiếng Anh.

**Cổng mới:** `tests/ui/ui-play-i18n-check.js` → `npm run check:play-i18n-ui` **14/14**; **đối chứng âm**
(`i18nText` trả chữ Việt) **6/14**.

**Lệnh đã chạy:** `npm run check` sạch · `npm test` **133/133** · `check:renderer-globals` 0 · `build` →
`build:tauri` (216 tệp) → `cargo tauri build --no-bundle` · cổng 14/14 · đối chứng âm 6/14. (Phải build lại 3 lần vì
sửa chuỗi/lỗi template.)

**Còn chưa dịch:** thân các trò khác (ghép cặp, kho báu, đường đua, xây nhà, chòm sao), trang Giáo án, Bài học trò
chơi, Tạo trò chơi, Wizard, Lịch sử kết quả, Dự án của tôi, phần lớn Cài đặt, toast.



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

## Tra cứu bàn giao cũ

Khoảng **#219–#476** nằm trong 42 tệp theo ngày. Bảng dưới chỉ để biết nên mở thư mục nào trước; số mục và khoảng
mã lấy từ tiêu đề `### #N` (vài tệp đầu dùng định dạng khác nên cột khoảng để trống — cứ mở tệp là thấy).

| Tháng | Tệp | Số mục | Khoảng mã | Đường dẫn |
|---|---|---|---|---|
| 2026-10 | 12 | 4 | — | `docs/handoff/status/2026-10-*.md` |
| 2026-11 | 21 | 213 | #219–#251 | `docs/handoff/status/2026-11-*.md` |
| 2026-12 | 8 | 89 | #401–#473 | `docs/handoff/status/2026-12-*.md` |
| (không ngày) | 1 | 0 | — | `docs/handoff/status/undated-070-079.md` |

**Tìm nhanh một mã việc:** `grep -rn "^### #449" docs/handoff/status/ docs/STATUS.md`

**Quyết định kỹ thuật (#57–#476):** `docs/DECISIONS.md`, cộng các tệp trong `docs/handoff/decisions/`.
