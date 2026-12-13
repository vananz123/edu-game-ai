// #424 — lớp chặn của TIẾN TRÌNH PLAYER, nạp TRƯỚC mọi script renderer.
//
// Tiến trình chơi không có kênh `invoke_channel` của ứng dụng chính (xem `src-tauri/src/lib.rs::run_player`).
// Nhưng sân chơi hiện có (games/*, results.js) được viết cho ứng dụng đầy đủ: nó hỏi màn hình phụ
// (`getDisplays`), bật toàn màn hình, lưu phiên. Nếu để nguyên, mỗi câu trả lời sẽ kèm một toast đỏ
// "không có trong hợp đồng desktop".
//
// Lớp này làm đúng hai việc:
//   1. `library:save-session` ⇒ chuyển nguyên payload cho Rust (`player_finish`) — kết quả vẫn do ứng
//      dụng chính ghi;
//   2. mọi kênh khác ⇒ trả `null` (không có màn hình phụ, không có LAN, không có toàn màn hình), im
//      lặng. Không kênh nào của thư viện/AI/cài đặt đi qua được vì tiến trình này không có chúng.
//
// #435 — HAI lỗi thật đã đo được ở đây, nên lớp chặn phải viết khác:
//   a. `__TAURI__` do vỏ BƠM VÀO SAU khi trang chạy ⇒ đọc một lần ở dòng đầu là một cuộc đua; khi chưa có,
//      lớp chặn cũ `return` luôn và không bao giờ được cài lại;
//   b. ngay cả khi đã cài, `desktop-adapter-tauri` **giữ** `api.core.invoke` tại lúc nó dựng, nên nếu vỏ gán
//      lại `core.invoke` sau đó thì lớp chặn bị bỏ qua.
// Hậu quả đo được trên máy: chơi xong một chặng, màn kết quả hiện "Chưa lưu được kết quả. Bấm Thử lưu lại",
// bấm lại vẫn hỏng, tiến trình chơi treo lại.
//
// Cách chống cả hai: cài bằng **getter/setter** trên `core.invoke` (mọi lần vỏ gán lại đều được bọc lại), và
// **chờ** cầu Tauri xuất hiện thay vì bỏ cuộc.
// @ts-nocheck -- tệp này chạy trong tiến trình player và đọc `__TAURI__` do vỏ bơm vào.
(function playerShim() {
  const host = window as any;

  function wrap(original: any): any {
    const patched = function patchedInvoke(command: string, args?: any) {
      if (command === 'invoke_channel') {
        const channel = args && args.channel;
        if (channel === 'library:save-session') {
          return original('player_finish', { session: (args.args || [])[0] });
        }
        return Promise.resolve(null);
      }
      return original(command, args);
    };
    (patched as any).__egPlayerShim = true;
    return patched;
  }

  function install(tauri: any): void {
    if (!tauri || !tauri.core || typeof tauri.core.invoke !== 'function') return;
    if (tauri.__egPlayerShimInstalled === true) return;
    /* `__TAURI__.core` ĐÓNG BĂNG (đo được: `Object.isFrozen(core) === true`, `invoke` không cấu hình lại
       được) ⇒ vá `core.invoke` là ném lỗi trong im lặng. Nhưng chính `__TAURI__.core` thì ghi đè được, nên
       thay cả `core` bằng một lớp kế thừa nó và chỉ đổi `invoke`. */
    const core = tauri.core;
    const patchedCore = Object.create(core);
    Object.defineProperty(patchedCore, 'invoke', {
      value: wrap(core.invoke.bind(core)),
      enumerable: true,
      configurable: true
    });
    Object.defineProperty(tauri, 'core', { value: patchedCore, enumerable: true, configurable: true, writable: true });
    tauri.__egPlayerShimInstalled = true;
    // Sân chơi đọc `desktop.listen(...)`: ở tiến trình này không có sự kiện nào từ vỏ.
    host.desktopListenNoop = true;
  }

  if (host.__TAURI__) {
    install(host.__TAURI__);
    return;
  }
  // Chờ cầu Tauri xuất hiện (20 ms × 500 = 10 s). Hết hạn thì thôi — `player-app` sẽ báo lỗi rõ ràng.
  let tries = 0;
  const timer = setInterval(() => {
    tries += 1;
    if (host.__TAURI__) {
      install(host.__TAURI__);
      clearInterval(timer);
      return;
    }
    if (tries >= 500) clearInterval(timer);
  }, 20);
})();
