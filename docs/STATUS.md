# Trạng thái dự án

Bàn giao mới nhất nằm ngay trong file này (3 mục gần nhất). Các bàn giao cũ được lưu ở
`docs/handoff/status/` — mỗi ngày một file, nối thêm vào cuối file của ngày đó khi cần.
Quy ước: sau mỗi việc, chèn bàn giao mới ngay dưới tiêu đề "Bàn giao gần nhất"; nếu quá 3 mục,
chuyển mục cũ nhất vào file lưu trữ đúng ngày của nó và cập nhật mục lục.

## Mục lục bàn giao

### #426 — Công thức fixture cho 3 engine còn lại (đo được, chưa đưa vào cổng)

**Việc làm.** Thử mở `matching` / `treasure-hunt` / `race` trong player bằng fixture tự dựng, để nối phép đo
"5 engine chơi được bằng player". Đã gỡ khỏi cổng thay vì để nó xanh giả, nhưng thu được **công thức đúng** cho
lần sau — ba lần bị `saveGame`/player từ chối, mỗi lần một luật thật:

1. `library-ops.ts::saveGame` đòi **`questions` là mảng ở MỌI template** (`!Array.isArray(game.questions)` ⇒
   "Dữ liệu trò chơi không hợp lệ"). Fixture matching/treasure/race phải có `questions: []`.
2. `treasure-hunt` cần **≥ 2 chặng** ("Hành trình cần ít nhất 2 chặng") **và mỗi chặng có `id` riêng**
   ("Mỗi chặng cần có ID riêng") — id là trường bắt buộc của fixture, không phải do app sinh.
3. `race` cần **`trackLength` số nguyên 3–100** và **`laps` số nguyên 1–50** — thiếu thì lần lượt báo
   "Chiều dài đường đua phải là số nguyên từ 3 đến 100 ô" và "Số vòng đua phải là số nguyên từ 1 đến 50".

**Phát hiện thứ hai, quan trọng hơn cho bộ cổng.** `ui-player-process-check` **có trạng thái**: trên một tiến
trình app đã chạy vài lượt đo hỏng, cổng chỉ còn **6/12** (ván thứ hai bị từ chối vì một player cũ còn sống,
kết quả không ghi, …). Trên app **vừa khởi động** với hồ sơ cổng sạch: **12/12**. ⇒ Cổng này phải chạy trên
tiến trình mới (đã có phép dọn `playerStop` ở đầu cổng, nhưng dọn không cứu được một app đang giữ state của
lượt trước).

**Chưa làm.** Chưa đưa ba engine vào cổng (cần fixture theo công thức trên, tốt nhất sinh từ chính trình soạn
thảo để không lệch khi luật kiểm định đổi) · **cờ `EDUGAME_PLAYER_UI` vẫn chưa có**: nút "Chơi" của sản phẩm
vẫn đi đường cũ, kênh `player:launch` mới chỉ được cổng gọi.

**Đã chạy.** Không đổi mã sản phẩm. `ui-player-process-check` **12/12** trên app khởi động mới (xác nhận lại
sau khi gỡ khối fixture).

### #425 — Ba kênh façade cho cửa sổ chơi + đo thời gian mở player

**Việc làm.** Mở đường sản phẩm tới player (façade `desktop.call`), và đo chi phí mở cửa sổ chơi — hạng mục
"rủi ro cần theo dõi" số 2 của `docs/PLAN_SLINT_PLAYER_SPLIT.md`.

1. `src/renderer/core/desktop-facade-schema.ts` — ba lời gọi mới nhóm `app`:
   `playerLaunch` (`player:launch`, 1 đối số), `playerStatus` (`player:status`), `playerStop` (`player:stop`).
   Hợp đồng **112 → 115 lời gọi**; `tests/unit/desktop-facade.test.ts` cập nhật số đếm kèm lý do (đúng luật
   "số đếm là nguồn sự thật, sửa kèm lý do").
2. `src-tauri/src/api.rs` — ba kênh vào `INVOKE_CHANNELS`, ba nhánh `dispatch`, và **ba lệnh mỏng**
   `player_launch`/`player_status`/`player_stop` (thân thật ở `player.rs`) + ba dòng trong bảng
   `hand_written()`. Lý do đặt lệnh ở `api.rs`: `tests/unit/tauri-contract.test.ts` đòi **đúng một hàm
   `pub fn` cho mỗi kênh** trong `api.rs`; `player.rs` giữ vòng đời tiến trình, `api.rs` giữ hợp đồng.
   `lib.rs` đăng ký `api::player_*` (không đăng ký trùng).
3. `tests/ui/ui-player-process-check.js` — mở player bằng **`desktop.call('playerLaunch', …)`** (đường mà nút
   "Chơi" sẽ dùng) thay vì lệnh Tauri trần, và thêm phép đo **thời gian mở**: từ lời gọi façade tới khi
   `.modal` của engine xuất hiện, ngưỡng 6 s.

**Đo được: mở cửa sổ chơi mất 4 111 ms** (WebView2 khởi động + nạp 48 script + engine dựng câu hỏi đầu). Đây là
con số phải theo dõi khi tỉa tài nguyên; 4 s là chấp nhận được cho một lần bấm "Chơi", nhưng không được tăng.

**Đã chạy.** `tsc` sạch · unit **130/130** (sau khi sửa số đếm hợp đồng và bảng `hand_written`) ·
`check` sạch · `verify:css` **66/66** · `check:renderer-globals` 0 · `check:ui-test-syntax` 0 ·
`npm run build` + `build:tauri` + `cargo tauri build` OK · trên binary mới: `ui-player-process-check` **12/12**.

**Chưa làm.** **Nút "Chơi" của sản phẩm vẫn chưa gọi kênh mới** (kênh đã có, đường UI chưa đổi — cần quyết
cờ bật/tắt để còn đường quay lại) · `matching`/`treasure-hunt`/`race` **chưa đo trong player**: ba bộ dữ liệu
thử tự dựng đều bị `saveGame` từ chối ("Dữ liệu trò chơi không hợp lệ") vì luật kiểm định của mỗi template
đòi nhiều trường hơn bản tối thiểu — cần fixture sinh từ chính trình soạn thảo, không phải tự đoán hình dạng ·
chưa tỉa tài nguyên.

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
