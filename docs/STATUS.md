# Trạng thái dự án

Bàn giao mới nhất nằm ngay trong file này (3 mục gần nhất). Các bàn giao cũ được lưu ở
`docs/handoff/status/` — mỗi ngày một file, nối thêm vào cuối file của ngày đó khi cần.
Quy ước: sau mỗi việc, chèn bàn giao mới ngay dưới tiêu đề "Bàn giao gần nhất"; nếu quá 3 mục,
chuyển mục cũ nhất vào file lưu trữ đúng ngày của nó và cập nhật mục lục.

## Mục lục bàn giao
### #422 — Rà soát kế hoạch tách Slint (app chính) và WebView player

**Việc làm.** Chủ dự án gửi kế hoạch kiến trúc 6 giai đoạn (Slint cho giao diện quản lý, Tauri+WebView2 riêng
cho phần chơi). Đã **đo lại chính kho mã này** rồi viết bản rà soát: `docs/PLAN_SLINT_PLAYER_SPLIT.md`. Không
đổi một dòng mã sản phẩm nào.

**Số đo (commit `5051ae2`).** 108 lệnh Tauri · Rust **40 846** dòng · renderer **82 tệp / 32 638** dòng +
**96** thẻ `<script>` · engine **11 tệp / 6 543** dòng, đọc `state.` **388** lần, `escapeHtml(` 122, `toast(`
21, `desktop.call(` 5 · nghiệp vụ dùng DOM **24/75** tệp · **88** cổng UI CDP · `deno_core 0.413` đã chạy
`library-ops`/`lesson-ops`/`scene-ops`/`files-ops`.

**Ba kết luận sửa lại kế hoạch.**
1. **Đổi thứ tự**: làm **player trước** (S1) — nó không phụ thuộc Slint, giữ nguyên giá trị kể cả khi Slint
   bị bỏ, và bộ cổng CDP hiện tại dùng lại được nguyên vẹn cho player. Prototype Slint (S2) chạy sau/song song.
2. **"Tách backend khỏi Tauri" phần lớn đã xong**: lưu trữ và `.egame` đã nằm sau `deno_core` với một lớp tên
   lệnh ổn định (`library:*`, `lesson:*`, `scene:*`). Cần đo phần còn dính Tauri (dialog chọn tệp, cửa sổ,
   event), không tách lại từ đầu.
3. **Hạng mục bị đếm thiếu lớn nhất: bộ kiểm thử.** 88 cổng UI chạy bằng CDP trên WebView2; Slint không có
   CDP. Phải quyết cách kiểm (AccessKit / đẩy logic ra khỏi UI / so ảnh) **trong** Phase 1, không để tới Phase 4.

**Đã ghi trong tài liệu**: ma trận 16 nhóm chức năng (màn hình · dữ liệu · lệnh · có cần DOM · đích) — chỉ
**2 nhóm thật sự cần WebView** (chơi game, trình chiếu/LAN); hợp đồng IPC named pipe cụ thể (7 loại thông điệp,
`sessionId` sinh ở app chính, `result` mang đúng payload `saveSession`, ba tầng timeout); danh sách quyền của
player; **giấy phép Slint đã xác nhận**: Royalty-free 2.0 cho desktop proprietary **$0**, đổi lại phải ghi công
(`AboutSlint` hoặc badge trên trang tải) — máy nhúng thì phải mua bản thương mại; và bảng 6 nhát cắt S1–S6 với
tiêu chí dừng đo được.

**Chưa làm.** Không có mã, không có prototype, không có đo hiệu năng Slint. Mọi ước lượng thời gian trong tài
liệu là ước lượng thô, chưa đo. Chưa thêm dòng ghi công Slint vào `docs/THIRD_PARTY_NOTICES.md` (chỉ có nghĩa
khi thật sự dùng Slint).

### #421 — Đầu trang "Bài học trò chơi" dùng đúng khuôn của "Thư viện trò chơi"

**Bối cảnh.** Chủ dự án: "làm breadcrumb trang bài học trò chơi giống như thư viện trò chơi". Đo được nguyên nhân:
sáu trang cấp 1 của sidebar đều mở bằng `page-head` + `<h1>` (Thư viện 20px, Dự án của tôi, Lịch sử kết quả, Cài
đặt, Tạo trò chơi, Tạo từ giáo án) — riêng "Bài học trò chơi" vẫn là một `.panel` có `.section-head` + `<h3>`
cỡ khối. Cùng một hàng "tiêu đề + nút" nhưng nhỏ hơn, nằm trong thẻ, và lệch nhịp với mọi trang còn lại. Đường
dẫn trang (breadcrumb của #369) vẫn đúng luật: chỉ trang CON mới có, và hai trang cấp 1 này đều không có.

**Đã làm.**
1. `src/renderer/pages/lesson-games.ts` — `renderLessonGames()` trả `page-head` (`<h1>Bài học trò chơi</h1>` +
   pill `.lib-count` "N bài học đã lưu" + `page-head-actions` với nút "＋ Tạo bài học mới"), bỏ vỏ `.panel`/
   `.section-head`. Thẻ bài học vốn tự có viền + nền nên đứng ngoài khối vẫn đúng.
2. `src/renderer/styles/components.css` — **lỗi thật do cổng bắt được**: `html[data-theme="dark"] .lib-empty`
   đổi nền nhưng câu mô tả `.lib-empty p` vẫn giữ `#5f6a7d` ⇒ **3,08:1** trên `#171c32` (trang "Dự án của tôi"
   đỏ ở `ui-dark-surface-check`; trang Bài học dùng đúng lớp ấy nên cũng sai). Thêm
   `html[data-theme="dark"] .lib-empty p{color:#9aa3bb}` ⇒ **6,4:1**.

**Cổng.** `tests/ui/ui-lesson-games-check.js` **75 → 77/77**: phép đo #417 "tiêu đề + mô tả canh trái — cả danh
sách lẫn trang tạo" thay bằng **hai phép đo #421 so sánh TRỰC TIẾP hai đầu trang trong cùng một lượt** (không
dùng số tuyệt đối — số tuyệt đối vẫn đúng khi hai trang lệch nhau): `page-head` tồn tại ở cả hai, cùng tên lớp
`h1`-cỡ-trang (**20px**), cùng mép trái (**x=256**), cùng toạ độ dọc (**y=22**), cùng mép phải của nút
(**1342/1342**); pill số đếm đúng chữ "N bài học đã lưu", **canh giữa tiêu đề** (lệch 0,000001px) và cách tiêu
đề **8px**, nút đúng chữ "＋ Tạo bài học mới" và chạm mép phải của `page-head-actions`. Phép đo #417 của **trang
tạo** giữ nguyên (đó là khối tiêu đề + mô tả canh trái của `lesson-create`).

**Đã chạy.** `npx tsc` sạch · `npm run check` sạch · `verify:css` **66/66** · `check:renderer-globals` 0 ·
`check:ui-test-syntax` 0 · `npm run build` + `build:tauri` + `cargo tauri build` OK. Trên binary mới (hồ sơ cổng
sạch): `ui-lesson-games-check` **77/77** · `ui-page-trail-check` **45/45** · `ui-typography-readability-check`
PASS · `ui-dark-surface-check` **25/27 → 27/27** (sửa mực `.lib-empty p`). Đo bề rộng 1280/820/600: pill vẫn
cùng hàng tiêu đề, không tràn ngang, nút chạm mép phải ở cả ba bề rộng. Ảnh:
`tests/ui/shots/review15-lessongames-head-421.png` (sáng), `-dark-421.png` (tối), `review15-library-head-421.png`
(đối chiếu) — đã xem: tiêu đề + pill + nút đọc thành một hàng, không cắt chữ; theme tối pill `#9aa3bb` trên
`#12172b`.

**Chưa kiểm.** Trang khi có nhiều bài học và tên bài rất dài (chỉ đo với 0–1 bài trong hồ sơ cổng sạch) · pill
số đếm khi con số lên 3 chữ số (999 bài — không có dữ liệu thật để đo) · kích thước chữ 125 %.

### #420 — Trang tạo bài học có đường TẢI TỆP LÊN (nút + kéo-thả)

**Vấn đề.** Muốn dựng bài học từ một tệp mới, giáo viên phải đi đường vòng: sang trang Giáo án → nhập tệp →
đợi lưu → quay lại trang tạo → chọn đúng giáo án trong ô "Giáo án đã lưu" → mới bấm tạo. Tệp vừa nhập còn
chưa chắc có trong ô ấy, vì danh sách đọc lúc trang mở.

**Đã làm.**
1. `src/renderer/pages/lesson-games.ts` — `renderLessonCreatePage` thêm hàng `.lesson-create-upload`: nút
   **`#lessonGameUploadBtn` "Tải tệp lên"** và ô **`#lessonCreateDropzone` "hoặc kéo thả tệp vào đây"**
   (`ondragover/ondragleave/ondrop`, hàm toàn cục `handleLessonCreateDrop`). `wireLessonGames()` nối nút bằng
   `id` (nút này không có `[data-action]`, giống hai nút của thẻ bài học).
2. `src/renderer/features/lesson-games/controller.ts` — ba hàm mới:
   `lessonGameImportIntoDraft(source)`, `lessonGameUploadFile()` (hộp chọn tệp qua
   `desktop.call('importDocument')`, cùng đường nhập của trang Giáo án), `handleLessonCreateDrop(event)`
   (`importDocumentFromPath` với `file.path`).
   - Tệp **được LƯU vào kho Giáo án** (`saveLessonDocument`) và `state.lessonLibrary` được đọc lại — không có
     khái niệm "giáo án chỉ sống trong bài học", và lần sau tệp ấy có mặt trong ô chọn.
   - Tệp < 40 ký tự bị từ chối kèm lý do; không có `file.path` (trình duyệt không cho đường dẫn) thì nói dùng
     nút thay vì im lặng.
   - Nguồn chữ đi **đúng đường của nút "✨ Tạo bài học từ giáo án (AI)"**: điền tên + nội dung vào ô dán rồi bấm
     chính nút ấy ⇒ mọi nhánh (AI soạn được / hết lượt / chưa đăng nhập / AI lỗi ⇒ tự dựng) giữ nguyên một chỗ,
     và kết quả vẫn là **BẢN NHÁP** có dải "Bản nháp chưa lưu".
3. Tiêu đề khối đổi thành **"Tạo bài học từ giáo án hoặc tệp"** và câu phụ "Chia nội dung thành nhiều chặng"
   — tiêu đề cũ chỉ hứa "từ giáo án" trong khi hàng nút đã mời tải tệp; câu phụ đổi "giáo án" thành "nội dung"
   cho đúng cả hai đường.
4. `src/renderer/styles/components.css` — `.lesson-create-upload` (hàng) + `.lesson-create-drop` (viền đứt,
   `.is-over` khi tệp bay vào), cao **29px bằng nút bên cạnh** và viền đứt `#dfe2ed` như các ô trống khác của
   app. Đo ở 1280/820/600: nút 29px, ô 29px, **cùng một hàng**, khe 10px, chữ không xuống dòng, không tràn ngang.
   Ảnh: `tests/ui/shots/review13-lesson-upload-420.png` (đã xem: hai khối đọc như một cụm, không cắt chữ).

**Cổng.** `tests/ui/ui-lesson-games-check.js` **71 → 75/75**: thêm bốn phép đo #420 — trang tạo có nút đúng chữ
"Tải tệp lên" + ô kéo-thả **trong màn hình**; bấm nút (hộp chọn tệp được thay bằng tệp tổng hợp, ép nhánh
KHÔNG có AI để không phụ thuộc mạng/tài khoản) ⇒ nhập **đúng một lần**, mở ra bản nháp **5 chặng** từ chính
tệp ấy; tệp vừa tải **có trong kho Giáo án**; bài mở ra **là bản nháp** (có dải chưa lưu). Cổng tự xoá tệp và
bản nháp của lượt đo, và trả `lessonGameQuotaSnapshot` về như cũ.

**Đã chạy.** `npx tsc` sạch · `npm run check` sạch · `verify:css` **66/66** · `check:renderer-globals` 0
(1 387 hàm, 11 167 chỗ gọi) · `check:ui-test-syntax` 0 · `npm run build` + `build:tauri` + `cargo tauri build`
OK · trên binary mới (hồ sơ cổng sạch): `ui-lesson-games-check` **75/75**.

**Chưa kiểm.** Kéo-thả thật bằng chuột (cổng chỉ đo nhánh nút; `ondrop` dùng chung hàm và chưa có phép đo
drag thật trong WebView2) · tệp .docx/.pdf/.pptx thật (cổng dùng tệp tổng hợp `.txt`; bộ đọc tệp là của
trang Giáo án, không đổi) · kích thước chữ 125 % · nhãn nút khi đang nhập một tệp rất lớn (không có trạng thái
"đang nhập" vì bước nhập tệp chạy trong tiến trình chính — đo được là nút vẫn bấm được trong lúc nhập).
