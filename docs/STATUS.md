# Trạng thái dự án

Bàn giao mới nhất nằm ngay trong file này (3 mục gần nhất). Các bàn giao cũ được lưu ở
`docs/handoff/status/` — mỗi ngày một file, nối thêm vào cuối file của ngày đó khi cần.
Quy ước: sau mỗi việc, chèn bàn giao mới ngay dưới tiêu đề "Bàn giao gần nhất"; nếu quá 3 mục,
chuyển mục cũ nhất vào file lưu trữ đúng ngày của nó và cập nhật mục lục.

## Mục lục bàn giao
### #404 — Một quy tắc lưu cho mọi đường tạo; trần 12 chặng bị TỪ CHỐI, không cắt; hướng dẫn nói đúng

**Bối cảnh.** Giáo viên không thể đoán trước bài vừa tạo đã nằm trong kho hay chưa: "Tạo từ giáo án này" /
"Tạo từ nội dung dán" / "Ghép từ trò có sẵn" ghi thẳng ra đĩa, còn nút AI thì để nháp. Ba đường, hai quy tắc.
Cùng lượt đó: chọn 13 trò vẫn bấm được "Tạo bài học (13 chặng)" và nhận bài 12 chặng (bộ dựng lặng lẽ dừng),
và Hướng dẫn còn nhắc nút đã bị gộp ở #401.

**Đã làm.**
1. `lessonDraftOpen(lesson, message)` trong `src/renderer/features/lesson-games/controller.ts` — **cả bốn đường
   tạo** (AI, tự dựng từ giáo án, dán tay, ghép từ Thư viện) đều mở **bản nháp** (`unsaved: true`, dải
   "Bản nháp chưa lưu"); **chỉ** `lessonGameSaveDraft` (và "Lưu bài học" của trình soạn bài học) gọi
   `saveGameLesson`. `lessonGameCreateFromDocument` / `FromText` / `lessonGameComposeFromLibrary` không còn ghi
   đĩa và không còn `lessonGameOpen` (bài chưa có trong kho thì mở sẽ hỏng).
2. Câu cuối của nhánh tự dựng nói **ba** điều: AI không soạn được · app đã dựng · đây là **bản nháp**, bấm
   "Lưu bài học". (Trước đó câu này bị chính toast cũ đè mất — #401.)
3. **Tiến trình của bản nháp**: `game_lesson_progress` có khoá ngoại tới `game_lessons`, nên ghi tiến trình cho
   bản nháp sẽ hỏng giữa giờ dạy ⇒ giữ trong bộ nhớ, ghi ra đĩa ngay khi bấm "Lưu bài học".
4. **Trần 12 chặng**: `lessonFromLibraryGames` **từ chối** >12 trò với câu nói trần + số đang chọn + cần bỏ
   bao nhiêu (trước: vòng lặp lặng lẽ dừng ở 12). Giao diện: đã đủ 12 thì ô **chưa chọn bị khoá** kèm `title`
   nói lý do, bộ đếm thành "12/12 trò đã chọn — đã đủ", nút tạo vẫn nói đúng "12 chặng"; và handler `change`
   tự từ chối tick thứ 13 (kèm toast) chứ không tin vào `disabled`.
5. `lessonComposeMax()` đọc trần từ chính bộ dựng — hai con số 12 ở hai nơi là hai luật lệch nhau.
6. Hướng dẫn viết lại thành **một** lời khớp giao diện hiện tại (một nút tạo, AI trước/tự dựng sau, bản nháp
   phải Lưu, "Xem giáo án", trần 12 chặng); không còn "Tạo bằng AI" / "Tạo từ giáo án này".

**Sửa lỗi thật trong lượt này.** `npm run build` chỉ biên dịch TS vào `dist/`; **`npm run build:tauri` mới sinh
`dist-tauri/`** mà binary nhúng. Bỏ bước đó ⇒ cổng đo một binary cũ và báo 8 phép đo đỏ oan ("ô 13 không bị
khoá", "chưa có chữ 12/12", hướng dẫn cũ) — bài học: *cổng đỏ sau khi sửa giao diện thì kiểm bản nhúng trước
khi sửa cổng.*

**Kiểm.** `npx tsc` sạch · unit **128/128** (nhóm `game-lesson-compose` nay khẳng định 13 trò bị TỪ CHỐI,
đúng 12 trò vẫn dựng được 12 chặng `stage-01…stage-12`) · `npm run check` sạch · `verify:css` 66/66 ·
`check:renderer-globals` 0 (1358 hàm, 10 990 chỗ gọi) · `check:ui-test-syntax` sạch · `cargo tauri build` OK.
Cổng trên binary mới: **`ui-lesson-games-check` 55 → 64/64** (thêm `#404a…i`: dán tay mở nháp; Lưu ⇒ kho +1
và dải biến mất; nhánh AI hỏng ⇒ kho **không** tăng, dải hiện, câu cuối nói AI hỏng + bản nháp; hướng dẫn
khớp; "Bỏ bản nháp" ⇒ kho nguyên, về mục lục; 12 trò ⇒ ô 13 khoá + lý do + nút "12 chặng"; bộ dựng từ chối 13;
bài 12 chặng lưu và mở lại đủ 12 thẻ; dọn 13 trò tạm + bài ghép còn 0) ·
`ui-results-rename-check` 11/11 · `ui-page-trail-check` 38/38 · `ui-lesson-page-check` 23/23 ·
`ui-lesson-autorun-full` 5/5 chặng (nay lưu bản nháp trước khi chạy, như giáo viên thật) · dải nháp ở **theme
tối** đo bằng bộ #383: **0 nền sáng, 0 chữ dưới 4,5:1** (`.tmp-404-dark.js`, đã xoá).

**Chưa kiểm.** Cảnh báo khi **rời trang** lúc còn bản nháp (hiện chỉ có dải tại chỗ); bài học cũ tạo trước
#400 vẫn mang tên slug; nhánh AI **thành công thật** qua gateway thật (cổng vẫn dùng
`window.cloudGenerateLesson` giả).

### 2026-12-03 — Rà nghiệp vụ giao diện Bài học trò chơi

- **Phạm vi:** đọc trang danh sách/mục lục, controller, bộ ghép trò và cổng `ui-lesson-games-check`;
  không sửa mã, không chạy thao tác ghi/xoá trên app thật. Không có app lắng nghe CDP port 9422 để
  kiểm bằng mắt trong lượt này.
- **Lỗi cần ưu tiên — nội dung offline bị lưu trước khi giáo viên duyệt:** câu hướng dẫn trên trang nói
  dù đi nhánh AI hay tự dựng thì đều xem lại rồi bấm “Lưu bài học”. Nhưng fallback offline gọi
  `lessonGameCreateFromDocument` / `lessonGameCreateFromText`, và cả hai ghi `saveGameLesson` ngay trước
  khi mở bài. Kết quả hiện như bài đã lưu, không có dải “Bản nháp chưa lưu”. Điều này trái với lời hứa
  trên UI và nguyên tắc giáo viên duyệt nội dung AI/được dựng trước khi giữ. Cổng fallback hiện kiểm toast
  + có bài, nhưng không kiểm số bài trong kho theo đúng tiêu đề mặc định; do đó chưa bắt được khác biệt
  giữa “bản nháp chờ duyệt” và “đã lưu”.
- **Lỗi cần ưu tiên — ghép quá 12 trò bị cắt âm thầm:** bảng cho tick mọi trò và nút đếm toàn bộ (ví dụ
  “Tạo bài học (15 chặng)”), còn `lessonFromLibraryGames` chỉ dựng 12 chặng đầu (`LESSON_COMPOSE_MAX`).
  Không có dòng báo phần dư bị bỏ. Có thể mất trò giáo viên đã chọn mà giao diện đã hứa đưa vào bài.
  Unit test hiện xác nhận cắt 15 xuống 12; cổng UI chỉ đo ghép hai trò, chưa đo giới hạn.
- **Copy cũ gây nhiễu:** đoạn trợ giúp thứ hai vẫn mô tả ba hành động/nút “Tạo từ giáo án này”, “Tạo bài
  học từ nội dung dán”, “Tạo bằng AI”, dù AI đã gộp với fallback offline thành một nút. Nó lặp và mâu thuẫn
  với hướng dẫn mới phía trên.
- **Cổng:** đã đọc `tests/ui/ui-lesson-games-check.js`; cổng có đo AI thành công giả lập (bản nháp chưa lưu),
  AI lỗi/fallback (toast và có bài), ghép hai trò, và bài học 12 chặng để đo bố cục. Chưa đo fallback lưu
  hay chưa lưu, ghép 13+ trò, hoặc copy stale. Không chạy cổng vì không có app đang mở trên CDP 9422.
- **Việc nên làm tiếp:** thống nhất chính sách lưu của fallback offline với lời hứa “xem rồi lưu”; sau đó
  chặn hoặc báo rõ khi chọn quá 12 trò, sửa copy cũ và bổ sung ba phép đo UI trên.

### 2026-12-03 — Rà soát nghiệp vụ toàn dự án (chỉ đọc mã)

- **Phạm vi:** đối chiếu Project Brief / Architecture / Handoff / Roadmap với luồng đầu vào, tạo bài
  học, AI + hạn mức, biên tập/lưu/chơi, kho trò chơi, `.egame`, LAN, tài khoản và thanh toán.
- **Luồng hiện có:** nội dung dán/giáo án/câu hỏi được phân loại; có nhánh AI yêu cầu đăng nhập + lượt và
  nhánh dựng offline; nội dung trò được kiểm định rồi dựng bằng engine cố định; bài học/trò lưu cục bộ,
  có thể biên tập và chơi offline. Tài khoản có lịch sử/đồng hồ hạn mức; Pro có checkout ngoài app và
  chỉ webhook xác minh mới kích hoạt quyền lợi. Đây là đối chiếu mã và unit suite, chưa phải nghiệm thu
  trải nghiệm của giáo viên.
- **Lệch tài liệu:** `PROJECT_BRIEF.md` vẫn nói Gateway Gemini là kiến trúc ban đầu và “payment integration
  is not yet complete”; `AGENT_HANDOFF.md` + `ARCHITECTURE.md` mô tả Offline AI V1/BYOK và gateway tách
  khỏi gameplay. Mã hiện có cả luồng AI có quota và mã billing Pro. Cần thống nhất lại brief với sản phẩm
  phát hành hiện tại, và làm rõ phạm vi “Offline AI V1” so với Cloud AI trong UI.
- **Rủi ro nghiệp vụ còn cần người dùng thật:** chưa xác minh lượt AI thành công qua nút tạo bài học gộp
  trên tài khoản còn quota; chưa cài bộ phát hành trên máy Windows sạch; chưa xác nhận giao dịch thật
  PayOS/VNPay end-to-end; chưa đánh giá độ chính xác sư phạm của nội dung AI. Các mục này không thể kết
  luận từ unit tests.
- **Kiểm tra:** `npm run check` — đạt; `npm test` — lần đầu bị sandbox chặn loopback, chạy lại ngoài
  sandbox đạt **128/128 suite** (63.3 giây). Các suite AI-manager, model-installer và runtime-install
  trước đó báo `EACCES 127.0.0.1`; lần chạy lại xác nhận chúng đạt. Không chạy build Tauri/installer hay
  kiểm tra giao diện bằng mắt trong lượt rà soát này.
- **Tệp thay đổi:** `docs/STATUS.md` và lưu trữ #401 vào `docs/handoff/status/2026-12-01.md`; không thay
  mã ứng dụng. `npm test` sinh lại `src/renderer/features/icon-data.ts` đồng bộ (129 icon), không tạo
  khác biệt nội dung.
- **Việc nên làm tiếp:** cập nhật `PROJECT_BRIEF.md` và `AGENT_HANDOFF.md` để thống nhất mô hình AI/quota/
  billing với v0.5.8; tiếp theo nghiệm thu luồng AI có quota và thanh toán sandbox trên máy Windows thật.
