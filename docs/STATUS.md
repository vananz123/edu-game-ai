# Trạng thái dự án

Bàn giao mới nhất nằm ngay trong file này (**3 mục gần nhất**). Mục cũ hơn chuyển sang
`docs/handoff/status/<YYYY-MM-DD>.md` — mỗi ngày một tệp, thêm vào cuối tệp của ngày đó.

**Quy ước:** sau mỗi việc, chèn bàn giao mới ngay dưới tiêu đề "Bàn giao gần nhất"; nếu quá 3 mục, chuyển mục cũ
nhất vào tệp lưu trữ đúng ngày của nó (kiểm bằng `grep -n "^### " docs/STATUS.md` để chắc không lặp thứ tự).

## Bàn giao gần nhất

### #468 — Đăng ký `check:race-treasure-ui` (cổng có tệp nhưng chưa có lệnh)

**Mã đã đổi:** `package.json` (+1 lệnh), `tests/ui/ui-race-treasure-check.js` (chú thích cách chạy).

1. **Chạy cổng trên app dựng mới trước đã:** `WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS=--remote-debugging-port=9471`,
   hồ sơ `EDUGAME_USER_DATA` mới, binary `src-tauri/target/release/edugame-studio-tauri.exe` → **18/18**.
2. **Đối chứng âm (bắt buộc trước khi đăng ký):** tiêm `.game-stage { overflow: hidden }` → **17/18, exit 1**, đúng
   dòng `treasure: stage is a scroll container — hidden`; nạp lại trang → **18/18**. Cổng chứng minh được nó ĐỎ.
3. **Đăng ký:** `"check:race-treasure-ui": "node tests/ui/ui-race-treasure-check.js"` — chạy lại qua npm đúng **18/18**.
4. **Sửa chú thích sai vỏ trong chính cổng:** đầu tệp vẫn hướng dẫn `npx electron . --remote-debugging-port=…`
   (app là Tauri/WebView2) → nay ghi lệnh Tauri + biến môi trường, kèm câu đối chứng âm để lần sau khỏi đoán.
5. **Đóng hai dòng nợ sai trong `docs/ROADMAP.md`** (#207a, #208d): nay chỉ còn các dụng cụ `tests/manual/` (nợ
   #203e) là chưa có lệnh.

**Lệnh đã chạy:** cổng `18/18` (hai lần, trước và sau khi đăng ký) · đối chứng âm `17/18` · `check:ui-test-syntax`
**92 tệp, 0 lỗi** · `npm run check` sạch · `npm test` **132/132**.

**Còn mở:** cổng này mới đo ở viewport CDP (một máy), **chưa** đo trên máy chiếu thật — nợ #207b/c giữ nguyên.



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

## Tra cứu bàn giao cũ

Khoảng **#219–#468** nằm trong 41 tệp theo ngày. Bảng dưới chỉ để biết nên mở thư mục nào trước; số mục và khoảng
mã lấy từ tiêu đề `### #N` (vài tệp đầu dùng định dạng khác nên cột khoảng để trống — cứ mở tệp là thấy).

| Tháng | Tệp | Số mục | Khoảng mã | Đường dẫn |
|---|---|---|---|---|
| 2026-10 | 12 | 4 | — | `docs/handoff/status/2026-10-*.md` |
| 2026-11 | 21 | 213 | #219–#251 | `docs/handoff/status/2026-11-*.md` |
| 2026-12 | 7 | 81 | #401–#465 | `docs/handoff/status/2026-12-*.md` |
| (không ngày) | 1 | 0 | — | `docs/handoff/status/undated-070-079.md` |

**Tìm nhanh một mã việc:** `grep -rn "^### #449" docs/handoff/status/ docs/STATUS.md`

**Quyết định kỹ thuật (#57–#468):** `docs/DECISIONS.md`, cộng các tệp trong `docs/handoff/decisions/`.
