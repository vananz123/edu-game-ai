# Trạng thái dự án

Bàn giao mới nhất nằm ngay trong file này (3 mục gần nhất). Các bàn giao cũ được lưu ở
`docs/handoff/status/` — mỗi ngày một file, nối thêm vào cuối file của ngày đó khi cần.
Quy ước: sau mỗi việc, chèn bàn giao mới ngay dưới tiêu đề "Bàn giao gần nhất"; nếu quá 3 mục,
chuyển mục cũ nhất vào file lưu trữ đúng ngày của nó và cập nhật mục lục.

## Mục lục bàn giao

### #424 — Player chạy SÂN CHƠI THẬT của sản phẩm (S1.2a: engine quiz trong tiến trình chơi)

**Việc làm.** S1.1 mới chứng minh đường ống; cửa sổ chơi còn là khung đọc snapshot. Nay cửa sổ chơi nạp
**chính** sân chơi của sản phẩm: `player.html` là một **tập con** của `src/index.html` (48/94 script, cùng thứ
tự, bỏ mọi `pages/`, `features/wizard/`, `features/editor/`, `account`, `settings`, `bootstrap`, `controller`,
`render`, `lesson-*`, sidebar) rồi gọi `playGame(game)` — đúng hàm mà nút "Chơi" của ứng dụng gọi. Không có
engine thứ hai, không có luật tính điểm thứ hai.

1. `src/renderer/player/player-shim.ts` (mới) — nạp TRƯỚC mọi script renderer: chặn `invoke_channel` để
   `library:save-session` đi thẳng vào `player_finish`, mọi kênh khác trả `null`. Nhờ vậy `results.ts` (đường
   của sản phẩm) chạy nguyên vẹn, và **schema phiên không có bản sao thứ hai**.
2. `src/renderer/player/player-app.ts` — viết lại: `player_bootstrap` → `playGame(snapshot.game)`; nếu sân chơi
   không mở được thì hiện khung dự phòng (đọc snapshot + nút đóng + kết quả tối thiểu), **không bao giờ trắng**.
3. `src/player.html` — `#modalRoot` + `#toastRoot`, CSS của sản phẩm, và CSS cho khung dự phòng.
4. `tests/ui/ui-player-process-check.js` — phép đo cũ ("tiêu đề + số câu") đổi thành phép đo **engine thật**:
   `#modalRoot .modal` tồn tại, **không** có `.player-fallback`, ≥2 nút đáp án, tiêu đề trong `.play-head` khớp
   trò vừa gửi; kênh kết quả vẫn là `player_finish` (cùng đường với nút kết thúc của engine).

**Cổng `ui-player-process-check` 11/11 trên binary mới** — gồm cả phép đo mới: *"cửa sổ chơi chạy SÂN CHƠI
THẬT của sản phẩm (engine quiz, không phải khung dự phòng) — modal=true · dự phòng=false · đáp án=3 ·
title khớp"*, và *"kết quả do app chính ghi — nguồn=player-engine"*.

**Đã chạy.** `tsc` sạch · `check` sạch · `verify:css` **66/66** · `check:renderer-globals` 0 ·
`check:ui-test-syntax` 0 · `npm run build` + `build:tauri` (214 tệp) + `cargo tauri build` OK · trên binary mới:
`ui-player-process-check` **11/11**, `ui-lesson-games-check` **77/77**.

**Chưa làm.** **Chưa có nút "Chơi" của sản phẩm** đi qua player (façade `desktop.call` chưa mở kênh
`player:launch`) — player vẫn chỉ mở được bằng lệnh; `matching`/`treasure-hunt`/`race` chưa đo trong player
(chúng cần `getDisplays`/âm thanh/three; shim trả `null` nên phải đo riêng) · chưa có `player:launch` trong
`desktop-contract` nên `npm run check` không kiểm hợp đồng kênh đó · trình chiếu/LAN trong player mới chỉ là
nút không có backend · chưa tỉa tài nguyên (player vẫn mang 48 script) · chưa đo thời gian mở cửa sổ chơi và
thời gian nạp engine.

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
