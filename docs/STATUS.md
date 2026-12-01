# Trạng thái dự án

Bàn giao mới nhất nằm ngay trong file này (3 mục gần nhất). Các bàn giao cũ được lưu ở
`docs/handoff/status/` — mỗi ngày một file, nối thêm vào cuối file của ngày đó khi cần.
Quy ước: sau mỗi việc, chèn bàn giao mới ngay dưới tiêu đề "Bàn giao gần nhất"; nếu quá 3 mục,
chuyển mục cũ nhất vào file lưu trữ đúng ngày của nó và cập nhật mục lục.

## Mục lục bàn giao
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

### 2026-11-30 — #385 "Bài học trò chơi": giáo án → nhiều chặng, mỗi chặng một trò có sẵn

- **Yêu cầu:** `docs/archive/specs/update_new.txt` — mục sidebar riêng, AI/thiết kế chia giáo án thành
  nhiều chặng dùng **chỉ** các trò đang có, mục lục điều hướng, **không khoá chặng**, **không tự
  chuyển chặng**, nội dung ≠ tiến trình, offline-first, không engine mới.
- **Đã có sẵn và tái dùng (khảo sát §2):** 5 template trò (`quiz`, `scenario`, `matching`,
  `treasure-hunt`, `race`) + một cửa vào duy nhất `playGame(game)`; thư viện SQLite qua cầu V8 nhúng
  (`library-ops`/`project-ops` + `template.js` + `embedded.rs::is_known_sql`); façade 112 lời gọi
  (trước #385: 107); `confirmAction`/`askText` (#380/#381); result screen một cửa
  (`wireResultSession`).
- **Thiết kế chốt:** mỗi chặng mang một `EducationalGame` ĐẦY ĐỦ (`stage.game`) ⇒ "chạy chặng" chỉ là
  `playGame(stage.game)`, không có đường chơi thứ hai và không có schema game mới. Nội dung bài học ở
  bảng `game_lessons`, tiến trình ở `game_lesson_progress` (FK CASCADE) ⇒ chơi xong một chặng không
  thể sửa nội dung.
- **Bộ thiết kế offline (`game-engine/game-lesson-design.ts`):** bóc **cloze từ chính câu văn của
  giáo án** (không "viết ra" kiến thức mới — ràng buộc "bảo toàn tính chính xác của tài liệu"), ghép
  cặp thuật ngữ ↔ câu gốc, kho báu, điền từ, đường đua; 2–5 chặng tuỳ lượng câu bóc được, không chia
  máy móc theo số tiêu đề. Đếm thuật ngữ bằng **cửa sổ trượt** (regex tham lam chỉ ra 1 thuật ngữ cho
  cả giáo án) và bỏ cụm con của cụm đã chọn (nếu không "chất diệp" thành đáp án thứ hai).
- **Lớp điều phối (`renderer/features/lesson-games/controller.ts`):** mở/ghi tiến trình/tạo từ giáo án
  đã lưu hoặc chữ dán; `lessonStageFinished` được gọi từ **một chỗ duy nhất** trong
  `wireResultSession` (các trò không biết gì về bài học); đóng sân chơi giữa chừng ⇒ "Đã gián đoạn";
  **không hàm nào kiểm tra chặng trước**.
- **Năm lỗi tự bắt trong lúc đo (cả năm đều do cổng hoặc ảnh chụp bắt):**
  1. `PROGRESS_SELECT_ALL_SQL` đọc `data_json` mà quên cột `lesson_id` ⇒ khoá tiến trình là chuỗi rỗng,
     thẻ luôn "0/x đã xong".
  2. Danh sách tự nạp lại mỗi lần rỗng ⇒ vòng lặp vô hạn "Đang tải…" (thêm cờ `loaded`).
  3. Nút "Mở bài học" **không được nối sự kiện** (`wirePage` chỉ nối `[data-action]`) ⇒ bấm không làm
     gì; mục lục 0 hàng.
  4. `lessonGamePinProgress` chỉ gán `open.progress` SAU `await` ⇒ mục lục vẽ lại vẫn nói "Đang chơi".
  5. Hai câu SQL mới viết nhiều dòng nên phép so **nguyên văn** của `is_known_sql` trượt ⇒
     `SQL không thuộc nhóm thư viện`; nay so theo TỪ như `known_write`.
- **Một lỗi cũ được sửa nhân tiện (từ #380, đã đỏ từ đó):** `wireEditorPage` gắn listener "đánh dấu bẩn"
  lên `#pageContent` — khung sống lâu hơn trang — nên cú nhấp **mở** trình soạn vẫn đang lan xuống khi
  listener vừa gắn ⇒ mở trò ra là "có thay đổi chưa lưu", bấm quay lại bị hỏi hộp thoại native.
  `ui-page-trail-check` **34/38 → 38/38**.
- **Cổng mới `tests/ui/ui-lesson-games-check.js` — 14/14:** mục sidebar riêng; trạng thái trống; tạo
  từ nội dung dán ra **5 chặng**; mọi chặng "Chưa bắt đầu" và **không chặng nào disabled**; bấm **chặng
  CUỐI** khi chưa chơi chặng nào ⇒ mở đúng sân chơi; đóng giữa chừng ⇒ "Đã gián đoạn" + "Tiếp tục";
  chơi hết một chặng ⇒ "Đã hoàn thành"; **không tự chuyển chặng**; mở lại từ danh sách ⇒ tiến trình
  còn nguyên (1/5); thẻ đếm "1/5 đã xong"; xoá đi qua `confirmAction`; dọn sạch kho sau khi đo.
  **Đã chứng minh cổng biết đỏ:** cấy luật "chặng trước chưa xong thì không cho chạy" ⇒ cổng đỏ đúng
  phép đo "bấm chặng cuối".
- **Unit `tests/unit/game-lesson.test.ts` — 8 nhóm:** chuẩn hoá (sắp lại `order`, cấp mã chặng sau khi
  sắp), luật kiểm (trùng mã chặng, thiếu cặp, lệch `gameType`, đáp án không nằm trong phương án), tiến
  trình không sửa nội dung, đề xuất chặng kế (không khoá), tóm tắt, bộ thiết kế **không bịa** (mọi đáp
  án đúng phải có trong tài liệu nguồn) và tất định, giáo án quá ngắn, đổi loại trò. Bộ unit
  **121 → 122**.
- **Kiểm lại:** `tsc` sạch · unit **122/122** · `npm run check` sạch · `verify:css` **66/66** ·
  `check:renderer-globals` 0 hàm thiếu (1264 hàm / 10149 chỗ gọi) · `check:embedded` **6 228,9 KiB** ·
  `cargo tauri build` OK · `ui-lesson-games-check` **14/14** · `ui-dark-surface-check` **31/31** ·
  `ui-answer-mode-check` **219/219** · `ui-page-trail-check` **38/38** · `ui-motion-check` **19/19** ·
  `ui-fill-blank-boxes-check` **15/15** · `ui-answer-reveal-check` **13/13** · `ui-confirm-cancel-check`
  **8/8** (façade 107 → **112** lời gọi, cập nhật `desktop-facade.test.ts`).
- **#385b — trình soạn bài học (yêu cầu §9).** Nút "✎ Sửa bài học" trên mục lục mở một form sửa
  **trên bản nháp**: tên/mô tả/môn/lớp/mục tiêu chung, và từng chặng (tên, mục tiêu, giai đoạn, thời
  lượng, **đổi loại trò chơi**, "vì sao chọn trò này"), thêm chặng, xoá chặng, đổi thứ tự ↑↓. "Huỷ"
  trả lại nguyên trạng (đo được: tên + số chặng không đổi); "Lưu" chạy `validateGameLesson` **trước**
  và **không ghi gì** nếu còn lỗi, hiện danh sách câu lỗi ngay trên form. Đổi loại trò dùng
  `convertStageGameType` nên nội dung cũ **không** được giữ lại: chặng ghép cặp rỗng bị chặn với câu
  "Chặng 1 (ghép cặp) cần ít nhất 2 cặp".
- **Ba lỗi nữa do cổng bắt trong lượt này:** (1) mở một bài học khi đang có bản nháp sửa của bài khác
  thì trang mở thẳng vào form cũ ⇒ `lessonGameOpen` nay xoá bản nháp; (2) sau khi lưu, danh sách chỉ
  được *đánh dấu* cần đọc lại — một lượt đọc cũ kết thúc sau đó ghi đè bằng kết quả rỗng và cờ
  `loaded` khoá luôn ⇒ nay **đọc lại ngay** sau khi lưu; (3) cổng dọn dẹp theo tiền tố tên, nên một
  bài do ảnh chụp tay tạo ra làm phép đếm nút sai ⇒ cổng dọn cả ba tiền tố và kiểm **đúng thẻ của nó**.
- **Hàng nút Lưu/Huỷ dính đáy** (`position: sticky`): bài 5 chặng dài hơn một màn hình, ảnh chụp cho
  thấy nút nằm dưới đáy khung.
- **Cổng `ui-lesson-games-check` lên 20/20** (thêm 6 phép đo của trình soạn, gồm cả nhánh **bị chặn
  khi lưu** và "Huỷ không lưu"). Ảnh: `tests/ui/shots/lesson-games-editor-385.png`.
- **#385c — "Tiếp tục" quay lại ĐÚNG câu đã dừng.** Khi đóng sân chơi giữa chừng, tiến trình lưu thêm
  một ảnh chụp `resume: {gameIndex, answers}` (nằm trong **tiến trình**, không phải nội dung bài học);
  bấm "Tiếp tục" thì `lessonGameStartStage` đặt lại `state.gameAnswers` + `state.gameIndex` rồi vẽ lại
  câu, và bảng điểm được vẽ lại từ chính số đáp án đó — không có đường tính điểm thứ hai. Chỉ áp cho
  trò dạng danh sách câu hỏi (`quiz`/`scenario`); ghép cặp/kho báu/đường đua chơi lại từ đầu vì một
  ảnh chụp nửa vời của ba trò đó sẽ khiến giáo viên tưởng đã quay lại đúng chỗ. Cổng lên **22/22**
  (2 phép đo mới: ảnh chụp khớp câu + số đáp án; sau khi "Tiếp tục" vẫn đúng câu và đúng sổ).
- **Chưa làm (và nói rõ):** **AI sinh cấu trúc bài học** — bộ thiết kế hiện chạy offline và bóc câu từ
  tài liệu, chưa gọi model; chưa có **trình soạn bài học** để sửa tên/mục tiêu/đổi loại trò/thêm-xoá-sắp
  chặng trong UI (luật `validateGameLesson` + `convertStageGameType` đã có và đã kiểm); chưa có
  **phiên chơi được lưu** để "Tiếp tục" khôi phục đúng câu đang dở (hiện chặng chơi lại từ đầu); chưa
  đo LAN/trình chiếu của một chặng.
