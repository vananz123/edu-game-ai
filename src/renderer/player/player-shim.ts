// #424 — lớp chặn của TIẾN TRÌNH PLAYER, nạp TRƯỚC mọi script renderer.
//
// Tiến trình chơi không có kênh `invoke_channel` nào (xem `src-tauri/src/lib.rs::run_player`). Nhưng sân
// chơi hiện có (games/*, results.js) được viết cho ứng dụng đầy đủ: nó hỏi màn hình phụ
// (`getDisplays`), bật toàn màn hình, lưu phiên. Nếu để nguyên, mỗi câu trả lời sẽ kèm một toast đỏ
// "không có trong hợp đồng desktop".
//
// Lớp này làm đúng hai việc:
//   1. `library:save-session` ⇒ chuyển nguyên payload cho Rust (`player_finish`) — kết quả vẫn do ứng
//      dụng chính ghi;
//   2. mọi kênh khác ⇒ trả `null` (không có màn hình phụ, không có LAN, không có toàn màn hình), im
//      lặng. Không kênh nào của thư viện/AI/cài đặt đi qua được vì tiến trình này không có chúng.
// @ts-nocheck -- tệp này chạy trong tiến trình player và đọc `__TAURI__` do vỏ bơm vào.
(function playerShim() {
  const host = window as any;
  const tauri = host.__TAURI__;
  if (!tauri || !tauri.core || typeof tauri.core.invoke !== 'function') return;
  const original = tauri.core.invoke.bind(tauri.core);
  tauri.core.invoke = function patchedInvoke(command, args) {
    if (command === 'invoke_channel') {
      const channel = args && args.channel;
      if (channel === 'library:save-session') {
        return original('player_finish', { session: (args.args || [])[0] });
      }
      return Promise.resolve(null);
    }
    return original(command, args);
  };
  // Sân chơi đọc `desktop.listen(...)`: ở tiến trình này không có sự kiện nào từ vỏ.
  host.desktopListenNoop = true;
})();
