#!/usr/bin/env node
/**
 * build-msix.js — đóng gói EduGame Studio thành .msix để đưa lên Microsoft Store (#471).
 *
 * Vì sao phải tự làm: Tauri 2 chỉ sinh NSIS (.exe) và WiX MSI (.msi), KHÔNG có đích MSIX.
 * Cách làm ở đây là "packagedClassicApp": lấy đúng exe release đã dựng, thêm manifest + logo +
 * DLL VC runtime, rồi gọi `makeappx.exe` của Windows SDK.
 *
 *   node scripts/build-msix.js \
 *     --identity "TenNhaPhatHanh.EduGameStudio" \
 *     --publisher "CN=00000000-0000-0000-0000-000000000000" \
 *     --publisher-name "EduGame Studio" \
 *     --display-name "EduGame Studio"
 *
 * Ba giá trị đầu PHẢI chép từ Partner Center (Product management → Product identity); gói không
 * khớp thì Store từ chối. Không truyền thì script dùng giá trị mẫu trong `DEFAULTS` và in cảnh
 * báo — gói ấy chỉ để thử cục bộ, KHÔNG nộp được.
 *
 * Ký số: gói nộp Store KHÔNG cần ký (Store ký lại). Muốn cài thử trên máy thì mới cần
 * `--sign` kèm chứng chỉ tin cậy — xem docs/MSIX_STORE.md.
 */
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const args = process.argv.slice(2);
const flag = (name, fallback) => {
  const index = args.indexOf(name);
  return index >= 0 && args[index + 1] ? args[index + 1] : fallback;
};

// Giá trị mẫu — thay bằng Product identity của Partner Center trước khi nộp.
const DEFAULTS = {
  identity: 'EduGameStudio.EduGameStudio',
  publisher: 'CN=EduGameStudio',
  'publisher-name': 'EduGame Studio',
  'display-name': 'EduGame Studio',
};

const identity = flag('--identity', DEFAULTS.identity);
const publisher = flag('--publisher', DEFAULTS.publisher);
const publisherName = flag('--publisher-name', DEFAULTS['publisher-name']);
const displayName = flag('--display-name', DEFAULTS['display-name']);
const signPfx = flag('--sign', '');
const signPassword = flag('--sign-password', '');
const exeName = 'EduGameStudio.exe';

const isPlaceholder = identity === DEFAULTS.identity || publisher === DEFAULTS.publisher;

// ---------- phiên bản: MSIX bắt buộc 4 phần số (a.b.c.d) ----------
const conf = JSON.parse(fs.readFileSync(path.join(root, 'src-tauri', 'tauri.conf.json'), 'utf8'));
const semver = String(flag('--version', conf.version)).replace(/^v/, '').split(/[-+]/)[0];
const parts = semver.split('.').filter(p => /^\d+$/.test(p)).map(Number);
while (parts.length < 4) parts.push(0);
const version4 = parts.slice(0, 4).join('.');
const versionLabel = flag('--version', conf.version); // tên tệp dùng số hiệu gốc (0.5.12)

// ---------- đường dẫn ----------
const releaseExe = path.join(root, 'src-tauri', 'target', 'release', 'edugame-studio-tauri.exe');
const vcDir = path.join(root, 'vendor', 'vc-runtime');
const iconsDir = path.join(root, 'src-tauri', 'icons');
const manifestTemplate = path.join(root, 'src-tauri', 'msix', 'AppxManifest.xml');
const stage = path.join(root, 'src-tauri', 'target', 'msix-stage');
const outDir = path.join(root, 'src-tauri', 'target', 'release', 'bundle', 'msix');
const outFile = path.join(outDir, `EduGame-Studio-${versionLabel}-x64.msix`);

// ---------- makeappx.exe: tìm trong Windows SDK (bản mới nhất trước) ----------
function findMakeAppx() {
  const fromEnv = process.env.MSIX_MAKEAPPX;
  if (fromEnv && fs.existsSync(fromEnv)) return fromEnv;
  const kits = path.join(process.env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)', 'Windows Kits', '10', 'bin');
  if (fs.existsSync(kits)) {
    const versions = fs.readdirSync(kits)
      .filter(name => /^10\.0\.\d+\.\d+$/.test(name))
      .sort((a, b) => b.localeCompare(a, undefined, { numeric: true }));
    for (const version of versions) {
      const candidate = path.join(kits, version, 'x64', 'makeappx.exe');
      if (fs.existsSync(candidate)) return candidate;
    }
  }
  return null;
}

const makeappx = findMakeAppx();
if (!makeappx) {
  console.error('KHÔNG tìm thấy makeappx.exe. Cần Windows SDK (hoặc đặt MSIX_MAKEAPPX).');
  process.exit(3);
}
if (!fs.existsSync(releaseExe)) {
  console.error(`KHÔNG thấy exe release: ${releaseExe}\nChạy trước: cargo tauri build --no-bundle`);
  process.exit(3);
}

// ---------- dàn cảnh thư mục gói ----------
fs.rmSync(stage, { recursive: true, force: true });
fs.mkdirSync(path.join(stage, 'Assets'), { recursive: true });
fs.mkdirSync(path.join(stage, 'vc-runtime'), { recursive: true });
fs.mkdirSync(outDir, { recursive: true });

fs.copyFileSync(releaseExe, path.join(stage, exeName));
for (const dll of ['msvcp140.dll', 'vcruntime140.dll', 'vcruntime140_1.dll']) {
  const src = path.join(vcDir, dll);
  if (!fs.existsSync(src)) {
    console.error(`Thiếu DLL VC runtime: ${src}`);
    process.exit(3);
  }
  fs.copyFileSync(src, path.join(stage, 'vc-runtime', dll));
}
for (const logo of ['StoreLogo.png', 'Square44x44Logo.png', 'Square150x150Logo.png', 'Square310x310Logo.png', 'Wide310x150Logo.png']) {
  fs.copyFileSync(path.join(iconsDir, logo), path.join(stage, 'Assets', logo));
}

// ---------- manifest ----------
const manifest = fs.readFileSync(manifestTemplate, 'utf8')
  .replaceAll('__IDENTITY_NAME__', identity)
  .replaceAll('__PUBLISHER__', publisher)
  .replaceAll('__PUBLISHER_DISPLAY_NAME__', publisherName)
  .replaceAll('__DISPLAY_NAME__', displayName)
  .replaceAll('__EXECUTABLE__', exeName)
  .replaceAll('__VERSION4__', version4)
  .replaceAll('__DESCRIPTION__', 'Tạo trò chơi học tập từ giáo án cho giáo viên');
if (/__[A-Z0-9_]+__/.test(manifest)) {
  console.error('Manifest còn chỗ trống chưa thay: ' + manifest.match(/__[A-Z0-9_]+__/g).join(', '));
  process.exit(3);
}
fs.writeFileSync(path.join(stage, 'AppxManifest.xml'), manifest, 'utf8');

// ---------- đóng gói ----------
console.log(`makeappx: ${makeappx}`);
console.log(`gói: ${identity} · ${publisher} · ${version4}`);
if (isPlaceholder) {
  console.log('CẢNH BÁO: đang dùng identity/publisher MẪU — gói này KHÔNG nộp Store được.');
  console.log('         Lấy giá trị thật ở Partner Center → Product management → Product identity.');
}
execFileSync(makeappx, ['pack', '/d', stage, '/p', outFile, '/o'], { stdio: 'inherit' });

const bytes = fs.statSync(outFile).size;
console.log(`\nĐã tạo: ${outFile}`);
console.log(`Kích thước: ${(bytes / 1024 / 1024).toFixed(2)} MiB (${bytes} B)`);

// ---------- ký (tuỳ chọn; Store không cần) ----------
if (signPfx) {
  const signtool = path.join(path.dirname(makeappx), 'signtool.exe');
  if (!fs.existsSync(signtool)) {
    console.error('Không thấy signtool.exe cạnh makeappx.exe');
    process.exit(3);
  }
  const signArgs = ['sign', '/fd', 'SHA256', '/f', signPfx];
  if (signPassword) signArgs.push('/p', signPassword);
  signArgs.push(outFile);
  execFileSync(signtool, signArgs, { stdio: 'inherit' });
  console.log('Đã ký bằng', signPfx);
} else {
  console.log('Chưa ký — đúng cho bản nộp Store (Store ký lại). Muốn cài thử trên máy: --sign <tệp.pfx>');
}
