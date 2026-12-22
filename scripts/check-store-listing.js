#!/usr/bin/env node
/**
 * #485 — kiểm văn bản Store listing (docs/store/STORE_LISTING.md) theo giới hạn của Partner Center.
 *
 * Vì sao có: Store cắt ô dài quá ngưỡng khi dán, và một mô tả quá dài bị cắt giữa câu là lỗi thật.
 * Giới hạn: mô tả ngắn ≤ 270; mô tả ≤ 10.000; tính năng ≤ 20 mục, mỗi mục ≤ 200 ký tự;
 * "có gì mới" ≤ 1.500; từ khoá ≤ 7, mỗi từ ≤ 30 ký tự. Cả hai ngôn ngữ (vi + en).
 */
const fs = require('fs');
const path = require('path');

const FILE = path.join(__dirname, '..', 'docs', 'store', 'STORE_LISTING.md');
const src = fs.readFileSync(FILE, 'utf8');
const blocks = src.split('\n### ').slice(1);
let failures = 0;
function check(label, ok, detail) {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}  — ${detail}`);
  if (!ok) failures += 1;
}
let seenShort = 0, seenDesc = 0, seenFeat = 0, seenNew = 0, seenKw = 0;

for (const b of blocks) {
  const title = b.split('\n')[0].trim();
  const lines = b.split('\n').slice(1).map(l => l.trim()).filter(Boolean);
  if (/^(Mô tả ngắn|Short description)/.test(title)) {
    seenShort += 1;
    check(`${title}`, lines[0].length <= 270, `${lines[0].length} ký tự (≤270)`);
  }
  if (/^(Mô tả \(|Description \()/.test(title)) {
    seenDesc += 1;
    const body = lines.join('\n');
    check(`${title}`, body.length <= 10000, `${body.length} ký tự (≤10000)`);
  }
  if (/^(Tính năng|Product features)/.test(title)) {
    seenFeat += 1;
    const items = lines.filter(l => /^\d+\. /.test(l)).map(l => l.replace(/^\d+\. /, ''));
    const longest = Math.max(...items.map(i => i.length));
    check(`${title}`, items.length <= 20 && longest <= 200, `${items.length} mục (≤20), dài nhất ${longest} (≤200)`);
  }
  if (/^(Có gì mới|What's new)/.test(title)) {
    seenNew += 1;
    const body = lines.join('\n');
    check(`${title}`, body.length <= 1500, `${body.length} ký tự (≤1500)`);
  }
  if (/^(Từ khoá|Keywords)/.test(title)) {
    seenKw += 1;
    const kw = lines[0].split(',').map(k => k.trim()).filter(Boolean);
    const longest = Math.max(...kw.map(k => k.length));
    check(`${title}`, kw.length <= 7 && longest <= 30, `${kw.length} từ (≤7), dài nhất ${longest} (≤30)`);
  }
}
check('có đủ 5 ô × 2 ngôn ngữ', seenShort === 2 && seenDesc === 2 && seenFeat === 2 && seenNew === 2 && seenKw === 2,
  `${seenShort}/${seenDesc}/${seenFeat}/${seenNew}/${seenKw}`);
console.log(`\n${failures === 0 ? 'OK' : 'FAIL'} — ${blocks.length ? failures === 0 ? 'mọi ô trong ngưỡng' : failures + ' ô quá ngưỡng' : 'không đọc được tệp'}`);
process.exit(failures === 0 ? 0 : 1);
