# Trạng thái dự án

Bàn giao mới nhất nằm ngay trong file này (3 mục gần nhất). Các bàn giao cũ được lưu ở
`docs/handoff/status/` — mỗi ngày một file, nối thêm vào cuối file của ngày đó khi cần.
Quy ước: sau mỗi việc, chèn bàn giao mới ngay dưới tiêu đề "Bàn giao gần nhất"; nếu quá 3 mục,
chuyển mục cũ nhất vào file lưu trữ đúng ngày của nó và cập nhật mục lục.

## Mục lục bàn giao

### 2026-11-26 — #384 ô chữ cho câu hỏi ĐIỀN TỪ (theo ảnh mẫu của chủ dự án)

- **Yêu cầu:** chủ dự án đưa ảnh một trò chơi khác — đáp án vẽ thành **các ô vuông rời, mỗi ô một
  chữ, nhóm theo từ** (4-3-4-6), bên dưới là ô nhập + "Kiểm tra" + "Gợi ý 0/3" + "Đáp án" — và hỏi
  "phần trả lời câu hỏi theo dạng điền từ, có thể làm tương tự thế này không".
- **Cái đã có:** app đã có hai kiểu câu trả lời chữ (`fill-in-blank`, `short-answer`) với ô nhập,
  nút "Trả lời" và nút "💡 Gợi ý" — thiếu đúng phần **hình dạng đáp án**.
- **Đã làm:** `src/renderer/shared/letter-boxes.ts` (hàm thuần) vẽ ô theo **đáp án**, nhóm theo từ;
  `quiz.ts` chèn hàng ô **chỉ cho `fill-in-blank`** và **đổ chữ theo từng lần gõ, tại chỗ**
  (`input` → `fillLetterBoxes`, không dựng lại sân khấu — đúng bài học nháy của #377). Chốt câu
  xong thì các ô **hiện đáp án đúng** (`revealLetterBoxes`, `is-revealed`), nên một câu sai vẫn dạy
  được điều đúng thay vì chỉ báo đỏ.
- **Ba quyết định, mỗi cái có số:**
  1. **Chỉ `fill-in-blank`, không `short-answer`**: hàng ô *nói ra độ dài đáp án* — với dạng "từ
     khóa" đó là một phần câu đố; với câu trả lời ngắn 5 từ thì nó vừa xấu vừa cho không đáp án.
  2. **Giới hạn 4 từ / 24 chữ**: quá mức đó (đo trên ảnh mẫu) hàng ô không còn là gợi ý mà là bức
     tường chữ.
  3. **Không thêm nút "Đáp án"** như ảnh mẫu: app đã có luật "sai thì đáp án đúng được đánh dấu",
     và một nút tự lộ đáp án giữa câu sẽ phá cách tính điểm.
- **Đếm chữ theo điểm mã** (`Array.from`), không dùng `.length`: "hợp" là 3 ô chứ không phải 4 (dấu
  là một chữ), và đáp án nhiều phương án ("a; b") vẽ theo phương án **ngắn nhất**.
- **Cổng mới `tests/ui/ui-fill-blank-boxes-check.js` — 12/12**, dựng trò trong bộ nhớ rồi đo trên
  màn chơi thật: 2 từ / 8 ô cùng cỡ, khoảng **giữa hai từ 18px > giữa hai chữ 5px**, chia ô 5+3,
  gõ "quang" ⇒ đúng 5 ô có chữ, **cùng một phần tử `.game-stage`** sau khi gõ và hàng ô **không
  đổi hình chữ nhật** (top 531,99 → 531,99; cao 39,60 → 39,60), gõ dài hơn số ô ⇒ `is-over` mà cỡ
  ô không đổi, chốt câu ⇒ ô hiện `quanghợp`, `short-answer` **không** có ô, đáp án 6 từ **không**
  có ô, 0 lỗi JS. **Đã chứng minh cổng biết đỏ:** gán `fillLetterBoxes = () => {}` ⇒ **9/12**.
- **Cổng tối bắt được một lỗi thật của #383:** bảng Ghép cặp trong trình soạn giữ nhãn "Chế độ
  luyện tập — hiển thị gợi ý, không trừ điểm" ở mực `#3f4859` của bản sáng trên `--surface-2` tối =
  **1,7:1** (#383 sửa `.correct-select span`, mà nhãn là `label`). Bề mặt này trước đây được đo *may
  rủi*, tuỳ trò nào đứng đầu thư viện — nay cổng **tự đổi mẫu sang Ghép cặp** rồi mới đo, và đặt
  lại cờ "bẩn" để không chạm hộp thoại rời trang native. `ui-dark-surface-check` **31/31** trên
  **14 bề mặt**.
- **Unit:** `tests/unit/letter-boxes.test.ts` — dấu tiếng Việt là một ô, phương án ngắn nhất, biên
  24 chữ / 4 từ, HTML đúng số ô + `aria-hidden`, và ba chỗ nối với `quiz.ts`. Bộ unit **121/121**.
- **Kiểm lại:** `npx tsc` sạch · unit **121/121** · `npm run check` sạch (81 tệp UI không lỗi cú
  pháp) · `verify:css` **66/66** · `check:renderer-globals` không hàm thiếu (1214 hàm / 9770 chỗ
  gọi) · `check:embedded` **6 217,2 KiB** · `cargo tauri build` OK · `ui-answer-mode-check`
  **219/219** · `ui-play-surface-check` **812/812** · `ui-dark-surface-check` **31/31**.
- **Đo bằng mắt:** `tests/ui/shots/fill-blank-384-typed.png` (đang gõ "quang", 5 ô có chữ, 3 ô
  rỗng) và `tests/ui/shots/fill-blank-384-revealed.png` (ô hiện đáp án) — ảnh đầu được một mô hình
  thị giác xác nhận "khớp kiểu ô của ảnh mẫu, bố cục sạch".
- **Chưa đo:** theme tối của chính hàng ô (sân chơi cố ý giữ bảng màu sáng cho trình chiếu, nên ô
  cũng sáng — đã đo computed style, chưa xem ảnh); hàng ô trên máy chiếu 1920 và trên cửa sổ thấp
  ≤600px; chưa ai gõ thật một câu điền từ trên lớp.
- **#384b — chủ dự án nhìn bản đầu: "ô chữ nhỏ quá, to thêm hình vuông như trong mẫu".** Ô cũ
  **30×40** (clamp 24–34 × 32–44, chữ 15–21px, viền 2px, bo 8px) — tỉ lệ 0,75 nên trông như ô nhập
  liệu chứ không phải ô chữ trò chơi. Ô mới **49×56px** ở 1366 (clamp 40–58 × 46–64), chữ 22–32px,
  viền 3px, bo 12px ⇒ **cao hơn dòng chữ câu hỏi** và gần vuông (tỉ lệ 1,14); khoảng giữa hai từ
  **22px** > giữa hai chữ **8px**. Ở 1024px còn **40×46**, không tràn ngang.
- **Một lỗi đo tự bắt được:** viền ô rỗng dùng `--line` chỉ **1,2:1** trên nền thẻ — ảnh chụp cho
  thấy ba ô trống gần như biến mất. Đổi sang `color-mix(in srgb, var(--text) 40%, var(--line))` ⇒
  **2,85:1**. Lần đo đầu của cổng báo **20,92:1** vì `color-mix` tính ra dạng `color(srgb …)` và
  regex số đọc thành 0..1 — đã đổi sang **tô màu ra canvas rồi đọc điểm ảnh**, nên con số không
  còn phụ thuộc cú pháp màu.
- **Cổng lên 15/15** với ba phép đo mới (cỡ ô ≥38×44 và cao ≥ rộng; viền ô rỗng ≥2,2:1; 1024px
  không tràn ngang). **Chứng minh đỏ được:** chèn style ép ô về 24×32 và viền `--line` ⇒ **12/15**.
  Hàng ô vẫn vừa sân chơi ở 1366×768: đáy `.game-stage` **697px** trên khung **700px**, không
  cuộn dọc.
- **Chưa đo:** hàng ô trên máy chiếu 1920 và trên cửa sổ thấp ≤600px; chưa ai gõ thật một câu điền
  từ trên lớp; theme tối của chính hàng ô.
- **#384c — nút "👁 Đáp án" (chủ dự án: "cho tính năng hiển thị đáp án để giống với mẫu").** Nút chỉ
  đặt ở câu điền từ có hàng ô. Bấm ⇒ các ô hiện đáp án, **ô nhập được điền sẵn rồi khoá**, nút tự
  tắt và đổi nhãn "👁 Đã hiện đáp án", mở nút "Câu tiếp theo →". **Không có đường tính điểm thứ
  hai:** nó đi đúng đường của "Bỏ qua câu này →" (`endAnswerTurn(turn, {skipped:true})`) nên sổ ghi
  **một dòng 0 điểm** với `revealedAnswer: true` — không phải dòng "sai", không đổi nhà, không quay
  lượt đội, không trừ điểm Luyện tập.
- **Ba lần đặt câu "không tính điểm", hai lần bị ảnh chụp bắt:** (1) chèn một dòng mới dưới hàng nút
  ⇒ **bị cắt ở đáy modal** và đè dòng đếm từ; (2) thay chữ dòng gợi ý đáy sân chơi (`.stage-tip`)
  ⇒ đo được `tip.bottom 673` so với `modal.bottom 665` — **cắt đúng 8px**, không đọc được; (3) đặt
  cạnh các ô nhưng `flex-basis:100%` ⇒ đáy sân chơi **697 → 737** trên khung 700. Bản chốt: chú
  thích **cùng hàng** với các ô (`nowrap`), đáy sân chơi **697 → 697**, chú thích đáy **542** so với
  modal **663** — không cắt, không thêm hàng.
- **Cổng mới `tests/ui/ui-answer-reveal-check.js` — 13/13:** nút có mặt + nhãn; trước khi bấm ô rỗng
  và dùng được; bấm ⇒ ô hiện `quanghợp` + `is-revealed`; **ô nhập = "quang hợp" và hàng thêm = 0**;
  chú thích **không bị cắt** (so đáy chú thích với đáy modal); khoá cả ba nút; nhãn tự đổi; nút đi
  tiếp hiện đúng nhãn; **sổ đúng 1 dòng, 0 điểm, `revealedAnswer: true`**; bảng điểm 0; bấm đi tiếp
  sang câu 2 (ô 3, sổ vẫn 1); `short-answer` không có nút. **Chứng minh đỏ được:** thay
  `revealTextAnswer` bằng bản chỉ tô ô ⇒ **5/12** (bảy check đỏ).
- **Kiểm lại:** `tsc` sạch · unit **121/121** · `npm run check` sạch · `verify:css` **66/66** ·
  `check:renderer-globals` 0 hàm thiếu (1215 hàm / 9794 chỗ gọi) · `ui-answer-mode-check`
  **219/219** · `ui-fill-blank-boxes-check` **15/15** · `ui-fullscreen-check` **20/20** ·
  `ui-fullscreen-answer-stable-check` **13/13**.
- **Ảnh:** `tests/ui/shots/fill-blank-384-reveal.png` (mô hình thị giác xác nhận "không còn gì bị
  cắt/đè").
- **Chưa đo:** bấm "Đáp án" bằng tay trước lớp thật; và trình chiếu ở 1920 / cửa sổ thấp.

### 2026-11-26 — #383 giao diện tối: hết "chỗ trắng", bảng màu dịu lại, chữ đọc được

- **Yêu cầu (nguyên văn):** "giao diện tối khá tệ, có nhiều chỗ bị trắng, và dùng màu không đẹp".
- **Đo trước khi sửa (1366x768, quét cả 7 trang):** **63 phần tử nền sáng** — không rải rác, mà
  thuộc đúng **bốn lớp component chưa bao giờ có bản tối**: `.btn-secondary` **16×** (nền #fff ⇒
  nút trắng giữa nền tối), `.quick-action` **6×** (mỗi tấm 18 839px², cả cột "Dự án đang làm"
  trắng), `.quick-icon`/`.quick-copy`, và `.d-badge-secondary` của daisyUI.
- **Quét tiếp ra ba họ lớn hơn nữa:** `.wizard-item-*` ở bước 4 (**120 233px² mỗi thẻ**, năm
  thẻ); `.field` ở bước "Cấu hình" (**7 ô nhập trắng** + nhãn `.field label` #3f4859 = **1,87:1**,
  gần như không đọc được); trang Chỉnh sửa: `.editor-art-slots` **156 581px²** #fafbfe và ba ô chữ
  câu hỏi ở **1,32:1** (mực #263047 trên nền trong suốt ⇒ nền tối). Thêm `.correct-select span`
  ("Thời gian (giây)") 2,33:1 và `.tag` chip #f5f6fa.
- **Bảng màu tối được làm dịu (đây là phần "màu không đẹp"):** nền `#0f1220 → #0d111c` (bớt tím,
  phân tầng rõ hơn), `--panel #171b2e → #151a29`, `--line #2a3148 → #252d42`, mực `#e8eaf2 →
  #e9edf8`, phụ chú `#a0a7bc → #a6b0c7` (chữ 11–12px ở theme tối là chỗ đọc mệt nhất), bốn tầng
  `--surface-*` theo cùng thang.
- **Một bug dữ liệu lộ ra trong ảnh:** thẻ trò chơi in ra chip đúng chữ **"null"** (một bản ghi cũ
  lưu chuỗi `"null"` vào `subject`, và `value || fallback` không bắt được chuỗi khác rỗng). Thêm
  `realText()` trong `shared.ts`: bốn chữ của sự thiếu (`null`/`undefined`/`none`/`n/a`) coi là
  rỗng; áp cho môn học, lớp, bài học.
- **Hai lần tự bắt lỗi của chính mình:**
  1. `[data-theme="dark"] .field select { border-color: var(--line) }` (specificity 0,2,1) **thắng**
     `dark:border-[#334155]` của markup ⇒ `ui-dark-theme-check` đỏ ngay (`#localModelSelect` đổi
     viền). Đã bỏ `border-color` khỏi rule đó — đúng cái bẫy đã ghi sẵn trong `shell.css`.
  2. Bảng dịch màu cũ **ghim** `--muted` về bảng sáng trong `.quick-action` để giữ nó là "hòn đảo
     sáng" (#181). Khi tấm đó thành tối, chữ 12px ra `#5f6a7d` trên `#151a29` = **2,9:1**. Đã đảo
     quyết định đó, kèm lý do và số đo.
- **Cổng mới `tests/ui/ui-dark-surface-check.js` — 29/29 (sau đó 25/25 ở lần chạy thứ hai):** bật
  theme tối rồi đi qua **13 bề mặt thật** (7 trang + 5 bước wizard + trình soạn + modal tài khoản +
  hộp thoại `askText` của #381), đòi **0** phần tử nền sáng (luminance > 0,35, ≥ 800px²) và **0**
  chữ dưới **4,5:1**. Nền được **tính alpha** trộn từ `<body>` xuống — đọc thẳng `backgroundColor`
  từng báo nhầm 31 chỗ ở "Dự án của tôi" chỉ vì chip `rgba(255,255,255,.06)`. Cổng **từ chối chạy**
  nếu không bật được theme tối, và kiểm lại theme sau mỗi bề mặt.
- **Unit mới `tests/unit/real-text.test.ts`:** 4 chữ của sự thiếu + 5 giá trị thật (kể cả `0`) + ba
  chỗ dùng trong thẻ. (Nó bắt luôn lỗi **trong lời chú thích** của tôi — cùng cái bẫy #381.)
- **Sửa thêm một cổng phụ thuộc dữ liệu:** `ui-lesson-page-check` đỏ 2/21 khi kho giáo án **trống**
  (nó cần danh sách dài để đo cuộn) ⇒ nay cổng **tự tạo 14 tài liệu tổng hợp** và tự dọn; 23/23,
  chạy hai lần liên tiếp đều xanh, và `leftovers === 0`.
- **Kết quả đo:** `tsc` sạch · unit **120/120** · `npm run check` sạch · `verify:css` **66/66** ·
  `check:renderer-globals` 0 undefined (**1 207** hàm, **9 739** call site) · `check:embedded`
  **6 217,2 KiB** · `cargo tauri build` OK · `ui-dark-surface-check` **29/29** ·
  `ui-dark-theme-check` **toàn bộ qua** · `ui-account-check` **23/23** · `ui-lesson-page-check`
  **23/23** · `ui-motion-check` **19/19**.
- **Ảnh:** `tests/ui/shots/dark/*-after.png` (13 bề mặt) + `report.json`; theme **sáng** cũng chụp
  lại hai bề mặt để chắc không bị lật nhầm (`library-light-after.png`,
  `wizard-configure-light-after.png`).
- **Chưa đo:** theme tối của **sân chơi** (`.modal[data-player-theme]` — nó có bảng màu theo "thế
  giới" riêng, không thuộc theme app) và của bảng LAN/trình chiếu; chưa thử `prefers-color-scheme`
  của Windows ở chế độ "Theo hệ thống".

### 2026-11-26 — #382 phát hành v0.5.7

- **Vì sao có bản này:** #378–#381 sửa bốn lỗi người dùng báo trực tiếp (lời mời khung chat rỗng,
  kích thước ô đáp án khi trả lời, "Huỷ" vẫn xoá, `prompt()` treo renderer) — bản cài 0.5.6 vẫn
  mang cả bốn.
- **Năm nguồn phiên bản + hai gateway cùng nhảy lên 0.5.7:** `package.json` / `package-lock.json`,
  `src-tauri/Cargo.toml` (+ `Cargo.lock` của chính package), `src-tauri/tauri.conf.json`,
  `GET /health` của `server/index.ts`, `DEFAULT_VERSION` của `worker/index.ts`; test
  `worker-gateway` theo 0.5.7.
- **Worker deploy lại TRƯỚC khi dựng bộ cài:** bundle **811 000 B**, etag `b2d75b89d20d…`,
  `smoke:gateway --expect-version 0.5.7 --pilot` **4/4** (*version=0.5.7*).
- **Chuỗi dựng:** `tsc` sạch · unit **119/119** · `npm run build` · `check:embedded` khớp
  (**6 217,2 KiB**) · `check:pilot` **hai dòng OK** (*"gateway đang chạy là edugame-ai-gateway
  0.5.7 (200)"*, URL trong 57 973 KiB exe) · `cargo tauri build`.
- **Bộ cài:** `EduGame Studio (Tauri)_0.5.7_x64-setup.exe` — **16 413 665 B**, SHA-256
  `2d427e178c31e01745e5646e8e342df3bccb809643a4dd58d8eeeca5767f3283`.
- **Chưa làm được:** kiểm bằng cách **cài thật** (`/S`). Ba lần thử đều treo: tiến trình cài còn
  sống (~16 MB) mà không tạo thư mục đích, registry vẫn `DisplayVersion 0.5.6` ở
  `D:\Temp\eg-install-check`. Đã kill và **không** ghi nhận bản này là "đã cài thử". Bản 0.5.6
  từng cài được bằng đúng lệnh đó, nên nghi vấn nằm ở bước WebView2 bootstrapper của NSIS trên máy
  này, không ở nội dung bộ cài — nhưng **chưa chứng minh**.
- **Tag:** `v0.5.7` (annotated) và commit `cbf4785` đã đẩy lên `origin/main`.
- **⭐ CHƯA tạo được GitHub release:** `POST /releases` ⇒ **403** *"Resource not
  accessible by personal access token"*, header `x-accepted-github-permissions:
  contents=write` — `GH_TOKEN` trong `.env` là token fine-grained **không có quyền
  Contents: write**. Nội dung release đã soạn sẵn ở `docs/releases/v0.5.7.md` để dán
  vào trang tạo release, hoặc để một token có `contents=write` đăng bằng API.
- **Đường phát đã kiểm:** `GET /health` = 0.5.7 · `check:pilot` OK · asset sẵn sàng ở
  `src-tauri/target/release/bundle/nsis/EduGame Studio (Tauri)_0.5.7_x64-setup.exe`.
