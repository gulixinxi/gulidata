#[cfg(not(debug_assertions))]
use std::net::TcpListener;
use std::path::PathBuf;
use std::process::{Child, Command};
#[cfg(not(debug_assertions))]
use std::process::Stdio;
use std::sync::Mutex;
use serde::{Deserialize, Serialize};
use trash::delete;
use tauri::{Manager, WebviewUrl, WebviewWindowBuilder};

const DEV_URL: &str = "http://127.0.0.1:3000";

struct BackendProcess(Mutex<Option<Child>>);

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct RuntimeConfig {
    api_host: Option<String>,
    api_port: Option<u16>,
    api_origin: Option<String>,
    updated_at: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct ScanCandidate {
    label: String,
    path: String,
    exists: bool,
    recommended: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct DesktopEnvironment {
    is_packaged: bool,
    app_data_dir: Option<String>,
    runtime: Option<RuntimeConfig>,
    default_scan_candidates: Vec<ScanCandidate>,
}

#[cfg(not(debug_assertions))]
fn resolve_app_data_dir_from_app(app: &tauri::App) -> Result<PathBuf, String> {
    if let Ok(path) = std::env::var("GULIDATA_APPDATA_DIR") {
        let candidate = PathBuf::from(path);
        std::fs::create_dir_all(&candidate)
            .map_err(|error| format!("创建自定义应用数据目录失败：{error}"))?;
        return Ok(candidate);
    }

    app
        .path()
        .app_data_dir()
        .map_err(|error| format!("获取应用数据目录失败：{error}"))
}

fn resolve_app_data_dir_from_handle(app: &tauri::AppHandle) -> Result<PathBuf, String> {
    if let Ok(path) = std::env::var("GULIDATA_APPDATA_DIR") {
        let candidate = PathBuf::from(path);
        std::fs::create_dir_all(&candidate)
            .map_err(|error| format!("创建自定义应用数据目录失败：{error}"))?;
        return Ok(candidate);
    }

    app
        .path()
        .app_data_dir()
        .map_err(|error| format!("获取应用数据目录失败：{error}"))
}

fn find_runtime_file() -> Option<PathBuf> {
    if let Ok(path) = std::env::var("GULIDATA_RUNTIME_FILE") {
        let candidate = PathBuf::from(path);
        if candidate.is_file() {
            return Some(candidate);
        }
    }

    let mut roots = Vec::new();
    if let Ok(current_dir) = std::env::current_dir() {
        roots.push(current_dir);
    }
    if let Ok(exe) = std::env::current_exe() {
        if let Some(parent) = exe.parent() {
            roots.push(parent.to_path_buf());
        }
    }

    for root in roots {
        for ancestor in root.ancestors() {
            let candidate = ancestor.join("data").join("runtime.json");
            if candidate.is_file() {
                return Some(candidate);
            }
        }
    }

    None
}

fn push_scan_candidate(candidates: &mut Vec<ScanCandidate>, label: &str, path: PathBuf, recommended: bool) {
    if candidates.iter().any(|candidate| candidate.path == path.to_string_lossy()) {
        return;
    }

    candidates.push(ScanCandidate {
        label: label.into(),
        exists: path.is_dir(),
        path: path.to_string_lossy().to_string(),
        recommended,
    });
}

fn default_scan_candidates() -> Vec<ScanCandidate> {
    let mut candidates = Vec::new();

    if let Ok(user_profile) = std::env::var("USERPROFILE") {
        let home = PathBuf::from(user_profile);
        push_scan_candidate(&mut candidates, "桌面", home.join("Desktop"), true);
        push_scan_candidate(&mut candidates, "下载", home.join("Downloads"), true);
        push_scan_candidate(&mut candidates, "文档", home.join("Documents"), true);
        push_scan_candidate(
            &mut candidates,
            "微信文件",
            home.join("Documents").join("WeChat Files"),
            true,
        );
    }

    #[cfg(not(target_os = "windows"))]
    if let Ok(home_dir) = std::env::var("HOME") {
        let home = PathBuf::from(home_dir);
        push_scan_candidate(&mut candidates, "桌面", home.join("Desktop"), true);
        push_scan_candidate(&mut candidates, "下载", home.join("Downloads"), true);
        push_scan_candidate(&mut candidates, "文档", home.join("Documents"), true);
    }

    candidates
}

fn read_runtime_config_file(runtime_file: PathBuf) -> Result<RuntimeConfig, String> {
    let content = std::fs::read_to_string(&runtime_file)
        .map_err(|error| format!("读取运行时配置失败：{error}"))?;
    serde_json::from_str(&content)
        .map_err(|error| format!("运行时配置格式错误：{error}"))
}

#[cfg(not(debug_assertions))]
fn find_available_port(start: u16) -> Result<u16, String> {
    for port in start..start + 40 {
        if TcpListener::bind(("127.0.0.1", port)).is_ok() {
            return Ok(port);
        }
    }
    Err(format!("无法从端口 {start} 起找到可用后端端口。"))
}

#[cfg(not(debug_assertions))]
fn write_runtime_file(path: &PathBuf, port: u16) -> Result<RuntimeConfig, String> {
    let config = RuntimeConfig {
        api_host: Some("127.0.0.1".into()),
        api_port: Some(port),
        api_origin: Some(format!("http://127.0.0.1:{port}")),
        updated_at: Some(format!("{:?}", std::time::SystemTime::now())),
    };
    if let Some(parent) = path.parent() {
        std::fs::create_dir_all(parent).map_err(|error| format!("创建运行时目录失败：{error}"))?;
    }
    let payload = serde_json::to_string_pretty(&config).map_err(|error| format!("序列化运行时配置失败：{error}"))?;
    std::fs::write(path, payload).map_err(|error| format!("写入运行时配置失败：{error}"))?;
    Ok(config)
}

#[cfg(not(debug_assertions))]
fn start_backend(app: &tauri::App) -> Result<(), String> {
    let app_data_dir = resolve_app_data_dir_from_app(app)?;
    std::fs::create_dir_all(&app_data_dir).map_err(|error| format!("创建应用数据目录失败：{error}"))?;

    let runtime_file = app_data_dir.join("runtime.json");
    let data_dir = app_data_dir.join("data");
    std::fs::create_dir_all(&data_dir).map_err(|error| format!("创建数据目录失败：{error}"))?;

    let port = find_available_port(3001)?;
    write_runtime_file(&runtime_file, port)?;

    #[cfg(debug_assertions)]
    let backend_exe = std::env::current_dir()
        .map_err(|error| format!("获取当前目录失败：{error}"))?
        .join("..")
        .join("..")
        .join("backend")
        .join("dist")
        .join("gulidata-backend.exe");

    #[cfg(not(debug_assertions))]
    let backend_exe = app.path().resource_dir()
        .map_err(|error| format!("获取资源目录失败：{error}"))?
        .join("bin")
        .join("gulidata-backend.exe");

    if !backend_exe.is_file() {
        return Err(format!("未找到后端程序：{}", backend_exe.display()));
    }

    let db_url = format!("sqlite:///{}", data_dir.join("gulidata.db").to_string_lossy().replace('\\', "/"));
    let child = Command::new(&backend_exe)
        .env("API_HOST", "127.0.0.1")
        .env("API_PORT", port.to_string())
        .env("GULIDATA_DATA_DIR", &data_dir)
        .env("GULIDATA_RUNTIME_FILE", &runtime_file)
        .env("DATABASE_URL", db_url)
        .stdin(Stdio::null())
        .stdout(Stdio::null())
        .stderr(Stdio::null())
        .spawn()
        .map_err(|error| format!("启动后端服务失败：{error}"))?;

    app.manage(BackendProcess(Mutex::new(Some(child))));
    Ok(())
}

#[tauri::command]
fn get_runtime_config(app: tauri::AppHandle) -> Result<RuntimeConfig, String> {
    let app_runtime_file = resolve_app_data_dir_from_handle(&app)
        .ok()
        .map(|path| path.join("runtime.json"))
        .filter(|path| path.is_file());
    let runtime_file = app_runtime_file
        .or_else(find_runtime_file)
        .ok_or_else(|| "未找到运行时 API 配置文件。".to_string())?;
    read_runtime_config_file(runtime_file)
}

#[tauri::command]
fn get_desktop_environment(app: tauri::AppHandle) -> Result<DesktopEnvironment, String> {
    let app_data_dir = resolve_app_data_dir_from_handle(&app).ok();
    let runtime = app_data_dir
        .as_ref()
        .map(|path| path.join("runtime.json"))
        .filter(|path| path.is_file())
        .or_else(find_runtime_file)
        .and_then(|path| read_runtime_config_file(path).ok());

    Ok(DesktopEnvironment {
        is_packaged: !cfg!(debug_assertions),
        app_data_dir: app_data_dir.map(|path| path.to_string_lossy().to_string()),
        runtime,
        default_scan_candidates: default_scan_candidates(),
    })
}

#[tauri::command]
fn reveal_in_folder(path: String) -> Result<(), String> {
    let input = PathBuf::from(&path);
    let reveal_target = if input.is_dir() {
        input.clone()
    } else {
        input.parent()
            .map(|parent| parent.to_path_buf())
            .unwrap_or_else(|| input.clone())
    };

    #[cfg(target_os = "windows")]
    {
        let status = if input.exists() && input.is_file() {
            Command::new("explorer")
                .arg("/select,")
                .arg(&path)
                .status()
        } else {
            Command::new("explorer").arg(&reveal_target).status()
        }
        .map_err(|error| format!("无法打开资源管理器：{error}"))?;

        if status.success() {
            return Ok(());
        }

        return Err("资源管理器打开失败。".into());
    }

    #[cfg(target_os = "macos")]
    {
        let status = if input.exists() && input.is_file() {
            Command::new("open")
                .arg("-R")
                .arg(&path)
                .status()
        } else {
            Command::new("open").arg(&reveal_target).status()
        }
        .map_err(|error| format!("无法打开 Finder：{error}"))?;

        if status.success() {
            return Ok(());
        }

        return Err("Finder 打开失败。".into());
    }

    #[cfg(all(unix, not(target_os = "macos")))]
    {
        let status = Command::new("xdg-open")
            .arg(&reveal_target)
            .status()
            .map_err(|error| format!("无法打开文件管理器：{error}"))?;

        if status.success() {
            return Ok(());
        }

        return Err("文件管理器打开失败。".into());
    }
}

#[tauri::command]
fn open_file(path: String) -> Result<(), String> {
    let input = PathBuf::from(&path);
    if !input.exists() {
        return Err("目标文件不存在。".into());
    }

    #[cfg(target_os = "windows")]
    {
        let status = Command::new("cmd")
            .args(["/C", "start", "", &path])
            .status()
            .map_err(|error| format!("无法打开文件：{error}"))?;

        if status.success() {
            return Ok(());
        }

        return Err("系统未能打开该文件。".into());
    }

    #[cfg(target_os = "macos")]
    {
        let status = Command::new("open")
            .arg(&path)
            .status()
            .map_err(|error| format!("无法打开文件：{error}"))?;

        if status.success() {
            return Ok(());
        }

        return Err("系统未能打开该文件。".into());
    }

    #[cfg(all(unix, not(target_os = "macos")))]
    {
        let status = Command::new("xdg-open")
            .arg(&path)
            .status()
            .map_err(|error| format!("无法打开文件：{error}"))?;

        if status.success() {
            return Ok(());
        }

        return Err("系统未能打开该文件。".into());
    }
}

#[tauri::command]
fn open_external_url(url: String) -> Result<(), String> {
    let allowed = ["https://", "http://", "mailto:", "tencent://"];
    if !allowed.iter().any(|prefix| url.starts_with(prefix)) {
        return Err("不支持的外部链接协议。".into());
    }

    #[cfg(target_os = "windows")]
    {
        let status = Command::new("cmd")
            .args(["/C", "start", "", &url])
            .status()
            .map_err(|error| format!("无法打开外部链接：{error}"))?;

        if status.success() {
            return Ok(());
        }

        return Err("系统未能打开该外部链接。".into());
    }

    #[cfg(target_os = "macos")]
    {
        let status = Command::new("open")
            .arg(&url)
            .status()
            .map_err(|error| format!("无法打开外部链接：{error}"))?;

        if status.success() {
            return Ok(());
        }

        return Err("系统未能打开该外部链接。".into());
    }

    #[cfg(all(unix, not(target_os = "macos")))]
    {
        let status = Command::new("xdg-open")
            .arg(&url)
            .status()
            .map_err(|error| format!("无法打开外部链接：{error}"))?;

        if status.success() {
            return Ok(());
        }

        return Err("系统未能打开该外部链接。".into());
    }
}

#[tauri::command]
fn move_to_trash(path: String) -> Result<(), String> {
    let input = PathBuf::from(&path);
    if !input.exists() {
        return Err("目标文件不存在。".into());
    }

    delete(&input).map_err(|error| format!("移入系统回收站失败：{error}"))?;
    Ok(())
}

#[tauri::command]
fn choose_directory() -> Result<Option<String>, String> {
    #[cfg(target_os = "windows")]
    {
        let script = r#"
Add-Type -AssemblyName System.Windows.Forms
$dialog = New-Object System.Windows.Forms.FolderBrowserDialog
$dialog.Description = '选择谷粒资料宝扫描目录'
$dialog.ShowNewFolderButton = $false
if ($dialog.ShowDialog() -eq [System.Windows.Forms.DialogResult]::OK) {
  [Console]::OutputEncoding = [System.Text.Encoding]::UTF8
  Write-Output $dialog.SelectedPath
}
"#;

        let output = Command::new("powershell")
            .args(["-NoProfile", "-Sta", "-Command", script])
            .output()
            .map_err(|error| format!("无法打开目录选择器：{error}"))?;

        if !output.status.success() {
            return Err("目录选择器打开失败。".into());
        }

        let selected_path = String::from_utf8_lossy(&output.stdout).trim().to_string();
        if selected_path.is_empty() {
            return Ok(None);
        }

        return Ok(Some(selected_path));
    }

    #[cfg(not(target_os = "windows"))]
    {
        Ok(None)
    }
}

fn main() {
    tauri::Builder::default()
        .setup(|app| {
            #[cfg(not(debug_assertions))]
            start_backend(app)?;

            let webview_data_dir = if cfg!(debug_assertions) {
                std::env::temp_dir().join(format!(
                    "gulidata-shell-webview-dev-{}",
                    std::process::id()
                ))
            } else {
                std::env::temp_dir().join("gulidata-shell-webview")
            };

            let url = if cfg!(debug_assertions) {
                WebviewUrl::External(DEV_URL.parse().unwrap())
            } else {
                WebviewUrl::App("index.html".into())
            };

            let main_window = WebviewWindowBuilder::new(app, "main", url)
                .data_directory(webview_data_dir)
                .title("谷粒资料宝")
                .inner_size(1440.0, 960.0)
                .resizable(true)
                .visible(true)
                .center()
                .build()
                .map_err(|error| format!("主窗口创建失败：{error:?}"))?;

            main_window
                .show()
                .map_err(|error| format!("主窗口显示失败：{error:?}"))?;
            main_window
                .set_focus()
                .map_err(|error| format!("主窗口聚焦失败：{error:?}"))?;

            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            choose_directory,
            get_desktop_environment,
            get_runtime_config,
            reveal_in_folder,
            open_file,
            open_external_url,
            move_to_trash
        ])
        .on_window_event(|window, event| {
            if matches!(event, tauri::WindowEvent::Destroyed) && window.label() == "main" {
                if let Some(state) = window.try_state::<BackendProcess>() {
                    if let Ok(mut guard) = state.0.lock() {
                        if let Some(mut child) = guard.take() {
                            let _ = child.kill();
                        }
                    }
                }
            }
        })
        .run(tauri::generate_context!())
        .expect("error while running gulidata tauri shell");
}
