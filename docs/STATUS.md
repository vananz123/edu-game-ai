# Trạng thái dự án

Bàn giao mới nhất nằm ngay trong file này (3 mục gần nhất). Các bàn giao cũ được lưu ở
`docs/handoff/status/` — mỗi ngày một file, nối thêm vào cuối file của ngày đó khi cần.
Quy ước: sau mỗi việc, chèn bàn giao mới ngay dưới tiêu đề "Bàn giao gần nhất"; nếu quá 3 mục,
chuyển mục cũ nhất vào file lưu trữ đúng ngày của nó và cập nhật mục lục.

## Mục lục bàn giao
### #417 — Trang Bài học trò chơi: xoá đoạn "cách dùng"; tiêu đề + mô tả về một khối

**Bối cảnh.** Chủ dự án yêu cầu trên trang "Bài học trò chơi": (a) xoá nguyên đoạn hướng dẫn dài
trong bảng tạo — "Một nút để tạo bài học. App thử AI soạn câu hỏi trước; chưa đăng nhập, hết lượt
hoặc AI lỗi thì app tự dựng bài học ngay trên máy từ chính nội dung ấy — không cần mạng. “🖇 Ghép từ
trò có sẵn” biến 2–12 trò trong Thư viện thành chặng; mục “Hoặc dán thẳng nội dung bài học” dựng
offline từ phần bạn dán. Đường nào cũng cho ra bản nháp: xem lại rồi bấm “Lưu bài học”." — và
(b) "canh lại tiêu đề": `h3` + mô tả `span.small` bị `space-between` của `.section-head` đẩy ra hai
đầu, mô tả lơ lửng giữa hàng, xa chính cái tên nó giải thích.

**Đã làm.**
1. `src/renderer/pages/lesson-games.ts` — xoá `#lessonGameCreateHow` (bản gộp một đoạn từ #405);
   Nhãn + `title` của ba nút và hàng thu gọn "Từ giáo án, bằng chữ dán, hoặc ghép từ trò có sẵn"
   đã nói đủ.
2. `src/renderer/styles/components.css` — thêm `.section-head-label` (cột flex, gap 2px, trái);
   bọc `h3`+mô tả thành MỘT khối ở cả ba hàng đầu: trang, bảng tạo, "✎ Sửa bài học"; nút Thu gọn
   vẫn nằm cuối hàng nhờ space-between của cha.
3. `tests/ui/ui-lesson-games-check.js` — #403b ĐẢO chiều: đo đoạn chữ KHÔNG còn + hàng thu gọn đủ
   ba đường; thêm check khối tiêu đề (mép trái lệch ≤1px, khe dọc 0–8px — đo thật 0px/2px); thêm
   guard đóng wizard hồ sơ mới (cùng bệnh sử với cổng chat); thêm seed trò tạm khi Thư viện hồ sơ
   sạch thiếu loại trò (chỉ có `sample-traffic-001`) và xoá đúng mã seed sau phép đo #392.

**Kiểm.** `npm test` **130/130** · `npm run check` sạch (87 tệp UI) · `check:renderer-globals` 0
undefined · `npm run verify:css` **66/66** · cổng chạy trên binary `cargo tauri build` 08:13 (đã
gồm #417): lượt đầu **65/67** — hai FAIL còn lại là tiền đề #392 trên hồ sơ sạch (không phải code
dưới đo); sau khi sửa cổng: **69/69** trên hồ sơ sạch hoàn toàn mới (profile + webview dựng lại),
gồm 3 check #417 · `ui-typography-readability-check` PASS toàn bộ trên cùng binary.

**Chưa kiểm.** Mắt thường cô trên bản installer — exe 0.5.8 đóng gói 21:37 hôm qua CHƯA có #417
(binary gate 08:13 chỉ là bản dev dựng đo cổng; cần build + NSIS lại trước khi cô mở).

**Tiếp theo.** Dựng lại installer chứa #415–#417; vẫn cân nhắc bump 0.5.9 theo ROADMAP.

### #416 — Panel tài khoản: xóa hai đoạn "yên tâm" dư

**Bối cảnh.** Chủ dự án yêu cầu bỏ thẳng hai cụm chữ trong panel sau khi đăng nhập:
"Dữ liệu học tập nằm trên máy này, không tự tải lên đám mây. Đăng xuất không xoá trò chơi hay giáo án nào.
Kiểm tra Cloud AI dùng 1 lượt thật." và "Sổ chỉ ghi số lượt/credits và số câu — không lưu nội dung bài học
của bạn." Panel đã dài; ba câu phủ định nói hộ điều người dùng không hỏi.

**Đã làm.** `src/renderer/features/account.ts` — xóa cả hai `<p class="account-hint">` khỏi `accountPanelHtml`
(member) và `accountUsageHistoryHtml` (idle). Không có test/cổng nào buộc vào hai câu này (đã tìm trước khi
xóa); các hint lỗi/rỗng của sổ lịch sử vẫn giữ vì chúng trả lời một tình huống thật.

**Kiểm.** `npm test` **130/130** · `npm run check` sạch (87 tệp UI) · `build:tauri` + `cargo tauri build` OK
(NSIS 0.5.8, 15,77 MiB — lượt build đầu fail `Access is denied` vì app đang mở, tắt rồi build lại) ·
`ui-account-check` **28/28** trên binary mới với check nghịch #416: panel member dựng từ artefact KHÔNG còn
chứa "Sổ chỉ ghi / Dữ liệu học tập nằm trên máy / 1 lượt thật" (đo `(đã xoá)`), panel đếm 0 khối
`.account-hint` ở trạng thái idle.

**Chưa kiểm.** Mắt thường trên bản cô dùng (exe/installer 0.5.8 dựng hôm nay đã có #416 — cần mở lại bản
mới) · bản đăng nhập thật (cổng stub state như #313).

**Tiếp theo.** Như #415: cô mở exe mới dựng; cân nhắc bump 0.5.9 + phát hành theo ROADMAP.

### #415 — Panel tài khoản: hết rò tên biến môi trường; "Đăng xuất" thành nút thật

**Bối cảnh.** Chủ dự án báo trang profile sau khi đăng nhập in thẳng
"Bản chạy này chưa bật thanh toán (thiếu: EDUGAME_BILLING_PROVIDER). Bạn vẫn dùng gói miễn phí bình thường."
— chi tiết vận hành lọt vào mặt giáo viên; và nút "Đăng xuất" không nổi bật (mang lớp `btn-ghost` — chưa từng
được định nghĩa ở đâu, nên chỉ còn diện mạo xám mặc định của trình duyệt, giống hệt các nút phụ).

**Đã làm.**
1. `src/renderer/features/account.ts` — thẻ unconfigured bỏ hẳn "(thiếu: …)": câu trung thực vẫn là
   "Bản chạy này chưa bật thanh toán. Bạn vẫn dùng gói miễn phí bình thường."; danh sách biến thiếu chỉ còn
   trong dữ liệu billing/log để người vận hành đọc. Vẫn không có nút "Nâng cấp" khi máy chủ chưa bán được.
2. `tests/unit/account-billing.test.ts` — nhóm 2 ĐẢO khẳng định: nạp `missing: ['EDUGAME_BILLING_PROVIDER',
   'PAYOS_CLIENT_ID']` vào, đòi UI không chứa mẫu `EDUGAME_|PAYOS_|VNPAY_` (test cũ lại đòi IN tên biến —
   chính là cái bug được báo).
3. `account.ts` + `components.css` — "Đăng xuất" thành `btn account-signout-btn`: viền chàm, nền trắng,
   chữ 800, `margin-left:auto` dồn cuối hàng tách khỏi nút ghost; cặp màu tối riêng. Không dùng đỏ —
   đăng xuất không phá gì, đỏ sẽ nói dối.

**Kiểm.** `npm run check` sạch (87 tệp UI) · `check:renderer-globals` 0 · `verify:css` 66/66 ·
`npm test` **130/130** · `npm run build:tauri` + `cargo tauri build` OK (NSIS 0.5.8, 15,77 MiB) ·
**`ui-account-check` 27/27** trên binary mới với 6 check #415: thẻ unconfigured vẽ đúng trong artefact dựng
· panel không rò tên biến (`(sạch)`) · không nút mua · nút thật (weight 800, viền 0.667px, cao 37px) ·
tương phản **9.93:1** sáng / **10.57:1** tối. Ảnh: `tests/ui/shots/review13-account-signout-light-415.png`,
`review13-account-signout-dark-415.png`. Hai bẫy đo mới ghi lại trong cổng: Chromium màn 150% làm tròn viền
"1px" xuống 0.667 CSS px ⇒ ngưỡng >0.5, không phải ≥1; `getComputedStyle` là đối tượng SỐNG — đọc màu sau
khi đổi theme thì hai lượt ra cùng một số, phải chốt chuỗi ngay và chờ transition `.btn` (0,12 s) xong.

**Chưa kiểm.** Phiên đăng nhập THẬT (cổng stub state như #313 — Google cần người bấm) · các nút `btn-ghost`
còn lại trong panel ("Kiểm tra Cloud AI", "Xoá phiên cũ", "Thử lại") vẫn diện mạo mặc định — ngoài phạm vi
báo cáo, giữ nguyên.

**Tiếp theo.** Bản exe/installer 0.5.8 dựng 21:37 đã có đủ #413/#414/#415 — cho cô dùng bản này; cân nhắc
bump 0.5.9 theo ROADMAP.
