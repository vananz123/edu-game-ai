# Trạng thái dự án

Bàn giao mới nhất nằm ngay trong file này (3 mục gần nhất). Các bàn giao cũ được lưu ở
`docs/handoff/status/` — mỗi ngày một file, nối thêm vào cuối file của ngày đó khi cần.
Quy ước: sau mỗi việc, chèn bàn giao mới ngay dưới tiêu đề "Bàn giao gần nhất"; nếu quá 3 mục,
chuyển mục cũ nhất vào file lưu trữ đúng ngày của nó và cập nhật mục lục.

## Mục lục bàn giao

### #423 — S1: tiến trình player tách khỏi cửa sổ chính (cùng binary, chế độ `--player`)

**Việc làm.** Nhát cắt S1 của `docs/PLAN_SLINT_PLAYER_SPLIT.md`: dựng **ranh giới tiến trình** trước khi đụng
tới Slint. Ứng dụng chính mở ra **một** tiến trình, không tạo WebView nào cho việc chơi; `player_launch` mở
**một** tiến trình thứ hai ở chế độ `--player`, chỉ nạp `player.html`, nhận snapshot đã xác thực, và trả kết quả
về cho ứng dụng chính ghi.

1. `src-tauri/src/player.rs` (mới) — hai nửa của một tiến trình:
   - **Ứng dụng chính**: `player_launch(gameId)` đọc trò chơi từ thư viện, `validate_snapshot` (đủ dữ liệu theo
     từng template; thiếu thì báo ngay, không mở cửa sổ rỗng), mở tiến trình con, gửi `{"type":"open",…}` qua
     **stdin của tiến trình con**, rồi đọc stdout từng dòng (`ready` / `result` / `error`). `result` được ghi
     bằng **đúng kênh đang dùng** `library:save-session` — ứng dụng chính là nơi DUY NHẤT chạm SQLite.
     Kèm `player_status`, `player_stop`, và luật **một ván** (ván thứ hai bị từ chối kèm lý do).
   - **Player**: `player_bootstrap` (đọc đúng một dòng snapshot, chặn tối đa 5 s), `player_finish` (gửi
     `result` rồi `exit(0)`), `player_abort` (đóng không lưu).
2. `src-tauri/src/lib.rs` — `run()` đọc chế độ từ dòng lệnh **trước khi dựng bất cứ thứ gì**;
   `run_main(context)` giữ nguyên chuỗi cũ + 3 lệnh player; `run_player(context)` là vỏ riêng: **không**
   `library::install`, **không** SQLite, **không** AI, **không** `invoke_channel`, chỉ 3 lệnh. Cửa sổ `player`
   tạo trong `setup` (không khai trong `tauri.conf.json`); cửa sổ `main` do config dựng bị đóng ngay.
3. `src-tauri/capabilities/player.json` (mới) — cửa sổ chơi chỉ `core:default`; **không** `dialog:`, **không**
   `fs:` (`tauri-contract.test.ts` vẫn xanh).
4. `src/player.html` + `src/renderer/player/player-app.ts` (mới) — trang của player: tiêu đề, số câu, danh sách
   câu (S1 **chưa** phải sân chơi cuối), nút "Kết thúc và gửi kết quả" gửi đúng payload
   `resultSessionPayload` rồi để Rust thoát. Không `desktop.call`, không `library:*`, không sidebar. Toàn bộ
   tệp nằm trong một IIFE (tsconfig biên dịch không theo module ⇒ tên toàn cục sẽ đụng renderer).
5. `package.json` + `scripts/build-tauri-frontend.js` — `player.html` được chép vào `dist-tauri`.
   `player_launch` chỉ đặt cổng gỡ lỗi riêng cho tiến trình con khi có `EDUGAME_PLAYER_DEBUG_PORT` (bản phát
   hành không mở cổng nào).

**Cổng mới `tests/ui/ui-player-process-check.js` — 11/11 trên binary mới:** mở app ⇒ **1** tiến trình ·
`player_launch` ⇒ **đúng 1** tiến trình thứ hai có `--player` trong dòng lệnh · cửa sổ chơi hiện **đúng tiêu đề
+ 2 câu** của trò vừa gửi · cửa sổ chơi **không** có sidebar/trang thư viện · ván thứ hai **bị từ chối** ("Một
ván chơi đang mở…") · bấm "Kết thúc" ⇒ tiến trình **thoát hẳn** và **app chính** ghi đúng **1** phiên
(`total=2`, `durationSeconds=4`) · app chính vẫn sống sau đó · **kill player giữa ván** ⇒ tiến trình biến mất,
`player_status.running=false`, **không** có phiên rác · cổng tự dọn phiên + trò chơi của lượt đo.

**Đã chạy.** `tsc` sạch · unit **130/130** · `check` sạch · `verify:css` **66/66** · `check:renderer-globals` 0 ·
`check:ui-test-syntax` 0 (89 tệp) · `npm run build` + `build:tauri` + `cargo tauri build` OK · trên binary mới:
`ui-player-process-check` **11/11**, `ui-lesson-games-check` **77/77**, `ui-page-trail-check` **45/45**.

**Chưa làm (S1.2+).** Player **chưa chạy năm engine thật** — sân chơi trong `player.html` mới là khung đọc
snapshot (danh sách câu), điểm luôn 0; chưa có nút "Chơi" trong sản phẩm (façade `desktop.call` chưa mở kênh
`player:launch`); player **vẫn là cùng một `.exe`** nên bộ tài nguyên chứa cả mã quản lý (chưa tỉa); chưa đo
thời gian mở cửa sổ chơi; chưa xử lý fullscreen/âm thanh/mất focus; IPC là **stdio của tiến trình con**, không
phải named pipe như kế hoạch (lý do ghi trong DECISIONS #423).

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
