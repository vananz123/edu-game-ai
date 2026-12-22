# Đóng gói MSIX cho Microsoft Store

Tauri 2 **không có** đích MSIX (chỉ NSIS `.exe` và WiX `.msi`). Gói MSIX ở đây được dựng bằng tay bằng
`makeappx.exe` của Windows SDK — kiểu **packagedClassicApp** (Win32 đóng gói, `runFullTrust`).

## 1. Lấy ba giá trị từ Partner Center (bắt buộc trước khi nộp)

Mở Partner Center → **Apps and games** → sản phẩm → **Product management → Product identity**:

| Trong Partner Center | Truyền vào script |
|---|---|
| Package/Identity/Name (vd `12345EduGame.EduGameStudio`) | `--identity` |
| Package/Identity/Publisher (vd `CN=8a7b…-…`) | `--publisher` |
| Publisher display name | `--publisher-name` |

`--display-name` là tên hiển thị (nên trùng tên đã đặt trước trong Partner Center).

Gói có ba giá trị không khớp bản đăng ký thì Store **từ chối ngay khi tải lên**. Không truyền thì script dùng giá
trị mẫu `EduGameStudio.EduGameStudio` / `CN=EduGameStudio` và **in cảnh báo** — gói đó chỉ để thử cục bộ.

### Product identity đã đặt cho sản phẩm này (Partner Center, 2026-12-17)

| Trường | Giá trị |
|---|---|
| Package/Identity/Name | `VANAN.edugamestudio` |
| Package/Identity/Publisher | `CN=ABC4998F-1A43-44C4-9048-665A9EB69929` |
| Publisher display name | `VANAN` |
| Display name | `EduGame Studio` |

Lệnh dựng bản nộp Store (đã chạy cho **0.5.14** — gói `EduGame-Studio-0.5.14-x64.msix`, 24.368.147 B,
SHA-256 `df52b070…0b38c6`, `Version 0.5.14.0`; gói 0.5.13 trước đó: 24.363.139 B):

```powershell
npm run msix:build -- --identity "VANAN.edugamestudio" `
  --publisher "CN=ABC4998F-1A43-44C4-9048-665A9EB69929" `
  --publisher-name "VANAN" --display-name "EduGame Studio"
```

## 2. Dựng gói

```powershell
# 1) exe release (bản đã nhúng frontend)
npm run build
npm run build:tauri
cargo tauri build --no-bundle

# 2) gói MSIX — thay ba giá trị bằng của sản phẩm đã đặt trong Partner Center
npm run msix:build -- `
  --identity "12345EduGame.EduGameStudio" `
  --publisher "CN=00000000-0000-0000-0000-000000000000" `
  --publisher-name "EduGame Studio" `
  --display-name "EduGame Studio"
```

Kết quả: `src-tauri/target/release/bundle/msix/EduGame-Studio-<phiên bản>-x64.msix`.

Script tự: phiên bản thành 4 phần số (`0.5.12` → `0.5.12.0`), chép exe + 3 DLL VC runtime + 5 logo vào gói, thay
chỗ trống trong `src-tauri/msix/AppxManifest.xml`, rồi gọi `makeappx pack`. Không thấy Windows SDK thì dừng
(mã thoát 3).

## 3. Nộp Store

Tải `.msix` lên Partner Center (mục **Packages**). **Không cần ký** — Microsoft ký lại gói sau khi chứng nhận.
Bộ cài tự ký chỉ cần khi muốn cài thử trên máy (`--sign <tệp.pfx> --sign-password <…>`).

## Gói gồm những gì

| Trong gói | Nguồn |
|---|---|
| `EduGameStudio.exe` | `src-tauri/target/release/edugame-studio-tauri.exe` (đã nhúng frontend + Rust) |
| `vc-runtime/*.dll` (3 tệp) | `vendor/vc-runtime/` — cho phần AI local (llama.cpp) |
| `Assets/*.png` (5 logo) | `src-tauri/icons/` |
| `AppxManifest.xml` | `src-tauri/msix/AppxManifest.xml` (mẫu, thay chỗ trống lúc dựng) |

Manifest khai **chỉ `runFullTrust`**: exe Win32 chạy ngoài AppContainer nên buộc phải có; full-trust đã gọi mạng
được nên **không** khai `internetClient` (khai thêm chỉ khiến Store hỏi về quyền riêng tư).

## Điều cần biết trước khi nộp

- **Dữ liệu người dùng nằm trong hộp cách ly của gói.** MSIX chuyển hướng `%APPDATA%\vn.edugame.studio.tauri`
  sang `%LOCALAPPDATA%\Packages\<PackageFamilyName>\LocalCache\Roaming\vn.edugame.studio.tauri`. Nghĩa là:
  **bản Store không thấy** giáo án/thư viện của bản cài NSIS trên cùng máy (và ngược lại). Đây là hành vi chuẩn của
  Windows, không phải lỗi — nhưng nên nói trước với giáo viên đang dùng bản NSIS. *(Chưa đo trên máy này vì
  chưa cài được gói — xem bảng cuối.)*
- **Không tự cập nhật.** `about.rs` chỉ kiểm tra phiên bản mới trên GitHub và mở trang phát hành; `download`/`install`
  trả lỗi "chưa khả dụng". Không có cơ chế tự thay thế gói, nên không phạm chính sách 10.2.5 của Store. Bản Store
  được cập nhật qua Store.
- **Câu hỏi quyền riêng tư trong Partner Center:** khai `runFullTrust` là Win32 đóng gói, Store sẽ tự đặt
  "Does this product access, collect, or transmit personal information?" = **Yes** và đòi **URL chính sách riêng
  tư**. Đây là quy định của Store, không phải lỗi gói.
- **WebView2:** máy đích cần Microsoft Edge WebView2 Runtime (có sẵn trên Windows 11; Windows 10 thường đã có).
  Gói MSIX không nhúng bộ cài WebView2 (khác với bộ cài NSIS).
- **Chưa có** `Wide310x150Logo` đẹp như thiết kế: logo ngói rộng được sinh từ icon ứng dụng trên nền tím thương
  hiệu (`src-tauri/icons/Wide310x150Logo.png`) — thay bằng ảnh thiết kế nếu có.

## Trạng thái đã kiểm (2026-12-15)

| Việc | Kết quả |
|---|---|
| `makeappx pack` (dựng gói) | **OK** — 23,22 MiB (24.343.186 B) |
| `makeappx unpack` vòng lại | **OK** — đủ 9 tệp + manifest + blockmap + `[Content_Types].xml` |
| ProductVersion của exe trong gói | **0.5.12** |
| Chạy exe **giải nén từ gói** (bố cục y như bản cài) | **OK** — trang render, tạo `edugame.sqlite` + `settings.json` + `logs` |
| **Cài thử bằng `Add-AppxPackage` trên máy này** | **CHƯA** — `signtool` tự ký gói MSIX lỗi `0x8007000b` trên máy này (ký `.exe` thì được), nên không có bản ký để cài |

Nói gọn: gói **hợp lệ theo makeappx** và nội dung chạy được khi giải nén; **chưa chạy thử ở dạng đã cài**. Lần đầu
cài thật (sau khi Store ký, hoặc trên máy khác có signtool chạy được) cần xác nhận: app mở, đường dữ liệu mới
(`%LOCALAPPDATA%\Packages\…`) được tạo, mở được giáo án, và cửa sổ hiện đúng tên.

## Ghi chú 0.5.14

- Gói `EduGame-Studio-0.5.14-x64.msix` (24.368.147 B, SHA-256 `df52b070…0b38c6`) đã đính kèm release GitHub v0.5.14
  và nằm ở `D:\Laptrinh\EduGame-Studio-0.5.14-x64.msix`. Chưa ký (Store ký lại), chưa cài thử.
