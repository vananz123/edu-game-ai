// @ts-nocheck -- renderer chrome; classic script, khai báo global cho quiz.js dùng.
//
// #384 — "ô chữ" cho câu hỏi ĐIỀN TỪ (fill-in-blank).
//
// Chủ dự án đưa ảnh một trò chơi khác và hỏi "phần trả lời câu hỏi theo dạng điền từ, có thể làm
// tương tự thế này không": ở đó đáp án được vẽ thành các ô vuông rời, mỗi ô một chữ, nhóm theo
// từ (4-3-4-6), và người học gõ vào ô nhập bên dưới.
//
// Vì sao chỉ áp cho `fill-in-blank` chứ không cho `short-answer`: hình dạng ô chữ **nói ra độ dài
// đáp án** — đó là một phần của câu đố "từ khóa". Với `short-answer` (một câu ngắn có thể dài 5
// từ), cùng cách vẽ sẽ vừa xấu vừa cho không đáp án; nên `short-answer` giữ nguyên ô nhập trơn.
//
// Giới hạn (đo bằng mắt trên ảnh chủ dự án): quá 4 từ hoặc quá 24 chữ thì không vẽ ô nữa — một
// hàng 30 ô vuông không còn là gợi ý mà là một bức tường.

/** Số từ tối đa còn vẽ ô. */
const LETTER_BOX_MAX_WORDS = 4;
/** Số chữ tối đa còn vẽ ô. */
const LETTER_BOX_MAX_LETTERS = 24;

/** Đếm "chữ" theo điểm mã, để dấu tiếng Việt và emoji không bị tính thành hai ô. */
function letterBoxLetters(word) {
  return Array.from(String(word || ''));
}

/** Câu trả lời đem đi vẽ ô: phương án NGẮN NHẤT trong `correctAnswer` (có thể là "a; b"). */
function letterBoxAnswerText(answer) {
  const variants = String(answer == null ? '' : answer)
    .split(';')
    .map((part) => part.trim())
    .filter(Boolean);
  if (!variants.length) return '';
  return variants.reduce((best, current) =>
    (letterBoxLetters(current).length < letterBoxLetters(best).length ? current : best), variants[0]);
}

/**
 * Đáp án → mảng các từ, mỗi từ là mảng chữ. `[]` nghĩa là "không vẽ ô" (rỗng, quá dài, hoặc quá
 * nhiều từ). Hàm thuần: bài kiểm `tests/unit/letter-boxes.test.ts` gọi thẳng nó.
 */
function letterBoxWords(answer) {
  const text = letterBoxAnswerText(answer);
  if (!text) return [];
  const words = text.split(/\s+/).filter(Boolean).map(letterBoxLetters);
  const letters = words.reduce((sum, word) => sum + word.length, 0);
  if (words.length > LETTER_BOX_MAX_WORDS || letters > LETTER_BOX_MAX_LETTERS) return [];
  return words;
}

/** Tổng số ô của một hình dạng từ. */
function letterBoxCount(words) {
  return (words || []).reduce((sum, word) => sum + word.length, 0);
}

/**
 * HTML các ô. Mỗi ô có `data-letter-box` và thứ tự đọc tăng dần, để `fillLetterBoxes` chỉ việc
 * đổ chữ vào theo đúng thứ tự người học gõ.
 *
 * `aria-hidden` vì đây là hình thức TRÌNH BÀY của cùng một thông tin đã có trong ô nhập: trình
 * đọc màn hình đọc độ dài ô chữ sẽ chỉ làm rối, không thêm gì.
 */
function letterBoxesHtml(answer) {
  const words = letterBoxWords(answer);
  if (!words.length) return '';
  const groups = words.map((word) => `<span class="letter-box-word">${word
    .map(() => '<span class="letter-box" data-letter-box></span>')
    .join('')}</span>`).join('');
  return `<div class="letter-boxes" data-letter-boxes aria-hidden="true">${groups}</div>`;
}

/**
 * Đổ chữ người học đã gõ vào các ô, tại chỗ — không dựng lại sân khấu (một lần gõ một chữ mà vẽ
 * lại cả trang là đúng cái lỗi nháy của #377).
 *
 * Chữ gõ được đổ tuần tự vào các ô theo hình dạng của ĐÁP ÁN, không theo cách chia từ của người
 * học: nhờ vậy các ô không bao giờ tiết lộ nhiều hơn độ dài, và một chữ gõ sai vẫn hiện ra đúng
 * chỗ nó sẽ nằm. Gõ dài hơn số ô thì phần dư không hiện (ô cuối mang `is-over` để có phản hồi).
 */
function fillLetterBoxes(root, value) {
  const host = (root || document).querySelector('[data-letter-boxes]');
  if (!host) return;
  const boxes = [...host.querySelectorAll('[data-letter-box]')];
  const typed = letterBoxLetters(String(value || '').replace(/\s+/g, ''));
  boxes.forEach((box, index) => {
    const letter = typed[index];
    box.textContent = letter || '';
    box.classList.toggle('is-filled', Boolean(letter));
    box.classList.toggle('is-empty', !letter);
  });
  host.classList.toggle('is-over', typed.length > boxes.length);
  host.classList.toggle('is-full', typed.length === boxes.length && boxes.length > 0);
  const last = boxes[boxes.length - 1];
  if (last) last.classList.toggle('is-over', typed.length > boxes.length);
}

/** Sau khi chốt câu: hiện đáp án đúng trong các ô (đúng/sai đã có màu của ô đáp án). */
function revealLetterBoxes(root, answer, correct) {
  const host = (root || document).querySelector('[data-letter-boxes]');
  if (!host) return;
  const letters = letterBoxLetters(letterBoxAnswerText(answer).replace(/\s+/g, ''));
  const boxes = [...host.querySelectorAll('[data-letter-box]')];
  boxes.forEach((box, index) => {
    if (letters[index]) box.textContent = letters[index];
    box.classList.toggle('is-filled', Boolean(letters[index]));
  });
  host.classList.add(correct ? 'is-correct' : 'is-revealed');
  host.classList.remove('is-over');
}
