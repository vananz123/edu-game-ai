# Trạng thái dự án

Bàn giao mới nhất nằm ngay trong file này (3 mục gần nhất). Các bàn giao cũ được lưu ở
`docs/handoff/status/` — mỗi ngày một file, nối thêm vào cuối file của ngày đó khi cần.
Quy ước: sau mỗi việc, chèn bàn giao mới ngay dưới tiêu đề "Bàn giao gần nhất"; nếu quá 3 mục,
chuyển mục cũ nhất vào file lưu trữ đúng ngày của nó và cập nhật mục lục.

## Mục lục bàn giao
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
