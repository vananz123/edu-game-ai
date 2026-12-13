//! S3 (mảnh cuối, phần 1) — `AiService` bằng Rust: dựng yêu cầu, phân tích phản hồi, và **không bao giờ** để lộ khoá.
//!
//! Nhát cắt này cố ý **chưa gọi mạng**. Lý do: mọi thứ nguy hiểm của AI đều nằm ở ba chỗ quanh lời gọi mạng — dựng
//! prompt sai, phân tích JSON sai, và làm rò khoá vào log/thông báo lỗi — và cả ba đều kiểm được **không cần mạng**.
//! Nối HTTP thật là bước sau, khi ba chỗ ấy đã có test.
//!
//! Bốn luật:
//!   1. **Cấu hình phải thật:** `prepare` đọc `settings.json` (qua `settings_view_model`) và từ chối khi đang ở chế
//!      độ ngoại tuyến, khi chưa có khoá, hoặc khi số câu ngoài khoảng hợp lệ — thay vì gửi một yêu cầu vô nghĩa.
//!   2. **Khoá không bao giờ đi vào thông báo/lỗi:** mọi chuỗi trả ra ngoài đều qua `redact` (che cả mẫu `AIza…`).
//!   3. **Phản hồi được KIỂM như dữ liệu của giáo viên:** câu hỏi thiếu nội dung, dưới 2 phương án, hay đáp án trỏ
//!      vào phương án không tồn tại đều bị **loại**; không câu nào hợp lệ thì báo lỗi rõ ràng.
//!   4. **Mô hình là dữ liệu không tin được:** chỉ đọc JSON, không bao giờ thực thi gì từ phản hồi.

use crate::settings_view_model::SettingsView;
use serde_json::{json, Value};

/// Số câu tối thiểu / tối đa cho một lần sinh — trùng với giới hạn giáo viên thấy trong ứng dụng.
pub const MIN_COUNT: u32 = 1;
pub const MAX_COUNT: u32 = 20;
/// Trần số phương án cho một câu (khớp `question_edit_model::MAX_OPTIONS`).
pub const MAX_OPTIONS: usize = 6;

/// Yêu cầu sinh câu hỏi — chỉ những gì giáo viên thật sự chọn.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct AiJob {
    pub topic: String,
    pub subject: String,
    pub grade: String,
    pub count: u32,
}

/// Một câu hỏi đã qua kiểm — cùng khuôn với `question_edit_model`, để đường ghi dùng lại được.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct AiQuestion {
    pub prompt: String,
    pub options: Vec<String>,
    /// Chỉ số phương án đúng (0-based) — luôn nằm trong `options`.
    pub correct_index: usize,
    pub explain: String,
}

/// Yêu cầu đã sẵn sàng gửi: mô hình + prompt. Tách khỏi phần gọi mạng để test được.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct PreparedRequest {
    pub model: String,
    pub prompt: String,
}

/// Cổng gọi mạng. Test dùng bản giả; bản thật nối HTTP ở bước sau.
pub trait AiTransport {
    fn send(&self, model: &str, prompt: &str) -> Result<String, String>;
}

/// Che khoá khỏi mọi thứ sẽ hiện ra hoặc ghi log.
pub fn redact(text: &str, secret: &str) -> String {
    let mut out = text.to_string();
    if !secret.is_empty() && secret.len() >= 6 {
        out = out.replace(secret, "[đã ẩn khoá]");
    }
    // Khoá Gemini/Google có dạng `AIza` + 35 ký tự: che cả khi ta không biết khoá cụ thể.
    let mut cleaned = String::with_capacity(out.len());
    let bytes: Vec<char> = out.chars().collect();
    let mut index = 0;
    while index < bytes.len() {
        let window: String = bytes[index..(index + 4).min(bytes.len())].iter().collect();
        let rest_len = bytes.len().saturating_sub(index + 4);
        if window == "AIza" && rest_len >= 20 {
            cleaned.push_str("[đã ẩn khoá]");
            index += 4 + 20;
            while index < bytes.len() && bytes[index].is_alphanumeric() || (index < bytes.len() && "-_".contains(bytes[index])) {
                index += 1;
            }
        } else {
            cleaned.push(bytes[index]);
            index += 1;
        }
    }
    cleaned
}

/// Dựng yêu cầu, hoặc từ chối bằng câu giải thích đọc được.
pub fn prepare(job: &AiJob, view: &SettingsView) -> Result<PreparedRequest, String> {
    if !view.readable {
        return Err("Tệp cài đặt không đọc được — không dùng AI cho tới khi sửa xong.".to_string());
    }
    let mode = view.ai_mode.trim();
    if mode != "online" {
        return Err("Đang ở chế độ ngoại tuyến: bật “Dùng AI trực tuyến” trong Cài đặt rồi thử lại.".to_string());
    }
    if !view.has_key {
        return Err("Chưa lưu khoá API cho nhà cung cấp này — mở Cài đặt để nhập khoá.".to_string());
    }
    if view.model.trim().is_empty() {
        return Err("Chưa chọn mô hình cho nhà cung cấp này.".to_string());
    }
    let topic = job.topic.trim();
    if topic.is_empty() {
        return Err("Chưa nhập chủ đề để sinh câu hỏi.".to_string());
    }
    if !(MIN_COUNT..=MAX_COUNT).contains(&job.count) {
        return Err(format!("Số câu hỏi phải từ {MIN_COUNT} đến {MAX_COUNT}."));
    }
    Ok(PreparedRequest { model: view.model.trim().to_string(), prompt: build_prompt(job, topic) })
}

/// Prompt nói rõ khuôn JSON và **chỉ** khuôn ấy — để phân tích phía sau không phải đoán.
pub fn build_prompt(job: &AiJob, topic: &str) -> String {
    let mut lines: Vec<String> = Vec::new();
    lines.push("Bạn là giáo viên Việt Nam soạn trắc nghiệm cho học sinh phổ thông.".to_string());
    lines.push(format!("Chủ đề: {topic}"));
    if !job.subject.trim().is_empty() {
        lines.push(format!("Môn: {}", job.subject.trim()));
    }
    if !job.grade.trim().is_empty() {
        lines.push(format!("Lớp: {}", job.grade.trim()));
    }
    lines.push(format!("Số câu cần: {}", job.count));
    lines.push("Yêu cầu: 2 đến 4 phương án mỗi câu, đúng MỘT đáp án đúng, câu ngắn gọn, tiếng Việt có dấu.".to_string());
    lines.push("Chỉ trả về JSON, không thêm chữ nào khác, theo khuôn:".to_string());
    lines.push(
        json!({
            "questions": [{
                "prompt": "câu hỏi",
                "options": ["phương án 1", "phương án 2"],
                "correct_index": 0,
                "explain": "lời giải thích ngắn (có thể để trống)"
            }]
        })
        .to_string(),
    );
    lines.join("\n")
}

/// Gọi mô hình rồi phân tích. Mọi lỗi đều đi qua `redact` trước khi ra ngoài.
pub fn generate(transport: &dyn AiTransport, job: &AiJob, view: &SettingsView, secret: &str) -> Result<Vec<AiQuestion>, String> {
    let request = prepare(job, view)?;
    let raw = transport.send(&request.model, &request.prompt).map_err(|error| redact(&error, secret))?;
    parse_questions(&raw, job.count).map_err(|error| redact(&error, secret))
}

/// Lấy phần JSON ra khỏi phản hồi (mô hình hay bọc trong ```json hoặc thêm lời dẫn), rồi kiểm từng câu.
pub fn parse_questions(raw: &str, count: u32) -> Result<Vec<AiQuestion>, String> {
    let json_text = extract_json(raw).ok_or_else(|| "Phản hồi của AI không chứa JSON hợp lệ.".to_string())?;
    let value: Value = serde_json::from_str(&json_text).map_err(|error| format!("JSON của AI không đọc được: {error}"))?;
    let rows: Vec<Value> = match &value {
        Value::Array(items) => items.clone(),
        Value::Object(map) => match map.get("questions") {
            Some(Value::Array(items)) => items.clone(),
            _ => return Err("JSON của AI thiếu danh sách \"questions\".".to_string()),
        },
        _ => return Err("JSON của AI phải là object hoặc mảng.".to_string()),
    };

    let mut questions = Vec::new();
    let mut rejected = 0usize;
    for row in rows.iter() {
        match question_from(row) {
            Some(question) => questions.push(question),
            None => rejected += 1,
        }
    }
    if questions.is_empty() {
        return Err(if rejected == 0 {
            "AI không trả về câu hỏi nào.".to_string()
        } else {
            format!("Không có câu hỏi nào dùng được ({rejected} câu bị loại vì sai khuôn).")
        });
    }
    // Mô hình có thể trả nhiều hơn yêu cầu; cắt bớt để đúng số giáo viên đặt.
    questions.truncate(count.max(1) as usize);
    Ok(questions)
}

fn extract_json(raw: &str) -> Option<String> {
    let start = raw.find('{').or_else(|| raw.find('['))?;
    let end = raw.rfind('}').or_else(|| raw.rfind(']'))?;
    if end <= start {
        return None;
    }
    let slice = raw[start..=end].trim();
    // Mảng câu hỏi trần (`[ {...}, {...} ]`) cũng được chấp nhận.
    Some(slice.to_string())
}

fn option_texts(row: &Value) -> Vec<String> {
    let Some(items) = row.get("options").and_then(Value::as_array) else { return Vec::new() };
    items
        .iter()
        .map(|item| match item {
            Value::String(text) => text.trim().to_string(),
            other => other.get("text").and_then(Value::as_str).unwrap_or("").trim().to_string(),
        })
        .filter(|text| !text.is_empty())
        .collect()
}

fn correct_index(row: &Value, options: &[String]) -> Option<usize> {
    if let Some(index) = row.get("correct_index").and_then(Value::as_i64) {
        if index >= 0 && (index as usize) < options.len() {
            return Some(index as usize);
        }
    }
    // Một số mô hình trả `correctOptionId` trỏ tới `options[i].id` — chấp nhận khi khớp được.
    if let (Some(id), Some(items)) = (row.get("correctOptionId").and_then(Value::as_str), row.get("options").and_then(Value::as_array)) {
        for (position, item) in items.iter().enumerate() {
            if item.get("id").and_then(Value::as_str) == Some(id) && position < options.len() {
                return Some(position);
            }
        }
    }
    None
}

fn question_from(row: &Value) -> Option<AiQuestion> {
    let prompt = row.get("prompt").and_then(Value::as_str).unwrap_or("").trim().to_string();
    if prompt.is_empty() {
        return None;
    }
    let mut options = option_texts(row);
    options.dedup();
    if options.len() < 2 || options.len() > MAX_OPTIONS {
        return None;
    }
    let correct_index = correct_index(row, &options)?;
    Some(AiQuestion {
        prompt,
        options,
        correct_index,
        explain: row.get("explain").and_then(Value::as_str).unwrap_or("").trim().to_string(),
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    fn online() -> SettingsView {
        SettingsView {
            ai_mode: "online".to_string(),
            provider: "gemini".to_string(),
            model: "gemini-3.5-flash-lite".to_string(),
            has_key: true,
            density: "comfortable".to_string(),
            readable: true,
        }
    }

    fn job(count: u32) -> AiJob {
        AiJob {
            topic: "Giao thông đô thị".to_string(),
            subject: "Tự nhiên".to_string(),
            grade: "5".to_string(),
            count,
        }
    }

    struct Fake {
        reply: Result<String, String>,
    }

    impl AiTransport for Fake {
        fn send(&self, _model: &str, _prompt: &str) -> Result<String, String> {
            self.reply.clone()
        }
    }

    #[test]
    fn chuẩn_bị_yêu_cầu_đúng_mô_hình_và_prompt_có_đủ_ngữ_cảnh() {
        let request = prepare(&job(3), &online()).expect("chuẩn bị được");
        assert_eq!(request.model, "gemini-3.5-flash-lite");
        assert!(request.prompt.contains("Chủ đề: Giao thông đô thị"));
        assert!(request.prompt.contains("Môn: Tự nhiên"));
        assert!(request.prompt.contains("Lớp: 5"));
        assert!(request.prompt.contains("Số câu cần: 3"));
        assert!(request.prompt.contains("\"correct_index\""), "prompt phải nói rõ khuôn JSON");
    }

    #[test]
    fn từ_chối_khi_ngoại_tuyến_chưa_có_khoá_hoặc_số_câu_vô_lý() {
        let mut offline = online();
        offline.ai_mode = "local".to_string();
        assert!(prepare(&job(3), &offline).unwrap_err().contains("ngoại tuyến"));

        let mut no_key = online();
        no_key.has_key = false;
        assert!(prepare(&job(3), &no_key).unwrap_err().contains("khoá API"));

        let mut no_model = online();
        no_model.model = "  ".to_string();
        assert!(prepare(&job(3), &no_model).unwrap_err().contains("Chưa chọn mô hình"));

        let mut unreadable = online();
        unreadable.readable = false;
        assert!(prepare(&job(3), &unreadable).unwrap_err().contains("cài đặt"));

        assert!(prepare(&job(0), &online()).is_err(), "0 câu");
        assert!(prepare(&job(MAX_COUNT + 1), &online()).is_err(), "quá trần");
        let mut no_topic = job(3);
        no_topic.topic = "   ".to_string();
        assert!(prepare(&no_topic, &online()).unwrap_err().contains("chủ đề"));
    }

    #[test]
    fn đọc_được_json_bọc_trong_lời_dẫn_và_code_fence() {
        let raw = "Đây là kết quả:\n```json\n{\"questions\":[{\"prompt\":\"Thủ đô?\",\
                   \"options\":[\"Hà Nội\",\"Huế\"],\"correct_index\":0,\"explain\":\"Hà Nội.\"}]}\n```";
        let questions = parse_questions(raw, 3).expect("đọc được");
        assert_eq!(questions.len(), 1);
        assert_eq!(questions[0].prompt, "Thủ đô?");
        assert_eq!(questions[0].options, vec!["Hà Nội".to_string(), "Huế".to_string()]);
        assert_eq!(questions[0].correct_index, 0);
        assert_eq!(questions[0].explain, "Hà Nội.");
    }

    #[test]
    fn loại_bỏ_câu_sai_khuôn_và_báo_lỗi_khi_không_còn_câu_nào() {
        let raw = r#"{"questions":[
            {"prompt":"","options":["A","B"],"correct_index":0},
            {"prompt":"Chỉ một phương án","options":["A"],"correct_index":0},
            {"prompt":"Đáp án ngoài danh sách","options":["A","B"],"correct_index":9},
            {"prompt":"Hợp lệ","options":["A","B"],"correct_index":1},
            {"prompt":"Phương án trùng","options":["A","A"],"correct_index":0}
        ]}"#;
        let questions = parse_questions(raw, 5).expect("còn một câu hợp lệ");
        assert_eq!(questions.len(), 1);
        assert_eq!(questions[0].prompt, "Hợp lệ");

        let none = r#"{"questions":[{"prompt":"","options":[],"correct_index":0}]}"#;
        let error = parse_questions(none, 3).expect_err("phải lỗi");
        assert!(error.contains("bị loại vì sai khuôn"), "{error}");
        assert!(parse_questions("xin chào", 3).unwrap_err().contains("không chứa JSON"));
        assert!(parse_questions("{\"khác\":1}", 3).unwrap_err().contains("questions"));
    }

    #[test]
    fn cắt_bớt_khi_mô_hình_trả_nhiều_hơn_số_giáo_viên_đặt() {
        let raw = r#"{"questions":[
            {"prompt":"Câu 1","options":["A","B"],"correct_index":0},
            {"prompt":"Câu 2","options":["A","B"],"correct_index":0},
            {"prompt":"Câu 3","options":["A","B"],"correct_index":0}
        ]}"#;
        assert_eq!(parse_questions(raw, 2).unwrap().len(), 2);
    }

    #[test]
    fn nhận_khuôn_phương_án_dạng_object_và_correctOptionId() {
        let raw = r#"{"questions":[{"prompt":"Thủ đô?","options":[
            {"id":"o1","text":"Huế"},{"id":"o2","text":"Hà Nội"}],"correctOptionId":"o2"}]}"#;
        let questions = parse_questions(raw, 1).expect("đọc được");
        assert_eq!(questions[0].options, vec!["Huế".to_string(), "Hà Nội".to_string()]);
        assert_eq!(questions[0].correct_index, 1, "phải ánh xạ id sang chỉ số");
    }

    #[test]
    fn khoá_không_bao_giờ_lọt_vào_thông_báo_lỗi() {
        let secret = "AIzaSyD-FAKE_KEY_FOR_TESTS_1234567890";
        // Lỗi từ transport có chứa khoá ⇒ phải bị che.
        let transport = Fake { reply: Err(format!("401 Unauthorized: key {secret} rejected")) };
        let error = generate(&transport, &job(2), &online(), secret).expect_err("phải lỗi");
        assert!(!error.contains(secret), "khoá không được xuất hiện: {error}");
        assert!(error.contains("[đã ẩn khoá]"), "{error}");

        // Khoá lạ (không biết trước) vẫn bị che theo mẫu AIza…
        assert!(!redact("x AIzaSyABCDEFGHIJKLMNOPQRSTUV y", "").contains("AIzaSyABCDEFGHIJKLMNOPQRSTUV"));
        // Chuỗi bình thường không bị đổi.
        assert_eq!(redact("Không có gì mật", secret), "Không có gì mật");
    }

    #[test]
    fn gọi_thành_công_đi_qua_đủ_hai_bước_chuẩn_bị_và_kiểm() {
        let transport = Fake {
            reply: Ok(r#"{"questions":[{"prompt":"Xe buýt là gì?","options":["Phương tiện công cộng","Xe cá nhân"],"correct_index":0}]}"#.to_string()),
        };
        let questions = generate(&transport, &job(1), &online(), "secret-key").expect("sinh được");
        assert_eq!(questions.len(), 1);
        assert_eq!(questions[0].prompt, "Xe buýt là gì?");
        assert!(questions[0].explain.is_empty(), "thiếu explain thì để rỗng, không lỗi");
    }
}
