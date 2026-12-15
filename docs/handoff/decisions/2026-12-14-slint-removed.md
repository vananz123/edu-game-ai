# Quyết định về nhánh giao diện Rust/Slint (đã gỡ ở #462)

Nhánh việc **#439–#461** đã bị gỡ khỏi mã theo yêu cầu của chủ dự án (#462). Ba quyết định dưới đây nói về phần mã
**không còn tồn tại**, nên được chuyển khỏi `docs/DECISIONS.md` cho gọn — nhưng **không xoá**, vì bài học vẫn đúng
và vì chúng giải thích vì sao đã chọn cách làm ấy.

Bài học còn dùng được ngay cả khi mã đã gỡ:
- **Đo bằng hình học, không bằng ảnh** — và mọi cổng mới phải chứng minh nó **ĐỎ được** (#441).
- **Ảnh chụp phải DPI-aware**, nếu không sẽ ra kết luận bố cục sai (#439).
- **Phần logic phải là module THUẦN** để `cargo test` kiểm được mà không cần cửa sổ (#439).
- **Đo đường mạng bằng máy chủ giả** thay vì chờ endpoint thật, và **không bao giờ để token trên argv** (#453).

---

## #441 — cổng bố cục của Slint đo HÌNH HỌC bằng id, và phải có đối chứng âm

1. **Đo bằng `ElementHandle` (hình học), không bằng ảnh.** Ảnh phụ thuộc DPI/font của máy và đã từng cho một kết
   luận SAI (#439: PowerShell không DPI-aware). Hình học của phần tử thì tất định: viên đếm/thẻ/tiêu đề phải nằm
   trong khung, tiêu đề phải có bề rộng tường minh (điều kiện để `elide` cắt) và cao > 0.
2. **Component để đo phải sinh trong `lib.rs`,** không phải trong binary — nếu không, cổng đo một bản sao.
3. **`SLINT_EMIT_DEBUG_INFO=1` là điều kiện sống còn:** thiếu nó `ElementHandle` trả rỗng và test đỏ với lý do
   trông như "sai id" trong khi thật ra là sai cấu hình dựng. Nay `build.rs` tự đặt khi bật feature.
4. **Mọi cổng mới phải chứng minh nó ĐỎ được.** Đã chạy đối chứng âm: pill 2000px ⇒ cả hai test đỏ kèm câu
   "viên đếm tràn ra ngoài cửa sổ: x=226 w=2000 (cửa sổ 900)".

## #439 — S2 dùng binary riêng + feature riêng; và ĐO bằng dụng cụ DPI-aware

1. **Prototype Slint không nằm trong app phát hành.** `[[bin]] slint-preview` với `required-features`, `slint`
   là dependency optional, `slint-build` chỉ được gọi trong `build.rs` khi có `CARGO_FEATURE_SLINT_PREVIEW`.
   Bản Tauri xanh y như trước; nếu S2 thất bại thì xoá feature là sạch.
2. **Dữ liệu cho giao diện Rust là module THUẦN** (`slint_model.rs`: không Slint, không Tauri) để `cargo test`
   kiểm được logic mà không cần mở cửa sổ. Đây là câu trả lời cho rủi ro lớn nhất của kế hoạch ("mất bộ kiểm
   thử"): phần lớn luật hiển thị (nhãn loại trò, đơn vị đếm, mốc thời gian, thứ tự) kiểm được mà không cần UI.
3. **Ảnh chụp phải DPI-aware.** Lần đo đầu kết luận "bố cục tràn cửa sổ", nhưng nguyên nhân là PowerShell
   không DPI-aware: `GetWindowRect` trả kích thước ảo hoá và ảnh chỉ là một góc cửa sổ. Từ nay mọi phép đo bằng
   ảnh phải `SetProcessDpiAwareness(2)` trước khi đọc kích thước. Không được ghi một kết luận bố cục dựa trên
   ảnh chụp chưa xác nhận hệ số DPI của dụng cụ.
4. **Ba cách ghim chiều rộng trong Slint, hai cách sai**: `content-width: self.width` / `width: parent.width`
   tạo vòng lặp ràng buộc với kích thước do layout sinh ra. Đúng: bề rộng phần tử = `root.width - lề`, còn
   `Text` cần bề rộng tường minh để `elide`, và viên đếm dùng bề rộng cố định.

## #453 — Transport AI: đo bằng máy chủ giả, và nói rõ ba thứ còn thiếu

- **Quyết định:** viết transport HTTP thật **trước** khi có đường gateway cho câu hỏi, và đo nó trên **máy chủ giả
  loopback** trong test. Lý do: mã sẽ chạy với gateway thật (socket, header, mã trạng thái, độ trễ, `chunked`) kiểm
  được **hôm nay** mà không cần token, không cần TLS, không tốn tiền; phần còn thiếu trở thành một dòng chặn rõ
  ràng thay vì một lời hứa.
- **Token không bao giờ qua argv** (mọi tiến trình trên máy đọc được argv) — chỉ qua tệp.
- **Không có `--url` thì từ chối**, để một lệnh thử không vô tình gọi ra Internet.
- **Chưa làm TLS** và nói thẳng trong thông báo lỗi. Gọi gateway `https://` phải chờ quyết định dùng `reqwest`
  (đang có trong cây phụ thuộc) thay vì `std::net`.
