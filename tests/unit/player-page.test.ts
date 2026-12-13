/**
 * #429 — `player.html` (trang của TIẾN TRÌNH PLAYER) phải là TẬP CON của `index.html`.
 *
 * Vì sao có test này: cửa sổ chơi được dựng bằng cách nạp lại chính sân chơi của sản phẩm
 * (`playGame`, `features/games/**`, `results.ts`) — xem `DECISIONS #424`. Cách đó chỉ an toàn nếu:
 *   - danh sách script là TẬP CON của `index.html` và giữ NGUYÊN THỨ TỰ (mọi script renderer chia nhau một
 *     phạm vi toàn cục, nên thứ tự nạp là một phần của hợp đồng);
 *   - KHÔNG có script nào của giao diện quản lý: một trang chơi mang theo `pages/settings` hay
 *     `features/account` là mở lại đúng những đường mà tiến trình chơi phải không có;
 *   - lớp chặn `player-shim.js` nạp TRƯỚC và `player-app.js` nạp CUỐI;
 *   - không có `<script>` nội tuyến (CSP `script-src 'self'` chặn nó, và một script bị chặn là một trang
 *     trắng không ai đo được).
 *
 * Đọc từ `src/` (nguồn), không từ `dist/`: đây là test cấu trúc, chạy được trước cả khi build.
 */
// Toàn bộ nằm trong một IIFE: `tsconfig` biên dịch test không theo module, nên tên toàn cục sẽ đụng
// các suite khác (mọi test dùng `path`, `passed`…).
(function playerPage() {
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const SRC = path.join(__dirname, '..', '..', '..', 'src');

function scriptList(html) {
  return [...html.matchAll(/<script[^>]*src="([^"]+)"/g)].map((match) => match[1]);
}

const indexHtml = fs.readFileSync(path.join(SRC, 'index.html'), 'utf8');
const playerHtml = fs.readFileSync(path.join(SRC, 'player.html'), 'utf8');
const indexScripts = scriptList(indexHtml);
const playerScripts = scriptList(playerHtml);

let passed = 0;
function test(name, fn) {
  try {
    fn();
    passed += 1;
  } catch (error) {
    console.error('not ok -', name);
    throw error;
  }
}

// Những thứ một trang CHƠI không được mang theo. Danh sách này là hợp đồng của S1: tiến trình chơi không có
// thư viện, không editor, không wizard, không cài đặt, không tài khoản, không vỏ.
const FORBIDDEN_PREFIXES = ['renderer/pages/', 'renderer/features/wizard/', 'renderer/features/editor/'];
const FORBIDDEN_EXACT = new Set([
  'renderer/core/controller.js',
  'renderer/core/bootstrap.js',
  'renderer/core/render.js',
  'renderer/features/account.js',
  'renderer/features/settings.js',
  'renderer/features/ai-status.js',
  'renderer/features/cloud-generation.js',
  'renderer/features/setup-wizard.js',
  'renderer/setup-wizard-model.js',
  'renderer/features/about-panel.js',
  'renderer/features/page-trail.js',
  'renderer/features/sidebar-toggle.js',
  'renderer/features/sidebar-shortcuts.js',
]);

test('player.html nạp ít nhất sân chơi + lớp chặn + điểm vào', () => {
  assert.ok(playerScripts.length > 10, `quá ít script (${playerScripts.length}) — trang chơi không thể chạy`);
  assert.equal(playerScripts[0], 'renderer/player/player-shim.js', 'player-shim phải nạp TRƯỚC mọi script khác');
  assert.equal(playerScripts[playerScripts.length - 1], 'renderer/player/player-app.js', 'player-app phải nạp CUỐI');
});

test('mỗi script của player.html đều có trong index.html (tập con, không script lạ)', () => {
  const indexSet = new Set(indexScripts);
  const stray = playerScripts.filter(
    (src) => !indexSet.has(src) && !src.startsWith('renderer/player/')
  );
  assert.deepEqual(stray, [], 'script không có trong index.html: ' + stray.join(', '));
});

test('thứ tự nạp của player.html giữ nguyên thứ tự trong index.html', () => {
  const positions = playerScripts
    .filter((src) => indexScripts.includes(src))
    .map((src) => indexScripts.indexOf(src));
  for (let i = 1; i < positions.length; i += 1) {
    assert.ok(
      positions[i] > positions[i - 1],
      `script thứ ${i} (${playerScripts[i]}) đứng trước script trước nó trong index.html — thứ tự nạp là hợp đồng`
    );
  }
});

test('player.html KHÔNG mang giao diện quản lý (trang, wizard, editor, cài đặt, tài khoản, vỏ)', () => {
  const bad = playerScripts.filter(
    (src) => FORBIDDEN_PREFIXES.some((prefix) => src.startsWith(prefix)) || FORBIDDEN_EXACT.has(src)
  );
  assert.deepEqual(bad, [], 'player.html còn nạp: ' + bad.join(', '));
});

test('player.html có đúng hai gốc DOM mà sân chơi cần, và không có <script> nội tuyến', () => {
  assert.ok(/id="modalRoot"/.test(playerHtml), 'thiếu #modalRoot — sân chơi dựng modal vào đó');
  assert.ok(/id="toastRoot"/.test(playerHtml), 'thiếu #toastRoot — toast của sân chơi cần một gốc');
  assert.ok(!/<script(?![^>]*\bsrc=)[^>]*>/.test(playerHtml), 'có <script> nội tuyến: CSP script-src self sẽ chặn');
});

test('player.html không trỏ tới tài nguyên ngoài gói (không CDN, không http)', () => {
  const external = [...playerHtml.matchAll(/(?:src|href)="(https?:)?\/\/[^"]+"/g)].map((m) => m[0]);
  assert.deepEqual(external, [], 'tài nguyên ngoài gói: ' + external.join(', '));
});

console.log(`player-page: ${passed}/6 khẳng định đã qua (${playerScripts.length} script trong player.html, ${indexScripts.length} trong index.html)`);
})();
