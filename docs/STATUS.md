# Trạng thái dự án

Bàn giao mới nhất nằm ngay trong file này (3 mục gần nhất). Các bàn giao cũ được lưu ở
`docs/handoff/status/` — mỗi ngày một file, nối thêm vào cuối file của ngày đó khi cần.
Quy ước: sau mỗi việc, chèn bàn giao mới ngay dưới tiêu đề "Bàn giao gần nhất"; nếu quá 3 mục,
chuyển mục cũ nhất vào file lưu trữ đúng ngày của nó và cập nhật mục lục.

## Mục lục bàn giao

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
### 2026-11-26 — #384 ô chữ cho câu hỏi ĐIỀN TỪ (theo ảnh mẫu của chủ dự án)

- **Yêu cầu:** chủ dự án đưa ảnh một trò chơi khác — đáp án vẽ thành **các ô vuông rời, mỗi ô một
  chữ, nhóm theo từ** (4-3-4-6), bên dưới là ô nhập + "Kiểm tra" + "Gợi ý 0/3" + "Đáp án" — và hỏi
  "phần trả lời câu hỏi theo dạng điền từ, có thể làm tương tự thế này không".
- **Cái đã có:** app đã có hai kiểu câu trả lời chữ (`fill-in-blank`, `short-answer`) với ô nhập,
  nút "Trả lời" và nút "💡 Gợi ý" — thiếu đúng phần **hình dạng đáp án**.
- **Đã làm:** `src/renderer/shared/letter-boxes.ts` (hàm thuần) vẽ ô theo **đáp án**, nhóm theo từ;
  `quiz.ts` chèn hàng ô **chỉ cho `fill-in-blank`** và **đổ chữ theo từng lần gõ, tại chỗ**
  (`input` → `fillLetterBoxes`, không dựng lại sân khấu — đúng bài học nháy của #377). Chốt câu
  xong thì các ô **hiện đáp án đúng** (`revealLetterBoxes`, `is-revealed`), nên một câu sai vẫn dạy
  được điều đúng thay vì chỉ báo đỏ.
- **Ba quyết định, mỗi cái có số:**
  1. **Chỉ `fill-in-blank`, không `short-answer`**: hàng ô *nói ra độ dài đáp án* — với dạng "từ
     khóa" đó là một phần câu đố; với câu trả lời ngắn 5 từ thì nó vừa xấu vừa cho không đáp án.
  2. **Giới hạn 4 từ / 24 chữ**: quá mức đó (đo trên ảnh mẫu) hàng ô không còn là gợi ý mà là bức
     tường chữ.
  3. **Không thêm nút "Đáp án"** như ảnh mẫu: app đã có luật "sai thì đáp án đúng được đánh dấu",
     và một nút tự lộ đáp án giữa câu sẽ phá cách tính điểm.
- **Đếm chữ theo điểm mã** (`Array.from`), không dùng `.length`: "hợp" là 3 ô chứ không phải 4 (dấu
  là một chữ), và đáp án nhiều phương án ("a; b") vẽ theo phương án **ngắn nhất**.
- **Cổng mới `tests/ui/ui-fill-blank-boxes-check.js` — 12/12**, dựng trò trong bộ nhớ rồi đo trên
  màn chơi thật: 2 từ / 8 ô cùng cỡ, khoảng **giữa hai từ 18px > giữa hai chữ 5px**, chia ô 5+3,
  gõ "quang" ⇒ đúng 5 ô có chữ, **cùng một phần tử `.game-stage`** sau khi gõ và hàng ô **không
  đổi hình chữ nhật** (top 531,99 → 531,99; cao 39,60 → 39,60), gõ dài hơn số ô ⇒ `is-over` mà cỡ
  ô không đổi, chốt câu ⇒ ô hiện `quanghợp`, `short-answer` **không** có ô, đáp án 6 từ **không**
  có ô, 0 lỗi JS. **Đã chứng minh cổng biết đỏ:** gán `fillLetterBoxes = () => {}` ⇒ **9/12**.
- **Cổng tối bắt được một lỗi thật của #383:** bảng Ghép cặp trong trình soạn giữ nhãn "Chế độ
  luyện tập — hiển thị gợi ý, không trừ điểm" ở mực `#3f4859` của bản sáng trên `--surface-2` tối =
  **1,7:1** (#383 sửa `.correct-select span`, mà nhãn là `label`). Bề mặt này trước đây được đo *may
  rủi*, tuỳ trò nào đứng đầu thư viện — nay cổng **tự đổi mẫu sang Ghép cặp** rồi mới đo, và đặt
  lại cờ "bẩn" để không chạm hộp thoại rời trang native. `ui-dark-surface-check` **31/31** trên
  **14 bề mặt**.
- **Unit:** `tests/unit/letter-boxes.test.ts` — dấu tiếng Việt là một ô, phương án ngắn nhất, biên
  24 chữ / 4 từ, HTML đúng số ô + `aria-hidden`, và ba chỗ nối với `quiz.ts`. Bộ unit **121/121**.
- **Kiểm lại:** `npx tsc` sạch · unit **121/121** · `npm run check` sạch (81 tệp UI không lỗi cú
  pháp) · `verify:css` **66/66** · `check:renderer-globals` không hàm thiếu (1214 hàm / 9770 chỗ
  gọi) · `check:embedded` **6 217,2 KiB** · `cargo tauri build` OK · `ui-answer-mode-check`
  **219/219** · `ui-play-surface-check` **812/812** · `ui-dark-surface-check` **31/31**.
- **Đo bằng mắt:** `tests/ui/shots/fill-blank-384-typed.png` (đang gõ "quang", 5 ô có chữ, 3 ô
  rỗng) và `tests/ui/shots/fill-blank-384-revealed.png` (ô hiện đáp án) — ảnh đầu được một mô hình
  thị giác xác nhận "khớp kiểu ô của ảnh mẫu, bố cục sạch".
- **Chưa đo:** theme tối của chính hàng ô (sân chơi cố ý giữ bảng màu sáng cho trình chiếu, nên ô
  cũng sáng — đã đo computed style, chưa xem ảnh); hàng ô trên máy chiếu 1920 và trên cửa sổ thấp
  ≤600px; chưa ai gõ thật một câu điền từ trên lớp.
- **#384b — chủ dự án nhìn bản đầu: "ô chữ nhỏ quá, to thêm hình vuông như trong mẫu".** Ô cũ
  **30×40** (clamp 24–34 × 32–44, chữ 15–21px, viền 2px, bo 8px) — tỉ lệ 0,75 nên trông như ô nhập
  liệu chứ không phải ô chữ trò chơi. Ô mới **49×56px** ở 1366 (clamp 40–58 × 46–64), chữ 22–32px,
  viền 3px, bo 12px ⇒ **cao hơn dòng chữ câu hỏi** và gần vuông (tỉ lệ 1,14); khoảng giữa hai từ
  **22px** > giữa hai chữ **8px**. Ở 1024px còn **40×46**, không tràn ngang.
- **Một lỗi đo tự bắt được:** viền ô rỗng dùng `--line` chỉ **1,2:1** trên nền thẻ — ảnh chụp cho
  thấy ba ô trống gần như biến mất. Đổi sang `color-mix(in srgb, var(--text) 40%, var(--line))` ⇒
  **2,85:1**. Lần đo đầu của cổng báo **20,92:1** vì `color-mix` tính ra dạng `color(srgb …)` và
  regex số đọc thành 0..1 — đã đổi sang **tô màu ra canvas rồi đọc điểm ảnh**, nên con số không
  còn phụ thuộc cú pháp màu.
- **Cổng lên 15/15** với ba phép đo mới (cỡ ô ≥38×44 và cao ≥ rộng; viền ô rỗng ≥2,2:1; 1024px
  không tràn ngang). **Chứng minh đỏ được:** chèn style ép ô về 24×32 và viền `--line` ⇒ **12/15**.
  Hàng ô vẫn vừa sân chơi ở 1366×768: đáy `.game-stage` **697px** trên khung **700px**, không
  cuộn dọc.
- **Chưa đo:** hàng ô trên máy chiếu 1920 và trên cửa sổ thấp ≤600px; chưa ai gõ thật một câu điền
  từ trên lớp; theme tối của chính hàng ô.
- **#384c — nút "👁 Đáp án" (chủ dự án: "cho tính năng hiển thị đáp án để giống với mẫu").** Nút chỉ
  đặt ở câu điền từ có hàng ô. Bấm ⇒ các ô hiện đáp án, **ô nhập được điền sẵn rồi khoá**, nút tự
  tắt và đổi nhãn "👁 Đã hiện đáp án", mở nút "Câu tiếp theo →". **Không có đường tính điểm thứ
  hai:** nó đi đúng đường của "Bỏ qua câu này →" (`endAnswerTurn(turn, {skipped:true})`) nên sổ ghi
  **một dòng 0 điểm** với `revealedAnswer: true` — không phải dòng "sai", không đổi nhà, không quay
  lượt đội, không trừ điểm Luyện tập.
- **Ba lần đặt câu "không tính điểm", hai lần bị ảnh chụp bắt:** (1) chèn một dòng mới dưới hàng nút
  ⇒ **bị cắt ở đáy modal** và đè dòng đếm từ; (2) thay chữ dòng gợi ý đáy sân chơi (`.stage-tip`)
  ⇒ đo được `tip.bottom 673` so với `modal.bottom 665` — **cắt đúng 8px**, không đọc được; (3) đặt
  cạnh các ô nhưng `flex-basis:100%` ⇒ đáy sân chơi **697 → 737** trên khung 700. Bản chốt: chú
  thích **cùng hàng** với các ô (`nowrap`), đáy sân chơi **697 → 697**, chú thích đáy **542** so với
  modal **663** — không cắt, không thêm hàng.
- **Cổng mới `tests/ui/ui-answer-reveal-check.js` — 13/13:** nút có mặt + nhãn; trước khi bấm ô rỗng
  và dùng được; bấm ⇒ ô hiện `quanghợp` + `is-revealed`; **ô nhập = "quang hợp" và hàng thêm = 0**;
  chú thích **không bị cắt** (so đáy chú thích với đáy modal); khoá cả ba nút; nhãn tự đổi; nút đi
  tiếp hiện đúng nhãn; **sổ đúng 1 dòng, 0 điểm, `revealedAnswer: true`**; bảng điểm 0; bấm đi tiếp
  sang câu 2 (ô 3, sổ vẫn 1); `short-answer` không có nút. **Chứng minh đỏ được:** thay
  `revealTextAnswer` bằng bản chỉ tô ô ⇒ **5/12** (bảy check đỏ).
- **Kiểm lại:** `tsc` sạch · unit **121/121** · `npm run check` sạch · `verify:css` **66/66** ·
  `check:renderer-globals` 0 hàm thiếu (1215 hàm / 9794 chỗ gọi) · `ui-answer-mode-check`
  **219/219** · `ui-fill-blank-boxes-check` **15/15** · `ui-fullscreen-check` **20/20** ·
  `ui-fullscreen-answer-stable-check` **13/13**.
- **Ảnh:** `tests/ui/shots/fill-blank-384-reveal.png` (mô hình thị giác xác nhận "không còn gì bị
  cắt/đè").
- **Chưa đo:** bấm "Đáp án" bằng tay trước lớp thật; và trình chiếu ở 1920 / cửa sổ thấp.

### 2026-11-26 — #383 giao diện tối: hết "chỗ trắng", bảng màu dịu lại, chữ đọc được

- **Yêu cầu (nguyên văn):** "giao diện tối khá tệ, có nhiều chỗ bị trắng, và dùng màu không đẹp".
- **Đo trước khi sửa (1366x768, quét cả 7 trang):** **63 phần tử nền sáng** — không rải rác, mà
  thuộc đúng **bốn lớp component chưa bao giờ có bản tối**: `.btn-secondary` **16×** (nền #fff ⇒
  nút trắng giữa nền tối), `.quick-action` **6×** (mỗi tấm 18 839px², cả cột "Dự án đang làm"
  trắng), `.quick-icon`/`.quick-copy`, và `.d-badge-secondary` của daisyUI.
- **Quét tiếp ra ba họ lớn hơn nữa:** `.wizard-item-*` ở bước 4 (**120 233px² mỗi thẻ**, năm
  thẻ); `.field` ở bước "Cấu hình" (**7 ô nhập trắng** + nhãn `.field label` #3f4859 = **1,87:1**,
  gần như không đọc được); trang Chỉnh sửa: `.editor-art-slots` **156 581px²** #fafbfe và ba ô chữ
  câu hỏi ở **1,32:1** (mực #263047 trên nền trong suốt ⇒ nền tối). Thêm `.correct-select span`
  ("Thời gian (giây)") 2,33:1 và `.tag` chip #f5f6fa.
- **Bảng màu tối được làm dịu (đây là phần "màu không đẹp"):** nền `#0f1220 → #0d111c` (bớt tím,
  phân tầng rõ hơn), `--panel #171b2e → #151a29`, `--line #2a3148 → #252d42`, mực `#e8eaf2 →
  #e9edf8`, phụ chú `#a0a7bc → #a6b0c7` (chữ 11–12px ở theme tối là chỗ đọc mệt nhất), bốn tầng
  `--surface-*` theo cùng thang.
- **Một bug dữ liệu lộ ra trong ảnh:** thẻ trò chơi in ra chip đúng chữ **"null"** (một bản ghi cũ
  lưu chuỗi `"null"` vào `subject`, và `value || fallback` không bắt được chuỗi khác rỗng). Thêm
  `realText()` trong `shared.ts`: bốn chữ của sự thiếu (`null`/`undefined`/`none`/`n/a`) coi là
  rỗng; áp cho môn học, lớp, bài học.
- **Hai lần tự bắt lỗi của chính mình:**
  1. `[data-theme="dark"] .field select { border-color: var(--line) }` (specificity 0,2,1) **thắng**
     `dark:border-[#334155]` của markup ⇒ `ui-dark-theme-check` đỏ ngay (`#localModelSelect` đổi
     viền). Đã bỏ `border-color` khỏi rule đó — đúng cái bẫy đã ghi sẵn trong `shell.css`.
  2. Bảng dịch màu cũ **ghim** `--muted` về bảng sáng trong `.quick-action` để giữ nó là "hòn đảo
     sáng" (#181). Khi tấm đó thành tối, chữ 12px ra `#5f6a7d` trên `#151a29` = **2,9:1**. Đã đảo
     quyết định đó, kèm lý do và số đo.
- **Cổng mới `tests/ui/ui-dark-surface-check.js` — 29/29 (sau đó 25/25 ở lần chạy thứ hai):** bật
  theme tối rồi đi qua **13 bề mặt thật** (7 trang + 5 bước wizard + trình soạn + modal tài khoản +
  hộp thoại `askText` của #381), đòi **0** phần tử nền sáng (luminance > 0,35, ≥ 800px²) và **0**
  chữ dưới **4,5:1**. Nền được **tính alpha** trộn từ `<body>` xuống — đọc thẳng `backgroundColor`
  từng báo nhầm 31 chỗ ở "Dự án của tôi" chỉ vì chip `rgba(255,255,255,.06)`. Cổng **từ chối chạy**
  nếu không bật được theme tối, và kiểm lại theme sau mỗi bề mặt.
- **Unit mới `tests/unit/real-text.test.ts`:** 4 chữ của sự thiếu + 5 giá trị thật (kể cả `0`) + ba
  chỗ dùng trong thẻ. (Nó bắt luôn lỗi **trong lời chú thích** của tôi — cùng cái bẫy #381.)
- **Sửa thêm một cổng phụ thuộc dữ liệu:** `ui-lesson-page-check` đỏ 2/21 khi kho giáo án **trống**
  (nó cần danh sách dài để đo cuộn) ⇒ nay cổng **tự tạo 14 tài liệu tổng hợp** và tự dọn; 23/23,
  chạy hai lần liên tiếp đều xanh, và `leftovers === 0`.
- **Kết quả đo:** `tsc` sạch · unit **120/120** · `npm run check` sạch · `verify:css` **66/66** ·
  `check:renderer-globals` 0 undefined (**1 207** hàm, **9 739** call site) · `check:embedded`
  **6 217,2 KiB** · `cargo tauri build` OK · `ui-dark-surface-check` **29/29** ·
  `ui-dark-theme-check` **toàn bộ qua** · `ui-account-check` **23/23** · `ui-lesson-page-check`
  **23/23** · `ui-motion-check` **19/19**.
- **Ảnh:** `tests/ui/shots/dark/*-after.png` (13 bề mặt) + `report.json`; theme **sáng** cũng chụp
  lại hai bề mặt để chắc không bị lật nhầm (`library-light-after.png`,
  `wizard-configure-light-after.png`).
- **Chưa đo:** theme tối của **sân chơi** (`.modal[data-player-theme]` — nó có bảng màu theo "thế
  giới" riêng, không thuộc theme app) và của bảng LAN/trình chiếu; chưa thử `prefers-color-scheme`
  của Windows ở chế độ "Theo hệ thống".
