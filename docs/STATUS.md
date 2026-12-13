# Trạng thái dự án

Bàn giao mới nhất nằm ngay trong file này (3 mục gần nhất). Các bàn giao cũ được lưu ở
`docs/handoff/status/` — mỗi ngày một file, nối thêm vào cuối file của ngày đó khi cần.
Quy ước: sau mỗi việc, chèn bàn giao mới ngay dưới tiêu đề "Bàn giao gần nhất"; nếu quá 3 mục,
chuyển mục cũ nhất vào file lưu trữ đúng ngày của nó và cập nhật mục lục.

## Mục lục bàn giao

### #429 — Chốt danh sách script của `player.html` bằng unit test + đo lại thời gian mở

**Việc làm.** `player.html` được dựng bằng cách nạp lại sân chơi của sản phẩm (48/94 script), nên nó là một
tệp **có thể trôi**: một lần thêm script vào `index.html` là một lần ai đó phải tự nhớ thêm/bỏ ở player. Thêm
`tests/unit/player-page.test.ts` để biến việc "nhớ" thành phép đo, và **không** phải một test trang trí:

1. `player-shim.js` phải nạp **đầu**, `player-app.js` phải nạp **cuối** — sai thứ tự thì lớp chặn không kịp
   chặn, hoặc điểm vào chạy trước khi có `#modalRoot`.
2. Mỗi script của player phải **có trong `index.html`** (trừ hai tệp của chính player) ⇒ không có script lạ
   chỉ tồn tại ở player.
3. **Thứ tự** các script chung phải trùng thứ tự trong `index.html` — renderer chia nhau một phạm vi toàn cục,
   nên thứ tự nạp là hợp đồng (cùng luật với `renderer-load-order.test.ts`).
4. **Không** script nào của giao diện quản lý: `pages/`, `features/wizard/`, `features/editor/`,
   `account/settings/ai-status/cloud-generation/setup-wizard/about-panel/page-trail/sidebar-*`, và vỏ
   (`controller`, `bootstrap`, `render`).
5. Có đúng hai gốc DOM (`#modalRoot`, `#toastRoot`), **không** `<script>` nội tuyến (CSP `script-src 'self'`
   chặn nó), và không tài nguyên ngoài gói (không CDN, không `http://`).

**Đo lại thời gian mở trên binary hiện tại: 4 035 ms** (trước #428 là 4 111 ms) — tức cờ và các thay đổi của
#427/#428 **không** làm chậm việc mở cửa sổ chơi; con số này là mốc để so khi tỉa tài nguyên.

**Đã chạy.** `tsc` sạch · unit **130 → 131/131** (suite mới) · `check` sạch · `verify:css` **66/66** ·
`ui-player-process-check` **13/13** trên binary mới, kèm phép đo thời gian **4 035 ms**.

**Chưa làm.** Chưa **tỉa** player (vẫn 48 script; test chỉ giữ cho danh sách không trôi) · chưa đo thời gian
mở sau khi tỉa · nút "Chơi" mới đo trên một trò quiz + 3 fixture, chưa qua một phiên dạy nhiều trò với cờ bật ·
trình chiếu/LAN trong player vẫn chưa có backend.

### #427/#428 — Ba engine còn lại chạy trong player + cờ `EDUGAME_PLAYER_UI` cho nút "Chơi"

**#427 — 3 engine vào cổng, fixture theo đúng luật.** `ui-player-process-check` **12 → 13/13**: thêm phép đo
"matching · treasure-hunt · race mở được tiến trình chơi". Fixture học từ chính bộ kiểm định, không đoán:
`questions: []` ở mọi template (`library-ops.ts:174`); treasure stage cần `id` + `name` +
`question.prompt` + `options[{id,text}]` + `correctOptionId`; race cần `teams[{id,name}]`, `trackLength` 3–100,
`maxRounds` 1–50, `cells: []`, và câu hỏi có `id` + `correctOptionId`. Kèm hai sửa cổng để hết **lệ thuộc thứ
tự**: cổng tự `playerStop` trước mỗi nhóm phép đo (vòng đời tiến trình), và phép đo "một cửa sổ chơi" dựng
một cặp mở MỚI thay vì tin player của phép đo trước còn sống. Cổng tự xoá cả ba trò fixture.

**#428 — cờ mở đường "Chơi" qua player, mặc định TẮT.** `player::ui_enabled()` đọc `EDUGAME_PLAYER_UI=1` lúc
khởi động; cờ đi ra renderer qua **`app:info`** (`player_ui`) — thử `shell:info` thì façade từ chối ("không có
trong hợp đồng desktop"), và đó là lý do cờ nằm ở `appInfo`. `controller.ts` nhánh `action === 'play'`: đọc cờ
**một lần** ở lần bấm đầu, cờ bật ⇒ `desktop.call('playerLaunch', game.id)`; cờ tắt hoặc lỗi ⇒ đường cũ
(`playGame`). Mặc định không có biến môi trường thì hành vi y như trước.

**Đo được (CDP trên binary mới).** `desktop.call('appInfo').playerUi === true` khi chạy với
`EDUGAME_PLAYER_UI=1`; bấm nút **"Chơi ngay"** của thẻ thư viện ⇒ `player_status.running === true` (tiến trình
chơi mở), `window.egPlayerUi === true`. Không có biến ⇒ cờ `false`, nút giữ đường cũ.

**Đã chạy.** `tsc` sạch · unit **130/130** · `check` sạch · `verify:css` **66/66** ·
`npm run build` + `build:tauri` + `cargo tauri build` OK · `ui-player-process-check` **13/13** trên binary mới
(chạy **không** bật cờ, để chắc đường mặc định không đổi).

**Chưa kiểm.** Cờ bật trên một phiên dài với nhiều trò khác nhau (mới đo 1 trò quiz + 3 trò fixture trong
cổng) · trình chiếu/LAN khi đi qua player (nút có, backend chưa nối) · thời gian mở 4 111 ms chưa đo lại sau
khi thêm cờ · chưa tỉa tài nguyên (player vẫn nạp 48 script).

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
