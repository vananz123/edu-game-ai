# Trạng thái dự án

Bàn giao mới nhất nằm ngay trong file này (3 mục gần nhất). Các bàn giao cũ được lưu ở
`docs/handoff/status/` — mỗi ngày một file, nối thêm vào cuối file của ngày đó khi cần.
Quy ước: sau mỗi việc, chèn bàn giao mới ngay dưới tiêu đề "Bàn giao gần nhất"; nếu quá 3 mục,
chuyển mục cũ nhất vào file lưu trữ đúng ngày của nó và cập nhật mục lục.

## Mục lục bàn giao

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

### #460 — S5g: xoá câu đường đua, sửa tên/điểm chặng, và một chỗ cố ý KHÔNG làm

**Việc làm.** Hai thứ giáo viên cần sau khi sửa nội dung: **bỏ một câu** của đường đua, và **đặt tên/điểm** cho chặng
kho báu.

**Luật:**
1. **Xoá câu đường đua không xoá câu cuối cùng** — đường đua không còn câu nào thì không chơi được. Từ chối, tệp
   không đổi.
2. **Kho báu không đi đường này:** câu của kho báu thuộc về chặng, nên xoá phải là **xoá chặng** (có nối lại chuỗi,
   #458). Gọi nhầm ⇒ *"Kho báu: xoá câu phải là xoá CHẶNG (dùng delete_stage) để nối lại chuỗi chặng."*
3. **Sửa tên/điểm chặng chỉ chạm đúng hai trường ấy:** tên cắt khoảng trắng, ≤ 60 ký tự, không rỗng; điểm 0–1000.
   `None` = **không chạm** (dùng lại khuôn `Option` của #449). Câu hỏi, `hint`, `story`, `attempts` và **khoá nối
   chuỗi** nguyên vẹn; test còn kiểm rằng ta **không tự thêm** `nextStageId` khi nó vốn không có.

**Cố ý KHÔNG làm — đổi thứ tự chặng:** thứ tự chơi của kho báu do `nextStageId` quyết định, **không** do thứ tự
trong mảng. Đổi thứ tự mảng sẽ là một nút bấm **trông như có tác dụng mà không đổi gì** cho học sinh. Muốn làm đúng
phải sửa chính chuỗi liên kết — việc riêng, chưa làm, và ghi ở đây thay vì làm nửa vời.

**CLI:** `nested delete <race> <id> --index N` · `nested stage <id> --index N [--name …] [--points …]`. Cổng
`cli_library_gate` **14 → 15/15**: xoá câu đường đua rồi từ chối xoá câu cuối, kho báu bị từ chối đúng thông báo, đổi
tên + điểm chặng giữ câu hỏi/gợi ý/`story`, điểm ngoài khoảng bị từ chối.

**Giao diện:** nút **Xoá câu** của trang Đường đua/Kho báu **giờ chạy thật** cho cả hai loại (trước đó đường đua bị
chặn bằng thông báo). Cổng bố cục **10/10** vẫn xanh.

**Đã chạy.** `cargo test --lib` **276 → 279/279** · `cli_library_gate` **15/15** · `slint_layout_gate` **10/10** ·
`slint_preview_gate` **2/2** · unit TS **132/132** · `cargo check` mặc định sạch.

**Chưa làm.** Chưa có ô **tên/điểm chặng** trên giao diện (model + CLI đã sẵn) · chưa đổi thứ tự chặng (xem lý do) ·
giao diện Rust vẫn **không** nằm trong bản phát hành.
