// #386c — đo MỘT lần gọi model THẬT qua gateway đang chạy, với tài khoản tổng hợp.
//
//   set -a && . .env && set +a && node scripts/probe-live-lesson.mjs
//
// Script này TẠO một user tổng hợp rồi XOÁ nó ở cuối (khối finally), để phép đo không để lại rác trong
// dự án thật. Nó ghi lại payload thật vào `tests/fixtures/lesson-ai-live.json` cho test offline dùng.
// Số lượt của user tổng hợp là 1 (không đụng lượt của giáo viên thật).
//
// Vì sao phải đo thật: cổng UI thay `cloudGenerateLesson` bằng payload dựng sẵn, nên nó KHÔNG chứng
// minh được prompt/mô hình có tuân không. Ba lần chạy thật đã cho ba kết luận: (1) đường ống đúng,
// (2) lời khuyên chung "hãy đa dạng loại trò" bị bỏ qua — cả 3 chặng đều `quiz`, (3) chỉ định ĐÍCH
// DANH loại trò từng chặng thì mô hình theo (quiz + matching, quiz + matching + scenario).
//
// Ba bước: tạo user tổng hợp (admin API, đã xác nhận email) → lấy access token (password grant)
// → POST /v1/generate với kind='lesson'. Cuối cùng XOÁ user để không để lại rác trong dự án thật.
// Đây không phải dữ liệu học sinh: nội dung là một đoạn giáo án viết tay cho lần đo này.
import { fileURLToPath } from 'node:url';
import { writeFileSync } from 'node:fs';

const { parseLessonPayload } = await import(new URL('../dist/server/lesson-prompt.js', import.meta.url).href);

const SUPABASE_URL = process.env.SUPABASE_URL;
const ANON = process.env.SUPABASE_ANON_KEY;
const SERVICE = process.env.SUPABASE_SERVICE_ROLE_KEY;
const GATEWAY = (process.env.EDUGAME_AI_GATEWAY_URL || 'https://ai-gateway.dovanan-bth2017.workers.dev').replace(/\/+$/u, '');

const email = `ai-lesson-probe-${Date.now().toString(36)}@example.com`;
const password = 'Probe-' + Math.random().toString(36).slice(2, 12) + '!';

const LESSON = `Quang hợp ở thực vật
Quang hợp là quá trình lá cây sử dụng ánh sáng mặt trời để tạo ra chất hữu cơ từ nước và khí các-bô-níc.
Lá cây có lục lạp chứa chất diệp lục. Chất diệp lục hấp thụ ánh sáng mặt trời.
Trong quá trình quang hợp, cây thải ra khí ô-xi. Khí ô-xi cần cho sự sống của con người và động vật.
Rễ cây hút nước và muối khoáng từ đất. Thân cây vận chuyển nước lên lá.
Lá cây thoát hơi nước qua lỗ khí ở mặt dưới của lá.`;

async function json(url, options) {
  const response = await fetch(url, options);
  const text = await response.text();
  let body = null;
  try { body = text ? JSON.parse(text) : null; } catch { body = text; }
  return { status: response.status, body };
}

let userId = null;
try {
  const created = await json(`${SUPABASE_URL}/auth/v1/admin/users`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', apikey: SERVICE, Authorization: `Bearer ${SERVICE}` },
    body: JSON.stringify({ email, password, email_confirm: true })
  });
  console.log('tạo user tổng hợp:', created.status, created.status === 200 ? 'ok' : JSON.stringify(created.body).slice(0, 200));
  userId = created.body && created.body.id;
  if (!userId) throw new Error('không tạo được user để đo');

  const signin = await json(`${SUPABASE_URL}/auth/v1/token?grant_type=password`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', apikey: ANON },
    body: JSON.stringify({ email, password })
  });
  const token = signin.body && signin.body.access_token;
  console.log('đăng nhập:', signin.status, token ? 'có token' : JSON.stringify(signin.body).slice(0, 200));
  if (!token) throw new Error('không lấy được token');

  const started = Date.now();
  const generated = await json(`${GATEWAY}/v1/generate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({
      text: LESSON,
      sourceName: 'quang-hop.txt',
      subject: 'Tự nhiên và Xã hội',
      grade: '4',
      kind: 'lesson',
      stageCount: 3,
      idempotencyKey: 'probe-' + Date.now().toString(36) + '-a1',
      questionCount: 8,
      template: 'quiz'
    })
  });
  const elapsed = Date.now() - started;
  console.log('POST /v1/generate kind=lesson:', generated.status, elapsed + 'ms');
  if (generated.status !== 200) {
    console.log('body:', JSON.stringify(generated.body).slice(0, 600));
    process.exitCode = 1;
  } else {
    const usage = generated.body.usage || {};
    console.log('provider=' + generated.body.provider, 'usage=' + JSON.stringify(usage));
    const parsed = parseLessonPayload(JSON.stringify(generated.body.lesson));
    console.log('bộ đọc phía máy chủ chấp nhận payload trả về:', parsed.ok ? 'CÓ' : 'KHÔNG — ' + parsed.reason);
    if (parsed.ok) {
      console.log('tiêu đề:', parsed.lesson.title, '| môn:', parsed.lesson.subject, '| lớp:', parsed.lesson.grade);
      const questions = parsed.lesson.stages.reduce((sum, stage) => sum + stage.questions.length, 0);
      console.log('chặng:', parsed.lesson.stages.length, '| tổng câu:', questions);
      for (const stage of parsed.lesson.stages) {
        console.log(' - [' + stage.gameType + '] ' + stage.title + ' (' + stage.durationMinutes + "') " + stage.questions.length + ' câu · ' + (stage.reason || 'không có lý do').slice(0, 80));
        console.log('    câu 1:', stage.questions[0].prompt.slice(0, 90), '⇒', stage.questions[0].options[stage.questions[0].correctIndex].slice(0, 60));
      }
      const allCorrect = parsed.lesson.stages.flatMap((stage) => stage.questions).every((question) =>
        /quang hợp|lục lạp|diệp lục|ô-xi|ô xi|oxy|nước|muối khoáng|lỗ khí|ánh sáng/iu.test(question.prompt + ' ' + question.options.join(' ')));
      console.log('mọi câu nói về nội dung tài liệu (không lạc đề):', allCorrect ? 'CÓ' : 'KHÔNG');
      // Đo ĐÚNG đường của app: payload thật → gameLessonFromAi (game-engine) → validateGameLesson.
      const { createRequire } = await import('node:module');
      const req = createRequire(import.meta.url);
      Object.assign(globalThis, req(new URL('../dist/src/game-engine/game-lesson.js', import.meta.url).pathname.replace(/^\/[A-Za-z]:/u, (m) => m.slice(1))));
      const { gameLessonFromAi } = req(new URL('../dist/src/game-engine/game-lesson-from-ai.js', import.meta.url).pathname.replace(/^\/[A-Za-z]:/u, (m) => m.slice(1)));
      const built = gameLessonFromAi(generated.body.lesson, { now: new Date().toISOString(), sourceName: 'quang-hop.txt' });
      console.log('app dựng được bài học từ payload thật:', built.lesson ? 'CÓ' : 'KHÔNG', '| lỗi kiểm:', built.problems.length);
      if (built.lesson) {
        console.log('  chặng sau khi dựng:', built.lesson.stages.map((stage) => stage.id + ':' + stage.gameType + '(' + (stage.game.matchingGame ? stage.game.matchingGame.pairs.length : stage.game.questions.length) + ')').join(' '));
        writeFileSync(fileURLToPath(new URL('../tests/fixtures/lesson-ai-live.json', import.meta.url)), JSON.stringify({ payload: generated.body.lesson, lesson: built.lesson, notes: 'Chụp từ gateway thật (gemini-3.5-flash-lite), tài khoản tổng hợp, đã xoá.' }, null, 2) + String.fromCharCode(10));
        console.log('  đã lưu fixture: tests/fixtures/lesson-ai-live.json');
      }
      if (!built.lesson || built.problems.length) process.exitCode = 1;
    } else {
      process.exitCode = 1;
    }
  }
} catch (error) {
  console.log('LỖI:', error.message);
  process.exitCode = 1;
} finally {
  if (userId) {
    const removed = await json(`${SUPABASE_URL}/auth/v1/admin/users/${userId}`, {
      method: 'DELETE',
      headers: { apikey: SERVICE, Authorization: `Bearer ${SERVICE}` }
    });
    console.log('xoá user tổng hợp:', removed.status);
  }
}
