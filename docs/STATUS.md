# Trạng thái dự án

Bàn giao mới nhất nằm ngay trong file này (3 mục gần nhất). Các bàn giao cũ được lưu ở
`docs/handoff/status/` — mỗi ngày một file, nối thêm vào cuối file của ngày đó khi cần.
Quy ước: sau mỗi việc, chèn bàn giao mới ngay dưới tiêu đề "Bàn giao gần nhất"; nếu quá 3 mục,
chuyển mục cũ nhất vào file lưu trữ đúng ngày của nó và cập nhật mục lục.

## Mục lục bàn giao
### 2026-12-01 — #395 Sửa cặp ghép trong trình soạn; #396 bảng chọn trò mất tick khi trang vẽ lại

- **#395 — sửa CẶP GHÉP:** chặng Ghép cặp nay có trình sửa riêng (`gamePairEditView` + `pairDraftSet/
  Add/Remove/Problem` trong `src/game-engine/game-question-edit.ts`): mỗi cặp là **hai vế trên một hàng**
  (vế trái ↔ vế phải), thêm cặp, xoá cặp, và cặp thiếu chữ được **tô viền + nói rõ vế nào trống**.
  Luật: **≥2 cặp** (luật kiểm của bài học), tối đa 12 cặp, mã cặp mới không trùng mã đã có.
- **Vì sao cần:** ghép cặp là loại trò hay dùng thứ hai; trước lượt này muốn đổi một chữ phải **đổi loại
  trò** (mất hết nội dung) hoặc ghép lại bài học.
- **#396 — một lỗi thật của chính bảng chọn #392:** danh sách bài học nạp **bất đồng bộ** và vẽ lại trang
  trong lúc giáo viên đang tick, làm mọi listener gắn theo nút cũ biến mất — cổng đo được đúng hiện
  tượng: tick hai ô xong vẫn "Chưa chọn trò nào". Nay bảng chọn dùng **listener uỷ nhiệm trên
  `#pageContent`**, gắn MỘT lần (cờ trên chính phần tử), và số thứ tự/câu đếm cập nhật **tại chỗ**. Đây
  là cùng bài học #309 (một listener cho cả trang) ở một bề mặt mới.
- **Cổng `ui-lesson-games-check` 40 → 41/41:** thêm phép đo **đi trọn đường** cho cặp ghép — đổi vế trái
  cặp 1 thành "VẾ TRÁI ĐÃ SỬA #395", thêm một cặp và điền đủ hai vế, bấm **Lưu**, rồi đọc lại **từ kho**:
  4 → 5 cặp, vế trái mới và vế phải cặp mới đều có trên đĩa. Phép đo này cũng đo **hình học** của hàng
  cặp (2 ô, cùng một hàng, mỗi ô ≥150px, không tràn ngang) — cần đo ở đây vì **máy này không có trò ghép
  cặp nào trong Thư viện** để đo riêng.
- **Unit:** `tests/unit/game-question-edit.test.ts` thêm nhóm thứ 7 (cặp ghép: hai vế, ≥2 cặp, mã không
  trùng, chẩn đoán đúng vế trống, template khác trả `supported:false`). Bộ unit giữ **127/127**.
- **Kiểm lại:** `tsc` sạch · unit **127/127** · `npm run check` sạch · `verify:css` **66/66** ·
  `check:renderer-globals` 0 hàm thiếu (1337 hàm / 10 809 chỗ gọi) · `cargo tauri build` OK (installer
  **16 502 243 B**) · `ui-lesson-games-check` **41/41** · `ui-dark-surface-check` **35/35** ·
  `ui-lesson-autorun-full` **5/5 chặng** · hàng cặp đo được: 2 ô, cùng hàng, 501px mỗi ô, không tràn.
- **Chưa kiểm:** sửa câu hỏi của **kho báu / đường đua** (vẫn chưa có trình sửa — câu nói ra đã có);
  chạy một chặng vừa sửa cặp để thấy điểm tính theo cặp mới (đã gián tiếp qua luật kiểm + đọc đĩa); ô
  chữ của cặp ở cửa sổ ≤600px.
- **Việc nên làm tiếp:** trình sửa cho `treasureHunt.stages[].question` và `race.questions` (hai nơi còn
  lại), rồi một phép đo "sửa nội dung → chạy chặng → điểm đúng theo nội dung mới".

### 2026-12-01 — #394 Sửa TỪNG CÂU HỎI của một chặng (chỗ hở lớn nhất của bài học do AI soạn)

- **Vì sao:** chặng do AI soạn (hoặc lấy từ Thư viện) mang nội dung có sẵn, mà trình soạn chỉ sửa được ở
  mức CHẶNG. Muốn đổi một chữ trong một câu hỏi thì phải đổi loại trò (mất hết nội dung) hoặc ghép lại
  bài học.
- **Phạm vi CỐ Ý hẹp:** `src/game-engine/game-question-edit.ts` (mới) chỉ mở `game.questions` — tức
  Đấu trường và Tình huống. Ba trò còn lại giữ câu hỏi ở ba nơi khác nhau (`matchingGame.pairs`,
  `treasureHunt.stages[].question`, `race.questions`) và mỗi nơi có luật riêng; sửa chúng qua một ô văn
  bản chung là cách nhanh nhất để tạo dữ liệu chết lúc chạy. Chặng không thuộc phạm vi hiện đúng một câu
  NÓI RA điều đó, không im lặng bỏ trống.
- **Trình soạn:** mỗi câu là một thẻ — đề (textarea), 3 phương án (radio đáp án đúng + ô chữ + nút "−"),
  nút "＋ phương án", ô giải thích, "Xoá câu"; đầu khối có "N câu hỏi" + "＋ Thêm câu". Trường nào sai
  (đề trống, <2 phương án có chữ, đáp án trỏ vào phương án trống) được tô viền và nói rõ ngay tại câu đó
  (`questionDraftProblem`), thay vì để "Lưu" mới báo.
- **Luật giữ dữ liệu sống:** 2–4 phương án; không bỏ được phương án đang là đáp án đúng; không xoá câu
  cuối cùng của chặng; đáp án đúng chỉ nhận mã có thật trong phương án của chính câu đó.
- **Mọi thao tác trên BẢN NHÁP:** sửa chữ cập nhật TẠI CHỖ (không `render()`, giữ con trỏ); thêm/xoá câu
  hoặc phương án thì cấu trúc đổi nên vẽ lại. "Huỷ" vẫn trả lại nguyên trạng, chỉ "Lưu bài học" ghi đĩa.
- **Ba lỗi thị giác do ảnh chụp bắt (đã sửa):** (a) ô giải thích **không có viền** nên đọc như chữ trơn —
  nay là một ô thật; (b) đề canh `justify` làm chữ giãn như báo in — nay canh trái; (c) nút "＋ phương án"
  dính sát nút "−" (6px) — nay có khoảng thở 12px, hàng cách 8px.
- **Unit `tests/unit/game-question-edit.test.ts` (mới, 6 nhóm):** phạm vi (quiz/scenario mở, ba trò kia
  đóng), sửa đề/giải thích/phương án đúng đối tượng, đáp án đúng chỉ nhận mã có thật, phương án 2–4 và
  không bỏ đáp án đang đúng, thêm câu mới **hợp schema ngay** + không xoá câu cuối, và chẩn đoán
  (`questionDraftProblem`). Bộ unit **126 → 127**.
- **Cổng `ui-lesson-games-check` 39 → 40/40:** một phép đo đi TRỌN đường — mở trình soạn, đổi đề câu 1
  thành "CÂU ĐÃ SỬA #394", đổi đáp án đúng sang phương án 2, thêm một câu và điền đủ, bấm **Lưu bài học**,
  rồi đọc lại **từ KHO** (`getGameLesson`): 4 → 5 câu, đề mới có trên đĩa, đáp án đúng trên đĩa là **b**,
  câu thêm có trên đĩa. Đây là phép đo duy nhất chứng minh nội dung đã xuống đĩa, không chỉ đổi trên màn
  hình.
- **Kiểm lại:** `tsc` sạch · unit **127/127** · `npm run check` sạch · `verify:css` **66/66** ·
  `check:renderer-globals` 0 hàm thiếu (1326 hàm / 10 719 chỗ gọi) · `ui-lesson-games-check` **40/40** ·
  `ui-dark-surface-check` **35/35** · `ui-lesson-autorun-full` **5/5 chặng** · `cargo tauri build` OK.
- **Chưa kiểm:** sửa câu hỏi của chặng **ghép cặp / kho báu / đường đua** (chưa có trình sửa — câu nói ra
  đã có, tính năng thì chưa); sửa câu rồi chạy chặng đó để thấy điểm tính theo đáp án mới (đã kiểm gián
  tiếp qua `validateGameLesson` + đọc đĩa).
- **Việc nên làm tiếp:** trình sửa cho `matchingGame.pairs` (ghép cặp) — đó là loại trò thứ hai hay dùng
  nhất và hiện chỉ sửa được bằng cách đổi loại trò.

### 2026-12-01 — #393 Thêm MỘT chặng từ Thư viện ngay trong trình soạn bài học

- **Yêu cầu (bước tiếp của #392):** bổ sung một trò có sẵn vào một bài học ĐÃ CÓ, không phải ghép lại
  từ đầu.
- **Giao diện:** trong trình soạn, ngay dưới danh sách chặng có hàng **"Thêm một chặng từ Thư viện"**:
  một `<select>` (24 trò trên máy này, mỗi dòng ghi "tên — loại trò · số mục") + nút **"＋ Thêm chặng
  này"**. Đo: hàng cao 77px, select 915px + nút 129px **cùng một dòng**, không tràn ngang ở 1366. Ảnh:
  `tests/ui/shots/lesson-editor-add-from-library-393.png`.
- **Chỉ đụng BẢN NHÁP:** chặng thêm vào nằm trong `lessonGamesState.editing` (`lessonGameEditAddStageFromLibrary`),
  nên "Huỷ" trả lại nguyên trạng và chỉ "Lưu bài học" mới ghi đĩa — qua đúng `validateGameLesson` như mọi
  đường khác.
- **Cùng bộ dựng với #392:** chặng mới là một BẢN SAO (`lessonComposeStage`), mang loại trò của chính
  trò đó, `reason` = "Lấy từ Thư viện: …", và mã trò **theo VỊ TRÍ MỚI trong bài** (`lesson-stage-N`),
  không theo vị trí trong Thư viện. Chạm trần 12 chặng thì báo và không thêm.
- **Không mở hộp thoại thứ hai:** giáo viên đang đứng giữa form sửa; một lớp phủ nữa chỉ làm họ mất chỗ
  đang điền. Một select + một nút, cập nhật tại chỗ (`render()` sau khi thêm là chấp nhận được vì form
  đã đổi thật).
- **Cổng `ui-lesson-games-check` 37 → 39/39:** (a) thêm từ Thư viện ⇒ **+1 chặng**, đúng loại trò của
  trò đã chọn, mã trò `lesson-stage-N`, `reason` nói "Lấy từ Thư viện"; (b) bấm **Huỷ** ⇒ số chặng trở
  lại và **đĩa không đổi** (5,5 → 5,5 trước/sau).
- **Kiểm lại:** `tsc` sạch · unit **126/126** · `npm run check` sạch · `verify:css` **66/66** ·
  `check:renderer-globals` 0 hàm thiếu (1305 hàm / 10 538 chỗ gọi) · `cargo tauri build` OK ·
  `ui-lesson-games-check` **39/39**.
- **Chưa kiểm:** thêm 12 chặng từ Thư viện để chạm trần qua giao diện (câu báo đã viết, chưa bấm tới);
  một chặng vừa thêm rồi LƯU thì mở lại có đúng thứ tự và đếm đúng trong thẻ danh sách (đã có luồng lưu
  chung của #385b, nhưng chưa đo riêng cho ca "thêm từ Thư viện rồi lưu").
- **Việc nên làm tiếp:** đo "thêm từ Thư viện → Lưu → mở lại" thành một phép đo của cổng; sau đó là
  trình soạn câu hỏi theo TỪNG CÂU của một chặng (chỗ hở lớn nhất còn lại của bài học do AI soạn).
