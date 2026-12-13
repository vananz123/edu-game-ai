# Trạng thái dự án

Bàn giao mới nhất nằm ngay trong file này (3 mục gần nhất). Các bàn giao cũ được lưu ở
`docs/handoff/status/` — mỗi ngày một file, nối thêm vào cuối file của ngày đó khi cần.
Quy ước: sau mỗi việc, chèn bàn giao mới ngay dưới tiêu đề "Bàn giao gần nhất"; nếu quá 3 mục,
chuyển mục cũ nhất vào file lưu trữ đúng ngày của nó và cập nhật mục lục.

## Mục lục bàn giao

### #450 — S5b: THÊM và XOÁ CÂU HỎI, với luật "không xoá câu cuối cùng"

**Việc làm.** Trang Câu hỏi có thêm **Thêm câu** và **Xoá câu**. Một giáo viên giờ dựng được bài từ đầu trong giao
diện Rust: thêm câu → sửa nội dung/phương án/đáp án → lưu.

**Bốn luật (đều có test):**
1. **Câu mới phải HỢP LỆ ngay:** `prompt = "Câu hỏi mới"`, hai phương án `Phương án A/B`, đáp án đúng là A. Cố ý
   không tạo câu rỗng — câu rỗng làm trò không chơi được, còn ba chữ kia thì giáo viên thấy ngay là phải sửa.
2. **Không xoá câu cuối cùng** (`"Không xoá được câu cuối cùng — trò chơi sẽ không còn câu nào để chơi."`): bấm
   nhầm hai lần không được làm mất cả trò. Muốn bỏ hết thì xoá trò (đường khác, có xác nhận).
3. **Mã câu mới không trùng** (`q1`, `q2`, …): mã cũ giữ nguyên, chỉ cấp mã cho câu mới.
4. **Thêm vào danh sách RỖNG thì ĐƯỢC** — đó là đường sửa một trò hỏng (dữ liệu thật có trò 0 phương án), không
   phải lỗi. Ghi lại vì đây là chỗ dễ "sửa" thành chặn nhầm.

**Giao diện:** nút **Xoá câu** phải bấm **hai lần** — lần đầu chỉ bật `delete-armed` (nút đổi thành "Xoá thật?" màu
đỏ), lần thứ hai mới gọi sản phẩm. Cổng `slint_layout_gate` (6 → **7/7**) kiểm bằng chuột thật: *lần bấm đầu
**không** được xoá gì*, lần hai xoá đúng câu đang chọn và tắt chế độ chờ. Sau khi thêm/xoá, form chuyển sang câu
kế tiếp chứ không trỏ vào câu đã mất.

**Một lỗi bố cục cổng bắt được ngay:** bốn nút trên một hàng (440px + đệm) làm thẻ phình ra và **ô "Nội dung câu
hỏi" tràn phải** (`x=524 w=440` trên cửa sổ 900) — đúng loại lỗi #446. Sửa bằng **hai hàng** (Lưu/Thêm, Xoá/Xong);
cổng xanh lại và ảnh chụp xác nhận bốn nút nằm gọn trong thẻ.

**CLI:** `games add-question <id> [--after N]` (bỏ trống = cuối, `-1` = đầu) và `games delete-question <id>
--index N`. Cổng `cli_library_gate` (7 → **8/8**): thêm ⇒ 3 câu, câu mới ở cuối và hợp lệ; xoá ⇒ về 2 câu; xoá
tới 1 câu rồi xoá tiếp ⇒ **từ chối**, byte tệp không đổi.

**Đã chạy.** `cargo test --lib` **244 → 248/248** · `cli_library_gate` **8/8** · `slint_layout_gate` **7/7** ·
`slint_preview_gate` **2/2** · unit TS **132/132** · `cargo check` mặc định sạch. Ảnh
`tests/ui/shots/slint-questions-actions.png`.

**Chưa làm.** Ô **giải thích** chưa sửa được trên giao diện (model đã sẵn `Option<&str>`) · chưa đổi **thứ tự**
câu · chưa sửa được trò ghép cặp/kho báu/đường đua (mỗi loại một khuôn dữ liệu) · `AiService` bằng Rust chưa làm.



### #449 — S5 mở màn: SỬA CÂU HỎI trong Slint, lưu thật, và một lỗi dữ liệu suýt gây ra

**Việc làm.** Trang thứ tư của giao diện Rust: từ khung chi tiết bấm **Câu hỏi** ⇒ danh sách câu thật của trò ⇒
chọn một câu ⇒ sửa **nội dung + tối đa 4 phương án + đáp án đúng** ⇒ **Lưu câu** ⇒ ghi thật vào `games.data_json`.
Nhát cắt này chỉ **cập nhật câu đã có**; thêm/xoá câu để nhát sau (mỗi đường ghi mới cần luật riêng).

**Bốn luật của `question_edit_model` (đều có test):**
1. **Trộn:** chỉ câu thứ `index` đổi — câu khác, minh hoạ và mọi khoá khác nguyên vẹn.
2. **Giữ id phương án cũ ở cùng vị trí** (`opt-hn` vẫn là `opt-hn`); chỉ phương án MỚI mới sinh `oN` — vì bộ tài
   nguyên/minh hoạ có thể gắn theo id phương án.
3. **Kiểm trước khi ghi:** câu rỗng · < 2 phương án · phương án rỗng · đáp án ngoài danh sách · câu không tồn tại ⇒
   lỗi, **tệp không đổi** (test so byte tệp trước/sau).
4. **`explain` phải phân biệt "không chạm" với "xoá":** tham số là `Option<&str>` — `None` giữ nguyên, `Some("")`
   mới xoá khoá.

**Lỗi dữ liệu bắt được trước khi phát hành.** Trang Câu hỏi chưa sửa được ô giải thích, nên nếu nó truyền
`explain = ""` thì **mỗi lần giáo viên lưu một câu là xoá mất lời giải thích của câu đó** — mất dữ liệu im lặng,
không báo gì. Đã sửa bằng luật 4 (có test `giao_diện_truyền_none_thì_lời_giải_thích_cũ_được_giữ_nguyên`), và
trang Slint truyền `None`. Đây là dạng lỗi chỉ hiện ra khi ai đó thật sự bấm Lưu trên dữ liệu thật.

**CLI:** `games questions <id>` (thứ tự · câu · số phương án · vị trí đáp án · giải thích) và
`games set-question <id> --index N --prompt … --option … --option … --correct N [--explain …]`.
Cổng `cli_library_gate` (5 → **7/7**) kiểm: sửa câu 0 ⇒ 3 phương án, id cũ giữ nguyên, `o3` mới, `correctOptionId`
trỏ đúng, câu 1 không đụng; một phương án ⇒ từ chối, **byte tệp không đổi**.

**Trang Slint:** danh sách câu bên trái (`Câu N · M phương án`, câu đang chọn tô xanh) + form bên phải (nội dung,
4 ô phương án, **bốn nút đáp án đúng** ghi rõ từng nút, "Lưu câu"/"Xong"). Cổng `slint_layout_gate` (5 → **6/6**)
kiểm thêm: mọi ô nằm trong khung; **bấm chuột thật** vào nút "3" ⇒ `q-correct` = 2; bấm "Lưu câu" ⇒ sản phẩm nhận
đúng nội dung form (kể cả ô phương án để trống).

**Hai vòng lặp binding lại gặp** (đúng loại đã gặp ở #439/#446): `Text { width: parent.width }` trong `ScrollView`
⇒ `content-width → … → min-width` loop. Sửa bằng bề rộng **cố định** 264px + `overflow: elide`.

**Đo trên dữ liệu thật** (ảnh `tests/ui/shots/slint-questions.png`, trò 8 câu): danh sách hiện đúng tiêu đề bị cắt
bằng dấu ba chấm, form hiện câu 1 với 4 phương án và đáp án đang chọn. Phát hiện **một câu trong dữ liệu thật có 0
phương án** (dữ liệu AI cũ): trang hiện "0 phương án" và khi lưu sẽ báo "Câu hỏi cần ít nhất 2 phương án." — đúng
hành vi (không lưu rác, không im lặng).

**Đã chạy.** `cargo test --lib` **237 → 244/244** · `cli_library_gate` **7/7** · `slint_layout_gate` **6/6** ·
`slint_preview_gate` **2/2** · unit TS **132/132** · `cargo check` mặc định sạch.

**Chưa làm.** Chưa thêm/xoá câu · chưa sửa ô giải thích trên giao diện (model đã sẵn) · chưa sửa phương án theo id
cho trò ghép cặp/kho báu/đường đua (mỗi loại một khuôn dữ liệu) · `AiService` bằng Rust chưa làm.

### #448 — S4 trang thứ ba: SỬA TRÒ bằng Slint và LƯU THẬT vào `games.data_json`

**Việc làm.** Đây là mốc mà prototype từ "xem được" thành "làm việc thật": từ khung chi tiết bấm **Sửa trò** ⇒
trang Sửa mở với dữ liệu thật của trò đó ⇒ sửa **tiêu đề / môn / lớp** ⇒ **Lưu** ⇒ ghi vào
`edugame.sqlite` (`games.data_json` + ba cột `title/subject/grade` + `updated_at`), **trong một transaction**.

**Ba luật an toàn của `game_edit_model` (đều có test):**
1. **Trộn, không thay:** chỉ ba khoá được đặt; `questions`, hình minh hoạ và mọi khoá khác **nguyên vẹn** — test
   đọc lại `data_json` từ đĩa và so số câu hỏi + `illustration.scene`.
2. **Kiểm trước khi mở transaction:** tiêu đề rỗng hoặc dài quá 120 ký tự bị từ chối, tệp không đổi.
3. **Không có trò ⇒ lỗi rõ ràng**, không `INSERT`: một lần gõ nhầm id không sinh ra trò rác (test đếm số dòng).

**CLI (đo được, không cần giao diện):** `edugame-cli games show <id>` và
`edugame-cli games set-meta <id> --title … [--subject …] [--grade …]`. Cổng `cli_library_gate` thêm test:
sửa `g1` ⇒ in trạng thái sau khi lưu, cột `title` đổi, **2 câu hỏi còn nguyên**, trò `g2` không bị đụng, và tiêu đề
rỗng bị từ chối (mã thoát 1).

**Trang Slint:** `title-input`/`subject-input`/`grade-input` (`LineEdit`), nút **Lưu** gọi `save-meta(...)`, nút
**Quay lại** đóng trang; trạng thái "đang sửa trò nào" giữ ở **Rust**, để giao diện không thành nguồn sự thật thứ
hai. Cổng `slint_layout_gate` thêm test: bấm "Sửa trò" ⇒ callback mang **đúng mã trò** của thẻ đang chọn; các ô
nằm trong khung; bấm "Lưu" ⇒ sản phẩm nhận đúng ba giá trị.

**Đã chạy.** `cargo test --lib` **232 → 237/237** (thêm 5 test `game_edit_model`) · `cli_library_gate` **5 → 6/6** ·
`slint_layout_gate` **4 → 5/5** · `slint_preview_gate` **2/2** · unit TS **132/132** · `cargo check` mặc định sạch.
Ảnh chụp trang Sửa trò xác nhận đúng bố cục, không tràn.

**Một báo động giả của công cụ:** mô hình đọc ảnh nói nhãn là "Lóp" thay vì "Lớp"; kiểm mã nguồn thì là **"Lớp"**
đúng — sai do OCR, không phải lỗi sản phẩm. Ghi lại vì kết luận từ ảnh luôn phải đối chiếu nguồn.

**Chưa làm.** Chưa sửa **câu hỏi** (S5, cần trình soạn đầy đủ) · chưa có thông báo khi ghi thất bại giữa phiên ·
`AiService` bằng Rust chưa làm.
