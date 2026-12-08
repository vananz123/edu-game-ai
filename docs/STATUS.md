# Trạng thái dự án

Bàn giao mới nhất nằm ngay trong file này (3 mục gần nhất). Các bàn giao cũ được lưu ở
`docs/handoff/status/` — mỗi ngày một file, nối thêm vào cuối file của ngày đó khi cần.
Quy ước: sau mỗi việc, chèn bàn giao mới ngay dưới tiêu đề "Bàn giao gần nhất"; nếu quá 3 mục,
chuyển mục cũ nhất vào file lưu trữ đúng ngày của nó và cập nhật mục lục.

## Mục lục bàn giao
### Phát hành v0.5.9 — bản cài Windows 64-bit

**Đã phát hành.** `https://github.com/vananz123/edu-game-ai/releases/tag/v0.5.9` · tag `v0.5.9` → commit
`2c67ac8` · asset **`EduGame-Studio-0.5.9-x64-setup.exe`** · **16 525 846 B** · trạng thái `uploaded`.
Ghi chú phát hành: `docs/releases/v0.5.9.md` (gộp #403–#419).

**Đã làm trong lượt phát hành.**
1. Tăng phiên bản **0.5.8 → 0.5.9** ở sáu chỗ: `package.json`, `package-lock.json`, `src-tauri/tauri.conf.json`,
   `src-tauri/Cargo.toml`, `server/index.ts` (`/health`), `worker/index.ts` (`DEFAULT_VERSION`), kèm
   `tests/unit/worker-gateway.test.ts` (hai chuỗi 0.5.9).
2. `npx tsc` sạch · unit **130/130** · `check` sạch · `verify:css` **66/66** ·
   `check:renderer-globals` 0 · `check:ui-test-syntax` 0 · `npm run build` + `npm run build:tauri` +
   `cargo tauri build` OK (bộ cài 0.5.9, 15,76 MiB trên đĩa).
3. Deploy gateway: `node --env-file=.env scripts/deploy-worker.js` — upload 200, bundle 817 175 B;
   `https://ai-gateway.dovanan-bth2017.workers.dev/health` trả **`{"version":"0.5.9"}`**.
4. Trang phát hành tạo bằng API GitHub, tải asset qua **`uploads.github.com`** (host `api.github.com` trả 404 cho
   upload): `{"state":"uploaded","size":16525846}`. Tag `v0.5.9` do API tạo trỏ đúng commit phát hành
   (`2c67ac82d369c36d8ed96587f124cec814a3d58d`).
5. Cổng chạy lại trên **binary 0.5.9** (hồ sơ cổng sạch `EDUGAME_TAURI_GATE=1`): `ui-lesson-games-check`
   **71/71** · `ui-lesson-chat-turn-check` **13/13** · `ui-lesson-docs-toggle-check` **18/18**.

**Chưa kiểm.** Cài đặt thật từ bộ cài v0.5.9 trên một máy khác (bản 0.5.8 đã cài thử; bản này mới chỉ chạy từ
`target/release`) · cài im lặng `/S` vẫn chưa một lần xác nhận (treo ba lần ở 0.5.7, nghi WebView2 bootstrapper)
· nợ của #413/#419 giữ nguyên (ba dấu chấm ở giai đoạn sửa lỗi, hộp hỏi số câu ở theme tối, khối "Loại nội
dung" ở ≤600px) · `ui-lesson-chat-attach-check` và `ui-classifier-outline-check` chỉ xanh trên hồ sơ **có cấu
hình AI** (hồ sơ cổng sạch đỏ vì lớp semantic "unavailable", không phải vì mã).

### #419 — Khối "Loại nội dung" chỉ hiện khi có nội dung và dạng đã xác định

**Bối cảnh.** Chủ dự án gửi ảnh khối "Loại nội dung" (Tự phát hiện / Giáo án tài liệu / Dàn ý / Danh sách câu
hỏi) và yêu cầu: "ẩn phần này ở trang tạo từ giáo án, chỉ hiện khi có nội dung và xác định đúng dạng nội dung".
Trước đó khối hiện **luôn** — kể cả khi ô văn bản còn trống (bốn lựa chọn cho một ô rỗng là bốn câu đố), và kể
cả khi app mở từ một giáo án đã có trong kho (nội dung đã là giáo án, hỏi lại là hỏi điều app vừa đọc).

**Đã làm** (`src/renderer/features/wizard/step-input.ts`, `state/config.ts`):
1. `wizardInputKindPickerVisible(s)` — ba điều kiện: không có `documentId` (không phải trang tạo từ giáo án) ·
   `text` không rỗng · `inputClassification.kind` ∈ `lesson|outline|questions` (không phải `ambiguous`).
   `wizardInputKindPickerHtml` trả `''` khi không đủ.
2. Ô văn bản bọc khối trong `<div data-wizard-input-kind-host>` luôn tồn tại, và mẩu vá tại chỗ gán
   `innerHTML` — nhờ vậy khối vừa HIỆN được (khi phân loại xong) vừa ẨN được (khi xoá hết nội dung), mà không
   phải `render()`: vẽ lại cả trang sẽ rơi con trỏ khỏi ô đang gõ.
3. Xoá hết nội dung ⇒ xoá `inputClassification` và khối biến mất ngay, không đợi một lần vẽ lại.

**Kiểm.** `tsc` sạch · unit **130/130** · `check` sạch · `verify:css` **66/66** ·
`check:renderer-globals` 0 (1384 hàm, 11 135 chỗ gọi) · `check:ui-test-syntax` 0 (88 tệp) ·
**`ui-classifier-outline-check` 18/18** trên binary — thêm ba phép đo `#419`: chưa có nội dung ⇒ khối **không**
hiện · có nội dung + đã phân loại (`lesson`) ⇒ khối hiện · có `documentId` (trang tạo từ giáo án) ⇒ khối ẩn ·
`ui-input-routing-check` 52/52 (đường phân loại và đường "dùng câu hỏi có sẵn" không đổi) ·
`ui-wizard-setup-check` 14/14 · `ui-draft-guard-check` 10/10.

**Chưa kiểm.** Dạng `ambiguous` trên bản có AI thật (máy đo chưa cấu hình provider nên lớp semantic
"unavailable"; luật chỉ đọc `kind`, nhưng chưa chạy với một model thật) · bề rộng khối khi ẩn/hiện ở ≤600px ·
và **một lỗi cổng đã sửa kèm**: `ui-lesson-autorun-full` trước đây tin rằng bảng tạo đang mở, nên trên hồ sơ
cổng sạch (nơi #418 đã dời bảng tạo sang trang riêng) nó đứng ở "không có #lessonGamePasteTitle" — nay nó tự
mở bảng tạo trước khi đo.

### #418 — Trang tạo bài học riêng: danh sách "Bài học trò chơi" chỉ còn MỘT nút

**Bối cảnh.** Chủ dự án: "gôm phần tạo bài học từ giáo án thành 1 nút khi bấm vào sẽ ra 1 trang mới."
#403 từng thu bảng tạo thành nút NGAY TRÊN trang danh sách — hết chiếm nửa màn hình nhưng bảng vẫn
sống chung với danh sách: mở ra là danh sách bị đẩy xuống, và hai trạng thái mở/thu thêm một tầng
trạng thái không cần thiết (`createOpen`/`createOpenSet`).

**Đã làm.**
1. `src/renderer/pages/lesson-games.ts` — trang con mới 'lesson-create' (`renderLessonCreatePage`):
   cả ba đường tạo (giáo án + AI / dán chữ / ghép từ Thư viện + bảng chọn chặng) dời xuống đó, kèm
   nút "← Về danh sách" (`data-page`). Trang danh sách chỉ còn một nút "＋ Tạo bài học mới" trong
   `section-head` (id `lessonGameCreateOpenBtn`); bấm nút reset lựa chọn ghép rồi `navigate`.
   Xóa `createHidden`/`createCollapsed`/`createPanel` và wiring thu gọn/mở.
2. `src/renderer/core/render.ts` + `core/controller.ts` — đăng ký renderer và nối wire cho cả hai
   trang ('lesson-create' dùng chung `wireLessonGames` — mọi listener vốn đã guard theo phần tử).
3. `src/renderer/features/page-trail.ts` — 'lesson-create' là trang CON của 'lesson-games': breadcrumb
   "Bài học trò chơi › Tạo bài học", sidebar vẫn sáng mục cha (`pageTrailRoot`).
4. `src/renderer/features/lesson-games/controller.ts` — bỏ hẳn hai trường trạng thái `createOpen`
   và `createOpenSet` (luật #403 chết theo trang mới).
5. `src/renderer/styles/components.css` — bỏ `.lesson-game-create` margin / `[hidden]` /
   `.lesson-game-create-collapsed` (không còn ai dùng); hàng nút/paste giữ nguyên.
6. `tests/ui/ui-lesson-games-check.js` — CREATE + `openCreatePanel` tự điều hướng sang trang tạo;
   các khối bấm `#lessonGameCreateToggleBtn` đổi sang nút mở trang mới; #403a viết thành 3 check
   #418 (danh sách một nút, bấm ra `lesson-create` đủ ba đường + nút về, sidebar sáng mục cha) +
   1 check nút về; #417 (đoạn chữ vắng mặt, head một khối) đo lại TRÊN CẢ HAI trang.
   `tests/unit/page-trail.test.ts` — thêm nhóm 7: trang con mới có đường dẫn, mắt cuối "Tạo bài học".

**Kiểm.** `npm test` **130/130** (gồm page-trail 7 nhóm) · `npm run check` sạch · `check:renderer-globals`
0 undefined · `verify:css` **66/66** · `npm run build:tauri` + `cargo tauri build` OK (NSIS 0.5.8,
15,77 MiB — exe mới hơn mọi sửa đổi) · `ui-lesson-games-check` **71/71** trên binary mới với hồ sơ
sạch hoàn toàn (profile + webview tạo lại; gồm wizard guard và seed #417 còn hiệu lực).

**Chưa kiểm.** Mắt thường cô — installer vừa dựng (08:xx→bản này) chưa cài lại máy cô; thao tác thật
tuyến wizard → tạo → lưu chưa quay lại cổng `ui-input-routing` (không đụng trang lesson, nhưng chưa chạy).

**Tiếp theo.** Cho cô mở exe/installer mới dựng; vẫn treo: bump 0.5.9 + phát hành theo ROADMAP.
