# Trạng thái dự án

Bàn giao mới nhất nằm ngay trong file này (3 mục gần nhất). Các bàn giao cũ được lưu ở
`docs/handoff/status/` — mỗi ngày một file, nối thêm vào cuối file của ngày đó khi cần.
Quy ước: sau mỗi việc, chèn bàn giao mới ngay dưới tiêu đề "Bàn giao gần nhất"; nếu quá 3 mục,
chuyển mục cũ nhất vào file lưu trữ đúng ngày của nó và cập nhật mục lục.

## Mục lục bàn giao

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



### #459 — S5f phần 2: trang ĐƯỜNG ĐUA / KHO BÁU trong Slint (trang thứ sáu)

**Việc làm.** Một trang cho cả hai loại có câu hỏi nằm sâu; **loại trò do TEMPLATE của trò quyết định**, không do
người dùng chọn — nên không có đường nào ghi câu hỏi vào nhầm khuôn. Từ khung chi tiết bấm
**Đường đua / Kho báu** ⇒ danh sách thật ⇒ sửa nội dung / phương án / đáp án đúng / lời giải thích ⇒ **Lưu**.

**Chữ trên nút đổi theo loại trò** (vì thao tác thật khác nhau): kho báu hiện **Thêm chặng / Xoá chặng**; đường đua
hiện **Thêm câu / Xoá câu**. Danh sách kho báu nói rõ `Chặng 1 · Cổng thành · 2 phương án`.

**Hai chỗ cố ý TỪ CHỐI thay vì làm liều:**
- **Xoá câu của đường đua**: chưa có luật riêng ⇒ báo *"Chưa xoá được câu của đường đua — hãy sửa nội dung thay vì
  xoá."*, không im lặng không làm gì.
- **Trò không có câu hỏi sâu** (ví dụ trắc nghiệm): báo *"Trò loại “quiz” không có câu hỏi nằm sâu."*.

**Cổng.** `slint_layout_gate` **9 → 10/10** bằng chuột thật: nút gửi **đúng mã trò**; mười phần tử của trang nằm
trong khung ở 900×600; **Lưu** gửi đúng nội dung *kể cả lời giải thích đang có*; **Thêm** gửi đúng mục đang chọn;
**Xoá** lần đầu **không** xoá, lần hai xoá đúng mục và tắt chế độ chờ.

**Đo trên dữ liệu thật:** dùng **bản sao cơ sở dữ liệu** có một trò kho báu 2 chặng dựng sẵn (thư viện thật chỉ có
trắc nghiệm + tình huống). Ảnh `tests/ui/shots/slint-nested.png` cho thấy đúng chữ "Kho báu — câu hỏi từng chặng",
hai chặng, bốn nút **Lưu / Thêm chặng / Xoá chặng / Xong**.

**Một báo động giả nữa của công cụ đọc ảnh:** nó đọc "Cổng thành" thành "Công thành", "Đèn đỏ thì" thành "Đèn đỏ
thi", "đang chọn" thành "đang chon". Kiểm mã nguồn: chuỗi trong `.slint` và dữ liệu đều đúng — sai do OCR. Lần thứ
ba trong dự án; kết luận từ ảnh luôn phải đối chiếu nguồn.

**Đã chạy.** `cargo test --lib` **276/276** · `cli_library_gate` **14/14** · `slint_layout_gate` **10/10** ·
`slint_preview_gate` **2/2** · unit TS **132/132** · `cargo check` mặc định sạch.

**Chưa làm.** Chưa xoá được câu của **đường đua** · chưa đổi **thứ tự chặng/câu** · chưa sửa **tên/điểm** của chặng ·
giao diện Rust vẫn **không** nằm trong bản phát hành (feature tắt).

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
