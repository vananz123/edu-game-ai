# Trạng thái dự án

Bàn giao mới nhất nằm ngay trong file này (3 mục gần nhất). Các bàn giao cũ được lưu ở
`docs/handoff/status/` — mỗi ngày một file, nối thêm vào cuối file của ngày đó khi cần.
Quy ước: sau mỗi việc, chèn bàn giao mới ngay dưới tiêu đề "Bàn giao gần nhất"; nếu quá 3 mục,
chuyển mục cũ nhất vào file lưu trữ đúng ngày của nó và cập nhật mục lục.

## Mục lục bàn giao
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

### 2026-12-01 — #397 Một trình soạn trò chơi dùng cho cả bài học (hết cảnh mỗi loại trò một bộ ô nhập riêng)

- **Yêu cầu:** "nên có sự đồng bộ / tận dụng trình chỉnh sửa trò chơi trong sửa bài học." Trước lượt này
  có BA đường sửa khác nhau: trình soạn trò chơi của Thư viện (#1–#300), ô câu hỏi riêng trong trình soạn
  bài học (#394), ô cặp ghép riêng (#395). Ba đường = ba nơi phải sửa mỗi khi luật nội dung đổi, và **kho
  báu / đường đua thì không có đường nào**.
- **Cách làm:** mỗi chặng trong "Sửa bài học" có nút **"✎ Sửa trò này"** mở **ĐÚNG trình soạn trò chơi**
  (`openEditor`) trên một bản sao của `stage.game`. Chỉ khác đích của nút Lưu: `commitEditorGame()` — một
  đích lưu duy nhất cho cả bốn nhánh (ghép cặp, kho báu, đường đua, câu hỏi). Đang sửa chặng thì nội dung
  quay về **bản nháp bài học** (`lessonStageEditorCommit`), nút nói **"Lưu vào chặng"**, nút "Lưu và xuất"
  **không có mặt**; **Thư viện và đĩa không đổi** — đĩa chỉ đổi khi giáo viên bấm "Lưu bài học".
- **Mã trò của chặng được GIỮ NGUYÊN** (`lesson-stage-N`): mã ấy liên kết tiến trình đã chơi với chặng;
  đổi nó là làm mất dấu "đã hoàn thành". Loại trò của chặng đi theo `template` mới của trò.
- **Câu nói ra ở chặng kho báu/đường đua nay có đường đi thật:** trước chỉ nói "sửa ở trình soạn của trò
  đó"; nay chỉ luôn vào nút "✎ Sửa trò này" ngay trên chặng.
- **Ba lỗi thật bắt được trong lúc đo:**
  1. **Lưu xong rơi về danh sách** thay vì về trình soạn bài học (điều hướng sai `lesson-games` thay vì
     `lesson-game`).
  2. **"Hủy" đưa giáo viên ra THƯ VIỆN:** bảng breadcrumb không biết cha `lesson-game` nên **trả
     'library'** (không phải `''`), và mọi fallback đều bị bảng ấy nuốt. Nay `editorReturnPage()` lấy nơi
     ĐÃ MỞ trình soạn làm đường về.
  3. **Trang danh sách bài học có thể trống vĩnh viễn** dù kho có bài: lần đọc ĐẦU chạy trước khi kho sẵn
     sàng, `loaded` vẫn bật ⇒ không đọc lại (`listGameLessons` trả 1, trang vẽ 0 — đo được). Nay một kết
     quả RỖNG có hạn dùng 3 giây. Bản vá đầu tiên của tôi tự gây ra **vòng lặp làm treo giao diện** (tự
     bật `loading` rồi gọi hàm vốn trả về ngay khi `loading` bật ⇒ `loadedAt` không bao giờ cập nhật ⇒ đọc
     lại mãi; cửa sổ đứng, `Runtime.evaluate` không trả lời) — đã sửa: để chính `lessonGamesLoad` bật cờ.
- **Cổng `ui-lesson-games-check` 41 → 44/44**, ba phép đo mới:
  - nút "✎ Sửa trò này" **đo bằng hình** (101×29, trong khung nhìn, `elementFromPoint` trúng chính nó) ⇒
    bấm ⇒ `state.page==='editor'`, `#editTemplate==='treasure-hunt'`, nút lưu **"Lưu vào chặng"**, **không**
    có "Lưu và xuất"; sửa câu đố ⇒ Lưu ⇒ **bản nháp đổi, đĩa CHƯA đổi, Thư viện 24 → 24**;
  - bấm **"Lưu bài học"** ⇒ **đĩa** có "CÂU ĐỐ ĐÃ SỬA #397" và chặng vẫn giữ mã `lesson-stage-3`;
  - **"Hủy"** ⇒ về trình soạn bài học, bản nháp nguyên trạng.
- **Cổng tự sửa hai lỗi của chính nó:** (a) phép đo "trang danh sách có trạng thái trống" đỏ oan khi máy
  có bài học thật — nay đo MỘT trong hai trạng thái và nói rõ đã đo trạng thái nào; (b) phép đo sau giả
  định trình soạn đang ĐÓNG trong khi phép đo trước để nó MỞ — nay tự kiểm trạng thái trước khi bấm.
- **Kiểm lại:** `tsc` sạch · unit **127/127** · `npm run check` sạch · `verify:css` **66/66** ·
  `check:renderer-globals` 0 hàm thiếu (1341 hàm / 10 835 chỗ gọi) · `cargo tauri build` OK ·
  `ui-lesson-games-check` **44/44** (chạy hai lượt liền trong một phiên, đều xanh) ·
  `ui-page-trail-check` **38/38** · `ui-item-assets-editor-check` **157/157** · `ui-editor-cloud-check`
  **15/15** · `ui-dark-surface-check` **35/35** · `ui-lesson-autorun-full` **5/5 chặng** ·
  `ui-lesson-page-check` **23/23** · đầu chặng 4 nút trên MỘT hàng ở 1366 / 1024 / 820, cao 29px, không
  tràn ngang.
- **Chưa kiểm:** sửa một chặng bằng trình soạn trò chơi rồi **chạy chặng đó** để thấy điểm tính theo nội
  dung mới; đổi **loại trò** của chặng từ trong trình soạn (đường đi có, chưa đo); thêm/xoá câu trong
  trình soạn cho chặng **đường đua** (đường đi mở, chưa đo riêng).
- **Việc nên làm tiếp:** một phép đo "sửa trò trong chặng → Lưu bài học → chạy chặng → điểm theo nội dung
  mới", rồi tới việc bỏ hai bộ ô nhập nhỏ (#394/#395) khi đã chắc trình soạn trò chơi phủ hết nhu cầu —
  bớt một đường sửa trùng lặp.
