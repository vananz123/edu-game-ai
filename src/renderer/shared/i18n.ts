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

/** Danh sách ngôn ngữ: mã ngắn (dùng trong settings + `t`), tên tự gọi, thẻ BCP-47 cho <html lang>. */
const I18N_LANGUAGES = [
  { code: 'vi', label: 'Tiếng Việt', tag: 'vi-VN' },
  { code: 'en', label: 'English', tag: 'en' },
  { code: 'zh', label: '简体中文', tag: 'zh-CN' },
  { code: 'ja', label: '日本語', tag: 'ja' },
  { code: 'ko', label: '한국어', tag: 'ko' },
  { code: 'th', label: 'ไทย', tag: 'th' }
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
    'card.moreOptions': 'Thêm lựa chọn'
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
    'card.moreOptions': 'More options'
  },
  zh: {
    'nav.library': '游戏库',
    'nav.createWizard': '从教案创建',
    'nav.create': '创建游戏',
    'nav.lessonGames': '游戏课程',
    'nav.lessonPlans': '教案',
    'nav.myProjects': '我的项目',
    'nav.sessions': '成绩记录',
    'nav.settings': '设置',
    'settings.tab.ai': 'AI 提供商',
    'settings.tab.teaching': '教学风格',
    'settings.tab.interface': '界面',
    'settings.tab.tasks': 'AI 任务',
    'settings.tab.diagnostics': '故障诊断（日志）',
    'settings.tab.about': '关于与更新',
    'settings.language': '语言',
    'settings.languageHint': '先应用于导航栏和设置页；尚未翻译的内容仍显示为越南语。',
    'settings.theme': '主题',
    'settings.theme.light': '浅色',
    'settings.theme.dark': '深色',
    'settings.theme.system': '跟随系统',
    'settings.audience': '玩家对象',
    'settings.audience.child': '儿童 · 大号圆角字体',
    'settings.audience.teen': '学生 · 默认',
    'settings.audience.adult': '成人 · 简洁',
    'settings.largeText': '游玩时使用大字体',
    'settings.sound': '声音',
    'settings.dataOnDevice': '本机数据',
    'settings.save': '保存更改',
    'toast.settingsSaved': '设置已保存。',
    'library.selectOne': '选择此游戏',
    'library.selectGame': '选择 {name}',
    'play.fullscreenHint': 'F11 全屏 · Esc 返回',
    'play.present': '投屏',
    'play.close': '关闭游戏',
    'template.quiz': '知识竞技场',
    'template.scenario': '情境挑战',
    'template.matching': '知识配对',
    'template.treasure': '寻宝解码',
    'template.race': '征服赛道',
    'template.default': '学习游戏',
    'template.connection': '知识星座',
    'library.searchPlaceholder': '按名称、科目、年级搜索…',
    'library.filterAll': '所有类型',
    'library.count': '{n} 个游戏',
    'library.import': '导入 .egame 包',
    'library.emptyTitle': '未找到游戏',
    'library.emptyDesc': '试试其他关键词或创建新游戏。',
    'library.selectAllPage': '选择本页全部',
    'library.selectedCount': '已选 {n} 个游戏',
    'library.selectHint': '也可以逐个勾选游戏一起删除',
    'library.deleteSelected': '删除所选',
    'library.clearSelection': '取消选择',
    'library.pager': '第 {page}/{pages} 页 · 共 {total} 个游戏 · 每页 {size} 个',
    'library.prev': '上一页',
    'library.next': '下一页',
    'card.playNow': '立即开始',
    'card.playLan': '局域网联机',
    'card.edit': '编辑',
    'card.export': '导出游戏',
    'card.delete': '删除',
    'card.defaultDesc': '互动学习游戏，可离线游玩。',
    'card.noSubject': '未设科目',
    'card.grade': '{grade} 年级',
    'card.anyGrade': '所有年级',
    'card.questionCount': '{n} 题',
    'card.lesson': '课程',
    'card.playFullscreen': '全屏游玩',
    'card.modeClassic': '玩法：经典',
    'card.modeHouse': '玩法：盖房子',
    'card.moreOptions': '更多选项'
  },
  ja: {
    'nav.library': 'ゲームライブラリ',
    'nav.createWizard': '教案から作成',
    'nav.create': 'ゲームを作成',
    'nav.lessonGames': 'ゲームレッスン',
    'nav.lessonPlans': '教案',
    'nav.myProjects': 'マイプロジェクト',
    'nav.sessions': '結果の履歴',
    'nav.settings': '設定',
    'settings.tab.ai': 'AI プロバイダー',
    'settings.tab.teaching': '授業スタイル',
    'settings.tab.interface': '外観',
    'settings.tab.tasks': 'AI タスク',
    'settings.tab.diagnostics': 'トラブル診断（ログ）',
    'settings.tab.about': '情報とアップデート',
    'settings.language': '言語',
    'settings.languageHint': 'まずナビゲーションと設定に適用されます。未翻訳の部分はベトナム語のままです。',
    'settings.theme': 'テーマ',
    'settings.theme.light': 'ライト',
    'settings.theme.dark': 'ダーク',
    'settings.theme.system': 'システムに合わせる',
    'settings.audience': 'プレイヤー層',
    'settings.audience.child': '子ども · 大きく丸い文字',
    'settings.audience.teen': '生徒 · 既定',
    'settings.audience.adult': '大人 · 控えめ',
    'settings.largeText': 'プレイ中は大きな文字',
    'settings.sound': 'サウンド',
    'settings.dataOnDevice': 'この端末のデータ',
    'settings.save': '変更を保存',
    'toast.settingsSaved': '設定を保存しました。',
    'library.selectOne': 'このゲームを選択',
    'library.selectGame': '{name} を選択',
    'play.fullscreenHint': 'F11 全画面 · Esc 戻る',
    'play.present': '投影',
    'play.close': 'ゲームを閉じる',
    'template.quiz': '知識アリーナ',
    'template.scenario': 'シチュエーション挑戦',
    'template.matching': '知識マッチング',
    'template.treasure': '宝探し',
    'template.race': '征服レース',
    'template.default': '学習ゲーム',
    'template.connection': '知識の星座',
    'library.searchPlaceholder': '名前・教科・学年で検索…',
    'library.filterAll': 'すべての種類',
    'library.count': '{n} 個のゲーム',
    'library.import': '.egame パッケージを読み込む',
    'library.emptyTitle': 'ゲームが見つかりません',
    'library.emptyDesc': '別のキーワードを試すか、新しいゲームを作成してください。',
    'library.selectAllPage': 'このページをすべて選択',
    'library.selectedCount': '{n} 個選択中',
    'library.selectHint': 'または個別に選んでまとめて削除',
    'library.deleteSelected': '選択を削除',
    'library.clearSelection': '選択を解除',
    'library.pager': '{page}/{pages} ページ · {total} ゲーム · 1 ページ {size} 件',
    'library.prev': '前へ',
    'library.next': '次へ',
    'card.playNow': '今すぐプレイ',
    'card.playLan': 'LAN でプレイ',
    'card.edit': '編集',
    'card.export': 'ゲームを書き出す',
    'card.delete': '削除',
    'card.defaultDesc': 'オフラインでも遊べるインタラクティブな学習ゲーム。',
    'card.noSubject': '教科未設定',
    'card.grade': '学年 {grade}',
    'card.anyGrade': '全年齢',
    'card.questionCount': '{n} 問',
    'card.lesson': 'レッスン',
    'card.playFullscreen': '全画面でプレイ',
    'card.modeClassic': '遊び方：クラシック',
    'card.modeHouse': '遊び方：家づくり',
    'card.moreOptions': 'その他のオプション'
  },
  ko: {
    'nav.library': '게임 보관함',
    'nav.createWizard': '교안으로 만들기',
    'nav.create': '게임 만들기',
    'nav.lessonGames': '게임 수업',
    'nav.lessonPlans': '교안',
    'nav.myProjects': '내 프로젝트',
    'nav.sessions': '결과 기록',
    'nav.settings': '설정',
    'settings.tab.ai': 'AI 제공업체',
    'settings.tab.teaching': '수업 스타일',
    'settings.tab.interface': '화면',
    'settings.tab.tasks': 'AI 작업',
    'settings.tab.diagnostics': '문제 진단(로그)',
    'settings.tab.about': '정보 및 업데이트',
    'settings.language': '언어',
    'settings.languageHint': '먼저 탐색과 설정에 적용됩니다. 아직 번역되지 않은 내용은 베트남어로 표시됩니다.',
    'settings.theme': '테마',
    'settings.theme.light': '라이트',
    'settings.theme.dark': '다크',
    'settings.theme.system': '시스템 설정 따르기',
    'settings.audience': '플레이어 대상',
    'settings.audience.child': '어린이 · 큰 둥근 글꼴',
    'settings.audience.teen': '학생 · 기본',
    'settings.audience.adult': '성인 · 절제',
    'settings.largeText': '플레이 중 큰 글자',
    'settings.sound': '소리',
    'settings.dataOnDevice': '이 기기의 데이터',
    'settings.save': '변경 저장',
    'toast.settingsSaved': '설정을 저장했습니다.',
    'library.selectOne': '이 게임 선택',
    'library.selectGame': '{name} 선택',
    'play.fullscreenHint': 'F11 전체 화면 · Esc 뒤로',
    'play.present': '화면 송출',
    'play.close': '게임 닫기',
    'template.quiz': '지식 아레나',
    'template.scenario': '상황 도전',
    'template.matching': '지식 짝짓기',
    'template.treasure': '보물찾기',
    'template.race': '정복 레이스',
    'template.default': '학습 게임',
    'template.connection': '지식 별자리',
    'library.searchPlaceholder': '이름, 과목, 학년으로 검색…',
    'library.filterAll': '모든 유형',
    'library.count': '{n}개 게임',
    'library.import': '.egame 패키지 가져오기',
    'library.emptyTitle': '게임을 찾을 수 없습니다',
    'library.emptyDesc': '다른 검색어를 쓰거나 새 게임을 만드세요.',
    'library.selectAllPage': '이 페이지 전체 선택',
    'library.selectedCount': '{n}개 선택됨',
    'library.selectHint': '또는 개별 게임을 선택해 한 번에 삭제',
    'library.deleteSelected': '선택 삭제',
    'library.clearSelection': '선택 해제',
    'library.pager': '{page}/{pages} 페이지 · 게임 {total}개 · 페이지당 {size}개',
    'library.prev': '이전',
    'library.next': '다음',
    'card.playNow': '지금 플레이',
    'card.playLan': 'LAN 플레이',
    'card.edit': '편집',
    'card.export': '게임 내보내기',
    'card.delete': '삭제',
    'card.defaultDesc': '오프라인에서도 플레이 가능한 인터랙티브 학습 게임.',
    'card.noSubject': '과목 없음',
    'card.grade': '{grade}학년',
    'card.anyGrade': '전 학년',
    'card.questionCount': '{n}문제',
    'card.lesson': '수업',
    'card.playFullscreen': '전체 화면으로 플레이',
    'card.modeClassic': '방식: 클래식',
    'card.modeHouse': '방식: 집 짓기',
    'card.moreOptions': '더 보기'
  },
  th: {
    'nav.library': 'คลังเกม',
    'nav.createWizard': 'สร้างจากแผนการสอน',
    'nav.create': 'สร้างเกม',
    'nav.lessonGames': 'บทเรียนเกม',
    'nav.lessonPlans': 'แผนการสอน',
    'nav.myProjects': 'โปรเจกต์ของฉัน',
    'nav.sessions': 'ประวัติผลลัพธ์',
    'nav.settings': 'การตั้งค่า',
    'settings.tab.ai': 'ผู้ให้บริการ AI',
    'settings.tab.teaching': 'สไตล์การสอน',
    'settings.tab.interface': 'ลักษณะการแสดงผล',
    'settings.tab.tasks': 'งานที่ใช้ AI',
    'settings.tab.diagnostics': 'การวินิจฉัยปัญหา (บันทึก)',
    'settings.tab.about': 'เกี่ยวกับและอัปเดต',
    'settings.language': 'ภาษา',
    'settings.languageHint': 'ใช้กับแถบนำทางและการตั้งค่าก่อน ส่วนที่ยังไม่ได้แปลจะแสดงเป็นภาษาเวียดนาม',
    'settings.theme': 'ธีม',
    'settings.theme.light': 'สว่าง',
    'settings.theme.dark': 'มืด',
    'settings.theme.system': 'ตามระบบ',
    'settings.audience': 'กลุ่มผู้เล่น',
    'settings.audience.child': 'เด็ก · ตัวอักษรใหญ่โค้งมน',
    'settings.audience.teen': 'นักเรียน · ค่าเริ่มต้น',
    'settings.audience.adult': 'ผู้ใหญ่ · เรียบง่าย',
    'settings.largeText': 'ตัวอักษรใหญ่ขณะเล่น',
    'settings.sound': 'เสียง',
    'settings.dataOnDevice': 'ข้อมูลในเครื่อง',
    'settings.save': 'บันทึกการเปลี่ยนแปลง',
    'toast.settingsSaved': 'บันทึกการตั้งค่าแล้ว',
    'library.selectOne': 'เลือกเกมนี้',
    'library.selectGame': 'เลือก {name}',
    'play.fullscreenHint': 'F11 เต็มจอ · Esc กลับ',
    'play.present': 'นำเสนอ',
    'play.close': 'ปิดเกม',
    'template.quiz': 'สนามความรู้',
    'template.scenario': 'ความท้าทายสถานการณ์',
    'template.matching': 'จับคู่ความรู้',
    'template.treasure': 'ล่าสมบัติ',
    'template.race': 'สนามแข่งพิชิต',
    'template.default': 'เกมการเรียนรู้',
    'template.connection': 'กลุ่มดาวความรู้',
    'library.searchPlaceholder': 'ค้นหาด้วยชื่อ วิชา ชั้น…',
    'library.filterAll': 'ทุกประเภท',
    'library.count': '{n} เกม',
    'library.import': 'นำเข้าแพ็กเกจ .egame',
    'library.emptyTitle': 'ไม่พบเกม',
    'library.emptyDesc': 'ลองคำอื่นหรือสร้างเกมใหม่',
    'library.selectAllPage': 'เลือกทั้งหมดในหน้านี้',
    'library.selectedCount': 'เลือก {n} เกมแล้ว',
    'library.selectHint': 'หรือเลือกทีละเกมเพื่อลบหลายเกมพร้อมกัน',
    'library.deleteSelected': 'ลบที่เลือก',
    'library.clearSelection': 'ยกเลิกการเลือก',
    'library.pager': 'หน้า {page}/{pages} · {total} เกม · {size} ต่อหน้า',
    'library.prev': 'ก่อนหน้า',
    'library.next': 'ถัดไป',
    'card.playNow': 'เล่นเลย',
    'card.playLan': 'เล่นผ่าน LAN',
    'card.edit': 'แก้ไข',
    'card.export': 'ส่งออกเกม',
    'card.delete': 'ลบ',
    'card.defaultDesc': 'เกมการเรียนรู้แบบโต้ตอบ เล่นออฟไลน์ได้',
    'card.noSubject': 'ยังไม่ระบุวิชา',
    'card.grade': 'ชั้น {grade}',
    'card.anyGrade': 'ทุกระดับชั้น',
    'card.questionCount': '{n} ข้อ',
    'card.lesson': 'บทเรียน',
    'card.playFullscreen': 'เล่นเต็มจอ',
    'card.modeClassic': 'โหมด: คลาสสิก',
    'card.modeHouse': 'โหมด: สร้างบ้าน',
    'card.moreOptions': 'ตัวเลือกเพิ่มเติม'
  }
};

/** Ngôn ngữ đang áp dụng (đọc từ settings; mặc định 'vi'). */
function i18nNormalize(code) {
  const value = String(code || '').toLowerCase();
  if (!value) return I18N_DEFAULT;
  if (value.startsWith('zh')) return 'zh';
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
