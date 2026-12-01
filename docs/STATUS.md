# Trạng thái dự án

Bàn giao mới nhất nằm ngay trong file này (3 mục gần nhất). Các bàn giao cũ được lưu ở
`docs/handoff/status/` — mỗi ngày một file, nối thêm vào cuối file của ngày đó khi cần.
Quy ước: sau mỗi việc, chèn bàn giao mới ngay dưới tiêu đề "Bàn giao gần nhất"; nếu quá 3 mục,
chuyển mục cũ nhất vào file lưu trữ đúng ngày của nó và cập nhật mục lục.

## Mục lục bàn giao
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
