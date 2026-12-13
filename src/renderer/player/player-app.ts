// #423/#424 — điểm vào của TIẾN TRÌNH PLAYER.
//
// Việc của tệp này, và chỉ việc này:
//   1. hỏi ứng dụng chính "ván chơi của tôi đâu" (một lệnh duy nhất: `player_bootstrap`);
//   2. đưa CHÍNH trò chơi ấy vào sân chơi của sản phẩm (`playGame` trong `features/games/shell.ts`);
//   3. nếu sân chơi không mở được (thiếu engine, dữ liệu chưa đủ) thì hiện một khung đọc snapshot và
//      một nút đóng — cửa sổ chơi không bao giờ trắng, và không giả vờ đã chơi được.
//
// Kết quả KHÔNG do tệp này gửi: `results.ts` (đường của sản phẩm) gọi `desktop.call('saveSession', …)`,
// và `player-shim.js` chuyển đúng lời gọi ấy thành `player_finish`. Nhờ vậy luật tính điểm và schema
// phiên chỉ có một nơi định nghĩa.
//
// Toàn bộ tệp nằm trong một IIFE: `tsconfig` biên dịch không theo module, nên mọi tên khai báo ở đây sẽ
// nằm chung không gian toàn cục với renderer của ứng dụng chính (`wire`, `boot`… đã có chủ).
(function playerApp() {
  interface PlayerSnapshot {
    type: string;
    gameId: string;
    startedAtMs?: number;
    game: {
      id?: string;
      title?: string;
      template?: string;
      questions?: Array<{ question?: string; options?: string[] }>;
    };
  }

  function invokeTauri<T>(command: string, args?: Record<string, unknown>): Promise<T> {
    const host = window as any;
    const tauri = host.__TAURI__;
    if (!tauri || !tauri.core || typeof tauri.core.invoke !== 'function') {
      return Promise.reject(new Error('Không có cầu Tauri trong tiến trình chơi.'));
    }
    return tauri.core.invoke(command, args) as Promise<T>;
  }

  function escapeText(value: unknown): string {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  /** Khung dự phòng: đọc được snapshot, đóng được cửa sổ, không hứa gì thêm. */
  function renderFallback(data: PlayerSnapshot, reason: string): void {
    const game = data.game || {};
    const questions = Array.isArray(game.questions) ? game.questions : [];
    const rows = questions
      .slice(0, 50)
      .map((item, index) => {
        const options = Array.isArray(item.options) ? item.options : [];
        const optionRows = options
          .map((option, optionIndex) => '<div class="pl-opt">' + 'ABCD'[optionIndex] + '. ' + escapeText(option) + '</div>')
          .join('');
        return '<article class="pl-q"><h3>Câu ' + (index + 1) + '. ' + escapeText(item.question) + '</h3>' + optionRows + '</article>';
      })
      .join('');
    document.body.insertAdjacentHTML('beforeend', `
      <div class="player-fallback">
        <header class="pl-top">
          <div>
            <h1 class="pl-title">${escapeText(game.title || 'Ván chơi')}</h1>
            <div class="pl-meta">${escapeText(game.template || '')}${questions.length ? ' · ' + questions.length + ' câu hỏi' : ''}</div>
          </div>
          <button class="btn btn-secondary btn-small" id="plClose">✕ Đóng</button>
        </header>
        <main class="pl-body">
          <p class="pl-note">${escapeText(reason)}</p>
          ${rows || '<p class="pl-note">Trò chơi này không có danh sách câu hỏi trực tiếp.</p>'}
        </main>
        <footer class="pl-foot">
          <p class="pl-note">Chơi ngoại tuyến · EduGame Studio</p>
          <button class="btn btn-primary btn-small" id="plFinish">Kết thúc và gửi kết quả</button>
        </footer>
      </div>`);
    const close = document.getElementById('plClose');
    if (close) close.addEventListener('click', () => { void invokeTauri('player_abort').catch(() => window.close()); });
    const finish = document.getElementById('plFinish');
    if (finish) {
      finish.addEventListener('click', () => {
        (finish as HTMLButtonElement).disabled = true;
        finish.textContent = 'Đang gửi kết quả…';
        const total = questions.length;
        const completedAt = new Date().toISOString();
        const payload = {
          gameId: String(game.id || data.gameId || ''),
          gameTitle: String(game.title || ''),
          template: String(game.template || 'quiz'),
          playerName: 'Người chơi',
          points: 0,
          max: total,
          percent: 0,
          correct: 0,
          total,
          startedAt: new Date(Date.now() - 1000).toISOString(),
          completedAt,
          durationSeconds: 1,
          playerRelease: 'player-fallback',
        };
        invokeTauri('player_finish', { session: payload }).catch(() => {
          (finish as HTMLButtonElement).disabled = false;
          finish.textContent = 'Kết thúc và gửi kết quả';
        });
      });
    }
  }

  /**
   * #424 — sân chơi THẬT: `playGame(game)` của sản phẩm. Nó dựng `.modal` vào `#modalRoot`, chọn engine
   * theo `template`, và khi kết thúc đi qua `results.ts` → `saveSession` → (shim) `player_finish`.
   */
  function startRealEngine(data: PlayerSnapshot): boolean {
    const host = window as any;
    if (typeof host.playGame !== 'function') return false;
    try {
      return host.playGame(data.game) === true;
    } catch (error) {
      console.error('[player] không mở được sân chơi', error);
      return false;
    }
  }

  /**
   * #433 — gọi `player_bootstrap` có THỬ LẠI.
   *
   * Đo được: cửa sổ chơi mở ra, trang nạp đủ 50 script, mà **không có sân chơi và không có khung dự phòng**
   * — tức `player_bootstrap` không bao giờ trả về. Nguyên nhân là một cuộc đua lúc khởi động: lời gọi Tauri
   * phát ra trước khi cầu IPC sẵn sàng, và nó **không** thất bại ồn ào (console chỉ có dòng
   * "IPC custom protocol failed, Tauri will now use the postMessage interface instead"), nên `await` treo.
   *
   * Vì sao thử lại là an toàn: `player_bootstrap` ở Rust **nhớ snapshot** (gọi lần hai trả ngay bản đã lưu),
   * và chính nó đã có chặn 5 s cho lần đọc stdin đầu tiên. Mỗi lần thử có hạn 1,5 s: treo không được biến
   * thành im lặng.
   */
  function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T | undefined> {
    return Promise.race([promise, new Promise<undefined>((resolve) => setTimeout(() => resolve(undefined), ms))]);
  }

  async function boot(): Promise<void> {
    let lastError = '';
    for (let attempt = 0; attempt < 12; attempt += 1) {
      try {
        const data = await withTimeout(invokeTauri<PlayerSnapshot>('player_bootstrap'), 1500);
        if (data && data.type === 'open') {
          if (startRealEngine(data)) return;
          renderFallback(data, 'Sân chơi cho loại trò này chưa có trong tiến trình chơi (S1.2 đang mở dần từng loại).');
          return;
        }
      } catch (error) {
        lastError = error && (error as Error).message ? (error as Error).message : String(error);
      }
      await new Promise((resolve) => setTimeout(resolve, 250));
    }
    renderFallback(
      { type: 'open', gameId: '', game: {} },
      'Không nhận được dữ liệu ván chơi: ' + (lastError || 'cầu Tauri chưa sẵn sàng')
    );
  }

  void boot();
})();
