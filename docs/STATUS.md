# Trạng thái dự án

Bàn giao mới nhất nằm ngay trong file này (**3 mục gần nhất**). Mục cũ hơn chuyển sang
`docs/handoff/status/<YYYY-MM-DD>.md` — mỗi ngày một tệp, thêm vào cuối tệp của ngày đó.

**Quy ước:** sau mỗi việc, chèn bàn giao mới ngay dưới tiêu đề "Bàn giao gần nhất"; nếu quá 3 mục, chuyển mục cũ
nhất vào tệp lưu trữ đúng ngày của nó (kiểm bằng `grep -n "^### " docs/STATUS.md` để chắc không lặp thứ tự).

## Bàn giao gần nhất

### #482 — Dịch trang tạo bài học (+41 khoá) và bẫy `title` bị controller ghi đè

**Đã làm:** +41 khoá vi + en (tổng **274**) trong `pages/lesson-games.ts`: trang con tạo bài học (tiêu đề, phụ đề,
nút Về danh sách, ô Giáo án đã lưu, nút AI + ghép trò + tải tệp + title, ô kéo thả, tên bài học, ô dán nội dung,
nút tạo từ nội dung dán), bảng ghép trò (câu rỗng, "{n} mục", câu hướng dẫn, đếm trò, nút tạo), 3 câu chạy liên
tục, đầu trang bài học đang mở, băng bản nháp (2 câu), nút Lưu/Bỏ, câu hướng dẫn thứ tự, nút Chạy cả bài / Dừng.

**Bẫy:** `title` nút "Tạo bài học từ giáo án (AI)" bị `features/lesson-games/controller.ts` ghi đè lúc chạy → dịch
trong template xong cổng vẫn ra tiếng Việt. Đã dịch cả controller (`lg.fromPlanTitle`, `lg.fromPlanTitleOut`) và
sửa câu tiếng Việt trong gói cho khớp câu thật.

**Kiểm:** `check:ui-test-syntax` 98 tệp · `npm test` **133/133** · `npm run check` sạch · `build` → `build:tauri` →
`cargo tauri build --no-bundle` · cổng `check:lesson-games-i18n-ui` **25/25** (thêm 10 kiểm trang tạo) · **đối chứng
âm** 5/25 exit 1.

**Còn chưa dịch:** `LESSON_STAGE_GAME_LABELS` (tên loại trò, ở `src/game-engine/game-lesson.ts`), hộp Hướng dẫn,
trang sửa bài học, toast trong controller; trang Giáo án và các trang khác.



### #481 — Dịch trang Bài học trò chơi (danh sách + thanh bắt đầu + thẻ chặng)

**Đã làm:** +32 khoá vi + en (tổng 233) trong `src/renderer/pages/lesson-games.ts`: đầu trang, số bài học, nút tạo
bài học mới + title, trạng thái đang tải/lỗi/rỗng, nút Mở bài học / Xoá, thanh bắt đầu (Chơi lại từ đầu / Chơi tiếp /
Bắt đầu, Hướng dẫn, Tổng kết, "Chặng kế tiếp: …"), nút vào chặng theo 5 loại trò, Chơi lại / Tiếp tục / Vào chặng,
"Chưa mở bài học", "Về danh sách bài học", "CHẶNG n", "n phút", "x điểm".

**Bẫy:** `LESSON_STAGE_ENTER_LABELS` là hằng cấp module → gọi `i18nText` trên nó sẽ tính lúc nạp tệp (trước
`applyLocale()`) ⇒ nhãn đông cứng tiếng Việt. Đã đổi thành hàm `lessonStageEnterLabel()` tra lúc vẽ.

**Cổng mới:** `tests/ui/ui-lesson-games-i18n-check.js` → `npm run check:lesson-games-i18n-ui` **15/15**; **đối chứng
âm** 4/15 exit 1. Lệnh đã chạy: `npm run check` sạch · `check:ui-test-syntax` 98 tệp · `npm test` **133/133** · `build`
→ `build:tauri` → `cargo tauri build --no-bundle`.

**Còn chưa dịch:** trang con tạo bài học (chọn giáo án, dán chữ, ghép trò), nhãn loại trò `LESSON_STAGE_GAME_LABELS`,
chế độ chạy liên tục, trang sửa câu hỏi của bài học; trang Giáo án; các trang khác như #479 đã liệt kê.

### #480 — Phát hành v0.5.13 (bản đầu tiên có nút đổi ngôn ngữ)

**Đã làm:** bump 0.5.13 ở 6 chỗ (`package.json`, `package-lock.json`, `tauri.conf.json`, `Cargo.toml`,
`server/index.ts`, `worker/index.ts` + `worker-gateway.test.ts`) → `npm run build` → `npm run build:tauri` (216 tệp) →
`deploy:worker` → `/health` đọc 2 lần = **0.5.13** → `cargo tauri build` → `git log --oneline -1` → tag `v0.5.13` →
push → release id **488678632** → tải asset lên → tải lại kiểm SHA-256.

**Gói:** NSIS `EduGame-Studio-0.5.13-x64-setup.exe` **15,81 MiB (16.583.022 B)**, SHA-256
`2464a42065e77e45f0c40d96b1f4ea24c8f86341f6a89c046c9e0ac53508da01` (đã chép ra `D:\Laptrinh\`).
MSIX Store `EduGame-Studio-0.5.13-x64.msix` **23,23 MiB (24.363.139 B)**, SHA-256 `50f589d9…d7106c`,
`Version 0.5.13.0`, identity `VANAN.edugamestudio` / `CN=ABC4998F-…9929` (chưa ký — đúng cho Store).

**Kiểm trên bản dựng phát hành:** `npm test` **133/133**; chạy exe thật qua CDP: `check:language-ui` **15/15**,
`check:settings-i18n-ui` **34/34**; release page HTTP 200; asset tải lại khớp hash; `docs/releases/v0.5.13.md`.

**Nợ cũ chưa đổi:** chưa cài thử trên máy thứ hai (cả `/S`), MSIX chưa cài được trên máy này (signtool 0x8007000b),
privacy policy chưa có URL công khai.

## Tra cứu bàn giao cũ

Khoảng **#219–#482** nằm trong 43 tệp theo ngày. Bảng dưới chỉ để biết nên mở thư mục nào trước; số mục và khoảng
mã lấy từ tiêu đề `### #N` (vài tệp đầu dùng định dạng khác nên cột khoảng để trống — cứ mở tệp là thấy).

| Tháng | Tệp | Số mục | Khoảng mã | Đường dẫn |
|---|---|---|---|---|
| 2026-10 | 12 | 4 | — | `docs/handoff/status/2026-10-*.md` |
| 2026-11 | 21 | 213 | #219–#251 | `docs/handoff/status/2026-11-*.md` |
| 2026-12 | 9 | 95 | #401–#479 | `docs/handoff/status/2026-12-*.md` |
| (không ngày) | 1 | 0 | — | `docs/handoff/status/undated-070-079.md` |

**Tìm nhanh một mã việc:** `grep -rn "^### #449" docs/handoff/status/ docs/STATUS.md`

**Quyết định kỹ thuật (#57–#482):** `docs/DECISIONS.md`, cộng các tệp trong `docs/handoff/decisions/`.
