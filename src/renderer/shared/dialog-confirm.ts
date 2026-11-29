// @ts-nocheck -- renderer chrome; classic script, khai báo global cho các tệp anh em.
//
// #380 — `confirm()` của bản Tauri là BẤT ĐỒNG BỘ.
//
// Đo được trên bản đóng gói: `String(window.confirm)` là
// `async function(e){return "Ok"===await n("plugin:dialog|message",…)}` — nó trả một
// **Promise**, không phải boolean. Hệ quả với mã cũ (`if (!confirm(...)) return;`):
// `!Promise` luôn là `false`, nên câu trả lời của người dùng KHÔNG BAO GIỜ được đọc:
// bấm Huỷ vẫn xoá, đóng hộp thoại vẫn xoá, và hộp thoại còn mở trong khi danh sách đã
// bị sửa xong ở phía sau nó.
//
// `confirmAction` chờ câu trả lời thật. Nó dùng được cho CẢ HAI runtime: với Electron
// (và trình duyệt) `confirm()` trả boolean, `Promise.resolve(true)` là chính nó; với
// Tauri nó chờ Promise của dialog plugin. Chỉ đúng "OK" mới là đồng ý — mọi thứ khác
// (false, undefined, Promise<false>) là huỷ, vì đây là các hành động không hoàn tác được.

/** Hỏi người dùng một câu Yes/No và CHỜ câu trả lời. `true` chỉ khi họ bấm đồng ý. */
async function confirmAction(message) {
  let answer;
  try {
    answer = typeof confirm === 'function' ? confirm(message) : false;
  } catch (error) {
    // Một runtime không có `confirm` (hoặc plugin lỗi) không được tự động đồng ý với
    // một thao tác xoá: coi như huỷ.
    return false;
  }
  // `await` một boolean là hợp lệ và trả lại đúng nó, nên không cần rẽ nhánh theo runtime.
  const settled = await Promise.resolve(answer);
  return settled === true || settled === 'Ok';
}
