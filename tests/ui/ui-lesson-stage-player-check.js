#!/usr/bin/env node
/**
 * #433b — ĐƯỜNG SẢN PHẨM cho CHẶNG BÀI HỌC: cờ `EDUGAME_PLAYER_UI=1` ⇒ bấm "Chạy chặng" của một bài học
 * mở TIẾN TRÌNH player với CHÍNH trò của chặng ấy.
 *
 * Vì sao phải có cổng riêng: `ui-lesson-stage-player-gap.test.ts` chỉ đọc mã nguồn. Trò của chặng KHÔNG nằm
 * trong thư viện (id `lesson-stage-N`), nên nếu `playerLaunch` lại đọc theo id thì cửa sổ chơi mở ra lỗi
 * "Không tìm thấy trò chơi" — đúng lúc giáo viên đang dạy. Cổng này dựng một bài học thật (2 chặng, hai loại
 * trò khác nhau), bấm đúng nút của sản phẩm, và đòi cửa sổ chơi mở đúng trò của tTỪNG chặng.
 *
 * Yêu cầu môi trường (thiếu thì TỪ CHỐI, không báo đỏ sai):
 *   EDUGAME_PLAYER_UI=1 · EDUGAME_PLAYER_DEBUG_PORT=<cổng CDP của cửa sổ chơi>
 *
 * Usage: `node tests/ui/ui-lesson-stage-player-check.js [port]`
 */
process.argv[2] = process.argv[2] || process.env.CDP_PORT || '9570';
const { connect, check, results } = require('../manual/lib/ui-check-lib');
const { execFileSync } = require('node:child_process');

const PLAYER_PORT = Number(process.env.EDUGAME_PLAYER_DEBUG_PORT || 0);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function processCount() {
  try {
    const out = execFileSync('powershell', ['-NoProfile', '-Command',
      `(Get-Process -Name 'edugame-studio-tauri' -ErrorAction SilentlyContinue | Measure-Object).Count`],
      { encoding: 'utf8' });
    return Number(String(out).trim()) || 0;
  } catch {
    return -1;
  }
}

async function connectPort(port) {
  const list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
  const page = list.find((t) => t.type === 'page' && /player\.html/.test(t.url));
  if (!page) return null;
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    ws.addEventListener('open', resolve, { once: true });
    ws.addEventListener('error', reject, { once: true });
  });
  let id = 0;
  const pending = new Map();
  ws.addEventListener('message', (event) => {
    const message = JSON.parse(event.data);
    if (message.id && pending.has(message.id)) {
      const entry = pending.get(message.id);
      pending.delete(message.id);
      message.error ? entry.reject(new Error(message.error.message)) : entry.resolve(message.result);
    }
  });
  const evaluate = (expression) => new Promise((resolve, reject) => {
    const next = ++id;
    pending.set(next, { resolve, reject });
    ws.send(JSON.stringify({ id: next, method: 'Runtime.evaluate', params: { expression, awaitPromise: true, returnByValue: true } }));
    setTimeout(() => { if (pending.has(next)) { pending.delete(next); reject(new Error('cdp timeout')); } }, 15000);
  }).then((result) => {
    if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description || 'eval error');
    return result.result.value;
  });
  return { evaluate, close: () => ws.close() };
}

/** Hai chặng, hai loại trò: quiz và matching — để phép đo không thể "đúng nhờ may". */
function buildLesson(stamp) {
  const now = new Date().toISOString();
  // Khuôn DÙNG THẬT của sân chơi (không phải khuôn cũ): `prompt` + `options[{id,text}]` + `correctOptionId`.
  // Dùng khuôn cũ (`question` + mảng chuỗi) thì bài học bị từ chối ngay khi lưu — đúng như lần chạy đầu.
  const q = (prompt, pairs, correctIndex, explain) => ({
    id: 'q_' + prompt.length + '_' + correctIndex,
    prompt,
    options: pairs.map((text, index) => ({ id: 'o' + (index + 1), text })),
    correctOptionId: 'o' + (correctIndex + 1),
    explain
  });
  const quiz = {
    id: 'game_stage_a_' + stamp,
    title: 'Chặng 1 — Ôn tập nhanh',
    template: 'quiz',
    questions: [
      q('Thủ đô của Việt Nam là gì?', ['Hà Nội', 'Huế', 'Đà Nẵng'], 0, 'Hà Nội.'),
      q('2 + 3 bằng mấy?', ['4', '5', '6'], 1, 'Bằng 5.'),
      q('Nước nào có hình lá phong trên cờ?', ['Canada', 'Nhật Bản', 'Na Uy'], 0, 'Canada.')
    ]
  };
  const matching = {
    id: 'game_stage_b_' + stamp,
    title: 'Chặng 2 — Ghép cặp',
    template: 'matching',
    questions: [],
    matchingGame: {
      mode: 'columns',
      pairs: [
        { id: 'p1', left: 'Mặt trời', right: 'Ban ngày' },
        { id: 'p2', left: 'Mặt trăng', right: 'Ban đêm' }
      ]
    }
  };
  const stage = (id, order, gameType, title, game) => ({
    id,
    order,
    phase: order === 1 ? 'khoi-dong' : 'luyen-tap',
    title,
    objective: 'Mục tiêu của chặng.',
    description: 'Mô tả chặng.',
    durationMinutes: 5,
    gameType,
    reason: 'Trò hợp với nội dung chặng.',
    game
  });
  return {
    id: 'lesson_gate_433_' + stamp,
    schemaVersion: 1,
    title: 'Bài học cổng #433 ' + stamp,
    description: 'Bài học do cổng UI dựng, không phải dữ liệu giáo viên.',
    objectives: ['Kiểm đường chặng → tiến trình player.'],
    subject: 'Toán',
    grade: '4',
    sourceLessonId: null,
    sourceName: '',
    totalMinutes: 10,
    stages: [
      stage('stage-01', 1, 'quiz', 'Chặng 1 — Ôn tập nhanh', quiz),
      stage('stage-02', 2, 'matching', 'Chặng 2 — Ghép cặp', matching)
    ],
    createdAt: now,
    updatedAt: now
  };
}

async function main() {
  const c = await connect();
  const info = await c.evaluate(`(async () => { try { return await desktop.call('appInfo'); } catch (error) { return null; } })()`);
  const flagOn = Boolean(info && (info.playerUi === true || info.player_ui === true));
  check('#433b cổng chỉ chạy khi cờ `EDUGAME_PLAYER_UI=1` đang bật (nếu không: TỪ CHỐI)',
    flagOn && PLAYER_PORT > 0, 'appInfo.playerUi=' + (info && info.playerUi) + ' · cổng chơi=' + (PLAYER_PORT || 'thiếu'));
  if (!flagOn || !PLAYER_PORT) {
    console.log('\nui-lesson-stage-player-check: TỪ CHỐI — chạy app với EDUGAME_PLAYER_UI=1 và EDUGAME_PLAYER_DEBUG_PORT.');
    process.exit(3);
  }

  const before = processCount();
  const stamp = String(Date.now());
  const lesson = buildLesson(stamp);
  const seeded = await c.evaluate(`(async () => {
    const created = await desktop.call('saveGameLesson', ${JSON.stringify(lesson)});
    return { id: created && created.id || '', stages: ((created && created.stages) || []).map((s) => s.id) };
  })()`);
  check('#433b dựng được bài học 2 chặng (quiz + matching) để đo', Boolean(seeded && seeded.id && seeded.stages.length === 2),
    JSON.stringify(seeded));

  const opened = [];
  for (const row of [
    { stageId: 'stage-01', title: 'Chặng 1 — Ôn tập nhanh' },
    { stageId: 'stage-02', title: 'Chặng 2 — Ghép cặp' }
  ]) {
    const clicked = await c.evaluate(`(async () => {
      if (typeof refreshDb === 'function') await refreshDb();
      // Cổng phải tự dựng TRẠNG THÁI nó đo: một cổng khác có thể đang để trang bài học (chi tiết) mở, và khi
      // ấy danh sách không có nút "Mở bài học" nào — lần chạy đầu đã đỏ vì lý do ấy, không phải vì sản phẩm.
      navigate('library');
      await new Promise((r) => setTimeout(r, 300));
      // Mở bài học bằng đúng hàm của sản phẩm (lessonGameOpen) thay vì bấm nút trong danh sách: danh sách
      // chỉ đọc kho khi CHƯA có dữ liệu (họ lỗi #410), nên một cổng khác để lại trạng thái cũ là đủ làm lượt
      // đầu không thấy bài vừa seed. Phép đo của cổng này là NÚT CHẠY CHẶNG, không phải danh sách.
      if (typeof refreshDb === 'function') await refreshDb();
      navigate('lesson-games');
      await new Promise((r) => setTimeout(r, 200));
      await lessonGameOpen(${JSON.stringify(lesson.id)});
      await new Promise((r) => setTimeout(r, 400));
      for (let i = 0; i < 30 && !document.querySelector('[data-lesson-stage]'); i += 1) {
        await new Promise((r) => setTimeout(r, 150));
      }
      const stageBtn = [...document.querySelectorAll('[data-lesson-stage]')]
        .find((b) => b.dataset.lessonStage === ${JSON.stringify(row.stageId)});
      if (!stageBtn) return { ok: false, why: 'không thấy nút chạy chặng ' + ${JSON.stringify(row.stageId)}, count: document.querySelectorAll('[data-lesson-stage]').length };
      stageBtn.click();
      return { ok: true };
    })()`);
    if (!clicked || clicked.ok !== true) { opened.push({ stageId: row.stageId, ok: false, why: clicked && clicked.why }); continue; }

    let player = null;
    for (let i = 0; i < 40 && !player; i += 1) {
      await sleep(400);
      try { player = await connectPort(PLAYER_PORT); } catch (error) { player = null; }
    }
    // Chờ sân chơi, không lấy mẫu một lần: mục tiêu CDP có mặt trước khi snapshot tới.
    let seen = null;
    if (player) {
      for (let i = 0; i < 30 && !(seen && seen.engine === true); i += 1) {
        try {
          seen = await player.evaluate(`(() => {
            const modal = document.querySelector('#modalRoot .modal');
            return { engine: Boolean(modal), fallback: Boolean(document.querySelector('.player-fallback')),
              title: (document.querySelector('#modalRoot .play-head h2') || {}).textContent || '',
              text: (modal ? modal.innerText : '').slice(0, 90) };
          })()`);
        } catch (error) { seen = { error: String(error && error.message) }; }
        if (!(seen && seen.engine === true)) await sleep(400);
      }
      player.close();
    }
    opened.push({
      stageId: row.stageId,
      ok: Boolean(seen && seen.engine === true && seen.fallback === false && String(seen.title).includes(row.title)),
      why: seen && seen.error,
      seen
    });
    await c.evaluate(`(async () => { try { await desktop.call('playerStop'); } catch (error) {} return 1; })()`).catch(() => {});
    for (let i = 0; i < 30 && processCount() !== before; i += 1) await sleep(300);
  }

  check('#433b chặng quiz và chặng ghép cặp mở đúng trò của chặng trong tiến trình player',
    opened.length === 2 && opened.every((row) => row.ok === true),
    opened.map((row) => row.stageId + '=' + (row.ok ? 'ok' : (row.why || ('engine=' + (row.seen && row.seen.engine) + ' title="' + (row.seen && row.seen.title) + '" text="' + (row.seen && row.seen.text) + '"')))).join(' · '));

  check('#433b sau mỗi chặng, tiến trình chơi đóng lại (không để lại cửa sổ mồ côi)', processCount() === before,
    'tiến trình=' + processCount() + ' (mốc ' + before + ')');

  const cleanup = await c.evaluate(`(async () => {
    const failed = [];
    const attempt = async (label, fn) => { try { await fn(); } catch (error) { failed.push(label + ': ' + (error && error.message || error)); } };
    await attempt('deleteGameLessons', () => desktop.call('deleteGameLessons', [${JSON.stringify(lesson.id)}]));
    const after = await desktop.call('listGameLessons');
    const left = ((after && after.lessons) || []).filter((row) => row && row.id === ${JSON.stringify(lesson.id)}).length;
    return { failed, left };
  })()`);
  check('#433b cổng dọn sạch bài học của lượt đo', cleanup.left === 0, JSON.stringify(cleanup));

  const failed = results.filter((r) => !r.ok).length;
  console.log(`\nui-lesson-stage-player-check: ${results.length - failed}/${results.length} passed`);
  process.exit(failed ? 1 : 0);
}

main().catch((error) => {
  console.error('ui-lesson-stage-player-check lỗi:', error && error.message ? error.message : error);
  process.exit(2);
});
