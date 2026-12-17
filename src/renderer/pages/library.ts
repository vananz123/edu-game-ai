// @ts-nocheck -- migrated legacy UI logic; new contracts are typed in src/shared/types.ts.

/**
 * #154: 9 games a page. The grid is three columns (`grid-cols-[repeat(3,...)]`),
 * so a page is exactly three rows of cards — the same "one page fits a screen"
 * rule as #122 (lessons) and #123 (results), kept in multiples of the grid.
 */
const LIBRARY_PAGE_SIZE = 9;

/** 1-based page the teacher is on, clamped to what the current list allows. */
function libraryCurrentPage(total, pageSize = LIBRARY_PAGE_SIZE) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const page = Number(state.libraryPage) || 0;
  return Math.min(Math.max(0, page), pages - 1);
}

/** Ids ticked for batch delete. Survives paging; drops ids that no longer exist. */
function librarySelectedIds(games) {
  const existing = new Set((Array.isArray(games) ? games : []).map(game => game.id));
  const selected = state.librarySelection instanceof Set ? state.librarySelection : new Set();
  for (const id of [...selected]) if (!existing.has(id)) selected.delete(id);
  state.librarySelection = selected;
  return selected;
}

/** Trước / số trang / Sau / "Trang X/Y · N trò chơi". Hidden when one page. */
function libraryPagerHtml(page, total, pageSize = LIBRARY_PAGE_SIZE) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  if (pages <= 1) return '';
  const button = (label, target, disabled, id) =>
    `<button type="button" class="inline-flex items-center gap-[5px] px-[10px] py-[6px] rounded-[7px] border border-[#e7eaf2] bg-white text-[12px] font-semibold text-[#515c72] disabled:opacity-50 disabled:cursor-not-allowed" id="${id}" data-action="library-page" data-page-index="${target}"${disabled ? ' disabled' : ''}>${label}</button>`;
  const numbers = [];
  for (let index = 0; index < pages; index += 1) {
    numbers.push(`<button type="button" class="min-w-[26px] h-[26px] rounded-[7px] border text-[12px] font-bold ${index === page ? 'border-[#6258e8] bg-[#6258e8] text-white' : 'border-[#e7eaf2] bg-white text-[#515c72] hover:border-[#c8c3ff]'}" data-action="library-page" data-page-index="${index}" aria-current="${index === page ? 'page' : 'false'}">${index + 1}</button>`);
  }
  return `<div class="flex items-center justify-between gap-[10px] mt-[14px] flex-wrap" data-library-pager>
    <span class="text-[12px] text-[#5f6a7d]">${i18nText('library.pager', 'Trang {page}/{pages} · {total} trò chơi · {size} mỗi trang', { page: page + 1, pages, total, size: pageSize })}</span>
    <div class="flex gap-[6px] items-center">${button('<span data-icon="chevron-left" data-icon-size="12"></span> ' + escapeHtml(i18nText('library.prev', 'Trước')), Math.max(0, page - 1), page === 0, 'libraryPrevBtn')}${numbers.join('')}${button(escapeHtml(i18nText('library.next', 'Sau')) + ' <span data-icon="chevron-right" data-icon-size="12"></span>', Math.min(pages - 1, page + 1), page >= pages - 1, 'libraryNextBtn')}</div>
  </div>`;
}

/** The batch bar above the grid: select-all on this page, count, delete, clear. */
function librarySelectionBarHtml(pageGames, selected) {
  if (!pageGames.length) return '';
  const allOnPage = pageGames.every(game => selected.has(game.id));
  return `<div class="lib-selbar" data-library-selection-bar>
    <label class="lib-selbar-all">
      <input type="checkbox" id="librarySelectAll" class="lesson-check"${allOnPage ? ' checked' : ''} aria-label="${escapeHtml(i18nText('library.selectAllPage', 'Chọn tất cả trò chơi trong trang'))}">
      <span>${i18nText('library.selectAllPage', 'Chọn tất cả trang này')}</span>
    </label>
    <div class="lib-selbar-actions">
      <span class="lib-selbar-count" data-library-selected-count>${selected.size ? escapeHtml(i18nText('library.selectedCount', 'Đã chọn {n} trò chơi', { n: selected.size })) : escapeHtml(i18nText('library.selectHint', 'Hoặc tick từng trò chơi để xoá nhiều cùng lúc'))}</span>
      <button type="button" class="btn btn-danger btn-small" id="libraryDeleteSelectedBtn" data-action="library-delete-selected"${selected.size ? '' : ' disabled'}><span data-icon="trash" data-icon-size="13"></span> ${i18nText('library.deleteSelected', 'Xoá đã chọn')}${selected.size ? ` (${selected.size})` : ''}</button>
      <button type="button" class="lib-selbar-clear" id="libraryClearSelectionBtn" data-action="library-clear-selection"${selected.size ? '' : ' disabled'}>${i18nText('library.clearSelection', 'Bỏ chọn')}</button>
    </div>
  </div>`;
}

/**
 * A library card plus its pick box. The checkbox sits OUTSIDE `gameCard()` in a
 * wrapper, so the card markup keeps exactly one shape and only the library grows
 * a selection affordance (`gameCard()` is the library's only caller since #161).
 */
function libraryCardHtml(game, index, selected) {
  const id = escapeHtml(game.id);
  return `<div class="lib-item${selected ? ' is-selected' : ''}" data-library-item="${id}"${selected ? ' data-selected="true"' : ''}>
    <label class="lib-card-check" title="${escapeHtml(i18nText('library.selectOne', 'Chọn trò chơi này'))}">
      <input type="checkbox" class="lesson-check" data-action="library-select" data-id="${id}"${selected ? ' checked' : ''} aria-label="${escapeHtml(i18nText('library.selectGame', 'Chọn {name}', { name: game.title || 'trò chơi' }))}">
    </label>
    ${gameCard(game, index, true)}
  </div>`;
}

function renderLibrary() {
  const games = state.db.games.filter(g => (`${g.title} ${g.subject} ${g.topic} ${g.grade}`).toLowerCase().includes(state.search.toLowerCase()) && (state.filter === 'all' || g.template === state.filter));
  const selected = librarySelectedIds(state.db.games);
  const page = libraryCurrentPage(games.length);
  const pageGames = games.slice(page * LIBRARY_PAGE_SIZE, page * LIBRARY_PAGE_SIZE + LIBRARY_PAGE_SIZE);
  return `<div class="page-head"><div class="page-head-title"><h1>${i18nText('nav.library', 'Thư viện trò chơi')}</h1></div><div class="page-head-actions"><button class="btn btn-primary btn-small" data-page="create"><span data-icon="circle-plus" data-icon-size="14"></span> ${i18nText('nav.create', 'Tạo trò chơi')}</button></div></div>
    <div class="lib-toolbar">
      <div class="lib-search"><span data-icon="search" data-icon-size="14"></span><input id="librarySearch" placeholder="${escapeHtml(i18nText('library.searchPlaceholder', 'Tìm theo tên, môn học, lớp...'))}" value="${escapeHtml(state.search)}"></div>
      <select class="select lib-filter" id="templateFilter"><option value="all">${i18nText('library.filterAll', 'Tất cả thể loại')}</option><option value="quiz" ${state.filter==='quiz'?'selected':''}>${i18nText('template.quiz', 'Đấu trường kiến thức')}</option><option value="scenario" ${state.filter==='scenario'?'selected':''}>${i18nText('template.scenario', 'Thử thách tình huống')}</option><option value="matching" ${state.filter==='matching'?'selected':''}>${i18nText('template.matching', 'Ghép cặp kiến thức')}</option><option value="treasure-hunt" ${state.filter==='treasure-hunt'?'selected':''}>${i18nText('template.treasure', 'Giải mã kho báu')}</option><option value="race" ${state.filter==='race'?'selected':''}>${i18nText('template.race', 'Đường đua chinh phục')}</option></select>
      <span class="lib-count">${escapeHtml(i18nText('library.count', '{n} trò chơi', { n: games.length }))}</span>
      <button class="btn btn-secondary btn-small lib-import" data-action="import-game"><span data-icon="upload" data-icon-size="14"></span> ${i18nText('library.import', 'Nhập gói .egame')}</button>
    </div>
    ${games.length ? `${librarySelectionBarHtml(pageGames, selected)}<div class="lib-grid">${pageGames.map((g, i) => libraryCardHtml(g, page * LIBRARY_PAGE_SIZE + i, selected.has(g.id))).join('')}</div>${libraryPagerHtml(page, games.length)}` : emptyState(i18nText('library.emptyTitle', 'Không tìm thấy trò chơi'), i18nText('library.emptyDesc', 'Thử từ khóa khác hoặc tạo trò chơi mới.'), i18nText('nav.create', 'Tạo trò chơi'), 'create')}`;
}
