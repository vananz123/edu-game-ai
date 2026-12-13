//! S3 — BINARY CHỨNG MINH "service gọi được KHÔNG cần WebView".
//!
//! Tiêu chí dừng của nhát S3 trong `docs/PLAN_SLINT_PLAYER_SPLIT.md` là: `LibraryService`… gọi được **mà không
//! cần WebView**. Binary này là bằng chứng nhỏ nhất và kiểm được bằng test: nó dùng đúng module dữ liệu mà
//! prototype Slint dùng, in ra danh sách thư viện, và không kéo theo Tauri, không kéo theo Slint, không mở cửa
//! sổ nào.
//!
//! Dùng: `edugame-cli library list [--data-dir <thư mục edugame-data>]`
//!
//! Định dạng ra: một dòng một trò, các cột ngăn bằng TAB (`id`, `title`, `meta`, `updated`) — máy đọc được, và
//! cũng là thứ cổng `tests/cli_library_gate.rs` kiểm.

use edugame_studio_tauri_lib::slint_model::read_library;

fn resolve_data_dir(args: &mut impl Iterator<Item = String>) -> Result<std::path::PathBuf, String> {
    while let Some(arg) = args.next() {
        if arg == "--data-dir" {
            return args.next().map(std::path::PathBuf::from).ok_or_else(|| "--data-dir cần một đường dẫn".to_string());
        }
    }
    let appdata = std::env::var_os("APPDATA").ok_or_else(|| "không thấy %APPDATA%".to_string())?;
    Ok(std::path::PathBuf::from(appdata).join("vn.edugame.studio.tauri").join("edugame-data"))
}

fn main() -> std::process::ExitCode {
    let mut args = std::env::args().skip(1);
    let command = args.next().unwrap_or_default();
    let subcommand = if command == "library" { args.next().unwrap_or_default() } else { String::new() };
    if command != "library" || subcommand != "list" {
        eprintln!("dùng: edugame-cli library list [--data-dir <thư mục edugame-data>]");
        return std::process::ExitCode::from(2);
    }
    let data_dir = match resolve_data_dir(&mut args) {
        Ok(dir) => dir,
        Err(error) => {
            eprintln!("edugame-cli: {error}");
            return std::process::ExitCode::from(2);
        }
    };
    let now = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|d| d.as_secs() as i64)
        .unwrap_or(0);
    match read_library(&data_dir.join("edugame.sqlite"), now) {
        Ok(rows) => {
            for row in rows {
                println!("{}\t{}\t{}\t{}", row.id, row.title, row.meta, row.updated);
            }
            std::process::ExitCode::SUCCESS
        }
        Err(error) => {
            eprintln!("edugame-cli: {error}");
            std::process::ExitCode::from(1)
        }
    }
}
