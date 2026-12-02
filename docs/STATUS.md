# Trạng thái dự án

Bàn giao mới nhất nằm ngay trong file này (3 mục gần nhất). Các bàn giao cũ được lưu ở
`docs/handoff/status/` — mỗi ngày một file, nối thêm vào cuối file của ngày đó khi cần.
Quy ước: sau mỗi việc, chèn bàn giao mới ngay dưới tiêu đề "Bàn giao gần nhất"; nếu quá 3 mục,
chuyển mục cũ nhất vào file lưu trữ đúng ngày của nó và cập nhật mục lục.

## Mục lục bàn giao
### 2026-12-01 — #399 Thông báo chuyển chặng sau khi xong một chặng (mẫu `docs/archive/nextc.png`)

- **Yêu cầu:** mẫu `docs/archive/nextc.png` — khung "Hoàn thành Chặng N: …", một dòng nói đã làm được
  gì, hai nút: **sang chặng sau** (nút chính) và **về trang chủ** (nút phụ).
- **Đã làm:** đóng màn kết quả của một chặng **đã xong** ⇒ hiện khung **"🎉 Hoàn thành Chặng N: …"** với
  **"N câu đã xong · P/M điểm"**, dòng **"Tiếp theo: Chặng N+1 · …"** (chặng cuối thì nói "Đây là chặng
  cuối của bài học."), và hai nút **"Sang Chặng N+1 →"** (mở đúng chặng kế) + **"🏠 Về mục lục"**. Chặng
  cuối thì nút chính đổi thành **"Xong ✓"**.
- **Chỗ đặt:** `lessonStageInterrupted()` — hàm này chạy khi sân chơi đóng (mọi trò đều đi qua đây), và nó
  chỉ báo thông báo khi chặng đã **hoàn thành**; chặng chưa xong vẫn được đánh dấu "gián đoạn" như trước.
  Nhờ vậy không trò nào phải biết về bài học, và không có đường báo thứ hai (cùng lý do #385 chọn
  `wireResultSession` làm nơi duy nhất báo "chặng đã xong").
- **Không hiện khi đang "Chạy cả bài":** ở chế độ ấy việc chuyển chặng **tự xảy ra sau 2,2 giây**, nên một
  khung chờ bấm sẽ mâu thuẫn với chính chế độ đó (và chặn luôn bước tự chuyển). Đọc `autoRun` TRƯỚC khi
  `lessonStageInterrupted` tắt nó — đọc sau thì giá trị luôn là `false`.
- **Hai nút gắn một lần trên `body`** (`lessonCompleteBindOnce`): khung được tạo lại mỗi lần, gắn listener
  theo khung thì mỗi lần tạo là một lần gắn thừa.
- **Ảnh chụp bắt hai lỗi chữ:** (a) tiêu đề khung "🎉 Hoàn thành chương" **lặp lại** câu của thân khung
  ("🎉 Hoàn thành Chặng 1: …") — nay tiêu đề là **"Chuyển chặng"**; (b) dòng "Tiếp theo: …" là dòng **nhạt
  nhất** trong khung dù nó là thông tin để đọc — nay dùng màu chữ chính.
- **Cổng `ui-lesson-games-check` 46 → 47/47:** đóng màn kết quả ⇒ khung hiện **đúng một** lớp phủ, tiêu đề
  có "Hoàn thành Chặng 1" + **tên chặng**, nút chính "Sang Chặng 2 →", có nút về mục lục, **chữ ≥16px**
  (19px), **nút ≥34px** (39px), khung **nằm trong cửa sổ**, lớp phủ phủ kín ngang; bấm nút chính ⇒ khung
  biến mất và `running.stageId === stage-02`.
- **Kiểm lại:** `tsc` sạch · unit **127/127** · `npm run check` sạch · `verify:css` **66/66** ·
  `check:renderer-globals` 0 hàm thiếu (1351 hàm / 10 919 chỗ gọi) · `cargo tauri build` OK ·
  `ui-lesson-games-check` **47/47** · `ui-dark-surface-check` **35/35** · `ui-page-trail-check` **38/38** ·
  `ui-lesson-page-check` **23/23** · `ui-lesson-autorun-full` **5/5 chặng** (không bị thông báo chặn).
- **Chưa kiểm:** thông báo ở theme tối (cổng tương phản chưa đi qua khung này); chặng cuối ("Xong ✓") —
  đường đi có, chưa đo; thông báo khi chặng vừa chơi **xong một phần** (không hiện — đúng thiết kế, chưa
  có phép đo riêng).
- **Việc nên làm tiếp:** đo nhánh **chặng cuối** ("Xong ✓", không có "Sang Chặng") và đo khung này trong
  theme tối; sau đó là "ở chế độ Chạy cả bài thì KHÔNG hiện" bằng một phép đo riêng.

### 2026-12-01 — #398 Màn hình bắt đầu bài học theo mẫu `docs/archive/231221.png` (thẻ chặng + ba nút)

- **Yêu cầu:** mẫu giao diện bắt đầu bài học (ảnh `docs/archive/231221.png`): một hàng **thẻ chặng** — dải
  màu "CHẶNG N", hình, tên chặng, một dòng nội dung, nút riêng từng thẻ — và **ba nút dưới cùng**
  "▶ Bắt đầu / 📖 Hướng dẫn / 🏆 Tổng kết".
- **Đã làm (`lesson-game` page):** mục lục dạng danh sách nay là **lưới thẻ** (`repeat(auto-fit,
  minmax(232px,1fr))`): dải **màu theo LOẠI TRÒ** (Đấu trường `#3d4bc9`, Ghép cặp `#17795e`, Tình huống
  `#c2410c`, Kho báu `#6d28d9`, Đường đua `#9a6a00` — màu đủ tối để chữ trắng đạt tương phản), hình theo
  loại trò, tên chặng, "N câu · M phút", mục tiêu 🎯, **trạng thái + điểm của lượt gần nhất**, và một nút
  nói VIỆC sẽ làm: **"⚔️ Vào đấu trường" / "🧩 Ghép cặp" / "🗝️ Giải mã kho báu" / "🏁 Vào đường đua" /
  "🎭 Vào tình huống"** (đã xong ⇒ "↻ Chơi lại", đang dở ⇒ "▶ Tiếp tục").
- **Ba nút dưới cùng (thật, không phải trang trí):**
  - **▶ Bắt đầu** — vào chặng **đầu tiên chưa xong** (nhãn đổi thành "▶ Chơi tiếp" khi đã có chặng xong,
    "▶ Chơi lại từ đầu" khi xong hết), kèm câu "Chặng kế tiếp: … · k/N chặng đã xong";
  - **📖 Hướng dẫn** — khung đọc giải thích cách bài học vận hành (không khoá thứ tự, "Chạy cả bài", tiến
    trình/tiếp tục đúng câu, sửa nội dung, chơi lại);
  - **🏆 Tổng kết** — bảng từng chặng: trò, trạng thái, **điểm lượt gần nhất**, kèm tổng điểm của các chặng
    đã có điểm và câu nhắc "điểm là của lượt gần nhất, không phải tổng nhiều lượt".
- **Hai khung đọc dùng chung một đường:** `lessonInfoOpen()` xoá mọi `.lesson-info-backdrop` cũ trước khi
  mở khung mới (bài học #389: mỗi lớp phủ là một tấm chắn toàn trang; chồng hai cái là chặn hết cú nhấp mà
  console không báo gì), đóng bằng nút, **Escape** hoặc bấm ra ngoài.
- **Ảnh chụp bắt một lỗi thật:** nút trong thẻ **so le** vì thẻ chỉ cao theo nội dung — nay nút nằm ở
  **đáy thẻ** (`margin-top:auto`) nên mọi nút trong một hàng lưới thẳng nhau (đo được: 4 nút hàng đầu cùng
  đáy 480px ở 1366; ở 1024 lưới 3+2 nên hàng hai đáy 738px).
- **Cổng `ui-lesson-games-check` 45 → 46/46**, phép đo mới đo bằng HÌNH và bằng TRẠNG THÁI: 5 thẻ, **≥3 dải
  màu khác nhau** (đo `backgroundColor` thật), dải cao 29px, **nút thẳng đáy** trong một hàng, không tràn
  ngang; "Hướng dẫn" mở có chữ "Chạy cả bài" + "Tiến trình" rồi đóng ⇒ **0 lớp phủ**; "Tổng kết" có **đúng
  5 dòng** và dòng đầu "Chưa bắt đầu"; "▶ Bắt đầu" ⇒ mở **chặng 1** (`running.stageId === stage-01`) và
  đóng sân chơi lại được. Một phép đo cũ được sửa cho đúng nghĩa mới: nút chặng không còn chữ "Bắt đầu"
  chung, nên điều kiện nay là "có nhãn riêng và không phải Chơi lại/Tiếp tục".
- **Kiểm lại:** `tsc` sạch · unit **127/127** · `npm run check` sạch · `verify:css` **66/66** ·
  `check:renderer-globals` 0 hàm thiếu (1349 hàm / 10 891 chỗ gọi) · `check:embedded` khớp ·
  `cargo tauri build` OK (installer **16 506 037 B**) · `ui-lesson-games-check` **46/46** ·
  `ui-dark-surface-check` **35/35** · `ui-page-trail-check` **38/38** · `ui-lesson-page-check` **23/23** ·
  `ui-results-rename-check` **10/10** · `ui-item-assets-editor-check` **157/157** ·
  `ui-editor-cloud-check` **15/15** · `ui-lesson-autorun-full` **5/5 chặng** (0 bài tạm).
- **Chưa kiểm:** thẻ chặng ở cửa sổ ≤600px và ở 1920 (đã đo 1366/1024); "▶ Bắt đầu" khi **đã có chặng
  xong** (nhãn "Chơi tiếp" — logic có, chưa đo riêng); bảng Tổng kết khi có điểm thật từ nhiều chặng.
- **Việc nên làm tiếp:** dùng **hình minh họa của câu hỏi đầu tiên** trong chặng làm hình thẻ (mẫu thiết
  kế có một hình riêng cho mỗi chặng, hiện ta dùng emoji theo loại trò), rồi đo "Bắt đầu" khi đã có chặng
  xong.

### 2026-12-01 — #397c Nội dung sửa trong trình soạn trò chơi phải ĐI TỚI HỌC SINH (đo tới màn hình chơi)

- **Vì sao thêm:** #397 đã chứng minh nội dung sửa trong trình soạn xuống **đĩa**. Nhưng "xuống đĩa" không
  bằng "học sinh thấy": một chặng có thể lưu đúng mà vẫn chạy bằng bản cũ (cache trong `state`, hay chặng
  đang chạy bằng `running.game` đã chụp trước đó). Phép đo mới đi hết đường: **sửa → Lưu → chạy → trả lời**.
- **Phép đo (#397c trong `ui-lesson-games-check`):** mở "✎ Sửa trò này" cho chặng kho báu, đổi **ba đáp án**
  thành `ĐÁP ÁN A/B/C #397`, đổi **đáp án đúng sang phương án B**, "Lưu vào chặng" → "Lưu bài học" →
  **chạy chính chặng đó**. Kết quả đo được: đĩa có `["ĐÁP ÁN A #397","ĐÁP ÁN B #397","ĐÁP ÁN C #397"]`,
  đáp án đúng trên đĩa là **b**, câu đố mới **hiện trên màn hình chơi**, nút đáp án đúng ghi
  **"B ĐÁP ÁN B #397"**, và bấm vào thì **điểm 0 → 120**, bản ghi kết quả nói câu này **đúng**.
- **"Tính đúng" đo bằng TRẠNG THÁI, không bằng chữ:** đọc `state.treasurePlay.earned` (phải tăng) và
  `results[…] .correct === true`. Chữ "Đúng" trên màn hình có thể đến từ chỗ khác — một phép đo bằng chữ
  là phép đo có thể xanh oan.
- **Một bài học lặp lại:** đừng viết backtick trong khối `String.raw` của `tests/ui/*.js` — chú thích
  `` `earned` `` đóng sớm template literal và `check-ui-test-syntax` bắt được ngay (lần thứ ba trong
  chuỗi việc này).
- **Kiểm lại:** `tsc` sạch · unit **127/127** · `npm run check` sạch · `verify:css` **66/66** ·
  `ui-lesson-games-check` **44 → 45/45** (hai lượt liền trong một phiên) · `ui-page-trail-check` **38/38** ·
  `ui-dark-surface-check` **35/35** · `ui-item-assets-editor-check` **157/157** ·
  `ui-editor-cloud-check` **15/15** · `ui-lesson-page-check` **23/23** ·
  `ui-results-rename-check` **10/10** · `ui-lesson-autorun-full` **5/5 chặng** (dọn dẹp: 0 bài tạm).
- **Chưa kiểm:** đổi **loại trò** của chặng ngay trong trình soạn rồi chạy (đường đi có, chưa đo); sửa câu
  trong trình soạn cho chặng **đường đua**; chặng **ghép cặp** sửa bằng trình soạn rồi chạy (đo bằng ô cặp
  ghép nội tuyến #395 thì đã có).
- **Việc nên làm tiếp:** phép đo "đổi loại trò của chặng trong trình soạn → chạy → đúng loại trò mới";
  sau đó cân nhắc **gộp hai bộ ô nhập nội tuyến (#394/#395) thành lối tắt** trên cùng một nguồn dữ liệu,
  để chỉ còn một chuẩn nội dung.
