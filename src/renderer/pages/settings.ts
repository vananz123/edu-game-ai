// @ts-nocheck -- migrated legacy UI logic; new contracts are typed in src/shared/types.ts.
function settingsProviderCard(provider, inputCls, labelCls, hintCls, btnSecondaryCls) {
  // #181: chip "lỗi" ghim nền #fef2f2, nên mực cũ #dc2626 chỉ đạt 4,41:1 trên chính nền của
  // nó. #b42318 là 6,01:1 và vẫn flip sang #fca5a5 trong dark qua bảng dịch ở shell.css.
  const chip = provider.status === 'ready'
    ? 'bg-[#effaf5] dark:bg-[#132d24] text-[#0f7b5c] dark:text-[#4ade80]'
    : provider.status === 'configured'
      ? 'bg-[#eef2ff] dark:bg-[#1e1b4b] text-[#4f46e5] dark:text-[#a5b4fc]'
      : provider.status === 'failing'
        ? 'bg-[#fef2f2] dark:bg-[#2d1313] text-[#b42318] dark:text-[#fca5a5]'
        : 'bg-[#f5f6fa] dark:bg-[#1e2544] text-[#5f6a7d] dark:text-[#94a3b8]';
  // #132 D17: "verified" and "used by the lesson workflow" are different facts; a
  // provider that passed its test but is kept out of the flow must not read as merely
  // configured, or the teacher tests it again and again.
  const chipLabel = provider.status === 'ready' ? i18nText('settings.ai.ready', '✓ Sẵn sàng')
    : provider.status === 'configured' ? i18nText('settings.ai.configured', '● Đã cấu hình')
      : provider.status === 'failing' ? '<span data-icon="triangle-alert" data-icon-size="10"></span> ' + i18nText('settings.ai.failing', 'Đang lỗi') : i18nText('settings.ai.notConfigured', '○ Chưa cấu hình');
  // #372 — nhãn nào chỉ NÓI LẠI điều đã có ở chỗ khác thì bỏ.
  // (a) `reason` của nhà cung cấp chưa cấu hình luôn là "Chưa có API key." — đúng câu mà chip
  //     "○ Chưa cấu hình" ngay bên cạnh đã nói. Chỉ giữ lý do khi trạng thái khác thường (đang
  //     lỗi, đã cấu hình nhưng chưa kiểm tra), vì lúc đó nó thêm một dữ kiện.
  const reason = provider.reason && provider.status !== 'not-configured'
    ? '<div class="' + hintCls + ' mt-1" data-ai-provider-reason>' + escapeHtml(provider.reason) + '</div>'
    : '';
  // (b) Ghi chú của OpenCode nhắc lại đúng câu của badge "Chưa dùng cho luồng tạo trò chơi" ngay
  //     trên nó; cắt câu đó khỏi ghi chú, giữ phần còn lại.
  const noteText = String(provider.note || '').replace(/^Chưa dùng cho luồng tạo trò chơi\.\s*/u, '');
  const note = noteText ? '<div class=\'mt-1 text-[12px] text-[#5a6478]\'>' + escapeHtml(noteText) + '</div>' : '';
  const fields = provider.id === 'local' ? '' : [
    '<div class="grid grid-cols-2 gap-2 mt-2">',
    '  <div class="field"><label class="' + labelCls + '">API BASE URL</label>',
    '<input class="' + inputCls + '" data-ai-provider-baseurl="' + escapeHtml(provider.id) + '" value="' + escapeHtml(provider.baseUrl) + '" placeholder="' + escapeHtml(provider.defaultBaseUrl || 'https://…/v1') + '"></div>',
    '  <div class="field"><label class="' + labelCls + '">' + i18nText('settings.ai.modelName', 'TÊN MODEL') + '</label>',
    '<input class="' + inputCls + '" data-ai-provider-model="' + escapeHtml(provider.id) + '" value="' + escapeHtml(provider.model) + '" placeholder="' + escapeHtml(provider.defaultModel || provider.modelExample || i18nText('settings.ai.modelNamePlaceholder', 'Tên model')) + '"></div>',
    '</div>',
    '<div class="field mt-2"><label class="' + labelCls + '">API KEY</label>',
    '<input class="' + inputCls + '" type="password" autocomplete="off" data-ai-key-input="' + escapeHtml(provider.id) + '" value="" placeholder="' + escapeHtml(provider.hasKey ? i18nText('settings.ai.keyPlaceholderSaved', 'Đã lưu khoá — gõ khoá mới để thay') : (provider.requiresKey ? i18nText('settings.ai.keyPlaceholderNew', 'Nhập khoá của nhà cung cấp') : i18nText('settings.ai.keyPlaceholderOptional', 'Khoá (nếu có)'))) + '">',
    // #372: khi CHƯA có khoá thì không in "Chưa lưu khoá." — chip "○ Chưa cấu hình" ngay trên
    // đã nói đúng điều đó, và đây là câu thứ ba trong cùng một thẻ nói "chưa có khoá". Khi ĐÃ có
    // khoá thì dòng này là thông tin thật (khoá đã lưu, đuôi ••••), nên giữ.
    (provider.hasKey ? '<div class="' + hintCls + ' mt-1" data-ai-key-state="' + escapeHtml(provider.id) + '">' + i18nText('settings.ai.keySaved', 'Đã lưu khoá') + ' (' + escapeHtml(provider.keyMasked || '••••') + ').</div>' : '') + '</div>',
    '<div class="flex items-center gap-2 flex-wrap mt-2">',
    '<button class="' + btnSecondaryCls + '" data-ai-test="' + escapeHtml(provider.id) + '"><span data-icon="link" data-icon-size="13"></span> ' + i18nText('settings.ai.test', 'Kiểm tra kết nối') + '</button>',
    '<button class="' + btnSecondaryCls + '" data-ai-key-save="' + escapeHtml(provider.id) + '">' + i18nText('settings.ai.saveKey', 'Lưu khoá') + '</button>',
    '<button class="' + btnSecondaryCls + '" data-ai-key-clear="' + escapeHtml(provider.id) + '"' + (provider.hasKey ? '' : ' disabled') + '>' + i18nText('settings.ai.clearKey', 'Xoá khoá') + '</button>',
    '</div>',
    // #372: bỏ dòng "Kiểm tra gửi một yêu cầu thật rất nhỏ (tối đa 8 token)…". Nó giống nhau ở
    // CẢ BỐN thẻ, tức là bốn dòng chữ nói cùng một điều; nhãn nút "Kiểm tra kết nối" đã nói việc
    // mà nút làm.
  ].join('');
  // #372: bỏ dòng hint cạnh nút của thẻ local — cùng lý do (nhãn nút đã đủ).
  const localActions = provider.id === 'local' ? [
    '<div class="flex items-center gap-2 flex-wrap mt-2">',
    '<button class="' + btnSecondaryCls + '" data-ai-test="local"><span data-icon="link" data-icon-size="13"></span> ' + i18nText('settings.ai.test', 'Kiểm tra kết nối') + '</button>',
    '</div>'
  ].join('') : '';
  const badge = provider.wizardEligible ? '' : '<span class="ml-1.5 px-1.5 py-0.5 rounded bg-[#f5f6fa] dark:bg-[#1e2544] text-[12px] font-semibold text-[#5f6a7d] dark:text-[#94a3b8]">' + i18nText('settings.ai.localOnlyBadge', 'Chưa dùng cho luồng tạo trò chơi') + '</span>';
  return '<div class="p-3 rounded-xl border border-[#e2e8f0] dark:border-[#2a324b]" data-ai-provider="' + escapeHtml(provider.id) + '" data-ai-provider-status="' + escapeHtml(provider.status) + '">'
    + '<div class="flex items-center justify-between gap-2 flex-wrap"><div class="min-w-0"><strong class="text-[13px] text-[#1e293b] dark:text-[#f1f5f9]">' + escapeHtml(provider.label) + '</strong>' + badge + '</div>'
    + '<span class="px-2 py-0.5 rounded text-[12px] font-semibold ' + chip + '" data-ai-provider-chip>' + chipLabel + '</span></div>'
    + reason
    + note + fields + localActions + '</div>';
}

/**
 * #157 made Settings an accordion; #159 turns it into tabs because a five-section scroll
 * still buried the part teachers open most (only the open section was readable, so
 * reaching "Giao diện" meant clicking a header and re-reading the whole page). The strip
 * keeps a status chip per tab, which is what the accordion headers were for: a closed tab
 * still says what state its panel is in.
 *
 * A panel is hidden, never removed: `saveSettings` reads `#settingLargeText`/
 * `#settingSound` without guards and `readAiProviderPatches` walks every
 * `[data-ai-provider]`, so a value typed on a tab nobody is looking at must still save.
 * `tab` is the strip label — short enough that the strip stays readable in the ~739px
 * content column of a 1366px window — and `title` is the heading inside the panel.
 *
 * #204 appends "Giới thiệu" as the sixth tab. It used to be a second BrowserWindow
 * (`src/about/about.html`), which needed its own preload, its own CSP and its own copy of
 * the colour tokens — and teachers still had to find it from the sidebar. The strip is
 * `flex-wrap`, so six labels may fall onto two rows on a narrow window; that is the cheaper
 * failure than a separate window or an abbreviated label.
 */
const SETTINGS_TABS = [
  { id: 'ai', icon: 'bot', tab: 'Nhà cung cấp AI', title: 'Nhà cung cấp AI', i18n: 'settings.tab.ai' },
  { id: 'teaching', icon: 'palette', tab: 'Phong cách', title: 'Phong cách giảng dạy', i18n: 'settings.tab.teaching' },
  { id: 'interface', icon: 'settings', tab: 'Giao diện', title: 'Giao diện', i18n: 'settings.tab.interface' },
  { id: 'tasks', icon: 'list-checks', tab: 'Tác vụ', title: 'Tác vụ dùng AI', i18n: 'settings.tab.tasks' },
  { id: 'diagnostics', icon: 'stethoscope', tab: 'Chẩn đoán', title: 'Chẩn đoán trực trặc (log)', i18n: 'settings.tab.diagnostics' },
  { id: 'about', icon: 'info', tab: 'Giới thiệu', title: 'Giới thiệu và cập nhật', i18n: 'settings.tab.about' }
];

/** #474: nhãn tab theo ngôn ngữ đang chọn — `i18n` thiếu thì trả nhãn Việt đã viết trong bảng. */
function settingsTabText(tab, field) {
  if (typeof t !== 'function' || !tab || !tab.i18n) return tab ? tab[field] : '';
  return t(tab.i18n);
}

const SETTINGS_SECTION_IDS = SETTINGS_TABS.map(tab => tab.id);

/* #305: "Cài đặt AI" is a FIRST-RUN screen, not a permanent tab. Once a provider is really
   ready (the local model+runtime installed, or a cloud key that passed `testAiProvider`),
   the teacher never needs to see the panel again and it only adds a tab they cannot use.
   The rule is a pure function of one boolean so the gate can pin both outcomes without
   having a configured machine: `settingsTabsFor(true)` / `settingsTabsFor(false)`.
   Nothing is removed from the DOM — `readAiProviderPatches` still walks `[data-ai-provider]`
   and `openSetupWizardBtn` still exists, which is why hiding must never mean deleting (#159). */
function settingsTabsFor(aiConfigured) {
  return aiConfigured === true ? SETTINGS_TABS.filter(tab => tab.id !== 'ai') : SETTINGS_TABS;
}

/** #158: the AI panel holds two tabs; #159 keeps them as a nested strip inside its panel. */
const SETTINGS_AI_TABS = [
  { id: 'local', icon: 'monitor', tab: 'AI local' },
  { id: 'cloud', icon: 'cloud', tab: 'AI cloud' }
];

/**
 * #159: one builder for both strips so they cannot drift apart in markup or ARIA.
 *
 * `aria-controls` is the only link wiring uses to find a panel, so the panel ids here must
 * match it exactly — `wireSettingsTabStrip` hides every panel of the group and reveals the
 * one the clicked tab points at.
 */
function settingsTabStripHtml(cfg) {
  return `<div class="${cfg.cls} settings-tablist flex items-center gap-1 flex-wrap" role="tablist" aria-label="${escapeHtml(cfg.ariaLabel)}">`
    + cfg.tabs.map(tab => `<button type="button" role="tab" id="${cfg.idPrefix}-${tab.id}" class="settings-tab" data-${cfg.attr}="${tab.id}" aria-selected="${cfg.selected === tab.id ? 'true' : 'false'}" aria-controls="${cfg.panelPrefix}-${tab.id}" tabindex="${cfg.selected === tab.id ? '0' : '-1'}">`
      + `<span>${tab.icon ? `<span class="mr-1 text-[#5f6a7d]" data-icon="${tab.icon}" data-icon-size="14"></span>` : ''}${escapeHtml(settingsTabText(tab, 'tab'))}</span>${tab.chip || ''}</button>`).join('')
    + '</div>';
}

/**
 * The heading of a panel: full title on the left, the detailed state chips on the right.
 *
 * No text-colour class on purpose — the card it sits in already carries the theme's ink
 * (`#172033` light / `#e8eaf2` dark), so naming one here only creates a second thing to
 * keep in step. When #159 was written there was a stronger reason: `dark:text-…` did not
 * fire at all in this app, which #160 fixed by keying the variant on `[data-theme="dark"]`.
 *
 * `tab.icon` is a Lucide *id*, not a glyph: #159 converted the field from an emoji and left
 * `${tab.icon}` in the heading, so every panel printed the id as a word in English ("bot Nhà
 * cung cấp AI", "stethoscope Chẩn đoán…"). It goes through the same `[data-icon]` hook as the
 * strip (#161), which is what `paintUiIcons` fills and the settings gate counts.
 */
function settingsPanelHeader(tab, chipHtml) {
  return `<div class="flex items-center justify-between gap-3 flex-wrap mb-3">
    <h3 class="m-0 text-[15px] font-bold flex items-center gap-[7px]">${tab.icon ? `<span data-icon="${tab.icon}" data-icon-size="15"></span>` : ''}${escapeHtml(settingsTabText(tab, 'title'))}</h3>
    ${chipHtml ? `<div class="flex items-center gap-1.5 flex-wrap">${chipHtml}</div>` : ''}
  </div>`;
}

function renderSettings() {
  const ai = state.settings.ai || {};
  const teachingStyle = state.settings.preferences?.teachingStyle || {};
  const tone = String(teachingStyle.tone || 'thân thiện');
  const humor = String(teachingStyle.humor || 'vừa phải');
  const visualStyle = String(teachingStyle.visualStyle || 'hiện đại sinh động');
  const audience = ['child', 'adult'].includes(state.settings.preferences?.audience) ? state.settings.preferences.audience : 'teen';
  // #132: key-free provider view shipped by main (`settings.ai.providers`).
  const providers = Array.isArray(ai.providers) ? ai.providers : [];
  const machine = state.localAiMachine || {};
  const selectedLocalModelId = ai.localModelId || machine.recommendedModelId || state.localAiModels[0]?.id || '';
  const selectedLocalModel = state.localAiModels.find(model => model.id === selectedLocalModelId);
  const recommendedLocalModel = state.localAiModels.find(model => model.id === machine.recommendedModelId);
  // The teacher's saved choice; anything unrecognised reads as 'auto' so an old
  // or hand-edited settings file can never leave the select without a match.
  const savedRuntimeBackend = ai.runtimeBackend === 'cpu' || ai.runtimeBackend === 'vulkan' ? ai.runtimeBackend : 'auto';
  const selectedRuntimeBackend = savedRuntimeBackend;
  // Policy: CPU is the default runtime because it measured faster than Vulkan on
  // the iGPU of the pilot hardware (docs/BENCHMARKS.md). The GPU build stays
  // available, but only behind an explicit "advanced" choice, and the hint says
  // what it costs instead of promising speed-up.
  const gpuDetected = Array.isArray(machine.gpuNames) && machine.gpuNames.length > 0;
  // The saved choice is a request; this is what the running process got. Saying only
  // "đang chọn GPU" while every token was computed on the CPU is what made a saved
  // GPU choice look broken with nothing on screen to explain it.
  const runningBackend = machine.runtimeBackend === 'vulkan' || machine.runtimeBackend === 'cpu' ? machine.runtimeBackend : '';
  const runtimeBackendMismatch = Boolean(runningBackend) && runningBackend !== (selectedRuntimeBackend === 'auto' ? 'cpu' : selectedRuntimeBackend);
  const runningBackendLine = runningBackend === 'vulkan'
    ? `GPU tích hợp (Vulkan) · ${machine.runtimeGpuLayers || 0} lớp`
    : runningBackend === 'cpu'
      ? i18nText('settings.local.cpuOnly', 'Chỉ CPU')
      : i18nText('settings.local.notRunning', 'Chưa chạy');
  const runtimeBackendHint = selectedRuntimeBackend === 'vulkan'
    ? 'Tùy chọn nâng cao: AI local sẽ tải bản GPU (Vulkan) và đẩy phần đọc tài liệu sang GPU tích hợp. '
      + 'Đo trên máy phổ thông cho thấy bước đọc tài liệu dài chậm hơn CPU; hãy thử và so sánh. '
      + 'Nếu GPU không khởi động được, ứng dụng tự chuyển về CPU.'
    : selectedRuntimeBackend === 'cpu'
      ? 'AI local chỉ chạy trên CPU, không dùng GPU (nhanh nhất theo đo đạc hiện tại và ổn định nhất).'
      : 'Mặc định: CPU — nhanh nhất theo đo đạc hiện tại, không cần GPU. '
        + (gpuDetected ? 'Máy có GPU tích hợp: mở "Tùy chọn nâng cao" nếu muốn thử bản Vulkan.' : '');
  const runtimeBackendTakesEffect = (selectedRuntimeBackend === 'vulkan' && runtimeBackendMismatch)
    ? ' Lưu xong, bấm “Tải / xác minh model và runtime” hoặc dùng lại AI local để khởi động lại runtime — AI local đang chạy giữ nguyên bộ xử lý cũ cho tới lúc đó.'
    : '';
  // update_plan_3 §4: CPU-first release — GPU offload is never advertised as the
  // normal path, only as an advanced experiment.
  const gpuDescription = savedRuntimeBackend === 'vulkan'
    ? 'Đang chọn bản GPU tích hợp (Vulkan) — tùy chọn nâng cao, thử nghiệm.'
    : 'AI local chạy trên CPU; GPU tích hợp chỉ dùng nếu chọn trong "Tùy chọn nâng cao".';
  const modelStatus = selectedLocalModel
    ? selectedLocalModel.installed
      ? machine.runtimeInstalled ? 'Model và runtime đã sẵn sàng trên máy.' : 'Model đã có; runtime sẽ được cài khi bạn bắt đầu dùng AI local.'
      : selectedLocalModel.partialBytes > 0
        ? `Có bản tải dở (${formatBytes(selectedLocalModel.partialBytes)}). Nhấn “Tải / xác minh” để tải tiếp, hoặc xoá bản tải dở để giải phóng dung lượng.`
        : 'Model chưa được tải. Nhấn nút bên dưới để tải và xác minh.'
    : 'Đang nạp danh sách model AI local…';

  const inputCls = 'w-full px-3 py-2 border border-[#cbd5e1] dark:border-[#334155] rounded-lg bg-white dark:bg-[#1e2544] text-[#1e293b] dark:text-[#f8fafc] text-[13px] focus:outline-none focus:border-[#6366f1]';
  const labelCls = 'text-[12px] font-bold text-[#475569] dark:text-[#cbd5e1] mb-1 block';
  const sectionCls = 'bg-white dark:bg-[#171c32] border border-[#e2e8f0] dark:border-[#2a324b] rounded-xl p-4';
  const hintCls = 'text-[12px] text-[#4f5a6e] dark:text-[#94a3b8] leading-relaxed';
  const btnSecondaryCls = 'btn btn-secondary btn-small';

  // #159: a tab is always open, so `''` (the old "everything collapsed" accordion state)
  // is gone — an unrecognised value falls back to the first tab and every re-render after
  // a save or a model change keeps the teacher's choice.
  /* #305: "AI đã cài xong" = AI local đã có model + runtime, hoặc một nhà cung cấp cloud đã
     kiểm tra kết nối thành công. Chỉ khi đó tab Cài đặt AI mới ẩn — một khoá sai làm trạng
     thái rơi khỏi `ready`, tab tự hiện lại, nên không có đường cụt.
     `state.settingsAiReveal` is the deliberate way back inside one session (Chẩn đoán). */
  const aiConfigured = (Boolean(selectedLocalModel?.installed && machine.runtimeInstalled)
    || providers.some(provider => provider.id !== 'local' && provider.status === 'ready'))
    && state.settingsAiReveal !== true;
  const sectionTabsList = settingsTabsFor(aiConfigured);
  const sectionTabIds = sectionTabsList.map(tab => tab.id);
  const openSection = sectionTabIds.includes(state.settingsSection) ? state.settingsSection : sectionTabIds[0];
  // #158: an unrecognised tab falls back to local, same policy as the section.
  const aiTab = SETTINGS_AI_TABS.some(tab => tab.id === state.settingsAiTab) ? state.settingsAiTab : 'local';
  const localReady = Boolean(selectedLocalModel?.installed && machine.runtimeInstalled);
  const chipTone = ok => ok
    ? 'bg-[#effaf5] dark:bg-[#132d24] text-[#0f7b5c] dark:text-[#4ade80]'
    : 'bg-[#fef3c7] dark:bg-[#2d2413] text-[#9c4808] dark:text-[#fbbf24]';
  const chipCls = ok => `px-2 py-0.5 rounded text-[12px] font-semibold ${chipTone(ok)}`;
  // #158: the cloud tab lists only the providers that actually need a key — the local
  // runtime has its own tab, and "AI local (llama.cpp)" sitting under "AI cloud" reads
  // as a bug. The policy strip still names every eligible provider, local included.
  const cloudProviders = providers.filter(provider => provider.id !== 'local');
  const readyCloud = cloudProviders.filter(provider => provider.status === 'ready').length;
  // Full wording in the panel header, minimal wording in the tab label: five tabs have to
  // share one row on a 1366px screen, so the chip there is `monitor ✓` / `cloud 0/4`, not a sentence.
  const tabChip = (text, ok, title, icon) => `<span class="px-1 py-0.5 rounded text-[11px] font-semibold shrink-0 inline-flex items-center gap-[4px] ${chipTone(ok)}" title="${escapeHtml(title || text)}">${icon ? `<span data-icon="${icon}" data-icon-size="10"></span>` : ''}${escapeHtml(text)}</span>`;
  const aiChips = `<span class="${chipCls(localReady)} inline-flex items-center gap-[5px]"><span data-icon="monitor" data-icon-size="12"></span> ${localReady ? i18nText('settings.ai.ready', '✓ Sẵn sàng') : i18nText('settings.ai.localNotInstalled', '○ Chưa cài đầy đủ')}</span>`
    + `<span class="${chipCls(readyCloud > 0)} inline-flex items-center gap-[5px]"><span data-icon="cloud" data-icon-size="12"></span> ${readyCloud ? i18nText('settings.ai.cloudReadyCount', '${readyCloud}/${cloudProviders.length} sẵn sàng') : i18nText('settings.ai.noApiKey', 'Chưa có API key')}</span>`;
  const themeLabel = state.settings.preferences?.theme==='dark' ? i18nText('settings.theme.dark', 'Tối') : state.settings.preferences?.theme==='system' ? i18nText('settings.theme.system', 'Hệ thống') : i18nText('settings.theme.light', 'Sáng');
  // Only the AI panel repeats its state in the heading: the two chips there spell out both
  // sub-tabs, one of which is off-screen. Phong cách/Giao diện already say the same thing
  // in their tab label, so the heading stays a plain title.
  const sectionTabChips = {
    // #372: tab "Nhà cung cấp AI" KHÔNG còn chip riêng. Hai chip nhỏ "○" và "0/4" ở đây nói lại
    // đúng hai chip đầy đủ trong header của chính panel (cách nhau ~40 px), và "0/4" là một con số
    // không có nhãn. Trạng thái vẫn còn nguyên trong panel, bằng chữ.
    ai: '',
    teaching: tabChip(tone, true, i18nText('settings.toneChip', 'Giọng điệu: {tone}')),
    interface: tabChip(themeLabel, true, i18nText('settings.themeChip', 'Chủ đề giao diện: {label}')),
    // #204: the update state lives in `features/about-panel.ts` and arrives from main at
    // any moment, so this one is an empty slot that panel paints (`aboutPaintTabChip`)
    // rather than a string computed here — a push then updates the tab without a re-render.
    about: '<span data-about-tab-chip class="shrink-0"></span>'
  };
  const sectionTabs = sectionTabsList.map(tab => ({ ...tab, chip: sectionTabChips[tab.id] || '' }));

  return `<!-- Header -->
  <div class="page-head">
    <div class="page-head-title"><h1>${i18nText('settings.pageTitle', 'Cài đặt ứng dụng')}</h1></div>
  </div>

  <div class="grid grid-cols-[minmax(0,1fr)_260px] gap-3 items-start">
    <div class="flex flex-col gap-3 min-w-0">

      ${settingsTabStripHtml({ tabs: sectionTabs, selected: openSection, attr: 'settings-section', idPrefix: 'settingsTabBtn', panelPrefix: 'settingsPanel', ariaLabel: i18nText('settings.tabStripAria', 'Các mục cài đặt'), cls: '' })}
      ${aiConfigured ? `<div class="${hintCls} flex items-center gap-2 flex-wrap" data-ai-hidden-note>AI đã cấu hình xong nên phần cài đặt AI được ẩn. <button type="button" class="text-link" data-ai-reveal title="Mở lại tab Cài đặt AI trong phiên này">Mở lại</button></div>` : ''}

      <!-- ═══ 1. AI: MỘT TAB, HAI TAB CON (local + cloud) ═══ -->
      <section class="${sectionCls} ${openSection === 'ai' ? '' : 'hidden'}" role="tabpanel" aria-labelledby="settingsTabBtn-ai" data-ai-providers data-settings-card="ai" data-settings-panel="ai" id="settingsPanel-ai">
        ${settingsPanelHeader(SETTINGS_TABS[0], aiChips)}
        ${settingsTabStripHtml({ tabs: SETTINGS_AI_TABS, selected: aiTab, attr: 'ai-tab', idPrefix: 'settingsAiTabBtn', panelPrefix: 'settingsAiTabPanel', ariaLabel: 'Nhà cung cấp AI', cls: 'mb-3' })}
        <div role="tabpanel" id="settingsAiTabPanel-local" data-ai-tabpanel="local" aria-labelledby="settingsAiTabBtn-local" class="${aiTab === 'local' ? '' : 'hidden'}">
        <p class="${hintCls} mb-3">Model Qwen chạy bằng llama.cpp ngay trong ứng dụng; model và runtime lưu trên máy này.</p>

        ${machine.runtimeSupported === false ? `<div class="p-3 bg-[#fef2f2] dark:bg-[#2d1313] border border-[#fecaca] dark:border-[#4a1b1b] rounded-lg mb-4 text-[12px] text-[#b91c1c] dark:text-[#fca5a5]"><strong>Chưa hỗ trợ cấu hình này</strong> — Runtime AI local tích hợp hiện chỉ hỗ trợ Windows x64.</div>` : ''}

        ${state.localAiModels.length ? `
          <div class="grid gap-4">
            <div class="field">
              <label class="${labelCls}">${i18nText('settings.local.modelLabel', 'MODEL ĐANG CHỌN')}</label>
              <select id="localModelSelect" class="${inputCls}">${state.localAiModels.map(model=>`<option value="${escapeHtml(model.id)}" ${model.id===selectedLocalModelId?'selected':''}>${escapeHtml(model.displayName)} · ${formatBytes(model.sizeBytes)}${model.id===machine.recommendedModelId?' · Đề xuất':''}${model.installed?' · Đã cài':''}</option>`).join('')}</select>
              <div class="${hintCls} mt-1">Model được chọn sẽ dùng chung ở đây và trong màn hình Tạo trò chơi.</div>
            </div>

            ${selectedLocalModel ? `
              <div class="p-3 bg-[#f8fafc] dark:bg-[#151a30] rounded-xl border border-[#f1f5f9] dark:border-[#2a324b]">
                <strong class="text-[13px] text-[#1e293b] dark:text-[#f1f5f9] block mb-2">${escapeHtml(selectedLocalModel.displayName)}</strong>
                <div class="grid gap-1.5 text-[12px] text-[#4f5a6e] dark:text-[#94a3b8]">
                  <span>${modelStatus}</span>
                  <span>Đánh giá máy: ${escapeHtml(selectedLocalModel.recommendationReason)}</span>
                  <span>RAM ${formatBytes(machine.totalRamBytes || 0)} · cần tối thiểu ${formatBytes(selectedLocalModel.minimumRamBytes)}, khuyến nghị ${formatBytes(selectedLocalModel.recommendedRamBytes)}</span>
                  ${selectedLocalModel.memoryStatus==='insufficient'
                    ? '<span class="text-[#dc2626]" data-local-ram-warning><span data-icon="triangle-alert" data-icon-size="11"></span> RAM thấp hơn mức tối thiểu; model có thể không chạy ổn định.</span>'
                    : ''}
                </div>
              </div>
            ` : ''}

            <details class="group" ${selectedRuntimeBackend==='vulkan'?'open':''}>
              <summary class="cursor-pointer text-[12px] font-semibold text-[#4f46e5] dark:text-[#818cf8] hover:underline list-none flex items-center gap-1.5">
                <span class="text-[12px] transition-transform group-open:rotate-90" data-icon="chevron-right" data-icon-size="12"></span>
                Tùy chọn nâng cao: dùng GPU tích hợp
              </summary>
              <div class="mt-3 p-3 bg-[#f8fafc] dark:bg-[#151a30] rounded-lg border border-[#f1f5f9] dark:border-[#2a324b]">
                <p class="${hintCls} mb-3">Mặc định AI local chạy trên CPU. Chỉ mở phần này nếu muốn thử bản Vulkan và tự so tốc độ.</p>
                <div class="field">
                  <label class="${labelCls}">${i18nText('settings.local.backendLabel', 'BỘ XỬ LÝ AI LOCAL')}</label>
                  <select id="localRuntimeBackendSelect" class="${inputCls}">
                    <option value="auto" ${selectedRuntimeBackend==='auto'?'selected':''}>${i18nText('settings.local.backendAuto', 'CPU — mặc định, khuyến nghị')}</option>
                    <option value="cpu" ${selectedRuntimeBackend==='cpu'?'selected':''}>${i18nText('settings.local.backendCpu', 'Chỉ CPU — ổn định nhất')}</option>
                    <option value="vulkan" ${selectedRuntimeBackend==='vulkan'?'selected':''}>${i18nText('settings.local.backendVulkan', 'GPU tích hợp (Vulkan) — thử nghiệm, thường chậm hơn CPU')}</option>
                  </select>
                  <div class="${hintCls} mt-1">${escapeHtml(runtimeBackendHint + runtimeBackendTakesEffect)}</div>
                </div>
              </div>
            </details>

            <div class="flex items-center gap-3 flex-wrap">
              <button class="${btnSecondaryCls}" id="installLocalModelBtn" ${machine.runtimeSupported===false?'disabled':''}>${selectedLocalModel?.installed&&machine.runtimeInstalled?i18nText('settings.local.verify', 'Xác minh model và runtime'):i18nText('settings.local.download', 'Tải / xác minh model và runtime')}</button>
              <button class="${btnSecondaryCls}" id="deleteLocalModelBtn" ${!selectedLocalModel||(!selectedLocalModel.installed&&!(selectedLocalModel.partialBytes>0))?'disabled':''}>${i18nText('settings.local.delete', 'Xoá model khỏi máy')}</button>
              <button class="${btnSecondaryCls}" id="openSetupWizardBtn">${i18nText('settings.local.reset', 'Cài đặt lại AI từ đầu')}</button>
              <span id="localAiProgress" class="${hintCls}">${selectedLocalModel?.installed&&machine.runtimeInstalled?i18nText('settings.local.verified', 'Model và runtime đã được xác minh.'):i18nText('settings.local.firstDownload', 'Tải model lần đầu cần Internet; sau khi cài, AI local có thể chạy ngoại tuyến.')}</span>
            </div>

            <div class="p-3 bg-[#f8fafc] dark:bg-[#151a30] rounded-xl border border-[#f1f5f9] dark:border-[#2a324b]">
              <strong class="text-[12px] text-[#1e293b] dark:text-[#f1f5f9] block mb-2">${i18nText('settings.local.machine', 'Cấu hình máy')}</strong>
              <div class="grid gap-1 text-[12px] text-[#4f5a6e] dark:text-[#94a3b8]">
                <span><b class="text-[#475569] dark:text-[#cbd5e1]">CPU:</b> ${escapeHtml(machine.cpuModel || 'Không nhận diện được')} · ${machine.logicalCpuCount || 0} luồng logic</span>
                <span><b class="text-[#475569] dark:text-[#cbd5e1]">RAM:</b> ${formatBytes(machine.totalRamBytes || 0)}</span>
                <span><b class="text-[#475569] dark:text-[#cbd5e1]">GPU:</b> ${escapeHtml(gpuDescription)}</span>
                <span><b class="text-[#475569] dark:text-[#cbd5e1]">Bộ xử lý AI đang chọn:</b> ${escapeHtml(selectedRuntimeBackend==='vulkan'?'GPU tích hợp (Vulkan) — thử nghiệm':selectedRuntimeBackend==='cpu'?'Chỉ CPU':'CPU (mặc định)')}</span>
                <span data-runtime-backend-running="${escapeHtml(runningBackend)}"><b class="text-[#475569] dark:text-[#cbd5e1]">Đang chạy:</b> ${escapeHtml(runningBackendLine)}${runningBackend && runningBackend !== 'vulkan' && selectedRuntimeBackend === 'vulkan' ? ' — lựa chọn GPU chưa áp dụng; sẽ đổi sau khi AI local khởi động lại' : ''}</span>
                ${machine.runtimeFallbackReason ? `<span class="text-[#9c4808]" data-runtime-fallback-reason>GPU không khởi động được nên đã tự chuyển sang CPU: ${escapeHtml(String(machine.runtimeFallbackReason))}</span>` : ''}
                <span><b class="text-[#475569] dark:text-[#cbd5e1]">${i18nText('settings.local.recommended', 'Model đề xuất:')}</b> ${escapeHtml(recommendedLocalModel?.displayName || i18nText('settings.local.noRecommended', 'Chưa có đề xuất'))}</span>
              </div>
              <small class="${hintCls} block mt-2">Model AI có thể tạo nội dung chưa chính xác, hãy kiểm tra trước khi sử dụng trong lớp.</small>
            </div>
          </div>
        ` : `<p class="${hintCls}">Đang nạp danh sách model AI local…</p>`}
        </div>

        <div role="tabpanel" id="settingsAiTabPanel-cloud" data-ai-tabpanel="cloud" aria-labelledby="settingsAiTabBtn-cloud" class="${aiTab === 'cloud' ? '' : 'hidden'}">
        <p class="${hintCls} mb-4">Base URL, tên model và khoá API của từng nhà cung cấp đám mây. Model tải ở tab <b>AI local</b> không có ở đây vì nó không cần khoá. Luồng tạo trò chơi chỉ dùng nhà cung cấp đã cấu hình sẵn. Khoá API được mã hoá bằng khoá của Windows và <b>không bao giờ</b> gửi lại vào màn hình.</p>
        ${cloudProviders.length ? `
          <div class="p-3 mb-3 bg-[#f8fafc] dark:bg-[#151a30] rounded-xl border border-[#f1f5f9] dark:border-[#2a324b]" data-ai-policy>
            <strong class="text-[12px] text-[#1e293b] dark:text-[#f1f5f9] block">Cho trò chơi mới: tự chọn nhà cung cấp sẵn sàng</strong>
            <div class="${hintCls} mt-1">Không tự đổi nhà cung cấp khi đang lỗi. Thứ tự tự động: AI local → Gemini → ChatGPT. Bước 2 và bước 5 luôn hiện nhà cung cấp đang dùng và cho chọn nếu có từ hai nhà cung cấp sẵn sàng.</div>
            <!-- #372: bốn chip tên nhà cung cấp ở đây đã bị bỏ — chúng lặp lại đúng tên thẻ ngay
                 bên dưới, và trạng thái "dùng được hay chưa" đã có chip riêng trong từng thẻ. Câu
                 "Thứ tự tự động: AI local → Gemini → ChatGPT" phía trên đã nói đủ thứ tự fallback,
                 nên danh sách tên không thêm một dữ kiện nào. -->
          </div>
          <div class="grid gap-3">${cloudProviders.map(provider => settingsProviderCard(provider, inputCls, labelCls, hintCls, btnSecondaryCls)).join('')}</div>
        ` : `<p class="${hintCls}">Đang nạp danh sách nhà cung cấp AI…</p>`}
        </div>
      </section>


      <!-- ═══ 2. PHONG CÁCH GIẢNG DẠY ═══ -->
      <section class="${sectionCls} ${openSection === 'teaching' ? '' : 'hidden'}" role="tabpanel" aria-labelledby="settingsTabBtn-teaching" data-settings-card="teaching" data-settings-panel="teaching" id="settingsPanel-teaching">
        ${settingsPanelHeader(SETTINGS_TABS[1])}
        <p class="${hintCls} mb-4">Thiết lập một lần cho giáo viên; AI dùng làm mặc định cho những trò chơi mới.</p>

        <div class="grid gap-3">
          <div class="grid grid-cols-3 gap-3">
            <div class="field">
              <label class="${labelCls}">${i18nText('settings.toneLabel', 'GIỌNG ĐIỆU')}</label>
              <select id="settingStyleTone" class="${inputCls}">
                <option value="trang trọng" ${tone==='trang trọng'?'selected':''}>${i18nText('settings.tone.formal', 'Trang trọng')}</option>
                <option value="thân thiện" ${tone==='thân thiện'?'selected':''}>${i18nText('settings.tone.friendly', 'Thân thiện')}</option>
                <option value="dí dỏm" ${tone==='dí dỏm'?'selected':''}>${i18nText('settings.tone.witty', 'Dí dỏm')}</option>
                <option value="truyền cảm hứng" ${tone==='truyền cảm hứng'?'selected':''}>${i18nText('settings.tone.inspiring', 'Truyền cảm hứng')}</option>
              </select>
            </div>
            <div class="field">
              <label class="${labelCls}">${i18nText('settings.humorLabel', 'MỨC ĐỘ HÀI HƯỚC')}</label>
              <select id="settingStyleHumor" class="${inputCls}">
                <option value="không hài hước" ${humor==='không hài hước'?'selected':''}>${i18nText('settings.humor.none', 'Không hài hước')}</option>
                <option value="vừa phải" ${humor==='vừa phải'?'selected':''}>${i18nText('settings.humor.medium', 'Vừa phải')}</option>
                <option value="nhiều hình ảnh vui nhộn" ${humor==='nhiều hình ảnh vui nhộn'?'selected':''}>${i18nText('settings.humor.lots', 'Nhiều hình ảnh vui nhộn')}</option>
              </select>
            </div>
            <div class="field">
              <label class="${labelCls}">${i18nText('settings.visualLabel', 'PHONG CÁCH MỸ THUẬT')}</label>
              <select id="settingVisualStyle" class="${inputCls}">
                <option value="hiện đại sinh động" ${visualStyle==='hiện đại sinh động'?'selected':''}>${i18nText('settings.visual.modern', 'Hiện đại sinh động')}</option>
                <option value="hoạt hình vẽ tay" ${visualStyle==='hoạt hình vẽ tay'?'selected':''}>${i18nText('settings.visual.cartoon', 'Hoạt hình vẽ tay')}</option>
                <option value="khoa học viễn tưởng" ${visualStyle==='khoa học viễn tưởng'?'selected':''}>${i18nText('settings.visual.scifi', 'Khoa học viễn tưởng')}</option>
                <option value="cổ tích cổ điển" ${visualStyle==='cổ tích cổ điển'?'selected':''}>${i18nText('settings.visual.fairy', 'Cổ tích, cổ điển')}</option>
              </select>
            </div>
          </div>
          <div class="field">
            <label class="${labelCls}">${i18nText('settings.examplesLabel', 'VÍ DỤ &amp; TÌNH HUỐNG YÊU THÍCH')}</label>
            <input id="settingStyleExamples" class="${inputCls}" value="${escapeHtml(teachingStyle.examples || '')}" placeholder="VD: tình huống giao thông ở nông thôn, câu chuyện lớp học">
          </div>
          <div class="field">
            <label class="${labelCls}">${i18nText('settings.notesLabel', 'GHI CHÚ CHO AI')}</label>
            <textarea id="settingStyleNotes" rows="2" class="${inputCls}" placeholder="VD: ngắn gọn, ưu tiên ví dụ địa phương, không dùng thuật ngữ khó">${escapeHtml(teachingStyle.notes || '')}</textarea>
          </div>
          <div class="${hintCls}">Phong cách áp dụng khi tạo trò chơi mới bằng AI local hoặc đám mây; model AI chọn ở tab “AI cloud” của mục Nhà cung cấp AI. Chế độ ngoại tuyến không gọi AI nên không dùng phong cách này.</div>
        </div>
      </section>

      <!-- ═══ 3. GIAO DIỆN (trước đây: Dữ liệu và trải nghiệm) ═══ -->
      <section class="${sectionCls} ${openSection === 'interface' ? '' : 'hidden'}" role="tabpanel" aria-labelledby="settingsTabBtn-interface" data-settings-card="interface" data-settings-panel="interface" id="settingsPanel-interface">
        ${settingsPanelHeader(SETTINGS_TABS[2])}
        <div class="grid gap-4">
          <div class="grid grid-cols-3 gap-3">
            <div class="field">
              <label class="${labelCls}">${i18nText('settings.theme', 'GIAO DIỆN')}</label>
              <select id="settingTheme" class="${inputCls}">
                <option value="light" ${state.settings.preferences?.theme==='light'||!state.settings.preferences?.theme?'selected':''}>${i18nText('settings.theme.light', 'Sáng')}</option>
                <option value="dark" ${state.settings.preferences?.theme==='dark'?'selected':''}>${i18nText('settings.theme.dark', 'Tối')}</option>
                <option value="system" ${state.settings.preferences?.theme==='system'?'selected':''}>${i18nText('settings.theme.system', 'Theo hệ thống')}</option>
              </select>
            </div>
            <div class="field">
              <label class="${labelCls}">${i18nText('settings.language', 'NGÔN NGỮ')}</label>
              <select id="settingLanguage" class="${inputCls}">
                ${I18N_LANGUAGES.map(lang => `<option value="${lang.code}" ${currentLocale() === lang.code ? 'selected' : ''}>${escapeHtml(lang.label)}</option>`).join('')}
              </select>
            </div>
            <div class="field">
              <label class="${labelCls}">${i18nText('settings.audience', 'ĐỐI TƯỢNG NGƯỜI CHƠI')}</label>
              <select id="settingAudience" class="${inputCls}">
                <option value="child" ${audience==='child'?'selected':''}>${i18nText('settings.audience.child', 'Trẻ em · chữ to, bo tròn')}</option>
                <option value="teen" ${audience==='teen'?'selected':''}>${i18nText('settings.audience.teen', 'Học sinh · mặc định')}</option>
                <option value="adult" ${audience==='adult'?'selected':''}>${i18nText('settings.audience.adult', 'Người lớn · tiết chế')}</option>
              </select>
            </div>
          </div>
          <div class="${hintCls}">${i18nText('settings.languageHint', 'Áp dụng cho thanh điều hướng và Cài đặt trước; phần nội dung chưa dịch sẽ giữ tiếng Việt.')}</div>
          <div class="grid grid-cols-3 gap-3">
            <div></div>
            <div class="flex flex-col gap-3">
              <div class="flex items-center justify-between">
                <div class="flex items-center gap-2">
                  <span class="text-[#4f5a6e] dark:text-[#94a3b8]" data-icon="type" data-icon-size="15"></span>
                  <span class="text-[12px] font-semibold text-[#1e293b] dark:text-[#f1f5f9]">${i18nText('settings.largeText', 'Chữ lớn khi chơi')}</span>
                </div>
                <input type="checkbox" class="switch" id="settingLargeText" ${state.settings.preferences?.largeText!==false?'checked':''}>
              </div>
              <div class="flex items-center justify-between">
                <div class="flex items-center gap-2">
                  <span class="text-[#4f5a6e] dark:text-[#94a3b8]" data-icon="volume-2" data-icon-size="15"></span>
                  <span class="text-[12px] font-semibold text-[#1e293b] dark:text-[#f1f5f9]">${i18nText('settings.sound', 'Âm thanh')}</span>
                </div>
                <input type="checkbox" class="switch" id="settingSound" ${state.settings.preferences?.sound!==false?'checked':''}>
              </div>
            </div>
          </div>

          <div class="text-[12px] font-bold text-[#1e293b] dark:text-[#f1f5f9]">${i18nText('settings.dataOnDevice', 'Dữ liệu trên máy')}</div>
          <div class="grid grid-cols-2 gap-3">
            <div class="p-3 bg-[#f8fafc] dark:bg-[#151a30] rounded-lg border border-[#f1f5f9] dark:border-[#2a324b]">
              <strong class="text-[12px] text-[#1e293b] dark:text-[#f1f5f9] flex items-center gap-[6px] mb-1"><span data-icon="lock" data-icon-size="13"></span> ${i18nText('settings.data.privacy', 'Quyền riêng tư')}</strong>
              <p class="${hintCls} m-0">Dữ liệu lưu trên máy; AI local xử lý nội bộ (lần tải model đầu cần Internet). AI online gửi nội dung bài học tới endpoint bạn cấu hình; không có đồng bộ đám mây tự động.</p>
            </div>
            <div class="p-3 bg-[#f8fafc] dark:bg-[#151a30] rounded-lg border border-[#f1f5f9] dark:border-[#2a324b]">
              <strong class="text-[12px] text-[#1e293b] dark:text-[#f1f5f9] flex items-center gap-[6px] mb-1"><span data-icon="archive" data-icon-size="13"></span> ${i18nText('settings.data.format', 'Định dạng gói')}</strong>
              <p class="${hintCls} m-0"><code class="text-[#4f46e5] dark:text-[#818cf8]">.egame</code> là JSON có phiên bản schema. Chỉ nhập gói từ nguồn tin cậy; nội dung không được phép thực thi mã.</p>
              <div class="flex gap-2 mt-2 flex-wrap">
                <button class="${btnSecondaryCls}" data-action="export-first"><span data-icon="download" data-icon-size="13"></span> ${i18nText('settings.data.export', 'Xuất trò chơi')}</button>
                <button class="${btnSecondaryCls}" data-action="import-game"><span data-icon="upload" data-icon-size="13"></span> ${i18nText('settings.data.import', 'Nhập gói .egame')}</button>
              </div>
            </div>
          </div>
        </div>
      </section>

      <!-- ═══ 4. TÁC VỤ DÙNG AI ═══ -->
      <!-- update_plan_3 §8: task manager — what ran, what is running, what failed; history survives restart. -->
      <section class="${sectionCls} ${openSection === 'tasks' ? '' : 'hidden'}" role="tabpanel" aria-labelledby="settingsTabBtn-tasks" data-settings-card="tasks" data-settings-panel="tasks" id="settingsPanel-tasks">
        ${settingsPanelHeader(SETTINGS_TABS[3])}
        <div class="flex items-start justify-between gap-3 flex-wrap mb-3">
          <p class="${hintCls} m-0 max-w-[68ch]" title="Các tác vụ phân tích giáo án, sinh nội dung và tạo lại mục bằng AI local. Lịch sử được lưu trên máy và khôi phục khi mở lại ứng dụng.">Tác vụ AI local, lịch sử lưu trên máy. Giữ <b>30 tác vụ gần nhất</b>, 10 tác vụ mỗi trang.</p>
          <div class="flex gap-2 shrink-0">
            <button class="${btnSecondaryCls}" id="aiTasksRefreshBtn">${i18nText('settings.tasks.refresh', 'Làm mới')}</button>
            <button class="${btnSecondaryCls}" id="cpuRuntimeVerifyBtn">${i18nText('settings.tasks.verifyRuntime', 'Xác minh runtime')}</button>
          </div>
        </div>
        <div id="cpuVerifyResult" class="hidden bg-[#f8fafc] dark:bg-[#151a30] border border-[#e2e8f0] dark:border-[#2a324b] rounded-lg p-3 text-[12px] mb-3"></div>
        <div id="aiTaskList" class="grid gap-2"><div class="${hintCls}">${i18nText('settings.tasks.loading', 'Đang tải danh sách tác vụ…')}</div></div>
      </section>

      <!-- ═══ 5. CHẨN ĐOÁN TRỰC TRẶC (LOG) ═══ -->
      <!-- O10: diagnostic log — reproduce on another machine, export one file, send it back. -->
      <section class="${sectionCls} ${openSection === 'diagnostics' ? '' : 'hidden'}" role="tabpanel" aria-labelledby="settingsTabBtn-diagnostics" data-diagnostics-panel data-settings-card="diagnostics" data-settings-panel="diagnostics" id="settingsPanel-diagnostics">
        ${settingsPanelHeader(SETTINGS_TABS[4])}
        <div class="flex items-start justify-between gap-3 flex-wrap mb-2">
          <p class="${hintCls} m-0 max-w-[68ch]" title="Log chỉ chứa id, số lượng, thời gian và mã lỗi; không có nội dung giáo án hay khóa API.">Chẩn đoán AI: log ghi thời gian chạy, model, số mục đã tạo, số lần thử lại và mã lỗi.</p>
          <div class="flex gap-2 shrink-0 flex-wrap">
            <button class="${btnSecondaryCls}" id="exportDiagnosticsBtn">${i18nText('settings.diag.export', 'Xuất gói chẩn đoán')}</button>
            <button class="${btnSecondaryCls}" id="openLogFolderBtn">${i18nText('settings.diag.openFolder', 'Mở thư mục log')}</button>
            <!-- Nút xoá log dùng chung .btn-danger (nền đỏ đặc, chữ trắng 5,2:1) thay vì
                 tự ghép viền/mực đỏ — cùng một màu với mọi nút xoá khác. -->
            <button class="btn btn-danger btn-small" id="clearDiagnosticsBtn">${i18nText('settings.diag.clear', 'Xóa log')}</button>
          </div>
        </div>
        <div id="diagnosticsInfo" class="${hintCls} mb-3">${i18nText('settings.diag.reading', 'Đang đọc thư mục log…')}</div>
        <div id="diagnosticsResult" class="hidden bg-[#f8fafc] dark:bg-[#151a30] border border-[#e2e8f0] dark:border-[#2a324b] rounded-lg p-3 text-[12px] break-all"></div>
      </section>

      <!-- ═══ 6. GIỚI THIỆU & CẬP NHẬT (#204 — trước đây là cửa sổ riêng, #188) ═══ -->
      <!-- Whole panel comes from features/about-panel.ts: the update machine lives in main,
           this page only mounts the DOM ids that module paints into. Hidden ≠ removed, same
           rule as the five panels above — a download in progress must survive a tab switch. -->
      <section class="${sectionCls} ${openSection === 'about' ? '' : 'hidden'}" role="tabpanel" aria-labelledby="settingsTabBtn-about" data-settings-card="about" data-settings-panel="about" id="settingsPanel-about">
        ${settingsPanelHeader(SETTINGS_TABS[5])}
        ${aboutPanelHtml()}
      </section>

    </div>

    <!-- ═══ SIDEBAR: Nút lưu sticky + tóm tắt ═══ -->
    <aside class="flex flex-col gap-3 sticky top-4">
      <!-- Nút Lưu cài đặt — sticky. Thẻ nền phẳng (tím nhạt, tự lật theo theme qua bảng
           dịch hex của shell.css) thay cho gradient trước đây. -->
      <section class="bg-[#f8f7ff] border border-[#e4e0ff] rounded-xl p-4">
        <h3 class="text-[13px] font-bold text-[#1e293b] m-0 mb-2">${i18nText('settings.save', 'Lưu thay đổi')}</h3>
        <button class="btn btn-primary w-full" id="saveSettingsBtn"><span data-icon="save" data-icon-size="14"></span> ${i18nText('settings.save', 'Lưu cài đặt')}</button>
      </section>

      <!-- Tóm tắt cấu hình -->
      <section class="bg-white dark:bg-[#171c32] border border-[#e2e8f0] dark:border-[#2a324b] rounded-xl p-4">
        <h3 class="text-[13px] font-bold text-[#1e293b] dark:text-[#f1f5f9] m-0 mb-3">${i18nText('settings.summary.title', 'Tóm tắt cấu hình')}</h3>
        <div class="flex flex-col gap-2.5">
          <div class="flex items-center justify-between">
            <div class="flex items-center gap-2">
              <span class="text-[#4f5a6e] dark:text-[#94a3b8]" data-icon="bot" data-icon-size="14"></span>
              <span class="text-[12px] text-[#475569] dark:text-[#cbd5e1]">${i18nText('settings.summary.provider', 'Nhà cung cấp AI')}</span>
            </div>
            <span class="text-[12px] font-semibold text-[#4f46e5] dark:text-[#818cf8]" data-ai-active-label>${escapeHtml((aiProviderView(ai.provider) || {}).label || 'AI local')}</span>
          </div>
          <div class="flex items-center justify-between">
            <div class="flex items-center gap-2">
              <span class="text-[#4f5a6e] dark:text-[#94a3b8]" data-icon="palette" data-icon-size="14"></span>
              <span class="text-[12px] text-[#475569] dark:text-[#cbd5e1]">${i18nText('settings.summary.tone', 'Giọng điệu')}</span>
            </div>
            <span class="text-[12px] font-semibold text-[#475569] dark:text-[#cbd5e1]">${escapeHtml(tone)}</span>
          </div>
          <div class="flex items-center justify-between">
            <div class="flex items-center gap-2">
              <span class="text-[#4f5a6e] dark:text-[#94a3b8]" data-icon="monitor" data-icon-size="14"></span>
              <span class="text-[12px] text-[#475569] dark:text-[#cbd5e1]">${i18nText('settings.summary.interface', 'Giao diện')}</span>
            </div>
            <span class="text-[12px] font-semibold text-[#475569] dark:text-[#cbd5e1]">${state.settings.preferences?.theme==='dark' ? i18nText('settings.theme.dark', 'Tối') : state.settings.preferences?.theme==='system' ? i18nText('settings.theme.system', 'Hệ thống') : i18nText('settings.theme.light', 'Sáng')}</span>
          </div>
          <div class="flex items-center justify-between">
            <div class="flex items-center gap-2">
              <span class="text-[#4f5a6e] dark:text-[#94a3b8]" data-icon="users" data-icon-size="14"></span>
              <span class="text-[12px] text-[#475569] dark:text-[#cbd5e1]">${i18nText('settings.summary.audience', 'Đối tượng')}</span>
            </div>
            <span class="text-[12px] font-semibold text-[#475569] dark:text-[#cbd5e1]">${audience==='child' ? i18nText('settings.summary.audience.child', 'Trẻ em') : audience==='adult' ? i18nText('settings.summary.audience.adult', 'Người lớn') : i18nText('settings.summary.audience.teen', 'Học sinh')}</span>
          </div>
          ${selectedLocalModel ? `<div class="flex items-center justify-between">
            <div class="flex items-center gap-2">
              <span class="text-[#4f5a6e] dark:text-[#94a3b8]" data-icon="box" data-icon-size="14"></span>
              <span class="text-[12px] text-[#475569] dark:text-[#cbd5e1]">Model AI</span>
            </div>
            <span class="text-[12px] font-semibold ${selectedLocalModel.installed ? 'text-[#0f7b5c]' : 'text-[#9c4808]'}">${selectedLocalModel.installed ? i18nText('settings.summary.installed', '✓ Đã cài') : i18nText('settings.summary.notInstalled', '○ Chưa cài')}</span>
          </div>` : ''}
        </div>
      </section>

      <!-- Liên kết nhanh -->
      <section class="bg-white dark:bg-[#171c32] border border-[#e2e8f0] dark:border-[#2a324b] rounded-xl p-4">
        <h3 class="text-[13px] font-bold text-[#1e293b] dark:text-[#f1f5f9] m-0 mb-3">${i18nText('settings.quick.title', 'Liên kết nhanh')}</h3>
        <div class="flex flex-col gap-2">
          <button class="text-left text-[12px] text-[#4f46e5] dark:text-[#818cf8] hover:underline bg-transparent border-0 cursor-pointer p-0 inline-flex items-center gap-[7px]" data-page="create-wizard"><span data-icon="wand-sparkles" data-icon-size="14"></span> ${i18nText('settings.quick.create', 'Tạo trò chơi từ giáo án')}</button>
          <button class="text-left text-[12px] text-[#4f46e5] dark:text-[#818cf8] hover:underline bg-transparent border-0 cursor-pointer p-0 inline-flex items-center gap-[7px]" data-page="library"><span data-icon="library" data-icon-size="14"></span> ${i18nText('settings.quick.library', 'Thư viện trò chơi')}</button>
          <button class="text-left text-[12px] text-[#4f46e5] dark:text-[#818cf8] hover:underline bg-transparent border-0 cursor-pointer p-0 inline-flex items-center gap-[7px]" data-page="my-projects"><span data-icon="folder-open" data-icon-size="14"></span> ${i18nText('settings.quick.projects', 'Dự án của tôi')}</button>
        </div>
      </section>
    </aside>
  </div>`;
}
