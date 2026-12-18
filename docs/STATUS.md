# Trạng thái dự án

Bàn giao mới nhất nằm ngay trong file này (**3 mục gần nhất**). Mục cũ hơn chuyển sang
`docs/handoff/status/<YYYY-MM-DD>.md` — mỗi ngày một tệp, thêm vào cuối tệp của ngày đó.

**Quy ước:** sau mỗi việc, chèn bàn giao mới ngay dưới tiêu đề "Bàn giao gần nhất"; nếu quá 3 mục, chuyển mục cũ
nhất vào tệp lưu trữ đúng ngày của nó (kiểm bằng `grep -n "^### " docs/STATUS.md` để chắc không lặp thứ tự).

## Bàn giao gần nhất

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

## Tra cứu bàn giao cũ

Khoảng **#219–#477** nằm trong 43 tệp theo ngày. Bảng dưới chỉ để biết nên mở thư mục nào trước; số mục và khoảng
mã lấy từ tiêu đề `### #N` (vài tệp đầu dùng định dạng khác nên cột khoảng để trống — cứ mở tệp là thấy).

| Tháng | Tệp | Số mục | Khoảng mã | Đường dẫn |
|---|---|---|---|---|
| 2026-10 | 12 | 4 | — | `docs/handoff/status/2026-10-*.md` |
| 2026-11 | 21 | 213 | #219–#251 | `docs/handoff/status/2026-11-*.md` |
| 2026-12 | 9 | 90 | #401–#474 | `docs/handoff/status/2026-12-*.md` |
| (không ngày) | 1 | 0 | — | `docs/handoff/status/undated-070-079.md` |

**Tìm nhanh một mã việc:** `grep -rn "^### #449" docs/handoff/status/ docs/STATUS.md`

**Quyết định kỹ thuật (#57–#477):** `docs/DECISIONS.md`, cộng các tệp trong `docs/handoff/decisions/`.
