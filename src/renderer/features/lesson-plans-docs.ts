// @ts-nocheck -- renderer chrome; `document`/`localStorage` are the browser's, as in
// every other file under src/renderer.
//
// #412 — ẩn/hiện khối "Tài liệu của tôi" trên trang Giáo án.
//
// Danh sách tệp nguồn hữu ích khi giáo viên cần mở lại một giáo án cũ, nhưng khi họ đang hỏi AI trong khung
// chat bên trái (hoặc đứng trước lớp với một bài đã mở) nó chỉ chiếm nửa phải màn hình và đẩy khung chat
// xuống. Luật ở đây y như #368 (thanh bên) và #407 (cột "Dự án đang làm"): trạng thái nằm ở
// `document.documentElement.dataset.lessonDocs` (`shown` | `hidden`) chứ không phải một class trên
// `<section>` — CSS quyết định hình dạng, JS chỉ nói ý định, và một lần `render()` không thể vô tình làm
// khối hiện lại. Vì sao localStorage chứ không phải `settings.preferences`: đây là lựa chọn của MÀN HÌNH
// này (máy chiếu hẹp thì ẩn, máy để bàn thì hiện) và phải sống cả khi không có mạng.
const LESSON_DOCS_PREF_KEY = 'edugame.lessonDocs';
const LESSON_DOCS_STATES = ['shown', 'hidden'];

/** Trạng thái đang lưu. Giá trị lạ (hoặc localStorage bị chặn) ⇒ `shown`. */
function lessonDocsPrefRead() {
  try {
    const raw = String(localStorage.getItem(LESSON_DOCS_PREF_KEY) || '');
    return LESSON_DOCS_STATES.indexOf(raw) >= 0 ? raw : 'shown';
  } catch {
    return 'shown';
  }
}

/** Một chỗ duy nhất quyết định "ẩn" nghĩa là gì — CSS chỉ đọc `data-lesson-docs`. */
function lessonDocsIsHidden() {
  return document.documentElement.getAttribute('data-lesson-docs') === 'hidden';
}

/**
 * Vẽ trạng thái ra DOM: `data-lesson-docs`, nút ẩn (aria-expanded), và nút hiện (`hidden`).
 * Không đụng localStorage — nhờ vậy áp trạng thái đã lưu mà không ghi lại nó.
 */
function applyLessonDocsState(state) {
  const hidden = state === 'hidden';
  document.documentElement.setAttribute('data-lesson-docs', hidden ? 'hidden' : 'shown');
  const hides = document.querySelectorAll('[data-lesson-docs-hide]');
  for (let index = 0; index < hides.length; index += 1) {
    hides[index].setAttribute('aria-expanded', hidden ? 'false' : 'true');
  }
  // Nút "hiện" chỉ có nghĩa khi khối đang ẩn: một nút nói "hiện" trong lúc danh sách đang hiện là câu vô
  // nghĩa. CSS cũng ẩn nó lúc `shown`, để một lần `render()` quên đặt `hidden` vẫn không làm nó hiện ra.
  const reveals = document.querySelectorAll('[data-lesson-docs-show]');
  for (let index = 0; index < reveals.length; index += 1) {
    reveals[index].hidden = !hidden;
  }
  return hidden;
}

/** Đặt trạng thái + nhớ nó. */
function setLessonDocsHidden(hidden) {
  const state = hidden ? 'hidden' : 'shown';
  applyLessonDocsState(state);
  try {
    localStorage.setItem(LESSON_DOCS_PREF_KEY, state);
  } catch {
    /* chế độ riêng tư: vẫn đổi được trong phiên này */
  }
  return state;
}

/** Đảo trạng thái hiện tại rồi trả về trạng thái MỚI. */
function toggleLessonDocs() {
  return setLessonDocsHidden(!lessonDocsIsHidden());
}

/** Nạp lại lựa chọn đã lưu. Gọi một lần lúc khởi động, TRƯỚC lần vẽ đầu tiên. */
function initLessonDocsToggle() {
  applyLessonDocsState(lessonDocsPrefRead());
  document.addEventListener('click', (event) => {
    const target = event.target && event.target.closest
      ? event.target.closest('[data-lesson-docs-hide],[data-lesson-docs-show]')
      : null;
    if (!target) return;
    event.preventDefault();
    toggleLessonDocs();
    // Phần đầu trang do `render()` dựng: vẽ lại để nút "hiện" và số tệp khớp trạng thái vừa đổi.
    if (typeof render === 'function') render();
  });
}
