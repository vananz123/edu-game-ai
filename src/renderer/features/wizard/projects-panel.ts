// @ts-nocheck -- renderer chrome; `document`/`localStorage` are the browser's, as in
// every other file under src/renderer.
//
// #407 — ẩn/hiện cột "Dự án đang làm" của màn tạo trò chơi.
//
// Cột này hữu ích khi mở lại bản nháp cũ, nhưng khi giáo viên đang soạn một bài mới (nhất là trên máy chiếu
// 1366×768) nó chỉ chiếm 270–350px bên phải và đẩy form cấu hình xuống. Luật ở đây giống #368 (thanh bên):
// trạng thái nằm ở `document.documentElement.dataset.wizardProjects` (`shown` | `hidden`) chứ không phải một
// class trên `<aside>` — CSS quyết định hình dạng, JS chỉ nói ý định, và một lần `render()` không thể vô tình
// làm cột hiện lại. Vì sao localStorage chứ không phải `settings.preferences`: đây là lựa chọn của MÀN HÌNH
// này (máy chiếu hẹp thì ẩn, máy để bàn thì hiện) và phải sống cả khi không có mạng.
const WIZARD_PROJECTS_PREF_KEY = 'edugame.wizard.projects';
const WIZARD_PROJECTS_STATES = ['shown', 'hidden'];

/** Trạng thái đang lưu. Giá trị lạ (hoặc localStorage bị chặn) ⇒ `shown`. */
function wizardProjectsPrefRead() {
  try {
    const raw = String(localStorage.getItem(WIZARD_PROJECTS_PREF_KEY) || '');
    return WIZARD_PROJECTS_STATES.indexOf(raw) >= 0 ? raw : 'shown';
  } catch {
    return 'shown';
  }
}

/** Một chỗ duy nhất quyết định "ẩn" nghĩa là gì — CSS chỉ đọc `data-wizard-projects`. */
function wizardProjectsIsHidden() {
  return document.documentElement.getAttribute('data-wizard-projects') === 'hidden';
}

/**
 * Vẽ trạng thái ra DOM: `data-wizard-projects`, nút ẩn (aria-expanded), và nút hiện (`hidden`).
 * Không đụng localStorage — nhờ vậy áp trạng thái đã lưu mà không ghi lại nó.
 */
function applyWizardProjectsState(state) {
  const hidden = state === 'hidden';
  document.documentElement.setAttribute('data-wizard-projects', hidden ? 'hidden' : 'shown');
  const toggles = document.querySelectorAll('[data-wizard-projects-toggle]');
  for (let index = 0; index < toggles.length; index += 1) {
    toggles[index].setAttribute('aria-expanded', hidden ? 'false' : 'true');
  }
  // Nút "hiện" chỉ có nghĩa khi cột đang ẩn: một nút nói "hiện" trong lúc cột đang hiện là câu vô nghĩa.
  const reveals = document.querySelectorAll('[data-wizard-projects-show]');
  for (let index = 0; index < reveals.length; index += 1) {
    reveals[index].hidden = !hidden;
  }
  return hidden;
}

/** Đặt trạng thái + nhớ nó. */
function setWizardProjectsHidden(hidden) {
  const state = hidden ? 'hidden' : 'shown';
  applyWizardProjectsState(state);
  try {
    localStorage.setItem(WIZARD_PROJECTS_PREF_KEY, state);
  } catch {
    /* chế độ riêng tư: vẫn đổi được trong phiên này */
  }
  return state;
}

/** Đảo trạng thái hiện tại rồi trả về trạng thái MỚI. */
function toggleWizardProjects() {
  return setWizardProjectsHidden(!wizardProjectsIsHidden());
}

/** Nạp lại lựa chọn đã lưu. Gọi một lần lúc khởi động, TRƯỚC lần vẽ đầu tiên. */
function initWizardProjectsToggle() {
  applyWizardProjectsState(wizardProjectsPrefRead());
  document.addEventListener('click', (event) => {
    const target = event.target && event.target.closest
      ? event.target.closest('[data-wizard-projects-toggle],[data-wizard-projects-show]')
      : null;
    if (!target) return;
    event.preventDefault();
    toggleWizardProjects();
    // Nút hiện nằm trong phần đầu trang, phần đầu trang do `render()` dựng: `hidden` trên nút hiện đã được
    // đặt lại ở trên, nhưng số đếm dự án có thể vừa đổi — vẽ lại để chắc trạng thái hiện/ẩn và số đếm khớp.
    if (typeof render === 'function') render();
  });
}
