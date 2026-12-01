// Learn more about Tauri commands at https://tauri.app/develop/calling-rust/
use serde::{Deserialize};
use tauri::{Emitter, Manager};

// 内置 TCC 编译器 + SGL 源码快照 + SDL2.dll。
// build.rs 在构建期把它们打成 designer_runtime.zip，此处整体嵌入 exe，
// 首次运行仿真时释放到 %TEMP%\sgltoolkit_runtime。
// 因此最终用户无需安装 gcc / MinGW，也无需 CMake / make 或额外源码目录。
static DESIGNER_RUNTIME_ZIP: &[u8] =
    include_bytes!(concat!(env!("OUT_DIR"), "/designer_runtime.zip"));
static DESIGNER_RUNTIME_LOCK: std::sync::Mutex<()> = std::sync::Mutex::new(());
const DESIGNER_COMPILER_TAG: &str = "tcc-0.9.27";

// 将 sgl_font_conv.exe 嵌入到主程序中（编译时嵌入到二进制中）
#[cfg(all(target_os = "windows", target_arch = "x86_64"))]
static SGL_FONT_CONV_EXE: &[u8] = include_bytes!("../binaries/sgl_font_conv-x86_64-pc-windows-msvc.exe");

#[cfg(not(all(target_os = "windows", target_arch = "x86_64")))]
static SGL_FONT_CONV_EXE: &[u8] = &[];

// 内置图标字体：编译期一起打进 exe，运行时释放到临时目录后即可被前端与取模工具读取。
// 新增字体时，把文件放进 binaries/ 并在下面数组里加一行即可（tauri.conf.json 的 resources 同步补一份）。
// 用户自己的图标字体无需改动这里：设计器「资源 → 添加字体」可直接导入本地 TTF/OTF。
static BUILTIN_ICON_FONTS: &[(&str, &[u8])] = &[
    ("FontAwesome.otf", include_bytes!("../binaries/FontAwesome.otf")),
    ("Blockheads United.ttf", include_bytes!("../binaries/Blockheads United.ttf")),
    ("CatgirlSystemFont-Regular.otf", include_bytes!("../binaries/CatgirlSystemFont-Regular.otf")),
    ("Floralia Dingbat.ttf", include_bytes!("../binaries/Floralia Dingbat.ttf")),
    ("HazardSigns.ttf", include_bytes!("../binaries/HazardSigns.ttf")),
    ("Herlora Floral Dingbat.ttf", include_bytes!("../binaries/Herlora Floral Dingbat.ttf")),
    ("MaterialIcons-Regular.ttf", include_bytes!("../binaries/MaterialIcons-Regular.ttf")),
    ("MaterialIconsOutlined-Regular.otf", include_bytes!("../binaries/MaterialIconsOutlined-Regular.otf")),
    ("MaterialIconsRound-Regular.otf", include_bytes!("../binaries/MaterialIconsRound-Regular.otf")),
    ("MaterialIconsSharp-Regular.otf", include_bytes!("../binaries/MaterialIconsSharp-Regular.otf")),
    ("MaterialIconsTwoTone-Regular.otf", include_bytes!("../binaries/MaterialIconsTwoTone-Regular.otf")),
    ("Numberpile.otf", include_bytes!("../binaries/Numberpile.otf")),
    ("Type Icons.ttf", include_bytes!("../binaries/Type Icons.ttf")),
    ("icon-works-webfont.ttf", include_bytes!("../binaries/icon-works-webfont.ttf")),
    ("file-icons.ttf", include_bytes!("../binaries/file-icons.ttf")),
];

// 提取嵌入的 exe 到临时目录，返回 exe 路径
fn extract_embedded_exe() -> Result<std::path::PathBuf, String> {
    use std::io::Write;
    
    let temp_dir = std::env::temp_dir().join("sgltoolkit_sidecar");
    std::fs::create_dir_all(&temp_dir).map_err(|e| format!("创建临时目录失败: {}", e))?;
    
    let exe_path = temp_dir.join("sgl_font_conv.exe");
    
    // 内容一致才复用（只比大小会漏掉体积相同的旧版本，导致新参数不生效）
    if let Ok(existing) = std::fs::read(&exe_path) {
        if existing.as_slice() == SGL_FONT_CONV_EXE {
            return Ok(exe_path);
        }
    }
    
    let mut file = std::fs::File::create(&exe_path).map_err(|e| format!("创建临时文件失败: {}", e))?;
    file.write_all(SGL_FONT_CONV_EXE).map_err(|e| format!("写入临时文件失败: {}", e))?;
    
    Ok(exe_path)
}

// ---------- 内置图标字体（随程序打包，用户可直接选用） ----------

#[derive(Clone, serde::Serialize)]
struct BuiltinIconFont {
    /// 面向用户的显示名
    name: String,
    /// 文件名
    file: String,
    /// 释放后的磁盘绝对路径
    path: String,
}

/// 把内嵌字体释放到与 sidecar 相同的临时目录，内容一致则直接复用。
/// 返回绝对路径：前端用它解析预览，C 取模工具可直接作为 --font 参数读取。
fn extract_builtin_font(file_name: &str, data: &[u8]) -> Result<String, String> {
    let temp_dir = std::env::temp_dir().join("sgltoolkit_sidecar");
    std::fs::create_dir_all(&temp_dir).map_err(|e| format!("创建临时目录失败: {}", e))?;

    let path = temp_dir.join(file_name);
    if let Ok(existing) = std::fs::read(&path) {
        if existing.as_slice() == data {
            return Ok(path.to_string_lossy().into_owned());
        }
    }
    std::fs::write(&path, data).map_err(|e| format!("写入内置字体失败: {}", e))?;
    Ok(path.to_string_lossy().into_owned())
}

/// 列出随工具打包的全部内置图标字体，供「图标字体文件」处逐个添加到预览。
/// 显示名直接读字体的 name 表（与系统字体一致），解析失败时回退到文件名。
#[tauri::command]
fn list_builtin_icon_fonts() -> Result<Vec<BuiltinIconFont>, String> {
    let mut fonts = Vec::with_capacity(BUILTIN_ICON_FONTS.len());
    for (file, data) in BUILTIN_ICON_FONTS {
        let path = extract_builtin_font(file, data)?;
        let fallback = std::path::Path::new(file)
            .file_stem()
            .and_then(|s| s.to_str())
            .unwrap_or(file)
            .to_string();
        let name = font_name_from_file(std::path::Path::new(&path))
            .map(|(family, style)| {
                let regular = style.is_empty()
                    || matches!(
                        style.to_ascii_lowercase().as_str(),
                        "regular" | "normal" | "book" | "roman" | "常规" | "标准" | "正常"
                    );
                if regular { family } else { format!("{} {}", family, style) }
            })
            .unwrap_or(fallback);
        fonts.push(BuiltinIconFont {
            name,
            file: (*file).to_string(),
            path,
        });
    }
    Ok(fonts)
}

#[derive(Deserialize)]
struct ZipFile {
    name: String,
    url: String,
}
#[tauri::command]
fn greet(name: &str) -> String {
    format!("Hello, {}! You've been greeted from Rust!", name)
}

#[tauri::command]
async fn run_shell_command(_app: tauri::AppHandle, cmd: String, args: Vec<String>) -> Result<String, String> {
    // 打印命令和参数，用于调试
    println!("Executing command: {} with args: {:?}", cmd, args);

    use std::process::Command;
    #[cfg(windows)]
    use std::os::windows::process::CommandExt;

    // 如果是 sgl_font_conv，从嵌入资源中提取 exe
    let exe_to_run = if cmd == "sgl_font_conv" || cmd == "sgl_font_conv.exe" {
        extract_embedded_exe()?
    } else {
        std::path::PathBuf::from(&cmd)
    };

    let mut command = Command::new(&exe_to_run);
    command.args(&args);

    // 设置环境变量，跳过Node.js平台检查
    command.env("NODE_SKIP_PLATFORM_CHECK", "1");

    // 在Windows上隐藏命令窗口
    #[cfg(windows)]
    {
        command.creation_flags(0x08000000); // CREATE_NO_WINDOW
    }

    let output = command
        .output()
        .map_err(|e| format!("执行命令失败: {}", e))?;

    if output.status.success() {
        let stdout = String::from_utf8_lossy(&output.stdout).to_string();
        Ok(stdout)
    } else {
        let stderr = String::from_utf8_lossy(&output.stderr).to_string();
        let stdout = String::from_utf8_lossy(&output.stdout).to_string();
        Err(format!("命令执行失败: {}\nStdout: {}\nStderr: {}",
            output.status, stdout, stderr))
    }
}

#[tauri::command]
fn get_file_size(path: String) -> Result<u64, String> {
    std::fs::metadata(&path)
        .map(|m| m.len())
        .map_err(|e| format!("读取文件大小失败: {}", e))
}

// ---------- Windows 本地系统字体库 ----------

#[derive(Clone, serde::Serialize)]
struct SystemFont {
    /// 面向用户的显示名（字体家族 + 非默认样式）
    name: String,
    /// 字体文件名，便于区分同一家族的不同字重
    file: String,
    /// 字体文件完整路径，可直接传给 sgl_font_conv
    path: String,
}

/// 解析 sfnt（TTF/OTF/TTC）的 name 表，返回 (家族名, 样式名)。
/// 只按字节偏移读取表目录与 name 表，不整文件载入，几百个系统字体也能快速枚举。
fn font_name_from_file(path: &std::path::Path) -> Option<(String, String)> {
    use std::io::{Read, Seek, SeekFrom};

    fn read_at(f: &mut std::fs::File, off: u64, len: usize) -> Option<Vec<u8>> {
        f.seek(SeekFrom::Start(off)).ok()?;
        let mut buf = vec![0u8; len];
        f.read_exact(&mut buf).ok()?;
        Some(buf)
    }
    fn u16be(b: &[u8], i: usize) -> u16 {
        u16::from_be_bytes([b[i], b[i + 1]])
    }
    fn u32be(b: &[u8], i: usize) -> u32 {
        u32::from_be_bytes([b[i], b[i + 1], b[i + 2], b[i + 3]])
    }
    fn decode(platform: u16, raw: &[u8]) -> String {
        if platform == 0 || platform == 3 {
            // Windows / Unicode 平台：UTF-16BE
            let units: Vec<u16> = raw
                .chunks_exact(2)
                .map(|c| u16::from_be_bytes([c[0], c[1]]))
                .collect();
            String::from_utf16_lossy(&units)
        } else {
            // Macintosh 平台按单字节处理，中文名在 Windows 字体里基本都另有 Unicode 记录
            raw.iter().map(|&b| b as char).collect()
        }
    }

    let mut f = std::fs::File::open(path).ok()?;
    let head = read_at(&mut f, 0, 12)?;
    // TTC 字体集合：第一个 face 的表目录偏移位于 12..16
    let dir_off = if head.starts_with(b"ttcf") {
        let t = read_at(&mut f, 12, 4)?;
        u32be(&t, 0) as u64
    } else {
        0
    };

    let ot = read_at(&mut f, dir_off, 12)?;
    let count = u16be(&ot, 4) as usize;
    if count == 0 || count > 512 {
        return None;
    }
    let records = read_at(&mut f, dir_off + 12, count * 16)?;
    let mut name_off = 0u32;
    let mut name_len = 0u32;
    for i in 0..count {
        let r = &records[i * 16..i * 16 + 16];
        if r.starts_with(b"name") {
            name_off = u32be(r, 8);
            name_len = u32be(r, 12);
            break;
        }
    }
    if name_off == 0 || name_len == 0 || name_len > 4 * 1024 * 1024 {
        return None;
    }

    let nb = read_at(&mut f, name_off as u64, name_len as usize)?;
    if nb.len() < 6 {
        return None;
    }
    let n = u16be(&nb, 2) as usize;
    let str_base = u16be(&nb, 4) as usize;
    if n == 0 || n > 4096 {
        return None;
    }

    // 同一 nameID 会有多语言记录：优先简中，其次其它中文、英文，最后其它
    let mut family: Option<(i32, String)> = None;
    let mut style: Option<(i32, String)> = None;
    for i in 0..n {
        let p = 6 + i * 12;
        if p + 12 > nb.len() {
            break;
        }
        let rec = &nb[p..p + 12];
        let name_id = u16be(rec, 6);
        if name_id != 1 && name_id != 2 {
            continue; // 1 = Family, 2 = Subfamily
        }
        let platform = u16be(rec, 0);
        let lang = u16be(rec, 4);
        let len = u16be(rec, 8) as usize;
        let off = str_base + u16be(rec, 10) as usize;
        if off + len > nb.len() {
            continue;
        }
        let text = decode(platform, &nb[off..off + len]).trim().to_string();
        if text.is_empty() {
            continue;
        }
        let score = match (platform, lang) {
            (3, 0x0804) => 100,                            // 简体中文
            (3, 0x0404) | (3, 0x0C04) | (3, 0x1004) => 90, // 繁体中文
            (3, 0x0409) => 80,                             // 英文（美国）
            (3, _) => 60,
            (0, _) => 50,
            (1, _) => 40,
            _ => 20,
        };
        let slot = if name_id == 1 { &mut family } else { &mut style };
        if slot.as_ref().map(|(s, _)| score > *s).unwrap_or(true) {
            *slot = Some((score, text));
        }
    }

    family.map(|(_, f)| (f, style.map(|(_, s)| s).unwrap_or_default()))
}

/// 枚举本机安装的字体：系统字体目录 + 当前用户字体目录（Windows 10+ 免管理员安装的字体）
fn collect_system_fonts() -> Vec<SystemFont> {
    use std::path::{Path, PathBuf};

    let mut dirs: Vec<PathBuf> = Vec::new();
    match std::env::var("WINDIR") {
        Ok(windir) => dirs.push(Path::new(&windir).join("Fonts")),
        Err(_) if cfg!(windows) => dirs.push(PathBuf::from(r"C:\Windows\Fonts")),
        Err(_) => {}
    }
    if let Ok(local) = std::env::var("LOCALAPPDATA") {
        dirs.push(Path::new(&local).join("Microsoft").join("Windows").join("Fonts"));
    }

    let mut seen = std::collections::HashSet::new();
    let mut fonts: Vec<SystemFont> = Vec::new();
    for dir in dirs {
        let entries = match std::fs::read_dir(&dir) {
            Ok(e) => e,
            Err(_) => continue, // 目录不存在或不可读时跳过
        };
        for entry in entries.flatten() {
            let path = entry.path();
            if !path.is_file() {
                continue;
            }
            let ext = path
                .extension()
                .and_then(|e| e.to_str())
                .unwrap_or("")
                .to_ascii_lowercase();
            // .fon 是位图字体，FreeType 转换器无法使用，这里不列出
            if !matches!(ext.as_str(), "ttf" | "otf" | "ttc" | "otc") {
                continue;
            }
            if !seen.insert(path.to_string_lossy().to_ascii_lowercase()) {
                continue;
            }
            let file = path
                .file_name()
                .and_then(|n| n.to_str())
                .unwrap_or("")
                .to_string();
            let stem = path
                .file_stem()
                .and_then(|s| s.to_str())
                .unwrap_or("")
                .to_string();
            let fallback = if stem.is_empty() { file.clone() } else { stem };
            let (family, style) =
                font_name_from_file(&path).unwrap_or_else(|| (fallback, String::new()));
            let is_regular = style.is_empty()
                || matches!(
                    style.to_ascii_lowercase().as_str(),
                    "regular" | "normal" | "book" | "roman" | "常规" | "标准" | "正常"
                );
            let name = if is_regular {
                family
            } else {
                format!("{} {}", family, style)
            };
            fonts.push(SystemFont {
                name,
                file,
                path: path.to_string_lossy().to_string(),
            });
        }
    }
    fonts.sort_by(|a, b| {
        a.name
            .to_lowercase()
            .cmp(&b.name.to_lowercase())
            .then(a.file.cmp(&b.file))
    });
    fonts
}

/// 扫描放到阻塞线程池执行，避免大字体目录拖慢 WebView 主线程
#[tauri::command]
async fn list_system_fonts() -> Vec<SystemFont> {
    tauri::async_runtime::spawn_blocking(collect_system_fonts)
        .await
        .unwrap_or_default()
}

// 移动/重命名文件（Windows 下目标已存在时直接覆盖）
#[tauri::command]
fn move_file(from: String, to: String) -> Result<(), String> {
    std::fs::rename(&from, &to)
        .map_err(|e| format!("覆盖目标文件失败: {}", e))
}

#[tauri::command]
fn remove_file(path: String) -> Result<(), String> {
    // 文件不存在时视为成功（清理临时文件的幂等处理）
    match std::fs::remove_file(&path) {
        Ok(()) => Ok(()),
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => Ok(()),
        Err(e) => Err(format!("删除文件失败: {}", e)),
    }
}

// ffmpeg 进度事件负载
#[derive(Clone, serde::Serialize)]
struct FfmpegProgressPayload {
    percent: f64,
    time_str: String,
}

// 解析 "HH:MM:SS.xx" 为秒数
fn parse_hms(s: &str) -> Option<f64> {
    let mut parts = s.trim().split(':');
    let h: f64 = parts.next()?.parse().ok()?;
    let m: f64 = parts.next()?.parse().ok()?;
    let sec: f64 = parts.next()?.parse().ok()?;
    Some(h * 3600.0 + m * 60.0 + sec)
}

// 从 ffmpeg stderr 中解析 "Duration: 00:01:23.45"
fn parse_ffmpeg_duration(stderr: &str) -> Option<f64> {
    let start = stderr.find("Duration: ")? + "Duration: ".len();
    let raw = stderr.get(start..start + 11)?;
    if raw.starts_with("N/A") {
        return None;
    }
    parse_hms(raw)
}

// 从 ffmpeg 进度行中提取 time= 并向前端发送进度事件
fn emit_ffmpeg_progress(app: &tauri::AppHandle, segment: &[u8], total_secs: Option<f64>) {
    let text = String::from_utf8_lossy(segment);
    let idx = match text.find("time=") {
        Some(i) => i + 5,
        None => return,
    };
    let raw = text[idx..text.len().min(idx + 12)].trim();
    if let Some(secs) = parse_hms(raw) {
        let percent = match total_secs {
            Some(t) if t > 0.0 => ((secs / t) * 100.0).min(100.0),
            _ => 0.0,
        };
        use tauri::Emitter;
        let _ = app.emit(
            "ffmpeg-progress",
            FfmpegProgressPayload {
                percent,
                time_str: raw.to_string(),
            },
        );
    }
}

// 带实时进度的 ffmpeg 转换命令（流式读取 stderr 解析 time=）
#[tauri::command]
async fn run_ffmpeg_with_progress(app: tauri::AppHandle, args: Vec<String>) -> Result<String, String> {
    use std::io::Read;
    use std::process::{Command, Stdio};

    #[cfg(windows)]
    use std::os::windows::process::CommandExt;

    let input_path = args
        .iter()
        .position(|a| a == "-i")
        .and_then(|i| args.get(i + 1))
        .cloned()
        .ok_or_else(|| "缺少输入文件参数(-i)".to_string())?;

    // 探测输入时长（ffmpeg -i 会因缺少其他参数报错，但 stderr 包含 Duration）
    let mut probe = Command::new("ffmpeg");
    probe.args(["-i", &input_path]);
    #[cfg(windows)]
    probe.creation_flags(0x08000000); // CREATE_NO_WINDOW
    let probe_output = probe.output().map_err(|e| format!("启动 ffmpeg 失败: {}", e))?;
    let probe_stderr = String::from_utf8_lossy(&probe_output.stderr).to_string();
    let total_secs = parse_ffmpeg_duration(&probe_stderr);

    // 启动转换进程，管道捕获 stderr
    let mut convert = Command::new("ffmpeg");
    convert.args(&args).stdout(Stdio::null()).stderr(Stdio::piped());
    #[cfg(windows)]
    convert.creation_flags(0x08000000); // CREATE_NO_WINDOW
    let mut child = convert.spawn().map_err(|e| format!("启动 ffmpeg 失败: {}", e))?;

    let stderr_pipe = child.stderr.take().ok_or("无法捕获 ffmpeg 输出")?;
    let mut reader = std::io::BufReader::new(stderr_pipe);

    let mut segment: Vec<u8> = Vec::new();
    let mut err_tail: Vec<u8> = Vec::new(); // 保留末尾输出用于错误报告
    let mut byte = [0u8; 1];
    loop {
        match reader.read(&mut byte) {
            Ok(0) => break,
            Ok(_) => {
                if byte[0] == b'\r' || byte[0] == b'\n' {
                    emit_ffmpeg_progress(&app, &segment, total_secs);
                    segment.clear();
                } else {
                    segment.push(byte[0]);
                }
                err_tail.extend_from_slice(&byte);
                if err_tail.len() > 4096 {
                    let cut = err_tail.len() - 4096;
                    err_tail.drain(..cut);
                }
            }
            Err(_) => break,
        }
    }

    let status = child.wait().map_err(|e| format!("等待 ffmpeg 退出失败: {}", e))?;
    if status.success() {
        Ok("转换完成".to_string())
    } else {
        Err(format!(
            "ffmpeg 退出码 {}: {}",
            status.code().unwrap_or(-1),
            String::from_utf8_lossy(&err_tail)
        ))
    }
}

#[tauri::command]
async fn read_file_as_base64(path: String) -> Result<String, String> {
    use std::fs;
    use base64::{Engine as _, engine::general_purpose};
    
    let content = fs::read(&path).map_err(|e| format!("Failed to read file: {}", e))?;
    let base64 = general_purpose::STANDARD.encode(&content);
    Ok(base64)
}

#[tauri::command]
async fn save_file(_filename: String, _content: String) -> std::collections::HashMap<String, String> {
    let mut result = std::collections::HashMap::new();
    
    // 由于Tauri 2.0中api模块已被移除，我们直接返回错误，让前端降级到浏览器下载
    result.insert("success".to_string(), "false".to_string());
    result.insert("error".to_string(), "Tauri dialog API not available".to_string());
    
    result
}

#[tauri::command]
async fn write_file(path: String, content: String) -> std::collections::HashMap<String, String> {
    use std::fs;
    
    let mut result = std::collections::HashMap::new();
    
    match fs::write(&path, content) {
        Ok(_) => {
            result.insert("success".to_string(), "true".to_string());
            result.insert("path".to_string(), path);
        }
        Err(e) => {
            result.insert("success".to_string(), "false".to_string());
            result.insert("error".to_string(), format!("Failed to write file: {}", e));
        }
    }
    
    result
}

#[tauri::command]
async fn write_bin_file(path: String, content: String) -> std::collections::HashMap<String, String> {
    use std::fs;
    use base64::{Engine as _, engine::general_purpose};
    
    let mut result = std::collections::HashMap::new();
    
    // 解码base64字符串
    match general_purpose::STANDARD.decode(&content) {
        Ok(decoded) => {
            // 写入文件
            match fs::write(&path, decoded) {
                Ok(_) => {
                    result.insert("success".to_string(), "true".to_string());
                    result.insert("path".to_string(), path);
                }
                Err(e) => {
                    result.insert("success".to_string(), "false".to_string());
                    result.insert("error".to_string(), format!("Failed to write file: {}", e));
                }
            }
        }
        Err(e) => {
            result.insert("success".to_string(), "false".to_string());
            result.insert("error".to_string(), format!("Failed to decode base64: {}", e));
        }
    }
    
    result
}

#[tauri::command]
fn write_file_chunk(path: String, content: String, append: bool) -> Result<(), String> {
    use std::fs::OpenOptions;
    use std::io::Write;

    let mut options = OpenOptions::new();
    options.create(true).write(true);
    if append {
        options.append(true);
    } else {
        options.truncate(true);
    }

    let mut file = options
        .open(&path)
        .map_err(|e| format!("无法打开输出文件: {}", e))?;
    file.write_all(content.as_bytes())
        .map_err(|e| format!("无法写入输出文件: {}", e))?;
    file.flush()
        .map_err(|e| format!("无法刷新输出文件: {}", e))
}

#[tauri::command]
fn write_bin_file_chunk(path: String, content: String, append: bool) -> Result<(), String> {
    use base64::{Engine as _, engine::general_purpose};
    use std::fs::OpenOptions;
    use std::io::Write;

    let decoded = general_purpose::STANDARD
        .decode(content)
        .map_err(|e| format!("无法解码二进制数据块: {}", e))?;
    let mut options = OpenOptions::new();
    options.create(true).write(true);
    if append {
        options.append(true);
    } else {
        options.truncate(true);
    }

    let mut file = options
        .open(&path)
        .map_err(|e| format!("无法打开输出文件: {}", e))?;
    file.write_all(&decoded)
        .map_err(|e| format!("无法写入输出文件: {}", e))?;
    file.flush()
        .map_err(|e| format!("无法刷新输出文件: {}", e))
}

#[tauri::command]
async fn zip_files(files: Vec<ZipFile>, output_path: String) -> std::collections::HashMap<String, String> {
    use std::fs;
    use std::io::Write;
    use zip::ZipWriter;
    use zip::write::FileOptions;
    use base64::{Engine as _, engine::general_purpose};
    
    let mut result = std::collections::HashMap::new();
    
    // 创建输出目录（如果不存在）
    if let Some(parent) = std::path::Path::new(&output_path).parent() {
        if !parent.exists() {
            if let Err(e) = fs::create_dir_all(parent) {
                result.insert("success".to_string(), "false".to_string());
                result.insert("error".to_string(), format!("Failed to create output directory: {}", e));
                return result;
            }
        }
    }
    
    // 创建ZIP文件
    let file = match fs::File::create(&output_path) {
        Ok(file) => file,
        Err(e) => {
            result.insert("success".to_string(), "false".to_string());
            result.insert("error".to_string(), format!("Failed to create ZIP file: {}", e));
            return result;
        }
    };
    
    let mut zip = ZipWriter::new(file);
    
    // 添加文件到ZIP
    for file in files {
        // 从data URL中提取base64数据
        if let Some(base64_data) = file.url.strip_prefix("data:image/").and_then(|s| s.split(';').nth(1)).and_then(|s| s.strip_prefix("base64,")) {
            // 解码base64数据
            match general_purpose::STANDARD.decode(base64_data) {
                Ok(decoded) => {
                    // 添加文件到ZIP
                    let options = FileOptions::default().compression_method(zip::CompressionMethod::Deflated);
                    if let Err(e) = zip.start_file(file.name, options) {
                        result.insert("success".to_string(), "false".to_string());
                        result.insert("error".to_string(), format!("Failed to add file to ZIP: {}", e));
                        return result;
                    }
                    if let Err(e) = zip.write_all(&decoded) {
                        result.insert("success".to_string(), "false".to_string());
                        result.insert("error".to_string(), format!("Failed to write file to ZIP: {}", e));
                        return result;
                    }
                }
                Err(e) => {
                    result.insert("success".to_string(), "false".to_string());
                    result.insert("error".to_string(), format!("Failed to decode base64 data: {}", e));
                    return result;
                }
            }
        } else {
            result.insert("success".to_string(), "false".to_string());
            result.insert("error".to_string(), "Invalid data URL format".to_string());
            return result;
        }
    }
    
    // 完成ZIP文件
    if let Err(e) = zip.finish() {
        result.insert("success".to_string(), "false".to_string());
        result.insert("error".to_string(), format!("Failed to finish ZIP file: {}", e));
        return result;
    }
    
    // 成功
    result.insert("success".to_string(), "true".to_string());
    result.insert("path".to_string(), output_path);
    result
}

// ---------- UI 设计器：编译并运行 SGL + SDL2 仿真 ----------

// 设计器仿真进程，同一时间只保留一个窗口
static DESIGNER_SIM: std::sync::Mutex<Option<std::process::Child>> =
    std::sync::Mutex::new(None);

/// 内置运行时资源的内容指纹，用于判断临时目录里的副本是否需要更新。
fn designer_runtime_hash() -> String {
    use std::hash::{Hash, Hasher};
    let mut hasher = std::collections::hash_map::DefaultHasher::new();
    DESIGNER_RUNTIME_ZIP.hash(&mut hasher);
    format!("{:016x}-{}", hasher.finish(), DESIGNER_RUNTIME_ZIP.len())
}

/// 把 exe 内嵌的 TCC + SGL 源码释放到临时目录（内容一致时直接复用）。
/// 快照被重建时顺带恢复用户保存的 sgl_config.h；正常仿真不会覆盖任何手工改动。
fn designer_extract_runtime(app: Option<&tauri::AppHandle>) -> Result<std::path::PathBuf, String> {
    let _guard = DESIGNER_RUNTIME_LOCK
        .lock()
        .map_err(|e| format!("仿真运行时资源锁异常: {}", e))?;
    let dir = std::env::temp_dir().join("sgltoolkit_runtime");
    let stamp = dir.join(".stamp");
    let expected = designer_runtime_hash();
    let ready = std::fs::read_to_string(&stamp)
        .map(|s| s == expected)
        .unwrap_or(false)
        && dir.join("tcc").join("tcc.exe").is_file()
        && dir.join("sgl").join("sgl_src").is_dir();
    if ready {
        return Ok(dir);
    }

    if dir.exists() {
        std::fs::remove_dir_all(&dir)
            .map_err(|e| format!("清理旧的仿真运行时目录失败: {}", e))?;
    }
    std::fs::create_dir_all(&dir)
        .map_err(|e| format!("创建仿真运行时目录失败: {}", e))?;

    let mut archive = zip::ZipArchive::new(std::io::Cursor::new(DESIGNER_RUNTIME_ZIP))
        .map_err(|e| format!("读取内置仿真运行时失败: {}", e))?;
    for index in 0..archive.len() {
        let mut entry = archive
            .by_index(index)
            .map_err(|e| format!("解压内置仿真运行时失败: {}", e))?;
        let relative = entry
            .enclosed_name()
            .ok_or_else(|| format!("内置资源包含非法路径: {}", entry.name()))?
            .to_path_buf();
        let dest = dir.join(&relative);
        if let Some(parent) = dest.parent() {
            std::fs::create_dir_all(parent)
                .map_err(|e| format!("创建仿真运行时子目录失败: {}", e))?;
        }
        let mut file = std::fs::File::create(&dest)
            .map_err(|e| format!("写入 {} 失败: {}", relative.display(), e))?;
        std::io::copy(&mut entry, &mut file)
            .map_err(|e| format!("解压 {} 失败: {}", relative.display(), e))?;
    }
    apply_sgl_config_backup(app, &dir.join("sgl"));
    std::fs::write(&stamp, &expected)
        .map_err(|e| format!("写入仿真运行时标记失败: {}", e))?;
    Ok(dir)
}

fn designer_has_sources(root: &std::path::Path) -> bool {
    root.join("sgl_src").join("core").is_dir()
        && root
            .join("sgl_port")
            .join("designer")
            .join("designer_main.c")
            .is_file()
}

/// 源码根目录：开发目录 -> 打包资源目录 -> exe 同级目录 -> exe 内嵌快照。
fn designer_repo_root(
    app: &tauri::AppHandle,
    embedded: &std::path::Path,
) -> Result<std::path::PathBuf, String> {
    let dev = std::path::Path::new(env!("CARGO_MANIFEST_DIR"))
        .parent()
        .map(|p| p.to_path_buf())
        .unwrap_or_else(|| std::path::PathBuf::from("."));
    if designer_has_sources(&dev) {
        return Ok(dev);
    }
    if let Ok(res) = app.path().resource_dir() {
        if designer_has_sources(&res) {
            return Ok(res);
        }
        let nested = res.join("sgl");
        if designer_has_sources(&nested) {
            return Ok(nested);
        }
    }
    if let Ok(exe) = std::env::current_exe() {
        if let Some(dir) = exe.parent() {
            if designer_has_sources(dir) {
                return Ok(dir.to_path_buf());
            }
            let nested = dir.join("sgl");
            if designer_has_sources(&nested) {
                return Ok(nested);
            }
        }
    }
    if designer_has_sources(embedded) {
        return Ok(embedded.to_path_buf());
    }
    Err(format!(
        "未找到 SGL 源码目录（已尝试开发目录、资源目录、程序目录与内置源码快照 {}）",
        embedded.display()
    ))
}

/// 用户保存的 sgl_config.h 持久副本。运行时源码快照位于 %TEMP%，
/// 重建 exe 后会被整体替换，所以另存一份到应用数据目录。
fn sgl_config_backup_path(app: &tauri::AppHandle) -> Option<std::path::PathBuf> {
    app.path()
        .app_data_dir()
        .ok()
        .map(|dir| dir.join("sgl_config.h"))
}

/// 只在运行时快照刚重建时调用：把持久副本写回新解压的源码树。
fn apply_sgl_config_backup(app: Option<&tauri::AppHandle>, root: &std::path::Path) {
    let Some(app) = app else {
        return;
    };
    let Some(backup) = sgl_config_backup_path(app) else {
        return;
    };
    let Ok(text) = std::fs::read_to_string(&backup) else {
        return;
    };
    let target = root.join("sgl_src").join("sgl_config.h");
    if let Err(e) = std::fs::write(&target, &text) {
        designer_log(app, format!("[WARN] 恢复 SGL 配置失败: {}", e));
    }
}

/// 定位「真正参与仿真编译」的 sgl_config.h 与 sgl_cfgfix.h。
fn sgl_config_paths(app: &tauri::AppHandle) -> Result<(std::path::PathBuf, std::path::PathBuf), String> {
    let runtime = designer_extract_runtime(Some(app))?;
    let root = designer_repo_root(app, &runtime.join("sgl"))?;
    Ok((
        root.join("sgl_src").join("sgl_config.h"),
        root.join("sgl_src").join("include").join("sgl_cfgfix.h"),
    ))
}

/// 编译器标记里带上 sgl_config.h 的内容指纹：头文件改动不会被
/// designer_needs_rebuild 感知，靠这里强制清空 .o 全量重编。
fn designer_config_tag(root: &std::path::Path) -> String {
    use std::hash::{Hash, Hasher};
    let text = std::fs::read_to_string(root.join("sgl_src").join("sgl_config.h"))
        .unwrap_or_default();
    let mut hasher = std::collections::hash_map::DefaultHasher::new();
    text.hash(&mut hasher);
    format!("{}-{:016x}", DESIGNER_COMPILER_TAG, hasher.finish())
}

fn designer_prepare_obj_dir(obj_dir: &std::path::Path, root: &std::path::Path) -> Result<(), String> {
    std::fs::create_dir_all(obj_dir)
        .map_err(|e| format!("创建仿真目标文件目录失败: {}", e))?;
    let tag = obj_dir.join(".compiler");
    let expected = designer_config_tag(root);
    let matched = std::fs::read_to_string(&tag)
        .map(|s| s == expected)
        .unwrap_or(false);
    if matched {
        return Ok(());
    }
    if let Ok(entries) = std::fs::read_dir(obj_dir) {
        for entry in entries.flatten() {
            let path = entry.path();
            if path.is_file() && path.extension().map(|e| e == "o").unwrap_or(false) {
                let _ = std::fs::remove_file(path);
            }
        }
    }
    std::fs::write(&tag, &expected)
        .map_err(|e| format!("写入编译器标记失败: {}", e))?;
    Ok(())
}

/// 设计器仿真需要的 SGL 组件源码（只挑用到的，避免编译全部组件）
fn designer_widget_sources() -> Vec<&'static str> {
    vec![
        "widgets/label/sgl_label.c",
        "widgets/button/sgl_button.c",
        "widgets/rect/sgl_rect.c",
        "widgets/line/sgl_line.c",
        "widgets/circle/sgl_circle.c",
        "widgets/ring/sgl_ring.c",
        "widgets/roller/sgl_roller.c",
        "widgets/scope/sgl_scope.c",
        "widgets/barcode/sgl_barcode.c",
        "widgets/menu/sgl_menu.c",
        "widgets/calendar/sgl_calendar.c",
        "widgets/table/sgl_table.c",
        "widgets/stepper/sgl_stepper.c",
        "widgets/dropdown/sgl_dropdown.c",
        "widgets/tabview/sgl_tabview.c",
        "widgets/arc/sgl_arc.c",
        "widgets/slider/sgl_slider.c",
        "widgets/progress/sgl_progress.c",
        "widgets/bar/sgl_bar.c",
        "widgets/switch/sgl_switch.c",
        "widgets/checkbox/sgl_checkbox.c",
        "widgets/led/sgl_led.c",
        "widgets/textbox/sgl_textbox.c",
        "widgets/qrcode/qrcode.c",
        "widgets/qrcode/sgl_qrcode.c",
    ]
}

fn designer_collect_sources(root: &std::path::Path) -> Vec<std::path::PathBuf> {
    let mut sources: Vec<std::path::PathBuf> = Vec::new();
    let mut push_dir = |dir: std::path::PathBuf, skip: &[&str]| {
        if let Ok(entries) = std::fs::read_dir(&dir) {
            let mut list: Vec<std::path::PathBuf> = entries
                .flatten()
                .map(|e| e.path())
                .filter(|p| p.extension().map(|e| e == "c").unwrap_or(false))
                .filter(|p| {
                    p.file_name()
                        .and_then(|n| n.to_str())
                        .map(|n| !skip.contains(&n))
                        .unwrap_or(true)
                })
                .collect();
            list.sort();
            sources.extend(list);
        }
    };

    push_dir(root.join("sgl_src").join("core"), &["sgl_fs.c"]);
    push_dir(root.join("sgl_src").join("draw"), &["sgl_draw_slate.c"]);
    push_dir(root.join("sgl_src").join("fonts"), &[]);
    sources.push(root.join("sgl_src").join("mm").join("lwmem").join("lwmem.c"));
    sources.push(root.join("sgl_src").join("mm").join("lwmem").join("sgl_mm.c"));
    for rel in designer_widget_sources() {
        sources.push(root.join("sgl_src").join(rel));
    }
    sources.push(root.join("sgl_port").join("designer").join("designer_main.c"));
    sources
}

fn designer_object_name(source: &std::path::Path, forced: &str) -> String {
    use std::hash::{Hash, Hasher};
    if !forced.is_empty() {
        return format!("{}.o", forced);
    }
    let mut hasher = std::collections::hash_map::DefaultHasher::new();
    source.to_string_lossy().to_ascii_lowercase().hash(&mut hasher);
    format!("{:016x}.o", hasher.finish())
}

fn designer_needs_rebuild(source: &std::path::Path, object: &std::path::Path) -> bool {
    let src_time = std::fs::metadata(source).and_then(|m| m.modified()).ok();
    let obj_time = std::fs::metadata(object).and_then(|m| m.modified()).ok();
    match (src_time, obj_time) {
        (Some(s), Some(o)) => s > o,
        _ => true,
    }
}

// 设计器编译日志：实时推送到前端「编译」标签页
fn designer_log(app: &tauri::AppHandle, text: impl Into<String>) {
    let _ = app.emit("designer-build-log", text.into());
}

/// 调用内置的 TinyCC；不再依赖系统 PATH 中的 gcc / MinGW。
fn designer_run_tcc(
    tcc: &std::path::Path,
    args: &[String],
    app: &tauri::AppHandle,
) -> Result<(), String> {
    let mut command = std::process::Command::new(tcc);
    command.args(args);
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        command.creation_flags(0x08000000); // CREATE_NO_WINDOW
    }
    let output = command.output().map_err(|e| {
        format!("无法启动内置 TCC 编译器（{}）：{}", tcc.display(), e)
    })?;
    let stdout = String::from_utf8_lossy(&output.stdout);
    let stderr = String::from_utf8_lossy(&output.stderr);
    for line in stdout.lines().chain(stderr.lines()) {
        if !line.trim().is_empty() {
            designer_log(app, line.to_string());
        }
    }
    if output.status.success() {
        return Ok(());
    }
    let mut text = format!("{}\n{}", stdout, stderr);
    if text.chars().count() > 4000 {
        text = text.chars().take(4000).collect();
    }
    Err(text)
}

fn designer_compile(
    tcc: &std::path::Path,
    source: &std::path::Path,
    object: &std::path::Path,
    includes: &[String],
    defines: &[String],
    app: &tauri::AppHandle,
) -> Result<(), String> {
    // TinyCC 0.9.27 不是 GCC：SDL2 头文件靠 __GNUC__ 判断是否复用系统的 size_t，
    // 且 __declspec/__cdecl 组合 TCC 无法解析，需要这三个兼容宏（实测 44 个源文件全部通过）。
    // TCC 不支持 gcc 的 -O1 / -static-libgcc，故不再传这些参数，一行 C 代码也不必修改。
    let mut args: Vec<String> = vec![
        "-c".into(),
        "-w".into(),
        "-DSDL_MAIN_HANDLED".into(),
        "-D__GNUC__=4".into(),
        "-DDECLSPEC=".into(),
        "-DSDLCALL=".into(),
    ];
    args.extend(defines.iter().cloned());
    args.extend(includes.iter().cloned());
    args.push(source.to_string_lossy().into_owned());
    args.push("-o".into());
    args.push(object.to_string_lossy().into_owned());
    designer_run_tcc(tcc, &args, app).map_err(|e| {
        let name = source.file_name().and_then(|n| n.to_str()).unwrap_or("source");
        let message = format!("编译失败: {}\n{}", name, e);
        designer_log(app, format!("[ERROR] {}", message));
        message
    })
}

/// 从实际的 SDL2.dll 生成 TCC 可用的导入定义（代替 gcc 的 -lSDL2 / libSDL2.dll.a）。
fn designer_make_sdl_def(
    tcc: &std::path::Path,
    dll: &std::path::Path,
    def: &std::path::Path,
    app: &tauri::AppHandle,
) -> Result<(), String> {
    let args: Vec<String> = vec![
        "-impdef".into(),
        dll.to_string_lossy().into_owned(),
        "-o".into(),
        def.to_string_lossy().into_owned(),
    ];
    designer_run_tcc(tcc, &args, app)
        .map_err(|e| format!("生成 SDL2 导入定义失败:\n{}", e))
}

fn designer_kill_running() {
    if let Ok(mut guard) = DESIGNER_SIM.lock() {
        if let Some(mut child) = guard.take() {
            let _ = child.kill();
            let _ = child.wait();
        }
    }
}

/// 设计器使用到的图标字体来源：字体文件 + 需要保留的码点
#[derive(serde::Deserialize, Clone)]
struct DesignerIconSource {
    path: String,
    codes: Vec<u32>,
}

/// 同一字号的图标合并成一个字体文件
#[derive(serde::Deserialize, Clone)]
struct DesignerIconGroup {
    size: u32,
    #[serde(default)]
    bpp: Option<u32>,
    sources: Vec<DesignerIconSource>,
}

/// 界面实际使用的本地字体及字符子集
#[derive(serde::Deserialize, Clone)]
struct DesignerUiFontGroup {
    symbol: String,
    path: String,
    size: u32,
    chars: Vec<u32>,
}

/// 画布背景图片。前端已完成 Lanczos3 高质量缩放与 RGB565 转换，
/// 这里只把像素数据还原成 sgl_pixmap_t 供仿真 / 导出工程使用。
#[derive(serde::Deserialize, Clone)]
struct DesignerBackgroundImage {
    width: u16,
    height: u16,
    /// RGB565 小端字节流的 base64
    pixels: String,
}

/// 轻量 base64 解码（避免为一张背景图引入额外依赖）。
fn decode_base64(input: &str) -> Result<Vec<u8>, String> {
    let mut out = Vec::with_capacity(input.len() / 4 * 3);
    let mut acc: u32 = 0;
    let mut bits = 0u32;
    for ch in input.bytes() {
        if ch == b'=' {
            break;
        }
        if matches!(ch, b'\n' | b'\r' | b' ' | b'\t') {
            continue;
        }
        let value = match ch {
            b'A'..=b'Z' => ch - b'A',
            b'a'..=b'z' => ch - b'a' + 26,
            b'0'..=b'9' => ch - b'0' + 52,
            b'+' => 62,
            b'/' => 63,
            _ => return Err(format!("背景图片数据含非法 base64 字符: {}", ch)),
        } as u32;
        acc = (acc << 6) | value;
        bits += 6;
        if bits >= 8 {
            bits -= 8;
            out.push(((acc >> bits) & 0xFF) as u8);
        }
    }
    Ok(out)
}

fn designer_make_background_c(image: &DesignerBackgroundImage) -> Result<String, String> {
    let width = image.width as usize;
    let height = image.height as usize;
    // sgl_pixmap_t 的宽高是 13 位位域
    if width == 0 || height == 0 || width > 8191 || height > 8191 {
        return Err("背景图片尺寸不合法".to_string());
    }
    let bytes = decode_base64(&image.pixels)?;
    let expected = width
        .checked_mul(height)
        .and_then(|n| n.checked_mul(2))
        .ok_or_else(|| "背景图片尺寸过大".to_string())?;
    if bytes.len() != expected {
        return Err(format!(
            "背景图片数据长度不匹配：期望 {} 字节，实际 {} 字节",
            expected,
            bytes.len()
        ));
    }

    let mut code = String::with_capacity(expected * 5 + 512);
    code.push_str("/* Auto-generated by SGLToolKit UI Designer - canvas background image */\n");
    code.push_str("/* RGB565 little-endian; the designer already resized it to the canvas. */\n");
    code.push_str("#include <stdint.h>\n#include <sgl.h>\n\n");
    code.push_str(&format!(
        "static const uint8_t designer_bg_pixmap_data[{}] = {{\n",
        expected
    ));
    for (index, byte) in bytes.iter().enumerate() {
        if index % 24 == 0 {
            code.push_str("    ");
        }
        code.push_str(&format!("0x{:02X}", byte));
        if index + 1 < expected {
            code.push(',');
        }
        if index % 24 == 23 || index + 1 == expected {
            code.push('\n');
        } else {
            code.push(' ');
        }
    }
    code.push_str("};\n\n");
    code.push_str("const sgl_pixmap_t designer_bg_pixmap = {\n");
    code.push_str(&format!("    .width = {},\n", width));
    code.push_str(&format!("    .height = {},\n", height));
    code.push_str("    .format = SGL_PIXMAP_FMT_RGB565,\n");
    code.push_str("    .bitmap.array = designer_bg_pixmap_data,\n");
    code.push_str("};\n");
    Ok(code)
}

fn designer_write_background_c(
    dir: &std::path::Path,
    image: &DesignerBackgroundImage,
) -> Result<std::path::PathBuf, String> {
    let code = designer_make_background_c(image)?;
    let path = dir.join("designer_bg_image.c");
    std::fs::write(&path, code)
        .map_err(|e| format!("写入 designer_bg_image.c 失败: {}", e))?;
    Ok(path)
}

/// 调用内嵌的 sgl_font_conv，把同一字号下的多个图标字体合并为一个 C 字体文件。
fn designer_make_icon_fonts(
    groups: &[DesignerIconGroup],
    out_dir: &std::path::Path,
    app: Option<&tauri::AppHandle>,
) -> Result<Vec<std::path::PathBuf>, String> {
    if groups.is_empty() {
        return Ok(Vec::new());
    }
    std::fs::create_dir_all(out_dir).map_err(|e| format!("创建图标字体输出目录失败: {}", e))?;
    let exe = extract_embedded_exe()?;
    let mut outputs = Vec::new();

    for group in groups {
        if group.sources.is_empty() {
            continue;
        }
        let size = group.size.clamp(8, 256);
        let bpp = group.bpp.unwrap_or(4).clamp(1, 4);
        let output = out_dir.join(format!("designer_icons_{}.c", size));

        let mut command = std::process::Command::new(&exe);
        let mut has_source = false;
        for source in &group.sources {
            if source.codes.is_empty() {
                continue;
            }
            let font_path = std::path::Path::new(&source.path);
            if !font_path.is_file() {
                return Err(format!("图标字体文件不存在: {}", source.path));
            }
            has_source = true;
            command.arg("--font").arg(font_path);
            for code in &source.codes {
                command.arg("--range").arg(format!("0x{:X}", code));
            }
        }
        if !has_source {
            continue;
        }
        command
            .arg("--size")
            .arg(size.to_string())
            .arg("--bpp")
            .arg(bpp.to_string())
            .arg("--output")
            .arg(&output);

        if let Some(app) = app {
            designer_log(app, format!("合并生成图标字体: designer_icons_{}.c（{}px，{} 个字体来源）", size, size, group.sources.len()));
        }
        #[cfg(windows)]
        {
            use std::os::windows::process::CommandExt;
            command.creation_flags(0x08000000); // CREATE_NO_WINDOW
        }

        let result = command
            .output()
            .map_err(|e| format!("无法启动 sgl_font_conv：{}", e))?;
        let stdout = String::from_utf8_lossy(&result.stdout);
        let stderr = String::from_utf8_lossy(&result.stderr);
        if let Some(app) = app {
            for line in stdout.lines().chain(stderr.lines()) {
                if !line.trim().is_empty() {
                    designer_log(app, line.to_string());
                }
            }
        }
        if !result.status.success() {
            let message = format!("生成图标字体失败（{}px）：{}", size, stderr.trim());
            if let Some(app) = app {
                designer_log(app, format!("[ERROR] {}", message));
            }
            return Err(message);
        }
        if !output.is_file() {
            return Err(format!("图标字体生成后未找到输出文件: {}", output.display()));
        }
        outputs.push(output);
    }

    Ok(outputs)
}

/// 调用内嵌的 sgl_font_conv，只转换界面中实际出现的字符。
fn designer_make_ui_fonts(
    groups: &[DesignerUiFontGroup],
    out_dir: &std::path::Path,
    app: Option<&tauri::AppHandle>,
) -> Result<Vec<std::path::PathBuf>, String> {
    if groups.is_empty() {
        return Ok(Vec::new());
    }
    std::fs::create_dir_all(out_dir).map_err(|e| format!("创建字体输出目录失败: {}", e))?;
    let exe = extract_embedded_exe()?;
    let mut outputs = Vec::new();

    for group in groups {
        let symbol = group.symbol.trim();
        let valid_symbol = !symbol.is_empty()
            && symbol
                .chars()
                .all(|c| c.is_ascii_alphanumeric() || c == '_')
            && symbol
                .chars()
                .next()
                .map(|c| !c.is_ascii_digit())
                .unwrap_or(false);
        if !valid_symbol {
            return Err(format!("字体符号不合法: {}", group.symbol));
        }
        let mut chars: Vec<u32> = group.chars.iter().copied().filter(|c| *c >= 0x20).collect();
        chars.sort_unstable();
        chars.dedup();
        if chars.is_empty() {
            continue;
        }
        let font_path = std::path::Path::new(&group.path);
        if !font_path.is_file() {
            return Err(format!("系统字体文件不存在: {}", group.path));
        }
        let size = group.size.clamp(8, 128);
        let output = out_dir.join(format!("{}.c", symbol));

        let mut command = std::process::Command::new(&exe);
        command.arg("--font").arg(font_path);
        for code in &chars {
            command.arg("--range").arg(format!("0x{:X}", code));
        }
        command
            .arg("--size")
            .arg(size.to_string())
            .arg("--bpp")
            .arg("4")
            .arg("--output")
            .arg(&output);

        if let Some(app) = app {
            designer_log(
                app,
                format!("生成本地字体: {}.c（{}px，{} 个字符）", symbol, size, chars.len()),
            );
        }
        #[cfg(windows)]
        {
            use std::os::windows::process::CommandExt;
            command.creation_flags(0x08000000); // CREATE_NO_WINDOW
        }

        let result = command
            .output()
            .map_err(|e| format!("无法启动 sgl_font_conv：{}", e))?;
        let stdout = String::from_utf8_lossy(&result.stdout);
        let stderr = String::from_utf8_lossy(&result.stderr);
        if let Some(app) = app {
            for line in stdout.lines().chain(stderr.lines()) {
                if !line.trim().is_empty() {
                    designer_log(app, line.to_string());
                }
            }
        }
        if !result.status.success() {
            let message = format!("生成本地字体失败（{}）：{}", symbol, stderr.trim());
            if let Some(app) = app {
                designer_log(app, format!("[ERROR] {}", message));
            }
            return Err(message);
        }
        if !output.is_file() {
            return Err(format!("字体生成后未找到输出文件: {}", output.display()));
        }
        outputs.push(output);
    }

    Ok(outputs)
}

fn designer_build_and_run(
    code: &str,
    width: u16,
    height: u16,
    title: &str,
    icon_groups: &[DesignerIconGroup],
    ui_fonts: &[DesignerUiFontGroup],
    background: Option<&DesignerBackgroundImage>,
    app: &tauri::AppHandle,
) -> Result<String, String> {
    // 释放 exe 内嵌的 TCC 工具链与 SGL 源码快照（内容一致时直接复用）
    let runtime = designer_extract_runtime(Some(app))?;
    let tcc = runtime.join("tcc").join("tcc.exe");
    if !tcc.is_file() {
        return Err(format!("内置 TCC 编译器缺失（{}）", tcc.display()));
    }
    let root = designer_repo_root(app, &runtime.join("sgl"))?;

    designer_kill_running();
    designer_log(app, "========== 开始编译 SGL 仿真 ==========");
    designer_log(app, "编译器: 内置 TinyCC 0.9.27（无需 gcc / MinGW / CMake / make）");
    designer_log(app, format!("工程目录: {}", root.display()));
    designer_log(app, format!("编译器目录: {}", tcc.display()));

    let work = std::env::temp_dir().join("sgltoolkit_designer");
    let obj_dir = work.join("obj");
    designer_prepare_obj_dir(&obj_dir, &root)?;

    let ui_source = work.join("designer_ui.c");
    std::fs::write(&ui_source, code).map_err(|e| format!("写入设计器源码失败: {}", e))?;
    designer_log(app, "已生成 designer_ui.c");

    // 画布背景图片：UI 源码里只是 extern 引用，真正的数据在这里单独生成一个 .c
    let background_source = match background {
        Some(image) => {
            let path = designer_write_background_c(&work, image)?;
            designer_log(app, "已生成 designer_bg_image.c（画布背景图片）");
            Some(path)
        }
        None => None,
    };

    // 先按字号合并生成图标字体，再一起参与编译链接
    let icon_font_sources = designer_make_icon_fonts(icon_groups, &work, Some(app))?;
    let ui_font_sources = designer_make_ui_fonts(ui_fonts, &work, Some(app))?;

    let includes = vec![
        format!("-I{}", root.join("sgl_src").display()),
        format!("-I{}", root.join("sgl_src").join("include").display()),
        format!("-I{}", root.join("sgl_port").join("sdl").join("include").join("SDL2").display()),
    ];

    let mut safe_title: String = title
        .chars()
        .map(|c| if c.is_alphanumeric() || c == ' ' || c == '-' || c == '_' { c } else { ' ' })
        .collect();
    if safe_title.trim().is_empty() {
        safe_title = "SGL Designer".to_string();
    }
    let defines = vec![
        format!("-DCONFIG_SGL_PANEL_WIDTH={}", width),
        format!("-DCONFIG_SGL_PANEL_HEIGHT={}", height),
        format!("-DCONFIG_SGL_WINDOW_TITLE=\"{}\"", safe_title.trim()),
    ];

    let sources = designer_collect_sources(&root);
    let total = sources.len();
    designer_log(app, format!("待处理 SGL 源文件: {} 个", total));

    let mut objects: Vec<std::path::PathBuf> = Vec::new();
    for (index, source) in sources.iter().enumerate() {
        let label = source.file_name().and_then(|n| n.to_str()).unwrap_or("source.c");
        let object = obj_dir.join(designer_object_name(source, ""));
        if designer_needs_rebuild(source, &object) {
            designer_log(app, format!("[{}/{}] 编译 {}", index + 1, total, label));
            designer_compile(&tcc, source, &object, &includes, &[], app)?;
        } else {
            designer_log(app, format!("[{}/{}] 缓存 {}", index + 1, total, label));
        }
        objects.push(object);
    }

    // SDL 移植层 + 生成的 UI 每次都要重编（屏幕尺寸和界面内容会变化）
    designer_log(app, "编译 SDL 移植层 sgl_port_sdl2.c");
    let port_source = root.join("sgl_port").join("sgl_port_sdl2.c");
    let port_object = obj_dir.join("designer_port.o");
    designer_compile(&tcc, &port_source, &port_object, &includes, &defines, app)?;
    objects.push(port_object);

    designer_log(app, "编译设计器界面 designer_ui.c");
    let ui_object = obj_dir.join("designer_ui.o");
    designer_compile(&tcc, &ui_source, &ui_object, &includes, &[], app)?;
    objects.push(ui_object);

    for source in &icon_font_sources {
        let stem = source
            .file_stem()
            .and_then(|s| s.to_str())
            .unwrap_or("designer_icons");
        designer_log(app, format!("编译图标字体 {}.c", stem));
        let object = obj_dir.join(format!("{}.o", stem));
        designer_compile(&tcc, source, &object, &includes, &[], app)?;
        objects.push(object);
    }

    for source in &ui_font_sources {
        let stem = source
            .file_stem()
            .and_then(|s| s.to_str())
            .unwrap_or("designer_ui_font");
        designer_log(app, format!("编译本地字体 {}.c", stem));
        let object = obj_dir.join(format!("{}.o", stem));
        designer_compile(&tcc, source, &object, &includes, &[], app)?;
        objects.push(object);
    }

    if let Some(source) = &background_source {
        designer_log(app, "编译画布背景图片 designer_bg_image.c");
        let object = obj_dir.join("designer_bg_image.o");
        designer_compile(&tcc, source, &object, &includes, &[], app)?;
        objects.push(object);
    }

    let sdl_dll = root.join("sgl_port").join("sdl").join("bin").join("SDL2.dll");
    if !sdl_dll.is_file() {
        return Err(format!("未找到 SDL2.dll（{}）", sdl_dll.display()));
    }
    let dll_dest = work.join("SDL2.dll");
    let need_copy = match (std::fs::metadata(&sdl_dll), std::fs::metadata(&dll_dest)) {
        (Ok(a), Ok(b)) => a.len() != b.len(),
        (Ok(_), Err(_)) => true,
        _ => false,
    };
    if need_copy {
        std::fs::copy(&sdl_dll, &dll_dest)
            .map_err(|e| format!("复制 SDL2.dll 失败: {}", e))?;
    }

    // TCC 无法直接使用 gcc 的 libSDL2.dll.a，改用 -impdef 从实际的 DLL 生成导入定义
    let sdl_def = work.join("SDL2.def");
    designer_make_sdl_def(&tcc, &sdl_dll, &sdl_def, app)?;

    let exe = work.join("sgl_designer_sim.exe");
    let mut link_args: Vec<String> = objects
        .iter()
        .map(|p| p.to_string_lossy().into_owned())
        .collect();
    link_args.push(sdl_def.to_string_lossy().into_owned());
    link_args.push("-o".into());
    link_args.push(exe.to_string_lossy().into_owned());
    designer_log(app, "开始链接 sgl_designer_sim.exe（内置 TCC）");
    designer_run_tcc(&tcc, &link_args, app).map_err(|e| format!("链接失败:\n{}", e))?;
    designer_log(app, "链接完成");

    let mut command = std::process::Command::new(&exe);
    command.current_dir(&work);
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        command.creation_flags(0x08000000); // CREATE_NO_WINDOW
    }
    let child = command
        .spawn()
        .map_err(|e| format!("启动仿真窗口失败: {}", e))?;
    if let Ok(mut guard) = DESIGNER_SIM.lock() {
        *guard = Some(child);
    }
    designer_log(app, "仿真窗口已启动（关闭窗口或按 Esc 退出）");

    Ok("编译完成，仿真窗口已启动（关闭窗口或按 Esc 退出）".to_string())
}

#[tauri::command]
async fn designer_run_simulation(
    app: tauri::AppHandle,
    code: String,
    width: u16,
    height: u16,
    title: String,
    icon_groups: Option<Vec<DesignerIconGroup>>,
    ui_fonts: Option<Vec<DesignerUiFontGroup>>,
    background: Option<DesignerBackgroundImage>,
) -> Result<String, String> {
    let groups = icon_groups.unwrap_or_default();
    let ui_fonts = ui_fonts.unwrap_or_default();
    tauri::async_runtime::spawn_blocking(move || {
        let result = designer_build_and_run(
            &code, width, height, &title, &groups, &ui_fonts, background.as_ref(), &app,
        );
        match &result {
            Ok(message) => designer_log(&app, message.clone()),
            Err(err) => designer_log(&app, format!("[ERROR] {}", err)),
        }
        result
    })
    .await
    .map_err(|e| format!("仿真任务执行失败: {}", e))?
}

/// 导出设计器时，把用到的图标按字号合并生成 C 字体文件到指定目录。
#[tauri::command]
async fn designer_generate_icon_fonts(
    app: tauri::AppHandle,
    groups: Vec<DesignerIconGroup>,
    output_dir: String,
) -> Result<Vec<String>, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let outputs = designer_make_icon_fonts(&groups, std::path::Path::new(&output_dir), Some(&app))?;
        Ok(outputs
            .into_iter()
            .map(|path| path.to_string_lossy().into_owned())
            .collect::<Vec<String>>())
    })
    .await
    .map_err(|e| format!("图标字体生成任务失败: {}", e))?
}

#[tauri::command]
async fn designer_generate_ui_fonts(
    app: tauri::AppHandle,
    ui_fonts: Vec<DesignerUiFontGroup>,
    output_dir: String,
) -> Result<Vec<String>, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let outputs = designer_make_ui_fonts(&ui_fonts, std::path::Path::new(&output_dir), Some(&app))?;
        Ok(outputs
            .into_iter()
            .map(|path| path.to_string_lossy().into_owned())
            .collect::<Vec<String>>())
    })
    .await
    .map_err(|e| format!("本地字体生成任务失败: {}", e))?
}

/// 只取文件名，避免导出路径穿越；清洗掉不适合做 C 文件名的字符。
fn designer_export_ui_file_name(raw: &str) -> String {
    let base = std::path::Path::new(raw.trim())
        .file_stem()
        .and_then(|s| s.to_str())
        .unwrap_or("");
    let cleaned: String = base
        .chars()
        .map(|c| {
            if c.is_alphanumeric() || c == '_' || c == '-' {
                c
            } else {
                '_'
            }
        })
        .collect();
    let stem = cleaned.trim_matches(|c| c == '_' || c == '-');
    if stem.is_empty() {
        "designer_ui.c".to_string()
    } else {
        format!("{}.c", stem)
    }
}

/// 导出用的 SGL 配置内容：优先用配置页传来的文本（可能是尚未保存的编辑内容），
/// 前端读取失败时回退到「真正参与仿真编译」的那份 sgl_config.h。
fn designer_export_sgl_config(
    app: Option<&tauri::AppHandle>,
    provided: Option<&str>,
) -> Option<String> {
    if let Some(text) = provided {
        if !text.trim().is_empty() {
            return Some(text.to_string());
        }
    }
    let app = app?;
    let (config_path, _) = sgl_config_paths(app).ok()?;
    let text = std::fs::read_to_string(config_path).ok()?;
    if text.trim().is_empty() {
        None
    } else {
        Some(text)
    }
}

/// 一次性把 UI 源码、SGL 配置与「SGL 内置字体以外的字体 C 文件」写进用户选中的目录：
///   1. UI 源码（工程名.c，内置点阵字体符号由用户自己的 SGL 工程提供）
///   2. sgl_config.h（当前生效的 SGL 库配置，放到目标工程 sgl_src/ 下即可）
///   3. 图标字体（按字号合并）与本地系统字体（按界面实际字符子集）
/// SGL 自带的 `sgl_src/fonts/*.c` 与 `sgl_cfgfix.h` 不导出，避免与目标工程重复定义。
fn designer_export_c_files_sync(
    app: Option<&tauri::AppHandle>,
    output_dir: &str,
    ui_code: &str,
    ui_file_name: &str,
    icon_groups: &[DesignerIconGroup],
    ui_fonts: &[DesignerUiFontGroup],
    sgl_config: Option<&str>,
    background: Option<&DesignerBackgroundImage>,
) -> Result<Vec<String>, String> {
    let out = std::path::Path::new(output_dir);
    std::fs::create_dir_all(out).map_err(|e| format!("创建导出目录失败: {}", e))?;
    if let Some(app) = app {
        designer_log(app, format!("导出 C 文件到目录: {}", out.display()));
    }

    let name = designer_export_ui_file_name(ui_file_name);
    let ui_path = out.join(&name);
    std::fs::write(&ui_path, ui_code)
        .map_err(|e| format!("写入 UI 源码 {} 失败: {}", name, e))?;
    let mut files: Vec<std::path::PathBuf> = vec![ui_path];

    // 背景图片数据与 UI 源码配套：目标工程要把 designer_bg_image.c 一起编译进去
    if let Some(image) = background {
        files.push(designer_write_background_c(out, image)?);
    }

    // SGL 配置与 UI 源码是配套的：目标工程用同一份 sgl_config.h 编译，
    // 才能复现设计器仿真里的像素深度、焦点框、堆大小等行为。
    let has_config = if let Some(config) = designer_export_sgl_config(app, sgl_config) {
        let config_path = out.join("sgl_config.h");
        std::fs::write(&config_path, &config)
            .map_err(|e| format!("写入 sgl_config.h 失败: {}", e))?;
        files.push(config_path);
        true
    } else {
        if let Some(app) = app {
            designer_log(app, "[WARN] 未找到 sgl_config.h，本次导出不含 SGL 配置".to_string());
        }
        false
    };

    // 只生成本工程新增的字体：内置点阵字体属于 SGL 工程自带，不复制也不生成。
    files.extend(designer_make_icon_fonts(icon_groups, out, app)?);
    files.extend(designer_make_ui_fonts(ui_fonts, out, app)?);

    if let Some(app) = app {
        designer_log(
            app,
            format!(
                "导出完成，共 {} 个文件（{}）",
                files.len(),
                if has_config {
                    "含 sgl_config.h，不含 SGL 内置字体"
                } else {
                    "不含 SGL 内置字体"
                }
            ),
        );
    }
    Ok(files
        .into_iter()
        .map(|path| path.to_string_lossy().into_owned())
        .collect())
}

/// 导出设计器 C 文件：调用方只需选择目录，所有文件都写到该目录下。
/// sgl_config 由前端读取（含配置页未保存的编辑）；为 None 时后端自行从源码树读取。
#[tauri::command]
async fn designer_export_c_files(
    app: tauri::AppHandle,
    output_dir: String,
    ui_code: String,
    ui_file_name: String,
    groups: Vec<DesignerIconGroup>,
    ui_fonts: Vec<DesignerUiFontGroup>,
    sgl_config: Option<String>,
    background: Option<DesignerBackgroundImage>,
) -> Result<Vec<String>, String> {
    tauri::async_runtime::spawn_blocking(move || {
        designer_export_c_files_sync(
            Some(&app),
            &output_dir,
            &ui_code,
            &ui_file_name,
            &groups,
            &ui_fonts,
            sgl_config.as_deref(),
            background.as_ref(),
        )
    })
    .await
    .map_err(|e| format!("导出任务执行失败: {}", e))?
}

#[tauri::command]
fn designer_stop_simulation() -> Result<(), String> {
    designer_kill_running();
    Ok(())
}

/// SGL 配置页数据：sgl_cfgfix.h 全文（所有宏的定义与默认值）+ 当前 sgl_config.h。
#[derive(serde::Serialize)]
struct SglConfigSnapshot {
    config_path: String,
    cfgfix: String,
    config: String,
    persisted: bool,
}

#[tauri::command]
fn sgl_config_read(app: tauri::AppHandle) -> Result<SglConfigSnapshot, String> {
    let (config_path, cfgfix_path) = sgl_config_paths(&app)?;
    let cfgfix = std::fs::read_to_string(&cfgfix_path)
        .map_err(|e| format!("读取 {} 失败: {}", cfgfix_path.display(), e))?;

    // 直接读实际参与编译的那一份：用户手工编辑的内容也能如实显示，不被副本覆盖
    let config = std::fs::read_to_string(&config_path).unwrap_or_default();
    let persisted = sgl_config_backup_path(&app)
        .map(|p| p.is_file())
        .unwrap_or(false);
    Ok(SglConfigSnapshot {
        config_path: config_path.to_string_lossy().into_owned(),
        cfgfix,
        config,
        persisted,
    })
}

/// 保存 sgl_config.h：写入实际参与编译的源码树，并留一份持久副本。
/// 无需手动清理 .o —— 下次仿真时编译器标记的内容指纹会强制全量重编。
#[tauri::command]
fn sgl_config_write(app: tauri::AppHandle, content: String) -> Result<String, String> {
    let (config_path, _) = sgl_config_paths(&app)?;
    std::fs::write(&config_path, &content)
        .map_err(|e| format!("写入 {} 失败: {}", config_path.display(), e))?;
    if let Some(backup) = sgl_config_backup_path(&app) {
        if let Some(parent) = backup.parent() {
            let _ = std::fs::create_dir_all(parent);
        }
        if let Err(e) = std::fs::write(&backup, &content) {
            designer_log(&app, format!("[WARN] 保存 SGL 配置副本失败: {}", e));
        }
    }
    Ok(config_path.to_string_lossy().into_owned())
}

#[cfg(test)]
mod tests {
    #[test]
    fn builtin_icon_fonts_are_embedded_and_extractable() {
        let fonts = super::list_builtin_icon_fonts().unwrap();
        assert_eq!(fonts.len(), super::BUILTIN_ICON_FONTS.len());
        // 两款 Oil Crisis 图标字体已下线，剩余 15 款；这里防止误删其它内置字体
        assert!(fonts.len() >= 15, "内置图标字体不应被误删");
        assert!(
            !fonts.iter().any(|f| f.file.to_ascii_lowercase().contains("oil crisis")),
            "已下线的图标字体不应再打包"
        );
        for (i, font) in fonts.iter().enumerate() {
            let (expected_file, expected_bytes) = super::BUILTIN_ICON_FONTS[i];
            assert_eq!(font.file, expected_file);
            assert!(!font.name.is_empty());
            let extracted = std::fs::read(&font.path).unwrap();
            assert_eq!(extracted.as_slice(), expected_bytes);
            println!("内置图标字体: {} ({}) -> {}", font.name, font.file, font.path);
        }
    }

    #[test]
    fn designer_icon_fonts_are_generated() {
        let fonts = super::list_builtin_icon_fonts().unwrap();
        let font = &fonts[0];
        let out_dir = std::env::temp_dir().join("sgltoolkit_designer_icon_test");
        let _ = std::fs::remove_dir_all(&out_dir);

        let groups = vec![super::DesignerIconGroup {
            size: 24,
            bpp: Some(4),
            sources: vec![super::DesignerIconSource {
                path: font.path.clone(),
                codes: vec![0x41],
            }],
        }];
        let outputs = super::designer_make_icon_fonts(&groups, &out_dir, None).unwrap();
        assert_eq!(outputs.len(), 1);
        let text = std::fs::read_to_string(&outputs[0]).unwrap();
        assert!(text.contains("const sgl_font_t designer_icons_24"));
        let _ = std::fs::remove_dir_all(&out_dir);
    }

    #[test]
    fn designer_ui_fonts_are_generated_for_used_chars() {
        if !cfg!(windows) {
            return;
        }
        let fonts = super::collect_system_fonts();
        let font = match fonts
            .into_iter()
            .find(|f| f.path.to_ascii_lowercase().ends_with(".ttf"))
        {
            Some(font) => font,
            None => return,
        };
        let out_dir = std::env::temp_dir().join("sgltoolkit_ui_font_test");
        let _ = std::fs::remove_dir_all(&out_dir);
        let groups = vec![super::DesignerUiFontGroup {
            symbol: "sysfont_test".to_string(),
            path: font.path,
            size: 24,
            chars: vec![0x41, 0x42],
        }];
        let outputs = super::designer_make_ui_fonts(&groups, &out_dir, None).unwrap();
        assert_eq!(outputs.len(), 1);
        let text = std::fs::read_to_string(&outputs[0]).unwrap();
        assert!(text.contains("const sgl_font_t sysfont_test"));
        assert!(text.contains(".offset = 0x41, .len = 2"));
        let _ = std::fs::remove_dir_all(&out_dir);
    }

    #[test]
    fn system_fonts_available() {
        if cfg!(windows) {
            let fonts = super::collect_system_fonts();
            assert!(!fonts.is_empty(), "应至少枚举到一个系统字体");
            assert!(fonts.iter().all(|f| !f.name.is_empty() && !f.path.is_empty()));
            println!("系统字体数量: {}", fonts.len());
            for f in fonts.iter().take(3) {
                println!("{} -> {}", f.name, f.path);
            }
        }
    }

    /// SGL 内置点阵字体不导出；界面只引用内置字体时，目录里只应有 UI 文件。
    #[test]
    fn designer_export_skips_sgl_builtin_fonts() {
        let out = std::env::temp_dir().join("sgltoolkit_export_test");
        let _ = std::fs::remove_dir_all(&out);
        let code = "void sgl_designer_ui_create(sgl_obj_t *parent) {\n\
                    sgl_label_set_font(v, &consolas23);\n\
                    sgl_button_set_font(b, &song23);\n}\n";
        let files = super::designer_export_c_files_sync(
            None,
            out.to_str().unwrap(),
            code,
            "main_screen.c",
            &[],
            &[],
            None,
            None,
        )
        .unwrap();
        assert_eq!(files.len(), 1, "只用到内置字体时不应额外导出任何字体文件");
        assert!(files.iter().any(|p| p.ends_with("main_screen.c")), "UI 文件应导出");
        assert!(
            !files.iter().any(|p| p.contains("sgl_ascii_") || p.contains("sgl_icon_")),
            "SGL 内置点阵字体不应导出"
        );
        assert!(out.join("main_screen.c").is_file());
        assert_eq!(std::fs::read_dir(&out).unwrap().count(), 1);
        let _ = std::fs::remove_dir_all(&out);
    }

    /// 导出 C 代码时必须带上当前生效的 SGL 配置，且内容原样保留。
    #[test]
    fn designer_export_includes_sgl_config() {
        let out = std::env::temp_dir().join("sgltoolkit_export_config_test");
        let _ = std::fs::remove_dir_all(&out);
        let config = "#ifndef __SGL_CONFIG_H__\n\
                      #define __SGL_CONFIG_H__\n\
                      #define CONFIG_SGL_FOCUSED_WIDTH 3\n\
                      #define CONFIG_SGL_FBDEV_PIXEL_DEPTH 16\n\
                      #endif\n";
        let files = super::designer_export_c_files_sync(
            None,
            out.to_str().unwrap(),
            "void sgl_designer_ui_create(sgl_obj_t *p) {}\n",
            "main_screen.c",
            &[],
            &[],
            Some(config),
            None,
        )
        .unwrap();
        assert_eq!(files.len(), 2, "UI 源码 + sgl_config.h");
        assert!(files.iter().any(|p| p.ends_with("main_screen.c")));
        assert!(files.iter().any(|p| p.ends_with("sgl_config.h")));
        assert_eq!(
            std::fs::read_to_string(out.join("sgl_config.h")).unwrap(),
            config,
            "导出的配置应与当前生效的 sgl_config.h 完全一致"
        );
        assert_eq!(std::fs::read_dir(&out).unwrap().count(), 2);
        let _ = std::fs::remove_dir_all(&out);
    }

    #[test]
    fn designer_export_ui_name_is_sanitized() {
        assert_eq!(super::designer_export_ui_file_name("my ui.c"), "my_ui.c");
        assert_eq!(super::designer_export_ui_file_name("../evil"), "evil.c");
        assert_eq!(super::designer_export_ui_file_name(""), "designer_ui.c");
    }

    /// UI 源码 + 合并图标字体应导出，内置点阵字体仍不导出。
    #[test]
    fn designer_export_covers_generated_fonts() {
        if !cfg!(all(target_os = "windows", target_arch = "x86_64")) {
            return;
        }
        let icon = match super::list_builtin_icon_fonts().unwrap().into_iter().next() {
            Some(font) => font,
            None => return,
        };
        let out = std::env::temp_dir().join("sgltoolkit_export_all_test");
        let _ = std::fs::remove_dir_all(&out);
        let code = "extern const sgl_font_t designer_icons_24;\n\
                    void sgl_designer_ui_create(sgl_obj_t *parent) {\n\
                    sgl_label_set_font(v, &consolas23);\n}\n";
        let groups = vec![super::DesignerIconGroup {
            size: 24,
            bpp: Some(4),
            sources: vec![super::DesignerIconSource {
                path: icon.path,
                codes: vec![0x41],
            }],
        }];
        let files = super::designer_export_c_files_sync(
            None,
            out.to_str().unwrap(),
            code,
            "main_screen.c",
            &groups,
            &[],
            None,
            None,
        )
        .unwrap();
        assert!(files.iter().any(|p| p.ends_with("main_screen.c")));
        assert!(files.iter().any(|p| p.ends_with("designer_icons_24.c")));
        assert!(
            !files.iter().any(|p| p.ends_with("sgl_ascii_consolas23.c")),
            "内置点阵字体不应导出"
        );
        assert!(out.join("designer_icons_24.c").is_file());
        assert!(!out.join("sgl_ascii_consolas23.c").exists());
        let _ = std::fs::remove_dir_all(&out);
    }

    #[test]
    fn designer_background_c_is_generated() {
        // "AAECAw==" 解码为 00 01 02 03，正好是 2x1 的 RGB565 小端像素
        let image = super::DesignerBackgroundImage {
            width: 2,
            height: 1,
            pixels: "AAECAw==".into(),
        };
        let code = super::designer_make_background_c(&image).unwrap();
        assert!(code.contains("#include <sgl.h>"));
        assert!(code.contains("static const uint8_t designer_bg_pixmap_data[4]"));
        assert!(code.contains("0x00, 0x01, 0x02, 0x03"));
        assert!(code.contains("const sgl_pixmap_t designer_bg_pixmap"));
        assert!(code.contains(".width = 2,"));
        assert!(code.contains(".height = 1,"));
        assert!(code.contains(".format = SGL_PIXMAP_FMT_RGB565,"));
        assert!(code.contains(".bitmap.array = designer_bg_pixmap_data,"));

        let bad_size = super::DesignerBackgroundImage {
            width: 3,
            height: 1,
            pixels: "AAECAw==".into(),
        };
        assert!(super::designer_make_background_c(&bad_size).is_err(), "像素数必须与宽高匹配");
        let bad_base64 = super::DesignerBackgroundImage {
            width: 2,
            height: 1,
            pixels: "!!!".into(),
        };
        assert!(super::designer_make_background_c(&bad_base64).is_err(), "非法 base64 应报错");
    }

    #[test]
    fn designer_export_includes_background_image() {
        let out = std::env::temp_dir().join("sgltoolkit_export_bg_test");
        let _ = std::fs::remove_dir_all(&out);
        let image = super::DesignerBackgroundImage {
            width: 2,
            height: 1,
            pixels: "AAECAw==".into(),
        };
        let files = super::designer_export_c_files_sync(
            None,
            out.to_str().unwrap(),
            "void sgl_designer_ui_create(sgl_obj_t *p) {}\n",
            "main_screen.c",
            &[],
            &[],
            None,
            Some(&image),
        )
        .unwrap();
        assert_eq!(files.len(), 2, "UI 源码 + 背景图片 C 文件");
        assert!(files.iter().any(|p| p.ends_with("designer_bg_image.c")));
        let text = std::fs::read_to_string(out.join("designer_bg_image.c")).unwrap();
        assert!(text.contains("SGL_PIXMAP_FMT_RGB565"));
        assert!(text.contains("designer_bg_pixmap_data[4]"));
        let _ = std::fs::remove_dir_all(&out);
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .invoke_handler(tauri::generate_handler![greet, run_shell_command, get_file_size, list_system_fonts, list_builtin_icon_fonts, move_file, remove_file, run_ffmpeg_with_progress, read_file_as_base64, save_file, write_file, write_bin_file, write_file_chunk, write_bin_file_chunk, zip_files, designer_run_simulation, designer_generate_icon_fonts, designer_generate_ui_fonts, designer_export_c_files, designer_stop_simulation, sgl_config_read, sgl_config_write])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
