# Trạng thái dự án

Bàn giao mới nhất nằm ngay trong file này (3 mục gần nhất). Các bàn giao cũ được lưu ở
`docs/handoff/status/` — mỗi ngày một file, nối thêm vào cuối file của ngày đó khi cần.
Quy ước: sau mỗi việc, chèn bàn giao mới ngay dưới tiêu đề "Bàn giao gần nhất"; nếu quá 3 mục,
chuyển mục cũ nhất vào file lưu trữ đúng ngày của nó và cập nhật mục lục.

## Mục lục bàn giao
### 2026-12-01 — #399b Ba phép đo còn thiếu của thông báo chuyển chặng: theme tối, chặng cuối, chế độ tự động

- **Theme tối:** khung "Chuyển chặng" được mở trên theme tối rồi đo bằng bộ đo dùng chung
  (`tests/ui/lib/dark-surface.js` — vẽ màu ra canvas, không đoán): **0 nền sáng, 0 chỗ chữ dưới 4,5:1**.
  Đo màu thì mở khung bằng chính hàm của app (cùng markup với đường thật) — phép đo ở đây là phép đo MÀU,
  đường đi đã đo ở #399.
- **Chặng cuối:** phép đo đầu tiên của tôi SAI và tự nó cho thấy tại sao — nó mở lại chặng cuối (đã xong)
  rồi đóng ngay, và không thấy khung nào, vì **chơi lại đặt chặng về "đang chơi"** nên lúc đóng nó là
  "gián đoạn", không phải "hoàn thành". Muốn đo nhánh chặng cuối thì phải **chơi hết chặng ấy thật**.
  Nay `ui-lesson-autorun-full` chơi lại chặng 5 tới hết (vòng tự chơi được tách thành `AUTO_STEP` để
  dùng lại, cộng một cờ `__egCloseResult` để đóng màn kết quả — màn kết quả của chặng cuối không có nút
  "tiếp" nào nên vòng cũ bấm "lưu kết quả" mãi): khung ghi **"🎉 Hoàn thành Chặng 5: Đường đua củng cố"**,
  nút **"Xong ✓"**, **không** mời "Sang Chặng", có câu "Đây là chặng cuối của bài học", bấm ⇒ khung đóng.
- **Chế độ "Chạy cả bài":** mỗi vòng của vòng tự chơi đọc số lớp phủ `.lesson-info-backdrop`; kết quả
  **0 trong suốt 5 chặng** — đúng thiết kế #399 (khung chờ bấm sẽ mâu thuẫn và chặn chính bước tự chuyển).
- **Cổng:** `ui-lesson-games-check` **47 → 48/48** (thêm #399b theme tối); `ui-lesson-autorun-full` nay
  đo thêm hai điều trên (in ra "khung … KHÔNG hiện lần nào trong chế độ tự động" và dòng chặng cuối).
- **Một lỗi của chính phép đo, đã sửa:** `ui-lesson-games-check` chạy **hai lượt trong một phiên** lần này
  đỏ hai phép đo hình (`elementFromPoint` trượt) vì lớp phủ của lượt trước còn sót; trên phiên mới chạy
  hai lượt liền đều **48/48**.
- **Kiểm lại:** `tsc` sạch · unit **127/127** · `npm run check` sạch · `verify:css` **66/66** ·
  `ui-lesson-games-check` **48/48** (hai lượt liền) · `ui-dark-surface-check` **35/35** ·
  `ui-page-trail-check` **38/38** · `ui-lesson-page-check` **23/23** · `ui-results-rename-check` **10/10** ·
  `ui-lesson-autorun-full` **5/5 chặng** + chặng cuối "Xong ✓" (0 bài tạm).
- **Chưa kiểm:** thông báo ở **1920** và cửa sổ hẹp ≤600px; bấm "Xong ✓" ở chặng cuối trên một bài học
  **một chặng** (đường đi có).
- **Việc nên làm tiếp:** đo khung ở 1920/≤600px, rồi tới việc **phát hành v0.5.8** (5 chỗ tăng version +
  2 gateway + worker + tag + trang release — trang release vẫn chờ `GH_TOKEN` có `contents: write`).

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
