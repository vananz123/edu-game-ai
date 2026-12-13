//! S3 phần 2 — TRANSPORT HTTP THẬT cho `AiService`, đo được mà **không cần tiền**: cổng tự chạy một máy chủ giả
//! trên loopback nên đường mạng thật (socket, header, mã trạng thái, thời gian chờ) đều được chạy.
//!
//! Vì sao chưa gắn vào nút bấm trong ứng dụng: gateway hiện **chưa có** đường `/v1/generate` cho *câu hỏi* (nó chỉ
//! nhận yêu cầu dựng trò từ bài giảng), và gọi thật cần token đăng nhập của giáo viên — thứ CLI không có. Nên nhát
//! này làm đúng phần kiểm được: dựng yêu cầu, gửi, đọc mã trạng thái, ánh xạ lỗi, đo độ trễ — trên một máy chủ giả.
//!
//! Ba luật:
//!   1. **Không bao giờ gửi khoá trong URL hay log:** token đi qua header `Authorization`, và mọi lỗi đều qua
//!      `ai_service_model::redact`.
//!   2. **Có thời gian chờ hữu hạn** — một lần bấm không được treo giáo viên vô hạn.
//!   3. **Phản hồi được đọc theo nhiều khuôn thật** (`{text}`, `{content}`, `{choices:[{message:{content}}]}`), vì
//!      gateway/mô hình khác nhau trả khác nhau — nhưng luôn **kiểm** lại bằng `parse_questions`.

use crate::ai_service_model::{redact, AiTransport};
use std::io::{Read, Write};
use std::net::{TcpStream, ToSocketAddrs};
use std::time::{Duration, Instant};

/// Kết quả một lần gửi, kèm số đo thật để biết chi phí thời gian trước khi hứa gì với giáo viên.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct SendOutcome {
    pub status: u16,
    pub body: String,
    pub millis: u128,
}

/// Transport gửi tới một endpoint HTTP. Dùng `std::net` để không thêm phụ thuộc mới cho prototype.
pub struct HttpTransport {
    pub url: String,
    pub token: String,
    pub timeout: Duration,
}

impl HttpTransport {
    pub fn new(url: impl Into<String>, token: impl Into<String>) -> Self {
        Self { url: url.into(), token: token.into(), timeout: Duration::from_secs(30) }
    }

    /// Gửi một POST JSON; trả về mã trạng thái + thân phản hồi + số mili-giây. Không tự diễn giải nội dung.
    pub fn send_measured(&self, model: &str, prompt: &str) -> Result<SendOutcome, String> {
        let body = build_body(model, prompt);
        let started = Instant::now();
        let parsed = parse_url(&self.url)?;
        let address = (parsed.host.as_str(), parsed.port)
            .to_socket_addrs()
            .map_err(|error| format!("không phân giải được {}: {error}", parsed.host))?
            .next()
            .ok_or_else(|| format!("không có địa chỉ nào cho {}", parsed.host))?;
        let mut stream = TcpStream::connect_timeout(&address, self.timeout)
            .map_err(|error| format!("không kết nối được tới máy chủ AI: {error}"))?;
        stream.set_read_timeout(Some(self.timeout)).ok();
        stream.set_write_timeout(Some(self.timeout)).ok();

        let request = format!(
            "POST {} HTTP/1.1\r\nHost: {}\r\nContent-Type: application/json\r\nAuthorization: Bearer {}\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{}",
            parsed.path,
            parsed.host,
            self.token,
            body.len(),
            body
        );
        stream
            .write_all(request.as_bytes())
            .map_err(|error| format!("không gửi được yêu cầu: {error}"))?;

        let mut raw = Vec::new();
        stream.read_to_end(&mut raw).map_err(|error| format!("không đọc được phản hồi: {error}"))?;
        let millis = started.elapsed().as_millis();
        let (status, response_body) = split_response(&raw);
        Ok(SendOutcome { status, body: response_body, millis })
    }
}

impl AiTransport for HttpTransport {
    fn send(&self, model: &str, prompt: &str) -> Result<String, String> {
        let outcome = self.send_measured(model, prompt)?;
        text_from_response(outcome.status, &outcome.body).map_err(|error| redact(&error, &self.token))
    }
}

#[derive(Debug, PartialEq, Eq)]
struct ParsedUrl {
    host: String,
    port: u16,
    path: String,
}

/// Chỉ nhận `http://` — prototype không tự làm TLS (dùng gateway sau này khi có `reqwest` được bật đầy đủ).
fn parse_url(url: &str) -> Result<ParsedUrl, String> {
    let rest = url.trim().strip_prefix("http://").ok_or_else(|| {
        "transport prototype chỉ nhận http:// (chưa làm TLS; gọi gateway https là việc của bước sau)".to_string()
    })?;
    let (authority, path) = match rest.find('/') {
        Some(index) => (&rest[..index], &rest[index..]),
        None => (rest, "/"),
    };
    let (host, port) = match authority.rsplit_once(':') {
        Some((host, port)) => {
            let port = port.parse::<u16>().map_err(|_| format!("cổng không hợp lệ: {port}"))?;
            (host.to_string(), port)
        }
        None => (authority.to_string(), 80),
    };
    if host.is_empty() {
        return Err("URL thiếu tên máy chủ.".to_string());
    }
    Ok(ParsedUrl { host, port, path: path.to_string() })
}

/// Thân yêu cầu: đủ ngữ cảnh cho mô hình, không kèm khoá (khoá ở header).
pub fn build_body(model: &str, prompt: &str) -> String {
    serde_json::json!({ "kind": "questions", "model": model, "prompt": prompt }).to_string()
}

/// Tách dòng trạng thái + thân. Hỗ trợ `Content-Length` và kiểu `chunked` (máy chủ thật hay dùng).
fn split_response(raw: &[u8]) -> (u16, String) {
    let text = String::from_utf8_lossy(raw);
    let (head, body) = match text.find("\r\n\r\n") {
        Some(index) => (&text[..index], &text[index + 4..]),
        None => (text.as_ref(), ""),
    };
    let status = head
        .lines()
        .next()
        .and_then(|line| line.split_whitespace().nth(1))
        .and_then(|code| code.parse::<u16>().ok())
        .unwrap_or(0);
    let chunked = head.to_ascii_lowercase().contains("transfer-encoding: chunked");
    let body = if chunked { dechunk(body) } else { body.to_string() };
    (status, body)
}

fn dechunk(body: &str) -> String {
    let mut out = String::new();
    let mut rest = body;
    loop {
        let Some(index) = rest.find("\r\n") else { break };
        let Ok(size) = usize::from_str_radix(rest[..index].trim(), 16) else { break };
        if size == 0 {
            break;
        }
        let start = index + 2;
        let end = (start + size).min(rest.len());
        out.push_str(&rest[start..end]);
        rest = &rest[(end + 2).min(rest.len())..];
    }
    out
}

/// Đọc nội dung mô hình trả về từ những khuôn phổ biến, rồi **không** diễn giải câu hỏi (việc đó của parse_questions).
pub fn text_from_response(status: u16, body: &str) -> Result<String, String> {
    if !(200..300).contains(&status) {
        let hint = serde_json::from_str::<serde_json::Value>(body)
            .ok()
            .and_then(|value| value.get("error").and_then(|inner| inner.as_str()).map(str::to_string));
        return Err(match hint {
            Some(message) => format!("Máy chủ AI trả lỗi {status}: {message}"),
            None => format!("Máy chủ AI trả lỗi {status}."),
        });
    }
    let Ok(value) = serde_json::from_str::<serde_json::Value>(body) else {
        // Một số máy chủ trả JSON thô của mô hình, không bọc gì: dùng nguyên thân.
        return Ok(body.to_string());
    };
    for pointer in ["/text", "/content", "/result", "/choices/0/message/content", "/candidates/0/content/parts/0/text"] {
        if let Some(text) = value.pointer(pointer).and_then(|inner| inner.as_str()) {
            return Ok(text.to_string());
        }
    }
    // Không có khoá quen: trả nguyên thân để `parse_questions` tự tìm JSON bên trong.
    Ok(body.to_string())
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::net::TcpListener;

    /// Máy chủ giả một lần: nhận request, ghi lại nguyên văn, trả phản hồi định trước.
    fn stub(reply: &'static str) -> (String, std::sync::mpsc::Receiver<String>) {
        let listener = TcpListener::bind("127.0.0.1:0").expect("mở cổng");
        let port = listener.local_addr().expect("địa chỉ").port();
        let (sender, receiver) = std::sync::mpsc::channel();
        std::thread::spawn(move || {
            if let Ok((mut stream, _)) = listener.accept() {
                let mut buffer = [0u8; 8192];
                let read = stream.read(&mut buffer).unwrap_or(0);
                let request = String::from_utf8_lossy(&buffer[..read]).to_string();
                sender.send(request).ok();
                stream.write_all(reply.as_bytes()).ok();
                stream.flush().ok();
            }
        });
        (format!("http://127.0.0.1:{port}/v1/generate"), receiver)
    }

    fn ok_reply(body: &str) -> String {
        format!(
            "HTTP/1.1 200 OK\r\nContent-Type: application/json\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{}",
            body.len(),
            body
        )
    }

    #[test]
    fn gửi_đúng_đường_header_và_thân_json_rồi_đọc_được_câu_hỏi() {
        let body = "{\"text\":\"{\\\"questions\\\":[{\\\"prompt\\\":\\\"Xe buýt?\\\",\\\"options\\\":[\\\"Công cộng\\\",\\\"Cá nhân\\\"],\\\"correct_index\\\":0}]}\"}";
        let reply: &'static str = Box::leak(ok_reply(body).into_boxed_str());
        let (url, requests) = stub(reply);
        let transport = HttpTransport::new(url, "token-thử");
        let text = transport.send("gemini-test", "Chủ đề: giao thông").expect("gửi được");
        assert!(text.contains("Xe buýt?"), "phải bóc được nội dung mô hình: {text}");

        let request = requests.recv_timeout(Duration::from_secs(5)).expect("máy chủ nhận được");
        assert!(request.starts_with("POST /v1/generate HTTP/1.1"), "{request}");
        assert!(request.contains("Authorization: Bearer token-thử"), "{request}");
        assert!(request.contains("\"kind\":\"questions\""), "thân phải nói rõ loại yêu cầu: {request}");
        assert!(request.contains("gemini-test"), "{request}");
    }

    #[test]
    fn đọc_được_ba_khuôn_phản_hồi_và_đo_được_thời_gian() {
        let body = "{\"choices\":[{\"message\":{\"content\":\"kết quả\"}}]}";
        let (url, _requests) = stub(Box::leak(ok_reply(body).into_boxed_str()));
        let outcome = HttpTransport::new(url, "t").send_measured("m", "p").expect("gửi được");
        assert_eq!(outcome.status, 200);
        assert_eq!(text_from_response(outcome.status, &outcome.body).unwrap(), "kết quả");
        assert!(outcome.millis < 10_000, "phải đo được thời gian thật");

        // Khuôn Gemini (`candidates/…/parts/0/text`) và thân không bọc JSON.
        assert_eq!(
            text_from_response(200, "{\"candidates\":[{\"content\":{\"parts\":[{\"text\":\"abc\"}]}}]}").unwrap(),
            "abc"
        );
        assert_eq!(text_from_response(200, "{\"questions\":[]}").unwrap(), "{\"questions\":[]}", "không có khoá quen thì trả nguyên thân");
    }

    #[test]
    fn lỗi_http_đọc_được_thông_báo_và_không_rò_token() {
        let body = "{\"error\":\"Phiên đăng nhập không hợp lệ hoặc đã hết hạn.\"}";
        let reply = format!(
            "HTTP/1.1 401 Unauthorized\r\nContent-Type: application/json\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{}",
            body.len(),
            body
        );
        let (url, _requests) = stub(Box::leak(reply.into_boxed_str()));
        let error = HttpTransport::new(url, "token-bí-mật").send("m", "p").expect_err("phải lỗi 401");
        assert!(error.contains("401"), "{error}");
        assert!(error.contains("hết hạn"), "phải giữ thông báo của máy chủ: {error}");
        assert!(!error.contains("token-bí-mật"), "token không được lọt vào lỗi");

        assert_eq!(text_from_response(503, "").unwrap_err(), "Máy chủ AI trả lỗi 503.");
    }

    #[test]
    fn thời_gian_chờ_và_url_sai_được_báo_rõ_ràng() {
        assert!(parse_url("https://gateway.example/v1").unwrap_err().contains("chưa làm TLS"));
        assert!(parse_url("http://").unwrap_err().contains("thiếu tên máy chủ"));
        assert_eq!(parse_url("http://127.0.0.1:8080/v1/generate").unwrap(), ParsedUrl {
            host: "127.0.0.1".to_string(),
            port: 8080,
            path: "/v1/generate".to_string()
        });

        // Cổng đã đóng ⇒ lỗi kết nối, không treo.
        let mut transport = HttpTransport::new("http://127.0.0.1:9/v1/generate", "t");
        transport.timeout = Duration::from_millis(400);
        let started = Instant::now();
        let error = transport.send("m", "p").expect_err("phải lỗi");
        assert!(error.contains("không kết nối được"), "{error}");
        assert!(started.elapsed() < Duration::from_secs(5), "không được treo lâu");
    }

    #[test]
    fn đọc_được_phản_hồi_chunked() {
        let reply = "HTTP/1.1 200 OK\r\nTransfer-Encoding: chunked\r\nConnection: close\r\n\r\n4\r\n{\"ab\r\n3\r\nc\"}\r\n0\r\n\r\n";
        let (status, body) = split_response(reply.as_bytes());
        assert_eq!(status, 200);
        assert_eq!(body, "{\"abc\"}");
    }
}
