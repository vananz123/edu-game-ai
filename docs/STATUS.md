# Trạng thái dự án

Bàn giao mới nhất nằm ngay trong file này (**3 mục gần nhất**). Mục cũ hơn chuyển sang
`docs/handoff/status/<YYYY-MM-DD>.md` — mỗi ngày một tệp, thêm vào cuối tệp của ngày đó.

**Quy ước:** sau mỗi việc, chèn bàn giao mới ngay dưới tiêu đề "Bàn giao gần nhất"; nếu quá 3 mục, chuyển mục cũ
nhất vào tệp lưu trữ đúng ngày của nó (kiểm bằng `grep -n "^### " docs/STATUS.md` để chắc không lặp thứ tự).

## Bàn giao gần nhất

### #479 — Dịch trang Cài đặt (79 khoá vi + en) + cổng đo thật 34/34

**Đã làm:** +79 khoá (tổng 201 khoá/ngôn ngữ) cho `src/renderer/pages/settings.ts`: chip trạng thái nhà cung cấp,
form khoá API (MODEL NAME, placeholder, Test connection / Save key / Clear key, badge), tiêu đề trang, thanh thẻ, thẻ
Phong cách (TONE / HUMOUR LEVEL / ART STYLE + mọi lựa chọn + nhãn ghi chú/ví dụ), AI local (MODEL ĐANG CHỌN, bộ xử
lý + 3 lựa chọn runtime, 4 nút, trạng thái, Model đề xuất, Cấu hình máy), Dữ liệu (Quyền riêng tư, Định dạng gói,
Xuất trò chơi, Nhập gói .egame), Tác vụ (Làm mới, Xác minh runtime, đang tải), Chẩn đoán (Xuất gói, Mở thư mục log,
Xóa log, đang đọc), Tóm tắt cấu hình (nhãn + giá trị), Liên kết nhanh (3 nút).

**Lỗi gặp khi vá:** ghép chuỗi `+` làm mất dấu nháy đóng ở dòng chip "Đang lỗi" → `tsc` TS1434, đã sửa. Ba khoá
`settings.theme.*` đã có từ #474 → dùng lại (script `assert` bắt được).

**Cổng mới:** `tests/ui/ui-settings-i18n-check.js` → `npm run check:settings-i18n-ui` **34/34** (24 chuỗi tiếng Anh
xuất hiện, 7 chuỗi Việt đã mất, về vi vẫn đúng); **đối chứng âm** (`i18nText = (k, fb) => fb`) **4/34** exit 1.

**Lệnh đã chạy:** `npm run check` sạch · `check:ui-test-syntax` 97 tệp · `npm test` **133/133** · `build` →
`build:tauri` (216 tệp) → `cargo tauri build --no-bundle` · cổng 34/34 · đối chứng âm 4/34.

**Còn chưa dịch:** nhãn tác vụ AI + toast trong `features/settings.ts` (map hằng cấp module, phải đổi sang hàm tra
cứu); các đoạn văn dài giải thích trong thẻ AI local; các trang khác (Giáo án, Bài học trò chơi, Tạo trò chơi,
Wizard, Lịch sử kết quả, Dự án, Tài khoản, 5 trò còn lại).



### #478 — Chỉ Việt + Anh: bỏ gói zh/ja/ko/th

**Đã làm:** `I18N_LANGUAGES` còn `vi` + `en`; `I18N_PACKS` xoá 4 gói kia (122 khoá × 2); `i18nNormalize()` bỏ nhánh
`zh` — mã đã bỏ hay mã lạ đều về `vi`. `applyLocale()` thêm chống thiếu `document.getElementById` (lỗi thật gặp khi
chạy `node tests/run-unit.js i18n` sau #477). Cập nhật `tests/unit/i18n.test.ts` (chốt đúng `['vi','en']`) và cổng
`ui-language-switch-check.js` (bỏ 4 kiểm tiếng Nhật/Trung/Hàn/Thái).

**Kiểm:** `npm run check` sạch · `npm test` **133/133** · `check:language-ui` **15/15** · `check:library-i18n-ui`
**17/17** · `check:play-i18n-ui` **14/14** · `build` → `build:tauri` → `cargo tauri build --no-bundle`.

**Vì sao:** mỗi khoá phải viết 5 bản nữa, gấp 3 công và dễ sai nghĩa; giáo viên dùng app là người Việt.

**Còn lại:** chưa dịch hết (xem #477); giờ mỗi khoá chỉ cần 2 bản nên nhanh gấp 3. Bản cài v0.5.12 vẫn chưa có i18n —
muốn thấy nút chuyển ngôn ngữ thì phải phát hành v0.5.13.

### #477 — Nút chuyển ngôn ngữ luôn thấy ở thanh bên (+ vì sao chủ dự án không thấy gì)

**Vì sao không thấy:** bản cài đang chạy là **v0.5.12** — phát hành TRƯỚC i18n (#474) nên không có nút nào cả.
Trong mã nguồn thì ô chọn chỉ nằm trong Cài đặt → Giao diện (sâu 2 cú bấm).

**Đã làm:** thêm ô chọn ngôn ngữ (`#languageQuickPick`, biểu tượng `languages`) ngay đáy thanh bên, trên chip tài
khoản; `applyLocale()` đổ 6 lựa chọn + đồng bộ giá trị; `bootstrap.ts` nghe `change` cho cả ô thanh bên và ô trong
Cài đặt. Thanh bên thu gọn thì ô ẩn (vẫn còn trong Cài đặt). CSS ở `navigation.css`.

**Kiểm:** `npm run check:language-ui` **19/19**; **đối chứng âm** (xoá nút khỏi DOM) **13/19** exit 1; tải lại trang →
19/19. Ảnh `tests/ui/shots/language-switcher-477.png` (đã xem bằng vision: hàng "Tiếng Việt" thẳng hàng, không cắt).
`npm run check` sạch · `verify:css` 66/66 · `build` → `build:tauri` (216 tệp) → `cargo tauri build --no-bundle`.

**Chưa dịch hết** — còn khoảng: account 125 dòng chữ Việt, settings 98, lesson-games 98, lesson-chat 79, about-panel
71, features/settings 58, local-ai 47, page-trail 32, ai-status 29, presentation 28, lan 27, my-projects 26,
lesson-plans 26, results 22, create 20, create-wizard 19.

## Tra cứu bàn giao cũ

Khoảng **#219–#479** nằm trong 43 tệp theo ngày. Bảng dưới chỉ để biết nên mở thư mục nào trước; số mục và khoảng
mã lấy từ tiêu đề `### #N` (vài tệp đầu dùng định dạng khác nên cột khoảng để trống — cứ mở tệp là thấy).

| Tháng | Tệp | Số mục | Khoảng mã | Đường dẫn |
|---|---|---|---|---|
| 2026-10 | 12 | 4 | — | `docs/handoff/status/2026-10-*.md` |
| 2026-11 | 21 | 213 | #219–#251 | `docs/handoff/status/2026-11-*.md` |
| 2026-12 | 9 | 92 | #401–#476 | `docs/handoff/status/2026-12-*.md` |
| (không ngày) | 1 | 0 | — | `docs/handoff/status/undated-070-079.md` |

**Tìm nhanh một mã việc:** `grep -rn "^### #449" docs/handoff/status/ docs/STATUS.md`

**Quyết định kỹ thuật (#57–#479):** `docs/DECISIONS.md`, cộng các tệp trong `docs/handoff/decisions/`.
