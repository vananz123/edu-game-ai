# Trạng thái dự án

Bàn giao mới nhất nằm ngay trong file này (3 mục gần nhất). Các bàn giao cũ được lưu ở
`docs/handoff/status/` — mỗi ngày một file, nối thêm vào cuối file của ngày đó khi cần.
Quy ước: sau mỗi việc, chèn bàn giao mới ngay dưới tiêu đề "Bàn giao gần nhất"; nếu quá 3 mục,
chuyển mục cũ nhất vào file lưu trữ đúng ngày của nó và cập nhật mục lục.

## Mục lục bàn giao

### #463 — Dọn mã rác + phát hành v0.5.11

**Yêu cầu.** "Dọn dẹp code rác, file rác" rồi đưa vào bản phát hành mới nhất.

**Đã dọn:**
1. **20 khai báo thừa trong mã nguồn** — kiểm bằng cách bật `--noUnusedLocals --noUnusedParameters` của
   TypeScript: **trước 20 lỗi (chỉ tính mã nguồn, không tính test) → nay 0**. Cách sửa theo loại: import không dùng
   thì bỏ khỏi câu import; hằng/cấu hình không dùng thì xoá cả khối kèm chú thích của nó; tham số không dùng mà
   **không thể bỏ** (giữ chữ ký cho nơi gọi) thì đổi tên `_ten` để ý định hiện rõ trong mã.
2. **`.gitignore`** thêm `.tmp-*`, `tmp-*`, `.tmp-art*`, `.git-commit-msg-*` — trước đây việc không commit rác chỉ
   dựa vào việc nhớ loại trừ lúc commit (đã có lần quên).
3. **Xác nhận không còn rác được theo dõi:** `git ls-files` không có `.tmp-*`, `*.log`, `opencode.exe`,
   `.git-commit-msg-*`.

**Giữ nguyên có chủ ý (không gọi là rác):** `dist/` và `dist-tauri/` là đầu ra dựng, đã nằm trong `.gitignore` và
được chính các cổng dùng; `tests/ui/shots/` là ảnh bằng chứng khi kiểm bố cục, cũng đã ignore.

**Phát hành v0.5.11:** tăng phiên bản ở sáu chỗ, đẩy gateway (`/health` = **0.5.11**), dựng bộ cài NSIS
**15,79 MiB**, viết `docs/releases/v0.5.11.md`, tạo release công khai kèm tệp cài.

**Một điều chưa giải thích được, ghi ra chứ không đoán:** bộ cài 0.5.10 nặng **26,71 MiB** trong khi 0.5.3–0.5.9 và
0.5.11 đều ~**16 MiB**, dù binary bên trong gần như cùng kích thước (59,6 MB). Không có dấu hiệu lỗi chức năng ở
0.5.10; đây là bất thường về đóng gói, chưa tìm ra nguyên nhân.

**Cổng (đã chạy):** `tsc` sạch (và sạch ở chế độ chặt) · unit TS **132/132** · `verify:css` **66/66** ·
`check:renderer-globals` 0 hàm thiếu · `check:ui-test-syntax` 92 tệp OK · `cargo check` sạch không cảnh báo ·
`cargo test --lib` **204/204** · `build:tauri` **214 tệp** · `cargo tauri build` OK · smoke 10 giây trên binary
phát hành với dữ liệu mới.



### #462 — GỠ toàn bộ kế hoạch giao diện Rust/Slint theo yêu cầu; app về lại đúng bản Tauri

**Yêu cầu.** "Xoá bản kế hoạch vừa rồi, đưa về bản Tauri cũ" — chọn mức **C**: bỏ phần việc **#439–#461**.

**Đã gỡ (16 tệp):**
`docs/PLAN_SLINT_PLAYER_SPLIT.md` · `src-tauri/ui/library.slint` · `src-tauri/src/bin/{slint_preview,edugame_cli}.rs` ·
`src-tauri/src/{slint_model, session_model, lesson_ro_model, settings_view_model, game_edit_model,
question_edit_model, pair_edit_model, nested_question_model, ai_service_model, ai_http_transport}.rs` ·
`src-tauri/tests/{slint_preview_gate, slint_layout_gate, cli_library_gate}.rs` · ảnh chụp `tests/ui/shots/slint-*.png`.

**Đã hoàn nguyên về mốc `6651c61` (#438):** `src-tauri/Cargo.toml` (bỏ feature `slint-preview`, hai `[[bin]]`, phụ
thuộc `slint`/`slint-build`/`i-slint-backend-testing`), `src-tauri/build.rs` (bỏ bước biên dịch Slint và
`SLINT_EMIT_DEBUG_INFO`), `src-tauri/src/lib.rs` (bỏ 11 khai báo `mod`), `package.json` (bỏ 5 script
`check:slint-*`/`build:slint-preview`/`check:cli-library`), `src-tauri/Cargo.lock`.

**Đã GIỮ có chủ ý:** toàn bộ **#420–#437** (trình chơi tách tiến trình + ba lỗi thật + các cổng người dùng), phiên bản
**0.5.10** đã phát hành (ở `package.json`, `package-lock.json`, `tauri.conf.json`, `Cargo.toml`, `/health`, worker),
`docs/releases/v0.5.10.md`, và `src-tauri/Cargo.toml` không cần `default-run` nữa vì chỉ còn một binary.

**Gỡ an toàn:** tạo tag **`backup-before-removal`** tại `01b2ccb` **trước khi** xoá, đã đẩy lên remote — mọi thứ gỡ
hôm nay khôi phục được bằng `git checkout backup-before-removal -- <đường dẫn>`.

**Một lỗi tự gây ra và cách phát hiện:** khi hoàn nguyên `package.json`, tôi lấy cả phiên bản ⇒ `package.json` về
0.5.9 trong khi `package-lock.json`/`tauri.conf.json` là 0.5.10. Cổng `brand-assets.test` bắt được ngay
(`'0.5.10' !== '0.5.9'`); đã nâng lại 0.5.10. Bài học: hoàn nguyên cả tệp thì **phải kiểm lại các giá trị chung**
giữa các tệp, không chỉ phần mình định bỏ.

**Cổng sau khi gỡ (đã chạy):** `cargo check` sạch · `cargo test --lib` **204/204** (giảm từ 281 vì 77 test của
module đã gỡ) · `tsc` sạch · `npm run check` sạch · `check:renderer-globals` **0 hàm chưa khai báo** ·
`check:ui-test-syntax` 92 tệp không lỗi · unit TS **132/132** · `build:tauri` **214 tệp** · `cargo tauri build
--no-bundle` **OK** (đã dựng lại bản release, có chạy thử khởi động).

**Không thay đổi gì với người dùng cuối:** bản phát hành v0.5.10 **vốn không chứa** giao diện Rust (nằm sau feature
tắt), nên gỡ đi không làm mất tính năng nào đang chạy. Bản cài đã phát hành không bị gỡ khỏi trang release.

### #461 — S5h: đổi thứ tự chặng **thật** (dựng lại liên kết) + tên/điểm chặng trên giao diện

**Việc làm.** Ở #460 tôi đã **từ chối** làm nút "đổi thứ tự chặng" vì hoán vị mảng không đổi thứ tự chơi (thứ tự thật
do `nextStageId` quyết định). Lượt này làm cho đúng: `move_stage` **hoán vị rồi dựng lại toàn bộ liên kết**, nên học
sinh thật sự đi thứ tự mới.

**Ba luật:**
1. **Chỉ nhận chuỗi thẳng.** Nếu cấu trúc rẽ nhánh (chặng trỏ lung tung, hai chặng cùng kết thúc) thì **từ chối**:
   "đổi thứ tự" trên một cái cây là câu hỏi khác, không có một đáp án đúng duy nhất — thà không làm còn hơn làm mất
   nhánh của giáo viên.
2. **Dựng lại liên kết sau khi hoán vị** (`chặng i → chặng i+1`, chặng cuối `null`), nên dữ liệu luôn nhất quán.
3. **Không tự kẹp** ở đầu/cuối: báo "đã ở đầu/cuối danh sách" thay vì im lặng không làm gì.

**Nội dung câu hỏi đi theo chặng**, không theo vị trí — test kiểm `stages[0].question.prompt` sau khi đổi.

**Giao diện:** trang Đường đua/Kho báu có thêm hàng **Tên chặng + Điểm** (chỉ hiện với kho báu) và hàng **Lên /
Xuống**. Nút **Lưu** giờ lưu **tên/điểm chặng TRƯỚC**, rồi mới lưu câu hỏi — nếu tên rỗng hay điểm không phải số thì
dừng ngay, **không ghi dở** câu hỏi.

**Cổng.** `cargo test --lib` **279 → 281/281** · `cli_library_gate` **15 → 16/16** (đổi thứ tự ⇒ liên kết mới đúng,
câu hỏi đi theo chặng, rẽ nhánh bị từ chối và tệp không đổi, `--delta` khác ±1 ⇒ mã thoát 2) · `slint_layout_gate`
**10/10** (ô tên/điểm và hai nút Lên/Xuống nằm trong khung ở 900×600; bấm **Lên** ⇒ gửi đúng `(mục, -1)`).

**Ảnh `tests/ui/shots/slint-nested-stage.png`:** hàng tên/điểm hiện `Cổng thành · 10`, sáu nút (Lưu / Thêm chặng /
Xoá chặng / Xong / Lên / Xuống), không gì bị cắt.

**Đã chạy.** `slint_preview_gate` **2/2** · unit TS **132/132** · `cargo check` mặc định sạch.

**Chưa làm.** Giao diện Rust vẫn **không** nằm trong bản phát hành · đổi thứ tự **câu của đường đua** chưa có (chỉ
chặng của kho báu) · chưa sửa được cấu trúc rẽ nhánh của kho báu.
