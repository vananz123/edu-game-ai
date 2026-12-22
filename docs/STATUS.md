# Trạng thái dự án

Bàn giao mới nhất nằm ngay trong file này (**3 mục gần nhất**). Mục cũ hơn chuyển sang
`docs/handoff/status/<YYYY-MM-DD>.md` — mỗi ngày một tệp, thêm vào cuối tệp của ngày đó.

**Quy ước:** sau mỗi việc, chèn bàn giao mới ngay dưới tiêu đề "Bàn giao gần nhất"; nếu quá 3 mục, chuyển mục cũ
nhất vào tệp lưu trữ đúng ngày của nó (kiểm bằng `grep -n "^### " docs/STATUS.md` để chắc không lặp thứ tự).

## Bàn giao gần nhất

### #485 — Văn bản Store listing (Tiếng Việt + English) + cổng kiểm độ dài

**Đã làm:** viết `docs/store/STORE_LISTING.md` đủ các ô Partner Center cho hai ngôn ngữ: tên hiển thị, mô tả ngắn
(138 / 125 ký tự), mô tả dài (2871 / 2904), tính năng (12 mục, dài nhất 108 / 117), "có gì mới" 0.5.14 (427 / 446),
từ khoá (7 từ), bản quyền, email hỗ trợ, yêu cầu hệ thống. Nội dung chỉ nêu thứ có trong mã (6 kiểu trò chơi đúng tên
`template.*`, 5 cách tính điểm, bài học nhiều chặng, ngoại tuyến, trình chiếu, SQLite, `.egame`, không quảng cáo/SDK
theo dõi, AI tuỳ chọn, 2 ngôn ngữ).

**Cổng mới:** `scripts/check-store-listing.js` → `npm run check:store-listing` (270 / 10.000 / 20×200 / 1.500 / 7×30,
đủ 5 ô × 2 ngôn ngữ) — **mọi ô trong ngưỡng**; **đối chứng âm** kéo mô tả ngắn lên 338 ký tự → `FAIL — 1 ô quá
ngưỡng` exit 1, hoàn lại xanh.

**Còn thiếu để nộp Store:** Privacy policy URL công khai (bắt buộc), Support URL; bảng cuối tệp liệt kê.

**Bổ sung (#485b):** `docs/store/icon-300x300.png` (300×300, 39.959 B, thu từ `icon.png` 512×512, đã xem bằng vision)
+ bản sao `D:\Laptrinh\EduGame-Studio-0.5.14-icon-300x300.png`; bảng icon/ảnh thêm vào mục 2b của
`STORE_LISTING.md`. **Screenshot ≥1366×768 vẫn chưa có.**



### #484 — Phát hành v0.5.14 (dịch Bài học trò chơi)

**Đã làm:** bump 0.5.14 ở 6 chỗ → `npm run build` → `npm run build:tauri` (216 tệp) → `deploy:worker` → `/health` đọc
2 lần = **0.5.14** → `cargo tauri build` → `git log --oneline -1` → tag `v0.5.14` → push → release id **492110014** →
upload asset → tải lại kiểm SHA-256 khớp.

**Gói:** NSIS `EduGame-Studio-0.5.14-x64-setup.exe` **15,82 MiB (16.586.116 B)**, SHA-256
`af4ce80a209cd8e33b4b7ce0305606ef3f9336fc59647a79691fd043a46b8b01` (đã chép ra `D:\Laptrinh\`).
MSIX Store `EduGame-Studio-0.5.14-x64.msix` **23,24 MiB (24.368.147 B)**, SHA-256 `df52b070…0b38c6`,
`Version 0.5.14.0`, identity `VANAN.edugamestudio` / `CN=ABC4998F-…9929`.

**Kiểm trên bản dựng phát hành:** `npm test` **133/133** · chạy exe thật qua CDP: `check:language-ui` **15/15**,
`check:settings-i18n-ui` **34/34**, `check:lesson-games-i18n-ui` **29/29** · release page HTTP 200 ·
`docs/releases/v0.5.14.md`.

**Nợ cũ chưa đổi:** chưa cài thử trên máy thứ hai (cả `/S`), MSIX chưa cài được trên máy này (signtool 0x8007000b),
privacy policy chưa có URL công khai.

### #483 — Tên loại trò + trạng thái chặng + hộp Tổng kết ra tiếng Anh

**Đã làm:** thêm 14 khoá vi + en (tổng **288**) và dùng lại 5 khoá `template.*` cho nhãn loại trò trong Bài học trò
chơi. Hai hàm mới `lessonStageGameLabel()` / `lessonStageStatusLabel()` trong `src/game-engine/game-lesson.ts` tra
**lúc vẽ** (có kiểm tra `typeof i18nText === 'function'` để Node vẫn chạy); thay 15 chỗ gọi bảng hằng (6 ở
`pages/lesson-games.ts`, 9 ở `controller.ts`). Hộp Tổng kết: tiêu đề, dòng "{done}/{total} stages completed · … points…",
4 tiêu đề cột, câu chú thích điểm; hộp Hướng dẫn: tiêu đề.

**Kiểm:** `npm run check` 0 lỗi TS · `npm test` **133/133** · `build` → `build:tauri` → `cargo tauri build --no-bundle`
· cổng `check:lesson-games-i18n-ui` **29/29** · **đối chứng âm** 7/29 exit 1.

**Còn chưa dịch:** 5 đoạn văn dài trong hộp Hướng dẫn, trang sửa bài học (`renderLessonGameEditor`), toast trong
controller; trang Giáo án; các trang khác.

## Tra cứu bàn giao cũ

Khoảng **#219–#485** nằm trong 43 tệp theo ngày. Bảng dưới chỉ để biết nên mở thư mục nào trước; số mục và khoảng
mã lấy từ tiêu đề `### #N` (vài tệp đầu dùng định dạng khác nên cột khoảng để trống — cứ mở tệp là thấy).

| Tháng | Tệp | Số mục | Khoảng mã | Đường dẫn |
|---|---|---|---|---|
| 2026-10 | 12 | 4 | — | `docs/handoff/status/2026-10-*.md` |
| 2026-11 | 21 | 213 | #219–#251 | `docs/handoff/status/2026-11-*.md` |
| 2026-12 | 9 | 98 | #401–#482 | `docs/handoff/status/2026-12-*.md` |
| (không ngày) | 1 | 0 | — | `docs/handoff/status/undated-070-079.md` |

**Tìm nhanh một mã việc:** `grep -rn "^### #449" docs/handoff/status/ docs/STATUS.md`

**Quyết định kỹ thuật (#57–#485):** `docs/DECISIONS.md`, cộng các tệp trong `docs/handoff/decisions/`.
