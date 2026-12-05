# Trạng thái dự án

Bàn giao mới nhất nằm ngay trong file này (3 mục gần nhất). Các bàn giao cũ được lưu ở
`docs/handoff/status/` — mỗi ngày một file, nối thêm vào cuối file của ngày đó khi cần.
Quy ước: sau mỗi việc, chèn bàn giao mới ngay dưới tiêu đề "Bàn giao gần nhất"; nếu quá 3 mục,
chuyển mục cũ nhất vào file lưu trữ đúng ngày của nó và cập nhật mục lục.

## Mục lục bàn giao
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

### #413 — Khung chat Giáo án hỏi số câu khi chưa được chọn

**Đã làm.**
1. `src/renderer/shared/lesson-chat-intent.ts` — bản mirror classic-script của luật nhận diện ý định và số
   câu; `tests/unit/lesson-chat-intent-mirror.test.ts` đối chiếu trực tiếp với luật main để bắt sai lệch.
2. `src/renderer/features/lesson-chat.ts` — khi yêu cầu tạo bộ câu hỏi chưa nêu số và giáo viên chưa chỉnh
   số câu trong cuộc chat, hỏi số câu trước khi gửi. Huỷ không gửi và giữ nguyên câu hỏi; số nói trong câu
   thắng giá trị ô; ô soạn được làm trống ngay khi gửi nhưng không xoá nội dung mới gõ trong lúc chờ.
3. Khi AI đang sinh câu trả lời, bong bóng dùng ba chấm động, giữ nhãn truy cập cho screen reader và tôn
   trọng `prefers-reduced-motion`.
4. `src/services/lesson/lesson-chat.ts` — số được nói rõ trong câu hỏi thắng số truyền từ giao diện.

**Kiểm.** `npm run check` — TypeScript sạch, cú pháp 87 tệp UI sạch. `npm test` — build thành công,
**130/130** unit test qua; gồm parity intent/count main ↔ renderer. Lượt `npm test` đầu tiên báo import type
chưa export; đã sửa nguồn import và chạy lại thành công. `git diff --check` sạch.

**Chưa kiểm.** Cổng CDP `check:lesson-chat-ui` và thao tác trực tiếp trên Tauri chưa chạy; kiểm thử mới bao
phủ parity luật và toàn bộ unit suite. Tiếp theo: chạy cổng chat trên Tauri/WebView2 với profile dữ liệu cô
lập, đo hỏi số / huỷ / gửi chậm / gõ câu tiếp theo và trạng thái `prefers-reduced-motion`.

### #412 — Trang Giáo án: ẩn/hiện khối "Tài liệu của tôi"

**Bối cảnh.** Chủ dự án: "với trang giáo án cho phép ẩn/hiện tài liệu của tôi". Trang Giáo án vốn hai cột cố
định (`clamp(600px,63%,900px)` cho chat + phần còn lại cho danh sách, #182): khi giáo viên đang hỏi AI hoặc
đứng trước lớp với một bài đã mở, danh sách tệp nguồn chỉ chiếm chỗ. Không có đường thu nó lại.

**Đã làm.**
1. `src/renderer/features/lesson-plans-docs.ts` — `lessonDocsPrefRead/apply/set/toggle/init`, trạng thái ở
   `document.documentElement.dataset.lessonDocs` (`shown` | `hidden`), nhớ trong `localStorage`
   (`edugame.lessonDocs`). Cùng luật với #368 (thanh bên) và #407 (cột "Dự án đang làm"): CSS đọc thuộc tính
   trên `<html>`, JS chỉ nói ý định, nên một lần `render()` không thể làm cột hiện lại.
2. `src/renderer/pages/lesson-plans.ts` — `<section data-lesson-docs-panel>` + nút **"Ẩn"** trong phần đầu
   khối, `aria-expanded` đổi theo trạng thái.
3. `src/renderer/features/lesson-chat.ts` — nút **"Tài liệu của tôi (N)"** nằm ở phần đầu KHUNG CHAT, chỉ hiện
   khi khối đã ẩn. Một nút nói "hiện" mà nằm trong thứ đang ẩn thì không bấm được; đây đúng chỗ #407 đã đặt
   nút "Dự án đang làm (N)".
4. `src/renderer/styles/lesson-chat.css` — ẩn thì **cả cột** danh sách rời bố cục **và lưới về MỘT cột**
   (`html[data-lesson-docs="hidden"] .lesson-two-col{grid-template-columns:minmax(0,1fr)}`). Chỉ `display:none`
   cái `<section>` là chưa đủ: track ~37% vẫn còn và khung chat vẫn hẹp y như cũ — đúng lỗi #407 đã đo.
5. `src/index.html` nạp script trước `pages/lesson-plans.js`; `bootstrap.ts` gọi `initLessonDocsToggle()`
   **trước** lần vẽ đầu để cột không nhá ra rồi biến mất ở mỗi lần mở app.

**Lỗi thứ hai, ảnh chụp bắt được.** Khi cột đã ẩn, khung chat chỉ rộng **795px** trong cột **1086px**: một dải
trống 291px bên phải trông y như cột cũ còn sót. Nguyên nhân: ở ≥1181px `.lesson-chat-col` là flex row (để
giãn chiều cao), mà trong flex row một mục `width:auto` co lại bằng nội dung. Sửa: `.lesson-chat-frame` thêm
`width:100%`. Đo lại: khung **1086px trong cột 1086px**, không còn dải trống.

**Kiểm.** `tsc` sạch · unit **128 → 129/129** (suite mới `tests/unit/lesson-docs-toggle.test.ts`: mặc định
hiện · đã ẩn thì mở app ra là ẩn · sáu giá trị rác đều ra "hiện" · công tắc nhớ hai chiều · bấm nút thật ·
localStorage bị chặn vẫn đổi được) · `check` sạch · `verify:css` **66/66** ·
`check:renderer-globals` 0 · `check:ui-test-syntax` 0 · `build:tauri` + `cargo tauri build` OK ·
**cổng mới `ui-lesson-docs-toggle-check` 18/18** trên binary: khối hiện + có thẻ tệp · bấm "Ẩn" ⇒ **cả cột**
rời bố cục, khung chat **684 → 1086px** và lấp đầy cột · localStorage = `hidden` · nút "Tài liệu của tôi (31)"
hiện trong phần đầu khung chat, nằm trong màn hình và bấm trúng · rời trang rồi quay lại vẫn ẩn · bấm nút
hiện ⇒ cột **372px** và chat **684px** trở lại, localStorage = `shown` · không tràn ngang · theme tối nút hiện
đạt **7,97:1** trên nền `rgb(21,26,41)` · cổng tự dọn tài liệu thử và trả trạng thái về "hiện".
Đo thêm ở 1366/1024/820/600: khung chat luôn bằng đúng bề rộng cột, không tràn ngang ở cả bốn cỡ.
Ảnh: `tests/ui/shots/review12-lesson-docs-shown-412.png`, `review12-lesson-docs-hidden-412.png` (chat chiếm
hết chỗ, nút "Tài liệu của tôi (31)" ở phần đầu khung chat).

**Chưa kiểm.** Theme tối của CẢ trang khi cột đã ẩn (mới đo riêng nút "hiện") · trạng thái khi kho tệp
**rỗng** (nút "hiện" không có số đếm) · cửa sổ **< 600px** · và nợ cũ của #410/#411 giữ nguyên.
