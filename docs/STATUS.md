# Trạng thái dự án

Bàn giao mới nhất nằm ngay trong file này (3 mục gần nhất). Các bàn giao cũ được lưu ở
`docs/handoff/status/` — mỗi ngày một file, nối thêm vào cuối file của ngày đó khi cần.
Quy ước: sau mỗi việc, chèn bàn giao mới ngay dưới tiêu đề "Bàn giao gần nhất"; nếu quá 3 mục,
chuyển mục cũ nhất vào file lưu trữ đúng ngày của nó và cập nhật mục lục.

## Mục lục bàn giao
### #418 — Trang tạo bài học riêng: danh sách "Bài học trò chơi" chỉ còn MỘT nút

**Bối cảnh.** Chủ dự án: "gôm phần tạo bài học từ giáo án thành 1 nút khi bấm vào sẽ ra 1 trang mới."
#403 từng thu bảng tạo thành nút NGAY TRÊN trang danh sách — hết chiếm nửa màn hình nhưng bảng vẫn
sống chung với danh sách: mở ra là danh sách bị đẩy xuống, và hai trạng thái mở/thu thêm một tầng
trạng thái không cần thiết (`createOpen`/`createOpenSet`).

**Đã làm.**
1. `src/renderer/pages/lesson-games.ts` — trang con mới 'lesson-create' (`renderLessonCreatePage`):
   cả ba đường tạo (giáo án + AI / dán chữ / ghép từ Thư viện + bảng chọn chặng) dời xuống đó, kèm
   nút "← Về danh sách" (`data-page`). Trang danh sách chỉ còn một nút "＋ Tạo bài học mới" trong
   `section-head` (id `lessonGameCreateOpenBtn`); bấm nút reset lựa chọn ghép rồi `navigate`.
   Xóa `createHidden`/`createCollapsed`/`createPanel` và wiring thu gọn/mở.
2. `src/renderer/core/render.ts` + `core/controller.ts` — đăng ký renderer và nối wire cho cả hai
   trang ('lesson-create' dùng chung `wireLessonGames` — mọi listener vốn đã guard theo phần tử).
3. `src/renderer/features/page-trail.ts` — 'lesson-create' là trang CON của 'lesson-games': breadcrumb
   "Bài học trò chơi › Tạo bài học", sidebar vẫn sáng mục cha (`pageTrailRoot`).
4. `src/renderer/features/lesson-games/controller.ts` — bỏ hẳn hai trường trạng thái `createOpen`
   và `createOpenSet` (luật #403 chết theo trang mới).
5. `src/renderer/styles/components.css` — bỏ `.lesson-game-create` margin / `[hidden]` /
   `.lesson-game-create-collapsed` (không còn ai dùng); hàng nút/paste giữ nguyên.
6. `tests/ui/ui-lesson-games-check.js` — CREATE + `openCreatePanel` tự điều hướng sang trang tạo;
   các khối bấm `#lessonGameCreateToggleBtn` đổi sang nút mở trang mới; #403a viết thành 3 check
   #418 (danh sách một nút, bấm ra `lesson-create` đủ ba đường + nút về, sidebar sáng mục cha) +
   1 check nút về; #417 (đoạn chữ vắng mặt, head một khối) đo lại TRÊN CẢ HAI trang.
   `tests/unit/page-trail.test.ts` — thêm nhóm 7: trang con mới có đường dẫn, mắt cuối "Tạo bài học".

**Kiểm.** `npm test` **130/130** (gồm page-trail 7 nhóm) · `npm run check` sạch · `check:renderer-globals`
0 undefined · `verify:css` **66/66** · `npm run build:tauri` + `cargo tauri build` OK (NSIS 0.5.8,
15,77 MiB — exe mới hơn mọi sửa đổi) · `ui-lesson-games-check` **71/71** trên binary mới với hồ sơ
sạch hoàn toàn (profile + webview tạo lại; gồm wizard guard và seed #417 còn hiệu lực).

**Chưa kiểm.** Mắt thường cô — installer vừa dựng (08:xx→bản này) chưa cài lại máy cô; thao tác thật
tuyến wizard → tạo → lưu chưa quay lại cổng `ui-input-routing` (không đụng trang lesson, nhưng chưa chạy).

**Tiếp theo.** Cho cô mở exe/installer mới dựng; vẫn treo: bump 0.5.9 + phát hành theo ROADMAP.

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
