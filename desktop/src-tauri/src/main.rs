// Okuyucu, Windows: arayüz sistemdeki WebView2'de çizilir (Electron yok).
// Rust tarafı kitaplığı diskte tutar, dosyaları açar, pencereyi ve başlık çubuğunu yönetir.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod library;
mod update;

use library::{is_book, Library};
use update::Updater;
use std::collections::HashSet;
use std::path::{Path, PathBuf};
use std::sync::Mutex;
use tauri::ipc::{InvokeBody, Request, Response};
use tauri::{AppHandle, Emitter, Manager, State, WebviewWindow};
use tauri_plugin_dialog::DialogExt;
use tauri_plugin_opener::OpenerExt;

// ------------------------------------------------ kitaplık

fn head<'a>(r: &'a Request<'_>, name: &str) -> Result<&'a str, String> {
    r.headers().get(name).and_then(|v| v.to_str().ok()).ok_or_else(|| format!("eksik başlık: {name}"))
}
fn raw<'a>(r: &'a Request<'_>) -> Result<&'a [u8], String> {
    match r.body() {
        InvokeBody::Raw(b) => Ok(b),
        _ => Err("ham veri bekleniyordu".into()),
    }
}

#[tauri::command(async)]
fn db_put(lib: State<'_, Library>, request: Request<'_>) -> Result<(), String> {
    lib.put(head(&request, "store")?, head(&request, "key")?, raw(&request)?)
}
/// Bulunamazsa boş yanıt döner.
#[tauri::command(async)]
fn db_get(lib: State<'_, Library>, store: String, key: String) -> Result<Response, String> {
    Ok(Response::new(lib.get(&store, &key)?.unwrap_or_default()))
}
#[tauri::command(async)]
fn db_all(lib: State<'_, Library>, store: String) -> Result<Response, String> {
    Ok(Response::new(lib.all(&store)?))
}
#[tauri::command(async)]
fn db_del(lib: State<'_, Library>, store: String, key: String) -> Result<(), String> {
    lib.del(&store, &key)
}
#[tauri::command(async)]
fn open_library(app: AppHandle, lib: State<'_, Library>) -> Result<(), String> {
    app.opener().open_path(lib.root.to_string_lossy(), None::<&str>).map_err(|e| e.to_string())
}

// ------------------------------------------------ Explorer'dan açılan kitaplar

/// Sayfa yalnız Windows'un bize verdiği dosyaları okuyabilir, istediği her yolu değil.
#[derive(Default)]
struct Opened {
    waiting: Vec<String>,
    allowed: HashSet<String>,
}

fn take_args(app: &AppHandle, args: &[String], cwd: &Path) {
    let files: Vec<PathBuf> = args.iter().skip(1).map(|a| cwd.join(a)).filter(|p| is_book(p) && p.is_file()).collect();
    if files.is_empty() {
        return;
    }
    if let Ok(mut o) = app.state::<Mutex<Opened>>().lock() {
        for f in files {
            let s = f.to_string_lossy().to_string();
            o.allowed.insert(s.clone());
            o.waiting.push(s);
        }
    }
    let _ = app.emit("open-files", ());
}
#[tauri::command]
fn opened_files(state: State<'_, Mutex<Opened>>) -> Vec<String> {
    state.lock().map(|mut o| std::mem::take(&mut o.waiting)).unwrap_or_default()
}
#[tauri::command(async)]
fn read_book(state: State<'_, Mutex<Opened>>, path: String) -> Result<Response, String> {
    if !state.lock().map_err(|e| e.to_string())?.allowed.contains(&path) {
        return Err("Bu dosyaya izin yok.".into());
    }
    std::fs::read(&path).map(Response::new).map_err(|e| format!("Dosya okunamadı: {e}"))
}

// ------------------------------------------------ pencere

/// Başlık çubuğu okuma temasının rengini alır (Windows 11). Windows 10'da yalnız açık/koyu değişir.
#[tauri::command]
fn titlebar(window: WebviewWindow, bg: [u8; 3], ink: [u8; 3], night: bool) {
    let _ = window.set_theme(Some(if night { tauri::Theme::Dark } else { tauri::Theme::Light }));
    let _ = window.set_background_color(Some(tauri::window::Color(bg[0], bg[1], bg[2], 255)));
    #[cfg(windows)]
    if let Ok(h) = window.hwnd() {
        use windows_sys::Win32::Graphics::Dwm::{DwmSetWindowAttribute, DWMWA_BORDER_COLOR, DWMWA_CAPTION_COLOR, DWMWA_TEXT_COLOR};
        let rgb = |c: [u8; 3]| u32::from_le_bytes([c[0], c[1], c[2], 0]);
        for (attr, color) in [(DWMWA_CAPTION_COLOR, rgb(bg)), (DWMWA_BORDER_COLOR, rgb(bg)), (DWMWA_TEXT_COLOR, rgb(ink))] {
            // Güvenli: pencere yaşıyor, gösterici 4 baytlık yerel değişkeni gösteriyor.
            unsafe { DwmSetWindowAttribute(h.0 as _, attr as u32, &color as *const u32 as _, 4) };
        }
    }
    #[cfg(not(windows))]
    let _ = ink;
}
#[tauri::command]
fn fullscreen(window: WebviewWindow, on: Option<bool>) -> bool {
    let to = on.unwrap_or(!window.is_fullscreen().unwrap_or(false));
    let _ = window.set_fullscreen(to);
    to
}
#[tauri::command]
fn set_title(window: WebviewWindow, title: String) {
    let _ = window.set_title(&title.chars().take(120).collect::<String>());
}
#[tauri::command]
fn open_url(app: AppHandle, url: String) -> Result<(), String> {
    if !url.starts_with("https://") {
        return Err("yalnız https".into());
    }
    app.opener().open_url(url, None::<&str>).map_err(|e| e.to_string())
}

// ------------------------------------------------ yedek ve eşitleme anahtarı

/// "Farklı kaydet" penceresini açar. Vazgeçilirse false döner.
#[tauri::command(async)]
fn save_file(app: AppHandle, request: Request<'_>) -> Result<bool, String> {
    let Some(to) = app.dialog().file().set_file_name(head(&request, "name")?).blocking_save_file() else { return Ok(false) };
    let to = to.into_path().map_err(|e| e.to_string())?;
    std::fs::write(&to, raw(&request)?).map(|_| true).map_err(|e| format!("Kaydedilemedi: {e}"))
}

#[cfg(windows)]
fn vault() -> Result<keyring::Entry, String> {
    keyring::Entry::new("Okuyucu", "github-gist").map_err(|e| e.to_string())
}
/// GitHub anahtarı düz dosyada değil, Windows Kimlik Bilgileri Yöneticisi'nde durur.
#[tauri::command(async)]
fn token_get() -> String {
    #[cfg(windows)]
    return vault().and_then(|v| v.get_password().map_err(|e| e.to_string())).unwrap_or_default();
    #[cfg(not(windows))]
    String::new()
}
#[tauri::command(async)]
fn token_set(token: String) -> Result<(), String> {
    #[cfg(windows)]
    {
        let v = vault()?;
        if token.is_empty() {
            let _ = v.delete_credential();
            return Ok(());
        }
        return v.set_password(&token).map_err(|e| e.to_string());
    }
    #[cfg(not(windows))]
    {
        let _ = token;
        Ok(())
    }
}

// ------------------------------------------------ güncelleme

/// Yeni sürüm varsa indirip hazır eder, numarasını döner. Güncelse boş döner.
#[tauri::command(async)]
fn update_get(app: AppHandle, up: State<'_, Updater>) -> Result<Option<String>, String> {
    let Some(r) = up.check(&app.package_info().version.to_string())? else { return Ok(None) };
    up.download(&r, |p| {
        let _ = app.emit("guncelleme", p);
    })?;
    Ok(Some(r.surum))
}
/// İnmiş sürümü kurar. Uygulama kapanır, kurulum bitince yeniden açılır.
#[tauri::command(async)]
fn update_apply(app: AppHandle, up: State<'_, Updater>) -> Result<(), String> {
    update::launch(&up.installer()?)?;
    app.exit(0);
    Ok(())
}

fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_single_instance::init(|app, args, cwd| {
            take_args(app, &args, Path::new(&cwd));
            if let Some(w) = app.get_webview_window("main") {
                let _ = w.unminimize();
                let _ = w.set_focus();
            }
        }))
        .plugin(tauri_plugin_window_state::Builder::default().build())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_opener::init())
        .manage(Mutex::new(Opened::default()))
        .setup(|app| {
            let root = app.path().app_local_data_dir()?.join("kitaplik");
            app.manage(Library::open(root)?);
            app.manage(Updater::new(app.path().app_local_data_dir()?.join("guncelleme")));
            let args: Vec<String> = std::env::args().collect();
            take_args(app.handle(), &args, &std::env::current_dir().unwrap_or_default());
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            db_put, db_get, db_all, db_del, open_library, opened_files, read_book, titlebar, fullscreen, set_title, open_url, save_file, token_get, token_set, update_get, update_apply
        ])
        .run(tauri::generate_context!())
        .expect("Okuyucu başlatılamadı");
}
