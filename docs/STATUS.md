# Trạng thái dự án

Bàn giao mới nhất nằm ngay trong file này (3 mục gần nhất). Các bàn giao cũ được lưu ở
`docs/handoff/status/` — mỗi ngày một file, nối thêm vào cuối file của ngày đó khi cần.
Quy ước: sau mỗi việc, chèn bàn giao mới ngay dưới tiêu đề "Bàn giao gần nhất"; nếu quá 3 mục,
chuyển mục cũ nhất vào file lưu trữ đúng ngày của nó và cập nhật mục lục.

## Mục lục bàn giao

### #431 — Đo đường chi phí mở player: 4 s là WebView2 khởi động, KHÔNG phải nạp script

**Câu hỏi.** Có nên tỉa `player.html` (48 script) để mở cửa sổ chơi nhanh hơn? Đo trước, sửa sau.

**Đo (CDP trên cửa sổ chơi thật).**
| Phần | Số đo |
| --- | --- |
| Mở cửa sổ chơi (façade → câu hỏi đầu) | **~4 000 ms** |
| Trang tự tải (`loadEventEnd`) | **338 ms** |
| Tổng thời lượng 50 tệp `.js` (cộng dồn, chồng lấn) | **1 595 ms** |
| Tổng mọi tài nguyên | 1 606 ms |

⇒ Toàn bộ việc nạp trang (kể cả 50 script) chỉ là **338 ms ≈ 8 %** thời gian mở; ~3,6 s còn lại là **khởi động
tiến trình + WebView2 + IPC + engine dựng câu hỏi đầu**. Tỉa script **không** phải đòn bẩy cho tốc độ.

**Quyết định.** Không tỉa bundle vì tốc độ. Việc tỉa vẫn nên làm, nhưng vì **ranh giới bảo mật** (player không
được mang mã quản lý) — và khi làm thì làm theo **danh sách cho phép** (chỉ script sân chơi cần), đo lại sau.
Đòn bẩy thật cho 4 s, nếu cần, là giữ tiến trình player **ấm** (mở sẵn một cửa sổ ẩn từ lúc bấm "Chuẩn bị
chơi", rồi đưa snapshot vào) — chưa làm, và chưa cần: 4 s cho một lần bấm "Chơi" là chấp nhận được.

**Đã chạy.** Phép đo thực hiện trên binary #430 (cờ bật), qua CDP của cửa sổ chơi; không đổi mã sản phẩm.

**Chưa làm.** Chưa đo lại trên máy cấu hình thấp · chưa đo phương án "tiến trình ấm" · chưa tỉa tài nguyên.

### #430 — Cổng đường sản phẩm: cờ bật ⇒ nút "Chơi" mở player cho CẢ NĂM loại trò

**Việc làm.** `ui-player-process-check` đo đường ống bằng `playerLaunch`; nó **không** chứng minh được nút
"Chơi" của giáo viên đi qua player. Cổng mới `tests/ui/ui-player-flag-check.js` bấm **đúng nút "Chơi ngay"** của
thẻ thư viện, cho cả năm loại trò, và đòi cửa sổ chơi mở ra **engine thật** của loại ấy.

1. Cổng **từ chối chạy** (exit 3, không báo đỏ sai) nếu `appInfo.playerUi !== true` hoặc thiếu
   `EDUGAME_PLAYER_DEBUG_PORT` — cổng đo một cấu hình, nên thiếu cấu hình là "không đo được", không phải "hỏng".
2. Seed năm trò theo đúng luật kiểm định (công thức của #426/#427): quiz, scenario, matching, treasure-hunt, race.
3. Với từng trò: `refreshDb()` + `navigate('library')` + chờ thẻ, rồi `click()` nút `[data-action=play][data-id=…]`.
   **Bài học đo được**: lần chạy đầu cổng báo "không thấy nút Chơi của thẻ" cả năm lần — vì danh sách thẻ vẽ từ
   `state.db` cũ; phải đọc lại kho trước khi vẽ (đúng họ lỗi #410).
4. Sau mỗi ván: `playerStop` + chờ số tiến trình về mốc ⇒ đo luôn "không để lại cửa sổ mồ côi".

**Kết quả: `ui-player-flag-check` 4/4** — *quiz=ok · scenario=ok · matching=ok · treasure-hunt=ok · race=ok*,
tiến trình về đúng **1** sau mỗi ván, và cổng dọn sạch năm trò của lượt đo.

**Đã chạy.** `check:ui-test-syntax` 0 (91 tệp) · unit **131/131** · cổng mới **4/4** trên binary #429 với
`EDUGAME_PLAYER_UI=1`.

**Chưa làm.** Chưa chạy cổng này trong một **phiên dạy dài** (nhiều vòng vào/ra, mở bài học nhiều chặng) · cờ
vẫn mặc định TẮT nên máy giáo viên chưa thấy đường mới · chưa tỉa tài nguyên player (vẫn 48 script, mở 4 035 ms)
· trình chiếu/LAN trong player chưa có backend.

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
