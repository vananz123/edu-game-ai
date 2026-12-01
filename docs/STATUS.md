# Trạng thái dự án

Bàn giao mới nhất nằm ngay trong file này (3 mục gần nhất). Các bàn giao cũ được lưu ở
`docs/handoff/status/` — mỗi ngày một file, nối thêm vào cuối file của ngày đó khi cần.
Quy ước: sau mỗi việc, chèn bàn giao mới ngay dưới tiêu đề "Bàn giao gần nhất"; nếu quá 3 mục,
chuyển mục cũ nhất vào file lưu trữ đúng ngày của nó và cập nhật mục lục.

## Mục lục bàn giao
### 2026-12-01 — #389 Chạy trọn 5 chặng bằng tay máy, và ba lỗi thật lộ ra dọc đường

- **Việc đã làm:** viết một bộ tự chơi (`tests/ui/ui-lesson-autorun-full.js`) chơi **trọn** một bài học
  5 chặng bằng chế độ "Chạy cả bài" trên bản dựng thật: tạo bài học từ chữ dán (bộ thiết kế cho ra
  `quiz + matching + treasure-hunt + quiz(điền từ) + race`), bật chế độ, tự trả lời từng loại trò, và
  dọn sạch bài học của chính nó. **Kết quả: cả 5 chặng "Đã hoàn thành", chế độ tự tắt ở chặng cuối,
  `autoRun=false`, banner `off`** — phần chưa kiểm của #388 nay đã kiểm.
- **Ba lỗi thật do phép đo này tìm ra:**
  1. **Mở bài học KHÁC không xoá `running` của bài trước** ⇒ chặng của bài MỚI không được ghi dấu, và
     tệ hơn: mã trò mỗi chặng chỉ là `lesson-stage-N` nên **hai bài khác nhau có mã trùng** ⇒ một dấu
     có thể rơi sang bài cũ. Nay `lessonGameOpen` xoá `running` + `autoRun` khi mở bài khác, và
     `lessonStageFinished` kiểm thêm: chặng đang chạy phải thật sự mang đúng trò đó, không thì không
     ghi gì (một dấu sai bài học tệ hơn một dấu thiếu).
  2. **`askText()` để lại tấm nền phủ toàn trang khi hộp trước chưa đóng** ⇒ đo được **150 tấm
     `ask-text-backdrop` xếp chồng** trong một phiên; tấm cuối nuốt mọi cú bấm của trang. Đây là lỗi
     người dùng thật (mở "✎ Đổi tên người chơi" hai lần là hỏng cả trang), không phải lỗi của cổng.
     Nay `askText` dọn mọi tấm nền cũ trước khi mở hộp mới. Cổng `ui-results-rename-check` có thêm
     phép đo: mở hai lần ⇒ **1** tấm nền, đóng ⇒ **0** (**9 → 10/10**).
  3. **Cổng tự đỏ oan vì trạng thái sót của lần đo trước:** một sân chơi/hộp thoại còn mở phủ lên
     trang làm phép "bấm trúng" đọc ra tấm nền khác. Nay cổng `ui-lesson-games-check` tự đóng sân chơi
     và hộp thoại còn sót ở đầu lượt đo, và **nói ra** khi phải làm vậy.
- **Cổng `ui-lesson-games-check` 31 → 33/33:** thêm (a) mở bài học KHÁC ⇒ `running`/`autoRun` bị xoá,
  (b) bài học TẠM của phép đo đó đã bị xoá. Phép đo dùng bài tạm của riêng nó để không làm bẩn tiến
  trình bài kiểm thử chính (đã từng làm: chặng "Đã hoàn thành" bị đổi thành "Đã gián đoạn").
- **Bộ tự chơi học được gì (ghi lại để lần sau không đo lại):** `state.treasurePlay` không có
  `stageIndex` (câu hỏi ở `game.treasureHunt.stages[i].question`); màn "hành trình" của kho báu chỉ đi
  tiếp bằng `#journeyGoNextBtn`/`#confirmStoryModalBtn` (nút trên bản đồ là `div`, bấm không có gì);
  đường đua dùng `state.racePlay.currentQ` + `#drawQuestionBtn` + `#raceContinueBtn`; câu điền từ cần
  `#textAnswerInput` + `#textAnswerBtn`; thẻ ghép cặp đã ghép mang lớp **`matched`** (không phải
  `is-matched`). Ba lần đầu bộ tự chơi đứng im ở đúng ba chỗ này — mỗi lần là một giả định sai của
  chính nó, không phải lỗi của app.
- **Kiểm lại:** `tsc` sạch · unit **125/125** · `npm run check` sạch · `verify:css` **66/66** ·
  `check:renderer-globals` 0 hàm thiếu · `cargo tauri build` OK · `ui-lesson-games-check` **33/33** ·
  `ui-results-rename-check` **10/10** · `ui-lesson-autorun-full` **5/5 chặng** trên binary mới.
- **Chưa kiểm:** chạy cả bài trên máy chiếu/LAN; hành vi khi bật chế độ rồi tắt app giữa chừng (không
  lưu xuống đĩa nên lần mở sau luôn TẮT — đúng ý, nhưng chưa đo).
- **Việc nên làm tiếp:** đưa `ui-lesson-autorun-full` vào bộ cổng chạy trước khi phát hành; sau đó là
  trình soạn câu hỏi theo TỪNG CÂU của một chặng (hiện chỉ sửa được ở mức chặng).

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
