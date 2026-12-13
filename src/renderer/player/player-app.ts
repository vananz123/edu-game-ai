// #423 — điểm vào của TIẾN TRÌNH PLAYER (S1 của docs/PLAN_SLINT_PLAYER_SPLIT.md).
//
// Việc của tệp này, và chỉ việc này:
//   1. hỏi ứng dụng chính "ván chơi của tôi đâu" (một lệnh duy nhất: `player_bootstrap`);
//   2. hiển thị nội dung đã nhận;
//   3. khi kết thúc, gửi kết quả bằng một lệnh duy nhất (`player_finish`) rồi để Rust thoát.
//
// Không `desktop.call`, không `library:*`, không đọc SQLite — tiến trình này không có những kênh đó.
// Sân chơi thật (năm engine hiện có) là S1.2; ở đây cái được đo là RANH GIỚI: tiến trình riêng, dữ
// liệu một chiều vào, kết quả một chiều ra.
// Toàn bộ tệp nằm trong một IIFE: `tsconfig` biên dịch không theo module, nên mọi tên khai báo ở
// đây sẽ nằm chung không gian toàn cục với renderer của ứng dụng chính (`wire`, `boot`… đã có chủ).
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
  const tauri = (window as any).__TAURI__;
  if (!tauri || !tauri.core || typeof tauri.core.invoke !== 'function') {
    return Promise.reject(new Error('Không có cầu Tauri trong tiến trình chơi.'));
  }
  return tauri.core.invoke(command, args) as Promise<T>;
}

function el<T extends HTMLElement>(id: string): T {
  return document.getElementById(id) as T;
}

function escapeText(value: unknown): string {
  return String(value == null ? '' : value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

let snapshot: PlayerSnapshot | null = null;
const startedAtMs = Date.now();

function renderSnapshot(data: PlayerSnapshot): void {
  snapshot = data;
  const game = data.game || {};
  const questions = Array.isArray(game.questions) ? game.questions : [];
  el<HTMLElement>('plTitle').textContent = String(game.title || 'Ván chơi');
  el<HTMLElement>('plMeta').textContent =
    String(game.template || '') + (questions.length ? ' · ' + questions.length + ' câu hỏi' : '');
  const body = el<HTMLElement>('plBody');
  if (!questions.length) {
    // matching/treasure/race không có `questions`: nói đúng thứ đang có thay vì một khung trắng.
    body.innerHTML = '<p class="pl-note">Trò chơi này không dùng danh sách câu hỏi trực tiếp (loại '
      + escapeText(game.template) + '). Sân chơi của loại này nằm ở S1.2.</p>';
  } else {
    body.innerHTML = questions
      .slice(0, 50)
      .map((item, index) => {
        const options = Array.isArray(item.options) ? item.options : [];
        const optionRows = options
          .map((option, optionIndex) => '<div class="pl-opt">' + 'ABCD'[optionIndex] + '. ' + escapeText(option) + '</div>')
          .join('');
        return '<article class="pl-q"><h3>Câu ' + (index + 1) + '. ' + escapeText(item.question) + '</h3>' + optionRows + '</article>';
      })
      .join('');
  }
  const finish = el<HTMLButtonElement>('plFinish');
  finish.disabled = false;
}

function buildSessionPayload(): Record<string, unknown> {
  const game = (snapshot && snapshot.game) || {};
  const total = Array.isArray(game.questions) ? game.questions.length : 0;
  const completedAt = new Date().toISOString();
  // Cùng hình dạng `resultSessionPayload` của renderer (src/renderer/features/results.ts): kết quả
  // đi qua ỨNG DỤNG CHÍNH rồi mới vào bảng `sessions`, nên schema không được lệch.
  return {
    gameId: String(game.id || (snapshot && snapshot.gameId) || ''),
    gameTitle: String(game.title || ''),
    template: String(game.template || 'quiz'),
    playerName: 'Người chơi',
    points: 0,
    max: total,
    percent: 0,
    correct: 0,
    total,
    startedAt: new Date(startedAtMs).toISOString(),
    completedAt,
    durationSeconds: Math.max(1, Math.round((Date.now() - startedAtMs) / 1000)),
    playerRelease: 'player-s1',
  };
}

function wire(): void {
  el<HTMLButtonElement>('plClose').addEventListener('click', () => {
    // Không lưu kết quả: đóng cửa sổ = tiến trình kết thúc, ứng dụng chính nhận `player-closed`.
    invokeTauri('player_abort').catch(() => window.close());
  });
  el<HTMLButtonElement>('plFinish').addEventListener('click', () => {
    const button = el<HTMLButtonElement>('plFinish');
    button.disabled = true;
    button.textContent = 'Đang gửi kết quả…';
    invokeTauri('player_finish', { session: buildSessionPayload() }).catch((error) => {
      button.disabled = false;
      button.textContent = 'Kết thúc và gửi kết quả';
      const body = el<HTMLElement>('plBody');
      body.innerHTML = '<div class="pl-error">Không gửi được kết quả: ' + escapeText(error && error.message ? error.message : error) + '</div>';
    });
  });
}

async function boot(): Promise<void> {
  wire();
  try {
    const data = await invokeTauri<PlayerSnapshot>('player_bootstrap');
    renderSnapshot(data);
  } catch (error) {
    el<HTMLElement>('plBody').innerHTML =
      '<div class="pl-error">Không nhận được dữ liệu ván chơi: '
      + escapeText(error && (error as Error).message ? (error as Error).message : error)
      + '</div>';
    el<HTMLElement>('plTitle').textContent = 'Không mở được ván chơi';
  }
}

void boot();
})();
