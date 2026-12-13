/**
 * #432 — KHOẢNG TRỐNG ĐÃ BIẾT: chặng của Bài học trò chơi **chưa** chạy qua tiến trình player.
 *
 * Vì sao ghi thành test thay vì một dòng TODO:
 *   1. Hôm nay chặng chạy bằng `playGame(stage.game)` ngay trong cửa sổ chính. Nếu ai đó "tiện tay" đổi sang
 *      `playerLaunch` thì tính năng sẽ **hỏng âm thầm**: `playerLaunch(gameId)` đọc trò từ THƯ VIỆN theo id,
 *      mà trò của chặng chỉ sống trong `game_lessons` (id `lesson-stage-N`) — cửa sổ chơi sẽ mở ra với lỗi
 *      "Không tìm thấy trò chơi", và tiến trình chặng (`game_lesson_progress`, dữ liệu resume) không có kênh
 *      nào để quay về.
 *   2. Muốn chuyển thật thì phải làm **một đợt riêng**: `playerLaunch` nhận snapshot (không chỉ id), và IPC
 *      có thêm kênh `progress`. Test này là cái chốt để đợt đó không bị bắt đầu bằng một nửa việc.
 *
 * Test đọc mã NGUỒN (không cần build) — cùng cách `renderer-load-order.test.ts` đọc thứ tự script.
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
    const end = source.indexOf('\n}\n', start);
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

  test('chặng bài học vẫn chạy bằng playGame (đường trong cửa sổ chính)', () => {
    const body = startStageBody();
    assert.ok(/playGame\(/.test(body), 'lessonGameStartStage phải gọi playGame — nếu không, chặng không chạy được');
  });

  test('chặng bài học KHÔNG gọi playerLaunch (khoảng trống #432 chưa được vá nửa vời)', () => {
    const body = startStageBody();
    assert.ok(
      !/playerLaunch\(/.test(body),
      'lessonGameStartStage gọi playerLaunch — playerLaunch đọc game theo id từ THƯ VIỆN, còn trò của chặng ' +
        'chỉ nằm trong game_lessons ⇒ cửa sổ chơi sẽ mở ra lỗi. Muốn chuyển thật thì làm đợt riêng: snapshot + ' +
        'kênh progress (xem DECISIONS #432).'
    );
  });

  test('gói tin mở player hiện tại vẫn chỉ nhận id (điều kiện của khoảng trống)', () => {
    const rust = fs.readFileSync(path.join(ROOT, 'src-tauri', 'src', 'player.rs'), 'utf8');
    assert.ok(/pub async fn player_launch\(app: AppHandle, game_id: String\)/.test(rust),
      'player_launch đã đổi chữ ký — nếu nó nhận snapshot thì khoảng trống #432 có thể đã được vá; cập nhật test này');
  });

  console.log(`lesson-stage-player-gap: ${passed}/3 khẳng định đã qua (khoảng trống #432 được giữ tường minh)`);
})();
