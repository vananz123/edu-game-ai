/**
 * #412 — ẩn/hiện khối "Tài liệu của tôi" trên trang Giáo án.
 *
 * Bốn câu không được phép sai:
 *   - mặc định là HIỆN: mở app mà danh sách tệp nguồn biến mất thì trông như mất dữ liệu;
 *   - một giá trị rác trong localStorage cũng phải cho ra "hiện", không phải một cột trống;
 *   - ẩn rồi thì phải có ĐƯỜNG HIỆN LẠI (nút trong phần đầu khung chat, không nằm trong cột đã ẩn);
 *   - lựa chọn phải được NHỚ, và nhớ được cả khi localStorage bị chặn.
 *
 * Đo trên tệp ĐÃ BIÊN DỊCH (classic script), với một DOM giả tối thiểu — cùng cách
 * tests/unit/sidebar-toggle.test.ts đo renderer/features/sidebar-toggle.js.
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const DIST = path.join(__dirname, '..', '..', '..', 'dist', 'src');
const KEY = 'edugame.lessonDocs';

function makeButton(attrs) {
  const node = {
    attrs: { ...attrs },
    hidden: false,
    getAttribute: (name) => (name in node.attrs ? node.attrs[name] : null),
    setAttribute: (name, value) => {
      node.attrs[name] = String(value);
    },
    closest(selector) {
      return selector.split(',').some((one) => one.trim().replace(/[[\]]/gu, '') in node.attrs) ? node : null;
    },
  };
  return node;
}

function makeDom(stored) {
  const store = new Map();
  if (stored !== undefined) store.set(KEY, stored);
  const localStorage = {
    getItem: (name) => (store.has(name) ? store.get(name) : null),
    setItem: (name, value) => store.set(name, String(value)),
  };
  const hide = makeButton({ 'data-lesson-docs-hide': '' });
  const reveal = makeButton({ 'data-lesson-docs-show': '', hidden: true });
  const handlers = {};
  const document = {
    documentElement: {
      attrs: {},
      getAttribute(name) {
        return name in this.attrs ? this.attrs[name] : null;
      },
      setAttribute(name, value) {
        this.attrs[name] = String(value);
      },
    },
    querySelectorAll(selector) {
      if (selector.includes('data-lesson-docs-hide')) return [hide];
      if (selector.includes('data-lesson-docs-show')) return [reveal];
      return [];
    },
    addEventListener(type, handler) {
      handlers[type] = handler;
    },
  };
  return { document, localStorage, store, hide, reveal, handlers };
}

function load(stored, options: { brokenStorage?: boolean } = {}) {
  const file = path.join(DIST, 'renderer', 'features', 'lesson-plans-docs.js');
  assert.ok(fs.existsSync(file), 'renderer/features/lesson-plans-docs.js must exist — run npm run build');
  const dom = makeDom(stored);
  const context = vm.createContext({
    console,
    document: dom.document,
    localStorage: options.brokenStorage
      ? {
          getItem() {
            throw new Error('blocked');
          },
          setItem() {
            throw new Error('blocked');
          },
        }
      : dom.localStorage,
  });
  vm.runInContext(fs.readFileSync(file, 'utf8'), context, { filename: file });
  const run = (code) => vm.runInContext(code, context);
  return { dom, run, context };
}

function click(dom, node) {
  dom.handlers.click({ target: node, preventDefault() {} });
}

const state = (dom) => dom.document.documentElement.getAttribute('data-lesson-docs');

// 1. Mặc định là HIỆN.
{
  const { dom, run } = load(undefined);
  run('initLessonDocsToggle()');
  assert.equal(state(dom), 'shown', 'chưa có lựa chọn nào thì khối tài liệu phải hiện');
  assert.equal(dom.hide.getAttribute('aria-expanded'), 'true');
  assert.equal(dom.reveal.hidden, true, 'khối đang hiện thì không được mời "hiện" nó');
}

// 2. Đã ẩn từ lần trước ⇒ mở app ra là ẩn, không nhá ra.
{
  const { dom, run } = load('hidden');
  run('initLessonDocsToggle()');
  assert.equal(state(dom), 'hidden');
  assert.equal(dom.hide.getAttribute('aria-expanded'), 'false');
  assert.equal(dom.reveal.hidden, false, 'đang ẩn thì phải có đường hiện lại');
}

// 3. Giá trị rác ⇒ hiện (không bao giờ một cột trống).
for (const junk of ['yes', '0', '', 'null', 'undefined', 'HIDDEN', 'false']) {
  const { dom, run } = load(junk);
  run('initLessonDocsToggle()');
  assert.equal(state(dom), 'shown', `giá trị lạ ${JSON.stringify(junk)} phải cho ra "hiện"`);
}

// 4. Công tắc: đảo được hai chiều và NHỚ.
{
  const { dom, run } = load(undefined);
  run('initLessonDocsToggle()');
  run('toggleLessonDocs()');
  assert.equal(state(dom), 'hidden');
  assert.equal(dom.store.get(KEY), 'hidden', 'phải ghi lựa chọn xuống localStorage');
  assert.equal(dom.reveal.hidden, false);
  run('toggleLessonDocs()');
  assert.equal(state(dom), 'shown');
  assert.equal(dom.store.get(KEY), 'shown');
  assert.equal(dom.reveal.hidden, true);
}

// 5. Bấm nút THẬT (nút ẩn, rồi nút hiện) — không chỉ gọi hàm.
{
  const { dom, run } = load(undefined);
  run('initLessonDocsToggle()');
  click(dom, dom.hide);
  assert.equal(state(dom), 'hidden', 'bấm nút ẩn phải ẩn');
  click(dom, dom.reveal);
  assert.equal(state(dom), 'shown', 'bấm nút hiện phải hiện lại');
  // Bấm vào chỗ khác không được đổi gì.
  click(dom, { closest: () => null });
  assert.equal(state(dom), 'shown', 'một cú bấm lạc không được ẩn khối tài liệu');
}

// 6. localStorage bị chặn (chế độ riêng tư): vẫn đổi được trong phiên này.
{
  const { dom, run } = load(undefined, { brokenStorage: true });
  run('initLessonDocsToggle()');
  assert.equal(state(dom), 'shown', 'không đọc được thì mặc định hiện, không ném lỗi');
  run('toggleLessonDocs()');
  assert.equal(state(dom), 'hidden', 'vẫn phải ẩn được dù không ghi nhớ được');
}

console.log('lesson-docs-toggle: 6 nhóm khẳng định đã qua');

export {};
