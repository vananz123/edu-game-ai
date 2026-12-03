// ui-wizard-setup-check.js — #406 "Chọn trò chơi & cấu hình" là MỘT màn hình.
//
// Trước #406: bước 3 là danh sách thể loại, bấm "Tiếp tục · Cấu hình" mới sang bước 4 là một form riêng.
// Giáo viên phải đi qua một bước trống, và mỗi lần đổi ý về thể loại lại phải quay về đầu.
//
// Cổng này đo đúng năm điều người dùng yêu cầu:
//   1. chọn thể loại và cấu hình nằm trên CÙNG màn hình;
//   2. đổi thể loại KHÔNG làm mất cấu hình mà không báo (trường chung + số lượng đã chỉnh theo từng trò);
//   3. dự báo cập nhật, và số giáo viên tự chỉnh không bị ghi đè;
//   4. dự án lưu/mở lại đúng trạng thái; nhánh ngân hàng câu hỏi không hiện lựa chọn AI;
//   5. bố cục ở 1366×768: phần cấu hình không bị đẩy quá sâu.
//
//   npm run build:tauri && cargo tauri build
//   node tests/ui/ui-wizard-setup-check.js 9486
const { check, connect, results } = require('../manual/lib/ui-check-lib');

const SETUP = String.raw`(async () => {
  const waitFor = async (fn, ms) => { const started = Date.now(); while (Date.now() - started < (ms || 20000)) { if (fn()) return true; await new Promise(r => setTimeout(r, 120)); } return false; };
  const stamp = String(Date.now());
  const text = 'Quang hop la qua trinh thuc vat tong hop chat huu co nho nang luong anh sang mat troi. Luc lap chua diep luc hap thu anh sang.';
  const lessonDoc = await desktop.call('saveLessonDocument', { name: 'setup-' + stamp + '.txt', ext: 'txt', text, characters: text.length });
  const analysis = {
    id: 'analysis_setup_' + stamp, schemaVersion: 1, documentId: lessonDoc.id,
    subject: 'Sinh học', grade: 7, topic: 'Quang hợp',
    objectives: [
      { id: 'obj_1', description: 'Nêu vai trò của ánh sáng.', cognitiveLevel: 'remember' },
      { id: 'obj_2', description: 'Giải thích vai trò của diệp lục.', cognitiveLevel: 'understand' }
    ],
    keyConcepts: [{ id: 'concept_1', term: 'Quang hợp', explanation: 'Tổng hợp chất hữu cơ.' }],
    uncertainties: [], sourceDocumentIds: [lessonDoc.id], createdAt: new Date().toISOString()
  };
  await desktop.call('saveLessonAnalysis', analysis);
  const projectId = 'project_setup_' + stamp;
  const now = new Date().toISOString();
  await desktop.call('saveProjectDraft', {
    id: projectId, schemaVersion: 1, status: 'review', step: 'recommend', title: 'Setup ' + stamp,
    description: 'Quang hợp', tags: [], sourceName: 'setup.txt',
    lesson: { documentId: lessonDoc.id, name: 'setup.txt', characters: text.length },
    analysisId: analysis.id, recommendationId: null, config: null, draft: null, gameSnapshot: null, gameId: null,
    createdAt: now, updatedAt: now
  });
  wizardReset();
  Object.assign(wizardState, {
    projectId, documentId: lessonDoc.id, documentName: 'setup.txt',
    documentMeta: { characters: text.length, ext: 'txt', sizeBytes: text.length },
    text, analysis, analysisOriginal: JSON.parse(JSON.stringify(analysis)),
    analysisId: analysis.id, step: 'recommend'
  });
  navigate('create-wizard');
  await new Promise(r => setTimeout(r, 400));
  await wizardRecommendRun();
  await new Promise(r => setTimeout(r, 500));
  return { projectId, documentId: lessonDoc.id, analysisId: analysis.id, recommendations: (wizardState.recommendations || []).map(r => r.gameType) };
})()`;

(async () => {
  const c = await connect();
  await c.settle(900);
  await c.send('Emulation.setDeviceMetricsOverride', { width: 1366, height: 768, deviceScaleFactor: 1, mobile: false });
  await c.settle(300);
  await c.evaluate(String.raw`(async () => {
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    for (let i = 0; i < 40; i += 1) { if (document.querySelector('#modalRoot .setup-fullscreen')) break; await sleep(100); }
    if (typeof closeSetupWizard === 'function') closeSetupWizard('close');
    await sleep(250);
    return 1;
  })()`);

  const seeded = await c.evaluate(SETUP);
  if (!seeded || !seeded.recommendations || seeded.recommendations.length < 2) {
    console.error('REFUSE: không dựng được gợi ý thể loại để đo — ' + JSON.stringify(seeded));
    process.exit(2);
  }
  const cleanup = async () => {
    await c.evaluate(`(async () => {
      try { await desktop.call('deleteProject', ${JSON.stringify(seeded.projectId)}); } catch (e) { /* đã xoá */ }
      try { await desktop.call('deleteLessonDocument', ${JSON.stringify(seeded.documentId)}); } catch (e) { /* đã xoá */ }
      return 1;
    })()`);
  };
  const fail = async (message) => { console.error(message); await cleanup(); process.exit(2); };

  /* 1. Ở màn hình mới, chọn thể loại là cấu hình hiện NGAY trên cùng màn hình. */
  const merged = await c.evaluate(String.raw`(async () => {
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    const first = document.querySelector('[data-wizard-recommendation] [data-wizard-action="select"]');
    if (!first) return { error: 'không có thẻ thể loại' };
    first.click();
    for (let i = 0; i < 60 && !document.querySelector('[data-wizard-config="title"]'); i += 1) await sleep(120);
    /* Ứng dụng tự cuộn phần cấu hình vào khung nhìn sau khi chọn thể loại. Cuộn mượt mất ~300ms, và một lần
       vẽ lại do lưu dự án có thể chen vào giữa ⇒ POLL tới khi hết thật, không đoán một con số ms. */
    let landed = false;
    for (let i = 0; i < 20 && !landed; i += 1) {
      const box = document.querySelector('[data-wizard-config="title"]');
      const rect = box ? box.getBoundingClientRect() : null;
      landed = Boolean(rect) && rect.top + rect.height <= window.innerHeight;
      if (!landed) await sleep(150);
    }
    const section = document.querySelector('[data-wizard-setup="1"]');
    const cards = document.querySelector('#wizardRecommendations');
    const config = document.querySelector('[data-wizard-config-host="1"]');
    const titleInput = document.querySelector('[data-wizard-config="title"]');
    const next = document.getElementById('wizardNextBtn');
    const box = titleInput ? titleInput.getBoundingClientRect() : null;
    const cardsBox = cards ? cards.getBoundingClientRect() : null;
    const steps = [...document.querySelectorAll('.wizard-stepper .wizard-step')].map((li) => ({
      step: li.dataset.step,
      label: (li.querySelector('.wizard-step-label') || {}).textContent || '',
      status: li.dataset.status
    }));
    return {
      step: wizardState.step,
      sameSection: Boolean(section && cards && config && section.contains(cards) && section.contains(config)),
      cardsAboveConfig: Boolean(cardsBox && box && box.top > cardsBox.top),
      configInViewport: Boolean(box) && box.top + box.height <= window.innerHeight,
      configTop: box ? Math.round(box.top) : 0,
      nextLabel: next ? next.textContent.replace(/[\s]+/g, ' ').trim() : '',
      nextDisabled: next ? next.disabled : true,
      steps: steps,
      overflow: document.documentElement.scrollWidth > window.innerWidth + 1
    };
  })()`);
  if (merged.error) await fail('REFUSE: ' + merged.error);
  check('#406a chọn thể loại và cấu hình nằm trên CÙNG một màn (cấu hình ở dưới, trong khung nhìn)',
    merged.sameSection === true && merged.cardsAboveConfig === true &&
      merged.configInViewport === true && merged.overflow === false,
    'cùng khung=' + merged.sameSection + ' · cấu hình dưới thẻ=' + merged.cardsAboveConfig +
      ' · cấu hình ở y=' + merged.configTop + ' trong ' + 768 + 'px · tràn ngang=' + merged.overflow);
  check('#406b thanh bước còn MỘT mục "Chọn trò chơi & cấu hình" (không còn bước 4 riêng)',
    merged.steps.length === 4 &&
      merged.steps.some((item) => /Chọn trò chơi & cấu hình/u.test(item.label)) &&
      !merged.steps.some((item) => item.step === 'configure'),
    merged.steps.map((item) => item.step + ':' + item.status).join(' | '));
  check('#406c chỉ một nút cuối "Tiếp tục tạo nội dung", bấm được ngay khi đã có cấu hình',
    /Tiếp tục tạo nội dung/u.test(merged.nextLabel) && merged.nextDisabled === false,
    '"' + merged.nextLabel + '" · disabled=' + merged.nextDisabled);

  /* 2. Đổi thể loại KHÔNG mất cấu hình: sửa trường chung + số lượng, đổi trò, rồi quay lại. */
  const keep = await c.evaluate(String.raw`(async () => {
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    const setValue = (selector, value) => {
      const el = document.querySelector(selector);
      if (!el) return false;
      el.value = value;
      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.dispatchEvent(new Event('change', { bubbles: true }));
      return true;
    };
    const countKey = () => (typeof wizardCapacityCountKey === 'function' ? wizardCapacityCountKey(wizardState.config.gameType) : '');
    const firstType = wizardState.config.gameType;
    const key1 = countKey();
    setValue('[data-wizard-config="title"]', 'Tên giáo viên tự đặt #406');
    setValue('[data-wizard-config="subject"]', 'Sinh học nâng cao');
    setValue('[data-wizard-config="grade"]', '9');
    setValue('[data-wizard-config="' + key1 + '"]', '9');
    wizardSyncConfigFromDom();
    wizardState.countTouched = true;
    const order = wizardGameTypeOrder.filter((type) => type !== firstType);
    const other = order[0];
    await wizardRecommendSelectType(other);
    await sleep(700);
    const afterSwitch = {
      type: wizardState.config.gameType,
      title: wizardState.config.title,
      subject: wizardState.config.subject,
      grade: wizardState.config.grade,
      countTouched: wizardState.countTouched
    };
    // Quay lại thể loại đầu: số lượng 9 đã tự chỉnh phải còn đó.
    await wizardRecommendSelectType(firstType);
    await sleep(700);
    const input = document.querySelector('[data-wizard-config="' + key1 + '"]');
    const back = {
      type: wizardState.config.gameType,
      count: input ? Number(input.value) : 0,
      stored: Number(wizardState.config[key1]) || 0,
      title: wizardState.config.title,
      countTouched: wizardState.countTouched
    };
    return { firstType, other, key1, afterSwitch, back };
  })()`);
  check('#406d đổi thể loại GIỮ trường chung (tên, môn, lớp)',
    keep.afterSwitch.title === 'Tên giáo viên tự đặt #406' && keep.afterSwitch.subject === 'Sinh học nâng cao' &&
      keep.afterSwitch.grade === '9' && keep.afterSwitch.type !== keep.firstType,
    'sang "' + keep.afterSwitch.type + '": tên="' + keep.afterSwitch.title + '", môn="' +
      keep.afterSwitch.subject + '", lớp=' + keep.afterSwitch.grade);
  check('#406e quay lại thể loại cũ ⇒ số lượng giáo viên đã chỉnh (9) vẫn còn, và dự báo không ghi đè',
    keep.back.count === 9 && keep.back.stored === 9 && keep.back.countTouched === true,
    'quay lại "' + keep.back.type + '": ô=' + keep.back.count + ', config=' + keep.back.stored +
      ', countTouched=' + keep.back.countTouched);

  /* 3. Dự báo: có gợi ý số lượng, và số tự chỉnh không bị ghi đè khi dự báo về muộn. */
  const capacity = await c.evaluate(String.raw`(async () => {
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    for (let i = 0; i < 60 && !wizardState.capacity; i += 1) { await wizardEnsureCapacity(); await sleep(200); }
    const host = document.querySelector('[data-wizard-capacity-hint]');
    const key = typeof wizardCapacityCountKey === 'function' ? wizardCapacityCountKey(wizardState.config.gameType) : '';
    const input = document.querySelector('[data-wizard-config="' + key + '"]');
    if (input) { input.value = '11'; input.dispatchEvent(new Event('input', { bubbles: true })); }
    wizardSyncConfigFromDom();
    wizardState.countTouched = true;
    wizardApplyCapacity();
    const after = document.querySelector('[data-wizard-config="' + key + '"]');
    return {
      capacity: Boolean(wizardState.capacity),
      suggested: wizardState.capacity ? wizardState.capacity.suggested : 0,
      hint: host ? host.textContent.replace(/[\s]+/g, ' ').trim().slice(0, 90) : '',
      value: after ? Number(after.value) : 0
    };
  })()`);
  check('#406f dự báo số lượng chạy được và KHÔNG ghi đè số giáo viên tự chỉnh',
    capacity.capacity === true && capacity.value === 11 && /Gợi ý/u.test(capacity.hint),
    'dự báo=' + capacity.suggested + ' · ô còn=' + capacity.value + ' · "' + capacity.hint + '"');

  /* 4. Lưu dự án rồi mở lại: đúng trạng thái, đúng cấu hình. */
  const reopen = await c.evaluate(String.raw`(async () => {
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    const key = typeof wizardCapacityCountKey === 'function' ? wizardCapacityCountKey(wizardState.config.gameType) : '';
    const before = { type: wizardState.config.gameType, count: Number(wizardState.config[key]) || 0, title: wizardState.config.title };
    await wizardSaveProject('configure');
    const projects = await desktop.call('listProjects');
    const saved = (projects || []).find((p) => p.id === wizardState.projectId) || null;
    wizardReset();
    navigate('library');
    await sleep(400);
    navigate('create-wizard');
    await sleep(400);
    await wizardOpenSaved(saved.id);
    await sleep(1200);
    const input = document.querySelector('[data-wizard-config="' + key + '"]');
    return {
      before,
      step: wizardState.step,
      savedStep: saved ? saved.step : '',
      type: wizardState.config ? wizardState.config.gameType : '',
      title: wizardState.config ? wizardState.config.title : '',
      count: input ? Number(input.value) : 0,
      hasConfigHost: Boolean(document.querySelector('[data-wizard-config-host="1"]'))
    };
  })()`);
  check('#406g dự án lưu và MỞ LẠI đúng trạng thái: về đúng màn gộp, đúng thể loại, đúng cấu hình',
    reopen.savedStep === 'configure' &&
      (reopen.step === 'configure' || reopen.step === 'recommend') &&
      reopen.type === reopen.before.type && reopen.title === reopen.before.title &&
      reopen.count === reopen.before.count && reopen.hasConfigHost === true,
    'bước lưu=' + reopen.savedStep + ' · mở lại ở=' + reopen.step + ' · thể loại=' + reopen.type +
      ' · số lượng=' + reopen.count + '/' + reopen.before.count + ' · khối cấu hình=' + reopen.hasConfigHost);

  /* 4b. QUAY LẠI rồi quay vào: về đúng bước phân tích, và khi vào lại thì cấu hình vẫn còn. */
  const backForth = await c.evaluate(String.raw`(async () => {
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    const before = { type: wizardState.config ? wizardState.config.gameType : '', title: wizardState.config ? wizardState.config.title : '' };
    const back = document.querySelector('[data-wizard-step-body="recommend"] [data-wizard-action="back"]');
    if (!back) return { error: 'không có nút quay lại trên màn gộp' };
    back.click();
    await sleep(700);
    const afterBack = { step: wizardState.step, page: state.page };
    wizardGoto('recommend');
    await sleep(900);
    const input = document.querySelector('[data-wizard-config="title"]');
    return {
      before,
      afterBack,
      step: wizardState.step,
      title: input ? input.value : '',
      hasConfigHost: Boolean(document.querySelector('[data-wizard-config-host="1"]'))
    };
  })()`);
  check('#406j "Xem lại phân tích" về đúng bước phân tích, rồi vào lại thì cấu hình vẫn còn nguyên',
    !backForth.error && backForth.afterBack.step === 'analyze' && backForth.afterBack.page === 'create-wizard' &&
      backForth.hasConfigHost === true && backForth.title === backForth.before.title &&
      backForth.title.length > 0,
    backForth.error ? backForth.error :
      'quay lại=' + backForth.afterBack.step + '/' + backForth.afterBack.page + ' · vào lại=' +
        backForth.step + ' · tên="' + backForth.title + '" · khối cấu hình=' + backForth.hasConfigHost);

  /* 4c. #407 ẨN/HIỆN cột "Dự án đang làm": ẩn thì lưới phải thành MỘT cột (chỉ `display:none` cái aside là
     không đủ: lưới vẫn giữ cột 270px và form vẫn hẹp y như cũ), và lựa chọn phải sống qua lần vẽ lại. */
  const togglePanel = await c.evaluate(String.raw`(async () => {
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    const layout = () => document.querySelector('.wizard-layout');
    /* Đo CỘT NỘI DUNG, không đo chính lưới: lưới luôn rộng bằng trang (1076px) dù một cột hay hai, nên đo nó
       thì phép đo không nói gì về việc form có được rộng ra hay không. */
    const body = () => document.querySelector('.wizard-layout .wizard-step');
    const column = () => document.querySelector('.wizard-projects-column');
    const widthOf = (el) => (el ? Math.round(el.getBoundingClientRect().width) : 0);
    const measure = () => ({ layout: widthOf(body()), column: widthOf(column()) });
    const before = measure();
    const hide = document.querySelector('.wizard-projects-column [data-wizard-projects-toggle]');
    if (!hide) return { error: 'không có nút Ẩn trong cột Dự án đang làm' };
    hide.click();
    await sleep(600);
    const afterHide = {
      ...measure(),
      attr: document.documentElement.getAttribute('data-wizard-projects'),
      // Lựa chọn phải sống qua lần MỞ APP sau, không chỉ qua lần vẽ lại trong phiên này.
      stored: (() => { try { return String(localStorage.getItem('edugame.wizard.projects') || ''); } catch (e) { return 'blocked'; } })(),
      revealHidden: document.querySelector('[data-wizard-projects-show]').hidden
    };
    // Vẽ lại (đổi bước rồi quay lại) — trạng thái phải còn, vì nó nằm trên <html> chứ không trên <aside>.
    wizardGoto('recommend');
    await sleep(700);
    const afterRender = {
      ...measure(),
      attr: document.documentElement.getAttribute('data-wizard-projects'),
      revealHidden: document.querySelector('[data-wizard-projects-show]').hidden
    };
    document.querySelector('[data-wizard-projects-show]').click();
    await sleep(600);
    const afterShow = {
      ...measure(),
      attr: document.documentElement.getAttribute('data-wizard-projects')
    };
    return { before, afterHide, afterRender, afterShow };
  })()`);
  check('#407a cột "Dự án đang làm" hiện mặc định và có nút Ẩn ngay trong phần đầu cột',
    !togglePanel.error && togglePanel.before.column > 200,
    togglePanel.error ? togglePanel.error : 'cột=' + togglePanel.before.column + 'px');
  check('#407b ẩn cột ⇒ lưới thành MỘT cột (aside biến mất, form rộng hơn hẳn) và nút "Hiện" xuất hiện',
    !togglePanel.error && togglePanel.afterHide.attr === 'hidden' && togglePanel.afterHide.column === 0 &&
      togglePanel.afterHide.layout > togglePanel.before.layout + 200 &&
      togglePanel.afterHide.revealHidden === false && togglePanel.afterHide.stored === 'hidden',
    togglePanel.error ? togglePanel.error :
      'attr=' + togglePanel.afterHide.attr + ' · cột=' + togglePanel.afterHide.column +
        'px · lưới ' + togglePanel.before.layout + ' → ' + togglePanel.afterHide.layout +
        'px · nút Hiện hiện=' + !togglePanel.afterHide.revealHidden);
  check('#407c lựa chọn ẩn sống qua lần vẽ lại (trạng thái ở <html>, không ở <aside> bị dựng lại)',
    !togglePanel.error && togglePanel.afterRender.attr === 'hidden' && togglePanel.afterRender.column === 0 &&
      togglePanel.afterRender.revealHidden === false,
    togglePanel.error ? togglePanel.error :
      'sau khi vẽ lại: attr=' + togglePanel.afterRender.attr + ' · cột=' + togglePanel.afterRender.column + 'px');
  check('#407d bấm "Dự án đang làm" ở đầu trang ⇒ cột hiện lại, lưới về hai cột như đầu',
    !togglePanel.error && togglePanel.afterShow.attr === 'shown' &&
      togglePanel.afterShow.column === togglePanel.before.column &&
      togglePanel.afterShow.layout === togglePanel.before.layout,
    togglePanel.error ? togglePanel.error :
      'attr=' + togglePanel.afterShow.attr + ' · cột=' + togglePanel.afterShow.column + '/' +
        togglePanel.before.column + 'px · lưới=' + togglePanel.afterShow.layout + '/' +
        togglePanel.before.layout + 'px');

  /* 5. Nhánh ngân hàng câu hỏi: KHÔNG hiện lựa chọn AI (Fast/Thinking), nút cuối nói "Lưu vào thư viện". */
  const bank = await c.evaluate(String.raw`(async () => {
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    const questions = ['Thu do cua Viet Nam la gi?', 'Thanh pho nao dong dan nhat?', 'Song nao dai nhat Viet Nam?']
      .map((prompt, index) => 'Câu ' + (index + 1) + ': ' + prompt).join('\nA. Mot\nB. Hai\n');
    const classified = await desktop.call('classifyLessonInput', { text: questions });
    wizardState.draftOrigin = 'source';
    wizardState.draftSource = 'imported-questions';
    wizardState.importedMode = true;
    wizardState.importedQuestions = (classified.import && classified.import.questions) || [];
    wizardState.parsedQuestions = (classified.import && classified.import.parsed) || [];
    wizardState.questionCompatibility = (classified && classified.compatibility) || [];
    wizardState.step = 'recommend';
    wizardState.config = null;
    wizardState.selectedGameType = null;
    render();
    await sleep(500);
    const first = document.querySelector('[data-wizard-recommendation] [data-wizard-action="select-type"]');
    if (first) { first.click(); await sleep(900); }
    const next = document.getElementById('wizardNextBtn');
    return {
      compat: (wizardState.questionCompatibility || []).length,
      selected: wizardState.selectedGameType,
      modeCards: document.querySelectorAll('[data-wizard-mode]').length,
      bankNote: Boolean(document.querySelector('[data-wizard-bank-no-ai="1"]')),
      nextLabel: next ? next.textContent.replace(/[\s]+/g, ' ').trim() : '',
      configHost: Boolean(document.querySelector('[data-wizard-config-host="1"]'))
    };
  })()`);
  check('#406h nhánh ngân hàng câu hỏi: KHÔNG hiện lựa chọn AI, nói rõ không dùng AI, một nút cuối',
    bank.compat > 0 && bank.modeCards === 0 && bank.bankNote === true &&
      bank.configHost === true && /Lưu vào thư viện|Mở bước lưu/u.test(bank.nextLabel),
    'thẻ chọn=' + bank.compat + ' · lựa chọn AI=' + bank.modeCards + ' · ghi chú không AI=' + bank.bankNote +
      ' · nút "' + bank.nextLabel + '"');

  await cleanup();
  const leftover = await c.evaluate(`(async () => {
    const projects = (await desktop.call('listProjects')) || [];
    return projects.filter((p) => /^Setup /u.test(String(p.title || ''))).length;
  })()`);
  check('#406i dọn sạch dự án tạm của lượt đo (không để rác trong "Dự án của tôi")',
    leftover === 0, 'còn ' + leftover + ' dự án tạm');

  const passed = results.filter((r) => r.ok).length;
  console.log('\nui-wizard-setup-check: ' + passed + '/' + results.length + ' passed');
  if (passed !== results.length) process.exitCode = 1;
  c.ws.close();
  process.exit(process.exitCode || 0);
})();
