// @ts-nocheck -- game-engine: script toàn cục cho renderer (và `require` được trong test).
//
// #394 — sửa TỪNG CÂU HỎI của một chặng trong trình soạn bài học.
//
// Vì sao cần: chặng do AI soạn (hoặc lấy từ Thư viện) mang nội dung có sẵn, mà trước lượt này trình
// soạn chỉ sửa được ở mức CHẶNG — muốn đổi một chữ trong câu hỏi thì phải đổi loại trò (mất hết nội
// dung) hoặc ghép lại bài học. Đó là chỗ hở lớn nhất còn lại.
//
// Phạm vi CỐ Ý hẹp: chỉ hai template dùng `game.questions` (`quiz`, `scenario`). Ba trò còn lại giữ câu
// hỏi ở nơi khác nhau (`matchingGame.pairs`, `treasureHunt.stages[].question`, `race.questions`) và mỗi
// nơi có luật riêng; sửa chúng qua một ô văn bản chung là cách nhanh nhất để tạo ra dữ liệu chết lúc
// chạy. Ở đây trả `supported: false` để giao diện NÓI RA thay vì im lặng không cho sửa.

const QUESTION_EDIT_TEMPLATES = ['quiz', 'scenario'];

/** `game.questions` dùng được cho trình sửa câu hỏi? Trả `{ supported, questions }`. */
function gameQuestionEditView(game) {
  const template = String((game && game.template) || '');
  if (QUESTION_EDIT_TEMPLATES.indexOf(template) < 0) {
    return { supported: false, template, questions: [] };
  }
  if (!game || !Array.isArray(game.questions)) {
    return { supported: false, template, questions: [] };
  }
  return { supported: true, template, questions: game.questions };
}

function questionEditGuard(game, index) {
  const view = gameQuestionEditView(game);
  if (!view.supported) return null;
  const question = view.questions[Number(index)];
  return question || null;
}

/** Sửa chữ của một câu. `field` ∈ {prompt, explanation}; đổi xong trả câu đã sửa (hoặc null). */
function questionDraftSet(game, index, field, value) {
  const question = questionEditGuard(game, index);
  if (!question) return null;
  if (field === 'prompt') question.prompt = String(value == null ? '' : value);
  else if (field === 'explanation') question.explanation = String(value == null ? '' : value);
  else return null;
  return question;
}

/** Sửa chữ của một phương án. */
function questionDraftSetOption(game, index, optionId, value) {
  const question = questionEditGuard(game, index);
  if (!question || !Array.isArray(question.options)) return null;
  const option = question.options.find((entry) => String(entry.id) === String(optionId));
  if (!option) return null;
  option.text = String(value == null ? '' : value);
  return option;
}

/** Chọn đáp án đúng — CHỈ nhận mã có thật trong danh sách phương án của chính câu đó. */
function questionDraftSetCorrect(game, index, optionId) {
  const question = questionEditGuard(game, index);
  if (!question || !Array.isArray(question.options)) return null;
  const option = question.options.find((entry) => String(entry.id) === String(optionId));
  if (!option) return null;
  question.correctOptionId = option.id;
  return question;
}

/** Thêm một phương án (tối đa 4, mã theo bảng chữ cái a–d, không trùng mã đã có). */
function questionDraftAddOption(game, index) {
  const question = questionEditGuard(game, index);
  if (!question) return null;
  if (!Array.isArray(question.options)) question.options = [];
  if (question.options.length >= 4) return null;
  const letters = ['a', 'b', 'c', 'd'];
  const used = question.options.map((option) => String(option.id));
  const id = letters.find((letter) => used.indexOf(letter) < 0) || letters[question.options.length];
  const option = { id, text: '' };
  question.options.push(option);
  return option;
}

/** Bỏ một phương án — không cho xuống dưới 2, và không bỏ chính đáp án đang đúng. */
function questionDraftRemoveOption(game, index, optionId) {
  const question = questionEditGuard(game, index);
  if (!question || !Array.isArray(question.options) || question.options.length <= 2) return null;
  if (String(question.correctOptionId) === String(optionId)) return null;
  const at = question.options.findIndex((option) => String(option.id) === String(optionId));
  if (at < 0) return null;
  question.options.splice(at, 1);
  return question;
}

/** Thêm một câu mới ở CUỐI danh sách; câu mới hợp schema ngay (2 phương án, đáp án 'a'). */
function questionDraftAdd(game) {
  const view = gameQuestionEditView(game);
  if (!view.supported) return null;
  const number = view.questions.length + 1;
  const question = {
    id: 'q' + number,
    type: 'multiple-choice',
    prompt: 'Câu hỏi ' + number,
    options: [ { id: 'a', text: '' }, { id: 'b', text: '' } ],
    correctOptionId: 'a',
    explanation: '',
    points: 100
  };
  game.questions.push(question);
  return question;
}

/** Xoá một câu. Không cho xoá câu CUỐI CÙNG: một chặng phải còn nội dung để chạy. */
function questionDraftRemove(game, index) {
  const view = gameQuestionEditView(game);
  if (!view.supported) return null;
  if (view.questions.length <= 1) return null;
  const at = Number(index);
  if (!Number.isInteger(at) || at < 0 || at >= view.questions.length) return null;
  const removed = view.questions.splice(at, 1)[0];
  return removed || null;
}

/**
 * Câu này có dùng được để chạy không: có chữ ở đề, ≥2 phương án KHÔNG rỗng, và đáp án đúng nằm trong
 * phương án. Dùng để tô đỏ ngay trong trình soạn, thay vì để "Lưu" mới báo.
 */
function questionDraftProblem(question) {
  if (!question) return 'Câu hỏi không đọc được.';
  const prompt = String(question.prompt || '').trim();
  const options = (Array.isArray(question.options) ? question.options : []).filter((option) => String(option.text || '').trim());
  if (!prompt) return 'Chưa có đề câu hỏi.';
  if (options.length < 2) return 'Cần ít nhất 2 phương án có chữ.';
  if (!options.some((option) => String(option.id) === String(question.correctOptionId))) {
    return 'Đáp án đúng đang trỏ vào một phương án trống.';
  }
  return '';
}

// --- #395: ghép cặp — sửa hai vế của từng cặp ------------------------------------------------
//
// `matchingGame.pairs` là CÙNG một loại nội dung như câu hỏi (một vế trái, một vế phải) nhưng luật riêng:
// `validateGameLesson` đòi **≥2 cặp**, và mã cặp phải duy nhất. Vì vậy nó có bộ hàm riêng thay vì nhét
// vào ô "câu hỏi" — chép câu hỏi thành cặp là cách nhanh nhất để tạo ra chặng chết lúc chạy.

const PAIR_EDIT_TEMPLATES = ['matching', 'treasure'];

/** Các cặp ghép của một chặng ghép cặp (hoặc nhiệm vụ `matching` trong kho báu). */
function gamePairEditView(game) {
  const template = String((game && game.template) || '');
  if (template !== 'matching') return { supported: false, template, pairs: [] };
  const pairs = game && game.matchingGame && Array.isArray(game.matchingGame.pairs) ? game.matchingGame.pairs : null;
  if (!pairs) return { supported: false, template, pairs: [] };
  return { supported: true, template, pairs };
}

function pairEditGuard(game, index) {
  const view = gamePairEditView(game);
  if (!view.supported) return null;
  return view.pairs[Number(index)] || null;
}

/** Sửa một vế của cặp: `side` ∈ {left, right}. */
function pairDraftSet(game, index, side, value) {
  const pair = pairEditGuard(game, index);
  if (!pair) return null;
  if (side !== 'left' && side !== 'right') return null;
  pair[side] = String(value == null ? '' : value);
  return pair;
}

/** Thêm một cặp trống ở cuối; mã cặp mới không trùng mã đã có. */
function pairDraftAdd(game) {
  const view = gamePairEditView(game);
  if (!view.supported) return null;
  if (view.pairs.length >= 12) return null;
  const used = view.pairs.map((pair) => String(pair.id));
  let number = view.pairs.length + 1;
  while (used.indexOf('p' + number) >= 0) number += 1;
  const pair = { id: 'p' + number, left: '', right: '' };
  view.pairs.push(pair);
  return pair;
}

/** Xoá một cặp — không cho xuống dưới 2 (luật kiểm của bài học). */
function pairDraftRemove(game, index) {
  const view = gamePairEditView(game);
  if (!view.supported || view.pairs.length <= 2) return null;
  const at = Number(index);
  if (!Number.isInteger(at) || at < 0 || at >= view.pairs.length) return null;
  return view.pairs.splice(at, 1)[0] || null;
}

/** Một cặp dùng được cần CHỮ ở cả hai vế. */
function pairDraftProblem(pair) {
  if (!pair) return 'Cặp không đọc được.';
  const left = String(pair.left || '').trim();
  const right = String(pair.right || '').trim();
  if (!left && !right) return 'Cặp này còn trống cả hai vế.';
  if (!left) return 'Vế trái còn trống.';
  if (!right) return 'Vế phải còn trống.';
  return '';
}

if (typeof module !== 'undefined') {
  module.exports = {
    PAIR_EDIT_TEMPLATES,
    gamePairEditView,
    pairDraftSet,
    pairDraftAdd,
    pairDraftRemove,
    pairDraftProblem,
    QUESTION_EDIT_TEMPLATES,
    gameQuestionEditView,
    questionDraftSet,
    questionDraftSetOption,
    questionDraftSetCorrect,
    questionDraftAddOption,
    questionDraftRemoveOption,
    questionDraftAdd,
    questionDraftRemove,
    questionDraftProblem
  };
}
