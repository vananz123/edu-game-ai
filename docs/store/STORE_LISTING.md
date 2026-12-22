# Microsoft Store — Store listing (Tiếng Việt + English)

Bản nháp văn bản để dán vào Partner Center → **Products → EduGame Studio → Store listings**.
Hai ngôn ngữ: **Tiếng Việt (vi-VN)** và **English (en-US)**. Tên sản phẩm/khoá identity do gói MSIX quyết định
(`VANAN.edugamestudio`, hiển thị **EduGame Studio**).

Giới hạn của Store (mô tả ngắn ≤ 270 ký tự; mô tả ≤ 10.000; tính năng ≤ 20 mục × ≤ 200 ký tự; có gì mới ≤ 1.500;
từ khoá ≤ 7 × ≤ 30 ký tự) được kiểm tự động bằng `npm run check:store-listing`.

Terms used below match the app's own i18n keys (#474–#483): templates are **Đấu trường kiến thức / Thử thách tình huống /
Ghép cặp kiến thức / Giải mã kho báu / Đường đua chinh phục / Chòm sao tri thức**.

---

## 1. Tiếng Việt (vi-VN)

### Tên hiển thị
EduGame Studio

### Mô tả ngắn (tối đa 270 ký tự)
Biến giáo án thành trò chơi lớp học trong vài phút: 6 kiểu trò chơi, bài học nhiều chặng, chơi hoàn toàn ngoại tuyến — dành cho giáo viên.

### Mô tả (tối đa 10.000 ký tự)
EduGame Studio giúp giáo viên biến giáo án và tài liệu bài dạy thành những trò chơi lớp học hấp dẫn — nhanh, đơn giản và dùng được khi không có mạng.

**TẠO TRÒ CHƠI TỪ GIÁO ÁN**
- Nhập tài liệu từ tệp TXT, MD, DOCX, PDF, PPTX, hoặc dán thẳng nội dung vào ô văn bản.
- Ứng dụng đọc nội dung, tách thành câu hỏi / tình huống và dựng trò chơi sẵn để mở chơi ngay.
- Không có mạng hay chưa có tài khoản AI: ứng dụng vẫn tự dựng bài học trực tiếp từ nội dung bạn nhập.
- Có thể bắt đầu từ trò chơi đã tạo trong Thư viện: ghép nhiều trò thành một bài học nhiều chặng.

**6 KIỂU TRÒ CHƠI**
- Đấu trường kiến thức: trắc nghiệm nhiều lựa chọn.
- Thử thách tình huống: tình huống thực tế, chọn cách xử lý, có phản hồi giải thích.
- Ghép cặp kiến thức: nối các cặp đúng.
- Giải mã kho báu: trả lời để mở khoá từng ô, đúng nhiều mở được kho báu.
- Đường đua chinh phục: trả lời nhanh để đưa đội/người về đích.
- Chòm sao tri thức: nối các ý đúng để hoàn thành chòm sao.
- Mỗi trò chơi có thể chọn cách tính điểm: cơ bản, tốc độ, theo độ khó, thi đấu đội, luyện tập.

**BÀI HỌC TRÒ CHƠI NHIỀU CHẶNG**
- Ghép nhiều trò chơi thành một chuỗi chặng của cùng một bài học.
- Giáo viên chạy chặng nào trước cũng được, hoặc bật "Chạy cả bài" để đi một mạch.
- Mỗi chặng lưu tiến trình riêng: đang dở hay đã hoàn thành, kèm điểm của lượt gần nhất.

**(CHƠI) NGOẠI TUYẾN & TRÌNH CHIẾU**
- Trò chơi và bài học đã lưu mở và chơi hoàn toàn ngoại tuyến — không cần Internet trong giờ lên lớp.
- Chế độ trình chiếu toàn màn hình: F11 để bật, Esc để quay lại, phím tắt điều khiển nhanh trên máy giáo viên.
- Có nút ẩn/hiện đáp án và phần giải thích ngay trong câu hỏi.

**DỮ LIỆU TRÊN MÁY, CHIA SẺ BẰNG TỆP .egame**
- Toàn bộ giáo án, trò chơi, bài học và kết quả lưu trong cơ sở dữ liệu SQLite ngay trên máy bạn.
- Xuất và nhập gói .egame để sao lưu hoặc chia sẻ với đồng nghiệp.
- Không bắt buộc đăng nhập, không có quảng cáo và không có SDK theo dõi.

**AI KHÔNG BẮT BUỘC**
- AI ngay trên máy (Qwen chạy bằng llama.cpp): sau khi tải model một lần, mọi thứ chạy nội bộ trên máy.
- AI đám mây (Google Gemini) nếu bạn muốn dùng — có thể nhập khoá API của riêng bạn.
- Ngôn ngữ giao diện: Tiếng Việt và English.

**CÓ CẦN AI KHÔNG?**
Không. Trò chơi đã lưu chơi được ngoại tuyến; AI chỉ cần thiết khi tạo nội dung mới. Hạn mức AI miễn phí có sẵn cho mỗi
giáo viên, và có gói trả phí nếu bạn cần thêm.

**DÀNH CHO HỌC SINH**
Trò chơi chạy ngay trên máy giáo viên và trình chiếu cho cả lớp, hoặc trong phòng máy; không cần cài ứng dụng khác
cho học sinh.

**CẤU HÌNH**
- Windows 10 (1809 trở lên) hoặc Windows 11, 64-bit.
- Microsoft Edge WebView2 Runtime (ứng dụng dùng WebView2 có sẵn trên Windows 11; Windows 10 tự cài nếu thiếu).
- Dung lượng trống khoảng 500 MB; dùng AI ngay trên máy cần thêm vài GB cho model.

Hãy cho chúng tôi biết bạn cần gì cho lớp của bạn — chúng tôi xây ứng dụng này cùng giáo viên.

### Tính năng (tối đa 20 mục, mỗi mục tối đa 200 ký tự)
1. Nhập giáo án từ TXT, MD, DOCX, PDF, PPTX hoặc dán nội dung, rồi dựng trò chơi chỉ trong vài phút.
2. 6 kiểu trò chơi: Đấu trường kiến thức, Thử thách tình huống, Ghép cặp, Giải mã kho báu, Đường đua, Chòm sao.
3. Bài học nhiều chặng: ghép nhiều trò chơi thành một buổi học, chạy từng chặng hoặc chạy cả bài.
4. Chơi hoàn toàn ngoại tuyến: trò chơi đã lưu mở và chơi được khi lớp mất mạng.
5. Chế độ trình chiếu toàn màn hình (F11), phím tắt nhanh, màn hình dành cho học sinh.
6. 5 cách tính điểm: cơ bản, tốc độ, theo độ khó, thi đấu đội, luyện tập.
7. AI tuỳ chọn: AI ngay trên máy (Qwen/llama.cpp) hoặc AI đám mây (Gemini) – không dùng cũng tạo được trò chơi.
8. Toàn bộ dữ liệu lưu trên máy bạn (SQLite); không quảng cáo, không SDK theo dõi.
9. Xuất/nhập gói .egame để sao lưu hoặc chia sẻ trò chơi với đồng nghiệp.
10. Giao diện hai thứ tiếng: Tiếng Việt và English.
11. Thống kê kết quả: điểm, thời gian, số câu đúng theo từng lượt chơi.
12. Tùy chỉnh phong cách dạy: giọng điệu, mức hài hước, phong cách mỹ thuật cho nội dung AI tạo.

### Có gì mới trong phiên bản này (tối đa 1.500 ký tự)
Phiên bản 0.5.14
- Giao diện đổi được ngôn ngữ: Tiếng Việt hoặc English, đổi ngay khi chọn ở đáy thanh bên hoặc trong Cài đặt.
- Trang Bài học trò chơi nói được tiếng Anh: danh sách, thanh bắt đầu, trang tạo bài học, tên loại trò, trạng thái chặng và hộp Tổng kết.
- Sửa lỗi màn kết quả ở tiếng Anh còn sót chữ "điểm".
- Các bản 0.5.13/0.5.14 bổ sung: dịch thanh điều hướng, Cài đặt, Thư viện, hộp chơi và màn kết quả trò chơi.

### Từ khoá (tối đa 7, mỗi từ tối đa 30 ký tự)
giáo án, trò chơi lớp học, dạy học, giáo viên, quiz, lesson plan, classroom game

### Thông tin bản quyền
© 2026 VANAN

### Liên hệ hỗ trợ
dovanan.bth2017@gmail.com

### Yêu cầu hệ thống (bổ sung)
Windows 10 (1809+) / Windows 11, x64. Microsoft Edge WebView2 Runtime. Dùng AI trên máy cần thêm 8 GB RAM và vài GB dung lượng cho model.

---

## 2. English (en-US)

### Display name
EduGame Studio

### Short description (max 270 characters)
Turn lesson plans into classroom games in minutes: 6 game types, multi-stage lessons, fully offline play — made for teachers.

### Description (max 10,000 characters)
EduGame Studio helps teachers turn lesson plans and lesson documents into engaging classroom games — quickly, simply, and working even without an internet connection.

**CREATE A GAME FROM A LESSON PLAN**
- Import a document from TXT, MD, DOCX, PDF or PPTX, or paste the text straight into the text box.
- The app reads the content, splits it into questions/scenarios and builds a ready-to-play game.
- No internet or no AI account: the app still builds the lesson directly from the content you entered.
- Or start from the games in your Library and combine several games into one multi-stage lesson.

**SIX GAME TYPES**
- Knowledge Arena: multiple-choice quiz.
- Scenario Challenge: everyday situations, choose the best response, with explanatory feedback.
- Knowledge Matching: match the correct pairs.
- Treasure Hunt: answer to unlock each tile, more correct answers unlock the treasure.
- Race to Victory: answer quickly to bring your team/player to the finish line.
- Knowledge Constellation: connect the right ideas to complete the constellation.
- Each game can use a scoring mode: basic, speed, by difficulty, team competition, practice.

**MULTI-STAGE LESSON GAMES**
- Combine several games into a sequence of stages within one lesson.
- Teachers can run any stage first, or turn on "Run the whole lesson" to go straight through.
- Each stage keeps its own progress: in progress or completed, with the last run's score.

**(PLAY) OFFLINE & PRESENTATION MODE**
- Saved games and lessons open and play fully offline — no internet needed during class.
- Fullscreen presentation mode: F11 to enter, Esc to go back, keyboard shortcuts on the teacher's computer.
- Reveal/hide answers and explanations right inside a question.

**DATA ON YOUR DEVICE, SHARED AS .egame FILES**
- All lesson plans, games, lessons and results are stored in a local SQLite database on your computer.
- Export and import .egame packages to back up or share with colleagues.
- No sign-in required, no ads, no tracking SDK.

**AI IS OPTIONAL**
- AI on your own computer (Qwen via llama.cpp): after downloading a model once, everything runs locally.
- Cloud AI (Google Gemini) if you want it — you can enter your own API key.
- Interface languages: Tiếng Việt and English.

**DO I NEED AI?**
No. Saved games play offline; AI is only needed to create new content. A free AI allowance is available for every teacher,
with a paid plan if you need more.

**FOR STUDENTS**
Games run on the teacher's computer and are presented to the whole class, or in the computer lab; students do not need
to install another app.

**SYSTEM REQUIREMENTS**
- Windows 10 (1809 or later) or Windows 11, 64-bit.
- Microsoft Edge WebView2 Runtime (WebView2 ships with Windows 11; Windows 10 installs it if missing).
- About 500 MB of free disk space; local AI needs a few more GB for the model.

Tell us what your class needs — we build this app with teachers.

### Product features (max 20 items, max 200 characters each)
1. Import lesson plans from TXT, MD, DOCX, PDF, PPTX or paste text, then build a game in minutes.
2. 6 game types: Knowledge Arena, Scenario Challenge, Matching, Treasure Hunt, Race to Victory, Knowledge Constellation.
3. Multi-stage lessons: combine several games into one session, run a single stage or the whole lesson.
4. Play fully offline: saved games open and play when the classroom has no internet.
5. Fullscreen presentation mode (F11), keyboard shortcuts, a screen made for students.
6. 5 scoring modes: basic, speed, by difficulty, team competition, practice.
7. Optional AI: on-device AI (Qwen/llama.cpp) or cloud AI (Gemini) — you can build games without any AI.
8. All data stays on your computer (SQLite); no ads, no tracking SDK.
9. Export/import .egame packages to back up or share games with colleagues.
10. Two interface languages: Tiếng Việt and English.
11. Result statistics: score, time, correct answers per play session.
12. Teaching style settings: tone, humour level, art style for AI-generated content.

### What's new in this version (max 1,500 characters)
Version 0.5.14
- The interface can switch languages: Tiếng Việt or English, applied immediately from the bottom of the sidebar or from Settings.
- The Lesson games page speaks English: the list, the start bar, the lesson builder, game type names, stage status and the Summary dialog.
- Fixed a leftover "điểm" on the English quiz result screen.
- Since 0.5.13: the navigation, Settings, Library, play dialog and quiz result screen are translated.

### Keywords (max 7, max 30 characters each)
lesson plan, classroom game, teacher, quiz, education, giáo án, dạy học

### Copyright / Trademark
© 2026 VANAN

### Support contact
dovanan.bth2017@gmail.com

### Additional system requirements
Windows 10 (1809+) / Windows 11, x64. Microsoft Edge WebView2 Runtime. On-device AI needs 8 GB RAM and a few GB of disk for the model.

---

## 2b. Icon & ảnh cho Store listing

| Tệp | Kích thước | Dùng cho |
|---|---|---|
| `docs/store/icon-300x300.png` | **300×300** PNG, 39.959 B | ô **icon 300×300** của Store listing (thu từ `src-tauri/icons/icon.png` 512×512 bằng LANCZOS, nền trắng như bộ icon gốc) |
| `src-tauri/icons/StoreLogo.png` | 50×50 | logo trong gói MSIX (`Assets/StoreLogo.png`) |
| `src-tauri/icons/Square44x44Logo.png` | 44×44 | taskbar/Start (trong gói) |
| `src-tauri/icons/Square150x150Logo.png` | 150×150 | tile Start (trong gói) |
| `src-tauri/icons/Square310x310Logo.png` | 310×310 | tile lớn (trong gói) |
| `src-tauri/icons/Wide310x150Logo.png` | 310×150 | tile rộng (trong gói) |

Bản sao tiện dụng: `D:\Laptrinh\EduGame-Studio-0.5.14-icon-300x300.png`.

**Screenshot: chưa có** — Store bắt buộc ít nhất 1 ảnh, **1366×768 trở lên**, PNG. `tests/ui/shots/` là ảnh kiểm thử
(gitignore), không dùng để nộp.

## 3. Việc còn phải điền khi nộp Store

| Ô của Partner Center | Trạng thái |
|---|---|
| Privacy policy URL | **Chưa có URL công khai** — `docs/legal/privacy-policy.html` cần được đăng lên một địa chỉ https (xem #473); bắt buộc phải có |
| Support URL / website | Chưa có — có thể dùng trang chứa chính sách bảo mật hoặc GitHub repo |
| Email hỗ trợ | `dovanan.bth2017@gmail.com` |
| Age rating | Trả lời bảng câu hỏi (nội dung giáo dục, không có nội dung người lớn / không thu mua trong ứng dụng ngoài phần AI) |
| Gói cần nộp | `EduGame-Studio-0.5.14-x64.msix` (24.368.147 B, SHA-256 `df52b070…0b38c6`, `Version 0.5.14.0`, chưa ký — Store ký lại) |
