// @ts-nocheck -- migrated legacy UI logic; new contracts are typed in src/shared/types.ts.
async function refreshDb() { state.db = await desktop.call('getLibrary'); }

/**
 * Loads the project list independently from the game library. `state.projects =
 * null` means "loading", which is different from an empty list and prevents the
 * page from flashing a false empty state.
 */
async function refreshProjectsPage() {
  state.projects = null;
  if (state.page === 'my-projects') render();
  try {
    const projects = await desktop.call('listProjects');
    state.projects = Array.isArray(projects) ? projects : [];
  } catch (error) {
    state.projects = [];
    toast(`Không tải được danh sách dự án: ${(error && error.message) || 'lỗi không xác định'}`);
  }
  if (state.page === 'my-projects') render();
}

async function refreshLessonLibraryPage() {
  state.lessonLibrary = null;
  // #122: a fresh list (import, delete, re-open) starts at page 1 with nothing ticked,
  // so ids from another workspace's list can never be acted on.
  state.lessonPage = 0;
  state.lessonSelection = new Set();
  if (state.page === 'lesson-plans') render();
  try {
    const documents = await desktop.call('listLessonLibrary');
    state.lessonLibrary = Array.isArray(documents) ? documents : [];
  } catch (error) {
    state.lessonLibrary = [];
    toast(`Không tải được kho giáo án: ${(error && error.message) || 'lỗi không xác định'}`);
  }
  // #182: the chat column shares this page's data. Its attached ids must never point
  // at a lesson that is no longer in the library (deleted on another page, or by the
  // batch bar on this one).
  if (typeof lessonChatSyncWithLibrary === 'function') await lessonChatSyncWithLibrary();
  if (state.page === 'lesson-plans') render();
}
async function showHelp() {
  $('#modalRoot').innerHTML = `<div class="modal-backdrop"><div class="modal"><div class="modal-head"><h2>Bắt đầu với EduGame Studio</h2><button class="modal-close" data-close aria-label="Đóng">${uiIcon('x', '', 16)}</button></div><div class="modal-body"><div class="help-list"><div class="help-item"><div class="help-number">1</div><div><strong>Tạo trò chơi</strong><p>Vào Tạo trò chơi, dán nội dung hoặc nạp giáo án DOCX/PDF/PPTX/TXT. Chọn thể loại và tạo bản nháp.</p></div></div><div class="help-item"><div class="help-number">2</div><div><strong>Duyệt đáp án</strong><p>Chế độ offline tạo bản nháp theo quy tắc, không phải AI. Hãy kiểm tra kỹ từng câu trước khi lưu.</p></div></div><div class="help-item"><div class="help-number">3</div><div><strong>Chơi trong lớp</strong><p>Mở game, chọn đáp án, đọc phần giải thích rồi lưu điểm theo tên học sinh hoặc đội.</p></div></div><div class="help-item"><div class="help-number">4</div><div><strong>Dùng AI</strong><p>Vào Cài đặt để cấu hình API tương thích OpenAI hoặc endpoint local. API online có thể gửi nội dung tài liệu tới nhà cung cấp.</p></div></div></div><div class="info-box mt-[18px]">Mẹo: xuất gói .egame để sao chép trò chơi sang máy khác. Sau khi nhập vào thư viện, game có thể chạy không cần Internet.</div></div></div></div>`;
  $('#modalRoot').querySelector('[data-close]').onclick = () => $('#modalRoot').innerHTML = '';
}
/**
 * Unsaved-work guard (spec §4, §12): block closing the window while a generated
 * game exists only in memory. `wizardHasUnsavedDraft()` owns the decision and is
 * false once the game is in the library, so a finished wizard closes normally.
 *
 * This only prevents a document unload. Native-window close confirmation is a
 * separate host concern and must not be inferred from this browser event alone.
 */
window.addEventListener('beforeunload', event => {
  // A reload or window close must not leave the LAN server listening (Windows keeps
  // the port busy and the next launch trips Firewall again).
  if (typeof lanReleaseForNewGame === 'function') lanReleaseForNewGame();
  /* #408: trình soạn trò chơi là đường mất dữ liệu thứ hai — một thứ tự vừa kéo trong bảng ghép cặp không
     nằm trong bản nháp nào cả. Đóng cửa sổ lúc còn thay đổi ở đó cũng phải hỏi, không chỉ khi có bản nháp AI. */
  const wizardDirty = typeof wizardHasUnsavedDraft === 'function' && wizardHasUnsavedDraft();
  const editorDirty = typeof editorHasUnsavedChanges === 'function' && editorHasUnsavedChanges();
  if (!wizardDirty && !editorDirty) return;
  // Set both forms because WebView implementations differ in which they honour.
  event.preventDefault();
  event.returnValue = '';
});
document.addEventListener('click', e => {
  const activity = e.target.closest('[data-global-ai-activity]');
  if (activity) {
    if (wizardState.busy === 'analyze') {
      wizardState.step = 'analyze';
      navigate('create-wizard');
    } else if (wizardState.busy === 'generate') {
      wizardState.step = 'generate';
      navigate('create-wizard');
    }
    return;
  }
  const nav = e.target.closest('.nav-item[data-page]');
  if (nav) navigate(nav.dataset.page);
});
// DECISIONS #161: the sidebar "Lối tắt" block lives outside #pageContent, so the
// per-page wiring in controller.ts never reaches its buttons. It reuses the two hooks
// the pages already have (`data-page` navigates, `data-action` goes to handleAction),
// delegated on the sidebar itself. `.nav-item[data-page]` is skipped — the document
// handler above owns the nav items, and navigating twice per click would render twice.
$('.sidebar')?.addEventListener('click', event => {
  const target = event.target;
  if (!target || !target.closest) return;
  // #162: the llama.cpp menu moved into the sidebar and its items carry their own
  // `data-action` names (`ai-status-*`), wired by ai-status.ts. They are not
  // handleAction actions, so the shortcut delegation must stay out of that block.
  if (target.closest('[data-sidebar-status]')) return;
  const el = target.closest('[data-page], [data-action]');
  if (!el || el.closest('.nav-item[data-page]')) return;
  if (el.dataset.page) { navigate(el.dataset.page); return; }
  handleAction(el.dataset.action, el.dataset.id, el);
});
$('#helpBtn')?.addEventListener('click', showHelp);

const notifBtn = $('#topbarNotificationBtn');
const notifPopover = $('#topbarNotificationPopover');
if (notifBtn && notifPopover) {
  notifBtn.addEventListener('click', e => {
    e.stopPropagation();
    notifPopover.classList.toggle('hidden');
    if (!notifPopover.classList.contains('hidden')) {
      if (typeof systemNotifications !== 'undefined') {
        systemNotifications.forEach(n => n.read = true);
      }
      const badge = $('#topbarNotificationBadge');
      if (badge) badge.classList.add('hidden');
    }
  });
  document.addEventListener('click', e => {
    if (!e.target.closest('#topbarNotificationContainer')) {
      notifPopover.classList.add('hidden');
    }
  });
  const clearBtn = $('#clearNotificationsBtn');
  if (clearBtn) {
    clearBtn.addEventListener('click', e => {
      e.stopPropagation();
      if (typeof clearNotifications === 'function') clearNotifications();
    });
  }
}
if (typeof updateNotificationUI === 'function') updateNotificationUI();

const topbarFs = $('#topbarFullscreenBtn');
if (topbarFs) {
  topbarFs.addEventListener('click', async () => {
    const isFs = document.documentElement.dataset.fullscreen === '1';
    try { await desktop.call('setFullscreen', !isFs); } catch {}
  });
}
window.addEventListener('keydown', async e => {
  if (e.key === 'F11' && !Boolean($('#modalRoot')?.children.length)) {
    e.preventDefault();
    const isFs = document.documentElement.dataset.fullscreen === '1';
    try { await desktop.call('setFullscreen', !isFs); } catch {}
  }
  // #119/#120: Escape closes an open card menu.
  if (e.key === 'Escape' && typeof closeGameMenus === 'function') closeGameMenus();
});
/* #309: "phong to" on the question picture. One delegated pair of listeners instead of
   one per rendered question: a game redraws its whole surface on every answer, so a
   listener bound to the button would be lost on the next question. */
document.addEventListener('click', event => {
  const target = event.target;
  if (!target || !target.closest) return;
  const zoom = target.closest('[data-art-zoom]');
  if (zoom) {
    event.preventDefault();
    if (typeof openArtZoom === 'function') openArtZoom(zoom.closest('.stage-illustration') || zoom);
    return;
  }
}, true);
document.addEventListener('keydown', event => {
  if (event.key !== 'Escape') return;
  if (typeof closeArtZoom === 'function' && closeArtZoom()) event.preventDefault();
}, true);
// The card menu is a popover: a click anywhere outside it, a scroll of any ancestor,
// or a window resize closes it. `capture` so the outside click is seen before the
// page's own listeners (a click on another "•••" must close the first menu).
document.addEventListener('click', event => {
  const target = event.target;
  if (!target || !target.closest) return;
  // The toggle handles its own open/close; a click inside an open menu picks an item,
  // which the action handler closes.
  if (target.closest('[data-game-menu-root]')) return;
  if (typeof closeGameMenus === 'function') closeGameMenus();
}, true);
// `scroll` does not bubble: listen in the capture phase so a scroll of the page
// content (or any ancestor) closes the menu too.
window.addEventListener('scroll', () => {
  if (typeof closeGameMenus === 'function') closeGameMenus();
}, true);
// #474: đổi ngôn ngữ áp dụng NGAY (không đợi bấm "Lưu cài đặt") vì chính nhãn nút Lưu cũng đổi theo.
document.addEventListener('change', event => {
  const target = event.target;
  if (target && (target.id === 'settingLanguage' || target.id === 'languageQuickPick') && typeof setLocale === 'function') setLocale(target.value);
});
window.addEventListener('resize', () => {
  if (typeof closeGameMenus === 'function') closeGameMenus();
});
(async function init() {
  try {
    state.db = await desktop.call('getLibrary');
    state.settings = await desktop.call('getSettings');
    applyTheme(state.settings && state.settings.preferences && state.settings.preferences.theme);
    // #474: ngôn ngữ áp TRƯỚC lần vẽ đầu, cùng lý do với theme — nếu không, thanh bên nhá tiếng Việt
    // rồi mới đổi sang ngôn ngữ đã chọn.
    if (typeof applyLocale === 'function') applyLocale(state.settings && state.settings.preferences && state.settings.preferences.language);
    // DECISIONS #161: the static shell (sidebar) carries `data-icon` hooks instead
    // of emoji, because index.html cannot call uiIcon(). Painted before the first
    // render() so no chrome ever flashes an unpainted placeholder.
    if (typeof paintUiIcons === 'function') paintUiIcons(document);
    // #368: áp lựa chọn ẩn/hiện thanh bên TRƯỚC lần vẽ đầu tiên. Nếu để sau `render()`,
    // người đã ẩn thanh bên sẽ thấy nó nhá ra rồi biến mất ở mỗi lần mở app.
    if (typeof initSidebarToggle === 'function') initSidebarToggle();
    // #412: khối "Tài liệu của tôi" (trang Giáo án) — cùng lý do với thanh bên: áp trạng thái đã lưu TRƯỚC
    // lần vẽ đầu, nếu không cột danh sách nhá ra rồi biến mất ở mỗi lần mở app.
    if (typeof initLessonDocsToggle === 'function') initLessonDocsToggle();
    // #407: cột "Dự án đang làm" — cùng lý do: áp trạng thái đã lưu TRƯỚC lần vẽ đầu, nếu không nó nhá ra
    // rồi biến mất ở mỗi lần mở app.
    if (typeof initWizardProjectsToggle === 'function') initWizardProjectsToggle();
    // Chơi LAN: subscribes to `lan:state` so a room opened before a reload (or on a
    // second window) is drawn again. Never throws when the bridge is absent.
    if (typeof lanInit === 'function') lanInit();
    // #337: trạng thái tài khoản là chrome, nên nó được đọc **trước** lần vẽ đầu tiên;
    // lời gọi không được await (một lần đọc lỗi không được làm chậm việc mở game đã lưu).
    if (typeof window.initAccount === 'function') window.initAccount();
    const localAi = await desktop.call('getLocalAiModels');
    state.localAiModels = localAi.models;
    state.localAiMachine = localAi.machine;
    render();
    if (typeof window.initAiStatusBar === 'function') window.initAiStatusBar();
    // §3 steps 2–3: after startup, ask whether AI setup is done and open the
    // wizard only when it is not. Deliberately not awaited before `render()`:
    // saved games must open immediately, and a teacher whose AI is already
    // installed must never see a flash of the wizard. A failure here (older
    // build, missing IPC) resolves to "don't show" inside the wizard module.
    if (typeof window.openSetupWizard === 'function') {
      window.openSetupWizard({ probe: true }).catch(() => {});
    }
  } catch(e) { $('#pageContent').innerHTML = `<div class="empty-state"><div class="big">${uiIcon('triangle-alert', '', 32)}</div><h3>Không thể khởi tạo ứng dụng</h3><p>${escapeHtml(e.message)}</p></div>`; }
})();
