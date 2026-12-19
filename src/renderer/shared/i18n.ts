// @ts-nocheck -- legacy renderer globals; contracts live in src/shared/types.ts.
//
// #474 — i18n. Một lớp dịch TỐI GIẢN cho renderer (plain global script):
//   t('nav.library')            -> chuỗi theo ngôn ngữ đang chọn, thiếu thì về tiếng Việt
//   t('toast.saved', { name })  -> thay {name}
//   applyLocale('en')           -> đặt <html lang>, data-locale, dịch mọi [data-i18n]
//   setLocale('en')             -> lưu vào settings.preferences.language rồi vẽ lại
//
// Phạm vi đã dịch ở bước đầu: thanh điều hướng + các tab/label của tab Giao diện trong Cài đặt.
// Phần còn lại (4.000 chuỗi tiếng Việt trong trang Bài học/Trò chơi/...) vẫn là tiếng Việt và
// ĐƯỢC PHÉP như vậy: dictionary thiếu khoá thì rơi về `vi`. Thêm chuỗi mới = thêm khoá vào
// `I18N_PACKS.vi` rồi dịch sang các ngôn ngữ còn lại — không phải sửa call site.
//
// KHÔNG dùng `t()` cho dữ liệu người dùng (tên tệp, nội dung giáo án, tên trò chơi người dùng đặt):
// đó là nội dung, không phải chữ giao diện.

/** Danh sách ngôn ngữ: chỉ Việt + Anh (#478 — chủ dự án: hai thứ tiếng là đủ). Mã ngắn dùng trong
 * settings + `t`, tên tự gọi, thẻ BCP-47 cho <html lang>. */
const I18N_LANGUAGES = [
  { code: 'vi', label: 'Tiếng Việt', tag: 'vi-VN' },
  { code: 'en', label: 'English', tag: 'en' }
];

const I18N_DEFAULT = 'vi';

/** Khoá nào cũng phải có ở `vi`; các ngôn ngữ khác thiếu thì rơi về `vi`. */
const I18N_PACKS = {
  vi: {
    'nav.library': 'Thư viện trò chơi',
    'nav.createWizard': 'Tạo từ giáo án',
    'nav.create': 'Tạo trò chơi',
    'nav.lessonGames': 'Bài học trò chơi',
    'nav.lessonPlans': 'Giáo án',
    'nav.myProjects': 'Dự án của tôi',
    'nav.sessions': 'Lịch sử kết quả',
    'nav.settings': 'Cài đặt',
    'settings.tab.ai': 'Nhà cung cấp AI',
    'settings.tab.teaching': 'Phong cách giảng dạy',
    'settings.tab.interface': 'Giao diện',
    'settings.tab.tasks': 'Tác vụ dùng AI',
    'settings.tab.diagnostics': 'Chẩn đoán trực trặc (log)',
    'settings.tab.about': 'Giới thiệu và cập nhật',
    'settings.language': 'NGÔN NGỮ',
    'settings.languageHint': 'Áp dụng cho thanh điều hướng và Cài đặt trước; phần nội dung chưa dịch sẽ giữ tiếng Việt.',
    'settings.theme': 'GIAO DIỆN',
    'settings.theme.light': 'Sáng',
    'settings.theme.dark': 'Tối',
    'settings.theme.system': 'Theo hệ thống',
    'settings.audience': 'ĐỐI TƯỢNG NGƯỜI CHƠI',
    'settings.audience.child': 'Trẻ em · chữ to, bo tròn',
    'settings.audience.teen': 'Học sinh · mặc định',
    'settings.audience.adult': 'Người lớn · tiết chế',
    'settings.largeText': 'Chữ lớn khi chơi',
    'settings.sound': 'Âm thanh',
    'settings.dataOnDevice': 'Dữ liệu trên máy',
    'settings.save': 'Lưu thay đổi',
    'toast.settingsSaved': 'Đã lưu cài đặt.',
    'library.selectOne': 'Chọn trò chơi này',
    'library.selectGame': 'Chọn {name}',
    'play.fullscreenHint': 'F11 toàn màn hình · Esc quay lại',
    'play.present': 'Trình chiếu',
    'play.close': 'Đóng trò chơi',
    'template.quiz': 'Đấu trường kiến thức',
    'template.scenario': 'Thử thách tình huống',
    'template.matching': 'Ghép cặp kiến thức',
    'template.treasure': 'Giải mã kho báu',
    'template.race': 'Đường đua chinh phục',
    'template.default': 'Trò chơi học tập',
    'template.connection': 'Chòm sao tri thức',
    'library.searchPlaceholder': 'Tìm theo tên, môn học, lớp...',
    'library.filterAll': 'Tất cả thể loại',
    'library.count': '{n} trò chơi',
    'library.import': 'Nhập gói .egame',
    'library.emptyTitle': 'Không tìm thấy trò chơi',
    'library.emptyDesc': 'Thử từ khóa khác hoặc tạo trò chơi mới.',
    'library.selectAllPage': 'Chọn tất cả trang này',
    'library.selectedCount': 'Đã chọn {n} trò chơi',
    'library.selectHint': 'Hoặc tick từng trò chơi để xoá nhiều cùng lúc',
    'library.deleteSelected': 'Xoá đã chọn',
    'library.clearSelection': 'Bỏ chọn',
    'library.pager': 'Trang {page}/{pages} · {total} trò chơi · {size} mỗi trang',
    'library.prev': 'Trước',
    'library.next': 'Sau',
    'card.playNow': 'Chơi ngay',
    'card.playLan': 'Chơi LAN',
    'card.edit': 'Chỉnh sửa',
    'card.export': 'Xuất game',
    'card.delete': 'Xoá',
    'card.defaultDesc': 'Trò chơi học tập tương tác, có thể chơi ngoại tuyến.',
    'card.noSubject': 'Chưa phân môn',
    'card.grade': 'Lớp {grade}',
    'card.anyGrade': 'Mọi lớp',
    'card.questionCount': '{n} câu',
    'card.lesson': 'Bài học',
    'card.playFullscreen': 'Chơi toàn màn hình',
    'card.modeClassic': 'Cách chơi: Cổ điển',
    'card.modeHouse': 'Cách chơi: Xây nhà',
    'card.moreOptions': 'Thêm lựa chọn',
    'play.kicker.scenario': 'TÌNH HUỐNG THỰC TẾ',
    'play.kicker.fill': 'ĐIỀN TỪ CÒN THIẾU',
    'play.kicker.short': 'TRẢ LỜI NGẮN',
    'play.kicker.truefalse': 'ĐÚNG HAY SAI',
    'play.hint': 'Gợi ý',
    'play.hintOpen': 'Đã mở gợi ý',
    'play.hintPrefix': 'Gợi ý: {text}',
    'play.reveal': 'Đáp án',
    'play.revealDone': 'Đã hiện đáp án',
    'play.revealNote': 'đáp án {answer} · không tính điểm',
    'play.answerIs': 'Đáp án câu này là {answer}. Câu này không tính điểm.',
    'play.placeholderFill': 'Nhập từ hoặc cụm từ còn thiếu…',
    'play.placeholderShort': 'Nhập câu trả lời ngắn (tối đa 5 từ)…',
    'play.submit': 'Trả lời',
    'play.needAnswer': 'Hãy nhập câu trả lời trước.',
    'play.next': 'Tiếp tục →',
    'play.nextQuestion': 'Câu tiếp theo →',
    'play.nextSituation': 'Tình huống tiếp theo →',
    'play.seeResults': 'Xem kết quả →',
    'play.skipQuestion': 'Bỏ qua câu này →',
    'play.correct': '✓ Chính xác!',
    'play.incorrect': '✕ Chưa chính xác.',
    'play.notYet': '✕ Chưa đúng.',
    'play.correctAnswerIs': 'Đáp án đúng:',
    'play.explain': 'Giải thích',
    'play.explainDecision': 'Giải thích quyết định',
    'play.reviewLesson': 'Hãy ôn lại nội dung bài học.',
    'play.optionWrong': 'Đáp án vừa chọn chưa đúng.',
    'play.yourAnswer': 'Câu trả lời của bạn: “{answer}”.',
    'result.decisionCorrect': 'Quyết định đúng',
    'result.answersCorrect': 'Câu trả lời đúng',
    'result.time': 'Thời gian',
    'result.maxScore': 'Điểm tối đa',
    'result.complete': 'THỬ THÁCH HOÀN THÀNH',
    'play.decisionRecorded': 'Đã ghi nhận quyết định.',
    'play.answerMarked': 'Đáp án đúng đã được đánh dấu.',
    'play.answerNotShown': 'Cách trả lời này không mở đáp án.',
    'result.excellent': 'Xuất sắc!',
    'result.good': 'Làm tốt lắm!',
    'result.keepGoing': 'Tiếp tục cố gắng!',
    'result.score': '{score} điểm',
    'result.decisionSummary': 'Hoàn thành {n} quyết định · {percent}% điểm tối đa',
    'result.answerSummary': 'Trả lời đúng {correct}/{total} câu · {percent}% điểm tối đa',
    'result.savingAuto': 'Đang tự lưu kết quả…',
    'result.savedAuto': 'Đã tự lưu kết quả lúc {time}.',
    'result.close': 'Đóng',
    'result.replay': '↻ Chơi lại',
    'result.saving': 'Đang lưu…',
    'result.scoreOutOf': '{score} / {max} điểm',
    'result.renamePlayer': '✎ Đổi tên người chơi',
    'result.retrySave': 'Thử lưu lại',
    'settings.ai.ready': '✓ Sẵn sàng',
    'settings.ai.configured': '● Đã cấu hình',
    'settings.ai.failing': 'Đang lỗi',
    'settings.ai.notConfigured': '○ Chưa cấu hình',
    'settings.ai.modelName': 'TÊN MODEL',
    'settings.ai.modelNamePlaceholder': 'Tên model',
    'settings.ai.keySaved': 'Đã lưu khoá',
    'settings.ai.keyPlaceholderSaved': 'Đã lưu khoá — gõ khoá mới để thay',
    'settings.ai.keyPlaceholderNew': 'Nhập khoá của nhà cung cấp',
    'settings.ai.keyPlaceholderOptional': 'Khoá (nếu có)',
    'settings.ai.test': 'Kiểm tra kết nối',
    'settings.ai.saveKey': 'Lưu khoá',
    'settings.ai.clearKey': 'Xoá khoá',
    'settings.ai.localOnlyBadge': 'Chưa dùng cho luồng tạo trò chơi',
    'settings.ai.localNotInstalled': '○ Chưa cài đầy đủ',
    'settings.ai.cloudReadyCount': '{n}/{m} sẵn sàng',
    'settings.ai.noApiKey': 'Chưa có API key',
    'settings.pageTitle': 'Cài đặt ứng dụng',
    'settings.tabStripAria': 'Các mục cài đặt',
    'settings.toneChip': 'Giọng điệu: {tone}',
    'settings.themeChip': 'Chủ đề giao diện: {label}',
    'settings.tone.formal': 'Trang trọng',
    'settings.tone.friendly': 'Thân thiện',
    'settings.tone.witty': 'Dí dỏm',
    'settings.tone.inspiring': 'Truyền cảm hứng',
    'settings.toneLabel': 'GIỌNG ĐIỆU',
    'settings.humorLabel': 'MỨC ĐỘ HÀI HƯỚC',
    'settings.humor.none': 'Không hài hước',
    'settings.humor.medium': 'Vừa phải',
    'settings.humor.lots': 'Nhiều hình ảnh vui nhộn',
    'settings.visualLabel': 'PHONG CÁCH MỸ THUẬT',
    'settings.visual.modern': 'Hiện đại sinh động',
    'settings.visual.cartoon': 'Hoạt hình vẽ tay',
    'settings.visual.scifi': 'Khoa học viễn tưởng',
    'settings.visual.fairy': 'Cổ tích, cổ điển',
    'settings.notesLabel': 'GHI CHÚ CHO AI',
    'settings.examplesLabel': 'VÍ DỤ &amp; TÌNH HUỐNG YÊU THÍCH',
    'settings.local.modelLabel': 'MODEL ĐANG CHỌN',
    'settings.local.backendLabel': 'BỘ XỬ LÝ AI LOCAL',
    'settings.local.backendAuto': 'CPU — mặc định, khuyến nghị',
    'settings.local.backendCpu': 'Chỉ CPU — ổn định nhất',
    'settings.local.backendVulkan': 'GPU tích hợp (Vulkan) — thử nghiệm, thường chậm hơn CPU',
    'settings.local.verify': 'Xác minh model và runtime',
    'settings.local.download': 'Tải / xác minh model và runtime',
    'settings.local.delete': 'Xoá model khỏi máy',
    'settings.local.reset': 'Cài đặt lại AI từ đầu',
    'settings.local.verified': 'Model và runtime đã được xác minh.',
    'settings.local.firstDownload': 'Tải model lần đầu cần Internet; sau khi cài, AI local có thể chạy ngoại tuyến.',
    'settings.local.recommended': 'Model đề xuất:',
    'settings.local.noRecommended': 'Chưa có đề xuất',
    'settings.local.machine': 'Cấu hình máy',
    'settings.local.running': 'Đang chạy:',
    'settings.local.cpuOnly': 'Chỉ CPU',
    'settings.local.notRunning': 'Chưa chạy',
    'settings.data.privacy': 'Quyền riêng tư',
    'settings.data.format': 'Định dạng gói',
    'settings.data.export': 'Xuất trò chơi',
    'settings.data.import': 'Nhập gói .egame',
    'settings.tasks.refresh': 'Làm mới',
    'settings.tasks.verifyRuntime': 'Xác minh runtime',
    'settings.tasks.loading': 'Đang tải danh sách tác vụ…',
    'settings.diag.export': 'Xuất gói chẩn đoán',
    'settings.diag.openFolder': 'Mở thư mục log',
    'settings.diag.clear': 'Xóa log',
    'settings.diag.reading': 'Đang đọc thư mục log…',
    'settings.summary.title': 'Tóm tắt cấu hình',
    'settings.summary.provider': 'Nhà cung cấp AI',
    'settings.summary.tone': 'Giọng điệu',
    'settings.summary.interface': 'Giao diện',
    'settings.summary.audience': 'Đối tượng',
    'settings.summary.installed': '✓ Đã cài',
    'settings.summary.notInstalled': '○ Chưa cài',
    'settings.summary.audience.child': 'Trẻ em',
    'settings.summary.audience.adult': 'Người lớn',
    'settings.summary.audience.teen': 'Học sinh',
    'settings.quick.title': 'Liên kết nhanh',
    'settings.quick.create': 'Tạo trò chơi từ giáo án',
    'settings.quick.library': 'Thư viện trò chơi',
    'settings.quick.projects': 'Dự án của tôi',
    'lg.pageTitle': 'Bài học trò chơi',
    'lg.countSaved': '{n} bài học đã lưu',
    'lg.newLesson': '＋ Tạo bài học mới',
    'lg.newLessonTitle': 'Mở trang tạo bài học: từ giáo án, bằng chữ dán, hoặc ghép trò có sẵn',
    'lg.loading': 'Đang tải danh sách bài học…',
    'lg.loadError': 'Chưa đọc được bài học',
    'lg.emptyTitle': 'Chưa có bài học trò chơi nào',
    'lg.emptyBody': 'Một bài học gồm nhiều chặng, mỗi chặng là một trò chơi có sẵn. Giáo viên chạy chặng nào cũng được, không phải theo thứ tự.',
    'lg.openLesson': 'Mở bài học',
    'lg.delete': 'Xoá',
    'lg.startReplay': '▶ Chơi lại từ đầu',
    'lg.startContinue': '▶ Chơi tiếp',
    'lg.start': '▶ Bắt đầu',
    'lg.guide': '📖 Hướng dẫn',
    'lg.summary': '🏆 Tổng kết',
    'lg.nextStageArrow': 'Chặng kế tiếp: ',
    'lg.stagesDone': ' chặng đã xong',
    'lg.noStages': 'Bài học chưa có chặng nào.',
    'lg.enterStage': '▶ Vào chặng',
    'lg.replay': '↻ Chơi lại',
    'lg.resume': '▶ Tiếp tục',
    'lg.enter.quiz': '⚔️ Vào đấu trường',
    'lg.enter.scenario': '🎭 Vào tình huống',
    'lg.enter.matching': '🧩 Ghép cặp',
    'lg.enter.treasure': '🗝️ Giải mã kho báu',
    'lg.enter.race': '🏁 Vào đường đua',
    'lg.noOpenTitle': 'Chưa mở bài học',
    'lg.noOpenBody': 'Hãy mở một bài học từ danh sách.',
    'lg.backToList': 'Về danh sách bài học',
    'lg.stageBadge': 'CHẶNG {n}',
    'lg.stageMinutes': '{n} phút',
    'lg.stageScore': '{score} điểm',
  },
  en: {
    'nav.library': 'Game library',
    'nav.createWizard': 'Create from lesson plan',
    'nav.create': 'Create a game',
    'nav.lessonGames': 'Game lessons',
    'nav.lessonPlans': 'Lesson plans',
    'nav.myProjects': 'My projects',
    'nav.sessions': 'Results history',
    'nav.settings': 'Settings',
    'settings.tab.ai': 'AI providers',
    'settings.tab.teaching': 'Teaching style',
    'settings.tab.interface': 'Appearance',
    'settings.tab.tasks': 'AI tasks',
    'settings.tab.diagnostics': 'Troubleshooting (logs)',
    'settings.tab.about': 'About and updates',
    'settings.language': 'LANGUAGE',
    'settings.languageHint': 'Applied to navigation and Settings first; text that is not translated yet stays in Vietnamese.',
    'settings.theme': 'THEME',
    'settings.theme.light': 'Light',
    'settings.theme.dark': 'Dark',
    'settings.theme.system': 'Follow system',
    'settings.audience': 'PLAYER AUDIENCE',
    'settings.audience.child': 'Children · big rounded text',
    'settings.audience.teen': 'Students · default',
    'settings.audience.adult': 'Adults · restrained',
    'settings.largeText': 'Large text while playing',
    'settings.sound': 'Sound',
    'settings.dataOnDevice': 'Data on this device',
    'settings.save': 'Save changes',
    'toast.settingsSaved': 'Settings saved.',
    'library.selectOne': 'Select this game',
    'library.selectGame': 'Select {name}',
    'play.fullscreenHint': 'F11 fullscreen · Esc back',
    'play.present': 'Present',
    'play.close': 'Close game',
    'template.quiz': 'Knowledge Arena',
    'template.scenario': 'Situation Challenge',
    'template.matching': 'Knowledge Match',
    'template.treasure': 'Treasure Hunt',
    'template.race': 'Conquest Race',
    'template.default': 'Learning game',
    'template.connection': 'Knowledge Constellation',
    'library.searchPlaceholder': 'Search by name, subject, grade…',
    'library.filterAll': 'All types',
    'library.count': '{n} games',
    'library.import': 'Import .egame package',
    'library.emptyTitle': 'No games found',
    'library.emptyDesc': 'Try another keyword or create a new game.',
    'library.selectAllPage': 'Select all on this page',
    'library.selectedCount': '{n} games selected',
    'library.selectHint': 'Or tick individual games to delete several at once',
    'library.deleteSelected': 'Delete selected',
    'library.clearSelection': 'Clear selection',
    'library.pager': 'Page {page}/{pages} · {total} games · {size} per page',
    'library.prev': 'Prev',
    'library.next': 'Next',
    'card.playNow': 'Play now',
    'card.playLan': 'Play on LAN',
    'card.edit': 'Edit',
    'card.export': 'Export game',
    'card.delete': 'Delete',
    'card.defaultDesc': 'Interactive learning game, playable offline.',
    'card.noSubject': 'No subject',
    'card.grade': 'Grade {grade}',
    'card.anyGrade': 'All grades',
    'card.questionCount': '{n} questions',
    'card.lesson': 'Lesson',
    'card.playFullscreen': 'Play fullscreen',
    'card.modeClassic': 'Mode: Classic',
    'card.modeHouse': 'Mode: Build a house',
    'card.moreOptions': 'More options',
    'play.kicker.scenario': 'REAL-LIFE SITUATION',
    'play.kicker.fill': 'FILL IN THE MISSING WORD',
    'play.kicker.short': 'SHORT ANSWER',
    'play.kicker.truefalse': 'TRUE OR FALSE',
    'play.hint': 'Hint',
    'play.hintOpen': 'Hint opened',
    'play.hintPrefix': 'Hint: {text}',
    'play.reveal': 'Show answer',
    'play.revealDone': 'Answer shown',
    'play.revealNote': 'answer {answer} · not scored',
    'play.answerIs': 'This answer is {answer}. Not scored.',
    'play.placeholderFill': 'Type the missing word or phrase…',
    'play.placeholderShort': 'Type a short answer (up to 5 words)…',
    'play.submit': 'Answer',
    'play.needAnswer': 'Type an answer first.',
    'play.next': 'Continue →',
    'play.nextQuestion': 'Next question →',
    'play.nextSituation': 'Next situation →',
    'play.seeResults': 'See results →',
    'play.skipQuestion': 'Skip this question →',
    'play.correct': '✓ Correct!',
    'play.incorrect': '✕ Not quite.',
    'play.notYet': '✕ Not yet.',
    'play.correctAnswerIs': 'Correct answer:',
    'play.explain': 'Explanation',
    'play.explainDecision': 'Why this decision',
    'play.reviewLesson': 'Review the lesson content.',
    'play.optionWrong': 'The chosen option is not correct.',
    'play.yourAnswer': 'Your answer: “{answer}”.',
    'result.decisionCorrect': 'Correct decisions',
    'result.answersCorrect': 'Correct answers',
    'result.time': 'Time',
    'result.maxScore': 'Max score',
    'result.complete': 'CHALLENGE COMPLETE',
    'play.decisionRecorded': 'Decision recorded.',
    'play.answerMarked': 'The correct answer is marked.',
    'play.answerNotShown': 'This answer does not reveal the correct one.',
    'result.excellent': 'Excellent!',
    'result.good': 'Well done!',
    'result.keepGoing': 'Keep going!',
    'result.score': '{score} points',
    'result.decisionSummary': 'Completed {n} decisions · {percent}% of max score',
    'result.answerSummary': 'Answered {correct}/{total} correctly · {percent}% of max score',
    'result.savingAuto': 'Saving result…',
    'result.savedAuto': 'Result saved automatically at {time}.',
    'result.close': 'Close',
    'result.replay': '↻ Play again',
    'result.saving': 'Saving…',
    'result.scoreOutOf': '{score} / {max} points',
    'result.renamePlayer': '✎ Rename player',
    'result.retrySave': 'Retry saving',
    'settings.ai.ready': '✓ Ready',
    'settings.ai.configured': '● Configured',
    'settings.ai.failing': 'Failing',
    'settings.ai.notConfigured': '○ Not configured',
    'settings.ai.modelName': 'MODEL NAME',
    'settings.ai.modelNamePlaceholder': 'Model name',
    'settings.ai.keySaved': 'Key saved',
    'settings.ai.keyPlaceholderSaved': 'Key saved — type a new key to replace',
    'settings.ai.keyPlaceholderNew': 'Enter the provider key',
    'settings.ai.keyPlaceholderOptional': 'Key (optional)',
    'settings.ai.test': 'Test connection',
    'settings.ai.saveKey': 'Save key',
    'settings.ai.clearKey': 'Clear key',
    'settings.ai.localOnlyBadge': 'Not used in game creation yet',
    'settings.ai.localNotInstalled': '○ Not fully installed',
    'settings.ai.cloudReadyCount': '{n}/{m} ready',
    'settings.ai.noApiKey': 'No API key',
    'settings.pageTitle': 'App settings',
    'settings.tabStripAria': 'Settings sections',
    'settings.toneChip': 'Tone: {tone}',
    'settings.themeChip': 'Theme: {label}',
    'settings.tone.formal': 'Formal',
    'settings.tone.friendly': 'Friendly',
    'settings.tone.witty': 'Witty',
    'settings.tone.inspiring': 'Inspiring',
    'settings.toneLabel': 'TONE',
    'settings.humorLabel': 'HUMOUR LEVEL',
    'settings.humor.none': 'No humour',
    'settings.humor.medium': 'Moderate',
    'settings.humor.lots': 'Lots of playful images',
    'settings.visualLabel': 'ART STYLE',
    'settings.visual.modern': 'Modern and lively',
    'settings.visual.cartoon': 'Hand-drawn cartoon',
    'settings.visual.scifi': 'Science fiction',
    'settings.visual.fairy': 'Classic fairy tale',
    'settings.notesLabel': 'NOTES FOR THE AI',
    'settings.examplesLabel': 'FAVOURITE EXAMPLES &amp; SCENARIOS',
    'settings.local.modelLabel': 'SELECTED MODEL',
    'settings.local.backendLabel': 'LOCAL AI PROCESSOR',
    'settings.local.backendAuto': 'CPU — default, recommended',
    'settings.local.backendCpu': 'CPU only — most stable',
    'settings.local.backendVulkan': 'Integrated GPU (Vulkan) — experimental, usually slower than CPU',
    'settings.local.verify': 'Verify model and runtime',
    'settings.local.download': 'Download / verify model and runtime',
    'settings.local.delete': 'Delete model from this machine',
    'settings.local.reset': 'Set up the AI again from scratch',
    'settings.local.verified': 'Model and runtime are verified.',
    'settings.local.firstDownload': 'The first download needs internet; after that the local AI can run offline.',
    'settings.local.recommended': 'Recommended model:',
    'settings.local.noRecommended': 'No recommendation yet',
    'settings.local.machine': 'Machine specs',
    'settings.local.running': 'Running:',
    'settings.local.cpuOnly': 'CPU only',
    'settings.local.notRunning': 'Not running',
    'settings.data.privacy': 'Privacy',
    'settings.data.format': 'Package format',
    'settings.data.export': 'Export games',
    'settings.data.import': 'Import a .egame package',
    'settings.tasks.refresh': 'Refresh',
    'settings.tasks.verifyRuntime': 'Verify runtime',
    'settings.tasks.loading': 'Loading tasks…',
    'settings.diag.export': 'Export diagnostics package',
    'settings.diag.openFolder': 'Open log folder',
    'settings.diag.clear': 'Clear log',
    'settings.diag.reading': 'Reading the log folder…',
    'settings.summary.title': 'Configuration summary',
    'settings.summary.provider': 'AI provider',
    'settings.summary.tone': 'Tone',
    'settings.summary.interface': 'Interface',
    'settings.summary.audience': 'Audience',
    'settings.summary.installed': '✓ Installed',
    'settings.summary.notInstalled': '○ Not installed',
    'settings.summary.audience.child': 'Children',
    'settings.summary.audience.adult': 'Adults',
    'settings.summary.audience.teen': 'Students',
    'settings.quick.title': 'Quick links',
    'settings.quick.create': 'Create a game from a lesson plan',
    'settings.quick.library': 'Game library',
    'settings.quick.projects': 'My projects',
    'lg.pageTitle': 'Lesson games',
    'lg.countSaved': '{n} saved lessons',
    'lg.newLesson': '＋ New lesson',
    'lg.newLessonTitle': 'Open the lesson builder: from a lesson plan, pasted text, or existing games',
    'lg.loading': 'Loading lessons…',
    'lg.loadError': 'Could not load lessons',
    'lg.emptyTitle': 'No lesson games yet',
    'lg.emptyBody': 'A lesson is made of stages, each stage is an existing game. Teachers can run any stage, in any order.',
    'lg.openLesson': 'Open lesson',
    'lg.delete': 'Delete',
    'lg.startReplay': '▶ Start over',
    'lg.startContinue': '▶ Continue',
    'lg.start': '▶ Start',
    'lg.guide': '📖 Guide',
    'lg.summary': '🏆 Summary',
    'lg.nextStageArrow': 'Next stage: ',
    'lg.stagesDone': ' stages done',
    'lg.noStages': 'This lesson has no stages yet.',
    'lg.enterStage': '▶ Enter stage',
    'lg.replay': '↻ Play again',
    'lg.resume': '▶ Continue',
    'lg.enter.quiz': '⚔️ Enter the arena',
    'lg.enter.scenario': '🎭 Enter the scenario',
    'lg.enter.matching': '🧩 Match pairs',
    'lg.enter.treasure': '🗝️ Crack the treasure code',
    'lg.enter.race': '🏁 Start the race',
    'lg.noOpenTitle': 'No lesson open',
    'lg.noOpenBody': 'Open a lesson from the list.',
    'lg.backToList': 'Back to the lesson list',
    'lg.stageBadge': 'STAGE {n}',
    'lg.stageMinutes': '{n} min',
    'lg.stageScore': '{score} points',
  },
};

/** Ngôn ngữ đang áp dụng (đọc từ settings; mặc định 'vi'). */
function i18nNormalize(code) {
  const value = String(code || '').toLowerCase();
  if (!value) return I18N_DEFAULT;
  if (value.startsWith('vi')) return 'vi';
  if (value.startsWith('en')) return 'en';
  const hit = I18N_LANGUAGES.find(lang => lang.code === value);
  return hit ? hit.code : I18N_DEFAULT;
}

function currentLocale() {
  try {
    return i18nNormalize(state && state.settings && state.settings.preferences && state.settings.preferences.language);
  } catch (e) {
    return I18N_DEFAULT;
  }
}

/** `t('key', { name: 'An' })` — thiếu ở ngôn ngữ đang chọn thì rơi về tiếng Việt, thiếu nữa thì trả khoá. */
function t(key, vars) {
  const pack = I18N_PACKS[currentLocale()] || {};
  const base = I18N_PACKS[I18N_DEFAULT] || {};
  let text = pack[key];
  if (typeof text !== 'string') text = base[key];
  if (typeof text !== 'string') text = String(key);
  if (vars && typeof vars === 'object') {
    text = text.replace(/\{(\w+)\}/g, (whole, name) => (name in vars ? String(vars[name]) : whole));
  }
  return text;
}

/**
 * Như `t()` nhưng có chuỗi Việt DỰ PHÒNG ngay tại chỗ gọi — dùng cho chữ tĩnh trong template
 * (khi thiếu khoá ở cả hai bảng thì in đúng chữ Việt cũ, không in khoá ra màn hình).
 */
function i18nText(key, fallback, vars) {
  const pack = I18N_PACKS[currentLocale()] || {};
  const base = I18N_PACKS[I18N_DEFAULT] || {};
  if (typeof pack[key] !== 'string' && typeof base[key] !== 'string') return fallback;
  return t(key, vars);
}

/** Đặt <html lang> + data-locale và dịch mọi chỗ có `data-i18n` (chữ tĩnh trong index.html). */
function applyLocale(pref) {
  const code = i18nNormalize(pref);
  const meta = I18N_LANGUAGES.find(lang => lang.code === code) || I18N_LANGUAGES[0];
  if (typeof document === 'undefined' || !document.documentElement) return code;
  document.documentElement.lang = meta.tag;
  document.documentElement.dataset.locale = code;
  document.querySelectorAll('[data-i18n]').forEach(node => {
    const key = node.getAttribute('data-i18n');
    if (!key) return;
    const text = t(key);
    if (node.textContent !== text) node.textContent = text;
  });
  // title="..." cũng cần dịch cho khớp phần chữ nhìn thấy (tooltip).
  document.querySelectorAll('[data-i18n-title]').forEach(node => {
    const key = node.getAttribute('data-i18n-title');
    if (key) node.title = t(key);
  });
  // #477 — nút chọn ngôn ngữ ở thanh bên: đổ danh sách một lần rồi đồng bộ giá trị.
  const quick = typeof document.getElementById === 'function' ? document.getElementById('languageQuickPick') : null;
  if (quick) {
    if (!quick.options || quick.options.length !== I18N_LANGUAGES.length) {
      quick.innerHTML = I18N_LANGUAGES.map(lang => `<option value="${lang.code}">${lang.label}</option>`).join('');
    }
    if (quick.value !== code) quick.value = code;
  }
  return code;
}

/**
 * Đổi ngôn ngữ: cập nhật state, ghi settings (merge ở Rust), áp ngay, rồi vẽ lại nếu có `render`.
 * Ghi `preferences` ĐẦY ĐỦ (spread) vì `saveSettings` thay cả object `preferences`, không trộn từng khoá.
 */
async function setLocale(code, options = {}) {
  const next = i18nNormalize(code);
  if (!state.settings || typeof state.settings !== 'object') state.settings = {};
  const prefs = { ...(state.settings.preferences || {}), language: next };
  state.settings.preferences = prefs;
  try {
    const saved = await desktop.call('saveSettings', { preferences: prefs });
    if (saved && saved.settings) state.settings = saved.settings;
  } catch (error) {
    if (typeof toast === 'function') toast('Không lưu được ngôn ngữ: ' + ((error && error.message) || 'lỗi không xác định'));
  }
  applyLocale(next);
  if (options.render !== false && typeof render === 'function') render();
  return next;
}
