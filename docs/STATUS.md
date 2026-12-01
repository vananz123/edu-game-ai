# Trạng thái dự án

Bàn giao mới nhất nằm ngay trong file này (3 mục gần nhất). Các bàn giao cũ được lưu ở
`docs/handoff/status/` — mỗi ngày một file, nối thêm vào cuối file của ngày đó khi cần.
Quy ước: sau mỗi việc, chèn bàn giao mới ngay dưới tiêu đề "Bàn giao gần nhất"; nếu quá 3 mục,
chuyển mục cũ nhất vào file lưu trữ đúng ngày của nó và cập nhật mục lục.

## Mục lục bàn giao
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

### 2026-11-30 — #386 "Tạo bài học bằng AI": model chỉ soạn CÂU HỎI, app dựng trò chơi

- **Yêu cầu:** mục còn treo của #385 — sinh cấu trúc bài học bằng model (`kind: 'lesson'`), thay vì chỉ
  có bộ thiết kế offline bóc cloze từ câu văn của giáo án.
- **Ranh giới quyết định (điều quan trọng nhất của việc này):** AI **không được quyền dựng
  `EducationalGame`**. Model trả `{title, subject, grade, description, objectives, stages[{title,
  objective, description, durationMinutes, gameType, reason, questions[{prompt, options[],
  correctIndex, explanation}]}]}`; `src/game-engine/game-lesson-from-ai.ts` biến câu hỏi đó thành đúng
  schema của 5 trò đang có rồi tự kiểm bằng `validateGameLesson` — vẫn **một** luật kiểm, **một** đường
  chơi, không schema game thứ hai.
- **Hợp đồng mới, dùng chung hai gateway:** `server/lesson-prompt.ts` (không ném, không phụ thuộc
  Express/Workers) chứa cả câu prompt lẫn bộ đọc `parseLessonPayload`. `server/index.ts` và
  `worker/index.ts` chỉ thêm hai nhánh: `kind: z.enum(['game','lesson']).default('game')` +
  `stageCount: 2..6`, và khi `kind === 'lesson'` thì gọi prompt/bộ đọc mới, trả `{lesson, provider,
  usage}`.
- **Luật kiểm ở phía máy chủ:** chặng có `gameType` ngoài danh sách trắng ⇒ **loại chặng** (không "đoán
  gần nhất"); câu hỏi thiếu phương án / `correctIndex` trỏ ra ngoài ⇒ loại; còn **dưới 2 chặng dùng
  được** ⇒ cả bài học hỏng (`not_enough_usable_stages`) và gateway `refund()` + `settle(failed)` + 502.
  Trả một "bài học một chặng" sẽ khiến giáo viên tưởng AI làm đúng yêu cầu.
- **Phía app:** `cloudGenerateLesson()` (cùng kênh, khác `kind`) → `gameLessonFromAi()` → mở thẳng **MỤC
  LỤC**, **chưa ghi gì**; muốn giữ thì "Sửa bài học" → "Lưu bài học" (đúng luồng #385b đã có, nên kết quả
  AI cũng qua `validateGameLesson` y như bài dựng offline). Hỏng ở bất kỳ bước nào ⇒ không ghi gì và câu
  báo chỉ sang cách offline ("Tạo từ nội dung dán").
- **Đáp án đúng tìm theo CHỮ, không theo chỉ số:** `correctIndex` của model đếm trên mảng gốc; app bỏ
  phương án rỗng rồi ánh xạ lại ⇒ lệch chỉ số không thể biến đáp án đúng thành đáp án sai.
- **Bốn lỗi tự bắt trong lúc làm:**
  1. `CloudRequest` có hai trường mới ⇒ test Rust dựng struct bằng tay **không biên dịch** (E0063): sửa
     cả test, và thêm test khẳng định request TRÒ CHƠI **không** gửi `kind` (gateway cũ không phải biết).
  2. `parseLessonPayload('[]')` rơi vào nhánh "thiếu chặng" chứ không phải "sai hình dạng": nay từ chối
     mảng ngay, để câu lỗi của gateway nói đúng chuyện.
  3. `tests/unit/lesson-prompt.test.ts` trùng tên với `lesson-prompts.test.ts` có sẵn khi lọc theo tên —
     không sai, nhưng phải chạy riêng để đọc đúng lỗi.
  4. **Canary đầu tiên xanh oan:** tắt mapper rồi chỉ chạy `npm run build:tauri` — script này chép từ
     `dist/src`, mà `dist/src` chỉ được `npm run build` sinh lại ⇒ binary vẫn chứa mã cũ. Canary đúng
     phải `npm run build` **rồi** `build:tauri` **rồi** `cargo tauri build`; khi đó cổng đỏ đúng phép đo
     ("0 chặng").
- **Lỗi thứ năm, do ẢNH CHỤP bắt (cổng đã xanh oan):** nút "✨ Tạo bằng AI" được đặt trong
  `<details>` **đang đóng** ("Hoặc dán thẳng nội dung bài học") ⇒ giáo viên không có đường nào tìm ra
  tính năng, trong khi cổng vẫn 24/24 vì nó **gán giá trị vào `<textarea>` ẩn rồi bấm nút bằng DOM**.
  Nay nút nằm ở hàng LUÔN THẤY cạnh "Tạo từ giáo án này", và nguồn chữ là: phần dán nếu đã có chữ, không
  thì **giáo án đang chọn** (`getLessonDocument`); không có nguồn nào thì nói thẳng cần gì và KHÔNG gọi
  máy chủ. Cổng thêm phép đo **bằng hình** (hộp ≥80×24, trong khung nhìn, không tổ tiên nào ẩn, bấm
  trúng `elementFromPoint`), và phép đo này **đã chứng minh biết đỏ**: bọc lại nút trong `<details>` đóng
  ⇒ `hiddenAncestor="details đóng"`, `onTop=false` ⇒ đỏ.
- **Cổng `ui-lesson-games-check` 22 → 25/25:** thêm hai phép đo có thay `window.cloudGenerateLesson` (vì
  đường thật cần đăng nhập + lượt + mạng): payload tốt ⇒ mục lục 2 chặng `['quiz','matching']`, **kho
  vẫn 0**; payload lỗi (hết lượt) ⇒ toast nói rõ, **không tạo bài học nào**, nút trở lại bấm được. Canary
  (mapper tắt) ⇒ **23/24**, đỏ đúng phép đo AI.
- **Unit mới:** `tests/unit/lesson-prompt.test.ts` (7 nhóm: prompt có schema/số chặng/luật không bịa,
  payload tốt, JSON hỏng, loại chặng hỏng, <2 chặng, tên + trần 6 chặng, kẹp thời lượng) và
  `tests/unit/game-lesson-from-ai.test.ts` (6 nhóm: dựng hợp lệ qua `validateGameLesson`, đáp án theo
  chữ, bỏ chặng hỏng, <2 chặng ⇒ null, đủ 5 loại trò, thời lượng). Bộ unit **122 → 124**.
- **Kiểm lại:** `tsc` sạch · unit **124/124** · `npm run check` sạch · `verify:css` **66/66** ·
  `check:renderer-globals` 0 hàm thiếu (1285 hàm / 10339 chỗ gọi) · `check:embedded` **6 228,9 KiB** ·
  `cargo test` **202/202** · `cargo tauri build` OK (installer 16 469 238 B) ·
  `ui-lesson-games-check` **24/24** · `ui-answer-reveal-check` **13/13** · `ui-fill-blank-boxes-check`
  **15/15** · `ui-dark-surface-check` **31/31**.
- **Đã triển khai:** `node scripts/deploy-worker.js` (upload 200, 816 589 B, hai secret 200) ·
  `smoke-gateway --expect-version 0.5.7` **4/4** · `POST /v1/generate` với `kind: "lesson"` không token
  ⇒ **401** (không có đường nào sinh bài học mà không đăng nhập).
- **Chưa kiểm:** một lần gọi model THẬT có token (cần tài khoản + lượt; cổng dùng payload dựng sẵn) —
  chưa ai soạn bài học bằng AI trong tiết thật, nên chất lượng câu hỏi của model chưa được đo.
- **Việc nên làm tiếp:** gọi thật một lần với `kind: 'lesson'` để đọc chất lượng câu hỏi; sau đó là
  trình soạn câu hỏi theo từng câu cho một chặng.
