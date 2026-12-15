# Trạng thái dự án

Bàn giao mới nhất nằm ngay trong file này (3 mục gần nhất). Các bàn giao cũ được lưu ở
`docs/handoff/status/` — mỗi ngày một file, nối thêm vào cuối file của ngày đó khi cần.
Quy ước: sau mỗi việc, chèn bàn giao mới ngay dưới tiêu đề "Bàn giao gần nhất"; nếu quá 3 mục,
chuyển mục cũ nhất vào file lưu trữ đúng ngày của nó và cập nhật mục lục.

## Mục lục bàn giao

### #465 — Gọn tài liệu: quyết định của nhánh đã gỡ chuyển sang tệp lưu trữ

**Việc làm (chỉ tài liệu, không đụng mã).** `docs/DECISIONS.md` từ **7221 → 7190 dòng**; `docs/ROADMAP.md` từ
**1333 → 1257 dòng**.

1. **Ba quyết định nói về mã đã gỡ** (#439 kiểu binary riêng + DPI, #441 cổng đo hình học, #453 transport AI) được
   chuyển sang `docs/handoff/decisions/2026-12-14-slint-removed.md` — **không xoá**, kèm phần mở đầu nói rõ bốn bài
   học vẫn dùng được khi mã đã gỡ. `DECISIONS.md` để lại một dòng trỏ tới tệp ấy (#465).
2. **ROADMAP gộp 82 dòng của #439–#461 thành một mục** "nhánh giao diện Rust/Slint (ĐÃ GỠ ở #462)", giữ riêng dòng
   **#454 — phát hành v0.5.10** vì đó là mốc phát hành thật.
3. Sửa chỗ **không còn đúng**: mục #462 vẫn nói tag dự phòng "giữ nguyên toàn bộ mã" — nay ghi rõ tag đã xoá ở #464
   nhưng mã vẫn đọc được từ commit `01b2ccb` (vì #462 là commit nối tiếp).

**Đã kiểm:** `grep -c "^## #439|#441|#453"` = **0** trong `DECISIONS.md`, **3** trong tệp lưu trữ · tổng số mục
trong `DECISIONS.md` vẫn đủ (261 mục cũ + 1 mục trỏ mới) · ROADMAP không mất mục nào khác (đã đọc lại vùng gộp).

**Không chạy lại cổng mã** vì lượt này chỉ sửa `.md` — không có mã, cấu hình hay phiên bản nào thay đổi.



### #464 — Xoá tag dự phòng `backup-before-removal` theo yêu cầu

Tag `backup-before-removal` (đã tạo ở #462, trỏ `01b2ccb`) đã **xoá ở máy và trên remote**; remote chỉ còn
`v0.5.9`, `v0.5.10`, `v0.5.11`.

**Không mất mã nào.** #462 là commit **nối tiếp**, không viết lại lịch sử, nên toàn bộ tệp đã gỡ vẫn đọc được từ
commit `01b2ccb` (đã kiểm: `git show 01b2ccb:src-tauri/ui/library.slint` đọc được). Tag chỉ là con trỏ tiện tay —
khôi phục bằng `git checkout 01b2ccb -- <đường dẫn>`.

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
