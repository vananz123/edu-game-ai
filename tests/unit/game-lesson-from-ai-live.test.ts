/**
 * #386c — bài học dựng từ một payload model THẬT (đã chụp lại, không gọi mạng trong test).
 *
 * `tests/fixtures/lesson-ai-live.json` là kết quả một lần gọi `gemini-3.5-flash-lite` qua gateway thật
 * (`scripts/probe-live-lesson.mjs`, tài khoản tổng hợp đã xoá) sau khi đi qua `gameLessonFromAi`.
 *
 * Vì sao cần test này: cổng UI thay `cloudGenerateLesson` bằng payload dựng sẵn, nên nó không chứng minh
 * được dữ liệu model trả về có lọt qua bộ kiểm hay không. Một fixture thật, cố định, bắt được loại hỏng
 * "model đổi hình dạng câu trả lời" mà không cần mạng và không tốn lượt của ai.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const engine = require('../../src/game-engine/game-lesson');
Object.assign(globalThis, engine);
const { gameLessonFromAi } = require('../../src/game-engine/game-lesson-from-ai');

// Test chạy từ `dist/tests/unit`, nên gốc repo là ba cấp lên — fixture KHÔNG được chép vào dist.
const fixture = JSON.parse(
  readFileSync(join(__dirname, '..', '..', '..', 'tests', 'fixtures', 'lesson-ai-live.json'), 'utf8')
);

// 1. Payload thật vẫn dựng được, và không có lỗi kiểm.
{
  assert.ok(fixture.lesson, 'fixture phải có bài học đã dựng');
  assert.deepEqual(validateGameLesson(fixture.lesson), [], 'bài học chụp từ model thật phải qua luật kiểm');
}

// 2. Dựng LẠI từ PAYLOAD model đã trả (`fixture.payload`) ⇒ cùng số chặng, cùng loại trò, không lỗi.
//    Đây mới là phép đo đúng: `fixture.lesson` đã là GameLesson, đưa nó vào bộ dựng là đo sai đầu vào.
{
  assert.ok(fixture.payload && Array.isArray(fixture.payload.stages), 'fixture phải giữ payload model trả');
  const rebuilt = gameLessonFromAi(fixture.payload, { now: fixture.lesson.createdAt });
  assert.equal(rebuilt.problems.length, 0, rebuilt.problems.join(' | '));
  assert.equal(rebuilt.lesson.stages.length, fixture.lesson.stages.length);
  assert.deepEqual(
    rebuilt.lesson.stages.map((stage: { gameType: string }) => stage.gameType),
    fixture.lesson.stages.map((stage: { gameType: string }) => stage.gameType)
  );
}

// 3. Nội dung có thật: mỗi chặng có câu hỏi dùng được, chặng "ghép cặp" có ≥2 cặp.
{
  for (const stage of fixture.lesson.stages) {
    const usable = stage.game.matchingGame
      ? stage.game.matchingGame.pairs.length
      : stage.game.treasureHunt
        ? stage.game.treasureHunt.stages.length
        : stage.game.race
          ? stage.game.race.questions.length
          : stage.game.questions.length;
    assert.ok(usable >= 2, 'chặng ' + stage.id + ' phải có ≥2 mục chơi được, đang có ' + usable);
  }
}

// 4. Đáp án đúng của mỗi câu trắc nghiệm nằm TRONG phương án của chính nó.
{
  for (const stage of fixture.lesson.stages) {
    for (const question of stage.game.questions || []) {
      assert.ok(
        question.options.some((option: { id: string }) => option.id === question.correctOptionId),
        'câu "' + question.prompt + '" có đáp án đúng không nằm trong phương án'
      );
    }
  }
}

console.log(
  'game-lesson-from-ai-live: fixture thật (' + fixture.lesson.stages.length + ' chặng, ' +
    fixture.lesson.stages.map((stage: { gameType: string }) => stage.gameType).join('+') + ') qua luật kiểm, dựng lại được — qua'
);
