# Trạng thái dự án

Bàn giao mới nhất nằm ngay trong file này (3 mục gần nhất). Các bàn giao cũ được lưu ở
`docs/handoff/status/` — mỗi ngày một file, nối thêm vào cuối file của ngày đó khi cần.
Quy ước: sau mỗi việc, chèn bàn giao mới ngay dưới tiêu đề "Bàn giao gần nhất"; nếu quá 3 mục,
chuyển mục cũ nhất vào file lưu trữ đúng ngày của nó và cập nhật mục lục.

## Mục lục bàn giao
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

### #414 — Chip giáo án hết "chết ✕"; cổng chat Giáo án xanh trên binary thật

**Bối cảnh.** Chủ dự án báo trên app đang chạy: gõ prompt bấm Enter **không sạch ô ngay**, và "tạo câu hỏi"
**mặc định 5 câu, không hỏi lại**. Chạy cổng `check:lesson-chat-ui` trên binary vừa dựng (lần đầu cho #413):
**cả 9 phép đo #413 PASS ngay trên binary thật** — hộp "Bao nhiêu câu hỏi?" mở, Huỷ giữ nguyên câu, ô gõ
trống NGAY khi gửi, số nêu trong câu thắng. Nguyên nhân cô gặp: app cô mở là exe dựng TRƯỚC 18:13 (chưa có
#413). Kết luận: không phải luật sai — bản chạy cũ. Nhưng lượt đo đầu còn lộ 6 FAIL khác, và một trong số đó
là **bug thật**.

**Đã làm.**
1. **Bug #414** (`src/renderer/features/lesson-chat.ts` — `lessonChatSyncPicked`): từ #377, đổi lựa chọn
   giáo án thay hàng chip bằng `outerHTML` **tại chỗ**, không qua `render()` — mà listener `data-action` chỉ
   được gắn trong `wirePage()` lúc render. Hệ quả đo được: bấm "Chọn tất cả" xong bấm ✕ trên chip **không bỏ
   được giáo án** (`docIds` giữ nguyên 2). Sửa: sau khi thay/ chèn hàng chip, nối lại listener cho chính
   các nút vừa dựng (`handleAction(dataset.action, dataset.id, el)`).
2. **Cổng `ui-lesson-chat-check.js` về đúng thiết kế hiện hành** (5 check cũ định nghĩa theo đời #182–#184,
   fail vì thiết kế ĐÃ đổi có chủ đích, không phải lỗi):
   - cột chat: #373 định nghĩa lại "fixed" — ở ≥1181px trang KHÔNG cuộn, cột là `static`, danh sách là ô
     cuộn duy nhất ⇒ check mới đo `static` + `pageScrollable=false` + `listOverflow=auto`;
   - lối tải giáo án: #375 dồn "Tải giáo án mới" vào popover ⇒ đo nút "+" trong khung gõ;
   - bảng chọn: popover NỔI `position:absolute` ⇒ mở ra KHÔNG khối nào được nhúc nhích (đảo ngược kỳ vọng
     "thu transcript" của #184), `max-height` mới là `min(300px,46vh)` = 300px ở 800px;
   - lượt không gắn giáo án: cảnh báo nằm trên nút "+" (trong composer), nửa "kiến thức chung" do bong bóng
     trả lời nói;
   - check "a lesson can be dropped again" thành lưới hồi quy cho đúng bug #414 và có số đo (`còn 2/2 …`).
3. Ghi chú bẫy dựng: **`node scripts/build-tauri-release.js` (cargo thô) cho ra exe phục vụ `devUrl`
   localhost:5173**, không phải asset nhúng — cổng phải dựng bằng `cargo tauri build` (exe 19:03 phục vụ
   `tauri.localhost`, toàn bộ đo chạy trên bản đó).

**Kiểm.** `npm run check` sạch (87 tệp UI) · `check:renderer-globals` 0 undefined · `npm test` **130/130** ·
`npm run build:tauri` + `cargo tauri build` OK (bundle NSIS 0.5.8 — 15,77 MiB) ·
**`check:lesson-chat-ui` 132/132** trên binary mới với profile cô lập + mock loopback (gồm 9 check #413 và
check #414 "còn 1/2 giáo án sau khi bấm ✕") · `ui-lesson-docs-toggle-check` **18/18** không hồi quy bố cục.

**Chưa kiểm.** Thao tác tay trên máy cô sau khi cài bản mới (bản cô dùng là exe dựng trước #413 — cần mở
lại/chạy installer 0.5.8) · các cổng UI khác chưa chạy lại nguyên loạt trên binary 19:03 (chỉ hai cổng liên
quan vùng sửa).

**Tiếp theo.** Cho cô dùng bản exe/installer 19:03; cân nhắc bump 0.5.9 + phát hành theo ROADMAP.
