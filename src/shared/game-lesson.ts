/**
 * #385 — "Bài học trò chơi": hợp đồng dữ liệu dùng chung (CHỈ KIỂU).
 *
 * Yêu cầu của chủ dự án (`docs/archive/specs/update_new.txt`): một giáo án → **nhiều chặng**, mỗi
 * chặng là **một trò chơi có sẵn** của EduGame Studio, giáo viên điều hướng tự do, không khoá
 * chặng, không tự chuyển chặng.
 *
 * Tệp này chỉ khai kiểu. Luật chạy (chuẩn hoá, kiểm, tiến trình, đề xuất chặng kế) nằm ở
 * `src/game-engine/game-lesson.ts`, vì renderer nạp `game-engine/*.js` dưới dạng script toàn cục —
 * trang mục lục cần đúng những hàm đó, còn `shared/*.ts` thì bị xoá khi biên dịch.
 *
 * Ba ranh giới của hợp đồng:
 *  1. Chặng mang một `EducationalGame` ĐẦY ĐỦ (`stage.game`) — không có schema game mới, không có
 *     engine mới; `playGame()` nhận thẳng giá trị đó.
 *  2. Nội dung bài học ≠ tiến trình chơi: `GameLesson` là nội dung, `GameLessonProgress` là tiến
 *     trình, lưu ở hai bảng khác nhau.
 *  3. Chặng không có khoá: `status` chỉ để theo dõi.
 */
import type { EducationalGame, GameTemplate } from './types';

/** Loại trò chơi dùng cho một chặng — chính là các template đang có, không thêm loại thứ sáu. */
export type LessonStageGameType = Extract<GameTemplate, 'quiz' | 'scenario' | 'matching' | 'treasure-hunt' | 'race'>;

/** Năm nhịp sư phạm thường dùng. KHÔNG phải cấu trúc bắt buộc. */
export type LessonStagePhase = 'khoi-dong' | 'kham-pha' | 'luyen-tap' | 'van-dung' | 'cung-co';

/** Trạng thái chặng. Chỉ để theo dõi tiến trình — không dùng để khoá chặng. */
export type LessonStageStatus = 'not_started' | 'playing' | 'completed' | 'interrupted';

export interface LessonStage {
  /** `stage-01`, `stage-02`… (duy nhất trong một bài học). */
  id: string;
  /** Thứ tự hiển thị, bắt đầu từ 1. */
  order: number;
  phase: LessonStagePhase;
  title: string;
  /** Mục tiêu của riêng chặng này. */
  objective: string;
  description: string;
  durationMinutes: number;
  gameType: LessonStageGameType;
  /** Vì sao trò này hợp với nội dung chặng — câu giáo viên đọc để tin cấu trúc. */
  reason: string;
  /** Trò chơi ĐẦY ĐỦ, đúng schema hiện có; `playGame()` nhận thẳng giá trị này. */
  game: EducationalGame;
}

export interface GameLesson {
  id: string;
  schemaVersion: 1;
  title: string;
  description: string;
  /** Mục tiêu tổng thể của bài học (1–4 dòng). */
  objectives: string[];
  subject: string;
  grade: string;
  /** Giáo án nguồn (id tài liệu) nếu có; `null` khi giáo viên nhập tay. */
  sourceLessonId: string | null;
  sourceName: string;
  totalMinutes: number;
  stages: LessonStage[];
  createdAt: string;
  updatedAt: string;
}

/** Tiến trình chơi của MỘT chặng: chỉ những gì thay đổi khi chơi. */
export interface LessonStageProgress {
  status: LessonStageStatus;
  /** Số lần đã bắt đầu chặng (chơi lại vẫn tăng). */
  plays: number;
  /** Điểm của lượt gần nhất, nếu trò có bảng điểm. */
  lastPoints?: number;
  lastMaxPoints?: number;
  /**
   * #385c — ảnh chụp chỗ đang chơi để nút "Tiếp tục" quay lại ĐÚNG câu đã dừng, không chơi lại từ
   * đầu. Đây là TIẾN TRÌNH (ghi ở bảng tiến trình), tuyệt đối không phải nội dung bài học.
   */
  resume?: {
    gameIndex: number;
    answers: unknown[];
    updatedAt: string;
  };
  updatedAt: string;
}

/** Tiến trình cả bài học — lưu ở bảng riêng, KHÔNG nằm trong `GameLesson`. */
export interface GameLessonProgress {
  lessonId: string;
  stages: Record<string, LessonStageProgress>;
  updatedAt: string;
}

export interface GameLessonSummary {
  id: string;
  title: string;
  subject: string;
  grade: string;
  stageCount: number;
  totalMinutes: number;
  completedStages: number;
  createdAt: string;
  updatedAt: string;
}
