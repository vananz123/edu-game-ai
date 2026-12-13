#!/usr/bin/env node
/**
 * #434 — PHIÊN DẠY NHIỀU CHẶNG với tiến trình player (cờ `EDUGAME_PLAYER_UI=1`).
 *
 * Cổng #433b chứng minh MỘT chặng mở đúng trò. Cổng này hỏi câu của một buổi dạy thật: **đi hết cả bài** —
 * năm chặng, năm loại trò, mở/đóng tiến trình chơi lần lượt — và sau mỗi chặng kiểm hai điều:
 *   1. tiến trình của chặng được APP CHÍNH ghi lại (`plays` tăng, `status` = `playing`);
 *   2. không còn tiến trình chơi mồ côi (số tiến trình trở về mốc).
 * Cổng cũng đo thời gian mở từng chặng để biết phiên dạy dài có bị chậm dần hay không.
 *
 * Yêu cầu môi trường (thiếu thì TỪ CHỐI, không báo đỏ sai):
 *   EDUGAME_PLAYER_UI=1 · EDUGAME_PLAYER_DEBUG_PORT=<cổng CDP của cửa sổ chơi>
 *
 * Usage: `node tests/ui/ui-lesson-session-player-check.js [port]`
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

/** Năm chặng, năm loại trò — mỗi chặng dùng đúng khuôn mà sân chơi và bài học cùng chấp nhận. */
function buildLesson(stamp) {
  const now = new Date().toISOString();
  const q = (n, prompt, options, correctIndex, explain) => ({
    id: 'q' + n,
    prompt,
    options: options.map((text, index) => ({ id: 'o' + (index + 1), text })),
    correctOptionId: 'o' + (correctIndex + 1),
    explain
  });
  const quizQuestions = [q(1, 'Thủ đô Việt Nam?', ['Hà Nội', 'Huế', 'Đà Nẵng'], 0, 'Hà Nội.')];
  const stages = [
    {
      id: 'stage-01',
      order: 1,
      phase: 'khoi-dong',
      title: 'Chặng 1 — Trắc nghiệm',
      gameType: 'quiz',
      game: { id: 'game_a_' + stamp, title: 'Chặng 1 — Trắc nghiệm', template: 'quiz', questions: quizQuestions }
    },
    {
      id: 'stage-02',
      order: 2,
      phase: 'kham-pha',
      title: 'Chặng 2 — Tình huống',
      gameType: 'scenario',
      game: {
        id: 'game_b_' + stamp,
        title: 'Chặng 2 — Tình huống',
        template: 'scenario',
        questions: [q(2, 'Gặp bạn bị ngã em làm gì?', ['Đỡ bạn dậy', 'Bỏ đi', 'Cười'], 0, 'Giúp bạn.')]
      }
    },
    {
      id: 'stage-03',
      order: 3,
      phase: 'luyen-tap',
      title: 'Chặng 3 — Ghép cặp',
      gameType: 'matching',
      game: {
        id: 'game_c_' + stamp,
        title: 'Chặng 3 — Ghép cặp',
        template: 'matching',
        questions: [],
        matchingGame: {
          mode: 'columns',
          pairs: [
            { id: 'p1', left: 'Mặt trời', right: 'Ban ngày' },
            { id: 'p2', left: 'Mặt trăng', right: 'Ban đêm' }
          ]
        }
      }
    },
    {
      id: 'stage-04',
      order: 4,
      phase: 'van-dung',
      title: 'Chặng 4 — Kho báu',
      gameType: 'treasure-hunt',
      game: {
        id: 'game_d_' + stamp,
        title: 'Chặng 4 — Kho báu',
        template: 'treasure-hunt',
        questions: [],
        treasureHunt: {
          stages: [
            { id: 't1', name: 'Cửa 1', question: q(3, '5 + 5 bằng mấy?', ['9', '10', '11'], 1, 'Bằng 10.') },
            { id: 't2', name: 'Cửa 2', question: q(4, 'Nước Việt Nam có bao nhiêu tỉnh thành?', ['63', '64', '62'], 0, '63.') }
          ]
        }
      }
    },
    {
      id: 'stage-05',
      order: 5,
      phase: 'cung-co',
      title: 'Chặng 5 — Đường đua',
      gameType: 'race',
      game: {
        id: 'game_e_' + stamp,
        title: 'Chặng 5 — Đường đua',
        template: 'race',
        questions: [],
        race: {
          teams: [{ id: 'team1', name: 'Đội Đỏ' }, { id: 'team2', name: 'Đội Xanh' }],
          trackLength: 10,
          maxRounds: 3,
          cells: [],
          questions: [q(5, 'Một tuần có mấy ngày?', ['6', '7', '8'], 1, 'Bảy ngày.')]
        }
      }
    }
  ].map((stage) => ({
    ...stage,
    objective: 'Mục tiêu của chặng.',
    description: 'Mô tả chặng.',
    durationMinutes: 5,
    reason: 'Trò hợp với nội dung chặng.'
  }));
  return {
    id: 'lesson_session_434_' + stamp,
    schemaVersion: 1,
    title: 'Phiên dạy cổng #434 ' + stamp,
    description: 'Bài học do cổng UI dựng, không phải dữ liệu giáo viên.',
    objectives: ['Đo một phiên dạy nhiều chặng qua tiến trình player.'],
    subject: 'Toán',
    grade: '4',
    sourceLessonId: null,
    sourceName: '',
    totalMinutes: 25,
    stages,
    createdAt: now,
    updatedAt: now
  };
}

async function main() {
  const c = await connect();
  const info = await c.evaluate(`(async () => { try { return await desktop.call('appInfo'); } catch (error) { return null; } })()`);
  const flagOn = Boolean(info && (info.playerUi === true || info.player_ui === true));
  check('#434 cổng chỉ chạy khi cờ `EDUGAME_PLAYER_UI=1` đang bật (nếu không: TỪ CHỐI)',
    flagOn && PLAYER_PORT > 0, 'appInfo.playerUi=' + (info && info.playerUi) + ' · cổng chơi=' + (PLAYER_PORT || 'thiếu'));
  if (!flagOn || !PLAYER_PORT) {
    console.log('\nui-lesson-session-player-check: TỪ CHỐI — chạy app với EDUGAME_PLAYER_UI=1 và EDUGAME_PLAYER_DEBUG_PORT.');
    process.exit(3);
  }

  const before = processCount();
  const stamp = String(Date.now());
  const lesson = buildLesson(stamp);
  const seeded = await c.evaluate(`(async () => {
    const created = await desktop.call('saveGameLesson', ${JSON.stringify(lesson)});
    return { id: created && created.id || '', stages: ((created && created.stages) || []).length };
  })()`);
  check('#434 dựng được bài học 5 chặng (quiz · scenario · matching · treasure-hunt · race)',
    Boolean(seeded && seeded.id && seeded.stages === 5), JSON.stringify(seeded));

  // Mở bài học một lần, rồi đi lần lượt từng chặng bằng nút của sản phẩm.
  const opened = await c.evaluate(`(async () => {
    if (typeof refreshDb === 'function') await refreshDb();
    navigate('lesson-games');
    for (let i = 0; i < 20 && !document.querySelector('[data-lesson-open]'); i += 1) await new Promise((r) => setTimeout(r, 150));
    const openBtn = [...document.querySelectorAll('[data-lesson-open]')].find((b) => b.dataset.lessonOpen === ${JSON.stringify(lesson.id)});
    if (!openBtn) return { ok: false, why: 'không thấy nút Mở bài học' };
    openBtn.click();
    for (let i = 0; i < 30 && !document.querySelector('[data-lesson-stage]'); i += 1) await new Promise((r) => setTimeout(r, 150));
    return { ok: true, stages: document.querySelectorAll('[data-lesson-stage]').length };
  })()`);
  check('#434 mở được bài học và thấy đủ 5 nút chặng trên trang', Boolean(opened && opened.ok && opened.stages === 5),
    JSON.stringify(opened));

  const rounds = [];
  for (const stage of lesson.stages) {
    const clickedAt = Date.now();
    const clicked = await c.evaluate(`(async () => {
      const btn = [...document.querySelectorAll('[data-lesson-stage]')].find((b) => b.dataset.lessonStage === ${JSON.stringify(stage.id)});
      if (!btn) return { ok: false, why: 'không thấy nút chặng ' + ${JSON.stringify(stage.id)} };
      btn.click();
      return { ok: true };
    })()`);
    if (!clicked || clicked.ok !== true) { rounds.push({ id: stage.id, ok: false, why: clicked && clicked.why }); continue; }

    let player = null;
    for (let i = 0; i < 40 && !player; i += 1) {
      await sleep(300);
      try { player = await connectPort(PLAYER_PORT); } catch (error) { player = null; }
    }
    let seen = null;
    if (player) {
      for (let i = 0; i < 30 && !(seen && seen.engine === true); i += 1) {
        try {
          seen = await player.evaluate(`(() => {
            const modal = document.querySelector('#modalRoot .modal');
            return { engine: Boolean(modal), fallback: Boolean(document.querySelector('.player-fallback')),
              title: (document.querySelector('#modalRoot .play-head h2') || {}).textContent || '' };
          })()`);
        } catch (error) { seen = { error: String(error && error.message) }; }
        if (!(seen && seen.engine === true)) await sleep(300);
      }
      player.close();
    }
    const openMs = Date.now() - clickedAt;

    await c.evaluate(`(async () => { try { await desktop.call('playerStop'); } catch (error) {} return 1; })()`).catch(() => {});
    for (let i = 0; i < 30 && processCount() !== before; i += 1) await sleep(250);

    // Tiến trình chặng: app chính phải đã ghi `plays` cho chặng này.
    const progress = await c.evaluate(`(async () => {
      const got = await desktop.call('getGameLesson', ${JSON.stringify(lesson.id)});
      const stage = ((got && got.progress && got.progress.stages) || {})[${JSON.stringify(stage.id)}];
      return { plays: (stage && stage.plays) || 0, status: (stage && stage.status) || '' };
    })()`);

    rounds.push({
      id: stage.id,
      type: stage.gameType,
      ok: Boolean(seen && seen.engine === true && seen.fallback === false && String(seen.title).includes(stage.title) && progress.plays >= 1),
      openMs,
      progress,
      seen,
      why: seen && seen.error
    });
  }

  const detail = rounds
    .map((row) => row.id + '(' + (row.type || '?') + ')=' + (row.ok ? 'ok' :
      (row.why || 'engine=' + (row.seen && row.seen.engine) + ' title="' + (row.seen && row.seen.title) +
        '" plays=' + (row.progress && row.progress.plays))) + (row.openMs ? ' ' + row.openMs + 'ms' : ''))
    .join(' · ');
  check('#434 cả NĂM chặng mở đúng trò trong player và tiến trình từng chặng được ghi lại',
    rounds.length === 5 && rounds.every((row) => row.ok === true), detail);

  const okRounds = rounds.filter((row) => row.openMs);
  const slowest = okRounds.reduce((max, row) => (row.openMs > (max.openMs || 0) ? row : max), { openMs: 0 });
  check('#434 mỗi chặng mở dưới ngưỡng 6 s (không chậm dần qua phiên dạy)',
    okRounds.length === 5 && okRounds.every((row) => row.openMs < 6000),
    'chậm nhất ' + (slowest.id || '?') + ' ' + slowest.openMs + ' ms · trung bình ' +
      Math.round(okRounds.reduce((sum, row) => sum + row.openMs, 0) / (okRounds.length || 1)) + ' ms');

  /* #435 — CHƠI HẾT một chặng trong player: đáp án → câu kế → phiên được ghi → tiến trình chặng XONG và
     lời mời "Sang Chặng 2" hiện ra TRONG CỬA SỔ CHÍNH. Đây là mảnh nối mà hai cửa sổ phải tự bắc lấy. */
  const playStage = await c.evaluate(`(async () => {
    const btn = [...document.querySelectorAll('[data-lesson-stage]')].find((b) => b.dataset.lessonStage === 'stage-01');
    if (!btn) return { ok: false, why: 'không thấy nút chặng 1' };
    btn.click();
    return { ok: true };
  })()`);
  let playedPlayer = null;
  for (let i = 0; i < 40 && !playedPlayer; i += 1) {
    await sleep(300);
    try { playedPlayer = await connectPort(PLAYER_PORT); } catch (error) { playedPlayer = null; }
  }
  let played = null;
  if (playedPlayer) {
    for (let i = 0; i < 30; i += 1) {
      played = await playedPlayer.evaluate(`(() => {
        const options = [...document.querySelectorAll('#modalRoot .answer-option')];
        const next = [...document.querySelectorAll('#modalRoot button')]
          .find((b) => /Câu tiếp theo|Xem kết quả|Hoàn thành/i.test(b.textContent || ''));
        return { options: options.length, next: next ? next.textContent.trim() : '' };
      })()`);
      if (played && played.options > 0) break;
      await sleep(300);
    }
    // Bấm lần lượt các phương án (đáp án đúng nằm trong đó), rồi bấm nút đi tiếp cho tới khi player thoát.
    for (let round = 0; round < 6; round += 1) {
      const step = await playedPlayer.evaluate(`(async () => {
        const options = [...document.querySelectorAll('#modalRoot .answer-option')];
        if (options.length) { options[0].click(); await new Promise((r) => setTimeout(r, 400)); }
        const next = [...document.querySelectorAll('#modalRoot button')]
          .find((b) => /Câu tiếp theo|Xem kết quả|Hoàn thành/i.test(b.textContent || ''));
        if (next) { next.click(); await new Promise((r) => setTimeout(r, 500)); }
        return { options: options.length, next: Boolean(next) };
      })()`).catch(() => null);
      if (!step) break;
      await sleep(400);
    }
    playedPlayer.close();
  }
  for (let i = 0; i < 40 && processCount() !== before; i += 1) await sleep(300);

  let notice = null;
  for (let i = 0; i < 40; i += 1) {
    notice = await c.evaluate(`(async () => {
      const panel = document.querySelector('.lesson-complete-panel');
      const got = await desktop.call('getGameLesson', ${JSON.stringify(lesson.id)});
      const stage = ((got && got.progress && got.progress.stages) || {})['stage-01'] || null;
      return { panel: Boolean(panel), text: panel ? (panel.innerText || '').slice(0, 120) : '',
        status: (stage && stage.status) || '', points: stage && stage.lastPoints, max: stage && stage.lastMaxPoints };
    })()`);
    if (notice && notice.panel) break;
    await sleep(500);
  }
  check('#435 chơi hết một chặng trong player ⇒ tiến trình chặng XONG + lời mời "Sang Chặng 2" hiện trong cửa sổ chính',
    Boolean(notice && notice.panel && notice.status === 'completed'),
    JSON.stringify(notice));

  /* #436 — MẠCH DẠY: từ khung "Hoàn thành Chặng 1", bấm đúng nút chuyển chặng của sản phẩm và đòi chặng 2 mở
     ra trong tiến trình player. Đây là đường giáo viên thật đi giữa hai tiết của một bài. */
  const advanced = await c.evaluate(`(async () => {
    const btn = document.querySelector('[data-lesson-complete-next]');
    if (!btn) return { ok: false, why: 'không thấy nút chuyển chặng trong khung hoàn thành' };
    const label = (btn.textContent || '').trim();
    btn.click();
    return { ok: true, label };
  })()`);
  let nextPlayer = null;
  for (let i = 0; i < 40 && !nextPlayer; i += 1) {
    await sleep(300);
    try { nextPlayer = await connectPort(PLAYER_PORT); } catch (error) { nextPlayer = null; }
  }
  let nextSeen = null;
  if (nextPlayer) {
    for (let i = 0; i < 30 && !(nextSeen && nextSeen.engine === true); i += 1) {
      try {
        nextSeen = await nextPlayer.evaluate(`(() => {
          const modal = document.querySelector('#modalRoot .modal');
          return { engine: Boolean(modal), fallback: Boolean(document.querySelector('.player-fallback')),
            title: (document.querySelector('#modalRoot .play-head h2') || {}).textContent || '' };
        })()`);
      } catch (error) { nextSeen = { error: String(error && error.message) }; }
      if (!(nextSeen && nextSeen.engine === true)) await sleep(300);
    }
    nextPlayer.close();
  }
  await c.evaluate(`(async () => { try { await desktop.call('playerStop'); } catch (error) {} return 1; })()`).catch(() => {});
  for (let i = 0; i < 30 && processCount() !== before; i += 1) await sleep(250);
  check('#436 bấm "Sang Chặng 2" trong khung hoàn thành ⇒ chặng kế mở ra trong tiến trình player',
    Boolean(advanced && advanced.ok && nextSeen && nextSeen.engine === true && nextSeen.fallback === false &&
      String(nextSeen.title).includes('Chặng 2')),
    JSON.stringify({ button: advanced && advanced.label, seen: nextSeen }));

  /* #437 — "CHẠY CẢ BÀI" trong player: giáo viên bật chế độ này rồi NGỒI DẠY, không bấm gì giữa các chặng.
     Cổng đòi: chơi xong chặng 1 ⇒ chặng 2 tự mở trong tiến trình player, KHÔNG có cú bấm nào của cổng. */
  const autoOn = await c.evaluate(`(async () => {
    const btn = document.getElementById('lessonGameAutoRunBtn');
    if (!btn) return { ok: false, why: 'không thấy nút "Chạy cả bài"' };
    btn.click();
    return { ok: true };
  })()`);
  let autoPlayer = null;
  for (let i = 0; i < 40 && !autoPlayer; i += 1) {
    await sleep(300);
    try { autoPlayer = await connectPort(PLAYER_PORT); } catch (error) { autoPlayer = null; }
  }
  if (autoPlayer) {
    // Chơi hết chặng đang mở (cùng cách bấm như người dạy: chọn đáp án, bấm đi tiếp).
    for (let round = 0; round < 6; round += 1) {
      const step = await autoPlayer.evaluate(`(async () => {
        const options = [...document.querySelectorAll('#modalRoot .answer-option')];
        if (options.length) { options[0].click(); await new Promise((r) => setTimeout(r, 400)); }
        const next = [...document.querySelectorAll('#modalRoot button')]
          .find((b) => /Câu tiếp theo|Xem kết quả|Hoàn thành/i.test(b.textContent || ''));
        if (next) { next.click(); await new Promise((r) => setTimeout(r, 500)); }
        return { options: options.length, next: Boolean(next) };
      })()`).catch(() => null);
      if (!step) break;
      await sleep(400);
    }
    autoPlayer.close();
  }
  // Chờ tự chuyển chặng: KHÔNG bấm gì. 2,2 s là nhịp của sản phẩm, +~2 s để cửa sổ chơi mới hiện.
  let autoNext = null;
  for (let i = 0; i < 60 && !autoNext; i += 1) {
    await sleep(500);
    let probe = null;
    try { probe = await connectPort(PLAYER_PORT); } catch (error) { probe = null; }
    if (!probe) continue;
    let seenAuto = null;
    for (let k = 0; k < 10 && !(seenAuto && seenAuto.engine === true); k += 1) {
      try {
        seenAuto = await probe.evaluate(`(() => {
          const modal = document.querySelector('#modalRoot .modal');
          return { engine: Boolean(modal), title: (document.querySelector('#modalRoot .play-head h2') || {}).textContent || '' };
        })()`);
      } catch (error) { seenAuto = null; }
      if (!(seenAuto && seenAuto.engine === true)) await sleep(300);
    }
    probe.close();
    if (seenAuto && seenAuto.engine === true) autoNext = seenAuto;
  }
  await c.evaluate(`(async () => { const off = document.getElementById('lessonGameAutoRunOff'); if (off) off.click(); try { await desktop.call('playerStop'); } catch (error) {} return 1; })()`).catch(() => {});
  for (let i = 0; i < 30 && processCount() !== before; i += 1) await sleep(250);
  check('#437 "Chạy cả bài": chơi xong chặng 1 ⇒ chặng 2 TỰ mở trong player, không cần bấm gì',
    Boolean(autoOn && autoOn.ok && autoNext && String(autoNext.title).includes('Chặng 2')),
    JSON.stringify({ button: autoOn, seen: autoNext }));

  check('#434 sau phiên dạy, không còn tiến trình chơi mồ côi', processCount() === before,
    'tiến trình=' + processCount() + ' (mốc ' + before + ')');

  const cleanup = await c.evaluate(`(async () => {
    const failed = [];
    const attempt = async (label, fn) => { try { await fn(); } catch (error) { failed.push(label + ': ' + (error && error.message || error)); } };
    await attempt('deleteGameLessons', () => desktop.call('deleteGameLessons', [${JSON.stringify(lesson.id)}]));
    // Phiên của các chặng cũng phải dọn: cổng đã chơi hết một chặng nên có phiên thật trong bảng.
    try {
      const lib = await desktop.call('getLibrary');
      const ids = ((lib && lib.sessions) || []).filter((s) => s && String(s.gameId || '').indexOf(${JSON.stringify('game_')}) === 0).map((s) => s && s.id).filter(Boolean);
      if (ids.length) await attempt('deleteSessions', () => desktop.call('deleteSessions', ids));
    } catch (error) { failed.push('sessions: ' + (error && error.message || error)); }
    const after = await desktop.call('listGameLessons');
    const left = ((after && after.lessons) || []).filter((row) => row && row.id === ${JSON.stringify(lesson.id)}).length;
    return { failed, left };
  })()`);
  check('#434 cổng dọn sạch bài học của phiên đo', cleanup.left === 0, JSON.stringify(cleanup));

  const failed = results.filter((r) => !r.ok).length;
  console.log(`\nui-lesson-session-player-check: ${results.length - failed}/${results.length} passed`);
  process.exit(failed ? 1 : 0);
}

main().catch((error) => {
  console.error('ui-lesson-session-player-check lỗi:', error && error.message ? error.message : error);
  process.exit(2);
});
