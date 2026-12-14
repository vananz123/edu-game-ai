# Trạng thái dự án

Bàn giao mới nhất nằm ngay trong file này (3 mục gần nhất). Các bàn giao cũ được lưu ở
`docs/handoff/status/` — mỗi ngày một file, nối thêm vào cuối file của ngày đó khi cần.
Quy ước: sau mỗi việc, chèn bàn giao mới ngay dưới tiêu đề "Bàn giao gần nhất"; nếu quá 3 mục,
chuyển mục cũ nhất vào file lưu trữ đúng ngày của nó và cập nhật mục lục.

## Mục lục bàn giao

### #458 — S5f phần 1: thêm/xoá CHẶNG kho báu, có nối lại chuỗi chặng

**Vì sao là "chặng" chứ không phải "câu":** câu hỏi của kho báu thuộc về từng chặng. Muốn thêm một câu, giáo viên
phải thêm một chặng — nên thao tác đúng là `add_stage`.

**Luật quan trọng nhất — chuỗi chặng không được đứt:**
1. **Thêm chặng thì nối chặng cuối cũ vào chặng mới.** Nếu không, chặng mới **không bao giờ tới được**: giáo viên
   thấy "đã thêm" mà học sinh không gặp. Chặng mới là chặng kết thúc (`nextStageId: null`). Có test kiểm cả hai.
2. **Xoá chặng thì nối lại:** mọi chặng đang trỏ tới chặng bị xoá được trỏ sang chặng kế của nó, nên các chặng sau
   vẫn tới được. Không có bước này, xoá một chặng làm **mất luôn phần sau** của bài.
3. **Không xoá chặng cuối cùng** — kho báu sẽ không còn chặng nào để chơi.
4. **Chặng mới hợp lệ ngay** (câu hỏi + 2 phương án + đáp án đúng + `hint` rỗng), mã chặng không trùng.

**CLI:** `nested add-stage <id>` · `nested delete-stage <id> --index N`. Cổng `cli_library_gate` **13 → 14/14**:
thêm chặng ⇒ chặng 1 trỏ tới chặng 2, chặng 2 là kết thúc; xoá chặng 1 ⇒ chuỗi nối lại; còn một chặng ⇒ **từ chối**
và tệp không đổi; gọi trên trò không phải kho báu ⇒ từ chối rõ ràng.

**Đã chạy.** `cargo test --lib` **274 → 276/276** (7 test trong `nested_question_model`) · `cli_library_gate`
**14/14**.

**Chưa làm.** Chưa có **trang giao diện** cho đường đua/kho báu (model + CLI đã sẵn) · chưa đổi **thứ tự chặng**
(chỉ thêm vào cuối và xoá) · chưa sửa được tên chặng/điểm của chặng.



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
