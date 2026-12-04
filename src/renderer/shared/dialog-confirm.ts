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

/*
 * #410 — `await` cũng có thể NÉM. `confirm` của Tauri là một lời gọi IPC: thiếu quyền ACL
 * (`dialog:allow-message`) thì Promise **reject** với "Command plugin:dialog|message not allowed by
 * ACL", và vì `await` nằm NGOÀI `try`, lỗi ấy ném thẳng vào chỗ bấm nút xoá. Đo trên bản đóng gói:
 * bấm "Xoá" một bài học ⇒ không hộp thoại, không xoá, không toast, không một dòng lỗi nào thấy được.
 * Mọi thao tác không hoàn tác được của app đều đi qua đây, nên nó hỏng là hỏng tất cả.
 *
 * Hai lớp chữa: quyền `dialog:allow-message` đã được thêm vào capability của cửa sổ chính (để hộp
 * thoại hệ điều hành chạy lại), và khi runtime TỪ CHỐI thì rơi về một hộp thoại TRONG app — cùng bộ
 * class `.modal*`, `Esc`/bấm nền là huỷ. Một câu hỏi xoá không bao giờ được biến mất.
 */

/** Hỏi người dùng một câu Yes/No và CHỜ câu trả lời. `true` chỉ khi họ bấm đồng ý. */
async function confirmAction(message) {
  const text = String(message == null ? '' : message);
  let answer;
  try {
    answer = typeof confirm === 'function' ? confirm(text) : false;
  } catch (error) {
    // Một runtime không có `confirm` (hoặc plugin lỗi) không được tự động đồng ý với
    // một thao tác xoá — nhưng cũng không được im lặng: hỏi bằng hộp thoại trong app.
    return askConfirm(text);
  }
  try {
    // `await` một boolean là hợp lệ và trả lại đúng nó, nên không cần rẽ nhánh theo runtime.
    const settled = await Promise.resolve(answer);
    return settled === true || settled === 'Ok';
  } catch (error) {
    return askConfirm(text);
  }
}

/**
 * Hộp thoại Yes/No TRONG app — đường dự phòng của `confirmAction` khi runtime từ chối `confirm()`.
 * Trả `true` chỉ khi người dùng bấm đồng ý. Nằm trong lớp phủ riêng (như `askText`), nên
 * `closeAllDialogs()` dọn được khi đổi trang.
 */
function askConfirm(message) {
  const text = String(message == null ? '' : message);
  const dialog = { settle: function () {} };
  const promise = new Promise((resolver) => { dialog.settle = resolver; });
  document.querySelectorAll('.ask-confirm-backdrop').forEach((stale) => stale.remove());
  const overlay = document.createElement('div');
  overlay.className = 'modal-backdrop ask-confirm-backdrop';
  overlay.setAttribute('data-ask-confirm', '');
  overlay.innerHTML = `<div class="modal ask-text-modal ask-confirm-modal" role="dialog" aria-modal="true" aria-label="Xác nhận">
      <div class="modal-head"><h2>Xác nhận</h2></div>
      <div class="modal-body"><p class="ask-confirm-message"></p></div>
      <div class="modal-foot">
        <button type="button" class="btn btn-secondary" data-ask-cancel>Huỷ</button>
        <button type="button" class="btn btn-primary" data-ask-ok>Đồng ý</button>
      </div>
    </div>`;
  // Chữ do nơi gọi mang tới (tên bài học, tên giáo án) nên đi qua `textContent`.
  overlay.querySelector('.ask-confirm-message').textContent = text;
  let done = false;
  const finish = (answer) => {
    if (done) return;
    done = true;
    overlay.removeEventListener('keydown', onKey, true);
    overlay.remove();
    dialog.settle(answer);
  };
  const onKey = (event) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      finish(false);
    } else if (event.key === 'Enter') {
      event.preventDefault();
      finish(true);
    }
  };
  // `closeAllDialogs()` gọi hàm này trước khi gỡ lớp phủ — câu trả lời là "huỷ".
  overlay.__cancel = () => finish(false);
  overlay.querySelector('[data-ask-ok]').addEventListener('click', () => finish(true));
  overlay.querySelector('[data-ask-cancel]').addEventListener('click', () => finish(false));
  overlay.addEventListener('mousedown', (event) => {
    if (event.target === overlay) finish(false);
  });
  /* Phím gắn vào CHÍNH lớp phủ, không vào `document`: gỡ node là gỡ luôn listener, nên một hộp
     thoại bị `closeAllDialogs()` dọn không để lại một `keydown` bắt `Enter` của trang mới. */
  overlay.addEventListener('keydown', onKey, true);
  document.body.appendChild(overlay);
  overlay.querySelector('[data-ask-ok]').focus();
  return promise;
}

// #381 — cùng một họ lỗi với #380: `prompt()` KHÔNG được shim trong bản Tauri.
//
// Đo trên bản đóng gói: `String(window.prompt)` vẫn là `function prompt() { [native code] }`
// (trong khi `confirm` đã bị thay bằng dialog plugin), và gọi nó **chặn luôn renderer** — một
// `Runtime.evaluate` gọi `prompt()` không bao giờ trả về, tức là hộp thoại của WebView2 nằm
// ngoài mọi thứ app kiểm soát được. Chỗ dùng duy nhất là "✎ Đổi tên người chơi" ở màn kết quả,
// nên nó được thay bằng hộp thoại TRONG app: cùng bộ class `.modal*` của app, `Esc`/bấm nền là
// huỷ, `Enter` là lưu, và nó nằm trong một lớp phủ riêng — **không** ghi vào `#modalRoot`, vì ở
// đó đang là màn chơi/kết quả mà người dùng cần thấy phía sau.
/**
 * #400 — đóng MỌI hộp thoại đang mở.
 *
 * `askText` gắn một lớp phủ toàn trang vào `<body>`; lớp phủ ấy không thuộc trang nào nên ĐỔI TRANG không
 * làm nó biến mất. Đo được trên máy: mở "✎ Đổi tên người chơi" rồi bấm mục khác ở sidebar ⇒ hộp thoại cũ
 * vẫn nằm trên trang mới và nuốt mọi cú bấm (cùng họ lỗi với 150 lớp phủ chồng nhau của #389).
 */
function closeAllDialogs() {
  document.querySelectorAll('.ask-text-backdrop, .ask-confirm-backdrop, .lesson-info-backdrop').forEach((node) => {
    // Một hộp thoại đang CHỜ câu trả lời phải được trả lời "huỷ" trước khi gỡ: bỏ node mà không
    // settle thì lời `await confirmAction(...)` ở nơi gọi treo mãi, và thao tác xoá không bao giờ kết thúc.
    if (typeof node.__cancel === 'function') {
      try { node.__cancel(); } catch (error) {}
    }
    node.remove();
  });
}

/**
 * Hỏi một dòng chữ trong app. Trả `null` khi huỷ, hoặc chuỗi đã trim khi đồng ý.
 * `options.title`, `options.label`, `options.value`, `options.confirm`, `options.hint`.
 */
function askText(options) {
  const settings = options || {};
  const title = String(settings.title || 'Nhập thông tin');
  const label = String(settings.label || '');
  const value = String(settings.value == null ? '' : settings.value);
  const hint = settings.hint ? String(settings.hint) : '';
  const confirmLabel = String(settings.confirm || 'Lưu');

  // `settle` đi qua một đối tượng chứ không gọi `resolve(...)` trần: bộ kiểm
  // `check:renderer-globals` chỉ biết tham số của `function name(...)`, nên một lời gọi
  // `resolve()` trần trong arrow function bị báo là "hàm chưa khai báo" (dương tính giả).
  const dialog = { settle: function () {} };
  const promise = new Promise((resolver) => { dialog.settle = resolver; });
  /* #391 — CHỈ MỘT hộp tại một lúc. Mỗi lần gọi tạo một tấm nền phủ toàn trang; nếu lần trước chưa
     đóng (một lớp gọi hai lần, hoặc lượt đo không bấm nút nào) thì các tấm nền xếp chồng và tấm cuối
     nuốt mọi cú bấm của trang — đo được 150 tấm `ask-text-backdrop` chồng nhau trong một phiên, và
     cổng báo "nút AI không bấm trúng được" trong khi nút vẫn nằm đúng chỗ. Dọn trước khi mở. */
  document.querySelectorAll('.ask-text-backdrop').forEach((stale) => stale.remove());
  {
    const overlay = document.createElement('div');
    overlay.className = 'modal-backdrop ask-text-backdrop';
    overlay.setAttribute('data-ask-text', '');
    overlay.innerHTML = `<div class="modal ask-text-modal" role="dialog" aria-modal="true" aria-label="${title.replace(/"/g, '&quot;')}">
      <div class="modal-head"><h2></h2></div>
      <div class="modal-body">
        <label class="ask-text-label"><span></span><input class="ask-text-input" type="text" autocomplete="off"></label>
        ${hint ? '<p class="ask-text-hint"></p>' : ''}
      </div>
      <div class="modal-foot">
        <button type="button" class="btn btn-secondary" data-ask-cancel>Huỷ</button>
        <button type="button" class="btn btn-primary" data-ask-ok></button>
      </div>
    </div>`;
    // Chữ do người dùng/nhãn mang tới nên đi qua `textContent`, không qua chuỗi HTML.
    overlay.querySelector('.modal-head h2').textContent = title;
    overlay.querySelector('.ask-text-label span').textContent = label;
    if (hint) overlay.querySelector('.ask-text-hint').textContent = hint;
    overlay.querySelector('[data-ask-ok]').textContent = confirmLabel;
    const input = overlay.querySelector('.ask-text-input');
    input.value = value;

    let done = false;
    const finish = (answer) => {
      if (done) return;
      done = true;
      document.removeEventListener('keydown', onKey, true);
      overlay.remove();
      dialog.settle(answer);
    };
    const accept = () => finish(input.value.trim());
    const onKey = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        finish(null);
      } else if (event.key === 'Enter' && event.target === input) {
        event.preventDefault();
        accept();
      }
    };
    overlay.querySelector('[data-ask-ok]').addEventListener('click', accept);
    overlay.querySelector('[data-ask-cancel]').addEventListener('click', () => finish(null));
    // Bấm nền là huỷ, bấm trong hộp thì không — cùng quy ước với các modal khác của app.
    overlay.addEventListener('mousedown', (event) => {
      if (event.target === overlay) finish(null);
    });
    document.addEventListener('keydown', onKey, true);
    document.body.appendChild(overlay);
    input.focus();
    input.select();
  }
  return promise;
}
