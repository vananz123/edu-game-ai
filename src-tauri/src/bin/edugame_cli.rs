//! S3 — BINARY CHỨNG MINH "service gọi được KHÔNG cần WebView".
//!
//! Tiêu chí dừng của nhát S3 trong `docs/PLAN_SLINT_PLAYER_SPLIT.md` là: `LibraryService`… gọi được **mà không
//! cần WebView**. Binary này là bằng chứng nhỏ nhất và kiểm được bằng test: nó dùng đúng hai module dữ liệu mà
//! prototype Slint dùng, in ra thư viện và phiên chơi, và không kéo theo Tauri, không kéo theo Slint, không mở
//! cửa sổ nào.
//!
//! Lệnh:
//!   `edugame-cli library list  [--data-dir <dir>]`
//!   `edugame-cli sessions list [--game <id>] [--limit <n>] [--data-dir <dir>]`
//!   `edugame-cli sessions stats <id> [--data-dir <dir>]`
//!
//! Định dạng ra: TAB giữa các cột (máy đọc được). Cùng định dạng ấy là thứ `tests/cli_library_gate.rs` kiểm.

use edugame_studio_tauri_lib::ai_http_transport::{text_from_response, HttpTransport};
use edugame_studio_tauri_lib::ai_service_model::{parse_questions, prepare, redact, AiJob};
use edugame_studio_tauri_lib::game_edit_model::{read_game, save_meta};
use edugame_studio_tauri_lib::lesson_ro_model::read_lessons;
use edugame_studio_tauri_lib::nested_question_model::{
    add_nested, add_stage, delete_nested, delete_stage, move_stage, read_nested, save_nested, set_stage, NestedKind,
    NestedQuestion,
};
use edugame_studio_tauri_lib::pair_edit_model::{add_pair, delete_pair, read_pairs, save_pair, PairView};
use edugame_studio_tauri_lib::question_edit_model::{
    add_question, delete_question, move_question, read_questions, save_question,
};
use edugame_studio_tauri_lib::session_model::{read_sessions, stats_for_game};
use edugame_studio_tauri_lib::settings_view_model::read_view;
use edugame_studio_tauri_lib::slint_model::read_library;
use std::process::ExitCode;

const USAGE: &str = "dùng: edugame-cli library list [--data-dir <thư mục edugame-data>]
     edugame-cli sessions list [--game <id>] [--limit <n>] [--data-dir <thư mục edugame-data>]
     edugame-cli sessions stats <id> [--data-dir <thư mục edugame-data>]
     edugame-cli lessons list [--data-dir <thư mục edugame-data>]
     edugame-cli games show <id> [--data-dir <thư mục edugame-data>]
     edugame-cli games set-meta <id> --title <tiêu đề> [--subject <môn>] [--grade <lớp>] [--data-dir <dir>]
     edugame-cli games questions <id> [--data-dir <dir>]
     edugame-cli games set-question <id> --index <số> --prompt <câu hỏi> --option <a> --option <b> [--option …]
                 --correct <vị trí đáp án đúng> [--explain <giải thích>] [--data-dir <dir>]
     edugame-cli games add-question <id> [--after <số>] [--data-dir <dir>]
     edugame-cli games delete-question <id> --index <số> [--data-dir <dir>]
     edugame-cli games move-question <id> --index <số> --delta <1|lên-xuống: -1 hoặc 1> [--data-dir <dir>]
     edugame-cli nested list <race|treasure> <id> [--data-dir <dir>]
     edugame-cli nested set <race|treasure> <id> --index <số> --prompt <câu> --option <a> --option <b> …
                 --correct <vị trí> [--explain <giải thích>] [--data-dir <dir>]
     edugame-cli nested add <race|treasure> <id> [--after <số>] [--data-dir <dir>]
     edugame-cli nested add-stage <id> [--data-dir <dir>]      (chỉ trò kho báu — thêm câu = thêm chặng)
     edugame-cli nested delete-stage <id> --index <số> [--data-dir <dir>]
     edugame-cli nested delete <race> <id> --index <số> [--data-dir <dir>]     (xoá một câu của đường đua)
     edugame-cli nested stage <id> --index <số> [--name <tên chặng>] [--points <0–1000>] [--data-dir <dir>]
     edugame-cli nested move-stage <id> --index <số> --delta <-1|lên, 1|xuống> [--data-dir <dir>]
     edugame-cli pairs list <id> [--data-dir <dir>]
     edugame-cli pairs set <id> --index <số> --left <vế trái> --right <vế phải> [--data-dir <dir>]
     edugame-cli pairs add <id> [--after <số>] [--data-dir <dir>]
     edugame-cli pairs delete <id> --index <số> [--data-dir <dir>]
     edugame-cli ai prepare --topic <chủ đề> [--subject <môn>] [--grade <lớp>] [--count <số>] [--data-dir <dir>]
     edugame-cli ai parse --file <tệp phản hồi JSON> [--count <số>] [--data-dir <dir>]
     edugame-cli ai live --topic <chủ đề> --url <http://…/v1/generate> --token-file <tệp chứa token>
                 [--count <số>] [--data-dir <dir>]

`ai live` GỬI THẬT tới `--url` (token đọc từ tệp, không nằm trên dòng lệnh); in trạng thái, độ trễ và câu hỏi.

`ai prepare` CHỈ dựng yêu cầu và in ra (chưa gọi mạng); `ai parse` kiểm một phản hồi đã lưu trên đĩa.";

/// Thư mục dữ liệu mặc định của bản Tauri: `%APPDATA%\vn.edugame.studio.tauri\edugame-data`.
fn default_data_dir() -> Result<std::path::PathBuf, String> {
    let appdata = std::env::var_os("APPDATA").ok_or_else(|| "không thấy %APPDATA%".to_string())?;
    Ok(std::path::PathBuf::from(appdata).join("vn.edugame.studio.tauri").join("edugame-data"))
}

fn now_unix() -> i64 {
    std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|d| d.as_secs() as i64)
        .unwrap_or(0)
}

fn main() -> ExitCode {
    let mut args: Vec<String> = std::env::args().skip(1).collect();
    if args.is_empty() {
        eprintln!("{USAGE}");
        return ExitCode::from(2);
    }
    let command = args.remove(0);
    let subcommand = if args.is_empty() { String::new() } else { args.remove(0) };

    // Cờ được tách khỏi tham số vị trí: mỗi lệnh dùng tập cờ khác nhau, và một cờ sai phải là lỗi rõ ràng chứ
    // không im lặng bị bỏ qua (im lặng ở đây nghĩa là in nhầm dữ liệu của thư mục mặc định).
    let mut data_dir: Option<std::path::PathBuf> = None;
    let mut game_filter: Option<String> = None;
    let mut limit: usize = 1000;
    let mut positional: Vec<String> = Vec::new();
    let mut title_arg: Option<String> = None;
    let mut subject_arg: Option<String> = None;
    let mut grade_arg: Option<String> = None;
    let mut index_arg: Option<String> = None;
    let mut prompt_arg: Option<String> = None;
    let mut option_args: Vec<String> = Vec::new();
    let mut correct_arg: Option<String> = None;
    let mut explain_arg: Option<String> = None;
    let mut delta_arg: Option<String> = None;
    let mut topic_arg: Option<String> = None;
    let mut count_arg: Option<String> = None;
    let mut file_arg: Option<String> = None;
    let mut url_arg: Option<String> = None;
    let mut left_arg: Option<String> = None;
    let mut name_arg: Option<String> = None;
    let mut points_arg: Option<String> = None;
    let mut right_arg: Option<String> = None;
    let mut token_file_arg: Option<String> = None;
    let mut index = 0;
    while index < args.len() {
        match args[index].as_str() {
            "--data-dir" => match args.get(index + 1) {
                Some(value) => {
                    data_dir = Some(std::path::PathBuf::from(value));
                    index += 2;
                }
                None => {
                    eprintln!("--data-dir cần một đường dẫn");
                    return ExitCode::from(2);
                }
            },
            "--title" => match args.get(index + 1) {
                Some(value) => {
                    title_arg = Some(value.clone());
                    index += 2;
                }
                None => {
                    eprintln!("--title cần một giá trị");
                    return ExitCode::from(2);
                }
            },
            "--subject" => match args.get(index + 1) {
                Some(value) => {
                    subject_arg = Some(value.clone());
                    index += 2;
                }
                None => {
                    eprintln!("--subject cần một giá trị");
                    return ExitCode::from(2);
                }
            },
            "--index" => match args.get(index + 1) {
                Some(value) => {
                    index_arg = Some(value.clone());
                    index += 2;
                }
                None => {
                    eprintln!("--index cần một giá trị");
                    return ExitCode::from(2);
                }
            },
            "--prompt" => match args.get(index + 1) {
                Some(value) => {
                    prompt_arg = Some(value.clone());
                    index += 2;
                }
                None => {
                    eprintln!("--prompt cần một giá trị");
                    return ExitCode::from(2);
                }
            },
            "--option" => match args.get(index + 1) {
                Some(value) => {
                    option_args.push(value.clone());
                    index += 2;
                }
                None => {
                    eprintln!("--option cần một giá trị");
                    return ExitCode::from(2);
                }
            },
            "--correct" => match args.get(index + 1) {
                Some(value) => {
                    correct_arg = Some(value.clone());
                    index += 2;
                }
                None => {
                    eprintln!("--correct cần một giá trị");
                    return ExitCode::from(2);
                }
            },
            "--name" => match args.get(index + 1) {
                Some(value) => {
                    name_arg = Some(value.clone());
                    index += 2;
                }
                None => {
                    eprintln!("--name cần một giá trị");
                    return ExitCode::from(2);
                }
            },
            "--points" => match args.get(index + 1) {
                Some(value) => {
                    points_arg = Some(value.clone());
                    index += 2;
                }
                None => {
                    eprintln!("--points cần một giá trị");
                    return ExitCode::from(2);
                }
            },
            "--left" => match args.get(index + 1) {
                Some(value) => {
                    left_arg = Some(value.clone());
                    index += 2;
                }
                None => {
                    eprintln!("--left cần một giá trị");
                    return ExitCode::from(2);
                }
            },
            "--right" => match args.get(index + 1) {
                Some(value) => {
                    right_arg = Some(value.clone());
                    index += 2;
                }
                None => {
                    eprintln!("--right cần một giá trị");
                    return ExitCode::from(2);
                }
            },
            "--url" => match args.get(index + 1) {
                Some(value) => {
                    url_arg = Some(value.clone());
                    index += 2;
                }
                None => {
                    eprintln!("--url cần một giá trị");
                    return ExitCode::from(2);
                }
            },
            "--token-file" => match args.get(index + 1) {
                Some(value) => {
                    token_file_arg = Some(value.clone());
                    index += 2;
                }
                None => {
                    eprintln!("--token-file cần một giá trị");
                    return ExitCode::from(2);
                }
            },
            "--topic" => match args.get(index + 1) {
                Some(value) => {
                    topic_arg = Some(value.clone());
                    index += 2;
                }
                None => {
                    eprintln!("--topic cần một giá trị");
                    return ExitCode::from(2);
                }
            },
            "--count" => match args.get(index + 1) {
                Some(value) => {
                    count_arg = Some(value.clone());
                    index += 2;
                }
                None => {
                    eprintln!("--count cần một giá trị");
                    return ExitCode::from(2);
                }
            },
            "--file" => match args.get(index + 1) {
                Some(value) => {
                    file_arg = Some(value.clone());
                    index += 2;
                }
                None => {
                    eprintln!("--file cần một giá trị");
                    return ExitCode::from(2);
                }
            },
            "--delta" => match args.get(index + 1) {
                Some(value) => {
                    delta_arg = Some(value.clone());
                    index += 2;
                }
                None => {
                    eprintln!("--delta cần một giá trị (-1 = lên, 1 = xuống)");
                    return ExitCode::from(2);
                }
            },
            "--explain" => match args.get(index + 1) {
                Some(value) => {
                    explain_arg = Some(value.clone());
                    index += 2;
                }
                None => {
                    eprintln!("--explain cần một giá trị");
                    return ExitCode::from(2);
                }
            },
            "--grade" => match args.get(index + 1) {
                Some(value) => {
                    grade_arg = Some(value.clone());
                    index += 2;
                }
                None => {
                    eprintln!("--grade cần một giá trị");
                    return ExitCode::from(2);
                }
            },
            "--game" => match args.get(index + 1) {
                Some(value) => {
                    game_filter = Some(value.clone());
                    index += 2;
                }
                None => {
                    eprintln!("--game cần một mã trò");
                    return ExitCode::from(2);
                }
            },
            "--limit" => {
                let parsed = args.get(index + 1).and_then(|value| value.parse::<usize>().ok());
                match parsed {
                    Some(value) if value > 0 => {
                        limit = value;
                        index += 2;
                    }
                    _ => {
                        eprintln!("--limit cần một số dương");
                        return ExitCode::from(2);
                    }
                }
            }
            other => {
                positional.push(other.to_string());
                index += 1;
            }
        }
    }

    let data_dir = match data_dir {
        Some(dir) => dir,
        None => match default_data_dir() {
            Ok(dir) => dir,
            Err(error) => {
                eprintln!("edugame-cli: {error}");
                return ExitCode::from(2);
            }
        },
    };
    let db = data_dir.join("edugame.sqlite");
    let now = now_unix();

    // `ai` không cần cơ sở dữ liệu thư viện — nó đọc `settings.json` trong thư mục dữ liệu.
    if command == "ai" {
        let settings_path = data_dir.join("settings.json");
        return run_ai(
            Some(subcommand.as_str()),
            &settings_path,
            topic_arg,
            subject_arg,
            grade_arg,
            count_arg,
            file_arg,
            url_arg,
            token_file_arg,
        );
    }

    match (command.as_str(), subcommand.as_str()) {
        ("library", "list") => match read_library(&db, now) {
            Ok(rows) => {
                for row in rows {
                    println!("{}\t{}\t{}\t{}", row.id, row.title, row.meta, row.updated);
                }
                ExitCode::SUCCESS
            }
            Err(error) => {
                eprintln!("edugame-cli: {error}");
                ExitCode::from(1)
            }
        },
        ("sessions", "list") => match read_sessions(&db, game_filter.as_deref(), limit, now) {
            Ok(rows) => {
                for row in rows {
                    println!(
                        "{}\t{}\t{}\t{}\t{}/{}\t{}\t{}",
                        row.id,
                        row.game_id,
                        row.game_title,
                        row.player_name,
                        row.points,
                        row.max,
                        row.percent,
                        row.day
                    );
                }
                ExitCode::SUCCESS
            }
            Err(error) => {
                eprintln!("edugame-cli: {error}");
                ExitCode::from(1)
            }
        },
        ("games", "show") => {
            let Some(game_id) = positional.first().cloned() else {
                eprintln!("games show cần mã trò");
                return ExitCode::from(2);
            };
            match read_game(&db, &game_id) {
                Ok(Some(edit)) => {
                    println!("{}	{}	{}	{}	{}	{}", edit.id, edit.title, edit.subject, edit.grade, edit.template, edit.question_count);
                    ExitCode::SUCCESS
                }
                Ok(None) => {
                    eprintln!("edugame-cli: không tìm thấy trò chơi {game_id}");
                    ExitCode::from(1)
                }
                Err(error) => {
                    eprintln!("edugame-cli: {error}");
                    ExitCode::from(1)
                }
            }
        }
        ("games", "set-meta") => {
            let Some(game_id) = positional.first().cloned() else {
                eprintln!("games set-meta cần mã trò");
                return ExitCode::from(2);
            };
            let Some(title) = title_arg.clone() else {
                eprintln!("games set-meta cần --title");
                return ExitCode::from(2);
            };
            match save_meta(&db, &game_id, &title, subject_arg.as_deref().unwrap_or(""), grade_arg.as_deref().unwrap_or("")) {
                Ok(edit) => {
                    println!("{}	{}	{}	{}	{}	{}", edit.id, edit.title, edit.subject, edit.grade, edit.template, edit.question_count);
                    ExitCode::SUCCESS
                }
                Err(error) => {
                    eprintln!("edugame-cli: {error}");
                    ExitCode::from(1)
                }
            }
        }
        ("games", "questions") => {
            let Some(game_id) = positional.first().cloned() else {
                eprintln!("games questions cần mã trò");
                return ExitCode::from(2);
            };
            match read_questions(&db, &game_id) {
                Ok(questions) => {
                    print_questions(&questions);
                    ExitCode::SUCCESS
                }
                Err(error) => {
                    eprintln!("edugame-cli: {error}");
                    ExitCode::from(1)
                }
            }
        }
        ("games", "set-question") => {
            let Some(game_id) = positional.first().cloned() else {
                eprintln!("games set-question cần mã trò");
                return ExitCode::from(2);
            };
            let (Some(index_text), Some(prompt)) = (index_arg.clone(), prompt_arg.clone()) else {
                eprintln!("games set-question cần --index và --prompt");
                return ExitCode::from(2);
            };
            let Ok(index) = index_text.trim().parse::<usize>() else {
                eprintln!("--index phải là số thứ tự câu (bắt đầu từ 0)");
                return ExitCode::from(2);
            };
            let Some(correct_text) = correct_arg.clone() else {
                eprintln!("games set-question cần --correct");
                return ExitCode::from(2);
            };
            let Ok(correct) = correct_text.trim().parse::<i64>() else {
                eprintln!("--correct phải là vị trí đáp án đúng (bắt đầu từ 0)");
                return ExitCode::from(2);
            };
            match save_question(&db, &game_id, index, &prompt, &option_args, correct, explain_arg.as_deref()) {
                Ok(questions) => {
                    print_questions(&questions);
                    ExitCode::SUCCESS
                }
                Err(error) => {
                    eprintln!("edugame-cli: {error}");
                    ExitCode::from(1)
                }
            }
        }
        ("games", "add-question") => {
            let Some(game_id) = positional.first().cloned() else {
                eprintln!("games add-question cần mã trò");
                return ExitCode::from(2);
            };
            // `--after` bỏ trống = thêm vào cuối; `-1` = chèn lên đầu.
            let after = match index_arg.clone() {
                Some(text) => match text.trim().parse::<i64>() {
                    Ok(value) => value,
                    Err(_) => {
                        eprintln!("--after phải là số thứ tự câu (hoặc -1 để chèn lên đầu)");
                        return ExitCode::from(2);
                    }
                },
                None => i64::MAX,
            };
            match add_question(&db, &game_id, after) {
                Ok(questions) => {
                    print_questions(&questions);
                    ExitCode::SUCCESS
                }
                Err(error) => {
                    eprintln!("edugame-cli: {error}");
                    ExitCode::from(1)
                }
            }
        }
        ("games", "delete-question") => {
            let Some(game_id) = positional.first().cloned() else {
                eprintln!("games delete-question cần mã trò");
                return ExitCode::from(2);
            };
            let Some(index_text) = index_arg.clone() else {
                eprintln!("games delete-question cần --index");
                return ExitCode::from(2);
            };
            let Ok(index) = index_text.trim().parse::<usize>() else {
                eprintln!("--index phải là số thứ tự câu (bắt đầu từ 0)");
                return ExitCode::from(2);
            };
            match delete_question(&db, &game_id, index) {
                Ok(questions) => {
                    print_questions(&questions);
                    ExitCode::SUCCESS
                }
                Err(error) => {
                    eprintln!("edugame-cli: {error}");
                    ExitCode::from(1)
                }
            }
        }
        ("nested", _)
            if subcommand == "list"
                || subcommand == "set"
                || subcommand == "add"
                || subcommand == "add-stage"
                || subcommand == "delete-stage"
                || subcommand == "delete"
                || subcommand == "stage"
                || subcommand == "move-stage" =>
        {
            let Some(kind_text) = positional.first().cloned() else {
                eprintln!("nested cần loại trò: race hoặc treasure");
                return ExitCode::from(2);
            };
            // Hai lệnh thêm/xoá CHẶNG chỉ có nghĩa với kho báu, nên chúng nhận mã trò ở vị trí đầu.
            if subcommand == "move-stage" {
                let game_id = kind_text;
                let (Some(index_text), Some(delta_text)) = (index_arg.clone(), delta_arg.clone()) else {
                    eprintln!("nested move-stage cần --index và --delta");
                    return ExitCode::from(2);
                };
                let (Ok(index), Ok(delta)) = (index_text.trim().parse::<usize>(), delta_text.trim().parse::<i64>()) else {
                    eprintln!("--index phải là số thứ tự chặng, --delta là -1 hoặc 1");
                    return ExitCode::from(2);
                };
                if delta != -1 && delta != 1 {
                    eprintln!("--delta chỉ nhận -1 (lên) hoặc 1 (xuống)");
                    return ExitCode::from(2);
                }
                return match move_stage(&db, &game_id, index, delta) {
                    Ok(rows) => {
                        print_nested(&rows);
                        ExitCode::SUCCESS
                    }
                    Err(error) => {
                        eprintln!("edugame-cli: {error}");
                        ExitCode::from(1)
                    }
                };
            }
            if subcommand == "stage" {
                let game_id = kind_text;
                let Some(index_text) = index_arg.clone() else {
                    eprintln!("nested stage cần --index");
                    return ExitCode::from(2);
                };
                let Ok(index) = index_text.trim().parse::<usize>() else {
                    eprintln!("--index phải là số thứ tự chặng (bắt đầu từ 0)");
                    return ExitCode::from(2);
                };
                let points = match points_arg.clone() {
                    Some(text) => match text.trim().parse::<i64>() {
                        Ok(value) => Some(value),
                        Err(_) => {
                            eprintln!("--points phải là số");
                            return ExitCode::from(2);
                        }
                    },
                    None => None,
                };
                return match set_stage(&db, &game_id, index, name_arg.as_deref(), points) {
                    Ok(rows) => {
                        print_nested(&rows);
                        ExitCode::SUCCESS
                    }
                    Err(error) => {
                        eprintln!("edugame-cli: {error}");
                        ExitCode::from(1)
                    }
                };
            }
            if subcommand == "add-stage" || subcommand == "delete-stage" {
                let game_id = kind_text;
                let outcome = if subcommand == "add-stage" {
                    add_stage(&db, &game_id)
                } else {
                    let Some(index_text) = index_arg.clone() else {
                        eprintln!("nested delete-stage cần --index");
                        return ExitCode::from(2);
                    };
                    let Ok(index) = index_text.trim().parse::<usize>() else {
                        eprintln!("--index phải là số thứ tự chặng (bắt đầu từ 0)");
                        return ExitCode::from(2);
                    };
                    delete_stage(&db, &game_id, index)
                };
                return match outcome {
                    Ok(questions) => {
                        print_nested(&questions);
                        ExitCode::SUCCESS
                    }
                    Err(error) => {
                        eprintln!("edugame-cli: {error}");
                        ExitCode::from(1)
                    }
                };
            }
            let Some(kind) = NestedKind::parse_text(&kind_text) else {
                eprintln!("loại trò phải là `race` hoặc `treasure`");
                return ExitCode::from(2);
            };
            let Some(game_id) = positional.get(1).cloned() else {
                eprintln!("nested cần mã trò");
                return ExitCode::from(2);
            };
            let outcome = match subcommand.as_str() {
                "list" => read_nested(&db, &game_id, kind),
                "delete" => {
                    let Some(index_text) = index_arg.clone() else {
                        eprintln!("nested delete cần --index");
                        return ExitCode::from(2);
                    };
                    let Ok(index) = index_text.trim().parse::<usize>() else {
                        eprintln!("--index phải là số thứ tự câu (bắt đầu từ 0)");
                        return ExitCode::from(2);
                    };
                    delete_nested(&db, &game_id, kind, index)
                }
                "set" => {
                    let (Some(index_text), Some(prompt)) = (index_arg.clone(), prompt_arg.clone()) else {
                        eprintln!("nested set cần --index và --prompt");
                        return ExitCode::from(2);
                    };
                    let Ok(index) = index_text.trim().parse::<usize>() else {
                        eprintln!("--index phải là số thứ tự câu (bắt đầu từ 0)");
                        return ExitCode::from(2);
                    };
                    let Some(correct_text) = correct_arg.clone() else {
                        eprintln!("nested set cần --correct");
                        return ExitCode::from(2);
                    };
                    let Ok(correct) = correct_text.trim().parse::<i64>() else {
                        eprintln!("--correct phải là vị trí đáp án đúng (bắt đầu từ 0)");
                        return ExitCode::from(2);
                    };
                    save_nested(
                        &db,
                        &game_id,
                        kind,
                        index,
                        &prompt,
                        &option_args,
                        correct,
                        explain_arg.as_deref(),
                    )
                }
                _ => {
                    let after = match index_arg.clone() {
                        Some(text) => match text.trim().parse::<i64>() {
                            Ok(value) => value,
                            Err(_) => {
                                eprintln!("--after phải là số thứ tự câu (hoặc -1 để chèn lên đầu)");
                                return ExitCode::from(2);
                            }
                        },
                        None => i64::MAX,
                    };
                    add_nested(&db, &game_id, kind, after)
                }
            };
            match outcome {
                Ok(questions) => {
                    print_nested(&questions);
                    ExitCode::SUCCESS
                }
                Err(error) => {
                    eprintln!("edugame-cli: {error}");
                    ExitCode::from(1)
                }
            }
        }
        ("pairs", "list") => {
            let Some(game_id) = positional.first().cloned() else {
                eprintln!("pairs list cần mã trò");
                return ExitCode::from(2);
            };
            match read_pairs(&db, &game_id) {
                Ok(pairs) => {
                    print_pairs(&pairs);
                    ExitCode::SUCCESS
                }
                Err(error) => {
                    eprintln!("edugame-cli: {error}");
                    ExitCode::from(1)
                }
            }
        }
        ("pairs", "set") => {
            let (Some(game_id), Some(index_text)) = (positional.first().cloned(), index_arg.clone()) else {
                eprintln!("pairs set cần mã trò và --index");
                return ExitCode::from(2);
            };
            let (Some(left), Some(right)) = (left_arg.clone(), right_arg.clone()) else {
                eprintln!("pairs set cần --left và --right");
                return ExitCode::from(2);
            };
            let Ok(index) = index_text.trim().parse::<usize>() else {
                eprintln!("--index phải là số thứ tự cặp (bắt đầu từ 0)");
                return ExitCode::from(2);
            };
            match save_pair(&db, &game_id, index, &left, &right) {
                Ok(pairs) => {
                    print_pairs(&pairs);
                    ExitCode::SUCCESS
                }
                Err(error) => {
                    eprintln!("edugame-cli: {error}");
                    ExitCode::from(1)
                }
            }
        }
        ("pairs", "add") => {
            let Some(game_id) = positional.first().cloned() else {
                eprintln!("pairs add cần mã trò");
                return ExitCode::from(2);
            };
            let after = match index_arg.clone() {
                Some(text) => match text.trim().parse::<i64>() {
                    Ok(value) => value,
                    Err(_) => {
                        eprintln!("--after phải là số thứ tự cặp (hoặc -1 để chèn lên đầu)");
                        return ExitCode::from(2);
                    }
                },
                None => i64::MAX,
            };
            match add_pair(&db, &game_id, after) {
                Ok(pairs) => {
                    print_pairs(&pairs);
                    ExitCode::SUCCESS
                }
                Err(error) => {
                    eprintln!("edugame-cli: {error}");
                    ExitCode::from(1)
                }
            }
        }
        ("pairs", "delete") => {
            let (Some(game_id), Some(index_text)) = (positional.first().cloned(), index_arg.clone()) else {
                eprintln!("pairs delete cần mã trò và --index");
                return ExitCode::from(2);
            };
            let Ok(index) = index_text.trim().parse::<usize>() else {
                eprintln!("--index phải là số thứ tự cặp (bắt đầu từ 0)");
                return ExitCode::from(2);
            };
            match delete_pair(&db, &game_id, index) {
                Ok(pairs) => {
                    print_pairs(&pairs);
                    ExitCode::SUCCESS
                }
                Err(error) => {
                    eprintln!("edugame-cli: {error}");
                    ExitCode::from(1)
                }
            }
        }
        ("games", "move-question") => {
            let Some(game_id) = positional.first().cloned() else {
                eprintln!("games move-question cần mã trò");
                return ExitCode::from(2);
            };
            let (Some(index_text), Some(delta_text)) = (index_arg.clone(), delta_arg.clone()) else {
                eprintln!("games move-question cần --index và --delta");
                return ExitCode::from(2);
            };
            let (Ok(index), Ok(delta)) = (index_text.trim().parse::<usize>(), delta_text.trim().parse::<i64>()) else {
                eprintln!("--index phải là số thứ tự câu, --delta là -1 hoặc 1");
                return ExitCode::from(2);
            };
            if delta != -1 && delta != 1 {
                eprintln!("--delta chỉ nhận -1 (lên) hoặc 1 (xuống)");
                return ExitCode::from(2);
            }
            match move_question(&db, &game_id, index, delta) {
                Ok(questions) => {
                    print_questions(&questions);
                    ExitCode::SUCCESS
                }
                Err(error) => {
                    eprintln!("edugame-cli: {error}");
                    ExitCode::from(1)
                }
            }
        }
        ("lessons", "list") => match read_lessons(&db, now) {
            Ok(rows) => {
                for row in rows {
                    println!(
                        "{}	{}	{}	{}	{}	{}	{}	{}",
                        row.id,
                        row.title,
                        row.subject,
                        row.grade,
                        row.stages,
                        row.total_minutes,
                        row.progress_label,
                        row.updated
                    );
                }
                ExitCode::SUCCESS
            }
            Err(error) => {
                eprintln!("edugame-cli: {error}");
                ExitCode::from(1)
            }
        },
        ("sessions", "stats") => {
            let Some(game_id) = positional.first().cloned() else {
                eprintln!("sessions stats cần mã trò");
                return ExitCode::from(2);
            };
            match read_sessions(&db, Some(&game_id), limit, now) {
                Ok(rows) => {
                    let stats = stats_for_game(&rows);
                    println!("{}\t{}\t{}/{}\t{}", game_id, stats.plays, stats.best_points, stats.best_max, stats.last_day);
                    ExitCode::SUCCESS
                }
                Err(error) => {
                    eprintln!("edugame-cli: {error}");
                    ExitCode::from(1)
                }
            }
        }
        _ => {
            eprintln!("{USAGE}");
            ExitCode::from(2)
        }
    }
}

/// Một dòng một câu: thứ tự · câu hỏi · số phương án · vị trí đáp án đúng · giải thích (rỗng thì để trống).
fn print_questions(questions: &[edugame_studio_tauri_lib::question_edit_model::QuestionView]) {
    for question in questions {
        println!(
            "{}	{}	{}	{}	{}",
            question.index,
            question.prompt,
            question.options.len(),
            question.correct_index,
            question.explain
        );
    }
}

/// `ai prepare` / `ai parse` — chạy được **không cần mạng**: một lệnh dựng yêu cầu, một lệnh kiểm phản hồi đã lưu.
#[allow(clippy::too_many_arguments)]
fn run_ai(
    action: Option<&str>,
    settings_path: &std::path::Path,
    topic: Option<String>,
    subject: Option<String>,
    grade: Option<String>,
    count: Option<String>,
    file: Option<String>,
    url: Option<String>,
    token_file: Option<String>,
) -> ExitCode {
    let view = read_view(settings_path);
    let count_value = match count {
        Some(text) => match text.trim().parse::<u32>() {
            Ok(value) => value,
            Err(_) => {
                eprintln!("--count phải là số");
                return ExitCode::from(2);
            }
        },
        None => 5,
    };

    match action {
        Some("prepare") => {
            let job = AiJob {
                topic: topic.unwrap_or_default(),
                subject: subject.unwrap_or_default(),
                grade: grade.unwrap_or_default(),
                count: count_value,
            };
            match prepare(&job, &view) {
                Ok(request) => {
                    println!("model\t{}", request.model);
                    println!("mode\t{}", if view.ai_mode.is_empty() { "(chưa đặt)" } else { &view.ai_mode });
                    println!("--- prompt ---");
                    println!("{}", redact(&request.prompt, ""));
                    println!("--- hết ---");
                    println!("chưa gọi mạng: bước nối HTTP là việc của nhát sau");
                    ExitCode::SUCCESS
                }
                Err(error) => {
                    eprintln!("edugame-cli: {error}");
                    ExitCode::from(1)
                }
            }
        }
        Some("parse") => {
            let Some(path) = file else {
                eprintln!("ai parse cần --file");
                return ExitCode::from(2);
            };
            let Ok(raw) = std::fs::read_to_string(&path) else {
                eprintln!("edugame-cli: không đọc được tệp {path}");
                return ExitCode::from(1);
            };
            match parse_questions(&raw, count_value) {
                Ok(questions) => {
                    for question in &questions {
                        println!("{}\t{}\t{}\t{}", question.prompt, question.options.len(), question.correct_index, question.explain);
                    }
                    ExitCode::SUCCESS
                }
                Err(error) => {
                    eprintln!("edugame-cli: {error}");
                    ExitCode::from(1)
                }
            }
        }
        Some("live") => {
            // Gửi THẬT. Token đọc từ tệp để không lộ qua danh sách tiến trình (argv ai cũng đọc được).
            let (Some(url), Some(token_file)) = (url, token_file) else {
                eprintln!("ai live cần --url và --token-file (token không nhận qua dòng lệnh)");
                return ExitCode::from(2);
            };
            let Ok(token) = std::fs::read_to_string(&token_file) else {
                eprintln!("edugame-cli: không đọc được tệp token {token_file}");
                return ExitCode::from(1);
            };
            let token = token.trim().to_string();
            if token.is_empty() {
                eprintln!("edugame-cli: tệp token rỗng");
                return ExitCode::from(1);
            }
            let job = AiJob {
                topic: topic.unwrap_or_default(),
                subject: subject.unwrap_or_default(),
                grade: grade.unwrap_or_default(),
                count: count_value,
            };
            let request = match prepare(&job, &view) {
                Ok(request) => request,
                Err(error) => {
                    eprintln!("edugame-cli: {error}");
                    return ExitCode::from(1);
                }
            };
            let transport = HttpTransport::new(url, token.clone());
            let outcome = match transport.send_measured(&request.model, &request.prompt) {
                Ok(outcome) => outcome,
                Err(error) => {
                    eprintln!("edugame-cli: {}", redact(&error, &token));
                    return ExitCode::from(1);
                }
            };
            println!("status	{}", outcome.status);
            println!("ms	{}", outcome.millis);
            let text = match text_from_response(outcome.status, &outcome.body) {
                Ok(text) => text,
                Err(error) => {
                    eprintln!("edugame-cli: {}", redact(&error, &token));
                    return ExitCode::from(1);
                }
            };
            match parse_questions(&text, job.count) {
                Ok(questions) => {
                    for question in &questions {
                        println!("{}	{}	{}	{}", question.prompt, question.options.len(), question.correct_index, question.explain);
                    }
                    println!("câu	{}", questions.len());
                    ExitCode::SUCCESS
                }
                Err(error) => {
                    eprintln!("edugame-cli: {}", redact(&error, &token));
                    ExitCode::from(1)
                }
            }
        }
        _ => {
            eprintln!("dùng: edugame-cli ai prepare … | ai parse --file … | ai live --url … --token-file …");
            ExitCode::from(2)
        }
    }
}

/// Đọc `--data-dir` mà không cần đến phần parse đầy đủ (nhánh `ai` chạy trước nhánh thư viện).
fn data_dir_flag(args: &[String]) -> Option<std::path::PathBuf> {
    let position = args.iter().position(|arg| arg == "--data-dir")?;
    args.get(position + 1).map(std::path::PathBuf::from)
}

/// Một dòng một cặp: thứ tự · vế trái · vế phải · có tài nguyên riêng hay không.
fn print_pairs(pairs: &[PairView]) {
    for pair in pairs {
        println!("{}	{}	{}	{}", pair.index, pair.left, pair.right, if pair.has_asset { "có-tài-nguyên" } else { "" });
    }
}

/// Một dòng một câu hỏi sâu: nhãn (chặng/câu) · nội dung · số phương án · vị trí đáp án · giải thích.
fn print_nested(questions: &[NestedQuestion]) {
    for row in questions {
        println!(
            "{}	{}	{}	{}	{}",
            row.label, row.question.prompt, row.question.options.len(), row.question.correct_index, row.question.explain
        );
    }
}
