# Trạng thái dự án

Bàn giao mới nhất nằm ngay trong file này (3 mục gần nhất). Các bàn giao cũ được lưu ở
`docs/handoff/status/` — mỗi ngày một file, nối thêm vào cuối file của ngày đó khi cần.
Quy ước: sau mỗi việc, chèn bàn giao mới ngay dưới tiêu đề "Bàn giao gần nhất"; nếu quá 3 mục,
chuyển mục cũ nhất vào file lưu trữ đúng ngày của nó và cập nhật mục lục.

## Mục lục bàn giao
### 2026-12-01 — #388 "Chạy cả bài": bật một nút thì đi một mạch từ chặng 1 đến chặng cuối

- **Yêu cầu:** thêm cơ chế giao diện ở đầu bài học cho phép tự chạy từ chặng 1 đến chặng cuối (việc
  #385 cố ý KHÔNG có), và rà lại giao diện trang Bài học trò chơi.
- **Quyết định:** đây là chế độ **do giáo viên bật**, mặc định TẮT — "không tự chuyển chặng" của #385
  vẫn là hành vi mặc định, còn đi một mạch là một lựa chọn có tên trên màn hình, không phải một bất ngờ.
- **Thanh "Chạy cả bài"** ngay dưới phần mô tả: nút "▶ Chạy cả bài", một câu nói ĐÚNG việc nút làm, và
  nút "■ Dừng" chỉ hiện khi đang chạy. Câu đổi theo trạng thái: tắt → "Chạy một mạch từ chặng 1 (kể cả N
  chặng đã xong) đến chặng 5, tự sang chặng kế khi hết mỗi chặng."; bật → "Đang chạy liên tục · chặng
  2/5. Hết mỗi chặng tự sang chặng kế; bấm “Dừng” để quay lại tự chọn."
- **Hành vi:** bật ⇒ mở NGAY chặng 1 (không bắt bấm từng chặng). Hết một chặng ⇒ chờ **2,2 giây** (để
  đọc bảng điểm) rồi mở chặng kế, kèm toast "Chặng 2/5". Hết chặng cuối ⇒ tự tắt chế độ, về mục lục,
  toast "Đã chạy hết 5 chặng. Điểm từng chặng ở mục lục." **Đóng sân chơi giữa chừng ⇒ chế độ tự tắt**:
  một chế độ tự chạy còn bật sẽ tự mở trò tiếp theo giữa một tiết khác.
- **Không có bất ngờ trễ:** mỗi lần bật/tắt tăng `autoRunToken`; lượt chuyển chặng đang chờ chết nếu
  token đổi, nếu giáo viên đã bấm chặng khác, hoặc nếu trang không còn là trang bài học. Không có
  `setTimeout` mồ côi nào bấm hộ giáo viên.
- **Không đổi chiều cao:** thanh này cao **48px ở cả hai trạng thái** (nút "Dừng" hiện bằng `hidden`,
  có luật riêng cho `hidden` vì `.btn` đặt `display:inline-flex`) — đo ở 1366×768 và 1024×700, không
  tràn ngang ở cả hai.
- **Rà giao diện trang (ảnh chụp + mô hình nhìn ảnh):** thanh và danh sách chặng thẳng hàng, không cắt
  chữ; **một lỗi thật được sửa**: câu khi bật đọc "chặng 1." thiếu tổng số, vì vị trí lấy từ
  `running` (rỗng khi đang ở mục lục) — nay luôn "chặng 1/5". Ảnh:
  `tests/ui/shots/lesson-game-autorun-on-388.png`, `lesson-game-runbar-off-1366.png`,
  `lesson-game-autorun-on-1024.png`. Ghi nhận (không phải lỗi): chặng 5 bị cắt ở đáy khung nhìn vì
  trang dài hơn màn hình — cuộn được như mọi trang.
- **Cổng `ui-lesson-games-check` 27 → 31/31:** (1) bật ⇒ tự mở chặng 1, banner `on`, nút Dừng hiện;
  (2) xong một chặng ⇒ `running.stageId` là chặng **2** (không phải bấm tay) và chặng 1 "Đã hoàn thành";
  (3) hết chặng **cuối** ⇒ tắt chế độ, không mở vòng lại chặng 1; (4) đóng sân chơi ⇒ tự tắt, "Dừng" trả
  lại mục lục. **Canary đã chứng minh cổng biết đỏ:** bỏ lời gọi lập lịch trong `lessonStageFinished`
  ⇒ **30/31**, đỏ đúng phép đo "tự sang chặng kế"; dựng lại thì 31/31.
- **Sửa thêm một lỗi của chính cổng:** phép "dọn dẹp" đòi danh sách bài học RỖNG, nhưng máy này có một
  bài học THẬT của chủ dự án (`di-tim-le-song-viktor-emil-frankL`) ⇒ cổng đỏ oan và có nguy cơ xoá dữ
  liệu thật. Nay nó chỉ đòi **bài kiểm thử của mình** biến mất (đếm theo mã), và vẫn in tổng số bài học
  trên máy để người đọc thấy nó không xoá nhầm gì.
- **Kiểm lại:** `tsc` sạch · unit **125/125** · `npm run check` sạch · `verify:css` **66/66** ·
  `check:renderer-globals` 0 hàm thiếu (1295 hàm / 10 414 chỗ gọi) · `cargo tauri build` OK (installer
  **16 476 628 B**) · `ui-lesson-games-check` **31/31** · `ui-dark-surface-check` **35/35 / 16 bề mặt** ·
  `ui-page-trail-check` **38/38**.
- **Chưa kiểm:** chạy trọn một bài học 5 chặng bằng tay trong tiết thật (cổng chỉ chơi hết chặng 1 rồi
  đo bước tự chuyển; ba trò ghép cặp/kho báu/đường đua không được chơi hết trong cổng); bật chế độ rồi
  đóng app giữa chừng (chế độ không được lưu xuống đĩa, nên lần mở sau luôn TẮT — đúng ý, nhưng chưa đo).
- **Việc nên làm tiếp:** chạy thử cả bài ở 1366 và ở máy chiếu; nếu giáo viên muốn "chạy tiếp từ chặng
  đang dở" thay vì luôn từ chặng 1 thì đó là một lựa chọn thứ hai đáng bàn (hiện chỉ có một nút, một
  nghĩa).

### 2026-12-01 — #387 "Đã hết lượt" từng là câu trả lời cho MỌI 429, và trang AI không nói trước còn mấy lượt

- **Báo cáo của chủ dự án:** "cứ báo không tạo được vì đã dùng hết lượt tạo AI của tháng, tuy nhiên tôi
  đã kết nối tới API KEY khác vẫn không được". Đọc mã và ĐỌC DỮ LIỆU THẬT (Supabase service role):
  tài khoản đang đăng nhập (`xathiennghiep@gmail.com`) chỉ dùng **5/10 lượt** của kỳ `19/11 – 02/12`,
  và `ai_usage_log` **không có dòng nào** sau `26/11` ⇒ lần bấm hôm nay không tới được bước sinh nội
  dung. Vậy câu "hết lượt" là câu SAI, và nó có hai nguồn:
  1. **Rust gộp mọi 429 thành "hết lượt của tháng"** (`src-tauri/src/cloud.rs`). Giới hạn tần suất của
     Cloudflare/tường lửa, hay hạn mức của nhà cung cấp mô hình, cũng là 429 — và người dùng đọc được
     một câu khiến họ đi **đổi API key** (việc duy nhất chắc chắn không chữa được lỗi, vì hạn mức là của
     TÀI KHOẢN, không phải của khoá).
  2. **Lượt là của tài khoản theo KỲ 14 NGÀY** (`PERIOD_LIMITS = { free: 10, plus: 500 }`,
     `usagePeriod().key` là ngày bắt đầu kỳ), không phải của khoá `GEMINI_API_KEY`. Đổi khoá của mô hình
     không thêm một lượt nào — và không có chỗ nào trên giao diện nói điều đó.
- **Sửa ở Rust:** 429 **có** `usage` ⇒ hết lượt (giữ câu của máy chủ, vì gói trả phí bị trừ bằng
  credits); 429 **không** có `usage` ⇒ mã mới `rate_limited` với câu "Máy chủ AI đang tạm giới hạn số
  lần gọi. Đợi vài phút rồi thử lại." Thiếu câu của máy chủ thì TỰ ghép từ chính con số nó gửi
  (`quota_message_from_usage`): "Đã dùng 10/10 lượt… Lượt tính theo TÀI KHOẢN; đổi khoá API của mô
  hình không thêm lượt, và kỳ mới tự mở lại." Không đọc được số thì không in số (không có "0/NaN").
- **Sửa ở giao diện:** (a) câu "còn bao nhiêu" trong trình soạn/wizard, khi hết lượt, nói thêm đúng điều
  hay bị hiểu sai về tài khoản vs khoá API; (b) thẻ "Gói của bạn" thêm một dòng luôn hiện: "Lượt tính
  theo TÀI KHOẢN này, không theo khoá API của mô hình: đổi khoá không thêm lượt. Hết lượt thì kỳ sau tự
  mở lại (19/11 – 02/12)"; (c) **trang "Bài học trò chơi" hiện hạn mức ngay cạnh nút AI** — "Còn 5/10
  lượt tạo bài học bằng AI (kỳ 19/11 – 02/12)" — và **khoá nút khi máy chủ đã nói hết**, kèm lý do
  trong `title`, thay vì để giáo viên bấm rồi mới biết.
- **Cửa đo mới cho cổng:** `lessonGameQuotaSnapshot()` là hàm duy nhất đọc hạn mức cho trang bài học.
  Lần đầu cổng thử `desktop.call = …` và **thất bại im lặng** — `desktop` là `const` trong một script
  toàn cục nên không gán đè được; phát hiện bằng một phép đo nhỏ trả `stubInstalled: false`. Nay cổng
  thay chính hàm đó.
- **Cổng `ui-lesson-games-check` 25 → 27/27:** (1) máy chủ báo 5/10 ⇒ dòng hiện "Còn 5/10 lượt … (kỳ
  19/11 – 02/12)", nút bấm được; (2) máy chủ báo 10/10 ⇒ nút khoá, câu nói lượt tính theo tài khoản và
  kỳ tự mở lại. Canary của phép đo hạn mức: trước khi có cửa đo, cả hai phép đỏ với dòng rỗng.
- **Hai lỗi phụ bắt được trong lượt này:**
  1. Chú thích có dấu **backtick** trong khối `String.raw` của cổng ⇒ `check-ui-test-syntax` đỏ ngay
     ("template literal của evaluate() bị đóng sớm") — luật cũ, vi phạm lần thứ ba.
  2. `ui-dark-surface-check` **19/35 → 33/35 → 35/35 / 16 bề mặt**: cổng lần này đi được tới bước wizard
     đã phân tích nên lần đầu ĐO `.wizard-tree` / `pre.wizard-tree-text` — tấm sáng **đã chấp nhận**
     theo #181 (lật nền sẽ loang lổ). Bộ đo nay bỏ qua đúng họ phần tử đó (vẫn đo tương phản chữ bên
     trong) và ghi lý do ngay trong mã.
- **Kiểm lại:** `tsc` sạch · unit **125/125** · `cargo test` **204/204** · `verify:css` **66/66** ·
  `check:embedded` khớp · `npm run check` sạch · `cargo tauri build` OK · `ui-lesson-games-check`
  **27/27** · `ui-dark-surface-check` **35/35 (16 bề mặt)** · `ui-account-check` **21/21** ·
  `ui-account-guest-check` **17/17**.
- **Không sửa (và nói rõ):** `ui-billing-check` **0/2** với `state=missing` — thẻ "Gói Pro" chỉ có
  trong panel của người đã đăng nhập, mà cổng chạy bằng khách; đây là bề mặt chưa đo được, không phải
  hồi quy của lượt này.
- **Việc nên làm tiếp:** chủ dự án chạy lại bản mới và bấm "✨ Tạo bằng AI" — nếu vẫn hỏng thì câu trên
  màn hình sẽ nói ĐÚNG loại lỗi (hết lượt kèm 10/10 + kỳ, hay giới hạn tần suất); kỳ `19/11 – 02/12`
  cũng tự mở lại 10 lượt từ 03/12.

### 2026-11-30 — #386c Đo model THẬT: lời khuyên chung bị bỏ qua, chỉ định từng chặng thì mô hình theo

- **Việc đã làm:** gọi thật `POST /v1/generate` với `kind: 'lesson'` qua gateway đang chạy
  (`scripts/probe-live-lesson.mjs`, mới): tạo **tài khoản tổng hợp** bằng admin API (email đã xác nhận),
  lấy access token bằng password grant, gọi gateway, rồi **xoá tài khoản** trong `finally` — đo mà không
  để lại rác và không đụng lượt của giáo viên thật. Script cũng chạy payload đó qua `gameLessonFromAi` +
  `validateGameLesson` và lưu lại **`tests/fixtures/lesson-ai-live.json`** (payload model + bài học đã
  dựng).
- **Kết quả lần 1 (prompt cũ):** 200 sau 5,9 s, `provider=gemini-3.5-flash-lite`, usage `1/10` gói free;
  bộ đọc phía máy chủ **chấp nhận** payload; 3 chặng / 7 câu; **cả 3 chặng đều `quiz`** dù prompt có câu
  "dùng ít nhất hai loại trò khác nhau" ⇒ **lời khuyên chung bị bỏ qua**.
- **Sửa prompt lần 1:** thêm câu đòi ít nhất hai loại trò ⇒ đo lại **vẫn toàn `quiz`**. Một lời khuyên
  trừu tượng không phải một chỉ dẫn.
- **Sửa prompt lần 2 (chốt):** `lessonPrompt` gán **đích danh** loại trò cho từng chặng
  (`chặng 1 "quiz", chặng 2 "matching", chặng 3 "scenario", …`, xoay vòng 5 loại) ⇒ đo thật: **quiz +
  matching**, lần sau **quiz + matching + scenario**. Đây là lý do prompt sinh danh sách thay vì nói
  "hãy đa dạng".
- **Một phát hiện phụ:** mô hình có lúc trả **2 chặng** khi xin 3 (nó tự bỏ một chặng vì không đủ dữ kiện).
  Bộ đọc chấp nhận (`≥2` chặng), và câu báo trong app đọc đúng số chặng thật ("AI đã soạn 2 chặng"),
  không hứa số đã xin.
- **Fixture thật thay cho niềm tin:** `tests/unit/game-lesson-from-ai-live.test.ts` (mới) đọc fixture
  và kiểm 4 điều — bài học qua `validateGameLesson` với 0 lỗi; dựng lại từ **payload** model trả ra cùng
  số chặng/loại trò; mỗi chặng có ≥2 mục chơi được; đáp án đúng luôn nằm trong phương án của câu đó.
  Cổng UI thay `cloudGenerateLesson` bằng payload dựng sẵn nên **không** chứng minh được điều này.
- **Hai lỗi tự bắt khi viết fixture:** (1) test đọc fixture bằng đường dẫn `dist/tests/fixtures` — thư
  mục đó không tồn tại vì fixture không được chép vào `dist`, phải đi ba cấp lên gốc repo; (2) test
  "dựng lại" ban đầu đưa `fixture.lesson` (đã là `GameLesson`) vào `gameLessonFromAi` ⇒ đúng câu "ít hơn
  2 chặng dùng được", vì đó là **sai đầu vào**, không phải lỗi mapper; nay fixture giữ cả `payload`.
- **Kiểm lại:** `tsc` sạch · unit **124 → 125/125** · `npm run check` sạch · `verify:css` **66/66** ·
  `check:embedded` khớp (6 228,9 KiB) · `smoke:gateway` **4/4** (0.5.7) · worker đã triển khai lại với
  prompt mới (upload 200, 817 175 B) · ba lần gọi thật đều 200 và đều qua bộ kiểm.
- **Chưa kiểm:** chất lượng câu hỏi do giáo viên chấm trong tiết thật; một lần chạy từ **app đã đăng
  nhập** (đường Rust → gateway) — script đo trực tiếp gateway, không qua DPAPI của app.
- **Việc nên làm tiếp:** chạy thử trọn đường trong app bằng một tài khoản thật (bấm "✨ Tạo bằng AI"),
  rồi tới trình soạn câu hỏi theo **từng câu** của một chặng.
