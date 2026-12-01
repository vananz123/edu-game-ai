# Trạng thái dự án

Bàn giao mới nhất nằm ngay trong file này (3 mục gần nhất). Các bàn giao cũ được lưu ở
`docs/handoff/status/` — mỗi ngày một file, nối thêm vào cuối file của ngày đó khi cần.
Quy ước: sau mỗi việc, chèn bàn giao mới ngay dưới tiêu đề "Bàn giao gần nhất"; nếu quá 3 mục,
chuyển mục cũ nhất vào file lưu trữ đúng ngày của nó và cập nhật mục lục.

## Mục lục bàn giao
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

### 2026-12-01 — #392 Ghép nhiều trò chơi CÓ SẴN trong Thư viện thành một bài học theo chặng

- **Yêu cầu:** "thêm tính năng cho phép ghép nhiều trò chơi có sẵn thành 1 bài học cũng theo chặng".
- **Lối vào:** nút **"🖇 Ghép từ trò có sẵn"** ở hàng LUÔN THẤY của khung tạo bài học (cạnh "Tạo từ giáo
  án này", "✨ Tạo bằng AI") — cổng đo bằng **hình** (hộp 141×29, trong khung nhìn, `elementFromPoint`
  trả về chính nó), không chỉ "phần tử có được chèn".
- **Bảng chọn:** danh sách trò trong Thư viện (chỉ trò có `template` dùng được), mỗi dòng có ô chọn, số
  thứ tự chặng, tên, và "loại trò · số mục". Danh sách cuộn trong 260px (24 trò trên máy này), chân
  bảng có "N trò đã chọn" + "Tạo bài học (N chặng)"; nút chỉ mở khi đã chọn ≥2.
- **Thứ tự bấm = thứ tự chặng.** Thứ tự nằm trong `lessonGamesState.composeOrder` (state), **không đọc
  từ DOM**: bản đầu đánh số theo thứ tự DOM nên chọn "trò thứ hai rồi trò thứ nhất" vẫn ra chặng 1 là
  trò thứ nhất — cổng bắt được đúng chữ "thứ tự: 2,1".
- **Mỗi chặng mang một BẢN SAO của trò** (`src/game-engine/game-lesson-compose.ts`), không phải tham
  chiếu tới `games.id`: xoá/sửa trò trong Thư viện sau đó không làm chết hay đổi chặng của bài học
  đang dạy. Mã trò trong bài học đổi thành `lesson-stage-N` để `playGame()` không nhầm với trò gốc.
  Loại trò lấy từ `template` của chính trò (`treasure` → `treasure-hunt`); template lạ ⇒ **loại chặng**,
  và nếu còn dưới 2 chặng thì cả bài học hỏng kèm câu "đã bỏ: <tên trò>".
- **Ghi chú tự động:** mỗi chặng có `reason` = "Lấy từ Thư viện: <tên trò>." và `description` tương tự
  — giáo viên nhìn mục lục biết ngay chặng nào là trò có sẵn. Thời lượng ước lượng theo số mục (5–25
  phút), tổng thời lượng cộng đúng. Trần 12 chặng (luật kiểm của bài học).
- **Hai lỗi tự bắt trong lúc làm:**
  1. Đánh số chặng theo DOM (xem trên) — sửa bằng state.
  2. `render()` sau MỖI lần tick ô chọn làm rơi chính ô vừa bấm (lần chọn thứ hai mất im lặng). Nay cập
     nhật **tại chỗ** (số thứ tự, câu đếm, nút) — đúng luật #377 "cập nhật tại chỗ, đừng vẽ lại".
- **Unit `tests/unit/game-lesson-compose.test.ts` (mới, 5 nhóm):** thứ tự + qua `validateGameLesson`;
  chặng là **bản sao** (sửa trò gốc không đổi chặng, mã trò `lesson-stage-1`); template lạ bị loại;
  dưới 2 chặng ⇒ hỏng và nói rõ trò nào bị bỏ; quá 15 trò ⇒ cắt ở 12. Bộ unit **125 → 126**.
- **Cổng `ui-lesson-games-check` 33 → 37/37:** (a) nút ghép thấy được + bấm trúng; (b) đánh số theo thứ
  tự bấm và nút nói đúng số chặng; (c) ghép xong ⇒ đúng số chặng, ĐÚNG thứ tự chọn, đúng loại trò, mã
  trò `lesson-stage-N`, `reason` nói "Lấy từ Thư viện"; (d) bài ghép được dọn sạch và **Thư viện không
  bị đụng** (24 trò trước/sau). Phép đo (b) đã **đỏ thật** ở bản đánh số theo DOM ⇒ cố định chỗ sửa.
- **Rà giao diện bằng ảnh chụp** (`tests/ui/shots/lesson-compose-392.png`): bảng chọn 357px, danh sách
  cuộn 260px, 24 dòng, chân bảng "2 trò đã chọn · Tạo bài học (2 chặng)", không tràn ngang ở 1366.
- **Kiểm lại:** `tsc` sạch · unit **126/126** · `npm run check` sạch · `verify:css` **66/66** ·
  `check:renderer-globals` 0 hàm thiếu (1303 hàm / 10 502 chỗ gọi) · `check:embedded` khớp ·
  `cargo tauri build` OK · `ui-lesson-games-check` **37/37**.
- **Chưa kiểm:** ghép từ trò chơi của giáo án khác (bản sao có placeholder ảnh/âm thanh hay không — chỉ
  đo với trò đang có trên máy này); ghép hơn 12 trò qua giao diện (unit đã đo phần cắt).
- **Việc nên làm tiếp:** cho phép chọn trò NGAY trong trình soạn bài học ("+ thêm chặng từ Thư viện")
  để bổ sung một trò vào bài đã có; sau đó là trình soạn câu hỏi theo từng câu.
