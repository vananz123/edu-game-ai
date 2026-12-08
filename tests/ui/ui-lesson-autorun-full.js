/**
 * #389 — chạy TRỌN một bài học 5 chặng bằng chế độ "Chạy cả bài", tự trả lời mọi loại trò.
 *
 *   node tests/ui/ui-lesson-autorun-full.js [port]
 *
 * Cổng `ui-lesson-games-check` chỉ chơi hết chặng 1 (quiz) rồi đo bước tự chuyển. Script này làm
 * phần còn lại trên BẢN DỰNG THẬT: tạo một bài học từ chữ dán (bộ thiết kế cho ra quiz + ghép cặp +
 * kho báu + điền từ + đường đua), bật "Chạy cả bài", tự chơi cho tới khi app tự tắt chế độ ở chặng
 * cuối, rồi XOÁ đúng bài học của nó.
 *
 * Exit 0 = cả 5 chặng hoàn thành trong chế độ tự động. Exit 1 = dừng giữa đường (in ra đang đứng ở
 * loại trò nào) — đó là một lỗi hoặc của app, hoặc của chính bộ tự chơi này.
 */
const PORT = Number(process.argv[2] || 9434);

const LESSON_TEXT = `Quang hợp ở thực vật
Quang hợp là quá trình lá cây sử dụng ánh sáng mặt trời để tạo ra chất hữu cơ từ nước và khí các-bô-níc.
Lá cây có lục lạp chứa chất diệp lục. Chất diệp lục hấp thụ ánh sáng mặt trời.
Trong quá trình quang hợp, cây thải ra khí ô-xi. Khí ô-xi cần cho sự sống của con người và động vật.
Rễ cây hút nước và muối khoáng từ đất. Thân cây vận chuyển nước lên lá.
Lá cây thoát hơi nước qua lỗ khí ở mặt dưới của lá. Thoát hơi nước giúp cây mát và hút nước lên.
Hô hấp ở thực vật lấy khí ô-xi và thải ra khí các-bô-níc. Hô hấp diễn ra cả ngày lẫn đêm.
Trồng cây xanh giúp không khí sạch hơn và giảm bụi. Cần tưới cây đủ nước nhưng không ngập úng.`;

(async () => {
  const list = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
  const page = list.find((x) => x.type === 'page');
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  let id = 0;
  const waiting = new Map();
  ws.onmessage = (event) => {
    const message = JSON.parse(event.data);
    if (waiting.has(message.id)) { waiting.get(message.id)(message); waiting.delete(message.id); }
  };
  await new Promise((resolve) => { ws.onopen = resolve; });
  const send = (method, params) => new Promise((resolve) => {
    const next = ++id;
    waiting.set(next, resolve);
    ws.send(JSON.stringify({ id: next, method, params }));
  });
  const evaluate = async (expression) => {
    const result = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (result.result.exceptionDetails) {
      throw new Error((result.result.exceptionDetails.exception || {}).description || 'lỗi trong trang');
    }
    return result.result.result.value;
  };

  // 0. Hồ sơ CỔNG SẠCH (EDUGAME_TAURI_GATE=1 + thư mục dữ liệu tạm) mở app bằng màn thiết lập AI: nó phủ
  //    toàn trang và nuốt cú bấm vào sidebar, nên phép đo sẽ đứng ở "không có #lessonGamePasteTitle".
  //    Đóng nó trước khi đo — cùng cách các cổng khác đã làm.
  await evaluate(`(async () => {
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    for (let i = 0; i < 40; i += 1) {
      if (document.querySelector('#modalRoot .setup-fullscreen')) break;
      await sleep(100);
    }
    if (typeof closeSetupWizard === 'function') closeSetupWizard('close');
    await sleep(400);
    return state.page;
  })()`);

  // 1. Tạo bài học từ chữ dán (bộ thiết kế offline ⇒ 5 chặng nhiều loại trò).
  const created = await evaluate(`(async () => {
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    document.querySelector('.nav-item[data-page="lesson-games"]').click();
    await sleep(900);
    /* #403: bảng tạo thu gọn khi trang đã có bài học — và nó CHỈ mở lần đầu khi kho còn rỗng, nên một hồ sơ
       cổng đã chạy việc khác sẽ thấy nó đóng. Cổng phải tự mở nó thay vì tin vào trạng thái của lượt trước. */
    const openCreate = document.querySelector('#lessonGameCreateOpenBtn');
    if (openCreate) { openCreate.click(); await sleep(700); }
    if (!document.querySelector('#lessonGamePasteTitle')) return { error: 'bảng tạo không mở' };
    document.querySelector('#lessonGamePasteTitle').value = 'Bài kiểm #389 chạy cả bài';
    document.querySelector('#lessonGamePasteText').value = ${JSON.stringify(LESSON_TEXT)};
    document.querySelector('#lessonGameFromTextBtn').click();
    await sleep(2200);
    const open = lessonGamesState.open;
    return {
      lessonId: open && open.lesson ? open.lesson.id : null,
      stages: open && open.lesson ? open.lesson.stages.map((s) => s.gameType) : [],
      page: state.page
    };
  })()`);
  console.log('bài học tạo ra:', created.stages.length, 'chặng ·', created.stages.join('+'), '· trang=' + created.page);
  if (!created.lessonId) { console.log('KHÔNG tạo được bài học — dừng'); process.exit(1); }
  /* #404: đường dán tay mở BẢN NHÁP (chưa có trong kho). Một giáo viên chạy cả bài cho học sinh thì lưu
     trước — và tiến trình các chặng chỉ ghi ra đĩa được khi bài đã có trong kho (khoá ngoại). */
  const savedDraft = await evaluate(`(async () => {
    const button = document.querySelector('#lessonSaveDraftBtn');
    if (!button) return { clicked: false };
    button.click();
    await new Promise((r) => setTimeout(r, 2200));
    const list = await desktop.call('listGameLessons');
    return { clicked: true, stored: (list || []).some((x) => x.id === ${JSON.stringify(created.lessonId)}) };
  })()`);
  console.log('lưu bản nháp trước khi chạy:', savedDraft.clicked ? (savedDraft.stored ? 'đã lưu' : 'KHÔNG lưu được') : 'không có nút Lưu');

  // 2. Bật "Chạy cả bài".
  await evaluate(`document.querySelector('#lessonGameAutoRunBtn').click(); 1`);
  await new Promise((resolve) => setTimeout(resolve, 1800));

  const AUTO_STEP = String.raw`(async () => {
      const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
      const click = (el) => { if (!el) return false; el.click(); return true; };
      const stageId = lessonGamesState.running ? lessonGamesState.running.stageId : null;
      const autoRun = lessonGamesState.autoRun;
      const playOpen = !!document.querySelector('#modalRoot .modal[data-player-theme]');
      // #399: ở chế độ "Chạy cả bài" KHÔNG được có khung "Chuyển chặng" — nó sẽ chặn chính bước tự chuyển.
      const notices = document.querySelectorAll('.lesson-info-backdrop').length;
      if (!playOpen) return { action: 'closed', stageId, autoRun, page: state.page, notices };
      /* #399b: ở lượt CHƠI LẠI chặng cuối, màn kết quả không có nút "tiếp" nào nên vòng tự chơi sẽ bấm
         "lưu kết quả" mãi. Cờ này cho nó đóng màn kết quả — và chỉ ở lượt đo ấy. */
      if (window.__egCloseResult === true && document.querySelector('#saveResultBtn')) {
        const closeResult = document.querySelector('[data-play-close]');
        if (closeResult) { click(closeResult); await sleep(700); return { action: 'close-result', stageId, autoRun, notices }; }
      }

      const game = state.currentGame || {};
      // a) Bảng ghép cặp hai cột: bấm từng cặp (trái rồi phải).
      // Lớp đánh dấu cặp đã ghép là "matched" (không phải "is-matched"): sai tên lớp thì phép đo
      // bấm lại đúng thẻ đã ghép và đứng im (đo được: 90 vòng cùng "match p1").
      const left = document.querySelector('[data-match-side="left"]:not(.matched)');
      if (left) {
        const pair = left.dataset.pair;
        click(left);
        await sleep(140);
        const right = document.querySelector('[data-match-side="right"][data-pair="' + pair + '"]');
        click(right);
        await sleep(320);
        return { action: 'match ' + pair, stageId, autoRun };
      }
      // b) Nút "Xem kết quả" của ghép cặp.
      if (document.querySelector('#matchingResultsBtn')) {
        click(document.querySelector('#matchingResultsBtn'));
        await sleep(600);
        return { action: 'matching-results', stageId, autoRun };
      }
      // c) Câu hỏi có đáp án đúng đã biết (quiz, tình huống, kho báu).
      // Kho báu giữ câu hỏi trong treasureHunt.stages[i].question, KHÔNG phải game.questions;
      // đọc sai chỗ thì phép đo đứng im ở chặng 3 (đo được: 50 vòng "wait").
      const treasure = game.treasureHunt;
      const treasureIndex = state.treasurePlay ? Number(state.treasurePlay.stageIndex || 0) : 0;
      const question = treasure && Array.isArray(treasure.stages)
        ? (treasure.stages[Math.min(treasureIndex, treasure.stages.length - 1)] || {}).question
        : (game.questions ? game.questions[state.gameIndex] : null);
      if (question && question.correctOptionId) {
        const button = document.querySelector('[data-answer="' + question.correctOptionId + '"]');
        // Chỉ bấm khi còn BẤM ĐƯỢC: sau khi trả lời, nút vẫn nằm đó nhưng đã disabled, và bấm lại
        // mãi một câu là đúng vòng lặp mà phép đo đầu tiên rơi vào (90 vòng cùng "answer q1").
        if (button && !button.disabled && button.getAttribute('aria-disabled') !== 'true') {
          click(button);
          await sleep(420);
          return { action: 'answer ' + (question.id || question.prompt || '?'), stageId, autoRun, notices };
        }
      }
      // c2) Câu ĐIỀN TỪ (đáp án gõ tay, có thể là "a; b" — dùng biến thể đầu).
      const input = document.querySelector('#textAnswerInput');
      if (input && question) {
        const raw = String(question.correctAnswer || '').split(';')[0].trim();
        if (raw) {
          input.value = raw;
          input.dispatchEvent(new Event('input', { bubbles: true }));
          const submit = document.querySelector('#textAnswerBtn');
          if (submit && !submit.disabled) {
            submit.click();
            await sleep(420);
            return { action: 'typed ' + raw, stageId, autoRun, notices };
          }
        }
      }
      // d) Đường đua: bốc câu → chọn đáp án đúng của câu vừa bốc → "tiếp" cho lượt sau.
      //    Trạng thái thật nằm ở state.racePlay.currentQ (không phải game.race.questions).
      const racePlay = state.racePlay;
      if (racePlay && !racePlay.over) {
        if (racePlay.currentQ && racePlay.currentQ.correctOptionId) {
          const raceButton = document.querySelector('[data-race-answer="' + racePlay.currentQ.correctOptionId + '"]');
          if (raceButton && !raceButton.disabled) { click(raceButton); await sleep(420); return { action: 'race-answer', stageId, autoRun, notices }; }
        }
        const continueBtn = document.querySelector('#raceContinueBtn');
        if (continueBtn && continueBtn.offsetParent !== null) { click(continueBtn); await sleep(420); return { action: 'race-continue', stageId, autoRun, notices }; }
        const drawBtn = document.querySelector('#drawQuestionBtn');
        if (drawBtn && drawBtn.offsetParent !== null && !drawBtn.disabled) { click(drawBtn); await sleep(420); return { action: 'race-draw', stageId, autoRun, notices }; }
      }
      // e) Nút sang câu/chặng kế của quiz và kho báu.
      // Nút journeyGoNextBtn là nút duy nhất đi từ màn hành trình vào chặng của kho báu — nút trên
      // bản đồ chỉ là một div, bấm vào không có gì xảy ra (đo được: 16 vòng map ts1).
      for (const selector of ['#journeyGoNextBtn', '#journeyGoFinishBtn', '#journeyGoBranchBtn', '#journeyEndBtn', '#confirmStoryModalBtn', '#treasureContinueBtn', '#nextQuestionBtn', '#treasureNextBtn', '[data-treasure-continue]', '#matchingNextBtn', '#saveResultBtn', '[data-play-continue]']) {
        const button = document.querySelector(selector);
        const visible = button && button.offsetParent !== null && !button.classList.contains('hidden');
        if (visible && !button.disabled) {
          click(button);
          await sleep(420);
          return { action: selector, stageId, autoRun, notices };
        }
      }
      return { action: 'wait', stageId, autoRun, notices, playText: (document.querySelector('#playBody') || {}).textContent ? document.querySelector('#playBody').textContent.trim().slice(0, 60) : '' };
    })()`;

  // 3. Tự chơi: mỗi vòng nhìn màn hình rồi chọn hành động ĐÚNG loại trò đang hiện.
  const log = [];
  let noticesDuringRun = 0;
  /* #410 — "chuyển giữa các chặng không có thông báo": ở chế độ tự động, chặng kế được mời bằng một
     dòng toast ngắn. Ghi lại mọi câu toast khác nhau để cuối lượt kiểm nó có TÊN chặng, không chỉ số. */
  const toastsDuringRun = [];
  for (let round = 0; round < 90; round += 1) {
    const step = await evaluate(AUTO_STEP);
    const toastText = await evaluate(`(document.querySelector('.toast') || {}).textContent || ''`);
    if (toastText && toastsDuringRun[toastsDuringRun.length - 1] !== String(toastText).trim()) toastsDuringRun.push(String(toastText).trim());
    log.push(step.action + (step.stageId ? '@' + step.stageId : ''));
    // #399: trong "Chạy cả bài" không được có khung "Chuyển chặng" ở bất kỳ vòng nào.
    if (typeof step.notices === 'number') noticesDuringRun = Math.max(noticesDuringRun, step.notices);
    if (step.action === 'wait') await new Promise((resolve) => setTimeout(resolve, 900));
    if (step.action === 'wait' && log.filter((x) => x.startsWith('wait')).length <= 2) console.log('   đang đứng ở: ' + JSON.stringify(step));
    if (step.action === 'closed' && step.page === 'lesson-game' && step.autoRun === false) {
      console.log('xong sau ' + (round + 1) + ' vòng');
      break;
    }
    if (round % 10 === 0) console.log('  vòng ' + round + ': ' + step.action + ' · chặng=' + step.stageId + ' · auto=' + step.autoRun);
  }

  const final = await evaluate(`(async () => {
    const rows = [...document.querySelectorAll('[data-lesson-stage-row]')].map((row) => ({
      id: row.dataset.lessonStageRow,
      status: row.querySelector('.lesson-stage-status').textContent.trim(),
      action: (row.querySelector('[data-lesson-stage]') || {}).textContent.trim()
    }));
    return {
      autoRun: lessonGamesState.autoRun,
      playOpen: !!document.querySelector('#modalRoot .modal[data-player-theme]'),
      page: state.page,
      rows,
      banner: (document.querySelector('.lesson-game-runbar') || {}).getAttribute ? document.querySelector('.lesson-game-runbar').getAttribute('data-lesson-autorun') : '',
      note: (document.querySelector('#lessonGameAutoRunNote') || {}).textContent || ''
    };
  })()`);
  console.log('\ncác bước (' + log.length + '): ' + log.slice(0, 12).join(', ') + (log.length > 12 ? ', …' : ''));
  console.log('cuoi: ' + log.slice(-16).join(', '));
  console.log('trạng thái cuối: auto=' + final.autoRun + ' · sân chơi=' + final.playOpen + ' · trang=' + final.page + ' · banner=' + final.banner);
  console.log('note: "' + String(final.note).trim() + '"');
  for (const row of final.rows) console.log('  ' + row.id + ' · ' + row.status + ' · ' + row.action);
  const done = final.rows.filter((row) => /Đã hoàn thành/u.test(row.status)).length;
  console.log(done === final.rows.length ? 'KẾT LUẬN: cả ' + done + ' chặng đã chạy hết trong chế độ tự động' : 'KẾT LUẬN: chỉ ' + done + '/' + final.rows.length + ' chặng hoàn thành');

  console.log(noticesDuringRun === 0
    ? 'khung "Chuyển chặng": KHÔNG hiện lần nào trong chế độ tự động (đúng thiết kế)'
    : 'LỖI: khung "Chuyển chặng" đã hiện ' + noticesDuringRun + ' lần trong chế độ tự động');
  const namedTransition = toastsDuringRun.find((text) =>
    /^Sang Chặng \d+\/\d+ · (Đấu trường kiến thức|Thử thách tình huống|Ghép cặp kiến thức|Giải mã kho báu|Đường đua chinh phục)/u.test(text)) || '';
  console.log(namedTransition
    ? 'dòng báo tự chuyển chặng nói rõ TRÒ và tên chặng: "' + namedTransition.slice(0, 72) + '"'
    : 'LỖI: dòng báo tự chuyển chặng không nói trò gì / chặng nào — ' + JSON.stringify(toastsDuringRun.slice(0, 6)));

  /* 3b. #399b — chặng CUỐI: chơi lại chặng cuối tới hết rồi đóng màn kết quả ⇒ khung "Chuyển chặng"
     phải nói "Xong ✓" và KHÔNG mời "Sang Chặng N+1" (không có chặng nào sau nó). Chơi lại là đường
     thật: một chặng đã xong vẫn mở lại được. */
  await evaluate(`(async () => {
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    window.__egCloseResult = true;
    const stages = lessonGamesState.open.lesson.stages;
    const last = stages[stages.length - 1];
    const button = document.querySelector('[data-lesson-stage="' + last.id + '"]');
    if (button) button.click();
    await sleep(1600);
    return 1;
  })()`);
  let lastNotices = 0;
  for (let round = 0; round < 70; round += 1) {
    const step = await evaluate(AUTO_STEP);
    lastNotices = Math.max(lastNotices, Number(step.notices || 0));
    if (step.action === 'closed') break;
    if (step.action === 'wait') await new Promise((resolve) => setTimeout(resolve, 800));
  }
  const lastStageNotice = await evaluate(`(async () => {
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    window.__egCloseResult = false;
    const panel = document.querySelector('.lesson-complete-panel');
    const head = document.querySelector('.lesson-complete-head');
    const primary = document.querySelector('[data-lesson-complete-next]');
    const text = panel ? String(panel.textContent || '') : '';
    const result = {
      stages: (lessonGamesState.open.lesson.stages || []).length,
      head: head ? String(head.textContent || '').trim() : '',
      primary: primary ? String(primary.textContent || '').trim() : '',
      offersNext: /Sang Chặng/u.test(text),
      saysLast: /chặng cuối/u.test(text)
    };
    if (primary) primary.click();
    await sleep(500);
    result.closed = document.querySelectorAll('.lesson-info-backdrop').length === 0;
    return result;
  })()`);
  const expectedHead = new RegExp('Hoàn thành Chặng ' + Number(lastStageNotice.stages || 0));
  console.log(!lastStageNotice.error && expectedHead.test(lastStageNotice.head) &&
    /Xong/u.test(lastStageNotice.primary) && lastStageNotice.offersNext === false &&
    lastStageNotice.saysLast === true && lastStageNotice.closed === true
    ? 'chặng cuối: khung ghi "' + lastStageNotice.head.slice(0, 46) + '" · nút "' + lastStageNotice.primary + '" · không mời chặng sau: đúng'
    : 'LỖI chặng cuối: ' + JSON.stringify(lastStageNotice));

  // 4. Dọn dẹp: xoá ĐÚNG bài học của phép đo này.
  const removed = await evaluate(`desktop.call('deleteGameLessons', [${JSON.stringify(created.lessonId)}]).then((r) => ({ r }))`);
  const leftover = await evaluate(`desktop.call('listGameLessons').then((list) => (list || []).filter((x) => x.id === ${JSON.stringify(created.lessonId)}).length)`);
  console.log('dọn dẹp: còn ' + leftover + ' bài học của phép đo');
  process.exit(done === final.rows.length && leftover === 0 && namedTransition ? 0 : 1);
})().catch((error) => { console.error(error); process.exit(1); });
