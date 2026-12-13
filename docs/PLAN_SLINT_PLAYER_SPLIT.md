# Kế hoạch tách Slint (app chính) và WebView player — bản rà soát trên mã hiện tại

> Trạng thái: **đề xuất, chưa thực thi**. Mọi con số dưới đây đo từ chính kho mã này (commit `5051ae2`,
> v0.5.9). Mục đích: biến bản kế hoạch kiến trúc thành việc làm được, và chỉ ra chỗ kế hoạch đang **đếm
> thiếu** chi phí.

## 1. Kết luận

Đồng ý hướng đi. Ba điểm phải sửa so với bản kế hoạch ban đầu:

1. **Đổi thứ tự hai nửa đầu.** Player tách ra được **ngay hôm nay**, không phụ thuộc Slint: nó là một
   executable Tauri thứ hai nhận snapshot và trả kết quả. Làm nó trước sẽ chứng minh IPC, snapshot và
   vòng đời tiến trình trên sản phẩm thật, trong khi Slint vẫn chỉ là prototype. Bản kế hoạch đặt
   "prototype Slint" trước "player" — hai việc độc lập, nhưng player cho giá trị đo được sớm hơn và
   **giữ nguyên giá trị kể cả khi Slint bị bỏ**.
2. **"Phase 3 — tách backend Rust khỏi Tauri" phần lớn đã xong.** Nghiệp vụ lưu trữ đã chạy trong
   `deno_core` (V8 nhúng), sau một lớp tên lệnh ổn định (`library:…`, `lesson:…`, `scene:…`). Cần **đo
   lại phần còn dính Tauri** (dialog chọn tệp, cửa sổ, event) chứ không cần "tách lại từ đầu".
3. **Kế hoạch chưa tính chi phí thay bộ kiểm thử.** 90+ cổng UI của dự án chạy bằng CDP (DevTools) trên
   WebView2. Slint **không có CDP**. Đây là hạng mục lớn nhất và rủi ro nhất của cả dự án, và nó phải
   nằm trong Phase 1 (prototype phải kèm một cổng test tự động chạy được), không phải phát hiện ở Phase 4.

## 2. Số đo hiện trạng

| Hạng mục | Số đo | Ghi chú |
| --- | --- | --- |
| Lệnh Tauri đã đăng ký | **108** | `generate_handler!` trong `src-tauri/src/lib.rs` |
| Rust (dòng) | **40 846** | `src-tauri/src/**` |
| Renderer TypeScript | **82 tệp / 32 638 dòng** | toàn bộ giao diện quản lý hiện nằm ở đây |
| Script nạp trong `src/index.html` | **96 thẻ `<script>`** | thứ tự nạp là hợp đồng (`renderer-load-order.test.ts`) |
| Game engine | **11 tệp / 6 543 dòng** | `src/renderer/features/games/**` |
| Nghiệp vụ/lưu trữ chạy trong V8 nhúng | `deno_core 0.413` + `bundle.js` | `library-ops`, `lesson-ops`, `scene-ops`, `files-ops` |
| Tệp nghiệp vụ dùng DOM | **24 / 75** | chủ yếu là `localStorage`/`document` trong `lesson-*`, `types.ts` |
| Cổng kiểm UI (CDP) | **88 tệp** `tests/ui/*.js` | không có tương đương trên Slint |
| Migration SQLite | 2 tệp + migration tăng dần trong `lesson-store.ts` | dữ liệu thuộc quyền app chính |

Hệ quả trực tiếp:

- "Bỏ WebView khỏi giao diện quản lý" = **viết lại 32,6k dòng UI** sang `.slint`, không phải chuyển.
  Một dòng CSS hiện tại thường không có tương đương 1-1; đây là thay đổi **hành vi**, không phải cú pháp.
- Engine (6,5k dòng) **dùng chung trạng thái toàn cục của renderer**: 388 lần đọc `state.`, 122 lần
  `escapeHtml(`, 21 lần `toast(`, 5 lần `desktop.call(`. Player phải cấp lại đúng những thứ này qua một
  "host" nhỏ, nếu không engine sẽ kéo cả shell theo.
- `.egame` và SQLite đã nằm sau `deno_core`: đổi UI **không** phải đổi định dạng. Đó là tài sản lớn nhất
  của kiến trúc hiện tại và là lý do kế hoạch này khả thi.

## 3. Ma trận chức năng (Phase 0)

Cột "Đích" = `Slint` (UI native), `Player` (WebView), `V8` (nghiệp vụ TS trong `deno_core`), `Rust`.
Cột "DOM?" = chức năng có **cần** DOM hay chỉ đang dùng DOM vì cả UI ở đó.

| # | Nhóm chức năng | Màn hình hiện tại | Dữ liệu đọc/ghi | Lệnh / nghiệp vụ | DOM? | Đích |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | Vỏ app, sidebar, điều hướng | `index.html` + `core/controller.ts` | `state.page` | — | **Có** (điều hướng bằng DOM) | Slint |
| 2 | Trạng thái AI, tài khoản, thông báo | `features/account.ts`, `ai-status.ts` | `settings`, Supabase | `account:*`, `ai:*` | Có | Slint |
| 3 | Thư viện: danh sách, tìm, lọc, phân trang | `pages/library.ts` | `games` | `getLibrary`, `deleteGames` | Có | Slint |
| 4 | Nhập/xuất `.egame` | `features/game-illustration?` → `game-package-ops` | tệp | `exportGame`, `importGame` | **Không** | V8 + Rust (dialog ở Slint) |
| 5 | Chọn nhiều, xoá nhiều, xác nhận | `pages/library.ts` | `games` | `deleteGames` | Có | Slint |
| 6 | Giáo án: nhập tệp, danh sách, phân tích | `pages/lesson-plans.ts` | `lesson_documents`, `lesson_analyses` | `lesson:library`, `importDocument` | Có (khung chat, kéo-thả) | Slint + V8 |
| 7 | Khung chat giáo án | `features/lesson-chat.ts` | `lesson_chats`, `lesson_chat_messages` | `sendLessonChat` | Có | Slint |
| 8 | Dự án tạo game (wizard) | `pages/create-wizard.ts` | `game_projects` | `saveProjectDraft`, `listProjects` | Có | Slint + V8 |
| 9 | Sinh nội dung bằng AI (kèm huỷ, tiến trình) | `features/cloud-generation.ts` | `ai_tasks`, `ai_generation_cache` | `ai:*` | Có | Slint + V8 |
| 10 | Trình chỉnh sửa trò chơi | `features/editor/**` | `games` | `saveGame` | Có | Slint + V8 |
| 11 | Bài học trò chơi (nhiều chặng) | `pages/lesson-games.ts` | `game_lessons`, `game_lesson_progress` | `lesson:*` | Có | Slint + V8 |
| 12 | **Chơi game** | `features/games/**` | snapshot trong RAM | không đọc DB | **Có** (engine, âm thanh, fullscreen) | **Player** |
| 13 | Lịch sử kết quả | `pages/sessions.ts` | `sessions` | `getSessions`, `saveSession` | Có | Slint (đọc) + app chính ghi |
| 14 | Trình chiếu / LAN | `features/presentation*`, `src/presentation` | snapshot | `presentation:*` | **Có** (Web API) | Player (quyết định riêng — xem §7) |
| 15 | Cài đặt, khoá AI, model local | `pages/settings.ts` | `settings`, `secrets` | `settings:*` | Có | Slint; bí mật **chỉ Rust** |
| 16 | Cập nhật ứng dụng | `features/*update*` | — | Tauri updater | Không | Rust + Slint |

Điểm rút ra: **chỉ #12 và #14 thật sự cần WebView**. 14 nhóm còn lại đang dùng WebView vì toàn bộ UI
ở đó. Đây chính là ranh giới của dự án.

## 4. Hợp đồng IPC Slint ↔ Player (đề xuất cụ thể)

Không HTTP, không cổng mạng. Named pipe một chiều-theo-lượt, JSON Lines:

```
pipe name: \\.\pipe\edugame-player-<sessionId>   (sessionId = 16 byte ngẫu nhiên, hex)
chiều:     app chính là SERVER, player là CLIENT (player ngắn sống, không giữ tài nguyên)
```

Thông điệp (mỗi dòng một JSON object, `type` bắt buộc):

| `type` | Từ | Trường | Ghi chú |
| --- | --- | --- | --- |
| `hello` | player | `protocol: 1`, `sessionId` | Player nói phiên bản giao thức; app từ chối nếu khác |
| `open` | app | `sessionId`, `gameId`, `game`, `settings`, `startedAt` | `game` = `EducationalGame` **đã xác thực** (cùng hàm kiểm định đang dùng khi lưu) |
| `ready` | player | `sessionId`, `engineVersion` | App bắt đầu tính timeout chơi |
| `progress` (tuỳ chọn) | player | `sessionId`, `stageIndex` | Cho bài học nhiều chặng: app ghi `game_lesson_progress` |
| `result` | player | `sessionId`, `gameId`, `outcome`, `score`, `maxScore`, `correct`, `total`, `startedAt`, `completedAt`, `details` | `details` giữ nguyên chỗ cho LAN/trình chiếu |
| `error` | player | `sessionId`, `message` | Player không được crash im lặng |

Luật:

1. **`result` mang đúng payload mà `saveSession` đang nhận hôm nay** (`src/renderer/features/results.ts`
   → `resultSessionPayload`). App chính kiểm lại `sessionId` + `gameId` rồi mới ghi. Player **không**
   mở SQLite, không biết đường dẫn DB.
2. **Khoá phiên**: `sessionId` sinh ở app chính, không truyền qua dòng lệnh, không ghi ra đĩa. Player nhận
   nó trong `hello`/`open` qua pipe — nên kết quả không thể bị gán nhầm phiên.
3. **Timeout ba tầng**: (a) 10 s không `hello` ⇒ kill; (b) 30 s không `ready` ⇒ kill; (c) 2 h không `result`
   ⇒ hiện hộp thoại trong app chính, mặc định **giữ** tiến trình (một tiết học có thể dài).
4. **Một cửa sổ chơi**: app từ chối `open` thứ hai khi phiên trước chưa đóng (đúng như kế hoạch).
5. Player chết ⇒ app chính vẫn sống, hiện "Ván chơi đã đóng" + nút "Chơi lại"; **không** ghi kết quả dở.

## 5. Player được phép và không được phép

Được: nhận `game` snapshot, chạy 5 engine, ghi kết quả, mở fullscreen, phát âm thanh.

Không được: đọc/ghi SQLite, đọc đường dẫn tuỳ ý, gọi AI, giữ khoá Supabase/provider, mở devtools ở bản
phát hành, nhận `file://` ngoài thư mục tài nguyên của chính nó, tải bất cứ thứ gì qua mạng.

Gói player chỉ chứa: `index.html` tối giản + `features/games/**` + `shared.ts` tối thiểu + CSS/font/asset
của sân chơi. **Không** chứa `pages/**`, `features/editor/**`, `features/wizard/**`, `features/account.ts`.

## 6. Giấy phép Slint — đã xác nhận, có một ràng buộc

Slint là **ba giấy phép, chọn một**: GPLv3 · Royalty-free 2.0 · Thương mại.

- Dự án này là **desktop proprietary** (miễn phí + bản trả tiền, không phải thiết bị nhúng) ⇒ dùng được
  **Royalty-free 2.0, $0**, với điều kiện **ghi công**: hiện `AboutSlint` trong hộp "Giới thiệu" **hoặc**
  đặt badge Slint trên trang tải bản phát hành.
- Nếu sau này có bản **máy tính bảng/thiết bị chuyên dụng** (embedded) ⇒ phải mua bản thương mại.
- Không được phát hành Slint "trần" như một SDK — không áp dụng ở đây.

Việc cần làm: chọn cách ghi công **trước** khi cam kết, và thêm một dòng vào trang phát hành + hộp Giới
thiệu (đây là thay đổi nhỏ nhưng bắt buộc về pháp lý).

## 7. Ba chỗ kế hoạch còn thiếu (phải quyết trước Phase 2)

1. **Bộ kiểm thử thay CDP.** 88 cổng UI hiện có dựa vào `Runtime.evaluate` trên WebView2. Với Slint phải
   chọn: (a) kiểm qua cây trợ năng (AccessKit) bằng một driver riêng; (b) đưa logic hiển thị ra khỏi UI và
   kiểm bằng unit test (đã làm được với mô hình dữ liệu); (c) chụp hình + so ảnh. Đề xuất: (b) làm nền,
   (a) cho 6 màn hình chính. **Nếu không quyết, Phase 4 sẽ dừng ở đây.**
2. **Tiếng Việt và DPI trên Slint.** Dấu tiếng Việt (chữ ghép) và 125 %/150 % là hai thứ phải đo trong
   prototype, bằng chính văn bản thật của giáo án (tên tệp dài, câu có dấu nặng + dấu mũ).
3. **Trình chiếu/LAN.** Hai chức năng này dùng Web API (màn hình phụ, WebSocket nội bộ). Chúng **không**
   thuộc "quản lý", nên có thể ở lại player hoặc thành tiến trình thứ ba. Phải quyết trong Phase 5, không
   để trôi tới lúc gỡ renderer.

## 8. Thứ tự đề xuất (thay cho 6 giai đoạn)

| Nhát cắt | Nội dung | Tiêu chí dừng (đo được) | Cỡ |
| --- | --- | --- | --- |
| **S1. Player tách rời, trên vỏ Tauri hiện tại** | exe `edugame-player`, named pipe, snapshot, kết quả ghi qua app chính | Mở app không có tiến trình player; bấm "Chơi" mở đúng 1 tiến trình; đóng ván ⇒ tiến trình biến mất; kết quả vào `sessions` đúng schema; 5 loại game chơi được; app sống khi player bị kill | **M** (~1 tuần) |
| **S2. Prototype Slint + quyết định** | Thư viện (danh sách/tìm/lọc) + editor form + theme + DPI + một cổng test tự động | Làm được việc thật trên dữ liệu thật; tiếng Việt + 125/150 % đạt; có cách kiểm tự động; đo binary/RAM/khởi động | **M** |
| **S3. Tách service Rust khỏi Tauri** | `LibraryService`, `LessonService`, `AiService`, `PlayerService`, `SessionService` gọi được **không** cần WebView | Unit test Rust chạy trên service; app Tauri cũ vẫn xanh; `.egame` và SQLite không đổi | **M** |
| **S4. Slint: vỏ + thư viện + cài đặt** | thay 4A–4C | Ba trang chạy trên dữ liệu thật, parity với bản cũ | **L** |
| **S5. Slint: editor + wizard** | thay 4D–4E | Sửa/lưu 5 loại game + dự án nháp cũ mở đúng bước | **L** |
| **S6. Rollout** | chạy song song, so fixture, đổi mặc định, giữ đường quay lại | 6 tiêu chí parity + cài mới/cập nhật/offline | **M** |

Ước lượng thô: **S1–S3 ≈ 3–4 tuần** (một người, có bộ test hiện tại làm lưới an toàn). **S4–S6 là phần
lớn** và chỉ nên bắt đầu sau khi S2 trả lời được câu hỏi về bộ kiểm thử.

## 9. Rủi ro và cách theo dõi

| Rủi ro | Dấu hiệu sớm | Cách xử lý |
| --- | --- | --- |
| Viết lại UI tốn gấp đôi dự kiến (32,6k dòng) | S2 chậm hơn kế hoạch >50 % | Cắt phạm vi: Slint chỉ cho Thư viện + Cài đặt; editor giữ WebView tạm (một cửa sổ riêng) |
| Mất bộ kiểm thử ⇒ hồi quy âm thầm | Không có cổng tự động nào cho Slint sau S2 | Không cho S3 bắt đầu khi S2 chưa có 1 cổng chạy được |
| Tiếng Việt/DPI sai | Dấu bị lệch, chữ cắt ở 125 % | Prototype dùng **văn bản thật** của giáo án, không dùng "Lorem ipsum" |
| OOM/khởi động chậm vì thêm V8 vào app chính | thời gian mở > 2 s | Đo ngay ở S3; nếu cần, chuyển dần ops sang Rust |
| Hai tiến trình cùng SQLite | khoá ghi, dữ liệu lệch | Đã chốt trong thiết kế: chỉ app chính ghi |
| Player crash giữa tiết học | giáo viên mất điểm của cả lớp | Player gửi `progress`; app chính lưu tạm sau mỗi chặng |

## 9b. Trạng thái S1 (đã làm — #423)

Nhát cắt **S1.1** đã xong và được đo bằng cổng `tests/ui/ui-player-process-check.js` **11/11**:

| Việc của S1 | Trạng thái |
| --- | --- |
| Mở app chính không có tiến trình chơi | ✅ 1 tiến trình |
| Bấm chơi mở đúng một tiến trình riêng | ✅ `--player`, đếm bằng `Get-CimInstance` |
| Snapshot đi qua IPC, không qua dòng lệnh/tệp/đĩa | ✅ stdin của tiến trình con |
| Player không có quyền thư viện/SQLite/AI | ✅ chỉ 3 lệnh được đăng ký |
| Kết quả do app chính ghi, đúng schema phiên | ✅ `library:save-session`, đọc lại bảng phiên |
| Đóng/kết thúc ⇒ tiến trình chết | ✅ |
| Kill giữa ván ⇒ app chính sống, không mất dữ liệu | ✅ |
| Một cửa sổ chơi | ✅ ván thứ hai bị từ chối |
| **Năm engine chạy trong player** | 🟡 S1.2a xong cho `quiz` (engine thật, #424); 4 loại còn lại chưa đo |
| **Nút "Chơi" của sản phẩm dùng player** | 🟡 #425: kênh façade đã có; **nút chưa đổi** (S1.3) |
| **Tỉa tài nguyên + `.exe` riêng** | ❌ S1.3 |
| **Đo thời gian mở cửa sổ chơi** | ✅ #425: **4 111 ms** (façade → engine hiện câu hỏi đầu) |

Hai quyết định thực thi khác bản kế hoạch, có ghi trong `DECISIONS #423`: IPC dùng **stdio của tiến trình con**
thay cho named pipe (chặt hơn, không cần crate WinAPI), và player hiện là **cùng một `.exe` ở chế độ `--player`**
(chưa tách crate cho tới khi tài nguyên được tỉa).

## 10. Việc làm ngay (đề xuất đợt tới)

1. Viết `tests/ui`-tương đương **chưa cần**: trước hết thêm một cổng cho player ở S1 (đo bằng chính CDP
   của player — nó vẫn là WebView2, nên bộ test hiện tại dùng lại được **nguyên vẹn**).
2. Chốt hợp đồng `result` bằng một test unit so `resultSessionPayload` với schema player.
3. Chọn cách ghi công Slint (badge ở trang phát hành là rẻ nhất) và ghi vào `docs/THIRD_PARTY_NOTICES.md`.
