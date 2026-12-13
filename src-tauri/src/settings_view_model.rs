//! S4 — TRANG CÀI ĐẶT (bản Rust): đọc `settings.json` và ghi **một khoá của riêng prototype**.
//!
//! Vì sao chỉ ghi một khoá: `settings.json` là tệp thật của giáo viên — nó chứa `ai.apiKeyEncrypted` (khoá đã mã
//! hoá bằng DPAPI), nhà cung cấp đang chọn, cờ đã kiểm tra kết nối. Một prototype ghi đè cả tệp là cách chắc chắn
//! nhất để làm mất cấu hình của người dùng đang chạy app thật. Vì vậy:
//!   • **ĐỌC** toàn bộ để hiển thị đúng những gì app thật đang dùng;
//!   • **GHI** chỉ `slintPreview.density`, và ghi theo kiểu **trộn** (merge) rồi đổi tên nguyên tử — mọi khoá khác
//!     còn nguyên từng byte sau khi parse/ghi lại.
//!
//! Bản Rust của luật đọc này cũng là thứ `slint_preview` (và sau này trang Cài đặt của Slint) dùng, nên nó phải
//! chịu được dữ liệu bẩn: thiếu tệp, JSON hỏng, khoá lạ, `null`.

use serde_json::{Map, Value};
use std::path::{Path, PathBuf};

/// Hai mật độ hiển thị mà prototype hỗ trợ. Giá trị lạ bị **từ chối**, không âm thầm ghi bừa vào tệp của giáo viên.
pub const DENSITIES: [&str; 2] = ["comfortable", "compact"];

/// Những gì trang Cài đặt hiển thị — đọc từ tệp thật, không phải cấu hình dựng riêng cho prototype.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct SettingsView {
    /// `ai.mode` ("online" / "local"), rỗng khi tệp chưa có.
    pub ai_mode: String,
    /// `ai.provider` (gemini / openai / opencode / custom / local).
    pub provider: String,
    /// `ai.providers.<provider>.model` — mô hình đang chọn cho nhà cung cấp ấy.
    pub model: String,
    /// `ai.hasKey` — chỉ là CỜ, không bao giờ đọc/không bao giờ hiện nội dung khoá.
    pub has_key: bool,
    /// `slintPreview.density`; mặc định `comfortable`.
    pub density: String,
    /// `false` khi tệp có nhưng không parse được (trang phải nói ra, không giả vờ mặc định là dữ liệu thật).
    pub readable: bool,
}

impl Default for SettingsView {
    fn default() -> Self {
        Self {
            ai_mode: String::new(),
            provider: String::new(),
            model: String::new(),
            has_key: false,
            density: "comfortable".to_string(),
            readable: true,
        }
    }
}

fn text_at<'a>(value: &'a Value, path: &[&str]) -> &'a str {
    let mut cursor = value;
    for key in path {
        match cursor.get(*key) {
            Some(next) => cursor = next,
            None => return "",
        }
    }
    cursor.as_str().unwrap_or("")
}

/// Đọc `settings.json`. Không có tệp ⇒ mặc định, coi như đọc được (máy vừa cài). Có tệp mà hỏng ⇒ mặc định +
/// `readable = false`.
pub fn read_view(path: &Path) -> SettingsView {
    let Ok(raw) = std::fs::read_to_string(path) else { return SettingsView::default() };
    let Ok(value) = serde_json::from_str::<Value>(&raw) else {
        return SettingsView { readable: false, ..SettingsView::default() };
    };
    let provider = text_at(&value, &["ai", "provider"]).to_string();
    let model = if provider.is_empty() {
        String::new()
    } else {
        text_at(&value, &["ai", "providers", &provider, "model"]).to_string()
    };
    let density = {
        let stored = text_at(&value, &["slintPreview", "density"]).to_string();
        if DENSITIES.contains(&stored.as_str()) {
            stored
        } else {
            "comfortable".to_string()
        }
    };
    SettingsView {
        ai_mode: text_at(&value, &["ai", "mode"]).to_string(),
        provider,
        model,
        has_key: value.get("ai").and_then(|ai| ai.get("hasKey")).and_then(Value::as_bool).unwrap_or(false),
        density,
        readable: true,
    }
}

/// Ghi `slintPreview.density` theo kiểu trộn: đọc tệp hiện có (hỏng/thiếu ⇒ `{}`), chỉ thay đúng khoá của mình,
/// ghi tệp tạm cùng thư mục rồi đổi tên — một lần ghi dở không bao giờ làm hỏng `settings.json`.
///
/// Trả về đường dẫn đã ghi để cổng kiểm tra đọc lại.
pub fn set_density(path: &Path, density: &str) -> Result<PathBuf, String> {
    if !DENSITIES.contains(&density) {
        return Err(format!("mật độ không hợp lệ: {density}"));
    }
    let mut root: Map<String, Value> = match std::fs::read_to_string(path) {
        Ok(raw) => match serde_json::from_str::<Value>(&raw) {
            Ok(Value::Object(map)) => map,
            // Tệp hỏng: KHÔNG ghi đè lên dữ liệu của giáo viên bằng một tệp mới chỉ có khoá của prototype.
            // Sao lưu nguyên bản trước, rồi mới ghi — để không có đường nào làm mất cấu hình cũ.
            Ok(_) => return Err("settings.json không phải object".to_string()),
            Err(_) => {
                let backup = path.with_extension("json.corrupt");
                std::fs::copy(path, &backup).map_err(|error| format!("không sao lưu được tệp hỏng: {error}"))?;
                return Err(format!("settings.json hỏng, đã sao lưu vào {}", backup.display()));
            }
        },
        Err(error) if error.kind() == std::io::ErrorKind::NotFound => Map::new(),
        Err(error) => return Err(format!("không đọc được settings.json: {error}")),
    };
    let preview = root
        .entry("slintPreview".to_string())
        .or_insert_with(|| Value::Object(Map::new()));
    if !preview.is_object() {
        *preview = Value::Object(Map::new());
    }
    preview["density"] = Value::String(density.to_string());

    let dir = path.parent().ok_or_else(|| "settings.json không có thư mục cha".to_string())?;
    std::fs::create_dir_all(dir).map_err(|error| format!("không tạo được thư mục: {error}"))?;
    let temp = dir.join("settings.json.tmp");
    let text = serde_json::to_string_pretty(&Value::Object(root)).map_err(|error| format!("không mã hoá JSON: {error}"))?;
    std::fs::write(&temp, text).map_err(|error| format!("không ghi được tệp tạm: {error}"))?;
    std::fs::rename(&temp, path).map_err(|error| {
        let _ = std::fs::remove_file(&temp);
        format!("không đổi tên được tệp tạm: {error}")
    })?;
    Ok(path.to_path_buf())
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    fn temp_dir(tag: &str) -> PathBuf {
        let dir = std::env::temp_dir().join(format!("eg-settings-{}-{}", tag, std::process::id()));
        let _ = std::fs::remove_dir_all(&dir);
        std::fs::create_dir_all(&dir).unwrap();
        dir
    }

    #[test]
    fn chưa_có_tệp_thì_hiện_mặc_định_và_vẫn_coi_là_đọc_được() {
        let dir = temp_dir("missing");
        let view = read_view(&dir.join("settings.json"));
        assert_eq!(view.density, "comfortable");
        assert!(view.readable, "máy vừa cài không phải 'tệp hỏng'");
        assert!(!view.has_key);
        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn đọc_đúng_những_gì_app_thật_đang_dùng() {
        let dir = temp_dir("read");
        let path = dir.join("settings.json");
        std::fs::write(
            &path,
            json!({
                "ai": {
                    "mode": "online",
                    "provider": "gemini",
                    "hasKey": true,
                    "providers": { "gemini": { "model": "gemini-3.5-flash-lite", "apiKeyEncrypted": "BÍ_MẬT" } }
                }
            })
            .to_string(),
        )
        .unwrap();
        let view = read_view(&path);
        assert_eq!(view.ai_mode, "online");
        assert_eq!(view.provider, "gemini");
        assert_eq!(view.model, "gemini-3.5-flash-lite");
        assert!(view.has_key);
        assert!(view.readable);
        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn json_hỏng_được_báo_là_không_đọc_được_chứ_không_giả_vờ_là_mặc_định() {
        let dir = temp_dir("corrupt");
        let path = dir.join("settings.json");
        std::fs::write(&path, "{ hỏng").unwrap();
        let view = read_view(&path);
        assert!(!view.readable);
        assert_eq!(view.density, "comfortable");
        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn ghi_mật_độ_giữ_nguyên_từng_khoá_khác_kể_cả_khoá_đã_mã_hoá() {
        let dir = temp_dir("merge");
        let path = dir.join("settings.json");
        let secret = "AQAAANCMnd8BFdERjHoAwE/Cl+sBAAAA-bí-mật-không-được-đổi";
        std::fs::write(
            &path,
            json!({
                "ai": { "mode": "online", "provider": "gemini", "hasKey": true,
                        "providers": { "gemini": { "apiKeyEncrypted": secret, "model": "m" } } },
                "window": { "width": 1280 }
            })
            .to_string(),
        )
        .unwrap();
        set_density(&path, "compact").expect("ghi được");
        let after: Value = serde_json::from_str(&std::fs::read_to_string(&path).unwrap()).unwrap();
        assert_eq!(after["ai"]["providers"]["gemini"]["apiKeyEncrypted"], secret, "khoá đã mã hoá phải nguyên vẹn");
        assert_eq!(after["ai"]["mode"], "online");
        assert_eq!(after["window"]["width"], 1280);
        assert_eq!(after["slintPreview"]["density"], "compact");
        assert_eq!(read_view(&path).density, "compact", "đọc lại phải thấy giá trị vừa ghi");
        assert!(!path.with_file_name("settings.json.tmp").exists(), "không được để lại tệp tạm");
        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn mật_độ_lạ_bị_từ_chối_và_không_đụng_vào_tệp() {
        let dir = temp_dir("reject");
        let path = dir.join("settings.json");
        std::fs::write(&path, json!({ "ai": { "mode": "local" } }).to_string()).unwrap();
        let before = std::fs::read_to_string(&path).unwrap();
        assert!(set_density(&path, "ultra").is_err(), "giá trị lạ phải bị từ chối");
        assert_eq!(std::fs::read_to_string(&path).unwrap(), before, "tệp không được đổi");
        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn tệp_hỏng_không_bị_ghi_đè_mà_được_sao_lưu() {
        let dir = temp_dir("backup");
        let path = dir.join("settings.json");
        std::fs::write(&path, "{ hỏng").unwrap();
        let error = set_density(&path, "compact").expect_err("phải từ chối ghi đè");
        assert!(error.contains("sao lưu"), "thông báo phải nói đã sao lưu: {error}");
        assert_eq!(std::fs::read_to_string(&path).unwrap(), "{ hỏng", "tệp gốc phải còn nguyên");
        assert!(path.with_extension("json.corrupt").exists(), "phải có bản sao lưu");
        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn mật_độ_rác_trong_tệp_được_đưa_về_mặc_định_khi_hiển_thị() {
        let dir = temp_dir("junk");
        let path = dir.join("settings.json");
        std::fs::write(&path, json!({ "slintPreview": { "density": "siêu-nhỏ" } }).to_string()).unwrap();
        assert_eq!(read_view(&path).density, "comfortable");
        let _ = std::fs::remove_dir_all(&dir);
    }
}
