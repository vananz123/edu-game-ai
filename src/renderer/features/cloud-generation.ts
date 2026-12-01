// @ts-nocheck -- script renderer toàn cục; hợp đồng kiểu nằm trong façade.
// cloud-generation.ts — xin một trò chơi từ gateway AI của sản phẩm (#344).
//
// Access token KHÔNG đi qua đây: `cloudGenerate` chạy trong Rust, đọc phiên từ DPAPI,
// gắn `Authorization` và chỉ trả về trò chơi. Renderer không có đường nào chạm token.
//
// Kết quả luôn là một đối tượng có `ok` và (khi hỏng) `code`: UI phải phân biệt
// "chưa đăng nhập" với "hết lượt" với "máy chủ chưa cài" để hiện đúng lời mời.

/** Bài mẫu để kiểm Cloud AI trên máy giáo viên. Không phải dữ liệu học sinh. */
const CLOUD_SELF_TEST_LESSON =
  'Bài học mẫu: An toàn giao thông đường bộ. Khi đi bộ trên đường không có vỉa hè, '
  + 'em đi sát mép đường bên phải. Trước khi sang đường, em dừng lại, nhìn trái, nhìn '
  + 'phải rồi mới đi. Không chơi đùa dưới lòng đường.';

/**
 * Mã cho MỘT lần bấm (#357). Gateway dùng nó để không trừ lượt hai lần khi cùng một lần
 * bấm bị gửi lại (Rust làm mới token rồi gửi lại, hoặc mạng đứt ở phía app).
 *
 * Đủ 8–64 ký tự `[A-Za-z0-9_-]`: đúng dạng gateway chấp nhận, nên không bao giờ bị từ chối
 * vì "mã sai dạng" — một cái giá quá đắt cho một lần bấm của giáo viên.
 */
function cloudClickKey() {
  const random = () => Math.random().toString(36).slice(2, 10);
  return 'click-' + Date.now().toString(36) + '-' + random() + random();
}

async function cloudGenerateGame(request) {
  try {
    const payload = Object.assign({}, request || {});
    // Khoá đi CÙNG thân request: lần thử lại bên trong Rust dùng lại đúng thân này.
    if (!payload.idempotencyKey) payload.idempotencyKey = cloudClickKey();
    const result = await desktop.call('cloudGenerate', payload);
    if (!result || typeof result !== 'object') {
      return { ok: false, code: 'bad_response', message: 'Máy chủ trả về dữ liệu không đọc được.' };
    }
    return result;
  } catch (error) {
    // Lỗi của chính kênh (thiếu tham số, Rust từ chối) — vẫn phải có mã để UI xử lý.
    return {
      ok: false,
      code: 'transport_error',
      message: (error && error.message) || 'Không gọi được Cloud AI.',
    };
  }
}

/**
 * #385d — xin một BÀI HỌC nhiều chặng (không phải một trò). Cùng kênh `cloudGenerate`, khác `kind`;
 * gateway trả `{lesson}` là câu hỏi đã được kiểm, còn việc dựng trò chơi là của
 * `gameLessonFromAi` (game-engine) — model không có quyền dựng schema game.
 */
async function cloudGenerateLesson(request) {
  const payload = Object.assign({ kind: 'lesson' }, request || {});
  const result = await cloudGenerateGame(payload);
  if (!result || result.ok === false) return result || { ok: false, code: 'bad_response', message: 'Không gọi được Cloud AI.' };
  const lesson = result.lesson;
  if (!lesson || typeof lesson !== 'object' || !Array.isArray(lesson.stages)) {
    return { ok: false, code: 'bad_lesson', message: 'Máy chủ trả về bài học không đọc được.', usage: result.usage };
  }
  return { ok: true, lesson, provider: result.provider, usage: result.usage };
}

/**
 * "Còn 3/5 lượt" — câu cho giáo viên đọc TRƯỚC khi bấm (#350).
 *
 * Gateway trả `usage` ở cả 200 lẫn 429, dùng đúng đơn vị (`unit`): gói trả phí bị trừ bằng
 * credits, gói free bằng lượt. Nói sai đơn vị thì con số đúng vẫn vô nghĩa. Số âm/không đọc
 * được thì KHÔNG in gì — một câu "còn NaN lượt" tệ hơn không có câu nào.
 */
function cloudUsageText(usage) {
  if (!usage || typeof usage !== 'object') return '';
  const unit = usage.unit === 'credits' ? 'credits' : 'lượt';
  const used = Number(usage.used);
  const limit = Number(usage.quotaLimit);
  if (!Number.isFinite(used) || !Number.isFinite(limit) || limit <= 0) return '';
  const left = Math.max(0, limit - used);
  if (usage.allowed === false || left <= 0) {
    // #387: câu này là chỗ duy nhất giáo viên đọc khi bị chặn, nên nó phải nói luôn điều hay bị
    // hiểu sai: lượt tính theo TÀI KHOẢN, không theo khoá API của mô hình.
    return `Đã hết ${unit} tạo game của kỳ này (${used}/${limit}). Lượt tính theo tài khoản — đổi khoá API của mô hình không thêm lượt; kỳ mới tự mở lại.`;
  }
  return `Còn ${left}/${limit} ${unit} tạo game (kỳ 2 tuần).`;
}

/** Đã biết là hết: nút không được mời bấm một việc chắc chắn bị từ chối. */
function cloudUsageExhausted(usage) {
  if (!usage || typeof usage !== 'object') return false;
  if (usage.allowed === false) return true;
  const used = Number(usage.used);
  const limit = Number(usage.quotaLimit);
  if (!Number.isFinite(used) || !Number.isFinite(limit) || limit <= 0) return false;
  return used >= limit;
}

/** Lời kiểm ngắn cho giáo viên: dùng 1 lượt thật của tháng và nói rõ là có dùng. */
async function cloudSelfTest() {
  return cloudGenerateGame({
    text: CLOUD_SELF_TEST_LESSON,
    sourceName: 'bai-mau-an-toan-giao-thong.txt',
    questionCount: 3,
    template: 'quiz',
    grade: '3',
    subject: 'An toàn giao thông',
  });
}
