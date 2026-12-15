# Trạng thái dự án

Bàn giao mới nhất nằm ngay trong file này (**3 mục gần nhất**). Mục cũ hơn chuyển sang
`docs/handoff/status/<YYYY-MM-DD>.md` — mỗi ngày một tệp, thêm vào cuối tệp của ngày đó.

**Quy ước:** sau mỗi việc, chèn bàn giao mới ngay dưới tiêu đề "Bàn giao gần nhất"; nếu quá 3 mục, chuyển mục cũ
nhất vào tệp lưu trữ đúng ngày của nó (kiểm bằng `grep -n "^### " docs/STATUS.md` để chắc không lặp thứ tự).

## Bàn giao gần nhất

### #467 — `docs/ROADMAP.md`: thêm mốc phát hành + danh sách việc đang mở

**Đã làm (chỉ tài liệu).** `docs/ROADMAP.md` **1257 → 1279 dòng**, thêm ba khối ở đầu tệp:
1. **"Cách đọc nhanh"** — nói thẳng: mục mới nhất ở trên, nhưng **thứ tự không tăng đều theo mã** (mục cùng chủ đề
   được giữ cạnh nhau, đúng ý người viết trước), nên muốn tìm thì `grep -n "^## .*#402"` chứ đừng suy từ số.
2. **Bảng mốc phát hành v0.5.2 → v0.5.11 + 0.4.x/0.5.0/0.5.1**, ngày lấy từ **tag** (`git log -1 --date=short`),
   kèm tệp `docs/releases/v0.5.7…v0.5.11.md`. Có ghi chú: ngày tag có thể lệch ngày trong mục roadmap.
3. **"Việc còn mở — 6 món đáng làm trước"** xếp theo rủi ro cho giáo viên thật (cài trên máy thứ hai · updater trên
   bản đã cài · tiết thật 1366×768 · llama.cpp thật · cổng chưa đăng ký · ký Authenticode).

**Đã kiểm lại ba điều trước khi viết, hai điều hoá ra SAI trong tài liệu cũ:**
- `## .*#243` **không tồn tại** — bản 0.5.2 chỉ có mục "Phát hành 0.5.2 …" không mang mã, nên bảng ghi theo tên mục.
- Nợ #207/#208 nói **ba** cổng chưa đăng ký; thực tế `ui-play-surface-check.js` **đã** có lệnh
  (`check:play-surface-ui`), chỉ `ui-race-treasure-check.js` là chưa. Đã sửa lại câu chữ.
- `grep -c "^- [ ]"` = **76** — con số này ghi trong tệp, sẽ lệch khi thêm việc mới (chấp nhận, nó là ảnh chụp).

**Không chạy lại cổng mã:** không đụng mã, cấu hình, phiên bản. (`ui-race-treasure-check.js` **vẫn chưa** đăng ký —
cố ý để nguyên trong lượt tài liệu này, vì phải chạy thử nó trước khi thêm vào `package.json`.)



### #466 — Rà lại `docs/STATUS.md`: tiêu đề đúng việc và bảng tra cứu gọn

**Việc làm (chỉ tài liệu).**
1. **Sửa tiêu đề sai việc:** mục "## Mục lục bàn giao" thật ra đang chứa **ba bàn giao**, không phải mục lục — nay là
   "## Bàn giao gần nhất", đúng như câu quy ước ở đầu tệp.
2. **Thêm bảng tra cứu 4 dòng** thay vì liệt kê 41 tệp: theo tháng, kèm số tệp, số mục và khoảng mã việc lấy từ
   tiêu đề `### #N`. Kèm **một lệnh grep** để tìm nhanh một mã việc.
3. **Nói rõ chỗ không trích được:** vài tệp lưu trữ đầu dùng định dạng tiêu đề khác, nên cột "khoảng mã" để trống
   thay vì đoán.
4. Chuyển bàn giao cũ nhất (#463) sang `docs/handoff/status/2026-12-14.md`, giữ đúng luật "3 mục gần nhất".

**Đã kiểm.** `grep -n "^### " docs/STATUS.md` = **3** mục (#466 · #465 · #464) · `### #463` có **1** lần trong tệp
lưu trữ, **0** lần trong `docs/STATUS.md` · bảng tra cứu khớp số đếm thật: **41** tệp (12 tháng 10 · 21 tháng 11 ·
7 tháng 12 · 1 không ngày), **296** mục.

**Một lỗi tự gây ra trong chính lượt này (ghi lại vì đáng nhớ).** Lần dựng tệp đầu tiên cắt đầu tệp bằng
`s[:starts[0]]` — chỉ số **dòng** dùng như chỉ số **ký tự**, nên tiêu đề bị cắt còn "# Trạng t" và mục #466 mất
chữ. Cổng duy nhất bắt được là `grep -n "^### "` (ra 2 mục thay vì 3). Bài học: sau mỗi lần dựng lại một tệp văn
bản bằng script, **đếm lại tiêu đề** chứ đừng tin là đã ghi đúng.

**Không chạy lại cổng mã:** lượt này không đụng mã, cấu hình hay phiên bản.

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

## Tra cứu bàn giao cũ

Khoảng **#219–#467** nằm trong 41 tệp theo ngày. Bảng dưới chỉ để biết nên mở thư mục nào trước; số mục và khoảng
mã lấy từ tiêu đề `### #N` (vài tệp đầu dùng định dạng khác nên cột khoảng để trống — cứ mở tệp là thấy).

| Tháng | Tệp | Số mục | Khoảng mã | Đường dẫn |
|---|---|---|---|---|
| 2026-10 | 12 | 4 | — | `docs/handoff/status/2026-10-*.md` |
| 2026-11 | 21 | 213 | #219–#251 | `docs/handoff/status/2026-11-*.md` |
| 2026-12 | 7 | 80 | #401–#464 | `docs/handoff/status/2026-12-*.md` |
| (không ngày) | 1 | 0 | — | `docs/handoff/status/undated-070-079.md` |

**Tìm nhanh một mã việc:** `grep -rn "^### #449" docs/handoff/status/ docs/STATUS.md`

**Quyết định kỹ thuật (#57–#467):** `docs/DECISIONS.md`, cộng các tệp trong `docs/handoff/decisions/`.
