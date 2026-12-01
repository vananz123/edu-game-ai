# Trạng thái dự án

Bàn giao mới nhất nằm ngay trong file này (3 mục gần nhất). Các bàn giao cũ được lưu ở
`docs/handoff/status/` — mỗi ngày một file, nối thêm vào cuối file của ngày đó khi cần.
Quy ước: sau mỗi việc, chèn bàn giao mới ngay dưới tiêu đề "Bàn giao gần nhất"; nếu quá 3 mục,
chuyển mục cũ nhất vào file lưu trữ đúng ngày của nó và cập nhật mục lục.

## Mục lục bàn giao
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
