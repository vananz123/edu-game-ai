# Trạng thái dự án

Bàn giao mới nhất nằm ngay trong file này (3 mục gần nhất). Các bàn giao cũ được lưu ở
`docs/handoff/status/` — mỗi ngày một file, nối thêm vào cuối file của ngày đó khi cần.
Quy ước: sau mỗi việc, chèn bàn giao mới ngay dưới tiêu đề "Bàn giao gần nhất"; nếu quá 3 mục,
chuyển mục cũ nhất vào file lưu trữ đúng ngày của nó và cập nhật mục lục.

## Mục lục bàn giao

### #457 — S5e phần 2: trang CẶP GHÉP trong Slint (trang thứ năm của giao diện Rust)

**Việc làm.** Trang Cặp ghép dùng đúng model của #455, nối bằng chuột thật: từ khung chi tiết bấm **Cặp ghép** ⇒
danh sách cặp thật (`Xe buýt → Chở nhiều người`) ⇒ chọn một cặp ⇒ sửa **hai vế** ⇒ **Lưu cặp**; có **Thêm cặp**,
**Xoá cặp** (bấm hai lần) và **Xong**.

**Chi tiết đáng giữ:**
- Mỗi dòng trong danh sách nói rõ **cặp nào có hình/tài nguyên riêng** (`cặp 1 · có hình/tài nguyên riêng`) — vì
  luật của #455 là giữ nguyên tài nguyên khi sửa chữ; giáo viên cần thấy điều đó trước khi sửa.
- **Xoá hai bước** giữ nguyên nguyên tắc #450: lần đầu chỉ bật `pair-delete-armed` (nút đổi thành "Xoá thật?" màu
  đỏ), lần hai mới gọi sản phẩm. Cổng kiểm bằng chuột thật rằng lần đầu **không** xoá gì.
- Sau khi thêm/xoá, form chuyển sang cặp kế tiếp (hoặc cặp cuối) — không trỏ vào cặp đã mất.

**Cổng.** `slint_layout_gate` **8 → 9/9**: nút "Cặp ghép" gửi **đúng mã trò** đang chọn; sáu phần tử của trang nằm
trong khung ở 900×600; bấm "Lưu cặp" ⇒ sản phẩm nhận đúng hai vế đang có trong ô; bấm "Xoá cặp" lần đầu **không**
xoá, lần hai xoá đúng cặp đang chọn và tắt chế độ chờ.

**Đo trên dữ liệu thật:** thư viện thật **không có trò ghép cặp** (13 trắc nghiệm + 12 tình huống), nên ảnh
`tests/ui/shots/slint-pairs.png` chụp trên **bản sao cơ sở dữ liệu có một trò ghép cặp dựng sẵn** (4 cặp) — đã ghi
rõ để không ai tưởng đây là bài thật của giáo viên.

**Đã chạy.** `cargo test --lib` **274/274** · `cli_library_gate` **13/13** · `slint_layout_gate` **9/9** ·
`slint_preview_gate` **2/2** · unit TS **132/132** · `cargo check` mặc định sạch.

**Chưa làm.** Chưa có trang cho **đường đua/kho báu** (model + CLI của #456 đã sẵn) · chưa thêm/xoá **chặng** kho
báu · giao diện Rust vẫn **không** nằm trong bản phát hành (feature tắt).



### #456 — S5e phần 1: câu hỏi NẰM SÂU (đường đua + kho báu), đúng khoá `explanation`

**Việc làm.** `nested_question_model.rs` — hai loại trò còn lại có câu hỏi ở chỗ khác: **đường đua**
(`race.questions[]`) và **kho báu** (`treasureHunt.stages[i].question`). Cả hai dùng khoá **`explanation`**, không
phải `explain` — gộp vào trang Câu hỏi sẽ ghi sai khoá và làm mất lời giải thích mà sân chơi vẫn đọc.

**Bốn luật (đều có test):**
1. **Đúng khoá:** ghi `explanation`; test kiểm `question.get("explain").is_none()` để không lẫn khuôn.
2. **Một bộ luật duy nhất:** kiểm bằng `question_edit_model::validate_question` — không có hai bộ luật lệch nhau.
3. **Trộn:** trường riêng của từng loại còn nguyên (`difficulty` của đường đua, `hint` của kho báu), cùng mọi cài
   đặt trò (`trackLength`, `teams`, cấu trúc chặng, `points`).
4. **Không thêm bừa:** thêm câu chỉ làm được ở **đường đua** (danh sách phẳng). Kho báu: từ chối và nói rõ
   *"câu hỏi thuộc về từng chặng, nên thêm câu phải là thêm CHẶNG — chưa làm được ở đây"*.

**`explain: Option<&str>`** như #449: giao diện/CLI không truyền nghĩa là **không chạm**, nên lời giải thích sẵn có
không bị xoá (test riêng cho kho báu).

**Nhãn đọc được:** đường đua `Câu N`; kho báu `Chặng N · <tên chặng>` (chặng không có tên thì `Chặng N`).

**CLI:** `nested list|set|add <race|treasure> <id> …`. Cổng `cli_library_gate` **12 → 13/13**: đọc đúng nhãn, sửa
câu đường đua giữ `difficulty` + `trackLength` và không sinh khoá `explain`, sửa câu kho báu giữ `hint` và **không
xoá** `explanation` khi không truyền `--explain`, thêm câu ở đường đua được, ở kho báu bị từ chối.

**Đã chạy.** `cargo test --lib` **269 → 274/274** (5 test mới) · `cli_library_gate` **13/13** ·
`slint_layout_gate` **8/8** · `slint_preview_gate` **2/2** · unit TS **132/132** · `cargo check` mặc định sạch.

**Chưa làm.** Chưa có **giao diện** cho cả hai loại này (model + CLI đã sẵn) · chưa thêm/xoá **chặng** của kho báu ·
chưa có trang **Cặp ghép** trong Slint.

### #455 — S5d: sửa CẶP GHÉP của trò ghép cặp (luật riêng, không dùng lại được của câu hỏi)

**Việc làm.** `pair_edit_model.rs` — trò ghép cặp **không** có `questions`; nội dung của nó là
`matchingGame.pairs[{id, left, right, …}]`. Vì vậy nó cần bộ luật riêng: đọc, sửa, thêm, xoá cặp.

**Bốn luật (đều có test):**
1. **Trộn:** chỉ `left`/`right` của cặp được sửa. `id`, **các trường tài nguyên của cặp** (thử bằng `emoji: ☀️`)
   và mọi cài đặt trò (`mode`, `connectionTemplate`, `pointsPerPair`) **nguyên vẹn** — kiểm bằng cách đọc lại
   `data_json` từ đĩa.
2. **Không xoá xuống dưới 2 cặp:** trò ghép cặp cần ≥ 2 cặp mới chơi được; bấm nhầm không làm hỏng trò.
3. **Kiểm trước khi ghi:** vế rỗng · vế dài quá 120 ký tự · **hai vế giống nhau** (ghép với chính nó thì vô nghĩa) ⇒
   lỗi, **byte tệp không đổi**.
4. **Đúng loại trò:** gọi `pairs` trên trò trắc nghiệm ⇒ "Trò chơi này không phải trò ghép cặp", **không** tự tạo
   `matchingGame` rỗng.

**Thêm cặp:** cặp mới có nội dung giữ chỗ **hợp lệ ngay** (`Vế trái mới` / `Vế phải mới`) và mã không trùng mã cũ
(`pair1`, `pair2`, …); kiểm bằng tập hợp mã duy nhất.

**CLI:** `pairs list <id>` · `pairs set <id> --index N --left … --right …` · `pairs add <id> [--after N]` ·
`pairs delete <id> --index N` (cột cuối in `có-tài-nguyên` để thấy cặp nào có hình riêng). Cổng
`cli_library_gate` **11 → 12/12**: sửa cặp 0 giữ `id` + `emoji` + `connectionTemplate`, cặp khác không đụng; xoá
một cặp rồi xoá tiếp ⇒ **từ chối**, byte tệp không đổi; hai vế giống nhau ⇒ từ chối; trò trắc nghiệm ⇒ từ chối.

**Đo trên dữ liệu thật:** thư viện thật của máy **không có trò ghép cặp nào** (13 trắc nghiệm + 12 tình huống), nên
phần này chỉ kiểm bằng dữ liệu dựng trong cổng. Ghi lại để không ai tưởng nó đã chạy trên bài thật của giáo viên.

**Đã chạy.** `cargo test --lib` **263 → 269/269** (6 test `pair_edit_model`) · `cli_library_gate` **12/12** ·
`slint_layout_gate` **8/8** · `slint_preview_gate` **2/2** · unit TS **132/132** · `cargo check` mặc định sạch.

**Chưa làm.** Chưa có **trang Cặp ghép trong Slint** (model + CLI đã sẵn; cần một trang thứ năm và cổng bố cục) ·
chưa sửa được câu hỏi của **kho báu** (`treasureHunt.stages[i].question`, khoá giải thích là `explanation`) và
**đường đua** (`race.questions`, cũng `explanation`) — hai khuôn này khác tên khoá nên cần luật riêng, không gộp
vào trang Câu hỏi được.
