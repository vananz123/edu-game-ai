// @ts-nocheck -- editor/drag.ts — kéo-thả đổi thứ tự/tham chiếu trong DOM, dùng chung cho matching và race; DOM vẫn là nguồn dữ liệu duy nhất (split từ features/game-editor.ts, DECISIONS #150).
/* G6 — kéo-thả trong trình soạn thảo (matching + race). DOM (#matchingPairs,
   #raceTeams, #raceCells, #raceQuestions) vẫn là nguồn dữ liệu duy nhất; kéo-thả
   chỉ đổi thứ tự/tham chiếu trong DOM rồi vẽ lại preview. Handle có draggable
   riêng vì row chứa <input> (draggable cả row sẽ chặn chọn/sửa chữ). */

let dragState = null;

function beginDrag(event, element, kind, value) {
  dragState = { element, kind, value };
  if (element) element.classList.add('dragging');
  if (event && event.dataTransfer) {
    event.dataTransfer.effectAllowed = 'move';
    try { event.dataTransfer.setData('text/plain', kind || 'move'); } catch (error) { /* synthetic DragEvent has no usable DataTransfer */ }
  }
}
function clearDropHighlights(scope) {
  if (!scope) return;
  $$('.drag-over', scope).forEach(el => el.classList.remove('drag-over'));
}
function endDrag(scope) {
  if (dragState && dragState.element) dragState.element.classList.remove('dragging');
  dragState = null;
  clearDropHighlights(scope);
}
/**
 * #408 — đổi chỗ thật hay không, và nói ra.
 *
 * Bản trước luôn `insertBefore` rồi trả về không gì: thả một dòng vào đúng chỗ nó đang đứng vẫn là một lần
 * "di chuyển" — DOM đổi chỗ với chính nó, preview vẽ lại, nhưng thanh lưu thì im lặng, nên giáo viên không
 * biết là không có gì để lưu. Nay so VỊ TRÍ TRƯỚC và SAU khi chèn: chỉ khi chỉ số đổi mới là một thay đổi.
 *
 * Trả `true` khi thứ tự đổi; `false` khi thả vào chỗ cũ (hoặc dữ liệu không hợp lệ).
 */
function reorderByDrop(list, dragged, target, clientY) {
  if (!dragged || !target || dragged === target || !list.contains(dragged)) return false;
  const before = [...list.children].indexOf(dragged);
  const rect = target.getBoundingClientRect();
  const after = clientY > rect.top + rect.height / 2;
  list.insertBefore(dragged, after ? target.nextElementSibling : target);
  return [...list.children].indexOf(dragged) !== before;
}
function bindDragList(list, itemSelector, onReorder) {
  if (!list) return;
  list.addEventListener('dragstart', event => {
    const handle = event.target.closest('[draggable="true"]');
    if (!handle || !list.contains(handle)) return;
    const item = handle.closest(itemSelector);
    if (!item) return;
    beginDrag(event, item, 'reorder');
  });
  list.addEventListener('dragover', event => {
    if (!dragState || dragState.kind !== 'reorder') return;
    const item = event.target.closest(itemSelector);
    if (!item || item === dragState.element) return;
    event.preventDefault();
    clearDropHighlights(list);
    item.classList.add('drag-over');
  });
  list.addEventListener('dragleave', event => {
    if (!list.contains(event.relatedTarget)) clearDropHighlights(list);
  });
  list.addEventListener('drop', event => {
    if (!dragState || dragState.kind !== 'reorder') return;
    const item = event.target.closest(itemSelector);
    if (!item) return;
    event.preventDefault();
    const moved = reorderByDrop(list, dragState.element, item, event.clientY);
    endDrag(list);
    if (typeof onReorder === 'function') onReorder();
    /* #408: kéo-thả không phát ra `input`/`change`/`click` nào, nên thanh lưu của trình soạn không hề biết
       một thứ tự vừa đổi và vẫn nói "chưa có thay đổi" — rời trang lúc đó là mất thứ tự vừa sắp. Sự kiện chỉ
       bắn khi thứ tự THẬT SỰ đổi (thả vào chỗ cũ thì không), và nổi bọt lên trang soạn để nó tự đánh dấu. */
    if (moved) list.dispatchEvent(new CustomEvent('editor:reorder', { bubbles: true }));
  });
  list.addEventListener('dragend', () => endDrag(list));
}
