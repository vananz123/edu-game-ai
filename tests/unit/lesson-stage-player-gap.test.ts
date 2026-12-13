/**
 * #433 — chặng của Bài học trò chơi chạy qua **tiến trình player** khi cờ `EDUGAME_PLAYER_UI=1`.
 *
 * Trước đây (#432) chặng chỉ chạy được trong cửa sổ chính, vì hai ràng buộc thật:
 *   1. `player_launch` chỉ nhận **id** và đọc trò từ THƯ VIỆN, còn trò của chặng sống trong `game_lessons`
 *      (id `lesson-stage-N`) ⇒ mở ra là "Không tìm thấy trò chơi", ngay giữa giờ dạy.
 *   2. Chặng cần tiến trình (`started`/`resume`).
 *
 * Đợt này vá ràng buộc (1): `player_launch` nhận **id HOẶC snapshot** `{ gameId, game }`, cả hai đi qua CÙNG
 * `validate_snapshot`. Chặng gửi snapshot ⇒ không đường đọc trò nào bị nhân đôi.
 *
 * Test đọc mã NGUỒN (không cần build) — cùng cách `renderer-load-order.test.ts` đọc thứ tự script. Nó chốt ba
 * điều mà một lần sửa tay có thể làm hỏng âm thầm: cờ tắt thì phải có đường cũ, cờ bật thì phải gửi snapshot,
 * và Rust phải còn nhận cả hai hình dạng.
 */
// Toàn bộ nằm trong một IIFE: `tsconfig` biên dịch test không theo module, nên tên toàn cục sẽ đụng suite khác.
(function lessonStagePlayerGap() {
  const assert = require('node:assert/strict');
  const fs = require('node:fs');
  const path = require('node:path');

  const ROOT = path.join(__dirname, '..', '..', '..');
  const CONTROLLER = path.join(ROOT, 'src', 'renderer', 'features', 'lesson-games', 'controller.ts');
  // Chuẩn hoá CRLF: mốc kết thúc hàm là xuống dòng + `}` + xuống dòng, mà tệp nguồn trên Windows dùng CRLF.
  const source = fs.readFileSync(CONTROLLER, 'utf8').split(String.fromCharCode(13)).join('');

  function startStageBody() {
    const start = source.indexOf('async function lessonGameStartStage(');
    assert.ok(start >= 0, 'không thấy lessonGameStartStage trong controller.ts');
    const end = source.indexOf(String.fromCharCode(10) + '}' + String.fromCharCode(10), start);
    assert.ok(end > start, 'không xác định được thân lessonGameStartStage');
    return source.slice(start, end);
  }

  let passed = 0;
  function test(name, fn) {
    try {
      fn();
      passed += 1;
    } catch (error) {
      console.error('not ok -', name);
      throw error;
    }
  }

  test('cờ TẮT (mặc định) vẫn có đường cũ: chặng chạy bằng playGame trong cửa sổ chính', () => {
    const body = startStageBody();
    assert.ok(/playGame\(/.test(body), 'lessonGameStartStage phải còn gọi playGame làm đường dự phòng');
    assert.ok(/egPlayerUi/.test(body), 'quyết định đi qua player phải đọc window.egPlayerUi (cờ từ app:info)');
  });

  test('cờ BẬT: chặng gửi SNAPSHOT cho player, không chỉ id', () => {
    const body = startStageBody();
    assert.ok(/playerLaunch/.test(body), 'cờ bật mà không gọi playerLaunch thì cờ vô nghĩa');
    assert.ok(/\{\s*gameId:[^}]*game:\s*stage\.game/.test(body),
      'phải gửi { gameId, game: stage.game } — gửi mỗi id sẽ là "Không tìm thấy trò chơi" vì trò của chặng ' +
        'không nằm trong thư viện');
  });

  test('Rust nhận CẢ HAI hình dạng (id thư viện và snapshot) qua cùng một lệnh', () => {
    const rust = fs.readFileSync(path.join(ROOT, 'src-tauri', 'src', 'player.rs'), 'utf8');
    assert.ok(/pub async fn player_launch\(app: AppHandle, target: Value\)/.test(rust),
      'player_launch phải nhận Value (id hoặc snapshot); chữ ký String là quay lại lỗi #432');
    assert.ok(/validate_snapshot\(&game\)/.test(rust), 'snapshot phải đi qua validate_snapshot như đường id');
  });

  console.log(`lesson-stage-player-gap: ${passed}/3 khẳng định đã qua (#433: chặng qua player, snapshot không bỏ kiểm)`);
})();
