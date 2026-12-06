#!/usr/bin/env node
/**
 * DECISIONS #337 — account chip: Khách is a valid state, and no token reaches the DOM.
 *
 * Phase 1 of docs/archive/specs/cloud-auth-plan.md adds a Google login. The risk it
 * brings is not a wrong pixel, it is a wrong *promise*:
 *   1. a teacher who never signs in must keep a working app — the chip says "Khách",
 *      not an error and not a wall;
 *   2. the renderer must never hold an access/refresh token (auth.rs keeps it), so the
 *      session payload is inspected for token-shaped keys;
 *   3. the four states the UI can be in are a STATE ("guest/member/unconfigured/unknown"),
 *      and the expected label is derived from the same `authStatus` answer the app used,
 *      never hardcoded here (#320/#321).
 *
 * Nothing in this gate signs in: clicking "Đăng nhập với Google" opens a real browser
 * window, and a gate that fakes a dialog cannot test it (#313).
 *
 * Usage: `node tests/ui/ui-account-check.js [port]`.
 */
process.argv[2] = process.argv[2] || process.env.CDP_PORT || '9381';

const { connect, check, results } = require('../manual/lib/ui-check-lib');

const ROLE_TEXT = {
  member: 'Đã đăng nhập',
  guest: 'Chưa đăng nhập',
  unconfigured: 'Cloud AI chưa cấu hình',
  unknown: 'Không đọc được trạng thái',
};

const PROBE = String.raw`(async () => {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const chip = document.querySelector('[data-account-chip]');
  if (!chip) return { missing: 'chip' };
  // Wait for the asynchronous first read to land (bootstrap does not await it).
  for (let i = 0; i < 40 && chip.dataset.state === 'unknown'; i += 1) await sleep(100);
  const status = await window.__accountGateStatus();
  const session = await window.__accountGateSession();
  const name = document.querySelector('[data-account-name]');
  const role = document.querySelector('[data-account-role]');
  const plan = document.querySelector('[data-account-plan]');
  const avatar = document.querySelector('[data-account-avatar]');
  const avatarBox = avatar ? avatar.getBoundingClientRect() : null;
  return {
    status,
    session,
    state: chip.dataset.state,
    name: name ? name.textContent.trim() : null,
    role: role ? role.textContent.trim() : null,
    plan: plan && !plan.hidden ? plan.textContent.trim() : null,
    avatarSize: avatarBox ? [Math.round(avatarBox.width), Math.round(avatarBox.height)] : null,
    chipWidth: Math.round(chip.getBoundingClientRect().width),
  };
})()`;

const OPEN_PANEL = String.raw`(async () => {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const chip = document.querySelector('[data-account-chip]');
  chip.click();
  await sleep(160);
  const panel = document.querySelector('[data-account-panel]');
  if (!panel) return { panel: null };
  return {
    panel: panel.dataset.accountPanelState,
    signIn: Boolean(panel.querySelector('[data-account-signin]')),
    signOut: Boolean(panel.querySelector('[data-account-signout]')),
    reset: Boolean(panel.querySelector('[data-account-reset]')),
    heading: (panel.querySelector('h2') || {}).textContent || '',
    close: Boolean(panel.querySelector('[data-close]')),
  };
})()`;

const CLOSE_PANEL = String.raw`(async () => {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const close = document.querySelector('[data-account-panel] [data-close]');
  if (!close) return { closed: false, reason: 'không có nút đóng' };
  close.click();
  await sleep(120);
  return { closed: !document.querySelector('[data-account-panel]') };
})()`;

/** Expected label derived from the state, not from the chip markup. */
function expectedState(status) {
  if (!status) return 'unknown';
  // A session file that exists but cannot be read is NOT "guest": saying so would
  // tell a teacher they never signed in when in fact the session broke.
  if (status.problem) return 'unknown';
  if (!status.configured) return 'unconfigured';
  return status.loggedIn ? 'member' : 'guest';
}

// #354: the monthly meter is a READ (no turn is spent). A guest must get a named refusal,
// and the block must draw the numbers the gateway reported — measured by seeding the value
// the channel returns, with the identity stubbed (sign-in needs a human click).
const QUOTA_PROBE = String.raw`(async () => {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const guest = await desktop.call('accountQuota');
  const original = accountUiState;
  const originalQuota = accountState.quota;
  // The panel is ALREADY open at this point in the gate: draw again into it instead of
  // opening/closing, or the later "closing removes the panel" check measures this probe.
  const draw = () => document.querySelector('[data-account-quota]');
  // The block as the app ALREADY drew it, in whatever state this machine is in. Reading it
  // before the stub means the signed-in verdict comes from the real session and the real
  // gateway, and the stub below only proves the drawing.
  const real = draw();
  const realOut = {
    realMode: real ? real.getAttribute('data-account-quota') : 'missing',
    realText: real ? real.textContent.trim() : ''
  };
  accountUiState = () => 'member';
  accountState.quota = { ok: true, plan: 'plus', status: 'active', month: '2026-11-19', unit: 'credits', used: 4, limit: 500, cost: 2 };
  rerenderAccountPanel();
  await sleep(180);
  const block = draw();
  const out = Object.assign(realOut, {
    realOk: Boolean(guest && guest.ok),
    realCode: guest && guest.code,
    realPlan: guest && guest.plan,
    realLimit: guest && Number(guest.limit),
    guestOk: Boolean(guest && guest.ok),
    guestCode: guest && guest.code,
    mode: block ? block.getAttribute('data-account-quota') : 'missing',
    text: block ? block.textContent.trim() : ''
  });
  accountUiState = original;
  accountState.quota = originalQuota;
  rerenderAccountPanel();
  return out;
})()`;

// #415: "Đăng xuất" phải LÀ MỘT NÚT (bản cũ mang lớp `btn-ghost` — chưa từng được định
// nghĩa ở đâu — nên vẽ ra thành chữ trần), và thẻ "chưa bật thanh toán" không được đọc tên
// biến môi trường cho giáo viên nghe. Đo trên chính artefact đã dựng trong binary: trạng thái
// member được dựng lại bằng stub y như QUOTA_PROBE (đăng nhập thật cần người bấm, #313).
const SIGNOUT_PROBE = String.raw`(async () => {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const rgb = s => (String(s).match(/\d+(\.\d+)?/g) || []).slice(0, 3).map(Number);
  const lum = c => {
    const s = c.map(v => { const x = v / 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); });
    return 0.2126 * s[0] + 0.7152 * s[1] + 0.0722 * s[2];
  };
  const ratio = (a, b) => { const l1 = lum(a), l2 = lum(b); return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05); };
  const original = accountUiState;
  const originalBilling = accountState.billing;
  accountUiState = () => 'member';
  accountState.billing = { ok: true, configured: false, missing: ['EDUGAME_BILLING_PROVIDER', 'PAYOS_CLIENT_ID'], priceVnd: 99000, plan: 'free' };
  rerenderAccountPanel();
  await sleep(180);
  const panel = document.querySelector('[data-account-panel]');
  const btn = panel ? panel.querySelector('[data-account-signout]') : null;
  const style = btn ? getComputedStyle(btn) : null;
  const box = btn ? btn.getBoundingClientRect() : null;
  const proCard = panel ? panel.querySelector('[data-account-pro]') : null;
  // getComputedStyle trả ĐỐI TƯỢNG SỐNG: để dành style.color đọc sau khi đổi theme là đọc
  // ra màu của theme mới (đo thật: hai lượt ra cùng 10.57 khi chưa chốt chuỗi sớm). Chốt
  // chuỗi ngay lúc này.
  const lightFg = style ? style.color : '';
  const lightBg = style ? style.backgroundColor : '';
  // Lượt tối: nút đổi màu bằng đúng thuộc tính trên <html>, không cần dựng lại — đo luôn
  // trên nút đang vẽ (#412 đã lập thông lệ: cặp màu tối phải được đo, không đoán).
  // PHẢI chờ >120ms: nút .btn có transition 0.12s — đọc ngay sau khi đổi thuộc tính là đọc
  // màu đang chuyển giữa hai theme (đo thật: 50ms ra rgb(77,74,99), không phải cặp nào).
  const originalTheme = document.documentElement.dataset.theme || '';
  document.documentElement.dataset.theme = 'dark';
  await sleep(250);
  const darkStyle = btn ? getComputedStyle(btn) : null;
  const darkFg = darkStyle ? darkStyle.color : '';
  const darkBg = darkStyle ? darkStyle.backgroundColor : '';
  document.documentElement.dataset.theme = originalTheme;
  const out = {
    proState: proCard ? proCard.getAttribute('data-account-pro') : 'missing',
    signoutText: btn ? btn.textContent.trim() : '',
    signoutHeight: box ? Math.round(box.height) : 0,
    fontWeight: style ? Number(style.fontWeight) : 0,
    borderWidth: style ? parseFloat(style.borderTopWidth) : 0,
    contrast: lightFg ? ratio(rgb(lightFg), rgb(lightBg)) : 0,
    darkContrast: darkFg ? ratio(rgb(darkFg), rgb(darkBg)) : 0,
    panelText: panel ? panel.textContent : '',
    upgrades: panel ? panel.querySelectorAll('[data-account-upgrade]').length : -1
  };
  accountUiState = original;
  accountState.billing = originalBilling;
  rerenderAccountPanel();
  await sleep(120);
  return out;
})()`;

// #352: the usage log channel, measured where it is reachable without a Google click.
// A guest must get a NAMED refusal over the real IPC channel, not an empty list.
const USAGE_GUEST = String.raw`(async () => {
  const result = await desktop.call('accountUsageHistory', { limit: 5 });
  // The panel is already open at this point in the gate; reading a node must not move it,
  // or the later "closing removes the panel" check measures the probe instead of the app.
  const panel = document.querySelector('[data-account-panel]');
  return {
    ok: Boolean(result && result.ok),
    code: result && result.code,
    rows: Array.isArray(result && result.rows) ? result.rows.length : -1,
    state: panel ? panel.getAttribute('data-account-panel-state') : '',
    usageBlock: Boolean(document.querySelector('[data-account-usage]'))
  };
})()`;

(async () => {
  const cdp = await connect();

  // The gate reads through the façade, so it measures the same path the app uses.
  await cdp.evaluate(String.raw`(async () => {
    window.__accountGateStatus = async () => { try { return await desktop.call('authStatus'); } catch (e) { return null; } };
    window.__accountGateSession = async () => { try { return await desktop.call('authSession'); } catch (e) { return null; } };
    return true;
  })()`);

  const probe = await cdp.evaluate(PROBE);
  const dom = probe.result ? probe.result.value : probe;
  check('the sidebar has an account chip', !dom.missing, dom.missing || 'found');

  const wantState = expectedState(dom.status);
  check('the chip state is the state the app reported', dom.state === wantState,
    'chip=' + dom.state + ' authStatus=' + JSON.stringify(dom.status));

  // Blind mode: the launcher started the app with NO SUPABASE_* in its environment.
  // Passing here is the only proof that the cloud config travelled inside the binary,
  // which is the difference between working on this machine and working on a teacher's.
  if (process.env.EDUGAME_ACCOUNT_BLIND === '1') {
    check('the packaged build knows its cloud config without environment variables',
      Boolean(dom.status) && dom.status.configured === true,
      JSON.stringify(dom.status));
  }

  const wantName = dom.status && dom.status.loggedIn ? (dom.status.email || 'Đã đăng nhập') : 'Khách';
  check('the chip name comes from the account state', dom.name === wantName, dom.name + ' vs ' + wantName);

  // #362: nguoi da dang nhap thi dong thu hai cua chip noi HAN MUC (badge noi goi), khach thi
  // van la cau trang thai. Do dung thu moi trang thai hua, khong doi mot cau da bi bo.
  if (wantState === 'member') {
    const plan = String(dom.plan || '');
    check('the chip says which plan this account is on', /^(Free|Pro)$/u.test(plan), plan || '(rong)');
    check('the chip says how much of the allowance is left',
      /^Còn \d+\/\d+ (lượt|credits)$/u.test(String(dom.role || '')), String(dom.role));
  } else {
    check('the chip explains the state in words', dom.role === ROLE_TEXT[wantState],
      dom.role + ' vs ' + ROLE_TEXT[wantState]);
  }

  check('the avatar keeps its 34px box', Array.isArray(dom.avatarSize) && dom.avatarSize[0] === 34 && dom.avatarSize[1] === 34,
    JSON.stringify(dom.avatarSize));

  // A token in the renderer would be a security regression, and it would also mean the
  // session payload changed shape without anyone noticing.
  const sessionKeys = dom.session && typeof dom.session === 'object' ? Object.keys(dom.session) : [];
  check('the session payload carries no token field',
    sessionKeys.every(key => !/token|secret|key/i.test(key)),
    sessionKeys.length ? sessionKeys.join(',') : '(chưa đăng nhập)');

  const opened = await cdp.evaluate(OPEN_PANEL);
  const panel = opened.result ? opened.result.value : opened;
  check('clicking the chip opens the account panel', Boolean(panel.panel), String(panel.panel));
  check('the panel shows the same state as the chip', panel.panel === dom.state, panel.panel + ' vs ' + dom.state);
  check('the panel is titled "Tài khoản"', /Tài khoản/i.test(panel.heading || ''), panel.heading);
  const usageGuest = await cdp.evaluate(USAGE_GUEST);
  // Two legs, one per state: a guest gets a NAMED refusal, a signed-in teacher gets rows.
  // Measuring only one leg cannot tell "the token is sent" from "the channel always refuses".
  if (dom.state === 'member') {
    check(
      'reading the usage log with a real session returns the rows of this account',
      usageGuest.ok === true && usageGuest.rows >= 0,
      'ok=' + usageGuest.ok + ' rows=' + usageGuest.rows
    );
  } else {
    check(
      'reading the usage log as a guest is refused with a named code',
      usageGuest.ok === false && usageGuest.code === 'not_signed_in' && usageGuest.rows === 0,
      usageGuest.code + ' rows=' + usageGuest.rows
    );
  }
  check(
    dom.state === 'member' ? 'the panel shows the log block for a signed-in teacher' : 'a guest panel shows no usage log',
    dom.state === 'member' ? usageGuest.usageBlock === true : usageGuest.usageBlock === false,
    'state=' + usageGuest.state
  );

  const quotaProbe = await cdp.evaluate(QUOTA_PROBE);
  if (dom.state === 'member') {
    check(
      'the monthly meter comes back from the real gateway with a price',
      quotaProbe.realOk === true && Number.isFinite(quotaProbe.realLimit) && quotaProbe.realLimit > 0,
      'ok=' + quotaProbe.realOk + ' plan=' + quotaProbe.realPlan + ' limit=' + quotaProbe.realLimit
    );
    check(
      'the meter block is drawn in the ready state for a signed-in teacher',
      quotaProbe.realMode === 'ready' && /Còn|Đã hết/u.test(String(quotaProbe.realText)),
      quotaProbe.realMode + ' — ' + quotaProbe.realText
    );
  } else {
    check(
      'reading the monthly meter as a guest is refused with a named code',
      quotaProbe.guestOk === false && quotaProbe.guestCode === 'not_signed_in',
      String(quotaProbe.guestCode)
    );
  }
  check('the meter block draws the reported allowance', quotaProbe.mode === 'ready', String(quotaProbe.mode));
  check('the meter sentence carries the plan and the unit', /Gói Plus/u.test(String(quotaProbe.text)) && /496\/500 credits/u.test(String(quotaProbe.text)), String(quotaProbe.text));
  check('the meter says how much was already spent', /đã dùng 4/u.test(String(quotaProbe.text)), String(quotaProbe.text));

  const signoutProbe = await cdp.evaluate(SIGNOUT_PROBE);
  check('#415 the unconfigured card draws in the built bundle', signoutProbe.proState === 'unconfigured',
    String(signoutProbe.proState));
  check('#415 the card never reads env-var names to the teacher',
    !/EDUGAME_|PAYOS_|VNPAY_|\(thiếu/u.test(String(signoutProbe.panelText)) && /chưa bật thanh toán/u.test(String(signoutProbe.panelText)),
    (String(signoutProbe.panelText).match(/.{0,20}(EDUGAME_|PAYOS_|\(thiếu).{0,30}/u) || ['(sạch)'])[0]);
  check('#415 a machine that cannot sell shows no buy button', signoutProbe.upgrades === 0, 'upgrades=' + signoutProbe.upgrades);
  check('#415 sign-out is drawn as a real button, not bare text',
    signoutProbe.signoutText === 'Đăng xuất' && signoutProbe.fontWeight >= 700 &&
    // Ngưỡng 0.5px chứ không phải 1px: trên màn 150% một viền "1px" được Chromium làm tròn
    // xuống đúng 1 pixel vật lý = 0.667 CSS px — vẫn là viền thật, còn 0 mới là không có.
    signoutProbe.borderWidth >= 0.5 && signoutProbe.signoutHeight >= 30,
    'weight=' + signoutProbe.fontWeight + ' border=' + signoutProbe.borderWidth + ' h=' + signoutProbe.signoutHeight);
  check('#415 sign-out text is readable on its background', signoutProbe.contrast >= 4.5,
    signoutProbe.contrast.toFixed(2) + ':1');
  check('#415 the same holds in dark theme', signoutProbe.darkContrast >= 4.5,
    signoutProbe.darkContrast.toFixed(2) + ':1');
  // #416: cô xoá hai đoạn "yên tâm" khỏi panel; đo nghịch để chúng không tự mọc lại.
  check('#416 the reassurance hints stay deleted from the member panel',
    !/Sổ chỉ ghi|Dữ liệu học tập nằm trên máy|1 lượt thật/u.test(String(signoutProbe.panelText)),
    (String(signoutProbe.panelText).match(/.{0,10}(Sổ chỉ ghi|Dữ liệu học tập).{0,24}/u) || ['(đã xoá)'])[0]);

  check('a guest is offered Google sign-in', dom.state === 'guest' ? panel.signIn === true : panel.signIn !== true,
    'state=' + dom.state + ' signIn=' + panel.signIn);
  check('an unreadable session offers to clear it instead of claiming "guest"',
    dom.state === 'unknown' ? panel.reset === true : panel.reset !== true,
    'state=' + dom.state + ' reset=' + panel.reset);
  check('sign-out appears only for a signed-in teacher', dom.state === 'member' ? panel.signOut === true : panel.signOut !== true,
    'state=' + dom.state + ' signOut=' + panel.signOut);
  check('the panel can be closed', panel.close === true, String(panel.close));

  const closed = await cdp.evaluate(CLOSE_PANEL);
  const closeResult = closed.result ? closed.result.value : closed;
  check('closing the panel removes it', closeResult.closed === true, closeResult.reason || 'closed');

  // A teacher who is not signed in must not be blocked anywhere: the shell is the same
  // shell, and the library page still renders with the chip in place.
  const shell = await cdp.evaluate(String.raw`(async () => {
    const sleep = ms => new Promise(r => setTimeout(r, ms));
    document.querySelector('.nav-item[data-page="library"]').click();
    await sleep(320);
    return {
      page: document.querySelector('.nav-item.active').dataset.page,
      chip: Boolean(document.querySelector('[data-account-chip]')),
      cards: document.querySelectorAll('.lib-item').length,
      fullscreenLock: document.documentElement.hasAttribute('data-setup-fullscreen'),
    };
  })()`);
  const shellState = shell.result ? shell.result.value : shell;
  check('the app stays usable without signing in', shellState.page === 'library' && shellState.chip && shellState.cards > 0,
    JSON.stringify(shellState));

  const failed = results.filter(entry => !entry.ok).length;
  console.log('');
  console.log(failed === 0
    ? 'ui-account-check: ' + results.length + '/' + results.length + ' passed'
    : failed + ' check(s) failed');
  process.exit(failed === 0 ? 0 : 1);
})().catch(error => {
  console.error(error);
  process.exit(1);
});
