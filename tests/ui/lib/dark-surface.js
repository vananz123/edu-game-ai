// #383 — bộ đo dùng chung cho theme tối: nền sáng + tương phản chữ.
//
// Vì sao phải TÍNH ALPHA: rất nhiều nền của app là `rgba(255,255,255,0.06)` (chip, pill trên
// thẻ). Đo thẳng `backgroundColor` thì một lớp 6% trắng trên nền tối bị tính là "nền sáng
// rgb(255,255,255)" — lần đo đầu tiên vì thế báo 31 chỗ sai ở "Dự án của tôi" trong khi thật ra
// chỉ có đúng một lỗi. Ở đây nền được trộn từ `<body>` xuống, bỏ qua phần tử không vẽ nền.
// `var auditDarkSurfaces = function` (không phải khai báo hàm trần): chuỗi này được nối với
// một lời gọi ở CUỐI, và một function-declaration trong cùng biểu thức không tạo binding cho
// lời gọi đó (đo được: "auditDarkSurfaces is not defined").
const AUDIT_SOURCE = String.raw`var auditDarkSurfaces = function (rootSelector) {
  const parse = (color) => {
    const m = String(color).match(/rgba?\(([^)]+)\)/);
    if (!m) return null;
    const p = m[1].split(',').map((v) => parseFloat(v));
    return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 };
  };
  const rel = (c) => {
    const f = (v) => { const x = v / 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); };
    return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b);
  };
  const over = (top, bottom) => ({
    r: top.r * top.a + bottom.r * (1 - top.a),
    g: top.g * top.a + bottom.g * (1 - top.a),
    b: top.b * top.a + bottom.b * (1 - top.a),
    a: 1,
  });
  const effectiveBg = (el) => {
    const chain = [];
    for (let node = el; node; node = node.parentElement) chain.push(node);
    let acc = { r: 255, g: 255, b: 255, a: 1 };
    for (let i = chain.length - 1; i >= 0; i--) {
      const cs = getComputedStyle(chain[i]);
      if (cs.backgroundImage && cs.backgroundImage !== 'none') return null;
      const c = parse(cs.backgroundColor);
      if (!c || c.a === 0) continue;
      acc = over(c, acc);
    }
    return acc;
  };
  const sig = (el) => {
    const cls = String(el.className || '').trim();
    return el.tagName.toLowerCase() + (cls ? '.' + cls.split(/\s+/).slice(0, 3).join('.') : '');
  };
  const roots = [...document.querySelectorAll(rootSelector || '#pageContent, .sidebar, #modalRoot > *')];
  const seen = new Set();
  const light = [];
  const low = [];
  for (const root of roots) {
    for (const el of [root, ...root.querySelectorAll('*')]) {
      if (seen.has(el)) continue;
      seen.add(el);
      const r = el.getBoundingClientRect();
      if (r.width < 10 || r.height < 10 || r.width * r.height < 800) continue;
      const cs = getComputedStyle(el);
      if (cs.visibility === 'hidden' || cs.display === 'none' || parseFloat(cs.opacity) < 0.1) continue;
      /* #181/#387: cây cấu trúc giáo án (.wizard-tree) là tấm sáng ĐÃ CHẤP NHẬN: lật nền nó
         sẽ ra một mảng loang lổ giữa badge/warning/text của cùng khối, nên quyết định #181 là giữ
         tấm và ghim lại ba biến nó dùng. Nó chỉ lọt vào phép đo này sau khi cổng đi được tới bước
         wizard đã phân tích xong — trước đó bước bị khoá nên bề mặt chưa từng được đo. Bỏ qua
         ĐÚNG họ phần tử đó, và vẫn đo tương phản chữ bên trong như mọi chỗ khác. */
      if (el.closest('.wizard-tree') || /(^|\s)wizard-tree/u.test(String(el.className || ''))) continue;
      const bg = effectiveBg(el);
      if (!bg) continue;
      const bl = rel(bg);
      if (bl > 0.35) {
        light.push({
          sig: sig(el), lum: Number(bl.toFixed(2)), area: Math.round(r.width * r.height),
          rgb: 'rgb(' + Math.round(bg.r) + ',' + Math.round(bg.g) + ',' + Math.round(bg.b) + ')',
        });
      }
      const hasText = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim().length > 1);
      if (!hasText) continue;
      const fg = parse(cs.color);
      if (!fg) continue;
      const fl = rel(over(fg, bg));
      const ratio = (Math.max(fl, bl) + 0.05) / (Math.min(fl, bl) + 0.05);
      if (ratio < 4.5) low.push({ sig: sig(el), ratio: Number(ratio.toFixed(2)), text: el.textContent.trim().slice(0, 32), rgb: 'rgb(' + Math.round(bg.r) + ',' + Math.round(bg.g) + ',' + Math.round(bg.b) + ')' });
    }
  }
  light.sort((a, b) => b.area - a.area);
  low.sort((a, b) => a.ratio - b.ratio);
  return { light: light.slice(0, 40), low: low.slice(0, 30) };
};`;

/** Mã nguồn để `evaluate` trong webview: gọi `auditDarkSurfaces(selector)`. */
function auditExpression(selector) {
  return `${AUDIT_SOURCE}\nauditDarkSurfaces(${JSON.stringify(selector || '#pageContent, .sidebar, #modalRoot > *')})`;
}

module.exports = { auditExpression, AUDIT_SOURCE };
